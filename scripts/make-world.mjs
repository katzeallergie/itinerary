// Natural Earth の国境データ（パブリックドメイン）を、軽いSVGパスに変換して src/data/world.json に書き出す。
// 使い方: node scripts/make-world.mjs <ne_50m_admin_0_countries.geojson> [許容誤差]
// 出典: https://www.naturalearthdata.com/ （Natural Earth, public domain）
import { readFileSync, writeFileSync } from 'node:fs';

const [src, tolArg] = process.argv.slice(2);
if (!src) throw new Error('GeoJSON のパスを指定してください');
const TOL = Number(tolArg ?? 1.1);
export const W = 3600; // 経度360° → 3600単位
const LAT_MAX = 83;
const LAT_MIN = -58; // 南極は除く

const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (Math.max(-85, Math.min(85, lat)) * Math.PI) / 360));
const k = W / (2 * Math.PI);
const X = (lon) => ((lon + 180) / 360) * W;
const Y0 = mercY(LAT_MAX);
const Y = (lat) => (Y0 - mercY(lat)) * k;
const H = Math.round(Y(LAT_MIN));

function dp(pts, tol) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0, idx = -1;
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-9;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

function ringPath(ring) {
  let pts = ring.map(([lon, lat]) => [X(lon), Y(Math.max(LAT_MIN - 1, lat))]);
  if (pts.every(([, y]) => y > H + 4)) return "";
  // 閉じた輪は始点＝終点で距離が測れないので、いちばん遠い点で2つに割ってから単純化する
  let far = 0, fd = -1;
  pts.forEach((p, i) => { const d = Math.hypot(p[0] - pts[0][0], p[1] - pts[0][1]); if (d > fd) { fd = d; far = i; } });
  pts = [...dp(pts.slice(0, far + 1), TOL), ...dp(pts.slice(far), TOL).slice(1)].map(([x, y]) => [Math.round(x), Math.round(y)]);
  const uniq = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  if (uniq.length < 4) { if (process.env.DBG) console.log("short", pts.length, uniq.length); return ""; }
  let d = `M${uniq[0][0]} ${uniq[0][1]}`;
  for (let i = 1; i < uniq.length; i++) d += `l${uniq[i][0] - uniq[i - 1][0]} ${uniq[i][1] - uniq[i - 1][1]}`;
  return d + 'z';
}

const gj = JSON.parse(readFileSync(src, 'utf8'));
const byCode = new Map();
for (const f of gj.features) {
  const p = f.properties;
  let a2 = p.ISO_A2_EH && p.ISO_A2_EH !== '-99' ? p.ISO_A2_EH : p.ISO_A2 !== '-99' ? p.ISO_A2 : p.WB_A2;
  if (!a2 || a2 === '-99') continue;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  const d = polys.map((poly) => poly.map(ringPath).join('')).join('');
  if (!d) continue;
  const e = byCode.get(a2) ?? { a2, name: p.NAME, d: '' };
  e.d += d;
  byCode.set(a2, e);
}
const out = {
  source: 'Natural Earth 1:50m Admin 0 – Countries (public domain), simplified',
  url: 'https://www.naturalearthdata.com/',
  w: W,
  h: H,
  // 経緯度 → x,y の変換（メルカトル図法）。クライアントでピンを置くのに使う
  proj: { w: W, latMax: LAT_MAX },
  countries: [...byCode.values()].sort((a, b) => a.a2.localeCompare(b.a2)),
};
writeFileSync(new URL('../src/data/world.json', import.meta.url), JSON.stringify(out));
console.log('countries', out.countries.length, 'size', JSON.stringify(out).length, 'H', H);
