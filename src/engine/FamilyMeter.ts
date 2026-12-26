/**
 * 家族の測定（出生位置・出生時の食料・出生後の親の関係と周期・懐胎の距離）。外から数えるだけで、判断・移動・出生へは戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { BirthRecord, PairTrack } from '../models/FamilyMeterTypes';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { AT_BASE, CHILD_STRAY } from './Family';
import { inStrandedCycle } from '../models/types';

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
  if (base.d !== null && !base.at) fm.outsideKids.push({ id: child.id, born: state.tick, d0: base.d * state.scale.sizeM, reached: -1, end: '' });
  t.births++;
  t.lastBirthTick = state.tick;
  fm.children.push({ id: child.id, born: state.tick, prevSat: child.satiety, prevOwnFood: foodOf(child), prevParentFood: foodOf(mother) + foodOf(father) });
}

/** 毎ティック（processFamilies）：人間の最多・出産した組が続いているか（終わりの理由）・子が食べた経路 */
export function trackFamilyTick(state: SimulationWorldState, night: boolean, rhythm = 0): void {
  const fm = state.familyMeter;
  const humans = state.agents.reduce((n, a) => n + (a.species === 'human' ? 1 : 0), 0);
  if (humans > fm.humanPeak) {
    fm.humanPeak = humans;
    fm.humanPeakTick = state.tick;
  }
  trackReturns(state, night);
  trackKids(state, rhythm);
  trackKidRelations(state);
  if (fm.pairs.length === 0) return;
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  for (const t of fm.pairs) {
    if (t.endTick >= 0) continue;
    const A = byId.get(t.a);
    const B = byId.get(t.b);
    if (A && B && A.partnerId === B.id && B.partnerId === A.id) {
      t.keptTicks++;
      if (inStrandedCycle(A) || inStrandedCycle(B)) t.strandedTicks++;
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
    returnPeople: Object.values(fm.returnPeople).reduce<Record<string, number>>((r, k) => ((r[k] = (r[k] ?? 0) + 1), r), {}),
    tripEnds: fm.tripEnds, openTrips: Object.keys(fm.trips).length, outsideKids: fm.outsideKids, kidDistSamples: fm.kidDistSamples, kidJobs: fm.kidJobs, kidRel: fm.kidRel,
  };
}


/** 独り立ち前の子が既存の見直しの経路で職に就いた（測定のみ） */
export function noteKidJob(state: SimulationWorldState, a: WorldAgent, job: string): void {
  const fm = state.familyMeter;
  bumpFamily(state, '子の職:独り立ち前の子が既存の経路で職に就いた');
  if (fm.kidJobs.length < 200) fm.kidJobs.push({ id: a.id, tick: state.tick, ageRatio: a.age / Math.max(1, a.maxAge), workCapacity: a.workCapacity, job });
}

const M = (state: SimulationWorldState, d: number): number => d * state.scale.sizeM;

/** 夜の帰還の往路：選ばれたTickに通常移動で実際に近づいた距離・AT_BASE 以内へ着いたか・往路の終わりの理由（processFamilies の末尾＝移動の後） */
function trackReturns(state: SimulationWorldState, night: boolean): void {
  const fm = state.familyMeter;
  const ids = Object.keys(fm.trips);
  if (ids.length === 0) return;
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  for (const k of ids) {
    const id = Number(k);
    const t = fm.trips[id];
    const a = byId.get(id);
    const end = (arrived: boolean, why: string, dEnd: number): void => {
      if (arrived) {
        bumpFamily(state, `夜帰還:AT_BASE 以内へ着いた往路:${t.species}`);
        state.family.parentReturns++;
      } else bumpFamily(state, `夜帰還:着かずに終わった往路:${t.species}`);
      bumpFamily(state, `夜帰還:往路の終わり:${arrived ? '着いた' : why}:${t.species}`);
      if (fm.tripEnds.length < 200) fm.tripEnds.push({ id, species: t.species, start: t.start, ticks: t.ticks, d0: t.d0, dEnd, arrived, why: arrived ? '着いた' : why });
      delete fm.trips[id];
    };
    if (!a) {
      end(false, '本人が亡くなった', t.dDecide);
      continue;
    }
    const d = M(state, Math.hypot(a.x - t.baseX, a.y - t.baseY));
    if (t.last === state.tick) {
      // このTickに目標に選ばれた：判断の時の距離と、通常移動の後の距離（m）
      const gain = t.dDecide - d;
      bumpFamily(state, `夜帰還:通常移動で実際に近づいた距離（m・正味）:${t.species}`, gain);
      if (gain > 0) bumpFamily(state, `夜帰還:通常移動で近づいたTick:${t.species}`);
      else bumpFamily(state, `夜帰還:通常移動で近づけなかった（同じか遠ざかった）Tick:${t.species}`);
      if (gain <= 0) bumpFamily(state, `夜帰還:通常移動で遠ざかった距離（m）:${t.species}`, -gain);
      if (d <= M(state, AT_BASE)) end(true, '', d);
      continue;
    }
    // 選ばれなかった：判断の中の理由があればそれ、なければ夜が明けた・子の独り立ち等で対象でなくなった
    end(false, t.broke || (night ? '対象でなくなった（子の独り立ち・死・住まいの変更・夜の前に）' : '夜が明けた'), d);
  }
}

/** 家族がそばにいるとみなす距離（既存の見える範囲 deedSee＝150m。新しい半径ではない） */
const SIGHT_M = 150;

/** 独り立ち前の幼い子：年齢由来で働けない子／働ける力ありの子に分けて、職・目標・拠点からの距離・親のそば・拠点外出生の子の到着（毎Tick。観測のみ） */
function trackKids(state: SimulationWorldState, rhythm: number): void {
  const fm = state.familyMeter;
  const sample = state.tick % 50 === 0;
  const open = new Map<number, (typeof fm.outsideKids)[number]>();
  for (const o of fm.outsideKids) if (!o.end) open.set(o.id, o);
  const seen = new Set<number>();
  let byId: Map<number, WorldAgent> | null = null;
  for (const c of state.agents) {
    if (c.independent || !c.dwelling) {
      if (open.has(c.id) && c.independent) { open.get(c.id)!.end = '独り立ち'; seen.add(c.id); }
      continue;
    }
    seen.add(c.id);
    byId ??= new Map(state.agents.map((x) => [x.id, x]));
    const young = c.tooYoungToWork;
    const g = young ? '年齢由来で働けない子' : '働ける力ありの子';
    const d = M(state, Math.hypot(c.x - c.dwelling.x, c.y - c.dwelling.y));
    const bucket = d <= M(state, AT_BASE) ? 'AT_BASE以内' : d <= M(state, CHILD_STRAY) ? 'AT_BASE超〜CHILD_STRAY以内' : d <= 1000 ? 'CHILD_STRAY超〜1km' : d <= 2000 ? '1〜2km' : '2km超';
    bumpFamily(state, `幼い子の拠点からの距離:${bucket}（延べTick）`);
    bumpFamily(state, `${g}の拠点からの距離:${bucket}（延べTick）`);
    if (sample && !young && fm.kidDistSamples.length < 4000) fm.kidDistSamples.push(d);
    // 通常行動で選ばれた目標の種類（本人の intent の文言を数字・括弧を除いてまとめる）
    const kind = (c.intent || '（なし）').replace(/#\d+/g, '#').replace(/[（(].*?[）)]/g, '').replace(/\d+/g, 'N').slice(0, 24);
    bumpFamily(state, `幼い子の目標:${kind}`);
    bumpFamily(state, `${g}の目標:${kind}`);
    bumpFamily(state, `${g}:延べTick`);
    bumpFamily(state, '幼い子（独り立ち前）:延べTick');
    if (c.workCapacity > 0) bumpFamily(state, '幼い子（独り立ち前）:働ける力ありのTick');
    // 時間帯（既存の線：夜 <0.22・>0.82、夕べ 0.62〜0.82）と、本人の humanAutonomy（0.72 未満は混血の環境周期・昼の既定の分岐、以上は夜・夕べの分岐を通る）
    if (young) {
      bumpFamily(state, `働けない子:時間帯:${rhythm < 0.22 || rhythm > 0.82 ? '夜' : rhythm >= 0.62 ? '夕べ' : '昼'}`);
      bumpFamily(state, `働けない子:humanAutonomy:${c.humanAutonomy >= 0.72 ? '0.72以上（夜・夕べの分岐を通る）' : '0.72未満（混血の環境周期か昼の既定の分岐）'}`);
    }
    if (c.job !== null) { bumpFamily(state, '幼い子（独り立ち前）:職を持つTick'); bumpFamily(state, `${g}:職を持つTick`); }
    if (c.task) bumpFamily(state, '幼い子（独り立ち前）:務めを持つTick');
    // 職由来の状態：職・職由来の務め（建築）・開いている仕事の一巡り・職の目標（intent に「として働く」）・仕事を進めた（workedTicks の増加）
    if (c.task?.kind === 'build') bumpFamily(state, `${g}:職由来の務め（建築）を持つTick`);
    if (c.workRound) bumpFamily(state, `${g}:仕事の一巡りを持つTick`);
    if (/として働く|診療|工房|見張る|鉱脈|治療|救助/.test(c.intent ?? '')) bumpFamily(state, `${g}:職由来の目標のTick`);
    const pw = fm.kidWorked[c.id];
    if (pw !== undefined && c.workedTicks > pw) bumpFamily(state, `${g}:仕事を実際に進めたTick`);
    fm.kidWorked[c.id] = c.workedTicks;
    // 実際に動いた距離（前Tickの位置との差。通常移動・既存の経路の結果）：目標の種類ごと
    const pp = fm.kidPos[c.id];
    if (pp) {
      const mv = M(state, Math.hypot(c.x - pp[0], c.y - pp[1]));
      bumpFamily(state, `${g}:実際に動いた距離（m・計）`, mv);
      if (mv > 1e-6) bumpFamily(state, `${g}:動いたTick`);
      bumpFamily(state, `${g}の移動距離（m）:${kind}`, mv);
      if (young) bumpFamily(state, `${g}:${d <= M(state, AT_BASE) ? '拠点にいた' : '拠点の外にいた'}Tick`);
      // 置き換えた経路ごとの実移動（働けない子。経路は ChildWork.stayIfTooYoung が残す）
      if (young) {
        const rt = fm.kidRoute[c.id] ?? '（置き換えなし）';
        bumpFamily(state, `働けない子の経路別:${rt}:延べTick`);
        bumpFamily(state, `働けない子の経路別:${rt}:実際に動いたTick`, mv > 1e-6 ? 1 : 0);
        bumpFamily(state, `働けない子の経路別:${rt}:実際に動いた距離（m・計）`, mv);
        bumpFamily(state, `働けない子の経路別:${rt}:${d <= M(state, AT_BASE) ? '拠点' : '拠点の外'}のTick`);
      }
      if (young && c.intent.startsWith('年齢でまだ働けない：今いる場所に留まる')) bumpFamily(state, `${g}:留まる目標のTick:${d <= M(state, AT_BASE) ? '拠点' : '拠点の外'}`);
    }
    fm.kidPos[c.id] = [c.x, c.y];
    delete fm.kidRoute[c.id];
    // 通常移動の外で座標が動いた量（前のTickの終わり→通常移動の直前、通常移動の直後→このTickの終わり）。経路は分けていない
    const mv2 = fm.kidMove[c.id];
    if (young && mv2 && pp) {
      const outside = M(state, Math.hypot(mv2[0] - pp[0], mv2[1] - pp[1])) + M(state, Math.hypot(c.x - mv2[2], c.y - mv2[3]));
      if (outside > 1e-6) { bumpFamily(state, `${g}:通常移動の外で座標が動いたTick`); bumpFamily(state, `${g}:通常移動の外で座標が動いた距離（m・計）`, outside); }
    }
    if (!fm.kidRel.some((k) => k.id === c.id)) fm.kidRel.push({ id: c.id, born: state.tick, mother: c.motherId, father: c.fatherId, young: {}, ableTick: -1, indepTick: -1, keptAble: {}, keptIndep: {}, reAble: {}, reIndep: {}, late: {}, end: '' });
    // 親のそば（既存の見える範囲 150m 以内に、生きている親がいたTick）
    const near = [c.motherId, c.fatherId].some((pid) => {
      const p = byId!.get(pid);
      return !!p && p.energy > 0 && M(state, Math.hypot(p.x - c.x, p.y - c.y)) <= SIGHT_M;
    });
    if (near) bumpFamily(state, `${g}:親が150m以内にいたTick`);
    const near60 = [c.motherId, c.fatherId].some((pid) => {
      const p = byId!.get(pid);
      return !!p && p.energy > 0 && M(state, Math.hypot(p.x - c.x, p.y - c.y)) <= 60;
    });
    if (near60) bumpFamily(state, `${g}:親が60m以内にいたTick`);
    const o = open.get(c.id);
    if (o && o.reached < 0 && d <= M(state, AT_BASE)) o.reached = state.tick;
  }
  for (const [id, o] of open) if (!seen.has(id) && !o.end) o.end = o.reached >= 0 ? '着いた後に亡くなった' : '着かずに亡くなった';
}

/** 本人の既存の関係記憶：会話・記録で受けた記憶（contacts。8人の器）と、実際に接触して蓄積した相手（bondWith。海・山の民が中心）。(id, 最後に更新されたTick) */
function memoryOf(c: WorldAgent): [number, number][] {
  const out: [number, number][] = c.contacts.map((x) => [x.fromId, x.refreshed]);
  for (const b of c.bondWith) out.push([b.id, b.seen]);
  return out;
}

/**
 * 子の頃に記憶に入った相手が、働けるようになった時・独り立ちした時に残っていたか、その後に記憶が更新されたか（再接触）。
 * 本人の記憶（最大 8＋4 件）だけを読む。全個体対の表・全体走査は持たない。親子・きょうだいとそれ以外は、記憶の相手の motherId／fatherId で分ける
 */
function trackKidRelations(state: SimulationWorldState): void {
  const fm = state.familyMeter;
  if (fm.kidRel.length === 0) return;
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  for (const k of fm.kidRel) {
    if (k.end) continue;
    const c = byId.get(k.id);
    if (!c) {
      k.end = '亡くなった';
      continue;
    }
    const cls = (id: number): string => {
      if (id === k.mother || id === k.father) return '親';
      const o = byId.get(id);
      if (!o) return '不明（記憶の相手が既にいない）';
      return (k.mother >= 0 && o.motherId === k.mother) || (k.father >= 0 && o.fatherId === k.father) ? 'きょうだい' : 'それ以外';
    };
    const mem = memoryOf(c);
    if (c.tooYoungToWork) {
      for (const [id] of mem) if (!(id in k.young)) k.young[id] = { tick: state.tick, cls: cls(id) };
      continue;
    }
    if (k.ableTick < 0) {
      k.ableTick = state.tick;
      for (const [id] of mem) if (id in k.young) k.keptAble[k.young[id].cls] = (k.keptAble[k.young[id].cls] ?? 0) + 1;
    }
    if (c.independent && k.indepTick < 0) {
      k.indepTick = state.tick;
      for (const [id] of mem) if (id in k.young) k.keptIndep[k.young[id].cls] = (k.keptIndep[k.young[id].cls] ?? 0) + 1;
    }
    for (const [id, at] of mem) {
      if (id in k.young) {
        if (at > k.ableTick && !(id in k.reAble)) k.reAble[id] = k.young[id].cls;
        if (k.indepTick >= 0 && at > k.indepTick && !(id in k.reIndep)) k.reIndep[id] = k.young[id].cls;
      } else if (at > k.ableTick && !(id in k.late)) k.late[id] = cls(id);
    }
  }
}
