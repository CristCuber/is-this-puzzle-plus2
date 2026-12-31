// The picture on the live camera of which way the phone has to go. It moves, see .going, .phone-to and .phone-off in style.css. No DOM.
import { COLOURS as C } from './theme.js';

const TURN = { right: 0, down: 90, left: 180, up: 270 };
const line = (d, outer, inner) => `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="${C.ink}" stroke-width="${outer}"/><path d="${d}" stroke="#fff" stroke-width="${inner}"/></g>`;
const LARGE = line('M-22 0H20M4 -16L20 0L4 16', 12, 7), little = (x, deg) => `<g transform="translate(${x} 0) rotate(${deg})">${line('M-11 0H11M3 -8L11 0L3 8', 9, 4.5)}</g>`;
const PHONE = `<rect x="-15" y="-27" width="30" height="54" rx="6" fill="#fff" stroke="${C.ink}" stroke-width="3.5"/><rect x="-9.5" y="-19" width="19" height="35" rx="2" fill="${C.within}" stroke="${C.ink}" stroke-width="2"/><circle cy="21" r="1.8" fill="${C.ink}"/>`;
const PUZZLE = `<path d="M0 -27L23.4 -13.5V13.5L0 27L-23.4 13.5V-13.5Z" fill="#fff" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/><path d="M-23.4 -13.5L0 0L23.4 -13.5M0 0V27" fill="none" stroke="${C.ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;

/** way: one of WAYS in hint.js, or null; circle: { x, y, r } on the screen. SVG, or '' for no way. */
export function wayPicture(way, { x, y, r }) {
  if (!way) return '';
  const k = r / 164; // drawn for the circle of a usual phone
  if (way in TURN) return `<g class="way"><g transform="translate(${x} ${y}) rotate(${TURN[way]}) scale(${2.5 * k})"><g class="going">${LARGE}</g></g></g>`;
  const phone = way === 'nearer' ? `<g class="phone-to">${PHONE}${little(31, 0)}</g>` : `<g class="phone-off">${little(-31, 180)}${PHONE}</g>`;
  return `<g class="way"><g transform="translate(${x} ${y + r * 0.62}) scale(${Math.max(0.78, 1.05 * k)})"><g transform="translate(-42 0)">${phone}</g><g transform="translate(52 0)">${PUZZLE}</g></g></g>`;
}
