// Which way to move when the live camera does not find the puzzle. Two guesses that know nothing of each other have to agree, else nothing is said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WAYS, needs, spotByColour, sharedWay, spotOf, wayFrom, wayToMove, otherView } from '../src/hint.js';
import * as M from '../src/marks.js';
import { TEXT } from '../src/i18n.js';
import { aimedPose, circleIn, fromAim, fromGuide } from '../src/view.js';
import { D, H, W, draw } from './draw.js';

const box = { w: 390, h: 520 }, whole = { w: W, h: H }, at = fromGuide(box, whole, 26, 48), circle = fromAim(circleIn(390, 472, 26), box, whole);
/** A drawn puzzle k times as large as the outline for the circle, x and y circles beside its middle; with the answer of a search that saw it there but was not sure. */
function seen(puzzle, k, x = 0, y = 0, cost = 0.3) {
  const p = aimedPose(M.newMarks(puzzle).pose, { ...at, k: at.k * k }), z = p.t[2] / p.f, pose = { ...p, turns: [30 * D, 0], t: [p.t[0] + 2 * circle.r * x * z, p.t[1] + 2 * circle.r * y * z, p.t[2]] };
  return { found: { sure: false, cost, lead: 0.02, option: 0, gaps: [0], pose }, picture: draw(puzzle, 0, [0], pose) };
}
const told = (puzzle, ...a) => { const { found, picture } = seen(puzzle, ...a); return wayToMove(found, picture, puzzle, circle); };

test('FR-026: too small, too large or beside the circle: which way the phone has to go', () => {
  for (const puzzle of ['333', 'minx']) {
    assert.equal(told(puzzle, 0.35), 'nearer', puzzle); assert.equal(told(puzzle, 1.7), 'back', puzzle);
    assert.equal(told(puzzle, 0.7, -0.35), 'left', 'the phone goes to where the puzzle is'); assert.equal(told(puzzle, 0.7, 0.35), 'right', puzzle);
    assert.equal(told(puzzle, 0.7, 0, -0.35), 'up', puzzle); assert.equal(told(puzzle, 0.7, 0, 0.35), 'down', puzzle);
  }
});
test('FR-026: nothing is said when the puzzle is where it should be, or when nobody knows', () => {
  for (const puzzle of ['333', 'minx']) for (const k of [0.75, 1]) assert.equal(told(puzzle, k), null, `${puzzle} ${k}`);
  const { found, picture } = seen('333', 0.35), empty = draw('333', 0, [0], found.pose, { nothing: true });
  assert.equal(wayToMove(found, empty, '333', circle), null, 'a table without a puzzle'); assert.equal(wayToMove(null, picture, '333', circle), null); assert.equal(wayToMove({ sure: false }, picture, '333', circle), null);
  assert.equal(wayToMove(seen('333', 0.7, 0.35).found, seen('333', 0.7, -0.35).picture, '333', circle), null, 'the two guesses do not agree');
  assert.equal(told('333', 1.7, 0, 0, 0.6), null, 'a large outline that lies on nothing');
});
test('FR-026: one thing at a time, the one that is farthest off', () => {
  assert.equal(wayFrom({ x: 0.3, y: 0.05, size: 0.8 }), 'right'); assert.equal(wayFrom({ x: 0.23, y: -0.4, size: 0.8 }), 'up'); assert.equal(wayFrom({ x: 0.1, y: 0.1, size: 0.8 }), null); assert.equal(wayFrom(null), null);
});
test('FR-026: the guesses may differ in the rest, as long as both ask for that way', () => {
  const beside = { x: -0.32, y: 0.1, size: 0.55 };
  assert.equal(sharedWay({ x: -0.25, y: 0.09, size: 0.1 }, beside), 'left', 'the answer is far too small as well'); assert.equal(sharedWay({ x: -0.12, y: 0.12, size: 0.44 }, beside), null); assert.equal(sharedWay({ x: 0.4, y: 0, size: 0.6 }, beside), null);
  assert.equal(sharedWay({ x: -0.4, y: -0.3, size: 0.7 }, { x: -0.25, y: -0.35, size: 0.7 }), 'up', 'of two ways the one the colours show most'); assert.equal(sharedWay(null, beside), null); assert.equal(sharedWay(beside, null), null);
});
test('FR-026: both guesses put a puzzle in the same place', () => {
  const { found, picture } = seen('333', 0.6, 0.2, -0.1), a = spotOf(found, '333', circle), b = spotByColour(picture, circle);
  for (const k of ['x', 'y', 'size']) assert.ok(Math.abs(a[k] - b[k]) < 0.08, `${k} ${a[k]} ${b[k]}`);
  const rgb = { ...picture, data: Uint8ClampedArray.from({ length: W * H * 3 }, (_, i) => picture.data[4 * Math.floor(i / 3) + (i % 3)]) }; assert.deepEqual(spotByColour(rgb, circle), b, 'three or four bytes a pixel');
});
test('FR-026: the advice goes away as soon as the person has followed it, not later', () => {
  const see = (...a) => seen('333', ...a).picture;
  assert.equal(needs('nearer', see(0.35), circle), true); assert.equal(needs('nearer', see(0.8), circle), false);
  assert.equal(needs('left', see(0.7, -0.35), circle), true); assert.equal(needs('left', see(0.7), circle), false); assert.equal(needs('left', see(0.7, 0.35), circle), false, 'moved too far');
  assert.equal(needs('up', see(0.7, 0, -0.35), circle), true); assert.equal(needs('down', see(0.7, 0, 0.1), circle), false); assert.equal(needs('back', see(0.8), circle), false);
});
test('FR-026: every way has its words in both languages, and they say what the phone does', () => {
  assert.deepEqual([...WAYS].sort(), ['back', 'down', 'left', 'nearer', 'right', 'up']);
  for (const s of [TEXT.th, TEXT.en]) { const all = WAYS.map((w) => s[`live.${w}`]); assert.ok(all.every((x) => x?.trim())); assert.equal(new Set(all).size, WAYS.length); }
});
test('FR-028: another view is told from a hand that shakes and from light that changes a little', async () => {
  const { draw, poseOf } = await import('./draw.js'), { circleIn, fromAim } = await import('../src/view.js'), ring = fromAim(circleIn(390, 472, 26), { w: 390, h: 520 }, { w: 720, h: 960 });
  for (const id of ['333', 'minx', 'skewb', 'sq1']) {
    const pic = (more = {}) => draw(id, 0, [0], poseOf(id, 0, [0], { twists: [25], tilt: 3, lean: 3, size: 0.8, ...more })), a = pic(), other = (b) => otherView(a, b, ring);
    assert.equal(other(a), false); assert.equal(other(pic({ right: 0.04 })), false, `${id}: shaking`); assert.equal(other(pic({ tilt: 5, lean: 5 })), false, `${id}: 2 degrees`);
    for (const hand of [{ tilt: 5, lean: 1.5, size: 0.83, right: 0.02 }, { tilt: 1, lean: 5, size: 0.77, right: -0.03 }]) { const b = pic(hand), noise = (i) => ((i * 7919) % 25) - 12; b.data = Uint8ClampedArray.from(b.data, (v, i) => (i % 4 === 3 ? v : v * [0.9, 0.93, 0.97][i % 4] + noise(i))); assert.equal(other(b), false, `${id}: a hand at rest, a grainy camera and other light, all at once`); }
    for (const more of [{ tilt: 35 }, { lean: 23 }, { size: 1 }, { right: 0.18 }]) assert.equal(other(pic(more)), true, `${id} ${JSON.stringify(more)}`);
  }
});
