// Yunnan Era offline cache. VERSION is rewritten by /Users/roin/Trip/sync.py on every update.
const VERSION = '9900ee688ef3';
const CACHE = 'yunnan-era-' + VERSION;
const FILES = ['./', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('yunnan-era-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Page: try the network for at most 3 s (to pick up updates), otherwise use the saved copy.
// Everything else: saved copy first. "?fresh=" requests (the page's new-version check) always go to the network.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.searchParams.has('fresh')) return;
  if (req.mode === 'navigate') {
    e.respondWith(pageFromNetworkOrCache(e));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req)));
});

async function pageFromNetworkOrCache(e) {
  const cache = await caches.open(CACHE);
  const saved = () => cache.match('./').then((r) => r || caches.match('./', { ignoreSearch: true }));
  // Keep downloading even if it is slower than 3 s, so the next open gets the new copy.
  const fresh = fetch('./', { cache: 'no-cache' }).then((r) => {
    if (r && r.ok && !r.redirected) return cache.put('./', r.clone()).then(() => r);
    return r;
  });
  e.waitUntil(fresh.catch(() => {}));
  try {
    const net = await Promise.race([
      fresh,
      new Promise((_, no) => setTimeout(() => no(new Error('slow')), 3000)),
    ]);
    if (net && net.ok && !net.redirected) return net;
  } catch (err) { /* offline or slow: fall through */ }
  const r = await saved();
  return r || new Response('<h1>ยังไม่ได้โหลดเก็บไว้ เปิดตอนมีเน็ตก่อน 1 ครั้งนะ</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
