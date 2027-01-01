import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { GUIDE, LIMIT_ROWS, PAGES, TOPICS, guideScreen, topicPage, turnPage } from '../src/guide.js';
import { TEXT, translate } from '../src/i18n.js';
import { RULES, limitFor } from '../src/rules.js';
import { RELEASE } from '../src/version.js';
import { fileFor } from '../serve.mjs';

const LANGS = ['th', 'en'], every = (lang) => ['list', ...PAGES.keys()].map((at) => guideScreen(at, lang));
const words = (x) => (typeof x === 'string' ? [x] : Object.values(x).flatMap(words));

test('FR-015: both languages have the same guide, none of it empty or left to fill in', () => {
  const shape = (x) => (typeof x === 'string' ? (x.match(/\[[\w.]+\]/g) ?? []).sort() : Array.isArray(x) ? x.map(shape) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)])));
  assert.deepEqual(shape(GUIDE.th), shape(GUIDE.en));
  for (const lang of LANGS) { assert.deepEqual(Object.keys(GUIDE[lang]), TOPICS); for (const s of words(GUIDE[lang])) { assert.ok(s.trim()); assert.doesNotMatch(s, /FILL IN/); } }
  for (const s of words(GUIDE.en)) assert.doesNotMatch(s, /[\u0e00-\u0e7f]/, s);
});
test('FR-015: buttons are named in the guide by the words that are on them', () => {
  for (const lang of LANGS) {
    for (const s of words(GUIDE[lang])) for (const [, key] of s.matchAll(/\[([\w.]+)\]/g)) assert.ok(key in TEXT[lang], key);
    for (const html of every(lang)) assert.doesNotMatch(html, /\[|\]|undefined|\{\w+\}/);
    assert.ok(guideScreen(topicPage('place'), lang).includes(`<b>${translate(lang, 'layer.next')}</b>`));
  }
});
test('FR-015: the limits in the guide are the ones the app measures with, for every puzzle', () => {
  const shown = LIMIT_ROWS.flatMap(([ids, kind]) => ids.map((id) => `${id} ${kind ?? ''}`.trim()));
  const all = Object.entries(RULES.limits).flatMap(([id, r]) => ('limit' in r ? [id] : Object.keys(r).map((k) => `${id} ${k}`)));
  assert.deepEqual(shown.sort(), all.sort());
  for (const [ids, kind] of LIMIT_ROWS) for (const id of ids) assert.deepEqual(limitFor(id, kind), limitFor(ids[0], kind));
  for (const lang of LANGS) {
    const html = guideScreen(topicPage('limits'), lang);
    assert.deepEqual([...html.matchAll(/<b>(\d+)°<\/b>.*?<small>(\w+)<\/small>/g)].map((m) => `${m[1]} ${m[2]}`), LIMIT_ROWS.map(([ids, kind]) => { const { limit, rule } = limitFor(ids[0], kind); return `${limit} ${rule}`; }));
    assert.match(html, /2027/); assert.match(html, lang === 'th' ? /เทียบกับฉบับที่ประกาศแล้ว/ : /compared with the published version/);
  }
});
test('the limits are of the published Regulations: no page still says they come from a draft', () => {
  const pages = ['README.md', 'docs/guide-th.md', 'docs/guide-en.md', 'src/guide.js', 'src/i18n.js'];
  for (const p of pages) assert.doesNotMatch(readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), /draft|ฉบับร่าง|not yet (been )?compared|ยังไม่ได้เทียบ/i, p);
});
test('the guides on GitHub have the same limits as the app', () => {
  for (const lang of LANGS) {
    const rows = [...readFileSync(new URL(`../docs/guide-${lang}.md`, import.meta.url), 'utf8').matchAll(/\| (\d+)° \| (10f\d) \|/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.deepEqual(rows, LIMIT_ROWS.map(([ids, kind]) => { const { limit, rule } = limitFor(ids[0], kind); return `${limit} ${rule}`; }));
  }
});
test('FR-015: the guide explains every result the app can give', () => {
  for (const lang of LANGS) {
    const html = guideScreen(topicPage('result'), lang);
    for (const k of Object.keys(TEXT[lang]).filter((x) => /^result\.(ok|plus2|dnf|unsure|unseen|other)$/.test(x))) assert.ok(html.includes(`<b>${TEXT[lang][k]}</b>`), k);
  }
});
test('FR-030: what puts the colours right looks like a button, not like underlined words', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8'), app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
  const [, looks] = app.match(/<button class="([\w -]+)" data-do="moves"/), rule = css.match(/\.rows \.left \.fix \{([^}]*)\}/)?.[1] ?? '';
  assert.equal(looks, 'fix'); assert.match(rule, /border: 2px solid var\(--fg\)/); assert.match(rule, /border-radius/); assert.doesNotMatch(rule, /underline/);
});
test('the rows of the result page do not take their looks from a button elsewhere in the app', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8'), looks = new Set([...guideScreen(topicPage('result'), 'en').matchAll(/<li class="([\w-]+)"/g)].map((m) => m[1]));
  assert.ok(looks.size > 2); for (const c of looks) assert.doesNotMatch(css, new RegExp(`(^|[},]\\s*)\\.${c}\\b`, 'm'), c);
});
test('FR-015: from the list to any topic, on to the next, and back', () => {
  assert.deepEqual(TOPICS.map((t) => PAGES[topicPage(t)].topic), TOPICS);
  assert.equal(PAGES.filter((p) => p.topic === 'steps').length, 5);
  assert.equal(turnPage(0, -1), 'list');
  assert.equal(turnPage(topicPage('steps'), 1), 1);
  assert.equal(turnPage(4, 1), topicPage('result'));
  assert.equal(turnPage(PAGES.length - 1, 1), 'start');
});
test('FR-015: every page has one heading, a way on and a way back to the list', () => {
  for (const lang of LANGS) {
    const list = guideScreen('list', lang);
    assert.deepEqual([...list.matchAll(/data-do="topic" data-at="(\d+)"/g)].map((m) => +m[1]), TOPICS.map(topicPage)); assert.match(list, /data-do="home"/);
    for (const html of every(lang)) assert.equal([...html.matchAll(/<h1 tabindex="-1"/g)].length, 1);
    for (const at of PAGES.keys()) { const html = guideScreen(at, lang); assert.match(html, /data-do="topics"/); assert.match(html, at === PAGES.length - 1 ? /data-do="home"/ : /data-do="turnpage" data-by="1"/); }
  }
});
test('FR-015: the pictures are in the app, small, and say nothing about where they were taken', () => {
  const dir = new URL('../src/guide/', import.meta.url), used = [...new Set(LANGS.flatMap(every).flatMap((h) => [...h.matchAll(/src="guide\/([^"]+)"/g)].map((m) => m[1])))].sort();
  assert.equal(used.length, 5); assert.ok(existsSync(dir), 'src/guide/');
  assert.deepEqual(readdirSync(dir).filter((f) => !f.startsWith('.')).sort(), used);
  let size = 0;
  for (const f of used) { const b = readFileSync(new URL(f, dir)); size += b.length; assert.equal(b.toString('latin1', 8, 12), 'WEBP', f); for (const tag of ['EXIF', 'XMP ', 'GPS']) assert.equal(b.indexOf(tag), -1, `${f} ${tag}`); }
  assert.ok(size < 250_000, `${size}`);
});
test('the start screen can show a version that people can read out', () => {
  assert.match(RELEASE, /^\d+\.\d+$/);
  for (const lang of LANGS) assert.ok(translate(lang, 'start.version', { n: RELEASE }).endsWith(RELEASE));
});
test('the server on the computer sends the guide pictures as pictures', async () => {
  assert.match(readFileSync(new URL('../serve.mjs', import.meta.url), 'utf8'), /'\.webp': 'image\/webp'/); assert.ok(fileFor);
});

test('FR-015: opened while measuring, the guide leads back to the measurement and not to the start', () => {
  for (const lang of LANGS) for (const at of ['list', ...PAGES.keys()]) {
    const html = guideScreen(at, lang, '', { measuring: true });
    assert.doesNotMatch(html, /data-do="home"/); assert.ok(!html.includes(translate(lang, 'guide.home')), `${at}`);
    if (at === 'list' || PAGES[at].topic !== 'steps' || PAGES[at].step === 4) assert.ok(html.includes(`data-do="leave">${translate(lang, 'guide.return')}`), `${at}`);
    assert.equal([...html.matchAll(/class="main"/g)].length, at === 'list' ? 0 : 1);
  }
});
test('FR-019, FR-023: the guide says that the camera catches the puzzle, what to do when it does not, and which ones it leaves to a person', () => {
  for (const lang of LANGS) {
    const aim = guideScreen(1, lang), trouble = guideScreen(topicPage('trouble'), lang), turn = guideScreen(topicPage('turn'), lang);
    assert.ok(aim.includes(`<b>${translate(lang, 'live.self')}</b>`)); assert.match(aim, lang === 'th' ? /วง/ : /circle/); assert.doesNotMatch(aim, lang === 'th' ? /เส้นร่าง|ลูกศร/ : /outline|arrow/);
    assert.ok(trouble.includes(translate(lang, 'live.none')), 'the words on the camera'); assert.ok(trouble.includes(`<b>${translate(lang, 'live.self')}</b>`)); assert.match(trouble, lang === 'th' ? /ทุกชั้นตรง/ : /straight/);
    assert.ok(!turn.includes(`<b>${translate(lang, 'shoot.take')}</b>`), 'a Skewb is caught too');
    assert.ok(turn.includes(`<b>${translate(lang, 'live.self')}</b>`), 'a Square-1 off both ways is for a person'); assert.ok(turn.includes(`<b>${translate(lang, 'layer.title')}</b>`), 'the slash is chosen after the photo');
    assert.doesNotMatch(turn, lang === 'th' ? /ที่หน้ากล้อง/ : /On the camera/, 'no arrows on the camera');
  }
});
