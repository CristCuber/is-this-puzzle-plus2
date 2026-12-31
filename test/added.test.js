// A photo added to an earlier one, found by the app: what the first photo showed tells which layers these are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { canFind, waysToLook } from '../src/find.js';
import * as M from '../src/marks.js';
import { axisOptions } from '../src/pose.js';
import { poseOf } from './draw.js';

const told = (...list) => list.map(([k, angle, error = 3]) => ({ k, angle, error })), plan = (list, more = {}) => ({ kind: 'a', flip: false, wanted: [], known: [], told: list, ...more });
/** The app found these gaps off by so much; the photo is not needed. */
const found = (puzzle, gaps, twists, p, option = 0) => M.placed(M.newMarks(puzzle, p), { option, gaps, pose: poseOf(puzzle, option, gaps, { twists }) }, () => [128, 128, 128]);
const pairs = (m) => M.gapList(m).filter((g) => g.state === 'turned').map((g) => g.k);
const near = axisOptions('333')[0].near;

test('FR-010: the angle of the first photo tells which layer it is, from either end', () => {
  for (const flip of [false, true]) { // whatever was guessed before
    const same = M.numbered(found('333', [0], [41], plan(told([0, 43], [1, 0]), { flip }))); assert.deepEqual(pairs(same.marks), [0]); assert.equal(same.marks.flip, !near);
    const over = M.numbered(found('333', [1], [41], plan(told([0, 43], [1, 0]), { flip }))); assert.deepEqual(pairs(over.marks), [0], 'seen from the other end'); assert.equal(over.marks.flip, near);
  }
});
test('FR-010: another angle belongs to the layers that were not seen yet', () => {
  const m = M.numbered(found('minx', [0], [15], plan(told([0, 33]), { wanted: [1], known: [0] }))); assert.deepEqual(pairs(m.marks), [1]);
  const two = M.numbered(found('333', [0, 1], [43, 20], plan(told([1, 20])))); assert.deepEqual(M.gapList(two.marks).map((g) => g.k), [0, 1]); assert.equal(two.marks.flip, !near);
});
test('FR-010: a cube looks alike again after 90 degrees, so 57 and 33 can be the same layer', () => {
  assert.deepEqual(pairs(M.numbered(found('333', [0], [-33], plan(told([0, 57], [1, 0])))).marks), [0]);
});
test('FR-010: angles that fit nothing on the first photo mean another side or a wrong reading', () => {
  const m = M.numbered(found('333', [0], [20], plan(told([0, 43], [1, 0])))); assert.equal(m.marks, null); assert.equal(m.why, 'other');
  assert.equal(M.numbered(found('sq1', [0], [30], plan(told([0, 60]), { kind: 'slash' }))).why, 'other', 'a layer, when the slash was measured');
});
test('FR-010: layers that show straight now cannot be the ones measured before', () => {
  assert.equal(M.numbered(found('333', [0], [20], plan(told([0, 43])))).why, 'other');
});
test('FR-010: the same angle where the far layers are out of view can be either end, so a person is asked', () => {
  assert.equal(M.numbered(found('minx', [0], [32], plan(told([0, 33]), { wanted: [1], known: [0] }))).why, 'unclear');
});
test('FR-010: swapping the numbers keeps the points the app placed', () => {
  const m = found('minx', [0], [32], plan(told([0, 33]))), s = M.swapNumbers(m); assert.deepEqual(s.pins, m.pins); assert.equal(s.flip, !m.flip); assert.notDeepEqual(pairs(s), pairs(m));
});
test('FR-010: a person is asked when both ends fit equally well', () => {
  const m = M.numbered(found('444', [0, 2], [30, 31], plan(told([0, 30], [2, 31])))); assert.equal(m.marks, null); assert.equal(m.why, 'unclear');
  assert.equal(M.numbered(found('333', [0], [20], plan([]))).why, 'unclear', 'nothing to go by');
});
test('FR-010: with one pair of layers there is nothing to mix up', () => {
  const m = M.numbered(found('222', [0], [44], plan(told([0, 42])))); assert.deepEqual(pairs(m.marks), [0]);
});
test('FR-010: the numbers change nothing about the points', () => {
  const before = found('333', [1], [41], plan(told([0, 43], [1, 0]))), { marks } = M.numbered(before); assert.deepEqual({ ...marks, flip: 0 }, { ...before, flip: 0 }); assert.ok(marks.pins.length >= 6); assert.ok(marks.auto);
});
test('FR-010: the app looks for an added photo by itself, only for the kind of side that was measured', () => {
  assert.equal(canFind(M.newMarks('333', plan([]))), true);
  const slash = axisOptions('sq1').findIndex((o) => o.axis.startsWith('slash'));
  assert.deepEqual(waysToLook('sq1', 0, { known: true }), [{ all: true }]); assert.deepEqual(waysToLook('sq1', slash, { known: true }), [{ all: true, option: slash }]); assert.equal(waysToLook('sq1', 0).length, 2); assert.equal(waysToLook('333', 0, { known: true }).length, 2);
});
