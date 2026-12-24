/**
 * 子の衣の繰り返し（Exposure.processClothingCare）で、不在の子を見送って残りの子へ進むことの構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/clothSkipStructureCheck.ts
 * 親1人と子3人（同じ種族の社会的な個体を借り、親子関係・年齢・曝露・衣・位置を強制して、終わりに戻す）。state.agents を一時的に4人にして
 * processClothingCare を1回呼ぶ。シナリオ：不在→在場／不在→在場→在場／全員不在／在場・量0→在場（不在でない失敗は従来どおり break）／
 * 不在→在場・量0→在場（見送りのあとの不在でない失敗）／在場・材の帯が手の届く帯域外／自分の衣は従来どおり。
 * 人間は未検証（シード1000の人間は0人）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { CARE_INTERVAL, makeClothing, processClothingCare } from '../../src/engine/Exposure';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { isSocialBeing } from '../../src/models/SpeciesSociety';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const ns = state.necessities;
const defs = state.ecosystem.species.map((s) => ({ s, d: getSpeciesDefinition(s.speciesId) }));
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const out: string[] = [];
const allAgents = state.agents;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
for (const species of ['highlander', 'abyssal'] as const) {
  const pool = allAgents.filter((x) => x.species === species && isSocialBeing(x));
  if (pool.length < 4) { out.push(`${species}: 社会的な個体が4人未満（${pool.length}人。未検証）`); continue; }
  const [a, c1, c2, c3] = pool;
  const matSp = defs.filter(({ d }) => (d.product as string) === (species === 'highlander' ? 'mistMoss' : 'coral'));
  const bio = () => matSp.reduce((t, { s }) => t + s.patches.reduce((v, p) => v + p, 0), 0);
  const inReach = (y: number) => { atLevel(a, y); const r = reachableBands(a); return matSp.some(({ d }) => r.includes(d.band)); };
  const yIn = ys.find(inReach), yOut = ys.find((y) => !inReach(y));
  if (yIn === undefined) { out.push(`${species}: 材の帯が手の届くyなし（未検証）`); continue; }
  const kids = [c1, c2, c3];
  const save = [a, ...kids].map((x) => ({ x, mo: x.motherId, fa: x.fatherId, age: x.age, ex: x.exposureLevel, cl: x.clothing, cs: x.clothingSpecies, px: x.x, py: x.y, en: x.energy, id: x.id }));
  const scenario = (label: string, offs: Array<number | 'zero'>, o: { y?: number } = {}) => {
    // 親：id%CARE_INTERVAL が tick%CARE_INTERVAL になるよう tick を合わせる。子の位置に 'zero' を含むシナリオは、材（親の種族の衣の材）を全て0にする（在場していても最低量に足りない）
    const y = o.y ?? yIn;
    atLevel(a, y); a.energy = 100; a.clothing = 0.8; a.clothingSpecies = a.species; a.motherId = -1; a.fatherId = -1;
    kids.forEach((c, i) => {
      c.motherId = a.id; c.fatherId = -1; c.age = 1; c.exposureLevel = 0.5; c.clothing = 0; c.clothingSpecies = undefined as any;
      const off = offs[i];
      c.x = a.x + (off === 'zero' ? 0 : off ?? 0) / sizeM; c.y = a.y;
    });
    const saved = defs.map(({ s }) => s.patches.slice());
    const tick0 = state.tick;
    const phaseTick = state.tick - (state.tick % CARE_INTERVAL) + (a.id % CARE_INTERVAL);
    state.tick = phaseTick;
    state.agents = [a, ...kids] as any;
    if (offs.includes('zero')) for (const { s } of matSp) s.patches.fill(0);
    const first0 = kids.map((c) => c.clothing);
    const eco0 = bio(), e0 = a.energy, made0 = ns.cloth.made.child, forChild0 = ns.clothingForChild, no0 = ns.cloth.noMaterial.child, ms0 = ns.materialShort, cm0 = ns.clothingMade[species];
    const sp = species;
    const k = (n: string) => `clothAt:child:${n}（種族）:${sp}`;
    const m0 = [k('不在の子を見送って残りの子へ進んだ延べ'), k('不在の子の見送りの後、在場する子へ作れた延べ'), k('不在の子の見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ'), k('不在の子の見送りなしに、不在でない失敗で従来どおり止まった延べ')].map(causal);
    processClothingCare(state);
    const m1 = [k('不在の子を見送って残りの子へ進んだ延べ'), k('不在の子の見送りの後、在場する子へ作れた延べ'), k('不在の子の見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ'), k('不在の子の見送りなしに、不在でない失敗で従来どおり止まった延べ')].map(causal);
    out.push(`${species}/${label}（子の位置[m]=${offs.map((v) => (v === 'zero' ? '0(材0)' : v)).join(',')}。親の段=${y.toFixed(2)}）: 子の衣=${kids.map((c, i) => `${c.clothing.toFixed(2)}${c.clothing !== first0[i] ? '*' : ''}`).join('/')} 生態系変化${(bio() - eco0).toFixed(3)} 親体力変化${a.energy - e0} child made+${ns.cloth.made.child - made0} clothingForChild+${ns.clothingForChild - forChild0} noMaterial+${ns.cloth.noMaterial.child - no0} materialShort+${ns.materialShort - ms0} clothingMade+${ns.clothingMade[species] - cm0} ／ 見送り+${m1[0] - m0[0]} 見送り後に作れた+${m1[1] - m0[1]} 見送り後の不在でない失敗で止まった+${m1[2] - m0[2]} 見送りなしの不在でない失敗で止まった+${m1[3] - m0[3]}`);
    state.agents = allAgents; state.tick = tick0;
    defs.forEach(({ s }, i) => s.patches.splice(0, s.patches.length, ...saved[i]));
  };
  scenario('不在→在場', [61, 0, 0]);
  scenario('不在→不在→在場', [61, 300, 0]);
  scenario('在場→在場→在場（従来どおり）', [0, 0, 0]);
  scenario('全員不在', [61, 100, 300]);
  scenario('在場・材0→在場（不在でない失敗は従来どおり止まる）', ['zero', 0, 0]);
  scenario('不在→在場・材0→在場（見送りのあとの不在でない失敗）', [61, 'zero', 0]);
  if (yOut !== undefined) {
    scenario('在場・材の帯が手の届く帯域外→在場', [0, 0, 0], { y: yOut });
    scenario('不在→在場・材の帯が手の届く帯域外→在場', [61, 0, 0], { y: yOut });
  }
  // 自分の衣は従来どおり
  atLevel(a, yIn); a.energy = 100; a.clothing = 0; a.clothingSpecies = undefined as any;
  const eco0 = bio(), e0 = a.energy; const r = makeClothing(state, a);
  out.push(`${species}/自分の衣（従来どおり）: 戻り値${r} 生態系変化${(bio() - eco0).toFixed(3)} 親体力変化${a.energy - e0} 衣=${a.clothing.toFixed(2)}`);
  save.forEach((v) => { v.x.motherId = v.mo; v.x.fatherId = v.fa; v.x.age = v.age; v.x.exposureLevel = v.ex; v.x.clothing = v.cl; v.x.clothingSpecies = v.cs; v.x.x = v.px; v.x.y = v.py; v.x.energy = v.en; });
}
console.log(out.join('\n'));
