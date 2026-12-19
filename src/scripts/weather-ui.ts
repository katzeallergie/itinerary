// 旅程に合わせた天気の表示。取得・キャッシュ・照合は src/lib/weather.ts。旅程の描画を待たせない。
import type { ClientTrip } from '../lib/clientData';
import { localParts } from '../lib/time';
import {
  coverage,
  hourlyAt,
  hourlyOfDate,
  loadForecast,
  parseDaily,
  parseHourly,
  sunsetRemainingMin,
  wmo,
  isFresh,
  type DailyMap,
  type DailyWx,
  type Deps,
  type HourlyWx,
  type Loaded,
} from '../lib/weather';
import { $, $$, esc, md, remain, stamp, svg } from './util';

type Place = ClientTrip['places'][string];

let deps: Deps | null = null;
const getDeps = (): Deps => {
  if (!deps) {
    let storage: Storage | undefined;
    try {
      storage = localStorage;
    } catch {
      storage = undefined;
    }
    // 天気の取得・範囲の判定は、必ず本物の時刻で行う（?today= で過去を「いま」として取得しない）
    deps = { fetch: (u, init) => fetch(u, init), storage, now: () => Date.now() };
  }
  return deps;
};

const daily = (p: Place, needDate?: string): Promise<Loaded<DailyMap>> => loadForecast(getDeps(), p, 'daily', (j) => parseDaily(j, p.tz), needDate);
const hourly = (p: Place, needDate?: string): Promise<Loaded<HourlyWx[]>> => loadForecast(getDeps(), p, 'hourly', parseHourly, needDate);

const r = (n: number | undefined) => (n === undefined ? undefined : Math.round(n));
const deg = (n: number | undefined) => (n === undefined ? '' : `${r(n)}°`);

/** 保存値が古い（3時間を超えた）ときの注記。最新の値のようには見せない */
const age = (stored: { fetchedAt: number }, status: string): string =>
  status === 'fresh' && isFresh(stored.fetchedAt, Date.now()) ? `取得 ${stamp(stored.fetchedAt)}` : `古い値（${stamp(stored.fetchedAt)} 取得）`;

const CREDIT = '<a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo</a>（CC BY 4.0）';

const OUTDOOR = /城|湖|庭|宮殿|広場|散策|展望|丘|橋|公園|湖畔|ビーチ|夜景|Schloss|Castle|ベラジオ|ヴァレンナ|レンノ/;
const NO_WX = /（ANA）|機内|EY\d+|フライト/;

export interface EventWx {
  html: string;
}

/** 予定の時刻の現地予報を1行にする。取得できなければ null（空欄のまま） */
export async function eventWeather(ct: ClientTrip, ev: { p?: string; s: number; d: string; t: string; k: string }): Promise<string | null> {
  const place = ev.p ? ct.places[ev.p] : undefined;
  if (!place || !place.wx || NO_WX.test(ev.t)) return null;
  const today = localParts(Date.now(), place.tz).date;
  const cov = coverage(today, ev.d);
  if (cov === 'past') return null;
  if (cov === 'future') return '<span class="wx-wait">天気は予報の公開待ち（出発の約2週間前から表示）</span>';
  const [h, dly] = await Promise.all([hourly(place, ev.d), daily(place, ev.d)]);
  const pt = h.stored ? hourlyAt(h.stored.data, ev.s) : undefined;
  if (!pt) return h.status === 'none' || h.status === 'cooldown' ? '<span class="wx-wait">天気を取得できません</span>' : null;
  const parts: string[] = [];
  const w = wmo(pt.code);
  const market = /マーケット/.test(ev.t);
  parts.push(`<span class="wx-ic">${svg(w.icon, 20)}</span><b>${esc(w.label)}</b>`);
  if (pt.temp !== undefined) parts.push(`${deg(pt.temp)}`);
  if (pt.feels !== undefined) parts.push(market ? `<b class="wx-feel">体感 ${deg(pt.feels)}</b>` : `体感 ${deg(pt.feels)}`);
  if (pt.pop !== undefined) parts.push(`降水 ${r(pt.pop)}%`);
  if (pt.snowCm !== undefined && pt.snowCm > 0) parts.push(`降雪量 ${Math.round(pt.snowCm * 10) / 10}cm`);
  const sunset = dly.stored?.data[ev.d]?.sunset;
  const left = ev.k === 'sight' && OUTDOOR.test(ev.t) ? sunsetRemainingMin(sunset, ev.s) : undefined;
  const sunLine = left !== undefined ? `<span class="wx-sunline">その時刻から日没まで ${remain(left)}</span>` : '';
  const st = h.stored!;
  return `<span class="wx-line">${parts.join('<i>·</i>')}</span>${sunLine}<span class="wx-meta">${esc(place.n)}の予報 ${esc(age(st, h.status))} · ${CREDIT}</span>`;
}

function daySummary(d: DailyWx, stored: { fetchedAt: number }, status: string, place: Place): string {
  const w = wmo(d.code);
  const t = d.tmax !== undefined || d.tmin !== undefined ? `${deg(d.tmax)}<i>/</i>${deg(d.tmin)}` : '';
  const pop = d.popMax !== undefined ? `<span>降水 ${r(d.popMax)}%<small>（日内最大）</small></span>` : '';
  const stale = status === 'fresh' ? '' : `<small class="wx-old">古い値 ${esc(stamp(stored.fetchedAt))}</small>`;
  return `<span class="wx-ic">${svg(w.icon, 20)}</span><span class="wx-t"><b>${esc(w.label)}</b>${t ? ` ${t}` : ''}</span>${pop}${stale}<span class="wx-place">${esc(place.n)}</span><span class="wx-chev">${svg('chev', 16)}</span>`;
}

async function renderDetail(ct: ClientTrip, block: string, date: string, place: Place, box: HTMLElement): Promise<void> {
  box.innerHTML = '<p class="wx-loading">時間別の予報を読み込み中…</p>';
  const [h, dly] = await Promise.all([hourly(place, date), daily(place, date)]);
  const hrs = h.stored ? hourlyOfDate(h.stored.data, date, place.tz).filter((p) => {
    const m = localParts(p.t, place.tz).minutes / 60;
    return m >= 6 && m <= 22 && Math.round(m) % 2 === 0;
  }) : [];
  if (!hrs.length) {
    box.innerHTML = '<p class="wx-loading">時間別の予報を取得できません。</p>';
    return;
  }
  const sun = dly.stored?.data[date]?.sunset;
  const cells = hrs
    .map((p) => {
      const hh = String(Math.round(localParts(p.t, place.tz).minutes / 60)).padStart(2, '0');
      const w = wmo(p.code);
      return `<li><time>${hh}時</time>${svg(w.icon, 20)}<b>${deg(p.temp)}</b><small>体感 ${deg(p.feels)}</small><small>降水 ${p.pop === undefined ? '–' : `${r(p.pop)}%`}</small>${p.snowCm && p.snowCm > 0 ? `<small>雪 ${Math.round(p.snowCm * 10) / 10}cm</small>` : ''}</li>`;
    })
    .join('');
  const sunTxt = sun ? `日没 ${String(Math.floor(localParts(sun, place.tz).minutes / 60)).padStart(2, '0')}:${String(localParts(sun, place.tz).minutes % 60).padStart(2, '0')}` : '';
  // 同じ日に別の場所の予定があれば（出発の朝は出発地、など）、その場所の予報も添える
  const others = new Map<string, { t: string; s: number }>();
  for (const e of ct.events) if (e.b === block && e.p && ct.places[e.p] && ct.places[e.p] !== place && !others.has(e.p)) others.set(e.p, { t: `${e.l} ${e.t}`, s: e.s });
  const extra: string[] = [];
  for (const [pid, e] of others) {
    const pl = ct.places[pid];
    if (!pl.wx || NO_WX.test(e.t)) continue;
    const hh = await hourly(pl, date);
    const pt = hh.stored ? hourlyAt(hh.stored.data, e.s) : undefined;
    if (pt) extra.push(`<p class="wx-extra"><b>${esc(pl.n)}</b> ${esc(e.t.slice(0, 22))}　${deg(pt.temp)} 体感 ${deg(pt.feels)} 降水 ${pt.pop === undefined ? '–' : `${r(pt.pop)}%`}</p>`);
  }
  const st = h.stored!;
  box.innerHTML = `<ul class="wx-hours">${cells}</ul>${sunTxt ? `<p class="wx-sun">${sunTxt}（${esc(place.n)}の現地時刻）</p>` : ''}${extra.join('')}<p class="wx-meta">${esc(age(st, h.status))} · 予報は変わります · ${CREDIT}</p>`;
}

/** 各日の見出しに天気を出す。画面に近づいた日の都市だけ取得する */
export function initDayWeather(ct: ClientTrip): void {
  const slots = $$<HTMLElement>('[data-wx-day]');
  if (!slots.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        const box = (e.target as HTMLElement).querySelector<HTMLElement>('[data-wx-day]');
        if (box) void fill(box);
      }
    },
    { rootMargin: '500px 0px' },
  );
  const fill = async (box: HTMLElement) => {
    const block = box.dataset.wxDay!;
    const day = ct.days.find((d) => d.b === block);
    const place = day?.p ? ct.places[day.p] : undefined;
    if (!day || !place || !place.wx) return;
    const today = localParts(Date.now(), place.tz).date;
    const cov = coverage(today, day.d);
    if (cov === 'past') return;
    if (cov === 'future') {
      box.hidden = false;
      box.innerHTML = '<p class="wx-wait">天気は予報の公開待ち（約2週間前から表示）</p>';
      return;
    }
    try {
      const dly = await daily(place, day.d);
      const d = dly.stored?.data[day.d];
      if (!d || !dly.stored) {
        box.hidden = false;
        box.innerHTML = '<p class="wx-wait">天気を取得できません</p>';
        return;
      }
      box.hidden = false;
      box.innerHTML = `<button class="wx-sum" type="button" aria-expanded="false">${daySummary(d, dly.stored, dly.status, place)}</button><div class="wx-detail" hidden></div>`;
      const btn = $<HTMLButtonElement>('.wx-sum', box)!;
      const detail = $('.wx-detail', box)!;
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        detail.hidden = !open;
        if (open && !detail.dataset.done) {
          detail.dataset.done = '1';
          void renderDetail(ct, block, day.d, place, detail);
        }
      });
    } catch {
      /* 天気の失敗で旅程の表示は止めない */
    }
  };
  // 表示前（hidden）の枠は交差しないので、親の日のブロックを見張る
  slots.forEach((s) => io.observe(s.closest('.day') ?? s));
  // 圏外から戻ったとき、取得できていない日をもう一度だけ試す
  window.addEventListener('online', () => {
    slots.filter((s) => s.hidden || s.querySelector('.wx-wait')).forEach((s) => void fill(s));
  });
}

export { md };
