/**
 * プレイヤーキャラクターの方針ごとの、介入なしのベースラインとの比較（docs/necessities-commerce-spec-2026-12-11.md 8章）
 *
 * 同じシードの世界を、介入なしと、Tick 800 に各方針の人を1人投入したものとで Tick 4000 まで進め、
 * 人間の平均人口・飢え・組織・協定・記録・W の散らばりと、投入した人の信頼（NPC との S）・組んだ組織・行いを比べる。
 * 実行：pnpm run compare:pc（verify:sim には含めない。約5分）
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { insertPlayer, interventionMetrics } from '../src/engine/PlayerCharacters';
import { POLICIES, POLICY_ACT_LABELS, POLICY_ORDER, type PlayerPolicy } from '../src/models/PlayerTypes';
import { stepBeat } from './timescale/clock';

const SEEDS = [4242, 2026, 1000];
const INSERT_AT = 800;
const END = 4000;

interface Run {
  humansAvg: number;
  hunger: number;
  orgs: number;
  pacts: number;
  records: number;
  trades: number;
  wSd: number;
  trust: number;
  allies: number;
  inOrg: number;
  acts: number;
}

function run(seed: number, policy: PlayerPolicy | null): Run {
  const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  let hSum = 0;
  let hN = 0;
  let orgTicks = 0;
  let orgSamples = 0;
  for (let t = 0; t < END; t++) {
    if (t === INSERT_AT && policy) insertPlayer(e.getState(), policy);
    stepBeat(e);
    if (t >= INSERT_AT && t % 100 === 0) {
      const s = e.getState();
      hSum += s.agents.filter((a) => a.species === 'human' && !a.player).length;
      hN++;
      if (policy) {
        orgSamples++;
        if (s.agents.some((a) => a.player && a.orgId !== null)) orgTicks++;
      }
    }
  }
  const s = e.getState();
  const m = interventionMetrics(s);
  const rec = s.players.list[0];
  return {
    humansAvg: hSum / Math.max(1, hN),
    hunger: m.hungerShare,
    orgs: m.organizations,
    pacts: m.pacts,
    records: m.records,
    trades: m.trades,
    wSd: m.wSd.reduce((x, y) => x + y, 0) / 4,
    trust: rec && rec.trustDays > 0 ? rec.trustSum / rec.trustDays : 0,
    allies: rec?.closeAllies ?? 0,
    inOrg: orgSamples > 0 ? orgTicks / orgSamples : 0,
    acts: rec?.acts ?? 0,
  };
}

const mean = (rs: Run[], k: keyof Run): number => rs.reduce((s, r) => s + r[k], 0) / rs.length;

const base = SEEDS.map((s) => run(s, null));
console.log(`[介入なしのベースライン] ${SEEDS.length}シード、Tick ${INSERT_AT}〜${END}：人間の平均 ${mean(base, 'humansAvg').toFixed(1)}・飢え ${(100 * mean(base, 'hunger')).toFixed(0)}%・組織 ${mean(base, 'orgs').toFixed(1)}・協定 ${mean(base, 'pacts').toFixed(1)}・記録 ${mean(base, 'records').toFixed(0)}・成った売り買い ${mean(base, 'trades').toFixed(0)}・W の標準偏差 ${mean(base, 'wSd').toFixed(3)}`);
for (const p of POLICY_ORDER) {
  const rs = SEEDS.map((s) => run(s, p));
  const d = (k: keyof Run, f = 1, digits = 1): string => {
    const v = (mean(rs, k) - mean(base, k)) * f;
    return `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;
  };
  console.log(
    `[${POLICIES[p].label}] 信頼（NPC との S） ${mean(rs, 'trust').toFixed(2)}・S≥0.9 の人 ${mean(rs, 'allies').toFixed(1)}・組織にいた割合 ${(100 * mean(rs, 'inOrg')).toFixed(0)}%・${POLICY_ACT_LABELS[p]} ${mean(rs, 'acts').toFixed(1)}。` +
      `ベースラインとの差：人間の平均 ${d('humansAvg')}・飢え ${d('hunger', 100, 0)}pt・組織 ${d('orgs')}・協定 ${d('pacts')}・記録 ${d('records', 1, 0)}・成った売り買い ${d('trades', 1, 0)}・W の標準偏差 ${d('wSd', 1, 3)}`
  );
}
