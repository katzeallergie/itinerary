// 旅程に合わせた天気（Open-Meteo）。個人・非商用。
// 出典表示: Weather data by Open-Meteo.com（CC BY 4.0）
//   https://open-meteo.com/en/docs  /  https://open-meteo.com/en/terms
// 送るのは都市の中心の緯度経度とタイムゾーンだけ。ホテルの住所や旅程の本文は送らない。

import { localParts, zonedToUtc } from './time';

export interface Loc {
  lat: number;
  lon: number;
  tz: string;
}
export type Kind = 'daily' | 'hourly';

export const API_ORIGIN = 'https://api.open-meteo.com';
export const FORECAST_DAYS = 16;
export const TTL_MS = 3 * 3600_000;
export const TIMEOUT_MS = 8000;
export const COOLDOWN_MS = 10 * 60_000;

/** 日別は現地日付、時間別は絶対時刻で照合するので、別のリクエストにする */
export function forecastURL({ lat, lon, tz }: Loc, kind: Kind): string {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || !tz) throw new Error('Missing location');
  const url = new URL(`${API_ORIGIN}/v1/forecast`);
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    timezone: tz,
    forecast_days: String(FORECAST_DAYS),
    ...(kind === 'hourly'
      ? {
          hourly: 'temperature_2m,apparent_temperature,precipitation_probability,snowfall,weather_code',
          timeformat: 'unixtime',
        }
      : { daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset' }),
  }).toString();
  return url.href;
}

/** 値が数でなければ undefined（0 は有効な値） */
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export interface DailyWx {
  code?: number;
  tmax?: number;
  tmin?: number;
  /** その日の降水確率の最大値。時刻ごとの確率の代わりには使わない */
  popMax?: number;
  /** 日没（絶対時刻） */
  sunset?: number;
}
export type DailyMap = Record<string, DailyWx>;

export function parseDaily(json: unknown, tz: string): DailyMap | null {
  const d = (json as { daily?: Record<string, unknown[]> } | null)?.daily;
  if (!d || !Array.isArray(d.time)) return null;
  const out: DailyMap = {};
  d.time.forEach((date, i) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const s = d.sunset?.[i];
    let sunset: number | undefined;
    const m = typeof s === 'string' ? s.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/) : null;
    if (m) sunset = zonedToUtc(m[1], Number(m[2]) * 60 + Number(m[3]), tz);
    out[date] = {
      code: num(d.weather_code?.[i]),
      tmax: num(d.temperature_2m_max?.[i]),
      tmin: num(d.temperature_2m_min?.[i]),
      popMax: num(d.precipitation_probability_max?.[i]),
      sunset,
    };
  });
  return out;
}

export interface HourlyWx {
  /** 絶対時刻（ミリ秒） */
  t: number;
  temp?: number;
  feels?: number;
  /** その時間の降水確率（%） */
  pop?: number;
  /** その時間の降雪量（cm）。降雪確率ではない */
  snowCm?: number;
  code?: number;
}

export function parseHourly(json: unknown): HourlyWx[] | null {
  const h = (json as { hourly?: Record<string, unknown[]> } | null)?.hourly;
  if (!h || !Array.isArray(h.time)) return null;
  const out: HourlyWx[] = [];
  h.time.forEach((t, i) => {
    const sec = num(t);
    if (sec === undefined) return;
    out.push({
      t: sec * 1000,
      temp: num(h.temperature_2m?.[i]),
      feels: num(h.apparent_temperature?.[i]),
      pop: num(h.precipitation_probability?.[i]),
      snowCm: num(h.snowfall?.[i]),
      code: num(h.weather_code?.[i]),
    });
  });
  return out.sort((a, b) => a.t - b.t);
}

/** その時刻を含む時間帯（毎正時の値）を、タイムスタンプで探す。1時間より離れていれば無し */
export function hourlyAt(points: HourlyWx[], ms: number): HourlyWx | undefined {
  let lo = 0;
  let hi = points.length - 1;
  let hit = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid].t <= ms) {
      hit = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (hit < 0 || ms - points[hit].t >= 3600_000) return undefined;
  return points[hit];
}

/** ある暦日の時間別データ（その地点の現地日付で絞る） */
export const hourlyOfDate = (points: HourlyWx[], date: string, tz: string): HourlyWx[] => points.filter((p) => localParts(p.t, tz).date === date);

export type Coverage = 'past' | 'in' | 'future';
/** 対象の日が、予報の範囲（その地点の今日から16日間）に入っているか */
export function coverage(todayLocal: string, date: string): Coverage {
  if (date < todayLocal) return 'past';
  const diff = Math.round((Date.parse(date) - Date.parse(todayLocal)) / 86_400_000);
  return diff < FORECAST_DAYS ? 'in' : 'future';
}

export const isFresh = (fetchedAt: number, now: number): boolean => now - fetchedAt < TTL_MS && now >= fetchedAt;

export const sunsetRemainingMin = (sunset: number | undefined, ms: number): number | undefined =>
  sunset === undefined || sunset <= ms ? undefined : Math.floor((sunset - ms) / 60_000);

// WMO 天気コード（Open-Meteo の公式の表）。未知のコードは「不明」
export type WxIcon = 'sun' | 'partly' | 'cloud' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'thunder' | 'unknown';
const WMO: Record<number, [string, WxIcon]> = {
  0: ['快晴', 'sun'],
  1: ['晴れ', 'sun'],
  2: ['一部くもり', 'partly'],
  3: ['くもり', 'cloud'],
  45: ['霧', 'fog'],
  48: ['霧氷', 'fog'],
  51: ['弱い霧雨', 'drizzle'],
  53: ['霧雨', 'drizzle'],
  55: ['強い霧雨', 'drizzle'],
  56: ['弱い着氷性の霧雨', 'drizzle'],
  57: ['強い着氷性の霧雨', 'drizzle'],
  61: ['弱い雨', 'rain'],
  63: ['雨', 'rain'],
  65: ['強い雨', 'rain'],
  66: ['弱い着氷性の雨', 'rain'],
  67: ['強い着氷性の雨', 'rain'],
  71: ['弱い雪', 'snow'],
  73: ['雪', 'snow'],
  75: ['強い雪', 'snow'],
  77: ['霧雪', 'snow'],
  80: ['弱いにわか雨', 'rain'],
  81: ['にわか雨', 'rain'],
  82: ['激しいにわか雨', 'rain'],
  85: ['弱いにわか雪', 'snow'],
  86: ['強いにわか雪', 'snow'],
  95: ['雷雨', 'thunder'],
  96: ['雹をともなう雷雨', 'thunder'],
  99: ['激しい雹の雷雨', 'thunder'],
};
export function wmo(code: number | undefined): { label: string; icon: WxIcon } {
  const hit = code === undefined ? undefined : WMO[code];
  return hit ? { label: hit[0], icon: hit[1] } : { label: '天気不明', icon: 'unknown' };
}

// ---- 取得とキャッシュ --------------------------------------------------

export interface Stored<T> {
  fetchedAt: number;
  /** 取得したときの今日（その地点の暦）。範囲の確認に使う */
  todayLocal: string;
  data: T;
}
export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}
export type LoadStatus = 'fresh' | 'stale' | 'none' | 'cooldown';
export interface Loaded<T> {
  status: LoadStatus;
  stored?: Stored<T>;
}

export interface Deps {
  fetch: (url: string, init: { signal: AbortSignal; referrerPolicy: 'no-referrer' }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
  storage?: StorageLike;
  now: () => number;
}

const keyOf = (loc: Loc, kind: Kind) => `itinerary:wx:v1:${kind}:${loc.lat},${loc.lon},${loc.tz}`;
const COOL_KEY = 'itinerary:wx:cooldown';
const inflight = new Map<string, Promise<unknown>>();

function read<T>(deps: Deps, key: string): Stored<T> | undefined {
  try {
    const raw = deps.storage?.getItem(key);
    if (!raw) return undefined;
    const s = JSON.parse(raw) as Stored<T>;
    return typeof s?.fetchedAt === 'number' && s.data ? s : undefined;
  } catch {
    return undefined;
  }
}

/** 都市×項目ごとに1回だけ取得する。同時に呼ばれたら1つの通信にまとめ、3時間はキャッシュを使う。
 *  失敗（圏外・429・タイムアウト）しても例外は投げず、古い保存値を stale として返す（最新扱いにはしない）。 */
export async function loadForecast<T>(deps: Deps, loc: Loc, kind: Kind, parse: (json: unknown) => T | null, needDate?: string): Promise<Loaded<T>> {
  const key = keyOf(loc, kind);
  const now = deps.now();
  const cached = read<T>(deps, key);
  const todayLocal = localParts(now, loc.tz).date;
  const covers = (s: Stored<T>) => !needDate || s.todayLocal <= needDate; // 取得時点で範囲に入っていた日付のみ
  if (cached && isFresh(cached.fetchedAt, now) && covers(cached) && cached.todayLocal === todayLocal) return { status: 'fresh', stored: cached };

  let cool = 0;
  try {
    cool = Number(deps.storage?.getItem(COOL_KEY) ?? 0);
  } catch {
    /* 保存できない環境 */
  }
  if (now < cool) return { status: cached ? 'stale' : 'cooldown', stored: cached };

  let p = inflight.get(key) as Promise<Loaded<T>> | undefined;
  if (!p) {
    p = (async (): Promise<Loaded<T>> => {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
      try {
        const res = await deps.fetch(forecastURL(loc, kind), { signal: ctl.signal, referrerPolicy: 'no-referrer' });
        if (res.status === 429) {
          try {
            deps.storage?.setItem(COOL_KEY, String(now + COOLDOWN_MS));
          } catch {
            /* 無視 */
          }
          return { status: cached ? 'stale' : 'none', stored: cached };
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = parse(await res.json());
        if (!data) throw new Error('unexpected response');
        const stored: Stored<T> = { fetchedAt: now, todayLocal, data };
        try {
          deps.storage?.setItem(key, JSON.stringify(stored));
        } catch {
          /* 容量不足などでも表示は続ける */
        }
        return { status: 'fresh', stored };
      } catch {
        return { status: cached ? 'stale' : 'none', stored: cached };
      } finally {
        clearTimeout(timer);
        inflight.delete(key);
      }
    })();
    inflight.set(key, p);
  }
  return p;
}

/** テスト用 */
export const _resetInflight = () => inflight.clear();
