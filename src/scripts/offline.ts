// 「この旅を端末に保存」。SW の自動キャッシュとは別に、旅ごとに名前付きの保存セットを持つ。
// 新しいセットの保存が最後まで成功してから、古いセットを消す。途中で失敗しても旧セットは残る。
// 保存の有無は CacheStorage を見て決める（サイトデータを消したあとに「保存済み」と出さないため）。

const prefix = (slug: string) => `trip-${slug}-`;

export interface Saved {
  name: string;
  at: number;
  count: number;
}

export async function savedInfo(slug: string): Promise<Saved | null> {
  if (!('caches' in window)) return null;
  const names = (await caches.keys()).filter((k) => k.startsWith(prefix(slug))).sort();
  for (const name of names.reverse()) {
    const c = await caches.open(name);
    const page = await c.match(`/trips/${slug}/`);
    const keys = await c.keys();
    if (page && keys.length) return { name, at: Number(name.slice(prefix(slug).length)), count: keys.length };
    await caches.delete(name); // 中身が欠けた保存セットは「保存済み」にしない
  }
  return null;
}

export async function removeSaved(slug: string): Promise<void> {
  for (const k of await caches.keys()) if (k.startsWith(prefix(slug))) await caches.delete(k);
}

const abs = (u: string, base: string) => new URL(u, base);
const sameOrigin = (u: URL) => u.origin === location.origin;

/** HTML が参照する自前の必須ファイル（CSS・JS・フォント・画像・マニフェスト・アイコン） */
function htmlRefs(html: string, base: string): URL[] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const out: string[] = [];
  doc.querySelectorAll('link[href]').forEach((l) => {
    const rel = (l.getAttribute('rel') ?? '').toLowerCase();
    if (/stylesheet|modulepreload|preload|icon|manifest/.test(rel)) out.push(l.getAttribute('href')!);
  });
  doc.querySelectorAll('script[src]').forEach((s) => out.push(s.getAttribute('src')!));
  doc.querySelectorAll('img[src]').forEach((i) => out.push(i.getAttribute('src')!));
  return out.map((u) => abs(u, base)).filter(sameOrigin);
}

/** CSS の url(...) と、JS の import 先をたどる */
function nestedRefs(text: string, base: URL): URL[] {
  const out: URL[] = [];
  for (const m of text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) if (!m[1].startsWith('data:')) out.push(abs(m[1], base.href));
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*["'](\.{0,2}\/[^"']+\.js)["']/g)) out.push(abs(m[1], base.href));
  return out.filter(sameOrigin);
}

export type Progress = (done: number, total: number) => void;
export class SaveError extends Error {
  constructor(
    msg: string,
    public kind: 'quota' | 'network' | 'other',
  ) {
    super(msg);
  }
}

export async function saveTrip(slug: string, onProgress?: Progress): Promise<Saved> {
  const pageUrl = `/trips/${slug}/`;
  const name = `${prefix(slug)}${Date.now()}`;
  const cache = await caches.open(name);
  try {
    // 通常のURL（?today= などを付けない）で保存する
    const pageRes = await fetch(pageUrl, { cache: 'reload' });
    if (!pageRes.ok) throw new SaveError(`ページを取得できません（${pageRes.status}）`, 'network');
    const html = await pageRes.clone().text();
    await cache.put(new Request(pageUrl), pageRes);

    const queue: URL[] = [...htmlRefs(html, location.origin + pageUrl), abs(`/trips/${slug}/events.json`, location.origin), abs('/', location.origin)];
    const seen = new Set<string>([abs(pageUrl, location.origin).href]);
    let done = 1;
    let total = queue.length + 1;
    onProgress?.(done, total);
    while (queue.length) {
      const u = queue.shift()!;
      const key = u.origin + u.pathname;
      if (seen.has(key)) continue;
      seen.add(key);
      const res = await fetch(u.pathname + u.search);
      if (!res.ok) throw new SaveError(`${u.pathname} を取得できません（${res.status}）`, 'network');
      const ct = res.headers.get('content-type') ?? '';
      if (/css|javascript/.test(ct)) {
        for (const n of nestedRefs(await res.clone().text(), u)) if (!seen.has(n.origin + n.pathname)) (queue.push(n), total++);
      }
      if (u.pathname === '/') {
        for (const n of htmlRefs(await res.clone().text(), location.origin + '/')) if (!seen.has(n.origin + n.pathname)) (queue.push(n), total++);
      }
      await cache.put(new Request(u.pathname), res);
      onProgress?.(++done, total);
    }
    const count = (await cache.keys()).length;
    // 新しいセットが揃ってから、古いセットを消す
    for (const k of await caches.keys()) if (k.startsWith(prefix(slug)) && k !== name) await caches.delete(k);
    try {
      await navigator.storage?.persist?.();
    } catch {
      /* 任意 */
    }
    return { name, at: Number(name.slice(prefix(slug).length)), count };
  } catch (e) {
    await caches.delete(name); // 途中までのセットは残さない（旧セットはそのまま）
    if (e instanceof SaveError) throw e;
    if (e instanceof DOMException && e.name === 'QuotaExceededError') throw new SaveError('端末の空き容量が足りません', 'quota');
    if (e instanceof TypeError) throw new SaveError('通信できませんでした', 'network');
    throw new SaveError(e instanceof Error ? e.message : '保存に失敗しました', 'other');
  }
}
