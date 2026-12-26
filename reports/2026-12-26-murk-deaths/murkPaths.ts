/**
 * 仮想計算と短いハーネス（測定のみ。src は書き換えない。世界は進めない）：濁りがどこで増え、どの身体の状態なら吐き出せるか
 *   A. 帯5・帯6で食べる行動そのもの（eatSeaBiomass）と、帯5にいる拍の同期（processGreatCrystal）で濁りが動くか
 *   B. 濁り60・浅瀬（潮間帯）に置いた海の民が、身体の状態ごとに、判断1回で潮珀を吐いて濁りを8下げるか
 *   C. 濁り95（葬送の線94より上）なら吐けるか。葬送の行き先は大結晶から何 m か
 *   D. 同期だけで 98 に届くまでの拍数（計算）
 * 個体は状態を強制して置く（実走の事例ではない）。使い方: npx tsx reports/2026-12-26-murk-deaths/murkPaths.ts
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { bodyTermsOf, tidePhaseOf } from '../../src/models/BodyTerms';
import { decideOne, type JudgeTrace } from '../../src/models/OneJudgment';
import { bandAt, bandMidPoint, homelandAtLevel, homelandX, nearestInBands, useGeography } from '../../src/models/Geography';
import { eatSeaBiomass } from '../../src/engine/NativeMetabolism';
import { processGreatCrystal } from '../../src/engine/GreatCrystal';
import { feltClimate } from '../../src/engine/space/Perception';
import { SeededRandom } from '../../src/utils/prng';

for (const seed of [1598, 1000, 1148]) {
  const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const st = e.getState();
  useGeography(seed);
  const rng = new SeededRandom(seed);
  const env = computeEnvClocks(st);
  const gc = st.greatCrystal;
  const M = st.scale.sizeM;
  type P = { x: number; y: number };
  const dist = (p: P): number => Math.hypot(p.x - gc.x, p.y - gc.y) * M;
  const make = (p: P, over: Partial<WorldAgent>): WorldAgent => {
    const a = new WorldAgent(st.nextId++, 'abyssal', p.x, p.y, st, rng);
    Object.assign(a, { x: p.x, y: p.y, age: 1, energy: 90, satiety: 90, noise: 60, isRebel: false, cycleState: 'home', partnerId: null, homeward: null, forage: null, bondWith: [], job: null, task: null, mission: null }, over);
    a.lastCyclePhase = tidePhaseOf(bodyTermsOf(a), feltClimate(a, env).tide);
    st.agents = [a] as typeof st.agents;
    st.agentGrid = null;
    return a;
  };
  const decide = (a: WorldAgent): { stage: string; aim: P } => {
    const f = feltClimate(a, env);
    const t: JudgeTrace = { stage: '', ground: '' };
    const aim = decideOne({ agent: a, env, state: st, rng, tide: f.tide, mist: f.mist, body: bodyTermsOf(a) }, t);
    return { stage: t.stage, aim };
  };
  console.log(`== シード${seed}`);
  const near5 = nearestInBands(gc.x, gc.y, [5]);
  console.log(`A. 大結晶の帯${bandAt(gc.x, gc.y)}・大結晶から最も近い帯5まで ${dist(near5).toFixed(0)} m`);
  for (const [n, p] of [['帯5（大結晶に最も近い所）', near5], ['帯5（中ほど）', bandMidPoint(homelandX(0.5), 5)], ['帯6（大結晶の所）', { x: gc.x, y: gc.y }]] as [string, P][]) {
    const a = make(p, { satiety: 10 });
    const n0 = a.noise;
    const got = eatSeaBiomass(st, a, 1);
    const n1 = a.noise;
    processGreatCrystal(st);
    console.log(`A. ${n}・帯${bandAt(p.x, p.y)}・大結晶から ${dist(p).toFixed(0)} m：食べた量 ${got.toFixed(2)}・食べた時の濁り ${(n1 - n0).toFixed(2)}・その拍の同期の濁り +${(a.noise - n1).toFixed(2)}`);
  }
  const shallow = homelandAtLevel(homelandX(0.5), 0.5);
  const trip = { start: st.tick, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' };
  const cases: [string, Partial<WorldAgent>][] = [
    ['故郷', {}],
    ['越境中', { cycleState: 'excursion', excursionStart: st.tick }],
    ['残留', { cycleState: 'stranded', excursionStart: st.tick }],
    ['越境から帰還中（空腹でない）', { cycleState: 'excursion', excursionStart: st.tick, homeward: { ...trip } } as Partial<WorldAgent>],
    ['反抗（伴侶なし・残留の表示）', { isRebel: true, cycleState: 'stranded' }],
    ['伴侶あり', { partnerId: -1 }],
    ['伴侶あり・残留の表示', { partnerId: -1, cycleState: 'stranded' }],
    ['反抗・伴侶あり', { isRebel: true, partnerId: -1, cycleState: 'stranded' }],
  ];
  for (const noise of [60, 95]) {
    for (const [n, over] of cases) {
      const a = make(shallow, { ...over, noise });
      const zone = a.getZone();
      const d = decide(a);
      console.log(`${noise === 60 ? 'B' : 'C'}. 濁り${noise}・${n}・${zone}：段「${d.stage}」・濁り ${(a.noise - noise).toFixed(1)}・行き先は大結晶から ${dist(d.aim).toFixed(0)} m`);
    }
  }
  for (const n of [5, 13.5, 22, 50, 94]) console.log(`D. 濁り${n} から同期だけで 98 まで ${Math.ceil((98 - n) / 0.14)} 拍`);
}
