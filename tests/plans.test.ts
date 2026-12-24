import { describe, expect, it } from 'vitest';
import { tripBySlug } from '../src/data/trips';
import { activeEvents, blockIdsOf, buildEvents, nextState, resolveChoice, type PlanDef } from '../src/lib/events';
import { clientTrip } from '../src/lib/clientData';
import { zonedToUtc } from '../src/lib/time';

const xmas = tripBySlug('2026-12-christmas-europe')!;
const all = buildEvents(xmas);
const at = (date: string, hm: string, tz = 'Europe/Vienna') => {
  const [h, m] = hm.split(':').map(Number);
  return zonedToUtc(date, h * 60 + m, tz);
};
const ct = clientTrip(xmas);
const plans = ct.plans as PlanDef[];
const block = plans[0].b;
const A = { [block]: 'a' };
const B = { [block]: 'b' };
const pick = (c: Record<string, string>) => activeEvents(all, c);

describe('12/26 のプラン', () => {
  it('プランがあるのは12/26だけ', () => {
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ d: '2026-12-26', def: 'a' });
    expect(blockIdsOf(xmas)).toContain(block);
    expect(all.filter((e) => e.plan).every((e) => e.date === '2026-12-26')).toBe(true);
  });

  it('既定は「早めに帰る」。保存の値が不正・未選択でも既定に戻る', () => {
    expect(resolveChoice(plans, null)[block]).toBe('a');
    expect(resolveChoice(plans, { '2026-12-26': 'b' })[block]).toBe('b');
    expect(resolveChoice(plans, { [block]: 'b' })[block]).toBe('b');
    expect(resolveChoice(plans, { '2026-12-26': 'zzz' })[block]).toBe('a');
    expect(resolveChoice(undefined, { x: 'b' })).toEqual({});
  });

  it('選ばれていないプランの予定は混ざらない', () => {
    const a = pick(A);
    const b = pick(B);
    expect(a.some((e) => e.plan === 'b')).toBe(false);
    expect(b.some((e) => e.plan === 'a')).toBe(false);
    // 共通の予定（11:30まで）は両方に入る
    const common = (xs: typeof all) => xs.filter((e) => e.date === '2026-12-26' && !e.plan).map((e) => e.id);
    expect(common(a)).toEqual(common(b));
    expect(common(a).length).toBeGreaterThan(8);
    // ほかの日は変わらない
    expect(a.filter((e) => e.date !== '2026-12-26')).toEqual(b.filter((e) => e.date !== '2026-12-26'));
  });

  it('次の予定がプランで切り替わる（12:40時点：A はバス、B はアルプ湖の散策中）', () => {
    const now = at('2026-12-26', '12:40');
    const sa = nextState(xmas, pick(A), now);
    const sb = nextState(xmas, pick(B), now);
    expect(sa.next?.label).toBe('12:45');
    expect(sa.next?.plan).toBe('a');
    expect(sa.minutes).toBe(5);
    expect(sb.current?.label).toBe('12:20');
    expect(sb.currentKind).toBe('ongoing');
    expect(sb.next?.label).toBe('12:45'); // B の昼食（12:45〜13:20）
    expect(sb.next?.plan).toBe('b');
  });

  it('11:30 の直前は共通、ちょうどからはプランごとの「下山」', () => {
    const before = at('2026-12-26', '11:20');
    expect(nextState(xmas, pick(A), before).next?.label).toBe('11:30');
    expect(nextState(xmas, pick(B), before).next?.label).toBe('11:30');
    const sa = nextState(xmas, pick(A), at('2026-12-26', '11:31'));
    const sb = nextState(xmas, pick(B), at('2026-12-26', '11:31'));
    expect(sa.next?.label).toBe('12:00');
    expect(sb.next?.label).toBe('11:50');
  });

  it('公式の時刻が比較カードと一致する（A/B の列車）', () => {
    const labels = (c: Record<string, string>) => pick(c).filter((e) => e.date === '2026-12-26').map((e) => `${e.label} ${e.title}`);
    const a = labels(A);
    const b = labels(B);
    for (const t of ['13:20 フュッセン発', '15:19 ミュンヘン中央駅着', '16:55 ミュンヘン中央駅発（RE5 79033）', '18:46 ザルツブルク中央駅着']) expect(a).toContain(t);
    for (const t of ['14:20 フュッセン発', '16:19 ミュンヘン中央駅着', '17:55 ミュンヘン中央駅発（RE5 79037）', '19:46 ザルツブルク中央駅着']) expect(b).toContain(t);
    const day = xmas.days.find((d) => d.date === '2026-12-26')!;
    for (const row of day.plans!.compare!) {
      expect(a.join('|')).toContain(row.values.a);
      expect(b.join('|')).toContain(row.values.b);
    }
  });

  it('A の最後のあと（ザルツブルク着後）の次は夕食。B の予定は混ざらない', () => {
    const s = nextState(xmas, pick(A), at('2026-12-26', '19:20'));
    expect(s.next?.label).toBe('19:45');
    expect(s.next?.plan).toBe('a');
  });

  it('朝（07:00）はどちらでも同じ次の予定', () => {
    const now = at('2026-12-26', '07:25', 'Europe/Berlin');
    expect(nextState(xmas, pick(A), now).next?.id).toBe(nextState(xmas, pick(B), now).next?.id);
  });

  it('12/25 の翌日準備と12/29 の羽田着が日付つきで読める', () => {
    expect(all.some((e) => e.date === '2026-12-25' && e.title.includes('Bayern-Ticket'))).toBe(true);
    const arrive = all.find((e) => e.title.startsWith('羽田に到着'))!;
    expect(arrive.start).toBe(Date.UTC(2026, 11, 29, 21, 55)); // 12/30 06:55 JST
  });
});
