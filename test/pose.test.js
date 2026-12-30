import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES, blocks } from '../src/puzzles.js';
import { solve } from '../src/solve.js';
import { axisOptions, startPose, handlesOf, outlines, follow } from '../src/pose.js';

const W = 3000, H = 4000, px = (h) => ({ block: h.block, id: h.id, x: W / 2 + h.u * H, y: H / 2 + h.v * H });
const each = (f) => { for (const id of Object.keys(PUZZLES)) for (const o of axisOptions(id)) f(id, o, `${id} ${o.axis}`); };
const gapFor = (o, id) => [o.nearGap(PUZZLES[id].axes.find((a) => a.id === o.axis).cuts.length)];

test('step: how far a layer turns until the shape looks the same again', () => {
  const want = { minx: 72, pyram: 120, skewb: 120, fto: 120 };
  for (const [id, p] of Object.entries(PUZZLES)) for (const a of p.axes) assert.equal(a.step, a.kind === 'slash' ? null : want[id] ?? 90, `${id} ${a.id}`);
});
test('every axis of every puzzle can be chosen', () => {
  for (const [id, p] of Object.entries(PUZZLES)) assert.deepEqual([...new Set(axisOptions(id).map((o) => o.axis))].sort(), p.axes.map((a) => a.id).sort(), id);
});
test('FR-003: the outline starts inside the photo, with 4 corners in view on both sides of the gap', () => each((id, o, name) => {
  const gaps = gapFor(o, id), pose = startPose(id, o, gaps), handles = handlesOf(id, o.axis, gaps, pose);
  for (const h of handles) assert.ok(Math.abs(h.u) < 0.36 && Math.abs(h.v) < 0.36, `${name} ${h.u} ${h.v}`);
  // a tip of a Pyraminx is a small pyramid: 3 of its 4 corners is all one can see from most sides
  for (const b of [0, 1]) assert.ok(handles.filter((h) => h.block === b).length >= (id === 'pyram' ? 3 : 4), `${name} block ${b}: ${handles.filter((h) => h.block === b).length}`);
}));
test('corners of the outline mean the same to the angle solver', () => each((id, o, name) => {
  const gaps = gapFor(o, id), pose = startPose(id, o, gaps);
  const r = solve({ puzzle: id, axis: o.axis, gaps, points: handlesOf(id, o.axis, gaps, pose).map(px), width: W, height: H });
  assert.ok(r.ok, `${name} ${r.problem}`);
  assert.ok(Math.abs(r.pairs[gaps[0]].angle - 20) < 0.1, `${name} ${r.pairs[gaps[0]].angle}`);
}));
test('a corner behind the turned layer is not offered', () => {
  const [o] = axisOptions('333'), pose = startPose('333', o, [0]);
  const seen = handlesOf('333', o.axis, [0], pose).filter((h) => h.block === 1);
  assert.ok(seen.length < blocks('333', o.axis, [0])[1].points.length - 1);
});
test('outlines are drawn from back to front and only show faces turned to the camera', () => {
  const [o] = axisOptions('333'), list = outlines('333', o.axis, [0], startPose('333', o, [0]));
  assert.deepEqual(list.map((f) => f.block), [...list.map((f) => f.block)].sort((a, b) => b - a));
  assert.equal(list.filter((f) => f.block === 0 && f.face !== null).length, 3);
  assert.ok(list.every((f) => f.points.length >= 3));
});
test('follow: marked corners stay where they were put and the rest comes along', () => each((id, o, name) => {
  const gaps = gapFor(o, id), start = startPose(id, o, gaps);
  // the same puzzle, standing a little differently, bigger, and turned 47° instead of 20°
  const c = Math.cos(0.3), s = Math.sin(0.3), rot = (v, w) => v.map((x, i) => x * c + w[i] * s), un = (v, w) => v.map((x, i) => -x * s + w[i] * c);
  const real = { ...start, right: rot(start.right, start.fwd), fwd: un(start.right, start.fwd), t: [0.4, -0.3, start.t[2] * 0.8], turns: start.turns.map((t) => ((Math.sign(t) * 47 * Math.PI) / 180)) };
  const target = handlesOf(id, o.axis, gaps, real), offered = new Set(handlesOf(id, o.axis, gaps, start).map((h) => `${h.block} ${h.id}`));
  const marks = [0, 1].flatMap((b) => target.filter((h) => h.block === b && offered.has(`${h.block} ${h.id}`)).slice(0, 5));
  let pose = start; const pins = [];
  for (const m of marks) { pins.push(m); pose = follow(id, o.axis, gaps, pose, pins); }
  const now = new Map(handlesOf(id, o.axis, gaps, pose).map((h) => [`${h.block} ${h.id}`, h]));
  for (const h of target) { const q = now.get(`${h.block} ${h.id}`); if (q) assert.ok(Math.hypot(q.u - h.u, q.v - h.v) < 0.03, `${name} ${h.block} ${h.id} is ${Math.hypot(q.u - h.u, q.v - h.v).toFixed(3)} away`); }
}));
test('follow: one marked corner pulls the outline there without tearing it', () => {
  const [o] = axisOptions('333'), start = startPose('333', o, [0]), h = handlesOf('333', o.axis, [0], start)[0];
  const pose = follow('333', o.axis, [0], start, [{ ...h, u: h.u + 0.1, v: h.v - 0.05 }]);
  const q = handlesOf('333', o.axis, [0], pose).find((x) => x.block === h.block && x.id === h.id);
  assert.ok(Math.hypot(q.u - h.u - 0.1, q.v - h.v + 0.05) < 0.005);
  assert.ok(pose.t[2] > start.t[2] / 2 && pose.t[2] < start.t[2] * 2);
});
