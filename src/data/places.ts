// 地点の台帳。天気・時刻の判定・世界地図で共通に使う。
// 位置はどれも都市の中心付近（GPSは使わない）。weather:false の地点は天気を出さない。
export interface Place {
  id: string;
  roman: string;
  name: string;
  lat: number;
  lon: number;
  /** IANAタイムゾーン */
  tz: string;
  /** ISO 3166-1 alpha-2 */
  country: string;
  weather?: boolean;
}

const list: Place[] = [
  { id: 'tokyo', roman: 'Tokyo', name: '東京', lat: 35.68, lon: 139.77, tz: 'Asia/Tokyo', country: 'JP' },
  { id: 'narita', roman: 'Narita', name: '成田', lat: 35.77, lon: 140.39, tz: 'Asia/Tokyo', country: 'JP', weather: false },
  { id: 'abudhabi', roman: 'Abu Dhabi', name: 'アブダビ', lat: 24.43, lon: 54.65, tz: 'Asia/Dubai', country: 'AE', weather: false },
  { id: 'sydney', roman: 'Sydney', name: 'シドニー', lat: -33.87, lon: 151.21, tz: 'Australia/Sydney', country: 'AU' },
  { id: 'bangkok', roman: 'Bangkok', name: 'バンコク', lat: 13.76, lon: 100.5, tz: 'Asia/Bangkok', country: 'TH' },
  { id: 'phuket', roman: 'Phuket', name: 'プーケット', lat: 7.89, lon: 98.3, tz: 'Asia/Bangkok', country: 'TH' },
  { id: 'taipei', roman: 'Taipei', name: '台北', lat: 25.03, lon: 121.56, tz: 'Asia/Taipei', country: 'TW' },
  { id: 'wien', roman: 'Wien', name: 'ウィーン', lat: 48.21, lon: 16.37, tz: 'Europe/Vienna', country: 'AT' },
  { id: 'praha', roman: 'Praha', name: 'プラハ', lat: 50.08, lon: 14.43, tz: 'Europe/Prague', country: 'CZ' },
  { id: 'dresden', roman: 'Dresden', name: 'ドレスデン', lat: 51.05, lon: 13.74, tz: 'Europe/Berlin', country: 'DE' },
  { id: 'berlin', roman: 'Berlin', name: 'ベルリン', lat: 52.52, lon: 13.4, tz: 'Europe/Berlin', country: 'DE' },
  { id: 'munchen', roman: 'München', name: 'ミュンヘン', lat: 48.14, lon: 11.58, tz: 'Europe/Berlin', country: 'DE' },
  { id: 'fussen', roman: 'Füssen', name: 'フュッセン', lat: 47.57, lon: 10.7, tz: 'Europe/Berlin', country: 'DE' },
  { id: 'neuschwanstein', roman: 'Neuschwanstein', name: 'ノイシュヴァンシュタイン城', lat: 47.56, lon: 10.75, tz: 'Europe/Berlin', country: 'DE' },
  { id: 'salzburg', roman: 'Salzburg', name: 'ザルツブルク', lat: 47.8, lon: 13.04, tz: 'Europe/Vienna', country: 'AT' },
  { id: 'hallstatt', roman: 'Hallstatt', name: 'ハルシュタット', lat: 47.56, lon: 13.65, tz: 'Europe/Vienna', country: 'AT' },
  { id: 'milano', roman: 'Milano', name: 'ミラノ', lat: 45.46, lon: 9.19, tz: 'Europe/Rome', country: 'IT' },
  { id: 'roma', roman: 'Roma', name: 'ローマ', lat: 41.9, lon: 12.5, tz: 'Europe/Rome', country: 'IT' },
  { id: 'firenze', roman: 'Firenze', name: 'フィレンツェ', lat: 43.77, lon: 11.26, tz: 'Europe/Rome', country: 'IT' },
  { id: 'venezia', roman: 'Venezia', name: 'ヴェネツィア', lat: 45.44, lon: 12.32, tz: 'Europe/Rome', country: 'IT' },
  { id: 'como', roman: 'Lago di Como', name: 'コモ湖', lat: 45.98, lon: 9.28, tz: 'Europe/Rome', country: 'IT' },
];

export const places: Record<string, Place> = Object.fromEntries(list.map((p) => [p.id, p]));
export const placeOf = (id: string | null | undefined): Place | undefined => (id ? places[id] : undefined);
