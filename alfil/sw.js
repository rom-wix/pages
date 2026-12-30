/* Offline copy of the app. Shows the saved copy at once and refreshes it in the background. */
const NAME = 'alfil-3';
const FILES = ['./', 'index.html', 'css/tokens.css', 'css/app.css', 'js/engine.js', 'js/worker.js', 'js/words.js', 'js/he.js', 'js/coach.js', 'js/book.js', 'js/lessons.js', 'js/art.js', 'js/board.js', 'js/store.js', 'js/app.js', 'icon.svg', 'icon-512.png', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('alfil-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(NAME).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { net.catch(() => {}); return hit; }
    return net;
  }));
});
