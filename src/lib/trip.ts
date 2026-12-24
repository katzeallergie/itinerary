// 旅程データの型と、表示用の共通ヘルパー。

export type Kind = 'sight' | 'meal' | 'stay' | 'move' | 'ticket' | 'free';
export type Mode = 'rail' | 'bus' | 'flight' | 'other';

export interface MapLink {
  label: string;
  url: string;
}
export interface Badge {
  label: string;
  /** info: 公式時刻表など、予約ではない参考情報 */
  tone: 'ok' | 'warn' | 'tbd' | 'info';
}
/** 乗り換えなど、複数の地点をつなぐ移動の1地点 */
export interface Stop {
  time: string;
  title: string;
  note?: string;
  maps?: MapLink[];
  badge?: Badge;
  /** 次の地点までの所要時間 */
  gap?: string;
  /** この地点の場所（時刻のタイムゾーンと天気に使う）。省略すると日の既定 */
  placeId?: string;
}
export interface Item {
  kind: Kind;
  mode?: Mode;
  time?: string;
  title?: string;
  note?: string;
  badge?: Badge;
  maps?: MapLink[];
  stops?: Stop[];
  tbd?: boolean;
  /** この予定の場所。省略すると日の既定（出発の朝は出発地、など） */
  placeId?: string;
  /** 日に plans があるとき、この予定が属するプランのID。省略は全プランで共通 */
  plan?: string;
  /** プランを切り替えるスイッチをこの項目の下に出す */
  choose?: boolean;
}
/** 1日に複数の行動プランがあるとき、選べる案 */
export interface PlanOption {
  id: string;
  label: string;
}
export interface DayPlans {
  /** 初めて開いたときに選ばれているプラン */
  default: string;
  options: PlanOption[];
  /** 主要な時刻の比較（values はプランIDごとの表示） */
  compare?: { label: string; values: Record<string, string> }[];
  /** 比較カードの下の注意書き */
  note?: string;
}
export interface Day {
  /** YYYY-MM-DD（現地の日付） */
  date: string;
  dow: string;
  label: string;
  /** City.id。出発日・帰国日は null */
  city: string | null;
  /** 日の既定の場所。city が null の日（出発・帰国）で、国内でない場合に指定 */
  placeId?: string;
  /** 複数の行動プランから選ぶ日だけに付ける */
  plans?: DayPlans;
  items: Item[];
}
export interface City {
  id: string;
  /** 欧文名（大見出し用） */
  roman: string;
  /** 日本語名 */
  name: string;
  color: string;
  /** 見出しに出す期間の表記。省略すると日付から作る */
  dates?: string;
  /** places.ts の地点（時刻・天気に使う） */
  placeId?: string;
}
/** ヒーローの地図と行程リストに出す訪問地（訪問順） */
export interface RoutePoint {
  roman: string;
  name: string;
  lon: number;
  lat: number;
  /** 表示用の日付 */
  dates: string;
  /** 到着日。リストからこの日へジャンプする */
  date: string;
  /** places.ts の地点 */
  placeId?: string;
  /** 国コード（ISO 3166-1 alpha-2）。世界地図の塗りと国数に使う */
  countryCode?: string;
  /** 到着する City.id。同じ日に複数の都市がある日の区間を取り違えないために使う */
  cityId?: string;
}
export interface Theme {
  /** ヒーロー背景 */
  deep: string;
  /** ヒーロー上のアクセント（明るめ） */
  glow: string;
  /** 本文側のアクセント */
  accent: string;
  /** theme-color（ステータスバー） */
  themeColor: string;
}
export interface Trip {
  slug: string;
  /** ヒーローの大見出し（改行は \n） */
  title: string;
  eyebrow: string;
  tagline: string;
  description: string;
  /** 旅行日（YYYY-MM-DD） */
  start: string;
  end: string;
  dateLabel: string;
  nights: number;
  theme: Theme;
  cities: City[];
  route: RoutePoint[];
  days: Day[];
  footer: string;
  /** 出発地（city が null の日の既定）。省略時は tokyo */
  homePlaceId?: string;
  /** 旅の記録で日数を数え始める日。公式の日程の開始日（旅程には前日の出発便を含むことがある） */
  recordStart?: string;
}

export interface Section {
  key: string;
  type: 'depart' | 'city' | 'return';
  city?: City;
  days: Day[];
}

/** 連続する同じ都市の日をひとまとめにする */
export function sectionsOf(trip: Trip): Section[] {
  const out: Section[] = [];
  for (const day of trip.days) {
    const last = out[out.length - 1];
    if (last && (last.city?.id ?? null) === day.city) {
      last.days.push(day);
      continue;
    }
    const city = trip.cities.find((c) => c.id === day.city);
    const type = day.city ? 'city' : out.length === 0 ? 'depart' : 'return';
    out.push({ key: `s${out.length}`, type, city, days: [day] });
  }
  return out;
}

export const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const dayNum = (iso: string) => Number(iso.slice(8, 10));
export const monthNum = (iso: string) => Number(iso.slice(5, 7));

/** 表示用の時刻を「開始時刻（分）」に直す。読み取れなければ null（今いる場所の判定に使う） */
export function startMinutes(item: Item): number | null {
  const t = item.stops?.[0]?.time ?? item.time ?? '';
  if (t.startsWith('〜')) return null;
  const m = t.match(/(\d{1,2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 「14:00〜14:40」を開始と終了に分ける。「｜」以降はラベル扱い */
export function splitTime(raw?: string): { main: string; to?: string; tag?: string } {
  if (!raw) return { main: '' };
  const [t, tag] = raw.split(/\s*｜\s*/);
  const m = t.match(/^(.+?)([〜–])(.+)$/);
  if (m && m[1]) return { main: m[1], to: `${m[2]}${m[3]}`, tag };
  return { main: t, tag };
}

/** 本文中の「※要確認」を目印にするため、文を分割する */
export function splitNote(note: string): { text: string; flag: boolean }[] {
  return note
    .split(/(※[^。※]*?要確認|※要確認|※時刻は仮[^。]*)/)
    .filter(Boolean)
    .map((text) => ({ text, flag: /^※/.test(text) }));
}

/** 緯度経度を w×h の枠に収め、なめらかな1本の線のパス（SVG の d）にする */
export function projectRoute(route: RoutePoint[], w: number, h: number, pad: number) {
  const lat0 = route.reduce((s, p) => s + p.lat, 0) / route.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const raw = route.map((p) => ({ x: p.lon * k, y: -p.lat }));
  const minX = Math.min(...raw.map((p) => p.x));
  const maxX = Math.max(...raw.map((p) => p.x));
  const minY = Math.min(...raw.map((p) => p.y));
  const maxY = Math.max(...raw.map((p) => p.y));
  const s = Math.min((w - 2 * pad) / (maxX - minX || 1), (h - 2 * pad) / (maxY - minY || 1));
  const ox = (w - (maxX - minX) * s) / 2;
  const oy = (h - (maxY - minY) * s) / 2;
  const pts = raw.map((p) => ({ x: ox + (p.x - minX) * s, y: oy + (p.y - minY) * s }));
  const f = (n: number) => n.toFixed(1);
  // 各区間を、始点から始まる1本のベジェとして持つ（区間ごとに線を伸ばせるように）
  const cubic = (i: number) => {
    const p = pts[i];
    const p0 = pts[Math.max(i - 2, 0)];
    const p1 = pts[i - 1];
    const p3 = pts[Math.min(i + 1, pts.length - 1)];
    return `C${f(p1.x + (p.x - p0.x) / 6)} ${f(p1.y + (p.y - p0.y) / 6)} ${f(p.x - (p3.x - p1.x) / 6)} ${f(p.y - (p3.y - p1.y) / 6)} ${f(p.x)} ${f(p.y)}`;
  };
  const segs = pts.slice(1).map((_, k) => `M${f(pts[k].x)} ${f(pts[k].y)}${cubic(k + 1)}`);
  const d = `M${f(pts[0].x)} ${f(pts[0].y)}` + pts.slice(1).map((_, k) => cubic(k + 1)).join('');
  return { pts, d, segs };
}

export type Status = 'upcoming' | 'ongoing' | 'past';
export function statusOf(trip: Pick<Trip, 'start' | 'end'>, todayIso: string): Status {
  if (todayIso < trip.start) return 'upcoming';
  if (todayIso > trip.end) return 'past';
  return 'ongoing';
}
