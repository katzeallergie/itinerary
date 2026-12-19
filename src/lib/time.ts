// 「現地の日付＋時刻＋IANAタイムゾーン」と絶対時刻（UTCミリ秒）の相互変換。
// 端末のタイムゾーンには一切依存しない（Intl に tz を明示して計算する）。

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    fmtCache.set(tz, f);
  }
  return f;
}

export interface LocalParts {
  /** YYYY-MM-DD（その地点の暦） */
  date: string;
  /** 0時からの分 */
  minutes: number;
  /** 曜日 0=日 */
  dow: number;
}

/** ある絶対時刻を、その地点の壁時計（UTCとして読んだミリ秒）にして返す */
function wallAsUtc(utcMs: number, tz: string): number {
  const p: Record<string, number> = {};
  for (const { type, value } of fmt(tz).formatToParts(new Date(utcMs))) {
    if (type !== 'literal') p[type] = Number(value);
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

export function localParts(utcMs: number, tz: string): LocalParts {
  const w = new Date(wallAsUtc(utcMs, tz));
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${w.getUTCFullYear()}-${pad(w.getUTCMonth() + 1)}-${pad(w.getUTCDate())}`,
    minutes: w.getUTCHours() * 60 + w.getUTCMinutes(),
    dow: w.getUTCDay(),
  };
}

/** 現地の日付（YYYY-MM-DD）と0時からの分を、絶対時刻（UTCミリ秒）にする。
 *  夏時間の切り替えで同じ壁時計が2回ある時刻は早い方、存在しない時刻は進めた側に倒す。 */
export function zonedToUtc(date: string, minutes: number, tz: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, 0, 0) + minutes * 60_000;
  const offsetAt = (t: number) => wallAsUtc(t, tz) - t;
  const before = offsetAt(wall - 86_400_000);
  const after = offsetAt(wall + 86_400_000);
  const candidates = [...new Set([before, after])].map((o) => wall - o).filter((t) => wallAsUtc(t, tz) === wall);
  if (candidates.length) return Math.min(...candidates);
  return wall - before; // 存在しない時刻（春の切り替え）
}

export const addDays = (iso: string, n: number): string => {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
};

/** 両端を含む日数 */
export const daysInclusive = (a: string, b: string): number => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000) + 1;

export const hhmm = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
