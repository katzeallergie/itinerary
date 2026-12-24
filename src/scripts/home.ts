// トップ: 旅行中なら次の予定、世界地図（ズーム・地点選択）、旅の記録。
import { recordOf } from '../lib/geo';
import type { ClientTrip } from '../lib/clientData';
import { fromClient, overrideNowClient } from '../lib/clientEvents';
import { activeEvents, nextState } from '../lib/events';
import { currentChoice } from './plans';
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
    const allEvents = ct.events.map(fromClient);
    const fixed = params.get('today') ? overrideNowClient(ct, params.get('today')!, params.get('time'), Date.now()) : null;
    const now = () => fixed ?? Date.now();
    const render = () => {
      // 詳細ページで選んだプランの予定だけで、次の予定を決める
      const choice = currentChoice(ct, params.get('plan'));
      const events = activeEvents(allEvents, choice);
      const s = nextState({ start: ct.start, end: ct.end }, events, now());
      const pd = ct.plans?.find((p) => p.d === s.today);
      host.hidden = false;
      host.innerHTML = `<p class="home-now-t"><a href="/trips/${slug}/">${esc(ct.title)}</a></p>${panelHTML(ct, s, now(), { mode: 'home', slug, plan: pd ? { def: pd, sel: choice[pd.b] } : undefined })}`;
      const e = s.next && ct.events.find((x) => x.id === s.next!.id);
      if (e) void eventWeather(ct, e).then((h) => h && ($('[data-now-wx]', host)!.innerHTML = h)).catch(() => {});
    };
    render();
    if (fixed === null) {
      setInterval(render, 30_000);
      document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
      addEventListener('storage', render);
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
  const W = worldBox.w;
  const MIN_W = 18;

  // 状態は「中心と幅」。高さは表示枠の縦横比から決まるので、全画面でも枠いっぱいに地図が出る
  type View = { cx: number; cy: number; w: number };
  let cur: View = { cx: home.x + home.w / 2, cy: home.y + home.h / 2, w: home.w };
  let raf = 0;
  // 毎フレーム clientWidth を読むとレイアウトが走ってカクつくので、サイズは変わったときだけ測る
  let mw = svg.clientWidth;
  let mh = svg.clientHeight;
  const measure = () => {
    mw = svg.clientWidth;
    mh = svg.clientHeight;
  };
  const ratio = () => (mw ? mh / mw : 1 / 1.15);
  const fromBox = (b: Box): View => ({ cx: b.x + b.w / 2, cy: b.y + b.h / 2, w: Math.max(b.w, b.h / ratio()) });
  const clampView = (v: View): View => ({
    w: Math.min(Math.max(v.w, MIN_W), W * 1.1),
    cx: Math.min(Math.max(v.cx, 0), W),
    cy: Math.min(Math.max(v.cy, 0), worldBox.h),
  });

  const dots = $$<SVGCircleElement>('.pin-dot', svg);
  const hits = $$<SVGCircleElement>('.pin-hit', svg);
  let lastW = 0;
  const apply = (v0: View) => {
    const v = clampView(v0);
    const h = v.w * ratio();
    svg.setAttribute('viewBox', `${(v.cx - v.w / 2).toFixed(2)} ${(v.cy - h / 2).toFixed(2)} ${v.w.toFixed(2)} ${h.toFixed(2)}`);
    // 画面上の大きさが一定になるよう、点の大きさを縮尺に合わせる（幅が変わったときだけ）
    if (Math.abs(v.w - lastW) > 1e-6) {
      const u = v.w / (mw || 360);
      dots.forEach((c) => c.setAttribute('r', String(5 * u)));
      hits.forEach((c) => c.setAttribute('r', String(16 * u)));
      lastW = v.w;
    }
    cur = v;
  };
  // 指のイベントは描画より多く来るので、1フレームに1回だけ反映する（pending が「最新の目標」）
  let pending: View | null = null;
  let qraf = 0;
  const base = (): View => pending ?? cur;
  const queue = (v: View) => {
    pending = clampView(v);
    if (qraf) return;
    qraf = requestAnimationFrame(() => {
      qraf = 0;
      if (pending) {
        const v1 = pending;
        pending = null;
        apply(v1);
      }
    });
  };
  const flush = () => {
    cancelAnimationFrame(qraf);
    qraf = 0;
    if (pending) {
      const v1 = pending;
      pending = null;
      apply(v1);
    }
  };
  // 動かしている間は線の描き方を軽くして、止まったら元に戻す
  const setMoving = (on: boolean) => svg.classList.toggle('moving', on);
  const go = (to: View) => {
    cancelAnimationFrame(raf);
    flush();
    pop.hidden = true;
    if (reduced()) return apply(to);
    const from = cur;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 600);
      const e = 1 - Math.pow(1 - k, 3);
      apply({ cx: from.cx + (to.cx - from.cx) * e, cy: from.cy + (to.cy - from.cy) * e, w: from.w + (to.w - from.w) * e });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  apply(cur);
  addEventListener('resize', () => {
    measure();
    apply(cur);
  });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      measure();
      apply(cur);
    }).observe(svg);
  }

  /** 指の位置の地図上の点を動かさずに、幅を変える（ピンチ・ホイール・ダブルタップ） */
  const zoomAt = (px: number, py: number, factor: number, animate = false) => {
    const b0 = base();
    const r0 = svg.getBoundingClientRect();
    const k0 = b0.w / r0.width;
    const before = { x: b0.cx + (px - r0.left - r0.width / 2) * k0, y: b0.cy + (py - r0.top - r0.height / 2) * k0 };
    const w = Math.min(Math.max(b0.w / factor, MIN_W), W * 1.1);
    const r = svg.getBoundingClientRect();
    const u = w / r.width;
    const next = { w, cx: before.x - (px - r.left - r.width / 2) * u, cy: before.y - (py - r.top - r.height / 2) * u };
    if (animate) go(next);
    else queue(next);
  };
  const center = () => {
    const r = svg.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  // ---- 全画面（スマホではページのスクロールと競合しないよう、ここでだけ地図を指で動かす） ----
  const bar = $('[data-mapbar]');
  const setFull = (on: boolean) => {
    map.classList.toggle('full', on);
    document.documentElement.classList.toggle('map-full', on);
    if (bar) bar.hidden = !on;
    pop.hidden = true;
    const keep = cur;
    requestAnimationFrame(() => {
      measure();
      apply(on ? keep : fromBox(home));
    });
  };
  $('[data-mapfull]')?.addEventListener('click', () => setFull(true));
  $('[data-mapclose]')?.addEventListener('click', () => setFull(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      pop.hidden = true;
      if (map.classList.contains('full')) setFull(false);
    }
  });
  $('[data-zin]')?.addEventListener('click', () => zoomAt(center().x, center().y, 2, true));
  $('[data-zout]')?.addEventListener('click', () => zoomAt(center().x, center().y, 0.5, true));

  // ---- ドラッグ・ピンチ・ホイール・ダブルタップ（全画面のときだけ）----
  const ptrs = new Map<number, { x: number; y: number }>();
  let moved = 0;
  let lastTap = 0;
  // 慣性: 離した瞬間の速さ（px/ms）を直近の動きから求め、指数的に減速させる
  let vx = 0;
  let vy = 0;
  let lastT = 0;
  let settle = 0;
  const stopInertia = () => {
    cancelAnimationFrame(raf);
    clearTimeout(settle);
  };
  const glide = () => {
    if (reduced() || Math.hypot(vx, vy) < 0.05) return setMoving(false);
    let t0 = performance.now();
    const step = (t: number) => {
      const dt = Math.min(t - t0, 40);
      t0 = t;
      const f = Math.exp(-dt / 325);
      vx *= f;
      vy *= f;
      const b = base();
      const u = b.w / (mw || 360);
      apply({ ...b, cx: b.cx - vx * dt * u, cy: b.cy - vy * dt * u });
      if (Math.hypot(vx, vy) > 0.02 && cur.cx > 0 && cur.cx < W && cur.cy > 0 && cur.cy < worldBox.h) raf = requestAnimationFrame(step);
      else setMoving(false);
    };
    raf = requestAnimationFrame(step);
  };
  svg.addEventListener('pointerdown', (e) => {
    if (!map.classList.contains('full')) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) {
      moved = 0;
      vx = vy = 0;
      lastT = e.timeStamp;
    }
    stopInertia();
    flush();
  });
  svg.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const nx = { x: e.clientX, y: e.clientY };
    if (ptrs.size === 1) {
      const b = base();
      const u = b.w / (mw || 360);
      const dx = nx.x - p.x;
      const dy = nx.y - p.y;
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 6) {
        pop.hidden = true;
        setMoving(true);
        queue({ ...b, cx: b.cx - dx * u, cy: b.cy - dy * u });
        const dt = Math.max(e.timeStamp - lastT, 1);
        lastT = e.timeStamp;
        // 直近の速さに寄せる（ガタつきを均す）
        vx = vx * 0.6 + (dx / dt) * 0.4;
        vy = vy * 0.6 + (dy / dt) * 0.4;
      }
    } else if (ptrs.size === 2) {
      const other = [...ptrs.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(p.x - other.x, p.y - other.y) || 1;
      const d1 = Math.hypot(nx.x - other.x, nx.y - other.y) || 1;
      moved += 10;
      pop.hidden = true;
      setMoving(true);
      vx = vy = 0;
      zoomAt((nx.x + other.x) / 2, (nx.y + other.y) / 2, d1 / d0);
    }
    ptrs.set(e.pointerId, nx);
  });
  const release = (e: PointerEvent) => {
    const wasPan = ptrs.size === 1 && moved > 6;
    ptrs.delete(e.pointerId);
    if (wasPan) {
      // 止めてから離したときは滑らせない
      if (e.timeStamp - lastT > 80) vx = vy = 0;
      flush();
      glide();
    } else if (!ptrs.size) {
      settle = window.setTimeout(() => setMoving(false), 120);
    }
  };
  svg.addEventListener('pointerup', (e) => {
    release(e);
    if (!ptrs.size && moved < 6 && map.classList.contains('full') && !(e.target as Element).closest('[data-pin]')) {
      const now = performance.now();
      if (now - lastTap < 320) zoomAt(e.clientX, e.clientY, 2, true);
      lastTap = now;
    }
  });
  svg.addEventListener('pointercancel', (e) => {
    ptrs.delete(e.pointerId);
    setMoving(false);
  });
  svg.addEventListener(
    'wheel',
    (e) => {
      if (!map.classList.contains('full')) return;
      e.preventDefault();
      setMoving(true);
      stopInertia();
      clearTimeout(settle);
      settle = window.setTimeout(() => setMoving(false), 150);
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0022));
    },
    { passive: false },
  );

  $$('[data-world-all]').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.maptrips [aria-pressed]').forEach((x) => x.removeAttribute('aria-pressed'));
      $$('.rt').forEach((g) => g.classList.remove('dim'));
      $$('.pin').forEach((g) => g.classList.remove('dim'));
      go(fromBox(worldBox));
    }),
  );
  $$('.maptrips [data-zoom]').forEach((b) =>
    b.addEventListener('click', () => {
      const slug = b.dataset.zoom!;
      $$('.maptrips [data-zoom]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('.rt').forEach((g) => g.classList.toggle('dim', g.dataset.route !== slug));
      $$('.pin').forEach((p) => p.classList.toggle('dim', p.dataset.slug !== slug));
      go(fromBox(parse(b.dataset.box)));
      map.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    }),
  );

  // 地点を選ぶと、旅の名前と日付の候補（往復は別の到着として並ぶ）を出す。
  // 全画面でないときの地図の余白タップは、全画面に入る
  const tripName: Record<string, string> = {};
  $$('.maptrips [data-zoom]').forEach((b) => (tripName[b.dataset.zoom!] = $('b', b)?.textContent ?? ''));
  svg.addEventListener('click', (e) => {
    const pin = (e.target as Element).closest<SVGAElement>('[data-pin]');
    if (!pin) {
      pop.hidden = true;
      if (!map.classList.contains('full')) setFull(true);
      return;
    }
    e.preventDefault();
    if (moved > 6) return;
    const slug = pin.dataset.slug!;
    const label = pin.getAttribute('aria-label') ?? '';
    const place = label.split(' ').slice(-2, -1)[0];
    const items = $$('[data-pin]', svg)
      .filter((p) => p.dataset.slug === slug && (p.getAttribute('aria-label') ?? '').split(' ').slice(-2, -1)[0] === place)
      .map((p) => `<a href="${esc(p.getAttribute('href') ?? '')}">${esc((p.getAttribute('aria-label') ?? '').split(' ').slice(-1)[0])}</a>`)
      .join('');
    pop.innerHTML = `<b>${esc(tripName[slug] ?? '')}</b><span>${esc(place)}</span><div>${items}</div>`;
    const r = pin.getBoundingClientRect();
    const m = map.getBoundingClientRect();
    pop.hidden = false;
    const left = Math.min(Math.max(r.left - m.left - 70, 6), m.width - pop.offsetWidth - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${Math.max(r.top - m.top - pop.offsetHeight - 10, 6)}px`;
  });
  void today;
  void md;
}
