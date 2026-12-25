/**
 * 海の民の飢えと、海の食料の残りを追う（測定のみ。基準版の src でも動く。相対 import だけ）。250拍ごとに、海の民の人口・食料値の平均・累計の飢えの死・
 * 手の届く海の帯の内訳（帯5・6）・帯ごとの生食料の種のバイオマスの合計・大結晶の預け/受け取り・本人の手で採った量の累計（帯別）・大結晶のそばの延べを出す。最後に全個体の状態のハッシュを出す（決定性）。
 * 使い方: npx tsx reports/2026-12-26-hunger-band5/foodTrace.ts <シード> [拍数=6500]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { bandAt } from '../../src/models/Geography';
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
const taken = (band: number): number =>
  st.ecosystem.species.reduce((t, sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === 'rawFood' && d.band === band ? t + (st.harvest.stats.personalTaken[sp.speciesId] ?? 0) : t;
  }, 0);
/** 空腹（食料値30未満）の海の民が、いまどの帯にいるか */
const hungryAt = (): string => {
  const n: Record<string, number> = {};
  for (const a of st.agents) if (a.species === 'abyssal' && a.satiety < 30) n[bandAt(a.x, a.y)] = (n[bandAt(a.x, a.y)] ?? 0) + 1;
  return JSON.stringify(n);
};
let births = 0;
const row = (b: number): void => {
  const ab = st.agents.filter((a) => a.species === 'abyssal');
  const reach = { b5: 0, b6: 0, both: 0, none: 0 };
  for (const a of ab) {
    const r = reachableBands(a);
    const five = r.includes(5);
    const six = r.includes(6);
    reach[five && six ? 'both' : five ? 'b5' : six ? 'b6' : 'none']++;
  }
  console.log(`${b} 海の民 ${ab.length}・山の民 ${st.agents.filter((a) => a.species === 'highlander').length}・食料値の平均 ${(ab.reduce((s, a) => s + a.satiety, 0) / Math.max(1, ab.length)).toFixed(1)}・手の届く帯 5だけ ${reach.b5}/6だけ ${reach.b6}/両方 ${reach.both}/なし ${reach.none}・バイオマス 帯5 ${biomass(5).toFixed(0)}/帯6 ${biomass(6).toFixed(0)}・死 ${JSON.stringify(deaths)}・預け ${st.speciesTraits.crystalDeposits}/受け取り ${st.speciesTraits.crystalReceipts}・採った量 帯5 ${taken(5).toFixed(0)}/帯6 ${taken(6).toFixed(0)}・空腹の人の帯 ${hungryAt()}・増えた海の民 ${births}・人間 ${st.agents.filter((a) => a.species === 'human').length}`);
};
row(0);
for (let b = 1; b <= BEATS; b++) {
  const before = st.agents.filter((a) => a.species === 'abyssal');
  stepBeat(e);
  const now = new Set(st.agents);
  const old = new Set(before);
  for (const a of st.agents) if (a.species === 'abyssal' && !old.has(a)) births++;
  for (const a of before) if (!now.has(a)) {
    const c = deathInfoOf(st, a).cause;
    deaths[c] = (deaths[c] ?? 0) + 1;
  }
  if (b % 250 === 0) row(b);
}
let h = 2166136261;
for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
console.log(`状態のハッシュ ${(h >>> 0).toString(16)}（拍 ${st.tick}）`);
