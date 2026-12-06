/**
 * ヘッドレス動作検証＆シード完全再現性・ロア整合性検査スクリプト
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository, CSV_HEADERS } from '../src/repositories/SimulationHistoryRepository';
import { LoreArticleRepository } from '../src/repositories/LoreArticleRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { runMultiSeedVerification } from './multiSeedVerification';
import { runLegendFateVerification } from './legendFateVerification';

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
  assert(CSV_HEADERS.length === 23, `CSV列数が23ではありません: ${CSV_HEADERS.length}`);

  console.log(
    `[OK] シード再現性検証完了 (Seed=${seed}, 3000Tick, CSVサイズ=${csvA.length} chars 完全一致)`
  );
}

function runLongEnduranceTest(): void {
  const seed = 2026;
  const config = new WorldConfigRepository();
  const hist = new SimulationHistoryRepository();
  const engine = new SimulationEngine(config, hist, seed);

  const branchCounts = new Map<string, number>();
  let maxPopObserved = 0;
  let maxHumanObserved = 0;
  let completedCycles = 0;

  for (let t = 0; t < 20000; t++) {
    const res = engine.step();
    if (res.forgedLegend) {
      const bid = res.forgedLegend.forged.branchId;
      branchCounts.set(bid, (branchCounts.get(bid) ?? 0) + 1);
    }
    if (res.cycleResetOccurred) {
      completedCycles++;
    }
    const st = engine.getState();
    maxPopObserved = Math.max(maxPopObserved, st.agents.length);
    maxHumanObserved = Math.max(maxHumanObserved, st.maxHumanPop);
  }

  const finalState = engine.getState();
  assert(completedCycles >= 1, '20,000Tick内で世界ループ（第IX期完結→再創世）が発生しませんでした');
  assert(maxHumanObserved <= 150, `人間人口上限(150)を超過しました: ${maxHumanObserved}`);

  console.log(
    `[OK] 20,000Tick 長期連続検証完了: サイクル完了=${completedCycles}回 (現在Cycle=${finalState.cycleCount}), 最大総人口=${maxPopObserved}, 最大人間人口=${maxHumanObserved}, 不死消滅=${finalState.dissolvedCount}体`
  );
  console.log(
    `     発火分岐集計:`,
    Object.fromEntries(branchCounts.entries())
  );
}

function runLoreIntegrityTest(): void {
  const loreRepo = new LoreArticleRepository();
  const articles = loreRepo.getAllArticles();
  const categories = loreRepo.getCategories();
  assert(categories.length === 7, `カテゴリ数が7ではありません: ${categories.length}`);
  assert(articles.length === 29, `記事数が29ではありません: ${articles.length}`);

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
    `[OK] ロアWikiデータ検証完了: 7カテゴリ・29記事、全${totalLinks}件の[[Wikiリンク]]解決確認（うち親記事エイリアス解決=${aliasResolvedCount}件、未解決=0件）`
  );
}

runDeterminismTest();
runLongEnduranceTest();
runMultiSeedVerification();
runLegendFateVerification();
runLoreIntegrityTest();
