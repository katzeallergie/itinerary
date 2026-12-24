// 1日に複数の行動プランがある日（12/26 など）の、選択・保存・表示の切り替え。
// 選んだプランは端末の localStorage に残る。ほかの日には何も出さない。
import type { ClientTrip } from '../lib/clientData';
import { resolveChoice, type PlanChoice, type PlanDef } from '../lib/events';
import { $, $$, esc, reduced } from './util';

const key = (slug: string) => `itinerary:plan:${slug}`;

export function loadStored(slug: string): Record<string, string> {
  try {
    const v = JSON.parse(localStorage.getItem(key(slug)) ?? '{}');
    return v && typeof v === 'object' ? (v as Record<string, string>) : {};
  } catch {
    return {};
  }
}
export function saveChoice(slug: string, date: string, id: string): void {
  try {
    localStorage.setItem(key(slug), JSON.stringify({ ...loadStored(slug), [date]: id }));
  } catch {
    /* 保存できなくても、その場の切り替えは動く */
  }
}

/** 保存された選択（と、?plan=b の一時的な指定）から、いま選ばれているプランを決める */
export function currentChoice(ct: Pick<ClientTrip, 'slug' | 'plans'>, override?: string | null): PlanChoice {
  const c = resolveChoice(ct.plans, loadStored(ct.slug));
  if (override) for (const p of ct.plans ?? []) if (p.opts.some((o) => o.id === override)) c[p.b] = override;
  return c;
}

/** プランを切り替えるスイッチの HTML（次の予定パネル用。ページ内のものと同じ見た目） */
export function planSegHTML(p: PlanDef, sel: string, switchable = true): string {
  const i = Math.max(0, p.opts.findIndex((o) => o.id === sel));
  const btns = p.opts
    .map((o) => `<button type="button" data-plan-set data-block="${esc(p.b)}" data-plan="${esc(o.id)}" aria-pressed="${o.id === sel}" ${switchable ? '' : 'disabled'}>${esc(o.l)}</button>`)
    .join('');
  return `<div class="pseg" role="group" aria-label="行動プラン" data-pseg data-block="${esc(p.b)}" style="--n:${p.opts.length};--i:${i}">${btns}</div>`;
}

/** 選択を画面に反映する（予定の表示・スイッチ・比較カード）。animate を渡すと、切り替えの演出も付ける */
export function paintPlans(ct: Pick<ClientTrip, 'plans'>, choice: PlanChoice, animate?: { b: string; prev: string }): void {
  for (const p of ct.plans ?? []) {
    const sel = choice[p.b];
    const day = document.getElementById(p.b);
    if (!day) continue;
    const idx = Math.max(0, p.opts.findIndex((o) => o.id === sel));
    day.dataset.planSel = sel;
    $$('.it[data-plan]', day).forEach((el) => el.classList.toggle('plan-off', el.dataset.plan !== sel));
    $$<HTMLElement>(`[data-pseg][data-block="${p.b}"]`).forEach((seg) => {
      seg.hidden = false;
      seg.style.setProperty('--i', String(idx));
      $$('[data-plan-set]', seg).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plan === sel)));
    });
    $$<HTMLElement>(`[data-cmp][data-block="${p.b}"]`).forEach((c) => {
      c.dataset.sel = sel;
      $$('[data-plan-set]', c).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plan === sel)));
    });
    const kot = $<HTMLElement>(`[data-plankot][data-block="${p.b}"]`);
    if (kot && !animate) kot.style.setProperty('--i', String(idx));
    if (animate && animate.b === p.b) playSwitch(day, p, idx, p.opts.findIndex((o) => o.id === animate.prev));
  }
}

/** 切り替えの演出：予定が順に入れ替わり、コットが選んだ側へ走る（早め＝走る／ゆったり＝歩く） */
function playSwitch(day: HTMLElement, p: PlanDef, idx: number, from: number): void {
  const live = $('[data-plan-live]', day);
  if (live) live.textContent = `プランを「${p.opts[idx].l}」に切り替えました`;
  try {
    navigator.vibrate?.(8);
  } catch {
    /* 非対応 */
  }
  const kot = $<HTMLElement>(`[data-plankot][data-block="${p.b}"]`);
  const sprite = kot?.querySelector<HTMLElement>('.kot');
  const cmp = $<HTMLElement>(`[data-cmp][data-block="${p.b}"]`);
  if (reduced()) {
    kot?.style.setProperty('--i', String(idx));
    return;
  }
  // 予定が上から順に入ってくる
  const els = $$<HTMLElement>('.it:not(.plan-off)[data-plan]', day);
  els.forEach((el, k) => {
    el.classList.remove('plan-in');
    el.style.setProperty('--pi', String(Math.min(k, 9)));
  });
  void day.offsetWidth;
  els.forEach((el) => el.classList.add('plan-in'));
  window.setTimeout(() => els.forEach((el) => el.classList.remove('plan-in')), 1100);
  // 比較カードの、選んだ列が弾む
  if (cmp) {
    cmp.classList.remove('bump');
    void cmp.offsetWidth;
    cmp.classList.add('bump');
  }
  // コット
  if (kot && sprite) {
    const fast = idx === 0;
    kot.style.setProperty('--t', fast ? '0.55s' : '1.1s');
    kot.style.setProperty('--flip', idx >= from ? '1' : '-1');
    sprite.dataset.s = fast ? 'run' : 'walk';
    sprite.classList.add('on');
    void kot.offsetWidth;
    kot.style.setProperty('--i', String(idx));
    const done = () => {
      sprite.dataset.s = 'idle';
      kot.style.setProperty('--flip', '1');
    };
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      done();
    };
    sprite.addEventListener('transitionend', finish, { once: true });
    window.setTimeout(finish, fast ? 800 : 1400);
  }
}

/** 日ブロックごとのプラン定義を引く */
export const planOf = (ct: Pick<ClientTrip, 'plans'>, block: string): PlanDef | undefined => ct.plans?.find((p) => p.b === block);
