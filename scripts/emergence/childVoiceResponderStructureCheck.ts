/**
 * 2026-12-21 判断15（未成年の子が自分の状態から声を上げる）・判断16（声への既存の応え手が呼び手の内部を読まない）の構造確認。
 * **実走の事例ではない**（位置・食料値・年齢・親子関係・推量を強制する）。実際の関数（ChildVoice.processChildVoices・
 * InformationSituations.broadcastSos・ChildVoiceHandOff.answerChildVoice・VoiceResponder.answerVoice）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/childVoiceResponderStructureCheck.ts
 *  C0. ソース：ChildVoice は子本人の量だけを読む（親・他人の内部、子の課題を読まない）。声を起こすのは子本人の行（broadcastSos(state, c, …)）だけ
 *  C1. 強制：飢えの線の下の未成年の子が自分で声を上げ、生きている親が聞き取り・知覚して塩貨が実際に渡る。保存・記録
 *  C2. 飢えの続く間は1度だけ。食料値が戻れば下ろし、再び飢えれば再び上げる
 *  C3. 声なし（食料値が線の上）では渡らない。声が親に届かない・親が知覚していない時は渡らない
 *  C4. 自分で食料を買う大人はこの経路で声を上げない（大人の声は既存の課題の経路）
 *  R0. ソース：VoiceResponder・callForHelp の応え手は呼び手の課題・目標額・不足・本物の W を読まない
 *  R1. 強制：応え手は自分の余りの全部を渡す。量は呼び手の課題の目標額を変えても同じ。呼び手の本物の W を変えても同じ（推量を読む）
 *  R2. 推量がなければ応えない。余りがなければ応えない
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
import { coinKeepOf } from '../../src/engine/ParentHandOff';
import { processChildVoices } from '../../src/engine/ChildVoice';
import { answerVoice } from '../../src/engine/VoiceResponder';
import { broadcastSos } from '../../src/engine/InformationSituations';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { isAt } from '../../src/engine/Venues';
import { STARVING_SATIETY } from '../../src/engine/PopulationCarryingCapacity';
import { purchasedFoodShare } from '../../src/engine/FoodMarket';
import { FERTILE_START_RATIO } from '../../src/data/worldConstants';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import type { Mission } from '../../src/engine/MissionSystem';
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
const m = metersToNorm(state.scale, 1);
const O = { x: 0.5, y: 0.45 };
state.agentGrid = null;
state.space.running = false;
state.threats = [];
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;
const mk = (dxM: number, ageRatio = 0.3): WorldAgent => {
  const a = new WorldAgent(state.nextId++, 'human', O.x + dxM * m, O.y, state, rng);
  a.x = O.x + dxM * m;
  a.y = O.y;
  a.homeX = a.x;
  a.homeY = a.y;
  a.age = Math.floor(a.maxAge * ageRatio);
  a.energy = 90;
  a.satiety = 80;
  a.noise = 0;
  a.spatial.mist = 0;
  a.partnerId = null;
  a.mission = null;
  a.wealth = 0;
  a.hasGloves = true;
  a.larder.wares = 0;
  a.familyNeed = 0;
  a.motherId = -1;
  a.fatherId = -1;
  a.handOffs = [];
  a.contacts = [];
  a.hungerVoiced = false;
  a.job = null;
  return a;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
  state.agentGrid = null;
};
const MINOR = Math.max(0.01, FERTILE_START_RATIO / 2);
const HUNGRY = STARVING_SATIETY - 5;
const snap = (xs: WorldAgent[]): string => JSON.stringify(xs.map((x) => [Number(x.wealth.toFixed(6)), x.handOffs.length]));
const CV = '声:子:';
const HV = '手渡し:声:';
const R = '応え手:';

// C0：ソース
{
  const cv = src('src/engine/ChildVoice.ts');
  const readsOthers = /motherId|fatherId|\.mission\b|coinShortOf|perceivesPerson|\bp\.|\bx\./.test(cv);
  out.push(`C0. ChildVoice が親・他人・子の課題を読む行：${readsOthers ? 'あり' : '0 件'} ${ok(!readsOthers)}`);
  const reads = [...new Set(cv.match(/\bc\.[A-Za-z]+/g) ?? [])].sort();
  out.push(`C0. ChildVoice が読む子本人の欄：${reads.join('、')}（＋ isSocialBeing(c)・purchasedFoodShare(state, c)） ${ok(reads.every((r) => ['c.satiety', 'c.hungerVoiced'].includes(r)))}`);
  const voiceLines = (cv.match(/broadcastSos\(state, ([a-z]+)/g) ?? []);
  out.push(`C0. ChildVoice の声は声の主本人の行為（broadcastSos(state, c, …)）だけ：${voiceLines.join('、')} ${ok(voiceLines.length === 1 && voiceLines[0] === 'broadcastSos(state, c')}`);
  const se = src('src/engine/SimulationEngine.ts');
  out.push(`C0. SimulationEngine の配線：processChildVoices(state) ${/processChildVoices\(state\)/.test(se)} ${ok(/processChildVoices\(state\)/.test(se))}`);
  const cvh = src('src/engine/ChildVoiceHandOff.ts');
  const ageInDecision = /if\s*\([^)]*(age|FERTILE|isAdultAge|AGE_LINES|mission|purchasedFoodShare)/.test(cvh);
  out.push(`C0. 受け渡し側（ChildVoiceHandOff）の判断に年齢の線・買い課題・食料を買うかの条件：${ageInDecision ? 'あり' : 'なし'} ${ok(!ageInDecision)}`);
}

// C1：飢えた未成年の子が声を上げ、親から渡る
{
  const mom = mk(0);
  const kid = mk(20, MINOR);
  kid.motherId = mom.id;
  kid.satiety = HUNGRY;
  setWorld([mom, kid]);
  mom.wealth = 40;
  const keep = coinKeepOf(state, mom);
  const spare = mom.wealth - keep;
  const pre = { minor: kid.age / kid.maxAge < FERTILE_START_RATIO, buys: purchasedFoodShare(state, kid), mission: kid.mission, seen: perceivesPerson(state, mom, kid), at: isAt(state, kid, mom) };
  const v0 = cnt(CV + '飢えで声を上げた（件）');
  const s0 = cnt(HV + '成立（件）:未成年の子');
  const w0 = mom.wealth + kid.wealth;
  const n = processChildVoices(state);
  out.push(`C1. 前提：未成年 ${pre.minor}、自分で食料を買う ${pre.buys}、課題 ${pre.mission}、食料値 ${HUNGRY} < 飢えの線 ${STARVING_SATIETY}、母は子を知覚 ${pre.seen}、在場 ${pre.at}、母の余り ${spare.toFixed(4)} ${ok(pre.minor && pre.buys === 0 && pre.mission === null && pre.seen && pre.at && spare > 0)}`);
  out.push(`C1. 子が声を上げた ${n}（飢えで声を上げた +${cnt(CV + '飢えで声を上げた（件）') - v0}）、母 40→${mom.wealth.toFixed(4)}、子 0→${kid.wealth.toFixed(4)}、成立（件）:未成年の子 +${cnt(HV + '成立（件）:未成年の子') - s0} ${ok(n === 1 && Math.abs(kid.wealth - spare) < 1e-9 && cnt(HV + '成立（件）:未成年の子') - s0 === 1)}`);
  out.push(`C1. 保存（母＋子）${w0}→${(mom.wealth + kid.wealth).toFixed(6)}、記録 母 ${mom.handOffs.length}・子 ${kid.handOffs.length}（coin） ${ok(Math.abs(w0 - mom.wealth - kid.wealth) < 1e-9 && mom.handOffs.length === 1 && kid.handOffs[0]?.goods === 'coin')}`);
  // C2：飢えの続く間は1度だけ
  mom.wealth = 40;
  const b = snap([mom, kid]);
  const n2 = processChildVoices(state);
  out.push(`C2. 飢えが続く次の Tick：声 ${n2}、${b} → ${snap([mom, kid])} ${ok(n2 === 0 && b === snap([mom, kid]))}`);
  kid.satiety = STARVING_SATIETY;
  const n3 = processChildVoices(state);
  kid.satiety = HUNGRY;
  const n4 = processChildVoices(state);
  out.push(`C2. 食料値が線へ戻った Tick：声 ${n3}・下ろした、再び飢えた Tick：声 ${n4} ${ok(n3 === 0 && n4 === 1)}`);
}

// C3：声なし・届かない・知覚なし
{
  const mom = mk(0);
  const kid = mk(20, MINOR);
  kid.motherId = mom.id;
  kid.satiety = 80;
  setWorld([mom, kid]);
  mom.wealth = 40;
  const b = snap([mom, kid]);
  const n = processChildVoices(state);
  out.push(`C3. 声なし（未成年・食料値 80・余りあり・在場・知覚）：声 ${n}、${b} → ${snap([mom, kid])}、声なしで渡った塩貨（件）${cnt('手渡し:声なしで渡った塩貨（件）')} ${ok(n === 0 && b === snap([mom, kid]) && cnt('手渡し:声なしで渡った塩貨（件）') === 0)}`);
  const far = mk(6000, MINOR);
  far.motherId = mom.id;
  far.satiety = HUNGRY;
  setWorld([mom, far]);
  const b2 = snap([mom, far]);
  const u0 = cnt(HV + '親に届かなかった（親ごと。渡らない）');
  const n2 = processChildVoices(state);
  out.push(`C3. 6km の飢えた子：声 ${n2}、${b2} → ${snap([mom, far])}、親に届かなかった +${cnt(HV + '親に届かなかった（親ごと。渡らない）') - u0}、母は子を知覚 ${perceivesPerson(state, mom, far)} ${ok(n2 === 1 && b2 === snap([mom, far]) && cnt(HV + '親に届かなかった（親ごと。渡らない）') - u0 === 1)}`);
  const orphan = mk(20, MINOR);
  orphan.satiety = HUNGRY;
  const stranger = mk(0);
  stranger.wealth = 80;
  setWorld([stranger, orphan]);
  const b3 = snap([stranger, orphan]);
  const n3 = processChildVoices(state);
  out.push(`C3. 親のいない飢えた子の声：声 ${n3}、聞いた親でない人からはこの経路で渡らない ${b3} → ${snap([stranger, orphan])} ${ok(n3 === 1 && b3 === snap([stranger, orphan]))}`);
}

// C4：大人はこの経路で声を上げない
{
  const mom = mk(0);
  const adult = mk(20, 0.4);
  adult.motherId = mom.id;
  adult.satiety = HUNGRY;
  setWorld([mom, adult]);
  mom.wealth = 40;
  const b = snap([mom, adult]);
  const n = processChildVoices(state);
  out.push(`C4. 飢えた大人（自分で食料を買う ${purchasedFoodShare(state, adult)}）：声 ${n}、${b} → ${snap([mom, adult])} ${ok(n === 0 && b === snap([mom, adult]))}`);
}

// R0：ソース
{
  const vr = src('src/engine/VoiceResponder.ts');
  const ms = src('src/engine/MissionSystem.ts');
  const cfh = ms.slice(ms.indexOf('function callForHelp'), ms.indexOf('function logSos'));
  const readsCaller = /\ba\.(mission|w\b|w\[|satiety|saltLevel|noise|hasGloves|hasTool)|\bm\.target|\bneed\b/.test(vr + cfh);
  out.push(`R0. 応え手（VoiceResponder・callForHelp）が呼び手の課題・目標額・不足・本物の W・内部の状態を読む行：${readsCaller ? 'あり' : '0 件'} ${ok(!readsCaller)}`);
  const callerReads = [...new Set(vr.match(/\ba\.[A-Za-z]+/g) ?? [])].sort();
  out.push(`R0. VoiceResponder が呼び手 a について触る欄：${callerReads.join('、')}（id＝推量の引き当て、motherId・fatherId＝測定の区分、wealth＝受け取りの加算と保存の測定） ${ok(callerReads.every((r) => ['a.id', 'a.wealth', 'a.motherId', 'a.fatherId'].includes(r)))}`);
  const wealthDecision = /if\s*\([^)]*\ba\.wealth/.test(vr);
  out.push(`R0. 呼び手の手持ちを判断（if）に使う行：${wealthDecision ? 'あり' : 'なし'} ${ok(!wealthDecision)}`);
  const usesGuess = /guessOf\(x, a\.id\)/.test(vr) && /wForce\(x\.w, g\)/.test(vr);
  out.push(`R0. 引力は応え手の推量（guessOf(x, a.id)・wForce(x.w, g)） ${usesGuess} ${ok(usesGuess)}`);
}

// R1・R2：応え手
{
  const caller = mk(0, 0.4);
  const x = mk(30, 0.4);
  setWorld([caller, x]);
  x.wealth = 50;
  caller.wealth = 1;
  const mission = (target: number): Mission => ({ kind: 'tool', route: 'buy', target, since: state.tick - 100, progress: 0, urgency: 0.5, deadline: state.tick + 10_000 });
  const guess = [x.w[0], x.w[1], x.w[2], x.w[3]] as [number, number, number, number];
  x.contacts = [{ fromId: caller.id, s: 1, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: guess }];
  const spare = x.wealth - coinKeepOf(state, x);
  const heard = broadcastSos(state, caller, 'tool');
  const run = (target: number, w: number[]): string => {
    x.wealth = 50;
    caller.wealth = 1;
    caller.mission = mission(target);
    caller.w = [...w] as typeof caller.w;
    const r = answerVoice(state, caller, heard);
    return JSON.stringify([r ? r.amount.toFixed(4) : null, Number(caller.wealth.toFixed(4)), Number(x.wealth.toFixed(4))]);
  };
  const w0 = [...caller.w];
  const a1 = run(5, w0);
  const a2 = run(500, w0);
  const a3 = run(5, [-1, -1, -1, -1]);
  const a4 = run(5, [1, 1, 1, 1]);
  out.push(`R1. 前提：応え手 x は声を聞き取った ${heard.includes(x)}、x の余り ${spare.toFixed(4)} ${ok(heard.includes(x) && spare > 0)}`);
  out.push(`R1. 目標額 5（不足 4）：[量, 呼び手, 応え手] ${a1}、目標額 500：${a2} → 量は応え手の余りの全部で、目標額に依らない ${ok(a1 === a2 && JSON.parse(a1)[0] === spare.toFixed(4))}`);
  out.push(`R1. 呼び手の本物の W を (−1,…) にした：${a3}、(1,…) にした：${a4}（推量は同じ）→ 同じ ${ok(a1 === a3 && a1 === a4)}`);
  x.contacts = [];
  const r0 = cnt(R + '聞き手:呼び手の推量なし（引力0。応えない）');
  const a5 = run(5, w0);
  out.push(`R2. 推量なし：${a5}、推量なし +${cnt(R + '聞き手:呼び手の推量なし（引力0。応えない）') - r0} ${ok(JSON.parse(a5)[0] === null && cnt(R + '聞き手:呼び手の推量なし（引力0。応えない）') - r0 === 1)}`);
  x.contacts = [{ fromId: caller.id, s: 1, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: guess }];
  x.wealth = coinKeepOf(state, x);
  caller.wealth = 1;
  const r = answerVoice(state, caller, heard);
  out.push(`R2. 余りなし（手持ち＝確保分）：応答 ${r ? r.amount : null} ${ok(r === null)}`);
}

console.log(out.join('\n'));
console.log(bad === 0 ? '\n全項目 成立' : `\n不成立 ${bad} 項目`);
if (bad > 0) process.exitCode = 1;
