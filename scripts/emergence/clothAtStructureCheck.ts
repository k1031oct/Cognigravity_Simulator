/**
 * 子の衣（Exposure.makeClothing の wearer が本人でない場合）の子の在場の構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/clothAtStructureCheck.ts
 * 子を親から 0m／59m／61m／300m に置いて makeClothing(親, 子) を呼ぶ。自分の衣（wearer=本人）、在場・量0（最低量に足りない）、
 * 不在61m・量0、在場・材の帯が手の届く帯域外、体力20未満も確認する。
 * 親は山の民・海の民（シード1000の人間は0人のため強制していない＝未検証。子は同じ種族の別個体を借りて位置・衣を強制）。
 * 測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { makeClothing } from '../../src/engine/Exposure';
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
const sizeM = state.scale.sizeM;
const cs = state.necessities.cloth;
const defs = state.ecosystem.species.map((s) => ({ s, d: getSpeciesDefinition(s.speciesId) }));
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const out: string[] = [];
for (const species of ['highlander', 'abyssal'] as const) {
  const pool = state.agents.filter((x) => x.species === species);
  const a = pool[0], child = pool[1];
  if (!a || !child) { out.push(`${species}: 親・子にする個体なし（未検証）`); continue; }
  const sk = (a.skills as any).sew;
  const matSp = defs.filter(({ d }) => (d.product as string) === (species === 'highlander' ? 'mistMoss' : 'coral'));
  const bio = () => matSp.reduce((t, { s }) => t + s.patches.reduce((v, p) => v + p, 0), 0);
  const inReach = (y: number) => { atLevel(a, y); const r = reachableBands(a); return matSp.some(({ d }) => r.includes(d.band)); };
  const yIn = ys.find(inReach), yOut = ys.find((y) => !inReach(y));
  out.push(`${species}: 材の帯 [${[...new Set(matSp.map(({ d }) => d.band))]}]`);
  if (yIn === undefined) { out.push(`${species}: 材の帯が手の届くyなし（未検証）`); continue; }
  const run = (label: string, self: boolean, offM: number, y: number, o: { zero?: boolean; energy?: number } = {}) => {
    atLevel(a, y); a.energy = o.energy ?? 100;
    child.x = a.x + offM / sizeM; child.y = a.y; child.clothing = 0; child.clothingSpecies = undefined as any;
    a.clothing = 0; a.clothingSpecies = undefined as any;
    const w = self ? a : child;
    const saved = defs.map(({ s }) => s.patches.slice());
    if (o.zero) for (const { s } of matSp) s.patches.fill(0);
    const eco0 = bio(), e0 = a.energy, sew0 = a.skills.sew?.uses ?? 0, key = self ? 'self' : 'child';
    const tries0 = cs.tries[key], made0 = cs.made[key], no0 = cs.noMaterial[key], tired0 = cs.tired[key], cm0 = state.necessities.clothingMade[species], ms0 = state.necessities.materialShort;
    const r = makeClothing(state, a, w);
    out.push(`${species}/${self ? '自分の衣' : '子の衣'}/${label}（${self ? '本人' : `子は親から${offM}m`}。親の段=${y.toFixed(2)}）: 戻り値${r} 生態系変化${(bio() - eco0).toFixed(4)} 親体力変化${a.energy - e0} sew+${(a.skills.sew?.uses ?? 0) - sew0} 衣=${w.clothing.toFixed(3)} 衣の種族${w.clothingSpecies ?? 'なし'} tries+${cs.tries[key] - tries0} tired+${cs.tired[key] - tired0} made+${cs.made[key] - made0} noMaterial+${cs.noMaterial[key] - no0} clothingMade+${state.necessities.clothingMade[species] - cm0} materialShort+${state.necessities.materialShort - ms0}`);
    defs.forEach(({ s }, i) => s.patches.splice(0, s.patches.length, ...saved[i]));
    a.clothing = 0; child.clothing = 0;
  };
  void sk;
  run('従来どおり', true, 0, yIn);
  for (const off of [0, 59, 61, 300]) run('通常の量', false, off, yIn);
  run('在場・量0（最低量に足りない）', false, 0, yIn, { zero: true });
  run('不在61m・量0', false, 61, yIn, { zero: true });
  run('自分・量0', true, 0, yIn, { zero: true });
  run('在場・体力19（20未満）', false, 0, yIn, { energy: 19 });
  run('不在61m・体力19（20未満）', false, 61, yIn, { energy: 19 });
  if (yOut !== undefined) { run('在場・材の帯が手の届く帯域外', false, 0, yOut); run('自分・材の帯が手の届く帯域外', true, 0, yOut); }
}
console.log(out.join('\n'));
