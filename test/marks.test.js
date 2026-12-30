import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TURNED } from '../src/pose.js';
import { PUZZLES } from '../src/puzzles.js';
import * as M from '../src/marks.js';

const pinAll = (m) => M.handles(m).reduce((s, h) => M.drag(s, h.block, h.id, h.u, h.v), m);
const angle = (m, gap = 0) => { const r = M.solveMarks(m, 3000, 4000); assert.ok(r.ok, r.problem); return r.pairs[gap].angle; };

test('a new puzzle starts with one turned gap and nothing marked', () => {
  for (const id of Object.keys(PUZZLES)) {
    const m = M.newMarks(id);
    assert.equal(m.gaps.filter((g) => g === 'turned').length, 1, id);
    assert.equal(M.progress(m).ready, false, id);
    assert.ok(M.handles(m).every((h) => !h.pinned));
  }
});
test('BR: a layer that cannot be seen from the start is "hidden", never "aligned"', () => {
  assert.equal(M.newMarks('minx').gaps[1], 'hidden');
  assert.equal(M.newMarks('333').gaps[1], 'aligned');
});
test('measuring needs 3 corners on every part and 8 in all, shared as the photo allows', () => {
  const place = (m, block, n) => M.handles(m).filter((h) => h.block === block && !h.pinned).slice(0, n).reduce((x, h) => M.drag(x, h.block, h.id, h.u, h.v), m);
  const start = M.newMarks('333');
  assert.deepEqual(M.progress(start), { blocks: [{ block: 0, done: 0 }, { block: 1, done: 0 }], left: 8, ready: false });
  assert.equal(M.progress(place(place(start, 0, 4), 1, 4)).ready, true);
  assert.equal(M.progress(place(place(start, 0, 5), 1, 3)).ready, true);
  const uneven = M.progress(place(place(start, 0, 6), 1, 2));
  assert.deepEqual([uneven.left, uneven.ready], [1, false]);
  assert.equal(M.progress(place(place(start, 0, 3), 1, 3)).left, 2);
  assert.equal(M.progress(M.setGap(start, 1, 'turned')).left, 12);
});
test('at least one gap must be turned before marking', () => {
  assert.equal(M.canMark(M.newMarks('333')), true);
  assert.equal(M.canMark(M.setGap(M.newMarks('333'), 0, 'aligned')), false);
  assert.throws(() => M.setGap(M.newMarks('333'), 5, 'turned'), /gap/);
  assert.throws(() => M.setGap(M.newMarks('333'), 0, 'maybe'), /maybe/);
});
test('choosing another layer starts the marks again', () => {
  const m = pinAll(M.newMarks('333'));
  for (const next of [M.setGap(m, 1, 'turned'), M.setOption(m, 1)]) assert.ok(M.handles(next).every((h) => !h.pinned));
  assert.equal(M.handles(M.clear(m)).filter((h) => h.pinned).length, 0);
});
test('two turned gaps make three parts, all of which need corners', () => {
  const m = M.setGap(M.newMarks('333'), 1, 'turned');
  assert.equal(M.progress(m).blocks.length, 3);
  const r = M.solveMarks(pinAll(m), 3000, 4000);
  assert.ok(r.ok); assert.ok(r.pairs.every((p) => p.seen && Math.abs(p.angle - 20) < 0.2));
});
test('TC-13: a hidden gap stays unseen in the measurement', () => {
  const r = M.solveMarks(pinAll(M.setGap(M.newMarks('333'), 1, 'hidden')), 3000, 4000);
  assert.ok(r.ok); assert.equal(r.pairs[0].seen, true); assert.equal(r.pairs[1].seen, false);
});
test('FR-006: "colours don\'t match" moves the pairing on by one side and leaves the corners in place', () => {
  for (const id of ['333', 'minx', 'pyram', 'skewb', 'fto']) {
    const m = pinAll(M.newMarks(id)), gap = m.gaps.indexOf('turned'), step = PUZZLES[id].axes[0].step;
    const n = M.rematch(m, gap), places = (x) => M.handles(x).filter((h) => h.pinned).map((h) => `${h.block} ${h.u.toFixed(4)} ${h.v.toFixed(4)}`).sort();
    assert.deepEqual(places(n), places(m), id);
    const [a, b] = [angle(m, gap), angle(n, gap)];
    assert.ok(Math.min(Math.abs(b - (step - a)), Math.abs(b - (step + a)), Math.abs(b - (360 - step - a))) < 0.3 && Math.abs(a - (id === 'skewb' ? TURNED : 20)) < 0.3, `${id} ${a} ${b}`);
    let back = m; for (let i = 0; i < 360 / step; i++) back = M.rematch(back, gap);
    assert.ok(Math.abs(angle(back, gap) - a) < 0.01, id);
  }
});
test('the slash of Square-1 has only one way to match, so there is nothing to choose', () => {
  const i = M.options('sq1').findIndex((o) => o.axis === 'slash0'), m = M.setOption(M.newMarks('sq1'), i);
  assert.equal(M.needsColours(m), false);
  assert.equal(M.needsColours(M.newMarks('333')), true);
});
test('colour spots lie on the same face of both parts', () => {
  for (const id of Object.keys(PUZZLES)) {
    const m = M.newMarks(id), s = M.colourSpots(m, m.gaps.indexOf('turned'));
    assert.ok(s, id); assert.ok(s.a.length >= 3 && s.b.length >= 3, id);
  }
});
test('the app proposes the pairing whose colours agree', () => {
  // colours are looked up from a painted copy of the puzzle that is turned one side further
  const paint = [[200, 30, 30], [230, 120, 20], [30, 90, 200], [20, 150, 70], [250, 250, 250], [250, 220, 40]];
  const start = M.newMarks('333'), truth = M.rematch(start, 0);
  const sample = (u, v) => { const f = M.faceAt(truth, u, v); return f === null ? [90, 90, 90] : paint[f]; };
  const m = M.propose(start, 0, sample), s = M.colourSpots(m, 0), at = ([u, v]) => sample(u, v).join();
  assert.equal(at(s.a[0]), at(s.b[0]));
});
test('real photos: a person who marks 4+4 corners gets the true angle after confirming the colours', () => {
  const { width, height, photos } = JSON.parse(readFileSync(new URL('./real-photos.json', import.meta.url)));
  const long = Math.max(width, height), turnId = (id, k) => { let x = id; const next = { f0: 'f2', f2: 'f1', f1: 'f3', f3: 'f0' }; for (let i = 0; i < k; i++) x = x.split(' ').map((p) => next[p] ?? p).join(' '); const [a, b, c] = x.split(' '); return [...[a, b].sort(), c].join(' '); };
  for (const { photo, truth, points } of photos) {
    // the person drags each corner of the outline to the corner of the photo that looks the same
    const at = points.map((p) => ({ block: p.block, id: p.id, u: (p.x - width / 2) / long, v: (p.y - height / 2) / long }));
    const start = M.newMarks('333'), far = (k0, k1) => M.handles(start).reduce((n, h) => { const q = at.find((p) => p.block === h.block && turnId(p.id, h.block ? k1 : k0) === h.id); return n + (q ? Math.hypot(h.u - q.u, h.v - q.v) : 0.3); }, 0);
    const [k0, k1] = [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].map((b) => [a, b])).sort((x, y) => far(...x) - far(...y))[0];
    let m = start;
    for (const b of [0, 1]) for (const p of at.filter((q) => q.block === b).slice(0, 4)) m = M.drag(m, b, turnId(p.id, b ? k1 : k0), p.u, p.v);
    for (let i = 0; i < 4; i++) { const r = M.solveMarks(m, width, height); assert.ok(r.ok, `${photo} ${r.problem}`); if (i === (k0 - k1 + 4) % 4 || i === (k1 - k0 + 4) % 4) if (Math.abs(r.pairs[0].angle - truth) <= 3) { m = null; break; } m = M.rematch(m, 0); }
    assert.equal(m, null, `${photo}: never within 3° of ${truth}°`);
  }
});
test('layers are numbered from the side a person sees first', () => {
  for (const id of Object.keys(PUZZLES)) M.options(id).forEach((o, i) => {
    const m = M.setOption(M.newMarks(id), i), list = M.gapList(m), first = list[0];
    assert.deepEqual([first.a, first.b, first.state], [1, 2, 'turned'], `${id} ${o.axis}`);
    assert.deepEqual(list.map((g) => g.gap).sort(), m.gaps.map((_, k) => k));
    const labels = M.layerLabels(m);
    assert.ok(labels.some((l) => l.n === 1), `${id} ${o.axis}`);
    assert.equal(new Set(labels.map((l) => l.n)).size, labels.length);
  });
});
test('the outline of single layers turns only the layers that are off', () => {
  const m = M.setOption(M.newMarks('555'), 0), parts = M.layerOutlines(m);
  assert.equal(new Set(parts.map((f) => f.layer)).size, 5);
  assert.deepEqual([...new Set(parts.filter((f) => f.turned).map((f) => f.layer))], [0]);
});
test('two corners never lie on top of each other, so a finger cannot take the wrong one', () => {
  for (const id of Object.keys(PUZZLES)) M.options(id).forEach((_, i) => {
    let m = M.setOption(M.newMarks(id), i);
    // look from all around: the turned layer sweeps past the corners below it
    for (let k = 0; k < 24; k++) {
      m = { ...m, pose: { ...m.pose, turns: m.pose.turns.map((t) => (t ? t - 0.12 : 0)) } };
      const list = M.handles(m);
      list.forEach((a, x) => list.slice(x + 1).forEach((b) => { if (a.block !== b.block) assert.ok(Math.hypot(a.u - b.u, a.v - b.v) >= 0.012, `${id} ${a.block} ${a.id} / ${b.block} ${b.id}`); }));
    }
  });
});
test('taking a corner: the nearest one, but one that is still free goes before one already placed', () => {
  const at = (x, pinned) => ({ x, y: 0, pinned });
  assert.equal(M.grab([at(0, true), at(9, false)], 3, 0, 40).x, 9);
  assert.equal(M.grab([at(0, true), at(30, false)], 3, 0, 40).x, 0);
  assert.equal(M.grab([at(0, true)], 60, 0, 40), null);
});
test('with one gap off, the outline turns only the part a person is told about, also next to a hidden gap', () => {
  for (const id of Object.keys(PUZZLES)) M.options(id).forEach((o, i) => {
    const m = M.setOption(M.newMarks(id), i), shown = new Set(M.layerOutlines(m).filter((f) => f.turned).map((f) => f.layer));
    assert.deepEqual([...shown], [o.near || M.slides(m) ? 0 : m.gaps.length], `${id} ${o.axis}`);
  });
});
test('parts are called top and lower only where that is true', () => {
  const m = M.newMarks('333');
  assert.deepEqual(M.partNames(m), ['top', 'lower']);
  assert.deepEqual(M.partNames(M.setOption(m, 1)), ['above', 'below']);
  assert.deepEqual(M.partNames(M.setGap(m, 1, 'turned')), ['above', 'below']);
});
