// Shapes of the puzzles: outer faces, turning axes and where the layers are cut.
// Unit: distance from the centre to a face is 1, except where noted. The real size does not
// matter for angles. Cut depths marked "assumed" differ by brand; check them on photos (T-07).
import { add, cross, dot, len, rotate, scale, sub } from './vec.js';

const unit = (v) => scale(v, 1 / len(v));
const signs = [1, -1];
const PHI = (1 + Math.sqrt(5)) / 2;

const cubeFaces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const octaFaces = signs.flatMap((a) => signs.flatMap((b) => signs.map((c) => unit([a, b, c]))));
const dodecaFaces = signs.flatMap((s) => signs.flatMap((t) => [[0, s, t * PHI], [s, t * PHI, 0], [t * PHI, 0, s]])).map(unit);
const tetraFaces = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => unit(scale(v, -1)));

const solid = (normals) => normals.map((n) => ({ n, d: 1 }));
/** One direction of each opposite pair. */
const half = (dirs) => dirs.filter((v, i) => !dirs.slice(0, i).some((w) => dot(v, w) < -0.999));
/** step: degrees after which a turned layer has the same shape again; null if only a full turn does. */
const axes = (dirs, cuts, step, kind) => dirs.map((dir, i) => ({ id: `${kind ?? 'a'}${i}`, kind, dir, cuts, step }));

const nxn = (n) => ({
  faces: solid(cubeFaces),
  axes: axes(half(cubeFaces), Array.from({ length: n - 1 }, (_, i) => 1 - (2 * (i + 1)) / n), 90),
});

// space: how far the edges of two parts stay from the cut between them, because pieces are rounded there.
// Skewb: from 14 corners marked on one real puzzle; without it the cut corners of both parts nearly coincide at 60°.
export const PUZZLES = {
  222: nxn(2), 333: nxn(3), 444: nxn(4), 555: nxn(5), 666: nxn(6), 777: nxn(7),
  minx: { faces: solid(dodecaFaces), axes: axes(half(dodecaFaces), [0.692, -0.692], 72) }, // from corners marked on 7 photos of one real puzzle: 0.688 to 0.695
  // A corner is 3 from the centre and the opposite face 1 on the other side. Tip: 5/3 would be three equal layers, the one real puzzle measured has 1.80; this is where its photos fit best and most often.
  pyram: { faces: solid(tetraFaces), axes: axes(tetraFaces.map((n) => scale(n, -1)), [1.72, 1 / 3], 120) },
  // hollow: how much nearer to the centre the edges of many real ones are halfway between two corners; between 0.03 and 0.06 it fits 6 photos and a clip of two real ones about equally well.
  skewb: { faces: solid(cubeFaces), axes: axes(half(octaFaces), [0], 120), space: 0.06, hollow: 0.04 },
  fto: { faces: solid(octaFaces), axes: axes(half(octaFaces), [1 / 3, -1 / 3], 120) },
  sq1: {
    faces: solid(cubeFaces),
    axes: [
      ...axes([[0, 0, 1]], [1 / 3, -1 / 3], 90, 'ud'), // assumed
      ...axes([[Math.cos(Math.PI / 12), Math.sin(Math.PI / 12), 0]], [0], null, 'slash'),
    ],
  },
};

export function axisOf(puzzle, axisId) {
  const p = PUZZLES[puzzle];
  if (!p) throw new RangeError(`No shape for ${puzzle}`);
  const axis = p.axes.find((a) => a.id === axisId);
  if (!axis) throw new RangeError(`${puzzle} has no axis ${axisId}`);
  return axis;
}

/**
 * The puzzle split only at the given gaps (0 = below the first layer). Layers that are still
 * aligned stay one block, so nobody has to mark all layers of a 7x7.
 * asHollow: with the edges of a Skewb as they are on many real ones. Only to find it; the points to mark are those of the plain shape.
 */
export function blocks(puzzle, axisId, gaps, asHollow = false) {
  const axis = axisOf(puzzle, axisId), { faces, space = 0, hollow = 0 } = PUZZLES[puzzle], shape = (points) => (asHollow && hollow ? hollowed(points, 1 - hollow) : points);
  const cutAt = [...new Set(gaps)].sort((a, b) => a - b);
  if (cutAt.some((g) => !(g in axis.cuts))) throw new RangeError(`${puzzle} has no gap ${gaps}`);
  const ends = [-1, ...cutAt, axis.cuts.length];
  return ends.slice(1).map((end, i) => {
    const start = ends[i], planes = faces.map((f, k) => ({ ...f, id: `f${k}`, face: k }));
    if (start >= 0) planes.push({ n: axis.dir, d: axis.cuts[start] - space, id: `g${start}` });
    if (end < axis.cuts.length) planes.push({ n: scale(axis.dir, -1), d: -axis.cuts[end] - space, id: `g${end}` });
    return { layers: Array.from({ length: end - start }, (_, k) => start + 1 + k), points: shape(corners(planes)) };
  });
}

/** What lies halfway between two corners of a cube moves towards its centre, on whole edges too. */
function hollowed(points, k) {
  const whole = points.filter((q) => q.faces.length === 3), middles = whole.flatMap((p, i) => whole.slice(i + 1).map((q) => ({ id: `${p.id} to ${q.id}`, at: scale(add(p.at, q.at), k / 2), faces: p.faces.filter((f) => q.faces.includes(f)) })).filter((q) => q.faces.length === 2));
  return [...points.map((q) => (whole.includes(q) ? q : { ...q, at: scale(q.at, k) })), ...middles];
}
function corners(planes) {
  const found = [];
  for (let i = 0; i < planes.length; i++) for (let j = 0; j < i; j++) {
    const line = cross(planes[i].n, planes[j].n);
    for (let k = 0; k < j; k++) {
      const [a, b, c] = [planes[i], planes[j], planes[k]], det = dot(c.n, line);
      if (Math.abs(det) < 1e-9) continue;
      const at = scale(add(add(scale(line, c.d), scale(cross(b.n, c.n), a.d)), scale(cross(c.n, a.n), b.d)), 1 / det);
      if (planes.some((p) => dot(p.n, at) > p.d + 1e-9)) continue;
      if (found.some((q) => len(sub(q.at, at)) < 1e-7)) continue;
      const on = planes.filter((p) => Math.abs(dot(p.n, at) - p.d) < 1e-7);
      found.push({ id: on.map((p) => p.id).join(' '), at, faces: on.filter((p) => 'face' in p).map((p) => p.face) });
    }
  }
  return found;
}

/** Corners on an outer face turned to the eye, when the block is turned by `angle` radians. */
export function visiblePoints(puzzle, block, axis, angle, eye) {
  const { faces } = PUZZLES[puzzle];
  return block.points.filter((q) => {
    const toEye = sub(eye, rotate(q.at, axis.dir, angle));
    return q.faces.some((f) => dot(rotate(faces[f].n, axis.dir, angle), toEye) > 1e-9);
  });
}

/** The puzzle to start with: the one measured last, or 3x3. */
export const firstPuzzle = (saved) => (Object.hasOwn(PUZZLES, saved ?? '') ? saved : '333');
