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

/**
 * 需要の記憶1件（docs/human-emergence-stage1-fix-spec-2026-12-14.md 4章）：
 * どの働き方・品の、どこ（場所か相手）の、どれだけの不足を、いつ確かめたか
 */
export interface DemandNote {
  job: JobId;
  /** 品（品の不足でなければ null） */
  kind: TradeKind | null;
  /** 場所（相手がいなければ、見た場所） */
  x: number;
  y: number;
  /** 相手（依頼主・客。いなければ null） */
  partner: number | null;
  /** 不足の量（その時に足りなかった分） */
  short: number;
  /** 強さ（薄れる） */
  v: number;
  /** 最後に確かめたティック */
  t: number;
  /** 出どころ */
  src: string;
}

/** 書くときの文脈（品・場所・相手・不足の量） */
export interface DemandContext {
  kind?: TradeKind;
  x?: number;
  y?: number;
  partner?: number;
  short?: number;
}

const NOTE_CAP = 8;
const NOTE_FADE_TICKS = 600;
/** 同じ不足（同じ働き方・品・場所か相手・量）を重ねて数えない間（半日強） */
const DEDUPE_TICKS = 12;
/** 量が変わったとみなす割合 */
const SHORT_CHANGE = 0.25;
/** 出どころの重み：受けた依頼は重く、自分が買えなかった不足は軽い */
const SRC_WEIGHT: Record<string, number> = { 受けた依頼: 1, 見た不足: 0.3 };
/** これを下回る食料値の人は「腹を空かせている」 */
const HUNGRY_SATIETY = 40;
/** 見える範囲の人数の上限（近い順ではなく、索引の順。数えるだけ） */
const SEEN_CAP = 40;

/**
 * 需要の記憶を書く。同じ働き方・品・場所（見える範囲の内）か同じ相手の不足は1件にまとめ、
 * DEDUPE_TICKS の内は、量が変わったか別の相手（別の客）でなければ重ねない。器（8件）があふれたら最も薄い記憶を押し出す
 */
export function noteDemand(state: SimulationWorldState, a: WorldAgent, job: JobId, v: number, src: string, ctx: DemandContext = {}): void {
  if (v <= 0) return;
  const w = v * (SRC_WEIGHT[src] ?? 1);
  const live = (n: DemandNote): number => n.v * Math.exp(-(state.tick - n.t) / NOTE_FADE_TICKS);
  const kind = ctx.kind ?? null;
  const x = ctx.x ?? a.x;
  const y = ctx.y ?? a.y;
  const partner = ctx.partner ?? null;
  const short = ctx.short ?? 1;
  const near = infoDistance(state.scale, 'deedSee');
  const n = a.demandNotes.find(
    (o) => o.job === job && o.kind === kind && (partner !== null ? o.partner === partner : o.partner === null && Math.hypot(o.x - x, o.y - y) <= near)
  );
  if (n) {
    const changed = Math.abs(short - n.short) > SHORT_CHANGE * Math.max(short, n.short, 1e-6);
    if (state.tick - n.t < DEDUPE_TICKS && !changed) {
      noteCausal(state, 'demand:重複を抑えた');
      return;
    }
    n.v = Math.min(5, live(n) + w);
    n.t = state.tick;
    n.short = short;
    n.x = x;
    n.y = y;
  } else {
    a.demandNotes.push({ job, kind, x, y, partner, short, v: Math.min(5, w), t: state.tick, src });
    if (a.demandNotes.length > NOTE_CAP) {
      let weakest = 0;
      for (let i = 1; i < a.demandNotes.length; i++) if (live(a.demandNotes[i]) < live(a.demandNotes[weakest])) weakest = i;
      a.demandNotes.splice(weakest, 1);
      noteCausal(state, 'demand:器からあふれて押し出し');
    }
  }
  noteCausal(state, `demand:${src}`);
}

/** 品が手に入らなかった（売り手がいなかった）：その品を作る職の需要として本人が覚える（自分の不足は軽い） */
export function noteShortage(state: SimulationWorldState, a: WorldAgent, kind: TradeKind, short = 1): void {
  for (const [job, ks] of Object.entries(JOB_PRODUCT) as [JobId, readonly TradeKind[]][]) {
    if (ks.includes(kind)) noteDemand(state, a, job, 0.5, '見た不足', { kind, short });
  }
}

/** 需要の記憶の今の強さ（同じ働き方の記憶の和） */
function demandMemory(state: SimulationWorldState, a: WorldAgent, job: JobId): number {
  let v = 0;
  for (const n of a.demandNotes) if (n.job === job) v += n.v * Math.exp(-(state.tick - n.t) / NOTE_FADE_TICKS);
  return Math.min(5, v);
}

/** 就いた職・売れた品が、本人の需要の記憶にあったか（測定：需要の記憶が仕事・売上につながった数） */
export function noteDemandLink(state: SimulationWorldState, a: WorldAgent, job: JobId, what: 'job' | 'sale', kind?: TradeKind): void {
  if (a.demandNotes.some((n) => n.job === job && (kind === undefined || n.kind === null || n.kind === kind))) {
    noteCausal(state, what === 'job' ? 'demand:記憶が職につながった' : 'demand:記憶が売上につながった');
  }
}

/** 見た目の暮らし向き：見える持ち物（道具・手袋・武器・防具・履物）と住まいの具合。正確な塩貨は見えない */
function looksWell(o: WorldAgent): number {
  return (
    (o.hasTool ? 1 : 0) + (o.hasGloves ? 0.5 : 0) + (o.hasWeapon ? 1 : 0) + (o.hasArmor ? 1 : 0) + (o.hasShoes ? 0.5 : 0) + (o.dwelling ? o.dwelling.integrity : 0)
  );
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
  // 濁りは見えない：見えるのは振る舞い（黙り込む・逆らう）。毒・霧・身ごもりは体に出る
  const strainSeen = humansSeen.length ? humansSeen.filter((o) => o.isMute || o.isRebel).length / humansSeen.length : 0;
  const afflicted = humansSeen.filter((o) => o.saltLevel >= 25).length;
  const misted = humansSeen.filter((o) => o.etherealness >= 25).length;
  const careSeen = afflicted + misted + humansSeen.filter((o) => o.gestationTimer > 0).length;
  // 客の懐：見える人のうち身なり（持ち物・住まい）の良い人の割合。塩貨の額は見えない
  const spare = clamp(share((o) => looksWell(o) >= 2) * 2, 0, 1.5);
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
    apothecary: 0.15 * clamp(0.3 + strainSeen * 4, 0.3, 2) + 0.06 * Math.min(8, careSeen) + mem('apothecary'),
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
