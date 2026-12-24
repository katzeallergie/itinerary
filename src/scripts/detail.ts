// 旅の詳細ページ。次の予定・今日の印・日付ナビ・天気・保存・演出をまとめて起動する。
import type { ClientTrip } from '../lib/clientData';
import { fromClient, overrideNowClient } from '../lib/clientEvents';
import { activeEvents, nextState, type NextState, type TripEvent } from '../lib/events';
import { localParts } from '../lib/time';
import { eventWeather, initDayWeather } from './weather-ui';
import { panelHTML } from './panel';
import { currentChoice, paintPlans, planOf, saveChoice } from './plans';
import { initScrolly } from './scrolly';
import { removeSaved, saveTrip, savedInfo, SaveError, type Saved } from './offline';
import { $, $$, reduced, stamp } from './util';

export function initDetail(): void {
  const root = $('[data-trip]');
  const dataEl = $('#trip-data');
  if (!root || !dataEl) return;
  const ct = JSON.parse(dataEl.textContent ?? '{}') as ClientTrip;
  const allEvents: TripEvent[] = ct.events.map(fromClient);
  const params = new URLSearchParams(location.search);
  // 選ばれていないプランの予定は、次の予定・カウントダウン・進行中の判定に入れない
  const planOverride = params.get('plan');
  let choice = currentChoice(ct, planOverride);
  let events: TripEvent[] = activeEvents(allEvents, choice);
  const fixedToday = params.get('today');
  const fixedTime = params.get('time');
  const real = () => Date.now();
  // ?today=2026-12-21&time=14:30 のとき、その日時で固定して見られる（旅程のある場所の現地時刻）
  const fixedMs = fixedToday ? overrideNowClient(ct, fixedToday, fixedTime, real()) : null;
  const nowMs = () => fixedMs ?? real();
  const trip = { start: ct.start, end: ct.end, homePlaceId: undefined };
  const html = document.documentElement;
  const blockEl = (id: string | null) => (id ? document.getElementById(id) : null);

  // ---- 表示の切り替え（今日 / 全旅程） ----
  const panel = $('[data-next]')!;
  let state: NextState = nextState(trip, events, nowMs());
  const pickInitial = (): 'today' | 'all' => {
    if (params.get('view') === 'all') return 'all';
    return state.phase === 'during' ? 'today' : 'all';
  };
  let view = pickInitial();
  html.dataset.view = view;
  const todayBlocks = () => $$('.day').filter((b) => b.dataset.date === state.today);
  const firstToday = () => todayBlocks()[0] ?? null;

  const replayCover = () => {
    const c = $('[data-cover]');
    if (!c || reduced()) return;
    c.classList.remove('play');
    void c.offsetWidth;
    c.classList.add('play');
  };

  const setView = (v: 'today' | 'all', scroll: boolean) => {
    view = v;
    html.dataset.view = v;
    $$('[data-view]', panel).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    if (!scroll) return;
    // 利用者が切り替えたときだけ動かす（時刻更新では動かさない）
    if (v === 'today') scrollTo({ top: 0 });
    else {
      scrollTo({ top: 0 });
      replayCover();
    }
  };

  // ---- 次の予定パネル ----
  let shownNext = '';
  const render = () => {
    state = nextState(trip, events, nowMs());
    const key = `${state.next?.id}|${state.minutes}|${state.current?.id}|${state.currentKind}|${state.phase}|${view}|${Object.values(choice).join('')}`;
    if (key === shownNext) return;
    const idChanged = shownNext.split('|')[0] !== String(state.next?.id);
    shownNext = key;
    panel.hidden = false;
    const pd = ct.plans?.find((p) => p.d === state.today);
    panel.innerHTML = panelHTML(ct, state, nowMs(), { mode: 'detail', view, slug: ct.slug, plan: pd ? { def: pd, sel: choice[pd.b] } : undefined });
    const nw = $('[data-now-wx]', panel);
    if (nw && state.next) {
      const e = ct.events.find((x) => x.id === state.next!.id);
      if (e) void eventWeather(ct, e).then((h) => {
        const live = $('[data-now-wx]', panel);
        if (live && h) live.innerHTML = h;
      }).catch(() => {});
    }
    if (idChanged) markNow();
  };

  // 今日の印と「いま」の位置（予定データと同じ時刻で判定する）
  const markNow = () => {
    $$('.day').forEach((b) => b.classList.toggle('is-today', b.dataset.date === state.today));
    $$('.chip').forEach((c) => c.classList.toggle('is-today', c.dataset.date === state.today));
    $$('.it').forEach((el) => el.classList.remove('is-now', 'is-past'));
    // 旅行中は、過ぎた日を畳んで今日から見せる（「過ぎた日を表示」で戻せる）
    const during = state.phase === 'during';
    $$('.day').forEach((b) => b.classList.toggle('is-before', during && (b.dataset.date ?? '') < state.today));
    $$('.sec').forEach((sec) => sec.classList.toggle('is-before', during && $$('.day', sec).every((d) => d.classList.contains('is-before'))));
    const hiddenDays = $$('.day.is-before').length;
    const pb = $('[data-pastbar]');
    if (pb) {
      pb.hidden = !(hiddenDays && view === 'today');
      const bt = $('[data-past]', pb);
      if (bt) bt.textContent = html.classList.contains('show-past') ? '過ぎた日を隠す' : `過ぎた日を表示（${hiddenDays}日）`;
    }
    if (!during) return;
    const base = (id: string) => id.replace(/-s\d+$/, '');
    const cur = state.current;
    const byItem = new Map<string, TripEvent[]>();
    events.forEach((e) => byItem.set(base(e.id), [...(byItem.get(base(e.id)) ?? []), e]));
    for (const b of todayBlocks()) {
      $$('.it', b).forEach((el) => {
        const evs = byItem.get(el.id);
        if (!evs) return;
        const last = Math.max(...evs.map((e) => e.start));
        const first = Math.min(...evs.map((e) => e.start));
        if (cur && evs.some((e) => e.id === cur.id)) el.classList.add('is-now');
        else if (cur && last < cur.start) el.classList.add('is-past');
        else if (!cur && first < nowMs()) el.classList.add('is-past');
      });
    }
  };

  panel.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    const v = t.closest<HTMLElement>('[data-view]');
    if (v && !(v as HTMLButtonElement).disabled) {
      setView(v.dataset.view as 'today' | 'all', true);
      return;
    }
    const cp = t.closest<HTMLElement>('[data-copy]');
    if (cp) {
      const text = cp.dataset.copy ?? '';
      const label = cp.querySelector('span');
      const done = () => {
        if (label) {
          label.textContent = 'コピーしました';
          setTimeout(() => (label.textContent = '地点名をコピー'), 1800);
        }
      };
      // 圏外でも使えるよう、フォールバックを用意する
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done, () => legacyCopy(text, done));
      else legacyCopy(text, done);
      return;
    }
    const j = t.closest<HTMLElement>('[data-jump]');
    if (j) {
      ev.preventDefault();
      const target = document.getElementById(j.dataset.jump ?? '');
      if (target) {
        target.scrollIntoView({ block: 'center' });
        history.replaceState(null, '', `#${target.id}`);
        flash(target);
      }
    }
  });
  // ---- 行動プランの切り替え（12/26 など、プランのある日だけ） ----
  const setPlan = (block: string, id: string, persist = true) => {
    const def = planOf(ct, block);
    if (!def || choice[block] === id || !def.opts.some((o) => o.id === id)) return;
    const prev = choice[block];
    choice = { ...choice, [block]: id };
    if (persist) saveChoice(ct.slug, def.d, id);
    events = activeEvents(allEvents, choice);
    paintPlans(ct, choice, { b: block, prev });
    shownNext = '';
    render();
    markNow();
  };
  document.addEventListener('click', (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-plan-set]');
    if (b && !b.disabled) setPlan(b.dataset.block ?? '', b.dataset.plan ?? '');
  });
  // 別のタブや、戻ってきたときにも、保存された選択に合わせる
  const syncPlans = () => {
    if (planOverride) return;
    const next = currentChoice(ct);
    if (Object.keys(next).some((k) => next[k] !== choice[k])) {
      choice = next;
      events = activeEvents(allEvents, choice);
      paintPlans(ct, choice);
      shownNext = '';
      render();
      markNow();
    }
  };
  addEventListener('storage', syncPlans);
  addEventListener('pageshow', syncPlans);
  paintPlans(ct, choice);

  // 畳んである日へのリンク（日付ナビ・表紙の路線リスト・地図）は、開いてから移動する
  const reveal = (id: string) => {
    const t = document.getElementById(id);
    if (t && t.offsetParent === null && !html.classList.contains('show-past')) {
      html.classList.add('show-past');
      markNow();
    }
  };
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
    if (a) reveal(decodeURIComponent(a.getAttribute('href')!.slice(1)));
  });
  $('[data-past]')?.addEventListener('click', () => {
    html.classList.toggle('show-past');
    markNow();
  });
  const legacyCopy = (text: string, done: () => void) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta);
    ta.select();
    try {
      document.execCommand('copy');
      done();
    } finally {
      ta.remove();
    }
  };
  const flash = (el: HTMLElement) => {
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  };

  render();
  markNow();
  // 毎分と、画面に戻ってきたときに計算し直す。固定時刻の確認中は動かさない
  if (fixedMs === null) {
    setInterval(render, 30_000);
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && render());
    addEventListener('pageshow', render);
    addEventListener('online', render);
  }

  // ---- 状態の表示（ステータスピル） ----
  const status = $('[data-status]');
  if (status) {
    const today = state.today;
    const diff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
    if (today < ct.start) status.textContent = `出発まで${diff(today, ct.start)}日`;
    else if (today <= ct.end) status.textContent = `旅行中・${diff(ct.start, today) + 1}日目`;
    else status.textContent = '旅の記録';
  }

  // ---- 日付ナビ ----
  const blocks = $$('.day');
  const chipsEl = $('[data-chips]');
  const chipOf = (date: string) => chipsEl?.querySelector<HTMLElement>(`.chip[data-date="${date}"]`) ?? null;
  const setActive = (date: string) => {
    chipsEl?.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', (c as HTMLElement).dataset.date === date));
    const chip = chipOf(date);
    if (chip && chipsEl) chipsEl.scrollTo({ left: chip.offsetLeft - chipsEl.clientWidth / 2 + chip.clientWidth / 2, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const spy = new IntersectionObserver(
    (es) => es.forEach((e) => e.isIntersecting && setActive((e.target as HTMLElement).dataset.date ?? '')),
    { rootMargin: '-25% 0px -70% 0px' },
  );
  blocks.forEach((b) => spy.observe(b));

  // ---- 開いたときの位置。明示された日付リンク（#d-…）を最優先 ----
  const fab = $('[data-today]');
  const hash = decodeURIComponent(location.hash.slice(1));
  requestAnimationFrame(() => {
    if (hash) {
      reveal(hash);
      const t = document.getElementById(hash);
      if (t) {
        t.scrollIntoView({ block: t.classList.contains('day') ? 'start' : 'center' });
        if (!t.classList.contains('day')) flash(t);
      }
    }
    // 旅行中は位置を動かさない。上に「次の予定」があり、すぐ下に今日が続く
  });
  const watchToday = () => {
    const el = firstToday();
    if (!el || !fab) return;
    const w = new IntersectionObserver(([e]) => fab.classList.toggle('show', !e.isIntersecting));
    w.observe(el);
    fab.addEventListener('click', () => {
      setView('today', false);
      firstToday()?.scrollIntoView({ block: 'start' }); // 「今日へ」は利用者の操作なので動かす
    });
  };
  watchToday();

  // ---- 自由時間の表示切り替え ----
  const sw = $<HTMLInputElement>('[data-free]');
  if (sw) {
    try {
      sw.checked = localStorage.getItem('itinerary:free') !== '0';
    } catch {
      /* 既定のまま */
    }
    const apply = () => html.classList.toggle('hide-free', !sw.checked);
    apply();
    sw.addEventListener('change', () => {
      apply();
      try {
        localStorage.setItem('itinerary:free', sw.checked ? '1' : '0');
      } catch {
        /* 無視 */
      }
    });
  }

  // ---- 共有 ----
  const share = $<HTMLButtonElement>('[data-share]');
  share?.addEventListener('click', async () => {
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: ct.title, url });
      else {
        await navigator.clipboard.writeText(url);
        const label = share.querySelector('span');
        if (label) {
          label.textContent = 'リンクをコピーしました';
          setTimeout(() => (label.textContent = 'この旅を共有'), 2200);
        }
      }
    } catch {
      /* キャンセルなど */
    }
  });

  // ---- ルート全体図（タップで開く。閉じても位置は変わらない） ----
  const dlg = $<HTMLDialogElement>('[data-mapdlg]');
  $('[data-open-map]')?.addEventListener('click', () => dlg?.showModal());
  $$('[data-close-map]').forEach((b) => b.addEventListener('click', () => dlg?.close()));
  dlg?.addEventListener('click', (e) => e.target === dlg && dlg.close());

  // ---- オフライン保存 ----
  initOffline(ct.slug);

  // ---- 天気と演出 ----
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300));
  idle(() => initDayWeather(ct));
  initScrolly(ct, () => firstToday()?.id ?? null);
  if (view === 'all') replayCover();
  else $('[data-cover]')?.classList.add('play');
  void localParts;
}

function initOffline(slug: string): void {
  const box = $('[data-offline]');
  const pill = $<HTMLButtonElement>('[data-save-pill]');
  const btn = $<HTMLButtonElement>('[data-save]');
  const note = $('[data-save-note]');
  if (!box || !btn || !('caches' in window) || !window.isSecureContext) return;
  box.hidden = false;
  if (pill) pill.hidden = false;
  const label = btn.querySelector('span')!;
  const pl = pill?.querySelector('span');
  const base = note?.textContent ?? '';
  let busy = false;

  const paint = (s: Saved | null) => {
    if (s) {
      label.textContent = '保存を更新する';
      if (pl) pl.textContent = '保存済み';
      pill?.classList.add('saved');
      if (note) note.innerHTML = `${base}<br><b>保存済み</b>（${stamp(s.at)} 更新・${s.count}ファイル）。<button type="button" class="linkbtn" data-del>保存を削除</button>`;
    } else {
      label.textContent = 'この旅を端末に保存';
      if (pl) pl.textContent = '保存';
      pill?.classList.remove('saved');
      if (note) note.textContent = base;
    }
  };
  const refresh = () => savedInfo(slug).then(paint, () => paint(null));
  void refresh();

  const run = async () => {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    try {
      const s = await saveTrip(slug, (d, t) => {
        label.textContent = `保存中… ${d}/${t}`;
        if (pl) pl.textContent = `${Math.round((d / t) * 100)}%`;
      });
      paint(s);
    } catch (e) {
      const msg = e instanceof SaveError ? e.message : '保存に失敗しました';
      label.textContent = '再試行する';
      if (pl) pl.textContent = '再試行';
      if (note) note.innerHTML = `${base}<br><b class="err">保存できませんでした: ${msg}。</b>前に保存した内容は残っています。通信と空き容量を確認して、もう一度お試しください。`;
      void savedInfo(slug).then((s) => s && (note!.innerHTML += `<br>（前回の保存: ${stamp(s.at)}）`));
    } finally {
      busy = false;
      btn.disabled = false;
    }
  };
  btn.addEventListener('click', run);
  pill?.addEventListener('click', () => {
    if (pill.classList.contains('saved')) btn.scrollIntoView({ block: 'center' });
    else void run();
  });
  note?.addEventListener('click', async (e) => {
    if ((e.target as HTMLElement).matches('[data-del]')) {
      await removeSaved(slug);
      void refresh();
    }
  });
}
