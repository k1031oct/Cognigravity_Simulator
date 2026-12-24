/**
 * 住まいを建てる場所への在場（Exposure.buildDwellingAt）の構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/dwellAtStructureCheck.ts
 * 建てる場所 x,y を本人から 0m／59m／61m／300m に置く（通常・Family の両経路）。在場していれば既存どおり建つ／最低量に足りない時の既存の扱い、
 * 在場していなければ生態系・住まい・体力・dwellingsBuilt・materialShort のどれも動かず null、を確認する。
 * 材の帯が手の届く帯域に含まれる y で呼ぶ。帯域外も在場している場合で確認。種族は山の民・海の民（シード1000の人間は0人のため強制していない＝未検証）。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { buildDwellingAt } from '../../src/engine/Exposure';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { DWELLING_MATERIAL } from '../../src/engine/Exposure';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const defs = state.ecosystem.species.map((s) => ({ s, d: getSpeciesDefinition(s.speciesId) }));
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const out: string[] = [];
for (const species of ['highlander', 'abyssal'] as const) {
  const a = state.agents.find((x) => x.species === species);
  if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
  const material = DWELLING_MATERIAL[species];
  const bio = () => defs.reduce((t, { s, d }) => (d.product === material ? t + s.patches.reduce((v, p) => v + p, 0) : t), 0);
  const inReach = (y: number) => { atLevel(a, y); const r = reachableBands(a); return defs.some(({ d }) => d.product === material && r.includes(d.band)); };
  const yIn = ys.find(inReach);
  const yOut = ys.find((y) => !inReach(y));
  out.push(`${species}: 材 ${material}`);
  if (yIn === undefined) { out.push(`${species}: 材の帯が手の届くyなし（未検証）`); continue; }
  const run = (label: string, route: 'normal' | 'family', offM: number, y: number, zero = false) => {
    atLevel(a, y); a.energy = 100; a.dwelling = undefined as any;
    const saved = defs.map(({ s }) => s.patches.slice());
    if (zero) for (const { s, d } of defs) if (d.product === material) s.patches.fill(0);
    const tx = a.x + offM / sizeM, ty = a.y;
    const eco0 = bio(), e0 = a.energy, b0 = state.necessities.dwellingsBuilt[species], s0 = state.necessities.materialShort;
    const r = buildDwellingAt(state, a, tx, ty, route);
    out.push(`${species}/${route}/${label}（建てる場所は本人から${offM}m。本人の段=${y.toFixed(2)}）: 戻り値${r ? '住まい' : 'null'} 生態系変化${(bio() - eco0).toFixed(4)} 体力変化${a.energy - e0} dwellingsBuilt増${state.necessities.dwellingsBuilt[species] - b0} materialShort増${state.necessities.materialShort - s0} a.dwelling${a.dwelling ? 'あり' : 'なし'}`);
    defs.forEach(({ s }, i) => s.patches.splice(0, s.patches.length, ...saved[i]));
    a.dwelling = undefined as any;
  };
  for (const route of ['normal', 'family'] as const) {
    for (const off of [0, 59, 61, 300]) run('通常の量', route, off, yIn);
    run('在場・量0（最低量に足りない）', route, 0, yIn, true);
    run('不在61m・量0', route, 61, yIn, true);
    if (yOut !== undefined) run('在場・材の帯が手の届く帯域外', route, 0, yOut);
  }
}
console.log(out.join('\n'));
