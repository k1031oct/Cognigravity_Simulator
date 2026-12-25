/**
 * 構造確認（測定のみ。src は書き換えない）：海の民の大結晶との同期は、大結晶のそばにいること（2026-12-26 判断）
 *
 *   S1. 距離の境目：59m は同期する（濁り +0.14 と知識の預け・受け取り）、61m は同期しない。離れた深い段 0.88・浅い段 0.66 でもどちらも起きない
 *   S2. 段を問わない：故郷・接触した相手への注意・越境中・残留・反抗・伴侶あり・老い（葬送）で、そばなら両方立ち、離れていれば両方立たない。
 *       濁りは判断（decideOne）と同期を合わせて1拍にちょうど1回
 *   S3. 他の種族（人間・山の民）はそばにいても立たない
 *   S4. 行き先：故郷の周期の海の民は大結晶へ向く（押す力が止まる距離の内では少し先）。山の民・人間・越境中・反抗・伴侶ありの海の民は向かない。
 *       帰還中・生理の線以下なら故郷の帯
 *   S5. 実際に歩いて着く：創世の海の民が実際に生まれた所のうち、大結晶に最も近い所・距離の中央の所・最も遠い所から、海の民1人を世界の拍で進め、60m の内に入った拍から同期が立ち、外の拍では立たない
 *   S6. 大結晶の位置をメモリ上で動かすと、同期の場所と行き先も付いてくる
 *
 * 個体は状態を強制して置く（**実走の事例ではない**。S5 の歩みだけは世界の拍をそのまま進める）。
 * 使い方: npx tsx scripts/emergence/crystalSyncStructureCheck.ts
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { computeEnvClocks, type SimulationWorldState } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { bodyTermsOf, tidePhaseOf } from '../../src/models/BodyTerms';
import { decideOne, type JudgeTrace } from '../../src/models/OneJudgment';
import { generateGeography, levelOf, nearestAtLevel, useGeography } from '../../src/models/Geography';
import { VECTOR_DIMS, type Hypothesis } from '../../src/models/LearningTypes';
import { learningOf } from '../../src/engine/LearningVectors';
import { atGreatCrystal, processGreatCrystal } from '../../src/engine/GreatCrystal';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { feltClimate } from '../../src/engine/space/Perception';
import { AT_VENUE_M } from '../../src/engine/Venues';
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
const NOISE = 0.14;
/** 知識の番（20拍）を二巡 */
const TURNS = 40;

for (const seed of SEEDS) {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const state: SimulationWorldState = engine.getState();
  useGeography(seed);
  const M = state.scale.sizeM;
  const rng = new SeededRandom(seed);
  const env = computeEnvClocks(state);
  const gc = state.greatCrystal;
  const home = generateGeography(seed).homeland;
  const initialAgents = state.agents;
  /** 創世の民の生まれた所（世界を進める前の位置） */
  const birthPlaces = new Map(initialAgents.map((a) => [a, { x: a.x, y: a.y }]));
  const distM = (p: P): number => Math.hypot(p.x - gc.x, p.y - gc.y) * M;
  /** 大結晶から始まりの土地の中ほどへ向かう向きに m 離れた点（世界の縁の外へ出ないように） */
  const toward = (m: number): P => {
    const dx = home.x + 0.5 - gc.x;
    const dy = home.y + 0.5 - gc.y;
    const d = Math.hypot(dx, dy);
    return { x: gc.x + (dx / d) * (m / M), y: gc.y + (dy / d) * (m / M) };
  };
  const farDeep = nearestAtLevel(gc.x + 2, gc.y, 0.88);
  const shallow = nearestAtLevel(gc.x, gc.y, 0.66);

  const make = (species: WorldAgent['species'], p: P): WorldAgent => {
    const a = new WorldAgent(state.nextId++, species, p.x, p.y, state, rng);
    Object.assign(a, { x: p.x, y: p.y, age: 1, energy: 90, satiety: 90, noise: 10, isRebel: false, cycleState: 'home', partnerId: null, homeward: null, forage: null, bondWith: [], job: null, task: null, mission: null });
    a.lastCyclePhase = tidePhaseOf(bodyTermsOf(a), feltClimate(a, env).tide);
    return a;
  };
  const hypothesis = (): Hypothesis => {
    const id = state.learning.nextId++;
    return { id, lineage: id, problem: new Array(VECTOR_DIMS).fill(0), unit: 'murk', provider: false, factor: 'held_murk', counter: 'drink_mist_water', trials: 3, userOk: 0, userNg: 0, directOk: 3, selfOnlyOk: 0, window: 120, prior: 0, heardFrom: null, formedTick: 0, lastUsedTick: 0 };
  };
  /** 預ける者と受け取る者の組（種族と置き場と身体の状態は同じ） */
  const pair = (species: WorldAgent['species'], p: P, set: (a: WorldAgent) => void = () => {}): [WorldAgent, WorldAgent] => {
    gc.records = [];
    const teacher = make(species, p);
    const learner = make(species, p);
    for (const a of [teacher, learner]) set(a);
    learningOf(teacher).hypotheses.push(hypothesis());
    learningOf(learner).problems.push({ vec: new Array(VECTOR_DIMS).fill(0), unit: 'murk', tick: 0, x: p.x, y: p.y, resolved: false });
    state.agents = [teacher, learner] as typeof state.agents;
    state.agentGrid = null;
    return [teacher, learner];
  };
  const decide = (a: WorldAgent): { aim: P; stage: string } => {
    const felt = feltClimate(a, env);
    const trace: JudgeTrace = { stage: '', ground: '' };
    const aim = decideOne({ agent: a, env, state, rng, tide: felt.tide, mist: felt.mist, body: bodyTermsOf(a) }, trace);
    return { aim, stage: trace.stage };
  };
  /** 同期を1拍回して濁りの増えを返し、続けて番を二巡させて知識の預け・受け取りを数える */
  const sync = (agents: WorldAgent[], before: number[]): { noise: number[]; dep: number; rec: number; got: boolean } => {
    const d0 = state.speciesTraits.crystalDeposits;
    const r0 = state.speciesTraits.crystalReceipts;
    processGreatCrystal(state);
    state.tick++;
    const noise = agents.map((a, i) => a.noise - before[i]);
    for (let k = 1; k < TURNS; k++) {
      processGreatCrystal(state);
      state.tick++;
    }
    return { noise, dep: state.speciesTraits.crystalDeposits - d0, rec: state.speciesTraits.crystalReceipts - r0, got: agents.some((a) => a.learning!.hypotheses.some((h) => h.fromCrystal)) };
  };
  const once = (n: number): boolean => Math.abs(n - NOISE) < 1e-9;
  const both = (r: ReturnType<typeof sync>): boolean => r.noise.every(once) && r.dep > 0 && r.rec > 0 && r.got;
  const neither = (r: ReturnType<typeof sync>): boolean => r.noise.every((n) => n === 0) && r.dep === 0 && r.rec === 0 && !r.got;
  const show = (r: ReturnType<typeof sync>): string => `濁り ${r.noise.map((n) => `+${n.toFixed(2)}`).join('/')}・預け ${r.dep}・受け取り ${r.rec}`;

  // S1
  for (const [label, p, inside] of [
    ['59m', toward(59), true],
    ['61m', toward(61), false],
    ['離れた段0.88', farDeep, false],
    ['浅い段0.66', shallow, false],
  ] as [string, P, boolean][]) {
    const agents = pair('abyssal', p);
    const r = sync(agents, agents.map((a) => a.noise));
    check(`S1. シード${seed} ${label}`, inside ? both(r) : neither(r), `大結晶から ${distM(p).toFixed(1)} m・段 ${levelOf(p).toFixed(3)}・${inside ? '同期する' : '同期しない'}はず：${show(r)}`);
  }

  // S2
  const conditions: [string, string, (a: WorldAgent) => void][] = [
    ['故郷', '故郷の帯', () => {}],
    ['注意（接触の記憶あり）', '接触した相手への注意（故郷の周期の海の身体）', (a) => // 最後に見た場所は 300 m 先（本人の足元だと「着いて相手がいない」になり注意をやめる）。相手はいないので見えない
    (a.bondWith = [{ id: -1, v: 5, t: state.tick, x: a.x + 300 / M, y: a.y, seen: state.tick }])],
    ['越境中', '越境中', (a) => Object.assign(a, { cycleState: 'excursion', excursionStart: state.tick })],
    ['残留', '越境中', (a) => Object.assign(a, { cycleState: 'stranded', excursionStart: state.tick })],
    ['反抗', '反抗（伴侶のない時）', (a) => (a.isRebel = true)],
    ['伴侶あり', '伴侶との暮らし', (a) => (a.partnerId = -1)],
    ['老い（葬送）', '終わりの身体', (a) => (a.age = a.maxAge * 0.9)],
  ];
  for (const [label, expected, set] of conditions) {
    for (const [where, p, inside] of [
      ['そば（30m）', toward(30), true],
      ['離れた所', farDeep, false],
    ] as [string, P, boolean][]) {
      const agents = pair('abyssal', p, set);
      const before = agents.map((a) => a.noise);
      const stages = agents.map((a) => decide(a).stage);
      const r = sync(agents, before);
      check(`S2. シード${seed} ${label}・${where}`, stages.every((s) => s === expected) && (inside ? both(r) : neither(r)), `段「${stages.join('」「')}」・${show(r)}`);
    }
  }

  // S3
  for (const species of ['human', 'highlander'] as const) {
    const agents = pair(species, { x: gc.x, y: gc.y });
    const r = sync(agents, agents.map((a) => a.noise));
    check(`S3. シード${seed} ${species}`, agents.every((a) => atGreatCrystal(state, a)) && neither(r), `大結晶の所（${distM(agents[0]).toFixed(1)} m）：${show(r)}`);
  }

  // S4
  {
    const at = (a: P, b: P): boolean => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
    const run = (species: WorldAgent['species'], p: P, set: (a: WorldAgent) => void = () => {}): { a: WorldAgent; aim: P; stage: string } => {
      const a = make(species, p);
      set(a);
      state.agents = [a] as typeof state.agents;
      state.agentGrid = null;
      return { a, ...decide(a) };
    };
    const got = (d: { a: WorldAgent; aim: P; stage: string }): string => `段「${d.stage}」・意図「${d.a.intent}」・行き先は大結晶から ${distM(d.aim).toFixed(1)} m`;
    const from = toward(1000);
    const far = run('abyssal', from);
    check(`S4. シード${seed} 故郷の海の民（1000m）`, far.stage === '故郷の帯' && at(far.aim, gc) && far.a.intent === '深海大結晶のそばへ向かう', got(far));
    const near = run('abyssal', toward(80));
    const beyond = TARGET_PUSH_STOP * M;
    check(`S4. シード${seed} 故郷の海の民（80m、押す力が止まる距離の内）`, near.stage === '故郷の帯' && Math.abs(distM(near.aim) - beyond) < 1e-6, `${got(near)}（少し先＝${beyond.toFixed(1)} m）`);
    const here = run('abyssal', toward(30));
    check(`S4. シード${seed} 故郷の海の民（30m）`, at(here.aim, gc) && here.a.intent === '深海大結晶と記憶振動を同期', got(here));
    for (const [label, species, set] of [
      ['山の民', 'highlander', undefined],
      ['人間', 'human', undefined],
      ['越境中の海の民', 'abyssal', (a: WorldAgent) => Object.assign(a, { cycleState: 'excursion', excursionStart: state.tick })],
      ['反抗の海の民', 'abyssal', (a: WorldAgent) => (a.isRebel = true)],
      ['伴侶ありの海の民', 'abyssal', (a: WorldAgent) => (a.partnerId = -1)],
    ] as [string, WorldAgent['species'], ((a: WorldAgent) => void) | undefined][]) {
      const d = run(species, from, set);
      check(`S4. シード${seed} ${label}`, distM(d.aim) > AT_VENUE_M && d.a.intent !== '深海大結晶のそばへ向かう', got(d));
    }
    for (const [label, set] of [
      ['食料値10', (a: WorldAgent) => (a.satiety = 10)],
      ['体力30', (a: WorldAgent) => (a.energy = 30)],
      ['帰還の回復の途中（食料値40）', (a: WorldAgent) => Object.assign(a, { satiety: 40, homeward: { start: state.tick, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' } })],
    ] as [string, (a: WorldAgent) => void][]) {
      const d = run('abyssal', from, set);
      const band = nearestAtLevel(from.x, from.y, bodyTermsOf(d.a).homeBandLevel!);
      check(`S4. シード${seed} 故郷の海の民・${label}`, d.stage === '故郷の帯' && at(d.aim, band) && d.a.intent === '故郷の海の深みへ食べに戻る', `${got(d)}（故郷の帯の所 (${band.x.toFixed(3)}, ${band.y.toFixed(3)})）`);
    }
  }
  state.agents = initialAgents;

  // S6（S5 は別の世界を進めるので後）
  {
    const old = { x: gc.x, y: gc.y };
    const moved = toward(500);
    gc.x = moved.x;
    gc.y = moved.y;
    const atOld = pair('abyssal', old);
    const rOld = sync(atOld, atOld.map((a) => a.noise));
    const atNew = pair('abyssal', moved);
    const rNew = sync(atNew, atNew.map((a) => a.noise));
    const walker = make('abyssal', old);
    state.agents = [walker] as typeof state.agents;
    const d = decide(walker);
    check(`S6. シード${seed}`, neither(rOld) && both(rNew) && Math.abs(d.aim.x - moved.x) < 1e-9 && Math.abs(d.aim.y - moved.y) < 1e-9, `大結晶を 500 m 動かす：元の所 ${show(rOld)}／動かした先 ${show(rNew)}／元の所の海の民の行き先は動かした先=${Math.abs(d.aim.x - moved.x) < 1e-9}`);
    gc.x = old.x;
    gc.y = old.y;
  }

  // S5：新しい世界に海の民を1人だけ置き、拍をそのまま進める。拍の前にほかの個体（湧き・誕生）は取り除き、同期の拍の数が本人のものだけになるようにする
  const births = initialAgents.filter((a) => a.species === 'abyssal').map((a) => birthPlaces.get(a)!).sort((a, b) => distM(a) - distM(b));
  for (const [label, p] of [['最も近い', births[0]], ['中央の', births[births.length >> 1]], ['最も遠い', births[births.length - 1]]] as [string, P][]) {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
    const st = e.getState();
    useGeography(seed);
    const c = st.greatCrystal;
    const d = (a: P): number => Math.hypot(a.x - c.x, a.y - c.y) * M;
    const a = new WorldAgent(st.nextId++, 'abyssal', p.x, p.y, st, new SeededRandom(seed));
    Object.assign(a, { x: p.x, y: p.y, age: 1, energy: 90, satiety: 90, noise: 0, isRebel: false, cycleState: 'home' });
    a.lastCyclePhase = tidePhaseOf(bodyTermsOf(a), feltClimate(a, computeEnvClocks(st)).tide);
    learningOf(a).hypotheses.push(hypothesis());
    st.agents.splice(0, st.agents.length, a);
    const startDist = d(a);
    const count = (): number => Number(meterOf(st).causal['crystal:同期した拍'] ?? 0);
    let arrived = 0;
    let synced = 0;
    let inside = 0;
    let mismatch = 0;
    let depositBefore = 0;
    let lost = 0;
    /** 着けない時の打ち切り。着いた後は番の二巡（TURNS 拍）を見て終わる */
    const LIMIT = 240;
    let beats = 0;
    for (let b = 1; b <= LIMIT && !(arrived && b > arrived + TURNS); b++) {
      beats = b;
      st.agents.splice(0, st.agents.length, a);
      const c0 = count();
      stepBeat(e);
      if (!st.agents.includes(a)) {
        lost = b;
        break;
      }
      const here = d(a) <= AT_VENUE_M;
      const up = count() - c0;
      if (here) inside++;
      if (here && !arrived) arrived = b;
      if (up > 0 && !synced) synced = b;
      if (up !== (here ? 1 : 0)) mismatch++;
      if (!arrived) depositBefore = st.speciesTraits.crystalDeposits;
    }
    check(
      `S5. シード${seed} ${label}所`,
      arrived > 0 && synced === arrived && mismatch === 0 && depositBefore === 0 && st.speciesTraits.crystalDeposits > 0 && !lost,
      `出発 ${startDist.toFixed(0)} m（段 ${levelOf(p).toFixed(3)}） → 60m の内に入った拍 ${arrived || 'なし'}・同期が立った最初の拍 ${synced || 'なし'}・${beats}拍のうち内にいた ${inside} 拍・内外と同期が食い違った拍 ${mismatch}・着く前の預け ${depositBefore}・全部の預け ${st.speciesTraits.crystalDeposits}・終わりの距離 ${d(a).toFixed(0)} m・段 ${levelOf(a).toFixed(3)}・食料値 ${a.satiety.toFixed(0)}${lost ? `・${lost}拍目にいなくなった` : ''}`
    );
  }
}

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
if (!ok) process.exitCode = 1;
