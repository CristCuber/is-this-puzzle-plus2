// What the person has marked so far. Every function returns a new state; nothing here draws.
import { colourDistance, median } from './colour.js';
import { TURNED, axisOptions, follow, handlesOf, inside, outlines, slashStand, startPose, turnedPose, withSeams } from './pose.js';
import { PUZZLES, axisOf, blocks } from './puzzles.js';
import { misfit, solve } from './solve.js';
import { dot, len, rotate, sub } from './vec.js';

// Corners to mark: at least 3 on every part, and 4 per part on average. With 3 + 3 the angle
// was up to 7° off in tests; 5 + 3 is as good as 4 + 4.
const EACH = 3, SHARE = 4;
const ENOUGH_SEEN = 0.007; // a thinner sliver of a layer says nothing about its alignment
const TOO_CLOSE = 0.012; // of the long side of the photo: about 10 px on a phone
const FREE_FIRST = 8; // screen pixels
const GAP_STATES = ['turned', 'aligned', 'hidden'];

export const options = axisOptions;
const axisId = (m) => axisOptions(m.puzzle)[m.option].axis;
export const axis = (m) => axisOf(m.puzzle, axisId(m));
/** Gaps where the outline is split. A hidden one is split too, so nothing beyond it is taken as aligned. */
export const cuts = (m) => m.gaps.flatMap((g, i) => (g === 'aligned' ? [] : [i]));
/** Parts next to a turned gap: the ones to mark. */
const parts = (m) => { const c = cuts(m); return [...new Set(c.flatMap((g, i) => (m.gaps[g] === 'turned' ? [i, i + 1] : [])))]; };
// The points of the app itself (auto) go too: from here on a person places them.
const fresh = ({ auto: _, ...m }) => { const o = axisOptions(m.puzzle)[m.option]; return { ...m, pins: [], pose: slides(m) ? turnedPose(slashStand(m.twist, m.end), m) : spins(m) ? turnedPose(o, { ...m, twist: TURNED * m.hand }) : startPose(m.puzzle, o, cuts(m), turnedGaps(m)) }; };

const isSlash = (puzzle, option) => axisOf(puzzle, axisOptions(puzzle)[option].axis).kind === 'slash';
/** A Square-1 on the side of its slash: how far it is twisted is set by hand too. */
export const slides = (m) => isSlash(m.puzzle, m.option);
/** A Skewb that is off has the same shape on every axis, so its outline is turned to fit the photo; the others have sides to pick from. */
export const spins = (m) => m.puzzle === 'skewb' || slides(m);
const AS_SHOT = { hand: 1, twist: 45, end: 1, spin: 0, place: { u: 0, v: 0, r: 0.2 } };
/** change: { hand, spin, place, twist, end }: hand for a Skewb, twist and end for a slash; the rest as in turnedPose; place null: the middle of the photo. The points belong to the old outline, so they go. */
export const setTurn = (m, change) => { const now = { ...m, ...change }; return fresh({ ...now, spin: ((((now.spin + 180) % 360) + 360) % 360) - 180, twist: Math.min(Math.max(now.twist, -180), 180), place: now.place ?? AS_SHOT.place }); };


/**
 * plan: for a photo added to an earlier one. Layers keep the numbers of the first photo.
 * { kind: axis kind, flip: seen from the other end, wanted: [k], known: [k], told: [{ k, angle, error }] }, k = pair of layers k+1 and k+2.
 */
export function newMarks(puzzle, plan = null) {
  const m = { puzzle, plan, flip: plan?.flip ?? false };
  return setOption(m, sides(m)[0]);
}
/** Sides to choose from: all, or for an added photo only axes of the same kind. */
export const sides = (m) => m.puzzle === 'skewb' ? [0] : axisOptions(m.puzzle).flatMap((o, i, all) => (all.findIndex((x) => x.axis === o.axis) === i && (!m.plan || kindOf(m.puzzle, o) === m.plan.kind) ? [i] : []));
const kindOf = (puzzle, o) => axisOf(puzzle, o.axis).kind ?? 'a';
export const axisKind = (m) => kindOf(m.puzzle, axisOptions(m.puzzle)[m.option]);
/** Points of the app itself stay: they say nothing about the numbers. */
export const swapNumbers = (m) => (m.auto ? { ...m, flip: !m.flip } : setOption({ ...m, flip: !m.flip }, m.option));
const ALIKE = 5; // degrees: how far off the app's own reading may be, on top of the first photo's
/**
 * The layer numbers of an added photo on which the app placed the points, by what is known from the photos before (plan.told).
 * { marks } with the right numbers; or marks null and why: 'other' when no numbering fits them, so it is another side or a wrong reading; 'unclear' when a person has to say.
 */
export function numbered(m) {
  const { kind, told } = m.plan, { step } = axis(m), c = cuts(m);
  if (axisKind(m) !== kind) return { marks: null, why: 'other' };
  const off = (a) => { const all = step ?? 360, v = ((a % all) + all) % all; return Math.min(v, all - v); }; // its shape looks alike again after `step`
  const angle = (gap) => { const i = c.indexOf(gap); return ((m.pose.turns[i] - m.pose.turns[i + 1]) * 180) / Math.PI; };
  const fits = (x) => gapList(x).every(({ gap, k, state }) => { const t = told.find((p) => p.k === k); return !t || state === 'hidden' || Math.abs(off(t.angle) - off(state === 'turned' ? angle(gap) : 0)) <= Math.max(3, t.error) + ALIKE; });
  const good = (m.gaps.length === 1 ? [m.flip] : [false, true]).map((flip) => ({ ...m, flip })).filter(fits);
  return good.length === 1 ? { marks: good[0], why: null } : { marks: null, why: good.length ? 'unclear' : 'other' };
}
/** Whether the first part is the one towards the camera. An outline turned by hand can show either. */
export const firstIsNear = (m) => (spins(m) ? dot(axis(m).dir, m.pose.fwd) <= 0 : axisOptions(m.puzzle)[m.option].near);
/** Which pair of layers a gap is, counted from the side seen in the first photo. */
function pairNumber(m, gap) {
  const last = axis(m).cuts.length - 1, seen = axisOptions(m.puzzle)[m.option].near ? gap : last - gap;
  return m.flip ? last - seen : seen;
}

export function setOption(m, index) {
  const o = axisOptions(m.puzzle)[index], count = axisOf(m.puzzle, o.axis).cuts.length, near = o.nearGap(count);
  const gaps = Array.from({ length: count }, (_, i) => {
    if (i === near) return 'turned';
    const both = [near, i].sort((a, b) => a - b), beyond = i > near ? 2 : 0;
    const shown = outlines(m.puzzle, o.axis, both, startPose(m.puzzle, o, both)).filter((f) => f.block === beyond && f.face !== null);
    return shown.reduce((n, f) => n + area(f.points), 0) >= ENOUGH_SEEN ? 'aligned' : 'hidden';
  });
  const now = { puzzle: m.puzzle, plan: m.plan ?? null, flip: m.flip ?? false, option: index, gaps, ...((m.puzzle === 'skewb' || isSlash(m.puzzle, index)) && Object.fromEntries(Object.entries(AS_SHOT).map(([k, v]) => [k, m[k] ?? v]))) };
  if (now.plan) now.gaps = gaps.map((g, i) => { const k = pairNumber(now, i); return now.plan.wanted.includes(k) ? 'turned' : now.plan.known.includes(k) ? 'hidden' : g; });
  return fresh(now);
}
export function setGap(m, gap, state) {
  if (!(gap in m.gaps)) throw new RangeError(`No gap ${gap}`);
  if (!GAP_STATES.includes(state)) throw new RangeError(`Unknown state ${state}`);
  return fresh({ ...m, gaps: m.gaps.map((g, i) => (i === gap ? state : g)) });
}
export const clear = fresh;
export const canMark = (m) => m.gaps.includes('turned');
/** An added photo may only show that a layer is aligned: then there is nothing to mark. */
export const saysEnough = (m) => canMark(m) || (m.plan !== null && m.gaps.includes('aligned'));

export const outline = (m) => {
  const at = new Map(m.pins.map((p) => [`${p.block} ${p.id}`, p]));
  return outlines(m.puzzle, axisId(m), cuts(m), m.pose).map((f) => ({ ...f, points: f.points.map((q) => ({ ...q, ...at.get(`${f.block} ${q.id}`) })) }));
};
/** Corners to drag: those in view now, and all that were marked. */
export function handles(m) {
  const wanted = parts(m), pinned = m.pins.map((p) => ({ ...p, pinned: true })), has = new Set(m.pins.map((p) => `${p.block} ${p.id}`));
  const order = farToNearBlocks(m), depth = (h) => order.indexOf(h.block), free = [];
  const seen = handlesOf(m.puzzle, axisId(m), cuts(m), m.pose).filter((h) => wanted.includes(h.block) && !has.has(`${h.block} ${h.id}`)).sort((a, b) => depth(b) - depth(a));
  // Where two parts have a corner at the same place, only the one in front can be marked.
  for (const h of seen) if (![...pinned, ...free].some((k) => k.block !== h.block && Math.hypot(k.u - h.u, k.v - h.v) < TOO_CLOSE)) free.push({ ...h, pinned: false });
  return [...pinned, ...free].sort((a, b) => a.block - b.block || (a.id < b.id ? -1 : 1));
}
const farToNearBlocks = (m) => [...new Set(outlines(m.puzzle, axisId(m), cuts(m), m.pose).map((f) => f.block))];
/** The corner a finger at x, y means, from a list with screen positions; null when none is in reach. */
export function grab(list, x, y, reach) {
  const near = list.map((h) => ({ h, d: Math.hypot(h.x - x, h.y - y) })).filter(({ d }) => d <= reach);
  return near.sort((a, b) => a.d + (a.h.pinned ? FREE_FIRST : 0) - b.d - (b.h.pinned ? FREE_FIRST : 0))[0]?.h ?? null;
}
export function drag(m, block, id, u, v) {
  const pins = [...m.pins.filter((p) => p.block !== block || p.id !== id), { block, id, u, v }];
  return { ...m, pins, pose: follow(m.puzzle, axisId(m), cuts(m), m.pose, pins) };
}
export function progress(m) {
  const all = handles(m), list = parts(m).map((block) => { const mine = all.filter((h) => h.block === block); return { block, done: mine.filter((h) => h.pinned).length, can: mine.length }; });
  const sum = (f) => list.reduce((n, b) => n + f(b), 0);
  const left = Math.max(sum((b) => Math.max(0, EACH - b.done)), Math.min(SHARE * list.length, sum((b) => b.can)) - sum((b) => b.done));
  return { blocks: list.map(({ block, done }) => ({ block, done })), left, ready: list.length > 0 && left <= 0 };
}

/** Gaps in the order a person meets them, with layers numbered from the side in view. */
export function gapList(m) {
  return m.gaps.map((state, gap) => { const k = pairNumber(m, gap); return { gap, k, state, a: k + 1, b: k + 2 }; }).sort((a, b) => a.k - b.k);
}
/** Sides that do not touch can be off at the same time, but only the two ends of one axis are measured. */
export const manySides = (m) => m.puzzle === 'minx';
/** Tips that turn by themselves, and are not measured either. */
export const hasTips = (m) => m.puzzle === 'pyram';
/** One gap and nothing to match with an earlier photo: the side alone says which layer is off. */
export const oneGap = (m) => m.gaps.length === 1 && !m.plan;
/** What stays where it was: the part away from the gap that is off. */
const stillTurn = (m, turns) => (slides(m) || axisOptions(m.puzzle)[m.option].near ? turns.at(-1) : turns[0]);
/** The outline as it starts, with the lines between the pieces, to compare with the real puzzle. */
export function drawing(m) {
  const still = stillTurn(m, m.pose.turns);
  return withSeams(m.puzzle, axisId(m), cuts(m), m.pose).map((f) => ({ ...f, turned: Math.abs(m.pose.turns[f.block] - still) > 1e-9 }));
}
/** The outline with every layer drawn on its own, to choose the ones that are off. */
export function layerOutlines(m) {
  const c = cuts(m), all = m.gaps.map((_, i) => i), blockOf = (layer) => c.filter((g) => g < layer).length;
  const turns = [...all, all.length].map((layer) => m.pose.turns[blockOf(layer)]);
  const still = stillTurn(m, turns);
  return withSeams(m.puzzle, axisId(m), all, { ...m.pose, turns }).map(({ block, ...f }) => ({ ...f, layer: block, turned: Math.abs(turns[block] - still) > 1e-9 }));
}
export function layerLabels(m) {
  const ends = [axis(m).dir, axis(m).dir.map((x) => -x)], best = new Map();
  for (const f of layerOutlines(m)) {
    if (f.face === null) continue;
    const end = ends.some((d) => len(sub(PUZZLES[m.puzzle].faces[f.face].n, d)) < 1e-6), size = area(f.points) * (end ? 1e-3 : 1);
    if (size > (best.get(f.layer)?.size ?? 0)) best.set(f.layer, { size, u: avg(f.points, 'u'), v: avg(f.points, 'v') });
  }
  return [...best].map(([layer, { u, v }]) => ({ n: layerNumber(m, layer), u, v }));
}
/** Layers are counted from the side seen in the first photo. */
export const layerNumber = (m, layer) => (axisOptions(m.puzzle)[m.option].near !== m.flip ? layer + 1 : m.gaps.length + 1 - layer);
const avg = (list, k) => list.reduce((s, q) => s + q[k], 0) / list.length;

export const needsColours = (m) => axis(m).step !== null;
/** What to call the two sides of a gap. The puzzle lies on a table, so an upright axis has a top. */
export function partNames(m) {
  const { near, upright } = axisOptions(m.puzzle)[m.option];
  if (upright < 0.99 || turnedGaps(m).length > 1) return ['above', 'below'];
  return near ? ['top', 'lower'] : ['lower', 'top'];
}
/** What stands for the names of the layers, for pairText: 'slash' where there are none. */
export const pairNames = (m) => (slides(m) ? 'slash' : undefined);
export const turnedGaps = (m) => m.gaps.flatMap((g, i) => (g === 'turned' ? [i] : []));

/** The same corners, read as the next side: everything above the gap is relabelled by one step. */
export function rematch(m, gap) {
  const a = axis(m), step = (a.step * Math.PI) / 180, c = cuts(m), last = c.indexOf(gap), shapes = blocks(m.puzzle, a.id, c);
  const next = (block, id) => {
    const at = rotate(shapes[block].points.find((q) => q.id === id).at, a.dir, step);
    return shapes[block].points.reduce((x, y) => (len(sub(y.at, at)) < len(sub(x.at, at)) ? y : x)).id;
  };
  return {
    ...m, pins: m.pins.map((p) => (p.block <= last ? { ...p, id: next(p.block, p.id) } : p)),
    pose: { ...m.pose, turns: m.pose.turns.map((t, i) => (i <= last ? t - step : t)) },
  };
}

/** Spots on one outer face that is in view above and below the gap, or null. */
export function colourSpots(m, gap) {
  const above = cuts(m).indexOf(gap), all = outline(m), order = [...new Set(all.map((f) => f.block))];
  const spots = (f) => {
    const mid = f.points.reduce((s, q) => [s[0] + q.u / f.points.length, s[1] + q.v / f.points.length], [0, 0]), nearer = all.filter((g) => order.indexOf(g.block) > order.indexOf(f.block));
    const list = f.points.flatMap((q) => [0.3, 0.5, 0.7].map((k) => [mid[0] + (q.u - mid[0]) * k, mid[1] + (q.v - mid[1]) * k]));
    return [mid, ...list].filter(([u, v]) => !nearer.some((g) => inside(g.points, u, v, -0.002)));
  };
  let best = null;
  for (const f of all) {
    if (f.block !== above || f.face === null) continue;
    const g = all.find((x) => x.block === above + 1 && x.face === f.face);
    if (!g) continue;
    const a = spots(f), b = spots(g), worth = Math.min(area(f.points) * a.length, area(g.points) * b.length);
    if (a.length >= 3 && b.length >= 3 && (!best || worth > best.worth)) best = { face: f.face, a, b, worth };
  }
  return best && { face: best.face, a: best.a, b: best.b };
}
const area = (p) => Math.abs(p.reduce((n, q, i) => { const r = p[(i + 1) % p.length]; return n + q.u * r.v - r.u * q.v; }, 0)) / 2;

/** Colours of both sides of a gap: [above, below], or null when no side is in view on both. */
export function colourPair(m, gap, sample) {
  const s = colourSpots(m, gap);
  return s && [s.a, s.b].map((list) => median(list.map(([u, v]) => sample(u, v))));
}
/** Whether the photo shows one side on both parts of every gap that is off. Only the view counts here, not the colours. */
export const comparable = (m) => turnedGaps(m).every((gap) => { const grey = () => [128, 128, 128]; return colourPair(propose(m, gap, grey), gap, grey) !== null; });
/** Starts with the pairing whose colours look most alike. The person confirms or changes it. */
export function propose(m, gap, sample) {
  let best = null, now = m;
  for (let i = 0; i < Math.round(360 / axis(m).step); i++, now = rematch(now, gap)) {
    const pair = colourPair(now, gap, sample), off = pair ? colourDistance(...pair) : Infinity;
    if (!best || off < best.off) best = { off, m: now };
  }
  return best.m;
}
const NO_PAIR = 28, FAR = 0.12; // colours further apart than this are two sides, so a match that is out of view is likelier; and for every degree of turn, a little less likely
/** Like propose, but with every side in view on both parts: nobody has checked these points yet, and one side can be mostly glare. */
function proposeAll(m, gap, sample) {
  const above = cuts(m).indexOf(gap), GRID = 12, FEW = 5;
  const paint = (all, order, f) => {
    const nearer = all.filter((g) => order.indexOf(g.block) > order.indexOf(f.block)), us = f.points.map((q) => q.u), vs = f.points.map((q) => q.v), [l, r, t, b] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], list = [];
    for (let i = 1; i < GRID; i++) for (let j = 1; j < GRID; j++) { const u = l + ((r - l) * i) / GRID, v = t + ((b - t) * j) / GRID; if (inside(f.points, u, v, 0.003) && !nearer.some((g) => inside(g.points, u, v, -0.002))) list.push(sample(u, v)); }
    return list.length >= FEW ? { colour: median(list), n: list.length } : null;
  };
  let best = null, now = m;
  for (let i = 0; i < Math.round(360 / axis(m).step); i++, now = rematch(now, gap)) {
    const all = outline(now), order = [...new Set(all.map((f) => f.block))];
    let sum = 0, n = 0;
    for (const f of all) {
      const g = f.block === above && f.face !== null && all.find((x) => x.block === above + 1 && x.face === f.face), a = g && paint(all, order, f), b = g && paint(all, order, g);
      if (a && b) { const weight = Math.min(a.n, b.n); sum += weight * colourDistance(a.colour, b.colour); n += weight; }
    }
    const apart = now.pose.turns[above] - now.pose.turns[above + 1], off = (n ? sum / n : NO_PAIR) + (FAR * 180 / Math.PI) * Math.abs(Math.atan2(Math.sin(apart), Math.cos(apart))); // shine changes colours: between near equals, the smaller turn
    if (!best || off < best.off) best = { off, m: now };
  }
  return best.m;
}

/**
 * Marks from corners the app found by itself (see find.js), for a person to check; null when a part shows too few corners.
 * A layer that hardly shows stays "hidden". turn: how the outline of a slash lies, to go on by hand.
 */
export function placed(before, { gaps, pose, turn, option = before.option }, sample) {
  const m = option === before.option ? before : setOption(before, option); // another side than the one chosen can be off
  const id = axisId(m), size = (pose.t[2] / startPose(m.puzzle, axisOptions(m.puzzle)[m.option], gaps).t[2]) ** 2; // areas as on the outline the app starts with
  const turnsFor = (cut) => [0, ...cut.map((g) => g + 1)].map((layer) => pose.turns[gaps.filter((g) => g < layer).length]);
  const inView = (gap) => {
    const cut = [...gaps, gap].sort((a, b) => a - b), k = cut.indexOf(gap), faces = outlines(m.puzzle, id, cut, { ...pose, turns: turnsFor(cut) });
    return (k === 0 ? [0] : k === cut.length - 1 ? [cut.length] : [k, k + 1]).every((b) => size * faces.reduce((n, f) => n + (f.block === b && f.face !== null ? area(f.points) : 0), 0) >= ENOUGH_SEEN);
  };
  const states = m.gaps.map((_, g) => (gaps.includes(g) ? 'turned' : inView(g) ? 'aligned' : 'hidden'));
  let now = { ...m, ...turn, gaps: states, auto: true, pins: [] };
  now = { ...now, pose: { ...pose, turns: turnsFor(cuts(now)) } };
  now = { ...now, pins: handles(now).map(({ block, id: corner, u, v }) => ({ block, id: corner, u, v })) };
  if (!progress(now).ready) return null;
  return needsColours(now) ? gaps.reduce((x, gap) => proposeAll(x, gap, sample), now) : now;
}
export function faceAt(m, u, v) {
  const hit = outline(m).filter((f) => inside(f.points, u, v)).at(-1);
  return hit ? hit.face : null;
}

const asMarked = (m, width, height) => {
  const long = Math.max(width, height), hidden = m.gaps.flatMap((g, i) => (g === 'hidden' ? [i] : []));
  return { puzzle: m.puzzle, axis: axisId(m), gaps: cuts(m), hidden, points: m.pins.map((p) => ({ block: p.block, id: p.id, x: width / 2 + p.u * long, y: height / 2 + p.v * long })), width, height };
};
export const solveMarks = (m, width, height) => solve(asMarked(m, width, height));

/** The same points on a Square-1 with its other end up. It looks nearly the same, but the slash runs on the other side of the middle. */
function turnOver(m) {
  const over = ([x, y, z]) => [x, -y, -z], shapes = blocks(m.puzzle, axisId(m), cuts(m));
  const twin = (block, id) => { const { at } = shapes[block].points.find((q) => q.id === id), to = over(at); return shapes[block].points.reduce((x, y) => (len(sub(y.at, to)) < len(sub(x.at, to)) ? y : x)).id; };
  const now = { ...m, end: -m.end, pins: m.pins.map((p) => ({ ...p, id: twin(p.block, p.id) })), pose: { ...m.pose, right: over(m.pose.right), down: over(m.pose.down), fwd: over(m.pose.fwd) } };
  return { ...now, pose: follow(m.puzzle, axisId(m), cuts(m), now.pose, now.pins) };
}
/** Which end of a Square-1 is up shows in the points, so nobody has to say: the reading that fits better stays. */
export function settle(m, width, height) {
  const { blocks: done, ready } = slides(m) ? progress(m) : { blocks: [] };
  if (!done.length || done.some((b) => b.done < EACH)) return m;
  const other = turnOver(m), much = ready ? 1 : 0.5; // with few points only a much better fit is proof
  return misfit(asMarked(other, width, height)) < much * misfit(asMarked(m, width, height)) ? other : m;
}
