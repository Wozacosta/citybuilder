// City Builder service worker: plays offline once visited.
// The page is network-first (updates show up at once), the atlas pages are cache-first (their names carry a content hash).
// Bump VERSION when the list of core files changes.
const VERSION = 'citybuilder-v1';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'assets/icon.svg', 'assets/icon-192.png', 'assets/icon-512.png'];
const ATLAS = 'citybuilder-atlas';   // kept across versions: a page that did not change is never fetched twice
const atlasIn = html => [...new Set(html.match(/assets\/atlas\/[\w.-]+\.(?:webp|png|jpe?g)/g) || [])];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(CORE);
    try {   // fetch the atlas pages the page names now, so a first visit is enough to play offline at every zoom
      const html = await (await c.match('index.html')).text(), a = await caches.open(ATLAS);
      await Promise.all(atlasIn(html).map(async u => { if (!(await a.match(u))) await a.add(u).catch(() => {}); }));
    } catch (err) {}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION && k !== ATLAS) await caches.delete(k);
    try {   // drop atlas pages the current page no longer uses
      const html = await (await caches.match('index.html')).text(), keep = new Set(atlasIn(html).map(u => new URL(u, self.registration.scope).href)), a = await caches.open(ATLAS);
      for (const r of await a.keys()) if (!keep.has(r.url)) await a.delete(r);
    } catch (err) {}
    await self.clients.claim();
  })());
});

const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/assets/atlas/')) {   // cache-first
    e.respondWith(caches.open(ATLAS).then(a => a.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) a.put(r, res.clone()); return res; }))));
    return;
  }
  const page = r.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname);
  e.respondWith((async () => {   // network-first, the cached copy when offline
    const c = await caches.open(VERSION), key = page ? 'index.html' : u.origin + u.pathname;
    try {
      const res = await timeout(fetch(r), page ? 5000 : 8000);
      if (res.ok && (page || CORE.some(f => u.pathname.endsWith(f.replace('./', ''))))) c.put(key, res.clone());
      return res;
    } catch (err) {
      return (await c.match(key, { ignoreSearch: true })) || (await caches.match(r, { ignoreSearch: true })) || Response.error();
    }
  })());
});
