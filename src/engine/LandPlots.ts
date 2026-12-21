/**
 * 区画ごとの土地の状態（土地の開発度と労働力の合算・分け前の1次創発への置き換え。2026-12-20）。
 *
 * 以前は世界が全員の職別労働力を合算し（countJobLabor）、世界で一つの開発度（aquacultureLevel / farmlandLevel）を MacroTick ごとに増減し、
 * 領域（人間6人以上で「拓かれた土地」）ごとに同じ職の労働力を合算して、1人分＝cultivated(合計,上限,開発度)÷合計 を配っていた。
 *
 * 今は：
 *  - 区画は既存の生態系・分解者層の区切り（帯域 bandAt(x, y)（地形から引く）× x 方向のパッチ patchAt(x, パッチ数)）をそのまま使う。新しい区画の大きさは置いていない。
 *  - 開発度は区画ごと・種類（珊瑚棚 aqua／段々畑・牧草地 farm）ごとに持つ。伸びは、その区画で本人が一巡り働いた分（本人の働いた人日 × 既存の DEVELOPMENT_GROWTH）が積み上がる。
 *    荒廃は、その区画で最後に誰かが働いたティックからの経過（区画の時計）を読む時に、既存の DEVELOPMENT_DECAY（1生活日あたり）で差し引く。世界が全区画を回す処理はない。
 *  - 取り分は、本人がその区画で働いた人日と、その区画に今残っている実り（区画の状態）から決まる：
 *      取り分 = 残り × (1 − exp(−本人の人日 × CULTIVATION_PER_WORKER / 上限'))、上限' = 上限 × (0.3 + 0.7 × 開発度)
 *    同じ区画で先に働いた人が取った分だけ残りが減る（物理的な取り合い）。残りは区画の時計で 上限'／1生活日 の速さで 上限' まで戻る。
 *    （上限は既存の「1生活日あたりの土地の上限」。同じ1日に同じ区画で何人かが順に取ると、合計は以前の cultivated(合計) と同じ式になる。）
 *  新しい閾値・確率・全体共有の値は置いていない。測定は bumpFamily の「土地:」の欄（判断へは戻さない）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { JobId } from '../data/ecologyAndIndustries';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { bandAt } from '../models/Geography';
import { patchAt } from '../models/DecomposerLayer';
import { clamp } from '../utils/math';
import { bumpFamily } from './FamilyMeter';

export type LandKind = 'aqua' | 'farm';
export type LandJob = 'aquaculturist' | 'farmer' | 'herder';

/** 区画の状態（世界の物理） */
export interface LandPlot {
  /** 開発度 0〜1（最後に読んだ時点の値） */
  dev: number;
  /** 最後に誰かがこの区画でこの種類の仕事をしたティック（区画の時計） */
  tended: number;
  /** dev を最後に区画の時計で読み進めたティック */
  at: number;
  /** 職ごとの、区画に残っている実り（最後に読んだ時点）と、その時刻 */
  stand: Partial<Record<LandJob, { r: number; t: number }>>;
}

/** 区画の状態の置き場（state.ecosystem.plots。キーは 種類:帯域:パッチ） */
export type LandPlots = Record<string, LandPlot>;

/** 開発度の伸び（本人の1人日あたり）と放置時の荒廃（1生活日あたり）。値は以前の世界の開発度と同じ */
export const DEVELOPMENT_GROWTH = 0.012;
export const DEVELOPMENT_DECAY = 0.01;
/** 養殖・栽培・牧畜の一人前1人あたり最大生産（1生活日）。以前の cultivated と同じ */
export const CULTIVATION_PER_WORKER = 3.25;
/** 養殖・栽培・牧畜の区画あたり上限（1生活日、開発度100%時）。以前の土地の上限と同じ値 */
export const LAND_CAPACITY: Record<LandJob, number> = { aquaculturist: 16, farmer: 20, herder: 8 };

export const LAND_JOBS: ReadonlySet<JobId> = new Set<JobId>(['aquaculturist', 'farmer', 'herder']);
export const kindOf = (job: LandJob): LandKind => (job === 'aquaculturist' ? 'aqua' : 'farm');

function plotsOf(state: SimulationWorldState): LandPlots {
  return state.ecosystem.plots;
}

/** 本人が今いる区画のキー（既存の生態系パッチの区切り） */
export function plotKey(state: SimulationWorldState, kind: LandKind, x: number, y: number): string {
  const n = state.ecosystem.species[0]?.patches.length ?? 1;
  return `${kind}:${bandAt(x, y)}:${patchAt(x, n)}`;
}

/** 区画を区画の時計で読む：最後に働かれてからの放置の分だけ開発度が荒れる */
function readPlot(state: SimulationWorldState, key: string): LandPlot {
  const plots = plotsOf(state);
  let p = plots[key];
  if (!p) {
    p = { dev: 0, tended: state.tick, at: state.tick, stand: {} };
    plots[key] = p;
    return p;
  }
  const next = decayed(p, state.tick);
  if (next < p.dev) bumpFamily(state, '土地:放置の間に区画の開発度が荒れた（区画の時計で読んだ時）');
  p.dev = next;
  p.at = state.tick;
  return p;
}

/** 最後に読んだ時から今までのうち、最後に働かれた次のティックより後の放置の分だけ荒れた開発度（書き換えない） */
function decayed(p: LandPlot, tick: number): number {
  const idle = tick - Math.max(p.at, p.tended + 1);
  return idle > 0 ? clamp(p.dev - (DEVELOPMENT_DECAY * idle) / FOOD_DAY_TICKS, 0, 1) : p.dev;
}

/** 本人が今いる区画の開発度（本人の位置の土地の状態） */
export function devHere(state: SimulationWorldState, a: WorldAgent, kind: LandKind): number {
  return readPlot(state, plotKey(state, kind, a.x, a.y)).dev;
}

/** 本人がこのティック、今いる区画でこの種類の仕事をした（区画の時計を進める。荒廃は読んだ時に差し引いてから） */
export function tendPlot(state: SimulationWorldState, a: WorldAgent, kind: LandKind): void {
  const p = readPlot(state, plotKey(state, kind, a.x, a.y));
  p.tended = state.tick;
}

/**
 * 本人が一巡り働いた分（人日 labourDays）で、今いる区画から取る。
 * 開発度は本人の働いた分だけ積み上がる（取る前の開発度で上限を決める）。取り分を返す。
 */
export function workPlot(state: SimulationWorldState, a: WorldAgent, job: LandJob, labourDays: number): number {
  const kind = kindOf(job);
  const p = readPlot(state, plotKey(state, kind, a.x, a.y));
  const cap = LAND_CAPACITY[job] * (0.3 + 0.7 * p.dev);
  let s = p.stand[job];
  if (!s) s = p.stand[job] = { r: cap, t: state.tick };
  // 残りの実りは区画の時計で 上限'／1生活日 の速さで 上限' まで戻る
  s.r = Math.min(cap, s.r + (cap * Math.max(0, state.tick - s.t)) / FOOD_DAY_TICKS);
  s.t = state.tick;
  const take = labourDays > 0 && cap > 0 ? s.r * (1 - Math.exp((-labourDays * CULTIVATION_PER_WORKER) / cap)) : 0;
  s.r -= take;
  bumpFamily(state, `土地:本人の働いた分と区画の残りから取り分が決まった:${job}`);
  if (take <= 1e-9) bumpFamily(state, `土地:取り分0（区画の残りが尽きていた・働いた分0）:${job}`);
  bumpFamily(state, `土地:取り分の量（計）:${job}`, take);
  // 開発の進み：本人の働いた人日が、その区画の土地の状態に積み上がる
  const before = p.dev;
  p.dev = clamp(p.dev + DEVELOPMENT_GROWTH * labourDays, 0, 1);
  p.tended = state.tick;
  if (p.dev > before) bumpFamily(state, `土地:本人の働きが区画の開発度に積み上がった:${kind}`);
  else bumpFamily(state, `土地:本人の働きが積み上がらなかった（開発度が満ちていた・働いた分0）:${kind}`);
  return take;
}

/** 測定のみ：終了時の区画の状態の要約（判断へは戻さない） */
export function summarizePlots(state: SimulationWorldState): Record<string, { plots: number; devMax: number; devMean: number }> {
  const out: Record<string, { plots: number; devMax: number; devMean: number }> = {};
  for (const [k, p] of Object.entries(plotsOf(state))) {
    const kind = k.split(':')[0];
    const o = (out[kind] ??= { plots: 0, devMax: 0, devMean: 0 });
    const dev = decayed(p, state.tick);
    o.plots++;
    o.devMax = Math.max(o.devMax, dev);
    o.devMean += dev;
  }
  for (const o of Object.values(out)) o.devMean = o.plots > 0 ? o.devMean / o.plots : 0;
  return out;
}
