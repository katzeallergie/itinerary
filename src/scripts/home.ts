// トップ: 旅行中なら次の予定、世界地図（ズーム・地点選択）、旅の記録。
import { recordOf } from '../lib/geo';
import type { ClientTrip } from '../lib/clientData';
import { fromClient, overrideNowClient } from '../lib/clientEvents';
import { nextState } from '../lib/events';
import type { Trip } from '../lib/trip';
import { eventWeather } from './weather-ui';
import { panelHTML } from './panel';
import { $, $$, esc, md, reduced } from './util';

interface Box { x: number; y: number; w: number; h: number }
const pad = (n: number) => String(n).padStart(2, '0');

export function initHome(): void {
  const params = new URLSearchParams(location.search);
  const d = new Date();
  // 旅の「今日」は端末の日付。?today= で、その日に見たときの表示を確認できる
  const today = params.get('today') ?? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const between = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

  // ---- 表紙カードの状態 ----
  $$('.card').forEach((card) => {
    const { start = '', end = '' } = card.dataset;
    const status = $('[data-status]', card);
    if (!status) return;
    if (today < start) status.textContent = `出発まで${between(today, start)}日`;
    else if (today <= end) status.textContent = '旅行中';
    else {
      status.textContent = '旅の記録';
      card.classList.add('is-past');
    }
  });

  // ---- 地図: 終わった旅は実線、これからは破線 ----
  $$('.rt').forEach((g) => g.classList.toggle('is-past', (g.dataset.end ?? '') < today));
  $$('.maptrips [data-zoom]').forEach((b) => {
    const t = $('.card', document) && $$('.card').find((c) => c.getAttribute('href') === `/trips/${b.dataset.zoom}/`);
    if (t) b.dataset.state = t.classList.contains('is-past') ? 'past' : 'next';
  });
  initMap(today);

  // ---- 旅の記録 ----
  const rec = $('[data-record]');
  const body = $('[data-rec-body]');
  if (rec && body) {
    const trips = JSON.parse(rec.dataset.record ?? '[]') as Trip[];
    const r = recordOf(trips, today);
    if (!r.trips) {
      body.innerHTML = '<p class="rec-empty">まだ終わった旅はありません。最初の旅が終わると、ここに記録が貯まります。</p>';
    } else {
      body.innerHTML = [
        ['旅', r.trips, '回'],
        ['訪れた国', r.countries, 'か国'],
        ['延べ日数', r.days, '日'],
        ['概算の距離', r.km.toLocaleString('ja-JP'), 'km'],
      ]
        .map(([k, v, u]) => `<div><dt>${k}</dt><dd><b>${v}</b><span>${u}</span></dd></div>`)
        .join('');
      body.className = 'rec-body stats';
    }
  }

  // ---- 旅行中なら、次の予定を先頭に ----
  void initNext(params, today);
}

async function initNext(params: URLSearchParams, today: string): Promise<void> {
  const host = $('[data-home-next]');
  if (!host) return;
  const cards = $$('.card').filter((c) => (c.dataset.start ?? '') <= today && today <= (c.dataset.end ?? ''));
  if (!cards.length) return;
  const slug = cards[0].getAttribute('href')!.split('/')[2];
  try {
    const ct = (await (await fetch(`/trips/${slug}/events.json`)).json()) as ClientTrip;
    const events = ct.events.map(fromClient);
    const fixed = params.get('today') ? overrideNowClient(ct, params.get('today')!, params.get('time'), Date.now()) : null;
    const now = () => fixed ?? Date.now();
    const render = () => {
      const s = nextState({ start: ct.start, end: ct.end }, events, now());
      host.hidden = false;
      host.innerHTML = `<p class="home-now-t"><a href="/trips/${slug}/">${esc(ct.title)}</a></p>${panelHTML(ct, s, now(), { mode: 'home', slug })}`;
      const e = s.next && ct.events.find((x) => x.id === s.next!.id);
      if (e) void eventWeather(ct, e).then((h) => h && ($('[data-now-wx]', host)!.innerHTML = h)).catch(() => {});
    };
    render();
    if (fixed === null) {
      setInterval(render, 30_000);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
    }
  } catch {
    /* 圏外で events.json が無いときは、次の予定を出さずに一覧だけ見せる */
  }
}

function initMap(today: string): void {
  const svg = $<SVGSVGElement>('[data-svg]');
  const pop = $('[data-pop]');
  const map = $('[data-map]');
  if (!svg || !pop || !map) return;
  const parse = (s?: string) => JSON.parse(s ?? '{}') as Box;
  const home = parse(svg.dataset.homeBox);
  const worldBox = parse(svg.dataset.worldBox);
  let cur: Box = home;
  let raf = 0;

  const apply = (b: Box) => {
    svg.setAttribute('viewBox', `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}`);
    // 画面上の大きさが一定になるよう、点の大きさを地図の縮尺に合わせる
    const u = b.w / (svg.clientWidth || 360);
    svg.style.setProperty('--u', String(u));
    $$<SVGCircleElement>('.pin-dot', svg).forEach((c) => c.setAttribute('r', String(5 * u)));
    $$<SVGCircleElement>('.pin-hit', svg).forEach((c) => c.setAttribute('r', String(16 * u)));
    cur = b;
  };
  const go = (to: Box) => {
    cancelAnimationFrame(raf);
    pop.hidden = true;
    if (reduced()) return apply(to);
    const from = cur;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 650);
      const e = 1 - Math.pow(1 - k, 3);
      apply({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  apply(home);
  addEventListener('resize', () => apply(cur));

  $('[data-world-all]')?.addEventListener('click', () => {
    $$('.maptrips [aria-pressed]').forEach((b) => b.removeAttribute('aria-pressed'));
    $$('.rt').forEach((g) => g.classList.remove('dim'));
    go(worldBox);
  });
  $$('.maptrips [data-zoom]').forEach((b) =>
    b.addEventListener('click', () => {
      const slug = b.dataset.zoom!;
      $$('.maptrips [data-zoom]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('.rt').forEach((g) => g.classList.toggle('dim', g.dataset.route !== slug));
      $$('.pin').forEach((p) => p.classList.toggle('dim', p.dataset.slug !== slug));
      go(parse(b.dataset.box));
    }),
  );

  // 地点を選ぶと、旅の名前と日付の候補（往復は別の到着として並ぶ）を出す
  const tripName: Record<string, string> = {};
  $$('.maptrips [data-zoom]').forEach((b) => (tripName[b.dataset.zoom!] = $('b', b)?.textContent ?? ''));
  svg.addEventListener('click', (e) => {
    const pin = (e.target as Element).closest<SVGAElement>('[data-pin]');
    if (!pin) {
      pop.hidden = true;
      return;
    }
    e.preventDefault();
    const slug = pin.dataset.slug!;
    const label = pin.getAttribute('aria-label') ?? '';
    const sameName = $$('[data-pin]', svg).filter((p) => p.dataset.slug === slug && (p.getAttribute('aria-label') ?? '').split(' ').slice(-2, -1)[0] === label.split(' ').slice(-2, -1)[0]);
    const items = sameName
      .map((p) => `<a href="${esc(p.getAttribute('href') ?? '')}">${esc((p.getAttribute('aria-label') ?? '').split(' ').slice(-1)[0])}</a>`)
      .join('');
    const place = label.split(' ').slice(-2, -1)[0];
    pop.innerHTML = `<b>${esc(tripName[slug] ?? '')}</b><span>${esc(place)}</span><div>${items}</div>`;
    const r = pin.getBoundingClientRect();
    const m = map.getBoundingClientRect();
    pop.hidden = false;
    const left = Math.min(Math.max(r.left - m.left - 70, 6), m.width - pop.offsetWidth - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(r.top - m.top - pop.offsetHeight - 10, 6)}px`;
  });
  document.addEventListener('keydown', (e) => e.key === 'Escape' && (pop.hidden = true));
  void today;
  void md;
}
