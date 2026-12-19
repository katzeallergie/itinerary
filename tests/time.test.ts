import { describe, expect, it } from 'vitest';
import { addDays, daysInclusive, localParts, zonedToUtc } from '../src/lib/time';

describe('time', () => {
  it('東京の0時とウィーンの0時は同じ暦日でも絶対時刻が違う', () => {
    expect(zonedToUtc('2026-12-21', 0, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 20, 15, 0));
    expect(zonedToUtc('2026-12-21', 0, 'Europe/Vienna')).toBe(Date.UTC(2026, 11, 20, 23, 0));
  });
  it('往復して同じ現地時刻に戻る（端末のTZに依存しない）', () => {
    const ms = zonedToUtc('2026-04-27', 7 * 60 + 45, 'Europe/Rome');
    expect(localParts(ms, 'Europe/Rome')).toMatchObject({ date: '2026-04-27', minutes: 465 });
    expect(localParts(ms, 'Asia/Tokyo')).toMatchObject({ date: '2026-04-27', minutes: 14 * 60 + 45 });
  });
  it('日付境界: 東京の1時は前日のUTC', () => {
    const ms = zonedToUtc('2026-12-19', 60, 'Asia/Tokyo');
    expect(new Date(ms).toISOString()).toBe('2026-12-18T16:00:00.000Z');
    expect(localParts(ms, 'Europe/Vienna').date).toBe('2026-12-18');
  });
  it('夏時間の終わり（2026-10-25）は、2回ある2:30のうち早い方', () => {
    const ms = zonedToUtc('2026-10-25', 150, 'Europe/Vienna');
    expect(new Date(ms).toISOString()).toBe('2026-10-25T00:30:00.000Z'); // +02:00
    expect(localParts(ms + 3600_000, 'Europe/Vienna').minutes).toBe(150); // 1時間後にもう一度2:30
  });
  it('夏時間の始まり（2026-03-29）に存在しない2:30は進めた側', () => {
    const ms = zonedToUtc('2026-03-29', 150, 'Europe/Vienna');
    expect(localParts(ms, 'Europe/Vienna').minutes).toBe(210);
  });
  it('日付計算', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysInclusive('2026-04-27', '2026-05-08')).toBe(12);
  });
});
