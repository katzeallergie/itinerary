export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T | null => root.querySelector<T>(sel);
export const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document): T[] => [...root.querySelectorAll<T>(sel)];

/** あと◯分 / あと◯時間◯分 / あと◯日◯時間 */
export function remain(min: number): string {
  if (min < 60) return `${min}分`;
  if (min < 1440) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h}時間${m}分` : `${h}時間`;
  }
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  return h ? `${d}日${h}時間` : `${d}日`;
}

const dowFmt = new Map<string, Intl.DateTimeFormat>();
export function dowOf(ms: number, tz: string): string {
  let f = dowFmt.get(tz);
  if (!f) dowFmt.set(tz, (f = new Intl.DateTimeFormat('ja-JP', { timeZone: tz, weekday: 'short' })));
  return f.format(new Date(ms));
}

export const md = (iso: string): string => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 取得日時を「12/19 19:40」のように、その端末の時刻で表す（出典の明示用） */
export function stamp(ms: number): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// 天気アイコン（線画）。絵文字は端末で見た目が変わるので使わない
const W: Record<string, string> = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
  partly: '<circle cx="8.5" cy="8.5" r="3"/><path d="M8.5 2.5v1M2.5 8.5h1M4.3 4.3l.7.7M12.7 4.3l-.7.7"/><path d="M8 19h9a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8 13a3 3 0 0 0 0 6z"/>',
  cloud: '<path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12.5 3.3 3.3 0 0 0 7 19z"/>',
  fog: '<path d="M4 9h16M3 13h18M6 17h12"/>',
  drizzle: '<path d="M7 14h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.5 8 3 3 0 0 0 7 14z"/><path d="M9 17.5v1M13 17.5v1M17 17.5v1"/>',
  rain: '<path d="M7 14h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.5 8 3 3 0 0 0 7 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  snow: '<path d="M7 13h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.5 7 3 3 0 0 0 7 13z"/><path d="M8 17h.01M12 17h.01M16 17h.01M10 20h.01M14 20h.01"/>',
  thunder: '<path d="M7 13h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.5 7 3 3 0 0 0 7 13z"/><path d="M12.5 13l-2 3.5h3l-2 3.5"/>',
  unknown: '<path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12.5 3.3 3.3 0 0 0 7 19z" stroke-dasharray="2 2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  nav: '<path d="M4 11.5L20 4l-7.5 16-2-6.5z"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
};
export const svg = (name: string, size = 18): string =>
  `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${W[name] ?? ''}</svg>`;
