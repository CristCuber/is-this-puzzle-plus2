import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/marks.js';
import { axisOptions, startPose } from '../src/pose.js';
import { labelSpots } from '../src/labels.js';
import { waysToLook } from '../src/find.js';
import { findFirst, findInBackground } from '../src/finder.js';
import { PUZZLES } from '../src/puzzles.js';
import { aimedPose, fromGuide, guideAt } from '../src/view.js';
import { TEXT } from '../src/i18n.js';

const grey = () => [128, 128, 128];
const at = (puzzle, option, gaps) => ({ gaps, pose: startPose(puzzle, axisOptions(puzzle)[option], gaps) });

test('FR-004: found corners become marks: all placed, ready to check, the other pairs aligned', () => {
  const m = M.placed(M.newMarks('333'), at('333', 0, [0]), grey);
  assert.deepEqual(m.gaps, ['turned', 'aligned']);
  assert.equal(m.auto, true); assert.equal(M.progress(m).ready, true);
  assert.ok(M.handles(m).every((h) => h.pinned));
  assert.deepEqual(M.placed(M.newMarks('555'), at('555', 0, [1, 2]), grey).gaps, ['aligned', 'turned', 'turned', 'aligned']);
});
test('BR: a layer that hardly shows is "hidden", never "aligned", also when the app finds the corners', () => {
  const m = M.placed(M.newMarks('minx'), at('minx', 0, [0]), grey);
  assert.deepEqual(m.gaps, ['turned', 'hidden']);
  assert.equal(m.pose.turns.length, 3);
  const r = M.solveMarks(m, 3000, 4000);
  assert.ok(r.ok, r.problem); assert.deepEqual(r.pairs.map((p) => p.seen), [true, false]);
});
test('FR-004: too few corners in view on a part gives no marks', () => {
  const f = at('333', 0, [0]), o = axisOptions('333')[0], flat = { ...f.pose, fwd: o.up.map((x) => -x), right: [1, 0, 0], down: [0, -1, 0], turns: [0, 0] }; // straight from above
  assert.equal(M.placed(M.newMarks('333'), { gaps: [0], pose: flat }, grey), null);
});
test('FR-005: moving a point keeps the found marks, choosing another layer starts by hand', () => {
  const m = M.placed(M.newMarks('333'), at('333', 0, [0]), grey), [h] = M.handles(m);
  assert.equal(M.drag(m, h.block, h.id, h.u + 0.01, h.v).auto, true);
  for (const next of [M.setGap(m, 1, 'turned'), M.setOption(m, 1), M.clear(m)]) { assert.ok(!next.auto); assert.equal(M.handles(next).filter((x) => x.pinned).length, 0); }
});
test('FR-006: found marks start with the pairing whose colours look alike', () => {
  const f = at('333', 0, [0]), base = M.placed(M.newMarks('333'), f, grey), want = M.rematch(base, 0), paint = [[255, 255, 255], [0, 160, 60], [200, 0, 0], [0, 60, 200], [255, 140, 0], [255, 230, 0]];
  const sample = (u, v) => paint[M.faceAt(want, u, v) ?? 0], angle = (m) => M.solveMarks(m, 3000, 4000).pairs[0].angle;
  assert.ok(Math.abs(angle(M.placed(M.newMarks('333'), f, sample)) - angle(want)) < 0.5);
  assert.ok(Math.abs(angle(base) - angle(want)) > 20);
});

test('FR-006: when the side that would match hardly shows, two sides with clearly different colours are not taken for a pair', () => {
  const start = M.setOption(M.newMarks('333'), 1), f = { gaps: [1], pose: { right: [-0.3532, 0.9336, 0.0611], down: [0.4716, 0.234, -0.8502], fwd: [-0.808, -0.2715, -0.5229], f: 0.8985, t: [0.0293, -0.1322, 5.6548], turns: [-0.6648, 0] } };
  const base = M.placed(start, f, grey), angle = (m) => M.solveMarks(m, 3000, 4000).pairs[1].angle, all = [0, 1, 2, 3].reduce((l) => [...l, M.rematch(l.at(-1), 1)], [base]);
  const want = all.find((m) => Math.abs(angle(m) - 52) < 2), paint = [[255, 255, 255], [0, 155, 72], [196, 30, 40], [0, 70, 173], [255, 120, 20], [255, 213, 0]];
  assert.ok(want, `${all.map(angle)}`);
  const got = angle(M.placed(start, f, (u, v) => paint[M.faceAt(want, u, v) ?? 0]));
  assert.ok(Math.abs(got - angle(want)) < 0.5, `${got}`);
});

test('layer numbers keep clear of the points and of nearer layers', () => {
  const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], faces = [{ layer: 1, points: box(0, 0, 200, 80) }, { layer: 0, points: box(0, 40, 200, 160) }], dots = [[100, 20], [100, 100]];
  const list = labelSpots(faces, dots);
  assert.deepEqual(list.map((l) => l.layer).sort(), [0, 1]);
  for (const l of list) { assert.ok(dots.every((d) => Math.hypot(d[0] - l.x, d[1] - l.y) >= 24), JSON.stringify(l)); if (l.layer === 1) assert.ok(l.y < 36); }
  assert.deepEqual(labelSpots([{ layer: 1, points: box(0, 0, 50, 50) }, { layer: 0, points: box(-9, -9, 99, 99) }], []).map((l) => l.layer), [0]);
});

test('the outline on the camera and the start of the search are at the same place on the photo', () => {
  const box = { w: 390, h: 520 }, picture = { w: 1512, h: 2016 }, aim = fromGuide(box, picture, 26, 48), guide = guideAt(box.w, box.h, 26, 48), px = Math.max(box.w / picture.w, box.h / picture.h) * 2016;
  const [x, y] = guide({ u: 0.1, v: -0.05 });
  assert.ok(Math.abs(0.1 * aim.k - (x - box.w / 2) / px) < 1e-9); assert.ok(Math.abs(-0.05 * aim.k + aim.v - (y - box.h / 2) / px) < 1e-9);
  const pose = startPose('333', axisOptions('333')[0], [0]), now = aimedPose(pose, aim), mid = (p) => [(p.f * p.t[0]) / p.t[2], (p.f * p.t[1]) / p.t[2]], [a, b] = [mid(pose), mid(now)];
  assert.ok(Math.abs(b[0] - a[0] * aim.k) < 1e-9); assert.ok(Math.abs(b[1] - a[1] * aim.k - aim.v) < 1e-9);
  assert.equal(now.f, pose.f); assert.ok(Math.abs(pose.t[2] / now.t[2] - aim.k) < 1e-9);
});

const fake = () => { const w = { sent: [], ended: 0, postMessage: (m, list) => w.sent.push([m, list]), terminate: () => { w.ended++; } }; return w; };
const picture = () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 });
test('FR-004: the search runs apart from the screen and ends after its answer', async () => {
  const w = fake(), job = findInBackground(picture(), { puzzle: '333' }, { make: () => w });
  assert.equal(w.sent[0][0].task.puzzle, '333');
  w.onmessage({ data: { sure: true } });
  assert.deepEqual(await job.done, { sure: true }); assert.equal(w.ended, 1);
});
test('FR-004: no dead end: an error, no background worker, or a phone that is too slow all give nothing', async () => {
  const w = fake(), a = findInBackground(picture(), {}, { make: () => w }); w.onerror({ preventDefault() {} }); assert.equal(await a.done, null); assert.equal(w.ended, 1);
  assert.equal(await findInBackground(picture(), {}, { make: () => { throw new Error('no'); } }).done, null);
  let ring; const s = fake(), b = findInBackground(picture(), {}, { make: () => s, later: (f) => { ring = f; return 1; }, cancel() {} }); ring(); assert.equal(await b.done, null); assert.equal(s.ended, 1);
});
test('FR-004: stopping it frees the worker, and nothing comes back afterwards', async () => {
  const w = fake(), job = findInBackground(picture(), {}, { make: () => w }); let came = false; job.done.then(() => { came = true; });
  job.stop(); job.stop(); w.onmessage?.({ data: { sure: true } }); await new Promise((r) => setImmediate(r));
  assert.equal(w.ended, 1); assert.equal(came, false);
});
const tick = () => new Promise((r) => setImmediate(r)), LOADED = { data: { loaded: true } };
const two = async () => { const ws = [fake(), fake()], job = findFirst(picture(), [{ all: false }, { all: true }], { make: () => ws.find((w) => !w.sent.length) }); ws[0].onmessage(LOADED); await tick(); return { ws, job }; };
test('NFR-004: the second search starts when the first has loaded: offline, WebKit cannot load two at the same moment', async () => {
  const ws = [fake(), fake()], start = () => findFirst(picture(), [{ all: false }, { all: true }], { make: () => ws.find((w) => !w.sent.length) });
  const job = start(); await tick(); assert.deepEqual(ws.map((w) => w.sent.length), [1, 0]);
  ws[0].onmessage(LOADED); await tick(); assert.deepEqual(ws.map((w) => w.sent.length), [1, 1]); assert.deepEqual(ws.map((w) => w.ended), [0, 0]);
  job.stop();
  const bad = [fake(), fake()], b = findFirst(picture(), [{}, {}], { make: () => bad.find((w) => !w.sent.length) }); bad[0].onerror({ preventDefault() {} }); await tick(); assert.equal(bad[1].sent.length, 1); // the first did not load
  bad[1].onmessage({ data: { sure: true } }); assert.deepEqual(await b.done, { sure: true });
  const soft = [fake(), fake()], d = findFirst(picture(), [{}, {}], { make: () => soft.find((w) => !w.sent.length), good: (f) => f.good }); soft[0].onmessage(LOADED); await tick(); soft[0].onmessage({ data: { good: true } }); await tick(); soft[1].onmessage(LOADED); soft[1].onmessage({ data: { good: false } }); assert.deepEqual(await d.done, { good: true }, 'nobody is sure: the one that will do, not just the last');
  const far = [fake(), fake()], e = findFirst(picture(), [{}, {}], { make: () => far.find((w) => !w.sent.length) }); far[0].onmessage(LOADED); await tick(); far[0].onmessage({ data: { cost: 0.25 } }); await tick(); far[1].onmessage(LOADED); far[1].onmessage({ data: { cost: 0.6 } }); assert.deepEqual(await e.done, { cost: 0.25 }, 'nor does any do: the one whose lines are closest');
  const gone = [fake(), fake()], c = findFirst(picture(), [{}, {}], { make: () => gone.find((w) => !w.sent.length) }); c.stop(); gone[0].onmessage?.(LOADED); await tick(); assert.equal(gone[1].sent.length, 0); // stopped before it started
});
test('FR-004: two searches: the first sure answer counts, and the other search ends', async () => {
  const { ws, job } = await two();
  assert.deepEqual(ws.map((w) => w.sent[0][0].task.all), [false, true]); assert.notEqual(ws[0].sent[0][0].picture.data, ws[1].sent[0][0].picture.data); // each has the photo to itself
  ws[0].onmessage({ data: { sure: false, n: 0 } }); await tick(); assert.equal(ws[1].ended, 0);
  ws[1].onmessage({ data: { sure: true, n: 1 } });
  assert.deepEqual(await job.done, { sure: true, n: 1 }); assert.deepEqual(ws.map((w) => w.ended), [1, 1]);
  const b = await two(); b.ws[1].onmessage({ data: { sure: true, n: 1 } }); assert.equal((await b.job.done).n, 1); assert.equal(b.ws[0].ended, 1);
});
test('FR-004: two searches: nothing when neither is sure, and stopping ends both', async () => {
  const { ws, job } = await two(); ws[0].onerror({ preventDefault() {} }); ws[1].onmessage({ data: { sure: false } }); assert.equal(!!(await job.done)?.sure, false);
  const b = await two(); let came = false; b.job.done.then(() => { came = true; }); b.job.stop(); await tick(); assert.deepEqual(b.ws.map((w) => w.ended), [1, 1]); assert.equal(came, false);
});
test('FR-004: cubes are looked for on the chosen side and on every side; for the others every side is enough; a Square-1 has its slash besides, a Skewb two shapes', () => {
  for (const id of Object.keys(PUZZLES).filter((x) => !['sq1', 'skewb'].includes(x))) assert.deepEqual(waysToLook(id), /^\d+$/.test(id) ? [{ all: false }, { all: true }] : [{ all: true }], id);
});
test('FR-004: the new screens have their words, in both languages', () => {
  for (const s of [TEXT.th, TEXT.en]) for (const k of ['find.title', 'find.detail', 'find.layer', 'find.mark', 'find.turn', 'check.title', 'check.tip', 'check.more', 'none.layer', 'none.mark', 'none.turn']) assert.ok(s[k]?.trim(), k);
  assert.match(TEXT.th['none.layer'], /ไม่ได้/); assert.match(TEXT.en['check.more'], /\{n\}/);
});

test('FR-006: a side that shines in another colour does not make the app choose a turn of half a circle', () => {
  // as on a real FTO: the grey side of the turned layer reflects the sky and looks blue, red below it looks pale
  const LOOK = { cap: [[92, 121, 166], [120, 82, 97], [202, 191, 13]], rest: [[76, 76, 74], [158, 17, 13], [136, 156, 196]] };
  const o = axisOptions('fto')[2], gap = o.nearGap(2), base = startPose('fto', o, [gap]);
  for (const turn of [60, -60]) {
    const pose = { ...base, turns: gap === 0 ? [(turn * Math.PI) / 180, 0] : [0, (turn * Math.PI) / 180] }, m = { ...M.setOption(M.newMarks('fto'), 2) };
    const shapes = M.outline({ ...m, gaps: m.gaps.map((_, g) => (g === gap ? 'turned' : 'aligned')), pose }), layer = gap === 0 ? 0 : 1, shared = [...new Set(shapes.filter((f) => f.block === layer && f.face !== null).map((f) => f.face))].filter((face) => shapes.some((f) => f.block !== layer && f.face === face));
    assert.ok(shared.length, 'the same side is in view on both parts');
    const plain = [[200, 30, 160], [20, 160, 60], [240, 130, 20], [30, 30, 30], [250, 250, 250], [60, 200, 220], [130, 90, 30], [90, 20, 140]];
    const inIt = (p, u, v) => p.reduce((c, a, i) => { const b = p[(i + 1) % p.length]; return (a.v > v) !== (b.v > v) && u < ((b.u - a.u) * (v - a.v)) / (b.v - a.v) + a.u ? !c : c; }, false);
    const sample = (u, v) => { const f = shapes.filter((x) => inIt(x.points, u, v)).at(-1); if (!f || f.face === null) return [128, 128, 128]; const i = shared.indexOf(f.face); return i < 0 ? plain[f.face] : LOOK[f.block === layer ? 'cap' : 'rest'][i % 2]; };
    const k = M.placed(m, { gaps: [gap], pose, option: 2 }, sample), apart = k.pose.turns[0] - k.pose.turns[1], off = Math.abs(Math.atan2(Math.sin(apart), Math.cos(apart))) * (180 / Math.PI);
    assert.ok(off < 65, `${off}`);
  }
});
