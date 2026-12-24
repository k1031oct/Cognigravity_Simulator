/**
 * 遺物（住まいに残った物）の発見（Inheritance.processEstates）で、持ち帰れるのは、本人が遺物の場所から AT_VENUE_M（60m）以内にいる時だけにしたことの構造確認。
 * 実走の事例ではなく、状態を強制して processEstates を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/estateAtStructureCheck.ts
 * シード1000の Tick5 の状態の山の民3人を借り、位置を強制し、state.agents を一時的にその3人だけにして（空間索引 agentGrid も一時的に外して）、
 * 遺物1件（塩貨5・fish 3・materials 2）を state.estates に置き、state.tick を ESTATE_SCAN_TICKS の倍数にして processEstates を1回呼ぶ。終わりに全て戻す。
 * 1回の呼び出しには劣化が1 Tick 分含まれる（食料 fish と materials が少し減る。estate:劣化 の欄）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processEstates, estateTotals } from '../../src/engine/Inheritance';
import { createInitialWarehouse } from '../../src/models/EcosystemGrid';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const pool = state.agents.filter((x) => x.species === 'highlander');
if (pool.length < 3) throw new Error(`山の民が3人未満（${pool.length}人。未検証）`);
const trio = [...pool].sort((p, q) => p.id - q.id).slice(0, 3);
const [f1] = trio;
const ox = f1.x, oy = f1.y; // 遺物の場所＝f1 の元の位置（全場面で同じ）
const allAgents = state.agents, estates0 = state.estates, grid0 = state.agentGrid, tick0 = state.tick;
const save = trio.map((x) => ({ x, px: x.x, py: x.y, w: x.wealth, food: { ...x.larder.food }, mat: x.larder.materials }));
const K = 'estateAt:';
const names = [
  '見回しに届いた遺物の延べ', 'deedSee 以内に社会の一員がいた延べ', 'deedSee 以内に誰もいなかった延べ', 'deedSee 以内にいたが AT_VENUE_M 以内に誰もいなかった延べ（見えただけ）',
  'AT_VENUE_M 以内に在場する人がいた延べ', '持ち帰れた件数', '持ち帰れた塩貨', '持ち帰れた蓄え', '見えただけで塩貨・蓄え・遺物が動いた件数', '中身が尽きて消えた件数',
].map((n) => K + n);
const out: string[] = [];
const scenario = (label: string, offs: [number | null, number | null, number | null]) => {
  trio.forEach((x, i) => {
    const o = offs[i];
    x.x = ox + (o ?? 0) / sizeM; // null（不在）は下で state.agents から外す
    x.y = oy;
    x.energy = Math.max(x.energy, 50);
  });
  const l = createInitialWarehouse();
  for (const k of Object.keys(l.food)) (l.food as any)[k] = 0;
  for (const [k, v] of Object.entries(l)) if (typeof v === 'number') (l as any)[k] = 0;
  l.food.fish = 3; l.materials = 2;
  state.estates = [{ ownerId: -1, x: ox, y: oy, since: 0, coin: 5, larder: l }];
  state.agents = trio.filter((_, i) => offs[i] !== null) as any;
  state.agentGrid = null as any;
  state.tick = 5;
  const w0 = trio.map((x) => x.wealth), fish0 = trio.map((x) => x.larder.food.fish), mat0 = trio.map((x) => x.larder.materials);
  const m0 = names.map(causal);
  processEstates(state);
  const m1 = names.map(causal);
  const left = estateTotals(state);
  state.agents = allAgents;
  const d = (v: number) => +v.toFixed(3);
  out.push(
    `${label}（遺物の場所からの距離[m]: f1=${offs[0] ?? '不在'}・f2=${offs[1] ?? '不在'}・f3=${offs[2] ?? '不在'}。deedSee=${(150)}m、AT_VENUE_M=60m）:\n` +
    `  遺物に残った ${left.count}件（塩貨${d(left.coin)}・食料${d(left.food ?? 0)}・materials${d(left.materials ?? 0)}） ／ 手元に移った: ${trio.map((x, i) => `f${i + 1}[塩貨+${d(x.wealth - w0[i])} fish+${d(x.larder.food.fish - fish0[i])} materials+${d(x.larder.materials - mat0[i])}]`).join(' ')}\n` +
    `  計測 ${names.map((n, i) => (m1[i] - m0[i] ? `${n.slice(K.length)}+${d(m1[i] - m0[i])}` : '')).filter(Boolean).join('、')}`
  );
};
scenario('f1 が59m（在場）：既存どおり持ち帰れる', [59, null, null]);
scenario('f1 が61m（見えただけ）：何も動かず遺物が残る', [61, null, null]);
scenario('f1 が140m（deedSee の内・60m の外）：何も動かず遺物が残る', [140, null, null]);
scenario('f1 が300m（deedSee の外）：何も動かず遺物が残る', [300, null, null]);
scenario('在場者が複数（f1=50m・f2=20m・f3=55m）：最も近い f2 へ', [50, 20, 55]);
scenario('同距離（f1=30m・f2=30m）：id の小さい f1 へ（既存の選び方）', [30, 30, null]);
scenario('見えただけの人（f1=100m）と在場する人（f2=59m）：在場する f2 へ', [100, 59, null]);
scenario('見えただけの人が複数・在場者なし（f1=100m・f2=140m・f3=300m）：何も動かず遺物が残る', [100, 140, 300]);
save.forEach((v) => { v.x.x = v.px; v.x.y = v.py; v.x.wealth = v.w; Object.assign(v.x.larder.food, v.food); v.x.larder.materials = v.mat; });
state.agents = allAgents; state.estates = estates0; state.agentGrid = grid0; state.tick = tick0;
console.log(out.join('\n'));
