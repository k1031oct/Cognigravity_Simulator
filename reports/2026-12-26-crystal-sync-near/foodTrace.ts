/**
 * 海の民の飢えと、海の食料の残りを追う（測定のみ。基準版の src でも動く。相対 import だけ）。250拍ごとに、海の民の人口・食料値の平均・累計の飢えの死・
 * 手の届く海の帯の内訳（帯5・6）・帯ごとの生食料の種のバイオマスの合計・大結晶の預け/受け取りを出す。
 * 使い方: npx tsx reports/2026-12-26-crystal-sync-near/foodTrace.ts <シード> [拍数=6500]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1598);
const BEATS = Number(process.argv[3] ?? 6500);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();
const deaths: Record<string, number> = {};
const biomass = (band: number): number =>
  st.ecosystem.species.reduce((t, sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === 'rawFood' && d.band === band ? t + sp.patches.reduce((v, x) => v + x, 0) : t;
  }, 0);
const row = (b: number): void => {
  const ab = st.agents.filter((a) => a.species === 'abyssal');
  const reach = { b5: 0, b6: 0, both: 0, none: 0 };
  for (const a of ab) {
    const r = reachableBands(a);
    const five = r.includes(5);
    const six = r.includes(6);
    reach[five && six ? 'both' : five ? 'b5' : six ? 'b6' : 'none']++;
  }
  console.log(`${b} 海の民 ${ab.length}・山の民 ${st.agents.filter((a) => a.species === 'highlander').length}・食料値の平均 ${(ab.reduce((s, a) => s + a.satiety, 0) / Math.max(1, ab.length)).toFixed(1)}・手の届く帯 5だけ ${reach.b5}/6だけ ${reach.b6}/両方 ${reach.both}/なし ${reach.none}・バイオマス 帯5 ${biomass(5).toFixed(0)}/帯6 ${biomass(6).toFixed(0)}・死 ${JSON.stringify(deaths)}・預け ${st.speciesTraits.crystalDeposits}/受け取り ${st.speciesTraits.crystalReceipts}`);
};
row(0);
for (let b = 1; b <= BEATS; b++) {
  const before = st.agents.filter((a) => a.species === 'abyssal');
  stepBeat(e);
  const now = new Set(st.agents);
  for (const a of before) if (!now.has(a)) {
    const c = deathInfoOf(st, a).cause;
    deaths[c] = (deaths[c] ?? 0) + 1;
  }
  if (b % 250 === 0) row(b);
}
