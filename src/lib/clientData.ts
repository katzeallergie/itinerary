// ブラウザ側のスクリプトに渡す、その旅の最小限のデータ（ページに埋め込む／events.json として配る）。
import { placeOf } from '../data/places';
import { blockIdsOf, buildEvents, dayPlaceId, type PlanDef, type TripEvent } from './events';
import type { Trip } from './trip';

export interface ClientEvent {
  id: string;
  b: string;
  d: string;
  tz: string;
  p?: string;
  s: number;
  e?: number;
  l: string;
  t: string;
  to?: string;
  k: string;
  mu?: string;
  ml?: string;
  ap?: 1;
  /** プランのID（共通は付かない） */
  pl?: string;
}
export interface ClientTrip {
  slug: string;
  title: string;
  start: string;
  end: string;
  home: string;
  events: ClientEvent[];
  /** 日ごとの天気の場所 */
  days: { b: string; d: string; p?: string }[];
  /** 複数プランのある日（ほとんどの旅では空） */
  plans?: PlanDef[];
  /** ルート地点ごとの、到着する日ブロックのID */
  route: { b: string | null; date: string; name: string; roman: string }[];
  places: Record<string, { n: string; lat: number; lon: number; tz: string; wx: boolean }>;
}

const compact = (e: TripEvent): ClientEvent => ({
  id: e.id,
  b: e.block,
  d: e.date,
  tz: e.tz,
  p: e.placeId,
  s: e.start,
  e: e.end,
  l: e.label,
  t: e.title,
  to: e.to,
  k: e.kind,
  mu: e.maps[0]?.url,
  ml: e.maps[0]?.label,
  ap: e.approx ? 1 : undefined,
  pl: e.plan,
});

/** 各ルート地点が到着する日ブロック（同じ日に複数の都市がある日は cityId で区別する） */
export function routeAnchors(trip: Trip): (string | null)[] {
  const blocks = blockIdsOf(trip);
  return trip.route.map((p) => {
    const i = trip.days.findIndex((d) => d.date >= p.date && (!p.cityId || d.city === p.cityId));
    return i >= 0 ? blocks[i] : null;
  });
}

export function clientTrip(trip: Trip, withEvents = true): ClientTrip {
  const blocks = blockIdsOf(trip);
  const places: ClientTrip['places'] = {};
  const use = (id?: string) => {
    const p = placeOf(id);
    if (p) places[p.id] = { n: p.name, lat: p.lat, lon: p.lon, tz: p.tz, wx: p.weather !== false };
  };
  const events = withEvents ? buildEvents(trip).map(compact) : [];
  events.forEach((e) => use(e.p));
  const anchors = routeAnchors(trip);
  const plans: PlanDef[] = trip.days.flatMap((d, i) =>
    d.plans ? [{ b: blocks[i], d: d.date, def: d.plans.default, opts: d.plans.options.map((o) => ({ id: o.id, l: o.label })) }] : [],
  );
  const days = trip.days.map((d, i) => {
    const p = dayPlaceId(trip, d);
    use(p);
    return { b: blocks[i], d: d.date, p };
  });
  return {
    slug: trip.slug,
    title: trip.title.replace('\n', ' '),
    start: trip.start,
    end: trip.end,
    home: placeOf(trip.homePlaceId ?? 'tokyo')!.tz,
    events,
    days,
    plans: plans.length ? plans : undefined,
    route: trip.route.map((r, i) => ({ b: anchors[i], date: r.date, name: r.name, roman: r.roman })),
    places,
  };
}
