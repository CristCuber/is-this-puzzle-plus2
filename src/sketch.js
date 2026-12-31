// Draws the outline of a puzzle as SVG: parts behind a nearer part are covered by it, like a real one.
import { COLOURS } from './theme.js';

/**
 * faces: back to front, [{ block or layer, face (null = cut), turned, points, seams }]; at: point -> [x, y] on the screen.
 * id: start of the names of the masks, different for every drawing on a page.
 */
export function sketch(faces, at, { id, width = 2.5, tint = 0.34 }) {
  const part = (f) => f.layer ?? f.block, order = [...new Set(faces.map(part))];
  const path = (list) => `M${list.map((q) => at(q).map((n) => n.toFixed(1)).join(' ')).join('L')}`;
  const line = (d, w) => `<path d="${d}" fill="none" stroke="${COLOURS.ink}" stroke-opacity=".55" stroke-width="${w + 1.6}" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linejoin="round"/>`;
  return order.map((p, i) => {
    const mine = faces.filter((f) => part(f) === p), cover = faces.filter((f) => order.indexOf(part(f)) > i).map((f) => `<path d="${path(f.points)}Z" fill="#000"/>`).join('');
    return `<mask id="${id}${i}" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000"><path d="M-5000-5000H5000V5000H-5000Z" fill="#fff"/>${cover}</mask><g mask="url(#${id}${i})">`
      + mine.map((f) => `<path d="${path(f.points)}Z" fill="${f.face === null ? COLOURS.ink : f.turned ? COLOURS.within : '#fff'}" fill-opacity="${f.face === null ? 0.5 : f.turned ? tint : 0.08}"/>`).join('')
      + mine.flatMap((f) => f.seams.map((s) => `<path d="${path(s)}" stroke="#fff" stroke-opacity=".75" stroke-width="${width * 0.4}"/>`)).join('')
      + mine.map((f) => line(`${path(f.points)}Z`, width)).join('') + '</g>';
  }).join('');
}
