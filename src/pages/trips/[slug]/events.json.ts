import type { APIRoute } from 'astro';
import { trips } from '../../../data/trips';
import { clientTrip } from '../../../lib/clientData';

export function getStaticPaths() {
  return trips.map((trip) => ({ params: { slug: trip.slug }, props: { trip } }));
}

// トップの「次の予定」が使う、その旅の予定データ（詳細ページにも同じものを埋め込んである）
export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(clientTrip(props.trip)), { headers: { 'content-type': 'application/json; charset=utf-8' } });
