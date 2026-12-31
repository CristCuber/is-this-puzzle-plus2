import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { axisOf } from '../src/puzzles.js';
import { solve } from '../src/solve.js';
import { verdict } from '../src/verdict.js';

const { width, height, photos } = JSON.parse(readFileSync(new URL('./real-photos.json', import.meta.url)));

test('NFR-001 on real photos of a 3x3: within 3°, and never a clear but wrong result', () => {
  assert.equal(photos.length, 14);
  for (const { photo, truth, points } of photos) {
    const r = solve({ puzzle: '333', axis: 'a2', gaps: [0], points, width, height });
    assert.ok(r.ok, `${photo} ${r.problem}`);
    const { angle } = r.pairs[0];
    assert.ok(Math.abs(angle - truth) <= 3, `${photo}: ${angle.toFixed(1)}°, true ${truth}°`);
    assert.ok(verdict(r.pairs).possible.includes(truth > 45 ? 'plus2' : 'ok'), photo);
  }
});

test('NFR-001 on real photos of a Megaminx: within 3°, and the layers are cut where the app draws them', () => {
  const real = JSON.parse(readFileSync(new URL('./real-minx.json', import.meta.url))), angles = {};
  for (const { photo, truth, points } of real.photos) {
    const r = solve({ puzzle: 'minx', axis: 'a0', gaps: [0], points, width: real.width, height: real.height });
    assert.ok(r.ok, `${photo} ${r.problem}`);
    angles[photo] = r.pairs[0].angle;
    if (truth) assert.ok(Math.abs(angles[photo] - truth) <= 3, `${photo}: ${angles[photo].toFixed(1)}°, true ${truth}°`);
  }
  assert.ok(Math.abs(angles.IMG_7819 - angles.IMG_7820) < 2, 'one position, two photos');
  assert.ok(Math.abs(axisOf('minx', 'a0').cuts[0] - 0.692) < 0.003); // from corners on the cut in 7 photos: 0.688 to 0.695
});
