/**
 * 素材採取定義の測定（docs/harvest-definition-spec-2026-12-13.md 測定・報告）
 *
 * シードごとに、素材の獲得件数（道筋・種族・採取定義・マテリアル別）、素材の売り買い、武具・防具・道具の開発件数と作った数、
 * 終了時に持っている人数、採取による枯渇と回復（台帳の種別）を、数字だけ出す。評価はしない。
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { HARVEST_ROUTES, HARVEST_ROUTE_LABEL, type HarvestStats } from '../src/models/HarvestTypes';
import { CRAFT_KIND_LABEL, CRAFT_RECIPES, HARVEST_DEFINITIONS, type CraftKind } from '../src/data/harvestDefinitions';
import { MATERIALS, type MaterialId } from '../src/data/materials';
import { ECO_SPECIES } from '../src/data/ecologyAndIndustries';
import { isSocialBeing } from '../src/models/SpeciesSociety';

interface SeedRow {
  seed: number;
  stats: HarvestStats;
  holders: { weapon: number; armor: number; tool: number; shoes: number; coldwear: number; ornament: number; social: number };
  biomass: Record<string, number>;
  prices: Record<string, number>;
  failed: string[];
}

export interface HarvestAgg {
  rows: SeedRow[];
}

export const createHarvestAgg = (): HarvestAgg => ({ rows: [] });

const SPECIES_LABEL: Record<Species, string> = { human: '人間', abyssal: '海の民', highlander: '山の民' };
const f1 = (v: number): string => v.toFixed(1);
const f2 = (v: number): string => v.toFixed(2);

export function collectHarvest(agg: HarvestAgg, st: SimulationWorldState, seed: number): void {
  const s = st.harvest.stats;
  const holders = { weapon: 0, armor: 0, tool: 0, shoes: 0, coldwear: 0, ornament: 0, social: 0 };
  for (const a of st.agents) {
    if (!isSocialBeing(a)) continue;
    holders.social++;
    if (a.hasWeapon) holders.weapon++;
    if (a.hasArmor) holders.armor++;
    if (a.hasTool) holders.tool++;
    if (a.hasShoes) holders.shoes++;
    if (a.hasColdwear) holders.coldwear++;
    if (a.ornaments > 0) holders.ornament++;
  }
  const biomass: Record<string, number> = {};
  for (const sp of st.ecosystem.species) {
    const def = ECO_SPECIES.find((d) => d.id === sp.speciesId)!;
    biomass[sp.speciesId] = sp.patches.reduce((x, y) => x + y, 0) / (def.carryingCapacity * sp.patches.length);
  }
  const failed: string[] = [];
  const acquired = HARVEST_ROUTES.reduce((x, r) => x + s.acquisitions[r], 0);
  if (acquired === 0) failed.push('素材の獲得が 0 件');
  if (s.developed.length === 0) failed.push('武具・防具・道具の開発が 0 件');
  agg.rows.push({ seed, stats: JSON.parse(JSON.stringify(s)), holders, biomass, prices: { ...st.harvest.prices, ...st.harvest.goodPrices } as Record<string, number>, failed });
}

export function printHarvest(agg: HarvestAgg): void {
  console.log('   [素材採取・武具防具道具の開発]');
  for (const r of agg.rows) {
    const s = r.stats;
    const acquired = HARVEST_ROUTES.reduce((x, k) => x + s.acquisitions[k], 0);
    console.log(`     シード ${r.seed}：`);
    console.log(`       素材の獲得 ${acquired}件（${HARVEST_ROUTES.map((k) => `${HARVEST_ROUTE_LABEL[k]} ${s.acquisitions[k]}`).join('・')}）、種族別 ${(Object.keys(s.acquisitionsBySpecies) as Species[]).map((k) => `${SPECIES_LABEL[k]} ${s.acquisitionsBySpecies[k]}`).join('・')}`);
    console.log(`       その場の採取・狩りに出た ${s.trips}回、狩りで仕留め損ねた ${s.huntsMissed}回、薬として使った 塩化（霧吸い苔）${s.remedies.salt}回・怪我（無影シダ）${s.remedies.wound}回`);
    console.log(`       採取定義別（件数／台帳から獲った量）：${HARVEST_DEFINITIONS.map((d) => `${d.label} ${s.byDef[d.id]?.count ?? 0}／${f1(s.byDef[d.id]?.taken ?? 0)}`).join('・')}`);
    console.log(`       得た素材（L）：${(Object.keys(s.materials) as MaterialId[]).map((m) => `${MATERIALS[m].label} ${f1(s.materials[m] ?? 0)}`).join('・') || 'なし'}`);
    console.log(`       素材の売り買い（現物・時価）：成立 ${s.materialSales}（塩貨 ${f1(s.materialCoins)}）・売り手が見つからない ${s.materialNoSeller}`);
    console.log(`       終了時の時価：${Object.entries(r.prices).map(([k, v]) => `${(MATERIALS as Record<string, { label: string }>)[k]?.label ?? CRAFT_KIND_LABEL[k as CraftKind] ?? k} ${f2(v)}`).join('・')}`);
    console.log(`       開発 ${s.developed.length}件：${s.developed.map((d) => `${CRAFT_RECIPES.find((x) => x.id === d.recipe)?.label ?? d.recipe}（tick ${d.tick}・${SPECIES_LABEL[d.species]}）`).join('、') || 'なし'}`);
    const madeTotal = Object.values(s.made).reduce((x, y) => x + y, 0);
    console.log(`       作った数 ${madeTotal}：${CRAFT_RECIPES.map((x) => `${x.label} ${s.made[x.id] ?? 0}`).join('・')}、作った種族 ${(Object.keys(s.madeBySpecies) as Species[]).map((k) => `${SPECIES_LABEL[k]} ${s.madeBySpecies[k]}`).join('・')}`);
    console.log(`       売れた品：${(['armor', 'shoes', 'coldwear', 'ornament'] as const).map((k) => `${CRAFT_KIND_LABEL[k]} ${s.goodsSold[k] ?? 0}`).join('・')}`);
    const h = r.holders;
    console.log(`       終了時に持つ人数（社会に加わる ${h.social}人中）：武具 ${h.weapon}・防具 ${h.armor}・道具 ${h.tool}・靴 ${h.shoes}・防寒具 ${h.coldwear}・装飾具 ${h.ornament}`);
    console.log(`       枯渇と回復（台帳の種別：個人が獲った量／枯渇線を割った回数／戻った回数／終了時の量÷上限）：`);
    console.log(`         ${ECO_SPECIES.map((d) => `${d.label} ${f1(s.personalTaken[d.id] ?? 0)}／${s.depleted[d.id] ?? 0}／${s.recovered[d.id] ?? 0}／${f2(r.biomass[d.id] ?? 0)}`).join('・')}`);
    console.log(`       失敗：${r.failed.length ? r.failed.join('・') : 'なし'}`);
  }
}
