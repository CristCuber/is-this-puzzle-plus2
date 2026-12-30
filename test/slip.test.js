// A thumb that taps twice: the buttons rest after a screen change, and the last result can be brought back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { REST, lastResult, restAfter } from '../src/slip.js';
import { TEXT } from '../src/i18n.js';

function clock() {
  let at = 0, id = 0; const jobs = new Map(), seen = [];
  return { seen, later: (f, ms) => { jobs.set(++id, { f, at: at + ms }); return id; }, cancel: (n) => jobs.delete(n),
    pass(ms) { at += ms; for (const [n, j] of [...jobs]) if (j.at <= at) { jobs.delete(n); j.f(); } }, get waiting() { return jobs.size; } };
}
const resting = () => { const c = clock(); return { c, rest: restAfter({ later: c.later, cancel: c.cancel, changed: (on) => c.seen.push(on) }) }; };

test('buttons rest long enough for a second tap, and not longer than a second', () => {
  assert.ok(REST >= 500 && REST <= 1000);
  const { c, rest } = resting(); assert.equal(rest.on, false); // nothing rests before the first change
  rest.start(); assert.equal(rest.on, true); c.pass(REST - 1); assert.equal(rest.on, true); c.pass(1); assert.equal(rest.on, false);
  assert.deepEqual(c.seen, [true, false]); // shown dimmed, then normal
});
test('another screen change starts the rest again', () => {
  const { c, rest } = resting(); rest.start(); c.pass(REST - 100); rest.start(); assert.equal(c.waiting, 1);
  c.pass(REST - 100); assert.equal(rest.on, true); c.pass(100); assert.equal(rest.on, false);
});

const result = (...names) => ({ shots: names.map((photo) => ({ photo })), puzzle: 'sq1', pick: 0 });
test('the last result comes back whole, once, and its photos are not thrown away', () => {
  const gone = [], last = lastResult((p) => gone.push(p)), r = result('a', 'b');
  assert.equal(last.kept, false); assert.equal(last.take(), null);
  last.keep(r); assert.equal(last.kept, true); assert.equal(last.take(), r);
  assert.equal(last.kept, false); assert.equal(last.take(), null); last.forget(); assert.deepEqual(gone, []);
});
test('a forgotten result frees all its photos, and only one result is held at a time', () => {
  const gone = [], last = lastResult((p) => gone.push(p));
  last.keep(result('a', 'b')); last.keep(result('c')); assert.deepEqual(gone, ['a', 'b']); assert.equal(last.kept, true);
  last.forget(); last.forget(); assert.deepEqual(gone, ['a', 'b', 'c']); assert.equal(last.kept, false);
});
test('nothing measured is nothing to go back to', () => {
  const last = lastResult(() => {}); last.keep(result()); assert.equal(last.kept, false);
});
test('the way back says so in both languages', () => { for (const all of Object.values(TEXT)) assert.ok(all['add.back']); });
