// Keeps the whole app on the phone, so that it opens with no connection. Photos never pass through here.
// VERSION and FILES are filled in by `npm run stamp`: run it after every change in src/.
// The phone notices a changed VERSION on a visit, saves the new files, and shows them the next time the app opens.
const VERSION = 'be6dcee29024';
const FILES = ['app.js', 'back.js', 'camera.js', 'colour.js', 'compare.js', 'dial.js', 'edges.js', 'events.js', 'find-worker.js', 'find.js', 'finder.js', 'fit.js', 'fonts/k2d-latin-500.woff2', 'fonts/k2d-latin-600.woff2', 'fonts/k2d-latin-700.woff2', 'fonts/k2d-latin-800.woff2', 'fonts/k2d-thai-500.woff2', 'fonts/k2d-thai-600.woff2', 'fonts/k2d-thai-700.woff2', 'fonts/k2d-thai-800.woff2', 'guide.js', 'guide/aim.webp', 'guide/colour.webp', 'guide/dial.webp', 'guide/pick.webp', 'guide/points.webp', 'hint.js', 'i18n.js', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/tab-16.png', 'icons/tab-32.png', './', 'labels.js', 'live.js', 'manifest.webmanifest', 'marks.js', 'pose.js', 'pull.js', 'puzzles.js', 'renew.js', 'result.js', 'rules.js', 'second.js', 'sketch.js', 'slip.js', 'solve.js', 'solved.js', 'start-picture.js', 'style.css', 'theme.js', 'track.js', 'vec.js', 'verdict.js', 'version.js', 'view.js', 'way.js'];
// Other apps under the same address share this storage: touch only names that start with PRE.
const PRE = 'is-this-plus2-', NAME = PRE + VERSION;
const HOME = new URL('./', self.location).href;
const KEEP = new Set(FILES.map((f) => new URL(f, HOME).href));

/** A whole version or none: one missing file, or a sign-in page of the Wi-Fi, and the old version stays. */
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const got = await Promise.all([...KEEP].map(async (url) => {
    const r = await fetch(url, { cache: 'reload' });
    if (!r.ok || r.redirected) throw new Error(`Not saved: ${url}`);
    // read it to the end here: the browser keeps few connections open, and an unread file holds one
    return [url, new Response(await r.blob(), { headers: { 'Content-Type': r.headers.get('Content-Type') ?? '' } })];
  }));
  const cache = await caches.open(NAME);
  await Promise.all(got.map(([url, r]) => cache.put(url, r)));
  await self.skipWaiting(); // safe: an open page has already loaded all of its code
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PRE) && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const path = e.request.url.split(/[?#]/)[0], url = path === `${HOME}index.html` ? HOME : path;
  if (e.request.method !== 'GET' || !KEEP.has(url)) return;
  e.respondWith((async () => (await (await caches.open(NAME)).match(url)) ?? fetch(e.request))());
});
