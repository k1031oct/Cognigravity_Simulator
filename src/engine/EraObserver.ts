/**
 * 時代の観測（事後のラベル）
 *
 * 時代は世界を動かす門ではなく、起きている社会の推移を観測して付ける名である（性質定義 10・10-4）。
 * ラベルは因果に関わらないが、観測と情報伝播のために、その時代が続いている間に付ける。
 *
 * 見直し（ERA_REVIEW_TICKS ごと）で、人間の数・その文明紀の最盛期・人の増減・実際に起きている戦と抗争から読む：
 *  - 静寂期      ：人間がいない
 *  - 最後の人々  ：最盛期（20人以上）の1割（最低3人）以下まで減った
 *  - 衰退        ：最盛期の6割を下回り、なお減っている
 *  - 戦乱        ：領域どうしの戦が起きている、または人の数に比べて抗争が多い
 *  - 黎明        ：文明紀が始まってまもなく、人間がまだ少ない
 *  - 発展        ：人が増えている
 *  - 爛熟        ：上のどれでもない（増えも減りもせず続いている）
 * 同じ読みが2回続いたときに区切る（一度の揺れで名が変わらないように）。乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';

export type EraLabel = '静寂期' | '黎明' | '発展' | '爛熟' | '戦乱' | '衰退' | '最後の人々';

export const ERA_LABELS: readonly EraLabel[] = ['黎明', '発展', '爛熟', '戦乱', '衰退', '最後の人々', '静寂期'];

export interface EraRecord {
  cycle: number;
  label: EraLabel;
  startTick: number;
  endTick: number | null;
  /** その時代のあいだの人間の最多数 */
  peakHumans: number;
}

export interface EraObservation {
  current: EraLabel;
  /** 次の見直しで区切るかどうかを決める、ひとつ前の読み */
  pending: EraLabel | null;
  /** 人の増減を測るための、見直しごとの人間の数（直近のみ） */
  samples: number[];
  /** 抗争の累計（前回の見直し時点） */
  lastConflicts: number;
  records: EraRecord[];
}

export const ERA_REVIEW_TICKS = 50;
const TREND_SAMPLES = 4;

export function createEraObservation(): EraObservation {
  return { current: '黎明', pending: null, samples: [], lastConflicts: 0, records: [] };
}

function eraName(state: SimulationWorldState, label: EraLabel): string {
  return label === '静寂期' ? `第${state.cycleCount}文明紀のあと：静寂期` : `第${state.cycleCount}文明紀：${label}の時代`;
}

function readEra(state: SimulationWorldState, humans: number): EraLabel {
  const obs = state.eraObservation;
  if (state.isDormantEra || humans === 0) return '静寂期';
  const peak = Math.max(humans, state.maxHumanPop);
  const oldest = obs.samples.length > 0 ? obs.samples[0] : humans;
  const trend = (humans - oldest) / Math.max(5, oldest);
  const conflicts = state.internalConflictsCount - obs.lastConflicts;
  const atWar = state.relations.some((r) => r.status === 'war');
  if (peak >= 20 && humans <= Math.max(3, peak * 0.1)) return '最後の人々';
  if (humans < peak * 0.6 && trend < -0.05) return '衰退';
  if (atWar || conflicts >= Math.max(3, humans / 15)) return '戦乱';
  if (state.tick - state.civ.startTick < 600 && humans < 20) return '黎明';
  if (trend > 0.08) return '発展';
  return '爛熟';
}

/** 毎ティック呼ぶ。見直しの間隔で時代を読み、ラベルを付け替える */
export function observeEra(state: SimulationWorldState): void {
  if (state.tick % ERA_REVIEW_TICKS !== 0) return;
  const obs = state.eraObservation;
  const humans = state.agents.filter((a) => a.species === 'human').length;
  const label = readEra(state, humans);
  obs.samples.push(humans);
  if (obs.samples.length > TREND_SAMPLES) obs.samples.shift();
  obs.lastConflicts = state.internalConflictsCount;
  const open = obs.records[obs.records.length - 1];
  if (open && open.endTick === null) open.peakHumans = Math.max(open.peakHumans, humans);

  const changed = label !== obs.current || !open || open.cycle !== state.cycleCount;
  if (!changed) {
    obs.pending = null;
    return;
  }
  // 静寂期の入りと文明紀の始まりはすぐに区切る。そのほかは同じ読みが2回続いたとき
  const immediate = label === '静寂期' || !open || open.cycle !== state.cycleCount;
  if (!immediate && obs.pending !== label) {
    obs.pending = label;
    return;
  }
  obs.pending = null;
  if (open && open.endTick === null) open.endTick = state.tick;
  obs.current = label;
  obs.records.push({ cycle: state.cycleCount, label, startTick: state.tick, endTick: null, peakHumans: humans });
  if (obs.records.length > 200) obs.records.shift();
  state.eraName = eraName(state, label);
  appendWorldLog(state, `📜【時代の名】人々はこの頃を「${state.eraName}」と呼ぶようになりました（人間${humans}人）。`, 'text-amber-200');
}

/** ある文明紀に記された時代の並び */
export function erasOfCycle(state: SimulationWorldState, cycle: number): EraRecord[] {
  return state.eraObservation.records.filter((r) => r.cycle === cycle);
}
