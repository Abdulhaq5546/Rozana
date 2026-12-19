/* Keeps a copy of the app on the device so it opens without internet. Change the number after editing any file. */
const V = 'planner-2', FILES = ['./', 'index.html', 'store.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-180.png', 'font.woff2'];
addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())) });
addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('planner-') && x != V).map(x => caches.delete(x)))).then(() => clients.claim())) });
addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method != 'GET' || u.origin != location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return; e.respondWith(caches.open(V).then(c => c.match(e.request.mode == 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))) });
