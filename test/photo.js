// Drawn photos with known angles, for the tests.
import assert from 'node:assert/strict';
import { PUZZLES, blocks, visiblePoints } from '../src/puzzles.js';
import { solve } from '../src/solve.js';
import { limitFor } from '../src/rules.js';
import { verdict } from '../src/verdict.js';
import { add, cross, dot, len, rotate, scale, sub } from '../src/vec.js';

const rad = (d) => (d * Math.PI) / 180, unit = (v) => scale(v, 1 / len(v));
export const WIDTH = 3000, HEIGHT = 4000;

/** Same random numbers on every run. */
export function random(seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
  const normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return { next, normal };
}

/** A photo with known angles: turns[i] = degrees that block i is turned from its solved place. */
export function photo({ puzzle, axis, gaps, turns, tilt = 40, around = 25, roll = 0, noise = 0, focal = 3000, rnd }) {
  const a = PUZZLES[puzzle].axes.find((x) => x.id === axis);
  const side = unit(cross(a.dir, [0.31, 0.52, 0.8])), eyeDir = add(scale(a.dir, Math.cos(rad(tilt))), scale(rotate(side, a.dir, rad(around)), Math.sin(rad(tilt))));
  const eye = scale(eyeDir, 9), fwd = scale(eyeDir, -1);
  const right0 = unit(cross(fwd, Math.abs(dot(fwd, a.dir)) > 0.999 ? side : a.dir)), right = rotate(right0, fwd, rad(roll)), down = cross(fwd, right);
  return blocks(puzzle, axis, gaps).flatMap((b, i) => visiblePoints(puzzle, b, a, rad(turns[i]), eye).map((q) => {
    const v = sub(rotate(q.at, a.dir, rad(turns[i])), eye), z = dot(v, fwd);
    return { block: i, id: q.id, x: WIDTH / 2 + (focal * dot(v, right)) / z + (noise ? noise * rnd.normal() : 0), y: HEIGHT / 2 + (focal * dot(v, down)) / z + (noise ? noise * rnd.normal() : 0) };
  }));
}
export const run = (o) => solve({ puzzle: o.puzzle, axis: o.axis, gaps: o.gaps, points: o.points ?? photo(o), width: WIDTH, height: HEIGHT });
export const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what ?? ''} got ${got}, want ${want}`);

/**
 * NFR-001 on drawn photos: angles within 8° of the limit, corners marked about 0.4 mm off, any side.
 * 200 photos, because with 60 a solver that is right 97% of the time can fail a 95% check by chance.
 */
export function checkAccuracy(puzzle, n = 200) {
  const p = PUZZLES[puzzle], rnd = random(7);
  let inside = 0, within3 = 0, wrong = 0;
  for (let i = 0; i < n; i++) {
    const a = p.axes[i % p.axes.length], { limit } = limitFor(puzzle, a.kind), want = limit + 16 * rnd.next() - 8;
    const r = run({ puzzle, axis: a.id, gaps: [0], turns: [want, 0], tilt: 25 + 25 * rnd.next(), around: 360 * rnd.next(), roll: 360 * rnd.next(), noise: 5, rnd, focal: 2800 + 400 * rnd.next() });
    assert.ok(r.ok, `${puzzle} ${r.problem}`);
    const off = Math.abs(r.pairs[0].angle - want);
    if (off <= r.pairs[0].error) inside++;
    if (off <= 3) within3++;
    if (!verdict(r.pairs).possible.includes(want > limit ? 'plus2' : 'ok')) wrong++;
  }
  assert.ok(inside >= 0.95 * n, `${puzzle}: ${inside}/${n} inside the stated error`);
  assert.ok(within3 >= 0.95 * n, `${puzzle}: ${within3}/${n} within 3°`);
  assert.equal(wrong, 0, `${puzzle}: ${wrong} clear but wrong results`);
}
