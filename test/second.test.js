import test from 'node:test';
import assert from 'node:assert/strict';
import { axisOptions } from '../src/pose.js';
import { PUZZLES, axisOf } from '../src/puzzles.js';
import { secondSide } from '../src/second.js';
import { dot } from '../src/vec.js';
import { draw, drawSides, poseOf } from './draw.js';

const { axes } = PUZZLES.minx, outward = ({ axis, gap }) => { const a = axes.find((x) => x.id === axis); return a.dir.map((x) => x * (a.cuts[gap] < 0 ? -1 : 1)); };
const SIDES = axes.flatMap((a) => a.cuts.map((_, gap) => ({ axis: a.id, gap })));
/** The sides that share no piece with this one and are not across from it, best in view first. */
const apart = (side, pose) => SIDES.filter((s) => { const m = dot(outward(s), outward(side)); return m < 0.3 && m > -0.9; }).sort((a, b) => dot(outward(a), pose.fwd) - dot(outward(b), pose.fwd));
// where a person has put the points: the first side as measured, a little beside where it really is
const seen = (pose, { u = 0.012, size = 1.006 } = {}) => ({ ...pose, t: [pose.t[0] + u * pose.t[2] * 0.2, pose.t[1], pose.t[2] / size] });
const middle = (faces) => { const q = faces.flatMap((f) => f.points); return [q.reduce((n, p) => n + p.u, 0) / q.length, q.reduce((n, p) => n + p.v, 0) / q.length]; };

// the last one is seen almost from its edge, like on a real clip: turned or not, it looks much the same there
for (const [option, first, nth, turn, more] of [[0, 40, 0, 30], [0, -30, 0, -34], [1, 35, 0, 22], [2, 44, 1, 33], [3, 31, 1, 35, { tilt: -5, lean: -7, size: 1 }]]) {
  test(`FR-014: a second side that is off is found: side ${option} by ${first}°, another by ${turn}°`, () => {
    const o = axisOptions('minx')[option], gap = o.nearGap(2), pose = poseOf('minx', option, [gap], { twists: [first], ...more }), side = { axis: o.axis, gap };
    // poseOf gives the pose of the last part; here gap 0 is off, so that is the part that stays
    assert.equal(gap, 0);
    const other = apart(side, pose)[nth], picture = drawSides('minx', { ...pose, turns: [0] }, [{ ...side, turn: first }, { ...other, turn }]);
    const s = secondSide(picture, { puzzle: 'minx', option, gaps: [gap], pose: seen(pose) });
    assert.ok(s, 'found');
    assert.ok(dot(s.dir, outward(other)) > 0.99, 'the right side');
    const off = Math.abs(((((s.angle - turn * (axisOf('minx', other.axis).cuts[other.gap] < 0 ? -1 : 1)) % 72) + 108) % 72) - 36); assert.ok(off < 4, `${s.angle}, true ${turn}`);
    assert.ok(s.faces.length && s.faces.every((f) => f.points.length > 2 && f.points.every((q) => Number.isFinite(q.u) && Number.isFinite(q.v))));
    const [u, v] = middle(s.faces); assert.ok(Math.abs(u) < 0.4 && Math.abs(v) < 0.4);
  });
}
test('FR-014: no second side where there is none', () => {
  for (const [option, twist, more] of [[0, 40], [1, 33, { tilt: -8, size: 0.95 }], [2, -26], [3, 45, { lean: 9 }]]) {
    const gap = axisOptions('minx')[option].nearGap(2), pose = poseOf('minx', option, [gap], { twists: [twist], ...more });
    assert.equal(secondSide(draw('minx', option, [gap], pose), { puzzle: 'minx', option, gaps: [gap], pose: seen(pose) }), null, `side ${option}`);
  }
});
test('FR-014: a layer that is split off but not turned, or both layers of one axis turned, is no second side', () => {
  const pose = poseOf('minx', 0, [0, 1], { twists: [35, 0] });
  assert.equal(secondSide(draw('minx', 0, [0, 1], pose), { puzzle: 'minx', option: 0, gaps: [0, 1], pose: seen(pose) }), null);
  const both = poseOf('minx', 0, [0, 1], { twists: [35, -30] });
  assert.equal(secondSide(draw('minx', 0, [0, 1], both), { puzzle: 'minx', option: 0, gaps: [0, 1], pose: seen(both) }), null);
});
test('FR-014: only a Megaminx is looked at this way', () => {
  const pose = poseOf('333', 0, [0], { twists: [30] });
  assert.equal(secondSide(draw('333', 0, [0], pose), { puzzle: '333', option: 0, gaps: [0], pose }), null);
});
test('the drawing for these tests: nothing turned twice looks like the usual drawing', () => {
  const pose = poseOf('minx', 0, [0], { twists: [30] }), a = drawSides('minx', pose, [{ axis: axisOptions('minx')[0].axis, gap: 0, turn: 30 }]).data, b = draw('minx', 0, [0], pose).data;
  let other = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) other++;
  assert.ok(other / (a.length / 4) < 0.004, `${other} pixels`);
});
