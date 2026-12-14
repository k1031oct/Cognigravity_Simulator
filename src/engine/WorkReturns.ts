/**
 * 実収穫による仕事の学習（docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 3章）
 *
 * 技能ごとに、本人が実際に得た収穫・かかった時間・失敗・被害・未払いを指数移動平均で要約する（Skill.ret）。
 * 全履歴は持たない。単位は既存のまま分ける（食料＝本人の1日分の食料、塩貨、素材＝台帳のユニット）。
 *
 * 一巡り（試行）を閉じる経路：
 *   - 食料の職の仕事の周期（漁・狩猟・農耕・養殖・牧畜・物々交換の商い。IndustrySupplyChainEngine.deliverWorkerFood）
 *   - 海の民の漁・養殖で自分の食べた海の幸
 *   - 掘る（干潟の潮珀。HumanBehavior）
 *   - 治療（治せた・治せなかった。Medicine）、お産の付き添い
 *   - 言葉の仲介（Languages.noteMediation）
 *   - 運び売り（Carrying の運び売りの道中の終わり）
 *   - 作り手の品（道具・手袋・武具・霧水）が売れた
 * 一巡りの外で入る塩貨（食料の売り上げ）と未払いは pending に積み、次の一巡りに足す。
 * 売れ残り（1生活日ごと）は未払い・売れ残り・相手不在の割合だけを動かす。
 * 被害は、一巡りの間に傷（脅威・獣・洞窟・騒ぎ）を負ったかで数える（毒と道具の破損は未接続）。
 *
 * 仕事選び（JobAssignment）では、理想 W と需要合図はそのまま残し、本人の実績を上下限のある倍率として掛ける。
 * 未経験の仕事は中立（1）。他人の実績は読まない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { SkillId, WorkReturn } from '../models/SkillTypes';
import { clamp } from '../utils/math';
import { mechanisms } from './Mechanisms';
import { bump, meterOf, skillStat } from './EmergenceMeter';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';

/** 指数移動平均の重み（新しい一巡りが占める割合） */
const ALPHA = 0.2;
/** 経験が十分とみなす一巡りの数（これより少ないうちは倍率を中立へ寄せる） */
const FULL_TRIES = 6;
/** 倍率の上下限 */
export const FACTOR_MIN = 0.6;
export const FACTOR_MAX = 1.5;
/** 時間の分からない一巡りの長さ（昼の仕事の一巡り） */
const DEFAULT_ROUND_TICKS = 12;

export interface RoundResult {
  ok: boolean;
  /** 本人の1日分の食料を1とした食料 */
  food?: number;
  coin?: number;
  mat?: number;
  /** かかったティック（分からなければ付けない） */
  ticks?: number;
  /** 支払われなかった・売れ残った・相手が見つからなかった */
  miss?: boolean;
  /** 記録した経路の名（測定用） */
  route: string;
}

function retOf(a: WorldAgent, s: SkillId): WorkReturn {
  const k = (a.skills[s] ??= { level: 0, uses: 0, earned: 0, recentUse: 0, recentEarn: 0 });
  return (k.ret ??= { tries: 0, ok: 0, food: 0, coin: 0, mat: 0, ticks: 0, harm: 0, miss: 0, pendingCoin: 0, pendingMiss: 0 });
}

const ema = (old: number, v: number, first: boolean): number => (first ? v : old + ALPHA * (v - old));

/** 一巡り（試行）を閉じる */
export function noteRound(state: SimulationWorldState, a: WorldAgent, s: SkillId, r: RoundResult): void {
  if (!mechanisms.returns) return;
  const k = retOf(a, s);
  const first = k.tries === 0;
  // 時間の付いていない一巡りを残さない（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 2章）：
  // 経路が長さを渡さなければ、同じ技能の前の巡りを閉じてからの間（1生活日まで）を長さとする。前の巡りがなければ既定の長さ
  let span: number;
  if (r.ticks !== undefined) span = r.ticks;
  else if (k.lastEnd !== undefined) {
    span = clamp(state.tick - k.lastEnd, 1, FOOD_DAY_TICKS);
    bump(meterOf(state).causal, `round:長さを前の巡りからの間で読んだ:${r.route}`);
  } else {
    span = DEFAULT_ROUND_TICKS;
    bump(meterOf(state).causal, `round:最初の巡りで既定の長さ:${r.route}`);
  }
  k.lastEnd = state.tick;
  const hurt = state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= span ? 1 : 0;
  const coin = (r.coin ?? 0) + k.pendingCoin;
  const missed = r.miss || k.pendingMiss > 0 ? 1 : 0;
  // 測定器：技能ごとの実行全体のカウンタ（判断には戻さない）
  const ss = skillStat(state, s);
  ss.tries++;
  if (r.ok) ss.ok++;
  ss.food += r.food ?? 0;
  ss.coin += coin;
  ss.mat += r.mat ?? 0;
  ss.timedRounds++;
  ss.ticks += span;
  ss.harm += hurt;
  ss.miss += missed;
  k.ok = ema(k.ok, r.ok ? 1 : 0, first);
  k.food = ema(k.food, r.food ?? 0, first);
  k.coin = ema(k.coin, coin, first);
  k.mat = ema(k.mat, r.mat ?? 0, first);
  k.ticks = k.ticks === 0 ? span : k.ticks + ALPHA * (span - k.ticks);
  k.harm = ema(k.harm, hurt, first);
  k.miss = ema(k.miss, missed, first);
  k.pendingCoin = 0;
  k.pendingMiss = 0;
  k.tries++;
  const rc = meterOf(state).returns;
  rc.rounds++;
  bump(rc.byRoute, r.route);
}

/** 一巡りの外で入った塩貨（食料の売り上げなど）。次の一巡りに足す */
export function noteIncome(a: WorldAgent, s: SkillId, coin: number): void {
  if (!mechanisms.returns || coin <= 0) return;
  retOf(a, s).pendingCoin += coin;
}

/** 支払われなかった（相手に持ち合わせがない）。次の一巡りに足す */
export function noteUnpaid(a: WorldAgent, s: SkillId): void {
  if (!mechanisms.returns) return;
  retOf(a, s).pendingMiss++;
}

/** 売れ残り・相手不在（1生活日ごと）：割合だけを動かし、試行には数えない */
export function noteMiss(state: SimulationWorldState, a: WorldAgent, s: SkillId, route: string): void {
  if (!mechanisms.returns) return;
  const k = retOf(a, s);
  k.miss = k.tries === 0 && k.miss === 0 ? 1 : k.miss + ALPHA * (1 - k.miss);
  bump(meterOf(state).returns.byRoute, route);
}

/** 一巡りあたりの収穫を1ティックあたりに直した値（単位ごと） */
function rates(k: WorkReturn): [number, number, number] {
  const t = Math.max(1, k.ticks || DEFAULT_ROUND_TICKS);
  return [k.food / t, k.coin / t, k.mat / t];
}

/** どの単位でも収穫のない技能の収穫の比（比の下限と同じ。収穫なしとして不利になる） */
const NO_YIELD_RATIO = 0.25;

/**
 * 本人の実績から見た、その職の見込みの倍率（上下限あり）。未経験なら 1。
 * 収穫は単位を一つの価値へ換算せず、その技能が実際に得た単位だけを、本人の他の技能の同じ単位と比べた比の平均で読む。
 * 関係のない単位（その技能では得ていない単位）の0では罰しない。比べる相手のない単位は比べない。
 * どの単位でも収穫がない技能は、収穫なしとして比の下限で読む（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 5章）。
 * 成功・未払い・被害は割合のまま掛ける
 */
export function returnFactor(a: WorldAgent, s: SkillId): number {
  if (!mechanisms.returns) return 1;
  const k = a.skills[s]?.ret;
  if (!k || k.tries < 1) return 1;
  const mine = rates(k);
  const sums = [0, 0, 0];
  const counts = [0, 0, 0];
  for (const id in a.skills) {
    if (id === s) continue;
    const o = a.skills[id as SkillId]?.ret;
    if (!o || o.tries < 1) continue;
    const r = rates(o);
    for (let i = 0; i < 3; i++) {
      if (r[i] <= 0) continue;
      sums[i] += r[i];
      counts[i]++;
    }
  }
  let rel = 0;
  let n = 0;
  let got = false;
  for (let i = 0; i < 3; i++) {
    if (mine[i] <= 0) continue;
    got = true;
    if (counts[i] < 1) continue;
    const mean = sums[i] / counts[i];
    rel += clamp(mine[i] / mean, NO_YIELD_RATIO, 4);
    n++;
  }
  const yieldRatio = !got ? Math.sqrt(NO_YIELD_RATIO) : n > 0 ? Math.sqrt(rel / n) : 1;
  const quality = (0.4 + 0.6 * k.ok) * (1 - 0.5 * k.miss) * (1 - 0.5 * k.harm);
  const w = Math.min(1, k.tries / FULL_TRIES);
  return clamp(1 + (quality * yieldRatio - 1) * w, FACTOR_MIN, FACTOR_MAX);
}
