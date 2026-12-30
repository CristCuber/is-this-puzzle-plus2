// From corners marked on one photo to the angle between neighbouring layers.
// Unknown: where the puzzle is, the phone's focal length, and one angle per block. They are
// fitted together, so the phone does not have to be level.
import { minimise, normalEquations, solveLinear } from './fit.js';
import { PUZZLES, axisOf, blocks } from './puzzles.js';
import { limitFor } from './rules.js';
import { add, cross, dot, len, rotate, scale } from './vec.js';

const FOCAL = 0.75;        // focal length / long side of the photo, for a phone's 1x camera
const FOCAL_SPREAD = 0.15; // how far off that may be (relative, 1 sigma)
const MARKING = 0.018;     // how exactly a corner is marked, in puzzle units (0.5 mm on a 3x3)
const BAD_FIT = 0.1;       // above this the marks do not belong to this shape; a thumb on a phone makes about 0.08
const HIDDEN_FACE = -0.25; // a face may look slightly turned away because of marking errors
const TURN = 2 * Math.PI;

export function solve(o) {
  const { puzzle, gaps, hidden = [], width, height } = o, { problem, marks } = read(o), { axis } = problem, long = Math.max(width, height);
  const first = fit(problem, marks);
  if (!first) return { ok: false, problem: 'few-points' };
  if (first.rms > BAD_FIT || !first.plausible) return { ok: false, problem: 'bad-fit', worst: worstMark(problem, marks) };
  return { ok: true, rms: first.rms * first.unit * long, pairs: pairsOf(problem, axis, gaps, hidden, first) };
}
/** How badly the points fit the puzzle, in puzzle units; Infinity when they cannot belong to it. */
export function misfit(o) {
  const { problem, marks } = read(o), r = fit(problem, marks);
  return r?.plausible ? r.rms : Infinity;
}
function read({ puzzle, axis: axisId, gaps, points, width, height }) {
  const axis = axisOf(puzzle, axisId), parts = blocks(puzzle, axisId, gaps), long = Math.max(width, height);
  const marks = points.map((p) => {
    const corner = parts[p.block]?.points.find((q) => q.id === p.id);
    if (!corner) throw new RangeError(`${puzzle} has no point ${p.block} ${p.id}`);
    return { ...p, corner, u: (p.x - width / 2) / long, v: (p.y - height / 2) / long };
  });
  return { problem: { puzzle, axis }, marks };
}

function pairsOf({ puzzle }, axis, gaps, hidden, found) {
  const { limit, rule } = limitFor(puzzle, axis.kind), turned = [...new Set(gaps)].sort((a, b) => a - b);
  return axis.cuts.map((_, gap) => {
    const pair = { id: `gap${gap}`, limit, rule }, i = turned.indexOf(gap);
    const unseen = { ...pair, angle: null, error: null, seen: false };
    if (hidden.includes(gap)) return unseen;
    if (i < 0) return { ...pair, angle: 0, error: 0, seen: true, byEye: true };
    const a = found.order.indexOf(i), b = found.order.indexOf(i + 1);
    if (a < 0 || b < 0) return unseen;
    const by = found.angles[a] - found.angles[b], deg = 180 / Math.PI;
    return { ...pair, angle: Math.abs(by - TURN * Math.round(by / TURN)) * deg, error: found.error(a, b) * deg, seen: true };
  });
}

/** The mark without which the others fit, or null when no single one is to blame. */
function worstMark(problem, marks) {
  let best = null;
  marks.forEach((m, i) => {
    const r = fit(problem, marks.filter((_, k) => k !== i));
    if (r && r.plausible && r.rms <= BAD_FIT && (!best || r.rms < best.rms)) best = { rms: r.rms, m };
  });
  return best && { block: best.m.block, id: best.m.id };
}

function fit({ puzzle, axis }, all) {
  const count = new Map();
  for (const m of all) count.set(m.block, (count.get(m.block) ?? 0) + 1);
  // One corner alone would always fit at some angle, so it proves nothing.
  const order = [...count].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([b]) => b);
  const marks = all.filter((m) => order.includes(m.block)).map((m) => ({ ...m, k: order.indexOf(m.block) }));
  if (order.length < 2 || 2 * marks.length < 6 + order.length) return null;

  const solutions = starts(marks, axis, order.length).map((s) => refine(s, marks, axis));
  for (const s of solutions) s.plausible = facesEye(puzzle, axis, marks, s);
  solutions.sort((a, b) => b.plausible - a.plausible || a.cost - b.cost);
  const s = solutions[0], unit = (FOCAL * Math.exp(s.p[6])) / s.p[5];
  const free = Math.max(1, 2 * marks.length - s.p.length + 1);
  const sigma = Math.max(MARKING * unit, Math.sqrt(s.cost / free));
  const spread = covariance(s, marks, axis, sigma);
  const miss = marks.map((m, i) => Math.hypot(s.r[2 * i], s.r[2 * i + 1]));
  return {
    order, unit, plausible: s.plausible,
    rms: Math.sqrt(miss.reduce((n, d) => n + d * d, 0) / marks.length) / unit,
    angles: [0, ...s.p.slice(7)],
    error: (a, b) => {
      const g = s.p.map((_, i) => (i === 6 + a && a ? 1 : 0) - (i === 6 + b && b ? 1 : 0));
      return 1.96 * Math.sqrt(g.reduce((n, x, i) => n + x * g.reduce((m, y, j) => m + spread[i][j] * y, 0), 0));
    },
  };
}

/** p = small turn (3), place (3), log of focal / FOCAL, angle of each block after the first. */
function project(R, p, at, k, axis) {
  const w = k ? rotate(at, axis.dir, p[6 + k]) : at;
  const q = add(turnBy(p, [dot(R[0], w), dot(R[1], w), dot(R[2], w)]), [p[3], p[4], p[5]]);
  const f = (FOCAL * Math.exp(p[6])) / q[2];
  return [q[0] * f, q[1] * f, q[2]];
}
function turnBy(p, v) {
  const r = [p[0], p[1], p[2]], a = len(r);
  return a < 1e-12 ? add(v, cross(r, v)) : rotate(v, scale(r, 1 / a), a);
}
function residuals(R, p, marks, axis, prior) {
  const r = [];
  for (const m of marks) {
    const [u, v, z] = project(R, p, m.corner.at, m.k, axis);
    if (z < 0.1) return null;
    r.push(u - m.u, v - m.v);
  }
  r.push((p[6] / FOCAL_SPREAD) * prior);
  return r;
}

/** Rough poses, without perspective, from evenly spread viewing directions. */
const VIEWS = Array.from({ length: 60 }, (_, i) => {
  const z = 1 - (2 * i + 1) / 60, a = i * Math.PI * (3 - Math.sqrt(5)), s = Math.sqrt(1 - z * z);
  const fwd = [s * Math.cos(a), s * Math.sin(a), z], side = Math.abs(z) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const x = cross(fwd, side), right = scale(x, 1 / len(x));
  return Array.from({ length: 12 }, (_, k) => { const r = rotate(right, fwd, (k * TURN) / 12); return [r, cross(fwd, r), fwd]; });
}).flat();

function starts(marks, axis, count) {
  const groups = Array.from({ length: count }, (_, k) => marks.filter((m) => m.k === k));
  const mean = (list, f) => list.reduce((n, x) => n + f(x), 0) / list.length;
  const mu = mean(marks, (m) => m.u), mv = mean(marks, (m) => m.v);
  const size = Math.sqrt(mean(marks, (m) => (m.u - mu) ** 2 + (m.v - mv) ** 2));
  const found = VIEWS.map((R) => {
    const flat = (w) => [dot(R[0], w), dot(R[1], w)], angles = [];
    const place = (sets) => {
      const xy = sets.flat(), ms = groups.slice(0, sets.length).flat();
      const cx = mean(xy, (q) => q[0]), cy = mean(xy, (q) => q[1]), cu = mean(ms, (m) => m.u), cv = mean(ms, (m) => m.v);
      let up = 0, down = 1e-9;
      xy.forEach((q, i) => { up += (q[0] - cx) * (ms[i].u - cu) + (q[1] - cy) * (ms[i].v - cv); down += (q[0] - cx) ** 2 + (q[1] - cy) ** 2; });
      const s = Math.max(up / down, size / 3);
      let cost = 0;
      xy.forEach((q, i) => { cost += (s * (q[0] - cx) - ms[i].u + cu) ** 2 + (s * (q[1] - cy) - ms[i].v + cv) ** 2; });
      return { s, x: cu - s * cx, y: cv - s * cy, cost };
    };
    const sets = [groups[0].map((m) => flat(m.corner.at))];
    let best = place(sets);
    for (let k = 1; k < count; k++) {
      let pick = null;
      for (let i = 0; i < 24; i++) {
        const a = (i * TURN) / 24, set = groups[k].map((m) => flat(rotate(m.corner.at, axis.dir, a))), got = place([...sets, set]);
        if (!pick || got.cost < pick.got.cost) pick = { got, a, set };
      }
      sets.push(pick.set); angles.push(pick.a); best = pick.got;
    }
    const z = FOCAL / best.s;
    return { R, cost: best.cost, p: [0, 0, 0, best.x / best.s, best.y / best.s, Math.max(z, 3), 0, ...angles] };
  });
  return found.sort((a, b) => a.cost - b.cost).slice(0, 16);
}

function refine({ R, p }, marks, axis) {
  const prior = MARKING * (FOCAL / p[5]);
  return { R, prior, ...minimise((q) => residuals(R, q, marks, axis, prior), p) };
}
function covariance({ R, p, r, prior }, marks, axis, sigma) {
  // The focal length is only known from the prior, so its row is weighted by the final sigma.
  const { A } = normalEquations((q) => residuals(R, q, marks, axis, Math.min(prior, sigma)), p, r);
  const inverse = p.map((_, k) => solveLinear(A, p.map((__, i) => (i === k ? 1 : 0))));
  return inverse.map((row) => row.map((x) => x * sigma * sigma));
}

/** Every marked corner must be on a face that is turned to the camera. */
function facesEye(puzzle, axis, marks, { R, p, cost }) {
  if (!Number.isFinite(cost)) return false;
  const { faces } = PUZZLES[puzzle];
  return marks.every((m) => {
    const place = (w) => { const q = m.k ? rotate(w, axis.dir, p[6 + m.k]) : w; return turnBy(p, [dot(R[0], q), dot(R[1], q), dot(R[2], q)]); };
    const at = add(place(m.corner.at), [p[3], p[4], p[5]]), toEye = scale(at, -1 / len(at));
    return m.corner.faces.some((f) => dot(place(faces[f].n), toEye) > HIDDEN_FACE);
  });
}
