/**
 * 脅威の巣（docs/threat-dens-spec-2026-12-13.md）
 *
 * 洞窟・遺跡（場所）に住み着いた野の捕食者・特異点獣の巣。住んでいる個体は名簿（WildIndividual.denId）の側が持ち、
 * 巣の側は住み着いた種類・いつからか・荒らされた／供え物を置かれた時を覚える。数字は社会へ渡さない（兆候・痕跡・襲撃として知覚される）。
 */

import type { PredatorKind, ApexKind } from '../data/threats';

export interface DenNest {
  /** 住み着いた種類（同じ種類の群れだけが一緒に住む） */
  kind: PredatorKind | ApexKind;
  /** 住み着いたティック（何度目の巣かの印にも使う） */
  since: number;
  /** 人が巣を荒らしに来た最後のティック・その人（なければ −1・null） */
  raidedTick: number;
  raiderId: number | null;
  /** 供え物で満たされている期限 */
  fedUntil: number;
}

/** 巣の累計（外から数えるだけ） */
export interface DenStats {
  /** 巣になった数（洞窟・遺跡）と、種類ごと */
  formedCave: number;
  formedRuin: number;
  byKind: Record<string, number>;
  /** 住み着いた個体（のべ） */
  settled: number;
  /** 巣を出て縄張りに入った人へ向かった回数・巣から出た個体が人を襲った件数・そのうち縄張りの中で */
  sorties: number;
  attacks: number;
  attacksInTerritory: number;
  /** 兆候・痕跡に気づいた人（のべ） */
  signsNoticed: number;
  tracesNoticed: number;
  /** 人が巣を潰した（荒らして住む個体がいなくなった）・獣が自分で去った・住む個体が死に絶えた */
  cleared: number;
  vacated: number;
  diedOut: number;
  /** 対策：巣を荒らしに行った・縄張りを避けた歩み・供え物を置いた */
  raids: number;
  avoidedSteps: number;
  offerings: number;
}

export const createDenStats = (): DenStats => ({
  formedCave: 0, formedRuin: 0, byKind: {}, settled: 0, sorties: 0, attacks: 0, attacksInTerritory: 0,
  signsNoticed: 0, tracesNoticed: 0, cleared: 0, vacated: 0, diedOut: 0, raids: 0, avoidedSteps: 0, offerings: 0,
});
