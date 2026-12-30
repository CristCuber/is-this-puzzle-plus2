import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/marks.js';
import { PUZZLES } from '../src/puzzles.js';
import { axisOptions, inside } from '../src/pose.js';
import { guideAt } from '../src/view.js';

const IDS = Object.keys(PUZZLES);
/** How many of ten twists show one colour side on both parts. */
const comparable = (id, i) => [-75, -60, -45, -30, -15, 15, 30, 45, 60, 75].filter((a) => {
  const m = M.setOption(M.newMarks(id), i), turns = m.pose.turns.map((t) => (Math.abs(t) > 1e-9 ? (a * Math.PI) / 180 : 0));
  return M.colourSpots({ ...m, pose: { ...m.pose, turns } }, m.gaps.indexOf('turned'));
}).length;

test('FR-003: the side shown first can be measured, for every puzzle', () => {
  for (const id of IDS) assert.ok(comparable(id, 0) >= 9, `${id}: colours can be compared in ${comparable(id, 0)} of 10 twists`);
});
test('FR-003: a Skewb side where one half hides the other comes last, and all sides are still there', () => {
  const list = axisOptions('skewb'); assert.equal(list.length, 4); assert.equal(new Set(list.map((o) => o.axis)).size, 4);
  const good = list.map((_, i) => comparable('skewb', i)); assert.equal(Math.min(...good), good.at(-1), good.join());
});
test('FR-003: the outline shows the pieces: lines on the outer faces, from edge to edge', () => {
  for (const id of IDS) for (const i of M.sides(M.newMarks(id))) {
    const faces = M.drawing(M.setOption(M.newMarks(id), i));
    assert.ok(faces.some((f) => f.seams.length), `${id} ${i} has no lines`);
    for (const f of faces) {
      if (f.face === null) assert.equal(f.seams.length, 0);
      for (const s of f.seams) {
        assert.equal(s.length, 2); assert.ok(Math.hypot(s[0].u - s[1].u, s[0].v - s[1].v) > 1e-4, `${id} ${i} a line without length`);
        assert.ok(inside(f.points, (s[0].u + s[1].u) / 2, (s[0].v + s[1].v) / 2), `${id} ${i} line outside its face`);
      }
    }
  }
  const top = M.drawing(M.newMarks('333')).find((f) => f.turned && f.points.length === 4 && f.seams.length === 4); assert.ok(top, '3x3 top face has 4 lines');
});
test('FR-003: only the part that is off is marked as turned', () => {
  for (const id of IDS) for (const i of M.sides(M.newMarks(id))) for (const list of [M.drawing(M.setOption(M.newMarks(id), i)), M.layerOutlines(M.setOption(M.newMarks(id), i))]) assert.deepEqual([...new Set(list.map((f) => f.turned))].sort(), [false, true], `${id} ${i}`);
});
test('FR-003: what a nearer part covers is not drawn', async () => {
  const { sketch } = await import('../src/sketch.js');
  const faces = M.drawing(M.newMarks('skewb')), svg = sketch(faces, (q) => [q.u * 100, q.v * 100], { id: 'x' });
  assert.equal((svg.match(/<mask /g) ?? []).length, 2); assert.match(svg, /<g mask="url\(#x0\)">/);
  const first = svg.match(/<mask id="x0".*?<\/mask>/s)[0], last = svg.match(/<mask id="x1".*?<\/mask>/s)[0], near = faces.at(-1).block;
  assert.equal((first.match(/fill="#000"/g) ?? []).length, faces.filter((f) => f.block === near).length); assert.doesNotMatch(last, /fill="#000"/);
  assert.match(svg, /#bfe8ea/); assert.doesNotMatch(svg, /NaN|undefined/);
});
test('a puzzle with one gap has nothing more to choose about layers', () => {
  assert.ok(M.oneGap(M.newMarks('222'))); assert.ok(M.oneGap(M.newMarks('skewb')));
  for (const id of ['333', 'minx', 'pyram', 'sq1', 'fto', '777']) assert.ok(!M.oneGap(M.newMarks(id)), id);
  assert.ok(!M.oneGap(M.newMarks('skewb', { kind: 'a', flip: false, wanted: [0], known: [] }))); // an added photo has to match the first
});
test('FR-003: the outline stays above the arrows at the foot of the camera, for every side', () => {
  for (const id of IDS) for (const i of M.sides(M.newMarks(id))) for (const [w, h] of [[390, 520], [390, 400], [320, 300]]) {
    const at = guideAt(w, h, 26, 48), ys = M.drawing(M.setOption(M.newMarks(id), i)).flatMap((f) => f.points.map((q) => at(q)[1]));
    assert.ok(Math.min(...ys) >= 26 && Math.max(...ys) <= h - 26 - 48, `${id} ${i} ${w}x${h}`);
  }
});
