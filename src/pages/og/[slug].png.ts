import sharp from 'sharp';
import type { APIRoute } from 'astro';
import { trips } from '../../data/trips';
import { projectRoute, type Trip } from '../../lib/trip';

// 共有したときに出るカード画像（1200×630）。日本語フォントがビルド環境に依存しないよう、欧文と数字だけで組む。
export function getStaticPaths() {
  return trips.map((trip) => ({ params: { slug: trip.slug }, props: { trip } }));
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export const GET: APIRoute = async ({ props }) => {
  const trip = props.trip as Trip;
  const { pts, d } = projectRoute(trip.route, 380, 480, 34);
  const [lines, ymd] = [trip.title.split('\n'), `${trip.start.replaceAll('-', '.')} — ${trip.end.slice(5).replace('-', '.')}`];
  const size = 128;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <rect width="1200" height="630" fill="${trip.theme.deep}"/>
  <g transform="translate(760 75)">
    <path d="${d}" fill="none" stroke="${trip.theme.glow}" stroke-width="5" stroke-linecap="round" opacity="0.9"/>
    ${pts.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="11" fill="${trip.theme.glow}"/>`).join('')}
  </g>
  ${lines.map((l, i) => `<text x="72" y="${250 + i * (size * 0.95)}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" fill="#F4F6F5">${escape(l)}</text>`).join('')}
  <text x="76" y="${250 + lines.length * (size * 0.95) + 30}" font-family="Helvetica, Arial, sans-serif" font-size="36" font-weight="700" fill="#F4F6F5">${escape(ymd)}</text>
  <text x="76" y="570" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#F4F6F5" opacity="0.6">itinerary.kotcore.dev</text>
</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return new Response(png, { headers: { 'content-type': 'image/png' } });
};
