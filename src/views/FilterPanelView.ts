/**
 * 表示フィルターのパネル（描画だけの切り替え。開いている間もシミュレーションは止めず、変更はすぐ描画に反映する）
 */

import { ALL_FILTER_KEYS, FILTER_CATEGORIES, type DisplayFilter, type FilterKey } from '../state/DisplayFilter';
import { drawLegend } from './FilterLegends';

export class FilterPanelView {
  private readonly panel = document.getElementById('filter-panel')!;
  private readonly list = document.getElementById('filter-list')!;
  private readonly count = document.getElementById('filter-count')!;
  private readonly visible = new Set<FilterKey>(ALL_FILTER_KEYS);

  constructor(private readonly onChange: (filter: DisplayFilter) => void) {
    this.list.innerHTML = FILTER_CATEGORIES.map(
      (c) =>
        `<div class="filter-cat">${c.label}（${c.items.length}）</div>` +
        c.items
          .map(
            (i) =>
              `<label class="filter-row" title="${i.in3d ? '2D・3D に効く' : `2D だけに効く：${i.note3d ?? ''}`}">` +
              `<input type="checkbox" data-key="${i.key}" checked /><canvas data-legend="${i.key}" style="width:32px;height:22px;flex-shrink:0"></canvas><span class="truncate">${i.label}</span>` +
              `${i.in3d ? '' : '<span class="ml-auto text-[10px] text-slate-500">2D</span>'}</label>`
          )
          .join('')
    ).join('');
    for (const cv of this.list.querySelectorAll<HTMLCanvasElement>('canvas[data-legend]')) drawLegend(cv, cv.dataset.legend as FilterKey);
    this.list.addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      const key = input.dataset.key as FilterKey | undefined;
      if (!key) return;
      if (input.checked) this.visible.add(key);
      else this.visible.delete(key);
      this.emit();
    });
    document.getElementById('filter-all-on')?.addEventListener('click', () => this.setAll(true));
    document.getElementById('filter-all-off')?.addEventListener('click', () => this.setAll(false));
    this.showCount();
  }

  private setAll(on: boolean): void {
    this.visible.clear();
    if (on) for (const k of ALL_FILTER_KEYS) this.visible.add(k);
    for (const input of this.list.querySelectorAll<HTMLInputElement>('input[data-key]')) input.checked = on;
    this.emit();
  }

  private emit(): void {
    this.showCount();
    this.onChange(this.visible);
  }

  private showCount(): void {
    const hidden = ALL_FILTER_KEYS.length - this.visible.size;
    this.count.textContent = hidden > 0 ? `${hidden} 種類を非表示` : 'すべて表示中';
    const badge = document.getElementById('filter-badge');
    if (badge) {
      badge.textContent = String(hidden);
      badge.classList.toggle('hidden', hidden === 0);
    }
  }

  get filter(): DisplayFilter {
    return this.visible;
  }

  isOpen(): boolean {
    return !this.panel.classList.contains('hidden');
  }

  setOpen(open: boolean): void {
    this.panel.classList.toggle('hidden', !open);
  }
}
