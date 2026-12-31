// People hold the puzzle nearer or farther than the circle asks for, so every search starts from another size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPuzzle, waysToLook } from '../src/find.js';
import { startSize } from '../src/live.js';
import * as M from '../src/marks.js';
import { aimedPose } from '../src/view.js';
import { draw, poseOf } from './draw.js';

for (const size of [0.75, 1, 1.6]) test(`FR-019: a puzzle ${size} times as large as the circle asks for is found within three searches`, () => {
  const picture = draw('333', 0, [0], poseOf('333', 0, [0], { twists: [33], size })), tried = [0, 1, 2].map((n) => waysToLook('333').some((way) => findPuzzle(picture, { puzzle: '333', option: 0, start: aimedPose(M.newMarks('333').pose, { k: startSize(n), v: 0 }), aimed: true, ...way }).sure));
  assert.ok(tried.includes(true), `${tried}`);
});
test('FR-019: the sizes come round again, and the first is the one of a photo taken by hand', () => { assert.equal(startSize(0), 1); assert.equal(startSize(0), startSize(3)); assert.equal(new Set([0, 1, 2].map(startSize)).size, 3); });
