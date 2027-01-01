import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PUZZLES } from '../src/puzzles.js';
import { RULES } from '../src/rules.js';
import * as M from '../src/marks.js';
import * as R from '../src/result.js';
import { dial } from '../src/dial.js';
import { TURNED, outlines } from '../src/pose.js';
import { fitView, frameView, toScreen } from '../src/view.js';

const W = 3000, H = 4000;
const pinAll = (m) => M.handles(m).reduce((s, h) => M.drag(s, h.block, h.id, h.u, h.v), m);
// one reading as readMarks() gives it: a list of pairs, k counted from the side seen first
const pair = (k, angle, more = {}) => ({ k, angle, error: 1, seen: true, limit: 45, rule: '10f1', ...more });
const eye = (k) => pair(k, 0, { error: 0, byEye: true }), unseen = (k) => pair(k, null, { error: null, seen: false });
const sum = (...readings) => R.summarise(readings.map((pairs) => ({ pairs })));

test('FR-008: all five results, with the possible outcomes and the Regulations behind them', () => {
  const five = {
    ok: [pair(0, 20), eye(1)], plus2: [pair(0, 52), eye(1)], dnf: [pair(0, 52), pair(1, 60)],
    unsure: [pair(0, 46), eye(1)], unseen: [pair(0, 52), unseen(1)],
  };
  const possible = { ok: ['ok'], plus2: ['plus2'], dnf: ['dnf'], unsure: ['ok', 'plus2'], unseen: ['plus2', 'dnf'] };
  const rules = { ok: ['10f1', '10e2'], plus2: ['10f1', '10e3'], dnf: ['10f1', '10e4'], unsure: ['10f1', '10e2', '10e3'], unseen: ['10f1', '10e3', '10e4'] };
  for (const [kind, pairs] of Object.entries(five)) {
    const s = sum(pairs);
    assert.equal(s.kind, kind); assert.deepEqual(s.possible, possible[kind]); assert.deepEqual(s.rules, rules[kind]);
  }
  assert.deepEqual(RULES.outcomes, { ok: '10e2', plus2: '10e3', dnf: '10e4' });
});
test('each pair says what it is; the one that matters most comes first', () => {
  const s = sum([eye(0), pair(1, 20), pair(2, 46), pair(3, 60), unseen(4)]);
  assert.deepEqual(s.rows.map((r) => [r.k, r.state]), [[3, 'over'], [2, 'near'], [4, 'unseen'], [1, 'within'], [0, 'aligned']]);
  assert.equal(sum([pair(0, 10), pair(1, 40)]).rows[0].k, 1);
});
test('the ± shown is the band the result was judged with, so "crosses the limit" is always true on screen', () => {
  for (const [angle, error] of [[46, 1], [42.3, 1], [47.9, 2.95], [50, 6], [41.9, 1], [48.1, 1]]) {
    const [row] = sum([pair(0, angle, { error })]).rows, crosses = row.angle - row.band <= 45 && row.angle + row.band > 45;
    assert.equal(crosses, row.state === 'near', `${angle}`);
    assert.ok(row.band >= 3);
  }
});
test('FR-010: a second photo fills in what the first did not show', () => {
  assert.equal(sum([pair(0, 52), unseen(1)], [unseen(0), eye(1)]).kind, 'plus2');
  assert.equal(sum([pair(0, 52), unseen(1)], [unseen(0), pair(1, 60)]).kind, 'dnf');
  assert.equal(sum([pair(0, 20), unseen(1)], [unseen(0), unseen(1)]).kind, 'unseen');
});
test('two measurements of one pair count together; the first is not thrown away', () => {
  const [row] = sum([pair(0, 46, { error: 1 })], [pair(0, 48, { error: 1 })]).rows;
  assert.ok(Math.abs(row.angle - 47) < 1e-9);
  const [w] = sum([pair(0, 46, { error: 1 })], [pair(0, 49, { error: 2 })]).rows;
  assert.ok(w.angle > 46 && w.angle < 47);
});
test('photos that disagree make the result unclear, never a clear one', () => {
  assert.equal(sum([pair(0, 20)], [pair(0, 70)]).kind, 'unsure');
});
test('a measured angle is not overruled by "looks aligned" on another photo', () => {
  assert.equal(sum([pair(0, 52)], [eye(0)]).kind, 'plus2');
});
test('nothing measured is refused, not judged', () => assert.throws(() => R.summarise([]), /pair/));

test('readMarks numbers the pairs from the side in view', () => {
  for (const id of ['333', 'minx', 'fto', 'skewb', 'sq1']) M.options(id).forEach((o, i) => {
    const m = pinAll(M.setOption(M.newMarks(id), i)), r = R.readMarks(m, W, H);
    assert.ok(r.ok, `${id} ${i}`);
    assert.deepEqual(r.pairs.map((p) => p.k), m.gaps.map((_, k) => k));
    assert.ok(Math.abs(r.pairs[0].angle - (M.spins(m) ? TURNED : 20)) < 0.3, `${id} ${i} ${r.pairs[0].angle}`);
  });
});
test('readMarks passes on why points do not work', () => assert.equal(R.readMarks(M.newMarks('333'), W, H).problem, 'few-points'));

test('what the next photo has to show', () => {
  const first = M.newMarks('minx');
  assert.deepEqual(R.nextPhoto(sum([pair(0, 50), unseen(1)]), first), { kind: 'a', flip: true, wanted: [1], known: [0], told: [{ k: 0, angle: 50, error: 3 }] });
  assert.deepEqual(R.nextPhoto(sum([pair(0, 10), pair(1, 46)]), M.newMarks('333')), { kind: 'a', flip: false, wanted: [1], known: [0], told: [{ k: 0, angle: 10, error: 3 }, { k: 1, angle: 46, error: 3 }] });
  assert.deepEqual(R.nextPhoto(sum([pair(0, 46), eye(1)]), M.newMarks('333')).told, [{ k: 0, angle: 46, error: 3 }, { k: 1, angle: 0, error: 0 }], 'aligned by eye');
});
test('an added photo keeps the layer numbers of the first one', () => {
  const plan = { kind: 'a', flip: true, wanted: [1], known: [0] }, m = M.newMarks('minx', plan);
  const list = M.gapList(m);
  assert.deepEqual(list.map((g) => [g.k, g.a, g.b, g.state]), [[0, 1, 2, 'hidden'], [1, 2, 3, 'turned']]);
  assert.ok(M.layerLabels(m).some((l) => l.n === 3));
  const r = R.readMarks(pinAll(m), W, H);
  assert.deepEqual(r.pairs.map((p) => p.seen), [false, true]);
  const s = M.swapNumbers(m);
  assert.equal(s.flip, false); assert.equal(M.gapList(s).find((g) => g.state === 'turned').k, 1);
});
test('an added photo only offers axes with the same limit', () => {
  assert.deepEqual(M.sides(M.newMarks('sq1', { kind: 'slash', flip: false, wanted: [0], known: [] })).map((i) => M.options('sq1')[i].axis), ['slash0']);
  assert.equal(M.sides(M.newMarks('sq1')).length, 2);
  assert.equal(M.newMarks('sq1', { kind: 'slash', flip: false, wanted: [0], known: [] }).option, M.sides(M.newMarks('sq1', { kind: 'slash', flip: false, wanted: [0], known: [] }))[0]);
});
test('an added photo may show that a layer is aligned, with nothing to mark', () => {
  const m0 = M.newMarks('minx', { kind: 'a', flip: true, wanted: [1], known: [0] }), gap = M.gapList(m0).find((g) => g.k === 1).gap;
  const m = M.setGap(m0, gap, 'aligned');
  assert.equal(M.canMark(m), false); assert.equal(M.saysEnough(m), true);
  assert.deepEqual(R.readMarks(m, W, H).pairs.map((p) => [p.seen, !!p.byEye]), [[false, false], [true, true]]);
  assert.equal(M.saysEnough(M.setGap(M.newMarks('333'), 0, 'aligned')), false);
});

test('layers have names only where they are true: a puzzle on the table with 2 or 3 layers', () => {
  assert.deepEqual(R.layerNames(M.newMarks('333')), ['top', 'middle', 'bottom']);
  assert.deepEqual(R.layerNames(M.newMarks('222')), ['top', 'bottom']);
  assert.equal(R.layerNames(M.newMarks('555')), null);
  assert.equal(R.layerNames(M.setOption(M.newMarks('333'), 1)), null);
});

test('FR-009: the dial starts at the matching side of one layer and the needle ends at the other', () => {
  const near = (a, b, msg) => assert.ok(Math.hypot(a.u - b.u, a.v - b.v) < 0.002, msg);
  for (const id of Object.keys(PUZZLES)) M.options(id).forEach((o, i) => {
    const m = pinAll(M.setOption(M.newMarks(id), i)), gap = m.gaps.indexOf('turned'), name = `${id} ${o.axis} ${i}`;
    const d = dial(m, gap);
    // turn the near part back by the measured angle: its side must then lie on the zero line
    const c = m.gaps.flatMap((g, x) => (g === 'aligned' ? [] : [x])).indexOf(gap), first = M.firstIsNear(m), nearPart = first ? c : c + 1, farPart = first ? c + 1 : c;
    const back = { ...m, pose: { ...m.pose, turns: m.pose.turns.map((t, x) => (x === nearPart ? m.pose.turns[farPart] : t)) } };
    near(dial(back, gap, d.face).at(d.inner, 0), d.at(d.inner, 0), `${name} zero`);
    const turned = { ...m, pose: { ...m.pose, turns: m.pose.turns.map((t, x) => (x === farPart ? m.pose.turns[nearPart] : t)) } };
    near(dial(turned, gap, d.face).at(d.inner, 0), d.at(d.inner, M.spins(m) ? TURNED : 20), `${name} needle`);
    // the ring goes around the puzzle
    assert.ok(d.outer > d.inner, name);
  });
});
test('the needle of a 3x3 runs over the middle of the edge of its own face', () => {
  const m = pinAll(M.newMarks('333')), d = dial(m, 0), tip = d.at(1, 20);
  const top = outlines('333', 'a2', [0], m.pose).filter((f) => f.block === 0 && f.face !== null && f.face !== 4);
  const off = Math.min(...top.map((f) => { const e = f.points.filter((q) => q.id.includes('f4')), [a, b] = e; return Math.abs((b.u - a.u) * (tip.v - a.v) - (b.v - a.v) * (tip.u - a.u)) / Math.hypot(b.u - a.u, b.v - a.v); }));
  assert.ok(off < 0.001, `${off}`);
});
test('real photos: dial and result agree with the true angle', () => {
  const { width, height, photos } = JSON.parse(readFileSync(new URL('./real-photos.json', import.meta.url)));
  for (const { photo, truth, points } of photos) {
    let m = M.newMarks('333'); const long = Math.max(width, height);
    for (const p of points) m = M.drag(m, p.block, p.id, (p.x - width / 2) / long, (p.y - height / 2) / long);
    const r = R.readMarks(m, width, height); assert.ok(r.ok, photo);
    const s = R.summarise([r]), over = truth > 45;
    assert.ok(Math.abs(s.rows[0].angle - truth) < 3, photo);
    assert.ok(s.possible.includes(over ? 'plus2' : 'ok'), `${photo} ${s.possible}`);
    const drawn = dial(m, 0).turn;
    assert.ok(Math.abs(Math.abs(drawn) - s.rows[0].angle) < 1.5, `${photo}: outline at ${drawn}, measured ${s.rows[0].angle}`);
  }
});

test('the photo is framed around the dial, inside the part of the stage that is free', () => {
  const photo = { w: 3000, h: 4000 }, stage = { w: 390, h: 520 }, box = { l: 900, t: 1200, r: 2100, b: 2300 }, free = { l: 12, t: 70, r: 378, b: 430 };
  const v = frameView(photo, stage, box, free), [l, t] = toScreen(v, box.l, box.t), [r, b] = toScreen(v, box.r, box.b);
  assert.ok(l >= 11 && t >= 69 && r <= 379 && b <= 431, `${[l, t, r, b]}`);
  assert.ok(v.scale <= fitView(photo, stage).scale * 4 + 1e-9);
  const big = frameView(photo, stage, { l: 0, t: 0, r: 3000, b: 4000 }, free);
  // a dial larger than the photo is still shown whole
  const over = frameView(photo, stage, { l: -900, t: 0, r: 3900, b: 4000 }, free), [x0] = toScreen(over, -900, 0), [x1] = toScreen(over, 3900, 0);
  assert.ok(x0 >= 11 && x1 <= 379, `${x0} ${x1}`); assert.ok(big.scale > 0);
});

const withOther = (...readings) => R.summarise(readings.map((pairs) => ({ pairs })), { other: true });
test('FR-014: another side is off but not measured: never a clear result short of DNF', () => {
  const over = withOther([pair(0, 52), eye(1)]);
  assert.equal(over.kind, 'other'); assert.deepEqual(over.possible, ['plus2', 'dnf']); assert.deepEqual(over.rules, ['10f1', '10e3', '10e4']);
  assert.deepEqual(over.rows.map((r) => r.k), [0, 1], 'the other side is not in the list of layers');
  assert.deepEqual(withOther([pair(0, 20), eye(1)]).possible, ['ok', 'plus2']);
  assert.deepEqual(withOther([pair(0, 46), eye(1)]).possible, ['ok', 'plus2', 'dnf']);
  assert.deepEqual(withOther([pair(0, 20), unseen(1)]).possible, ['ok', 'plus2', 'dnf']);
  assert.equal(withOther([pair(0, 52), pair(1, 60)]).kind, 'dnf', 'two are over already');
});
test('FR-014: what to say about the other side: DNF only when one pair is surely over', () => {
  assert.equal(R.otherMeans(withOther([pair(0, 52), eye(1)])), 'dnf');
  for (const list of [[pair(0, 20), eye(1)], [pair(0, 46), eye(1)], [pair(0, 20), unseen(1)]]) assert.equal(R.otherMeans(withOther(list)), 'look');
});
test('FR-014: a photo to add is only asked for when it can show something', () => {
  assert.equal(R.canAdd(withOther([pair(0, 52), eye(1)])), false);
  assert.equal(R.canAdd(withOther([pair(0, 52), unseen(1)])), true);
  assert.equal(R.canAdd(sum([pair(0, 46), eye(1)])), true);
  assert.equal(R.canAdd(sum([pair(0, 20), eye(1)])), false);
});

test('FR-030: a move that is left counts like a pair over its limit', () => {
  const with_ = (left, ...pairs) => R.summarise([{ pairs }], { left });
  for (const [left, pairs, kind, possible] of [
    ['none', [pair(0, 20), eye(1)], 'ok', ['ok']], ['one', [pair(0, 20), eye(1)], 'plus2', ['plus2']], ['one', [pair(0, 52), eye(1)], 'dnf', ['dnf']],
    ['one', [pair(0, 46), eye(1)], 'unsure', ['plus2', 'dnf']], ['one', [pair(0, 20), unseen(1)], 'unseen', ['plus2', 'dnf']],
    ['more', [pair(0, 20), eye(1)], 'dnf', ['dnf']], ['unclear', [pair(0, 20), eye(1)], 'ok', ['ok']], [null, [pair(0, 52), eye(1)], 'plus2', ['plus2']],
  ]) { const s = with_(left, ...pairs); assert.equal(s.kind, kind, `${left} ${kind}`); assert.deepEqual(s.possible, possible); assert.equal(s.rows.length, 2); }
  assert.deepEqual(with_('one', pair(0, 20), eye(1)).rules, ['10f1', '10e3']);
});
test('FR-031: a move that may be left keeps the result open, unless it is a DNF anyway', () => {
  const s = R.summarise([{ pairs: [pair(0, 20), eye(1)] }], { left: 'maybe' });
  assert.equal(s.kind, 'other'); assert.deepEqual(s.possible, ['ok', 'plus2']);
  assert.equal(R.summarise([{ pairs: [pair(0, 52), pair(1, 60)] }], { left: 'maybe' }).kind, 'dnf');
});
test('FR-030: several photos: the one that sees more left counts, and what a person says goes first', () => {
  const r = (left, part = false) => ({ left, part, spots: [] });
  assert.equal(R.leftOf([{ colours: r('none') }, { colours: r('one') }]), 'one');
  assert.equal(R.leftOf([{ colours: r('more') }, { colours: r('one') }]), 'more');
  assert.equal(R.leftOf([{ colours: r('unclear') }, { colours: r('none') }]), 'none');
  assert.equal(R.leftOf([{ colours: null }]), null);
  assert.equal(R.leftOf([{ colours: r('one', true) }]), 'maybe'); assert.equal(R.leftOf([{ colours: r('more', true) }]), 'maybe');
  assert.equal(R.leftOf([{ colours: r('none', true) }]), 'none');
  assert.equal(R.leftOf([{ colours: r('one'), hand: 'none' }, { colours: r('one') }]), 'none');
});
test('FR-032: every tip that is off and not measured can be one more over its limit', () => {
  const within = { pairs: [{ k: 0, angle: 20, error: 1, seen: true, limit: 60, rule: '10f3' }] };
  assert.deepEqual(R.summarise([within], { other: 1 }).possible, ['ok', 'plus2']);
  assert.deepEqual(R.summarise([within], { other: 2 }).possible, ['ok', 'plus2', 'dnf']);
});
test('FR-030: what the result says about the colours, and what its link changes', () => {
  assert.deepEqual(R.colourRow('one', { circled: true }), { text: 'left.one', strong: true, link: 'left.wrong', is: 'none' });
  assert.equal(R.colourRow('more', { circled: false }).text, 'left.more.away'); // the circles are on another photo
  assert.deepEqual(R.colourRow('maybe', { circled: true }), { text: 'left.maybe', strong: true, link: 'left.wrong', is: 'none' });
  assert.deepEqual(R.colourRow('none'), { text: 'left.none', strong: false, link: 'left.unsolved', is: 'one' });
  assert.equal(R.colourRow('none', { part: true }).text, 'left.part');
  assert.deepEqual(R.colourRow('unclear'), { text: 'left.unclear', strong: true, link: 'left.set', is: 'one' });
  assert.deepEqual(R.colourRow('one', { hand: 'one', circled: true }), { text: 'left.hand.one', strong: true, link: 'left.undo', is: '' });
  assert.deepEqual(R.colourRow('none', { hand: 'none' }), { text: 'left.hand.none', strong: false, link: 'left.undo', is: '' });
  assert.deepEqual(R.colourRow(null), { text: 'left.off', strong: true });
});
