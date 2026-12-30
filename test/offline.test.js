import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { TEXT } from '../src/i18n.js';

const at = (p) => new URL(`../src/${p}`, import.meta.url), read = (p) => readFileSync(at(p), 'utf8');
const all = () => readdirSync(at(''), { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && !f.name.startsWith('.')).map((f) => `${f.parentPath}/${f.name}`.split('/src/')[1].replace(/^\/+/, ''));

test('NFR-004: nothing in the app is loaded from another site', () => {
  for (const f of all().filter((n) => /\.(html|css|js|webmanifest)$/.test(n))) assert.doesNotMatch(read(f).replaceAll('http://www.w3.org/', '').replace(/^\s*\/\/.*$/gm, ''), /https?:\/\//, f);
});

test('NFR-004: the app has its own font, with every character and weight that it uses', () => {
  const css = read('style.css'), faces = [...css.matchAll(/@font-face \{(.*?)\}/gs)].map(([, s]) => ({
    weight: s.match(/font-weight: (\d+)/)[1], file: s.match(/url\(([^)]+)\)/)[1],
    ranges: s.match(/unicode-range: ([^;]+)/)[1].split(', ').map((r) => r.slice(2).split('-').map((x) => parseInt(x, 16))) }));
  for (const f of faces) assert.equal(readFileSync(at(f.file)).subarray(0, 4).toString(), 'wOF2', f.file);
  const used = new Set([...css.replace(/@font-face \{.*?\}/gs, '').matchAll(/font-weight: (\d+)/g)].map((m) => m[1]));
  for (const w of used) for (const c of new Set(Object.values(TEXT).flatMap((x) => Object.values(x)).join('') + '°±0123456789+?')) {
    const n = c.codePointAt(0);
    assert.ok(faces.some((f) => f.weight === w && f.ranges.some(([a, b = a]) => n >= a && n <= b)), `${w} ${c} U+${n.toString(16)}`);
  }
  assert.match(read('fonts/OFL.txt'), /K2D Project Authors/); // the licence goes with the font
});

test('NFR-004: the app can be put on the home screen', () => {
  const html = read('index.html'), m = JSON.parse(read(html.match(/rel="manifest" href="([^"]+)"/)[1]));
  assert.equal(m.name, 'is this puzzle +2?'); assert.equal(m.start_url, './'); assert.equal(m.scope, './'); assert.equal(m.display, 'standalone');
  const size = (f) => { const b = readFileSync(at(f)); assert.equal(b.toString('latin1', 1, 4), 'PNG'); return `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`; };
  for (const i of m.icons) assert.equal(size(i.src), i.sizes, i.src);
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === s), s);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  assert.equal(size(html.match(/rel="apple-touch-icon" href="([^"]+)"/)[1]), '180x180');
});

test('what the app remembers has its own name: other apps under the same github.io address share the storage', () => {
  const names = all().filter((f) => f.endsWith('.js')).flatMap((f) => [...read(f).matchAll(/localStorage\.\w+\('([^']+)'/g)].map((m) => m[1]));
  assert.ok(names.length); for (const n of names) assert.match(n, /^is-this-plus2-/);
});
test('NFR-004: the list of saved files and the version belong to the files as they are now (else: npm run stamp)', async () => {
  const { stamped } = await import('../stamp.mjs');
  assert.equal(read('sw.js'), stamped());
  const files = JSON.parse(read('sw.js').match(/FILES = (\[.*?\]);/s)[1].replaceAll("'", '"'));
  assert.deepEqual(files.sort(), all().filter((f) => !['sw.js', 'fonts/OFL.txt'].includes(f)).map((f) => (f === 'index.html' ? './' : f)).sort());
});

// ------------------------------------------------------------ the service worker, run with a pretend browser
const HOME = 'https://example.test/app/';
function browser({ online = () => new Response('net'), stores = {} } = {}) {
  const saved = new Map(Object.entries(stores).map(([k, v]) => [k, new Map(Object.entries(v))])), on = {}, asked = [];
  const caches = {
    async open(name) { if (!saved.has(name)) saved.set(name, new Map()); const m = saved.get(name); return { put: async (k, r) => void m.set(String(k.url ?? k), r), match: async (k) => m.get(String(k.url ?? k))?.clone() }; },
    keys: async () => [...saved.keys()], delete: async (k) => saved.delete(k), has: async (k) => saved.has(k),
  };
  const fetch = async (r, options) => { const url = String(r.url ?? r); asked.push({ url, ...options }); return online(url); };
  const self = { location: new URL('sw.js', HOME), addEventListener: (k, f) => { on[k] = f; }, skipWaiting: async () => { self.skipped = true; }, clients: { claim: async () => {} } };
  vm.runInNewContext(read('sw.js'), { self, caches, fetch, URL, Response, Set, Promise, Error });
  const wait = async (k) => { let p; on[k]({ waitUntil: (x) => { p = x; } }); await p; };
  const get = async (path, { method = 'GET' } = {}) => { let p = null; on.fetch({ request: { url: new URL(path, HOME).href, method }, respondWith: (x) => { p = x; } }); return p && (await p).text(); };
  return { saved, asked, self, get, install: () => wait('install'), activate: () => wait('activate') };
}
const page = (url) => new Response(`file ${url.slice(HOME.length)}`);
const down = () => { throw new TypeError('no connection'); };

test('NFR-004: after one visit every file comes from the phone, without asking the net', async () => {
  let online = page; const b = browser({ online: (u) => online(u) });
  await b.install(); await b.activate();
  assert.ok(b.asked.every((a) => a.cache === 'reload')); // never an old copy from the browser's own cache
  online = down; b.asked.length = 0;
  assert.equal(await b.get('./'), 'file '); assert.equal(await b.get('index.html'), 'file '); assert.equal(await b.get('./?from=poster'), 'file ');
  for (const f of all().filter((n) => !['sw.js', 'fonts/OFL.txt', 'index.html'].includes(n))) assert.equal(await b.get(f), `file ${f}`);
  assert.equal(b.asked.length, 0);
});
test('NFR-004: saving works when the browser keeps only 6 connections open', { timeout: 3000 }, async () => {
  // a connection is free again only after its file has been read to the end
  let open = 0; const queue = [], next = () => { while (open < 6 && queue.length) { open++; queue.shift()(); } };
  const b = browser({ online: async (u) => {
    await new Promise((go) => { queue.push(go); next(); });
    return new Response(new ReadableStream({ pull(c) { c.enqueue(new TextEncoder().encode(`file ${u.slice(HOME.length)}`)); c.close(); open--; next(); } }, { highWaterMark: 0 }));
  } });
  const late = new Promise((_, no) => { setTimeout(no, 1000, new Error('stuck')); });
  await Promise.race([b.install(), late]);
  assert.equal(await b.get('style.css'), 'file style.css');
});
test('NFR-004: an update that does not arrive whole leaves the saved version alone', async () => {
  for (const bad of [down, () => new Response('gone', { status: 404 }), () => Object.defineProperty(new Response('sign in to the Wi-Fi'), 'redirected', { value: true })]) {
    const b = browser({ online: (u) => (u.endsWith('solve.js') ? bad() : page(u)), stores: { 'is-this-plus2-old': { [HOME]: new Response('old') } } });
    await assert.rejects(b.install());
    assert.ok(!b.self.skipped); assert.deepEqual([...b.saved.keys()], ['is-this-plus2-old']);
  }
});
test('NFR-004: a new version replaces the old one and touches no other site\'s files', async () => {
  const b = browser({ online: page, stores: { 'is-this-plus2-old': {}, 'wca-incident-log-1': {} } });
  await b.install(); assert.ok(b.self.skipped); await b.activate();
  const left = [...b.saved.keys()]; assert.equal(left.length, 2); assert.ok(left.includes('wca-incident-log-1')); assert.ok(!left.includes('is-this-plus2-old'));
});
test('NFR-004: other requests are left to the browser, and a file that got lost is fetched', async () => {
  const b = browser({ online: page });
  await b.install(); await b.activate();
  assert.equal(await b.get('./', { method: 'POST' }), null); assert.equal(await b.get('other.js'), null); assert.equal(await b.get('https://other.test/app.js'), null);
  for (const m of b.saved.values()) m.clear();
  assert.equal(await b.get('app.js'), 'file app.js');
});
