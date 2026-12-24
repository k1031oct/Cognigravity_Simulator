/**
 * 測定・構造確認のスクリプトが、量の属する時計で世界を進めるための共通の口（src の振る舞いには触らない）
 *  - 動作の時計：engine.step() 1回 ＝ 1 Tick ＝ 1秒（移動と身体の連続の率だけ）
 *  - 拍：360暦秒。state.tick・*_TICKS はこれで数える。変換前の「1 Tick」（判断・相互作用・社会・環境が1回進む間）はこれに当たる
 */
import type { SimulationEngine, StepResult } from '../../src/engine/SimulationEngine';
import type { SimulationWorldState } from '../../src/models/WorldState';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { moveAgentFor } from '../../src/models/AgentMotion';
import { moveThreats } from '../../src/engine/ThreatSystem';
import { BEAT_SECONDS } from '../../src/data/timeScale';

/** 拍1つの間に進む動作の Tick 数（「一日の早さ」が 360 を超えない時） */
export const ticksPerBeat = (state: SimulationWorldState): number => Math.max(1, Math.round(BEAT_SECONDS / state.dayPace));

/**
 * 次の拍が来るまで動作の Tick を刻み1で進める（通常の実行と同じ刻み。粗くしない）。終わりは拍の処理をしたその Tick。
 * 変換前の step() 1回に当たる。最初の1回は暦 0秒の拍なので 1 Tick で来る
 */
export function stepBeat(engine: SimulationEngine): StepResult {
  const from = engine.getState().tick;
  const out: StepResult = { chronicled: null, newCivilizationStarted: false };
  while (engine.getState().tick === from) {
    const r = engine.step();
    out.chronicled = r.chronicled ?? out.chronicled;
    out.newCivilizationStarted ||= r.newCivilizationStarted;
  }
  return out;
}

/** 拍を n 回進める */
export function runBeats(engine: SimulationEngine, n: number): void {
  for (let i = 0; i < n; i++) stepBeat(engine);
}

/** 拍の判断が置いた歩み（AgentMotion）で、個体を拍1つ分だけ歩かせる（動作の Tick ごとの moveAgent と同じ式） */
export function moveOneBeat(state: SimulationWorldState, agent: WorldAgent): void {
  moveAgentFor(agent, state, ticksPerBeat(state), 1, false);
}

/** 拍の判断が置いた行き先へ、脅威を拍1つ分だけ歩かせる。接触・襲撃も動作の Tick ごとに起きる */
export function moveThreatsOneBeat(state: SimulationWorldState): void {
  for (let i = ticksPerBeat(state); i > 0; i--) {
    state.motionTick++;
    moveThreats(state, 1, false);
  }
}
