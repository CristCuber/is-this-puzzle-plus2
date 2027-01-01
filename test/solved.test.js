import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/marks.js';
import { axisOptions } from '../src/pose.js';
import { movesLeft, paired, settled } from '../src/solved.js';
import { compare } from '../src/compare.js';
import { poseOf } from './draw.js';
import { rotate } from '../src/vec.js';
import { allMoves, paintOf, stateOf } from './states.js';

const ALL = ['222', '333', '444', '555', '666', '777', 'skewb', 'fto', 'sq1', 'pyram', 'minx'], SURE = ALL.filter((p) => p !== 'minx');
/** Marks as a person has confirmed them, and the colours that go with them. */
function shot(puzzle, moves, { twist = 25, option = 0, gap = null, ...look } = {}) {
  const o = axisOptions(puzzle)[option], g = gap ?? (puzzle === 'pyram' ? 1 : o.nearGap(M.newMarks(puzzle).gaps.length)), pose = poseOf(puzzle, option, [g], { twists: [twist] });
  const state = stateOf(puzzle, { option, gaps: [g], pose }, moves, look), marks = M.placed(M.newMarks(puzzle), { gaps: [g], pose, option }, state.sample);
  assert.ok(marks, `${puzzle}: marks`);
  return { ...state, marks, axis: o.axis, gap: g };
}
const read = (s) => movesLeft(s.marks, s.sample), few = (list, n) => list.filter((_, i) => i % Math.ceil(list.length / n) === 0);
/** Moves that are not just another angle of the part that is off. */
const others = (puzzle, { axis, gap }) => allMoves(puzzle).filter((m) => m.axis !== axis || m.gap !== gap);

for (const puzzle of ALL) test(`FR-030: ${puzzle}: one layer off and nothing else: no move left, nothing circled`, () => {
  for (const twist of [25, -18]) { const r = read(shot(puzzle, [], { twist })); assert.equal(r.left, 'none', `${twist}`); assert.deepEqual(r.spots, []); assert.equal(r.part, puzzle === 'minx'); }
});
for (const puzzle of SURE) test(`FR-030: ${puzzle}: one move left is seen, and the circles are on pieces of another colour`, () => {
  const base = shot(puzzle, []);
  for (const move of few(others(puzzle, base), 12)) {
    const s = shot(puzzle, [move]), r = read(s);
    if (puzzle === 'pyram' && !r.spots.length && s.marks.pose && !seen(s, base)) continue; // a tip at the back
    assert.equal(r.left, 'one', move.name); assert.ok(r.spots.length > 0, move.name);
    for (const q of r.spots) assert.ok(s.colourAt(q.u, q.v) !== null, `${move.name}: on a piece`);
  }
});
/** Whether the move changed anything in view at all. */
function seen(s, base) { for (let u = -0.3; u < 0.3; u += 0.01) for (let v = -0.3; v < 0.3; v += 0.01) if (s.colourAt(u, v) !== base.colourAt(u, v)) return true; return false; }

for (const puzzle of ['333', '444', '555', 'skewb', 'fto']) test(`FR-030: ${puzzle}: two moves left are more than one`, () => {
  const base = shot(puzzle, []), list = others(puzzle, base).filter((m) => m.axis !== base.axis); let right = 0, all = 0;
  for (const a of few(list, 4)) for (const b of few(list.filter((m) => m.axis !== a.axis), 3)) { const { left } = read(shot(puzzle, [a, b])); assert.notEqual(left, 'none', `${a.name} ${b.name}`); all++; if (left === 'more') right++; }
  assert.ok(right >= 0.8 * all, `${right} of ${all}`);
});
test('FR-030: a layer that is a whole step and a bit off is its own angle, not a move that is left', () => {
  for (const puzzle of ['333', 'fto', 'skewb']) {
    const s0 = shot(puzzle, []), own = allMoves(puzzle).find((m) => m.axis === s0.axis && m.gap === s0.gap && m.way > 0);
    const r = read(shot(puzzle, [own])); assert.equal(r.left, 'none', puzzle);
  }
});
test('FR-030: a print on the middle of a face, and a different light on every side, are no wrong colours', () => {
  const light = (face, block) => { const k = 0.5 + 0.1 * ((face * 3 + block * 2) % 6); return [k * 1.08, k, k * 0.85]; };
  for (const puzzle of ['333', '555', 'fto', 'skewb', 'pyram']) { const r = read(shot(puzzle, [], { light, logo: 4, noise: 0.08 })); assert.equal(r.left, 'none', puzzle); }
  const s = shot('333', [], { light, logo: 4, noise: 0.08 }), move = allMoves('333').find((m) => m.axis !== s.axis);
  assert.equal(read(shot('333', [move], { light, logo: 4, noise: 0.08 })).left, 'one');
});
test('FR-030: colours that cannot be told apart say nothing', () => {
  const s = shot('333', []); let n = 3; const wild = () => { n = (n * 16807) % 2147483647; return [n % 256, (n >> 8) % 256, (n >> 16) % 256]; };
  assert.equal(movesLeft(s.marks, () => [128, 128, 128]).left, 'unclear');
  assert.ok(['unclear', 'more'].includes(movesLeft(s.marks, wild).left));
});
test('FR-031: a move left on a Megaminx is pointed out, and it always says that only a part was seen', () => {
  const base = shot('minx', []), { eye } = axisOptions('minx')[0], near = others('minx', base).filter((m) => m.axis !== base.axis && m.cut > 0 && m.dir.reduce((n, x, i) => n + x * eye[i], 0) > 0.5);
  assert.ok(near.length > 1);
  for (const move of few(near, 4)) { const r = read(shot('minx', [move])); assert.equal(r.left, 'one', move.name); assert.equal(r.part, true); assert.ok(r.spots.length); }
});
test('FR-032: a tip that is off by itself is left out', () => {
  const s0 = shot('pyram', []), tip = allMoves('pyram').find((m) => m.gap === 0 && m.axis !== s0.axis && seen(shot('pyram', [m]), s0)), s = shot('pyram', [tip]);
  assert.equal(read(s).left, 'one'); assert.equal(movesLeft(s.marks, s.sample, { without: [tip.dir] }).left, 'none');
});
const slashShot = (moves, twist, look) => shot('sq1', moves, { option: axisOptions('sq1').findIndex((o) => o.axis === 'slash0'), gap: 0, twist, ...look });
const U = (k) => allMoves('sq1').filter((m) => m.gap === 0 && m.way > 0)[k - 1], D = (k) => allMoves('sq1').filter((m) => m.gap === 1 && m.way < 0)[k - 1];
test('FR-033: a Square-1 that is off along its slash: a layer that is whole steps round is a move left, both layers are two', () => {
  for (const twist of [40, -60]) {
    assert.equal(read(slashShot([], twist)).left, 'none', `${twist}`);
    for (const m of [U(1), U(3), D(1), D(3)]) { const r = read(slashShot([m], twist)); assert.equal(r.left, 'one', `${twist} ${m.name}`); assert.ok(r.spots.length); }
  }
  for (const [a, b] of [[1, 1], [2, 1], [3, 3]]) assert.equal(read(slashShot([U(a), D(b)], 40)).left, 'more', `${a} ${b}`);
  for (const [a, b] of [[1, 3], [3, 1]]) assert.ok(['more', 'unclear'].includes(read(slashShot([U(a), D(b)], 40)).left), `${a} ${b}: both the same way round, so only the middle layer looks wrong`);
});
test('FR-033: a Square-1 with its bottom layer off and the top one a quarter round: one move left, and the bottom keeps its own angle', () => {
  for (const twist of [25, -20]) for (const k of [1, 3]) {
    const s = shot('sq1', [U(k)], { gap: 1, twist }), m = paired(s.marks, s.sample), a = ((m.pose.turns[0] - m.pose.turns[1]) * 180) / Math.PI;
    assert.equal(movesLeft(m, s.sample).left, 'one', `${twist} ${k}`); assert.ok(Math.abs(Math.abs((((a + 180) % 360) + 360) % 360 - 180) - Math.abs(twist)) < 3, `${twist} ${k}: ${a}`);
  }
});
test('FR-030: one piece that is white with shine is no piece in a wrong place', () => {
  const s = shot('333', []), side = []; for (let u = -0.4; u < 0.4; u += 0.01) for (let v = -0.4; v < 0.4; v += 0.01) { const c = s.colourAt(u, v); if (c !== null && c >= 0 && Math.abs(s.faceAt(u, v) - 1.5) < 2) side.push([u, v]); }
  const piece = (u, v) => movesLeft(s.marks, (x, y) => (Math.hypot(x - u, y - v) < 0.05 ? [235, 225, 232] : s.sample(x, y)));
  const all = few(side, 12).map(([u, v]) => piece(u, v).left); assert.ok(all.every((x) => ['none', 'unclear'].includes(x)), all.join()); assert.ok(all.includes('unclear'), all.join());
});
test('FR-030: one coloured piece on a white side is in a wrong place', () => {
  const s = shot('333', []); let at = null; for (let u = -0.4; u < 0.4; u += 0.01) for (let v = -0.4; v < 0.4; v += 0.01) if (!at && s.faceAt(u, v) === 4 && [0, 0.02, -0.02].every((x) => s.colourAt(u + x, v) === 4 && s.colourAt(u, v + x) === 4)) at = [u, v];
  const r = movesLeft(s.marks, (u, v) => (s.faceAt(u, v) === 4 && Math.hypot(u - at[0], v - at[1]) < 0.06 ? [25, 75, 180] : s.sample(u, v)));
  assert.equal(r.left, 'more'); assert.ok(r.spots.some((q) => Math.hypot(q.u - at[0], q.v - at[1]) < 0.08));
});
test('FR-032: a tip of a Pyraminx that looks wrong by itself is one piece that one move can bring there, never more than one move, and never matching', () => {
  const s0 = shot('pyram', []); let tried = 0;
  for (const tip of allMoves('pyram').filter((m) => m.gap === 0 && m.axis !== s0.axis)) for (const paint of [[30, 60, 160], [20, 135, 50], [190, 30, 45]]) {
    const moved = shot('pyram', [tip]); if (!seen(moved, s0)) continue; // at the back
    const sample = (u, v) => (moved.colourAt(u, v) !== s0.colourAt(u, v) && moved.colourAt(u, v) >= 0 ? paint : s0.sample(u, v)); // part-turned, and not found: one colour on all of it
    tried++; let wrong = 0; for (let u = -0.4; u < 0.4; u += 0.01) for (let v = -0.4; v < 0.4; v += 0.01) if (sample(u, v) === paint && `${paintOf('pyram')[s0.colourAt(u, v)]}` !== `${paint}`) wrong++;
    const { left } = movesLeft(s0.marks, sample); assert.ok((wrong ? ['one', 'unclear'] : ['none']).includes(left), `${tip.name} ${paint}: ${left}`); // it can be painted the very colour it has
  }
  assert.ok(tried >= 3);
});
/** The colours with two pieces of the top layer changed over, `wide` degrees each, by their angle around the puzzle. */
const swapped = (from, to, wide, low) => ({ back: (p, n) => { const a = (Math.atan2(p[1], p[0]) * 180) / Math.PI, in_ = (c) => Math.abs(((((a - c) % 360) + 540) % 360) - 180) < wide / 2, by = p[2] < low ? 0 : in_(from) ? to - from : in_(to) ? from - to : 0; return [p, n].map((v) => rotate(v, [0, 0, 1], (by * Math.PI) / 180)); } });
test('FR-030: two pieces changed over are more than one move left, with circles on them', () => {
  for (const [name, make, low, corner, edge] of [['sq1', (m) => shot('sq1', m), 1 / 3, 60, 30], ['sq1 slash', (m) => slashShot(m, 40), 1 / 3, 60, 30], ['333', (m) => shot('333', m), 1 / 3, 53, 37]]) {
    const base = make([]); let all = 0;
    for (const [a, b] of [[0, 90], [90, 180], [180, 270], [270, 360], [45, 135], [135, 225], [225, 315], [315, 405]]) {
      const s = make([swapped(a, b, a % 90 ? corner : edge, low)])
      let other = 0; for (let u = -0.4; u < 0.4; u += 0.005) for (let v = -0.4; v < 0.4; v += 0.005) { const c = s.colourAt(u, v); if (c !== null && c >= 0 && c !== base.colourAt(u, v)) other++; }
      if (other < 60) continue; // at the back, or only a sliver
      const r = read(s); all++; // three pieces of three colours on a side: all of them are circled
      assert.equal(r.left, 'more', `${name} ${a}-${b}`); assert.ok(r.spots.some((q) => s.colourAt(q.u, q.v) !== base.colourAt(q.u, q.v)), `${name} ${a}-${b}: circles`);
    }
    assert.ok(all >= 3, `${name}: ${all}`);
  }
});
test('FR-033: a Square-1 in the light of a room, with a different light on every side', () => {
  const look = { noise: 0.08, light: (f) => { const k = 0.5 + 0.1 * ((f * 3) % 6); return [k * 1.08, k, k * 0.85]; } };
  for (const twist of [25, -30]) { assert.equal(read(shot('sq1', [], { twist, ...look })).left, 'none'); for (const k of [1, 2, 3]) assert.equal(read(shot('sq1', [D(k)], { twist, ...look })).left, 'one', `${twist} ${k}`); }
});
test('FR-030: a photo without measured points is not read', () => {
  const m = M.newMarks('333', null); assert.equal(movesLeft({ ...m, gaps: m.gaps.map(() => 'aligned') }, () => [128, 128, 128]), null);
});

/** Degrees between the two parts of the only gap that is off, as they are paired now. */
const angleOf = ({ pose }) => { const a = pose.turns[0] - pose.turns[1]; return Math.abs((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI); };
test('FR-030: with a move left, the layer that is off is still read from the colours it belongs to', () => {
  for (const puzzle of ['222', '333', '444', 'fto', 'skewb']) {
    const base = shot(puzzle, []);
    for (const move of few(others(puzzle, base), 8)) for (const twist of [30, -25]) {
      const s = shot(puzzle, [move], { twist }), step = (M.axis(s.marks).step * Math.PI) / 180;
      const way = (k) => { let m = s.marks; for (let i = 0; i < k; i++) m = M.rematch(m, s.gap); return m; };
      for (let k = 0; k < Math.round((2 * Math.PI) / step); k++) {
        const m = paired(way(k), s.sample), r = movesLeft(m, s.sample);
        if (Math.abs(angleOf(way(k)) - Math.abs(twist)) < 1) assert.ok(Math.abs(angleOf(m) - Math.abs(twist)) < 1, `${puzzle} ${move.name}: a right pairing stays`);
        assert.equal(r.left, 'one', `${puzzle} ${move.name} ${k}`); assert.equal(r.round, null);
      }
    }
  }
});
test('FR-030: the two circles to compare lie on pieces of one colour, also with a move left', () => {
  for (const puzzle of ['333', '444', 'fto', 'skewb']) {
    const base = shot(puzzle, []); let shown = 0, all = 0;
    for (const move of few(others(puzzle, base), 10)) {
      const s = shot(puzzle, [move]), m = paired(s.marks, s.sample), r = movesLeft(m, s.sample), c = compare(m, s.sample, { only: r.match }); all++;
      if (!c.agreed) continue; shown++;
      const [a, b] = c.list[0].spots.map((q) => s.colourAt(q.u, q.v)); assert.ok(a >= 0); assert.equal(a, b, `${puzzle} ${move.name}`);
    }
    assert.ok(shown >= 0.7 * all, `${puzzle}: ${shown} of ${all}`);
  }
});
test('FR-030: when a person pairs the layers in a way the colours speak against, nothing is counted and the pairing stays', () => {
  const s = shot('333', []), wrong = M.rematch(s.marks, s.gap), r = movesLeft(wrong, s.sample);
  assert.equal(r.left, 'unclear'); assert.equal(r.round, null); assert.equal(paired(wrong, s.sample), wrong);
});
test('FR-030: a count that needs the layers paired in another way than a person confirmed is not used', () => {
  const s = shot('333', [few(others('333', shot('333', [])), 1)[0]]), r = movesLeft(s.marks, s.sample);
  assert.equal(settled(r), r); assert.equal(settled(null), null);
  const other = settled({ ...r, round: { gap: 0, k: 1 } }); assert.equal(other.left, 'unclear'); assert.deepEqual(other.spots, []);
});
