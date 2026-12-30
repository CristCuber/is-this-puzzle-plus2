// A Square-1 twisted along its slash: how far it is twisted, how it leans and which end is up all differ, so the outline is set by hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT, pairText } from '../src/i18n.js';
import * as M from '../src/marks.js';
import { dial } from '../src/dial.js';
import { blocks } from '../src/puzzles.js';
import { len, sub } from '../src/vec.js';
import { random } from './photo.js';

const slash = (more = {}) => { const m = M.newMarks('sq1'); return M.setTurn(M.setOption(m, M.sides(m)[1]), more); };
const spins = Array.from({ length: 36 }, (_, i) => i * 10 - 180), points = (m) => M.drawing(m).flatMap((f) => f.points);

// Corners read from four photos of a real Square-1, 4284 x 5712, black side up: [half, x, y, z, u, v], x y z as in puzzles.js (white is z = 1), u v in pixels.
const C = 0.268, W = 4284, H = 5712;
const REAL = {
  7802: [44, [[1, C, -1, -1, 1810, 2340], [1, -1, -1, -1, 2730, 2910], [1, -1, 1, -1, 3220, 2080], [1, -C, 1, -1, 2790, 1815], [1, C, -1, 1, 1475, 3280], [1, -1, -1, 1, 2170, 3735], [0, 1, 1, -1, 1640, 1400], [0, -C, 1, -1, 2480, 1780], [0, 1, -1, -1, 930, 2730], [0, C, -1, -1, 1380, 3000]]],
  7803: [44, [[0, 1, 1, -1, 1800, 1200], [0, -C, 1, -1, 2680, 1440], [0, 1, -1, -1, 1610, 2800], [0, C, -1, -1, 2150, 2860], [0, 1, 1, 1, 1480, 1620], [0, 1, -1, 1, 1350, 2790], [1, C, -1, -1, 2545, 2110], [1, -1, -1, -1, 3290, 2340], [1, -1, 1, -1, 2870, 1530], [1, C, -1, 1, 1820, 3105], [1, -1, -1, 1, 2490, 3230]]],
  7805: [98.5, [[1, C, -1, -1, 1660, 2420], [1, -1, -1, -1, 2655, 2795], [1, -1, 1, -1, 3195, 1955], [1, -C, 1, -1, 2720, 1780], [1, C, -1, 1, 1630, 3460], [1, -1, -1, 1, 2370, 3830], [0, -C, 1, -1, 1600, 2530], [0, 1, 1, -1, 995, 2240], [0, -C, 1, 1, 2670, 1740], [0, 1, 1, 1, 2040, 1580], [0, 1, -1, -1, 1400, 3260], [0, C, -1, -1, 1640, 3420]]],
  7806: [98.5, [[1, C, -1, -1, 2215, 2830], [1, -1, -1, -1, 3150, 2800], [1, -1, 1, -1, 2600, 1970], [1, -C, 1, -1, 2155, 1960], [1, C, -1, 1, 1920, 3930], [1, -1, -1, 1, 2700, 3830], [0, -C, 1, -1, 2175, 3015], [0, 1, 1, -1, 1090, 3060], [0, -C, 1, 1, 2155, 1935], [0, 1, 1, 1, 1300, 1980], [0, 1, -1, -1, 1410, 3930], [0, C, -1, -1, 1910, 3910]]],
};
const parts = blocks('sq1', 'slash0', [0]), idAt = (b, at) => parts[b].points.reduce((x, y) => (len(sub(y.at, at)) < len(sub(x.at, at)) ? y : x)).id;
/** The corner of the outline that looks like it, when the outline has the other end up: turned over around x, with the slash on the other side. */
const twin = ([x, y, z]) => [Math.abs(x) < 0.5 ? -x : x, -y, -z];
const pin = (m, list, name, off = () => 0) => list.reduce((s, [b, x, y, z, u, v]) => M.drag(s, b, idAt(b, name([x, y, z])), (u + off() - W / 2) / H, (v + off() - H / 2) / H), m);

test('a Square-1 has two sides to choose from: its layers, and the slash, which is turned by hand', () => {
  const m = M.newMarks('sq1'); assert.deepEqual(M.sides(m).map((i) => M.options('sq1')[i].axis), ['ud0', 'slash0']);
  assert.equal(M.spins(m), false); assert.equal(M.spins(slash()), true); assert.equal(M.slides(slash()), true);
  for (const id of ['skewb', '333', 'minx']) assert.equal(M.slides(M.newMarks(id)), false, id);
});
test('the slider sets how far the outline is twisted, either way and up to half a turn', () => {
  for (const twist of [-180, -95, -40, 0, 45, 130, 180]) { const m = slash({ twist }); assert.equal(m.twist, twist); assert.ok(Math.abs(((m.pose.turns[0] - m.pose.turns[1]) * 180) / Math.PI - twist) < 1e-9); }
  assert.equal(slash({ twist: 200 }).twist, 180); assert.equal(slash({ twist: -999 }).twist, -180);
});
test('the outline stays inside its circle however it is set, with enough corners to mark on both halves', () => {
  for (const end of [1, -1]) for (const twist of [-170, -98, -44, 44, 98, 170]) for (const spin of spins) {
    const m = slash({ end, twist, spin, place: { u: 0.1, v: -0.05, r: 0.2 } }), far = Math.max(...points(m).map((q) => Math.hypot(q.u - 0.1, q.v + 0.05)));
    assert.ok(far <= 0.2 * 1.15 && far > 0.2 * 0.75, `${end} ${twist} ${spin}: ${(far / 0.2).toFixed(2)}`);
    for (const b of [0, 1]) assert.ok(M.handles(m).filter((h) => h.block === b).length >= 3, `${end} ${twist} ${spin} part ${b}`);
  }
});
test('it starts with both halves in view, and turning it drops the points but keeps the rest', () => {
  const m = slash({ twist: -80, spin: 35 }), h = M.handles(m)[0], marked = M.drag(m, h.block, h.id, h.u, h.v);
  assert.ok([0, 1].every((b) => M.handles(slash()).filter((q) => q.block === b).length >= 4));
  assert.equal(M.setTurn(marked, { twist: -75 }).pins.length, 0);
  for (const again of [M.clear(marked), M.setOption(marked, marked.option)]) { assert.equal(again.pins.length, 0); assert.equal(again.twist, -80); assert.equal(again.spin, 35); assert.deepEqual(again.pose, m.pose); }
});
/** How far the corners are from the outline on a phone, in pixels, once it is set, moved and sized as well as it goes. */
function away(list, end, name) {
  let best = Infinity;
  for (let twist = -180; twist <= 180; twist += 10) for (const spin of spins) {
    const seen = new Map(M.outline(slash({ end, twist, spin })).flatMap((f) => f.points.map((q) => [`${f.block} ${q.id}`, q])));
    const pairs = list.map(([b, x, y, z, u, v]) => [seen.get(`${b} ${idAt(b, name([x, y, z]))}`), { u: u / H, v: v / H }]); if (pairs.some(([p]) => !p)) continue;
    const mean = (f) => pairs.reduce((sum, p) => sum + f(p), 0) / pairs.length, [cu, cv, du, dv] = [mean(([p]) => p.u), mean(([p]) => p.v), mean(([, r]) => r.u), mean(([, r]) => r.v)];
    const k = Math.sqrt(mean(([, r]) => (r.u - du) ** 2 + (r.v - dv) ** 2) / mean(([p]) => (p.u - cu) ** 2 + (p.v - cv) ** 2));
    best = Math.min(best, mean(([p, r]) => Math.hypot(k * (p.u - cu) - r.u + du, k * (p.v - cv) - r.v + dv)));
  }
  return (best * H * 390) / W;
}
test('set by hand, the outline comes near the corners of real photos, also while it still has the wrong end up', () => {
  for (const [name, [, list]] of Object.entries(REAL)) {
    const right = away(list, -1, (p) => p), wrong = away(list, 1, twin); // it was 81 to 86 px when it could not be set
    assert.ok(right < 12, `${name}: ${right.toFixed(0)} px`); assert.ok(wrong < 30, `${name}: ${wrong.toFixed(0)} px with the wrong end up`);
  }
});
test('the app finds out by itself which end is up, and then measures the real twist', () => {
  for (const [name, [want, list]] of Object.entries(REAL)) for (const [end, naming] of [[1, twin], [-1, (a) => a]]) {
    // end -1 is the way these photos are; with end 1 a person puts the points on the corners that look alike
    const m = pin(slash({ end, twist: -60 }), list, naming), s = M.settle(m, W, H), r = M.solveMarks(s, W, H);
    assert.equal(s.end, -1, name); assert.ok(r.ok, `${name} ${r.problem}`); assert.ok(Math.abs(r.pairs[0].angle - want) < 2, `${name}: ${r.pairs[0].angle}`);
    const spots = (x) => x.pins.map((p) => `${p.block} ${p.u} ${p.v}`); assert.deepEqual(spots(s), spots(m)); // no point moves
    assert.equal(s.twist, m.twist); assert.equal(s.spin, m.spin);
    for (const p of s.pins) { const q = M.outline(s).filter((f) => f.block === p.block).flatMap((f) => f.points).find((x) => x.id === p.id); if (q) assert.ok(Math.hypot(q.u - p.u, q.v - p.v) < 1e-9); }
  }
});
test('three corners on each half are enough to notice the wrong end, but only when the other fits far better', () => {
  for (const [name, [, list]] of Object.entries(REAL)) {
    const six = [0, 1].flatMap((b) => list.filter((q) => q[0] === b).slice(0, 3)); assert.equal(six.length, 6);
    assert.equal(M.settle(pin(slash({ twist: -60 }), six, twin), W, H).end, -1, name); assert.equal(M.settle(pin(slash({ end: -1, twist: -60 }), six, (p) => p), W, H).end, -1, name);
  }
});
test('turning the outline over by hand keeps everything else, and moves the slash to the other side of the front', () => {
  const m = slash({ twist: -80, spin: 35, place: { u: 0.1, v: 0, r: 0.15 } }), o = M.setTurn(m, { end: -m.end });
  for (const k of ['twist', 'spin']) assert.equal(o[k], m[k]); assert.deepEqual(o.place, m.place);
  const [a, b] = [m, o].map((x) => points(x)); assert.ok(a.some((q, i) => Math.hypot(q.u - b[i]?.u, q.v - b[i]?.v) > 0.02));
  assert.deepEqual(M.setTurn(o, { end: m.end }).pose, m.pose);
});
test('settling leaves too few points, and every other puzzle, as they are', () => {
  const [, list] = REAL[7802], few = pin(slash(), list.slice(0, 4), twin); assert.equal(M.settle(few, W, H), few);
  for (const id of ['skewb', '333']) { const m = M.newMarks(id); assert.equal(M.settle(m, W, H), m); }
});
test('a thumb is good enough to tell which end is up', () => {
  const rnd = random(5); let right = 0, n = 0;
  for (const [, list] of Object.values(REAL)) for (let i = 0; i < 10; i++) {
    const off = () => rnd.normal() * 5 * (W / 390) / 1.25; n++;
    if (M.settle(pin(slash({ twist: -60 }), list, twin, off), W, H).end === -1) right++;
  }
  assert.ok(right >= 0.95 * n, `${right} of ${n}`);
});
test('FR-009: the dial can be drawn from every turn of the slash', () => {
  for (const twist of [-98, 44]) for (const spin of spins) { const d = dial(slash({ twist, spin }), 0), q = d.at(d.outer, 90); assert.ok(Math.abs(Math.abs(d.turn) - Math.abs(twist)) < 1e-6 && Number.isFinite(q.u + q.v), `${twist} ${spin}`); }
});
test('a result calls it the slash, not a pair of layers', () => {
  assert.equal(pairText('th', 0, M.pairNames(slash())), 'แนว /'); assert.equal(pairText('en', 0, M.pairNames(slash())), 'Slash /');
  for (const id of ['333', 'skewb', 'sq1']) assert.equal(M.pairNames(M.newMarks(id)), undefined, id);
});
test('the texts for the slash are there in both languages', () => {
  for (const lang of ['th', 'en']) for (const key of ['side.ud', 'side.slash', 'shoot.halves', 'turn.twist', 'turn.slide', 'turn.over']) assert.ok(TEXT[lang][key], `${lang} ${key}`);
});
