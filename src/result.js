// From what each photo showed to one result. Pairs of layers are numbered k = 0, 1, … from the
// side in view on the first photo; k is the pair of layers k+1 and k+2.
import { axisKind, canMark, gapList, options, solveMarks } from './marks.js';
import { limitFor, RULES } from './rules.js';
import { band, verdict } from './verdict.js';

const measured = (p) => p.seen && !p.byEye;

/** What one photo says about every pair of layers. */
export function readMarks(m, width, height) {
  const list = gapList(m), kind = axisKind(m);
  if (canMark(m)) {
    const r = solveMarks(m, width, height);
    return r.ok ? { ok: true, pairs: list.map(({ gap, k }) => ({ ...r.pairs[gap], k })) } : r;
  }
  return { ok: true, pairs: list.map(({ k, state }) => ({ k, ...limitFor(m.puzzle, kind), ...(state === 'aligned' ? { angle: 0, error: 0, seen: true, byEye: true } : { angle: null, error: null, seen: false }) })) };
}

/** All photos of one pair together. A measurement counts more than "looks aligned". */
function combine(list) {
  const m = list.filter(measured);
  if (!m.length) return list.find((p) => p.seen) ?? list[0];
  const weight = m.map((p) => 1 / Math.max(p.error, 0.1) ** 2), all = weight.reduce((a, b) => a + b), angle = m.reduce((n, p, i) => n + weight[i] * p.angle, 0) / all;
  // Photos share the same weak spots, so more of them never claim to be more exact than the best one.
  return { ...m[0], angle, error: Math.max(Math.min(...m.map((p) => p.error)), ...m.map((p) => Math.abs(p.angle - angle))) };
}

const ORDER = ['over', 'near', 'unseen', 'within', 'aligned'];

/** readings: [{ pairs }], one per photo, all with the same pairs. other: another side of the puzzle is off as well, and nobody has measured it. */
export function summarise(readings, { other = false } = {}) {
  const ks = [...new Set(readings.flatMap((r) => r.pairs.map((p) => p.k)))].sort((a, b) => a - b);
  const pairs = ks.map((k) => ({ ...combine(readings.flatMap((r) => r.pairs.filter((p) => p.k === k))), id: k }));
  const v = verdict(other ? [...pairs, { id: 'other', seen: false }] : pairs), state = (p) => (v.over.includes(p.k) ? 'over' : v.near.includes(p.k) ? 'near' : !p.seen ? 'unseen' : p.byEye ? 'aligned' : 'within');
  const rows = pairs.map((p) => ({ k: p.k, state: state(p), angle: p.angle, band: measured(p) ? band(p) : null, limit: p.limit }));
  rows.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || (b.angle ?? 0) - (a.angle ?? 0) || a.k - b.k);
  return { kind: other && v.kind !== 'dnf' ? 'other' : v.kind, possible: v.possible, rows, rules: [...new Set(pairs.map((p) => p.rule)), ...v.possible.map((o) => RULES.outcomes[o])] };
}

/** With another side off: 'dnf' when one more pair over the limit would make it that, else 'look': nothing can be said yet. */
export const otherMeans = (summary) => (summary.possible[0] === 'plus2' ? 'dnf' : 'look');
/** Whether one more photo can show something that is still missing. */
export const canAdd = (summary) => summary.rows.some((r) => r.state === 'unseen' || r.state === 'near');

/** What a photo to add has to show: the pairs not seen yet, or else those too near the limit. told: what is known already, to recognise the layers by. */
export function nextPhoto(summary, first) {
  const unseen = summary.rows.filter((r) => r.state === 'unseen').map((r) => r.k), wanted = unseen.length ? unseen : summary.rows.filter((r) => r.state === 'near').map((r) => r.k);
  const last = summary.rows.length - 1, middle = wanted.reduce((a, b) => a + b, 0) / wanted.length;
  const known = summary.rows.filter((r) => r.band !== null && !wanted.includes(r.k)).map((r) => r.k).sort((a, b) => a - b);
  const told = summary.rows.filter((r) => r.state !== 'unseen').map((r) => ({ k: r.k, angle: r.angle, error: r.band ?? 0 })).sort((a, b) => a.k - b.k);
  return { kind: axisKind(first), flip: unseen.length > 0 && middle > last / 2, wanted: wanted.sort((a, b) => a - b), known, told };
}

/** Names from layer 1 on, or null where only numbers are true. */
export function layerNames(first) {
  const { near, upright } = options(first.puzzle)[first.option], names = { 1: ['top', 'bottom'], 2: ['top', 'middle', 'bottom'] }[first.gaps.length];
  return names && near && upright > 0.99 && !first.flip ? names : null;
}
