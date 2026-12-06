/**
 * シミュレーション時系列履歴・CSVエクスポートリポジトリ（DATA_FLOW.md 準拠）
 */

import type { HistoryRecord } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { computeEnvClocks } from '../models/WorldState';

const MAX_HISTORY_LENGTH = 4000;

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
];

export class SimulationHistoryRepository {
  private records: HistoryRecord[] = [];

  /** 履歴を全消去する（新世界創世時） */
  public clear(): void {
    this.records = [];
  }

  /** 現在の世界状態からスナップショットを集計し履歴へ追加する */
  public recordSnapshot(state: SimulationWorldState): HistoryRecord {
    const { day } = computeEnvClocks(state, false);
    const count = state.agents.length || 1;
    let yamaPop = 0;
    let humanPop = 0;
    let umiPop = 0;
    let rebelCount = 0;

    const sumW = [0, 0, 0, 0];
    let sumRepel = 0;
    let sumNoise = 0;
    let totalWealth = 0;
    let pairs = 0;

    for (const a of state.agents) {
      if (a.species === 'highlander') yamaPop++;
      else if (a.species === 'human') humanPop++;
      else if (a.species === 'abyssal') umiPop++;
      if (a.isRebel) rebelCount++;

      for (let k = 0; k < 4; k++) sumW[k] += a.w[k];
      sumRepel += a.getRepulsion();
      sumNoise += a.noise;
      totalWealth += a.wealth;
      if (a.partnerId !== null) pairs++;
    }

    const snapshot: HistoryRecord = {
      worldSeed: state.worldSeed,
      tick: state.tick,
      day,
      era: state.eraName,
      forgedLegends: state.archivedChronicles.length + state.chronicleEntries.length,
      rebelCount,
      totalHybridsBorn: state.totalHybridsBorn,
      naturalDeaths: state.naturalDeaths,
      totalPop: state.agents.length,
      yamaPop,
      humanPop,
      umiPop,
      totalWealth: Math.round(totalWealth),
      coreMemory: state.coreMemory,
      kirimizuStock: state.kirimizuStock,
      avgNoise: Number((sumNoise / count).toFixed(2)),
      activePairs: Math.floor(pairs / 2),
      avgRepulsion: Number((sumRepel / count).toFixed(3)),
      statues: state.statues.length,
      w1: Number((sumW[0] / count).toFixed(4)),
      w2: Number((sumW[1] / count).toFixed(4)),
      w3: Number((sumW[2] / count).toFixed(4)),
      w4: Number((sumW[3] / count).toFixed(4)),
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

  /** BOM付きUTF-8 23列CSV文字列へシリアライズする */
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
      ].join(',')
    );
    return '\uFEFF' + [CSV_HEADERS.join(','), ...rows].join('\n');
  }
}
