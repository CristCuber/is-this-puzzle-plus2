// Which way the phone has to move when the live camera does not find the puzzle. No DOM.
// Two guesses are compared: where the best answer of a search lies although it is not sure, and where the picture has other colours than along its border.
// Each of them is wrong now and then, but seldom in the same way (PROJECT_LOG, 2026-12-31). When they do not agree, nothing is said.
import { axisOptions, outlines } from './pose.js';

export const WAYS = ['nearer', 'back', 'left', 'right', 'up', 'down'];
const SMALL = 0.55, LARGE = 1.2, BESIDE = 0.22; // size and distance from the middle, in circles; from there on a puzzle was found less often
const EASED = 0.05; // so much better than that, and the advice has been followed
const HUGE = 1.25, FITS = 0.4; // a puzzle that reaches past the border has no colours around it to compare; then the lines have to fit this well instead
const ACROSS = 72, RIM = 5, KINDS = 4, ROUNDS = 8, OTHER = 22, LEAST = 40, SHARE = 0.15; // cells across the short side; cells along the border; kinds of background; difference in colour (0 to 255); cells of a puzzle at least; part of the border a kind of background has at least

const spotAt = (u0, u1, v0, v1, { u, v, r }) => ({ x: ((u0 + u1) / 2 - u) / (2 * r), y: ((v0 + v1) / 2 - v) / (2 * r), size: Math.max(u1 - u0, v1 - v0) / (2 * r) });

/** Where the answer of a search puts the puzzle: { x, y: from the middle of the circle, size }, 1 is the width of the circle. circle: { u, v, r } from fromAim. */
export function spotOf(found, puzzle, circle) {
  if (!found?.pose) return null;
  const all = outlines(puzzle, axisOptions(puzzle)[found.option].axis, found.gaps, found.pose, found.hollow).flatMap((f) => f.points), us = all.map((p) => p.u), vs = all.map((p) => p.v);
  return all.length ? spotAt(Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs), circle) : null;
}

/** The picture in cells: how light (counted less, for shadows) and which colour. */
function cells({ data, width, height }) {
  const bytes = data.length / (width * height), size = Math.min(width, height) / ACROSS, w = Math.floor(width / size), h = Math.floor(height / size), step = Math.max(1, Math.floor(size / 5)), list = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = Math.floor(y * size); j < Math.floor((y + 1) * size); j += step) for (let i = Math.floor(x * size); i < Math.floor((x + 1) * size); i += step) { const at = bytes * (j * width + i); r += data[at]; g += data[at + 1]; b += data[at + 2]; n++; }
    const light = (r + g + b) / (3 * n);
    list.push([light * 0.35, r / n - light, b / n - light]);
  }
  return { w, h, list };
}
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The largest part of the picture whose colours are not those along its border, as in spotOf. null: there is none. */
export function spotByColour(picture, circle) {
  const { w, h, list } = cells(picture), rim = list.filter((_, i) => { const x = i % w, y = Math.floor(i / w); return x < RIM || y < RIM || x >= w - RIM || y >= h - RIM; });
  let kinds = Array.from({ length: KINDS }, (_, i) => rim[Math.floor((i * (rim.length - 1)) / (KINDS - 1))]);
  for (let round = 0; round < ROUNDS; round++) {
    const sums = kinds.map(() => [0, 0, 0, 0]);
    for (const c of rim) { const s = sums[kinds.reduce((best, k, i) => (apart(c, k) < apart(c, kinds[best]) ? i : best), 0)]; s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; s[3]++; }
    kinds = sums.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : kinds[i]));
  }
  // a puzzle that reaches over the border has a part of it too, but a small one
  const count = kinds.map(() => 0); for (const c of rim) count[kinds.reduce((best, k, i) => (apart(c, k) < apart(c, kinds[best]) ? i : best), 0)]++;
  const most = Math.max(...count); kinds = kinds.filter((_, i) => count[i] === most || count[i] >= SHARE * rim.length);
  const other = list.map((c) => kinds.every((k) => apart(c, k) > OTHER)); let best = null;
  for (let i = 0; i < other.length; i++) {
    if (!other[i]) continue;
    const todo = [i], part = { n: 0, x0: w, x1: 0, y0: h, y1: 0 }; other[i] = false;
    while (todo.length) {
      const at = todo.pop(), x = at % w, y = Math.floor(at / w);
      part.n++; part.x0 = Math.min(part.x0, x); part.x1 = Math.max(part.x1, x + 1); part.y0 = Math.min(part.y0, y); part.y1 = Math.max(part.y1, y + 1);
      for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < w && b < h && other[b * w + a]) { other[b * w + a] = false; todo.push(b * w + a); }
    }
    if (part.n > (best?.n ?? LEAST - 1)) best = part;
  }
  const long = Math.max(w, h);
  return best && spotAt((best.x0 - w / 2) / long, (best.x1 - w / 2) / long, (best.y0 - h / 2) / long, (best.y1 - h / 2) / long, circle);
}

const SHAKE = 3, ANOTHER = 8, APART = 60; // cells a hand may shake; change from there on, up to 6 in a hand at rest and 12 to 22 after walking on for two seconds; the most one cell counts
/** How much what is in the circle differs in b from a, however it is shifted by a little, and not counting that all of it became lighter or of another tint. Infinity: the phone was turned. */
export function change(a, b, circle) {
  const p = cells(a), q = cells(b), long = Math.max(p.w, p.h), u = p.w / 2 + circle.u * long, v = p.h / 2 + circle.v * long, r = circle.r * long, inside = [];
  if (p.w !== q.w || p.h !== q.h) return Infinity;
  for (let y = Math.max(0, Math.ceil(v - r)); y <= Math.min(p.h - 1, v + r); y++) for (let x = Math.max(0, Math.ceil(u - r)); x <= Math.min(p.w - 1, u + r); x++) if (Math.hypot(x - u, y - v) <= r) inside.push([x, y, p.list[y * p.w + x]]);
  let least = Infinity;
  for (let dy = -SHAKE; dy <= SHAKE; dy++) for (let dx = -SHAKE; dx <= SHAKE; dx++) {
    const pairs = [], all = [0, 0, 0];
    for (const [x, y, c] of inside) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < q.w && Y < q.h) { const d = q.list[Y * q.w + X]; pairs.push([c, d]); for (let k = 0; k < 3; k++) all[k] += c[k] - d[k]; } }
    if (!pairs.length) continue;
    const [l, m, n] = all.map((s) => s / pairs.length); let sum = 0;
    for (const [c, d] of pairs) sum += Math.min(APART, Math.hypot(c[0] - d[0] - l, c[1] - d[1] - m, c[2] - d[2] - n));
    least = Math.min(least, sum / pairs.length);
  }
  return least;
}
/** Whether the camera looks from somewhere else in b than in a. */
export const otherView = (a, b, circle) => change(a, b, circle) >= ANOTHER;

/** How far each thing is from where it should be, as the way the phone has to go: to where the puzzle is. Only what is over 1, too far. */
function tooFar({ x, y, size }) {
  return new Map([['nearer', (SMALL - size) / 0.2 + 1], ['back', (size - LARGE) / 0.2 + 1], [x < 0 ? 'left' : 'right', Math.abs(x) / BESIDE], [y < 0 ? 'up' : 'down', Math.abs(y) / BESIDE]].filter(([, much]) => much > 1));
}
const most = (ways) => [...ways].reduce((a, b) => (b[1] > (a?.[1] ?? 0) ? b : a), null)?.[0] ?? null;
/** The way that is needed most. null: none. */
export const wayFrom = (spot) => (spot ? most(tooFar(spot)) : null);
/** The way both guesses ask for; of several the one that the colours show most. */
export function sharedWay(answer, colours) {
  if (!answer || !colours) return null;
  const also = tooFar(answer);
  return most([...tooFar(colours)].filter(([way]) => also.has(way)));
}

/** found: an answer that is not sure, or that could not be followed; picture: the one it is about. */
export function wayToMove(found, picture, puzzle, circle) {
  const spot = spotOf(found, puzzle, circle);
  if (!spot || !wayFrom(spot)) return null;
  if (spot.size > HUGE && found.cost < FITS) return 'back';
  return sharedWay(spot, spotByColour(picture, circle));
}

/** Whether a later picture still asks for that. Judged by the colours alone, which takes a few milliseconds and not a search. */
export function needs(way, picture, circle) {
  const spot = spotByColour(picture, circle);
  if (!spot) return true;
  const { x, y, size } = spot, near = BESIDE - EASED;
  return { nearer: size < SMALL + EASED, back: size > LARGE - 2 * EASED || Math.abs(x) > near || Math.abs(y) > near, left: x < -near, right: x > near, up: y < -near, down: y > near }[way];
}
