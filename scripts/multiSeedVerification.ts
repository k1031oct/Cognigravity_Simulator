/**
 * 複数シードでの全行程進行検証＆時代分岐の発火率集計
 *
 * - 各シードで 20,000Tick 回し、時代が長期間停止（デッドロック）していないことを確認する
 * - フェーズごとの分岐発火回数を集計し、ISSUE-01/02（分岐偏り）の判断材料として表示する
 */

import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { wildBiomassIndex } from '../src/models/EcosystemGrid';
import type { FoodRegime } from '../src/engine/PopulationCarryingCapacity';

const SEEDS: readonly number[] = [1000, 1148, 1296, 1333, 1703, 2026, 4242, 7];
const TICKS_PER_SEED = 20000;
/** これを超えて時代名が変わらなければ停止とみなす（通常の最長は約1,100Tick） */
const MAX_ALLOWED_ERA_GAP = 3000;
const MIN_CYCLES = 5;

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

interface SeedResult {
  seed: number;
  cycles: number;
  maxEraGap: number;
  stalledEra: string;
}

/**
 * @param alsoSeen ほかの通しの実行（10シード×5200Tick の分岐多様性検証）で選ばれた分岐。
 *   分岐がどれも自然な歴史の中で選ばれうること（ISSUE-08）は、両方の実行を合わせて確かめる
 */
export function runMultiSeedVerification(alsoSeen: ReadonlySet<string> = new Set()): void {
  const config = new WorldConfigRepository();
  const phases = config.getAllPhases();
  const counts = phases.map((p) => new Map(p.branches.map((b) => [b.id as string, 0])));
  const phaseOfBranch = new Map<string, number>();
  phases.forEach((p, i) => p.branches.forEach((b) => phaseOfBranch.set(b.id, i)));

  const results: SeedResult[] = [];
  const cyclePeaks: number[] = [];
  const travelerCounts: number[] = [];
  const regimeTicks: Record<FoodRegime, number> = { abundance: 0, balance: 0, austerity: 0, famine: 0 };
  let minWildBiomass = 1;
  const conflictTotals: Record<string, number> = {};
  const communityTypesSeen = new Set<string>();
  let maxHumans = 0;
  const relicCounts: number[] = [];
  for (const seed of SEEDS) {
    const engine = new SimulationEngine(config, new SimulationHistoryRepository(), seed);
    let lastEra = '';
    let lastChange = 0;
    let maxEraGap = 0;
    let stalledEra = '';
    let cyclePeak = 0;
    let wasDormant = false;
    let wasAwakened = false;
    for (let t = 0; t < TICKS_PER_SEED; t++) {
      const res = engine.step();
      const st = engine.getState();
      // 文明紀の終わり（最後の観測者の死 → 原初静寂期入り）に名もなき旅人が確定する
      if (st.isDormantEra && !wasDormant) {
        travelerCounts.push(st.namelessTravelers.length);
        cyclePeaks.push(cyclePeak);
        cyclePeak = 0;
      }
      wasDormant = st.isDormantEra;
      // 静寂明け（越境の再胎動）で前の文明紀の遺物が世界へ据えられる
      const awakened = st.isDormantEra && st.awakeningLogged;
      if (awakened && !wasAwakened) relicCounts.push(st.inheritedRelics.length);
      wasAwakened = awakened;
      const humansNow = st.agents.filter((a) => a.species === 'human' && !a.isLegend).length;
      cyclePeak = Math.max(cyclePeak, humansNow);
      maxHumans = Math.max(maxHumans, humansNow);
      if (humansNow > 0) regimeTicks[st.foodRegime]++;
      if (t % 100 === 0) {
        minWildBiomass = Math.min(minWildBiomass, wildBiomassIndex(st.ecosystem));
        for (const c of st.communities) communityTypesSeen.add(c.type);
      }
      if (res.forgedLegend) {
        const bid = res.forgedLegend.forged.branchId;
        const m = counts[phaseOfBranch.get(bid) ?? -1];
        if (m) m.set(bid, (m.get(bid) ?? 0) + 1);
      }
      const gap = st.tick - lastChange;
      if (st.eraName !== lastEra) {
        lastEra = st.eraName;
        lastChange = st.tick;
      } else if (gap > maxEraGap) {
        maxEraGap = gap;
        stalledEra = st.eraName;
      }
    }
    results.push({ seed, cycles: engine.getState().cycleCount, maxEraGap, stalledEra });
    for (const [k, v] of Object.entries(engine.getState().conflictCounts)) {
      conflictTotals[k] = (conflictTotals[k] ?? 0) + v;
    }
  }

  for (const r of results) {
    assert(
      r.maxEraGap <= MAX_ALLOWED_ERA_GAP,
      `Seed=${r.seed} で時代が ${r.maxEraGap}Tick 停止しました（${r.stalledEra}）`
    );
    assert(r.cycles >= MIN_CYCLES, `Seed=${r.seed} の世界サイクルが ${r.cycles} 回しか進みません`);
  }

  // v3.5 第4節：固定上限なしで、人間人口は食料充足率 R_food により自然に収束すること
  const sortedPeaks = [...cyclePeaks].sort((x, y) => x - y);
  const medianPeak = sortedPeaks[sortedPeaks.length >> 1];
  assert(
    medianPeak >= 50 && medianPeak <= 140,
    `文明紀ごとの人間人口ピークの中央値が適正範囲（50〜140）を外れました: ${medianPeak}`
  );
  assert(maxHumans <= 220, `人間人口が食料の制御を超えて膨張しました: ${maxHumans}`);
  const fedTicks = Object.values(regimeTicks).reduce((x, y) => x + y, 0);
  // 飢饉は緊縮の配給でも食料が足りない時だけの稀な局面（v3.7 の実測で 8シード×20000Tick のうち 1シード17Tick）。
  // 塩一揆と同じく起きなくてもよいとし、食糧難（緊縮期）が起きることだけを確かめる
  assert(regimeTicks.austerity > 0, '食糧難（緊縮期）が一度も起きていません');
  assert(regimeTicks.famine / fedTicks < 0.2, `飢饉期が長すぎます（${regimeTicks.famine}/${fedTicks} Tick）`);
  // 塩一揆は飢饉が長引いた時だけ起こる（v3_5.md 4.4）ため、起きなくてもよい
  for (const [k, v] of Object.entries(conflictTotals)) {
    if (k === 'salt_riot') continue;
    assert(v > 0, `人間間抗争『${k}』が一度も起きていません`);
  }
  assert(communityTypesSeen.size >= 4, `創発した共同体の類型が少なすぎます（${communityTypesSeen.size}種）`);
  for (const p of phases) {
    const idx = phases.indexOf(p);
    for (const b of p.branches) {
      assert((counts[idx].get(b.id) ?? 0) > 0 || alsoSeen.has(b.id), `分岐 ${b.id} が一度も選ばれていません（ISSUE-08）`);
    }
  }
  assert(minWildBiomass > 0.2, `野生バイオマスが回復不能なまで枯渇しました: ${minWildBiomass.toFixed(2)}`);

  // ISSUE-05：世界の終わりには必ず1人以上の名もなき旅人がいて、遺物は次の世界へ持ち越されること
  assert(travelerCounts.length > 0 && travelerCounts.every((n) => n >= 1), '名もなき旅人のいない世界の終わりがありました');
  assert(relicCounts.some((n) => n > 0), '次の世界へ持ち越された遺物が一度もありません');

  const cycleList = results.map((r) => `${r.seed}:${r.cycles}`).join(', ');
  const worstGap = Math.max(...results.map((r) => r.maxEraGap));
  console.log(
    `[OK] 複数シード全行程検証完了 (${SEEDS.length}シード×${TICKS_PER_SEED}Tick, 最長時代停滞=${worstGap}Tick) 到達文明紀 ${cycleList}`
  );
  console.log(
    `     文明紀毎の人間人口ピーク: 最小${sortedPeaks[0]} / 中央${medianPeak} / 最大${sortedPeaks[sortedPeaks.length - 1]}（${sortedPeaks.length} 文明紀）`
  );
  const pct = (n: number): string => `${Math.round((n / fedTicks) * 100)}%`;
  console.log(
    `     食料局面（人間がいる期間）: 豊穣 ${pct(regimeTicks.abundance)} / 均衡 ${pct(regimeTicks.balance)} / 緊縮 ${pct(regimeTicks.austerity)} / 飢饉 ${pct(regimeTicks.famine)}、野生バイオマス最小 ${Math.round(minWildBiomass * 100)}%`
  );
  const avg = (xs: number[]): string => (xs.reduce((x, y) => x + y, 0) / Math.max(1, xs.length)).toFixed(1);
  console.log(
    `     名もなき旅人: 世界の終わり${travelerCounts.length}回、1回あたり平均${avg(travelerCounts)}人（${Math.min(...travelerCounts)}〜${Math.max(...travelerCounts)}人）、持ち越し遺物 平均${avg(relicCounts)}個（遺物なしの再創世 ${relicCounts.filter((n) => n === 0).length}/${relicCounts.length}回）`
  );
  console.log(
    `     人間間抗争: ${Object.entries(conflictTotals).map(([k, v]) => `${k} ${v}`).join(' / ')}、共同体の類型 ${communityTypesSeen.size}種（${[...communityTypesSeen].join(', ')}）`
  );
  console.log('     フェーズ別 分岐発火率:');
  phases.forEach((p, i) => {
    const m = counts[i];
    const total = [...m.values()].reduce((x, y) => x + y, 0);
    const parts = [...m.entries()].map(([id, n]) => {
      const pct = total > 0 ? Math.round((n / total) * 100) : 0;
      return `${id} ${n} (${pct}%)`;
    });
    console.log(`       ${p.phaseCode}: ${parts.join(' / ')}`);
  });
}
