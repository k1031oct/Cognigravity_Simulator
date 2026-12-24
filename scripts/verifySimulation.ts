/**
 * ヘッドレス動作検証：シード再現性・連続バイオリズム・複数シード実測・仕組みごとの場面検証・ロア整合性
 * （性質定義 2026-12-09 の再設計後は時代の門・分岐・周回数を要件にしない）
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import {
  SimulationHistoryRepository,
  CSV_HEADERS,
} from '../src/repositories/SimulationHistoryRepository';
import { LoreArticleRepository } from '../src/repositories/LoreArticleRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { runMultiSeedVerification } from './multiSeedVerification';
import { runInformationVerification } from './informationVerification';
import { runTerritoryVerification } from './territoryVerification';
import { runOrganizationVerification } from './organizationVerification';
import { runSocietyVerification } from './societyVerification';
import { runHistoryVerification } from './historyVerification';
import { runDecomposerVerification } from './decomposerVerification';
import { runBiomeVerification } from './biomeVerification';
import { runMedicineVerification } from './medicineVerification';
import { runLearningVerification } from './learningVerification';
import { runConceptVerification } from './conceptVerification';
import { runDesireVerification } from './desireVerification';
import { runSpeciesSocietyVerification } from './speciesSocietyVerification';
import { runSpeciesTraitsVerification } from './speciesTraitsVerification';
import { runNecessitiesVerification } from './necessitiesVerification';
import { runCarryingVerification } from './carryingVerification';
import { runVenueVerification } from './venueVerification';
import { runRelationVerification } from './relationVerification';
import { runLanguageVerification } from './languageVerification';
import { runLedgerVerification } from './ledgerVerification';
import { runPlayerVerification } from './playerVerification';
import { runOcclusionVerification } from './occlusionVerification';
import { runSightVerification } from './sightVerification';
import { runSpaceVerification } from './spaceVerification';
import { runTerrainVerification } from './terrainVerification';
import { runCaveInVerification } from './caveInVerification';
import { runSkillVerification } from './skillVerification';
import { runBirthChainVerification } from './birthChainVerification';
import { stepBeat } from './timescale/clock';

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
    stepBeat(engA);
    stepBeat(engB);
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
  let peakHumans = 0;

  for (let t = 0; t < 6500; t++) {
    const res = stepBeat(engine);
    if (res.newCivilizationStarted) newCivTransitions++;
    const st = engine.getState();
    const curPop = st.agents.length;
    peakHumans = Math.max(peakHumans, st.agents.filter((a) => a.species === 'human').length);
    maxSingleTickDrop = Math.max(maxSingleTickDrop, prevPop - curPop);
    prevPop = curPop;

    const yama = st.agents.filter((a) => a.species === 'highlander').length;
    const umi = st.agents.filter((a) => a.species === 'abyssal').length;
    minYamaPop = Math.min(minYamaPop, yama);
    minUmiPop = Math.min(minUmiPop, umi);
  }

  const finalSt = engine.getState();
  // 人間の出生はここでは要件にしない（懐胎0.75年＝65,700拍はこの実行に入らない）。出生は区間ごとの birthChainVerification で確かめる
  assert(minYamaPop >= 5, `山の民がワイプまたは枯渇しています: minYamaPop=${minYamaPop}`);
  assert(minUmiPop >= 5, `海の民がワイプまたは枯渇しています: minUmiPop=${minUmiPop}`);
  assert(
    maxSingleTickDrop <= 12,
    `1Tickで不自然な一斉個体消去（ハードワイプ）が発生しています: drop=${maxSingleTickDrop}`
  );

  console.log(
    `[OK] 連続バイオリズム検証完了 (Seed=#1598, 6500Tick): 到達文明紀=第${finalSt.cycleCount}文明紀 (新しい文明紀の始まり=${newCivTransitions}回), 人間の最大=${peakHumans}人, 最小山人口=${minYamaPop}, 最小海人口=${minUmiPop}, 最大1Tick減少幅=${maxSingleTickDrop}体 (ハードワイプ0回)`
  );
}

function runLoreIntegrityTest(): void {
  const loreRepo = new LoreArticleRepository();
  const articles = loreRepo.getAllArticles();
  const categories = loreRepo.getCategories();
  assert(categories.length === 8, `カテゴリ数が8ではありません: ${categories.length}`);
  assert(articles.length === 46, `記事数が46ではありません: ${articles.length}`);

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
    `[OK] ロアWikiデータ検証完了: 8カテゴリ・46記事、全${totalLinks}件の[[Wikiリンク]]解決確認（うち親記事エイリアス解決=${aliasResolvedCount}件、未解決=0件）`
  );
}

runDeterminismTest();
runContinuousBiorhythmTest();
runMultiSeedVerification();
runInformationVerification();
runTerritoryVerification();
runOrganizationVerification();
runSocietyVerification();
runHistoryVerification();
runDecomposerVerification();
runBiomeVerification();
runMedicineVerification();
runLearningVerification();
runConceptVerification();
runDesireVerification();
runSpeciesSocietyVerification();
runSpeciesTraitsVerification();
runNecessitiesVerification();
runCarryingVerification();
runVenueVerification();
runRelationVerification();
runLanguageVerification();
runLedgerVerification();
runPlayerVerification();
runSpaceVerification();
runTerrainVerification();
runOcclusionVerification();
runCaveInVerification();
runSkillVerification();
runSightVerification();
// 出生の鎖（形成→拠点→懐胎→出生）。止まっている区間があれば失敗にする
runBirthChainVerification();
runLoreIntegrityTest();
