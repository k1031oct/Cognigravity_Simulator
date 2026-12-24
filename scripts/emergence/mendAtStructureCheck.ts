/**
 * 修繕（Fatigue.mendThing）の在場の構造確認。実走ではなく、状態を強制して mendThing を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/mendAtStructureCheck.ts
 * 住まいは DWELLING_REACH（0.03）の内外、施設は本人から 0m／59m／61m／300m（400m内）に置き、材の帯が手の届く帯域に含まれる y で呼ぶ。
 * 道具は持ち物として従来どおり直ること、在場していない住まい・施設に兆しが高くても道具が直ること（候補にならない）も確認する。
 * 種族は山の民・海の民（シード1000の人間は0人のため強制していない＝未検証）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { mendThing } from '../../src/engine/space/Fatigue';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const st = state.space.fatigue;
const sizeM = state.scale.sizeM;
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) }));
const total = () => defs.reduce((t, { sp }) => t + sp.patches.reduce((v, p) => v + p, 0), 0);
const bandsOf = (prod: string) => [...new Set(defs.filter(({ d }) => d.product === prod).map(({ d }) => d.band))];
const out: string[] = [`建物 ${state.buildings.length}`];
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const mkBuilding = (x: number, y: number) => ({ id: 'chk', kind: 'workshop', ownerId: null, builderIds: [], x, y, builtTick: 0, wear: 0.5, fatigue: 50, sign: 2, noticedSign: 2, purpose: 'x' } as any);
for (const species of ['highlander', 'abyssal'] as const) {
  const a = state.agents.find((x) => x.species === species);
  if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
  const prod = species === 'abyssal' ? 'coral' : 'mistMoss';
  const need = [...bandsOf(prod), ...bandsOf('materials')];
  // 住まいの材（山の民 mistMoss＝帯1・2／海の民 coral＝帯5）と、道具・施設の材（materials＝帯4）の帯が手の届く y を別々に探す
  const findY = (prod: string) => ys.find((y) => { atLevel(a, y); const r = reachableBands(a); return bandsOf(prod).some((b) => r.includes(b)); });
  const yDwell = findY(prod);
  const yMat = findY('materials');
  if (yDwell === undefined || yMat === undefined) { out.push(`${species}: 手の届くyが見つからない（住まい${yDwell} 材${yMat}。材の帯[${need}]）。未検証`); continue; }
  const run = (label: string, setup: () => { dwelling?: any; building?: any; tool?: boolean }, y: number) => {
    atLevel(a, y); a.energy = 100; a.dwelling = null; a.hasTool = false; a.toolFatigue = 0; a.toolSign = 0;
    state.buildings.length = 0;
    const s = setup();
    if (s.dwelling) a.dwelling = s.dwelling;
    if (s.building) state.buildings.push(s.building);
    if (s.tool) { a.hasTool = true; a.toolFatigue = 50; a.toolSign = 1; }
    const eco0 = total(), e0 = a.energy, m0 = { ...st.mended }, nm0 = st.mendNoMaterial;
    const d0 = a.dwelling ? a.dwelling.fatigue : 0, b0 = s.building ? s.building.fatigue : 0, t0 = a.toolFatigue;
    const r = mendThing(state, a);
    out.push(`${species}/${label}: 戻り値${r} 生態系変化${(total() - eco0).toFixed(4)} 体力変化${a.energy - e0} 住まい疲労変化${(a.dwelling ? a.dwelling.fatigue - d0 : 0).toFixed(2)} 施設疲労変化${(s.building ? s.building.fatigue - b0 : 0).toFixed(2)} 道具疲労変化${(a.toolFatigue - t0).toFixed(2)} mended増 道具${st.mended.tool - m0.tool}/住まい${st.mended.dwelling - m0.dwelling}/施設${st.mended.facility - m0.facility} mendNoMaterial増${st.mendNoMaterial - nm0}`);
  };
  const dw = (off: number) => ({ x: a.x + off, y: a.y, integrity: 0.4, species, builtTick: 0, fatigue: 50, sign: 3, noticedSign: 3 } as any);
  run('住まい 本人と同じ位置（在場）', () => ({ dwelling: dw(0) }), yDwell);
  run('住まい DWELLING_REACH の内（0.029）', () => ({ dwelling: dw(0.029) }), yDwell);
  run('住まい DWELLING_REACH の外（0.031。在場せず）', () => ({ dwelling: dw(0.031) }), yDwell);
  run('住まい 外（0.031）＋道具の兆し1（道具が直る）', () => ({ dwelling: dw(0.031), tool: true }), yMat);
  run('道具だけ（従来どおり）', () => ({ tool: true }), yMat);
  for (const offM of [0, 59, 61, 300]) run(`施設 本人から${offM}m`, () => ({ building: mkBuilding(a.x + offM / sizeM, a.y) }), yMat);
  run('施設 61m＋道具の兆し1（道具が直る）', () => ({ building: mkBuilding(a.x + 61 / sizeM, a.y), tool: true }), yMat);
  run('施設 59m＋道具の兆し1（施設は段2で道具より進んでいる）', () => ({ building: mkBuilding(a.x + 59 / sizeM, a.y), tool: true }), yMat);
}
console.log(out.join('\n'));
