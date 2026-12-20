// 버전별 캐시: 새 배포 시 이전 캐시 삭제 (업데이트로 인한 고장 방지). 온라인 API는 캐시하지 않음.
const CACHE = 'tcr-v0.6.0';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/', '/index.html', '/manifest.webmanifest']))); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match('/index.html'))); return; }
  if (u.pathname.startsWith('/assets/')) e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { const cl = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, cl)); return res; })));
});
