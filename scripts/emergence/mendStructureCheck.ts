/**
 * 修繕の材（Fatigue.mendThing）の構造確認。実走ではなく、状態を強制して mendThing を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/mendStructureCheck.ts
 * 道具・住まい（山の民・海の民）を、材の帯が手の届く帯域に含まれる位置／含まれない位置に置いて呼ぶ。量0（材のパッチを0にする）と施設（合成の建物を置く）も同じ。
 * シード1000の人間は0人なので、人間の住まい（materials・帯4）は強制確認していない（未検証）。
 */
// 構造確認（強制した状態。実走ではない）。mendThing を、帯域の内外に置いた本人で呼ぶ
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { mendThing } from '../../src/engine/space/Fatigue';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { bandAt, homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };
declare const process: { argv: string[] };
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
{
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const biomass = (prod: string) => state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === prod ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
const out: string[] = [];
for (const species of ['highlander', 'abyssal'] as const) {
  const a = state.agents.find((x) => x.species === species && (x.species !== 'highlander' || x.genesis === 'climbed') ) ?? state.agents.find((x) => x.species === species)!;
  if (!a) { out.push(`${species}: 該当者なし`); continue; }
  const prod = species === 'abyssal' ? 'coral' : 'mistMoss';
  const materialBands = [...new Set(state.ecosystem.species.map((sp) => getSpeciesDefinition(sp.speciesId)).filter((d) => d.product === prod).map((d) => d.band))];
  const toolBands = [...new Set(state.ecosystem.species.map((sp) => getSpeciesDefinition(sp.speciesId)).filter((d) => d.product === 'materials').map((d) => d.band))];
  for (const [thing, bands, p] of [['dwelling', materialBands, prod], ['tool', toolBands, 'materials']] as const) {
    for (const [label, y] of [['材の帯の内', 0], ['材の帯の外', 0]] as const) {
      // 帯の内：材の帯の1つの帯域の真ん中／外：材の帯から十分離れた y（reachable に含まれない最小のy）
      void label; void y;
    }
    const ys = Array.from({ length: 101 }, (_, i) => i / 100);
    const inY = ys.find((y) => { atLevel(a, y); return reachableBands(a).some((b) => bands.includes(b)); });
    const outY = ys.find((y) => { atLevel(a, y); return !reachableBands(a).some((b) => bands.includes(b)); });
    for (const [label, y] of [['材の帯が手の届く帯域に含まれる', inY], ['材の帯が手の届く帯域に含まれない', outY]] as const) {
      if (y === undefined) { out.push(`${species}/${thing}/${label}: そのyが見つからない`); continue; }
      atLevel(a, y); a.energy = 100;
      const st = state.space.fatigue;
      if (thing === 'dwelling') {
        a.dwelling = { x: a.x, y: a.y, integrity: 0.4, species, builtTick: 0, fatigue: 50, sign: 2, noticedSign: 2 } as any;
      } else { a.hasTool = true; a.toolFatigue = 50; a.toolSign = 2; a.dwelling = null; }
      const eco0 = biomass(p), e0 = a.energy, nm0 = st.mendNoMaterial, md0 = st.mended[thing];
      const f0 = thing === 'dwelling' ? a.dwelling!.fatigue : a.toolFatigue;
      const r = mendThing(state, a);
      const f1 = thing === 'dwelling' ? a.dwelling!.fatigue : a.toolFatigue;
      out.push(`${species}/${thing}/${label}（本人の段=${y.toFixed(2)} 帯${bandAt(a.x, a.y)} 届く帯域[${reachableBands(a)}] 材の帯[${materialBands.length ? (thing === 'dwelling' ? materialBands : toolBands) : ''}]）: 戻り値${r} 生態系変化${(biomass(p) - eco0).toFixed(4)} 体力変化${a.energy - e0} 対象の疲労変化${(f1 - f0).toFixed(2)} mended増${st.mended[thing] - md0} mendNoMaterial増${st.mendNoMaterial - nm0}`);
    }
  }
}
console.log(out.join('\n'));

}
{
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 10);
const out: string[] = [`Tick ${state.tick} 建物 ${state.buildings.length}`];
const st = state.space.fatigue;
const a = state.agents.find((x) => x.species === 'abyssal')!;
// 量0：材(materials)の全パッチを0にして、手の届く帯域(帯4)で道具を直す
for (const sp of state.ecosystem.species) if (getSpeciesDefinition(sp.speciesId).product === 'materials') sp.patches.fill(0);
atLevel(a, 0.55); a.energy = 100; a.hasTool = true; a.toolFatigue = 50; a.toolSign = 2;
const nm0 = st.mendNoMaterial, e0 = a.energy, f0 = a.toolFatigue;
const r = mendThing(state, a);
out.push(`量0（手の届く帯域）道具: 戻り値${r} mendNoMaterial増${st.mendNoMaterial - nm0} 体力変化${a.energy - e0} 疲労変化${a.toolFatigue - f0}`);
// 施設：材を戻して、建物のそばに置く
for (const sp of state.ecosystem.species) if (getSpeciesDefinition(sp.speciesId).product === 'materials') sp.patches.fill(getSpeciesDefinition(sp.speciesId).carryingCapacity);
state.buildings.push({ id: 'chk', kind: 'workshop', ownerId: null, builderIds: [], x: a.x, y: a.y, builtTick: 0, wear: 0, fatigue: 0, sign: 0, noticedSign: 0, purpose: 'x' } as any);
const b = state.buildings[0];
if (!b) out.push('施設：建物なし（未検証）');
else {
  a.hasTool = false; a.dwelling = null;
  b.fatigue = 50; b.sign = 2; b.noticedSign = 2;
  for (const [label, y] of [['手の届く帯域に材の帯あり', 0.55], ['手の届く帯域に材の帯なし', 0.05]] as const) {
    atLevel(a, y); a.energy = 100; b.fatigue = 50; b.noticedSign = 2;
    const m0 = st.mended.facility, f1 = b.fatigue, e1 = a.energy, n1 = st.mendNoMaterial;
    // 建物からの距離は本人位置に依存するので、建物の位置も合わせる
    const bx = b.x, by = b.y; b.x = a.x; b.y = a.y;
    const rr = mendThing(state, a);
    b.x = bx; b.y = by;
    out.push(`施設/${label}: 戻り値${rr} mended増${st.mended.facility - m0} 疲労変化${(b.fatigue - f1).toFixed(2)} 体力変化${a.energy - e1} mendNoMaterial増${st.mendNoMaterial - n1}`);
  }
}
console.log(out.join('\n'));
}
