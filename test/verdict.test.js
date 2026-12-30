import test from 'node:test';
import assert from 'node:assert/strict';
import { limitFor, RULES } from '../src/rules.js';
import { verdict } from '../src/verdict.js';

// pair(): one pair of neighbouring layers, measured exactly unless told otherwise
const pair = (id, angle, puzzle = '333', axis, more = {}) =>
  ({ id, angle, error: 0, seen: true, ...limitFor(puzzle, axis), ...more });
const kind = (pairs, margin = 0) => verdict(pairs, margin).kind;

test('limits follow Regulation 10f of 2 January 2027', () => {
  assert.equal(RULES.date, '2027-01-02');
  for (const id of ['222', '333', '444', '555', '666', '777']) assert.deepEqual(limitFor(id), { limit: 45, rule: '10f1' });
  assert.deepEqual(limitFor('minx'), { limit: 36, rule: '10f2' });
  for (const id of ['fto', 'pyram', 'skewb']) assert.deepEqual(limitFor(id), { limit: 60, rule: '10f3' });
  assert.deepEqual(limitFor('sq1', 'ud'), { limit: 45, rule: '10f4' });
  assert.deepEqual(limitFor('sq1', 'slash'), { limit: 90, rule: '10f4' });
});
test('limits are refused for a puzzle or axis that has none', () => {
  assert.throws(() => limitFor('clock'), /clock/);
  assert.throws(() => limitFor('magic'), /magic/);
  assert.throws(() => limitFor('sq1'), /sq1/);
});
test('TC-01, TC-02: 40° is no penalty, 50° is +2', () => {
  assert.equal(kind([pair('a', 40), pair('b', 0)]), 'ok');
  assert.equal(kind([pair('a', 50), pair('b', 0)]), 'plus2');
});
test('TC-03: exactly at the limit is not over it', () => {
  assert.equal(kind([pair('a', 45)]), 'ok');
  assert.equal(kind([pair('a', 45.01)]), 'plus2');
});
test('TC-04: 46° ± 3° is unsure, and says which results are possible', () => {
  const v = verdict([pair('a', 46, '333', undefined, { error: 3 }), pair('b', 0)], 3);
  assert.equal(v.kind, 'unsure');
  assert.deepEqual(v.possible, ['ok', 'plus2']);
  assert.deepEqual(v.near, ['a']);
});
test('TC-05: two layers over is DNF', () => assert.equal(kind([pair('a', 50), pair('b', 50)]), 'dnf'));
test('TC-06: a turned middle slice counts on both sides', () => assert.equal(kind([pair('u-e', 50), pair('e-d', 50)]), 'dnf'));
test('TC-07: neighbours are compared with each other', () => assert.equal(kind([pair('u-e', 50), pair('e-d', 20)]), 'plus2'));
test('TC-08: a full quarter turn is +2', () => assert.equal(kind([pair('a', 90)]), 'plus2'));
test('TC-09: Megaminx 35° and 40°', () => {
  assert.equal(kind([pair('a', 35, 'minx')]), 'ok');
  assert.equal(kind([pair('a', 40, 'minx')]), 'plus2');
});
test('TC-10: Square-1 (5, 1) is one misalignment, (5, 5) is two', () => {
  assert.equal(kind([pair('u', 150, 'sq1', 'ud'), pair('d', 30, 'sq1', 'ud')]), 'plus2');
  assert.equal(kind([pair('u', 150, 'sq1', 'ud'), pair('d', 150, 'sq1', 'ud')]), 'dnf');
});
test('TC-11: Square-1 slash 80° and 100°', () => {
  assert.equal(kind([pair('s', 80, 'sq1', 'slash')]), 'ok');
  assert.equal(kind([pair('s', 100, 'sq1', 'slash')]), 'plus2');
});
test('TC-12: a Pyraminx tip counts', () => assert.equal(kind([pair('tip', 70, 'pyram'), pair('layer', 0, 'pyram')]), 'plus2'));
test('TC-13: never "no penalty" or "+2" while a layer is out of sight', () => {
  const hidden = pair('b', null, '333', undefined, { seen: false });
  assert.equal(kind([pair('a', 0), hidden]), 'unseen');
  const v = verdict([pair('a', 60), hidden], 0);
  assert.equal(v.kind, 'unseen');
  assert.deepEqual(v.possible, ['plus2', 'dnf']);
});
test('TC-14: two clear ones are DNF whatever the others are', () => {
  assert.equal(kind([pair('a', 60), pair('b', 60), pair('c', 45)], 3), 'dnf');
  assert.equal(kind([pair('a', 60), pair('b', 60), pair('c', null, '333', undefined, { seen: false })], 3), 'dnf');
});
test('TC-16, TC-17: FTO 60°, 65° and a turned middle layer', () => {
  assert.equal(kind([pair('a', 60, 'fto')]), 'ok');
  assert.equal(kind([pair('a', 65, 'fto')]), 'plus2');
  assert.equal(kind([pair('a', 70, 'fto'), pair('b', 70, 'fto')]), 'dnf');
});
test('one clear and one near the limit: +2 or DNF', () => {
  const v = verdict([pair('a', 60), pair('b', 46)], 3);
  assert.equal(v.kind, 'unsure');
  assert.deepEqual(v.possible, ['plus2', 'dnf']);
});
test('the wider of margin and measured error is used', () => {
  assert.equal(kind([pair('a', 50, '333', undefined, { error: 6 })], 3), 'unsure');
  assert.equal(kind([pair('a', 47, '333', undefined, { error: 1 })], 3), 'unsure');
  assert.equal(kind([pair('a', 41, '333', undefined, { error: 1 })], 3), 'ok');
});
test('bad input is refused, not judged', () => {
  assert.throws(() => verdict([]), /pair/);
  assert.throws(() => verdict([pair('a', NaN)]), /angle/);
  assert.throws(() => verdict([pair('a', 181)]), /angle/);
  assert.throws(() => verdict([pair('a', 20, '333', undefined, { error: -1 })]), /error/);
});
