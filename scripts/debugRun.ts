/**
 * ヘッドレス高速デバッグ実行＆詳細推移レポート生成器（Node / DOM 非依存の純粋 TypeScript）
 *
 * SimulationEngine を指定 Tick 数（デフォルト 12,000 Tick ＝ 1,000 ゲーム日 ≒ 世界ループ3周）直接駆動し、
 *   1. 全 Tick の 35列時系列 CSV 文字列
 *   2. 時代別推移・食料4局面・4大抗争・10共同体・名もなき旅人・全偉人・全イベント時系列フルログ
 * を生成して返す。
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { getWorldScale } from '../src/data/worldScale';
import { territoryLabel } from '../src/engine/TerritorySystem';
import { beliefLines, beliefSummaryLines, chronicleLines, civilizationLines, diplomacyLines, governanceLines, inscriptionLines, legacyLines, organizationLines, organizationSummaryLines, societyLines, societySummaryLines } from '../src/state/RecordsUiState';
import { countDepletedPatches, wildBiomassIndex } from '../src/models/EcosystemGrid';
import type { FoodRegime } from '../src/engine/PopulationCarryingCapacity';
import type { ChronicleEntry, HistoryRecord } from '../src/models/types';

export interface DebugSimulationResult {
  seed: number;
  finalTick: number;
  elapsedMs: number;
  cycleCount: number;
  legendCount: number;
  conflictCount: number;
  communityTypeCount: number;
  multiCommunityTicks: number;
  baseFilename: string;
  csvContent: string;
  logContent: string;
}

interface EraSegmentSummary {
  startTick: number;
  endTick: number;
  era: string;
  humanStart: number;
  humanEnd: number;
  humanMin: number;
  humanMax: number;
  w4Start: number;
  w4End: number;
  wealthMax: number;
  coreMemStart: number;
  coreMemEnd: number;
  presFoodEnd: number;
  conflictsDelta: number;
  communities: string[];
}

function summarizeEras(records: readonly HistoryRecord[]): EraSegmentSummary[] {
  if (records.length === 0) return [];
  const segments: EraSegmentSummary[] = [];
  let bucket: HistoryRecord[] = [records[0]];

  const flush = () => {
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    const humans = bucket.map((r) => r.humanPop);
    const wealths = bucket.map((r) => r.totalWealth);
    const comms = [...new Set(bucket.flatMap((r) => r.activeCommunityTypes))];
    segments.push({
      startTick: first.tick,
      endTick: last.tick,
      era: first.era,
      humanStart: first.humanPop,
      humanEnd: last.humanPop,
      humanMin: Math.min(...humans),
      humanMax: Math.max(...humans),
      w4Start: first.w4,
      w4End: last.w4,
      wealthMax: Math.max(...wealths),
      coreMemStart: first.coreMemory,
      coreMemEnd: last.coreMemory,
      presFoodEnd: last.preservedFoodStock,
      conflictsDelta: last.internalConflicts - first.internalConflicts,
      communities: comms,
    });
  };

  for (let i = 1; i < records.length; i++) {
    const r = records[i];
    if (r.era !== bucket[0].era) {
      flush();
      bucket = [r];
    } else {
      bucket.push(r);
    }
  }
  flush();
  return segments;
}

/**
 * 指定 Seed・Tick 数でヘッドレスシミュレーションを完走し、CSVおよび詳細デバッグログを生成する
 */
export function runDebugSimulation(
  seed: number,
  ticks: number,
  onProgress?: (tick: number, totalTicks: number, cycleCount: number, eraName: string) => void,
  scaleId?: string
): DebugSimulationResult {
  const scale = getWorldScale(scaleId);
  const t0 = Date.now();
  const configRepo = new WorldConfigRepository();
  const historyRepo = new SimulationHistoryRepository();
  const engine = new SimulationEngine(configRepo, historyRepo, seed, scale);

  const allEventLogs: string[] = [];
  let lastSeenLogId = 0;

  const collectNewLogs = () => {
    const logs = engine.getState().logs;
    const fresh = logs.filter((l) => l.id > lastSeenLogId).sort((a, b) => a.id - b.id);
    for (const l of fresh) {
      allEventLogs.push(
        `[Tick ${String(l.tick).padStart(5, '0')} | Day ${String(l.day).padStart(3, ' ')}] ${l.message}`
      );
      lastSeenLogId = Math.max(lastSeenLogId, l.id);
    }
  };
  collectNewLogs();

  const regimeTicks: Record<FoodRegime, number> = {
    abundance: 0,
    balance: 0,
    austerity: 0,
    famine: 0,
  };
  let minWildBiomass = 1;
  let maxDepletedPatches = 0;
  let minFoodRatio = Number.POSITIVE_INFINITY;
  let multiCommunityTicks = 0;
  const allCommunityLabels = new Set<string>();
  const cycleTravelerNotes: string[] = [];
  let wasDormant = false;
  let wasAwakened = false;

  for (let t = 1; t <= ticks; t++) {
    engine.step();
    collectNewLogs();

    const st = engine.getState();
    const rec = historyRepo.getLatestRecord()!;

    if (rec.foodSufficiency !== null) {
      regimeTicks[st.foodRegime]++;
      minFoodRatio = Math.min(minFoodRatio, rec.foodSufficiency);
    }
    if (rec.activeCommunityTypes.length >= 2) multiCommunityTicks++;
    for (const c of rec.activeCommunityTypes) allCommunityLabels.add(c);

    if (t % 20 === 0) {
      minWildBiomass = Math.min(minWildBiomass, wildBiomassIndex(st.ecosystem));
      maxDepletedPatches = Math.max(maxDepletedPatches, countDepletedPatches(st.ecosystem));
    }

    if (st.isDormantEra && !wasDormant) {
      cycleTravelerNotes.push(
        `  - 第${st.cycleCount}文明紀終焉 (Tick ${st.tick}): 名もなき旅人 ${st.namelessTravelers.length}人 [${st.namelessTravelers.map((x) => x.displayName).join(', ')}]`
      );
    }
    wasDormant = st.isDormantEra;

    const awakened = st.isDormantEra && st.awakeningLogged;
    if (awakened && !wasAwakened) {
      const relics =
        st.worldObjects
          .filter((o) => o.originCycle < st.cycleCount)
          .map((o) => `${o.name}(by ${o.sourceName})`)
          .join(', ') || 'なし';
      cycleTravelerNotes.push(`    └─ 静寂明け継承遺物 (Tick ${st.tick}): ${relics}`);
    }
    wasAwakened = awakened;

    if (onProgress && t % 5000 === 0) {
      onProgress(t, ticks, st.cycleCount, st.eraName);
    }
  }

  const elapsedMs = Date.now() - t0;
  const st = engine.getState();
  const records = historyRepo.getAllRecords();
  const eraSegments = summarizeEras(records);
  const allLegends: ChronicleEntry[] = [...st.archivedChronicles, ...st.chronicleEntries];

  const fedTotal = Math.max(
    1,
    regimeTicks.abundance + regimeTicks.balance + regimeTicks.austerity + regimeTicks.famine
  );
  const pct = (n: number) => `${((n / fedTotal) * 100).toFixed(1)}%`;

  const reportLines: string[] = [
    `================================================================================`,
    ` CogniGravity Simulator v3.6 — ヘッドレス・デバッグ推移ログ`,
    `================================================================================`,
    `World Seed        : #${seed}`,
    `ワールドの規模    : ${scale.label}（1辺 ${scale.sizeM}m・収容力 ×${scale.populationFactor}）`,
    `実行 Tick 数      : 0 〜 ${st.tick} (ゲーム内 ${records[records.length - 1]?.day ?? 1} 日目 / 1 tick = 2 時間)`,
    `演算所要時間      : ${elapsedMs} ms`,
    `到達文明紀        : 第${st.cycleCount}文明紀 (完了した世界ループ ${st.cycleCount - 1} 周 / 最終時代: ${st.eraName})`,
    `累計混血・人間誕生: ${st.totalHybridsBorn} 人 | 累計自然死: ${st.naturalDeaths} 体`,
    `鋳造された偉人総数: ${allLegends.length} 人`,
    `深海大結晶記憶    : 初期 400 → 最終 ${Math.round(st.coreMemory)} (最小 ${Math.min(...records.map((r) => r.coreMemory))} / 最大 ${Math.max(...records.map((r) => r.coreMemory))})`,
    ``,
    `--------------------------------------------------------------------------------`,
    ` 1. 生態系・食料4局面・人間間抗争・創発共同体サマリー`,
    `--------------------------------------------------------------------------------`,
    `食料局面 (人間生存 ${fedTotal} Tick):`,
    `  豊穣: ${regimeTicks.abundance}T (${pct(regimeTicks.abundance)}) | 均衡: ${regimeTicks.balance}T (${pct(regimeTicks.balance)}) | 緊縮: ${regimeTicks.austerity}T (${pct(regimeTicks.austerity)}) | 飢饉: ${regimeTicks.famine}T (${pct(regimeTicks.famine)})`,
    `  最小食料充足率 R_food : ${Number.isFinite(minFoodRatio) ? minFoodRatio.toFixed(3) : 'N/A'}`,
    `  野生バイオマス最小残存: ${(minWildBiomass * 100).toFixed(1)}% (同時枯渇パッチ最大 ${maxDepletedPatches} / 44)`,
    `人間間4大抗争 (累計 ${st.internalConflictsCount} 回):`,
    `  採掘権小競り合い: ${st.conflictCounts.mining_skirmish} | 拝海派と仰山派の内紛: ${st.conflictCounts.faction_strife} | 塩一揆: ${st.conflictCounts.salt_riot} | 潮だまりの決闘: ${st.conflictCounts.tidepool_duel}`,
    `創発共同体 (${allCommunityLabels.size}/10 種創発 | 複数共同体並立 ${multiCommunityTicks} Tick):`,
    `  ${[...allCommunityLabels].join(' / ') || 'なし'}`,
    `領域 (集落の創発 ${st.territoryStats.founded} | 街への発展 ${st.territoryStats.promotedToTown} | 合流 ${st.territoryStats.merged} | 廃墟 ${st.territoryStats.ruined} | 国の成立 ${st.territoryStats.nationsFounded}):`,
    `  同時に最大 集落 ${st.territoryStats.peakSettlements} | 街 ${st.territoryStats.peakTowns} | 国 ${st.territoryStats.peakNations}`,
    `  最終: ${st.territories.map((t) => `${territoryLabel(t)}(${t.memberIds.length}人)`).join(' / ') || 'なし'}${st.nations.length > 0 ? ` | 国: ${st.nations.map((n) => n.name).join(' / ')}` : ''}`,
    ...organizationSummaryLines(st),
    ...societySummaryLines(st),
    ...beliefSummaryLines(st),
    ...civilizationLines(st),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 1b. 記録庫：組織・統治・外交（最終 Tick 時点）`,
    `--------------------------------------------------------------------------------`,
    `組織 (${st.organizations.length}):`,
    ...organizationLines(st).map((l) => `  ${l}`),
    `統治:`,
    ...governanceLines(st).map((l) => `  ${l}`),
    `外交:`,
    ...(diplomacyLines(st).length > 0 ? diplomacyLines(st).map((l) => `  ${l}`) : ['  (なし)']),
    `依頼・隊商・市・街道:`,
    ...(societyLines(st).length > 0 ? societyLines(st).map((l) => `  ${l}`) : ['  (なし)']),
    `信念の特異点:`,
    ...(beliefLines(st).length > 0 ? beliefLines(st).map((l) => `  ${l}`) : ['  (なし)']),
    `遺構:`,
    ...(legacyLines(st).length > 0 ? legacyLines(st).map((l) => `  ${l}`) : ['  (なし)']),
    `刻まれた記録 (${st.infoRecords.length} 件、新しい順):`,
    ...inscriptionLines(st).map((l) => `  ${l}`),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 1c. 組織・統治・外交の年表 (${st.orgRecords.length} 件)`,
    `--------------------------------------------------------------------------------`,
    ...chronicleLines(st),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 2. 時代フェーズ別 推移タイムライン (${eraSegments.length} 区間)`,
    `--------------------------------------------------------------------------------`,
    ...eraSegments.map(
      (s) =>
        `[T${String(s.startTick).padStart(5, '0')}..${String(s.endTick).padStart(5, '0')} (${String(s.endTick - s.startTick + 1).padStart(4, ' ')}T)] ${s.era}\n` +
        `   人間:${s.humanStart}→${s.humanEnd} (min=${s.humanMin}, max=${s.humanMax}) | w4:${s.w4Start.toFixed(2)}→${s.w4End.toFixed(2)} | 塩貨最大:${s.wealthMax} | 深海記憶:${s.coreMemStart}→${s.coreMemEnd} | 保存食期末:${s.presFoodEnd} | 抗争:+${s.conflictsDelta} | 共同体:[${s.communities.join(' / ')}]`
    ),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 3. 文明紀末『名もなき旅人』と次代継承遺物`,
    `--------------------------------------------------------------------------------`,
    ...(cycleTravelerNotes.length > 0 ? cycleTravelerNotes : ['  (該当なし)']),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 4. 鋳造された全偉人・遺物・結末一覧 (${allLegends.length} 名)`,
    `--------------------------------------------------------------------------------`,
    ...allLegends.map(
      (l, idx) =>
        `  #${String(idx + 1).padStart(2, '0')} [第${l.cycleNumber}文明紀 / Tick ${String(l.birthTick).padStart(5, '0')}] ${l.fullName} (${l.originDesc}) — ${l.eraTitle}\n` +
        `      物: 『${l.artifactName || 'なし'}』 / 状態: ${l.status === 'told' ? '語られている' : '忘れられた'}\n` +
        `      結末: ${l.fateOutcomeText || '（進行中）'}`
    ),
    ``,
    `--------------------------------------------------------------------------------`,
    ` 5. 全イベント時系列フルログ (${allEventLogs.length} 件・省略なし)`,
    `--------------------------------------------------------------------------------`,
    ...allEventLogs,
    ``,
  ];

  return {
    seed,
    finalTick: st.tick,
    elapsedMs,
    cycleCount: st.cycleCount,
    legendCount: allLegends.length,
    conflictCount: st.internalConflictsCount,
    communityTypeCount: allCommunityLabels.size,
    multiCommunityTicks,
    baseFilename: `procedural_world_${seed}${scale.id === 'legacy' ? '' : `_${scale.id}`}_tick_${st.tick}`,
    csvContent: historyRepo.exportToCsvString(),
    logContent: '\uFEFF' + reportLines.join('\n'),
  };
}
