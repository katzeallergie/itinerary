// 「次の予定」パネル。トップと詳細の冒頭で同じ関数を使う。
import type { ClientTrip } from '../lib/clientData';
import type { NextState, PlanDef, TripEvent } from '../lib/events';
import { planSegHTML } from './plans';
import { dowOf, esc, md, remain, svg } from './util';

export interface PanelOpts {
  /** 詳細ページのパネルでは「今日/全旅程」の切り替え。トップではリンクにする */
  mode: 'detail' | 'home';
  view?: 'today' | 'all';
  slug: string;
  /** 今日がプランのある日のとき、その日のプランと選択（切り替えは詳細ページだけ） */
  plan?: { def: PlanDef; sel: string };
}

const evHref = (slug: string, e: TripEvent, mode: PanelOpts['mode']) => (mode === 'home' ? `/trips/${slug}/#${e.id}` : `#${e.id}`);

export function panelHTML(ct: ClientTrip, s: NextState, nowMs: number, o: PanelOpts): string {
  const place = s.placeId ? ct.places[s.placeId] : undefined;
  const placeName = place?.n ?? '';
  const meta = (extra = '') =>
    `<div class="now-meta"><b>${md(s.today)} ${esc(dowOf(nowMs, s.tz))}</b>${placeName ? `<span>${esc(placeName)}</span>` : ''}<span>現地 ${fmtLocal(nowMs, s.tz)}</span>${extra}</div>`;

  let main = '';
  if (s.phase === 'after') {
    main = `<p class="now-done">旅は終わりました。</p><p class="now-sub">思い出は「旅の記録」に残っています。</p>
      <div class="now-actions"><a class="act primary" href="/#record">${svg('list', 17)}旅の記録へ</a></div>`;
  } else if (s.next) {
    const n = s.next;
    const tag = s.nextIsTomorrow ? '明日' : s.phase === 'before' ? '出発の予定' : '次';
    const due = s.minutes !== undefined ? `<span class="due">あと${remain(s.minutes)}</span>` : '';
    const cur = s.current
      ? `<p class="now-cur"><em>${s.currentKind === 'ongoing' ? 'いま' : '直前'}</em><span>${esc(s.current.label)} ${esc(clip(s.current.title, 34))}</span></p>`
      : '';
    const planLabel = n.plan && o.plan ? o.plan.def.opts.find((x) => x.id === n.plan)?.l : '';
    const planChip = planLabel ? `<span class="plan-chip">${esc(planLabel)}</span>` : '';
    const route = n.maps[0]
      ? `<a class="act primary" href="${esc(n.maps[0].url)}" target="_blank" rel="noopener">${svg('nav', 17)}経路を開く</a>`
      : '';
    main = `${cur}
      <p class="now-k">${tag}${planChip}</p>
      <div class="now-big"><time>${esc(n.label)}</time>${n.approx ? '<small>頃</small>' : ''}${due}</div>
      <h2 class="now-title">${esc(n.title)}${n.to ? `<small>→ ${esc(n.to)}</small>` : ''}</h2>
      <div class="now-wx" data-now-wx></div>
      <div class="now-actions">${route}<a class="act${route ? '' : ' primary'}" href="${evHref(o.slug, n, o.mode)}" data-jump="${esc(n.id)}">${svg('list', 17)}旅程の該当箇所</a><button class="act" type="button" data-copy="${esc(n.to ? n.title : placeText(n))}" aria-label="地点名をコピー">${svg('copy', 17)}<span>地点名をコピー</span></button></div>`;
  }

  const before = s.phase === 'before' && s.next ? `<span class="pill">出発まで あと${remain(Math.max(0, s.minutes ?? 0))}</span>` : '';
  const canToday = s.phase === 'during';
  const seg =
    o.mode === 'detail'
      ? `<div class="seg" role="group" aria-label="表示"><button type="button" data-view="today" aria-pressed="${o.view === 'today'}" ${canToday ? '' : 'disabled'}>今日</button><button type="button" data-view="all" aria-pressed="${o.view === 'all'}">全旅程</button></div>`
      : `<div class="seg" role="group" aria-label="表示"><a href="/trips/${o.slug}/" class="on">今日</a><a href="/trips/${o.slug}/?view=all">全旅程</a></div>`;
  const planRow =
    o.mode === 'detail' && o.plan && s.phase === 'during' && s.today === o.plan.def.d
      ? `<div class="now-plan"><span>${md(o.plan.def.d)} のプラン</span>${planSegHTML(o.plan.def, o.plan.sel)}</div>`
      : '';
  return `${meta(before)}${main}${planRow}${seg}`;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const placeText = (e: TripEvent) => e.title.replace(/[（(].*$/, '').trim();
function fmtLocal(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
}
