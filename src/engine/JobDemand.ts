/**
 * 職業の需要を本人の知る範囲へ（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階「職業需要と技能」）
 *
 * 世界全体の空腹者割合・平均富・平均濁り・同職者数・世界倉庫・施設の有無を、本人の職選択から外す。
 * 需要は次の二つだけから読む：
 *  1. 需要の記憶（demandNotes、最大8件、約600Tickで薄れる）：本人が受けた依頼、見た不足（買いに行って売り手がいなかった）、
 *     引き受けた依頼の種類。noteDemand で書く
 *  2. 見直しの日に本人の目に入るもの：見える範囲（deedSee）にいる人の空腹・毒・霧・濁り・反逆、同じ職の人（競合）、
 *     本人の蓄え・懐・覚えている脅威、住まいから通える施設（Venues.venueFor）
 * 売上・売れ残り・空振りは、職ごとの実収穫（WorkReturns.returnFactor）と本人の値段の覚え（Trade.ownPriceSignal）が持つ。
 * 職業IDは反復した働き方への後付けの名で、IDそのものが需要を生まない（ここで作るのは本人の見込みだけ）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { JOBS } from '../data/ecologyAndIndustries';
import type { JobId } from '../data/ecologyAndIndustries';
import { JOB_PRODUCT } from '../data/jobProducts';
import type { TradeKind } from '../models/CommerceTypes';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents } from './InformationPropagation';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { venueFor } from './Venues';
import { isSocialBeing } from '../models/SpeciesSociety';
import { noteCausal } from './EmergenceMeter';
import { clamp } from '../utils/math';

export interface DemandNote {
  job: JobId;
  v: number;
  t: number;
}

const NOTE_CAP = 8;
const NOTE_FADE_TICKS = 600;
/** これを下回る食料値の人は「腹を空かせている」 */
const HUNGRY_SATIETY = 40;
/** 見える範囲の人数の上限（近い順ではなく、索引の順。数えるだけ） */
const SEEN_CAP = 40;

/** 需要の記憶を書く（同じ職は足し、器があふれたら最も薄い記憶を押し出す） */
export function noteDemand(state: SimulationWorldState, a: WorldAgent, job: JobId, v: number, src: string): void {
  if (v <= 0) return;
  const live = (n: DemandNote): number => n.v * Math.exp(-(state.tick - n.t) / NOTE_FADE_TICKS);
  let n = a.demandNotes.find((x) => x.job === job);
  if (n) {
    n.v = Math.min(5, live(n) + v);
    n.t = state.tick;
  } else {
    a.demandNotes.push({ job, v: Math.min(5, v), t: state.tick });
    if (a.demandNotes.length > NOTE_CAP) {
      let weakest = 0;
      for (let i = 1; i < a.demandNotes.length; i++) if (live(a.demandNotes[i]) < live(a.demandNotes[weakest])) weakest = i;
      a.demandNotes.splice(weakest, 1);
    }
  }
  noteCausal(state, `demand:${src}`);
}

/** 品が手に入らなかった（売り手がいなかった）：その品を作る職の需要として本人が覚える */
export function noteShortage(state: SimulationWorldState, a: WorldAgent, kind: TradeKind): void {
  for (const [job, ks] of Object.entries(JOB_PRODUCT) as [JobId, readonly TradeKind[]][]) {
    if (ks.includes(kind)) noteDemand(state, a, job, 0.5, '見た不足');
  }
}

/** 需要の記憶の今の強さ */
function demandMemory(state: SimulationWorldState, a: WorldAgent, job: JobId): number {
  const n = a.demandNotes.find((x) => x.job === job);
  return n ? n.v * Math.exp(-(state.tick - n.t) / NOTE_FADE_TICKS) : 0;
}

export interface SeenSignals {
  signals: Record<JobId, number>;
  /** 見える範囲で同じ職に就いている人（競合）の数 */
  rivals: Record<JobId, number>;
}

/** 見直しの日の本人の合図（見えるもの・覚えていること・自分の懐と蓄えだけ） */
export function seenJobSignals(state: SimulationWorldState, a: WorldAgent): SeenSignals {
  const r = infoDistance(state.scale, 'deedSee');
  const seen: WorldAgent[] = [];
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o) || Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
    seen.push(o);
    if (seen.length >= SEEN_CAP) break;
  }
  const rivals = Object.fromEntries(JOBS.map((j) => [j.id, 0])) as Record<JobId, number>;
  for (const o of seen) if (o.job) rivals[o.job]++;
  const n = seen.length + 1;
  const humansSeen = seen.filter((o) => o.species === 'human');
  const share = (f: (o: WorldAgent) => boolean): number => humansSeen.filter(f).length / n;
  // 食料：見える人と自分の空腹（海・山の民の空腹は人間の食料の需要にならない）
  const hungry = share((o) => o.satiety < HUNGRY_SATIETY) + (a.species === 'human' && a.satiety < HUNGRY_SATIETY ? 1 / n : 0);
  const foodPressure = clamp(0.8 + hungry * 3, 0.8, 3);
  // 塩蔵：自分の蓄えのうち、生のまま傷みかけている食料の割合
  const raw = rawFoodTotal(a.larder);
  const preserveNeed = clamp(0.4 + (raw / (raw + preservedFoodTotal(a.larder) + 1)) * 2, 0.4, 2.4);
  // 素材・道具：自分の手持ちの薄さ
  const materialsNeed = clamp(1.4 - a.larder.materials * 0.5, 0.3, 1.4);
  const toolsNeed = clamp(1.3 - a.larder.tools * 0.5, 0.3, 2);
  // 武具：見える反逆者と、覚えている脅威
  const threatKnown = a.knownMemories.threat ? 1 : 0;
  const weaponsNeed = clamp(0.5 + share((o) => o.isRebel) * 4 + 0.3 * threatKnown, 0.5, 2);
  // 塩貨：自分の懐の薄さ
  const currencyNeed = clamp(2.5 - a.wealth / 4, 0.3, 2.5);
  // 濁り・毒・霧：見える人の様子
  const noiseSeen = humansSeen.length ? humansSeen.reduce((s, o) => s + o.noise, 0) / humansSeen.length : a.noise;
  const afflicted = humansSeen.filter((o) => o.saltLevel >= 25).length;
  const misted = humansSeen.filter((o) => o.etherealness >= 25).length;
  const careSeen = afflicted + misted + humansSeen.filter((o) => o.gestationTimer > 0).length;
  // 客の懐：見える人のうち身なりの良い人（塩貨を多く持つ人）の割合。身なりは見える
  const spare = clamp(share((o) => o.wealth > 30) * 2, 0, 1.5);
  const has = (k: Parameters<typeof venueFor>[2]): boolean => venueFor(state, a, k) !== null;
  const mem = (j: JobId): number => demandMemory(state, a, j);
  const signals: Record<JobId, number> = {
    fisher_hunter: 1.0 * foodPressure + mem('fisher_hunter'),
    farmer: 1.0 * foodPressure + mem('farmer'),
    aquaculturist: 0.8 * foodPressure + mem('aquaculturist'),
    herder: 0.4 * foodPressure + mem('herder'),
    miner: 0.6 * currencyNeed + mem('miner'),
    forester: 0.3 * materialsNeed + mem('forester'),
    food_preserver: 0.35 * preserveNeed + mem('food_preserver'),
    minter: a.larder.rawShiohaku > 1 ? 0.4 * currencyNeed + mem('minter') : mem('minter') * 0.5,
    artisan: 0.25 * toolsNeed + mem('artisan'),
    apothecary: 0.15 * clamp(noiseSeen / 35, 0.3, 2) + 0.06 * Math.min(8, careSeen) + mem('apothecary'),
    weaponsmith: 0.12 * weaponsNeed + mem('weaponsmith'),
    merchant: 0.35 * spare * (has('market') ? 1 : 0.4) + mem('merchant'),
    banker: 0.08 * spare + mem('banker'),
    salt_scraper: (has('clinic') ? 1 : 0.6) * Math.min(afflicted, 8) * 0.08 + mem('salt_scraper'),
    bell_warden: (has('bellpost') ? 0.12 : 0) + 0.08 * Math.min(8, misted) + mem('bell_warden'),
    innkeeper: has('tavern') ? 0.15 * spare + mem('innkeeper') : mem('innkeeper') * 0.5,
    storyteller: 0.12 * spare * spare + mem('storyteller'),
    mercenary: 0.08 + 0.1 * threatKnown + 0.05 * weaponsNeed + mem('mercenary'),
    broker: mem('broker'),
    builder: mem('builder'),
  };
  return { signals, rivals };
}
