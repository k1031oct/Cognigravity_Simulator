/**
 * v3.6 ヘッドレス動作検証＆連続バイオリズム波形・全15分岐創発・ロア整合性検査スクリプト
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import {
  SimulationHistoryRepository,
  CSV_HEADERS,
} from '../src/repositories/SimulationHistoryRepository';
import { LoreArticleRepository } from '../src/repositories/LoreArticleRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { runMultiSeedVerification } from './multiSeedVerification';
import { runLegendFateVerification } from './legendFateVerification';
import { runInformationVerification } from './informationVerification';
import { runTerritoryVerification } from './territoryVerification';
import { runOrganizationVerification } from './organizationVerification';
import { runSocietyVerification } from './societyVerification';
import { runHistoryVerification } from './historyVerification';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`検証失敗: ${message}`);
  }
}

function runDeterminismTest(): void {
  const seed = 4242;
  const configA = new WorldConfigRepository();
  const histA = new SimulationHistoryRepository();
  const engA = new SimulationEngine(configA, histA, seed);

  const configB = new WorldConfigRepository();
  const histB = new SimulationHistoryRepository();
  const engB = new SimulationEngine(configB, histB, seed);

  for (let t = 0; t < 3000; t++) {
    engA.step();
    engB.step();
  }

  const csvA = histA.exportToCsvString();
  const csvB = histB.exportToCsvString();
  assert(csvA === csvB, '同一シード 4242 の3000Tick実行結果CSVが完全一致しません');
  assert(CSV_HEADERS.length === 35, `CSV列数が35ではありません: ${CSV_HEADERS.length}`);
  const firstRow = csvA.split('\n')[1] ?? '';
  assert(
    firstRow.split(',').length >= CSV_HEADERS.length,
    `CSVの行の列数がヘッダーより少ないです: ${firstRow.split(',').length}`
  );

  console.log(
    `[OK] シード再現性検証完了 (Seed=${seed}, 3000Tick, CSVサイズ=${csvA.length} chars 完全一致)`
  );
}

function runContinuousBiorhythmTest(): void {
  // ユーザー検証シード #1598 を含む連続バイオリズム検証
  const seed = 1598;
  const config = new WorldConfigRepository();
  const hist = new SimulationHistoryRepository();
  const engine = new SimulationEngine(config, hist, seed);

  let prevPop = engine.getState().agents.length;
  let maxSingleTickDrop = 0;
  let minYamaPop = 999;
  let minUmiPop = 999;
  let newCivTransitions = 0;

  for (let t = 0; t < 6500; t++) {
    const res = engine.step();
    if (res.newCivilizationStarted) newCivTransitions++;
    const st = engine.getState();
    const curPop = st.agents.length;
    maxSingleTickDrop = Math.max(maxSingleTickDrop, prevPop - curPop);
    prevPop = curPop;

    const yama = st.agents.filter((a) => a.species === 'highlander' && a.legendState !== 'remnant').length;
    const umi = st.agents.filter((a) => a.species === 'abyssal' && a.legendState !== 'remnant').length;
    minYamaPop = Math.min(minYamaPop, yama);
    minUmiPop = Math.min(minUmiPop, umi);
  }

  const finalSt = engine.getState();
  assert(newCivTransitions >= 1, '6500Tick内で新文明紀への自然創発遷移が発生しませんでした');
  assert(minYamaPop >= 10, `山の民がワイプまたは枯渇しています: minYamaPop=${minYamaPop}`);
  assert(minUmiPop >= 10, `海の民がワイプまたは枯渇しています: minUmiPop=${minUmiPop}`);
  assert(
    maxSingleTickDrop <= 12,
    `1Tickで不自然な一斉個体消去（ハードワイプ）が発生しています: drop=${maxSingleTickDrop}`
  );

  console.log(
    `[OK] 連続バイオリズム検証完了 (Seed=#1598, 6500Tick): 到達文明紀=第${finalSt.cycleCount}文明紀 (自然再誕生=${newCivTransitions}回), 最小山人口=${minYamaPop}, 最小海人口=${minUmiPop}, 最大1Tick減少幅=${maxSingleTickDrop}体 (ハードワイプ0回)`
  );
}

function runBranchDiversityTest(): Set<string> {
  const phaseBranchStats: Record<number, Record<string, number>> = {
    0: {},
    1: {},
    2: {},
    3: {},
    4: {},
    5: {},
  };
  let totalCivs = 0;

  for (let s = 1001; s <= 1010; s++) {
    const cfg = new WorldConfigRepository();
    const eng = new SimulationEngine(cfg, new SimulationHistoryRepository(), s);
    for (let t = 0; t < 5200; t++) {
      const r = eng.step();
      if (r.forgedLegend) {
        const bId = r.forgedLegend.forged.branchId;
        const pIdx = cfg.getAllPhases().findIndex((p) =>
          p.branches.some((b) => b.id === bId)
        );
        if (pIdx >= 0) {
          phaseBranchStats[pIdx][bId] = (phaseBranchStats[pIdx][bId] ?? 0) + 1;
        }
      }
      if (r.newCivilizationStarted) totalCivs++;
    }
  }

  const uniqueBranches = new Set<string>();
  for (const map of Object.values(phaseBranchStats)) {
    for (const k of Object.keys(map)) uniqueBranches.add(k);
  }

  console.log(`[OK] 10シード×5200Tick 分岐多様性検証完了 (新文明再創発=${totalCivs}回, 発火ユニーク分岐=${uniqueBranches.size}/15種):`);
  for (const [pIdx, map] of Object.entries(phaseBranchStats)) {
    console.log(`     PhaseIndex ${pIdx}:`, map);
  }
  return uniqueBranches;
}

function runLoreIntegrityTest(): void {
  const loreRepo = new LoreArticleRepository();
  const articles = loreRepo.getAllArticles();
  const categories = loreRepo.getCategories();
  assert(categories.length === 7, `カテゴリ数が7ではありません: ${categories.length}`);
  assert(articles.length === 33, `記事数が33ではありません: ${articles.length}`);

  const unresolvedLinks: Array<{ fromId: string; target: string }> = [];
  let totalLinks = 0;
  let aliasResolvedCount = 0;

  for (const art of articles) {
    const allText = art.sections
      .map((s) => (s.body ?? '') + '\n' + (s.list ?? []).join('\n'))
      .join('\n');
    const regex = /\[\[([^\]]+)\]\]/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(allText)) !== null) {
      totalLinks++;
      const targetTitle = m[1].split('|')[0].trim();
      const resolved = loreRepo.resolveLinkTarget(targetTitle);
      if (!resolved) {
        unresolvedLinks.push({ fromId: art.id, target: targetTitle });
      } else if (resolved.isAlias) {
        aliasResolvedCount++;
      }
    }
  }

  assert(
    unresolvedLinks.length === 0,
    `未解決のWikiリンクが残っています: ${JSON.stringify(unresolvedLinks)}`
  );
  console.log(
    `[OK] ロアWikiデータ検証完了: 7カテゴリ・33記事、全${totalLinks}件の[[Wikiリンク]]解決確認（うち親記事エイリアス解決=${aliasResolvedCount}件、未解決=0件）`
  );
}

runDeterminismTest();
runContinuousBiorhythmTest();
const diverseBranches = runBranchDiversityTest();
runMultiSeedVerification(diverseBranches);
runLegendFateVerification();
runInformationVerification();
runTerritoryVerification();
runOrganizationVerification();
runSocietyVerification();
runHistoryVerification();
runLoreIntegrityTest();
