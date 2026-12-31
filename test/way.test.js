// The arrows on the live camera that go with the words of hint.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAYS } from '../src/hint.js';
import { wayPicture } from '../src/way.js';

const c = { x: 195, y: 236, r: 164 }, css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
test('FR-026: an arrow points where the phone has to go', () => {
  for (const [way, deg] of [['right', 0], ['down', 90], ['left', 180], ['up', 270]]) { const s = wayPicture(way, c); assert.match(s, new RegExp(`translate\\(195 236\\) rotate\\(${deg}\\)`), way); assert.match(s, /class="going"/); assert.doesNotMatch(s, /class="phone/); }
});
test('FR-026: nearer and back are a phone that goes to the puzzle or away from it', () => {
  assert.match(wayPicture('nearer', c), /class="phone-to"/); assert.match(wayPicture('back', c), /class="phone-off"/);
  assert.equal(new Set(WAYS.map((w) => wayPicture(w, c))).size, WAYS.length); assert.equal(wayPicture(null, c), '');
});
test('FR-026: it is smaller in a smaller circle, and stays inside', () => {
  const scale = (way, r) => +wayPicture(way, { ...c, r }).match(/scale\(([\d.]+)\)/)[1];
  for (const way of WAYS) { assert.ok(scale(way, 102) < scale(way, 164), way); const half = ['nearer', 'back'].includes(way) ? 80 : 37; assert.ok(half * scale(way, 102) < 102, way); }
});
test('FR-026: the puzzle can be seen through it, and it stands still for who asked for less motion', () => {
  assert.match(css, /\.way \{ opacity: \.45; \}/);
  const calm = css.match(/@media \(prefers-reduced-motion: reduce\) \{ \.going[^@]*/)?.[0] ?? ''; for (const k of ['.going', '.phone-to', '.phone-off']) assert.ok(calm.includes(k), k); assert.match(calm, /animation: none/);
});
