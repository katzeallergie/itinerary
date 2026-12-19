import type { Trip, Day, City } from '../lib/trip';
import christmasData from './trips/2026-12-christmas-europe.days.json';
import italyData from './trips/2026-04-italy.days.json';
import sydneyData from './trips/2025-08-sydney.days.json';
import thailandData from './trips/2024-08-thailand.days.json';
import taiwanData from './trips/2023-08-taiwan.days.json';

const christmas: Trip = {
  slug: '2026-12-christmas-europe',
  title: 'Christmas\nMitteleuropa',
  eyebrow: 'Christmas Rail Journey · Mitteleuropa × Germany Crossing',
  tagline: '鉄道でめぐる、クリスマスマーケットの旅',
  description: 'ウィーン、プラハ、ドレスデン、ベルリン、ミュンヘン、ザルツブルク、ハルシュタットを鉄道でめぐる、10泊のクリスマス旅行のしおり。',
  start: '2026-12-19',
  end: '2026-12-29',
  dateLabel: '2026.12.19 土 — 12.29 火',
  nights: 10,
  theme: { deep: '#11302A', glow: '#F0A8B4', accent: '#B3263E', themeColor: '#11302A' },
  cities: [
    { id: 'wien', placeId: 'wien', roman: 'Wien', name: 'ウィーン', color: '#B3263E' },
    { id: 'praha', placeId: 'praha', roman: 'Praha', name: 'プラハ', color: '#B9741F' },
    { id: 'dresden', placeId: 'dresden', roman: 'Dresden', name: 'ドレスデン', color: '#2F6F5E' },
    { id: 'berlin', placeId: 'berlin', roman: 'Berlin', name: 'ベルリン', color: '#3C5A99' },
    { id: 'munchen', placeId: 'munchen', roman: 'München', name: 'ミュンヘン', color: '#7A3B7A' },
    { id: 'salzburg', placeId: 'salzburg', roman: 'Salzburg', name: 'ザルツブルク', color: '#1C7C8A' },
    { id: 'hallstatt', placeId: 'hallstatt', roman: 'Hallstatt', name: 'ハルシュタット', color: '#4C6574' },
  ],
  route: [
    { roman: 'Wien', name: 'ウィーン', lon: 16.37, lat: 48.21, dates: '12/20', date: '2026-12-20', placeId: 'wien', countryCode: 'AT', cityId: 'wien' },
    { roman: 'Praha', name: 'プラハ', lon: 14.43, lat: 50.08, dates: '12/21', date: '2026-12-21', placeId: 'praha', countryCode: 'CZ', cityId: 'praha' },
    { roman: 'Dresden', name: 'ドレスデン', lon: 13.74, lat: 51.05, dates: '12/22', date: '2026-12-22', placeId: 'dresden', countryCode: 'DE', cityId: 'dresden' },
    { roman: 'Berlin', name: 'ベルリン', lon: 13.4, lat: 52.52, dates: '12/23', date: '2026-12-23', placeId: 'berlin', countryCode: 'DE', cityId: 'berlin' },
    { roman: 'München', name: 'ミュンヘン', lon: 11.58, lat: 48.14, dates: '12/24–25', date: '2026-12-24', placeId: 'munchen', countryCode: 'DE', cityId: 'munchen' },
    { roman: 'Salzburg', name: 'ザルツブルク', lon: 13.04, lat: 47.8, dates: '12/26', date: '2026-12-26', placeId: 'salzburg', countryCode: 'AT', cityId: 'salzburg' },
    { roman: 'Hallstatt', name: 'ハルシュタット', lon: 13.65, lat: 47.56, dates: '12/27', date: '2026-12-27', placeId: 'hallstatt', countryCode: 'AT', cityId: 'hallstatt' },
    { roman: 'Wien', name: 'ウィーン', lon: 16.37, lat: 48.21, dates: '12/28', date: '2026-12-28', placeId: 'wien', countryCode: 'AT', cityId: 'wien' },
  ],
  days: christmasData.days as Day[],
  footer: 'HANEDA (RJTT) ⇄ WIEN (LOWW) · ANA · Handwritten for a Central European Christmas, 2026',
};

const italy: Trip = {
  slug: '2026-04-italy',
  title: 'Italia\n2026',
  eyebrow: 'Milano · Roma · Firenze · Venezia · Lago di Como',
  tagline: '春のイタリアを、美術館とチケットの予約つきで',
  description: 'ミラノ、ローマ、フィレンツェ、ヴェネツィア、コモ湖をめぐる、2026年春のイタリア旅行のしおり。',
  start: '2026-04-26',
  recordStart: '2026-04-27',
  end: '2026-05-08',
  dateLabel: '2026.4.27 — 5.8',
  nights: 11,
  theme: { deep: '#0E3145', glow: '#9FD3E8', accent: '#1F6F9B', themeColor: '#0E3145' },
  cities: (italyData.cities as (City & { dates: string })[]).map((c) => ({
    id: c.id,
    roman: c.roman,
    name: c.name,
    color: c.color,
    dates: c.dates,
    placeId: ({ 'milano-1': 'milano', roma: 'roma', firenze: 'firenze', venezia: 'venezia', milano: 'milano' } as Record<string, string>)[c.id],
  })),
  route: [
    { roman: 'Milano', name: 'ミラノ', lon: 9.19, lat: 45.46, dates: '4/27', date: '2026-04-27', placeId: 'milano', countryCode: 'IT', cityId: 'milano-1' },
    { roman: 'Roma', name: 'ローマ', lon: 12.5, lat: 41.9, dates: '4/28–30', date: '2026-04-28', placeId: 'roma', countryCode: 'IT', cityId: 'roma' },
    { roman: 'Firenze', name: 'フィレンツェ', lon: 11.26, lat: 43.77, dates: '4/30–5/3', date: '2026-04-30', placeId: 'firenze', countryCode: 'IT', cityId: 'firenze' },
    { roman: 'Venezia', name: 'ヴェネツィア', lon: 12.32, lat: 45.44, dates: '5/3–5', date: '2026-05-03', placeId: 'venezia', countryCode: 'IT', cityId: 'venezia' },
    { roman: 'Milano', name: 'ミラノ', lon: 9.19, lat: 45.46, dates: '5/5–6', date: '2026-05-05', placeId: 'milano', countryCode: 'IT', cityId: 'milano' },
    { roman: 'Lago di Como', name: 'コモ湖', lon: 9.28, lat: 45.98, dates: '5/7', date: '2026-05-07', placeId: 'como', countryCode: 'IT', cityId: 'milano' },
  ],
  days: italyData.days as Day[],
  footer: 'Italia 2026',
};

const note = '日付と行き先だけの、ざっくりした記録です。細かい時刻や場所は、思い出したら足します。';

const sydney: Trip = {
  slug: '2025-08-sydney',
  title: 'Sydney\n2025',
  eyebrow: 'Sydney · Whale watching · Blue Mountains',
  tagline: '鯨ツアーとルナパーク、ブルーマウンテンズ',
  description: '2025年8月、羽田からシドニーへ。鯨ツアー、ルナパーク、シドニー大学、ブルーマウンテンズをめぐった旅の記録。',
  start: '2025-08-07',
  end: '2025-08-13',
  dateLabel: '2025.8.7 木 — 8.13 水',
  nights: 6,
  theme: { deep: '#10384A', glow: '#8FD6E8', accent: '#0E7490', themeColor: '#10384A' },
  cities: sydneyData.cities.map((c) => ({ ...c, placeId: 'sydney' })),
  route: [{ roman: 'Sydney', name: 'シドニー', lon: 151.21, lat: -33.87, dates: '8/8–13', date: '2025-08-08', placeId: 'sydney', countryCode: 'AU', cityId: 'sydney' }],
  days: sydneyData.days as Day[],
  footer: `HANEDA (HND) ⇄ SYDNEY (SYD) · ${note}`,
};

const thailand: Trip = {
  slug: '2024-08-thailand',
  title: 'Thailand\n2024',
  eyebrow: 'Bangkok · Phuket · Phi Phi Islands',
  tagline: 'バンコクからプーケットへ。ピピ島とトラ',
  description: '2024年8月、バンコクとプーケットをめぐった旅の記録。カロンビーチ、ピピ島ツアー、タイガーキングダム。',
  start: '2024-08-08',
  end: '2024-08-13',
  dateLabel: '2024.8.8 木 — 8.13 火',
  nights: 5,
  theme: { deep: '#3B2A12', glow: '#F2C46B', accent: '#B45309', themeColor: '#3B2A12' },
  cities: thailandData.cities.map((c) => ({ ...c, placeId: c.id })),
  route: [
    { roman: 'Bangkok', name: 'バンコク', lon: 100.5, lat: 13.76, dates: '8/8–9', date: '2024-08-08', placeId: 'bangkok', countryCode: 'TH', cityId: 'bangkok' },
    { roman: 'Phuket', name: 'プーケット', lon: 98.3, lat: 7.89, dates: '8/10–12', date: '2024-08-10', placeId: 'phuket', countryCode: 'TH', cityId: 'phuket' },
  ],
  days: thailandData.days as Day[],
  footer: `Thailand 2024 · ${note}`,
};

const taiwan: Trip = {
  slug: '2023-08-taiwan',
  title: 'Taiwan\n2023',
  eyebrow: 'Taipei · Shilin Night Market · Jiufen',
  tagline: '夜市と十分・九份、マンゴーの3日間',
  description: '2023年8月、台湾へ。士林夜市、十分・九份、マンゴーを楽しんだ旅の記録。',
  start: '2023-08-12',
  end: '2023-08-14',
  dateLabel: '2023.8.12 土 — 8.14 月',
  nights: 2,
  theme: { deep: '#2B2A4C', glow: '#F6C177', accent: '#6D5BD0', themeColor: '#2B2A4C' },
  cities: taiwanData.cities.map((c) => ({ ...c, placeId: 'taipei' })),
  route: [{ roman: 'Taipei', name: '台北', lon: 121.56, lat: 25.03, dates: '8/12–14', date: '2023-08-12', placeId: 'taipei', countryCode: 'TW', cityId: 'taipei' }],
  days: taiwanData.days as Day[],
  footer: `Taiwan 2023 · ${note}`,
};

/** 新しい旅程が上に来る */
export const trips: Trip[] = [christmas, italy, sydney, thailand, taiwan].sort((a, b) => b.start.localeCompare(a.start));
export const tripBySlug = (slug: string) => trips.find((t) => t.slug === slug);
