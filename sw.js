/* V-Taper Log — service worker
 *
 * กลยุทธ์:
 *  - index.html + program.json  → network-first  (มีเน็ต = ได้ของใหม่เสมอ, ไม่มีเน็ต = ใช้ของที่ cache ไว้)
 *  - ไอคอน/manifest             → cache-first    (ไม่ค่อยเปลี่ยน โหลดไว)
 *
 * ผลคือ: แก้แผนใน program.json บน GitHub → มือถือได้ของใหม่เองตอนมีเน็ต
 * ไม่ต้องมาเปลี่ยนเลขเวอร์ชันข้างล่างทุกครั้ง
 */

const CACHE = 'vtaper-log-v2';

const SHELL = [
  './',
  './index.html',
  './program.json',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  './favicon-32.png'
];

const FRESH = /(\.html?$|\/$|program\.json$)/i;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const wantsFresh = req.mode === 'navigate' || FRESH.test(url.pathname);

  if (wantsFresh) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req)
        .then(res => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })
  );
});
