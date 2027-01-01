// Whether the colours in view are those of a solved puzzle, of one that is a move away, or of one that is further away.
// Every such state says which pieces in view share a colour; the one that suits the photo best, with the fewest moves, is taken.
// Only what is in the photo counts: that all of it matches is no proof that the puzzle is solved.
import { median } from './colour.js';
import { axisKind, canMark, cuts, rematch } from './marks.js';
import { axisOptions, inside, outlines, spot } from './pose.js';
import { PUZZLES, axisOf } from './puzzles.js';
import { limitFor } from './rules.js';
import { add, cross, dot, len, rotate, scale, sub } from './vec.js';

// Set on photos and clips of real puzzles and on made-up states with their colour errors: see PROJECT_LOG, 2027-01-01.
const BETTER = { minx: 0.08, other: 0.03 }, SECOND = 0.06, FITS = { minx: 0.45, other: 0.35 }; // how much better the colours have to suit one more move, a second one, and how well in the end
const FAR = 40, GRID = 40, SHOWS = 0.35, LONE = 32, STRONG = 0.7, MANY = 5, DIM = 0.01, FEW = 5, THIN = 0.15, BEAM = 6, D = Math.PI / 180, TURN = 2 * Math.PI;
// The pieces of the outer layers of a Square-1 are wedges around its upright axis: corners of 60 degrees, edges of 30.
const WEDGES = Array.from({ length: 4 }, (_, i) => [15, 75].map((a) => (a + 90 * i) * D)).flat();
/** Which piece a place belongs to, and how far it is from the nearest cut. */
function pieceAt(puzzle, p) {
  const { axes } = PUZZLES[puzzle], heights = axes.map((a) => dot(a.dir, p)), away = axes.map((a, k) => Math.min(...a.cuts.map((c) => Math.abs(heights[k] - c)))), sides = axes.map((a, k) => a.cuts.filter((c) => heights[k] > c).length);
  if (puzzle !== 'sq1' || sides[0] === 1) return [sides.join(), Math.min(...away)]; // the middle layer of a Square-1 has only its slash
  const round = Math.atan2(p[1], p[0]), ahead = (a) => (((round - a) % TURN) + TURN) % TURN, piece = WEDGES.reduce((x, a, i) => (ahead(a) < ahead(WEDGES[x]) ? i : x), 0);
  return [`${sides[0]},${piece}`, Math.min(away[0], ...WEDGES.filter((a) => Math.cos(round - a) > 0).map((a) => Math.abs(Math.sin(round - a)) * Math.hypot(p[0], p[1])))];
}
const kind = (table, puzzle) => table[puzzle] ?? table.other;

/** Every sticker: { c: its middle, n, face, spots: places on it away from the edges, logo: in the middle of a face, where a print can be; on a Square-1 that piece is large, and most of it is seen beside a print }. */
function stickersOf(puzzle) {
  const { faces } = PUZZLES[puzzle], out = [], reach = puzzle === 'pyram' ? 2.5 : puzzle === 'fto' ? 1.5 : 1.05;
  faces.forEach((f, face) => {
    const a = cross(f.n, Math.abs(f.n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]), x = scale(a, 1 / len(a)), y = cross(f.n, x), pieces = new Map();
    for (let i = -GRID; i <= GRID; i++) for (let j = -GRID; j <= GRID; j++) {
      const p = add(scale(f.n, f.d), add(scale(x, ((i + 0.31) / GRID) * reach), scale(y, ((j + 0.17) / GRID) * reach)));
      if (faces.some((g, k) => k !== face && dot(g.n, p) > g.d)) continue;
      const [key, seam] = pieceAt(puzzle, p), edge = Math.min(seam, ...faces.flatMap((g, k) => (k === face ? [] : [g.d - dot(g.n, p)])));
      if (!pieces.has(key)) pieces.set(key, []);
      pieces.get(key).push({ p, edge });
    }
    const middle = scale(f.n, f.d);
    for (const list of pieces.values()) {
      if (list.length < 12) continue;
      const c = scale(list.reduce((s, q) => add(s, q.p), [0, 0, 0]), 1 / list.length), most = Math.max(...list.map((q) => q.edge));
      out.push({ face, n: f.n, c, spots: list.filter((q) => q.edge > 0.45 * most).map((q) => q.p), logo: puzzle !== 'sq1' && len(sub(c, middle)) < 0.06 });
    }
  });
  return out;
}
/** What a turn of the stickers for which part(s) holds does: from[i] is where the one now at i was. */
function turn(stickers, dir, part, angle) {
  return stickers.map((s, i) => {
    if (!part(s)) return i;
    const c = rotate(s.c, dir, -angle), n = rotate(s.n, dir, -angle);
    let best = 0, off = Infinity;
    stickers.forEach((t, k) => { const d = len(sub(t.c, c)) + len(sub(t.n, n)); if (d < off) { off = d; best = k; } });
    return best;
  });
}
const known = {};
/** The stickers and every move of outer layers, worked out once for each puzzle. */
function shapeOf(puzzle) {
  return (known[puzzle] ??= (() => {
    const stickers = stickersOf(puzzle), ways = puzzle === 'pyram' ? [1] : [1, -1]; // turning the rest of a Pyraminx is the same move
    const moves = PUZZLES[puzzle].axes.filter((a) => a.step).flatMap((a) => a.cuts.flatMap((cut) => ways.flatMap((way) => Array.from({ length: 360 / a.step - 1 }, (_, k) => turn(stickers, a.dir, (s) => (dot(s.c, a.dir) - cut) * way > 0, (k + 1) * a.step * D)))));
    return { stickers, moves };
  })());
}

/** How wide a cloud of places is next to its length. */
function flatness(list, u, v) {
  let a = 0, b = 0, c = 0;
  for (const q of list) { a += (q.u - u) ** 2; b += (q.u - u) * (q.v - v); c += (q.v - v) ** 2; }
  const mid = (a + c) / 2, off = Math.hypot((a - c) / 2, b);
  return Math.sqrt(Math.max(0, mid - off) / (mid + off || 1));
}
/** Stickers in view with their colour: [{ i, u, v, rgb }]. */
function inView(m, stickers, sample) {
  const axis = axisOptions(m.puzzle)[m.option].axis, { dir, cuts: at } = axisOf(m.puzzle, axis), gaps = cuts(m), faces = outlines(m.puzzle, axis, gaps, m.pose), order = [...new Set(faces.map((f) => f.block))];
  return stickers.flatMap((s, i) => {
    const block = gaps.filter((g) => dot(s.c, dir) < at[g]).length, own = faces.find((f) => f.block === block && f.face === s.face);
    if (!own || s.logo) return [];
    const nearer = faces.filter((g) => order.indexOf(g.block) > order.indexOf(block)), seen = s.spots.map((p) => spot(m.pose, dir, m.pose.turns[block], p)).filter((q) => !nearer.some((g) => inside(g.points, q.u, q.v)));
    if (seen.length < Math.max(FEW, SHOWS * s.spots.length)) return [];
    const mean = (k) => seen.reduce((n, q) => n + q[k], 0) / seen.length;
    if (flatness(seen, mean('u'), mean('v')) < THIN) return []; // seen from so far aside that its neighbours get into it
    return [{ i, block, face: s.face, u: mean('u'), v: mean('v'), rgb: median(seen.map((q) => sample(q.u, q.v))) }];
  });
}

const linear = (x) => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
/** Hue and how strong it is, with hardly anything of the shade: the sides of a puzzle get very different light. What is nearly black has no hue to speak of. */
function tone(rgb) {
  const [r, g, b] = rgb.map(linear), most = Math.max(r, g, b), strong = (1 - Math.min(r, g, b) / (most + 0.004)) * (most / (most + DIM)), hue = Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
  return [strong * Math.cos(hue), strong * Math.sin(hue), 0.12 * Math.log(r + g + b + 0.02)];
}
/** 0: pieces that should share a colour do, and the others are far apart; about 1: the colours say nothing of the kind. */
function misfit(apart, label) {
  const n = label.length, own = new Float64Array(n), mates = new Int32Array(n); let other = 0, others = 0;
  for (let i = 1; i < n; i++) for (let j = 0; j < i; j++) { const d = apart[i * n + j]; if (label[i] === label[j]) { own[i] += d; own[j] += d; mates[i]++; mates[j]++; } else { other += FAR - d; others++; } }
  let same = 0, sames = 0; // every piece counts once, so that one wrong piece shows on a small group as well
  for (let i = 0; i < n; i++) if (mates[i]) { same += own[i] / mates[i]; sames++; }
  return (same / Math.max(1, sames) + other / Math.max(1, others)) / FAR;
}

const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
/**
 * Pieces far from most of those that should have their colour. tip: which ones are tips of a Pyraminx; one move turns such a piece alone, so it is never wrong for sure. lone: all of them, for shine can do that too.
 * wrong: those in a wrong place for sure. Shine makes a piece pale, so they have a strong colour, and so have the ones they are far from, or those are many and alike: a white side.
 */
function strangers(apart, label, tones, tip) {
  const n = label.length, d = (i, j) => apart[Math.max(i, j) * n + Math.min(i, j)], strong = tones.map((t) => Math.hypot(t[0], t[1]) > STRONG), lone = [], wrong = [];
  label.forEach((c, i) => {
    const mates = label.flatMap((x, j) => (j !== i && x === c ? [j] : [])), far = (list) => list.length > 1 && middle(list.map((j) => d(i, j))) > LONE, pale = mates.filter((j) => !strong[j]);
    if (!far(mates)) return;
    lone.push(i);
    if (!tip[i] && strong[i] && (far(mates.filter((j) => strong[j])) || (pale.length >= MANY && far(pale) && middle(pale.flatMap((a) => pale.flatMap((b) => (b < a ? [d(a, b)] : [])))) < LONE / 2))) wrong.push(i);
  });
  return { lone, wrong };
}

/** Whether the part above a gap is further round than its limit, when it is read as k whole steps further on. */
function over(m, gap, k, step) {
  const list = cuts(m), b = list.indexOf(gap), a = m.pose.turns[b] - m.pose.turns[b + 1] + k * step * D;
  return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) / D > limitFor(m.puzzle, axisKind(m)).limit;
}

/**
 * m: marks; sample(u, v): the colour there; without: directions of tips that are off by themselves and do not count.
 * null where nothing can be read, or {
 *   left: 'none' | 'one' | 'more' | 'unclear', spots: [{ u, v }] on pieces that do not match their side,
 *   part: too little of the puzzle shows to say 'none',
 *   round: null, or with a move left { gap, k }: the colours suit the layers when the part above that gap is read k whole steps further round,
 *   match: { [gap]: { a, b } }, places [u, v] above and below a gap that share a colour although not everything does }
 */
export function movesLeft(m, sample, { without = [] } = {}) {
  if (!canMark(m)) return null;
  const { puzzle } = m, { stickers, moves } = shapeOf(puzzle), { dir, cuts: at, step } = axisOf(puzzle, axisOptions(puzzle)[m.option].axis), part = puzzle === 'minx', answer = (left, more = {}) => ({ left, spots: [], part, round: null, match: {}, ...more });
  const view = inView(m, stickers, sample).filter((q) => !without.some((d) => dot(stickers[q.i].c, d) > PUZZLES[puzzle].axes[0].cuts[0])), n = view.length;
  if (n < FEW) return answer('unclear');
  const tones = view.map((q) => tone(q.rgb)), apart = new Float64Array(n * n), much = kind(BETTER, puzzle);
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) apart[i * n + j] = Math.min(FAR, 55 * len(sub(tones[i], tones[j])));
  // The part that is off may have been paired with the wrong side: it can also be whole steps further round. Too little of a Megaminx shows to tell.
  const same = stickers.map((_, i) => i), rounds = [{ round: null, map: same }, ...(part || !step ? [] : cuts(m).flatMap((gap) => Array.from({ length: 360 / step - 1 }, (_, i) => ({ round: { gap, k: i + 1 }, map: turn(stickers, dir, (s) => dot(s.c, dir) > at[gap], (i + 1) * step * D) }))))];
  const suits = (from, { round, map }) => { const label = view.map((q) => stickers[from[map[q.i]]].face); return { cost: misfit(apart, label), label, round, from }; }, least = (list) => list.reduce((a, b) => (b.cost < a.cost ? b : a));
  const none = rounds.map((r) => suits(same, r)), one = rounds.map((r) => least(moves.map((from) => suits(from, r)))), top = least([...none, ...one]).cost, near = (x) => x.cost <= top + much;
  let best;
  if (near(none[0])) best = { ...none[0], left: 'none' };
  else if (none.some(near)) best = { ...least(none), left: 'none' };
  else {
    const first = one[0], count = (x) => cuts(m).filter((g) => over(m, g, x.round?.gap === g ? x.round.k : 0, step)).length;
    best = one.filter((x) => near(x) && (!near(first) || x.cost <= first.cost)).reduce((a, b) => (count(b) < count(a) || (count(b) === count(a) && a !== first && b.cost < a.cost) ? b : a));
    const begin = rounds.flatMap((r) => moves.map((from) => suits(from, r))).sort((a, b) => a.cost - b.cost).slice(0, BEAM);
    const two = least(begin.flatMap(({ from, round }) => { const r = rounds.find((x) => x.round === round); return moves.flatMap((x) => [suits(same.map((i) => from[x[i]]), r), suits(same.map((i) => x[from[i]]), r)]); }));
    best = two.cost < best.cost - SECOND ? { ...two, left: 'more' } : { ...best, left: 'one' };
  }
  const { label, round } = best, { lone, wrong } = best.left === 'more' || part ? { lone: [], wrong: [] } : strangers(apart, label, tones, view.map((q) => puzzle === 'pyram' && PUZZLES.pyram.axes.some((a) => dot(stickers[q.i].c, a.dir) > a.cuts[0]))); // on a solved puzzle a piece was 26 away at most, one in a wrong place about 40; the colours of a Megaminx are too much alike for this
  if (!wrong.length && (lone.length || best.cost > kind(FITS, puzzle))) return answer('unclear');
  const left = wrong.length ? 'more' : best.left; // no single move brings one piece alone to another side
  if (left === 'none') return answer(round ? 'unclear' : 'none'); // shine makes two sides look alike, so this alone is no reason to doubt how a person paired the layers
  // on every side, the pieces that are not of the colour most of it has
  const most = new Map();
  view.forEach((q, i) => { const c = most.get(q.face) ?? new Map(); c.set(label[i], (c.get(label[i]) ?? 0) + 1); most.set(q.face, c); });
  const main = new Map([...most].map(([face, c]) => [face, [...c].reduce((a, b) => (b[1] > a[1] ? b : a))[0]])), list = cuts(m), match = {};
  const beside = (face, block) => view.filter((q) => q.face === face && q.block === block);
  list.forEach((gap, b) => {
    let found = null;
    for (const face of new Set(view.map((q) => q.face))) for (const c of new Set(label)) {
      const [x, y] = [b, b + 1].map((block) => beside(face, block).filter((q) => label[view.indexOf(q)] === c)), worth = Math.min(x.length, y.length);
      if (worth && worth > (found?.worth ?? 0)) found = { worth, a: x.map((q) => [q.u, q.v]), b: y.map((q) => [q.u, q.v]) };
    }
    if (found) match[gap] = { a: found.a, b: found.b };
  });
  return answer(left, { round, match, spots: view.filter((q, i) => label[i] !== main.get(q.face) || wrong.includes(i)).map(({ u, v }) => ({ u, v })) });
}
/** With a move left the sides to compare are mixed: the marks with the part that is off read from the side its colours belong to. */
export function paired(m, sample) {
  const round = movesLeft(m, sample)?.round, steps = round && 360 / axisOf(m.puzzle, axisOptions(m.puzzle)[m.option].axis).step; let now = m;
  if (round) for (let i = round.k; i < steps; i++) now = rematch(now, round.gap); // a rematch goes one step back
  return now;
}
/** What counts on the result: a person has the last word on how the layers belong together. */
export const settled = (read) => (read?.round ? { ...read, left: 'unclear', spots: [] } : read);
