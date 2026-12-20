/**
 * 取引記録と経済不戦協定（docs/necessities-commerce-spec-2026-12-11.md 6章）
 *
 * 協定の本質は経済の不戦：競争と妨害で繰り返し起きる損失を減らすこと。売り買いのたびに記録者・相手・言語・品・成否・損得・
 * 失敗理由（成った／ふつうの競争に負けた／妨害された／言葉が通じなかった）を残し、各人は相手（領域、領域に住まない人なら個人）ごとに
 * 成った数・競争の負け・妨害・損失・販売ストレスを覚える。妨害の損失が繰り返すと交渉し、受け入れられれば協定になる。
 */

import type { LangId } from './LanguageTypes';

export type LedgerOutcome = 'ok' | 'competition' | 'obstruction' | 'comm';
/** 妨害の種類：締め出し・市場参加拒否・通行妨害（越境の揉め事）・略奪（戦）・債務不履行・協定破り */
export type ObstructionKind = 'exclude' | 'refuse' | 'harass' | 'loot' | 'default' | 'violation';
export const OBSTRUCTION_LABELS: Record<ObstructionKind, string> = {
  exclude: '締め出し',
  refuse: '市場参加拒否',
  harass: '通行妨害（越境の揉め事）',
  loot: '略奪（戦）',
  default: '債務不履行',
  violation: '協定破り',
};

/** 相手ごとの覚え（相手が領域に住んでいれば領域 id、住んでいなければ −(個人 id＋1)） */
export interface LedgerEntry {
  key: number;
  ok: number;
  lost: number;
  obstructed: number;
  commFail: number;
  /** 損失の累計（塩貨・食料の量） */
  loss: number;
  /** 近ごろの妨害（その覚え自身の1生活日ごとに0.9倍に薄れる。TradeLedger.fadeEntry。反復する損失の長期評価） */
  recentObs: number;
  /** 販売ストレス（失敗で積まれ、成功と時間で和らぐ） */
  stress: number;
  /** 相手の言語（記録は言語を持つ） */
  lang: LangId;
  lastTick: number;
  /** 薄れをどこまで進めたか（その覚えが置かれた tick から、丸1生活日ずつ進む。TradeLedger.fadeEntry） */
  fadedTick: number;
}

/** 1件の取引記録（直近の一部だけを残す。累計は LedgerStats） */
export interface LedgerRecord {
  tick: number;
  recorderId: number;
  counterpartId: number;
  territoryId: number | null;
  lang: LangId;
  goods: string;
  outcome: LedgerOutcome;
  amount: number;
  reason: string;
}

/** 経済不戦協定（領域どうし。統治があれば統治の協定にもなる） */
export interface EconomicPact {
  id: number;
  a: number;
  b: number;
  since: number;
  negotiatorId: number;
  counterpartId: number;
  /** 交渉の主体（商人本人・統治） */
  by: 'merchant' | 'ruler';
  violations: number;
  /** 協定の強さ（違反で削れ、0 で破棄） */
  strength: number;
  broken: number | null;
  /** 協定前の二つの領域の間の売り買いと妨害（妨害率の比較に使う） */
  dealsAt: number;
  obsAt: number;
  preRate: number;
  postRate: number | null;
  learned: boolean;
}

export interface PairStats {
  deals: number;
  obstructions: number;
}

export interface LedgerStats {
  records: number;
  ok: number;
  competition: number;
  obstruction: number;
  comm: number;
  byObstruction: Record<ObstructionKind, number>;
  competitionPrice: number;
  competitionDemand: number;
  /** 交渉：試み・受諾・拒否の理由 */
  negotiations: number;
  accepted: number;
  rejected: Record<'war' | 'benefit' | 'language' | 'distrust', number>;
  negotiatedByRuler: number;
  mediatedNegotiations: number;
  pactsFormed: number;
  violations: number;
  pactsBroken: number;
  learned: number;
  /** 台帳の継承（亡くなった人の覚えを子が受け継いだ） */
  inherited: number;
  /** 協定のある領域どうしで起きた妨害（種類別） */
  underPact: Record<ObstructionKind, number>;
  /** 協定のある間柄の揉め事が、協定に従って当人どうしで収められた */
  settledUnderPact: number;
}

export interface LedgerState {
  stats: LedgerStats;
  log: LedgerRecord[];
  pacts: EconomicPact[];
  pairs: Record<string, PairStats>;
  nextPactId: number;
  /** 領域の組ごとの、最後に交渉したティック */
  lastNegotiation: Record<string, number>;
}

export function createLedgerState(): LedgerState {
  return {
    stats: {
      records: 0,
      ok: 0,
      competition: 0,
      obstruction: 0,
      comm: 0,
      byObstruction: { exclude: 0, refuse: 0, harass: 0, loot: 0, default: 0, violation: 0 },
      competitionPrice: 0,
      competitionDemand: 0,
      negotiations: 0,
      accepted: 0,
      rejected: { war: 0, benefit: 0, language: 0, distrust: 0 },
      negotiatedByRuler: 0,
      mediatedNegotiations: 0,
      pactsFormed: 0,
      violations: 0,
      pactsBroken: 0,
      learned: 0,
      inherited: 0,
      underPact: { exclude: 0, refuse: 0, harass: 0, loot: 0, default: 0, violation: 0 },
      settledUnderPact: 0,
    },
    log: [],
    pacts: [],
    pairs: {},
    nextPactId: 1,
    lastNegotiation: {},
  };
}

export const pairKey = (a: number, b: number): string => (a < b ? `${a}-${b}` : `${b}-${a}`);
