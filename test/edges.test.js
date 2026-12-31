import test from 'node:test';
import assert from 'node:assert/strict';
import { edgeMap, misplaced, strokes, unexplained } from '../src/edges.js';
import { axisOptions, withSeams } from '../src/pose.js';
import { D, H, W, draw, poseOf } from './draw.js';

const flat = (w, h, paint) => { const data = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set([...paint(x, y), 255], 4 * (y * w + x)); return { data, width: w, height: h }; };
const line = (at, angle) => [[at[0], at[1], angle, 1]];

test('edges: a line is found where it is, for its own direction and not for the one across it', () => {
  const E = edgeMap(flat(96, 96, (x) => (x < 48 ? [30, 30, 30] : [220, 220, 220])), 1), u = -0.5 / 96;
  // a stroke is given by the direction across it: 0 is a line from top to bottom
  assert.ok(misplaced(E, line([u, 0], 0), 0.05) < 0.25);
  assert.equal(misplaced(E, line([u + 0.2, 0], 0), 0.05), 1);
  assert.equal(misplaced(E, line([u, 0], Math.PI / 2), 0.05), 1);
});
test('edges: nothing is found on an even picture, and places outside it count as wrong', () => {
  const E = edgeMap(flat(96, 96, () => [120, 120, 120]), 1);
  assert.equal(E.list.length, 0);
  assert.equal(misplaced(E, line([0, 0], 0), 0.05), 1);
  assert.equal(misplaced(E, line([3, 3], 0), 0.05), 1);
  assert.equal(misplaced(E, [], 0.05), 1);
});
test('edges: an outline fits the picture it was drawn from, both ways round, and a turned one does not', () => {
  const pose = poseOf('333', 0, [0], { twists: [35] }), { axis } = axisOptions('333')[0], E = edgeMap(draw('333', 0, [0], pose), 3);
  assert.deepEqual([E.w, E.h], [W / 3, H / 3]);
  const at = (p) => { const f = withSeams('333', axis, [0], p); return [misplaced(E, strokes(f), 0.02), unexplained(E, f)]; };
  const right = at(pose), wrong = at({ ...pose, turns: [pose.turns[0] + 30 * D, 0] });
  assert.ok(right[0] < 0.15, `${right}`); assert.ok(right[1] < 0.2, `${right}`);
  assert.ok(wrong[0] > 2 * right[0] && wrong[1] > right[1], `${right} ${wrong}`);
});
