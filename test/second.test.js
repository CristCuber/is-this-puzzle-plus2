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
test('FR-032: tips of a Pyraminx that are off as well are found, and none where there is none', () => {
  const o = axisOptions('pyram')[0], dirOf = (id) => axisOf('pyram', id).dir, task = (pose) => ({ puzzle: 'pyram', option: 0, gaps: [1], pose: seen(pose) });
  const tips = PUZZLES.pyram.axes.filter((a) => a.id !== o.axis).map((a) => ({ axis: a.id, gap: 0 }));
  for (const twist of [35, -30]) {
    const pose = poseOf('pyram', 0, [1], { twists: [twist] }), layer = { axis: o.axis, gap: 1, turn: twist }, list = [...tips].sort((a, b) => dot(dirOf(a.axis), pose.fwd) - dot(dirOf(b.axis), pose.fwd));
    assert.equal(secondSide(drawSides('pyram', { ...pose, turns: [0] }, [layer]), task(pose)), null, `${twist}: none`);
    for (const turn of [45, -45]) { const s = secondSide(drawSides('pyram', { ...pose, turns: [0] }, [layer, { ...list[0], turn }]), task(pose)); assert.ok(s, `${twist}/${turn}: found`); assert.ok(dot(s.dir, dirOf(list[0].axis)) > 0.99); assert.ok(s.faces.length);
      assert.ok(Math.abs(((s.pose.turns[0] - s.pose.turns[1]) * 180) / Math.PI - twist) < 4, `${twist}/${turn}: the layer that was measured keeps its angle`); }
    const both = secondSide(drawSides('pyram', { ...pose, turns: [0] }, [layer, { ...list[0], turn: 45 }, { ...list[1], turn: -45 }]), task(pose));
    assert.equal(both?.dirs.length, 2, `${twist}: both`);
  }
});
test('FR-032: a tip of a Pyraminx is found with shine over one of its corners, and shine alone is no tip that is off', () => {
  const o = axisOptions('pyram')[0], tips = PUZZLES.pyram.axes.filter((a) => a.id !== o.axis);
  const shine = ({ data, width, height }, { u, v }, r) => { // a white spot, its size as a share of the picture
    const long = Math.max(width, height), x0 = u * long + width / 2, y0 = v * long + height / 2, out = Uint8ClampedArray.from(data);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (Math.hypot(x - x0, y - y0) < r * long) out.fill(235, (y * width + x) * 4, (y * width + x) * 4 + 3);
    return { data: out, width, height };
  };
  for (const twist of [35, -45]) {
    const pose = poseOf('pyram', 0, [1], { twists: [twist] }), near = [...tips].sort((a, b) => dot(a.dir, pose.fwd) - dot(b.dir, pose.fwd))[0], task = { puzzle: 'pyram', option: 0, gaps: [1], pose: seen(pose) };
    const picture = (turn) => drawSides('pyram', { ...pose, turns: [0] }, [{ axis: o.axis, gap: 1, turn: twist }, ...(turn ? [{ axis: near.id, gap: 0, turn }] : [])]);
    const { points } = secondSide(picture(45), task).faces.reduce((a, b) => { const size = ({ points: q }) => Math.abs(q.reduce((n, p, i) => { const r = q[(i + 1) % q.length]; return n + p.u * r.v - r.u * p.v; }, 0)); return size(b) > size(a) ? b : a; });
    const r = 0.35 * Math.hypot(points[0].u - points[1].u, points[0].v - points[1].v);
    points.forEach((corner, i) => {
      const s = secondSide(shine(picture(45), corner, r), task);
      assert.ok(s, `${twist}, corner ${i}: found`); assert.ok(dot(s.dir, near.dir) > 0.99); assert.ok(Math.abs(s.angle - 45) < 5, `${s.angle}`);
      assert.equal(secondSide(shine(picture(0), corner, r), task), null, `${twist}, corner ${i}: none`);
    });
  }
});
test('FR-032: a tip of a Pyraminx that is off by little is not told: real photos with no tip off were read as up to 17 degrees', () => {
  const o = axisOptions('pyram')[0], tips = PUZZLES.pyram.axes.filter((a) => a.id !== o.axis);
  for (const twist of [35, -45]) for (const [turn, told] of [[17, false], [-17, false], [24, true], [-24, true]]) {
    const pose = poseOf('pyram', 0, [1], { twists: [twist] }), near = [...tips].sort((a, b) => dot(a.dir, pose.fwd) - dot(b.dir, pose.fwd))[0];
    const s = secondSide(drawSides('pyram', { ...pose, turns: [0] }, [{ axis: o.axis, gap: 1, turn: twist }, { axis: near.id, gap: 0, turn }]), { puzzle: 'pyram', option: 0, gaps: [1], pose: seen(pose) });
    assert.equal(!!s, told, `${twist}/${turn}: ${s?.angle}`);
  }
});
test('FR-014: a cube is not looked at this way', () => {
  const pose = poseOf('333', 0, [0], { twists: [30] });
  assert.equal(secondSide(draw('333', 0, [0], pose), { puzzle: '333', option: 0, gaps: [0], pose }), null);
});
test('the drawing for these tests: nothing turned twice looks like the usual drawing', () => {
  const pose = poseOf('minx', 0, [0], { twists: [30] }), a = drawSides('minx', pose, [{ axis: axisOptions('minx')[0].axis, gap: 0, turn: 30 }]).data, b = draw('minx', 0, [0], pose).data;
  let other = 0;
  for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) other++;
  assert.ok(other / (a.length / 4) < 0.004, `${other} pixels`);
});
