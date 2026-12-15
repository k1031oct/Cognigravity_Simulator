/**
 * 異種の組の拠点づくり（BaseBuilding）の測定。外から数えるだけで、判断・移動・建築へは戻さない。
 * 中断・失敗の理由は、そのTickに観測できる本人の状態だけで分ける（観測できない理由は推測で断定せず「不明」）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { HUNGRY_NATIVE, AWAY_MIN_ENERGY } from '../models/NativeSocialLife';

export function bump(state: SimulationWorldState, key: string, n = 1): void {
  const m = state.baseBuild.counts;
  m[key] = (m[key] ?? 0) + n;
}

/** 老い（沈殿葬・霧散葬へ向かう）の判定。behaveAbyssal／behaveHighlander の先頭の条件と同じ線 */
export function dyingOfAge(a: WorldAgent): boolean {
  return a.age > a.maxAge * 0.88 || (a.species === 'abyssal' && a.noise > 94) || (a.species === 'highlander' && a.etherealness > 85);
}

/** 往復の途中なのに、このTickに拠点づくりの行動へ届かなかった本人の、観測できる状態 */
export function whyNotAdvanced(a: WorldAgent): string {
  if (dyingOfAge(a)) return '老い（沈殿葬・霧散葬へ）';
  if (a.forage) return '生理・採食（採食の往復中）';
  if (a.satiety < HUNGRY_NATIVE || a.energy < AWAY_MIN_ENERGY) return '生理（空腹か体力の線以下）';
  if (a.homeward || a.cycleState === 'excursion' || a.cycleState === 'stranded') return '潮・帰還（越境・帰還）';
  if (a.isRebel && a.species === 'highlander') return 'その他（反抗者の行き先が先）';
  if (a.genesis !== 'climbed' && a.genesis !== 'conscious') return 'その他（原型・人型）';
  if (a.spatial.trapped) return 'その他（崩れた穴に閉じ込められている）';
  return '不明（上のどれでもない）';
}

/** 実行の終わりの要約（runOne.ts が JSON にする） */
export function baseBuildSummary(state: SimulationWorldState): unknown {
  const bb = state.baseBuild;
  const carriedNow = state.agents.reduce((t, a) => t + (a.basePlan?.carry ?? 0), 0);
  const openTrips = state.agents.filter((a) => a.basePlan?.trip).map((a) => ({ id: a.id, species: a.species, phase: a.basePlan!.trip!.phase }));
  return {
    counts: bb.counts,
    samples: bb.samples,
    sites: bb.sites.map((s) => ({ ...s })),
    carriedNow,
    openTrips,
    plansOpen: state.agents.filter((a) => a.basePlan).length,
    unitsAtSitesEnd: bb.sites.reduce((t, s) => t + s.units, 0),
    strayEnd: bb.sites.reduce((t, s) => t + s.stray, 0),
    family: { ...state.family },
    dwellingsBuilt: { ...state.necessities.dwellingsBuilt },
    loadBase: { hauls: state.space.load.hauls.base, kg: state.space.load.kg.base, split: state.space.load.split.base, leftKg: state.space.load.leftKg.base, cannot: state.space.load.cannot.base, heavy: state.space.load.heavy.base },
  };
}
