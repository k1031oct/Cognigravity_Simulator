/**
 * 工房の職場（作る人・鋳る人・加工する人の昼の仕事場）。第1段階の追加修正（2026-12-20 その6）。
 *
 * 以前は「住まいから通える（1.5km）工房が世界の施設の一覧にあればそこ（本人が見たかを問わない）、なければ集まり場+50m、
 * 領域に住んでいなければ住まい」という式で仕事場が決まっていた（HumanBehavior の bench）。
 * 今は、本人が見て覚えている工房（見えたものの記憶にある施設で、その施設が工房としてそこにある）のうち、
 * 住まいから通える距離（Venues.VISIT_M。既存の値）にあるいちばん近いもの。覚えている工房がなければ自分の住まいで作る
 * （Venues の冒頭の「施設がない間も営みは起きる：作る人は自分の住まいで作り」）。
 * 集まり場からの距離のような、世界の式による範囲の付与はない。
 * 作った場所の営み（Venues.noteActivity）が区画に積み重なり、施設が結晶化すれば、そこへ行って見た人がその工房を覚える。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Venue } from '../models/VenueTypes';
import { metersToNorm } from '../data/worldScale';
import { remembersVenue } from './space/Sight';
import { isAt, venueFor, VISIT_M } from './Venues';
import { bumpFamily } from './FamilyMeter';

export interface Bench {
  x: number;
  y: number;
  /** 本人が覚えている工房（なければ住まい） */
  venue: Venue | null;
}

/** 本人が見て覚えている工房のうち、住まいから通えるいちばん近いもの（同じなら id の小さい方）。なければ住まい */
export function benchFor(state: SimulationWorldState, a: WorldAgent): Bench {
  const r = metersToNorm(state.scale, VISIT_M);
  let best: Venue | null = null;
  let bx = 0;
  let by = 0;
  let bd = Infinity;
  for (const v of state.venues.venues) {
    if (v.kind !== 'workshop') continue;
    const t = remembersVenue(state, a, v.id);
    if (!t) continue;
    const d = Math.hypot(t.x - a.homeX, t.y - a.homeY);
    if (d > r || d > bd || (d === bd && best && v.id > best.id)) continue;
    best = v;
    bx = t.x;
    by = t.y;
    bd = d;
  }
  return best ? { x: bx, y: by, venue: best } : { x: a.homeX, y: a.homeY, venue: null };
}

const P = '工房:';
const where = (b: Bench): string => (b.venue ? '本人が覚えている工房' : '住まい');

/**
 * 測定のみ（判断へは戻さない）。仕事場を決めた・着いて働いた延べ Tick と、以前の式なら仕事場がどこだったかの比較。
 * 以前の式（venueFor ?? 集まり場+50m ?? 住まい）は、ここで比べるためだけに計算する
 */
export function noteBench(state: SimulationWorldState, a: WorldAgent, b: Bench, worked: boolean): void {
  const w = where(b);
  bumpFamily(state, `${P}仕事場を決めた:${w}（延べTick）`);
  if (b.venue && Math.hypot(b.x - a.homeX, b.y - a.homeY) > metersToNorm(state.scale, VISIT_M)) bumpFamily(state, `${P}監査:住まいから通える距離の外の工房を仕事場にした`);
  if (b.venue && !remembersVenue(state, a, b.venue.id)) bumpFamily(state, `${P}監査:覚えていない工房を仕事場にした`);
  const atBench = isAt(state, a, b);
  if (atBench) bumpFamily(state, `${P}仕事場に着いていた:${w}（延べTick）`);
  if (worked) bumpFamily(state, `${P}仕事場に着いて働いた:${w}（延べTick）`);
  // 以前の式の仕事場（比べるためだけ）。gatherPlace は毎ティックの見積もりの使い回し（住まいの区画ごと）を持つので、
  // 測定から呼ぶと実走の呼び出しの順が変わる。測定では呼ばず、住む生きた領域の中心だけを直接読む
  const old = venueFor(state, a, 'workshop');
  const t = old || a.territoryId === null ? null : state.territories.find((x) => x.id === a.territoryId && x.ruinTick === null) ?? null;
  const ruined = !old && a.territoryId !== null && !t;
  const oldAt = old ?? (t ? { x: t.x + metersToNorm(state.scale, 50), y: t.y } : ruined ? null : { x: a.homeX, y: a.homeY });
  const oldKind = old ? '住まいから通える工房（知覚を問わない）' : t ? '集まり場+50m' : ruined ? '集まり場+50m（住む領域が廃れていた。測定では位置を求めない）' : '住まい';
  bumpFamily(state, `${P}（測定のみ）以前の式なら:${oldKind}／今:${w}（延べTick）`);
  if (old && !b.venue) bumpFamily(state, `${P}（測定のみ）通える距離に工房があるが本人は覚えていない（延べTick）`);
  if (worked && oldAt && !isAt(state, a, oldAt)) bumpFamily(state, `${P}（測定のみ）以前の式の仕事場の外で、本人の営みで働いた:${w}（延べTick）`);
  if (worked && !oldAt) bumpFamily(state, `${P}（測定のみ）働いたが、以前の式の仕事場の位置を測定で求めなかった（未分離）:${w}（延べTick）`);
}

/** 測定のみ：品を作り終えた場所 */
export function noteBenchMade(state: SimulationWorldState, b: Bench): void {
  bumpFamily(state, `${P}品を作り終えた:${where(b)}`);
}
