// Draws a puzzle as a small picture, so that the search for its corners can be tested without photos.
import { axisOptions, inside, startPose, withSeams } from '../src/pose.js';
import { axisOf } from '../src/puzzles.js';
import { rotate } from '../src/vec.js';

export const W = 720, H = 960, D = Math.PI / 180;
const PAINT = [[240, 240, 235], [30, 150, 60], [200, 30, 40], [30, 80, 190], [240, 130, 30], [235, 215, 40], [120, 60, 160], [90, 90, 95], [150, 200, 60], [240, 150, 180], [120, 190, 220], [210, 190, 150]];

/** The outline the app starts with, then moved: tilt in degrees around the line of sight, size as a factor, turns in degrees from the first gap on. */
export function poseOf(puzzle, option, gaps, { twists, tilt = 5, lean = 4, right = 0.02, size = 1.06 }) {
  const o = axisOptions(puzzle)[option], p = startPose(puzzle, o, gaps), turns = [0];
  for (const a of [...twists].reverse()) turns.unshift(turns[0] + a * D);
  const spin = (v) => rotate(rotate(v, p.fwd, tilt * D), p.right, lean * D);
  return { ...p, right: spin(p.right), down: spin(p.down), fwd: spin(p.fwd), t: [p.t[0] + right * p.t[2], p.t[1], p.t[2] / size], turns };
}

/** { data (RGBA), width, height }; nothing: the table without a puzzle. */
export function draw(puzzle, option, gaps, pose, { nothing = false } = {}) {
  const data = new Uint8ClampedArray(W * H * 4);
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 8 - 4; };
  const put = (x, y, rgb) => { for (let c = 0; c < 3; c++) data[4 * (y * W + x) + c] = rgb[c] + noise(); data[4 * (y * W + x) + 3] = 255; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) put(x, y, [150 + y * 0.03, 135 + x * 0.02, 115]);
  if (nothing) return { data, width: W, height: H };
  const px = (q) => [q.u * H + W / 2, q.v * H + H / 2];
  for (const f of withSeams(puzzle, axisOptions(puzzle)[option].axis, gaps, pose)) {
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
