import { describe, expect, it } from 'vitest';
import { trips } from '../src/data/trips';
import { haversineKm, recordOf, routeKm } from '../src/lib/geo';

describe('旅の記録', () => {
  it('2026-12-21 時点はイタリア1旅12日・1か国', () => {
    expect(recordOf(trips, '2026-12-21')).toMatchObject({ trips: 1, days: 12, countries: 1 });
  });
  it('2026-12-30 時点は2旅23日・4か国（ミラノとウィーンの再訪は国数を増やさない）', () => {
    const r = recordOf(trips, '2026-12-30');
    expect(r).toMatchObject({ trips: 2, days: 23, countries: 4 });
  });
  it('終了日の当日はまだ集計しない', () => {
    expect(recordOf(trips, '2026-12-29').trips).toBe(1);
  });
  it('過去の旅が0でも壊れない', () => {
    expect(recordOf(trips, '2026-01-01')).toEqual({ trips: 0, countries: 0, days: 0, km: 0 });
  });
  it('距離は旅ごとの隣接地点のみ（旅の間は結ばない）', () => {
    const sum = trips.reduce((s, t) => s + routeKm(t.route), 0);
    expect(recordOf(trips, '2026-12-30').km).toBe(Math.round(sum));
  });
  it('東京—ウィーンのような既知の距離', () => {
    expect(haversineKm({ lat: 48.21, lon: 16.37 }, { lat: 50.08, lon: 14.43 })).toBeGreaterThan(240);
    expect(haversineKm({ lat: 48.21, lon: 16.37 }, { lat: 50.08, lon: 14.43 })).toBeLessThan(260);
  });
  it('往復は index と日付で別の到着として残る', () => {
    const x = trips.find((t) => t.slug === '2026-12-christmas-europe')!;
    const wien = x.route.filter((p) => p.placeId === 'wien');
    expect(wien.map((p) => p.date)).toEqual(['2026-12-20', '2026-12-28']);
    expect(x.route.filter((p) => p.placeId === 'munchen')).toHaveLength(1);
  });
});
