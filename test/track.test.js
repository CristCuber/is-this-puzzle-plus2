// The puzzle is followed from one picture of the live camera to the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/marks.js';
import { BLURRED, LOST, follow } from '../src/track.js';
import { H, W, apart, draw, poseOf, sampler } from './draw.js';

const twistOf = (s, i = 0) => ((s.pose.turns[i] - s.pose.turns[i + 1]) * 180) / Math.PI;
for (const [puzzle, gaps, twists] of [['222', [0], [38]], ['333', [0], [33]], ['333', [0, 1], [30, 45]], ['555', [1], [34]], ['minx', [0], [33]], ['pyram', [0], [50]], ['fto', [0], [44]], ['sq1', [1], [35]]]) {
  test(`FR-020: ${puzzle} (${gaps}): followed while the hand moves, with the same angle`, () => {
    let state = { option: 0, gaps, pose: poseOf(puzzle, 0, gaps, { twists }) };
    for (const [tilt, lean, right, size] of [[6, 5, 0.03, 1.07], [7, 5.5, 0.036, 1.05], [6, 7, 0.03, 1.03]]) {
      const f = follow(draw(puzzle, 0, gaps, poseOf(puzzle, 0, gaps, { twists, tilt, lean, right, size })), puzzle, state);
      assert.ok(f.fit < LOST, `${f.fit}`); assert.deepEqual(f.state.gaps, gaps); assert.equal(f.state.option, 0); state = f.state;
    }
    gaps.forEach((_, i) => assert.ok(apart(puzzle, 0, twists[i], twistOf(state, i)) < 3, `${twistOf(state, i)}`));
  });
}
test('FR-020: a search takes a while, and the puzzle is still caught after the hand has moved on', () => {
  const state = { option: 0, gaps: [0], pose: poseOf('333', 0, [0], { twists: [33] }) }, f = follow(draw('333', 0, [0], poseOf('333', 0, [0], { twists: [33], tilt: 8, lean: 6, right: 0.05, size: 1.02 })), '333', state, { wide: true });
  assert.ok(f.fit < LOST, `${f.fit}`); assert.ok(apart('333', 0, 33, twistOf(f.state)) < 3);
});
for (const [puzzle, more] of [['333', { right: 0.09 }], ['minx', { right: -0.09, size: 1.04 }], ['sq1', { right: 0.08, tilt: 4 }]]) test(`FR-020: ${puzzle}: a quick move of the hand between two pictures does not lose it`, () => {
  const state = { option: 0, gaps: [0], pose: poseOf(puzzle, 0, [0], { twists: [33] }) }, f = follow(draw(puzzle, 0, [0], poseOf(puzzle, 0, [0], { twists: [33], ...more })), puzzle, state);
  assert.ok(f.fit < LOST, `${f.fit}`); assert.ok(apart(puzzle, 0, 33, twistOf(f.state)) < 3, `${twistOf(f.state)}`);
});
for (const more of [{ right: 0.15, size: 0.93 }, { right: -0.13, lean: 9 }]) test(`FR-020: ${JSON.stringify(more)}: after a search it is found again farther away`, () => {
  const state = { option: 0, gaps: [0], pose: poseOf('333', 0, [0], { twists: [33] }) }, f = follow(draw('333', 0, [0], poseOf('333', 0, [0], { twists: [33], ...more })), '333', state, { wide: true });
  assert.ok(f.fit < LOST, `${f.fit}`); assert.ok(apart('333', 0, 33, twistOf(f.state)) < 3, `${twistOf(f.state)}`);
});
test('FR-020: a puzzle that is gone, or somewhere else, does not count as followed', () => {
  const state = { option: 0, gaps: [0], pose: poseOf('333', 0, [0], { twists: [33] }) };
  assert.ok(!(follow(draw('333', 0, [0], null, { nothing: true }), '333', state).fit < LOST), 'gone');
  assert.ok(!(follow(draw('333', 0, [0], poseOf('333', 0, [0], { twists: [33], right: 0.3 })), '333', state, { wide: true }).fit < LOST), 'somewhere else');
});
/** Out of focus or moved: every pixel is the mean of a row and a column of 2r + 1. */
function smudged({ data, width, height }, r) {
  const pass = (from, by, n, lines, next) => { const to = new Uint8ClampedArray(from.length); for (let l = 0; l < lines; l++) for (let c = 0; c < 4; c++) { let sum = 0; const at = (i) => from[4 * (l * next + Math.min(n - 1, Math.max(0, i)) * by) + c]; for (let i = -r; i <= r; i++) sum += at(i); for (let i = 0; i < n; i++) { to[4 * (l * next + i * by) + c] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } return to; };
  return { data: pass(pass(data, 1, width, height, width), width, height, width, 1), width, height };
}
test('FR-021: the picture that is kept is looked at closely: a sharp one is good, a blurred one is not, and its points are where the puzzle is', () => {
  const pose = poseOf('333', 0, [0], { twists: [33], tilt: 6, right: 0.03 }), state = { option: 0, gaps: [0], pose: poseOf('333', 0, [0], { twists: [33] }) }, picture = draw('333', 0, [0], pose);
  const sharp = follow(picture, '333', state, { close: true }), blurred = follow(smudged(picture, 9), '333', state, { close: true });
  assert.ok(sharp.fit < BLURRED, `${sharp.fit}`); assert.ok(!(blurred.fit < BLURRED), `${blurred.fit}`);
  const m = M.placed(M.newMarks('333'), { ...sharp.state, sure: true }, sampler(picture)), r = M.solveMarks(m, W, H);
  assert.ok(m.auto && r.ok); assert.ok(apart('333', 0, 33, r.pairs[0].angle) < 2, `${r.pairs[0].angle}`);
});
