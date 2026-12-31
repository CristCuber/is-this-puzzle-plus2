// Where the puzzle stands in the photo, and the outline a person drags into place.
// Positions u, v: from the middle of the photo, in units of its long side.
import { minimise } from './fit.js';
import { PUZZLES, axisOf, blocks } from './puzzles.js';
import { add, cross, dot, len, rotate, scale, sub } from './vec.js';

const FOCAL = 0.75, START_TURN = -20, START_SIZE = 0.24, TILT = 40, STANDING = 50;
/** How far off a turned outline is drawn, in degrees: between the small twists and those past the limit. */
export const TURNED = 45;
const rad = (d) => (d * Math.PI) / 180, unit = (v) => scale(v, 1 / len(v));

/** How each puzzle stands on a table: which way is up, and after how many degrees it looks alike. */
const REST = {
  minx: (p) => [p.faces[0].n, 72], pyram: (p) => [scale(p.faces[0].n, -1), 120], fto: (p) => [p.faces[0].n, 120],
};
const rest = (puzzle) => REST[puzzle]?.(PUZZLES[puzzle]) ?? [[0, 0, 1], 90];

/**
 * Every axis that can be off, the most upright first. The puzzle is walked around until enough
 * corners on both sides of the gap are in view, so the outline doubles as advice on where to stand.
 */
export function axisOptions(puzzle) { return (known[puzzle] ??= findOptions(puzzle)); }
const known = {};
function findOptions(puzzle) {
  const p = PUZZLES[puzzle], [up, period] = rest(puzzle);
  const side = unit(p.faces.map((f) => sub(f.n, scale(up, dot(f.n, up)))).find((v) => len(v) > 0.1));
  const views = Array.from({ length: Math.round(3600 / period) }, (_, i) => (0.36 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.1) * period);
  return p.axes.flatMap((a) => (a.kind === 'slash' ? [0, 90] : [0]).map((more) => {
    let best = null;
    for (const v of a.kind === 'slash' ? [views[0]] : views) {
      const eye = add(scale(up, Math.sin(rad(TILT))), scale(rotate(side, up, rad(v + more)), Math.cos(rad(TILT)))), near = dot(a.dir, eye) >= 0;
      const o = { axis: a.id, up, eye, near, nearGap: (cuts) => (near ? 0 : cuts - 1), upright: Math.abs(dot(a.dir, up)) };
      const gaps = [o.nearGap(a.cuts.length)], seen = handlesOf(puzzle, a.id, gaps, startPose(puzzle, o, gaps)).map((h) => h.block);
      const score = [0, 1].reduce((n, b) => n + Math.min(4, seen.filter((x) => x === b).length), 0) + (near ? 0.5 : 0);
      if (!best || score > best.score) best = { score, o };
      if (score >= 8) break;
    }
    return best.o;
  })).sort((a, b) => Math.round((b.upright - a.upright) * 1e6));
}
/** gaps: where the outline is split; turned: those of them that start off, the rest start aligned. */
export function startPose(puzzle, option, gaps, turned = gaps) {
  const fwd = scale(option.eye, -1), right = unit(cross(fwd, option.up)), cuts = [...gaps].sort((a, b) => a - b), turns = [0];
  for (const g of [...cuts].reverse()) turns.unshift(turned.includes(g) ? (turns[0] ? 0 : rad(START_TURN)) : turns[0]);
  let pose = { right, down: cross(fwd, right), fwd, f: FOCAL, t: [0, 0, 8], turns };
  for (let i = 0; i < 6; i++) {
    const all = outlines(puzzle, option.axis, gaps, pose).flatMap((f) => f.points), us = all.map((q) => q.u), vs = all.map((q) => q.v);
    const [l, r, a, b] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], z = (pose.t[2] * Math.max(r - l, b - a)) / (2 * START_SIZE);
    pose = { ...pose, t: [pose.t[0] - (((l + r) / 2) * pose.t[2]) / pose.f, pose.t[1] - (((a + b) / 2) * pose.t[2]) / pose.f, z] };
  }
  return pose;
}

/**
 * An outline that is turned by hand: one part lies on the table, the other is off.
 * up: which way is up; eye: roughly where the camera is; twist: how far the first part is off, in degrees;
 * spin: degrees, the front goes right; place: the circle around it { u, v, r }.
 */
export function turnedPose({ up, eye }, { twist, spin, place }) {
  const side = unit(sub(eye, scale(up, dot(eye, up))));
  const fwd = scale(add(scale(up, Math.sin(rad(STANDING))), scale(rotate(side, up, rad(-spin)), Math.cos(rad(STANDING)))), -1), right = unit(cross(fwd, up));
  const z = (FOCAL * Math.sqrt(3)) / place.r; // the corners are the square root of 3 from the middle
  return { right, down: cross(fwd, right), fwd, f: FOCAL, t: [(place.u * z) / FOCAL, (place.v * z) / FOCAL, z], turns: [rad(twist), 0] };
}

/** How far a half leans when a Square-1 rests on a table, by how far its slash is twisted, in degrees. Worked out from its shape; it agrees with 4 photos. */
const LEAN = [[0, 0], [30, 20], [45, 23], [60, 22], [75, 14], [90, 7], [98, 10], [110, 15], [135, 23], [180, 0]];
/** A Square-1 twisted along its slash, seen from the front. end: 1 with the white side up, -1 the other way round. */
export function slashStand(twist, end) {
  const t = Math.abs(twist), i = Math.max(1, LEAN.findIndex(([a]) => a >= t)), [[a, x], [b, y]] = [LEAN[i - 1], LEAN[i]], lean = rad(x + ((y - x) * (t - a)) / (b - a));
  return { up: [Math.sin(lean), 0, end * Math.cos(lean)], eye: [0, -end, 0] };
}

function camera(pose, dir, turn, at) {
  const w = turn ? rotate(at, dir, turn) : at;
  return [dot(pose.right, w) + pose.t[0], dot(pose.down, w) + pose.t[1], dot(pose.fwd, w) + pose.t[2]];
}
const flat = (pose, q) => ({ u: (pose.f * q[0]) / q[2], v: (pose.f * q[1]) / q[2] });
/** Where a spot of the puzzle, turned with its part by `turn`, is in the photo. */
export const spot = (pose, dir, turn, at) => flat(pose, camera(pose, dir, turn, at));
const eyeOf = (pose) => scale(add(add(scale(pose.right, pose.t[0]), scale(pose.down, pose.t[1])), scale(pose.fwd, pose.t[2])), -1);

/** Block numbers from the farthest to the nearest. */
function farToNear(axis, gaps, pose, count) {
  const height = dot(axis.dir, eyeOf(pose)), cuts = [Infinity, ...[...gaps].sort((a, b) => a - b).map((g) => axis.cuts[g]), -Infinity];
  const away = (i) => Math.max(cuts[i + 1] - height, height - cuts[i], 0);
  return Array.from({ length: count }, (_, i) => i).sort((a, b) => away(b) - away(a));
}

/** Faces turned to the camera, back to front: [{ block, face (null = cut), points: [{ id, u, v }] }]. hollow: see blocks. */
export function outlines(puzzle, axisId, gaps, pose, hollow = false) {
  const axis = axisOf(puzzle, axisId), parts = blocks(puzzle, axisId, gaps, hollow), { faces } = PUZZLES[puzzle], eye = eyeOf(pose), out = [];
  for (const b of farToNear(axis, gaps, pose, parts.length)) {
    const { points, layers } = parts[b], turn = pose.turns[b];
    const planes = faces.map((f, i) => ({ n: f.n, face: i, on: points.filter((q) => q.faces.includes(i)) }));
    for (const [gap, sign] of [[layers[0] - 1, 1], [layers.at(-1), -1]]) if (gap >= 0 && gap < axis.cuts.length) planes.push({ n: scale(axis.dir, sign), face: null, on: points.filter((q) => q.id.split(' ').includes(`g${gap}`)) });
    for (const { n, face, on } of planes) {
      if (on.length < 3) continue;
      const mid = scale(on.reduce((s, q) => add(s, q.at), [0, 0, 0]), 1 / on.length);
      if (dot(rotate(n, axis.dir, turn), sub(eye, rotate(mid, axis.dir, turn))) <= 1e-9) continue;
      const x = unit(sub(on[0].at, mid)), y = cross(n, x), around = (q) => Math.atan2(dot(sub(q.at, mid), y), dot(sub(q.at, mid), x));
      out.push({ block: b, face, points: [...on].sort((p, q) => around(p) - around(q)).map((q) => ({ id: q.id, ...flat(pose, camera(pose, axis.dir, turn, q.at)) })) });
    }
  }
  return out;
}

/** The same faces with the lines between the pieces on them: seams, [[{ u, v }, { u, v }]]. */
export function withSeams(puzzle, axisId, gaps, pose, hollow = false) {
  const axis = axisOf(puzzle, axisId), parts = blocks(puzzle, axisId, gaps, hollow), split = new Set(gaps);
  const cutsOf = PUZZLES[puzzle].axes.flatMap((a) => a.cuts.flatMap((c, i) => (a.id === axisId && split.has(i) ? [] : [[a.dir, c]])));
  return outlines(puzzle, axisId, gaps, pose, hollow).map((f) => {
    if (f.face === null) return { ...f, seams: [] };
    const at = f.points.map((q) => parts[f.block].points.find((p) => p.id === q.id).at);
    const seams = cutsOf.flatMap(([dir, c]) => {
      const off = at.map((p) => dot(p, dir) - c), ends = [];
      if (!off.some((d) => d > 1e-6) || !off.some((d) => d < -1e-6)) return []; // beside the face or along its edge
      at.forEach((p, i) => {
        const j = (i + 1) % at.length;
        if (Math.abs(off[i]) <= 1e-6) ends.push(p);
        else if (Math.abs(off[j]) > 1e-6 && off[i] * off[j] < 0) ends.push(add(p, scale(sub(at[j], p), off[i] / (off[i] - off[j]))));
      });
      return ends.length === 2 ? [ends.map((p) => spot(pose, axis.dir, pose.turns[f.block], p))] : [];
    });
    return { ...f, seams };
  });
}

export function inside(points, u, v, margin = 0) {
  let sign = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length], side = ((b.u - a.u) * (v - a.v) - (b.v - a.v) * (u - a.u)) / (Math.hypot(b.u - a.u, b.v - a.v) || 1);
    if (Math.abs(side) <= margin || (sign && Math.sign(side) !== sign)) return false;
    sign = Math.sign(side);
  }
  return true;
}

/** Corners a person can see: on a face turned to the camera, not behind a nearer part. */
export function handlesOf(puzzle, axisId, gaps, pose) {
  const list = outlines(puzzle, axisId, gaps, pose), order = [...new Set(list.map((f) => f.block))], seen = new Map();
  for (const f of list) if (f.face !== null) for (const q of f.points) {
    const nearer = list.filter((g) => order.indexOf(g.block) > order.indexOf(f.block));
    if (!nearer.some((g) => inside(g.points, q.u, q.v, 0.002))) seen.set(`${f.block} ${q.id}`, { block: f.block, ...q });
  }
  return [...seen.values()].sort((a, b) => a.block - b.block || (a.id < b.id ? -1 : 1));
}

/** Moves the outline as little as needed so that the marked corners lie where they were put. */
export function follow(puzzle, axisId, gaps, pose, pins) {
  const axis = axisOf(puzzle, axisId), parts = blocks(puzzle, axisId, gaps), z = pose.t[2];
  const marks = pins.map((m) => ({ ...m, at: parts[m.block].points.find((q) => q.id === m.id).at }));
  const moved = (p) => {
    const r = [p[0], p[1], p[2]], size = len(r), spin = (v) => (size < 1e-12 ? add(v, cross(r, v)) : rotate(v, scale(r, 1 / size), size));
    return { ...pose, right: spin(pose.right), down: spin(pose.down), fwd: spin(pose.fwd), t: [pose.t[0] + p[3] * z, pose.t[1] + p[4] * z, z * Math.exp(p[5])], f: pose.f * Math.exp(p[6]), turns: pose.turns.map((t, i) => t + (i < pose.turns.length - 1 ? p[7 + i] : 0)) };
  };
  const loose = [0.6, 0.6, 0.6, 0.3, 0.3, 0.3, 0.05, ...pose.turns.slice(1).map(() => 0.8)], firm = 0.001;
  const { p } = minimise((q) => {
    const now = moved(q), out = [];
    for (const m of marks) {
      const c = camera(now, axis.dir, now.turns[m.block], m.at);
      if (c[2] < 0.5) return null;
      const s = flat(now, c); out.push((s.u - m.u) / firm, (s.v - m.v) / firm);
    }
    return [...out, ...q.map((x, i) => x / loose[i])];
  }, loose.map(() => 0));
  return moved(p);
}
