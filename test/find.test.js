import test from 'node:test';
import assert from 'node:assert/strict';
import { canFind, findPuzzle, waysToLook } from '../src/find.js';
import * as M from '../src/marks.js';
import { axisOptions, slashStand, startPose, turnedPose } from '../src/pose.js';
import { PUZZLES } from '../src/puzzles.js';
import { add, rotate, scale } from '../src/vec.js';
import { D, H, W, apart, draw, poseOf, sampler } from './draw.js';

const start = (puzzle, option) => { const m = M.setOption(M.newMarks(puzzle), option); return m.pose; };
const search = (puzzle, option, gaps, twists, aim = option) => {
  const picture = draw(puzzle, option, gaps, poseOf(puzzle, option, gaps, { twists }));
  return { picture, found: findPuzzle(picture, { puzzle, option: aim, start: start(puzzle, aim) }) };
};
const read = (puzzle, option, { picture, found }) => { const m = M.placed(M.setOption(M.newMarks(puzzle), option), found, sampler(picture)); assert.ok(m, 'marks'); const r = M.solveMarks(M.settle(m, W, H), W, H); assert.ok(r.ok, r.problem); return r.pairs.map((p) => p.angle); };

for (const [puzzle, option, gaps, twists] of [['222', 0, [0], [38]], ['333', 0, [0], [52]], ['333', 0, [1], [30]], ['333', 0, [0, 1], [30, 45]], ['444', 0, [1], [41]], ['pyram', 0, [0], [50]], ['fto', 0, [0], [44]], ['sq1', 0, [1], [35]]]) {
  test(`FR-004: ${puzzle}: finds which layer is off and by how much (${gaps.map((g, i) => `gap ${g}: ${twists[i]}`)})`, () => {
    const s = search(puzzle, option, gaps, twists);
    assert.ok(s.found.sure, `${s.found.cost} ${s.found.lead}`);
    assert.deepEqual(s.found.gaps, gaps);
    const got = read(puzzle, option, s);
    gaps.forEach((g, i) => assert.ok(apart(puzzle, option, twists[i], got[g]) < 4, `${got}`)); // as close as in the trial; a person still checks the points
  });
}
// Real photos never lie in the outline like the drawing: the person stands elsewhere, holds the phone higher or lower, or takes another lens.
const seen = (puzzle, gaps, twists, { around, tilt, lens, size, right = 0.02 }) => {
  const p = poseOf(puzzle, 0, gaps, { twists, tilt: 0, lean: 0, right, size }), { up } = axisOptions(puzzle)[0], side = rotate(p.right, up, around * D), turn = (v) => rotate(rotate(v, up, around * D), side, tilt * D);
  return draw(puzzle, 0, gaps, { ...p, right: side, down: turn(p.down), fwd: turn(p.fwd), f: p.f * lens, t: [p.t[0], p.t[1], p.t[2] * lens] });
};
for (const [puzzle, gaps, twists, view] of [['333', [0], [44], { around: 35, tilt: 6, lens: 1.25, size: 1.1 }], ['333', [0], [33], { around: -25, tilt: -9, lens: 1, size: 0.9 }], ['pyram', [0], [52], { around: 40, tilt: 5, lens: 1.2, size: 1 }], ['sq1', [1], [41], { around: -30, tilt: 8, lens: 1.1, size: 1.05 }]]) {
  test(`FR-004: ${puzzle}: found from another direction, height and lens than the outline shows (${view.around}, ${view.tilt}, ${view.lens})`, () => {
    const picture = seen(puzzle, gaps, twists, view), found = findPuzzle(picture, { puzzle, option: 0, start: start(puzzle, 0) });
    assert.ok(found.sure, `${found.cost} ${found.lead}`); assert.deepEqual(found.gaps, gaps);
    const got = read(puzzle, 0, { picture, found });
    assert.ok(apart(puzzle, 0, twists[0], got[gaps[0]]) < 4, `${got}`);
  });
}
test('FR-004: a photo from the phone, not aimed with the outline: found where it is, small and off the middle', () => {
  const picture = seen('333', [0], [44], { around: 20, tilt: 5, lens: 1.2, size: 0.62, right: 0.09 }), found = findPuzzle(picture, { puzzle: '333', option: 0, start: start('333', 0), aimed: false });
  assert.ok(found.sure, `${found.cost} ${found.lead}`);
  assert.ok(apart('333', 0, 44, read('333', 0, { picture, found })[0]) < 4);
});
test('FR-019: a Square-1 that is straight along its slash is nothing to place', () => {
  const option = axisOptions('sq1').findIndex((o) => o.axis.startsWith('slash')), place = { u: 0, v: 0, r: 0.27 };
  for (const [tilt, lean] of [[5, 4], [-20, 8]]) { const f = findPuzzle(draw('sq1', 0, [0], poseOf('sq1', 0, [0], { twists: [0.01], tilt, lean })), { puzzle: 'sq1', option, place }); assert.equal(f.sure, false, `${f.cost} ${f.lead}`); }
});
test('FR-004: on a Square-1 the slash is looked for as well, unless a person chose it', () => {
  const slash = axisOptions('sq1').findIndex((o) => o.axis.startsWith('slash'));
  assert.deepEqual(waysToLook('sq1', 0).map((w) => w.option ?? 0), [0, slash]); assert.deepEqual(waysToLook('sq1', slash).map((w) => w.option ?? slash), [slash]);
  assert.equal(waysToLook('minx', 0).length, 1); assert.equal(waysToLook('333', 0).length, 2);
});
test('FR-004: Square-1 off along its slash: found from any side, with only the circle around it known', () => {
  const option = axisOptions('sq1').findIndex((o) => o.axis.startsWith('slash')), twist = -70, end = -1, place = { u: 0.02, v: -0.03, r: 0.2 };
  const pose = turnedPose(slashStand(twist, end), { twist, spin: 100, place }), picture = draw('sq1', option, [0], pose);
  const found = findPuzzle(picture, { puzzle: 'sq1', option, place: { u: 0, v: 0, r: 0.21 } });
  assert.ok(found.sure, `${found.cost} ${found.lead}`);
  const [got] = read('sq1', option, { picture, found });
  assert.ok(Math.abs(got - 70) < 3, `${got}`);
  assert.ok(Math.abs(found.turn.twist) > 40 && [1, -1].includes(found.turn.end) && Number.isFinite(found.turn.spin)); // for the outline turned by hand
});
test('FR-004: looking on the chosen side only: found there, and not sure when it is another side, or when nothing is off', () => {
  const one = (puzzle, twist, aim) => findPuzzle(draw(puzzle, 0, [0], poseOf(puzzle, 0, [0], { twists: [twist] })), { puzzle, option: aim, start: start(puzzle, aim), all: false });
  const a = one('222', 38, 0); assert.ok(a.sure, `${a.cost} ${a.lead}`); assert.deepEqual([a.option, a.gaps], [0, [0]]);
  assert.equal(one('333', 52, 1).sure, false);
  assert.equal(one('222', 0.3, 0).sure, false);
});
test('FR-004: not sure of a picture without the puzzle', () => {
  assert.equal(findPuzzle(draw('333', 0, [0], null, { nothing: true }), { puzzle: '333', option: 0, start: start('333', 0) }).sure, false);
});
for (const [puzzle, gaps, twists, all] of [['444', [0, 2], [72, 74], false], ['444', [1, 2], [29, 19], false], ['555', [0, 3], [42, 42], false], ['555', [1, 3], [49, 57], false]]) {
  test(`FR-004: ${puzzle}: two layers off, and neither is called aligned (gaps ${gaps}: ${twists})`, () => { // photo 7867: the bottom one was called aligned
    const picture = draw(puzzle, 0, gaps, poseOf(puzzle, 0, gaps, { twists })), found = findPuzzle(picture, { puzzle, option: 0, start: start(puzzle, 0), all });
    assert.ok(found.sure, `${found.cost} ${found.lead} ${found.gaps}`); assert.deepEqual(found.gaps, gaps);
    const got = read(puzzle, 0, { picture, found }); gaps.forEach((g, i) => assert.ok(apart(puzzle, 0, twists[i], got[g]) < 4, `${got}`));
  });
}
test('FR-004: two layers off that it cannot tell apart: it says so instead of guessing', () => {
  const s = search('333', 0, [0, 1], [40, 25]);
  if (s.found.sure) { const got = read('333', 0, s); [40, 25].forEach((a, g) => assert.ok(apart('333', 0, a, got[g]) < 4, `${got}`)); }
});
test('FR-004: a puzzle that is aligned is never read as far off', () => {
  const s = search('333', 0, [0], [0]);
  if (s.found.sure) assert.ok(read('333', 0, s).every((a) => a < 4));
});
test('FR-004: for every puzzle', () => {
  for (const id of Object.keys(PUZZLES)) assert.equal(canFind(M.newMarks(id)), true, id);
});

/** A Square-1 lying on its side, layers to the left and right; walk: degrees around the table from where layer 1 is in front. */
function lying(walk, twist, gap) {
  const o = axisOptions('sq1')[0], up = [1, 0, 0], s = Math.PI / 180, eye = add(scale(up, Math.sin(38 * s)), scale(rotate([0, 0, 1], up, walk * s), Math.cos(38 * s)));
  const p = startPose('sq1', { ...o, up, eye }, [gap]); return { ...p, t: [p.t[0], p.t[1], p.t[2] / 1.05], turns: [twist * s, 0] };
}
for (const [walk, twist, gap] of [[40, 35, 0], [-55, 40, 0], [75, -38, 0], [140, 33, 1], [-120, 42, 1]]) test(`FR-019: a Square-1 lying on its side is found too (${walk}, ${twist}, layer ${gap + 1})`, () => {
  const picture = draw('sq1', 0, [gap], lying(walk, twist, gap)), f = findPuzzle(picture, { puzzle: 'sq1', option: 0, start: M.newMarks('sq1').pose, aimed: true, all: true });
  assert.ok(f.sure, `${f.cost.toFixed(2)} ${f.lead.toFixed(2)}`); assert.equal(f.option, 0); assert.equal(f.gaps.length, 1); const got = read('sq1', 0, { picture, found: f }); assert.ok(apart('sq1', 0, twist, got[f.gaps[0]]) < 4, `${got}`); // lying, either end may be called the top
});

/** A Skewb in the circle of the camera; one half lies on the table. */
const skewb = (twist, spin, hollow) => draw('skewb', 0, [0], turnedPose(axisOptions('skewb')[0], { twist, spin, place: { u: 0.01, v: -0.01, r: 0.3 } }), { hollow });
const lookAt = (picture) => { const place = { u: 0, v: 0, r: 0.32 }, { pose } = M.setTurn(M.newMarks('skewb'), { place }); return waysToLook('skewb').map((way) => findPuzzle(picture, { puzzle: 'skewb', option: 0, start: pose, place, aimed: true, ...way })); };
test('FR-019: a Skewb is looked for in both shapes, with straight and with hollow edges', () => assert.deepEqual(waysToLook('skewb'), [{ all: true, hollow: true }, { all: true }]));
for (const [twist, spin, hollow] of [[42, 20, true], [-38, -60, true], [50, 100, true], [40, -20, false], [-45, 75, false]]) test(`FR-019: a Skewb is found (${twist}, seen from ${spin}, ${hollow ? 'hollow' : 'straight'} edges)`, () => {
  const picture = skewb(twist, spin, hollow), all = lookAt(picture), sure = all.filter((f) => f.sure); assert.ok(sure.length, all.map((f) => `${f.cost.toFixed(2)}/${f.lead.toFixed(2)}`).join(' '));
  for (const found of sure) { const got = read('skewb', 0, { picture, found }); assert.ok(apart('skewb', 0, twist, got[0]) < 4, `${got}`); assert.equal(found.turn.hand, Math.sign(twist)); }
});
test('FR-019: a straight Skewb, or none, is never found', () => {
  for (const spin of [10, 130]) for (const hollow of [true, false]) assert.ok(lookAt(skewb(0, spin, hollow)).every((f) => !f.sure), `${spin} ${hollow}`);
  assert.ok(lookAt(draw('skewb', 0, [0], null, { nothing: true })).every((f) => !f.sure));
});
test('FR-019: a found Skewb can be turned on by hand from where it lies', () => {
  const found = lookAt(skewb(42, 20, true)).find((f) => f.sure), m = M.setTurn(M.newMarks('skewb'), found.turn), off = Math.abs(((found.turn.spin - 20 + 540) % 360) - 180);
  assert.ok(Math.hypot(m.place.u - 0.01, m.place.v + 0.01) < 0.03 && Math.abs(m.place.r / 0.3 - 1) < 0.15, JSON.stringify(found.turn)); assert.ok(off < 15, `${found.turn.spin}`);
});
