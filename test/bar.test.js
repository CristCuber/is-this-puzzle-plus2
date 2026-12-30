// Where the dial would be seen almost from its edge, a straight scale takes its place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bar, comparedFaces, dial, isFlat } from '../src/dial.js';
import * as M from '../src/marks.js';
import { PUZZLES } from '../src/puzzles.js';

test('a dial seen from its edge counts as flat, one seen from above does not', () => {
  const flat = (m) => isFlat(dial(m, m.gaps.indexOf('turned'))), start = M.newMarks('skewb');
  for (const id of Object.keys(PUZZLES)) if (id !== 'skewb') assert.equal(flat(M.newMarks(id)), false, id); // the side shown first keeps its dial
  const list = Array.from({ length: 72 }, (_, i) => flat(M.setTurn(start, { spin: i * 5 }))); assert.ok(list.includes(true) && list.includes(false));
  for (const [id, side] of [['minx', 2], ['pyram', 2]]) assert.equal(flat(M.setOption(M.newMarks(id), side)), true, `${id} ${side}`);
});
test('the scale holds the limit, the angle and its band, for every limit', () => {
  for (const limit of [36, 45, 60, 90]) for (const angle of [0, 1, limit - 2, limit + 3, 2 * limit - 1, 2 * limit + 10, 179, 180]) {
    const b = bar({ limit, angle: Math.min(angle, 180), off: 3 }), inside = (x) => x >= 0 && x <= 1;
    assert.ok(b.max > limit && b.max <= 180, `${limit} ${angle}`); assert.ok([b.limit, ...b.needle].every(inside), `${limit} ${angle}`);
    assert.ok(b.needle[0] < b.needle[1]); assert.ok(Math.abs(b.limit - limit / b.max) < 1e-9);
    assert.equal((b.needle[0] + b.needle[1]) / 2 > b.limit, angle > limit, 'the needle is on the side of the limit where the angle is');
  }
  assert.equal(bar({ limit: 60, angle: 65, off: 3 }).max, 120); assert.equal(bar({ limit: 60, angle: 130, off: 3 }).max, 180);
});
test('numbers on the scale do not lie on the limit or under the needle', () => {
  for (const limit of [36, 45, 60, 90]) for (let angle = 0; angle <= 180; angle += 7) {
    const b = bar({ limit, angle, off: 3 }); assert.ok(b.ticks.length >= 2, `${limit} ${angle}`);
    for (const t of b.ticks) assert.ok(Math.abs(t.x - b.limit) >= 0.06 && (t.x < b.needle[0] - 0.03 || t.x > b.needle[1] + 0.03) && Math.abs(t.x - t.n / b.max) < 1e-9, `${limit} ${angle} ${t.n}`);
  }
});
test('numbers at the end of the scale have room on a small phone', () => {
  for (const limit of [36, 45, 60, 90]) for (let angle = 0; angle <= 180; angle += 7) {
    const { max, ticks } = bar({ limit, angle, off: 3 }), wide = (n) => String(n).length * 10 + 4, W = 268; // pixels, on a phone 320 wide
    const span = ticks.map(({ n, x }) => (x === 0 ? [6, 6 + wide(n)] : x === 1 ? [W - 6 - wide(n), W - 6] : [W * x - wide(n) / 2, W * x + wide(n) / 2]));
    span.slice(1).forEach(([l], i) => assert.ok(l >= span[i][1], `limit ${limit}, up to ${max}: ${ticks[i].n} and ${ticks[i + 1].n}`));
  }
});
test('the scale comes with the same outer side on both parts next to the gap', () => {
  for (const id of Object.keys(PUZZLES)) {
    const m = M.newMarks(id), gap = m.gaps.indexOf('turned'), list = comparedFaces(m, gap, dial(m, gap).face);
    assert.equal(list.length, 2, id); assert.equal(list[0].face, list[1].face, id); assert.equal(list[1].block - list[0].block, 1, id);
  }
});
