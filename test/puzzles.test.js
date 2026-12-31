import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES, blocks, visiblePoints } from '../src/puzzles.js';
import { RULES, limitFor } from '../src/rules.js';

const len = (v) => Math.hypot(...v);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const allGaps = (axis) => axis.cuts.map((_, i) => i);

test('every puzzle with a limit has a shape, and no other', () => {
  assert.deepEqual(Object.keys(PUZZLES).sort(), Object.keys(RULES.limits).sort());
});
test('faces, axes and layers match the real puzzles', () => {
  // faces, [axes, layers along each]
  const real = {
    222: [6, [[3, 2]]], 333: [6, [[3, 3]]], 444: [6, [[3, 4]]], 555: [6, [[3, 5]]], 666: [6, [[3, 6]]], 777: [6, [[3, 7]]],
    minx: [12, [[6, 3]]], pyram: [4, [[4, 3]]], skewb: [6, [[4, 2]]], fto: [8, [[4, 3]]], sq1: [6, [[1, 3], [1, 2]]],
  };
  for (const [id, [faces, groups]] of Object.entries(real)) {
    const p = PUZZLES[id];
    assert.equal(p.faces.length, faces, id);
    assert.equal(p.axes.length, groups.reduce((n, [k]) => n + k, 0), id);
    for (const [count, layers] of groups) assert.equal(p.axes.filter((a) => a.cuts.length + 1 === layers).length, count, id);
  }
});
test('every axis has a limit, a unit direction and cuts from one end to the other', () => {
  for (const [id, p] of Object.entries(PUZZLES)) for (const a of p.axes) {
    assert.ok(limitFor(id, a.kind).limit > 0);
    assert.ok(Math.abs(len(a.dir) - 1) < 1e-12);
    assert.deepEqual(a.cuts, [...a.cuts].sort((x, y) => y - x), id);
  }
});
test('the outline has the corners of the real solid', () => {
  const corners = { 333: 8, minx: 20, pyram: 4, skewb: 8, fto: 6, sq1: 8 };
  for (const [id, n] of Object.entries(corners)) {
    const [whole] = blocks(id, PUZZLES[id].axes[0].id, []);
    assert.equal(whole.points.length, n, id);
  }
});
test('a turn by one move maps every block onto itself', () => {
  // Square-1 changes shape, so its layers only do this at their own angles
  const step = { minx: 72, pyram: 120, skewb: 120, fto: 120 };
  for (const [id, p] of Object.entries(PUZZLES)) for (const a of p.axes) {
    const deg = id === 'sq1' ? (a.kind === 'ud' ? 90 : 180) : step[id] ?? 90;
    const t = (deg * Math.PI) / 180, [x, y, z] = a.dir;
    const turn = (v) => {
      const k = dot(a.dir, v) * (1 - Math.cos(t)), c = [y * v[2] - z * v[1], z * v[0] - x * v[2], x * v[1] - y * v[0]];
      return v.map((q, i) => q * Math.cos(t) + c[i] * Math.sin(t) + a.dir[i] * k);
    };
    if (id === 'sq1' && a.kind === 'slash') continue;
    for (const b of blocks(id, a.id, allGaps(a))) for (const q of b.points) {
      const to = turn(q.at);
      assert.ok(b.points.some((r) => len(r.at.map((c, i) => c - to[i])) < 1e-9), `${id} ${a.id} ${b.layers}`);
    }
  }
});
test('layers that are still aligned are one block', () => {
  const b = blocks('777', PUZZLES[777].axes[0].id, [1]);
  assert.deepEqual(b.map((x) => x.layers), [[0, 1], [2, 3, 4, 5, 6]]);
  assert.ok(b.every((x) => x.points.length === 8));
});
test('point ids are unique in a block and stay the same between calls', () => {
  for (const [id, p] of Object.entries(PUZZLES)) for (const a of p.axes) {
    const one = blocks(id, a.id, allGaps(a)), two = blocks(id, a.id, allGaps(a));
    assert.deepEqual(one, two);
    for (const b of one) assert.equal(new Set(b.points.map((q) => q.id)).size, b.points.length);
  }
});
test('from straight above a 3x3 only the top corners of the top layer are in view', () => {
  const a = PUZZLES[333].axes.find((x) => x.dir[2] === 1);
  const [top, rest] = blocks('333', a.id, [0]);
  const seen = visiblePoints('333', top, a, 0, [0, 0, 10]);
  assert.equal(seen.length, 4);
  assert.ok(seen.every((q) => q.at[2] === 1));
  assert.equal(visiblePoints('333', rest, a, 0, [0, 0, 10]).length, 0);
});
test('unknown puzzles, axes and gaps are refused', () => {
  assert.throws(() => blocks('clock', 'x', []), /clock/);
  assert.throws(() => blocks('333', 'nope', []), /nope/);
  assert.throws(() => blocks('333', PUZZLES[333].axes[0].id, [2]), /gap/);
});

test('the tip of a Pyraminx is as long as on a real one', () => {
  // Seen by eye on 4 photos of one puzzle (31 Dec 2026): along the bottom edge, from corner to corner, the seams of both tips. x in the pixels of each picture.
  const share = [[80, 385, 732, 948], [38, 258, 612, 955], [172, 457, 780, 970], [22, 225, 560, 885]].map(([from, a, b, to]) => {
    const odds = [a, b].map((x) => (x - from) / (to - x)), r = Math.sqrt(odds[0] / odds[1]); return r / (1 + r); // both tips are the same size, which gives the perspective
  });
  const measured = share.reduce((n, x) => n + x, 0) / share.length, { cuts } = PUZZLES.pyram.axes[0]; // a corner is 3 from the centre, the face across 1
  assert.ok(Math.max(...share) - Math.min(...share) < 0.015, `${share}`);
  assert.ok(Math.abs((3 - cuts[0]) / 4 - measured) <= 0.022, `${(3 - cuts[0]) / 4}, measured ${measured}`);
});
test('FR-019: hollow edges move only what lies between the corners of a Skewb', () => {
  const [flat] = blocks('skewb', 'a0', [0]), [hollow] = blocks('skewb', 'a0', [0], true), far = (b) => b.points.filter((q) => q.faces.length === 3).map((q) => q.at);
  assert.deepEqual(far(hollow), far(flat)); assert.equal(hollow.points.length, flat.points.length + 3, 'and the middle of its 3 whole edges');
  for (const q of hollow.points.filter((x) => x.faces.length === 2)) assert.ok(Math.max(...q.at.map(Math.abs)) < 0.97, q.id);
  assert.deepEqual(blocks('333', 'a0', [0], true), blocks('333', 'a0', [0]));
});
