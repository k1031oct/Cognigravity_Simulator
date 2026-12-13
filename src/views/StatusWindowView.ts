/**
 * ステータスウィンドウ（右側へ重なる1つのウィンドウ）。
 * 指標・チャート・偉人・個体・プレイヤー・年代記（長編）・記録庫・ログ・CSV 保存を1つにまとめ、別々のモーダルを増やさない。
 * 内部は栞タブではなく wiki 型のサイドメニュー（カテゴリは開閉式で項目数を表示し、記録庫の7項目は件数付きで入れ子）。
 * 広い画面では左に常時表示し、狭い画面では目次ボタンから左に出るドロワーで開く。本文だけを内部スクロールさせる。
 */

import { RECORDS_TAB_LABELS, type RecordsTab } from '../state/RecordsUiState';

export type StatusItem =
  | 'population'
  | 'ecology'
  | 'wchart'
  | 'agent'
  | 'legends'
  | 'players'
  | 'chronicle'
  | `records:${RecordsTab}`
  | 'logs'
  | 'csv';

interface MenuItem {
  id: StatusItem;
  label: string;
  sub?: boolean;
  /** 入れ子の見出し（この項目の前に出す） */
  group?: string;
}

const RECORD_TABS = Object.keys(RECORDS_TAB_LABELS) as RecordsTab[];

const MENU: { id: string; label: string; items: MenuItem[] }[] = [
  {
    id: 'world',
    label: '世界の指標',
    items: [
      { id: 'population', label: '人口と種族' },
      { id: 'ecology', label: '生態系・経済' },
      { id: 'wchart', label: '思考偏差の推移' },
    ],
  },
  {
    id: 'people',
    label: '人物',
    items: [
      { id: 'agent', label: '個体' },
      { id: 'legends', label: '偉人' },
      { id: 'players', label: 'プレイヤー' },
    ],
  },
  {
    id: 'records',
    label: '記録',
    items: [
      { id: 'chronicle', label: '年代記（長編）' },
      ...RECORD_TABS.map((t, i) => ({ id: `records:${t}` as StatusItem, label: RECORDS_TAB_LABELS[t], sub: true, group: i === 0 ? '記録庫' : undefined })),
      { id: 'logs', label: 'ログ' },
    ],
  },
  { id: 'export', label: '書き出し', items: [{ id: 'csv', label: 'CSV 保存' }] },
];

/** 本文の節（記録庫の7項目は1つの節を共有する） */
const sectionOf = (item: StatusItem): string => (item.startsWith('records:') ? 'records' : item);

export class StatusWindowView {
  private readonly win = document.getElementById('status-window')!;
  private readonly menu = document.getElementById('status-menu')!;
  private readonly backdrop = document.getElementById('status-menu-backdrop')!;
  private readonly content = document.getElementById('status-content')!;
  private current: StatusItem = 'population';
  private readonly collapsed = new Set<string>();
  private counts: Partial<Record<StatusItem, number>> = {};

  constructor(private readonly onChange: (open: boolean, item: StatusItem) => void) {
    document.getElementById('status-close')?.addEventListener('click', () => this.close());
    document.getElementById('status-menu-btn')?.addEventListener('click', () => this.setDrawer(!this.menu.classList.contains('is-open')));
    this.backdrop.addEventListener('click', () => this.setDrawer(false));
    this.menu.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-item],[data-cat]');
      if (!el) return;
      if (el.dataset.cat) {
        const c = el.dataset.cat;
        if (this.collapsed.has(c)) this.collapsed.delete(c);
        else this.collapsed.add(c);
        this.renderMenu();
        return;
      }
      this.select(el.dataset.item as StatusItem);
      this.setDrawer(false);
    });
    this.renderMenu();
  }

  isOpen(): boolean {
    return !this.win.classList.contains('hidden');
  }

  item(): StatusItem {
    return this.current;
  }

  open(item: StatusItem = this.current): void {
    this.win.classList.remove('hidden');
    this.select(item);
  }

  close(): void {
    if (!this.isOpen()) return;
    this.win.classList.add('hidden');
    this.setDrawer(false);
    this.onChange(false, this.current);
  }

  toggle(): void {
    if (this.isOpen()) this.close();
    else this.open();
  }

  select(item: StatusItem): void {
    const changed = item !== this.current;
    this.current = item;
    const sec = sectionOf(item);
    for (const el of this.content.querySelectorAll<HTMLElement>('[data-section]')) el.classList.toggle('hidden', el.dataset.section !== sec);
    if (changed) this.content.scrollTop = 0;
    this.renderMenu();
    if (this.isOpen()) this.onChange(true, item);
  }

  /** 項目の件数（メニューに出す） */
  setCounts(counts: Partial<Record<StatusItem, number>>): void {
    const same = Object.entries(counts).every(([k, v]) => this.counts[k as StatusItem] === v);
    if (same) return;
    this.counts = { ...this.counts, ...counts };
    this.renderMenu();
  }

  private setDrawer(open: boolean): void {
    this.menu.classList.toggle('is-open', open);
    this.backdrop.classList.toggle('hidden', !open);
  }

  private renderMenu(): void {
    this.menu.innerHTML = MENU.map((cat) => {
      const closed = this.collapsed.has(cat.id);
      const head = `<button type="button" class="status-cat" data-cat="${cat.id}" aria-expanded="${!closed}"><span>${closed ? '▸' : '▾'} ${cat.label}</span><span class="status-count">${cat.items.length}</span></button>`;
      if (closed) return head;
      return (
        head +
        cat.items
          .map((it) => {
            const n = this.counts[it.id];
            const group = it.group ? `<div class="status-item" style="cursor:default;color:#94a3b8">🗂 ${it.group}<span class="status-count">${RECORD_TABS.length}</span></div>` : '';
            return `${group}<button type="button" class="status-item${it.sub ? ' sub' : ''}${it.id === this.current ? ' is-on' : ''}" data-item="${it.id}"><span class="truncate">${it.label}</span>${n !== undefined ? `<span class="status-count">${n}</span>` : ''}</button>`;
          })
          .join('')
      );
    }).join('');
  }
}
