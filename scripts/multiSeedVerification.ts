/**
 * 複数シードでの長時間進行の実測（性質定義 2026-12-09 による再設計後）
 *
 * 時代の門・分岐・周回は撤去したため、周回数や分岐の発火は要件にしない（ユーザー決定 2026-12-09：
 * 人間が自然に絶えない文明紀＝世界が一周しないことも許す。検証は周回数を必須にせず実測を報告する）。
 * ここで確かめるのは壊れていないことだけで、ほかは実測として表示する：
 * - 各シードで数値が壊れない（NaN・無限大がない）、人間が際限なく膨張しない
 * - 海・山の民が絶えない、各シードで山の民の誕生と混血から人間が生まれる
 * - 世界の終わり（人間が絶えたとき）があれば、そのたびに1人以上の名もなき旅人がいる
 * - 年代記に語られ続ける項目が一度は記される
 */

import { lifeBeats } from '../src/data/timeScale';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { wildBiomassIndex } from '../src/models/EcosystemGrid';
import type { WorldAgent } from '../src/models/WorldAgent';
import type { SimulationWorldState } from '../src/models/WorldState';
import { APEX_MIN_HUMANS } from '../src/engine/ThreatSystem';
import { THREAT_DEFINITIONS, type ThreatKind } from '../src/data/threats';
import { COUNTER_LABEL } from '../src/engine/LearningCountermeasures';
import { CURE_EPOCH_TICKS } from '../src/engine/LearningCycle';
import type { CountermeasureId } from '../src/models/LearningTypes';
import { collectSpecies, createSpeciesAgg, printSpecies, sampleSpecies } from './speciesSocietyReport';
import { collectTraits, createTraitsAgg, printTraits, sampleTraits } from './speciesTraitsReport';
import { collectSpace, createSpaceAgg, printSpace, sampleSpace } from './spaceReport';
import { collectTerrain, createTerrainAgg, printTerrain } from './terrainReport';
import { collectLoad, createLoadAgg, printLoad } from './loadReport';
import { collectFatigue, createFatigueAgg, printFatigue, sampleFatigue } from './fatigueReport';
import { collectCaves, createCaveAgg, printCaves, sampleCaves } from './caveReport';
import { collectDens, createDenAgg, printDens, sampleDens } from './denReport';
import { collectHarvest, createHarvestAgg, printHarvest } from './harvestReport';
import { collectRender3d, createRender3dAgg, printRender3d, sampleRender3d } from './render3dReport';
import { collectThreatSociety, createThreatSocietyAgg, printThreatSociety, sampleThreatSociety } from './threatSocietyReport';
import { collectOcclusion, createOcclusionAgg, printOcclusion } from './occlusionReport';
import { collectSight, createSightAgg, printSight } from './sightReport';
import { collectCauses, createCauseAgg, printClothingCauses, printInterpreterCauses, trackCauses } from './causeReport';
import { collectSkills, createSkillAgg, printSkills } from './skillReport';
import { collectTradeCauses, createTradeCauseAgg, printTradeCauses, sampleTradeCauses } from './tradeCauseReport';
import { collectNecessity, createNecessityAgg, printNecessity } from './necessitiesReport';
import { collectCommerce, createCommerceAgg, printCommerce } from './commerceReport';
import { collectRelations, createRelationAgg, printRelations } from './relationReport';
import { collectLanguages, createLanguageAgg, printLanguages, sampleLanguages } from './languageReport';
import { collectLedger, createLedgerAgg, printLedger, sampleLedger } from './ledgerReport';
import { collectDesireIntellect, createDesireIntellectAgg, printDesireIntellect, sampleDesireIntellect } from './desireIntellectReport';
import { stepBeat } from './timescale/clock';

/** 4446 は介入検証で第2文明紀の点火を見るシード（バイオーム仕様 9節） */
const SEEDS: readonly number[] = [1000, 1148, 1296, 1333, 1703, 2026, 4242, 7, 4446];
const TICKS_PER_SEED = 8000;
/** 人間の数の健全さの上限（際限ない膨張の検出） */
/** 際限のない膨張の目安（統一規模の住人の想定 約1,000人の1.5倍） */
const MAX_HUMANS = 1500;
const MIN_NATIVES = 5;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const finite = (a: WorldAgent): boolean =>
  a.w.every(Number.isFinite) && Number.isFinite(a.satiety) && Number.isFinite(a.wealth) && Number.isFinite(a.grievance) && Number.isFinite(a.zeal) && Number.isFinite(a.x) && Number.isFinite(a.y);

interface SeedResult {
  seed: number;
  cycles: number;
  firstHumanTick: number;
  maxHumans: number;
  endings: number;
  minHumans: number;
  endHumans: number;
}

/** onSeedEnd・onStep: 各シードの終了時・1Tickごとの状態を外から見るための口（一致の確認と目視用の書き出し。世界には触らない） */
export function runMultiSeedVerification(
  seeds: readonly number[] = SEEDS,
  ticks = TICKS_PER_SEED,
  strict = true,
  onSeedEnd?: (seed: number, state: SimulationWorldState) => void,
  onStep?: (seed: number, state: SimulationWorldState) => void
): void {
  const config = new WorldConfigRepository();
  const results: SeedResult[] = [];
  const cyclePeaks: number[] = [];
  const travelerCounts: number[] = [];
  let minWildBiomass = 1;
  let minNatives = Infinity;
  const conflictTotals: Record<string, number> = {};
  const purposesSeen = new Set<string>();
  const labelsSeen = new Set<string>();
  let humanTicks = 0;
  let starvingTicks = 0;
  let satietySum = 0;
  const chronicle = { told: 0, forgotten: 0, person: 0, object: 0 };
  const belief = { risen: 0, inherited: 0, collapsed: 0, faded: 0, done: 0, failed: 0, converts: 0 };
  const society = { posted: 0, done: 0, failed: 0, bazaars: 0, festivals: 0, built: 0, collapsed: 0, boards: 0 };
  let objects = 0;
  let rediffs = 0;
  const threats = { appeared: 0, slain: 0, deaths: 0, stolen: 0, promotions: 0 };
  const threatKinds: Partial<Record<ThreatKind, { appeared: number; slain: number; humanDeaths: number }>> = {};
  const apexSeen: { seed: number; cycle: number; humans: number; label: string }[] = [];
  let secondEraTick4446 = -1;
  const conceptAgg = { clusters: 0, tried: 0, named: 0, abandoned: 0, copies: 0, mutants: 0, told: 0, viewsDirect: 0, viewsHearsay: 0, established: 0, alive: 0 };
  const namedSeen = new Map<string, number>();
  let famousHolders = 0;
  let famousLabel = '';
  let rumorHolders = 0;
  const learn = { generated: 0, matchHits: 0, crossHits: 0, executed: 0, unexecutable: 0, shortOk: 0, longOk: 0, longNg: 0, mismatches: 0, windowExtensions: 0, maxWindow: 0, propagated: 0, adopted: 0, adoptedByAuthority: 0, verdictsMade: 0, verdictsDelivered: 0, verdictsDeliveredBad: 0, verdictsRelayed: 0, selfSettled: 0, lostReadAsCured: 0, overturned: 0, apprenticeships: 0, commitments: 0, unresolved: 0, prayerSuccesses: 0 };
  const counters: Record<string, { executed: number; ok: number }> = {};
  const epochs: { treated: number; cured: number }[] = [];
  const intellectSamples: number[] = [];
  let maxIntellect = 0;
  const di = createDesireIntellectAgg();
  const sa = createSpeciesAgg();
  const ta = createTraitsAgg();
  const na = createNecessityAgg();
  const cz = createCauseAgg();
  const sp = createSpaceAgg();
  const te = createTerrainAgg();
  const lo = createLoadAgg();
  const fa = createFatigueAgg();
  const cv = createCaveAgg();
  const dn = createDenAgg();
  const tsoc = createThreatSocietyAgg();
  const hv = createHarvestAgg();
  const r3 = createRender3dAgg();
  const oc = createOcclusionAgg();
  const si = createSightAgg();
  const sk = createSkillAgg();
  const tc = createTradeCauseAgg();
  const ca = createCommerceAgg();
  const ra = createRelationAgg();
  const la = createLanguageAgg();
  const lg = createLedgerAgg();
  const med = { treated: 0, cured: 0, failed: 0, noSupply: 0, untreated: 0, bySeverity: [0, 0, 0, 0], causes: {} as Record<string, number>, bw: [0, 0, 0, 0], bwo: [0, 0, 0, 0], nw: [0, 0], nwo: [0, 0] };

  for (const seed of seeds) {
    const engine = new SimulationEngine(config, new SimulationHistoryRepository(), seed);
    let firstHumanTick = -1;
    let maxHumans = 0;
    let cyclePeak = 0;
    let wasDormant = engine.getState().isDormantEra;
    let endings = 0;
    let minHumansAfter = Infinity;
    for (let t = 0; t < ticks; t++) {
      stepBeat(engine);
      const st = engine.getState();
      onStep?.(seed, st);
      sampleFatigue(fa, st, t);
      sampleCaves(cv, st);
      sampleDens(dn, st);
      sampleThreatSociety(tsoc, st);
      sampleRender3d(r3, st);
      trackCauses(cz, st, seed);
      if (st.isDormantEra && !wasDormant) {
        endings++;
        travelerCounts.push(st.namelessTravelers.length);
        cyclePeaks.push(cyclePeak);
        cyclePeak = 0;
      }
      wasDormant = st.isDormantEra;
      if (seed === 4446 && secondEraTick4446 < 0 && st.cycleCount >= 2 && !st.isDormantEra) secondEraTick4446 = st.tick;
      let humans = 0;
      let natives = { highlander: 0, abyssal: 0 };
      for (const a of st.agents) {
        if (a.species === 'human') {
          humans++;
          satietySum += a.satiety;
          if (a.satiety < 15) starvingTicks++;
        } else if (a.species === 'highlander' || a.species === 'abyssal') natives[a.species]++;
      }
      humanTicks += humans;
      if (humans > 0 && firstHumanTick < 0) firstHumanTick = st.tick;
      cyclePeak = Math.max(cyclePeak, humans);
      maxHumans = Math.max(maxHumans, humans);
      if (firstHumanTick >= 0 && st.tick >= firstHumanTick + lifeBeats(400)) minHumansAfter = Math.min(minHumansAfter, humans);
      minNatives = Math.min(minNatives, natives.highlander, natives.abyssal);
      if (t % 500 === 0) {
        sampleDesireIntellect(di, st);
        sampleLanguages(la, st, seed);
        sampleSpace(sp, st);
        sampleTradeCauses(tc, st);
        sampleLedger(lg, st);
        sampleSpecies(sa, st);
        sampleTraits(ta, st);
        const holders = new Map<number, number>();
        let negative = 0;
        for (const a of st.agents) {
          if (a.species !== 'human') continue;
          intellectSamples.push(a.effectiveIntellect);
          maxIntellect = Math.max(maxIntellect, a.intellect);
          for (const [cid, v] of a.learning?.conceptViews ?? []) {
            if (v.value > 0) holders.set(cid, (holders.get(cid) ?? 0) + 1);
            else negative++;
          }
        }
        rumorHolders = Math.max(rumorHolders, negative);
        for (const [cid, n] of holders) {
          if (n <= famousHolders) continue;
          famousHolders = n;
          const c = st.learning.concepts.find((x) => x.id === cid);
          famousLabel = `${seed} ${c?.name ?? `名前のない試み(${c?.primitives.join('×')})`}`;
        }
      }
      if (t % 100 === 0) {
        minWildBiomass = Math.min(minWildBiomass, wildBiomassIndex(st.ecosystem));
        for (const c of st.communities) {
          purposesSeen.add(c.purpose);
          labelsSeen.add(c.type);
        }
        const broken = st.agents.find((a) => !finite(a));
        assert(!broken, `Seed=${seed} tick ${st.tick} で数値が壊れた個体がいます（#${broken?.id}）`);
      }
    }
    const st = engine.getState();
    onSeedEnd?.(seed, st);
    if (cyclePeak > 0) cyclePeaks.push(cyclePeak);
    results.push({ seed, cycles: st.cycleCount, firstHumanTick, maxHumans, endings, minHumans: Number.isFinite(minHumansAfter) ? minHumansAfter : 0, endHumans: st.agents.filter((a) => a.species === 'human').length });
    for (const [k, v] of Object.entries(st.conflictCounts)) conflictTotals[k] = (conflictTotals[k] ?? 0) + v;
    for (const e of [...st.archivedChronicles, ...st.chronicleEntries]) {
      chronicle[e.status]++;
      chronicle[e.subjectKind]++;
    }
    const b = st.beliefStats;
    belief.risen += b.risen;
    belief.inherited += b.inherited;
    belief.collapsed += b.collapsed;
    belief.faded += b.faded;
    belief.done += b.missionsDone;
    belief.failed += b.missionsFailed;
    belief.converts += b.converts;
    const q = st.societyStats;
    society.posted += q.questsPosted;
    society.done += q.questsDone;
    society.failed += q.questsFailed;
    society.bazaars += q.bazaars;
    society.festivals += q.festivals;
    society.built += st.socialStats.buildingsBuilt;
    society.collapsed += st.socialStats.buildingsCollapsed;
    society.boards += st.socialStats.boardsOpened;
    objects += st.worldObjects.length;
    rediffs += st.rediffCount;
    const ts = st.threatStats;
    threats.appeared += ts.appeared;
    threats.slain += ts.slain;
    threats.deaths += ts.humanDeaths;
    threats.stolen += ts.foodStolen;
    threats.promotions += st.wild.promotions;
    for (const [k, v] of Object.entries(ts.byKind) as [ThreatKind, { appeared: number; slain: number; humanDeaths: number }][]) {
      const t = (threatKinds[k] ??= { appeared: 0, slain: 0, humanDeaths: 0 });
      t.appeared += v.appeared;
      t.slain += v.slain;
      t.humanDeaths += v.humanDeaths;
    }
    const ls = st.learning.stats;
    conceptAgg.clusters += ls.clustersDetected;
    conceptAgg.tried += ls.conceptsTried;
    conceptAgg.named += ls.conceptsNamed;
    conceptAgg.abandoned += ls.conceptsAbandoned;
    conceptAgg.copies += ls.conceptCopies;
    conceptAgg.mutants += ls.conceptMutants;
    conceptAgg.told += ls.conceptTold;
    conceptAgg.viewsDirect += ls.viewsDirect;
    conceptAgg.viewsHearsay += ls.viewsHearsay;
    conceptAgg.established += st.learning.instances.filter((i) => i.status === 'established').length;
    conceptAgg.alive += st.learning.instances.filter((i) => i.status !== 'abandoned').length;
    for (const c of st.learning.concepts) if (c.named && c.name) namedSeen.set(c.name, (namedSeen.get(c.name) ?? 0) + 1);
    for (const k of Object.keys(learn) as (keyof typeof learn)[]) learn[k] = k === 'maxWindow' ? Math.max(learn[k], ls[k]) : learn[k] + ls[k];
    for (const [k, v] of Object.entries(ls.byCounter)) {
      const c = (counters[k] ??= { executed: 0, ok: 0 });
      c.executed += v.executed;
      c.ok += v.ok;
    }
    ls.cureByEpoch.forEach((e, i) => {
      if (!e) return;
      const x = (epochs[i] ??= { treated: 0, cured: 0 });
      x.treated += e.treated;
      x.cured += e.cured;
    });
    const m = st.medicalStats;
    med.treated += m.treated;
    med.cured += m.cured;
    med.failed += m.failed;
    med.noSupply += m.failedNoSupply;
    med.untreated += m.untreated;
    m.curedBySeverity.forEach((v, i) => (med.bySeverity[i] += v));
    for (const [k, v] of Object.entries(m.deathsByCause)) med.causes[k] = (med.causes[k] ?? 0) + v;
    const addBirth = (to: number[], g: typeof m.birthsWithHealer): void => {
      to[0] += g.births;
      to[1] += g.hard;
      to[2] += g.motherDeaths;
      to[3] += g.childDeaths;
    };
    addBirth(med.bw, m.birthsWithHealer);
    addBirth(med.bwo, m.birthsWithoutHealer);
    med.nw[0] += m.newbornsWithHealer.checked;
    med.nw[1] += m.newbornsWithHealer.deaths;
    med.nwo[0] += m.newbornsWithoutHealer.checked;
    med.nwo[1] += m.newbornsWithoutHealer.deaths;
    collectDesireIntellect(di, st);
    collectSpecies(sa, st);
    collectTraits(ta, st);
    collectNecessity(na, st);
    collectCauses(cz, st);
    collectSpace(sp, st);
    collectTerrain(te, st);
    collectLoad(lo, st, seed);
    collectFatigue(fa, st, seed);
    collectCaves(cv, st, seed);
    collectDens(dn, st, seed);
    collectThreatSociety(tsoc, st, seed);
    collectHarvest(hv, st, seed);
    collectRender3d(r3, st, seed);
    collectOcclusion(oc, st, seed, maxHumans);
    collectSight(si, st);
    collectSkills(sk, st);
    collectTradeCauses(tc, st);
    collectCommerce(ca, st);
    collectRelations(ra, st);
    collectLanguages(la, st);
    collectLedger(lg, st);
    for (const x of st.wild.apexAppearances) apexSeen.push({ seed, cycle: x.cycle, humans: x.humans, label: THREAT_DEFINITIONS[x.kind].label });
  }

  if (strict) {
    for (const r of results) {
      assert(r.firstHumanTick >= 0, `Seed=${r.seed} で人間が一度も生まれませんでした（山の民の誕生と混血が働いていません）`);
      assert(r.maxHumans <= MAX_HUMANS, `Seed=${r.seed} で人間が際限なく膨張しました: ${r.maxHumans}`);
    }
    assert(minNatives >= MIN_NATIVES, `海・山の民が枯渇しました: 最小 ${minNatives}`);
    assert(travelerCounts.every((n) => n >= 1), '名もなき旅人のいない世界の終わりがありました');
    assert(chronicle.told > 0, '年代記に語られ続ける項目が一度も記されません');
    // 3種族の社会形成：海・山の民にも失敗と改善のサイクルが回っている（結晶化するかどうかは結果として報告するだけ）
    assert(sa.totals.learnGenerated.abyssal > 0 && sa.totals.learnGenerated.highlander > 0, '海・山の民が仮説を一度も立てていません');
    // 特異点獣は繁栄した文明紀にだけ現れる（人間が APEX_MIN_HUMANS 人に満たない低迷期の紀には来ない）
    assert(apexSeen.every((x) => x.humans >= APEX_MIN_HUMANS), `低迷期の紀に特異点獣が現れました: ${JSON.stringify(apexSeen)}`);
  }

  const sortedPeaks = [...cyclePeaks].sort((x, y) => x - y);
  const avg = (xs: number[]): string => (xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length)).toFixed(1);
  console.log(
    `[OK] 複数シード長時間実測 (${seeds.length}シード×${ticks}Tick) 到達文明紀 ${results.map((r) => `${r.seed}:${r.cycles}`).join(', ')}`
  );
  console.log(
    `     人間の数（立ち上がり10生活日後の最小/最大/終了時）: ${results.map((r) => `${r.seed}: ${r.minHumans}/${r.maxHumans}/${r.endHumans}`).join('、')}`
  );
  const spread = (label: string, xs: number[]): string =>
    `${label} 平均 ${avg(xs)}・最小 ${Math.min(...xs)}・最大 ${Math.max(...xs)}（シード差 ${Math.max(...xs) - Math.min(...xs)}）`;
  console.log(`     人口（人間）シードごと：${results.map((r) => `${r.seed} 最大${r.maxHumans}・終了時${r.endHumans}`).join('／')}。${spread('最大は', results.map((r) => r.maxHumans))}、${spread('終了時は', results.map((r) => r.endHumans))}`);
  console.log(
    `     最初の人間の誕生 Tick ${results.map((r) => r.firstHumanTick).join(' / ')}、世界の終わり 計${results.reduce((x, r) => x + r.endings, 0)}回、人間の最大 ${Math.max(...results.map((r) => r.maxHumans))}人`
  );
  console.log(
    `     文明紀毎の人間ピーク: 最小${sortedPeaks[0] ?? '-'} / 中央${sortedPeaks[sortedPeaks.length >> 1] ?? '-'} / 最大${sortedPeaks[sortedPeaks.length - 1] ?? '-'}（${sortedPeaks.length} 文明紀）、海・山の民の最小 ${minNatives}、野生バイオマス最小 ${Math.round(minWildBiomass * 100)}%`
  );
  console.log(
    `     満腹度: 人間1人あたり平均 ${(satietySum / Math.max(1, humanTicks)).toFixed(1)}、飢え（15未満）の割合 ${Math.round((starvingTicks / Math.max(1, humanTicks)) * 100)}%`
  );
  console.log(
    `     名もなき旅人: 世界の終わり${travelerCounts.length}回、1回あたり平均${avg(travelerCounts)}人`
  );
  console.log(
    `     年代記: 語られている ${chronicle.told} / 忘れられた ${chronicle.forgotten}（人 ${chronicle.person}・物 ${chronicle.object}）、世界に残る物 ${objects}、再分化 ${rediffs}人`
  );
  console.log(
    `     信念の特異点: 成立 ${belief.risen}（継承 ${belief.inherited}・崩壊 ${belief.collapsed}・消滅 ${belief.faded}）、信念型ミッション 成功${belief.done}・失敗${belief.failed}、改宗 ${belief.converts}人`
  );
  console.log(
    `     依頼 ${society.posted}件（達成${society.done}・期限切れ${society.failed}）、掲示板 ${society.boards}、市 ${society.bazaars}・祭り ${society.festivals}、建築 ${society.built}（倒壊 ${society.collapsed}）`
  );
  console.log(
    `     人間間抗争: ${Object.entries(conflictTotals).map(([k, v]) => `${k} ${v}`).join(' / ')}`
  );
  const runs = seeds.length;
  console.log(
    `     自然の脅威（A帯）: 出現 1ラン平均${(threats.appeared / runs).toFixed(1)}体、仕留めた ${threats.slain}体、脅威による人間の死 ${threats.deaths}人（1ラン平均${(threats.deaths / runs).toFixed(2)}人）、カニの盗難 1ラン平均${(threats.stolen / runs).toFixed(1)}`
  );
  console.log(
    `       種類別（出現/仕留め/死者）: ${Object.entries(threatKinds).map(([k, v]) => `${THREAT_DEFINITIONS[k as ThreatKind].label} ${v.appeared}/${v.slain}/${v.humanDeaths}`).join('・')}`
  );
  console.log(
    `       特異点獣: 昇格 ${threats.promotions}体、人里への出現 ${apexSeen.length}回（${apexSeen.map((x) => `${x.seed} 第${x.cycle}紀 ${x.label} 人間${x.humans}人`).join('、') || 'なし'}）。シード4446 の第2文明紀の点火 Tick ${secondEraTick4446}`
  );
  const CAUSE: Record<string, string> = { wound: '傷', poison: '毒', childbirth: '出産', newborn: '新生児', age: '天寿', other: 'その他（飢え・消耗）' };
  const pct = (a: number, b: number): string => `${b > 0 ? ((a / b) * 100).toFixed(2) : '-'}%`;
  console.log(
    `     医療: 治療 ${med.treated}回（治った${med.cured}・届かず${med.failed - med.noSupply}・物資なし${med.noSupply}）、治せる人がいない ${med.untreated}回、治せた重さ 0.25:${med.bySeverity[1]}・0.5:${med.bySeverity[2]}・0.75:${med.bySeverity[3]}`
  );
  console.log(
    `       お産 医療職あり ${med.bw[0]}件（難産${pct(med.bw[1], med.bw[0])}・母の死${pct(med.bw[2], med.bw[0])}・子の死${pct(med.bw[3], med.bw[0])}）／なし ${med.bwo[0]}件（難産${pct(med.bwo[1], med.bwo[0])}・母の死${pct(med.bwo[2], med.bwo[0])}・子の死${pct(med.bwo[3], med.bwo[0])}）、` +
      `新生児の脆弱期の死 医療職あり ${pct(med.nw[1], med.nw[0])}（${med.nw[0]}人）／なし ${pct(med.nwo[1], med.nwo[0])}（${med.nwo[0]}人）`
  );
  console.log(
    `       人間の死因: ${Object.entries(med.causes).map(([k, v]) => `${CAUSE[k] ?? k} ${v}`).join('・')}`
  );
  const L = learn;
  intellectSamples.sort((x, y) => x - y);
  const q = (p: number): string => (intellectSamples[Math.floor((intellectSamples.length - 1) * p)] ?? 0).toFixed(2);
  console.log(
    `     失敗と改善のサイクル: 仮説の生成 ${L.generated}・照合ヒット ${L.matchHits}（表層の違う転用 ${L.crossHits}）・実行 ${L.executed}（実行できず ${L.unexecutable}）・` +
      `成功 ${L.longOk}／失敗 ${L.longNg}（短期の改善 ${L.shortOk}）・伝播 ${L.propagated}・採用 ${L.adopted}（照合なしの鵜呑み ${L.adoptedByAuthority}）、思いつく候補が尽きた ${L.unresolved}`
  );
  console.log(
    `       短期成功・長期失敗の食い違い ${L.mismatches}（窓の延長 ${L.windowExtensions}、最長の窓 ${L.maxWindow}tick）、利用者評価 作成 ${L.verdictsMade}・届いた ${L.verdictsDelivered}（悪い評価 ${L.verdictsDeliveredBad}・人づて ${L.verdictsRelayed}）・覆った ${L.overturned}、` +
      `自己評価のまま確定 ${L.selfSettled}（患者を見失い治ったと読む ${L.lostReadAsCured}）、祈りが成功に数えられた ${L.prayerSuccesses}`
  );
  console.log(
    `       対策別（実行/成功）: ${Object.entries(counters).map(([k, v]) => `${COUNTER_LABEL[k as CountermeasureId] ?? k} ${v.executed}/${v.ok}`).join('・')}、教わる ${L.apprenticeships}・医療の道に留まる/入る ${L.commitments}`
  );
  console.log(
    `       知性（実効、500tickごとの標本）: 中央 ${q(0.5)}・90% ${q(0.9)}・最大 ${q(1)}（保存値の最大 ${maxIntellect.toFixed(2)}）、治療の成功率の推移（${CURE_EPOCH_TICKS}tickごと）: ${epochs.map((e) => (e && e.treated > 0 ? `${Math.round((e.cured / e.treated) * 100)}%(${e.treated})` : '-')).join(' → ')}`
  );
  const C = conceptAgg;
  console.log(
    `     概念の創発: 解消されない失敗のクラスタの検知 ${C.clusters}・試み ${C.tried}（写し ${C.copies}・変異 ${C.mutants}）・名前が付いた ${C.named}・廃れた ${C.abandoned}、終了時に残る実体 ${C.alive}（定着 ${C.established}）、` +
      `名前の付いた概念 ${[...namedSeen].map(([k, v]) => `${k}×${v}`).join('・') || 'なし'}`
  );
  console.log(
    `       個人別評価: 直接 ${C.viewsDirect}・伝聞 ${C.viewsHearsay}（評価が語られた ${C.told}回）、良い評価を持つ人がいちばん多かった概念 ${famousLabel || '-'}（${famousHolders}人）、悪い評価（風評）を持つ人の最大 ${rumorHolders}人`
  );
  printDesireIntellect(di);
  printSpecies(sa);
  printTraits(ta);
  printNecessity(na);
  printClothingCauses(cz);
  printSpace(sp);
  printTerrain(te);
  printLoad(lo);
  printFatigue(fa);
  printCaves(cv);
  printDens(dn);
  printThreatSociety(tsoc);
  printHarvest(hv);
  printRender3d(r3);
  printOcclusion(oc);
  printSight(si);
  printTradeCauses(tc);
  printSkills(sk);
  printCommerce(ca);
  printRelations(ra);
  printLanguages(la);
  printInterpreterCauses(cz);
  printLedger(lg, seeds.length);
  console.log(
    `     共同体の目的 ${purposesSeen.size}種（${[...purposesSeen].join(', ')}）、事後ラベル ${labelsSeen.size}種`
  );
}
