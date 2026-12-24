/**
 * 山の民の鉱物を吸う経路（NativeMetabolism.suckMineral）の構造確認。実走ではなく、状態を強制して suckMineral を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/mineralStructureCheck.ts
 * 山の民1人（いなければ海の民1人の species を一時的に highlander にする）を、異なるxに置き、帯1の行の各パッチの栄養塩の変化・食料値・mineralsTaken を見る。
 * 同じ位置で個体IDだけ違う2人でも、吸うセルが同じ（足元）であること、足元が0なら他が残っていても動かないことも見る。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { suckMineral } from '../../src/engine/NativeMetabolism';
import { patchAt } from '../../src/models/DecomposerLayer';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const row = state.ecosystem.decomposer.cells[1];
const out: string[] = [`帯1の行のパッチ数 ${row.length}（人口 山の民${state.agents.filter((x) => x.species === 'highlander').length}／海の民${state.agents.filter((x) => x.species === 'abyssal').length}）`];
const hs = state.agents.filter((x) => x.species === 'highlander');
const two = hs.length >= 2 ? [hs[0], hs[1]] : state.agents.filter((x) => x.species !== 'human').slice(0, 2);
const forced = two.map((x) => x.species);
for (const x of two) x.species = 'highlander';
const snap = (): string => row.map((c) => c.nutrients.toFixed(3)).join(',');
const saved = row.map((c) => c.nutrients);
const mark = (a: (typeof two)[number], x: number, zeroOwn: boolean, label: string): void => {
  // x は始まりの土地の中での横の位置（分解者の升は始まりの土地の西の端から数える）。山の民の段（0.05）の所へ置き、横の位置は変えない
  a.x = homelandX(x); a.y = homelandAtLevel(a.x, 0.05).y; a.satiety = 20;
  const own = patchAt(a.x, row.length);
  row.forEach((c, i) => { c.nutrients = saved[i] > 0.5 ? saved[i] : 5; });
  if (zeroOwn) row[own].nutrients = 0;
  const n0 = row.map((c) => c.nutrients), s0 = a.satiety, m0 = state.speciesTraits.mineralsTaken;
  suckMineral(state, a, 1.0);
  const d = row.map((c, i) => c.nutrients - n0[i]);
  out.push(`${label}（id${a.id} x=${x.toFixed(2)} 足元パッチ${own}）: パッチ別の栄養塩変化 [${d.map((v) => v.toFixed(3)).join(',')}] 食料値変化${(a.satiety - s0).toFixed(3)} mineralsTaken変化${(state.speciesTraits.mineralsTaken - m0).toFixed(3)}`);
};
mark(two[0], 0.05, false, '足元だけ減る（左端）');
mark(two[0], 0.5, false, '足元だけ減る（中央）');
mark(two[0], 0.95, false, '足元だけ減る（右端）');
mark(two[0], 0.5, false, '同じ位置・IDの違う2人（1人目）');
mark(two[1], 0.5, false, '同じ位置・IDの違う2人（2人目）');
mark(two[0], 0.5, true, '足元が0・他は残っている');
row.forEach((c, i) => { c.nutrients = saved[i]; });
two.forEach((x, i) => { x.species = forced[i]; });
void snap;
console.log(out.join('\n'));
console.log('causal mineral:', JSON.stringify(Object.fromEntries(Object.entries(meterOf(state).causal as Record<string, number>).filter(([k]) => k.startsWith('mineral:')))));
