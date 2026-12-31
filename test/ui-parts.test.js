import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT, dateText, firstLanguage, outcomesText, pairText, translate } from '../src/i18n.js';
import { guideAt, fitView, refitView, reachable, toPhoto, toScreen, zoomAt, pan, dragStep } from '../src/view.js';
import { colourName, colourDistance, median } from '../src/colour.js';
import { openCamera } from '../src/camera.js';
import { GUIDE } from '../src/guide.js';
import { newMarks, outline, progress } from '../src/marks.js';
import { PUZZLES, firstPuzzle } from '../src/puzzles.js';
import { fileFor } from '../serve.mjs';

test('FR-013: both languages have the same texts, none empty or left to fill in', () => {
  assert.deepEqual(Object.keys(TEXT.th).sort(), Object.keys(TEXT.en).sort());
  for (const [lang, all] of Object.entries(TEXT)) for (const [key, s] of Object.entries(all)) { assert.ok(s.trim(), `${lang} ${key}`); assert.doesNotMatch(s, /FILL IN/); }
  for (const [key, s] of Object.entries(TEXT.en)) assert.doesNotMatch(s, /[\u0e00-\u0e7f]/, key);
  const slots = (s) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(TEXT.th)) assert.deepEqual(slots(TEXT.th[key]), slots(TEXT.en[key]), key);
});
test('FR-012: the warning says all three things in both languages', () => {
  for (const s of [TEXT.th, TEXT.en]) { const w = `${s['start.warning']} ${s['start.detail']}`; assert.match(w, /WCA/); assert.match(w, /100%/); }
});
test('first language: the saved one, else the phone\'s, else English', () => {
  assert.equal(firstLanguage('en', ['th-TH']), 'en');
  assert.equal(firstLanguage(null, ['th-TH', 'en']), 'th');
  assert.equal(firstLanguage(null, ['en-US', 'th-TH']), 'en');
  assert.equal(firstLanguage(null, ['fr-FR', 'th-TH']), 'th');
  assert.equal(firstLanguage('xx', ['fr-FR']), 'en');
  assert.equal(firstLanguage(null, undefined), 'en');
});
test('translate fills in values and refuses unknown texts', () => {
  assert.match(translate('en', 'mark.left', { n: 3 }), /3/);
  assert.throws(() => translate('en', 'nope'), /nope/);
});
test('view: photo and screen positions convert both ways at any zoom', () => {
  let v = fitView({ w: 4284, h: 5712 }, { w: 390, h: 560 });
  v = pan(zoomAt(v, 100, 200, 3), 14, -9);
  const [x, y] = toPhoto(v, ...toScreen(v, 1234, 3210));
  assert.ok(Math.abs(x - 1234) < 1e-6 && Math.abs(y - 3210) < 1e-6);
});
test('view: zooming keeps the point under the fingers, and the photo cannot be lost', () => {
  const v = fitView({ w: 4284, h: 5712 }, { w: 390, h: 560 }), p = toPhoto(v, 200, 300);
  const [x, y] = toScreen(zoomAt(v, 200, 300, 2.5), ...p);
  assert.ok(Math.hypot(x - 200, y - 300) < 1e-6);
  const away = pan(v, 1e5, 1e5), [px, py] = toPhoto(away, 195, 280);
  assert.ok(px >= 0 && py >= 0 && px <= 4284 && py <= 5712);
  assert.ok(zoomAt(v, 0, 0, 1e9).scale <= 1.0001 * Math.max(1, v.scale * 4));
  assert.ok(zoomAt(v, 0, 0, 1e-9).scale >= v.min * 0.999);
});
test('FR-005: a slow finger moves a corner by less than 3 px of the photo per screen pixel', () => {
  const v = fitView({ w: 4284, h: 5712 }, { w: 390, h: 560 });
  const slow = dragStep(v, 1, 0, 100), fast = dragStep(v, 40, 0, 16);
  assert.ok(slow[0] > 0 && slow[0] <= 3, `${slow[0]}`);
  assert.ok(Math.abs(fast[0] - 40 / v.scale) < 1e-6);
});
test('colour names for clear colours, and none when in doubt', () => {
  const want = { red: [190, 30, 35], orange: [235, 90, 25], yellow: [215, 210, 30], green: [20, 135, 40], blue: [10, 60, 130], white: [235, 235, 232] };
  for (const [name, rgb] of Object.entries(want)) assert.equal(colourName(rgb), name);
  assert.equal(colourName([120, 118, 122]), null);
});
test('colour distance: shade matters less than hue; median ignores a glare spot', () => {
  assert.ok(colourDistance([20, 135, 40], [12, 80, 25]) < colourDistance([20, 135, 40], [10, 60, 130]));
  assert.deepEqual(median([[10, 10, 10], [12, 11, 10], [255, 255, 255]]), [12, 11, 10]);
});
test('FR-002: every way the camera can fail has its own answer', async () => {
  const fail = (name) => ({ getUserMedia: async () => { throw Object.assign(new Error(name), { name }); } });
  assert.deepEqual(await openCamera(undefined), { ok: false, reason: 'unsupported' });
  assert.deepEqual(await openCamera(fail('NotAllowedError')), { ok: false, reason: 'denied' });
  assert.deepEqual(await openCamera(fail('NotFoundError')), { ok: false, reason: 'missing' });
  assert.deepEqual(await openCamera(fail('NotReadableError')), { ok: false, reason: 'busy' });
  let asked; const stream = {}; const r = await openCamera({ getUserMedia: async (c) => { asked = c; return stream; } });
  assert.equal(r.stream, stream); assert.equal(asked.audio, false); assert.equal(asked.video.facingMode.ideal, 'environment');
});
test('the test server only gives out the app, never photos or logs', () => {
  assert.match(fileFor('/'), /src\/index\.html$/);
  assert.match(fileFor('/marks.js?x=1'), /src\/marks\.js$/);
  for (const bad of ['/../PROJECT_LOG.md', '/%2e%2e/test-photos/IMG_7764.HEIC', '/..%2fpackage.json', '/%', '/ui/../../package.json']) assert.equal(fileFor(bad), null, bad);
});
test('view: a stage of another size stays filled, at the same zoom and around the same spot', () => {
  const photo = { w: 4284, h: 5712 }, small = { w: 390, h: 460 }, tall = { w: 390, h: 600 };
  assert.deepEqual(refitView(fitView(photo, small), tall), fitView(photo, tall));
  const v = zoomAt(fitView(photo, small), 195, 230, 2), w = refitView(v, tall);
  assert.ok(Math.abs(w.scale / fitView(photo, tall).scale - 2) < 1e-9);
  const [a, b] = [toPhoto(v, 195, 230), toPhoto(w, 195, 300)];
  assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6);
});
test('a corner outside the screen waits at the edge, but not while zoomed in', () => {
  const v = fitView({ w: 4284, h: 5712 }, { w: 390, h: 560 });
  assert.deepEqual(reachable(v, 439, 211), [368, 211]);
  assert.deepEqual(reachable(v, 100, -5), [100, 22]);
  assert.deepEqual(reachable(v, 100, 200), [100, 200]);
  assert.deepEqual(reachable(zoomAt(v, 0, 0, 2), 439, 211), [439, 211]);
});
test('TC-18: the short warning on results says whose app it is not, that it can be wrong and who decides', () => {
  assert.match(TEXT.th['result.note'], /ไม่ใช่แอปของ WCA.*ผิดได้.*กรรมการ/); assert.match(TEXT.en['result.note'], /Not a WCA app.*wrong.*judge/);
});
test('pairs of layers read naturally, by name or by number', () => {
  const names = ['top', 'middle', 'bottom'];
  assert.equal(pairText('en', 0, names), 'Top and middle layers'); assert.equal(pairText('en', 1, names), 'Middle and bottom layers');
  assert.equal(pairText('th', 0, names), 'ชั้นบน กับ ชั้นกลาง');
  assert.equal(pairText('en', 3, null), 'Layers 4 and 5'); assert.equal(pairText('th', 3, null), 'ชั้น 4 กับ 5');
});
test('possible results are listed as a person would say them', () => {
  assert.equal(outcomesText('en', ['ok', 'plus2', 'dnf']), 'no penalty, +2 or DNF'); assert.equal(outcomesText('en', ['plus2', 'dnf']), '+2 or DNF');
  assert.equal(outcomesText('th', ['ok', 'plus2']), 'ไม่มีโทษ หรือ +2');
});
test('the date of the Regulations is written with the year used by the WCA', () => {
  assert.equal(dateText('en', '2027-01-02'), '2 January 2027'); assert.equal(dateText('th', '2027-01-02'), '2 ม.ค. 2027');
});

test('FR-003: the outline on the camera is inside the clear part of the picture, for every puzzle and screen', () => {
  for (const id of Object.keys(PUZZLES)) for (const [w, h] of [[390, 520], [390, 440], [320, 300], [520, 390], [390, 180]]) {
    const at = guideAt(w, h, 26), all = outline(newMarks(id)).flatMap((f) => f.points.map(at)), xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
    assert.ok(Math.min(...xs) >= 8 && Math.max(...xs) <= w - 8, `${id} ${w}x${h} across ${Math.min(...xs)} ${Math.max(...xs)}`);
    assert.ok(Math.min(...ys) >= 26 && Math.max(...ys) <= h - 26, `${id} ${w}x${h} down ${Math.min(...ys)} ${Math.max(...ys)}`);
    assert.ok(Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) > 0.6 * Math.min(w, h - 52), `${id} ${w}x${h} too small`);
  }
});

test('FR-001: the app starts with the puzzle that was measured last, or 3x3', () => {
  for (const id of Object.keys(PUZZLES)) assert.equal(firstPuzzle(id), id);
  for (const x of [null, undefined, '', 'clock', 'toString']) assert.equal(firstPuzzle(x), '333');
});
test('FR-005: the app does not promise that 3 points on each part are enough when it asks for more', () => {
  const m = newMarks('333'), need = progress(m).left / progress(m).blocks.length;
  assert.equal(need, 4);
  for (const s of [TEXT.th['mark.tip'], TEXT.en['mark.tip']]) { assert.match(s, /4/); assert.doesNotMatch(s, /3/); }
  for (const lang of ['th', 'en']) { const s = GUIDE[lang].place.list.join(' '); assert.match(s, /4/); assert.doesNotMatch(s, /3 (จุด|on each)/); }
});
