/**
 * 測定のみ：脅威の側の判断が何を根拠にしたか（知覚している人／群れの先頭／徘徊）と、1 Tick の移動を数える。判断・移動へは戻さない。
 * 実際の人・蓄えの現在位置との比較は、数えるためだけに読む（これまでの全知の判定＝世界全体から集まり場・最豊富の蓄えを選ぶ判定を、比較のためだけに残している）。
 * 値は state.familyMeter.counts の「脅威知覚:」から始まる欄（FamilyMeter.bumpFamily）へ入る。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { type ThreatDefinition } from '../data/threats';
import { isSocialBeing } from '../models/SpeciesSociety';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { bumpFamily } from './FamilyMeter';
import { meterScope } from './MeterScope';
import type { Threat } from './ThreatSystem';
import { levelOf, homeland, homelandX } from '../models/Geography';
import { WORLD_SPAN } from '../data/worldScale';

export type ThreatGoalSource = 'prey' | 'leader' | 'wander' | 'home-den' | 'home-edge';
const LABEL: Record<ThreatGoalSource, string> = {
  prey: '知覚中の人へ接近', leader: '群れの先頭へ追従', wander: '徘徊（人里の方へ。知覚している獲物なし）', 'home-den': '帰巣（保持している巣へ）', 'home-edge': '帰る（棲み家の側の縁へ）',
};
const M = (state: SimulationWorldState): number => state.scale.sizeM;
const bin = (m: number, edges: readonly number[]): string => {
  for (const e of edges) if (m <= e) return `${e}m以下`;
  return `${edges[edges.length - 1]}m超`;
};
const heldFood = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
const maxOf = (state: SimulationWorldState, k: string, v: number): void => {
  const c = state.familyMeter.counts;
  c[k] = Math.max(c[k] ?? 0, v);
};

/** これまでの全知の判定（測定の比較のためだけ）：世界全体の社会の者から、近いほど寄りやすい密な升を選ぶ */
/** 座標1単位あたりの升の数 */
const GATHER_GRID = 12;
function omniscientGathering(t: Threat, def: ThreatDefinition, prey: readonly WorldAgent[]): { x: number; y: number } | null {
  const counts = new Map<number, { n: number; sx: number; sy: number }>();
  for (const a of prey) {
    if (levelOf(a) < def.rangeLevel[0] || levelOf(a) > def.rangeLevel[1]) continue;
    const n = GATHER_GRID * WORLD_SPAN;
    const key = Math.min(n - 1, Math.floor(a.x * GATHER_GRID)) * n + Math.min(n - 1, Math.floor(a.y * GATHER_GRID));
    const c = counts.get(key) ?? { n: 0, sx: 0, sy: 0 };
    c.n++;
    c.sx += a.x;
    c.sy += a.y;
    counts.set(key, c);
  }
  let best: { x: number; y: number } | null = null;
  let bs = 0;
  for (const c of counts.values()) {
    const x = c.sx / c.n;
    const y = c.sy / c.n;
    const score = c.n / (1 + 6 * Math.hypot(x - t.x, y - t.y));
    if (score > bs) {
      bs = score;
      best = { x, y };
    }
  }
  return best;
}

/** 向かう先を決めた（行動の根拠別）。goal＝実際に向かう先、sensed＝知覚している人の数、anchor＝群れの先頭（自分なら自分） */
export function noteThreatGoal(
  state: SimulationWorldState, t: Threat, def: ThreatDefinition, source: ThreatGoalSource, goal: { x: number; y: number }, from: { x: number; y: number },
  sensed: number, anchor: { x: number; y: number }, leader?: { x: number; y: number; retreating: boolean }
): void {
  const P = `脅威知覚:${def.label}:`;
  const m = M(state);
  bumpFamily(state, `${P}行動:${LABEL[source]}`);
  const d = Math.hypot(goal.x - from.x, goal.y - from.y) * m;
  if (source === 'prey') {
    bumpFamily(state, `${P}対象種別:人（社会の者）`);
    bumpFamily(state, `${P}知覚中の人への実際の距離:${bin(d, [100, 300, 600, 900])}`);
    bumpFamily(state, `${P}知覚中の人への距離の計（m）`, d);
    maxOf(state, `${P}知覚中の人への距離の最大（m）`, d);
    // 向かう先が知覚（感知）の外だった件数（構造上 0。外の現在位置を使う配線が生じた時の検知）
    if (d > def.sense * m + 1e-6) bumpFamily(state, `${P}知覚外の現在位置を使った`);
    return;
  }
  if (source === 'leader') {
    bumpFamily(state, `${P}対象種別:群れの先頭（個体どうしの関係）`);
    const dl = Math.hypot(anchor.x - from.x, anchor.y - from.y) * m;
    bumpFamily(state, `${P}群れの先頭までの実際の距離:${bin(dl, [100, 300, 600, 900])}`);
    maxOf(state, `${P}群れの先頭までの距離の最大（m）`, dl);
    // 追従の先頭は知覚の内のものだけ（判断側で絞る）。外の先頭へ追従した件があれば検知する
    if (dl >= def.sense * m) bumpFamily(state, `${P}追従のうち先頭が知覚の外だった（検知。判断側で絞るので 0 のはず）`);
  } else {
    bumpFamily(state, `${P}対象種別:なし（既存の徘徊。向きは棲み家の帯域の縁）`);
    // 測定のみ：先頭（退いていない）はいるが知覚の外で、追従せず徘徊した件（先頭の現在位置は判断に使っていない）
    if (leader && !leader.retreating) {
      const dl = Math.hypot(leader.x - from.x, leader.y - from.y) * m;
      if (dl >= def.sense * m) {
        bumpFamily(state, `${P}先頭はいるが知覚の外で追従せず徘徊`);
        bumpFamily(state, `${P}先頭はいるが知覚の外で追従せず徘徊:先頭までの実際の距離:${bin(dl, [300, 600, 900, 1500])}`);
        maxOf(state, `${P}先頭はいるが知覚の外で追従せず徘徊:先頭までの距離の最大（m）`, dl);
      }
    }
  }
  // これまでの全知の判定なら向かっていた先（比較のためだけ。判断には使わない。全人口の走査を含むので、比較の測定が on の時だけ）
  if (sensed > 0 || !meterScope.compare) return;
  let old: { x: number; y: number } | null = null;
  let kind = '';
  if (t.kind === 'twobreath_crab') {
    let best: WorldAgent | null = null;
    for (const a of state.agents) {
      if (!isSocialBeing(a) || heldFood(a) <= 0.5) continue;
      if (!best || heldFood(a) > heldFood(best)) best = a;
    }
    old = best ?? { x: homelandX(0.5), y: homeland().y + 0.5 };
    kind = best ? '世界でいちばん蓄えの多い人' : '倉庫の位置（固定の座標）';
  } else if (t.kind !== 'memory_jelly' && source === 'wander') {
    old = omniscientGathering(t, def, state.agents.filter(isSocialBeing));
    kind = '世界全体の社会の者の集まり';
  }
  if (!old) return;
  const od = Math.hypot(old.x - from.x, old.y - from.y) * m;
  bumpFamily(state, `${P}情報がなく対象へ向かわなかった（これまでの全知なら向かっていた）:${kind}`);
  bumpFamily(state, `${P}情報がなく対象へ向かわなかった:その対象までの実際の距離:${bin(od, [300, 1000, 2000, 3000])}`);
  maxOf(state, `${P}情報がなく対象へ向かわなかった:その対象までの距離の最大（m）`, od);
}

/** 動かした後の1 Tick の移動（脅威の移動はすべて座標を直接動かす：moveToward。既存の歩幅は def.speed（帰る時は 1.2 倍）） */
export function noteThreatStep(state: SimulationWorldState, t: Threat, def: ThreatDefinition, source: ThreatGoalSource, from: { x: number; y: number }, mult = 1): void {
  const P = `脅威知覚:${def.label}:歩み:${LABEL[source]}:`;
  const m = M(state);
  const allowed = def.speed * mult;
  const actual = Math.hypot(t.x - from.x, t.y - from.y);
  bumpFamily(state, `${P}Tick`);
  bumpFamily(state, `${P}実際の変位の計（m）`, actual * m);
  maxOf(state, `${P}実際の変位の最大（m）`, actual * m);
  const r = allowed > 0 ? actual / allowed : 0;
  bumpFamily(state, `${P}変位の分布:${r <= 1.0001 ? '歩幅以下' : r <= 2 ? '歩幅の2倍まで' : '歩幅の2倍超'}`);
  if (r > 1.0001) {
    bumpFamily(state, `${P}歩幅を越えたTick`);
    bumpFamily(state, `${P}歩幅を越えた超過距離の計（m）`, (actual - allowed) * m);
  }
  bumpFamily(state, `${P}通常移動の外の直接座標ステップ（Tick）`);
}


