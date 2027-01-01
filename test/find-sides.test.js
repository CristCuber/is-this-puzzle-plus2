import test from 'node:test';
import assert from 'node:assert/strict';
import { findPuzzle } from '../src/find.js';
import { aimedPose } from '../src/view.js';
import * as M from '../src/marks.js';
import { axisOptions } from '../src/pose.js';
import { PUZZLES, axisOf } from '../src/puzzles.js';
import { dot } from '../src/vec.js';
import { H, W, apart, draw, drawSides, poseOf, sampler } from './draw.js';

const start = (puzzle, option) => M.setOption(M.newMarks(puzzle), option).pose;
// The side is easy to choose wrong on these shapes, and the first one offered is often not the one that is off.
const byLayer = (puzzle, option, pose, gap) => { const { dir, cuts } = axisOf(puzzle, axisOptions(puzzle)[option].axis), s = cuts[gap] < 0 ? -1 : 1; return { looks: [pose.right, pose.down, pose.fwd].map((v) => s * dot(v, dir)), depth: Math.abs(cuts[gap]) }; };
for (const [puzzle, option, gap, twist, aim] of [['minx', 1, 0, 40, 0], ['minx', 0, 0, 33, 2], ['pyram', 2, 1, 50, 0], ['fto', 1, 0, 44, 0], ['222', 1, 0, 35, 0], ['333', 2, 0, 40, 0], ['333', 0, 1, -28, 1], ['555', 1, 1, 34, 0]]) {
  test(`FR-004: ${puzzle}: found although another side was chosen (${option}, not ${aim})`, () => {
    const pose = poseOf(puzzle, option, [gap], { twists: [twist] }), picture = draw(puzzle, option, [gap], pose), f = findPuzzle(picture, { puzzle, option: aim, start: start(puzzle, aim) });
    assert.ok(f.sure, `${f.cost} ${f.lead}`); assert.equal(f.gaps.length, 1);
    const want = byLayer(puzzle, option, pose, gap), got = byLayer(puzzle, f.option, f.pose, f.gaps[0]);
    assert.ok(dot(want.looks, got.looks) > 0.97 && Math.abs(want.depth - got.depth) < 0.01, 'the same layer');
    const m = M.placed(M.newMarks(puzzle), f, sampler(picture)); assert.equal(m.option, f.option);
    const r = M.solveMarks(m, W, H); assert.ok(r.ok, r.problem);
    assert.ok(apart(puzzle, option, Math.abs(twist), r.pairs[f.gaps[0]].angle) < 4, `${r.pairs.map((p) => p.angle)}`);
    // layer 1 is the one on the side towards the camera, as on an outline that a person places
    if (puzzle !== 'pyram') assert.equal(dot(axisOf(puzzle, axisOptions(puzzle)[f.option].axis).dir, f.pose.fwd) <= 0, axisOptions(puzzle)[f.option].near);
  });
}

for (const [option, first, nth, turn] of [[0, 38, 0, 32], [2, 40, 0, -34]]) {
  test(`FR-014: two sides of a Megaminx off: one of them is found, not left open (side ${option}, ${first}° and ${turn}°)`, () => {
    const o = axisOptions('minx')[option], gap = o.nearGap(2), pose = poseOf('minx', option, [gap], { twists: [first] }), way = (a, g) => a.dir.map((x) => x * (a.cuts[g] < 0 ? -1 : 1)), mine = way(axisOf('minx', o.axis), gap);
    const other = PUZZLES.minx.axes.flatMap((a) => a.cuts.map((_, g) => ({ axis: a.id, gap: g, dir: way(a, g) }))).filter((s) => dot(s.dir, mine) < 0.3 && dot(s.dir, mine) > -0.9).sort((a, b) => dot(a.dir, pose.fwd) - dot(b.dir, pose.fwd))[nth];
    const picture = drawSides('minx', { ...pose, turns: [0] }, [{ axis: o.axis, gap, turn: first }, { ...other, turn }]), f = findPuzzle(picture, { puzzle: 'minx', option, start: start('minx', option) });
    assert.ok(f.sure, `${f.cost} ${f.lead}`); assert.equal(f.gaps.length, 1);
    const camera = (v) => [pose.right, pose.down, pose.fwd].map((e) => dot(e, v)), got = byLayer('minx', f.option, f.pose, f.gaps[0]).looks, hit = [[mine, first], [other.dir, turn]].find(([v]) => dot(camera(v), got) > 0.97);
    assert.ok(hit, 'one of the two');
    const m = M.placed(M.newMarks('minx'), f, sampler(picture)), r = M.solveMarks(m, W, H); assert.ok(r.ok, r.problem);
    assert.ok(apart('minx', option, hit[1], r.pairs[f.gaps[0]].angle) < 4, `${r.pairs.map((p) => p.angle)}`);
  });
}

test('FR-004: an FTO that is not off, seen from above: nothing is placed as if it were off', () => {
  const pose = poseOf('fto', 0, [0], { twists: [0.3], tilt: 0, lean: 65 }), f = findPuzzle(draw('fto', 0, [0], pose), { puzzle: 'fto', option: 0, start: aimedPose(M.newMarks('fto').pose, { k: 1.34375, v: -0.046153846153846156 }), aimed: true });
  assert.equal(f.sure, false, `${f.pose.turns.map((t) => t * 57.3)}, ${f.cost} ${f.lead}`);
});
test('FR-032: a Pyraminx with a layer and a tip off, on a soft picture: sure of the right angle or not sure', () => {
  const soft = ({ data, width, height }, r) => { // the mean of a square: what a phone that is not held still does to lines
    let from = Float32Array.from(data);
    for (const step of [4, 4 * width]) { const to = new Float32Array(from.length); for (let i = 0; i < from.length; i++) { let sum = 0, n = 0; for (let k = -r; k <= r; k++) { const j = i + k * step; if (j >= 0 && j < from.length) { sum += from[j]; n++; } } to[i] = sum / n; } from = to; }
    return { data: Uint8ClampedArray.from(from), width, height };
  };
  const o = axisOptions('pyram')[0], tips = PUZZLES.pyram.axes.filter((a) => a.id !== o.axis);
  for (const [twist, turn] of [[35, 45], [-45, 50]]) for (const r of [1, 3]) {
    const pose = poseOf('pyram', 0, [1], { twists: [twist] }), near = [...tips].sort((a, b) => dot(a.dir, pose.fwd) - dot(b.dir, pose.fwd))[0];
    const picture = soft(drawSides('pyram', { ...pose, turns: [0] }, [{ axis: o.axis, gap: 1, turn: twist }, { axis: near.id, gap: 0, turn }]), r), f = findPuzzle(picture, { puzzle: 'pyram', option: 0, start: start('pyram', 0), aimed: true, all: true });
    if (!f?.sure) continue;
    f.gaps.forEach((_, i) => { const a = Math.abs((((((f.pose.turns[i] - f.pose.turns[i + 1]) * 180) / Math.PI + 60) % 120) + 120) % 120 - 60); assert.ok(a > 7, `${twist}/${turn}, soft ${r}: sure of ${a.toFixed(1)} degrees`); });
  }
});
