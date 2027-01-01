// Finds the corners by itself: moves, turns and twists the outline until its lines lie on the edges in the photo.
// Which layers are off is not known, so every gap is tried, and then pairs of them. It says when it is not sure.
import { edgeMap, misplaced, strokes, unexplained } from './edges.js';
import { axisOptions, handlesOf, slashStand, spot, startPose, turnedPose, withSeams } from './pose.js';
import { pull } from './pull.js';
import { PUZZLES, axisOf, blocks } from './puzzles.js';
import { secondOn } from './second.js';
import { add, cross, dot, len, rotate, scale } from './vec.js';

// Set with one set of drawn photos and checked with another, and with the real ones: see PROJECT_LOG.
const FITS = 0.18, LEAD = 0.03; // sure: lines this close to the edges, and this much better than any other reading
const EXTRA = 0.25; // how much edges without a line count
const HIDDEN = 0.15; // for a reading with a part that shows fewer than 3 corners
const TWO = 0.012; // two layers off has to fit this much better than one
const BOTH = 0.25; // sure with a second side off elsewhere: all lines together this close, on a scale of its own
const STILL = 7; // degrees: less than this next to another gap is no second layer
const CUBES = ['222', '333', '444', '555', '666', '777'];
const SLASH = axisOptions('sq1').findIndex((o) => axisOf('sq1', o.axis).kind === 'slash');
/**
 * How to look, all at the same time. On a cube the chosen side alone is surer when it is the right one; every side finds the others.
 * A Square-1 off along its slash has another shape, so that is a search of its own, and the only one when a person chose the slash. known: an earlier photo showed whether it is the slash.
 * Some brands of Skewb have hollow edges and some straight ones.
 */
export const waysToLook = (puzzle, option = 0, { known = false } = {}) => (puzzle === 'sq1' ? [...(option === SLASH ? [] : [{ all: true }]), ...(known && option !== SLASH ? [] : [{ all: true, option: SLASH }])] : CUBES.includes(puzzle) ? [{ all: false }, { all: true }] : puzzle === 'skewb' ? [{ all: true, hollow: true }, { all: true }] : [{ all: true }]);
const LENS = 0.75; // how far a lens may be from the usual one, as a logarithm: a live picture is often a part of the whole
const D = Math.PI / 180;

/** Whether the app may look for the corners: on every puzzle it knows. */
export const canFind = (m) => m.puzzle in PUZZLES;

const TURNS = 7; // where the angles start in p
/** p: turn of the view (3), place (2), size, lens, then an angle for every gap that is off. */
export function moved(pose, p) {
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

function tools({ coarse, fine }, puzzle, axis, free, hollow = false) {
  const lines = (x, p) => withSeams(puzzle, axis, x.gaps, moved(x.from, p), hollow);
  // `free` degrees of turning cost nothing; more than that is far from how the photo was aimed
  const fit = (map, reach, every) => (x, p) => misplaced(map, strokes(lines(x, p), every * (x.big ?? 1)), reach * (x.big ?? 1)) + Math.max(0, len(p.slice(0, 3)) / D - free) * 0.01 + Math.max(0, Math.abs(p[6]) - LENS) * 0.5;
  /** Both ways round, and with enough corners in view on every part. */
  const judge = (x) => {
    const pose = moved(x.from, x.p), corners = handlesOf(puzzle, axis, x.gaps, pose), few = Array.from({ length: x.gaps.length + 1 }, (_, b) => corners.filter((h) => h.block === b).length < 3).includes(true);
    return { ...x, pose, few, all: x.fit + EXTRA * unexplained(coarse, lines(x, x.p), bigness(x)) + (few ? HIDDEN : 0) };
  };
  return { lines, rough: fit(coarse, 0.05, 0.035), first: fit(coarse, 0.05, 0.025), pair: fit(coarse, 0.03, 0.02), second: fit(coarse, 0.02, 0.015), last: fit(fine, 0.01, 0.01), judge };
}
const FAR_REACH = [0.05, 0.03], NEAR_REACH = [0.03, 0.02, 0.012, 0.006];
const pulled = (map, puzzle, t, axis, x, reaches) => ({ ...x, p: pull(map, { p: x.p, posed: (p) => moved(x.from, p), drawn: (p) => t.lines(x, p), lens: 6, dir: axis.dir, normals: PUZZLES[puzzle].faces.map((f) => f.n), big: bigness(x), reaches }) });
/** The last steps: pulled onto the edges if that helps, then small steps. */
const close = (maps, puzzle, t, axis, x, steps, rounds) => { const y = pulled(maps.fine, puzzle, t, axis, x, NEAR_REACH), at = (z) => t.second({ ...z, big: bigness(z) }, z.p); return improve(t.last, at(y) < at(x) ? y : x, steps, rounds); };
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
/** Nothing is off, so there is nothing to place. */
const stands = ({ gaps, pose }, step) => gaps.every((_, i) => Math.abs(wrap((pose.turns[i] - pose.turns[i + 1]) / D, step)) <= STILL);
/** The best few that are really different. */
function spread(list, most, step) {
  const out = [];
  for (const x of list) { if (out.length >= most) break; if (!out.some((y) => y.view === x.view && y.tilt === x.tilt && Math.abs(wrap(x.twist - y.twist, step)) < 0.1 && Math.hypot(x.place[0] - y.place[0], x.place[1] - y.place[1]) < 0.3)) out.push(x); }
  return out;
}

// ---- The side that was chosen on the camera, any way round the table.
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
    two.push(...pairsFirst(besides(x, g, { ...axis, step }, twists.length).map((y) => ({ ...y, fit: t.pair(y, y.p) })), step, 3).map((y) => improve(t.second, y, s2, 10)));
  }
  two = pairsFirst(two.sort(byFit).filter((x, i, all) => all.findIndex((y) => `${y.gaps}` === `${x.gaps}` && allOff(step)(y) === allOff(step)(x)) === i), step, 3).map((x) => improve(t.last, x, s3, 12)).sort(byFit);
  // a pair that fits better also shows where each of its gaps would stand on its own
  if (two[0]?.fit < one[0].fit) one.push(...two[0].gaps.map((g, i) => improve(t.last, improve(t.second, { gaps: [g], from: two[0].from, usual, p: [...two[0].p.slice(0, TURNS), two[0].p[TURNS + i]] }, s2, 10), s3, 12)));

  one = one.map(t.judge).sort(byAll).filter((x, i, all) => all.findIndex((y) => y.gaps[0] === x.gaps[0]) === i);
  two = two.map(t.judge).filter(allOff(step)).sort(byAll);
  const best = two.length && two[0].all < one[0].all - TWO ? two[0] : one[0];
  return { best, next: Math.min(1, ...[...one, ...two].filter((x) => x !== best).map((x) => x.all)) };
}

const grid = (list) => list.flatMap((x) => list.map((y) => [x, y]));
const NEAR = { tilts: [-20, -10, 0, 10, 20], lenses: [0, 0.3, 0.6], places: grid([-0.18, 0, 0.18]), sizes: [0.85, 1, 1.18], many: 24, few: 10 }; // aimed with the outline on the camera
const WIDE = { tilts: [-15, 0, 15], lenses: [0.3], places: grid([-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6]), sizes: [0.5, 0.6, 0.72, 0.86, 1, 1.25, 1.5], many: 40, few: 16 }; // any photo
function findLayers(maps, puzzle, option, start, aimed) {
  const a = look(maps, puzzle, option, start, aimed ? NEAR : WIDE);
  return stands(a.best, axisOf(puzzle, axisOptions(puzzle)[option].axis).step) ? { ...answer(a.best, a.next), sure: false } : answer(a.best, a.next);
}

// ---- Every side at once: it is easy to choose another side than the one that is off.
const LAYERS = 24, BEST = 12, BODIES = 4, OTHERS = 6, SAME = 0.97, AROUND = 18, AWAY = -0.35, SMALL = 5;
const AIMED = { tilts: [-20, -7, 7, 20], lenses: [0.1, 0.5], places: NEAR.places, sizes: NEAR.sizes, twists: 9 };
const LOOSE = { tilts: [-12, 12], lenses: [0.3], places: WIDE.places, sizes: WIDE.sizes, twists: 7 };

const spun = (pose, dir, a) => ({ ...pose, right: rotate(pose.right, dir, a), down: rotate(pose.down, dir, a), fwd: rotate(pose.fwd, dir, a) });
/** The way a part looks from the camera: along the axis, out of the puzzle. */
const looks = (x) => { const s = x.axis.cuts[x.gaps[0]] < 0 ? -1 : 1; return [x.pose.right, x.pose.down, x.pose.fwd].map((v) => s * dot(v, x.axis.dir)); };
/** The same layer, whichever axis and gap it goes by: on a Megaminx every layer looks like every other. */
const sameLayer = (a, b) => a.gaps.length === b.gaps.length && dot(looks(a), looks(b)) > SAME && Math.abs(Math.abs(a.axis.cuts[a.gaps[0]]) - Math.abs(b.axis.cuts[b.gaps[0]])) < 0.01;
const different = (list) => list.filter((x, i) => !list.slice(0, i).some((y) => sameLayer(x, y)));

/** The layers of a Square-1 only go one way, so when it lies on its side none of its options stands like that. */
const onItsSide = (o) => { const { dir } = o.ax, up = [dir[1], dir[2], dir[0]]; return { ...o, lies: true, up, eye: add(scale(up, Math.sin(ABOVE)), scale(dir, Math.cos(ABOVE))), upright: 0 }; };
const ABOVE = 40 * D; // how high the camera is, as for the outline

/** Starts for a second gap off beside the one of x: at every angle the parts beside the new gap turn, one at a time, and all the others stay where they are in the photo. */
function besides(x, g, { step, dir }, tries) {
  const gaps = [g, x.gaps[0]].sort((a, b) => a - b), below = g > x.gaps[0], known = x.p[TURNS], both = (mine, other, more) => ({ ...x, gaps, p: [...x.p.slice(0, TURNS), ...(below ? [other, mine] : [mine, other])], ...more });
  return Array.from({ length: tries }, (_, i) => (-step / 2 + ((i + 0.5) * step) / tries) * D).flatMap((a) => {
    if (!below) return [both(a, known), both(a, known - a)];
    const last = both(a, known, { from: spun(x.from, dir, a) }); // the pose goes by the last part, so when that one turns the pose turns, and the rest turns back
    last.p.splice(0, 3, ...rotate(x.p.slice(0, 3), dir, a));
    return [last, both(a, known), both(a, known - a)];
  });
}
/** Whether every gap is off by more than next to nothing. */
const allOff = (step) => (x) => x.p.slice(TURNS).every((a) => Math.abs(wrap(a / D, step)) > STILL);
/** The best few with two layers off, and besides the best one that is nearly one layer: that shows where the one stands, but takes no place from the others. */
const pairsFirst = (list, step, n) => { const off = allOff(step), sorted = list.sort(byFit); return [...sorted.filter(off).slice(0, n), ...sorted.filter((x) => !off(x)).slice(0, 1)]; };

function lookAllRound(maps, puzzle, option, start, aimed) {
  const options = axisOptions(puzzle).map((o, i) => ({ ...o, option: i, ax: axisOf(puzzle, o.axis) })).filter((o) => o.ax.kind !== 'slash'), area = aimed ? AIMED : LOOSE, steps = stepsFor(start), byOption = {};
  const toolsOf = (o) => (byOption[o.option] ??= tools(maps, puzzle, o.axis, 40));
  const better = (x, map, step, rounds) => ({ ...x, ...improve(x.t[map], x, steps[step], rounds) });
  const closed = (x) => ({ ...x, ...close(maps, puzzle, x.t, x.axis, x, steps[2], 8) });
  const judged = (x) => ({ ...x, ...x.t.judge(x) });

  // Sides that are not on top all look alike, so one of them is walked around completely.
  const upright = options.filter((o) => o.upright > 0.99), chosen = options.find((o) => o.option === option && o.upright <= 0.99) ?? options.find((o) => o.upright <= 0.99), rows = [];
  for (const o of [...upright, ...(chosen ? [chosen] : []), ...(puzzle === 'sq1' ? upright.map(onItsSide) : [])]) {
    const { cuts, dir, step } = o.ax, onTop = o.upright > 0.99, own = startPose(puzzle, o, [o.nearGap(cuts.length)]), views = Math.ceil((onTop ? step : 360) / AROUND), usual = usualSize(puzzle, o.option), t = toolsOf(o);
    const twists = Array.from({ length: area.twists }, (_, i) => (-step / 2 + ((i + 0.5) * step) / area.twists) * D);
    for (let g = 0; g < cuts.length; g++) {
      const from = Array.from({ length: views }, (_, i) => { const turn = (v) => rotate(v, o.up, ((i * (onTop ? step : 360)) / views) * D); return { ...own, t: start.t, f: start.f, right: turn(own.right), down: turn(own.down), fwd: turn(own.fwd) }; }).filter((v) => onTop || -dot(v.fwd, dir) * (cuts[g] < 0 ? -1 : 1) >= AWAY);
      if (from.length) rows.push(...spread(rough(maps, t, g, usual, from, { ...area, twists }), LAYERS, step * D).map((x) => ({ ...x, t, axis: o.ax, option: o.option, lies: !!o.lies })));
    }
  }
  const most = (list, n) => list.sort(byFit).filter((x) => !x.lies).slice(0, n).concat(list.filter((x) => x.lies).slice(0, Math.round((n * 2) / 3))); // lying, it takes no place from standing
  const good = most(most(rows, LAYERS).map((x) => better(x, 'first', 0, 10)), BEST).map((x) => better(pulled(maps.coarse, puzzle, x.t, x.axis, x, FAR_REACH), 'second', 1, 5)).sort(byFit);

  // Where the puzzle stands is often right before the layer is: every layer is tried there.
  const others = different(good.map(judged)).slice(0, BODIES).flatMap((x) => {
    const body = x.axis.cuts[x.gaps[0]] < 0 ? spun(x.pose, x.axis.dir, -x.pose.turns[0]) : x.pose; // the larger part
    return options.flatMap((o) => o.ax.cuts.map((cut, g) => {
      const { step, dir } = o.ax, t = toolsOf(o);
      return Array.from({ length: 12 }, (_, i) => -step / 2 + ((i + 0.5) * step) / 12).filter((a) => Math.abs(a) > SMALL).map((a) => {
        const y = { gaps: [g], from: cut < 0 ? spun(body, dir, a * D) : body, usual: x.usual, p: [0, 0, 0, 0, 0, 0, 0, a * D], t, axis: o.ax, option: o.option };
        return { ...y, fit: t.second({ ...y, big: bigness(y) }, y.p) };
      }).sort(byFit)[0];
    })).sort(byFit).slice(0, OTHERS).map((y) => better(y, 'second', 1, 10));
  });
  let one = different([...good, ...others].sort(byFit).map(judged)).slice(0, 5).map(closed).sort(byFit).map(judged);

  // Two layers off on one axis.
  let two = one.slice(0, 2).flatMap((x) => x.axis.cuts.flatMap((_, g) => {
    if (g === x.gaps[0]) return [];
    return pairsFirst(besides(x, g, x.axis, 10).map((y) => ({ ...y, fit: x.t.pair(y, y.p) })), x.axis.step, 3).map((y) => better(y, 'second', 1, 10));
  }));
  two = pairsFirst(two, one[0].axis.step, 3).map(closed);
  if (two.length && two.sort(byFit)[0].fit < one[0].fit) one.push(...two[0].gaps.map((g, i) => judged(closed({ ...two[0], gaps: [g], p: [...two[0].p.slice(0, TURNS), two[0].p[TURNS + i]] }))));
  one = different(one.sort(byAll));
  two = different(two.filter((x) => allOff(x.axis.step)(x)).map(judged).sort(byAll));
  const best = two.length && two[0].all < one[0].all - TWO ? two[0] : one[0];
  return { best, rivals: [...one, ...two].filter((x) => x !== best) };
}
const nextOf = (rivals) => Math.min(1, ...rivals.map((x) => x.all));

/** Not sure of one side because another one is off too? Then neither fits well alone and they rival each other, but both together fit. null if not. Only a Megaminx: the numbers were set on that, and a tip of a Pyraminx is small enough to be sure without it. */
function withSecond(maps, puzzle, best, rivals) {
  if (puzzle !== 'minx' || best.few || best.gaps.length > 1 || Math.abs(wrap(best.p[TURNS] / D, best.axis.step)) <= STILL) return null;
  const s = secondOn(maps.fine, { puzzle, option: best.option, gaps: best.gaps, pose: best.pose });
  if (!s || s.fit >= BOTH) return null;
  const view = [best.pose.right, best.pose.down, best.pose.fwd].map((v) => dot(v, s.dir)), more = (x) => x.gaps.length > 1 && x.option === best.option && x.gaps.includes(best.gaps[0]), next = nextOf(rivals.filter((x) => dot(looks(x), view) <= SAME && !more(x))); // more: this one and the layer across, which only makes up for the second side
  return next - best.all >= LEAD ? { best: { ...best, pose: s.pose }, next } : null;
}

/** The same picture told with another side, one that looks alike when the puzzle is turned over: the one that was chosen, and layer 1 towards the camera. */
function retold(puzzle, x, option) {
  const o = axisOptions(puzzle), to = o[x.option].upright > 0.99 || o[option].upright > 0.99 || axisOf(puzzle, o[option].axis).kind === 'slash' ? x.option : option, axis = axisOf(puzzle, o[to].axis), { pose, gaps } = x, { cuts } = x.axis;
  const both = cuts.every((c) => cuts.some((d) => Math.abs(c + d) < 1e-9)), near = dot(x.axis.dir, pose.fwd) <= 0, over = both && near !== o[to].near, turn = turning(PUZZLES[puzzle].faces.map((f) => f.n), x.axis.dir, scale(axis.dir, over ? -1 : 1));
  if (!turn) return { option: x.option, gaps, pose };
  let now = { ...pose, right: turn(pose.right), down: turn(pose.down), fwd: turn(pose.fwd) };
  if (!over) return { option: to, gaps, pose: now };
  const turns = [...pose.turns].reverse().map((a) => -a), last = turns.at(-1); // the last part is the one that stays
  now = { ...spun(now, axis.dir, -last), turns: turns.map((a) => a - last) };
  return { option: to, gaps: gaps.map((g) => cuts.length - 1 - g).reverse(), pose: now };
}
/** A way to turn the shape onto itself that takes `from` to `to`, or null. */
function turning(normals, from, to) {
  const frame = (a, b) => { const x = scale(a, 1 / len(a)), n = cross(a, b), z = scale(n, 1 / len(n)); return [x, cross(z, x), z]; };
  const beside = normals.find((n) => Math.abs(dot(n, from)) < 0.99), mine = frame(from, beside);
  for (const n of normals) {
    if (Math.abs(dot(n, to) - dot(beside, from)) > 1e-6) continue;
    const other = frame(to, n), turn = (v) => mine.reduce((sum, e, i) => add(sum, scale(other[i], dot(v, e))), [0, 0, 0]);
    if (normals.every((v) => { const w = turn(v); return normals.some((q) => dot(q, w) > 1 - 1e-6); })) return turn;
  }
  return null;
}
function findSide(maps, puzzle, option, start, aimed) {
  const { best, rivals } = lookAllRound(maps, puzzle, option, start, aimed), alone = answer(best, nextOf(rivals), retold(puzzle, best, option));
  if (stands(best, best.axis.step)) return { ...alone, sure: false };
  const both = alone.sure ? null : withSecond(maps, puzzle, best, rivals);
  return both ? { ...answer(both.best, both.next, retold(puzzle, both.best, option)), sure: true } : alone;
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
  const all = best.map((x) => improve(t.first, x, s1, 12)).sort(byFit).slice(0, 8).map((x) => improve(t.second, x, s2, 14)).sort(byFit).slice(0, 5).map((x) => t.judge(close(maps, 'sq1', t, axisOf('sq1', axis), x, s3, 14))).sort(byAll);
  const angle = (x) => Math.abs(x.pose.turns[0]), other = all.find((x) => Math.abs(angle(x) - angle(all[0])) > 6 * D), found = answer(all[0], other?.all ?? 1, { turn: { ...all[0].turn, twist: Math.round(all[0].pose.turns[0] / D) } });
  return stands(all[0], 360) ? { ...found, sure: false } : found;
}

// ---- A Skewb: every corner can be the one that is off, but they all look alike, so one is walked around, and then every angle is tried where the best few stand.
const SKEWB = { layers: 36, best: 16, bodies: 4, angles: 8, tried: 10, last: 5, hops: [-16, -8, 8, 16] }, NEARBY = 0.2; // NEARBY: part of half its size
const SKEWB_FITS = { hollow: 0.27, straight: 0.18 }, SKEWB_LEAD = 0.1; // real ones are rounder than the outline, so more is let through there: see PROJECT_LOG
const WORSE = 0.2, HALF = 0.35; // how much the half that fits worse counts besides, and how well it has to fit
/** Where the 8 corners are: the same however it is told, from either half and any way round. */
const eight = (x) => blocks('skewb', x.axis.id, [0]).flatMap((b, i) => b.points.filter((q) => q.faces.length === 3).map((q) => spot(x.pose, x.axis.dir, x.pose.turns[i], q.at)));
const farApart = (a, b) => Math.max(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p.u - q.u, p.v - q.v)))));
function findSkewb(maps, option, start, aimed, hollow) {
  const o = axisOptions('skewb')[option], axis = axisOf('skewb', o.axis), { dir, step } = axis, t = tools(maps, 'skewb', o.axis, 40, hollow), steps = stepsFor(start), usual = usualSize('skewb', option), area = aimed ? AIMED : LOOSE;
  const better = (x, map, by, rounds) => ({ ...x, ...improve(t[map], x, steps[by], rounds) }), closed = (x) => weighed(close(maps, 'skewb', t, axis, x, steps[2], 8));
  /** Judged with the half that fits worse: the near one can hide most of the other, and then any angle would do. */
  const weighed = (x) => { const y = t.judge(x), big = bigness(x), drawn = strokes(t.lines(x, x.p), 0.01 * big), part = Math.max(...[0, 1].map((b) => misplaced(maps.fine, drawn.filter((q) => q[4] === b), 0.01 * big))); return { ...y, part, all: y.all + WORSE * part }; };
  /** Turned to another angle: from the pose of x, with the still half moved by `back` degrees. */
  const turnedTo = (x, a, back) => { const y = { gaps: [0], axis, usual, from: spun(x.pose, dir, back * D), p: [0, 0, 0, 0, 0, 0, 0, a * D] }; return { ...y, fit: t.second({ ...y, big: bigness(y) }, y.p) }; };
  const own = startPose('skewb', o, [0]), views = 360 / AROUND, from = Array.from({ length: views }, (_, i) => { const turn = (v) => rotate(v, o.up, i * AROUND * D); return { ...own, t: start.t, f: start.f, right: turn(own.right), down: turn(own.down), fwd: turn(own.fwd) }; }).filter((v) => -dot(v.fwd, dir) >= AWAY);
  const twists = Array.from({ length: area.twists }, (_, i) => (-step / 2 + ((i + 0.5) * step) / area.twists) * D);

  const good = spread(rough(maps, t, 0, usual, from, { ...area, twists }), SKEWB.layers, step * D).map((x) => better({ ...x, axis }, 'first', 0, 10)).sort(byFit).slice(0, SKEWB.best)
    .map((x) => better(pulled(maps.coarse, 'skewb', t, axis, x, FAR_REACH), 'second', 1, 5)).sort(byFit).map(t.judge);
  const one = different(good).slice(0, 5).map(closed).sort(byFit);
  const tried = [...one, ...good].slice(0, SKEWB.bodies).flatMap((x) => { const now = x.pose.turns[0] / D; return Array.from({ length: 12 }, (_, i) => -55 + i * 10).flatMap((a) => [turnedTo(x, a, 0), turnedTo(x, a, now - a)]).sort(byFit).slice(0, SKEWB.angles); });
  const first = [...one, ...tried.sort(byFit).slice(0, SKEWB.tried).map((x) => better(x, 'second', 1, 10)).sort(byFit).slice(0, SKEWB.last).map(closed)].sort(byAll);
  const hopped = first.slice(0, 2).flatMap((x) => SKEWB.hops.map((d) => [0, d / 2, d].map((back) => turnedTo(x, x.pose.turns[0] / D + d, -back)).sort(byFit)[0])).map(closed); // between two angles it can get stuck
  const [best, ...rest] = [...first, ...hopped].sort(byAll), places = eight(best), near = (NEARBY * best.pose.f) / best.pose.t[2], next = nextOf(rest.filter((x) => farApart(eight(x), places) >= near));
  const lead = next - best.all, sure = best.fit < SKEWB_FITS[hollow ? 'hollow' : 'straight'] && best.part < HALF && !best.few && lead >= SKEWB_LEAD && !stands(best, step);
  return { gaps: best.gaps, pose: best.pose, cost: best.fit, lead, sure, option, turn: byHand(best, places), ...(hollow && { hollow }) };
}
/** The numbers of the outline turned by hand that lies most like it: { hand, spin, place }. */
function byHand({ pose }, places) {
  const z = pose.t[2], place = { u: (pose.f * pose.t[0]) / z, v: (pose.f * pose.t[1]) / z, r: (pose.f * Math.sqrt(3)) / z }, o = axisOptions('skewb')[0], twist = wrap((pose.turns[0] - pose.turns[1]) / D, 120), hand = twist < 0 ? -1 : 1;
  const all = Array.from({ length: 72 }, (_, i) => { const spin = i * 5 - 180; return { spin, off: farApart(places, eight({ axis: axisOf('skewb', o.axis), pose: turnedPose(o, { twist, spin, place }) })) }; });
  return { hand, spin: all.reduce((a, b) => (b.off < a.off ? b : a)).spin, place };
}

/**
 * picture: { data, width, height }, 960 pixels on its long side, or 1440 when it was not aimed: there the puzzle is often small.
 * option: the side chosen on the camera; start: the pose of the outline there; place: the circle there, for a slash;
 * aimed: the puzzle was held in that outline; all: look on every side, not only the chosen one; hollow: a Skewb with hollow edges (see waysToLook).
 * { gaps: those that are off, pose, sure, cost, lead, option: the side that is off, turn: for the outline turned by hand }
 */
export function findPuzzle(picture, { puzzle, option, start, place = { u: 0, v: 0, r: 0.2 }, aimed = true, all = true, hollow = false }) {
  const axis = axisOptions(puzzle)[option].axis, maps = { coarse: edgeMap(picture, 3), fine: edgeMap(picture, 1) };
  if (axisOf(puzzle, axis).kind === 'slash') return { ...findSlash(maps, option, place), option };
  if (puzzle === 'skewb') return findSkewb(maps, option, start, aimed, hollow);
  return all ? findSide(maps, puzzle, option, start, aimed) : { ...findLayers(maps, puzzle, option, start, aimed), option };
}
