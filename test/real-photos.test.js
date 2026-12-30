import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
