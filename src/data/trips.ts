import type { Trip, Day, City } from '../lib/trip';
import christmasData from './trips/2026-12-christmas-europe.days.json';
import italyData from './trips/2026-04-italy.days.json';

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

/** 新しい旅程が上に来る */
export const trips: Trip[] = [christmas, italy].sort((a, b) => b.start.localeCompare(a.start));
export const tripBySlug = (slug: string) => trips.find((t) => t.slug === slug);
