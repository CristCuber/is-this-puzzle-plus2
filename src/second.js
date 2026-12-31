// Sides of a Megaminx that do not touch can both be off, and only one of them is measured. This looks for another one:
// every other side is tried turned and not turned, and each time the whole puzzle settles on the edges in the photo again.
import { distance, edgeMap, strokes } from './edges.js';
import { solveLinear } from './fit.js';
import { axisOptions, inside, startPose, withSeams } from './pose.js';
import { PUZZLES, axisOf } from './puzzles.js';
import { add, dot, len, rotate, scale } from './vec.js';

const SEVERAL = ['minx'];
const TOUCH = 0.3, ACROSS = -0.9; // cosines: sides closer than this share pieces; the one across is on the same axis and has its own gap
// Set on 14 photos of one real puzzle and checked on drawn ones: see PROJECT_LOG.
const BETTER = 0.01, FITS = 0.3, GAIN = 0.08; // turned fits this much better as a whole, this well on the side itself, and there this much better: a side seen from its edge gains little
const LEAST = 8, SMALL = 0.4; // degrees; how much of the side has to be in view, next to the size of the puzzle
const GUESSES = [-33, -22, 22, 33], ALIGNED = [0.014, 0.007], LOOSE = [0.022, 0.011, 0.006], NEAR = 0.007; // parts of the long side, for a puzzle of the usual size
const EVERY = 0.01, FINE = 0.006, ALONG = 0.003, STEPS = 7, TRIES = 4, H = 1e-4, HINGE = 7, D = Math.PI / 180;

const sizeOf = (pose) => (2 * pose.f) / pose.t[2];
const eyeOf = (q) => scale(add(add(scale(q.right, q.t[0]), scale(q.down, q.t[1])), scale(q.fwd, q.t[2])), -1);
/** Every side that can turn: { axis, gap, dir: out of the puzzle, at: how far out the cut is, first: whether it is the first part of its axis }. */
const sidesOf = (puzzle) => PUZZLES[puzzle].axes.flatMap((a) => a.cuts.map((c, gap) => ({ axis: a.id, along: a.dir, gap, first: c > 0, dir: c > 0 ? a.dir : scale(a.dir, -1), at: Math.abs(c) })));

/** p: turn of the view (3), place (2), distance, lens, then the angle of every side. */
function moved(pose, p) {
  const r = p.slice(0, 3), size = len(r), spin = (v) => (size < 1e-12 ? v : rotate(v, scale(r, 1 / size), size)), z = pose.t[2], lens = Math.exp(p[6]);
  return { right: spin(pose.right), down: spin(pose.down), fwd: spin(pose.fwd), f: pose.f * lens, t: [pose.t[0] + p[3] * z, pose.t[1] + p[4] * z, z * lens * Math.exp(p[5])] };
}
/** The faces of one side, turned, and those of the rest that cover it. */
function faces(puzzle, pose, side, angle) {
  const all = withSeams(puzzle, side.axis, [side.gap], { ...pose, turns: side.first ? [angle, 0] : [0, angle] }), mine = side.first ? 0 : 1, order = [...new Set(all.map((f) => f.block))];
  return { mine: all.filter((f) => f.block === mine), rest: all.filter((f) => f.block !== mine), behind: order.indexOf(mine) < order.length - 1 };
}
/** What there is to see: [{ side: its number or -1 for the part that stays, faces, over: what covers them }]. */
function parts(puzzle, pose, sides, angles) {
  const eye = eyeOf(pose), list = sides.map((s, i) => ({ side: i, z: dot(s.dir, eye), ...faces(puzzle, pose, s, angles[i]) }));
  return [{ side: -1, faces: list[0].rest, over: list.filter((x) => !x.behind).flatMap((x) => x.mine) },
    ...list.map((x) => ({ side: x.side, faces: x.mine, over: [...(x.behind ? x.rest : []), ...list.filter((y) => y.z > x.z).flatMap((y) => y.mine)] }))];
}
/** The lines in view as short strokes, as places on the puzzle: [here, a little further along the line, side, weight]. */
function pinned(puzzle, pose, sides, angles, every) {
  const eye = eyeOf(pose), normals = PUZZLES[puzzle].faces.map((f) => f.n), out = [];
  for (const { side, faces: list, over } of parts(puzzle, pose, sides, angles)) for (const f of list) {
    if (f.face === null) continue;
    const turn = side < 0 ? 0 : angles[side], along = side < 0 ? null : sides[side].along, n = turn ? rotate(normals[f.face], along, turn) : normals[f.face], above = 1 - dot(n, eye); // every face is 1 from the middle
    const back = (u, v) => { const ray = add(add(scale(pose.right, u / pose.f), scale(pose.down, v / pose.f)), pose.fwd), q = add(eye, scale(ray, above / dot(n, ray))); return turn ? rotate(q, along, -turn) : q; };
    for (const [u, v, across, weight] of strokes([f], every)) {
      if (over.some((g) => inside(g.points, u, v))) continue;
      const here = back(u, v);
      if (side < 0 && sides.some((s) => dot(here, s.dir) > s.at + 0.02)) continue; // belongs to a side
      out.push([here, back(u + ALONG * Math.sin(across), v - ALONG * Math.cos(across)), side, weight]);
    }
  }
  return out;
}
const flat = (pose, q) => { const z = dot(pose.fwd, q) + pose.t[2]; return [(pose.f * (dot(pose.right, q) + pose.t[0])) / z, (pose.f * (dot(pose.down, q) + pose.t[1])) / z]; };
const offs = (at, pins, pose, sides, angles, most) => pins.map(([a, b, side]) => {
  const turn = side < 0 ? 0 : angles[side], put = (q) => flat(pose, turn ? rotate(q, sides[side].along, turn) : q), [u, v] = put(a), [u2, v2] = put(b);
  return at(u, v, Math.atan2(u2 - u, v - v2), most);
});
const squares = (r) => { let n = 0; for (const x of r) n += x * x; return n; };
const by = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

/** Lets the puzzle and the angles move onto the edges. held: the last side keeps its angle. { pose, angles, all, own: how far off the lines are, of everything and of the last side; seen: how much of it shows }. */
function settle(at, puzzle, from, sides, angles, { held, reaches, big }) {
  let p = [0, 0, 0, 0, 0, 0, 0, ...angles];
  const free = p.map((_, i) => i).slice(0, held ? -1 : undefined), turnsOf = (q) => q.slice(HINGE);
  for (const reach of reaches) {
    const most = reach * big, pins = pinned(puzzle, moved(from, p), sides, turnsOf(p), EVERY * big), root = pins.map((x) => Math.sqrt(x[3])), all = Math.sqrt(pins.reduce((n, x) => n + x[3], 0));
    const off = (q) => [...offs(at, pins, moved(from, q), sides, turnsOf(q), most).map((x, i) => x * root[i]), all * q[6] * 0.003];
    let r = off(p), cost = squares(r), damp = 0.01;
    for (let n = 0, failed = 0; n < STEPS && failed < TRIES; n++) {
      const J = free.map((j) => { const q = p.slice(); q[j] += H; return off(q).map((x, i) => (x - r[i]) / H); }), A = J.map((a) => J.map((b) => by(a, b))), g = J.map((a) => by(a, r));
      let gain = 0;
      for (; failed < TRIES; failed++) {
        const step = solveLinear(A.map((row, j) => row.map((x, k) => (k === j ? x * (1 + damp) + 1e-12 : x))), g), q = p.slice();
        free.forEach((j, i) => { q[j] -= step[i]; });
        const next = off(q), c = squares(next);
        if (c < cost) { gain = (cost - c) / cost; p = q; r = next; cost = c; damp /= 5; break; }
        damp *= 8;
      }
      if (gain < 0.004) break;
    }
  }
  const pose = moved(from, p), now = turnsOf(p), most = NEAR * big, pins = pinned(puzzle, pose, sides, now, FINE * big), off = offs(at, pins, pose, sides, now, most), last = sides.length - 1;
  const mean = (only) => { let sum = 0, all = 0; pins.forEach((x, i) => { if (only(x)) { sum += (x[3] * off[i]) / most; all += x[3]; } }); return [all ? sum / all : 1, all]; };
  const [own, seen] = mean((x) => x[2] === last);
  return { pose, angles: now, all: mean(() => true)[0], own, seen };
}

/**
 * Whether another side is off as well, on a photo where one has been measured.
 * map: from edgeMap; gaps: where the outline is split; pose: where it lies, with a turn for every part.
 * null, or { dir: the side, out of the puzzle; angle: roughly, in degrees; faces: its outline, over: what covers it;
 *   fit: how far all the lines are from edges now, 0 to 1; pose: the given one, settled together with this side }
 */
export function secondOn(map, { puzzle, option, gaps, pose }) {
  if (!SEVERAL.includes(puzzle)) return null;
  const id = axisOptions(puzzle)[option].axis, { dir } = axisOf(puzzle, id), all = sidesOf(puzzle), at = distance(map), big = sizeOf(pose) / (0.95 * sizeOf(startPose(puzzle, axisOptions(puzzle)[option], gaps)));
  const turnOf = (layer) => pose.turns[gaps.filter((g) => g < layer).length], stays = turnOf(1), back = (v) => rotate(v, dir, -stays); // the part between the two cuts of this axis stays
  const body = { right: back(pose.right), down: back(pose.down), fwd: back(pose.fwd), f: pose.f, t: pose.t };
  const known = all.filter((s) => s.axis === id && gaps.includes(s.gap)).map((s) => ({ ...s, angle: turnOf(s.first ? 0 : 2) - stays })).filter((s) => Math.abs(s.angle) > 1e-6);
  if (!known.length) return null;
  let best = null;
  for (const side of all) {
    if (known.some((k) => { const m = dot(k.dir, side.dir); return m > TOUCH || m < ACROSS; })) continue;
    const sides = [...known, side], angles = known.map((k) => k.angle), still = settle(at, puzzle, body, sides, [...angles, 0], { held: true, reaches: ALIGNED, big });
    for (const guess of GUESSES) {
      const x = settle(at, puzzle, body, sides, [...angles, guess * D], { held: false, reaches: LOOSE, big }), angle = x.angles.at(-1) / D, better = still.all - x.all;
      if (Math.abs(angle) < LEAST || Math.abs(angle) > 72 - LEAST || x.seen < SMALL * sizeOf(x.pose) || better < BETTER || x.own > FITS || still.own - x.own < GAIN) continue;
      if (!best || better > best.better) best = { better, angle, side, sides, pose: x.pose, angles: x.angles, fit: x.all };
    }
  }
  if (!best) return null;
  const mine = parts(puzzle, best.pose, best.sides, best.angles).at(-1), plain = (list) => list.map(({ points }) => ({ points: points.map(({ u, v }) => ({ u, v })) }));
  // told like the given pose: the last part has no turn of its own
  const turned = (layer) => { const i = known.findIndex((k) => (k.first ? 0 : 2) === layer); return i < 0 ? 0 : best.angles[i]; }, layers = [0, ...gaps.map((g) => g + 1)], end = turned(layers.at(-1)), on = (v) => rotate(v, dir, end);
  const settled = { ...pose, ...best.pose, right: on(best.pose.right), down: on(best.pose.down), fwd: on(best.pose.fwd), turns: layers.map((n) => turned(n) - end) };
  return { fit: best.fit, pose: settled, dir: best.side.dir, angle: best.angle, faces: plain(mine.faces.filter((f) => f.face !== null)), over: plain(mine.over) };
}
/** picture: { data, width, height }, as for findPuzzle. */
export const secondSide = (picture, task) => (SEVERAL.includes(task.puzzle) ? secondOn(edgeMap(picture, 1), task) : null);
