/**
 * プレイヤー投入の方針プルダウン（独自表示。上方向へ開く）
 * カテゴリ見出しを付け、選択肢ごとに方針名・説明・W 値チップ（正と負で色を分ける）を置く。矢印キー・Escape・外側クリックに対応する。
 */

import { POLICIES, POLICY_CATEGORIES, POLICY_ORDER, type PlayerPolicy } from '../models/PlayerTypes';

const W_NAMES = ['w1', 'w2', 'w3', 'w4'];

function escapeHtml(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const chip = (v: number, i: number): string =>
  `<span class="wchip ${v > 0.05 ? 'pos' : v < -0.05 ? 'neg' : 'zero'}">${W_NAMES[i]} ${v >= 0 ? '+' : ''}${v.toFixed(1)}</span>`;

export class PolicyDropdown {
  private readonly root = document.getElementById('pc-policy')!;
  private readonly btn = document.getElementById('pc-policy-btn') as HTMLButtonElement;
  private readonly label = document.getElementById('pc-policy-label')!;
  private readonly list = document.getElementById('pc-policy-list')!;
  private readonly order: PlayerPolicy[];
  private value: PlayerPolicy;
  private active = 0;

  constructor(private readonly onChange: (policy: PlayerPolicy) => void) {
    // 同じ分類が隣り合う順
    this.order = POLICY_CATEGORIES.flatMap((c) => POLICY_ORDER.filter((p) => POLICIES[p].category === c.id));
    this.value = this.order[0];
    this.list.innerHTML = POLICY_CATEGORIES.map(
      (c) =>
        `<div class="policy-dd-cat">${escapeHtml(c.label)}</div>` +
        this.order
          .filter((p) => POLICIES[p].category === c.id)
          .map((p) => {
            const d = POLICIES[p];
            return `<button type="button" role="option" class="policy-dd-opt" data-policy="${p}" aria-selected="false">
              <div class="flex items-center justify-between gap-2"><span class="text-sm font-bold text-slate-100">${escapeHtml(d.label)}</span><span class="shrink-0">${d.w.map(chip).join('')}</span></div>
              <div class="text-[11px] text-slate-400 leading-snug mt-0.5">${escapeHtml(d.summary)}</div>
            </button>`;
          })
          .join('')
    ).join('');

    this.btn.addEventListener('click', () => this.setOpen(!this.isOpen()));
    this.btn.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (!this.isOpen()) this.setOpen(true);
        else this.move(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Enter' && this.isOpen()) {
        e.preventDefault();
        this.choose(this.order[this.active]);
      } else if (e.key === 'Escape') {
        this.setOpen(false);
      }
    });
    this.list.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.move(e.key === 'ArrowDown' ? 1 : -1);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        this.choose(this.order[this.active]);
      } else if (e.key === 'Escape') {
        this.setOpen(false);
        this.btn.focus();
      }
    });
    this.list.addEventListener('click', (e) => {
      const p = (e.target as HTMLElement).closest<HTMLElement>('[data-policy]')?.dataset.policy as PlayerPolicy | undefined;
      if (p) this.choose(p);
    });
    document.addEventListener('mousedown', (e) => {
      if (this.isOpen() && !this.root.contains(e.target as Node)) this.setOpen(false);
    });
    this.choose(this.value, false);
  }

  get policy(): PlayerPolicy {
    return this.value;
  }

  isOpen(): boolean {
    return !this.list.classList.contains('hidden');
  }

  private setOpen(open: boolean): void {
    this.list.classList.toggle('hidden', !open);
    this.btn.setAttribute('aria-expanded', String(open));
    if (open) {
      this.active = this.order.indexOf(this.value);
      this.highlight();
    }
  }

  private move(d: number): void {
    this.active = (this.active + d + this.order.length) % this.order.length;
    this.highlight();
  }

  private highlight(): void {
    for (const el of this.list.querySelectorAll<HTMLElement>('[data-policy]')) {
      const on = el.dataset.policy === this.order[this.active];
      el.classList.toggle('is-active', on);
      if (on) el.scrollIntoView({ block: 'nearest' });
    }
  }

  private choose(p: PlayerPolicy, close = true): void {
    this.value = p;
    this.root.dataset.value = p;
    this.label.textContent = POLICIES[p].label;
    for (const el of this.list.querySelectorAll<HTMLElement>('[data-policy]')) el.setAttribute('aria-selected', String(el.dataset.policy === p));
    if (close) {
      this.setOpen(false);
      this.btn.focus();
    }
    this.onChange(p);
  }
}
