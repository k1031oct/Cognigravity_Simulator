/**
 * 社会・組織の塊の置き換え（2026-12-20 その9）の構造確認。**実走の事例ではない**（位置・霧・依頼・脅威・隊商・施設を強制する）。
 * 実際の QuestBoard.reviewRequests・SocietySystem.processSociety・Venues.noteActivity を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/socialOrgStructureCheck.ts
 *  S. 世界側の集計・裁定なしに、社会の出来事（討伐依頼の発出・引き受け・達成、隊商の守り・損害の記録、施設の結晶化）が人物の知覚・記憶だけで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { reviewRequests } from '../../src/engine/QuestBoard';
import { processSociety } from '../../src/engine/SocietySystem';
import { noteActivity } from '../../src/engine/Venues';
import { perceivesThreat } from '../../src/engine/QuestWitness';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { FOOD_ITEMS } from '../../src/data/foodItems';
import { infoDistance } from '../../src/data/informationChannels';
import { metersToNorm } from '../../src/data/worldScale';
import { THREAT_DEFINITIONS, type ThreatKind } from '../../src/data/threats';
import type { Threat } from '../../src/engine/ThreatSystem';
import type { Quest, Caravan } from '../../src/models/SocietyTypes';
import type { Territory } from '../../src/models/TerritoryTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { homeland } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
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
const counts = state.familyMeter.counts;
const cnt = (k: string): number => counts[`社会組織:${k}`] ?? 0;

const all = [...state.agents].sort((p, q) => p.id - q.id);
const humans = all.filter((a) => a.species === 'human');
const pool = [...humans, ...all.filter((a) => a.species !== 'human')].slice(0, 4);
if (pool.length < 4) throw new Error('個体が足りない（未検証）');
const [A, B, C, D] = pool;
out.push(`（注）tick 5 の人間は ${humans.length} 人。役には ${pool.map((a) => `#${a.id} ${a.species}`).join('、')} を使った（種族は書き換えていない）`);
for (const a of pool) {
  a.age = a.maxAge * 0.3;
  a.energy = 90;
  a.wealth = 50;
  a.task = null;
  a.spatial.mist = 0;
}
// 強制した状態：空間の区切りを外し（nearbyAgents は state.agents を返す）、世界にはこの4人だけを置く
state.agentGrid = null;
state.agents = [A, B, C, D];
state.space.running = false;
state.threats = [];
state.quests = [];
state.caravans = [];
state.noticeBoards = [];
state.organizations = [];
const m = metersToNorm(state.scale, 1);
// 置き場：始まりの土地の中ほど（座標の直書き (0.5, 0.5) は今の地理では峰で、60m 先の獣が目で見えない）
const O = { x: homeland().x + 0.5, y: homeland().y + 0.5 };
const put = (a: WorldAgent, dxM: number, dyM = 0): void => {
  a.x = O.x + dxM * m;
  a.y = O.y + dyM * m;
};
const kind = Object.keys(THREAT_DEFINITIONS)[0] as ThreatKind;
const mkThreat = (id: number, dxM: number): Threat => ({ id, kind, x: O.x + dxM * m, y: O.y, hp: 50, leaderId: null, fed: 0, retreating: false, bornTick: 0, homeY: O.y });
const byId = (): Map<number, WorldAgent> => new Map(state.agents.map((a) => [a.id, a]));
const T1: Territory = { id: 901, x: O.x, y: O.y, radius: 2000 * m, ruinTick: null, memberIds: [A.id, B.id, C.id, D.id], baseName: '試しの里' } as unknown as Territory;
const T2: Territory = { id: 902, x: O.x + 30000 * m, y: O.y, radius: 2000 * m, ruinTick: null, memberIds: [], baseName: '遠くの里' } as unknown as Territory;
state.territories = [T1, T2];
for (const a of pool) a.territoryId = T1.id;
const see = infoDistance(state.scale, 'threatSee') / m;
const deed = infoDistance(state.scale, 'deedSee') / m;

/** 霧（mist=1）の人が知覚しない距離を探す（lo〜hi m）。見つからなければ null */
const hiddenAt = (a: WorldAgent, th: Threat, lo: number, hi: number): number | null => {
  a.spatial.mist = 1;
  for (let d = lo; d <= hi; d += 1) {
    put(a, (th.x - O.x) / m - d);
    if (!perceivesThreat(state, a, th)) return d;
  }
  return null;
};

// S1：ソース
{
  const qb = src('src/engine/QuestBoard.ts');
  const post = fnBody(qb, 'postFromWitnesses');
  const acc = fnBody(qb, 'acceptByChoice');
  const ss = src('src/engine/SocietySystem.ts');
  const follow = fnBody(ss, 'followTasks');
  const ven = src('src/engine/Venues.ts');
  const pv = ven.slice(ven.indexOf('export function processVenues'), ven.indexOf('export function syncFacilityFlags'));
  const att = fnBody(src('src/engine/Attention.ts'), 'pullTo');
  const bm = fnBody(src('src/engine/BeliefMissions.ts'), 'nearestNonMember');
  const inv = fnBody(src('src/engine/CommunityPatterns.ts'), 'invite');
  const mc = fnBody(ss, 'moveCaravans');
  const c = [
    ['発出：byId 全員の距離の走査なし・threatWitness を通る', !/for \(const a of byId\.values\(\)\)/.test(post) && /threatWitness\(/.test(post) && /knowsQuest\(/.test(post)],
    ['引き受け：領域の住人なら掲示板を知る扱い（a.territoryId === q.territoryId）を判断に使わず knowsQuest を通る', /knowsQuest\(/.test(acc) && !/const onBoard/.test(acc)],
    ['討伐の達成：依頼の場所の 250m 内かを見ない・huntWitnesses を通る', !/250\)/.test(follow) && /huntWitnesses\(/.test(follow)],
    ['隊商：守る護衛は perceivesThreat を通る', /perceivesThreat\(state, a, th\)/.test(mc)],
    ['結晶化：processVenues に世界の tick% の判定・全区画の並べ替えがない', !/state\.tick\s*%/.test(pv) && !/\.sort\(/.test(pv) && /crystallizeBy\(state, cell, a\)/.test(ven)],
    ['注意の決め手：pullTo は state.agents・wForce を読まない', !/state\.agents/.test(att) && !/wForce/.test(att) && /a\.contacts/.test(att)],
    ['説法の相手：state.agents を走査せず、perceivesPerson を通る', !/state\.agents/.test(bm) && /perceivesPerson\(state, a, o\)/.test(bm)],
    ['誘い：誘われる側の perceivesPerson(state, o, a) を通る', /perceivesPerson\(state, o, a\)/.test(inv)],
  ] as const;
  for (const [k, v] of c) out.push(`S1. ソース：${k} ${ok(v)}`);
}

// S2：討伐依頼の発出（目撃者の知覚）
{
  const th = mkThreat(7001, 0);
  state.threats = [th];
  put(C, 5000);
  put(D, 6000);
  // B は霧で知覚しない（脅威に近い）、A は霧なしで知覚する（B より遠い）
  const dB = hiddenAt(B, th, 5, Math.floor(see) - 5);
  A.spatial.mist = 0;
  let dA: number | null = null;
  if (dB !== null) for (let d = dB + 1; d < see * 3; d++) {
    put(A, -d);
    if (perceivesThreat(state, A, th)) {
      dA = d;
      break;
    }
  }
  if (dB === null || dA === null) out.push(`S2. 【未検証】霧で知覚しない距離（B）か、知覚する距離（A）が見つからなかった（dB=${dB}、dA=${dA}）`);
  else {
    const before = state.quests.length;
    state.tick = 7;
    reviewRequests(state, byId(), () => undefined, () => undefined);
    const q = state.quests.find((x) => x.kind === 'hunt' && x.targetId === th.id);
    const poster = q?.payer.kind === 'person' ? q.payer.agentId : null;
    out.push(`S2. 霧の B（脅威から ${dB}m、threatSee ${see.toFixed(0)}m の内・知覚 しない）と、知覚する A（${dA}m）：依頼 ${before}→${state.quests.length}、依頼主 #${poster}（A=#${A.id}。距離だけなら B が目撃者） ${ok(poster === A.id)}`);
    // 同じ脅威：A は自分の依頼を知っている → 重ねない。A を遠ざけ、知らない C が知覚すれば重ねて頼む
    state.tick = 27;
    reviewRequests(state, byId(), () => undefined, () => undefined);
    const n1 = state.quests.filter((x) => x.targetId === th.id).length;
    put(A, 9000);
    B.spatial.mist = 0;
    put(B, 9500);
    C.spatial.mist = 0;
    put(C, -3);
    state.tick = 47;
    reviewRequests(state, byId(), () => undefined, () => undefined);
    const n2 = state.quests.filter((x) => x.targetId === th.id).length;
    out.push(`S2b. 依頼主 A が見直しで同じ脅威を見ても重ねない（依頼 ${n1}）。依頼を知らない C（掲示板なし・依頼主が遠い）が知覚すると重ねて頼む（依頼 ${n2}）。世界の「同じ脅威に依頼は1つ」を使わない ${ok(n1 === 1 && n2 === 2)}`);
  }
  state.threats = [];
  state.quests = [];
}

// S3：依頼の引き受け（掲示板の前にいる／依頼主を知覚している）
{
  for (const a of pool) {
    a.spatial.mist = 0;
    a.task = null;
    a.energy = 90;
    a.wealth = 0;
  }
  state.noticeBoards = [{ id: 801, brokerId: D.id, x: O.x, y: O.y, feeRate: 0.1, posted: 1, openedTick: 0 }];
  D.job = 'broker';
  D.wealth = 100;
  put(D, 0);
  const q: Quest = {
    id: 9001, kind: 'gather', poster: '試し', payer: { kind: 'person', agentId: C.id, escrow: 8 }, boardId: 801, territoryId: T1.id, targetId: null,
    x: O.x, y: O.y, reward: 8, slots: 3, takerIds: [], postedTick: state.tick, expiresTick: state.tick + 500, status: 'open', text: '試しの採取',
  };
  state.quests = [q];
  put(C, 20000); // 依頼主は遠い
  put(A, deed - 10); // 掲示板の前（deedSee の内）
  put(B, deed + 2000); // 同じ領域の住人だが掲示板から遠い
  state.tick = 107;
  reviewRequests(state, byId(), (a) => {
    a.task = { kind: 'quest', refId: q.id, x: q.x, y: q.y, until: q.expiresTick, intent: '試し' };
  }, () => undefined);
  out.push(`S3. 掲示板の前（${(deed - 10).toFixed(0)}m）の A は引き受けた ${q.takerIds.includes(A.id) ? 'はい' : 'いいえ'}、同じ領域で掲示板から遠い B は知らず引き受けない ${!q.takerIds.includes(B.id) ? 'はい' : 'いいえ'}（基準なら領域の住人として知っていた） ${ok(q.takerIds.includes(A.id) && !q.takerIds.includes(B.id))}`);
  // 口伝え：依頼主が声の届く内でも、霧で知覚していなければ知らない
  q.boardId = null;
  q.takerIds = [];
  q.status = 'open';
  A.task = null;
  put(C, 0);
  put(A, 30);
  B.spatial.mist = 1;
  let dB: number | null = null;
  for (let d = 31; d < deed; d++) {
    put(B, -d);
    if (!perceivesPerson(state, B, C)) {
      dB = d;
      break;
    }
  }
  state.tick = 127;
  reviewRequests(state, byId(), (a) => {
    a.task = { kind: 'quest', refId: q.id, x: q.x, y: q.y, until: q.expiresTick, intent: '試し' };
  }, () => undefined);
  if (dB === null) out.push(`S3b. 【未検証】霧で依頼主を知覚しない距離が deedSee の内に見つからなかった`);
  else out.push(`S3b. 口伝え：依頼主を知覚する A は引き受けた ${q.takerIds.includes(A.id) ? 'はい' : 'いいえ'}、声の届く内（${dB}m）でも霧で知覚しない B は知らない ${!q.takerIds.includes(B.id) ? 'はい' : 'いいえ'} ${ok(q.takerIds.includes(A.id) && !q.takerIds.includes(B.id))}`);
  state.quests = [];
  state.noticeBoards = [];
  B.spatial.mist = 0;
}


// S4：討伐の達成（引き受け手の知覚）
{
  const setup = (id: number): { q: Quest; th: Threat } => {
    const th = mkThreat(id, 0);
    state.threats = [th];
    const q: Quest = {
      id: id + 1, kind: 'hunt', poster: '試し', payer: { kind: 'person', agentId: C.id, escrow: 6 }, boardId: null, territoryId: T1.id, targetId: th.id,
      x: th.x, y: th.y, reward: 6, slots: 3, takerIds: [A.id, B.id], postedTick: 0, expiresTick: 100000, status: 'taken', text: '試しの討伐',
    };
    state.quests = [q];
    for (const a of [A, B]) {
      a.task = { kind: 'quest', refId: q.id, x: q.x, y: q.y, until: 100000, intent: '依頼を受けて脅威の討伐へ' };
      a.wealth = 0;
    }
    put(C, 20000);
    put(D, 21000);
    return { q, th };
  };
  // 4a：A は知覚、B は霧で知覚しない → 脅威が消える → A だけが果たした
  {
    const { q, th } = setup(7100);
    A.spatial.mist = 0;
    put(A, -20);
    const dB = hiddenAt(B, th, 5, Math.floor(see));
    state.tick = 201;
    processSociety(state);
    const saw = { ...(q.sawTarget ?? {}) };
    state.threats = [];
    state.tick = 202;
    processSociety(state);
    out.push(`S4a. A（知覚）・B（霧で知覚しない ${dB}m）が引き受け、脅威が消えた：達成 ${q.status}、最後に知覚した tick A=${saw[A.id]}・B=${saw[B.id]}、報酬 A ${A.wealth.toFixed(2)}・B ${B.wealth.toFixed(2)} ${ok(dB !== null && q.status === 'done' && A.wealth > 0 && B.wealth === 0)}`);
  }
  // 4b：どちらも知覚しないまま脅威が消える → 世界は達成も失敗も決めない（期限まで務めが続く）
  {
    const { q, th } = setup(7200);
    const dA = hiddenAt(A, th, 5, Math.floor(see));
    const dB = hiddenAt(B, th, 5, Math.floor(see));
    state.tick = 301;
    processSociety(state);
    state.threats = [];
    state.tick = 302;
    processSociety(state);
    const n = cnt('討伐達成:結末を知る引き受け手がいない（姿が消えたが直前まで知覚していない。期限まで務めが続く）');
    out.push(`S4b. 誰も知覚しないまま脅威が消えた（A ${dA}m・B ${dB}m、霧）：依頼 ${q.status}（基準なら 250m の内にいれば達成、いなければその場で失敗）、A の務め ${(A.task as WorldAgent['task'])?.kind ?? 'なし'}、欄 ${n} ${ok(dA !== null && dB !== null && q.status === 'taken' && (A.task as WorldAgent['task'])?.kind === 'quest' && n >= 1)}`);
  }
  // 4c：退いた脅威を B が知覚 → 果たした
  {
    const { q, th } = setup(7300);
    const dA = hiddenAt(A, th, 5, Math.floor(see));
    B.spatial.mist = 0;
    put(B, 1000);
    state.tick = 401;
    processSociety(state);
    th.retreating = true;
    state.tick = 402;
    processSociety(state);
    const mid = q.status;
    put(B, -10);
    state.tick = 403;
    processSociety(state);
    out.push(`S4c. 脅威が退いた。誰も知覚していない間 ${mid}、B が退く脅威を知覚して ${q.status}（報酬 B ${B.wealth.toFixed(2)}・霧の A ${A.wealth.toFixed(2)}、A ${dA}m） ${ok(mid === 'taken' && q.status === 'done' && B.wealth > 0 && A.wealth === 0)}`);
  }
  state.threats = [];
  state.quests = [];
  for (const a of pool) {
    a.task = null;
    a.spatial.mist = 0;
  }
}

// S5：隊商の守りと損害の記録（隊の者の知覚）
{
  const run = (escortMist: number, escortOffM: number): { hp: number; lost: number; lostSeen: number } => {
    const c: Caravan = { id: 5001, fromId: T1.id, toId: T2.id, fromName: '試しの里', toName: '遠くの里', x: O.x, y: O.y, cargo: {}, leaderId: A.id, escortIds: [B.id], departedTick: 0, attacks: 0, lost: 0 };
    c.cargo[FOOD_ITEMS[0].id] = 10;
    state.caravans = [c];
    state.quests = [];
    A.task = { kind: 'caravan', refId: c.id, x: O.x, y: O.y, until: 100000, intent: '試しの隊商' };
    B.task = { kind: 'caravan', refId: c.id, x: O.x, y: O.y, until: 100000, intent: '試しの護衛' };
    // 隊商は一歩（CARAVAN_SPEED）進むので、進んだ後の位置に獣・隊の者を置く
    const step = 0.01 / m;
    const th = mkThreat(7400, step + 60);
    state.threats = [th];
    put(A, 20000); // 率いる者は遠い（知覚しない）
    put(B, step - escortOffM);
    B.spatial.mist = escortMist;
    state.tick = 501;
    processSociety(state);
    const cv = state.caravans[0];
    return { hp: th.hp, lost: cv?.lost ?? -1, lostSeen: cv?.lostSeen ?? 0 };
  };
  // 霧で獣を知覚しない距離（隊商のそば 200m の内）を探す
  let off: number | null = null;
  const step = 0.01 / m;
  const th0 = mkThreat(7499, step + 60);
  B.spatial.mist = 1;
  for (let d = 0; d < 190; d++) {
    put(B, step - d);
    if (!perceivesThreat(state, B, th0)) {
      off = d;
      break;
    }
  }
  const seen = run(0, 0);
  if (off === null) out.push(`S5. 【未検証】霧で獣を知覚しない位置が隊商のそば（200m）の内に見つからなかった。知覚する護衛：獣の体力 50→${seen.hp.toFixed(2)}、奪われた ${seen.lost.toFixed(3)}`);
  else {
    const hid = run(1, off);
    out.push(`S5. そばの護衛が獣を知覚する：獣の体力 50→${seen.hp.toFixed(2)}・奪われた ${seen.lost.toFixed(3)}。霧で知覚しない護衛（隊商から ${off}m、200m の内＝基準なら守っていた）：獣の体力 50→${hid.hp.toFixed(2)}・奪われた ${hid.lost.toFixed(3)}・記録に残る損害（隊の者が知覚した分）${hid.lostSeen.toFixed(3)} ${ok(seen.hp < 50 && seen.lost === 0 && hid.hp === 50 && hid.lost > 0 && hid.lostSeen === 0)}`);
  }
  state.caravans = [];
  state.threats = [];
  for (const a of pool) {
    a.task = null;
    a.spatial.mist = 0;
  }
}

// S6：施設の結晶化（営んだ本人の知覚・記憶）
{
  const SPOT = { x: O.x + 3000 * m, y: O.y };
  const fill = (actor: WorldAgent): void => {
    state.venues.cells = [];
    for (const p of [B, C, D]) noteActivity(state, 'shrine', p, SPOT.x, SPOT.y);
    const cell = state.venues.cells[0];
    cell.n = 29;
    cell.sx = 29 * SPOT.x;
    cell.sy = 29 * SPOT.y;
    noteActivity(state, 'shrine', actor, SPOT.x, SPOT.y);
  };
  const mkVenue = (): void => {
    state.venues.venues = [{ id: 601, kind: 'shrine', x: SPOT.x + 500 * m, y: SPOT.y, generic: '祈りの場', name: '祈りの場', foundedTick: 0, uses: 0, lastUsedTick: state.tick, built: false }];
  };
  for (const p of pool) p.spatial.seen.clear();
  state.tick = 601;
  // 6a：近く（500m）に同じ種類の施設があるが、営んだ本人 A は遠くにいて覚えてもいない → 結晶化する
  mkVenue();
  put(A, 20000);
  fill(A);
  const a1 = state.venues.venues.length;
  // 6b：A が施設をいま見ている → 見送る
  mkVenue();
  A.x = SPOT.x + 500 * m;
  A.y = SPOT.y + 10 * m;
  fill(A);
  const a2 = state.venues.venues.length;
  // 6c：A は遠くにいるが、施設を見えたものの記憶に覚えている → 見送る
  mkVenue();
  put(A, 20000);
  A.spatial.seen.set(1e8 + 601, { key: 1e8 + 601, kind: 'facility', x: SPOT.x + 500 * m, y: SPOT.y, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false } as never);
  fill(A);
  const a3 = state.venues.venues.length;
  out.push(`S6. 区画（量30・営んだ人4）の 500m 先に同じ種類の施設：営んだ本人が知らない → 施設 1→${a1}（基準なら世界の間隔で見送り）、いま見ている → 1→${a2}、覚えている → 1→${a3} ${ok(a1 === 2 && a2 === 1 && a3 === 1)}`);
  // 6d：名は本人の領域の名（本人の領域の内なら）
  state.venues.venues = [];
  A.spatial.seen.clear();
  A.territoryId = T1.id;
  T1.radius = 5000 * m;
  fill(A);
  const n1 = state.venues.venues[0]?.name ?? '';
  state.venues.venues = [];
  A.territoryId = null;
  fill(A);
  const n2 = state.venues.venues[0]?.name ?? '';
  out.push(`S6b. 名：本人の領域の内なら「${n1}」、本人が領域に属していなければ（場所が領域の内でも）「${n2}」 ${ok(n1.startsWith('試しの里') && !n2.startsWith('試しの里'))}`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
