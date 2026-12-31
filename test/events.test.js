// FR-029: the icon of every event, on the list of puzzles and beside the name on the camera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { eventIcon } from '../src/events.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), app = read('src/app.js'), css = read('src/style.css');
const PICK = [...app.match(/const PICK = \[(.*)\];/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);

test('FR-029: every puzzle has an icon of its own, in the colour of the words around it', () => {
  assert.equal(PICK.length, 11); const all = PICK.map(eventIcon); assert.equal(new Set(all).size, 11);
  for (const [i, svg] of all.entries()) {
    assert.match(svg, /^<span class="event"><svg viewBox="0 0 500 500" fill="currentColor" aria-hidden="true">.*<\/svg><\/span>$/s, PICK[i]); // the name is there in words
    assert.match(svg, /<path [^>]*d="/); assert.doesNotMatch(svg, /<script|href|style=|fill="#|\bid="|\bon\w+=/, PICK[i]);
  }
  for (const [id, n] of [['222', 2], ['333', 3], ['444', 4], ['555', 5], ['666', 6], ['777', 7]]) assert.equal(eventIcon(id).match(/<path/g).length, n * n, `${id}: a square for every sticker`);
});
test('FR-029: a puzzle without an icon shows its name only', () => { assert.equal(eventIcon('clock'), ''); });
test('FR-029: both screens show it, and the name stays', () => {
  assert.match(app, /data-do="puzzle"[^`]*>\$\{eventIcon\(id\)\}\$\{NAMES\[id\]\}<\/button>/); assert.match(app, /\$\{eventIcon\(state\.puzzle\)\}\$\{NAMES\[state\.puzzle\]\}<\/h1>/);
  assert.match(css, /\.events \{[^}]*repeat\(3, 1fr\)/, 'three in a row');
});
test('the licence of the icons goes with them', () => {
  const l = read('src/icons/events-LICENSE.txt'); assert.match(l, /Devin Corr-Robinett/); assert.match(l, /Permission is hereby granted, free of charge/);
  assert.match(read('src/events.js'), /cubing\/icons/); assert.equal(read('README.md').match(/src\/icons\/events-LICENSE\.txt/g)?.length, 2, 'in both languages');
});
