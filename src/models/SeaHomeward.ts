/**
 * 海の身体の故郷への帰還（潮が引くか、生理の線で海の食料帯へ帰る）と越境の出発。
 * AgentBehavior.ts から移した（2026-12-20 decideTarget の種族切替の統合。中身は同じ）
 */
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import { inStrandedCycle } from './types';
import { canReturnHome } from './NativeImpulses';
import { noteSnapshot, retClassOf } from '../engine/IgnitionFunnel';
import { noteCausal } from '../engine/EmergenceMeter';
import { naturalFoodAtHand } from '../engine/NativeMetabolism';
import { APPETITE_SATIETY } from '../engine/PopulationCarryingCapacity';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from './NativeSocialLife';

/**
 * 越境に出られない理由：既存の生理の線（HUNGRY_NATIVE・AWAY_MIN_ENERGY）を下回っている、または
 * 線で始まった帰還が線まで戻っていない。出られるなら null（潮での出発と、学んだ対策 shed_at_tide の両方が通る）
 */
export function excursionHeldBack(a: WorldAgent): string | null {
  if (belowNativeLines(a)) return lineReason(a);
  if (a.homeward && a.homeward.reason !== '潮が引いた' && !homewardRecovered(a)) return '帰還の回復の途中';
  return null;
}

/** 越境に出る（開いている帰還の記録を閉じ、出発の Tick を覚える。塞がっていた浅瀬の覚えは忘れる） */
export function departOnExcursion(agent: WorldAgent, state: SimulationWorldState, why: string): void {
  endHomeward(agent, state, why);
  agent.cycleState = 'excursion';
  agent.excursionStart = state.tick;
  // 前の越境で塞がっていた浅瀬の覚えは、その越境の間だけ（潮で結節は減るので、次はまた近い所から試す）
  agent.fullShallows = [];
}

/** 既存の生理の線（HUNGRY_NATIVE・AWAY_MIN_ENERGY）を下回っているか */
export function belowNativeLines(a: WorldAgent): boolean {
  return a.satiety < HUNGRY_NATIVE || a.energy < AWAY_MIN_ENERGY;
}

/** 下回っている線の名前 */
export function lineReason(a: WorldAgent): string {
  const hungry = a.satiety < HUNGRY_NATIVE;
  const tired = a.energy < AWAY_MIN_ENERGY;
  return hungry && tired ? '空腹と体力低下' : hungry ? '空腹' : '体力低下';
}

/** 帰還の終わり：既存の食欲の線（APPETITE_SATIETY）と、体力の線で出たなら AWAY_MIN_ENERGY まで戻ったか */
export function homewardRecovered(a: WorldAgent): boolean {
  const h = a.homeward;
  return !!h && a.satiety >= APPETITE_SATIETY && (!h.energyLine || a.energy >= AWAY_MIN_ENERGY);
}

/** 海の民が故郷の海の食料帯へ帰ろうとし始める（測定：理由・旧判定・その時の身体） */
export function startHomeward(agent: WorldAgent, state: SimulationWorldState, reason: string): void {
  const gateOk = canReturnHome(agent, state);
  const cls = retClassOf(agent);
  agent.homeward = { start: state.tick, reason, reached: -1, ate: 0, stranded: 0, gateOk, energyLine: agent.energy < AWAY_MIN_ENERGY, startCls: cls };
  agent.excursionStart = -1;
  noteCausal(state, `home:帰ろうとした:${reason}`);
  noteCausal(state, `home:帰ろうとした:旧判定で${gateOk ? '帰れる' : '残留'}`);
  noteCausal(state, `ret:${cls}:試み:${reason}`);
  if (inStrandedCycle(agent)) noteCausal(state, 'home:帰ろうとした:既に残留と記録されていた');
  if (naturalFoodAtHand(agent)) {
    noteCausal(state, 'home:帰ろうとした:既に食料帯にいた');
    noteCausal(state, `ret:${cls}:試みた時に既に食料帯にいた`);
  }
  noteSnapshot(state, `帰ろうとし始めた時:${cls}`, agent);
}

/** 故郷の海の食料帯に着いた（通常の個体は故郷の暮らしへ。反抗者の表示は BandStages.rebelWhereaboutsStage が合わせる） */
export function arriveHomeward(agent: WorldAgent, state: SimulationWorldState, normal: boolean): void {
  const h = agent.homeward;
  if (!h) return;
  h.reached = state.tick;
  if (normal) {
    agent.cycleState = 'home';
    agent.strandedCycles = 0;
  }
  noteCausal(state, 'home:食料帯に着いた');
  noteCausal(state, `ret:${retClassOf(agent)}:食料帯に着いた`);
  noteCausal(state, `retdef:食料帯に着いた:開始時${h.startCls}→着いた時${retClassOf(agent)}`);
  noteCausal(state, 'home:着くまでのTick', state.tick - h.start);
  if (h.stranded > 0) noteCausal(state, 'home:残留と記録された後に着いた');
}

/** 帰還の記録を閉じる（測定のみ） */
export function endHomeward(agent: WorldAgent, state: SimulationWorldState, why: string): void {
  const h = agent.homeward;
  if (!h) return;
  const cls = retClassOf(agent);
  if (h.reached < 0) {
    noteCausal(state, `home:届かなかった:${why}`);
    noteCausal(state, `ret:${cls}:届かなかった・戻れなかった:${why}`);
  } else {
    const already = h.reached === state.tick && why.startsWith('線まで戻り');
    noteCausal(state, `home:着いた後:${already ? '着いた時に既に線以上・' : ''}${why}${h.ate > 0 ? '（食べた）' : '（食べられなかった）'}`);
    if (h.ate > 0) {
      noteCausal(state, 'home:着いて食べられた');
      noteCausal(state, `ret:${cls}:着いて食べられた`);
    }
    noteCausal(state, 'home:着いて食べた量', h.ate);
    if (why.startsWith('線まで戻り')) {
      noteCausal(state, `ret:${cls}:線まで回復${already ? '（着いた時に既に）' : ''}`);
      noteCausal(state, `ret:${cls}:元の暮らしへ戻った`);
      noteCausal(state, 'home:着いてから線まで戻るまでのTick', state.tick - h.reached);
    } else noteCausal(state, `ret:${cls}:着いた後、線まで戻る前に終わった:${why}`);
  }
  noteCausal(state, `home:旧判定で${h.gateOk ? '帰れる' : '残留'}:${h.reached < 0 ? '届かなかった' : '着いた'}`);
  agent.homeward = null;
}
