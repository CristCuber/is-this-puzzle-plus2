// Catching the puzzle from the live camera: search, follow, keep one still picture. Time and workers are played here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLD, STAY, agrees, canCatch, looksStraight, nearly, sureEnough, tasksFor, watch } from '../src/live.js';
import * as M from '../src/marks.js';
import { axisOptions } from '../src/pose.js';
import { followInBackground } from '../src/finder.js';
import { TEXT } from '../src/i18n.js';

const SLASH = axisOptions('sq1').findIndex((o) => o.axis.startsWith('slash'));
const SOFT = { sure: false, cost: 0.2, lead: 0.2, option: 0, gaps: [0], pose: { turns: [0.5, 0] } }; // will do to follow, but not on its own
const FOUND = { sure: true, option: 0, gaps: [0], pose: { turns: [0.5, 0] } }, turned = (deg) => ({ option: 0, gaps: [0], pose: { turns: [(deg * Math.PI) / 180, 0] } });
/**
 * A made-up camera. fits: what else a found puzzle has to be. search(n): the answer of the n-th search; frame(n, now): the answer for the n-th picture, { fit, deg }, or null when the worker fell over;
 * past(at): the answer for a picture taken earlier, while the search ran; close(n): fit of the n-th picture to keep; every, takes: milliseconds for one picture and for one search. Runs until caught, or `until` milliseconds.
 */
async function play({ puzzle = '333', fits, advise, needs, sees, otherView, search = () => FOUND, frame = () => ({ fit: 0.3, deg: 30 }), close = () => 0.15, past = () => ({ state: turned(30), fit: 0.3 }), every = 100, takes = 1500, until = 60000, stopAt = Infinity }) {
  let now = 0, over = false, order = 0; const timers = [], log = { modes: [], ways: [], says: [], held: [], caught: [], seen: [], taken: [], gone: [], searches: 0, frames: 0, closes: 0, steps: [], stopped: 0, open: 0, after: 0 };
  const later = (f, ms) => { const job = { at: now + ms, f, n: order++ }; timers.push(job); return job; }, cancel = (job) => { const i = timers.indexOf(job); if (i >= 0) timers.splice(i, 1); }, pause = (ms) => new Promise((ok) => later(ok, ms));
  const w = watch({
    puzzle, ...(fits && { fits }), ...(advise && { advise }), ...(needs && { needs }), ...(sees && { sees }), ...(otherView && { otherView }),
    now: () => now, later, cancel,
    picture: () => ({ small: true, at: now }), still: () => { log.taken.push(`photo at ${now}`); return { picture: { small: true, at: now, still: true }, photo: `photo at ${now}` }; }, letGo: (photo) => log.gone.push(photo),
    search: () => { let ended = false; log.open++; const n = log.searches++; return { done: pause(takes).then(() => (ended ? new Promise(() => {}) : (log.open--, ended = true, search(n, now)))), stop: () => { if (!ended) { ended = true; log.open--; log.stopped++; } } }; },
    follower: () => { log.open++; let ended = false; return { step: async (seen, { close: near, wide, state }) => { log.steps.push({ state }); const old = seen.at < now; if (!near) log.seen.push({ at: seen.at, now, wide }); await pause(near ? 300 : every); if (old) return past(seen.at); if (near) return { state: turned(30.5), fit: close(log.closes++, now) }; const f = frame(log.frames++, now); return f && { state: f.state ?? turned(f.deg), fit: f.fit }; }, stop: () => { if (!ended) { ended = true; log.open--; } } }; },
    changed: ({ mode, held, way, says }) => { if (over) log.after++; if (log.says.at(-1)?.[0] !== says) log.says.push([says, now, mode]); if ((log.ways.at(-1)?.[0] ?? null) !== (way ?? null)) log.ways.push([way ?? null, now, mode]); if (log.modes.at(-1)?.[0] !== mode) log.modes.push([mode, now]); if (mode === 'got') log.held.push(held); },
    caught: (x) => { if (over) log.after++; log.caught.push({ ...x, at: now }); },
  });
  const settle = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };
  await settle();
  while (timers.length && now < until && !(log.caught.length && !timers.length)) {
    timers.sort((a, b) => a.at - b.at || a.n - b.n); const job = timers.shift(); if (job.at > until) break;
    if (!over && job.at >= stopAt) { now = stopAt; w.stop(); over = true; }
    now = Math.max(now, job.at); job.f(); await settle();
  }
  if (!over) { log.end = log.open; w.stop(); }
  return { ...log, open: log.open, now };
}

test('FR-019, FR-021: found, held still for a moment, and one picture is kept without a tap', async () => {
  const r = await play({});
  assert.equal(r.caught.length, 1); assert.deepEqual(r.modes.map((m) => m[0]), ['look', 'got']);
  assert.ok(r.caught[0].at >= 1500 + HOLD && r.caught[0].at < 1500 + HOLD + 1100, `${r.caught[0].at}`);
  assert.match(r.caught[0].photo, /^photo at/); assert.deepEqual(r.caught[0].state, turned(30.5), 'the pose on that very picture'); assert.equal(r.open, 0, 'nothing keeps running');
  assert.ok(r.held.every((h, i) => h >= 0 && h <= 1 && (!i || h >= r.held[i - 1]))); assert.equal(r.held.at(-1), 1);
});
test('FR-019: an answer that is not sure is not shown, and the search goes on', async () => {
  const r = await play({ search: (n) => (n < 2 ? { ...FOUND, sure: false } : FOUND) });
  assert.equal(r.searches, 3); assert.equal(r.caught.length, 1); assert.ok(r.modes.find((m) => m[0] === 'got')[1] > 4500);
});
test('FR-019: a live picture is softer than a photo: a reading that is far ahead of all others will do, but never one of a straight puzzle', () => {
  const like = (deg, cost, lead, more = {}) => ({ ...FOUND, sure: false, cost, lead, pose: { turns: [(deg * Math.PI) / 180, 0] }, ...more });
  assert.equal(sureEnough(FOUND, '333'), true); assert.equal(sureEnough(null, '333'), false);
  assert.equal(sureEnough(like(-34, 0.193, 0.159), '333'), true, 'photo 7768 as the camera sees it');
  assert.equal(sureEnough(like(34, 0.23, 0.3), '333'), false, 'lines not on the edges'); assert.equal(sureEnough(like(34, 0.15, 0.03), '333'), false, 'another reading is as good');
  for (const [id, lead, ok] of [['444', 0.1, false], ['555', 0.14, false], ['444', 0.16, true], ['333', 0.12, true]]) assert.equal(sureEnough(like(-27, 0.21, lead), id), ok, `${id} ${lead}: with four layers or more another one may be off too (photo 7867)`);
  for (const deg of [0, 2, -5, 88, 92, 180]) assert.equal(sureEnough(like(deg, 0.1, 0.8), '333'), false, `${deg} is straight`);
  assert.equal(sureEnough(like(74, 0.1, 0.8), 'minx'), false); assert.equal(sureEnough(like(30, 0.15, 0.3, { gaps: [0, 1], pose: { turns: [0.55, 0.02, 0] } }), '333'), false, 'one of two is straight');
});
const read444 = (degs, { gaps = [0, 1], cost = 0.2, lead = 0.07, ...more } = {}) => ({ sure: false, option: 0, gaps, cost, lead, pose: { turns: [...degs.map((_, i) => (degs.slice(i).reduce((a, b) => a + b, 0) * Math.PI) / 180), 0] }, ...more });
test('FR-019: with four layers or more, two photos that are read the same will do when neither is sure', () => {
  const a = read444([37, 42]), ok = (x, before, id = '444') => agrees(x, before, id);
  assert.equal(ok(a, []), false, 'one photo is not enough'); assert.equal(ok(a, [read444([35, 44])]), true); assert.equal(ok(a, [read444([35, 44]), read444([5, 40])]), true, 'not only the last one');
  assert.equal(ok(a, [read444([-53, 42])]), true, 'a quarter turn on is the same layer, only counted from another side');
  assert.equal(ok(a, [read444([29, 42])]), false, 'another angle'); assert.equal(ok(a, [read444([37, 42], { gaps: [0, 2] })]), false, 'other layers'); assert.equal(ok(a, [read444([37, 42], { option: 1 })]), false, 'another side'); assert.equal(ok(a, [read444([37], { gaps: [0] })]), false, 'one layer and two');
  for (const bad of [{ cost: 0.25 }, { lead: 0.04 }]) { assert.equal(ok(read444([37, 42], bad), [a]), false); assert.equal(ok(a, [read444([37, 42], bad)]), false); }
  assert.equal(ok(read444([2, 42]), [read444([2, 42])]), false, 'one of them is straight'); assert.equal(ok(null, [a]), false); assert.equal(ok(a, [null]), false);
  const one = read444([37], { gaps: [0] }); for (const id of ['444', '555', '777']) assert.equal(ok(one, [one], id), true, id); for (const id of ['333', '222', 'minx', 'skewb', 'sq1']) assert.equal(ok(one, [one], id), false, `${id}: as before`);
});
test('FR-019: a 4x4 that is read the same in two searches is followed, one that is read otherwise every time is not', async () => {
  const how = { puzzle: '444', past: () => null, frame: () => ({ fit: 0.3, state: read444([37, 42]) }), until: 30000 };
  const r = await play({ ...how, search: () => read444([37, 42]) }); assert.equal(r.searches, 2); assert.equal(r.caught.length, 1); assert.ok(r.gone.includes('photo at 0'), 'the photo of a search is let go'); assert.equal(r.open, 0);
  const no = await play({ ...how, search: (n) => read444([15 + ((n * 17) % 60), 42]) }); assert.equal(no.caught.length, 0);
  const far = await play({ ...how, search: (n) => (n === 0 || n === 4 ? read444([37, 42]) : read444([20, 70], { cost: 0.5 })) }); assert.equal(far.caught.length, 0, 'too long ago to be the same view');
  let n = 0; const told = await play({ ...how, search: () => read444([37, 42]), fits: () => ++n > 6 }); assert.ok(told.searches > 3, 'and it has to be the puzzle on the first photo');
});
test('FR-021: an angle that swings more than 2 degrees is not held, and the second starts again', async () => {
  assert.equal((await play({ search: () => SOFT, frame: (n) => ({ fit: 0.3, deg: n % 2 ? 30 : 33 }), until: 12000 })).caught.length, 0);
  const r = await play({ frame: (n) => ({ fit: 0.3, deg: n < 7 ? 30 : 36 }) }); assert.ok(r.caught[0].at >= 1500 + 700 + HOLD, `${r.caught[0].at}`); assert.ok(r.held.some((h, i) => i && h < r.held[i - 1]));
});
test('FR-020: one bad picture is passed over but breaks the second; several mean the puzzle is lost and searched for again', async () => {
  const one = await play({ frame: (n) => ({ fit: n === 5 ? 0.7 : 0.3, deg: 30 }) }); assert.equal(one.searches, 1); assert.ok(one.caught[0].at >= 1500 + 600 + HOLD);
  const gone = await play({ search: () => SOFT, frame: (n) => ({ fit: n > 3 && n < 8 ? 0.8 : 0.3, deg: 30 }) }); assert.ok(gone.searches >= 2); assert.deepEqual(gone.modes.map((m) => m[0]).slice(0, 4), ['look', 'got', 'look', 'got']); assert.equal(gone.caught.length, 1);
  assert.equal((await play({ search: () => SOFT, frame: () => ({ fit: NaN, deg: 30 }), until: 9000 })).caught.length, 0, 'no number is no fit');
});
test('FR-020: while a search runs the hand moves on, so a few pictures taken meanwhile are followed first, in order, and nothing old is shown', async () => {
  const r = await play({ takes: 2500 }), old = r.seen.filter((x) => x.at < x.now), live = r.seen.filter((x) => x.at === x.now);
  assert.ok(old.length >= 2 && old.length <= 4, `${old.length}`); assert.deepEqual(r.seen.slice(0, old.length), old, 'first'); assert.ok(old.every((x, i) => x.at > (i ? old[i - 1].at : 0) && x.at < 2500 && x.wide)); assert.ok(old.at(-1).at >= 1900, 'up to the end of the search');
  assert.equal(live[0].wide, true, 'time has passed since the last of them'); assert.equal(r.modes[1][1], live[0].now + 100, 'shown from the first live picture on'); assert.equal(r.caught.length, 1);
  const long = await play({ takes: 15000 }); assert.ok(long.seen.filter((x) => x.at < x.now).length <= 4, 'a long search is not followed for longer');
});
test('FR-020: pictures from the search that cannot be followed do no harm: the live one is tried all the same', async () => {
  const r = await play({ past: () => ({ state: turned(80), fit: 0.8 }) }); assert.equal(r.searches, 1); assert.equal(r.caught.length, 1);
});
test('FR-020: nobody turns a layer while it is looked at: lines that settle at another angle than was found are in a wrong place', async () => {
  const r = await play({ search: () => SOFT, frame: () => ({ fit: 0.3, deg: 55 }), until: 12000 }); assert.equal(r.caught.length, 0); assert.ok(r.searches > 1); assert.ok(!r.modes.some((m) => m[0] === 'got'));
  assert.equal((await play({ frame: () => ({ fit: 0.3, deg: 33 }) })).caught.length, 1, 'a little more exact than the search');
});
test('FR-019: the picture a sure answer was found on is as good as a photo: when the hand cannot be followed, or never holds still, that one is kept', async () => {
  for (const [why, how] of [['lost', { frame: () => ({ fit: 0.8, deg: 30 }) }], ['another angle', { frame: () => ({ fit: 0.3, deg: 55 }) }], ['the follower fell over', { frame: () => null }], ['lost later', { frame: (n) => ({ fit: n < 3 ? 0.3 : 0.8, deg: 30 }) }], ['always blurred', { close: () => 0.45 }], ['swinging', { frame: (n) => ({ fit: 0.3, deg: n % 2 ? 30 : 33 }) }]]) {
    const r = await play({ ...how, search: (n) => (n < 1 ? { sure: false } : FOUND), until: 30000 });
    assert.equal(r.searches, 2, why); assert.equal(r.caught.length, 1, why); const began = r.caught[0].photo; assert.equal(began, 'photo at 1750', `${why}: as the search began`);
    assert.deepEqual(r.caught[0].state, { option: 0, gaps: [0], pose: FOUND.pose }, why); assert.ok(r.caught[0].at < 1750 + 1500 + 5000, `${why}: ${r.caught[0].at}`); assert.equal(r.open, 0, why);
  }
  const turn = { spin: 30, twist: 40, end: -1, place: { u: 0, v: 0, r: 0.2 } }; assert.deepEqual((await play({ search: () => ({ ...FOUND, turn }), frame: () => ({ fit: 0.8, deg: 30 }) })).caught[0].state.turn, turn);
});
test('FR-019: a full photo is large, so every one that is not kept is let go', async () => {
  for (const how of [{}, { search: (n) => (n < 3 ? { sure: false } : FOUND) }, { frame: () => ({ fit: 0.8, deg: 30 }) }, { close: (n) => (n < 2 ? 0.4 : 0.2) }]) { const r = await play(how); assert.deepEqual([...r.gone].sort(), r.taken.filter((x) => x !== r.caught[0].photo).sort()); }
  const left = await play({ stopAt: 700, until: 5000 }); assert.deepEqual(left.gone, left.taken);
});
test('FR-021: whether the edges are hollow goes along with what was found', async () => {
  const hollow = (x) => ({ ...x, hollow: true }), r = await play({ search: () => hollow(FOUND) }); assert.equal(r.steps[0].state.hollow, true); assert.equal(sureEnough({ ...FOUND, sure: false, cost: 0.2, lead: 0.2 }, 'skewb'), false);
});
test('FR-020, FR-021: lines of hollow edges fit less well, so there a little more is let through', async () => {
  const hollow = { ...turned(30), hollow: true }, how = { search: () => ({ ...FOUND, hollow: true }), past: () => ({ state: hollow, fit: 0.55 }) };
  const r = await play({ ...how, frame: () => ({ fit: 0.55, state: hollow }), close: () => 0.34 }); assert.equal(r.caught.length, 1); assert.notEqual(r.caught[0].photo, 'photo at 0', 'followed, and kept when still'); assert.ok(r.caught[0].at < 1500 + HOLD + 1100, `${r.caught[0].at}`);
  const plain = await play({ frame: () => ({ fit: 0.55, deg: 30 }) }); assert.equal(plain.caught[0].photo, 'photo at 0', 'not for the others: lost, so the photo that was searched');
});
test('FR-010: for an added photo, a puzzle that cannot be the one on the first photo is passed over', async () => {
  let n = 0; const r = await play({ fits: (found) => { assert.deepEqual(found.gaps, [0]); return ++n > 2; } }); assert.equal(r.searches, 3); assert.equal(r.caught.length, 1);
});
test('FR-021: a person holds still for less than a second', () => { assert.ok(HOLD >= 500 && HOLD <= 700); });
test('FR-020: lines that sit right on a white puzzle on a white table, or on a Pyraminx, fit only up to 0.48 and are not lost', async () => {
  const r = await play({ frame: () => ({ fit: 0.48, deg: 30 }), until: 12000 }); assert.equal(r.caught.length, 1); assert.equal(r.searches, 1);
  assert.equal((await play({ search: () => SOFT, frame: () => ({ fit: 0.56, deg: 30 }), until: 12000 })).caught.length, 0, 'beside the puzzle');
});
test('FR-021: a blurred picture is not kept, the next sharp one is; a grainy camera is not kept waiting for ever', async () => {
  const r = await play({ close: (n) => (n < 2 ? 0.4 : 0.2) }); assert.equal(r.closes, 3); assert.equal(r.caught.length, 1);
  const grain = await play({ close: () => 0.29 }); assert.equal(grain.caught.length, 1); assert.ok(grain.closes > 3);
  assert.equal((await play({ search: () => SOFT, close: () => 0.45, until: 15000 })).caught.length, 0);
});
test('FR-021: on a slow phone a second needs at least four pictures', async () => {
  const r = await play({ every: 700, search: () => SOFT }); assert.ok(r.held.length >= 4); assert.equal(r.caught.length, 1);
});
const says = (list, more = {}) => play({ search: (n) => (n < list.length ? list[n] : FOUND), ...more }).then((r) => r.modes.map((m) => m[0])), FAR = { ...FOUND, sure: false, cost: 0.5, lead: 0 }, NEAR = { ...FOUND, sure: false, cost: 0.27, lead: 0.02 };
test('FR-023: not clear in two searches is said, however long one takes, and the search goes on', async () => {
  for (const takes of [1500, 8000]) { const r = await play({ takes, search: (n) => (n < 3 ? FAR : FOUND) }), none = r.modes.find((m) => m[0] === 'none'); assert.ok(none[1] >= 2 * takes && none[1] < 2 * takes + 1000, `${none[1]}`); assert.deepEqual(r.modes.map((m) => m[0]), ['look', 'none', 'got']); assert.equal(r.caught.length, 1); }
  assert.deepEqual(await says([FAR]), ['look', 'got'], 'one search that is not clear is usual'); assert.deepEqual(await says([null, null]), ['look', 'none', 'got'], 'no answer is not clear either');
});
test('FR-023: lines that nearly fit: keep this view; but not for ever, and not for a puzzle with straight layers', async () => {
  assert.deepEqual(await says([NEAR]), ['look', 'near', 'got']); assert.deepEqual(await says([FAR, NEAR]), ['look', 'near', 'got']); assert.deepEqual(await says([FAR, FAR, NEAR]), ['look', 'none', 'near', 'got']);
  assert.deepEqual(await says([NEAR, NEAR, NEAR, NEAR]), ['look', 'near', 'none', 'got'], 'the same view again and again does not help'); assert.deepEqual(await says([NEAR, FAR, FAR]), ['look', 'near', 'look', 'none', 'got']);
  const like = (deg, cost, more) => ({ ...NEAR, cost, pose: { turns: [(deg * Math.PI) / 180, 0] }, ...more });
  assert.equal(nearly(like(30, 0.27), '333'), true); assert.equal(nearly(like(30, 0.31), '333'), false); assert.equal(nearly(null, '333'), false); assert.equal(nearly({ sure: false }, '333'), false);
  for (const deg of [0, 3, -5, 88, 91]) assert.equal(nearly(like(deg, 0.1), '333'), false, `${deg} is straight`);
  assert.equal(nearly(like(90, 0.2, { option: SLASH }), 'sq1'), true); assert.equal(nearly(like(178, 0.2, { option: SLASH }), 'sq1'), false); assert.equal(nearly(like(48, 0.28), 'skewb'), true);
});
test('FR-023, FR-010: an answer that cannot be meant is not worth keeping the view for', async () => {
  let n = 0; const r = await play({ fits: () => n++ >= 2 }); assert.deepEqual(r.modes.map((m) => m[0]), ['look', 'none', 'got']);
});
test('FR-026: a search that finds nothing says at once which way to move, when that is known', async () => {
  const r = await play({ search: (n) => (n < 2 ? FAR : FOUND), advise: () => 'left', needs: () => true });
  assert.deepEqual(r.modes.map((m) => m[0]), ['look', 'none', 'got'], 'already after the first search'); assert.deepEqual(r.ways.map((w) => w[0]), ['left', null]); assert.equal(r.ways[1][2], 'got', 'gone once it is caught');
  assert.deepEqual((await play({ search: (n) => (n < 2 ? FAR : FOUND), advise: () => null })).ways, []);
  assert.deepEqual((await play({ search: (n) => (n < 1 ? NEAR : FOUND), advise: () => 'left', needs: () => true })).ways, [], 'nearly there: the view is kept');
});
test('FR-026: found, but too small to be followed: the way to move is said then too, and not when it was only lost', async () => {
  const lost = { search: () => SOFT, frame: () => ({ fit: 0.6, deg: 30 }), past: () => ({ state: turned(30), fit: 0.6 }), until: 12000 };
  const r = await play({ ...lost, advise: (found) => { assert.equal(found, SOFT); return 'nearer'; } }); assert.equal(r.caught.length, 0); assert.equal(r.ways[0][0], 'nearer'); assert.equal(r.ways[0][2], 'none');
  const s = await play({ ...lost, advise: () => null }); assert.deepEqual(s.ways, []); assert.deepEqual(s.modes.map((m) => m[0]), ['look']);
  assert.deepEqual((await play({ ...lost, advise: () => 'nearer', needs: () => false })).ways, [], 'moved meanwhile');
});
test('FR-026: the advice ends when it was followed, also in the middle of a search, and is not given late', async () => {
  const r = await play({ search: (n) => (n < 1 ? FAR : FOUND), advise: () => 'nearer', needs: (way, seen) => { assert.equal(way, 'nearer'); return seen.at < 2500; }, takes: 3000 });
  assert.deepEqual(r.ways, [], 'moved while that search ran');
  const s = await play({ search: (n) => (n < 1 ? FAR : FOUND), advise: () => 'nearer', needs: (way, seen) => seen.at < 4000, takes: 3000 });
  assert.deepEqual(s.ways.map((w) => [w[0], w[2]]), [['nearer', 'none'], [null, 'look']]); assert.ok(s.ways[1][1] >= 4000 && s.ways[1][1] < 4900, `${s.ways[1][1]}`);
});
test('FR-023: what the camera says has its words, in both languages', () => {
  for (const s of [TEXT.th, TEXT.en]) for (const k of ['look', 'fill', 'near', 'which', 'none', 'help', 'got', 'hold']) assert.ok(s[`live.${k}`]?.trim(), k);
  assert.match(TEXT.th['live.look'], /ถือค้าง/); assert.match(TEXT.th['live.near'], /เกือบ.*ถือมุมนี้/); assert.match(TEXT.th['live.none'], /ขยับมุม/); assert.match(TEXT.th['live.help'], /ทุกชั้นตรง/); assert.match(TEXT.en['live.help'], /[Ss]traight/);
});
const LIKE = { ...FAR, cost: 0.4 }, FLAT = { ...FAR, cost: 0.12, pose: { turns: [0.02, 0] } }, words = (list, more) => play({ search: (n) => (n < list.length ? list[n] : FOUND), ...more }).then((r) => r.says.map((s) => s[0]));
test('FR-027: the label says what the camera sees: nothing yet, something, nearly a puzzle, almost there', async () => {
  assert.deepEqual(await words([FAR]), ['something', 'got']); assert.deepEqual(await words([FAR], { sees: () => false }), ['empty', 'got']);
  assert.deepEqual(await words([FAR, LIKE, NEAR]), ['something', 'like', 'near', 'got']);
  const r = await play({ search: (n) => [FAR, LIKE, NEAR][n] ?? FOUND }); assert.deepEqual(r.says.map((s) => s[2]), ['look', 'near', 'near', 'got'], 'the colours');
  assert.deepEqual(await words([LIKE, LIKE, LIKE]), ['something', 'like', 'none', 'got'], 'not for ever'); assert.deepEqual(await words([LIKE, LIKE, NEAR]), ['something', 'like', 'near', 'got'], 'getting closer is said');
  assert.deepEqual(await words([NEAR, NEAR, FAR, NEAR]), ['something', 'near', 'something', 'near', 'got'], 'after another view it can be near again');
  assert.deepEqual(await words([LIKE], { fits: (f) => f !== LIKE }), ['something', 'got'], 'it cannot be the one that is meant');
});
test('FR-027: a puzzle that comes into the circle, or leaves it, is said during the search, not after it', async () => {
  const come = await play({ search: (n) => (n < 1 ? FAR : FOUND), takes: 6000, sees: (p) => p.at > 3000 }); assert.deepEqual(come.says.slice(0, 2).map((s) => s[0]), ['empty', 'something']); assert.ok(come.says[1][1] > 3000 && come.says[1][1] < 4000, `${come.says[1][1]}`);
  const gone = await play({ search: (n) => (n < 1 ? FAR : FOUND), takes: 6000, sees: (p) => p.at < 3000 }); assert.deepEqual(gone.says.slice(0, 2).map((s) => s[0]), ['something', 'empty']); assert.ok(gone.says[1][1] < 4000);
  const near = await play({ search: (n) => (n < 1 ? NEAR : FOUND), sees: (p) => p.at < 1600 }); assert.deepEqual(near.says.map((s) => s[0]), ['something', 'near', 'got'], 'a white puzzle on a white table: the lines count, not the colours');
  assert.deepEqual(await words([FAR, FAR, FAR], { sees: () => false }), ['empty', 'got'], 'nothing to see is not the same as not clear');
  assert.deepEqual(await words([LIKE, FLAT, FLAT], { sees: () => false }), ['empty', 'got'], 'lines of a chequered cloth fit too, but it is the same all over');
});
test('FR-027: words stay long enough to be read, but what was caught or lost, and a way to move, is said at once', async () => {
  const r = await play({ search: () => FAR, takes: 9000, until: 9000, sees: (p) => Math.floor(p.at / 400) % 2 === 0 }), at = r.says.map((s) => s[1]);
  assert.ok(STAY >= 1200 && STAY <= 2000); assert.ok(at.length > 2); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= STAY, `${at}`);
  const quick = await play({ takes: 300, search: (n) => [LIKE, NEAR][n] ?? FOUND }); assert.equal(quick.says.at(-1)[0], 'got'); assert.ok(quick.says.at(-1)[1] < STAY + 200, 'caught: at once');
  const way = await play({ takes: 300, search: () => FAR, until: 1000, advise: () => 'left', needs: () => true }); assert.deepEqual(way.says.map((s) => s[0]), ['something', 'left']); assert.ok(way.says[1][1] <= 400);
  const stopped = await play({ takes: 300, search: () => LIKE, stopAt: 700, until: 5000 }); assert.equal(stopped.after, 0, 'words that wait are not said after leaving');
});
test('FR-027: no layer seen that is off: only when two of three searches read it as straight, in blue, and a way to move comes first', async () => {
  assert.deepEqual(await words([FLAT]), ['something', 'like', 'got'], 'once may be a mistake'); assert.deepEqual(await words([FLAT, FLAT]), ['something', 'like', 'flat', 'got']); assert.deepEqual(await words([FLAT, FAR, FLAT]), ['something', 'like', 'something', 'flat', 'got']);
  const r = await play({ search: (n) => (n < 2 ? FLAT : FOUND) }); assert.equal(r.says.find((s) => s[0] === 'flat')[2], 'look');
  assert.ok(!(await words([FLAT, FLAT], { advise: () => 'nearer', needs: () => true })).includes('flat'));
  const like = (deg, cost, more = {}) => ({ option: 0, gaps: [0], cost, pose: { turns: [(deg * Math.PI) / 180, 0] }, ...more });
  for (const deg of [0, 4, -5, 88, 180]) assert.equal(looksStraight(like(deg, 0.1), '333'), true, `${deg}`); assert.equal(looksStraight(like(12, 0.1), '333'), false); assert.equal(looksStraight(like(0, 0.3), '333'), false, 'lines not on the edges'); assert.equal(looksStraight(null, '333'), false);
});
test('FR-028: "try another view" goes away once the view is another one, and comes back only after two more searches', async () => {
  const at = 9000, r = await play({ search: () => FAR, takes: 4000, until: 30000, otherView: (a, b) => a.at < at && b.at >= at }), none = r.says.findIndex((s) => s[0] === 'none');
  assert.deepEqual(r.says.map((s) => s[0]), ['something', 'none', 'something', 'none']); assert.ok(r.says[none + 1][1] >= at && r.says[none + 1][1] < at + 1700, `${r.says[none + 1][1]}: soon, not after the search`);
  assert.ok(r.says[none + 2][1] - at > 5000); assert.equal(r.says[none + 1][2], 'look', 'no longer red');
  const flat = await play({ search: () => FLAT, takes: 4000, until: 12000, otherView: (a, b) => a.at < 10000 && b.at >= 10000 }); assert.deepEqual(flat.says.map((s) => s[0]), ['something', 'like', 'flat', 'something'], 'also "no layer seen that is off", which asks for another side');
  const near = await play({ search: (n) => (n < 1 ? NEAR : FOUND), takes: 4000, otherView: () => true }); assert.deepEqual(near.says.map((s) => s[0]), ['something', 'near', 'got'], '"keep this view" is about the lines and stays');
});
test('FR-028: only pictures of the same kind are compared: a full photo may come in other colours than the live picture', async () => {
  let asked = 0; const r = await play({ search: () => FAR, takes: 4000, until: 30000, otherView: (a, b) => { asked++; assert.ok(a && b && !a.still && !b.still); return false; } }); assert.ok(asked > 5); assert.deepEqual(r.says.map((s) => s[0]), ['something', 'none'], 'a hand that rests: it stays');
  assert.deepEqual((await play({ search: () => FAR, takes: 200, until: 5000, otherView: (a, b) => { assert.ok(a && b && !a.still && !b.still); return false; } })).says.at(-1)[0], 'none', 'also when a search is over before the next picture');
});
test('FR-028: an answer about a view that was left meanwhile does not say "try another view"', async () => {
  assert.deepEqual(await words([FAR, FAR, FAR, FAR], { otherView: () => true }), ['something', 'got']); assert.ok((await words([FAR, FAR, FAR])).includes('none'), 'a hand that rests is told');
  const r = await play({ search: () => FAR, takes: 4000, until: 20000, sees: (p) => p.at > 5000, otherView: (a, b) => a.at <= 5000 && b.at > 5000 }); assert.deepEqual(r.says.map((s) => s[0]), ['empty', 'something', 'none']);
  assert.ok(r.says[2][1] > 16000, `${r.says[2][1]}: the search that began on an empty table does not count, two more do`);
});
test('FR-027: a real straight Skewb fits worse than others, up to 0.3', () => {
  const like = (cost, deg = 0) => ({ option: 0, gaps: [0], cost, pose: { turns: [(deg * Math.PI) / 180, 0] } }); assert.equal(looksStraight(like(0.28), 'skewb'), true); assert.equal(looksStraight(like(0.31), 'skewb'), false); assert.equal(looksStraight(like(0.28, 17), 'skewb'), false); assert.equal(looksStraight(like(0.28), '333'), false);
});
test('FR-027: a picture that is not sharp enough to keep is said, and the outline goes on meanwhile', async () => {
  const r = await play({ search: () => SOFT, close: (n, now) => (now < 5000 ? 0.31 : 0.15), every: 200 }); assert.deepEqual(r.says.map((s) => s[0]), ['something', 'got', 'blurred']); assert.equal(r.says.at(-1)[2], 'got'); assert.equal(r.caught.length, 1);
  const sharp = await play({ search: () => SOFT, close: (n) => (n < 1 ? 0.31 : 0.15) }); assert.deepEqual(sharp.says.map((s) => s[0]), ['something', 'got'], 'one that is sharp right after it: nothing to say');
});
test('FR-027: every label has its words, never says that all layers are straight or what the result is', () => {
  for (const s of [TEXT.th, TEXT.en]) { for (const k of ['empty', 'aim', 'something', 'whole', 'like', 'tilt', 'flat', 'side', 'blurred', 'sharp']) assert.ok(s[`live.${k}`]?.trim(), k); assert.doesNotMatch(s['live.flat'], /ตรง|straight|\+2|OK/i); }
});
test('NFR-010: leaving the camera stops the search and the following, and nothing is shown after', async () => {
  for (const stopAt of [700, 1650, 1900, 2300]) { const r = await play({ stopAt, until: 30000 }); assert.equal(r.open, 0, `${stopAt}`); assert.equal(r.after, 0); assert.equal(r.caught.length, 0); assert.ok(r.now < 14000); }
});
test('a worker that falls over does not make the phone spin', async () => {
  const none = await play({ search: () => null, takes: 0, until: 20000 }); assert.ok(none.searches <= 25, `${none.searches}`);
  const line = await play({ search: () => SOFT, frame: () => null, until: 20000 }); assert.equal(line.caught.length, 0); assert.ok(line.searches <= 15);
});

test('FR-019: on a Square-1 the layers and the slash are looked for side by side, from another size every time', () => {
  const { pose } = M.newMarks('sq1'), aim = { at: { k: 1, v: 0.01 }, circle: { u: 0, v: 0.02, r: 0.3 } }, all = [0, 1, 2].map((n) => tasksFor({ puzzle: 'sq1', option: 0, pose }, n, aim));
  for (const list of all) { assert.deepEqual(list.map((x) => x.option), [0, SLASH]); for (const x of list) { assert.equal(x.puzzle, 'sq1'); assert.ok(x.start.f > 0); assert.equal(x.place.v, 0.02); } }
  assert.equal(all[0][1].place.r, 0.3, 'first as large as the circle, like in a photo taken by hand'); assert.equal(new Set(all.map((l) => l[1].place.r)).size, 3); for (const l of all) assert.ok(l[1].place.r > 0.2 && l[1].place.r < 0.4);
  assert.deepEqual(tasksFor({ puzzle: '333', option: 0, pose: M.newMarks('333').pose }, 0, aim).map((x) => [x.option, x.all]), [[0, false], [0, true]], 'other puzzles as before');
});
test('FR-019: a slash that is not sure is not taken: near 90 degrees another reading lies close by', () => {
  const read = { sure: false, option: SLASH, gaps: [0], pose: { turns: [1.67, 0] }, cost: 0.2, lead: 0.21 };
  assert.equal(sureEnough(read, 'sq1'), false); assert.equal(sureEnough({ ...read, sure: true }, 'sq1'), true); assert.equal(sureEnough({ ...read, option: 0, pose: { turns: [0.3, 0] } }, 'sq1'), true, 'a layer as before');
});
test('FR-024: how the outline of a slash lies comes along, to go on by hand', async () => {
  const turn = { spin: 30, twist: 40, end: -1, place: { u: 0, v: 0, r: 0.2 } }, r = await play({ search: () => ({ ...FOUND, turn }) });
  assert.deepEqual(r.caught[0].state.turn, { ...turn, twist: 31 }, 'twisted as on the picture that was kept');
  assert.ok(!('turn' in (await play({})).caught[0].state));
});
test('FR-024: which puzzles the camera catches by itself', () => {
  for (const id of ['222', '333', '444', '555', '666', '777', 'minx', 'pyram', 'fto', 'sq1']) assert.equal(canCatch(M.newMarks(id)), true, id);
  assert.equal(canCatch(M.newMarks('skewb')), true);
  assert.equal(canCatch(M.setOption(M.newMarks('sq1'), SLASH)), true, 'whichever side it was the last time');
  assert.equal(canCatch(M.newMarks('333', { kind: 'a', flip: false, wanted: [1], known: [0], told: [] })), true, 'an added photo too');
});
test('FR-022: nothing on the live camera is a number, an angle or a result', () => {
  for (const all of Object.values(TEXT)) { const list = Object.entries(all).filter(([k]) => k.startsWith('live.')); assert.ok(list.length >= 8); for (const [k, s] of list) assert.doesNotMatch(s, /\d|°|DNF|\{/, k); }
});
test('FR-023: a person is told that a puzzle with straight layers is not found', () => { assert.match(TEXT.th['live.help'], /ตรง/); assert.match(TEXT.en['live.help'], /[Ss]traight/); });

const fake = () => ({ sent: [], ended: 0, postMessage(m, move) { this.sent.push(m); this.moved = move; }, terminate() { this.ended++; } }), picture = () => ({ data: new Uint8ClampedArray(8), width: 2, height: 1 }), tick = () => new Promise((ok) => setImmediate(ok));
test('the follower keeps one worker for all pictures and waits until its code is there', async () => {
  const w = fake(), line = followInBackground({ make: () => w }), a = line.step(picture(), { puzzle: '333', state: 1 }); await tick();
  w.onmessage({ data: { loaded: true } }); await tick(); assert.equal(w.sent.length, 1); assert.equal(w.sent[0].task.follow, true); assert.equal(w.moved.length, 1);
  w.onmessage({ data: { fit: 0.2 } }); assert.deepEqual(await a, { fit: 0.2 });
  const b = line.step(picture(), {}); await tick(); w.onmessage({ data: { fit: 0.3 } }); assert.deepEqual(await b, { fit: 0.3 }); line.stop(); assert.equal(w.ended, 1);
});
test('the follower gives no answer instead of hanging: an error, no worker, too slow', async () => {
  const w = fake(), line = followInBackground({ make: () => w }), a = line.step(picture(), {}); w.onerror({ preventDefault() {} }); assert.equal(await a, null); assert.equal(await line.step(picture(), {}), null);
  assert.equal(await followInBackground({ make: () => { throw new Error('no'); } }).step(picture(), {}), null);
  const s = fake(); let ring; const slow = followInBackground({ make: () => s, later: (f) => { ring = f; return 1; }, cancel() {} }), c = slow.step(picture(), {}); ring(); assert.equal(await c, null); assert.equal(s.ended, 1);
});
