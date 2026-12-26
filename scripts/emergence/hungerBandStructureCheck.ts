/**
 * 構造確認（測定のみ。src は書き換えない）：空腹の海の民は、採れなかった記憶のない食料帯（帯5も）へ食べに行く
 *
 *   (a) 帯6だけ届く所で帯6の量0を食べると記憶 seaEmpty=[6]、量があれば消える
 *   (b) 空腹で seaEmpty=[6] なら、故郷・越境の帰還・反抗・伴侶ありのどの段でも行き先は帯5
 *   (c) 空腹でない帰還・体力低下だけ・記憶なしで帯6・両帯とも空の記憶は、従来の homeBandAim と同じ行き先
 *   (d) 記憶なしで帯5にいる空腹の個体は帯5に留まる
 *   (e) 食べて線を越えたら大結晶へ
 *   (f) 山の民・人間には影響しない
 *   (g) 帯6の量を0にした世界で、大結晶のそばの空腹の海の民1人が帯5に着いて食べる
 *
 * 個体は状態を強制して置く（**実走の事例ではない**。(g) の歩みだけは世界の拍をそのまま進める）。
 * 使い方: npx tsx scripts/emergence/hungerBandStructureCheck.ts
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { computeEnvClocks, type SimulationWorldState } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { bodyTermsOf, tidePhaseOf } from '../../src/models/BodyTerms';
import { decideOne, type JudgeTrace } from '../../src/models/OneJudgment';
import { bandAt, bandMidPoint, homelandAtLevel, homelandX, nearestAtLevel, nearestInBands, useGeography } from '../../src/models/Geography';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { eatSeaBiomass } from '../../src/engine/NativeMetabolism';
import { reachableBands } from '../../src/engine/Harvesting';
import { feltClimate } from '../../src/engine/space/Perception';
import { APPETITE_SATIETY } from '../../src/engine/PopulationCarryingCapacity';
import { TARGET_PUSH_STOP } from '../../src/models/AgentInteraction';
import { SeededRandom } from '../../src/utils/prng';
import { stepBeat } from '../timescale/clock';

declare const process: { exitCode?: number };

const out: string[] = [];
let ok = true;
const check = (name: string, pass: boolean, detail: string): void => {
  out.push(`${name} ${detail} ${pass ? '成立' : '不成立'}`);
  if (!pass) ok = false;
};

type P = { x: number; y: number };
const SEEDS = [1000, 1148, 1296];
const same = (a: P, b: P): boolean => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;

const seaDefs = (st: SimulationWorldState, band: number) =>
  st.ecosystem.species.filter((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === 'rawFood' && d.band === band;
  });
const empty6 = (st: SimulationWorldState): void => seaDefs(st, 6).forEach((sp) => sp.patches.fill(0));

const make = (st: SimulationWorldState, rng: SeededRandom, species: WorldAgent['species'], p: P): WorldAgent => {
  const a = new WorldAgent(st.nextId++, species, p.x, p.y, st, rng);
  Object.assign(a, { x: p.x, y: p.y, age: 1, energy: 90, satiety: 90, noise: 0, isRebel: false, cycleState: 'home', partnerId: null, homeward: null, forage: null, bondWith: [], job: null, task: null, mission: null });
  a.lastCyclePhase = tidePhaseOf(bodyTermsOf(a), feltClimate(a, computeEnvClocks(st)).tide);
  return a;
};

for (const seed of SEEDS) {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const state: SimulationWorldState = engine.getState();
  useGeography(seed);
  const M = state.scale.sizeM;
  const rng = new SeededRandom(seed);
  const env = computeEnvClocks(state);
  const gc = state.greatCrystal;
  const at6 = homelandAtLevel(homelandX(0.5), 0.95);
  const land = homelandAtLevel(homelandX(0.5), 0.5);
  const at5 = bandMidPoint(homelandX(0.5), 5);
  check(`前提 シード${seed}`, bandAt(at6.x, at6.y) === 6 && bandAt(at5.x, at5.y) === 5 && ![5, 6].includes(bandAt(land.x, land.y)), `置き場の帯 深み${bandAt(at6.x, at6.y)}・帯5の中ほど${bandAt(at5.x, at5.y)}・陸${bandAt(land.x, land.y)}`);

  const decide = (a: WorldAgent): { aim: P; stage: string } => {
    state.agents = [a] as typeof state.agents;
    state.agentGrid = null;
    const felt = feltClimate(a, env);
    const trace: JudgeTrace = { stage: '', ground: '' };
    const aim = decideOne({ agent: a, env, state, rng, tide: felt.tide, mist: felt.mist, body: bodyTermsOf(a) }, trace);
    return { aim, stage: trace.stage };
  };
  const trip = () => ({ start: state.tick, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: true, startCls: '通常・伴侶なし' });

  // 段ごとの置き方（越境の帰還は食料帯の外から。食料帯の内では着いた扱いになる）
  const paths: [string, string, P, (a: WorldAgent) => void][] = [
    ['故郷', '故郷の帯', at6, () => {}],
    ['越境の帰還', '越境中', land, (a) => Object.assign(a, { cycleState: 'excursion', excursionStart: state.tick })],
    ['反抗', '反抗（伴侶のない時）', at6, (a) => (a.isRebel = true)],
    ['伴侶あり', '伴侶との暮らし', at6, (a) => (a.partnerId = -1)],
  ];
  const run = (p: P, set: (a: WorldAgent) => void, over: Partial<WorldAgent>): { a: WorldAgent; aim: P; stage: string } => {
    const a = make(state, rng, 'abyssal', p);
    set(a);
    Object.assign(a, over);
    return { a, ...decide(a) };
  };
  const show = (d: { a: WorldAgent; aim: P; stage: string }): string =>
    `段「${d.stage}」・意図「${d.a.intent}」・本人の帯${bandAt(d.a.x, d.a.y)}→行き先の帯${bandAt(d.aim.x, d.aim.y)}（${(Math.hypot(d.aim.x - d.a.x, d.aim.y - d.a.y) * M).toFixed(0)} m）`;

  // (a)
  {
    const a = make(state, rng, 'abyssal', at6);
    a.satiety = 10;
    const saved = state.ecosystem.species.map((sp) => sp.patches.slice());
    const reach = reachableBands(a);
    empty6(state);
    const got0 = eatSeaBiomass(state, a, 1);
    const mem0 = [...a.seaEmpty];
    state.ecosystem.species.forEach((sp, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
    const got1 = eatSeaBiomass(state, a, 1);
    check(`(a) シード${seed}`, reach.join() === '6' && got0 <= 0 && mem0.join() === '6' && got1 > 0 && a.seaEmpty.length === 0, `届く[${reach}]・量0で戻り値${got0.toFixed(3)} 記憶[${mem0}]・量ありで戻り値${got1.toFixed(3)} 記憶[${a.seaEmpty}]`);
  }

  // (b)
  for (const [label, stage, p, set] of paths) {
    const d = run(p, set, { satiety: 10, seaEmpty: [6] });
    const to = nearestInBands(p.x, p.y, [5]);
    const far = Math.hypot(to.x - p.x, to.y - p.y) > TARGET_PUSH_STOP;
    const over = Math.hypot(d.aim.x - to.x, d.aim.y - to.y);
    // 越境の帰還は awayStage の帰る途中を通る
    const pass = d.stage === stage && bandAt(to.x, to.y) === 5 && (far ? same(d.aim, to) : over <= TARGET_PUSH_STOP + 1e-9);
    check(`(b) シード${seed} ${label}`, pass, `${show(d)}・帯5の最寄りから ${(over * M).toFixed(1)} m`);
  }

  // (c)
  for (const [label, p, set] of paths.map(([l, , p, s]) => [l, p, s] as const)) {
    const cases: [string, P, Partial<WorldAgent>, boolean][] = [
      ['体力低下だけ', p, { energy: 30, seaEmpty: [6] }, true],
      ['空腹でない帰還', land, { energy: 30, seaEmpty: [6], ...(label === '伴侶あり' ? { forage: { start: state.tick, reached: -1, fed: -1, ate: 0, energyLine: true } } : { homeward: trip() }) }, true],
      ['記憶なしで帯6', at6, { satiety: 10 }, label !== '越境の帰還'],
      ['両帯とも空の記憶', p, { satiety: 10, seaEmpty: [5, 6] }, true],
    ];
    for (const [c, from, over, use] of cases) {
      if (!use) continue;
      const d = run(from, set, over);
      const old = nearestAtLevel(from.x, from.y, bodyTermsOf(d.a).homeBandLevel!);
      check(`(c) シード${seed} ${label}・${c}`, same(d.aim, old), `${show(d)}・従来の行き先と同じ=${same(d.aim, old)}`);
    }
  }

  // (d)
  for (const [label, , , set] of paths) {
    const d = run(at5, set, { satiety: 10 });
    check(`(d) シード${seed} ${label}`, bandAt(d.aim.x, d.aim.y) === 5 && same(d.aim, at5), show(d));
  }

  // (e)
  {
    const a = make(state, rng, 'abyssal', at5);
    Object.assign(a, { satiety: 10, seaEmpty: [6] });
    let meals = 0;
    while (a.satiety < APPETITE_SATIETY && meals < 50 && eatSeaBiomass(state, a, 1) > 0) meals++;
    const d = { a, ...decide(a) };
    const toGc = Math.hypot(gc.x - a.x, gc.y - a.y);
    check(`(e) シード${seed}`, a.satiety >= APPETITE_SATIETY && d.stage === '故郷の帯' && a.intent === '深海大結晶のそばへ向かう' && (toGc > TARGET_PUSH_STOP ? same(d.aim, gc) : true), `${meals}回食べて食料値${a.satiety.toFixed(0)}・記憶[${a.seaEmpty}]・${show(d)}・大結晶まで ${(toGc * M).toFixed(0)} m`);
  }

  // (f)
  for (const species of ['highlander', 'human'] as const) {
    for (const [label, p, set] of [
      ['空腹', at6, () => {}],
      ['稜線へ帰る途中', land, (a: WorldAgent) => (a.ridgeReturnStart = state.tick)],
    ] as [string, P, (a: WorldAgent) => void][]) {
      const one = (mem: (5 | 6)[]): { a: WorldAgent; aim: P; stage: string } => {
        const a = make(state, new SeededRandom(seed), species, p);
        set(a);
        Object.assign(a, { satiety: 10, seaEmpty: mem });
        const felt = feltClimate(a, env);
        state.agents = [a] as typeof state.agents;
        state.agentGrid = null;
        const trace: JudgeTrace = { stage: '', ground: '' };
        const aim = decideOne({ agent: a, env, state, rng: new SeededRandom(seed), tide: felt.tide, mist: felt.mist, body: bodyTermsOf(a) }, trace);
        return { a, aim, stage: trace.stage };
      };
      const x = one([]);
      const y = one([6]);
      check(`(f) シード${seed} ${species}・${label}`, same(x.aim, y.aim) && x.stage === y.stage, `記憶なし／[6] で段と行き先が同じ・${show(y)}`);
    }
    const a = make(state, rng, species, at6);
    const saved = state.ecosystem.species.map((sp) => sp.patches.slice());
    empty6(state);
    eatSeaBiomass(state, a, 1);
    state.ecosystem.species.forEach((sp, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
    check(`(f) シード${seed} ${species}・記憶`, a.seaEmpty.length === 0, `量0の帯6で eatSeaBiomass を直接呼んでも記憶[${a.seaEmpty}]`);
  }

  // (g)：新しい世界。帯6の量は拍の前ごとに0へ戻し、本人だけを残す
  {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
    const st = e.getState();
    useGeography(seed);
    const c = st.greatCrystal;
    const start = { x: c.x + 30 / M, y: c.y };
    const a = make(st, new SeededRandom(seed), 'abyssal', start);
    a.satiety = 10;
    const to = nearestInBands(start.x, start.y, [5]);
    let remembered = 0;
    let arrived = 0;
    let ate = 0;
    let beats = 0;
    let lost = 0;
    let gain = 0;
    const LIMIT = 60;
    for (let b = 1; b <= LIMIT && !ate; b++) {
      beats = b;
      st.agents.splice(0, st.agents.length, a);
      empty6(st);
      const s0 = a.satiety;
      stepBeat(e);
      if (!st.agents.includes(a)) {
        lost = b;
        break;
      }
      if (!remembered && a.seaEmpty.includes(6)) remembered = b;
      if (!arrived && bandAt(a.x, a.y) === 5) arrived = b;
      if (arrived && a.satiety > s0) {
        ate = b;
        gain = a.satiety - s0;
      }
    }
    check(
      `(g) シード${seed}`,
      arrived > 0 && ate > 0 && !lost,
      `帯5の最寄りまで ${(Math.hypot(to.x - start.x, to.y - start.y) * M).toFixed(0)} m・帯6の記憶が付いた拍 ${remembered || 'なし'}・帯5に着いた拍 ${arrived || 'なし'}・食料値が増えた拍 ${ate || 'なし'}（+${gain.toFixed(1)}）・${beats}拍・終わりの帯${bandAt(a.x, a.y)}・食料値${a.satiety.toFixed(0)}・体力${a.energy.toFixed(0)}・記憶[${a.seaEmpty}]・意図「${a.intent}」${lost ? `・${lost}拍目にいなくなった` : ''}`
    );
  }
}

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
if (!ok) process.exitCode = 1;
