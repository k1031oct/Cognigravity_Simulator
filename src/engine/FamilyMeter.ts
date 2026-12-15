/**
 * 家族の測定（出生位置・出生時の食料・出生後の親の関係と周期・懐胎の距離）。外から数えるだけで、判断・移動・出生へは戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { BirthRecord, PairTrack } from '../models/FamilyMeterTypes';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';

export const foodOf = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
export const bumpFamily = (state: SimulationWorldState, k: string, n = 1): void => {
  const c = state.familyMeter.counts;
  c[k] = (c[k] ?? 0) + n;
};
const key = (a: number, b: number): string => `${Math.min(a, b)}-${Math.max(a, b)}`;
const trackOf = (state: SimulationWorldState, a: number, b: number): PairTrack | undefined =>
  state.familyMeter.pairs.find((p) => p.a === Math.min(a, b) && p.b === Math.max(a, b) && p.endTick < 0);

/** 出産の直前の状態（出生処理の前後を比べる） */
export interface BirthPre {
  motherSat: number;
  food: number;
  motherCycle: string;
  fatherCycle: string;
}
export const birthPre = (mother: WorldAgent, father: WorldAgent): BirthPre => ({ motherSat: mother.satiety, food: foodOf(mother) + foodOf(father), motherCycle: mother.cycleState, fatherCycle: father.cycleState });

/** 懐胎が成立した：その時の母と父の距離・母と拠点の距離 */
export function noteConception(state: SimulationWorldState, kind: 'hybrid' | 'pure', mother: WorldAgent, father: WorldAgent, dMotherBase: number | null): void {
  const dist = Math.hypot(mother.x - father.x, mother.y - father.y);
  state.familyMeter.conceptions.push({ tick: state.tick, kind, dist, dMotherBase });
  const t = trackOf(state, mother.id, father.id);
  if (t && t.lastBirthTick >= 0 && t.gaps.length < t.births) {
    t.conceptionsAfter++;
    t.gaps.push(state.tick - t.lastBirthTick);
  }
}

/** 懐胎が母の cooldown で延びた（そばにいて子を持てる年齢だったTick） */
export function noteCooldownDeferred(state: SimulationWorldState, mother: WorldAgent, father: WorldAgent): void {
  bumpFamily(state, 'cooldown:母の出産後の冷却で新しい懐胎が始まらなかった延べTick');
  const t = trackOf(state, mother.id, father.id);
  if (t) t.cooldownDeferred++;
  else bumpFamily(state, 'cooldown:延びたが出産を追跡していない組（冷却が組の出産以外から来た）');
}

/** 出産した（出生処理の後）：子の位置・食料・両親の関係と周期 */
export function noteBirth(
  state: SimulationWorldState, kind: 'hybrid' | 'pure', mother: WorldAgent, father: WorldAgent, child: WorldAgent, pre: BirthPre, base: { d: number | null; at: boolean }
): void {
  const fm = state.familyMeter;
  const rec: BirthRecord = {
    tick: state.tick, kind, motherSpecies: mother.species, motherId: mother.id, fatherId: father.id,
    dMotherChild: Math.hypot(child.x - mother.x, child.y - mother.y), dMotherBase: base.d,
    dFatherMother: Math.hypot(father.x - mother.x, father.y - mother.y), hasBase: base.d !== null, atBase: base.at, motherY: mother.y,
    childSatiety: child.satiety, motherSatBefore: pre.motherSat, motherSatAfter: mother.satiety, foodBefore: pre.food, foodAfter: foodOf(mother) + foodOf(father),
    partnersKept: mother.partnerId === father.id && father.partnerId === mother.id,
    motherCycleBefore: pre.motherCycle, motherCycleAfter: mother.cycleState, fatherCycleBefore: pre.fatherCycle, fatherCycleAfter: father.cycleState,
  };
  fm.births.push(rec);
  let t = trackOf(state, mother.id, father.id);
  if (!t) {
    t = { a: Math.min(mother.id, father.id), b: Math.max(mother.id, father.id), kind, firstBirthTick: state.tick, lastBirthTick: -1, births: 0, conceptionsAfter: 0, gaps: [], cooldownDeferred: 0, keptTicks: 0, strandedTicks: 0, endTick: -1, endReason: '' };
    fm.pairs.push(t);
  }
  t.births++;
  t.lastBirthTick = state.tick;
  fm.children.push({ id: child.id, born: state.tick, prevSat: child.satiety, prevOwnFood: foodOf(child), prevParentFood: foodOf(mother) + foodOf(father) });
}

/** 毎ティック（processFamilies）：人間の最多・出産した組が続いているか（終わりの理由）・子が食べた経路 */
export function trackFamilyTick(state: SimulationWorldState): void {
  const fm = state.familyMeter;
  const humans = state.agents.reduce((n, a) => n + (a.species === 'human' ? 1 : 0), 0);
  if (humans > fm.humanPeak) {
    fm.humanPeak = humans;
    fm.humanPeakTick = state.tick;
  }
  if (fm.pairs.length === 0) return;
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  for (const t of fm.pairs) {
    if (t.endTick >= 0) continue;
    const A = byId.get(t.a);
    const B = byId.get(t.b);
    if (A && B && A.partnerId === B.id && B.partnerId === A.id) {
      t.keptTicks++;
      if (A.cycleState === 'stranded' || B.cycleState === 'stranded') t.strandedTicks++;
      continue;
    }
    t.endTick = state.tick;
    if (!A && !B) t.endReason = '死（二人とも亡くなった）';
    else if (!A || !B) t.endReason = `死（${!A ? t.a : t.b} が亡くなった。生き残った側の cycleState=${(A ?? B)!.cycleState}）`;
    else t.endReason = `伴侶関係の解消（死ではない。cycleState ${A.cycleState}/${B.cycleState}・食料値 ${A.satiety.toFixed(0)}/${B.satiety.toFixed(0)}）`;
  }
  // 子の食べた経路：満腹値が増えたTickに、子自身の蓄えが減ったか、同じTickに親の蓄えが減ったか（同じTickの共起。因果の断定はしない）
  fm.children = fm.children.filter((c) => {
    const kid = byId.get(c.id);
    if (!kid || state.tick - c.born > 300) return false;
    const mother = byId.get(kid.motherId);
    const father = byId.get(kid.fatherId);
    const own = foodOf(kid);
    const parents = (mother ? foodOf(mother) : 0) + (father ? foodOf(father) : 0);
    bumpFamily(state, 'child:追跡したTick');
    if (kid.satiety > c.prevSat + 0.5) {
      bumpFamily(state, 'child:満腹値が増えたTick');
      if (own < c.prevOwnFood - 1e-9) bumpFamily(state, 'child:満腹値が増えたTick:自分の蓄えが減った（自分で食べた）');
      else if (parents < c.prevParentFood - 1e-9) bumpFamily(state, 'child:満腹値が増えたTick:同じTickに親の蓄えが減った（親が食べさせた／買った可能性。共起）');
      else bumpFamily(state, 'child:満腹値が増えたTick:蓄えの減りが見えない（海・山の民の自然の糧・難産以外の経路・不明）');
    }
    c.prevSat = kid.satiety;
    c.prevOwnFood = own;
    c.prevParentFood = parents;
    return true;
  });
}

/** 実行の終わりの要約 */
export function familyMeterSummary(state: SimulationWorldState): unknown {
  const fm = state.familyMeter;
  return {
    births: fm.births, conceptions: fm.conceptions, pairs: fm.pairs, counts: fm.counts,
    humanPeakRun: fm.humanPeak, humanPeakTick: fm.humanPeakTick, humanPeakEra: state.maxHumanPop,
    pairKeyExample: key(0, 1),
  };
}
