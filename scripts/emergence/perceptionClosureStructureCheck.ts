/**
 * 知覚・記憶に閉じる追加修正（2026-12-19）の構造確認。**実走の事例ではない**（状態・位置・霧・建物を強制する）。
 * 実際の reactToThreats／threatSense／processCommunities／processClothingCare／processRecordedMedia／processSociety を通す。
 * 使い方: npx tsx scripts/emergence/perceptionClosureStructureCheck.ts
 *  J. 脅威：遮蔽の内側の脅威（音も届かない）へは直接反応しない／音・振動で知覚した脅威へは反応できる／見えない脅威への反応は記録の場所のまま
 *  K. 共同体：知覚していない相手とは加入しない／離脱は本人の知る居場所（最後に見た場所）で決め、仲間の今の位置は使わない
 *  L. 親族：知覚・保持していない親の住まいを、自分の住まいを建てる判断に使わない。家族の採り場・聞き伝え・担い手・親の蓄えの経路のソース検査
 *  M. 記録：読み手は記録に残る書いた時点の W だけを読む（書き手が生きていて W が変わっても、今の W は読まない）
 *  N. 護衛：隊商が着いた時、そばに居合わせない引き受け手には支払わない
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
import { CONTACT_STRENGTH_CAP } from '../../src/models/RelationTypes';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { reactToThreats } from '../../src/engine/ThreatReaction';
import { threatSense } from '../../src/engine/ThreatPerception';
import { refreshBlockers } from '../../src/engine/space/Occlusion';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { processCommunities, type Community } from '../../src/engine/CommunityPatterns';
import { CARE_INTERVAL, processClothingCare } from '../../src/engine/Exposure';
import { processRecordedMedia, inscribe } from '../../src/engine/RecordedMedia';
import { processSociety } from '../../src/engine/SocietySystem';
import { calcAffinity } from '../../src/utils/math';
import { THREAT_SENSE_SIZE } from '../../src/data/threatSenses';
import { newPacket } from '../../src/engine/InformationPropagation';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { Threat } from '../../src/engine/ThreatSystem';
import type { Caravan, Quest } from '../../src/models/SocietyTypes';
import { homeland } from '../../src/models/Geography';
import { reviewTerritories } from '../../src/engine/TerritorySystem';
import { SETTLEMENT_FOUND_POP } from '../../src/data/territories';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const M = state.scale.sizeM;
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const all = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B, C, D] = all;
if (!A || !B || !C || !D) throw new Error('個体が足りない（未検証）');
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;
const env = computeEnvClocks(state);

function prep(x: WorldAgent, species: WorldAgent['species']): void {
  x.species = species; x.partnerId = null; x.energy = 80; x.satiety = 90; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.independent = true; x.genesis = 'climbed';
  x.age = Math.floor(x.maxAge * 0.3); x.bondWith = []; x.contacts = []; x.expectations = []; x.knownMemories = {}; x.altMemories = {};
  x.w = [0.2, 0.2, 0.2, 0.6]; x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.spatial.raidUntil = 0; x.spatial.avoidBeastUntil = 0;
  x.spatial.interpreterId = null; x.homeward = null; x.forage = null; x.grievance = 0; x.dwelling = null; x.motherId = -1; x.fatherId = -1;
  (x.spatial as { trapped: unknown }).trapped = null;
}
function place(mist: number, ...xs: [WorldAgent, number, number][]): void {
  for (const [x, px, py] of xs) {
    x.x = px; x.y = py; x.homeX = px; x.homeY = py; x.spatial.mist = mist;
  }
  state.agents = xs.map(([x]) => x) as typeof state.agents;
  state.agentGrid = null; state.threats = []; state.quests = []; state.caravans = []; state.communities = [];
  state.buildings = [];
  if (state.space.running) state.space.field.mist.fill(mist);
  refreshBlockers(state);
}
const goalsOf = (a: WorldAgent) => state.reactionGoals.get(a.id) ?? [];
function threat(kind: Threat['kind'], x: number, y: number): Threat {
  const t = { id: 900000 + state.threats.length, kind, x, y, hp: 20, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: y } as unknown as Threat;
  state.threats.push(t);
  return t;
}
function wallBetween(a: { x: number; y: number }, t: { x: number; y: number }): void {
  // 建物（施設の高さ SEEN_SIZE.facility.tall＝6m）を見る人と脅威の中ほどに置き、遮蔽の索引を作り直す
  state.buildings = [{ id: 990001, x: (a.x + t.x) / 2, y: (a.y + t.y) / 2 }] as unknown as typeof state.buildings;
  refreshBlockers(state);
}

// 脅威の確認の置き場：始まりの土地の中ほど（座標の直書き (0.4, 0.5) は今の地理では標高約2300m の峰で、70m を目で見通せない）
const O = { x: homeland().x + 0.5, y: homeland().y + 0.5 };
// J. 脅威の高さ・音
{
  // J1. 人間（耳 60m）。70m 先の霧狼（音の届き 60×0.74＝約44m）。晴れ・間に建物 → 目は遮られ、音も届かない
  prep(A, 'human');
  place(0, [A, O.x, O.y]);
  const t = threat('mist_wolf', O.x, O.y + 70 / M);
  wallBetween(A, t);
  const s1 = threatSense(state, A, t, Math.hypot(t.x - A.x, t.y - A.y));
  reactToThreats(state, [A], () => true);
  const g1 = goalsOf(A);
  out.push(`J1. 人間・70m 先の霧狼（高さ ${THREAT_SENSE_SIZE.mist_wolf.tall.toFixed(2)}m・音 ${THREAT_SENSE_SIZE.mist_wolf.ear.toFixed(2)}）・間に建物：遮蔽=${s1.shade}、知覚=${s1.by}、反応の点=${g1.length}件（遮蔽の内側の脅威へ直接反応しない） ${ok(s1.shade === 'building' && s1.by === null && g1.length === 0)}`);
  // J2. 同じ配置で建物なし → 目で見えて逃げる
  state.buildings = [] as typeof state.buildings;
  refreshBlockers(state);
  const s2 = threatSense(state, A, t, Math.hypot(t.x - A.x, t.y - A.y));
  reactToThreats(state, [A], () => true);
  const g2 = goalsOf(A);
  out.push(`J2. 同じで建物なし：知覚=${s2.by}、反応の点=${g2.map((g) => `${g.action}@脅威の位置=${g.x === t.x && g.y === t.y}`).join('・') || 'なし'} ${ok(s2.by === 'eye' && g2.length === 1 && g2[0].x === t.x && g2[0].y === t.y)}`);
  // J3. 海の民（耳 500m）・同じ建物の向こう → 音・振動で知って反応できる（満腹なので狩らず、逃げる距離の内なので逃げる）
  prep(B, 'abyssal');
  place(0, [B, O.x, O.y]);
  const t3 = threat('mist_wolf', O.x, O.y + 70 / M);
  wallBetween(B, t3);
  const s3 = threatSense(state, B, t3, Math.hypot(t3.x - B.x, t3.y - B.y));
  reactToThreats(state, [B], () => true);
  const g3 = goalsOf(B);
  out.push(`J3. 海の民・同じ建物の向こうの霧狼：遮蔽=${s3.shade}、知覚=${s3.by}、反応の点=${g3.map((g) => `${g.action}@脅威の位置=${g.x === t3.x && g.y === t3.y}`).join('・') || 'なし'}（音・振動で知った脅威へは反応できる） ${ok(s3.shade === 'building' && s3.by === 'ear' && g3.length === 1)}`);
  // J4. 人間・遮蔽の内側の脅威＋本人の記憶に別の場所の脅威の記録 → 反応の点は記録の場所のまま（脅威の今の位置ではない）
  prep(A, 'human');
  place(0, [A, O.x, O.y]);
  const t4 = threat('mist_wolf', O.x, O.y + 70 / M);
  wallBetween(A, t4);
  const pk = newPacket(state, 'threat', t4.id, O.x + 200 / M, O.y, 'mist_wolf', A.id);
  A.knownMemories.threat = { packet: pk, fidelity: 1, confidence: 1, via: 'witness', heardTick: state.tick } as unknown as NonNullable<WorldAgent['knownMemories']['threat']>;
  reactToThreats(state, [A], () => true);
  const g4 = goalsOf(A);
  const atRecord = g4.length > 0 && g4.every((g) => g.x === pk.x && g.y === pk.y);
  out.push(`J4. 人間・遮蔽の内側の霧狼＋200m 東の記録：反応の点=${g4.map((g) => `${g.kind}:${g.action}`).join('・') || 'なし'}、すべて記録の座標=${atRecord}、脅威の今の位置を使った=${g4.some((g) => g.x === t4.x && g.y === t4.y)} ${ok(g4.length === 0 || (atRecord && !g4.some((g) => g.x === t4.x && g.y === t4.y)))}`);
  state.threats = [];
}

// K. 共同体
{
  // K1. 間に建物（人の高さ 2m を隠す。耳 60m×0.8 は 80m に届かない＝知覚できない）・80m（既存の距離 deedSee×0.6＝90m の内）・同じ目的 → 加入しない。建物なし → 芽を立てる
  const setup = (mist: number, wall = false): void => {
    prep(A, 'human'); prep(B, 'human');
    A.satiety = 20; B.satiety = 20; // 目的：飢えから抜け出す
    place(mist, [A, 0.4, 0.5], [B, 0.4, 0.5 + 80 / M]);
    if (wall) wallBetween(A, B);
  };
  const phaseTick = (x: WorldAgent): void => {
    while (state.tick % 20 !== x.id % 20) state.tick++;
  };
  setup(0, true);
  const p1 = perceivesPerson(state, A, B);
  phaseTick(A);
  processCommunities(state, [A, B]);
  const k1 = state.communities.length;
  setup(0);
  phaseTick(A);
  processCommunities(state, [A, B]);
  const k2 = state.communities.length;
  out.push(`K1. 80m・同じ目的：間に建物（知覚できる=${p1}）で共同体=${k1}、建物なし（知覚できる=${perceivesPerson(state, A, B)}）で共同体=${k2}（知覚していない相手とは加入しない） ${ok(!p1 && k1 === 0 && k2 === 1)}`);
  // K2. 離脱：仲間 B は実際には 2000m 先（構成員の現在位置の平均からは遠い）だが、A の最後に見た場所の記憶では 50m → 留まる（今の位置は使わない）
  setup(1);
  B.y = 0.5 + 2000 / M;
  const com: Community = { id: 77001, purpose: 'relieve_hunger', type: 'slum_miners', memberIds: [A.id, B.id], foundedTick: state.tick, invited: 0 };
  state.communities = [com];
  A.spatial.seen.set(B.id, { key: B.id, kind: 'person', x: 0.4, y: 0.5 + 50 / M, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false, bySound: false });
  phaseTick(A);
  processCommunities(state, [A, B]);
  const stay = com.memberIds.includes(A.id);
  // K3. 同じで、最後に見た場所の記憶もない → 仲間の居場所を一人も知らないので離れる
  setup(1);
  B.y = 0.5 + 2000 / M;
  const com2: Community = { id: 77002, purpose: 'relieve_hunger', type: 'slum_miners', memberIds: [A.id, B.id], foundedTick: state.tick, invited: 0 };
  state.communities = [com2];
  const before = cnt('共同体:離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない）');
  phaseTick(A);
  processCommunities(state, [A, B]);
  const left = !com2.memberIds.includes(A.id) || !state.communities.includes(com2);
  out.push(`K2. 仲間が実際は 2000m 先・本人の最後に見た場所は 50m：留まった=${stay}（今の位置・平均は使わない）。K3. 記憶もない：離れた=${left}（根拠「一人も知らない」+${cnt('共同体:離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない）') - before}） ${ok(stay && left)}`);
  // K4. ソース検査：processCommunities に構成員の現在位置の平均で離脱を決める行がない（比較の測定 meterScope.compare の中だけ）
  const src = readFileSync('src/engine/CommunityPatterns.ts', 'utf8');
  const body = src.slice(src.indexOf('export function processCommunities'), src.indexOf('/** 実際に近くの仲間と過ごした結果'));
  const meanLines = body.split('\n').filter((l) => /mean\(ms\.map\(\(m\) => m\.[xy]\)\)/.test(l));
  const inCompare = body.slice(body.indexOf('if (meterScope.compare)'), body.indexOf('if (drifted || lost)'));
  const scanHumans = /for \(const o of humans\)/.test(src);
  out.push(`K4. ソース検査：構成員の現在位置の平均 ${meanLines.length} 行、うち比較の測定（meterScope.compare）の中 ${meanLines.filter((l) => inCompare.includes(l)).length} 行。人間の全配列の走査（for (const o of humans)）=${scanHumans} ${ok(meanLines.every((l) => inCompare.includes(l)) && !scanHumans)}`);
  state.communities = [];
}

// L. 親族
{
  // L1. 大人 A（身をさらしている・住まいなし）、母 B は 3000m 先に住まいを持つ。A は B を知覚せず、B の住まいも覚えていない → 親の住まいを読まない
  prep(A, 'human'); prep(B, 'human');
  place(0, [A, 0.4, 0.5], [B, 0.4, 0.5 + 3000 / M]);
  A.motherId = B.id; A.exposureLevel = 0.5; A.energy = 90;
  B.dwelling = { x: B.x, y: B.y, species: 'human', integrity: 1, builtTick: 1 } as unknown as WorldAgent['dwelling'];
  while (state.tick % CARE_INTERVAL !== A.id % CARE_INTERVAL) state.tick++;
  const k = '親族:Exposure:親の住まいがあるか（自分の住まいを建てる）:読まなかった';
  const b1 = cnt(k);
  const learned0 = state.necessities.dwellingsLearned;
  processClothingCare(state);
  out.push(`L1. 3000m 先の母の住まい（知覚も記憶もない）：「読まなかった」+${cnt(k) - b1}、親の住まいを手本に建てた=${state.necessities.dwellingsLearned - learned0} ${ok(cnt(k) - b1 >= 1 && state.necessities.dwellingsLearned === learned0)}`);
  // L2. ソース検査
  const carry = readFileSync('src/engine/Carrying.ts', 'utf8');
  const self = readFileSync('src/engine/SelfProvision.ts', 'utf8');
  const base = readFileSync('src/engine/BaseBuilding.ts', 'utf8');
  const fam = readFileSync('src/engine/Family.ts', 'utf8');
  const c1 = !carry.includes('kin.includes(o.id) ||');
  const c2 = /const perceived = perceivesPerson\(state, a, kin\);[\s\S]{0,300}if \(!perceived\) continue;/.test(self);
  const c3 = /const seesPartner = !!partner && perceivesPerson\(state, a, partner\);[\s\S]{0,600}if \(!seesPartner \|\| !partner\) \{[\s\S]{0,250}return true;\s*\}\s*const pp = partner\.basePlan;/.test(base);
  const c4 = /const seen = parents\.filter\(\(p\) => perceivesPerson\(state, c, p\)\);[\s\S]{0,300}seen\.reduce\(\(s, p\) => s \+ foodHeld\(p\), 0\)/.test(fam);
  out.push(`L2. ソース検査：Carrying.sourceFor の家族の距離免除なし=${c1}、SelfProvision の家族の採り場は知覚した家族だけ=${c2}、BaseBuilding の伴侶の計画・体力は知覚した時だけ=${c3}、Family.readyToLeave の親の蓄えは知覚した親だけ=${c4} ${ok(c1 && c2 && c3 && c4)}`);
}

// M. 記録の書き手の W
{
  prep(A, 'human'); prep(B, 'human');
  place(0, [A, 0.4, 0.5], [B, 0.4, 0.5 + 1 / M]); // 読める距離（INFO_DISTANCES.read＝3m）の内
  A.w = [0.9, 0.9, -0.5, 0.1];
  const wrote: [number, number, number, number] = [0.9, 0.9, -0.5, 0.1];
  state.infoRecords = [];
  const pk = newPacket(state, 'vein', 880001, A.x, A.y, '潮珀鉱脈', A.id);
  inscribe(state, A, 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE', 'stone', A.x, A.y, pk, 1);
  const rec = state.infoRecords[state.infoRecords.length - 1];
  // 書いた後に書き手の W を大きく変える（書き手は生きている）
  A.w = [-0.9, -0.9, 0.9, -0.9];
  B.w = [0.1, 0.5, 0.1, 0.1];
  B.tongue = A.tongue;
  B.langSkill = [...A.langSkill];
  const kW = '記録:書き手のW:記録に残る書いた時点のW';
  const b0 = cnt(kW);
  const bw0: [number, number, number, number] = [B.w[0], B.w[1], B.w[2], B.w[3]]; // 読む前の読み手の W（noteContact は s を出した後で読み手の W を寄せる）
  for (let i = 0; i < 48 && !B.contacts.some((c) => c.fromId === A.id); i++) {
    state.tick++;
    processRecordedMedia(state, env);
  }
  const c = B.contacts.find((x) => x.fromId === A.id);
  // 読み手は書き手の W を直接読まず、自分の W から始めた推量を、記録の W へ 1/CONTACT_STRENGTH_CAP だけ寄せて近似率を出す（WInference.moveGuess。同じ言葉なので明瞭さ1）
  const guessToward = (w: readonly number[]): [number, number, number, number] => bw0.map((v, i) => v + (w[i] - v) / CONTACT_STRENGTH_CAP) as [number, number, number, number];
  const sWrote = calcAffinity(bw0, guessToward(wrote));
  const sNow = calcAffinity(bw0, guessToward(A.w));
  out.push(`M1. 書いた時点の W=${JSON.stringify(rec?.authorW)}、書き手の今の W=${JSON.stringify(A.w)}：読み手の接触の記憶 s=${c ? c.s.toFixed(4) : 'なし'}（書いた時点の W へ寄せた推量なら ${sWrote.toFixed(4)}、今の W へなら ${sNow.toFixed(4)}）、「記録に残る書いた時点のW」+${cnt(kW) - b0} ${ok(!!c && Math.abs(c.s - sWrote) < 1e-9 && Math.abs(c.s - sNow) > 1e-3 && cnt(kW) - b0 >= 1)}`);
  const rm = readFileSync('src/engine/RecordedMedia.ts', 'utf8');
  const live = /author\?\.w|byId\.get\(r\.authorId\)\??\.w/.test(rm);
  out.push(`M2. ソース検査：RecordedMedia に書き手の今の W を id で引く式（author?.w・byId.get(r.authorId).w）=${live} ${ok(!live)}`);
  state.infoRecords = [];
}

// N. 護衛の報酬
{
  let to = state.territories.find((t) => t.ruinTick === null);
  if (!to) {
    // 領域が自然に現れるのを待たない（拍への変換で共同体の芽までの長さが変わった）。同じ目的の共同体と、住まいを寄せた人間を強制し、実際の見直し（reviewTerritories）で集落を作る
    const folk = all.slice(0, SETTLEMENT_FOUND_POP);
    for (const x of folk) prep(x, 'human');
    place(0, ...folk.map((x, k): [WorldAgent, number, number] => [x, O.x + (k * 5) / M, O.y]));
    state.communities = [{ id: 77003, purpose: 'relieve_hunger', type: 'slum_miners', memberIds: folk.map((x) => x.id), foundedTick: state.tick, invited: 0 }];
    reviewTerritories(state);
    to = state.territories.find((t) => t.ruinTick === null);
    state.communities = [];
    state.agents = all as typeof state.agents;
  }
  if (!to) out.push('N1. 領域が現れず（未検証）');
  else {
    const pool = [...state.agents].filter((x) => x.age > 0).sort((p, q) => p.id - q.id);
    const [P, Q, R] = pool;
    prep(P, 'human'); prep(Q, 'human'); prep(R, 'human');
    // 隊商は行き先の領域の 1m 手前（この Tick に着く）。P は隊商のそば 20m・晴れ、Q は 2500m 先（知覚できない）
    const cx = to.x, cy = to.y + 1 / M;
    place(0, [P, cx, cy + 20 / M], [Q, cx, cy + 2500 / M], [R, cx + 100 / M, cy]);
    const caravan = { id: 66001, fromId: to.id, toId: to.id, fromName: '', toName: '', x: cx, y: cy, cargo: {}, leaderId: R.id, escortIds: [P.id, Q.id], departedTick: state.tick, attacks: 0, lost: 0 } as unknown as Caravan;
    const q = {
      id: 55001, kind: 'escort', poster: '#test', payer: { kind: 'person', agentId: R.id, escrow: 10 }, boardId: null, territoryId: to.id, targetId: caravan.id,
      x: cx, y: cy, reward: 10, slots: 2, takerIds: [P.id, Q.id], postedTick: state.tick, expiresTick: state.tick + 400, status: 'taken', text: '',
    } as unknown as Quest;
    caravan.escortIds = q.takerIds;
    state.caravans = [caravan];
    state.quests = [q];
    for (const x of [P, Q]) x.task = { kind: 'quest', refId: q.id, x: cx, y: cy, until: state.tick + 400, intent: '' } as WorldAgent['task'];
    const wp = P.wealth, wq = Q.wealth;
    const kNo = '護衛:報酬:支払われなかった:居合わせなかった（隊商を知覚できない）';
    const b = cnt(kNo);
    processSociety(state);
    out.push(`N1. 隊商の到着：そばの P（20m）の報酬 ${(P.wealth - wp).toFixed(1)}、2500m 先の Q の報酬 ${(Q.wealth - wq).toFixed(1)}、依頼=${q.status}、「居合わせなかった」+${cnt(kNo) - b} ${ok(P.wealth - wp > 0 && Q.wealth === wq && q.status === 'done' && cnt(kNo) - b === 1)}`);
    // N2. 引き受け手が二人とも居合わせない → 支払いなし・依頼は失敗
    prep(P, 'human'); prep(Q, 'human');
    place(0, [P, cx, cy + 2600 / M], [Q, cx, cy + 2500 / M], [R, cx + 100 / M, cy]);
    const caravan2 = { ...caravan, id: 66002 } as Caravan;
    const q2 = { ...q, id: 55002, targetId: caravan2.id, takerIds: [P.id, Q.id], status: 'taken', payer: { kind: 'person', agentId: R.id, escrow: 10 } } as unknown as Quest;
    caravan2.escortIds = q2.takerIds;
    state.caravans = [caravan2];
    state.quests = [q2];
    const wp2 = P.wealth, wq2 = Q.wealth;
    processSociety(state);
    out.push(`N2. 二人とも居合わせない：報酬 P ${(P.wealth - wp2).toFixed(1)}・Q ${(Q.wealth - wq2).toFixed(1)}、依頼=${q2.status} ${ok(P.wealth === wp2 && Q.wealth === wq2 && q2.status === 'failed')}`);
  }
}

console.log('# 知覚・記憶に閉じる追加修正の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
