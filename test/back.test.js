// The phone's own Back goes one screen back inside the app, and a result is never lost by it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { above, keepBack, level } from '../src/back.js';

const base = { screen: 'start', page: 'list', direct: false, from: 'start', plan: false, editing: false, auto: false, spins: false, sides: 3 };
const up = (screen, more = {}) => above({ ...base, screen, ...more })?.screen ?? null;

test('one screen back, from every screen', () => {
  assert.equal(up('start'), null);
  assert.equal(up('shoot'), 'start'); assert.equal(up('pick'), 'shoot');
  for (const s of ['find', 'layer']) assert.equal(up(s), 'shoot');
  assert.equal(up('turn'), 'layer'); assert.equal(up('turn', { sides: 1 }), 'shoot');
  assert.equal(up('mark', { auto: true }), 'shoot'); assert.equal(up('mark'), 'layer'); assert.equal(up('mark', { spins: true }), 'turn');
  assert.equal(up('colour'), 'mark'); assert.equal(up('other'), 'mark');
  assert.equal(up('points'), 'result');
});
test('a result is kept: back from it leads to the camera, where it can be brought back; back while changing its points leads to it', () => {
  assert.equal(up('result'), 'shoot');
  assert.equal(up('shoot', { plan: true }), 'result');
  for (const s of ['mark', 'layer', 'turn']) assert.equal(up(s, { editing: true, auto: true }), 'result');
});
test('the guide goes back to its list, and then to where it was opened', () => {
  assert.equal(up('read', { page: 3 }), 'read'); assert.equal(above({ ...base, screen: 'read', page: 3 }).page, 'list');
  assert.equal(up('read'), 'start'); assert.equal(up('read', { from: 'shoot' }), 'shoot');
  assert.equal(up('read', { page: 6, direct: true, from: 'layer' }), 'layer');
});
test('every screen leads to the start in a few steps', () => {
  for (const screen of ['shoot', 'pick', 'find', 'layer', 'turn', 'mark', 'colour', 'other', 'result', 'points', 'read'])
    for (const more of [{}, { plan: true }, { editing: true }, { auto: true }, { spins: true }, { page: 4, from: 'shoot' }, { page: 4, direct: true, from: 'layer' }, { plan: true, spins: true, from: 'layer' }]) { const n = level({ ...base, ...more, screen }); assert.ok(n >= 1 && n <= 9, `${screen} ${JSON.stringify(more)} ${n}`); }
  assert.equal(level(base), 0);
});

/** A browser's history, with the page before the app at the front. */
function browser() {
  const list = ['before', { state: null }]; let at = 1; const heard = [];
  const h = { get state() { return list[at].state; }, pushState(state) { list.splice(at + 1); list.push({ state }); at++; }, go(n) { const to = at + n; if (to < 0 || to >= list.length || !n) return; at = to; if (at > 0) for (const f of heard) f({ state: list[at].state }); } };
  return { history: h, listen: (f) => heard.push(f), get left() { return at === 0; }, get at() { return at; }, back() { h.go(-1); } };
}
test('the browser has one entry for each screen up to the start, so that Back works there', () => {
  const b = browser(); let screen = 0; const seen = [];
  const sync = keepBack({ history: b.history, listen: b.listen, up: () => { screen--; seen.push(screen); sync(screen); } });
  sync(screen); assert.equal(b.at, 1);
  screen = 1; sync(1); screen = 2; sync(2); sync(2); screen = 3; sync(3); assert.equal(b.at, 4);
  b.back(); assert.deepEqual(seen, [2]); assert.equal(b.at, 3); b.back(); assert.deepEqual(seen, [2, 1]);
  screen = 2; sync(2); assert.equal(b.at, 3);
  screen = 0; sync(0); assert.equal(b.at, 1); assert.deepEqual(seen, [2, 1]); // the app's own way home is not another step back
  b.back(); assert.equal(b.left, true); assert.deepEqual(seen, [2, 1]); // from the start, Back leaves
});
test('several screens at once, and loading the page again in the middle', () => {
  const b = browser(); let n = 0; const sync = keepBack({ history: b.history, listen: b.listen, up: () => { n++; } });
  sync(3); assert.equal(b.at, 4);
  const again = keepBack({ history: b.history, listen: () => {}, up: () => {} }); again(0); assert.equal(b.at, 1);
  assert.equal(n <= 1, true);
});
