/**
 * 荷の重さの測定（docs/material-weight-spec-2026-12-13.md 測定と報告）
 *
 * シードごとの荷運びの回数と負担・持てなかった件数・住まいの移しと、種族ごとの持てる上限。評価はせず、数字をそのまま出す。
 * 外から数えるだけで、世界の内側の判断には使わない。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { Species } from '../src/models/types';
import { HAUL_KINDS, type HaulKind, type LoadStats } from '../src/models/LoadTypes';
import { FOOD_ITEMS } from '../src/data/foodItems';
import { FOOD_UNIT_KG } from '../src/data/materials';
import { AMBER_KG, MATERIAL_UNIT_KG } from '../src/engine/space/Load';

const NAME: Record<Species, string> = { human: '人間', highlander: '山の民', abyssal: '海の民' };
const HAUL_NAME: Record<HaulKind, string> = { fetch: '買い出し', carry: '運び売り', market: '集まり場へ', amber: '潮珀を持ち帰る', caravan: '隊商', gather: '建材の採取', supply: '原料の買い付け', base: '異種の拠点の材', store: '余った食料を拠点へ' };

export interface LoadAgg {
  seeds: { seed: number; stats: LoadStats }[];
}

export const createLoadAgg = (): LoadAgg => ({ seeds: [] });

export function collectLoad(agg: LoadAgg, st: SimulationWorldState, seed: number): void {
  agg.seeds.push({ seed, stats: structuredClone(st.space.load) });
}

const per = (a: number, b: number, digits = 2): string => (b > 0 ? (a / b).toFixed(digits) : '−');
const sum = (r: Record<HaulKind, number>): number => HAUL_KINDS.reduce((n, k) => n + r[k], 0);

function printSeed(seed: number, t: LoadStats): void {
  console.log(`     シード ${seed}：`);
  for (const k of HAUL_KINDS) {
    console.log(
      `       ${HAUL_NAME[k]}：運んだ ${t.hauls[k]}回・計 ${t.kg[k].toFixed(0)}kg（1回 ${per(t.kg[k], t.hauls[k], 1)}kg・上限に対する割合 ${per(t.ratioSum[k], t.hauls[k])}・重い荷 ${t.heavy[k]}）、持ちきれず分けた ${t.split[k]}（置いていった ${t.leftKg[k].toFixed(0)}kg）・少しも持てなかった ${t.cannot[k]}`
    );
  }
  console.log(
    `       計：運んだ ${sum(t.hauls)}回・${sum(t.kg).toFixed(0)}kg、持ちきれず分けた ${sum(t.split)}・少しも持てなかった ${sum(t.cannot)}`
  );
  console.log(
    `       負担：荷を持って歩いたティック ${t.loadedSteps}・その間の進みやすさ平均 ${per(t.loadedSpeedSum, t.loadedSteps, 3)}・荷で増えた歩みの疲れ 計 ${t.loadFatigue.toFixed(0)}・出る時の費えの増え 計 ${t.loadTripEnergy.toFixed(0)}、隊商の進み ${t.caravanTicks}ティック・進みやすさ平均 ${per(t.caravanSpeedSum, t.caravanTicks, 3)}`
  );
  console.log(`       住まいを運ぶ先の近くへ移した ${t.movedCloser}人（計 ${t.movedMeters.toFixed(0)}m）`);
  console.log(
    `       持てる上限（荷を持って出た時の平均 kg）：${(['human', 'highlander', 'abyssal'] as Species[]).map((s) => `${NAME[s]} ${per(t.capSum[s], t.capN[s], 1)}（${t.capN[s]}回）`).join('／')}`
  );
}

export function printLoad(agg: LoadAgg): void {
  console.log('   [荷の重さ（体積×密度）]');
  console.log(
    `     1単位の重さ（kg）：${FOOD_ITEMS.map((f) => `${f.label} ${FOOD_UNIT_KG[f.id].toFixed(2)}`).join('・')}、潮珀 ${AMBER_KG.toFixed(2)}、建材 ${MATERIAL_UNIT_KG.toFixed(1)}`
  );
  for (const s of agg.seeds) printSeed(s.seed, s.stats);
}
