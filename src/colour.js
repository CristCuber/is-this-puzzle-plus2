// Colours of stickers in a photo. Names are only a help for the person, who decides.
export function median(list) {
  return [0, 1, 2].map((c) => list.map((p) => p[c]).sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)]);
}
function lab(rgb) {
  const [r, g, b] = rgb.map((x) => { const c = x / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
/** Shade counts for little: two sides of one colour rarely get the same light. */
export function colourDistance(a, b) {
  const p = lab(a), q = lab(b);
  return Math.hypot(0.25 * (p[0] - q[0]), p[1] - q[1], p[2] - q[2]);
}
export function colourName([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, sat = max ? d / max : 0;
  if (sat < 0.12 && max > 190) return 'white';
  if (sat < 0.5 || max < 40) return null;
  const hue = (60 * (max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360;
  const name = [[8, 'red'], [12, null], [40, 'orange'], [46, null], [68, 'yellow'], [85, null], [165, 'green'], [190, null], [250, 'blue'], [260, null], [300, 'purple'], [345, null], [360, 'red']];
  return name.find(([to]) => hue <= to)[1];
}
