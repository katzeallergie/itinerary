// 旅の記録（旅数・国数・延べ日数・概算距離）と、地図の投影。
import { daysInclusive } from './time';
import type { RoutePoint, Trip } from './trip';

const R = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;

/** 2点間の球面距離（km、大円） */
export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 登録されたルート地点を順に結んだ概算の直線距離。旅の間はつなげない */
export function routeKm(route: Pick<RoutePoint, 'lat' | 'lon'>[]): number {
  let sum = 0;
  for (let i = 1; i < route.length; i++) sum += haversineKm(route[i - 1], route[i]);
  return sum;
}

export interface Record_ {
  trips: number;
  countries: number;
  days: number;
  km: number;
}

/** 終了した旅だけの集計。today は YYYY-MM-DD。終了日の当日はまだ旅の途中 */
export function recordOf(trips: Trip[], today: string): Record_ {
  const past = trips.filter((t) => t.end < today);
  const countries = new Set<string>();
  let days = 0;
  let km = 0;
  for (const t of past) {
    days += daysInclusive(t.recordStart ?? t.start, t.end);
    km += routeKm(t.route);
    for (const p of t.route) if (p.countryCode) countries.add(p.countryCode);
  }
  return { trips: past.length, countries: countries.size, days, km: Math.round(km) };
}

// ---- 世界地図（メルカトル図法。scripts/make-world.mjs と同じ式） ----
export const WORLD_W = 3600;
const LAT_MAX = 83;
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360));
export const worldX = (lon: number): number => ((lon + 180) / 360) * WORLD_W;
export const worldY = (lat: number): number => (mercY(LAT_MAX) - mercY(lat)) * (WORLD_W / (2 * Math.PI));
