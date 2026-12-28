/**
 * シミュレーション時系列履歴・CSVエクスポートリポジトリ（DATA_FLOW.md 準拠）
 */

import { humanFoodHeld } from '../engine/PopulationCarryingCapacity';
import type { HistoryRecord } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';
import { getSpeciesDefinition, wildBiomassIndex } from '../models/EcosystemGrid';
import type { EcosystemState } from '../models/EcosystemGrid';
import { BANDS } from '../data/biomes';
import { getJobDefinition } from '../data/ecologyAndIndustries';
import { getCommunityDefinition } from '../data/conflictsAndCommunities';
import { isWorkingHuman } from '../engine/JobAssignment';
import { kirimizuDisplayTotal } from '../engine/KirimizuPlaces';

const MAX_HISTORY_LENGTH = 50000;

export const CSV_HEADERS: readonly string[] = [
  'World_Seed',
  'Tick',
  'Day',
  'Era',
  'Forged_Legends',
  'Culture_Rebels',
  'Total_Hybrids_Born',
  'Natural_Deaths',
  'Total_Pop',
  'Yama_Pop',
  'Human_Pop',
  'Umi_Pop',
  'Circulating_Salt_Wealth',
  'Deep_Core_Memory',
  'Kirimizu_Stock',
  'Avg_Thought_Noise',
  'Active_Pairs',
  'Avg_Repulsion',
  'Salt_Statues',
  'Avg_w1',
  'Avg_w2',
  'Avg_w3',
  'Avg_w4',
  // v3.5 第6節：生態系・産業・抗争・共同体の指標
  'Wild_Biomass_Index',
  'Food_Sufficiency_Ratio',
  'Raw_Food_Stock',
  'Preserved_Food_Stock',
  'Primary_Sector_Pop',
  'Secondary_Sector_Pop',
  'Tertiary_Sector_Pop',
  'Internal_Conflicts_Count',
  'Active_Community_Types',
  'Settlements',
  'Towns',
  'Nations',
  // 帯ごとの野生の食料の残量（収容量に対する %）。帯1〜帯6の順
  ...BANDS.map((b) => `Band${b}_Food_Pct`),
];

/**
 * 帯ごとの野生の食料の残量（%）：その帯の食料の種（product 'rawFood'）の全パッチの残量の合計 ÷ 収容量の合計。
 * 種ごとの割合の平均ではなく、収容量の大きい種ほど重い。食料でない種（苔・薬草・木材・アシ・珊瑚）は含めない。
 * 記録専用の読み取りで、世界の状態は変えない。並びは BANDS の順
 */
function bandFoodPercents(eco: EcosystemState): number[] {
  return BANDS.map((band) => {
    let held = 0;
    let capacity = 0;
    for (const sp of eco.species) {
      const def = getSpeciesDefinition(sp.speciesId);
      if (def.band !== band || def.product !== 'rawFood') continue;
      for (const biomass of sp.patches) held += biomass;
      capacity += def.carryingCapacity * sp.patches.length;
    }
    return capacity > 0 ? Number(((held / capacity) * 100).toFixed(2)) : 0;
  });
}

export class SimulationHistoryRepository {
  private records: HistoryRecord[] = [];

  /** 履歴を全消去する（新世界創世時） */
  public clear(): void {
    this.records = [];
  }

  /** 現在の世界状態からスナップショットを集計し履歴へ追加する */
  public recordSnapshot(state: SimulationWorldState): HistoryRecord {
    const { day } = computeEnvClocks(state, false);
    let yamaPop = 0;
    let humanPop = 0;
    let umiPop = 0;
    let rebelCount = 0;

    const sumW = [0, 0, 0, 0];
    let sumRepel = 0;
    let sumNoise = 0;
    let totalWealth = 0;
    let pairs = 0;
    const sectors = { primary: 0, secondary: 0, tertiary: 0 };
    let fedHumans = 0;

    const living = state.agents;
    const count = living.length || 1;
    for (const a of living) {
      if (a.species === 'highlander') yamaPop++;
      else if (a.species === 'human') humanPop++;
      else if (a.species === 'abyssal') umiPop++;
      if (a.isRebel) rebelCount++;

      for (let k = 0; k < 4; k++) sumW[k] += a.w[k];
      sumRepel += a.getRepulsion();
      sumNoise += a.noise;
      totalWealth += a.wealth;
      if (a.partnerId !== null) pairs++;
      // 倉庫で食べるのは人間だけ（職に就いた海・山の民は経済の担い手でも倉庫の食料は食べない）
      if (a.species === 'human' && isWorkingHuman(a)) fedHumans++;
      if (a.job && isWorkingHuman(a)) sectors[getJobDefinition(a.job).sector]++;
    }

    const held = humanFoodHeld(state);
    const snapshot: HistoryRecord = {
      worldSeed: state.worldSeed,
      tick: state.tick,
      day,
      era: state.eraName,
      forgedLegends: state.archivedChronicles.length + state.chronicleEntries.length,
      rebelCount,
      totalHybridsBorn: state.totalHybridsBorn,
      naturalDeaths: state.naturalDeaths,
      totalPop: living.length,
      yamaPop,
      humanPop,
      umiPop,
      totalWealth: Math.round(totalWealth),
      coreMemory: Math.round(state.coreMemory),
      // 表示・履歴専用：場所ごとの霧水の在庫の合計（判断・行動へは戻さない。在庫そのものは場所ごと）
      kirimizuStock: Number(kirimizuDisplayTotal(state).toFixed(1)),
      avgNoise: Number((sumNoise / count).toFixed(2)),
      activePairs: Math.floor(pairs / 2),
      avgRepulsion: Number((sumRepel / count).toFixed(3)),
      statues: state.statues.length,
      w1: Number((sumW[0] / count).toFixed(4)),
      w2: Number((sumW[1] / count).toFixed(4)),
      w3: Number((sumW[2] / count).toFixed(4)),
      w4: Number((sumW[3] / count).toFixed(4)),
      wildBiomassIndex: Number((wildBiomassIndex(state.ecosystem) * 100).toFixed(1)),
      foodSufficiency: fedHumans > 0 ? Number(state.foodSufficiency.toFixed(3)) : null,
      // 倉庫はない：人間一人ひとりの蓄えの合計
      rawFoodStock: Number(held.raw.toFixed(1)),
      preservedFoodStock: Number(held.preserved.toFixed(1)),
      primarySectorPop: sectors.primary,
      secondarySectorPop: sectors.secondary,
      tertiarySectorPop: sectors.tertiary,
      internalConflicts: state.internalConflictsCount,
      activeCommunityTypes: [...new Set(state.communities.map((c) => c.type))].map(
        (t) => getCommunityDefinition(t).label
      ),
      settlements: state.territories.filter((t) => t.ruinTick === null && t.tier === 'settlement').length,
      towns: state.territories.filter((t) => t.ruinTick === null && t.tier === 'town').length,
      nations: state.nations.length,
      bandFoodPct: bandFoodPercents(state.ecosystem),
    };

    this.records.push(snapshot);
    if (this.records.length > MAX_HISTORY_LENGTH) {
      this.records.shift();
    }
    return snapshot;
  }

  /** 全履歴レコードの読み取り専用配列を取得する */
  public getAllRecords(): readonly HistoryRecord[] {
    return this.records;
  }

  /** 最新のスナップショットを取得する */
  public getLatestRecord(): HistoryRecord | null {
    return this.records.length > 0 ? this.records[this.records.length - 1] : null;
  }

  /** チャート描画用に直近 count 件のスナップショットを取得する */
  public getRecentRecords(count = 160): readonly HistoryRecord[] {
    return this.records.slice(-count);
  }

  /** BOM付きUTF-8 41列CSV文字列へシリアライズする */
  public exportToCsvString(): string {
    const rows = this.records.map((h) =>
      [
        h.worldSeed,
        h.tick,
        h.day,
        `"${h.era.replace(/"/g, '""')}"`,
        h.forgedLegends,
        h.rebelCount,
        h.totalHybridsBorn,
        h.naturalDeaths,
        h.totalPop,
        h.yamaPop,
        h.humanPop,
        h.umiPop,
        h.totalWealth,
        h.coreMemory,
        h.kirimizuStock,
        h.avgNoise,
        h.activePairs,
        h.avgRepulsion,
        h.statues,
        h.w1,
        h.w2,
        h.w3,
        h.w4,
        h.wildBiomassIndex,
        h.foodSufficiency ?? '',
        h.rawFoodStock,
        h.preservedFoodStock,
        h.primarySectorPop,
        h.secondarySectorPop,
        h.tertiarySectorPop,
        h.internalConflicts,
        // 共同体名そのものに「・」が含まれるため、区切りは「 / 」
        `"${h.activeCommunityTypes.join(' / ')}"`,
        h.settlements,
        h.towns,
        h.nations,
        ...h.bandFoodPct,
      ].join(',')
    );
    return '\uFEFF' + [CSV_HEADERS.join(','), ...rows].join('\n');
  }
}
