/**
 * 情報・学習・概念・言語の塊の置き換え（2026-12-20 その11）の構造確認。**実走の事例ではない**（位置・霧・記憶・評価・実体を強制する）。
 * 実際の関数（considerWritingRecord・processInformation・askForRecipe・recalledVeinTarget・checkMisledByRumor・findMediator・processLanguages・
 * onMemoryDisplaced・processLearningCycle・encounterProblem・processConcepts・hearConcept・viewToTell・executeCountermeasure・learnTrade・reportDeed・utter・
 * processLearningExchange）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/infoLearnStructureCheck.ts
 *  I. 世界側の集計・登録簿・他人の内部読みなしに、出来事がその人物の知覚・記憶・経験だけで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged, computeEnvClocks } from '../../src/models/WorldState';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { considerWritingRecord, onMemoryDisplaced } from '../../src/engine/RecordedMedia';
import { askForRecipe, processInformation } from '../../src/engine/InformationSituations';
import { checkMisledByRumor, newPacket, recalledVeinTarget, remember, utter } from '../../src/engine/InformationPropagation';
import { findMediator, processLanguages } from '../../src/engine/Languages';
import { encounterProblem, processLearningCycle } from '../../src/engine/LearningCycle';
import { processConcepts, seesInstance } from '../../src/engine/ConceptEmergence';
import { hearConcept, viewToTell } from '../../src/engine/ConceptViews';
import { executeCountermeasure } from '../../src/engine/LearningCountermeasures';
import { learnTrade, skillOf } from '../../src/engine/Skills';
import { reportDeed } from '../../src/engine/Renown';
import { digAt } from '../../src/engine/space/PlacePackets';
import { learningOf } from '../../src/engine/LearningVectors';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { STRUCT_DEPLETION, type Concept, type ConceptInstance, type OpenEvaluation, type Hypothesis } from '../../src/models/LearningTypes';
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
// 東へ数百 m の見通しがきく低地。(0.5,0.45) は今の地形では尾根に遮られて 50m ほどしか目に入らず、「霧で見えない」側の項目が地形のせいで空に成り立つ
const O = { x: 2, y: 5 };

// 強制した状態：空間の区切りを外し（nearbyAgents は state.agents を返す）、空間の場は止める（霧は本人の足元の値だけ）
state.agentGrid = null;
state.space.running = false;
state.threats = [];
state.infoRecords = [];
state.learning.instances = [];
state.learning.concepts = [];
state.learning.openEvals = [];
const mk = (dxM: number, dyM = 0, species: 'human' | 'highlander' | 'abyssal' = 'human'): WorldAgent => {
  const a = new WorldAgent(state.nextId++, species, O.x + dxM * m, O.y + dyM * m, state, rng);
  a.x = O.x + dxM * m;
  a.y = O.y + dyM * m;
  a.homeX = a.x;
  a.homeY = a.y;
  a.age = Math.floor(a.maxAge * 0.3);
  a.energy = 90;
  a.noise = 0;
  a.spatial.mist = 0;
  a.partnerId = null;
  a.contacts = [];
  a.w = [0, 0.5, 0, 0];
  a.isMute = false;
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
const byIdOf = (): Map<number, WorldAgent> => new Map(state.agents.map((x) => [x.id, x]));
const counts = (): Record<string, number> => ((state as unknown as { familyMeter?: { counts: Record<string, number> } }).familyMeter?.counts ?? {});
void counts;

// I0：ソース
{
  const is = src('src/engine/InformationSituations.ts');
  const rm = src('src/engine/RecordedMedia.ts');
  const ip = src('src/engine/InformationPropagation.ts');
  const lg = src('src/engine/Languages.ts');
  const lc = src('src/engine/LearningCycle.ts');
  const ce = src('src/engine/ConceptEmergence.ts');
  const cs = src('src/engine/ConceptSpread.ts');
  const cv = src('src/engine/ConceptViews.ts');
  const lx = src('src/engine/LearningExchange.ts');
  const lcm = src('src/engine/LearningCountermeasures.ts');
  const sk = src('src/engine/Skills.ts');
  const rn = src('src/engine/Renown.ts');
  const md = src('src/engine/Medicine.ts');
  const nc = src('src/engine/NativeConcepts.ts');
  const ns = src('src/engine/NecessityConcepts.ts');
  const c = [
    ['1 記録の衝動：processInformation は全員の w[1] を合計しない・considerWritingRecord は平均を受け取らない', !/sumW2|avgHumanW2/.test(is) && !/avgHumanW2/.test(rm)],
    ['2 作り方：isCraftsman（職に就いているだけで覚える経路）がない', !/isCraftsman/.test(is)],
    ['3 作り方を尋ねる：askForRecipe は相手の正確さ（best = m.fidelity）で教え手を選ばず、知る人が尋ねた人を知覚しているか（perceivesPerson(state, o, a)）を通る', !/best = m\.fidelity/.test(fnBody(is, 'askForRecipe')) && /perceivesPerson\(state, o, a\)/.test(fnBody(is, 'askForRecipe'))],
    ['4 鉱脈：recalledVeinTarget は dropBelief（遠くからの「尽きた」）を呼ばない・checkMisledByRumor は dugTraceAt を通る', !/dropBelief/.test(fnBody(ip, 'recalledVeinTarget')) && /dugTraceAt\(/.test(fnBody(ip, 'checkMisledByRumor'))],
    ['6 仲介：findMediator は skillLevel(m, …)（応じる人の技）で並べず、当人どうしの perceivesPerson を通る', !/skillLevel\(m/.test(fnBody(lg, 'findMediator')) && /perceivesPerson\(state, m, a\)/.test(fnBody(lg, 'findMediator')) && /perceivesPerson\(state, m, b\)/.test(fnBody(lg, 'findMediator'))],
    ['7 同居の言葉：processLanguages は tick % FOOD_DAY_TICKS・homeX/homeY（住まいの近さ）を読まず、isOwnDayBoundary と spatial.seen を通る', !/tick % FOOD_DAY_TICKS|homeX|COHABIT_M/.test(fnBody(lg, 'processLanguages')) && /isOwnDayBoundary\(a\)/.test(fnBody(lg, 'processLanguages')) && /spatial\.seen\.get\(kinId\)/.test(fnBody(lg, 'processLanguages'))],
    ['9 記録の重複：hasNearbyRecord・considerTranslating・inscribeShiohakuCrystal は perceivedRecord（goodsReach）を通る', /goodsReach\(state, a, r\.x, r\.y\)/.test(fnBody(rm, 'perceivedRecord')) && /perceivedRecord\(/.test(fnBody(rm, 'hasNearbyRecord')) && /perceivedRecord\(/.test(fnBody(rm, 'considerTranslating')) && /perceivedRecord\(/.test(fnBody(rm, 'inscribeShiohakuCrystal'))],
    ['10 評価の窓：reviewEvaluations は perceivesPerson(state, owner, subject) を通る', /perceivesPerson\(state, owner, subject\)/.test(fnBody(lc, 'reviewEvaluations'))],
    ['11 成功の帰属：creditFor は cured.lastCuredBy === ev.ownerId（患者の内側）を読まず ev.ownerCuredTick を見る', !/lastCuredBy === ev\.ownerId/.test(fnBody(lc, 'creditFor')) && /ownerCuredTick/.test(fnBody(lc, 'creditFor'))],
    ['12 失敗：rememberProblem は state.learning.failures に積まない', !/learning\.failures/.test(fnBody(lc, 'rememberProblem'))],
    ['13 見届け：settleTrial・foundInstance は humansAll・humansNear・failuresNear（世界の記録）を使わない', !/humansAll|humansNear|failuresNear|learning\.failures/.test(ce)],
    ['15 効き目：processConcepts は tick % 10 で runEffects・succeed を一斉に進めない／careDayInstance は tick % CARE_DAY_INTERVAL を見ない', !/tick % 10\b/.test(fnBody(ce, 'processConcepts')) && !/tick % CARE_DAY_INTERVAL/.test(ce)],
    ['15 効き目：runEffects・runNativeStore・runStrandedGathering・runClothingStore は seesInstance を通る', /seesInstance\(state, a, inst\)/.test(fnBody(ce, 'runEffects')) && /seesInstance\(state, a, inst\)/.test(fnBody(nc, 'runNativeStore')) && /seesInstance\(state, a, inst\)/.test(fnBody(nc, 'runStrandedGathering')) && /seesInstance\(state, a, inst\)/.test(fnBody(ns, 'runClothingStore'))],
    ['16 引き継ぎ：succeed は評価の値の比較（rank）で選ばず seesInstance を通る', !/rank/.test(fnBody(ce, 'succeed')) && /seesInstance\(/.test(fnBody(ce, 'succeed'))],
    ['18 語る・真似る：ConceptSpread は conceptOf(…).named を語る・真似るかに使わない・viewToTell は named を引数に取らない', !/\?\.named \?\? false|c && c\.named/.test(cs) && !/named: \(/.test(fnBody(cv, 'viewToTell'))],
    ['18 意見箱：useBox は byId.get(v.healerId)（宛先が生きているか）を読まない', !/byId\.get\(v\.healerId\)/.test(fnBody(cs, 'useBox'))],
    ['19 利用者評価・成功パターン：passVerdicts は byId.get(v.healerId)・p.learning（相手の仮説で届け先を選ぶ）を使わず、sharePattern は personRenown を使わない', !/byId\.get\(v\.healerId\)|p\.learning/.test(fnBody(lx, 'passVerdicts')) && !/personRenown/.test(lx)],
    ['20 師：bestMaster は economyOf・state.agents（同じ経済の全員）を使わず perceivesPerson を通る', !/economyOf|state\.agents/.test(fnBody(lcm, 'bestMaster')) && /perceivesPerson\(state, a, h\)/.test(fnBody(lcm, 'bestMaster'))],
    ['21 腕の立つ治療者：seek_skilled_healer は careSkillOf(h …)（相手の技能）・aliveById を使わない', !/careSkillOf\(h|aliveById/.test(lcm)],
    ['learnTrade：相手を o.skills の recentEarn の比較で選ばない（選んだ後に、教える本人が自分の技を選ぶ）', /perceivesPerson\(state, a, o\)/.test(fnBody(sk, 'learnTrade')) && !/o\.skills/.test(fnBody(sk, 'learnTrade'))],
    ['reportDeed：目撃は perceivesPerson か sightReach を通る', /perceivesPerson\(state, o, actor\)/.test(fnBody(rn, 'reportDeed')) && /sightReach\(state, o, 'person', x, y\)/.test(fnBody(rn, 'reportDeed'))],
    ['危ない升：utter は tellHazards を通る', /tellHazards\(state, l, speaker\)/.test(fnBody(ip, 'utter'))],
    ['治療者の選び方：chooseHealer は careLevel（相手の習熟）で並べない', !/careLevel/.test(fnBody(md, 'chooseHealer'))],
  ] as const;
  for (const [k, v] of c) out.push(`I0. ソース：${k} ${ok(v)}`);
}

// I1：記録の衝動は本人の w2 だけ（世界の全員の平均より低くても溜まる）
{
  const W = mk(0);
  W.w = [0, 0.2, 0, 0];
  const others = [1, 2, 3, 4].map((i) => {
    const o = mk(3000 + i * 10);
    o.w = [0, 0.9, 0, 0];
    return o;
  });
  setWorld([W, ...others]);
  W.recordUrge = 0;
  const pkt = newPacket(state, 'recipe', 0, W.x, W.y, 'x', W.id);
  considerWritingRecord(state, W, { packet: pkt, fidelity: 1, heardTick: state.tick, via: 'witness' });
  out.push(`I1. w2=0.2 の大人（世界の他の全員は w2=0.9。以前なら平均を下回り溜めない）：衝動 ${W.recordUrge.toFixed(3)} ${ok(W.recordUrge > 0)}`);
}

// I2：職人の職に就いているだけでは作り方を覚えない（会話の番）
{
  const A = mk(0);
  A.job = 'artisan';
  A.knownMemories = {};
  setWorld([A]);
  const env = computeEnvClocks(state);
  for (let t = 0; t < 8; t++) {
    state.tick++;
    processInformation(state, env);
  }
  out.push(`I2. 職人（artisan）を8ティック会話の番に通す：作り方の記憶 ${A.knownMemories.recipe ? 'あり' : 'なし'}（以前なら会話の番ごとに正確さ1で覚えた） ${ok(!A.knownMemories.recipe)}`);
}

// I3：作り方を尋ねる：近い知る人が答え、相手の正確さで選ばない
{
  const Q = mk(0);
  const near = mk(5);
  const far = mk(15);
  setWorld([Q, near, far]);
  const pkt = newPacket(state, 'recipe', 0, Q.x, Q.y, '道具・亜鉛手袋', near.id);
  near.knownMemories = { recipe: { packet: pkt, fidelity: 0.55, heardTick: state.tick, via: 'witness' } };
  far.knownMemories = { recipe: { packet: pkt, fidelity: 1, heardTick: state.tick, via: 'witness' } };
  Q.knownMemories = {};
  const spokeNear: number[] = [];
  const env0 = computeEnvClocks(state);
  void env0;
  askForRecipe(state, Q);
  const got = Q.knownMemories.recipe;
  spokeNear.push(got ? got.fidelity : -1);
  out.push(`I3. 正確さ0.55で知る5mの人と、正確さ1で知る15mの人：尋ねた人が受け取った正確さ ${spokeNear[0].toFixed(3)}（近い人の声。以前なら正確さ1の人を選んだ） ${ok(!!got && got.fidelity < 0.6)}`);
}

// I4：鉱脈の噂：世界で鉱脈が尽きても遠くからは捨てない。着いて掘った跡を見て尽きたと知る
{
  const A = mk(0);
  setWorld([A]);
  state.shiohakuNodes = [];
  const pkt = newPacket(state, 'vein', 0, A.x + 2000 * m, A.y, '潮珀鉱脈', 999);
  A.knownMemories = { vein: { packet: pkt, fidelity: 1, heardTick: state.tick, via: 'witness', confidence: 1 } };
  const target = recalledVeinTarget(state, A);
  put(A, 2000);
  digAt(state, A.x, A.y, 1, null, '掘った');
  const done = checkMisledByRumor(state, A, pkt.x, pkt.y);
  out.push(`I4. 世界に鉱脈がない（尽きた）まま、2km 離れて：行き先 ${target ? '噂の場所' : 'なし'}（以前なら遠くで記憶を捨てた）。着いて掘った跡を見て記憶を手放した ${done && !A.knownMemories.vein} ${ok(!!target && target.node === null && done && !A.knownMemories.vein)}`);
}

// I6：仲介：当人どうしを知覚している近い人が応じ、技の高さで選ばない
{
  const a = mk(0);
  const b = mk(3);
  const near = mk(4);
  const far = mk(15);
  a.tongue = 1;
  b.tongue = 3;
  for (const x of [near, far]) x.langSkill = [1, 1, 1, 1];
  a.langSkill = [0, 0, 0, 0];
  b.langSkill = [0, 0, 0, 0];
  skillOf(far, 'interpret').level = 1;
  skillOf(near, 'interpret').level = 0;
  setWorld([a, b, near, far]);
  const got = findMediator(state, a, b);
  out.push(`I6. 両方の言葉がわかる、技0の4mの人と技1の15mの人：応じたのは ${got === near ? '4mの人' : got === far ? '15mの人' : 'なし'}（以前なら技の高い人） ${ok(got === near)}`);
}

// I7：同居の言葉：住まいが同じでも、その日に見ていない身内の言葉は学ばない／見た日は学ぶ
{
  const child = mk(0);
  const mom = mk(2000);
  child.tongue = 1;
  mom.tongue = 3;
  child.homeX = mom.homeX;
  child.homeY = mom.homeY;
  child.motherId = mom.id;
  child.langSkill = [0, 0, 0, 0];
  child.age = FOOD_DAY_TICKS * 50;
  child.spatial.seen.delete(mom.id);
  setWorld([child, mom]);
  processLanguages(state);
  const before = child.langSkill[3];
  child.spatial.seen.set(mom.id, { key: mom.id, kind: 'person', x: mom.x, y: mom.y, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false, bySound: false });
  processLanguages(state);
  const after = child.langSkill[3];
  out.push(`I7. 住まいの同じ母（2km 先にいて見ていない）：学び ${before.toFixed(3)}（以前なら住まいの近さで学んだ）。その日に見た記憶を置くと ${after.toFixed(3)} ${ok(before === 0 && after > 0)}`);
}

// I9：記録の重複：近く（100m の内）に同じ記録があっても、霧で見分けられなければ重ねて書く
{
  const A = mk(0, 0, 'highlander');
  A.energy = 90;
  setWorld([A]);
  state.infoRecords = [];
  state.sandArts = [];
  const pkt = newPacket(state, 'vein', 0, A.x, A.y, '潮珀鉱脈', A.id);
  const old = { packet: pkt, fidelity: 1, heardTick: state.tick, via: 'witness' as const };
  onMemoryDisplaced(state, A, old);
  const first = state.infoRecords.length;
  put(A, 90);
  A.spatial.mist = 0; // 対照：霧がなければ90m先の砂絵は見分けられ、重ねて書かない
  A.energy = 90;
  onMemoryDisplaced(state, A, old);
  const clear90 = state.infoRecords.length;
  A.spatial.mist = 1;
  A.energy = 90;
  onMemoryDisplaced(state, A, old);
  const foggy = state.infoRecords.length;
  put(A, 20);
  A.spatial.mist = 0;
  A.energy = 90;
  onMemoryDisplaced(state, A, old);
  const clear = state.infoRecords.length;
  out.push(`I9. 山の民の砂絵：最初 ${first}件、霧で90m先の同じ砂絵が見えない時 ${foggy}件（以前なら書かなかった）、晴れて20m先に見える時 ${clear}件（重ねない）、対照：晴れた90m先は ${clear90}件 ${ok(first === 1 && clear90 === 1 && foggy === 2 && clear === 2)}`);
}

// I10：評価の窓：治療者が患者を知覚していなければ見立てない（患者の今の体を遠くから読まない）
{
  const H = mk(0);
  const P = mk(3000);
  P.spatial.mist = 0;
  setWorld([H, P]);
  const L = learningOf(H);
  const h: Hypothesis = { id: 99001, lineage: 99001, problem: new Array(32).fill(0), unit: 'wound', factor: 'untreated', counter: 'pray', provider: true, window: 8, trials: 1, userOk: 0, userNg: 0, directOk: 0, selfOnlyOk: 0, prior: 0, heardFrom: null, formedTick: state.tick, lastUsedTick: state.tick } as unknown as Hypothesis;
  L.hypotheses = [h];
  const ev: OpenEvaluation = { id: 99002, hypothesisId: h.id, lineage: h.lineage, ownerId: H.id, subjectId: P.id, unit: 'wound', before: new Array(32).fill(0.5), startTick: state.tick - 20, window: 8, watchSide: false, shortChecked: false, shortOk: false, selfResult: null, lostReadAsCured: false, settleBy: state.tick + 100 };
  state.learning.openEvals = [ev];
  processLearningCycle(state, byIdOf());
  const farWait = ev.selfResult === null && !ev.shortChecked;
  put(P, 5);
  processLearningCycle(state, byIdOf());
  const nearJudged = ev.selfResult !== null && ev.shortChecked;
  out.push(`I10. 窓の終わりを過ぎた治療者の評価：患者が3km先（知覚していない）では見立てない ${farWait}（以前なら患者の今の体を読んだ）、5mで見えると見立てた ${nearJudged} ${ok(farWait && nearJudged)}`);
  state.learning.openEvals = [];
}

// I12：失敗：その場で知覚した人だけが目撃として覚え、世界の失敗の記録には積まない
{
  const S = mk(0);
  const W1 = mk(10);
  const W2 = mk(3000);
  setWorld([S, W1, W2]);
  state.learning.failures = [];
  learningOf(W1).seenFailures = [];
  learningOf(W2).seenFailures = [];
  S.satiety = 5;
  encounterProblem(state, S, S, 'hunger', false);
  out.push(`I12. 飢えの失敗：10m の人の目撃 ${learningOf(W1).seenFailures.length}件、3km の人 ${learningOf(W2).seenFailures.length}件、本人 ${learningOf(S).seenFailures.length}件、世界の記録 ${state.learning.failures.length}件 ${ok(learningOf(W1).seenFailures.length === 1 && learningOf(W2).seenFailures.length === 0 && learningOf(S).seenFailures.length >= 1 && state.learning.failures.length === 0)}`);
}

// I13：概念の見届け：担い手が見た失敗の減りで定着し、担い手が見ていなければ世界の失敗の記録がどうであれ定着しない
const mkConcept = (keeper: WorldAgent): { c: Concept; inst: ConceptInstance } => {
  const c: Concept = { id: state.learning.nextId++, primitives: ['store_at_place', 'carry_object'], motiveUnit: 'hunger', motiveStruct: STRUCT_DEPLETION, inventorId: keeper.id, inventor: { intellect: 0.5, innate: 0.5, sex: keeper.sex, generation: 0, motherId: -1, fatherId: -1 }, inventorSpecies: 'human', parentId: null, name: null, bornTick: state.tick, instances: 1, named: false, abandoned: 0 };
  const inst: ConceptInstance = { id: state.learning.nextId++, conceptId: c.id, keeperId: keeper.id, x: keeper.x, y: keeper.y, foundedTick: state.tick - 300, trialUntil: state.tick, failuresBefore: 3, failuresAfter: 0, status: 'trial', popBefore: 0, worldFailuresBefore: 0, worldPopBefore: 0, stock: 0, box: [], uses: 3, lastUseTick: state.tick, nearChange: null, worldChange: null };
  state.learning.concepts.push(c);
  state.learning.instances.push(inst);
  return { c, inst };
};
{
  const K = mk(0);
  setWorld([K]);
  learningOf(K).seenFailures = [];
  const { c, inst } = mkConcept(K);
  state.learning.failures = [];
  for (let i = 0; i < 20; i++) state.learning.failures.push({ tick: state.tick - 10, x: K.x, y: K.y, unit: 'hunger', struct: STRUCT_DEPLETION });
  processConcepts(state, byIdOf());
  const established = inst.status === 'established' && c.named && learningOf(K).conceptViews.get(c.id)?.named === true;
  const K2 = mk(0);
  setWorld([K2]);
  const second = mkConcept(K2);
  second.inst.failuresBefore = 3;
  for (let i = 0; i < 5; i++) learningOf(K2).seenFailures.push({ tick: state.tick - 10, x: K2.x, y: K2.y, unit: 'hunger', struct: STRUCT_DEPLETION });
  processConcepts(state, byIdOf());
  out.push(`I13. 世界の失敗の記録に20件を積んでも、担い手が見た失敗が0件なら定着し名で呼ぶ ${established}／担い手が試しの間に5件見ていれば廃れる ${second.inst.status === 'abandoned'} ${ok(established && second.inst.status === 'abandoned')}`);
  state.learning.failures = [];
  state.learning.instances = [];
  state.learning.concepts = [];
}

// I15・17：溜め場は目にしている飢えた者だけが使う（半径の内にいるだけでは配られない）
{
  const K = mk(0);
  const near = mk(30);
  const blind = mk(230);
  for (const x of [near, blind]) x.satiety = 5;
  blind.spatial.mist = 1;
  setWorld([K, near, blind]);
  const { inst } = mkConcept(K);
  inst.status = 'established';
  inst.stock = 5;
  inst.foundedTick = state.tick - 10;
  K.energy = 10;
  const s0 = blind.satiety;
  blind.spatial.mist = 0;
  const clearSees = seesInstance(state, blind, inst); // 対照：霧がなければ 230m 先の溜め場は目に入る
  blind.spatial.mist = 1;
  processConcepts(state, byIdOf());
  out.push(`I15. 溜め場（実体の見回りの番）：30m の飢えた人は食べた ${near.satiety > 5}、霧で230m 先の飢えた人（半径250mの内）は食べない ${blind.satiety === s0}（以前なら半径の内の全員）、対照：晴れていれば目に入る ${clearSees} ${ok(clearSees && near.satiety > 5 && blind.satiety === s0)}`);
  state.learning.instances = [];
  state.learning.concepts = [];
}

// I18：語るかは語る本人の評価に残る名で決まり、名は名で語る人から聞いて覚える
{
  const S = mk(0);
  const Lt = mk(5);
  setWorld([S, Lt]);
  const cid = 777001;
  learningOf(S).conceptViews = new Map([[cid, { value: 0.8, basis: 'direct', sourceId: null, tick: state.tick, sources: 1 }]]);
  const unnamedTell = viewToTell(S);
  learningOf(S).conceptViews.get(cid)!.named = true;
  const namedTell = viewToTell(S);
  learningOf(Lt).conceptViews = new Map();
  const v = hearConcept(state, Lt, S.id, cid, 0.8, 0.9, true);
  out.push(`I18. 良い評価：名で呼んでいなければ語らない ${unnamedTell === null}、名で呼べば語る ${namedTell !== null}、聞き手は名を覚える ${v?.named === true} ${ok(unnamedTell === null && namedTell !== null && v?.named === true)}`);
}

// I21：腕の立つ治療者：覚えている助けた行いで選び、相手の技能（内側）を読まない
{
  const A = mk(0);
  const skilled = mk(10);
  const known = mk(20);
  skilled.job = 'apothecary';
  skillOf(skilled, 'apothecary').level = 1;
  setWorld([A, skilled, known]);
  A.eventMemories = [];
  reportDeed(state, known, 'rescue', 2, `#${known.id}が人を助けた`);
  const L = learningOf(A);
  L.preferredHealerId = null;
  executeCountermeasure(state, 'seek_skilled_healer', A, A, 'wound', 36);
  out.push(`I21. 技能1の治療者（行いを覚えていない）と、助けた行いを目撃した人：頼ると決めたのは ${L.preferredHealerId === known.id ? '行いを覚えている人' : L.preferredHealerId === skilled.id ? '技能の高い人' : 'なし'} ${ok(L.preferredHealerId === known.id)}`);
}

// reportDeed：その場にいても見届けていない人は目撃にならない
{
  const actor = mk(0);
  const seer = mk(20);
  const fog = mk(140);
  setWorld([actor, seer, fog]);
  const clearSees = perceivesPerson(state, fog, actor); // 対照：霧がなければ 140m 先の行いは目に入る
  fog.spatial.mist = 1;
  seer.eventMemories = [];
  fog.eventMemories = [];
  reportDeed(state, actor, 'quest', 1, 'テスト');
  out.push(`I-deed. 行い：20m の人は覚えた ${seer.eventMemories.length > 0}、霧の140m の人（deedSee 150m の内）は覚えない ${fog.eventMemories.length === 0}（知覚 ${perceivesPerson(state, fog, actor)}）、対照：晴れていれば知覚する ${clearSees} ${ok(clearSees && seer.eventMemories.length > 0 && fog.eventMemories.length === 0)}`);
}

// 危ない升：ふだんの会話で、話し手の近ごろ迷った升が言葉の通じた聞き手に伝わる
{
  const S = mk(0);
  const Lt = mk(5);
  S.tongue = Lt.tongue;
  setWorld([S, Lt]);
  S.spatial.memories = [{ kind: 'astray', cell: 1234, x: S.x, y: S.y, tick: state.tick }];
  Lt.spatial.heardHazards = new Map();
  const pkt = newPacket(state, 'recipe', 0, S.x, S.y, 'x', S.id);
  remember(state, S, pkt, 1, 'witness');
  utter(state, computeEnvClocks(state), S, pkt, 1, 'finger_sign');
  out.push(`I-hazard. ふだんの会話（指話）：聞き手が話し手の迷った升を聞いた ${Lt.spatial.heardHazards.has(1234)} ${ok(Lt.spatial.heardHazards.has(1234))}`);
}

// learnTrade：教わる相手は知覚している人。荷を運ぶ姿を見た覚えのある人を先に
{
  const A = mk(0);
  const near = mk(5);
  const carrier = mk(50);
  for (const o of [near, carrier]) {
    skillOf(o, 'fisher_hunter').level = 0.9;
    skillOf(o, 'fisher_hunter').recentEarn = 1;
  }
  skillOf(near, 'fisher_hunter').recentEarn = 5;
  setWorld([A, near, carrier]);
  A.spatial.seen.set(carrier.id, { key: carrier.id, kind: 'person', x: carrier.x, y: carrier.y, tick: state.tick, load: true, clothed: false, unsure: false, wrong: false, bySound: false });
  skillOf(A, 'fisher_hunter').level = 0;
  const lv0 = skillOf(A, 'fisher_hunter').level;
  const got = learnTrade(state, A);
  out.push(`I-trade. 近ごろ稼ぎ5の5mの人と、荷を運ぶ姿を見た覚えのある稼ぎ1の50mの人：教わった ${got}（伸び ${(skillOf(A, 'fisher_hunter').level - lv0).toFixed(3)}。以前なら稼ぎの大きい人）。相手の選び方はソースの確認（I0）が主 ${ok(got)}`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
