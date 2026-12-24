// ブラウザ側で、埋め込まれた旅のデータを使うための小さな変換。
import { zonedToUtc, localParts } from './time';
import type { TripEvent } from './events';
import type { ClientEvent, ClientTrip } from './clientData';

export const fromClient = (e: ClientEvent): TripEvent => ({
  id: e.id,
  block: e.b,
  date: e.d,
  tz: e.tz,
  placeId: e.p,
  start: e.s,
  end: e.e,
  label: e.l,
  title: e.t,
  to: e.to,
  kind: e.k as TripEvent['kind'],
  maps: e.mu ? [{ label: e.ml ?? '', url: e.mu }] : [],
  approx: e.ap ? true : undefined,
  plan: e.pl,
});

/** ?today=YYYY-MM-DD&time=HH:MM を絶対時刻にする（その日の旅程の場所の現地時刻として読む） */
export function overrideNowClient(ct: ClientTrip, today: string, time: string | null, realMs: number): number {
  const day = ct.days.find((d) => d.d === today);
  const tz = (day?.p && ct.places[day.p]?.tz) || ct.home;
  const m = time?.match(/^(\d{1,2}):(\d{2})$/);
  const minutes = m ? Number(m[1]) * 60 + Number(m[2]) : localParts(realMs, tz).minutes;
  return zonedToUtc(today, minutes, tz);
}
