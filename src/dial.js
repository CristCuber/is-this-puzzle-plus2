// The protractor on the photo: it lies flat on the part nearest to the camera, its zero line
// goes to a side of the far part, and the needle to the same side of the near part.
import { colourSpots, axis, cuts, firstIsNear, options, outline, spins } from './marks.js';
import { spot } from './pose.js';
import { PUZZLES, blocks } from './puzzles.js';
import { add, dot, len, rotate, scale, sub } from './vec.js';

const RING = [1.06, 1.45]; // radius, relative to the puzzle's own
const NO_FACE = 0.2;       // where there is no flat side to lie on: this far above the gap

export function dial(m, gap, face = facing(m, gap)) {
  const a = axis(m), near = firstIsNear(m), up = near ? 1 : -1, c = cuts(m).indexOf(gap);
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
  const { dir } = axis(m), eye = spins(m) ? scale(m.pose.fwd, -1) : options(m.puzzle)[m.option].eye;
  const worth = PUZZLES[m.puzzle].faces.map(({ n }) => { const s = across(n, dir), l = len(s); return l < 0.1 ? -Infinity : dot(s, eye) / l; });
  return worth.indexOf(Math.max(...worth));
}

const FLAT = 0.3; // narrow width of the ring over its wide one
/** Whether the dial is seen so near to its edge that its numbers run into each other. */
export function isFlat(d) {
  const ring = Array.from({ length: 36 }, (_, i) => d.at(d.outer, i * 10));
  const widths = Array.from({ length: 36 }, (_, i) => { const a = (i * Math.PI) / 36, x = ring.map((p) => p.u * Math.cos(a) + p.v * Math.sin(a)); return Math.max(...x) - Math.min(...x); });
  return Math.min(...widths) < FLAT * Math.max(...widths);
}
/** A straight scale instead; places run from 0 at its left end to 1 at its right end. */
export function bar({ limit, angle, off }) {
  const max = angle + off > 2 * limit ? 180 : 2 * limit, place = (a) => Math.min(Math.max(a / max, 0), 1), needle = [place(angle - off), place(angle + off)];
  const ticks = Array.from({ length: 13 }, (_, i) => i * (max > 90 ? 30 : 15)).filter((n) => n <= max && (max < 180 || n !== 150)).map((n) => ({ n, x: n / max }));
  return { max, limit: limit / max, needle, ticks: ticks.filter(({ x }) => Math.abs(x - limit / max) >= 0.06 && (x < needle[0] - 0.03 || x > needle[1] + 0.03)) };
}
/** The outer side whose directions are compared, on the part before the gap and on the one after it. */
export function comparedFaces(m, gap, face) {
  const c = cuts(m).indexOf(gap);
  return outline(m).filter((f) => f.face === face && (f.block === c || f.block === c + 1)).sort((a, b) => a.block - b.block);
}
