import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES } from '../src/puzzles.js';
import { solve } from '../src/solve.js';
import { limitFor } from '../src/rules.js';
import { WIDTH, HEIGHT, near, photo, run } from './photo.js';
test('3x3 with the top layer at 52°, seen from many sides', () => {
  const axis = PUZZLES[333].axes[2].id;
  for (const tilt of [15, 35, 55]) for (const around of [0, 70, 140, 250]) for (const roll of [0, 90, 200]) {
    const r = run({ puzzle: '333', axis, gaps: [0], turns: [52, 0], tilt, around, roll });
    assert.ok(r.ok, `${tilt} ${around} ${roll} ${r.problem}`);
    near(r.pairs[0].angle, 52, 0.05, `${tilt} ${around} ${roll}`);
  }
});
test('TC-02: 40° and 50° are told apart, in both directions', () => {
  const axis = PUZZLES[333].axes[2].id;
  for (const t of [40, 50, -40, -50, 90, 130, 180]) near(run({ puzzle: '333', axis, gaps: [0], turns: [t, 0] }).pairs[0].angle, Math.abs(t), 0.05);
});
test('every puzzle on every axis', () => {
  for (const [puzzle, p] of Object.entries(PUZZLES)) for (const a of p.axes) {
    const { limit, rule } = limitFor(puzzle, a.kind);
    const r = run({ puzzle, axis: a.id, gaps: [0], turns: [limit - 5, 0] });
    assert.ok(r.ok, `${puzzle} ${a.id} ${r.problem}`);
    near(r.pairs[0].angle, limit - 5, 0.05, `${puzzle} ${a.id}`);
    assert.equal(r.pairs[0].limit, limit);
    assert.equal(r.pairs[0].rule, rule);
  }
});
test('TC-07: angles are between neighbours, not from the table', () => {
  const r = run({ puzzle: '333', axis: PUZZLES[333].axes[2].id, gaps: [0, 1], turns: [30, -20, 0] });
  near(r.pairs[0].angle, 50, 0.05); near(r.pairs[1].angle, 20, 0.05);
});
test('gaps that a person saw as aligned are reported as 0°', () => {
  const r = run({ puzzle: '777', axis: PUZZLES[777].axes[2].id, gaps: [1], turns: [50, 0] });
  assert.equal(r.pairs.length, 6);
  near(r.pairs[1].angle, 50, 0.05);
  for (const i of [0, 2, 3, 4, 5]) assert.deepEqual([r.pairs[i].angle, r.pairs[i].seen, r.pairs[i].byEye], [0, true, true]);
});
test('a block without points is out of sight, never 0°', () => {
  const o = { puzzle: 'minx', axis: PUZZLES.minx.axes[0].id, gaps: [0, 1], turns: [50, 0, 0] };
  const r = run({ ...o, points: photo(o).filter((q) => q.block !== 2) });
  assert.ok(r.ok);
  near(r.pairs[0].angle, 50, 0.05);
  assert.equal(r.pairs[1].seen, false);
  assert.equal(r.pairs[1].angle, null);
});
test('the phone\'s focal length may be 15% off', () => {
  for (const focal of [2550, 3450]) near(run({ puzzle: '333', axis: PUZZLES[333].axes[2].id, gaps: [0], turns: [48, 0], focal }).pairs[0].angle, 48, 0.5, focal);
});
test('a point on the wrong corner gives no angle and is named', () => {
  const o = { puzzle: '333', axis: PUZZLES[333].axes[2].id, gaps: [0], turns: [52, 0] };
  const points = photo(o); points[1].x += 260; points[1].y -= 180;
  const r = run({ ...o, points });
  assert.equal(r.ok, false);
  assert.equal(r.problem, 'bad-fit');
  assert.deepEqual(r.worst, { block: points[1].block, id: points[1].id });
});
test('too few points are refused', () => {
  const o = { puzzle: '333', axis: PUZZLES[333].axes[2].id, gaps: [0], turns: [52, 0] };
  assert.equal(run({ ...o, points: photo(o).slice(0, 3) }).problem, 'few-points');
  assert.equal(run({ ...o, points: [] }).problem, 'few-points');
});
test('unknown points are an error of the caller', () => {
  assert.throws(() => run({ puzzle: '333', axis: PUZZLES[333].axes[2].id, gaps: [0], points: [{ block: 0, id: 'nope', x: 1, y: 1 }] }), /nope/);
});
test('a gap the person could not see is never taken as aligned', () => {
  const o = { puzzle: 'minx', axis: PUZZLES.minx.axes[0].id, gaps: [0], turns: [20, 0] };
  const r = solve({ ...o, points: photo(o), hidden: [1], width: WIDTH, height: HEIGHT });
  near(r.pairs[0].angle, 20, 0.05);
  assert.deepEqual([r.pairs[1].seen, r.pairs[1].angle], [false, null]);
});
