import { trips } from '../data/trips';

// オフライン用のサービスワーカー（唯一のオフライン機構）。
//  - 自動のキャッシュ: デプロイごとに VERSION が変わり、古いものは自動で消える
//  - 「この旅を端末に保存」の保存セット（trip-<slug>-<時刻>）: 画面側が作る。ここでは消さず、読むだけ
// 旅先で電波がなくても、一度開いたページ・保存した旅は見られる。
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
      // 保存セット（trip-…）は利用者が保存したものなので残す
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !k.startsWith('trip-')).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ?today= ?time= ?view= などの確認用クエリは、通常のURLと混ぜない（保存・照合は常にクエリなしのURLで行う）
const plain = (url) => url.origin + url.pathname;
const putOk = (req, res) => {
  if (!res || !res.ok || res.type === 'opaque') return;
  const copy = res.clone();
  caches.open(VERSION).then((c) => c.put(plain(new URL(req.url)), copy));
};

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;

  // ページ・JSON・manifest は「まずネットワーク、だめならキャッシュ」。更新が最優先で、圏外でも開ける
  const immutable = url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/kot/') || url.pathname.startsWith('/fonts/');
  if (req.mode === 'navigate' || !immutable) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          putOk(req, res);
          return res;
        })
        .catch(() =>
          caches.match(plain(url)).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/') : undefined) || Response.error()),
        ),
    );
    return;
  }

  // ハッシュ付きの CSS・JS・フォント・画像は「まずキャッシュ」（保存セットも含めて探す）
  event.respondWith(
    caches.match(plain(url)).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          putOk(req, res);
          return res;
        }),
    ),
  );
});
`,
    { headers: { 'content-type': 'application/javascript; charset=utf-8' } },
  );
