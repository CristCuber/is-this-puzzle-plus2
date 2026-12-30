const byCount = (n) => (n === 0 ? 'ok' : n === 1 ? 'plus2' : 'dnf');

/** Degrees either way that a measured pair may be off when it is judged. */
export const band = (pair, margin = 3) => Math.max(margin, pair.error);

/**
 * What the measured pairs of neighbouring layers mean under Regulations 10e1 to 10e4.
 * pairs: [{ id, angle, error, seen, limit }], degrees. margin: the narrowest band around a
 * limit that is still called unsure.
 */
export function verdict(pairs, margin = 3) {
  if (!pairs.length) throw new RangeError('No pair to judge');
  const over = [], near = [], unseen = [];
  for (const p of pairs) {
    if (!p.seen) { unseen.push(p.id); continue; }
    if (!(p.angle >= 0 && p.angle <= 180)) throw new RangeError(`Bad angle for ${p.id}: ${p.angle}`);
    if (!(p.error >= 0)) throw new RangeError(`Bad error for ${p.id}: ${p.error}`);
    const off = band(p, margin);
    if (p.angle - off > p.limit) over.push(p.id);
    else if (p.angle + off > p.limit) near.push(p.id);
  }
  const least = over.length, most = least + near.length + unseen.length;
  const possible = ['ok', 'plus2', 'dnf'].slice(Math.min(least, 2), Math.min(most, 2) + 1);
  const kind = possible.length === 1 ? byCount(least) : unseen.length ? 'unseen' : 'unsure';
  return { kind, possible, over, near, unseen };
}
