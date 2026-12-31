// A Skewb that is off has one shape for each direction, so its outline is turned to fit the photo instead of being picked from sides.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/marks.js';
import { dial } from '../src/dial.js';
import { axisOptions, turnedPose } from '../src/pose.js';
import { PUZZLES } from '../src/puzzles.js';
import { aim, circleIn, fromAim, moveAim, toScreen } from '../src/view.js';

const spins = Array.from({ length: 72 }, (_, i) => i * 5 - 180);
const points = (m) => M.drawing(m).flatMap((f) => f.points);
const start = M.newMarks('skewb');

test('only a Skewb is turned by hand, and it has one side to choose from', () => {
  for (const id of Object.keys(PUZZLES)) assert.equal(M.spins(M.newMarks(id)), id === 'skewb', id);
  assert.equal(M.sides(start).length, 1);
});
test('the outline stays inside the circle and fills it, however it is turned', () => {
  for (const hand of [1, -1]) for (const spin of spins) {
    const m = M.setTurn(start, { hand, spin, place: { u: 0.1, v: -0.05, r: 0.2 } }), far = Math.max(...points(m).map((q) => Math.hypot(q.u - 0.1, q.v + 0.05)));
    assert.ok(far <= 0.2 * 1.1 && far > 0.2 * 0.75, `${hand} ${spin}: ${(far / 0.2).toFixed(2)}`);
  }
});
test('a swipe to the right takes the front of the outline to the right, and a full turn ends where it began', () => {
  const front = (m) => { const id = points(m).reduce((a, b) => (b.v > a.v ? b : a)).id; return (n) => points(n).find((q) => q.id === id).u; };
  for (const spin of [-120, -40, 0, 70]) { const m = M.setTurn(start, { spin }), u = front(m); assert.ok(u(M.setTurn(m, { spin: spin + 4 })) > u(m), String(spin)); }
  assert.equal(M.setTurn(start, { spin: 200 }).spin, -160); assert.equal(M.setTurn(start, { spin: -190 }).spin, 170);
  points(M.setTurn(start, { spin: 360 })).forEach((q, i) => assert.ok(Math.hypot(q.u - points(start)[i].u, q.v - points(start)[i].v) < 1e-9));
});
test('the two directions are drawn 45° off, opposite ways', () => {
  const off = (hand) => { const { turns } = M.setTurn(start, { hand }).pose; return ((turns[0] - turns[1]) * 180) / Math.PI; };
  assert.ok(Math.abs(off(1) - 45) < 1e-9 && Math.abs(off(-1) + 45) < 1e-9);
});
test('turning drops the points; starting over, and a retake, keep the turn', () => {
  const m = M.setTurn(start, { hand: -1, spin: 35, place: { u: 0.1, v: 0, r: 0.15 } }), h = M.handles(m)[0], marked = M.drag(m, h.block, h.id, h.u, h.v);
  assert.equal(marked.pins.length, 1); assert.equal(M.setTurn(marked, { spin: 40 }).pins.length, 0);
  for (const again of [M.clear(marked), M.setOption(marked, marked.option)]) { assert.equal(again.pins.length, 0); assert.equal(again.hand, -1); assert.equal(again.spin, 35); assert.deepEqual(again.pose, m.pose); }
});
test('from every turn there are enough corners to mark and one colour to compare', () => {
  for (const hand of [1, -1]) for (const spin of spins) {
    const m = M.setTurn(start, { hand, spin });
    assert.ok([0, 1].every((b) => M.handles(m).filter((h) => h.block === b).length >= 4) && M.colourSpots(m, 0), `${hand} ${spin}`);
  }
});

// Corners read from six photos of a real Skewb, 1200 x 1600, twisted about 65° and 82°: [part, u, v] with u, v in pixels.
const REAL = [
  [65, [[0, 428, 487], [0, 757, 487], [0, 367, 853], [1, 946, 664], [1, 517, 1008], [1, 862, 936]]],
  [65, [[0, 475, 462], [0, 473, 588], [0, 740, 650], [1, 543, 855], [1, 567, 1083], [1, 293, 915], [1, 756, 847]]],
  [82, [[0, 402, 440], [0, 504, 558], [0, 318, 773], [0, 725, 520], [1, 792, 725], [1, 757, 1003], [1, 385, 976]]],
  [82, [[0, 394, 530], [0, 850, 545], [0, 412, 965], [0, 602, 508], [1, 1057, 605], [1, 655, 1097], [1, 930, 902]]],
];
const orders = (n, k, c = []) => (c.length === k ? [c] : Array.from({ length: n }, (_, i) => i).filter((i) => !c.includes(i)).flatMap((i) => orders(n, k, [...c, i])));
test('turned to fit photos of a real Skewb, the points that are accepted measure the twist that is there', () => {
  REAL.forEach(([twist, list], n) => {
    const real = list.map(([b, x, y]) => ({ b, u: (x - 600) / 1600, v: (y - 800) / 1600 })), mid = (k) => (Math.min(...real.map((q) => q[k])) + Math.max(...real.map((q) => q[k]))) / 2;
    const fits = [];
    for (const hand of [1, -1]) for (const spin of spins) for (const r of [0.17, 0.2, 0.23]) {
      const m = M.setTurn(start, { hand, spin, place: { u: mid('u'), v: mid('v'), r } }), tips = M.handles(m).filter((h) => !h.id.includes('g'));
      for (const flip of [0, 1]) {
        let cost = 0; const pins = [];
        for (const b of [0, 1]) {
          const mine = tips.filter((h) => h.block === b), there = real.filter((q) => (q.b ^ flip) === b), few = mine.length < there.length ? mine : there, many = few === mine ? there : mine;
          if (few.length < 3) { cost = Infinity; break; }
          const pick = orders(many.length, few.length).map((o) => ({ o, d: o.reduce((s, i, j) => s + Math.hypot(many[i].u - few[j].u, many[i].v - few[j].v), 0) / few.length })).reduce((x, y) => (y.d < x.d ? y : x));
          cost += pick.d; pick.o.forEach((i, j) => { const [h, q] = few === mine ? [few[j], many[i]] : [many[i], few[j]]; pins.push([h.block, h.id, q.u, q.v]); });
        }
        if (cost < 0.11) fits.push({ cost, m, pins });
      }
    }
    assert.ok(fits.length, `photo ${n + 1}: no turn of the outline comes near`);
    fits.sort((a, b) => a.cost - b.cost);
    const done = fits.slice(0, 40).map((f) => f.pins.reduce((m, p) => M.drag(m, ...p), f.m)).find((m) => M.solveMarks(m, 1200, 1600).ok);
    assert.ok(done, `photo ${n + 1}: every set of points was refused`);
    const off = (((done.pose.turns[0] - done.pose.turns[1]) * 180) / Math.PI + 720) % 120;
    assert.ok(Math.min(Math.abs(off - twist), Math.abs(120 - off - twist)) < 3, `photo ${n + 1}: ${off.toFixed(1)} for ${twist}`);
  });
});

test('FR-009: the dial lies on the half towards the camera, whichever that is', () => {
  const seen = new Set();
  for (const spin of spins) {
    const m = M.setTurn(start, { spin }), d = dial(m, 0), mid = d.at(0, 0), far = points(m).reduce((s, q) => [s[0] + q.u, s[1] + q.v], [0, 0]).map((x) => x / points(m).length);
    seen.add(M.firstIsNear(m)); assert.ok(Math.abs(Math.abs(d.turn) - 45) < 1e-6 && Number.isFinite(mid.u + far[0]), String(spin));
    const near = M.drawing(m).at(-1).block; assert.equal(near === 0, M.firstIsNear(m), `the part drawn last is the near one, at ${spin}`);
  }
  assert.equal(seen.size, 2);
});

const photo = { w: 1200, h: 1600, long: 1600 }, size = { w: 390, h: 600 };
test('the circle on the camera becomes the place of the outline on the photo', () => {
  for (const [w, h] of [[390, 520], [390, 380], [320, 300]]) {
    const c = circleIn(w, h, 26); assert.ok(c.x - c.r >= 8 && c.y - c.r >= 26 && c.y + c.r <= h - 26, `${w}x${h}`);
    const place = fromAim(c, { w, h }, { w: 1200, h: 1600 }), k = Math.max(w / 1200, h / 1600); // the camera picture covers the box
    assert.ok(Math.abs(place.u * 1600 * k + w / 2 - c.x) < 1e-9 && Math.abs(place.v * 1600 * k + h / 2 - c.y) < 1e-9 && Math.abs(place.r * 1600 * k - c.r) < 1e-9);
  }
});
test('the photo is laid under an outline that stays put, and two fingers move the photo', () => {
  const place = { u: 0.12, v: -0.08, r: 0.2 }, box = { x: 195, y: 250, r: 140 }, v = aim(photo, size, place, box), at = toScreen(v, (0.12 * 1600) + 600, (-0.08 * 1600) + 800);
  assert.ok(Math.hypot(at[0] - 195, at[1] - 250) < 1e-9); assert.ok(Math.abs(0.2 * 1600 * v.scale - 140) < 1e-9);
  const same = moveAim(v, place, box, { x: 100, y: 100, dx: 0, dy: 0, by: 1 }); for (const k of ['u', 'v', 'r']) assert.ok(Math.abs(same[k] - place[k]) < 1e-9);
  const right = moveAim(v, place, box, { x: 0, y: 0, dx: 30, dy: 0, by: 1 }); assert.ok(right.u < place.u && Math.abs(right.v - place.v) < 1e-9); // the photo went right, so the outline lies further left on it
  assert.ok(moveAim(v, place, box, { x: 195, y: 250, dx: 0, dy: 0, by: 2 }).r < place.r); // a bigger photo under the same outline
  const far = moveAim(v, place, box, { x: 0, y: 0, dx: 1e5, dy: -1e5, by: 1e-3 }); assert.ok(Math.abs(far.u) <= 0.375 && Math.abs(far.v) <= 0.5 && far.r <= 0.6);
});
test('FR-021: a view of a Skewb without one colour on both parts is known, because nothing can be measured there', () => {
  const at = (twist, spin) => M.placed(M.newMarks('skewb'), { gaps: [0], pose: turnedPose(axisOptions('skewb')[0], { twist, spin, place: { u: 0, v: 0, r: 0.3 } }) }, () => [128, 128, 128]);
  assert.equal(M.comparable(at(50, -15)), false); assert.equal(M.comparable(at(50, 90)), true); assert.equal(M.comparable(at(-35, 0)), true);
});
