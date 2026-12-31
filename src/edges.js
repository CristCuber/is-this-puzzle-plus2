// Edges in a photo, and how well the lines of an outline lie on them.
// Positions u, v: from the middle of the photo, in units of its long side.
import { inside } from './pose.js';

const WAYS = 12; // directions an edge can have
const WEAK = 0.035; // a change of brightness smaller than this is no edge
const SEAM = 0.6; // lines between pieces count for less than the shape itself
const BLUR = [0.06, 0.24, 0.4, 0.24, 0.06], FAR = 1e6;

/** Every `step` x `step` pixels of the picture become one, in three channels, evened out for bright and dark. */
function smaller({ data, width, height }, step, w, h) {
  const n = data.length / (width * height);
  return [0, 1, 2].map((c) => {
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let j = 0; j < step; j++) for (let i = 0; i < step; i++) sum += data[((y * step + j) * width + x * step + i) * n + c];
      out[y * w + x] = Math.sqrt(sum / (step * step * 255));
    }
    return out;
  });
}
function blur(a, w, h) {
  const across = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -2; d <= 2; d++) s += BLUR[d + 2] * a[y * w + Math.min(w - 1, Math.max(0, x + d))]; across[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let d = -2; d <= 2; d++) s += BLUR[d + 2] * across[Math.min(h - 1, Math.max(0, y + d)) * w + x]; out[y * w + x] = s; }
  return out;
}
/** Squared distance to the nearest zero along one line of f (Felzenszwalb and Huttenlocher). */
function nearest(f) {
  const n = f.length, d = new Float32Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  let k = 0;
  z[0] = -1e20; z[1] = 1e20;
  for (let q = 1; q < n; q++) {
    let s;
    do { s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) ** 2 + f[v[k]]; }
  return d;
}

/**
 * picture: { data, width, height }, 3 or 4 bytes a pixel. step: how many pixels become one.
 * { w, h, near: per direction the distance to the nearest edge, list: [x, y, x, y, ...] of all edges }
 */
export function edgeMap(picture, step) {
  const w = Math.floor(picture.width / step), h = Math.floor(picture.height / step), channels = smaller(picture, step, w, h).map((a) => blur(a, w, h));
  const strength = new Float32Array(w * h), across = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    let xx = 0, yy = 0, xy = 0;
    for (const a of channels) { const gx = a[i + 1] - a[i - 1], gy = a[i + w] - a[i - w]; xx += gx * gx; yy += gy * gy; xy += gx * gy; }
    strength[i] = Math.sqrt((xx + yy) / 2 + Math.hypot((xx - yy) / 2, xy)); across[i] = 0.5 * Math.atan2(2 * xy, xx - yy);
  }
  const near = Array.from({ length: WAYS }, () => new Float32Array(w * h).fill(FAR)), list = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x, m = strength[i];
    if (m < WEAK) continue;
    const dx = Math.cos(across[i]), dy = Math.sin(across[i]);
    const at = (s) => { const X = x + s * dx, Y = y + s * dy, a = Math.floor(X), b = Math.floor(Y), p = X - a, q = Y - b, j = b * w + a; return strength[j] * (1 - p) * (1 - q) + strength[j + 1] * p * (1 - q) + strength[j + w] * (1 - p) * q + strength[j + w + 1] * p * q; };
    if (m < at(1) || m < at(-1)) continue; // only the ridge
    const way = ((across[i] / Math.PI + 1) % 1) * WAYS;
    for (const n of [Math.floor(way), Math.floor(way + 0.5), Math.floor(way - 0.5 + WAYS)]) near[n % WAYS][i] = 0;
    list.push(x, y);
  }
  for (const a of near) {
    for (let x = 0; x < w; x++) { const d = nearest(Float32Array.from({ length: h }, (_, y) => a[y * w + x])); for (let y = 0; y < h; y++) a[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { const d = nearest(a.slice(y * w, y * w + w)); for (let x = 0; x < w; x++) a[y * w + x] = Math.sqrt(d[x]); }
  }
  return { w, h, near, list };
}

/** faces: from withSeams. The lines in view as short strokes: [u, v, direction across the line, weight, block (null for a cut)]. */
export function strokes(faces, every = 0.012) {
  const order = [...new Set(faces.map((f) => f.block))], out = [];
  for (const f of faces) {
    const nearer = faces.filter((g) => order.indexOf(g.block) > order.indexOf(f.block));
    const lines = [...f.points.map((p, i) => [p, f.points[(i + 1) % f.points.length], 1]), ...f.seams.map((s) => [s[0], s[1], SEAM])];
    for (const [a, b, weight] of lines) {
      const du = b.u - a.u, dv = b.v - a.v, long = Math.hypot(du, dv), n = Math.max(2, Math.round(long / every)), across = Math.atan2(du, -dv);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n, u = a.u + du * k, v = a.v + dv * k;
        if (!nearer.some((g) => inside(g.points, u, v))) out.push([u, v, across, (weight * long) / n, f.face === null ? null : f.block]);
      }
    }
  }
  return out;
}
/** How far a place in the photo is from the nearest edge of its own direction, at most `most`; all in parts of the long side. */
export function distance({ w, h, near }) {
  const long = Math.max(w, h);
  return (u, v, across, most) => {
    const x = u * long + w / 2, y = v * long + h / 2;
    if (!(x >= 1 && y >= 1 && x < w - 2 && y < h - 2)) return most;
    const a = Math.floor(x), b = Math.floor(y), p = x - a, q = y - b, i = b * w + a, m = near[Math.round((((across / Math.PI) % 1) + 1) % 1 * WAYS - 0.5 + WAYS) % WAYS];
    return Math.min(most, (m[i] * (1 - p) * (1 - q) + m[i + 1] * p * (1 - q) + m[i + w] * (1 - p) * q + m[i + w + 1] * p * q) / long);
  };
}
/** How far the strokes are from edges of their own direction: 0 all on one, 1 all `reach` or more away. reach: part of the long side. to: the drawing made k times as large, then shifted. */
export function misplaced(map, list, reach, to = { k: 1, u: 0, v: 0 }) {
  const at = distance(map);
  let sum = 0, all = 0;
  for (const [u, v, across, weight] of list) { sum += (weight * at(u * to.k + to.u, v * to.k + to.v, across, reach)) / reach; all += weight; }
  return all ? sum / all : 1;
}
/** The other way round: the part of the edges inside the outline that none of its lines explains. big: how large the puzzle is, 1 is usual. */
export function unexplained({ w, h, list }, faces, big = 1) {
  const REACH = 2.2 * big, long = Math.max(w, h), drawn = new Uint8Array(w * h), k = Math.ceil(REACH), outer = faces.filter((f) => f.face !== null);
  for (const [u, v] of strokes(faces, 0.6 / long)) {
    const x = u * long + w / 2, y = v * long + h / 2;
    for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) {
      const a = Math.round(x) + i, b = Math.round(y) + j;
      if (a >= 0 && b >= 0 && a < w && b < h && (a - x) ** 2 + (b - y) ** 2 <= REACH * REACH) drawn[b * w + a] = 1;
    }
  }
  let all = 0, none = 0;
  for (let i = 0; i < list.length; i += 2) {
    const x = list[i], y = list[i + 1];
    if (!outer.some((f) => inside(f.points, (x - w / 2) / long, (y - h / 2) / long))) continue;
    all++; if (!drawn[y * w + x]) none++;
  }
  return all > 20 ? none / all : 1;
}
