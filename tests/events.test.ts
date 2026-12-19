import { describe, expect, it } from 'vitest';
import christmasDays from '../src/data/trips/2026-12-christmas-europe.days.json';
import { trips, tripBySlug } from '../src/data/trips';
import { buildEvents, itemAnchor, nextState, overrideNow, parseClock, blockIdsOf, type TripEvent } from '../src/lib/events';
import { zonedToUtc } from '../src/lib/time';
import type { Trip } from '../src/lib/trip';

const xmas = tripBySlug('2026-12-christmas-europe')!;
const italy = tripBySlug('2026-04-italy')!;
const xe = buildEvents(xmas);
const at = (date: string, hm: string, tz = 'Europe/Vienna') => {
  const [h, m] = hm.split(':').map(Number);
  return zonedToUtc(date, h * 60 + m, tz);
};

describe('parseClock', () => {
  it('開始・終了・頃・日付付き', () => {
    expect(parseClock('14:00〜14:40')).toMatchObject({ start: 840, end: 880 });
    expect(parseClock('7:45頃')).toMatchObject({ start: 465, approx: true });
    expect(parseClock('4/27 0:20')).toMatchObject({ start: 20, date: { m: 4, d: 27 } });
    expect(parseClock('〜08:30').start).toBeUndefined();
    expect(parseClock('夕方〜').start).toBeUndefined();
    expect(parseClock('—').start).toBeUndefined();
    expect(parseClock('〜16:00 ｜ 自由時間').start).toBeUndefined();
  });
});

describe('events', () => {
  it('IDは重複しない', () => {
    for (const t of trips) {
      const ids = buildEvents(t).map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
  it('stops は発着ごとに展開し、親の項目と重複させない', () => {
    const e = buildEvents(italy).filter((x) => x.block === 'd-2026-04-28' && x.title === 'ミラノ中央駅');
    expect(e).toHaveLength(1);
    expect(e[0].to).toBe('ローマ・テルミニ');
    expect(buildEvents(italy).some((x) => x.id === 'd-2026-04-28-i1')).toBe(false);
  });
  it('出発と到着は別のタイムゾーン（日本出発とウィーン到着）', () => {
    const dep = xe.find((e) => e.title.startsWith('羽田出発'))!;
    const arr = xe.find((e) => e.title === 'ウィーン到着')!;
    expect(dep.tz).toBe('Asia/Tokyo');
    expect(arr.tz).toBe('Europe/Vienna');
    expect(dep.start).toBe(Date.UTC(2026, 11, 19, 13, 45));
    expect(arr.start).toBe(Date.UTC(2026, 11, 20, 5, 20));
  });
  it('イタリア行きの日付をまたぐ乗り継ぎは停車点ごとのTZで解釈する', () => {
    const f = buildEvents(italy).filter((e) => e.block === 'd-2026-04-26');
    expect(f.map((e) => e.tz)).toEqual(['Asia/Tokyo', 'Asia/Dubai', 'Europe/Rome']);
    expect(f[1].date).toBe('2026-04-27');
    expect(f[1].start).toBe(Date.UTC(2026, 3, 26, 20, 20));
  });
  it('未定・時刻なし・自由記述は予定に入らない', () => {
    expect(xe.some((e) => e.title.includes('機内泊'))).toBe(false);
    expect(xe.every((e) => Number.isFinite(e.start))).toBe(true);
  });
  it('同じ日付が2ブロックあってもアンカーは別', () => {
    const ids = blockIdsOf(italy);
    expect(ids).toContain('d-2026-04-30');
    expect(ids).toContain('d-2026-04-30-2');
    expect(itemAnchor('d-2026-04-30-2', 1, 0)).toBe('d-2026-04-30-2-i1-s0');
  });
});

describe('nextState: ?today=2026-12-21&time=14:30', () => {
  const ms = overrideNow(xmas, '2026-12-21', '14:30');
  const s = nextState(xmas, xe, ms);
  it('days.json から独立に期待した次の予定（15:00 旧市街広場 天文時計）', () => {
    const day = christmasDays.days.find((d) => d.date === '2026-12-21')!;
    const expected = day.items.find((i) => i.time === '15:00')!;
    expect(s.next?.label).toBe('15:00');
    expect(s.next?.title).toBe(expected.title);
    expect(s.minutes).toBe(30);
    expect(s.phase).toBe('during');
    expect(s.nextIsTomorrow).toBe(false);
  });
  it('進行中は 14:00〜14:40 のカンティーナ（14:30時点）', () => {
    expect(s.current?.label).toBe('14:00');
    expect(s.currentKind).toBe('ongoing');
  });
  it('端末のTZが東京でもウィーンでも同じ（現在時刻は絶対時刻で渡す）', () => {
    const prev = process.env.TZ;
    for (const tz of ['Asia/Tokyo', 'Europe/Vienna', 'America/Los_Angeles']) {
      process.env.TZ = tz;
      const r = nextState(xmas, xe, overrideNow(xmas, '2026-12-21', '14:30'));
      expect(r.next?.id).toBe(s.next?.id);
    }
    process.env.TZ = prev;
  });
});

describe('nextState: 境界', () => {
  const ev = (id: string, start: number, extra: Partial<TripEvent> = {}): TripEvent => ({ id, block: 'd', date: '2026-12-21', tz: 'Europe/Vienna', start, label: '', title: id, kind: 'sight', maps: [], ...extra });
  const trip = { start: '2026-12-21', end: '2026-12-22', homePlaceId: 'tokyo' } as Pick<Trip, 'start' | 'end' | 'homePlaceId'>;
  const T = at('2026-12-21', '10:00');

  it('時刻ちょうどは始まった扱い。1分前は次の予定（あと1分）', () => {
    const e = [ev('a', T), ev('b', T + 3600_000)];
    expect(nextState(trip, e, T).current?.id).toBe('a');
    expect(nextState(trip, e, T).next?.id).toBe('b');
    const s = nextState(trip, e, T - 60_000);
    expect(s.next?.id).toBe('a');
    expect(s.minutes).toBe(1);
  });
  it('残り分は負にならず、秒は切り上げ', () => {
    const e = [ev('a', T)];
    expect(nextState(trip, e, T - 1).minutes).toBe(1);
    expect(nextState(trip, e, T + 5000).minutes).toBeUndefined();
  });
  it('同時刻の予定は両方残り、重複しない', () => {
    const e = [ev('a', T), ev('b', T)];
    const s = nextState(trip, e, T - 1);
    expect(s.next?.id).toBe('a');
    expect(nextState(trip, e, T).next).toBeUndefined();
  });
  it('終了不明なら「直前の予定」。滞在中とは断定しない', () => {
    const s = nextState(trip, [ev('a', T), ev('b', T + 7200_000)], T + 1800_000);
    expect(s.currentKind).toBe('last');
  });
  it('乗換中は次の発着（時刻と駅）が次', () => {
    const e = buildEvents(italy).filter((x) => x.block === 'd-2026-04-28');
    const ms = at('2026-04-28', '12:00', 'Europe/Rome');
    const s = nextState(italy, buildEvents(italy), ms);
    expect(s.current?.title).toBe('ミラノ中央駅');
    expect(s.next?.title).toBe('ローマ・テルミニ');
    expect(s.next?.label).toBe('14:30');
    expect(e.length).toBeGreaterThan(0);
  });
  it('最終予定のあと、翌日の最初の確定予定は「明日」', () => {
    const e = buildEvents(xmas);
    const s = nextState(xmas, e, at('2026-12-20', '23:30'));
    expect(s.nextIsTomorrow).toBe(true);
    expect(s.next?.date).toBe('2026-12-21');
  });
  it('旅行前は before、旅行終了後は after', () => {
    expect(nextState(xmas, xe, at('2026-12-10', '12:00')).phase).toBe('before');
    expect(nextState(xmas, xe, at('2026-12-30', '12:00')).phase).toBe('after');
    expect(nextState(xmas, xe, at('2026-12-30', '12:00')).next).toBeUndefined();
  });
  it('旅行初日の朝は旅行中（出発便が次）', () => {
    const s = nextState(xmas, xe, zonedToUtc('2026-12-19', 9 * 60, 'Asia/Tokyo'));
    expect(s.phase).toBe('during');
    expect(s.next?.title).toContain('羽田出発');
  });
  it('未定だけの日は次の確定予定へ（その日に確定が無ければ飛ばす）', () => {
    const tbd: Trip = { ...xmas, days: [{ date: '2026-12-21', dow: '月', label: '', city: 'praha', items: [{ kind: 'sight', time: '10:00', title: '未定', tbd: true }] }, { date: '2026-12-22', dow: '火', label: '', city: 'dresden', items: [{ kind: 'sight', time: '09:00', title: '確定' }] }] };
    const s = nextState(tbd, buildEvents(tbd), at('2026-12-21', '08:00'));
    expect(s.next?.title).toBe('確定');
    expect(s.nextIsTomorrow).toBe(true);
  });
  it('夏時間の日でも1時間ぶん狂わない', () => {
    const dst: Trip = { ...italy, days: [{ date: '2026-03-29', dow: '日', label: '', city: 'roma', items: [{ kind: 'sight', time: '04:00', title: 'x' }] }] };
    const e = buildEvents(dst);
    expect(e[0].start).toBe(Date.UTC(2026, 2, 29, 2, 0)); // CEST(+02:00)
  });
  it('画面復帰（時刻が飛んでも）再計算で正しい次に戻る', () => {
    const a = nextState(xmas, xe, at('2026-12-21', '08:00'));
    const b = nextState(xmas, xe, at('2026-12-21', '16:00'));
    expect(b.next!.start).toBeGreaterThan(a.next!.start);
    expect(b.next!.start).toBeGreaterThan(at('2026-12-21', '16:00'));
  });
});
