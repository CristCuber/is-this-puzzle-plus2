// Follows a puzzle that was found, from one picture of the live camera to the next: the outline is pulled onto the edges from where it was.
import { edgeMap, misplaced, strokes } from './edges.js';
import { moved } from './find.js';
import { axisOptions, withSeams } from './pose.js';
import { pull } from './pull.js';
import { PUZZLES, axisOf } from './puzzles.js';

// Set with the real photos, moved and blurred like in a hand: see PROJECT_LOG.
export const LOST = 0.53; // while following: 0.23 to 0.48 on the puzzle, 0.56 and more beside it
export const BLURRED = 0.25; // looked at closely: up to 0.23 when sharp
/** The outline of a Skewb with hollow edges fits less well: up to 0.54 while following, 0.73 and more beside it; sharp up to 0.40, blurred 0.49 and more. */
export const room = (state) => (state.hollow ? 0.1 : 0);
const GOOD = 0.4; // no need to try where it was as well
const LENS = 0.3; // the outline starts with this lens, as a logarithm, like in the search
const NEAR = [0.03, 0.012, 0.006], FAR = [0.06, ...NEAR]; // how far an edge may be, part of the size of the puzzle

const steps = (n, by) => Array.from({ length: 2 * n + 1 }, (_, i) => (i - n) * by);
const BESIDE = { places: steps(4, 0.05), sizes: [1], rolls: [0] }, AWAY = { places: steps(8, 0.05), sizes: [0.9, 1, 1.1], rolls: [-10, 0, 10] }; // parts of its size, and degrees
const WORTH = 0.03, PER_PLACE = 0.1; // how much better another place has to fit, and more so the farther it is
/** A hand moves farther between two pictures than an edge may be away. So first the whole drawing is tried at other places. The numbers of the best one, or null when it is fine where it is. */
function beside(map, lines, from, p0, big, { places, sizes, rolls }) {
  const z = from.t[2], u = (from.f * from.t[0]) / z, v = (from.f * from.t[1]) / z, size = (2 * from.f) / z; let best = { fit: Infinity }, here = 1;
  for (const roll of rolls) {
    const p = [...from.fwd.map((x) => (x * roll * Math.PI) / 180), ...p0.slice(3)], drawn = strokes(lines(p), 0.03 * big);
    for (const k of sizes) for (const a of places) for (const b of places) {
      const x = u + a * size, y = v + b * size, fit = misplaced(map, drawn, 0.04 * big, { k, u: x - u * k, v: y - v * k }) + PER_PLACE * Math.hypot(a, b);
      if (!roll && k === 1 && !a && !b) here = fit;
      if (fit < best.fit) best = { fit, p: [...p.slice(0, 3), x / k / from.f - from.t[0] / z, y / k / from.f - from.t[1] / z, -Math.log(k), ...p0.slice(6)] };
    }
  }
  return best.fit < here - WORTH ? best.p : null;
}

/**
 * state: { option, gaps, pose, hollow } from the search or from the picture before; wide: more time has passed since then;
 * close: this picture is kept, so every pixel counts. { state: where it is now, fit: how far the lines are from the edges }
 */
export function follow(picture, puzzle, state, { wide = false, close = false } = {}) {
  const map = edgeMap(picture, close ? 1 : 3), { option, gaps, pose, hollow = false } = state, id = axisOptions(puzzle)[option].axis, big = (2 * pose.f) / pose.t[2] / 0.42, l = Math.exp(LENS);
  const from = { ...pose, f: pose.f / l, t: [pose.t[0], pose.t[1], pose.t[2] / l] }, lines = (p) => withSeams(puzzle, id, gaps, moved(from, p), hollow);
  const p0 = [0, 0, 0, 0, 0, 0, LENS, ...gaps.map((_, i) => pose.turns[i] - pose.turns[i + 1])], other = close ? null : beside(map, lines, from, p0, big, wide ? AWAY : BESIDE);
  const settled = (at) => { const p = pull(map, { p: at, posed: (q) => moved(from, q), drawn: lines, lens: 6, dir: axisOf(puzzle, id).dir, normals: PUZZLES[puzzle].faces.map((f) => f.n), big, reaches: wide || close ? FAR : NEAR }); return { p, fit: misplaced(map, strokes(lines(p), 0.012 * big), 0.01 * big) }; };
  let best = settled(other ?? p0);
  if (other && !(best.fit < GOOD + room(state))) { const stayed = settled(p0); if (stayed.fit < best.fit) best = stayed; }
  return { state: { option, gaps, pose: moved(from, best.p), ...(hollow && { hollow }) }, fit: best.fit };
}
