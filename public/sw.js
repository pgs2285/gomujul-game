// 인터넷이 끊겨도 마지막으로 받은 게임이 열리게 한다 (Microsoft Store 웹앱용)
const NAME = 'gomujul-1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(['./', './manifest.webmanifest']))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gomujul-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(NAME).then(x => x.put(e.request, c))); } return r; }).catch(() => caches.match(e.request).then(r => r || Response.error())));
});
