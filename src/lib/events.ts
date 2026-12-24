// 旅程を「いつ・どこで起きるか」の予定の列にして、いま何が次かを求める。
// 画面からも単体テストからも、現在時刻（UTCミリ秒）を渡して呼べる純関数だけで作る。

import { placeOf } from '../data/places';
import { hhmm, localParts, zonedToUtc } from './time';
import type { Day, Item, Kind, MapLink, Stop, Trip } from './trip';

export interface TripEvent {
  /** 安定したID。ページ内のアンカー（id）にも使う */
  id: string;
  /** 所属する日のブロックID（d-YYYY-MM-DD） */
  block: string;
  /** その予定が起きる現地の日付 */
  date: string;
  tz: string;
  placeId?: string;
  /** 絶対時刻（UTCミリ秒） */
  start: number;
  /** 終了時刻が書かれているときだけ */
  end?: number;
  /** 表示用の開始時刻（現地） */
  label: string;
  title: string;
  /** 乗り換えの途中点で、次の地点があるとき */
  to?: string;
  kind: Kind;
  maps: MapLink[];
  /** 時刻に「頃」が付いている */
  approx?: boolean;
  /** その日の複数プランのうち、この予定が属するプランのID（共通の予定は付かない） */
  plan?: string;
}

export const blockIdsOf = (trip: Pick<Trip, 'days'>): string[] => {
  const seen = new Map<string, number>();
  return trip.days.map((d) => {
    const n = (seen.get(d.date) ?? 0) + 1;
    seen.set(d.date, n);
    return n === 1 ? `d-${d.date}` : `d-${d.date}-${n}`;
  });
};

export const itemAnchor = (block: string, itemIdx: number, stopIdx?: number): string =>
  stopIdx === undefined ? `${block}-i${itemIdx}` : `${block}-i${itemIdx}-s${stopIdx}`;

export interface ParsedClock {
  /** 明示された日付（"4/27 0:20" のような書き方） */
  date?: { m: number; d: number };
  start?: number;
  end?: number;
  approx: boolean;
}

/** 「14:00〜14:40」「7:45頃」「4/27 0:20」「〜08:30」などを読む。読めなければ start なし。 */
export function parseClock(raw: string | undefined): ParsedClock {
  const out: ParsedClock = { approx: false };
  if (!raw) return out;
  let s = raw.split(/\s*｜\s*/)[0].trim();
  const dm = s.match(/^(\d{1,2})\/(\d{1,2})\s+/);
  if (dm) {
    out.date = { m: Number(dm[1]), d: Number(dm[2]) };
    s = s.slice(dm[0].length);
  }
  const untilOnly = /^[〜~]/.test(s);
  const times = [...s.matchAll(/(\d{1,2}):(\d{2})/g)].map((m) => Number(m[1]) * 60 + Number(m[2]));
  if (!times.length) return out;
  out.approx = /頃|ごろ|ころ/.test(s);
  if (untilOnly) {
    out.end = times[0]; // 「〜08:30」は終了時刻だけ。開始は分からない
    return out;
  }
  out.start = times[0];
  if (times[1] !== undefined && /[〜–~-]/.test(s)) out.end = times[1];
  return out;
}

export const isTbd = (i: { tbd?: boolean; badge?: { tone: string } }): boolean => Boolean(i.tbd || i.badge?.tone === 'tbd');

export function dayPlaceId(trip: Trip, day: Day): string | undefined {
  if (day.placeId) return day.placeId;
  const city = trip.cities.find((c) => c.id === day.city);
  return city?.placeId ?? (day.city ? undefined : (trip.homePlaceId ?? 'tokyo'));
}

/** 日付に月日を足して、同じ年の（または年をまたぐ）ISO日付にする */
function resolveExplicitDate(base: string, md: { m: number; d: number }): string {
  const y = Number(base.slice(0, 4));
  const pad = (n: number) => String(n).padStart(2, '0');
  const cand = `${y}-${pad(md.m)}-${pad(md.d)}`;
  return cand >= base ? cand : `${y + 1}-${pad(md.m)}-${pad(md.d)}`;
}

/** 旅程のすべての「時刻の決まった予定」を、開始の早い順に並べる。
 *  stops を持つ移動は発着の地点ごとに展開し、親の項目は重複させない。
 *  時刻が読めない・未定・自由記述の項目はここに入らない（一覧にはそのまま残る）。 */
export function buildEvents(trip: Trip): TripEvent[] {
  const blocks = blockIdsOf(trip);
  const out: (TripEvent & { order: number })[] = [];
  let order = 0;

  trip.days.forEach((day, di) => {
    const block = blocks[di];
    const dayPlace = dayPlaceId(trip, day);
    const place0 = placeOf(dayPlace);
    day.items.forEach((item: Item, ii) => {
      if (isTbd(item)) return;
      const push = (src: Item | Stop, rawTime: string | undefined, placeId: string | undefined, id: string, title: string, to: string | undefined, maps: MapLink[] | undefined, kind: Kind) => {
        const c = parseClock(rawTime);
        if (c.start === undefined) return;
        const place = placeOf(placeId) ?? place0;
        if (!place) return; // 場所が分からない日は推測しない
        const date = c.date ? resolveExplicitDate(day.date, c.date) : day.date;
        const start = zonedToUtc(date, c.start, place.tz);
        const end = c.end !== undefined && c.end > c.start ? zonedToUtc(date, c.end, place.tz) : undefined;
        out.push({
          id,
          block,
          date,
          tz: place.tz,
          placeId: place.id,
          start,
          end,
          label: hhmm(c.start),
          title,
          to,
          kind,
          maps: maps ?? [],
          approx: c.approx || undefined,
          plan: item.plan,
          order: order++,
        });
        void src;
      };

      if (item.stops?.length) {
        const n = item.stops.length;
        item.stops.forEach((s, si) => {
          if (isTbd(s)) return;
          const last = si === n - 1;
          const next = item.stops![si + 1]?.title;
          const arrives = /着$/.test(s.title.trim());
          push(
            s,
            s.time,
            s.placeId ?? item.placeId,
            itemAnchor(block, ii, si),
            s.title,
            !last && !arrives ? next : undefined,
            s.maps ?? (last ? item.maps : undefined),
            item.kind,
          );
        });
      } else {
        push(item, item.time, item.placeId, itemAnchor(block, ii), item.title ?? '', undefined, item.maps, item.kind);
      }
    });
  });

  return out
    .sort((a, b) => a.start - b.start || a.order - b.order)
    .map(({ order: _o, ...e }) => e);
}

/** 日ブロックID → 選ばれているプランID */
export type PlanChoice = Record<string, string>;

/** 日ごとのプランの定義（ブラウザへ渡す形と同じ） */
export interface PlanDef {
  /** 日ブロックID */
  b: string;
  d: string;
  def: string;
  opts: { id: string; l: string }[];
}

/** 保存された選択を、実在するプランだけに整える。未選択・不正な値は既定にする。 */
export function resolveChoice(plans: PlanDef[] | undefined, stored: Record<string, string> | null | undefined): PlanChoice {
  const out: PlanChoice = {};
  for (const p of plans ?? []) {
    const v = stored?.[p.b] ?? stored?.[p.d];
    out[p.b] = v && p.opts.some((o) => o.id === v) ? v : p.def;
  }
  return out;
}

/** 選ばれていないプランの予定を取り除く。次の予定・カウントダウン・進行中の判定は、必ずこの結果で行う。 */
export function activeEvents<T extends { block: string; plan?: string }>(events: T[], choice: PlanChoice): T[] {
  return events.filter((e) => !e.plan || choice[e.block] === e.plan);
}

export interface Now {
  /** 絶対時刻 */
  ms: number;
}

export type Phase = 'before' | 'during' | 'after';
export interface NextState {
  phase: Phase;
  /** 進行中（終了時刻内）または直前の予定 */
  current?: TripEvent;
  /** current が終了時刻内なら ongoing、それ以外（終了不明を含む）は last */
  currentKind?: 'ongoing' | 'last';
  next?: TripEvent;
  /** next までの分（切り上げ、0以上） */
  minutes?: number;
  /** next が、いまいる場所の暦で今日ではない日にある */
  nextIsTomorrow: boolean;
  /** いまいる場所のタイムゾーンと、その暦の今日 */
  tz: string;
  today: string;
  /** いまの場所の現地時刻（分） */
  localMinutes: number;
  placeId?: string;
}

/** いまの時刻から、直前の予定と次の予定を求める。 */
export function nextState(trip: Pick<Trip, 'start' | 'end' | 'homePlaceId'>, events: TripEvent[], ms: number): NextState {
  const home = placeOf(trip.homePlaceId ?? 'tokyo')!;
  // ちょうど開始時刻の予定は「始まった」とみなす（あと0分の次にはしない）
  let ci = -1;
  for (let i = 0; i < events.length; i++) if (events[i].start <= ms) ci = i;
  const current = ci >= 0 ? events[ci] : undefined;
  const next = events.find((e) => e.start > ms);
  const tz = current?.tz ?? next?.tz ?? home.tz;
  // 次の予定が先なら、すでに次の場所へ移動した後かもしれないので、近い方の場所を採る
  const here = current ? (next && next.start - ms < ms - current.start ? next.tz : current.tz) : tz;
  const lp = localParts(ms, here);

  let phase: Phase = 'during';
  if (!next) phase = 'after';
  else if (!current && lp.date < trip.start) phase = 'before';

  const ongoing = Boolean(current?.end && ms < current.end);
  return {
    phase,
    current,
    currentKind: current ? (ongoing ? 'ongoing' : 'last') : undefined,
    next,
    minutes: next ? Math.max(0, Math.ceil((next.start - ms) / 60_000)) : undefined,
    nextIsTomorrow: next ? next.date > lp.date : false,
    tz: here,
    today: lp.date,
    localMinutes: lp.minutes,
    placeId: (current && next ? (next.start - ms < ms - current.start ? next : current) : (current ?? next))?.placeId,
  };
}

/** ?today=YYYY-MM-DD&time=HH:MM で渡された日時を、絶対時刻にする。
 *  タイムゾーンは、その日の旅程がある場所のもの。旅程にない日は出発地。 */
export function overrideNow(trip: Trip, today: string, time?: string | null, realMs = Date.now()): number {
  const di = trip.days.findIndex((d) => d.date === today);
  const place = di >= 0 ? placeOf(dayPlaceId(trip, trip.days[di])) : undefined;
  const tz = place?.tz ?? placeOf(trip.homePlaceId ?? 'tokyo')!.tz;
  let minutes: number;
  const m = time?.match(/^(\d{1,2}):(\d{2})$/);
  if (m) minutes = Number(m[1]) * 60 + Number(m[2]);
  else minutes = localParts(realMs, tz).minutes;
  return zonedToUtc(today, minutes, tz);
}
