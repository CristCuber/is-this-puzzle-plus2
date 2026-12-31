// Draws a puzzle as a small picture, so that the search for its corners can be tested without photos.
import { axisOptions, inside, startPose, withSeams } from '../src/pose.js';
import { PUZZLES, axisOf } from '../src/puzzles.js';
import { add, cross, dot, len, rotate, scale, sub } from '../src/vec.js';

export const W = 720, H = 960, D = Math.PI / 180;
const PAINT = [[240, 240, 235], [30, 150, 60], [200, 30, 40], [30, 80, 190], [240, 130, 30], [235, 215, 40], [120, 60, 160], [90, 90, 95], [150, 200, 60], [240, 150, 180], [120, 190, 220], [210, 190, 150]];

/** The outline the app starts with, then moved: tilt in degrees around the line of sight, size as a factor, turns in degrees from the first gap on. */
export function poseOf(puzzle, option, gaps, { twists, tilt = 5, lean = 4, right = 0.02, size = 1.06 }) {
  const o = axisOptions(puzzle)[option], p = startPose(puzzle, o, gaps), turns = [0];
  for (const a of [...twists].reverse()) turns.unshift(turns[0] + a * D);
  const spin = (v) => rotate(rotate(v, p.fwd, tilt * D), p.right, lean * D);
  return { ...p, right: spin(p.right), down: spin(p.down), fwd: spin(p.fwd), t: [p.t[0] + right * p.t[2], p.t[1], p.t[2] / size], turns };
}

/** { data (RGBA), width, height }; nothing: the table without a puzzle; hollow: a Skewb with hollow edges. */
export const draw = (puzzle, option, gaps, pose, { nothing = false, hollow = false } = {}) => paint(nothing ? [] : withSeams(puzzle, axisOptions(puzzle)[option].axis, gaps, pose, hollow));

/**
 * A puzzle with several sides turned at once, which must not share pieces. Cut here on its own, without the outlines of the app.
 * pose: where the part that stays is; sides: [{ axis, gap, turn }], turn in degrees.
 */
export function drawSides(puzzle, pose, sides) {
  const { faces, axes } = PUZZLES[puzzle], cuts = axes.flatMap((a) => a.cuts.map((c) => (c < 0 ? { dir: scale(a.dir, -1), at: -c } : { dir: a.dir, at: c })));
  const off = sides.map(({ axis, gap, turn }) => { const a = axes.find((x) => x.id === axis), way = a.cuts[gap] < 0 ? -1 : 1; return { dir: scale(a.dir, way), at: way * a.cuts[gap], turn: way * turn * D }; });
  const eye = scale([pose.right, pose.down, pose.fwd].reduce((sum, v, i) => add(sum, scale(v, pose.t[i])), [0, 0, 0]), -1), flat = (p) => { const z = dot(pose.fwd, p) + pose.t[2]; return { u: (pose.f * (dot(pose.right, p) + pose.t[0])) / z, v: (pose.f * (dot(pose.down, p) + pose.t[1])) / z }; };
  /** The part of a flat shape where dot(p, dir) <= at. */
  const clip = (list, dir, at) => list.flatMap((p, i) => { const q = list[(i + 1) % list.length], a = dot(p, dir) - at, b = dot(q, dir) - at; return [...(a <= 0 ? [p] : []), ...(a * b < 0 ? [add(p, scale(sub(q, p), a / (a - b)))] : [])]; });
  const flatShape = (n, at, limits) => { const x = Math.abs(n[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0], a = cross(n, x), e = scale(a, 9 / len(a)), g = cross(n, e), mid = scale(n, at); return limits.reduce((list, [dir, max]) => clip(list, dir, max), [add(mid, e), add(mid, g), sub(mid, e), sub(mid, g)]); };
  const shell = faces.map((f) => [f.n, 1]), part = (limits, ends, turn, dir, own) => [...faces.map((f, face) => ({ n: f.n, at: 1, face })), ...ends].flatMap(({ n, at, face }) => {
    const shape = flatShape(n, at, [...shell, ...limits].filter(([m]) => dot(m, n) < 0.999)), spin = (p) => (turn ? rotate(p, dir, turn) : p);
    if (shape.length < 3 || dot(spin(n), sub(eye, spin(shape[0]))) <= 0) return [];
    const seams = face === null ? [] : cuts.filter((c) => c !== own && Math.abs(dot(c.dir, n)) < 0.999).flatMap((c) => { const ends2 = shape.flatMap((p, i) => { const q = shape[(i + 1) % shape.length], a = dot(p, c.dir) - c.at, b = dot(q, c.dir) - c.at; return a * b < -1e-12 ? [add(p, scale(sub(q, p), a / (a - b)))] : []; }); return ends2.length === 2 ? [ends2.map((p) => flat(spin(p)))] : []; });
    return [{ face, points: shape.map((p) => flat(spin(p))), seams }];
  });
  const body = part(off.map((c) => [c.dir, c.at]), off.map((c) => ({ n: c.dir, at: c.at, face: null }))), caps = off.map((c) => ({ front: dot(c.dir, eye) > c.at, z: dot(c.dir, eye), list: part([[scale(c.dir, -1), -c.at]], [{ n: scale(c.dir, -1), at: -c.at, face: null }], c.turn, c.dir) })).sort((a, b) => a.z - b.z);
  return paint([...caps.filter((c) => !c.front).flatMap((c) => c.list), ...body, ...caps.filter((c) => c.front).flatMap((c) => c.list)]);
}

/** shapes: from far to near, [{ face or null, points, seams }]. */
function paint(shapes) {
  const data = new Uint8ClampedArray(W * H * 4);
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 8 - 4; };
  const put = (x, y, rgb) => { for (let c = 0; c < 3; c++) data[4 * (y * W + x) + c] = rgb[c] + noise(); data[4 * (y * W + x) + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, [150 + y * 0.03, 135 + x * 0.02, 115]);
  const px = (q) => [q.u * H + W / 2, q.v * H + H / 2];
  for (const f of shapes) {
    const xy = f.points.map(px), lines = [...xy.map((a, i) => [a, xy[(i + 1) % xy.length]]), ...f.seams.map((s) => s.map(px))];
    const near = (x, y) => lines.some(([a, b]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy) < 1.6; });
    const range = (k, max) => [Math.max(0, Math.floor(Math.min(...xy.map((q) => q[k])))), Math.min(max - 1, Math.ceil(Math.max(...xy.map((q) => q[k]))))], [x0, x1] = range(0, W), [y0, y1] = range(1, H);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(f.points, (x - W / 2) / H, (y - H / 2) / H)) put(x, y, near(x, y) ? [18, 18, 20] : f.face === null ? [40, 40, 44] : PAINT[f.face]);
  }
  return { data, width: W, height: H };
}
/** Reads the colour at a place in such a picture. */
export const sampler = ({ data }) => (u, v) => { const i = 4 * (Math.min(H - 1, Math.max(0, Math.round(v * H + H / 2))) * W + Math.min(W - 1, Math.max(0, Math.round(u * H + W / 2)))); return [data[i], data[i + 1], data[i + 2]]; };
/** Degrees between two readings of a gap; a turn left or right is read as the same angle. */
export const apart = (puzzle, option, truth, got) => { const step = axisOf(puzzle, axisOptions(puzzle)[option].axis).step ?? 360, fold = (a) => { const v = ((a % step) + step) % step; return Math.min(v, step - v); }; return Math.abs(fold(truth) - fold(got)); };
