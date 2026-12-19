import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  COOLDOWN_MS,
  _resetInflight,
  coverage,
  forecastURL,
  hourlyAt,
  isFresh,
  loadForecast,
  parseDaily,
  parseHourly,
  sunsetRemainingMin,
  wmo,
  type Deps,
} from '../src/lib/weather';
import { zonedToUtc } from '../src/lib/time';

const loc = { lat: 48.21, lon: 16.37, tz: 'Europe/Vienna' };
const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};
const dailyJson = {
  daily: {
    time: ['2026-12-21', '2026-12-22'],
    weather_code: [3, 71],
    temperature_2m_max: [4.1, -1],
    temperature_2m_min: [0, -5.5],
    precipitation_probability_max: [0, null],
    sunset: ['2026-12-21T16:03', '2026-12-22T16:03'],
  },
};
const T0 = Date.UTC(2026, 11, 21, 8, 0);

beforeEach(() => _resetInflight());

describe('URL', () => {
  it('daily と hourly を別リクエストにし、位置とタイムゾーンだけを送る', () => {
    const d = new URL(forecastURL(loc, 'daily'));
    const h = new URL(forecastURL(loc, 'hourly'));
    expect(d.origin).toBe('https://api.open-meteo.com');
    expect(d.searchParams.get('daily')).toContain('precipitation_probability_max');
    expect(d.searchParams.get('hourly')).toBeNull();
    expect(h.searchParams.get('timeformat')).toBe('unixtime');
    expect(h.searchParams.get('hourly')).toContain('snowfall');
    expect(d.searchParams.get('forecast_days')).toBe('16');
    expect([...d.searchParams.keys()].sort()).toEqual(['daily', 'forecast_days', 'latitude', 'longitude', 'timezone']);
  });
  it('位置がなければエラー', () => {
    expect(() => forecastURL({ lat: NaN, lon: 1, tz: 'UTC' }, 'daily')).toThrow();
  });
});

describe('パース', () => {
  it('降水確率0%は有効な値、欠損は undefined', () => {
    const d = parseDaily(dailyJson, 'Europe/Vienna')!;
    expect(d['2026-12-21'].popMax).toBe(0);
    expect(d['2026-12-22'].popMax).toBeUndefined();
    expect(d['2026-12-21'].tmin).toBe(0);
  });
  it('日没は現地時刻を絶対時刻に直す（ウィーン16:03 = 15:03Z）', () => {
    const d = parseDaily(dailyJson, 'Europe/Vienna')!;
    expect(new Date(d['2026-12-21'].sunset!).toISOString()).toBe('2026-12-21T15:03:00.000Z');
  });
  it('壊れた応答は null', () => {
    expect(parseDaily({}, 'UTC')).toBeNull();
    expect(parseHourly({ hourly: {} })).toBeNull();
  });
  it('降雪量(cm)は確率と別のフィールド', () => {
    const h = parseHourly({ hourly: { time: [T0 / 1000], temperature_2m: [1], apparent_temperature: [-2], precipitation_probability: [30], snowfall: [0.4], weather_code: [73] } })!;
    expect(h[0]).toMatchObject({ pop: 30, snowCm: 0.4, feels: -2 });
  });
});

describe('時間別の照合', () => {
  const pts = parseHourly({ hourly: { time: [T0 / 1000, T0 / 1000 + 3600, T0 / 1000 + 7200], temperature_2m: [1, 2, 3], precipitation_probability: [0, 10, null] } })!;
  it('timestamp で直前の正時を採る。日別の最大値は使わない', () => {
    expect(hourlyAt(pts, T0 + 30 * 60_000)?.temp).toBe(1);
    expect(hourlyAt(pts, T0 + 3600_000)?.temp).toBe(2);
    expect(hourlyAt(pts, T0 + 7200_000 + 60_000)?.pop).toBeUndefined();
  });
  it('範囲外は undefined', () => {
    expect(hourlyAt(pts, T0 - 1)).toBeUndefined();
    expect(hourlyAt(pts, T0 + 3 * 3600_000)).toBeUndefined();
  });
  it('夏時間の重複時刻（2:30が2回）も絶対時刻で別々に引ける', () => {
    const a = zonedToUtc('2026-10-25', 150, 'Europe/Vienna');
    const p = parseHourly({ hourly: { time: [(a - 1800_000) / 1000, (a + 1800_000) / 1000], temperature_2m: [10, 8] } })!;
    expect(hourlyAt(p, a)?.temp).toBe(10);
    expect(hourlyAt(p, a + 3600_000)?.temp).toBe(8);
  });
});

describe('範囲と鮮度', () => {
  it('今日〜16日間だけ。過去と先は別扱い', () => {
    expect(coverage('2026-12-19', '2026-12-18')).toBe('past');
    expect(coverage('2026-12-19', '2026-12-19')).toBe('in');
    expect(coverage('2026-12-19', '2027-01-03')).toBe('in');
    expect(coverage('2026-12-19', '2027-01-04')).toBe('future');
  });
  it('3時間で古くなる。未来の取得時刻は新鮮扱いにしない', () => {
    expect(isFresh(T0, T0 + 2 * 3600_000)).toBe(true);
    expect(isFresh(T0, T0 + 3 * 3600_000)).toBe(false);
    expect(isFresh(T0 + 1, T0)).toBe(false);
  });
  it('日没までの残り', () => {
    expect(sunsetRemainingMin(T0 + 90 * 60_000, T0)).toBe(90);
    expect(sunsetRemainingMin(T0 - 1, T0)).toBeUndefined();
    expect(sunsetRemainingMin(undefined, T0)).toBeUndefined();
  });
  it('WMOコード（未知は天気不明）', () => {
    expect(wmo(0).label).toBe('快晴');
    expect(wmo(95).icon).toBe('thunder');
    expect(wmo(77).icon).toBe('snow');
    expect(wmo(123)).toEqual({ label: '天気不明', icon: 'unknown' });
    expect(wmo(undefined).icon).toBe('unknown');
  });
});

describe('取得とキャッシュ', () => {
  const okRes = { ok: true, status: 200, json: async () => dailyJson };
  const make = (f: Deps['fetch'], now = () => T0, storage = mem()): Deps => ({ fetch: f, storage, now });

  it('同時に呼んでも通信は1回。no-referrer を付ける', async () => {
    const f = vi.fn(async () => okRes);
    const d = make(f);
    const [a, b] = await Promise.all([loadForecast(d, loc, 'daily', (j) => parseDaily(j, loc.tz)), loadForecast(d, loc, 'daily', (j) => parseDaily(j, loc.tz))]);
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][1]).toMatchObject({ referrerPolicy: 'no-referrer' });
    expect(a.status).toBe('fresh');
    expect(b.stored?.fetchedAt).toBe(T0);
  });
  it('3時間以内は再取得しない', async () => {
    const f = vi.fn(async () => okRes);
    const st = mem();
    await loadForecast(make(f, () => T0, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    const r = await loadForecast(make(f, () => T0 + 3600_000, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(f).toHaveBeenCalledTimes(1);
    expect(r.status).toBe('fresh');
  });
  it('圏外（例外）は取得日時付きの保存値 stale。無ければ none。例外は投げない', async () => {
    const st = mem();
    await loadForecast(make(async () => okRes, () => T0, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    const r = await loadForecast(make(async () => { throw new Error('offline'); }, () => T0 + 5 * 3600_000, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(r.status).toBe('stale');
    expect(r.stored?.fetchedAt).toBe(T0);
    _resetInflight();
    const none = await loadForecast(make(async () => { throw new Error('offline'); }, () => T0, mem()), loc, 'hourly', parseHourly);
    expect(none.status).toBe('none');
  });
  it('429 のあとは冷却期間中は再試行しない', async () => {
    const f = vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    const st = mem();
    const r = await loadForecast(make(f, () => T0, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(r.status).toBe('none');
    _resetInflight();
    const r2 = await loadForecast(make(f, () => T0 + COOLDOWN_MS - 1, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(r2.status).toBe('cooldown');
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('再接続後（冷却が明けたら）取得できる', async () => {
    const st = mem();
    const f1 = vi.fn(async () => ({ ok: false, status: 429, json: async () => ({}) }));
    await loadForecast(make(f1, () => T0, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    _resetInflight();
    const r = await loadForecast(make(async () => okRes, () => T0 + COOLDOWN_MS + 1, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(r.status).toBe('fresh');
  });
  it('想定外の応答は取得失敗扱い（保存しない）', async () => {
    const st = mem();
    const r = await loadForecast(make(async () => ({ ok: true, status: 200, json: async () => ({ foo: 1 }) }), () => T0, st), loc, 'daily', (j) => parseDaily(j, loc.tz));
    expect(r.status).toBe('none');
    expect(st.m.size).toBe(0);
  });
});
