/**
 * 視覚（と海の民の音・振動）の型（docs/vision-coupling-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 見えたものは個体の記憶（AgentSpatial.seen）にだけ残る。世界の側に置くのは、見る対象の一覧と、外から数える累計だけ。
 */

import type { Species } from './types';

/** 見えるもの：場所と物（市・施設・集落・洞窟・遺構・街道・住まい）、人とその様子（集まり・人） */
export const SEEN_KINDS = ['market', 'facility', 'settlement', 'cave', 'ruin', 'road', 'home', 'crowd', 'person'] as const;
export type SeenKind = (typeof SEEN_KINDS)[number];

/** 世界にある、動かない見る対象（20ティックごとに集め直す） */
export interface SceneItem {
  key: number;
  kind: SeenKind;
  x: number;
  y: number;
}

/** 個体が覚えている、見えたもの */
export interface SeenThing {
  key: number;
  /** 本人がそうだと思っているもの（見誤っていれば、本当とは違う） */
  kind: SeenKind;
  x: number;
  y: number;
  tick: number;
  /** 人の様子：売る荷を運んでいた・衣をまとっていた */
  load: boolean;
  clothed: boolean;
  /** 霧の向こうでぼんやりとしか見えなかった */
  unsure: boolean;
  /** 実は見誤っている（本人は知らない。確かめた時の判定と、外から数えるのに使う） */
  wrong: boolean;
  /** 目ではなく、音や振動で分かった */
  bySound: boolean;
}

export type BySpecies = Record<Species, number>;
const bySpecies = (): BySpecies => ({ human: 0, abyssal: 0, highlander: 0 });
const byKind = (): Record<SeenKind, number> => ({ market: 0, facility: 0, settlement: 0, cave: 0, ruin: 0, road: 0, home: 0, crowd: 0, person: 0 });

/** 外から数える累計 */
export interface SightStats {
  /** 見えた（新しく気づいた）数・霧で見えなかった（晴れていれば届いた）のべの数：種類ごと */
  seen: Record<SeenKind, number>;
  hidden: Record<SeenKind, number>;
  /** 新しく気づいた人の様子：荷・衣 */
  loads: number;
  clothes: number;
  /** 種族ごと：見回した回数・受け取ったもの（のべ）・うち音や振動で・霧で隠れたもの・濃い霧の中での見回しと受け取ったもの */
  looks: BySpecies;
  noticed: BySpecies;
  heard: BySpecies;
  obscured: BySpecies;
  mistLooks: BySpecies;
  mistNoticed: BySpecies;
  /** 種族ごと：行き先を見つける機会と、見えなかった数 */
  aims: BySpecies;
  aimsLost: BySpecies;
  /** 人間の母語ごと（山寄り・独自・海寄り）の見回し・受け取ったもの・うち音や振動で */
  tongueLooks: BySpecies3;
  tongueNoticed: BySpecies3;
  tongueHeard: BySpecies3;
  /** ぼんやり見えた・そのうち見誤った・近づいて間違いに気づいた・近寄って確かめた */
  unsure: number;
  misread: number;
  corrected: number;
  confirmed: number;
  /** 判断：見えた所へ買い出しに出た・買えた・見えた売り手を当てに集まり場へ行った・見えた集まりへ行き先を変えた */
  fetchBySight: number;
  fetchBySightOk: number;
  marketBySight: number;
  crowdJoined: number;
  /** 見えている売り手から買った・そのためにもっと安い売り手より先に選んだ・行き先が見えていて方角を見失わずに済んだ歩み */
  sellerSeen: number;
  sellerSwayed: number;
  strayAverted: number;
  /** 見えた衣・住まいが、対策の思いつきを後押しした */
  coverIdeas: number;
}
type BySpecies3 = { 1: number; 2: number; 3: number };
const byTongue = (): BySpecies3 => ({ 1: 0, 2: 0, 3: 0 });

export interface SightState {
  scene: SceneItem[];
  stats: SightStats;
}

export function createSightState(): SightState {
  return {
    scene: [],
    stats: {
      seen: byKind(), hidden: byKind(), loads: 0, clothes: 0,
      looks: bySpecies(), noticed: bySpecies(), heard: bySpecies(), obscured: bySpecies(), mistLooks: bySpecies(), mistNoticed: bySpecies(),
      aims: bySpecies(), aimsLost: bySpecies(),
      tongueLooks: byTongue(), tongueNoticed: byTongue(), tongueHeard: byTongue(),
      unsure: 0, misread: 0, corrected: 0, confirmed: 0,
      fetchBySight: 0, fetchBySightOk: 0, marketBySight: 0, crowdJoined: 0, sellerSeen: 0, sellerSwayed: 0, strayAverted: 0, coverIdeas: 0,
    },
  };
}
