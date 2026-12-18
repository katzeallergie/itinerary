import { trips } from '../data/trips';

// オフライン用のサービスワーカー。デプロイごとにバージョンが変わるので、古いキャッシュは自動で入れ替わる。
// 旅先で電波がなくても、一度開いたページ（と一覧・各旅程）は見られる。
const precache = ['/', ...trips.map((t) => `/trips/${t.slug}/`)];

export const GET = () =>
  new Response(
    `const VERSION = 'itinerary-${Date.now()}';
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // ページは「まずネットワーク、だめならキャッシュ」。更新が最優先で、圏外でも開ける
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('/'))),
    );
    return;
  }

  // 画像・フォント・JS・CSS は「まずキャッシュ」
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
`,
    { headers: { 'content-type': 'application/javascript; charset=utf-8' } },
  );
