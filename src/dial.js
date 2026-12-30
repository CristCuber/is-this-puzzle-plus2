// The protractor on the photo: it lies flat on the part nearest to the camera, its zero line
// goes to a side of the far part, and the needle to the same side of the near part.
import { colourSpots, axis, cuts, options } from './marks.js';
import { spot } from './pose.js';
import { PUZZLES, blocks } from './puzzles.js';
import { add, dot, len, rotate, scale, sub } from './vec.js';

const RING = [1.06, 1.45]; // radius, relative to the puzzle's own
const NO_FACE = 0.2;       // where there is no flat side to lie on: this far above the gap

export function dial(m, gap, face = facing(m, gap)) {
  const a = axis(m), { near } = options(m.puzzle)[m.option], up = near ? 1 : -1, c = cuts(m).indexOf(gap);
  const [turnNear, turnFar] = near ? [m.pose.turns[c], m.pose.turns[c + 1]] : [m.pose.turns[c + 1], m.pose.turns[c]];
  const all = blocks(m.puzzle, a.id, cuts(m)).flatMap((b) => b.points.map((q) => q.at)), heights = all.map((q) => up * dot(q, a.dir));
  const radius = Math.max(...all.map((q) => len(across(q, a.dir)))), top = Math.max(...heights), cut = up * a.cuts[gap];
  const flat = PUZZLES[m.puzzle].faces.some((f) => dot(f.n, a.dir) * up > 1 - 1e-6), height = up * (flat ? top : cut + NO_FACE * (top - cut));
  const side = across(PUZZLES[m.puzzle].faces[face].n, a.dir), zero = scale(side, 1 / len(side));
  const full = 2 * Math.PI, by = turnNear - turnFar, turn = by - full * Math.round(by / full), way = turn < 0 ? -1 : 1;
  const place = (r, angle) => add(scale(a.dir, height), scale(rotate(zero, a.dir, (way * angle * Math.PI) / 180), r));
  return {
    face, turn: (turn * 180) / Math.PI, inner: radius * RING[0], outer: radius * RING[1],
    /** Photo position at a radius and an angle, in degrees from the zero line. */
    at: (r, angle) => spot(m.pose, a.dir, turnFar, place(r, angle)),
  };
}
const across = (v, dir) => sub(v, scale(dir, dot(v, dir)));

/** The side whose colours were compared; where none is in view on both parts, one towards the camera. */
function facing(m, gap) {
  const seen = colourSpots(m, gap);
  if (seen) return seen.face;
  const { dir } = axis(m), { eye } = options(m.puzzle)[m.option];
  const worth = PUZZLES[m.puzzle].faces.map(({ n }) => { const s = across(n, dir), l = len(s); return l < 0.1 ? -Infinity : dot(s, eye) / l; });
  return worth.indexOf(Math.max(...worth));
}
