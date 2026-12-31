// Follows a puzzle that was found, from one picture of the live camera to the next: the outline is pulled onto the edges from where it was.
import { edgeMap, misplaced, strokes } from './edges.js';
import { moved } from './find.js';
import { axisOptions, withSeams } from './pose.js';
import { pull } from './pull.js';
import { PUZZLES, axisOf } from './puzzles.js';

// Set with the real photos, moved and blurred like in a hand: see PROJECT_LOG.
export const LOST = 0.53; // while following: 0.23 to 0.48 on the puzzle, 0.56 and more beside it
export const BLURRED = 0.25; // looked at closely: up to 0.23 when sharp
const LENS = 0.3; // the outline starts with this lens, as a logarithm, like in the search
const NEAR = [0.03, 0.012, 0.006], FAR = [0.06, ...NEAR]; // how far an edge may be, part of the size of the puzzle

/**
 * state: { option, gaps, pose } from the search or from the picture before; wide: more time has passed since then;
 * close: this picture is kept, so every pixel counts. { state: where it is now, fit: how far the lines are from the edges }
 */
export function follow(picture, puzzle, state, { wide = false, close = false } = {}) {
  const map = edgeMap(picture, close ? 1 : 3), { option, gaps, pose } = state, id = axisOptions(puzzle)[option].axis, big = (2 * pose.f) / pose.t[2] / 0.42, l = Math.exp(LENS);
  const from = { ...pose, f: pose.f / l, t: [pose.t[0], pose.t[1], pose.t[2] / l] }, lines = (p) => withSeams(puzzle, id, gaps, moved(from, p));
  const p = pull(map, { p: [0, 0, 0, 0, 0, 0, LENS, ...gaps.map((_, i) => pose.turns[i] - pose.turns[i + 1])], posed: (q) => moved(from, q), drawn: lines, lens: 6, dir: axisOf(puzzle, id).dir, normals: PUZZLES[puzzle].faces.map((f) => f.n), big, reaches: wide || close ? FAR : NEAR });
  return { state: { option, gaps, pose: moved(from, p) }, fit: misplaced(map, strokes(lines(p), 0.012 * big), 0.01 * big) };
}
