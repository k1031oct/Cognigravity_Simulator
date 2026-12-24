/**
 * 脅威・空間の塊の置き換え（2026-12-20 その10）の構造確認。**実走の事例ではない**（位置・霧・体・巣・荷・関係の記憶を強制する）。
 * 実際の関数（processThreats・processDrops・processWildPredators・raidDen・leaveOffering・processDens・executeSpatialCountermeasure・
 * chooseEscape・processClothingCare・processLifeCycleAndFates・processRebellionAndAttacks・resolveBirth）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/threatSpaceStructureCheck.ts
 *  T. 世界側の集計・裁定なしに、出来事がその場所の個体の知覚・体・経験と場所の物理だけで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged } from '../../src/models/WorldState';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { THREAT_DEFINITIONS } from '../../src/data/threats';
import { addFood } from '../../src/models/EcosystemGrid';
import { localMotive, sensedFrom, type SpawnPlan } from '../../src/engine/ThreatMotive';
import { motive, processThreats, type Threat } from '../../src/engine/ThreatSystem';
import { processDrops } from '../../src/engine/space/SpatialEvents';
import { goodsReach } from '../../src/engine/space/Sight';
import { processWildPredators, type WildIndividual } from '../../src/engine/WildPredators';
import { leaveOffering, processDens, raidDen } from '../../src/engine/space/ThreatDens';
import { executeSpatialCountermeasure } from '../../src/engine/space/SpatialCountermeasures';
import { heardDanger } from '../../src/engine/space/WayTelling';
import { chooseEscape } from '../../src/engine/space/CaveIns';
import { drawnBy } from '../../src/engine/WForces';
import { CARE_INTERVAL, processClothingCare } from '../../src/engine/Exposure';
import { lifeBeats } from '../../src/data/timeScale';
import { ECOLOGY_MACRO_TICK } from '../../src/data/ecologyAndIndustries';
import { processLifeCycleAndFates } from '../../src/engine/FateAndMortalityProcessor';
import { processRebellionAndAttacks } from '../../src/engine/WorldProcesses';
import { resolveBirth } from '../../src/engine/Medicine';
import { skillOf } from '../../src/engine/Skills';
import { learningOf } from '../../src/engine/LearningVectors';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { coarseIndex, type PlacePacket } from '../../src/models/SpaceTypes';
import type { Dwelling } from '../../src/models/NecessityTypes';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const fnBody = (s: string, name: string): string => {
  const i = s.indexOf(`function ${name}`);
  if (i < 0) return '';
  const j = s.indexOf('\nfunction ', i + 10);
  const k = s.indexOf('\nexport function ', i + 10);
  const ends = [j, k].filter((x) => x > 0);
  return s.slice(i, ends.length ? Math.min(...ends) : undefined);
};
const m = metersToNorm(state.scale, 1);
const O = { x: 0.5, y: 0.5 };

// 強制した状態：空間の区切りを外し（nearbyAgents は state.agents を返す）、空間の場は止める（霧は本人の足元の値だけ）。役の人は新しく作る（人間は社会の者）
state.agentGrid = null;
state.space.running = false;
state.threats = [];
state.space.drops = [];
const mk = (species: 'human' | 'highlander' | 'abyssal', dxM: number, dyM = 0): WorldAgent => {
  const a = new WorldAgent(state.nextId++, species, O.x + dxM * m, O.y + dyM * m, state, rng);
  a.x = O.x + dxM * m;
  a.y = O.y + dyM * m;
  a.age = a.maxAge * 0.3;
  a.energy = 90;
  a.spatial.mist = 0;
  a.partnerId = null;
  a.contacts = [];
  return a;
};
const put = (a: WorldAgent, dxM: number, dyM = 0): void => {
  a.x = O.x + dxM * m;
  a.y = O.y + dyM * m;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
};

// T0：ソース
{
  const ts = src('src/engine/ThreatSystem.ts');
  const pt = ts.slice(ts.indexOf('export function processThreats'), ts.indexOf('export function launchFromDen'));
  const tm = src('src/engine/ThreatMotive.ts');
  const wp = src('src/engine/WildPredators.ts');
  const dens = src('src/engine/space/ThreatDens.ts');
  const ev = src('src/engine/space/SpatialEvents.ts');
  const mv = src('src/engine/space/SpatialMovement.ts');
  const wt = src('src/engine/space/WayTelling.ts');
  const cave = fnBody(src('src/engine/space/CaveIns.ts'), 'callHelp');
  const exp = fnBody(src('src/engine/Exposure.ts'), 'processClothingCare');
  const fate = src('src/engine/FateAndMortalityProcessor.ts');
  const wproc = src('src/engine/WorldProcesses.ts');
  const reb = wproc.slice(wproc.indexOf('function rebelTarget'));
  const med = src('src/engine/Medicine.ts');
  const c = [
    ['1 出現：processThreats は motive・prosperity・foodSmell・shareInWater・cognitiveExcess・predatorHunger・lastFedHumans・humans.length を出現に使わず planSpawn・sensedFrom・localMotive を通る',
      !/\bmotive\(|prosperity\(|foodSmell\(|shareInWater\(|cognitiveExcess\(|predatorHunger\(|lastFedHumans/.test(pt.slice(0, pt.indexOf('const byId'))) && !/humans\.length/.test(pt.slice(0, pt.indexOf('const byId'))) && /planSpawn\(/.test(pt) && /sensedFrom\(/.test(pt) && /localMotive\(/.test(pt)],
    ['1 出現：ThreatMotive は state.agents・lastFedHumans・meanHunger・wild.roster を読まない', !/state\.agents|lastFedHumans|meanHunger|wild\.roster/.test(tm)],
    ['2 獲物の体：仕留めた肉を slayer.larder へ addFood しない・leaveCarcass を通る', !/addFood\(slayer/.test(pt) && /leaveCarcass\(/.test(pt)],
    ['4 昇格：WildPredators は knownMemories（人々の記憶の数え上げ）を読まない', !/knownMemories/.test(wp)],
    ['5 巣：raidDen は launchFromDen・denResidents を呼ばない（獣は縄張りに入った荒らす人に気づいて出る）', !/launchFromDen|denResidents/.test(fnBody(dens, 'raidDen'))],
    ['5 巣：leaveOffering は縄張りの内か（territoryOf）を見て、出ている獣（w.out）を除く', /territoryOf\(state, p\)/.test(fnBody(dens, 'leaveOffering')) && /w\.out/.test(fnBody(dens, 'leaveOffering'))],
    ['6 危ない升：SpatialMovement は hazardsFor・hazardsByHome を読まず heardDanger を通る', !/hazardsFor|hazardsByHome/.test(mv) && /heardDanger\(/.test(mv)],
    ['7 救助：callHelp は drawnBy(o.w, a.w)（声の主の今の W）を読まず drawnByMemory を通る', !/drawnBy\(o\.w/.test(cave) && /drawnByMemory\(o, a\.id\)/.test(cave)],
    ['8 拾得：processDrops は goodsReach（荷を見分けられる距離）を通る', /goodsReach\(state, o, d\.x, d\.y\)/.test(fnBody(ev, 'processDrops'))],
    ['10 同居：伴侶の住まいは perceivesPerson か remembersHomeOf を通る', /perceivesPerson\(state, a, partner\)/.test(exp) && /remembersHomeOf\(state, a, partner\.id\)/.test(exp)],
    ['13 塩像：y=0.68 に固定しない', !/0\.68/.test(fate)],
    ['18 反逆者：state.agents.find で襲う相手を選ばず、rebelTarget・目撃者の perceivesPerson を通る', !/state\.agents\.find/.test(wproc.slice(wproc.indexOf('export function processRebellionAndAttacks'))) && /perceivesPerson\(state, a, v\)/.test(reb) && /perceivesPerson\(state, b, a\)/.test(wproc)],
    ['19 治療：presentHealers は互いの perceivesPerson を通る（ソースの確認だけ）', /perceivesPerson\(state, h, of\)/.test(fnBody(med, 'presentHealers')) && /perceivesPerson\(state, of, h\)/.test(fnBody(med, 'presentHealers'))],
    ['20 介助：bestCarer は careLevel の最大を選ばず chooseHealer を通る', !/careLevel/.test(fnBody(med, 'bestCarer')) && /chooseHealer\(of/.test(fnBody(med, 'bestCarer'))],
    ['21 道を教わる：WayTelling は known.size で相手を選ばず perceivesPerson を通る', /perceivesPerson\(state, a, o\)/.test(fnBody(wt, 'askable')) && !/known/.test(fnBody(wt, 'askable'))],
  ] as const;
  for (const [k, v] of c) out.push(`T0. ソース：${k} ${ok(v)}`);
}

// T1：脅威の出現の動機（獣が居る所で嗅いだ人だけ）
{
  const rich = mk('human', 0);
  rich.larder.food.salted_fish = 50;
  const crab: SpawnPlan = { kind: 'twobreath_crab', individuals: null, leader: null, x: O.x, y: O.y, fromDen: false };
  setWorld([rich]);
  const sensed1 = sensedFrom(state, crab);
  const near = localMotive(crab, sensed1, state, 0.2, 0);
  put(rich, (THREAT_DEFINITIONS.twobreath_crab.sense / m) * 1.5);
  const sensed2 = sensedFrom(state, crab);
  const far = localMotive(crab, sensed2, state, 0.2, 0);
  const worldOld = motive(state, 'twobreath_crab', 0.2, 0);
  out.push(`T1. 二息ガニ：蓄えの多い人がカニの知覚の内 → 嗅いだ人 ${sensed1.length}・動機 ${near.toFixed(3)}、知覚の外（世界には同じ蓄え）→ 嗅いだ人 ${sensed2.length}・動機 ${far.toFixed(3)}（以前の世界の集計の動機なら ${worldOld.toFixed(3)}） ${ok(near > 0 && far === 0 && sensed2.length === 0)}`);
  const wolf: WildIndividual = { id: 99001, kind: 'mist_wolf', apex: null, bornTick: 0, hunger: 0.8, out: false, humanHarm: 0, humanKills: 0, denId: null, size: 1, parentId: -1 };
  const plan: SpawnPlan = { kind: 'mist_wolf', individuals: [wolf], leader: wolf, x: O.x, y: 0.3, fromDen: false };
  put(rich, 0, (0.3 - O.y) / m);
  rich.y = 0.3;
  const withPrey = localMotive(plan, sensedFrom(state, plan), state, 0.5, 0.7);
  rich.y = 0.9;
  const noPrey = localMotive(plan, sensedFrom(state, plan), state, 0.5, 0.7);
  wolf.hunger = 0;
  const sated = localMotive(plan, sensedFrom(state, plan), state, 0.5, 0.7);
  out.push(`T1b. 霧狼：自分の飢え 0.8・森の近くの人を嗅ぐ → ${withPrey.toFixed(3)}、嗅げない → ${noPrey.toFixed(3)}（飢えだけで来る）、飢え 0 → ${sated.toFixed(3)} ${ok(withPrey > noPrey && noPrey > 0 && sated === 0)}`);
}

// T2：仕留めた獣の体は場に残り、気づいた人が拾う（8 の拾得を含む）
{
  // 塩食いウツボの動ける高さ（rangeY）の内で仕留める
  const Y = (0.7 - O.y) / m;
  const hunter = mk('human', 0, Y);
  const near = mk('abyssal', 2000, Y);
  const fogged = mk('abyssal', 2100, Y);
  setWorld([hunter, near, fogged]);
  const def = THREAT_DEFINITIONS.salt_eel;
  const th: Threat = { id: 88001, kind: 'salt_eel', x: O.x + 5 * m, y: 0.7, hp: 0, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: O.y, lastHitBy: hunter.id, maxHp: def.hp, size: 1 };
  state.threats = [th];
  const meat0 = hunter.larder.food.meat;
  processThreats(state, rng, 0.5, 0);
  const drops = state.space.drops.filter((d) => d.carcass);
  out.push(`T2. 仕留めた（最後の一撃 #${hunter.id}）：最後の一撃者の肉 ${meat0.toFixed(2)}→${hunter.larder.food.meat.toFixed(2)}（一括で入らない）、場に残った体 ${drops.length}（肉 ${drops[0]?.amount.toFixed(2)}） ${ok(hunter.larder.food.meat === meat0 && drops.length === 1)}`);
  // 最後の一撃者は離れ、体から 10m の海の民と 40m の海の民（どちらも霧）。40m の人は霧で荷を見分けられない
  put(hunter, 3000, Y);
  near.x = drops[0].x + 10 * m;
  near.y = drops[0].y;
  fogged.x = drops[0].x + 40 * m;
  fogged.y = drops[0].y;
  fogged.spatial.mist = 1;
  const reachFog = goodsReach(state, fogged, drops[0].x, drops[0].y) / m;
  near.spatial.mist = 1;
  const reachNear = goodsReach(state, near, drops[0].x, drops[0].y) / m;
  state.tick += 3;
  // 近い人を外して、霧の人だけが拾える距離にいる状態
  setWorld([hunter, fogged]);
  const meatF0 = fogged.larder.food.meat;
  processDrops(state);
  const stillThere = state.space.drops.some((d) => d.carcass);
  setWorld([hunter, near, fogged]);
  processDrops(state);
  out.push(`T2b. 霧の海の民（体から ${(Math.hypot(fogged.x - drops[0].x, fogged.y - drops[0].y) / m).toFixed(0)}m、荷を見分けられる ${reachFog.toFixed(0)}m・拾える 60m の内）は気づかず拾わない（体は残る ${stillThere}・肉 ${meatF0.toFixed(2)}→${fogged.larder.food.meat.toFixed(2)}）。体から ${(Math.hypot(near.x - drops[0].x, near.y - drops[0].y) / m).toFixed(0)}m の海の民（見分けられる ${reachNear.toFixed(0)}m）が拾った：肉 ${near.larder.food.meat.toFixed(2)}、体の残り ${state.space.drops.filter((d) => d.carcass).length} ${ok(stillThere && fogged.larder.food.meat === meatF0 && near.larder.food.meat > 0 && state.space.drops.filter((d) => d.carcass).length === 0 && reachFog < 60)}`);
}

// T3：特異点獣への昇格（獣自身の体と経験だけ）
{
  const w: WildIndividual = { id: 88101, kind: 'mist_wolf', apex: null, bornTick: state.tick - lifeBeats(2500), hunger: 0.2, out: false, humanHarm: 100, humanKills: 0, denId: null, size: 1, parentId: -1 };
  state.wild.roster = state.wild.roster.filter((x) => x.apex === null && x.id !== w.id).concat([w]);
  const told = state.agents.filter((a) => a.knownMemories.threat?.packet.subject === w.id).length;
  const t0 = state.tick;
  state.tick = Math.ceil(state.tick / ECOLOGY_MACRO_TICK) * ECOLOGY_MACRO_TICK;
  processWildPredators(state, rng);
  state.tick = t0;
  out.push(`T3. 長く生き人を襲った霧狼（語っている人 ${told} 人）：昇格 ${w.apex ?? 'なし'}（以前は語っている人が5人以上要った） ${ok(w.apex === 'rock_devourer' && told === 0)}`);
  state.wild.roster = state.wild.roster.filter((x) => x.id !== w.id);
}

// T5：巣（荒らす・供え物）
{
  const p = state.space.places.find((q) => q.kind === 'cave' || q.kind === 'ruin') as PlacePacket | undefined;
  if (!p) out.push('T5. 洞窟・遺跡がない（未検証）');
  else {
    const savedNest = p.nest;
    p.nest = { kind: 'mist_wolf', since: state.tick, raidedTick: -1, raiderId: null, fedUntil: -1 };
    const r1: WildIndividual = { id: 88201, kind: 'mist_wolf', apex: null, bornTick: 0, hunger: 0.6, out: false, humanHarm: 0, humanKills: 0, denId: p.id, size: 1, parentId: -1 };
    const r2: WildIndividual = { ...r1, id: 88202, out: true };
    const savedRoster = state.wild.roster;
    state.wild.roster = [r1, r2];
    const A = mk('human', 0);
    A.x = p.x + p.radius + 700 * m;
    A.y = p.y;
    A.spatial.dens.set(p.id, p.nest.since);
    setWorld([A]);
    state.threats = [];
    const ok1 = raidDen(state, A, state.tick + 100);
    const launchedFar = state.threats.length;
    const raidedFar = p.nest.raidedTick;
    // 縄張りの中へ入る
    A.x = p.x + p.radius + 100 * m;
    processDens(state, rng);
    const raidedIn = p.nest.raidedTick;
    out.push(`T5. 巣を荒らすと決めた人が巣の縁から 700m（縄張りの外・対策の届く内）：決めた ${ok1}、すぐ出た獣 ${launchedFar}・獣が気づいた tick ${raidedFar}。縄張り（縁から 100m）に入ると獣が気づく：${raidedIn}（=${state.tick}） ${ok(ok1 && launchedFar === 0 && raidedFar === -1 && raidedIn === state.tick)}`);
    // 供え物
    p.nest.raidedTick = -1;
    A.x = p.x + p.radius + 700 * m;
    addFood(A.larder, 'salted_fish', 5);
    const f0 = A.larder.food.salted_fish;
    const h0 = r1.hunger;
    const offFar = leaveOffering(state, A, state.tick + 100);
    const fFar = A.larder.food.salted_fish;
    A.x = p.x + p.radius + 100 * m;
    const offIn = leaveOffering(state, A, state.tick + 100);
    out.push(`T5b. 供え物：縄張りの外では置けない（${offFar}・手元の食料 ${f0.toFixed(1)}→${fFar.toFixed(1)}）。中では置ける（${offIn}）：巣にいる獣の飢え ${h0.toFixed(2)}→${r1.hunger.toFixed(2)}、出ている獣 ${r2.hunger.toFixed(2)}（変わらない） ${ok(!offFar && fFar === f0 && offIn && r1.hunger < h0 && r2.hunger === 0.6)}`);
    state.wild.roster = savedRoster;
    p.nest = savedNest;
  }
}

// T6：危ない升は人から聞いて伝わる（21 の道を教わるを含む）
{
  const A = mk('human', 0);
  const B = mk('human', 100);
  const C = mk('human', 150);
  const D = mk('human', 120);
  const cell = coarseIndex(0.2, 0.2);
  for (const x of [B, C, D]) {
    x.spatial.memories = [{ kind: 'astray', cell, x: 0.2, y: 0.2, tick: state.tick }];
    for (let k = 0; k < 10; k++) x.spatial.known.set(1000 + k, 5);
  }
  // 世界の区画の記録に危ない升があっても（以前なら近隣の人に配られた）、A は聞いていない
  state.space.hazardsByHome = { 0: [cell] };
  const before = heardDanger(state, A, cell);
  setWorld([A, B, C, D]);
  // D は A から見えない（遮る物がないので、霧の A から 120m は…見えるため、D を遠ざける）
  put(D, 290);
  A.spatial.mist = 1;
  const seesD = perceivesPerson(state, A, D);
  A.spatial.mist = 0;
  const r1 = executeSpatialCountermeasure(state, 'learn_way', A, 10);
  const after1 = heardDanger(state, A, cell);
  put(B, 5000);
  const r2 = executeSpatialCountermeasure(state, 'learn_way', A, 10);
  const after2 = heardDanger(state, A, cell);
  const tellers = [...(A.spatial.heardHazards.get(cell)?.keys() ?? [])];
  out.push(`T6. 世界の区画に危ない升があっても聞いていない A は危ないと見ない（${before}）。いちばん近い知覚した B に尋ねる（${r1}）→ 1人から聞いた（${after1}）、B が去って C に尋ねる（${r2}）→ 2人から聞いて危ないと見る（${after2}、話した人 ${tellers.join('・')}） ${ok(!before && r1 === true && !after1 && after2 && tellers.length === 2 && !tellers.includes(D.id))}（参考：霧の A は 290m の D を知覚 ${seesD}）`);
  state.space.hazardsByHome = {};
}

// T7：救助の声に向かうかは、聞いた本人の接触の記憶で
{
  const T = mk('human', 0);
  const P = mk('human', 30);
  const Q = mk('human', 40);
  setWorld([T, P, Q]);
  const pl = state.space.places[0];
  T.spatial.trapped = { placeId: pl.id, x: T.x, y: T.y, since: state.tick, pinned: 0.5, mode: null, modeUntil: -1, helped: false };
  P.contacts = [{ fromId: T.id, s: 0.5, pull: 0.6, push: 0.1, influence: 0, strength: 1, refreshed: state.tick, via: 'talk' }];
  Q.contacts = [];
  Q.w = [...T.w] as typeof T.w;
  const qWouldOld = drawnBy(Q.w, T.w);
  P.spatial.rescue = null;
  Q.spatial.rescue = null;
  chooseEscape(state, T, 'call', 10);
  out.push(`T7. 閉じ込められた人の声：接触の記憶で引かれる P は向かう（${P.spatial.rescue !== null}）、記憶のない Q は向かわない（${Q.spatial.rescue !== null}。以前なら今の W で引かれ ${qWouldOld}） ${ok(P.spatial.rescue !== null && Q.spatial.rescue === null && qWouldOld)}`);
  T.spatial.trapped = null;
}

// T10：伴侶の住まいへの同居（住まいを知っている時だけ）
{
  const A = mk('human', 0);
  const B = mk('human', 5000);
  A.partnerId = B.id;
  B.partnerId = A.id;
  A.dwelling = null;
  const d: Dwelling = { x: B.x, y: B.y, integrity: 1, species: 'human', builtTick: state.tick, fatigue: 0, sign: 0, noticedSign: 0 } as unknown as Dwelling;
  B.dwelling = d;
  B.homeX = B.x;
  B.homeY = B.y;
  A.spatial.seen.clear();
  setWorld([A, B]);
  const t0 = state.tick;
  state.tick = Math.ceil(state.tick / CARE_INTERVAL) * CARE_INTERVAL + (A.id % CARE_INTERVAL);
  processClothingCare(state);
  const sharedFar = A.dwelling === d;
  put(B, 50);
  state.tick += CARE_INTERVAL;
  processClothingCare(state);
  const sharedNear = A.dwelling === d;
  state.tick = t0;
  out.push(`T10. 伴侶が 5000m 先（知覚せず住まいの記憶もない）：共に住まない（${!sharedFar}）。伴侶を知覚すると共に住む（${sharedNear}） ${ok(!sharedFar && sharedNear)}`);
}

// T13：塩像は倒れたその場所に立つ
{
  const A = mk('human', 0, 0);
  A.y = 0.3;
  A.wealth = 140;
  setWorld([A]);
  const n0 = state.statues.length;
  processLifeCycleAndFates(state, rng);
  const s = state.statues[state.statues.length - 1];
  out.push(`T13. 富の閾値を超えた人（y=0.30）：塩像 ${n0}→${state.statues.length}、立った所 y=${s?.y.toFixed(2)}（以前は 0.68 に固定） ${ok(state.statues.length === n0 + 1 && Math.abs((s?.y ?? 0) - 0.3) < 1e-9)}`);
}

// T18：反逆者は知覚した同族を襲い、見た者だけが鎮まる
{
  const R = mk('highlander', 0);
  const V = mk('highlander', 300);
  const W = mk('highlander', 0, 400);
  for (const x of [R, V, W]) x.spatial.mist = 1;
  R.isRebel = true;
  R.rebellion = 50;
  R.attackCooldown = 0;
  V.rebellion = 30;
  W.rebellion = 30;
  setWorld([R, V, W]);
  const seesV = perceivesPerson(state, R, V);
  const e0 = V.energy;
  processRebellionAndAttacks(state);
  const hitFar = V.energy < e0;
  put(V, 20);
  processRebellionAndAttacks(state);
  const hitNear = V.energy < e0;
  out.push(`T18. 霧の反逆者：0.06 の内（300m）でも知覚しない同族は襲わない（知覚 ${seesV}・襲った ${hitFar}）。20m の同族は襲う（${hitNear}）。0.09 の内で見ていない W は鎮まらない（反逆 30→${W.rebellion}）、襲われて見た V は鎮まる（30→${V.rebellion}） ${ok(!seesV && !hitFar && hitNear && W.rebellion === 30 && V.rebellion < 30)}`);
}

// T20：お産の介助者は産む母が頼る人（最も習熟の高い医療職の割り当てではない）
{
  const M = mk('human', 0);
  const H1 = mk('human', 10);
  const H2 = mk('human', 12);
  H1.job = 'apothecary';
  H2.job = 'apothecary';
  skillOf(H1, 'apothecary').level = 0.3;
  skillOf(H2, 'apothecary').level = 0.9;
  learningOf(M).preferredHealerId = H1.id;
  setWorld([M, H1, H2]);
  const e1 = H1.energy;
  const e2 = H2.energy;
  resolveBirth(state, M, 40);
  out.push(`T20. 産む母が頼ると決めた H1（習熟 0.3）と、その場の H2（習熟 0.9）：介助したのは H1（体力 ${e1}→${H1.energy}）、H2 は介助していない（${e2}→${H2.energy}。以前なら習熟の最も高い H2） ${ok(H1.energy < e1 && H2.energy === e2)}`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
