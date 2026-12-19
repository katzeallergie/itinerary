// スクロールに連動する演出。ブラウザ標準のスクロールのまま、見えているときだけ描く。
//  - 表紙が縮み、路線図が日付ナビの上に収まる
//  - 都市の見出しを通るたびに、路線の線が伸びて点が進む（見ている日と実際の今日は区別）
//  - コットが路線の端を歩き、到着で座る
import type { ClientTrip } from '../lib/clientData';
import { $, $$, reduced } from './util';

const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));

export function initScrolly(ct: ClientTrip, todayBlock: () => string | null): void {
  const bar = $('[data-routebar]');
  if (!bar) return;
  const segs = $$<SVGPathElement>('.rb-seg', bar);
  const pts = $$<SVGCircleElement>('.rb-pt', bar);
  const head = $<SVGCircleElement>('[data-rb-head]', bar)!;
  const todayDot = $<SVGCircleElement>('[data-rb-today]', bar)!;
  const city = $('[data-rb-city]', bar)!;
  const sub = $('[data-rb-sub]', bar)!;
  const cat = $('[data-rb-cat]', bar)!;
  const kot = $('.kot', cat)!;
  const cover = $('[data-cover]');
  const n = ct.route.length;
  const reduce = reduced();

  let anchors: number[] = [];
  const measure = () => {
    let last = 0;
    anchors = ct.route.map((r) => {
      const el = r.b ? document.getElementById(r.b) : null;
      if (el) last = el.getBoundingClientRect().top + scrollY;
      return last; // 見つからない地点は前の地点に重ね、勝手に区間を進めない
    });
  };

  /** 画面の基準線の位置 → ルート上の進み具合（0〜n-1）。移動の区間は、次の都市の手前でだけ進める */
  const progressAt = (y: number): number => {
    if (n < 2) return 0;
    const vh = innerHeight;
    let p = 0;
    for (let i = 0; i < n - 1; i++) {
      const gap = anchors[i + 1] - anchors[i];
      if (gap <= 0) continue; // 同じ位置に重なる地点は進めない
      const L = Math.min(Math.max(vh * 0.8, 160), gap);
      const S = anchors[i + 1] - L;
      if (y >= S) p = i + clamp((y - S) / L);
    }
    return p;
  };

  const place = (p: number, el: SVGCircleElement) => {
    const i = Math.min(Math.floor(p), n - 2);
    const seg = segs[i];
    if (!seg) return;
    const f = clamp(p - i);
    const pt = seg.getPointAtLength(f * seg.getTotalLength());
    el.setAttribute('cx', pt.x.toFixed(1));
    el.setAttribute('cy', pt.y.toFixed(1));
  };

  let lastP = -1;
  const draw = (p: number) => {
    segs.forEach((s, i) => {
      s.style.strokeDashoffset = String(1 - clamp(p - i));
    });
    pts.forEach((c, i) => c.classList.toggle('on', i <= Math.round(p * 1000) / 1000));
    place(p, head);
    const idx = Math.min(n - 1, Math.round(p));
    city.textContent = ct.route[idx]?.roman ?? '';
    sub.textContent = `${ct.route[idx]?.name ?? ''} · ${idx + 1}/${n}`;
    lastP = p;
  };

  const refY = () => scrollY + innerHeight * 0.38;
  const place0 = () => {
    const tb = todayBlock();
    const el = tb ? document.getElementById(tb) : null;
    if (!el) {
      todayDot.setAttribute('cx', '-10');
      return;
    }
    const p = progressAt(el.getBoundingClientRect().top + scrollY + 40);
    place(p, todayDot);
  };

  let walkTimer = 0;
  let prevY = scrollY;
  const update = () => {
    const y = scrollY;
    // 表紙: スクロールで縮む
    if (cover) {
      const hp = clamp(y / (cover.offsetHeight * 0.75));
      document.documentElement.style.setProperty('--hp', hp.toFixed(3));
    }
    const p = progressAt(refY());
    if (Math.abs(p - lastP) > 0.0005) draw(p);
    const arrived = p >= n - 1 - 0.001;
    const dir = y >= prevY ? 1 : -1;
    if (!reduce && y !== prevY) {
      if (!arrived) {
        kot.setAttribute('data-s', 'walk');
        cat.style.setProperty('--flip', String(dir));
        cat.classList.add('walking');
      }
      clearTimeout(walkTimer);
      walkTimer = window.setTimeout(() => cat.classList.remove('walking'), 220);
    }
    if (arrived) {
      kot.setAttribute('data-s', 'idle'); // 到着で座る
      cat.classList.remove('walking');
    } else if (!cat.classList.contains('walking')) kot.setAttribute('data-s', 'idle');
    prevY = y;
  };

  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      update();
    });
  };
  const remeasure = () => {
    measure();
    place0();
    lastP = -1;
    update();
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', remeasure);
  addEventListener('load', remeasure);
  document.fonts?.ready.then(remeasure);
  new ResizeObserver(() => remeasure()).observe(document.body);
  remeasure();

  // 見えているときだけコマ送りを動かす
  const vis = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('on', e.isIntersecting)), { threshold: 0.01 });
  $$('.kot').forEach((k) => vis.observe(k));
  if (reduce) $$('.kot').forEach((k) => k.classList.remove('on'));
}

export const refresh = () => dispatchEvent(new Event('resize'));
