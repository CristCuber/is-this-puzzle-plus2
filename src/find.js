// Finds the corners by itself: moves, turns and twists the outline until its lines lie on the edges in the photo.
// Which layers are off is not known, so every gap is tried, and then pairs of them. It says when it is not sure.
import { edgeMap, misplaced, strokes, unexplained } from './edges.js';
import { axisOptions, handlesOf, slashStand, startPose, turnedPose, withSeams } from './pose.js';
import { axisOf } from './puzzles.js';
import { dot, len, rotate, scale } from './vec.js';

// Set with one set of drawn photos and checked with another, and with the real ones: see PROJECT_LOG.
const FITS = 0.18, LEAD = 0.03; // sure: lines this close to the edges, and this much better than any other reading
const EXTRA = 0.25; // how much edges without a line count
const HIDDEN = 0.15; // for a reading with a part that shows fewer than 3 corners
const TWO = 0.012; // two layers off has to fit this much better than one
const STILL = 7; // degrees: less than this next to another gap is no second layer
const UNRELIABLE = ['minx', 'skewb']; // too often sure of a wrong layer, or never sure
const LENS = 0.75; // how far a lens may be from the usual one, as a logarithm: a live picture is often a part of the whole
const D = Math.PI / 180;

/** Whether the app may look for the corners. An added photo has to be numbered like the first, so there a person chooses. */
export const canFind = (m) => !m.plan && !UNRELIABLE.includes(m.puzzle);

const TURNS = 7; // where the angles start in p
/** p: turn of the view (3), place (2), size, lens, then an angle for every gap that is off. */
function moved(pose, p) {
  const r = p.slice(0, 3), size = len(r), spin = (v) => (size < 1e-12 ? v : rotate(v, scale(r, 1 / size), size)), z = pose.t[2], lens = Math.exp(p[6]), turns = [0];
  for (const a of p.slice(TURNS).reverse()) turns.unshift(turns[0] + a);
  return { ...pose, right: spin(pose.right), down: spin(pose.down), fwd: spin(pose.fwd), f: pose.f * lens, t: [pose.t[0] + p[3] * z, pose.t[1] + p[4] * z, z * lens * Math.exp(p[5])], turns };
}
const byFit = (a, b) => a.fit - b.fit, byAll = (a, b) => a.all - b.all;

const sizeOf = (pose) => (2 * pose.f) / pose.t[2];
/** How large the puzzle is on the photo, next to its outline as the app draws it at first. Real corners are round and gaps are wide, more so on a large one. */
const bigness = ({ from, p, usual }) => sizeOf(from) / Math.exp(p[5]) / usual;
const usualSize = (puzzle, option) => { const o = axisOptions(puzzle)[option]; return 0.95 * sizeOf(startPose(puzzle, o, [o.nearGap(axisOf(puzzle, o.axis).cuts.length)])); };
/** Small steps in every direction, as long as they help. x: { gaps, p, from: the pose p starts at }. */
function improve(fit, x0, steps, rounds) {
  const x = { ...x0, big: bigness(x0) };
  let p = x.p.slice(), best = fit(x, p), by = [...steps, ...x.p.slice(TURNS).map(() => steps[0] * 1.2)];
  for (let n = 0; n < rounds; n++) {
    const was = p;
    let better = false;
    for (let j = 0; j < p.length; j++) for (const way of [1, -1]) {
      const q = p.slice(); q[j] += way * by[j];
      const now = fit(x, q);
      if (now < best) { best = now; p = q; better = true; by[j] *= 1.3; break; }
    }
    if (!better) { by = by.map((v) => v / 2); continue; }
    for (;;) { const q = p.map((v, j) => 2 * v - was[j]), now = fit(x, q); if (now >= best) break; best = now; p = q; } // once more the same way, while it helps
  }
  return { ...x, p, fit: best };
}
const stepsFor = (pose) => { const size = sizeOf(pose); return [[0.08, 0.12], [0.03, 0.04], [0.01, 0.01]].map(([a, b]) => [a, a, a, size * b, size * b, a, a]); };

function tools({ coarse, fine }, puzzle, axis, free) {
  const lines = (x, p) => withSeams(puzzle, axis, x.gaps, moved(x.from, p));
  // `free` degrees of turning cost nothing; more than that is far from how the photo was aimed
  const fit = (map, reach, every) => (x, p) => misplaced(map, strokes(lines(x, p), every * (x.big ?? 1)), reach * (x.big ?? 1)) + Math.max(0, len(p.slice(0, 3)) / D - free) * 0.01 + Math.max(0, Math.abs(p[6]) - LENS) * 0.5;
  /** Both ways round, and with enough corners in view on every part. */
  const judge = (x) => {
    const pose = moved(x.from, x.p), corners = handlesOf(puzzle, axis, x.gaps, pose), few = Array.from({ length: x.gaps.length + 1 }, (_, b) => corners.filter((h) => h.block === b).length < 3).includes(true);
    return { ...x, pose, few, all: x.fit + EXTRA * unexplained(coarse, lines(x, x.p), bigness(x)) + (few ? HIDDEN : 0) };
  };
  return { lines, rough: fit(coarse, 0.05, 0.035), first: fit(coarse, 0.05, 0.025), pair: fit(coarse, 0.03, 0.02), second: fit(coarse, 0.02, 0.015), last: fit(fine, 0.01, 0.01), judge };
}
const answer = (x, next, more) => ({ gaps: x.gaps, pose: x.pose, cost: x.fit, lead: next - x.all, sure: x.fit < FITS && !x.few && next - x.all >= LEAD, ...more });

/** Rough readings with one gap off, from every side the puzzle can be seen from, best first. Only the drawing on the photo moves here, which is quick. */
function rough({ coarse }, t, gap, usual, views, { twists, tilts, lenses, places, sizes }) {
  const list = [];
  for (const [view, from] of views.entries()) for (const tilt of tilts) for (const lens of lenses) for (const twist of twists) {
    const x = { gaps: [gap], from, usual, view, twist, tilt, p: [tilt * D, 0, 0, 0, 0, 0, lens, twist] }, z = from.t[2], [u, v] = [(from.f * from.t[0]) / z, (from.f * from.t[1]) / z], size = sizeOf(from), drawn = strokes(t.lines(x, x.p), 0.03);
    for (const [a, b] of places) for (const k of sizes) {
      const to = [u + a * size, v + b * size], fit = misplaced(coarse, drawn, (0.05 * size * Math.sqrt(k)) / usual, { k, u: to[0] - u * k, v: to[1] - v * k });
      list.push({ ...x, fit, place: [a, b, k], p: [tilt * D, 0, 0, to[0] / k / from.f - from.t[0] / z, to[1] / k / from.f - from.t[1] / z, -Math.log(k), lens, twist] });
    }
  }
  return list.sort(byFit);
}
const wrap = (a, step) => (((a + step / 2) % step) + step) % step - step / 2;
/** The best few that are really different. */
function spread(list, most, step) {
  const out = [];
  for (const x of list) { if (out.length >= most) break; if (!out.some((y) => y.view === x.view && y.tilt === x.tilt && Math.abs(wrap(x.twist - y.twist, step)) < 0.1 && Math.hypot(x.place[0] - y.place[0], x.place[1] - y.place[1]) < 0.3)) out.push(x); }
  return out;
}

function look(maps, puzzle, option, start, area) {
  const { axis: axisId, up, upright } = axisOptions(puzzle)[option], axis = axisOf(puzzle, axisId), count = axis.cuts.length, step = axis.step ?? 180, t = tools(maps, puzzle, axisId, 30), usual = usualSize(puzzle, option), [s1, s2, s3] = stepsFor(start);
  const walk = upright > 0.99 ? Array.from({ length: Math.round(step / 15) }, (_, i) => i * 15 - step / 2) : [-30, -15, 0, 15, 30]; // around the table: all of it where the puzzle looks alike again, else while the layer stays in view
  const views = walk.map((a) => { const turn = (v) => rotate(v, up, a * D); return { ...start, right: turn(start.right), down: turn(start.down), fwd: turn(start.fwd) }; });
  const twists = Array.from({ length: 10 }, (_, i) => (-step / 2 + ((i + 0.5) * step) / 10) * D);

  // one layer off, at every gap
  const starts = [];
  for (let g = 0; g < count; g++) starts.push(...spread(rough(maps, t, g, usual, views, { twists, ...area }), count > 2 ? area.few : area.many, step * D).map((x) => improve(t.first, x, s1, 10)).sort(byFit).slice(0, 2));
  const ones = starts.sort(byFit).slice(0, Math.max(4, Math.min(8, count + 2))).map((x) => improve(t.second, x, s2, 12)).sort(byFit), lead = ones[0];
  for (let g = 0; g < count; g++) if (g !== lead.gaps[0]) ones.push(improve(t.second, { ...lead, gaps: [g] }, s2, 10)); // the other gaps, where the best one stands
  const perGap = ones.sort(byFit).filter((x, i, all) => all.findIndex((y) => y.gaps[0] === x.gaps[0]) === i);
  let one = perGap.slice(0, 4).map((x) => improve(t.last, x, s3, 14)).sort(byFit);

  // two layers off: another gap beside a good single one, or sharing its angle
  let two = [];
  for (const x of one.slice(0, 2)) for (let g = 0; g < count; g++) {
    if (g === x.gaps[0]) continue;
    const gaps = [g, x.gaps[0]].sort((a, b) => a - b), with2 = (mine, other) => ({ gaps, from: x.from, usual, p: [...x.p.slice(0, TURNS), ...(g < x.gaps[0] ? [mine, other] : [other, mine])] });
    two.push(...twists.flatMap((a) => [with2(a, x.p[TURNS]), with2(a, x.p[TURNS] - a)]).map((y) => ({ ...y, fit: t.pair(y, y.p) })).sort(byFit).slice(0, 3).map((y) => improve(t.second, y, s2, 10)));
  }
  two = two.sort(byFit).filter((x, i, all) => all.findIndex((y) => `${y.gaps}` === `${x.gaps}`) === i).slice(0, 3).map((x) => improve(t.last, x, s3, 12)).sort(byFit);
  // a pair that fits better also shows where each of its gaps would stand on its own
  if (two[0]?.fit < one[0].fit) one.push(...two[0].gaps.map((g, i) => improve(t.last, improve(t.second, { gaps: [g], from: two[0].from, usual, p: [...two[0].p.slice(0, TURNS), two[0].p[TURNS + i]] }, s2, 10), s3, 12)));

  one = one.map(t.judge).sort(byAll).filter((x, i, all) => all.findIndex((y) => y.gaps[0] === x.gaps[0]) === i);
  const turnedBy = (a) => Math.abs(wrap(a / D, step));
  two = two.map(t.judge).filter((x) => x.p.slice(TURNS).every((a) => turnedBy(a) > STILL)).sort(byAll);
  const best = two.length && two[0].all < one[0].all - TWO ? two[0] : one[0];
  return { best, next: Math.min(1, ...[...one, ...two].filter((x) => x !== best).map((x) => x.all)) };
}

const grid = (list) => list.flatMap((x) => list.map((y) => [x, y]));
const NEAR = { tilts: [-20, -10, 0, 10, 20], lenses: [0, 0.3, 0.6], places: grid([-0.18, 0, 0.18]), sizes: [0.85, 1, 1.18], many: 24, few: 10 }; // aimed with the outline on the camera
const WIDE = { tilts: [-15, 0, 15], lenses: [0.3], places: grid([-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]), sizes: [0.5, 0.6, 0.72, 0.86, 1, 1.25, 1.5], many: 40, few: 16 }; // any photo
function findLayers(maps, puzzle, option, start, aimed) {
  const a = look(maps, puzzle, option, start, aimed ? NEAR : WIDE);
  return answer(a.best, a.next);
}

/** A Square-1 off along its slash: it lies any way round, and only the circle around it is known. */
function findSlash(maps, option, place) {
  const { axis } = axisOptions('sq1')[option], usual = usualSize('sq1', 0), t = tools(maps, 'sq1', axis, 25), list = [], best = [];
  for (let spin = -180; spin < 180; spin += 15) for (const twist of [-150, -125, -100, -80, -60, -40, -20, 20, 40, 60, 80, 100, 125, 150]) for (const end of [1, -1]) {
    const from = turnedPose(slashStand(twist, end), { twist, spin, place });
    for (const a of [-14, 0, 14]) for (const s of [-0.12, 0.08]) { const x = { gaps: [0], from, usual, turn: { spin, twist, end, place }, p: [a * D, 0, 0, 0, 0, s, 0, twist * D] }; list.push({ ...x, fit: t.rough(x, x.p) }); }
  }
  for (const x of list.sort(byFit)) { if (best.length >= 16) break; if (!best.some(({ turn: o }) => o.end === x.turn.end && Math.abs(((o.spin - x.turn.spin + 540) % 360) - 180) < 20 && Math.abs(o.twist - x.turn.twist) < 20)) best.push(x); }
  const [s1, s2, s3] = stepsFor(best[0].from);
  const all = best.map((x) => improve(t.first, x, s1, 12)).sort(byFit).slice(0, 8).map((x) => improve(t.second, x, s2, 14)).sort(byFit).slice(0, 5).map((x) => t.judge(improve(t.last, x, s3, 14))).sort(byAll);
  const angle = (x) => Math.abs(x.pose.turns[0]), other = all.find((x) => Math.abs(angle(x) - angle(all[0])) > 6 * D);
  return answer(all[0], other?.all ?? 1, { turn: { ...all[0].turn, twist: Math.round(all[0].pose.turns[0] / D) } });
}

/**
 * picture: { data, width, height }, 960 pixels on its long side, or 1440 when it was not aimed: there the puzzle is often small.
 * option: the side chosen on the camera; start: the pose of the outline there, or place: the circle there, for a slash;
 * aimed: the puzzle was held in that outline.
 * { gaps: those that are off, pose, sure, cost, lead, turn: for the outline turned by hand }
 */
export function findPuzzle(picture, { puzzle, option, start, place, aimed = true }) {
  const axis = axisOptions(puzzle)[option].axis, maps = { coarse: edgeMap(picture, 3), fine: edgeMap(picture, 1) };
  return axisOf(puzzle, axis).kind === 'slash' ? findSlash(maps, option, place) : findLayers(maps, puzzle, option, start, aimed);
}
