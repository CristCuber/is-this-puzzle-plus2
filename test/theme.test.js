import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const theme = () => import('../src/theme.js');
/** WCAG contrast of two colours: 1 (the same) to 21 (black on white). */
const contrast = (a, b) => {
  const light = (h) => { const [r, g, bl] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('words can be read on every colour they stand on', async () => {
  const { COLOURS: C } = await theme();
  for (const [name, a, b] of [['title', C.onField, C.field], ['within', C.ink, C.within], ['over', C.onOver, C.over], ['button on over', C.over, C.onOver], ['panel', C.ink, '#ffffff'], ['tint', C.ink, C.tint], ['third part', C.ink, C.third]]) assert.ok(contrast(a, b) >= 4.5, `${name} ${contrast(a, b).toFixed(2)}`);
});
test('the needle, the two zones and a wrong point can be told apart', async () => {
  const { COLOURS: C } = await theme();
  for (const [name, a, b] of [['needle on over', C.ink, C.over], ['needle on within', C.ink, C.within], ['the two zones', C.within, C.over], ['wrong point on white', C.bad, '#ffffff']]) assert.ok(contrast(a, b) >= 3, `${name} ${contrast(a, b).toFixed(2)}`);
  assert.notEqual(C.bad, C.over); // the messages say "the red point", and orange means over the limit
});
test('the styles, the page and the installed app use the same colours as the drawings', async () => {
  const { COLOURS: C } = await theme(), root = read('style.css').match(/:root \{([^}]*)\}/)[1], app = JSON.parse(read('manifest.webmanifest'));
  for (const [name, value] of Object.entries(C)) assert.match(root, new RegExp(`--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value};`), name);
  assert.match(read('index.html'), new RegExp(`name="theme-color" content="${C.field}"`));
  assert.deepEqual([app.theme_color, app.background_color], [C.field, C.field]);
});
test('no colour of the old theme is left', () => {
  const files = readdirSync(new URL('../src/', import.meta.url)).filter((f) => /\.(js|css|html|webmanifest)$/.test(f));
  for (const f of files) assert.doesNotMatch(read(f), f === 'theme.js' || f === 'style.css' ? /#(bfe8ea|0c2a32|dff1f2|59646b)|rgba?\(12[ ,]+42[ ,]+50/i : /#(bfe8ea|0c2a32|b3101a|dff1f2|59646b)/i, f);
});
test('FR-023: the words on the camera change colour with what they say', async () => {
  const { COLOURS: C } = await theme(), css = read('style.css'), app = read('app.js'), modes = ['look', ...new Set([...css.matchAll(/\.seen\[data-mode=(\w+)\]/g)].map((m) => m[1]))], colour = (v) => (v === '#fff' ? '#ffffff' : C[v.match(/^var\(--([a-z]+)\)$/)[1]]);
  const plain = css.match(/\.sides p \{[^}]*background: ([^;]+); color: ([^;]+);/), of = (m) => (m === 'look' ? plain : css.match(new RegExp(`\\.seen\\[data-mode=${m}\\] \\{ background: ([^;]+); color: ([^;]+);`)));
  assert.deepEqual([...modes].sort(), ['got', 'look', 'near', 'none']);
  const all = modes.map((m) => { const r = of(m); assert.ok(r, `${m} has a colour`); return [m, colour(r[1]), colour(r[2])]; });
  for (const [m, back, words] of all) { assert.ok(contrast(back, words) >= 4.5, `${m} can be read`); assert.notEqual(back, C.over, `${m}: orange is for a penalty`); }
  assert.equal(new Set(all.map(([, back]) => back)).size, modes.length);
  assert.equal(all.find(([m]) => m === 'got')[1], C.caught);
  assert.ok(contrast(C.caught, C.bad) >= 3, 'green and red differ in brightness too, for those who cannot tell them apart');
  assert.match(app, /class="seen" data-mode="\$\{liveMode\(\)\}"/); assert.match(app, /says\.dataset\.mode = mode/); // when the screen is drawn, and when only the words change
});
