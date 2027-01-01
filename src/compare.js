// What a person compares when the app has placed the points: for every gap that is off, two lettered circles that must lie on one colour.
import { colourDistance, colourName, median } from './colour.js';
import { colourSpots, rematch, turnedGaps } from './marks.js';

const ALIKE = 22; // one side often has no name in its light; this close to the other one it is the same colour

function shared([a, b]) {
  const [x, y] = [colourName(a), colourName(b)];
  if (x && y) return x === y ? x : null;
  return colourDistance(a, b) <= ALIKE ? x ?? y : null;
}
/**
 * sample(u, v): the colour of the photo there. apart: how far circles should be from each other and from the points, in the units of u and v. only: places to choose from for a gap, when not all of a side has its colour.
 * { list: [{ gap, spots: [{ letter, u, v, colour }], name: the colour of both, or null }], agreed: every pair is one colour that the app can name }
 */
export function compare(m, sample, { apart = 0.05, gaps = turnedGaps(m), only = {} } = {}) {
  const taken = m.pins.map(({ u, v }) => [u, v]);
  const place = (spots) => {
    const room = ([u, v]) => Math.min(apart, ...taken.map((q) => Math.hypot(q[0] - u, q[1] - v))), best = spots.reduce((x, y) => (room(y) > room(x) + 1e-9 ? y : x));
    taken.push(best);
    return best;
  };
  const list = gaps.map((gap, i) => {
    const s = only[gap] ?? colourSpots(m, gap), pair = s && [s.a, s.b].map((side) => median(side.map(([u, v]) => sample(u, v))));
    return { gap, name: pair && shared(pair), spots: s ? [s.a, s.b].map((side, j) => { const [u, v] = place(side); return { letter: 'ABCDEFGHIJKLMN'[2 * i + j], u, v, colour: pair[j] }; }) : [] };
  });
  return { list, agreed: list.length > 0 && list.every((c) => c.name) };
}
/** The points read as the next pairing whose sides are both in view; just the next one if there is no other. */
export function nextPairing(m, gap) {
  const first = rematch(m, gap), same = (x) => x.pins.every((p, i) => p.id === m.pins[i].id);
  for (let x = first; !same(x); x = rematch(x, gap)) if (colourSpots(x, gap)) return x;
  return first;
}
