/**
 * 自立欲の採取（Desires.forageForSelf の人間の経路）の構造確認。実走ではなく、状態を強制して desires の経路を直接通す（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/forageStructureCheck.ts
 * 本人の y を rawFood の帯が手の届く帯域に含まれる位置／含まれない位置／含まれるが量0（rawFood のパッチを0）にして、自立欲の採取を1回呼ぶ。
 * 人間が世界にいなければ、人間の強制はしない（未検証）。山の民・海の民は feedSelf の経路（今回の対象外）なので、変わらないことの確認だけ。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { forageForSelf } from '../../src/engine/Desires';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { bandAt } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const defs = state.ecosystem.species.map((sp) => ({ sp, d: getSpeciesDefinition(sp.speciesId) }));
const raw = defs.filter(({ d }) => d.product === 'rawFood');
const bandsRaw = [...new Set(raw.map(({ d }) => d.band))].sort();
const bandBiomass = (): Record<number, number> => {
  const o: Record<number, number> = {};
  for (const { sp, d } of raw) o[d.band] = (o[d.band] ?? 0) + sp.patches.reduce((v, p) => v + p, 0);
  return o;
};
const out: string[] = [`rawFood の帯 [${bandsRaw}]`, `人口 人間${state.agents.filter((x) => x.species === 'human').length}／山の民${state.agents.filter((x) => x.species === 'highlander').length}／海の民${state.agents.filter((x) => x.species === 'abyssal').length}（Tick5）`];
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
for (const species of ['human', 'highlander', 'abyssal'] as const) {
  let a = state.agents.find((x) => x.species === species);
  // 人間が世界にいなければ、山の民の1人の species だけを一時的に human にして呼ぶ（強制した構造確認。実走の人間ではない。終わりに戻す）
  let forcedFrom: 'highlander' | null = null;
  if (!a && species === 'human') {
    a = state.agents.find((x) => x.species === 'highlander');
    if (a) { forcedFrom = 'highlander'; a.species = 'human'; out.push('human: 実走の人間は0人。山の民1人の species を一時的に human にして強制（実走の人間ではない）'); }
  }
  if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
  const inY = ys.find((y) => { a.y = y; return reachableBands(a).some((b) => bandsRaw.includes(b)); });
  const outY = ys.find((y) => { a.y = y; return !reachableBands(a).some((b) => bandsRaw.includes(b)); });
  // 帯域の一部だけ手が届く位置（届かない帯にも rawFood がある）を探す
  const partY = ys.find((y) => { a.y = y; const r = reachableBands(a); return r.some((b) => bandsRaw.includes(b)) && bandsRaw.some((b) => !r.includes(b)); });
  for (const [label, y, zero] of [['rawFood の帯が手の届く帯域に含まれる（届かない帯にも種あり）', partY ?? inY, false], ['rawFood の帯が手の届く帯域に含まれない', outY, false], ['含まれるが量0', partY ?? inY, true]] as const) {
    if (y === undefined) { out.push(`${species}/${label}: そのyが見つからない`); continue; }
    a.y = y; a.energy = 100; a.satiety = 10;
    const saved = defs.map(({ sp }) => sp.patches.slice());
    // 量0：手の届く帯域の rawFood だけ0にする（届かない帯域の種は残す。減らされていないことを見るため）
    if (zero) for (const { sp, d } of raw) if (reachableBands(a).includes(d.band)) sp.patches.fill(0);
    const b0 = bandBiomass(), e0 = a.energy, s0 = a.satiety, f0 = state.desires.stats.forages, pt0 = JSON.stringify(state.harvest.stats.personalTaken), pouch0 = JSON.stringify(a.pouch);
    forageForSelf(state, a);
    const b1 = bandBiomass();
    const d = Object.keys(b1).map((k) => `帯${k}:${(b1[+k] - b0[+k]).toFixed(4)}`).join(' ');
    out.push(`${species}/${label}（本人y=${y.toFixed(2)} 帯${bandAt(0.5, y)} 届く帯域[${reachableBands(a)}]）: 帯域別の生態系変化 ${d} 満腹変化${(a.satiety - s0).toFixed(3)} 体力変化${a.energy - e0} forages増${state.desires.stats.forages - f0} personalTaken変化${JSON.stringify(state.harvest.stats.personalTaken) !== pt0} パーツ付与${JSON.stringify(a.pouch) !== pouch0}`);
    defs.forEach(({ sp }, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
  }
  if (forcedFrom) a.species = forcedFrom;
}
console.log(out.join('\n'));
