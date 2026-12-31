// What a person compares on the check screen: two lettered circles for every gap that is off, and the colour the app reads in them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compare, nextPairing } from '../src/compare.js';
import * as M from '../src/marks.js';
import { inside } from '../src/pose.js';
import { draw, poseOf, sampler } from './draw.js';

const marked = (puzzle, gaps, twists) => { const pose = poseOf(puzzle, 0, gaps, { twists }), s = sampler(draw(puzzle, 0, gaps, pose)); return { m: M.placed(M.newMarks(puzzle), { gaps, pose, option: 0 }, s), s }; };
const flat = (r) => r.list.flatMap((c) => c.spots);
const gapOf = (a, b) => Math.hypot(a.u - b.u, a.v - b.v);

test('FR-006: one gap off: circles A and B on one side of the puzzle, one above the gap and one below, with the colour by name', () => {
  const { m, s } = marked('333', [0], [40]), r = compare(m, s);
  assert.equal(r.list.length, 1); const [c] = r.list;
  assert.deepEqual(c.spots.map((q) => q.letter), ['A', 'B']); assert.equal(c.gap, 0);
  assert.equal(typeof c.name, 'string');
  assert.equal(r.agreed, true);
  c.spots.forEach((q, i) => assert.ok(M.outline(m).some((f) => f.block === i && f.face !== null && inside(f.points, q.u, q.v)), q.letter));
});
test('FR-006: two gaps off: A and B, then C and D, and no circle on another one', () => {
  for (const [puzzle, gaps] of [['333', [0, 1]], ['555', [0, 2]], ['777', [0, 1]]]) {
    const { m, s } = marked(puzzle, gaps, [35, 45]), apart = 0.05, r = compare(m, s, { apart });
    assert.deepEqual(flat(r).map((q) => q.letter), ['A', 'B', 'C', 'D']);
    const all = flat(r); all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(gapOf(a, b) >= (puzzle === '777' ? 0.03 : apart), `${puzzle} ${a.letter}${b.letter} ${gapOf(a, b)}`)));
  }
});
test('FR-006: circles keep away from the points where they can', () => {
  const { m, s } = marked('333', [0], [40]), r = compare(m, s, { apart: 0.04 });
  for (const q of flat(r)) for (const p of m.pins) assert.ok(gapOf(p, q) >= 0.04, q.letter);
});
test('FR-006: the app does not say that colours agree when it cannot tell, or when they differ', () => {
  const { m } = marked('333', [0], [40]), at = (above, below) => { const spots = M.colourSpots(m, 0); return (u, v) => (spots.a.some((q) => q[0] === u && q[1] === v) ? above : below); };
  const say = (a, b) => { const r = compare(m, at(a, b)); return [r.agreed, r.list[0].name]; };
  assert.deepEqual(say([190, 30, 35], [10, 60, 130]), [false, null]); // red and blue
  assert.deepEqual(say([190, 30, 35], [235, 90, 25]), [false, null]); // red and orange
  assert.deepEqual(say([90, 88, 91], [92, 90, 90]), [false, null]); // no name for either
  assert.deepEqual(say([10, 60, 130], [12, 60, 120]), [true, 'blue']);
  assert.deepEqual(say([159, 48, 6], [148, 60, 40]), [true, 'orange']); // from a real photo: the second one has no name in that light, but is the same colour
});
test('FR-006: a gap without a side in view on both parts is not agreed', () => {
  const { m, s } = marked('333', [0], [40]), r = compare({ ...m, pose: { ...m.pose, turns: [Math.PI, 0] } }, s);
  const c = r.list[0]; if (!c.spots.length) assert.equal(r.agreed, false);
  assert.equal(compare({ ...m, gaps: ['aligned', 'aligned'] }, s).agreed, false); // nothing off, nothing agreed
});
test('FR-006: after "not a pair" comes the next pairing that can be seen, not an empty one', () => {
  const { m, s } = marked('333', [0], [40]); let now = m; const seen = [];
  for (let i = 0; i < 4; i++) { now = nextPairing(now, 0); seen.push(!!M.colourSpots(now, 0)); }
  const all = [0, 1, 2, 3].reduce((l) => [...l, M.rematch(l.at(-1), 0)], [m]).slice(0, 4).map((x) => !!M.colourSpots(x, 0));
  assert.ok(all.includes(false) && all.filter(Boolean).length > 1, `${all}`); // some pairings cannot be seen in this picture
  assert.ok(seen.every(Boolean), `${seen}`); assert.notDeepEqual(nextPairing(m, 0).pins, m.pins); assert.ok(s);
});
