// The colours of a puzzle after whole moves, with layers part-turned on top, asked for one place in the picture at a time.
// Worked out with a ray from the camera, apart from src/solved.js, so that the tests do not check it against itself.
import { PUZZLES, axisOf } from '../src/puzzles.js';
import { axisOptions } from '../src/pose.js';
import { add, dot, rotate, scale } from '../src/vec.js';

const D = Math.PI / 180, DARK = [20, 20, 22], TABLE = [150, 140, 120];
const SIX = [[185, 25, 35], [235, 110, 30], [25, 75, 180], [20, 135, 55], [232, 232, 226], [225, 212, 35]]; // the order of the faces of a cube: opposite ones follow each other
const PAINT = { pyram: [[30, 60, 160], [20, 135, 50], [225, 215, 35], [190, 30, 45]], minx: [...SIX, [110, 45, 155], [95, 98, 104], [150, 205, 65], [240, 150, 175], [125, 185, 225], [235, 222, 175]], fto: [...SIX, [110, 45, 155], [95, 98, 104]] };
export const paintOf = (puzzle) => PAINT[puzzle] ?? SIX;

/** Every whole move of outer layers: [{ name, axis, gap, way, dir, cut, angle }]; the part with dot(p, dir) > cut turns. */
export const allMoves = (puzzle) => PUZZLES[puzzle].axes.filter((a) => a.step).flatMap((a) => a.cuts.flatMap((c, gap) => (puzzle === 'pyram' ? [1] : [1, -1]).flatMap((way) =>
  Array.from({ length: 360 / a.step - 1 }, (_, i) => ({ name: `${a.id}/${gap}${way > 0 ? '+' : '-'}${(i + 1) * a.step}`, axis: a.id, gap, way, dir: scale(a.dir, way), cut: way * c, angle: (i + 1) * a.step * D })))));

/**
 * sample(u, v) for such a puzzle. pose, gaps and option as in marks; moves: done in this order before the layers were part-turned. back(place, normal): instead of a turn, where the piece now at a place came from.
 * light(face, block): a factor for each of red, green and blue; logo: a dark print on the middle of one face.
 */
export function stateOf(puzzle, { option, gaps, pose }, moves = [], { light = () => [1, 1, 1], logo = null, noise = 0 } = {}) {
  const { faces, axes } = PUZZLES[puzzle], { dir, cuts } = axisOf(puzzle, axisOptions(puzzle)[option].axis), paint = paintOf(puzzle), ends = [Infinity, ...gaps.map((g) => cuts[g]), -Infinity];
  const eye = scale(add(add(scale(pose.right, pose.t[0]), scale(pose.down, pose.t[1])), scale(pose.fwd, pose.t[2])), -1);
  const parts = ends.slice(1).map((low, b) => { const back = (v) => rotate(v, dir, -pose.turns[b]); return { back, from: back(eye), planes: [...faces.map(({ n, d }, face) => ({ n, d, face })), ...(ends[b] < Infinity ? [{ n: dir, d: ends[b], face: -1 }] : []), ...(low > -Infinity ? [{ n: scale(dir, -1), d: -low, face: -1 }] : [])] }; });
  let seed = 5; const shake = () => { seed = (seed * 16807) % 2147483647; return 1 + noise * ((2 * seed) / 2147483647 - 1); };
  const hitAt = (u, v) => {
    const ray = add(add(scale(pose.right, u / pose.f), scale(pose.down, v / pose.f)), pose.fwd); let best = null;
    parts.forEach((p, block) => {
      const r = p.back(ray); let near = 0, far = Infinity, face = null;
      for (const q of p.planes) { const s = dot(q.n, r), h = q.d - dot(q.n, p.from); if (Math.abs(s) < 1e-12) { if (h < 0) far = -1; } else if (s < 0) { if (h / s > near) { near = h / s; face = q.face; } } else far = Math.min(far, h / s); }
      if (face !== null && near < far && (!best || near < best.near)) best = { near, face, block, at: add(p.from, scale(r, near)) };
    });
    return best;
  };
  /** The face whose colour is at that place: -1 inside the puzzle, null beside it or on a seam. */
  const colourAt = (u, v) => {
    const hit = hitAt(u, v); if (!hit) return null; if (hit.face < 0) return -1;
    if (Math.min(...axes.flatMap((a) => a.cuts.map((c) => Math.abs(dot(a.dir, hit.at) - c)))) < 0.01) return null;
    let p = hit.at, n = faces[hit.face].n;
    for (const m of [...moves].reverse()) if (m.back) [p, n] = m.back(p, n); else if (dot(m.dir, p) > m.cut) { p = rotate(p, m.dir, -m.angle); n = rotate(n, m.dir, -m.angle); }
    return faces.reduce((k, f, i) => (dot(f.n, n) > dot(faces[k].n, n) ? i : k), 0);
  };
  const sample = (u, v) => {
    const hit = hitAt(u, v), c = colourAt(u, v); if (!hit) return TABLE; if (c === null || c < 0) return DARK;
    const mid = hit.at.map((x, i) => x - faces[hit.face].n[i] * faces[hit.face].d), own = c === logo && Math.hypot(...mid) < 0.16 ? [25, 130, 95] : paint[c], l = light(hit.face, hit.block);
    return own.map((x, i) => Math.min(255, x * l[i] * shake()));
  };
  return { sample, colourAt, faceAt: (u, v) => hitAt(u, v)?.face ?? null };
}
