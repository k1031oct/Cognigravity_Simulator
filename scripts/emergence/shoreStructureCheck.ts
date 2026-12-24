/**
 * 洞窟の補強の材（CaveOmens.shoreUp）の構造確認。実走ではなく、状態を強制して shoreUp を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/shoreStructureCheck.ts
 * 穴の位置を、本人から縁まで 0m（足元）／59m／61m／300m（350m以内）に置いて、穴に着いている時だけ補強が動くことも確認する（AT_VENUE_M=60m）。
 * 予兆のある穴／近くの深い穴を、本人のそばに合成して置き、本人の y を帯4が手の届く帯域に含まれる位置／含まれない位置にして呼ぶ。量0（材のパッチを0にする）も同じ。
 * 種族は山の民・海の民（シード1000の人間は0人のため、人間は強制していない＝未検証）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { shoreUp } from '../../src/engine/space/CaveOmens';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { bandAt, homelandAtLevel, homelandX } from '../../src/models/Geography';
import type { PlacePacket } from '../../src/models/SpaceTypes';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) }));
const biomass = () => defs.reduce((t, { sp, d }) => (d.product === 'materials' ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
const bands4 = [...new Set(defs.filter(({ d }) => d.product === 'materials').map(({ d }) => d.band))];
const out: string[] = [`材（materials）の帯 [${bands4}]`];
const mkPlace = (a: { x: number; y: number }, omen: number, offM = 0): PlacePacket => ({
  id: 99000, kind: 'pit', x: a.x + offM / state.scale.sizeM + 0.001, y: a.y, radius: 0.001, depth: 50, wall: 0.5, integrity: 0.3, mist: 0, wind: 0, heat: 0, updatedTick: 0, refId: -1,
  history: [], workers: {}, rests: [], omen, omenRound: 0, noticed: 0, shoredUntil: 0, blocked: 0, nest: null, shunUntil: 0, origin: 'dug', band: null,
} as unknown as PlacePacket);
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
for (const species of ['highlander', 'abyssal'] as const) {
  const a = state.agents.find((x) => x.species === species);
  if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
  const inY = ys.find((y) => { atLevel(a, y); return reachableBands(a).some((b) => bands4.includes(b)); });
  const outY = ys.find((y) => { atLevel(a, y); return !reachableBands(a).some((b) => bands4.includes(b)); });
  for (const pick of ['予兆', '深い穴'] as const) {
    for (const offM of [0, 59, 61, 300] as const) {
    for (const [label, y, zero] of [['帯4が手の届く帯域に含まれる', inY, false], ['帯4が手の届く帯域に含まれない', outY, false], ['帯4が含まれるが量0', inY, true]] as const) {
      if (y === undefined) { out.push(`${species}/${pick}/${label}: そのyが見つからない`); continue; }
      atLevel(a, y); a.energy = 100;
      state.space.places.length = 0;
      const p = mkPlace(a, pick === '予兆' ? 1 : 0, offM);
      state.space.places.push(p);
      if (pick === '予兆') a.spatial.omens.set(p.id, 1000); else a.spatial.caveinTick = 1;
      const saved = defs.map(({ sp }) => sp.patches.slice());
      if (zero) for (const { sp, d } of defs) if (d.product === 'materials') sp.patches.fill(0);
      const eco0 = biomass(), e0 = a.energy, ig0 = p.integrity, h0 = p.history.length, sh0 = state.space.stats.shored, mc0 = state.space.fatigue.mended.cave;
      const edgeM = (Math.hypot(a.x - p.x, a.y - p.y) - p.radius) * state.scale.sizeM;
      const r = shoreUp(state, a, state.tick + 100);
      out.push(`${species}/${pick}/縁まで${edgeM.toFixed(1)}m/${label}（本人の段=${y.toFixed(2)} 帯${bandAt(a.x, a.y)} 届く帯域[${reachableBands(a)}]）: 戻り値${r} 生態系変化${(biomass() - eco0).toFixed(4)} 体力変化${a.energy - e0} 丈夫さ変化${(p.integrity - ig0).toFixed(2)} shoredUntil${p.shoredUntil} 履歴増${p.history.length - h0} shored増${state.space.stats.shored - sh0} mended.cave増${state.space.fatigue.mended.cave - mc0}`);
      defs.forEach(({ sp }, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
    }
    }
  }
}
console.log(out.join('\n'));
