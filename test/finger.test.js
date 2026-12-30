// Corners put down by a thumb: a few pixels off on the screen, and on a Skewb with a space between the two parts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT } from '../src/i18n.js';
import { PUZZLES } from '../src/puzzles.js';
import { limitFor } from '../src/rules.js';
import { solve } from '../src/solve.js';
import { verdict } from '../src/verdict.js';
import { WIDTH, HEIGHT, photo, random, run } from './photo.js';

// 14 corners a person marked on a real Skewb, from a picture of their screen (2026-12-30). It was refused every time.
const MARKED = [[0, 'f0 f2 f5', 435, 252], [0, 'f0 f2 f4', 568, 209], [0, 'f0 f5 g0', 252, 410], [0, 'f2 f5 g0', 580, 506], [0, 'f1 f2 f4', 786, 545], [0, 'f1 f2 g0', 756, 615],
  [1, 'f1 f2 f5', 305, 606], [1, 'f1 f3 f5', 342, 918], [1, 'f2 f5 g0', 222, 438], [1, 'f1 f2 g0', 539, 531], [1, 'f1 f4 g0', 746, 654], [1, 'f1 f3 f4', 725, 772], [1, 'f0 f5 g0', 196, 474], [1, 'f0 f3 f5', 206, 615]];
const THUMB = 20; // pixels of a drawn photo each way: 5 px on a phone, where the photo is about 520 px long

test('corners a person marked on a real Skewb are measured, whatever the size of the photo behind them', () => {
  for (const long of [1231, 1400, 1640]) {
    const points = MARKED.map(([block, id, x, y]) => ({ block, id, x: x - 461 + long * 0.375, y: y - 138 })), r = solve({ puzzle: 'skewb', axis: 'a0', gaps: [0], points, width: long * 0.75, height: long });
    assert.ok(r.ok, `${long} ${r.problem}`); const [{ angle, error }] = r.pairs, twist = Math.min(angle % 120, 120 - (angle % 120));
    assert.ok(Math.abs(twist - 57) < 2 || Math.abs(twist - 63) < 2, `${long}: ${angle}`); assert.ok(error < 4, `${long}: ± ${error}`);
    assert.equal(verdict([{ ...r.pairs[0], angle: 63 }]).kind, 'unsure');
  }
});
// Two more pictures of a phone (2026-12-30, 22:16 and 22:19), refused there by the version before.
const MORE = [
  [[0, 'f0 f2 f5', 330, 265], [0, 'f0 f2 f4', 647, 267], [0, 'f2 f5 g0', 405, 477], [0, 'f1 f2 f4', 796, 649], [0, 'f1 f2 g0', 688, 681],
    [1, 'f1 f2 f5', 168, 529], [1, 'f1 f3 f5', 233, 845], [1, 'f1 f3 f4', 652, 855], [1, 'f1 f2 g0', 400, 517], [1, 'f1 f4 g0', 668, 733], [1, 'f2 f5 g0', 213, 403]],
  [[0, 'f0 f3 f4', 543, 347], [0, 'f0 f2 f4', 357, 287], [0, 'f1 f2 f4', 180, 573], [0, 'f3 f4 g0', 446, 515], [0, 'f1 f4 g0', 230, 622], [0, 'f0 f3 g0', 645, 445],
    [1, 'f0 f3 f5', 663, 592], [1, 'f1 f3 f5', 578, 848], [1, 'f1 f3 f4', 237, 754], [1, 'f0 f3 g0', 470, 545], [1, 'f3 f4 g0', 248, 657], [1, 'f0 f5 g0', 667, 481]]];
test('two more real Skewbs marked by a person are measured', () => {
  for (const [i, marks] of MORE.entries()) for (const long of [1231, 1640]) {
    const r = solve({ puzzle: 'skewb', axis: 'a0', gaps: [0], points: marks.map(([block, id, x, y]) => ({ block, id, x: x - 461 + long * 0.375, y: y - 138 })), width: long * 0.75, height: long });
    assert.ok(r.ok, `${i} ${long} ${r.problem}`); assert.ok(r.pairs[0].error < 4, `${i} ${long}: ± ${r.pairs[0].error}`);
  }
});
for (const puzzle of ['skewb', '333', 'pyram', 'minx']) test(`marks a thumb can make are not refused, and the angle stays inside its own band: ${puzzle}`, () => {
  const rnd = random(11), n = 60; let refused = 0, outside = 0, wrong = 0;
  for (let i = 0; i < n; i++) {
    const a = PUZZLES[puzzle].axes[i % PUZZLES[puzzle].axes.length], { limit } = limitFor(puzzle, a.kind), want = limit + 30 * rnd.next() - 15;
    const r = run({ puzzle, axis: a.id, gaps: [0], turns: [want, 0], tilt: 25 + 25 * rnd.next(), around: 360 * rnd.next(), roll: 360 * rnd.next(), noise: THUMB, rnd });
    if (!r.ok) { refused++; continue; }
    if (Math.abs(r.pairs[0].angle - want) > Math.max(3, r.pairs[0].error)) outside++;
    if (!verdict(r.pairs).possible.includes(want > limit ? 'plus2' : 'ok')) wrong++;
  }
  assert.ok(refused <= 0.1 * n, `refused ${refused} of ${n}`); assert.ok(outside <= 0.1 * n, `outside ${outside} of ${n}`); assert.ok(wrong <= 0.05 * n, `clear but wrong ${wrong} of ${n}`);
});
test('two corners mixed up are still refused', () => {
  for (const puzzle of ['skewb', '333']) {
    const points = photo({ puzzle, axis: PUZZLES[puzzle].axes[0].id, gaps: [0], turns: [50, 0], tilt: 40, around: 25 });
    for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) if (points[i].block === points[j].block) {
      const mixed = points.map((p, k) => (k === i ? { ...p, id: points[j].id } : k === j ? { ...p, id: points[i].id } : p));
      assert.equal(run({ puzzle, axis: PUZZLES[puzzle].axes[0].id, gaps: [0], points: mixed }).ok, false, `${puzzle} ${points[i].id} / ${points[j].id}`);
    }
  }
});
test('a point is named only when the others fit without it', () => {
  const o = { puzzle: 'skewb', axis: 'a0', gaps: [0], turns: [50, 0], tilt: 40, around: 25 }, points = photo(o), move = (list) => points.map((p, i) => (list.includes(i) ? { ...p, x: p.x + (i % 2 ? 150 : -150), y: p.y + 120 } : p));
  const one = run({ ...o, points: move([2]) }), many = run({ ...o, points: move([1, 2, 4, 7]) });
  assert.equal(one.problem, 'bad-fit'); assert.deepEqual(one.worst, { block: points[2].block, id: points[2].id });
  assert.equal(many.problem, 'bad-fit'); assert.equal(many.worst, null);
  for (const lang of ['th', 'en']) assert.ok(TEXT[lang]['mark.badall'], lang);
});
