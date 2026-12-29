/**
 * 2026-12-21 判断8（候補B）・判断10・判断14 の構造確認。**実走の事例ではない**（位置・持ち物・年齢・親子関係・聞き手を強制する）。
 * 実際の関数（InformationSituations.broadcastSos・ChildVoiceHandOff.answerChildVoice・ParentHandOff・Trade.sellable・
 * OwnedStock.useOwn・OwnRawUse・JobDemand.seenJobSignals）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/childVoiceRawStructureCheck.ts
 *  V0. ソース：親の手渡しは子の内部の課題（mission・target・不足）を読まない。声の受け渡しは callForHelp の声の直後だけ。年齢の線で判断しない
 *  V1. 声を上げた未成年の子（課題なし）へ、声を聞き取り子を知覚した親から、親の余りが渡る。保存・記録（両方の handOffs）
 *  V2. 声を上げない子へは、親に余りがあっても塩貨は渡らない（毎ティックの見直しを含む）
 *  V3. 声が親に届かない（遠い）と渡らない。V4. 聞き取ったとしても子を知覚していない親は渡さない
 *  V5. 量は親の余りで決まり、子の不足（買い課題の目標−手持ち）には合わせない（成人した子・課題あり）
 *  U0. ソース：Trade.usesRaw に職の名の固定表がない。他人を読む3か所は seenUsesRaw（知覚を通す）
 *  U1. 本人：職が minter でも使った履歴がなければ「使わない」（売れる）。仕事で使うと「使う」（売らない）。職を替えると今の職の記録はない
 *  U2. 他人：知覚した相手だけ履歴を読む。知覚していない相手は履歴があっても「使う人」と読まない
 *  U3. 職の見直しで見た人（seenJobSignals）：知覚した相手のうち使った履歴のある人だけを売り先に覚える（職の名だけの人は覚えない）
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
import { coinKeepOf, parentHandOff, processParentHandOff } from '../../src/engine/ParentHandOff';
import { answerChildVoice } from '../../src/engine/ChildVoiceHandOff';
import { broadcastSos } from '../../src/engine/InformationSituations';
import { CARE_INTERVAL } from '../../src/engine/Exposure';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { isAt } from '../../src/engine/Venues';
import { sellable } from '../../src/engine/Trade';
import { useOwn } from '../../src/engine/OwnedStock';
import { seenUsesRaw, hasUsedRaw } from '../../src/engine/OwnRawUse';
import { seenJobSignals } from '../../src/engine/JobDemand';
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
const V = '手渡し:声:';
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
  a.ownGoods = [];
  a.rawOutlets = [];
  a.job = null;
  return a;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
  state.agentGrid = null;
};
const MINOR = Math.max(0.01, FERTILE_START_RATIO / 2);
const buyMission = (target: number): Mission => ({ kind: 'tool', route: 'buy', target, since: state.tick, progress: 0, urgency: 0.5, deadline: state.tick + 10_000 });
const coinSnap = (xs: WorldAgent[]): string => JSON.stringify(xs.map((x) => [Number(x.wealth.toFixed(6)), x.handOffs.length]));

// V0：ソース
{
  const ph = src('src/engine/ParentHandOff.ts');
  const cv = src('src/engine/ChildVoiceHandOff.ts');
  const ms = src('src/engine/MissionSystem.ts');
  const childMission = /\bc\.mission\b|coinShortOf/.test(ph + cv);
  out.push(`V0. ParentHandOff・ChildVoiceHandOff が子の課題（c.mission・coinShortOf）を読む箇所（coinKeepOf が読むのは親自身の課題）：${childMission ? 'あり' : '0 件'} ${ok(!childMission)}`);
  const coinInReview = /'coin'/.test(ph.slice(ph.indexOf('export function parentHandOff')));
  out.push(`V0. 見直し（parentHandOff・processParentHandOff）に塩貨を渡す行：${coinInReview ? 'あり' : 'なし'} ${ok(!coinInReview)}`);
  const ageUses = (cv.replace(/^import.*$/gm, '').match(/FERTILE_START_RATIO|AGE_LINES|isAdultAge/g) ?? []).length;
  const ageInDecision = /if\s*\([^)]*(age|FERTILE|isAdultAge|AGE_LINES)/.test(cv);
  out.push(`V0. ChildVoiceHandOff の年齢（FERTILE_START_RATIO）は測定の区分（ageLabel）だけ：使用 ${ageUses} 箇所、判断の if に年齢 ${ageInDecision ? 'あり' : 'なし'} ${ok(ageUses === 1 && !ageInDecision)}`);
  // 2026-12-21 判断15 から、未成年の子の声（ChildVoice.processChildVoices）も broadcastSos の後に answerChildVoice を呼ぶ
  const files = ['src/engine/SimulationEngine.ts', 'src/engine/MissionSystem.ts', 'src/engine/ParentHandOff.ts', 'src/engine/Family.ts', 'src/engine/InformationSituations.ts', 'src/engine/PopulationCarryingCapacity.ts', 'src/engine/ChildVoice.ts'];
  const callers = files.filter((f) => /answerChildVoice\(/.test(src(f)));
  const afterVoice = /const heard = broadcastSos\(state, a, detail\);\s*(?:\/\/.*\s*)*answerChildVoice\(state, a, heard\);/.test(ms);
  const cvs = src('src/engine/ChildVoice.ts');
  const afterChild = /const heard = broadcastSos\(state, c, HUNGER_VOICE\);[\s\S]*?answerChildVoice\(state, c, heard\)/.test(cvs);
  out.push(`V0. answerChildVoice を呼ぶのは声（broadcastSos）の後だけ（MissionSystem.callForHelp・ChildVoice）：${callers.join('、')}、callForHelp 直後 ${afterVoice}、ChildVoice 声の後 ${afterChild} ${ok(callers.length === 2 && callers.includes('src/engine/MissionSystem.ts') && callers.includes('src/engine/ChildVoice.ts') && afterVoice && afterChild)}`);
}

// V1：声を上げた未成年の子へ親から渡る
{
  const mom = mk(0);
  const kid = mk(20, MINOR);
  kid.motherId = mom.id;
  setWorld([mom, kid]);
  mom.wealth = 40;
  const keep = coinKeepOf(state, mom);
  const spare = mom.wealth - keep;
  const adult = kid.age / kid.maxAge >= FERTILE_START_RATIO;
  const heard = broadcastSos(state, kid, 'tool');
  const seen = perceivesPerson(state, mom, kid);
  const w0 = mom.wealth + kid.wealth;
  const n0 = cnt(V + '成立（件）:未成年の子');
  const n = answerChildVoice(state, kid, heard);
  out.push(`V1. 前提：子は未成年 ${!adult}（age/maxAge ${(kid.age / kid.maxAge).toFixed(3)} < ${FERTILE_START_RATIO}）、課題なし ${kid.mission === null}、声を母が聞き取った ${heard.includes(mom)}、母は子を知覚 ${seen}、在場 ${isAt(state, kid, mom)}、母の余り ${spare.toFixed(4)} ${ok(!adult && kid.mission === null && heard.includes(mom) && seen && spare > 0)}`);
  out.push(`V1. 渡した親 ${n}、母の塩貨 40→${mom.wealth.toFixed(4)}（＝確保分 ${keep.toFixed(4)}）、子 0→${kid.wealth.toFixed(4)}（＝余り） ${ok(n === 1 && Math.abs(mom.wealth - keep) < 1e-9 && Math.abs(kid.wealth - spare) < 1e-9)}`);
  out.push(`V1. 保存（母＋子）${w0}→${(mom.wealth + kid.wealth).toFixed(6)} ${ok(Math.abs(w0 - mom.wealth - kid.wealth) < 1e-9)}`);
  out.push(`V1. 記録：母 ${JSON.stringify(mom.handOffs.map((r) => [r.fromId === mom.id, r.toId === kid.id, r.goods, Number(r.amount.toFixed(4))]))}、子 ${kid.handOffs.length} 件、取引台帳（ledger）母 ${mom.ledger.length}・子 ${kid.ledger.length} 件 ${ok(mom.handOffs.length === 1 && kid.handOffs.length === 1 && mom.handOffs[0].goods === 'coin' && mom.ledger.length === 0 && kid.ledger.length === 0)}`);
  out.push(`V1. 数えた：成立（件）:未成年の子 +${cnt(V + '成立（件）:未成年の子') - n0} ${ok(cnt(V + '成立（件）:未成年の子') - n0 === 1)}`);
}

// V2：声を上げない子へは渡らない
{
  const mom = mk(0);
  const kid = mk(20, MINOR);
  kid.motherId = mom.id;
  setWorld([mom, kid]);
  mom.wealth = 40;
  mom.larder.wares = 0;
  const before = coinSnap([mom, kid]);
  parentHandOff(state, mom);
  const tick0 = state.tick;
  for (let i = 0; i < CARE_INTERVAL; i++) {
    state.tick = tick0 + i;
    processParentHandOff(state);
  }
  state.tick = tick0;
  out.push(`V2. 声なし（未成年・余りあり・在場・知覚）：見直しと1生活日分の processParentHandOff の後 ${before} → ${coinSnap([mom, kid])} ${ok(before === coinSnap([mom, kid]))}`);
  const kid2 = mk(25, 0.4);
  kid2.motherId = mom.id;
  kid2.mission = buyMission(30);
  setWorld([mom, kid, kid2]);
  const b2 = coinSnap([mom, kid2]);
  parentHandOff(state, mom);
  out.push(`V2. 声なし（成人・買い課題の不足 30）：${b2} → ${coinSnap([mom, kid2])} ${ok(b2 === coinSnap([mom, kid2]))}`);
}

// V3：声が届かない。V4：聞き取ったが知覚していない
{
  const mom = mk(0);
  const kid = mk(6000, MINOR);
  kid.motherId = mom.id;
  setWorld([mom, kid]);
  mom.wealth = 40;
  const heard = broadcastSos(state, kid, 'tool');
  const u0 = cnt(V + '親に届かなかった（親ごと。渡らない）');
  const before = coinSnap([mom, kid]);
  const n = answerChildVoice(state, kid, heard);
  out.push(`V3. 6km の子の声：母が聞き取った ${heard.includes(mom)}、渡した ${n}、${before} → ${coinSnap([mom, kid])}、届かなかった +${cnt(V + '親に届かなかった（親ごと。渡らない）') - u0} ${ok(!heard.includes(mom) && n === 0 && before === coinSnap([mom, kid]) && cnt(V + '親に届かなかった（親ごと。渡らない）') - u0 === 1)}`);
  const p0 = cnt(V + '聞き取ったが親が子を知覚していない（渡らない）');
  const n2 = answerChildVoice(state, kid, [mom]);
  out.push(`V4. 強制：母を聞き手に入れた（母は子を知覚 ${perceivesPerson(state, mom, kid)}）：渡した ${n2}、${before} → ${coinSnap([mom, kid])}、知覚なし +${cnt(V + '聞き取ったが親が子を知覚していない（渡らない）') - p0} ${ok(!perceivesPerson(state, mom, kid) && n2 === 0 && before === coinSnap([mom, kid]) && cnt(V + '聞き取ったが親が子を知覚していない（渡らない）') - p0 === 1)}`);
  const stranger = mk(5);
  stranger.wealth = 80;
  const kid3 = mk(20, MINOR);
  setWorld([stranger, kid3]);
  const b3 = coinSnap([stranger, kid3]);
  const n3 = answerChildVoice(state, kid3, broadcastSos(state, kid3, 'tool'));
  out.push(`V4. 親でない人は声を聞いてもこの経路では渡さない：${n3}、${b3} → ${coinSnap([stranger, kid3])} ${ok(n3 === 0 && b3 === coinSnap([stranger, kid3]))}`);
}

// V5：量は親の余り（子の不足ではない）
{
  const dad = mk(0);
  const kid = mk(20, 0.4);
  kid.fatherId = dad.id;
  kid.mission = buyMission(5);
  kid.wealth = 1;
  setWorld([dad, kid]);
  dad.wealth = 60;
  const spare = dad.wealth - coinKeepOf(state, dad);
  const a0 = cnt(V + '成立（件）:成人した子');
  answerChildVoice(state, kid, broadcastSos(state, kid, 'tool'));
  out.push(`V5. 成人した子（不足 4）：子 1→${kid.wealth.toFixed(4)}（1＋父の余り ${spare.toFixed(4)}。不足の 4 ではない）、成立（件）:成人した子 +${cnt(V + '成立（件）:成人した子') - a0} ${ok(Math.abs(kid.wealth - 1 - spare) < 1e-9 && spare > 4 && cnt(V + '成立（件）:成人した子') - a0 === 1)}`);
  const n2 = answerChildVoice(state, kid, broadcastSos(state, kid, 'tool'));
  out.push(`V5. 余りを渡した後にもう一度声：渡した ${n2}（父の手持ち＝確保分） ${ok(n2 === 0)}`);
}

// U0：ソース
{
  const tr = src('src/engine/Trade.ts');
  const ur = src('src/engine/OwnRawUse.ts');
  const jd = src('src/engine/JobDemand.ts');
  const table = /job === '(minter|artisan|weaponsmith|builder|apothecary|salt_scraper|bell_warden)'/;
  const ui = tr.slice(tr.indexOf('export const usesRaw'), tr.indexOf('function takeGood'));
  out.push(`U0. Trade.usesRaw・OwnRawUse に職の名の固定表（job === '<職>'）：${table.test(ui) || table.test(ur) ? 'あり' : '0 件'} ${ok(!table.test(ui) && !table.test(ur))}`);
  const selfCalls = (tr.match(/(?<![A-Za-z])usesRaw\(/g) ?? []).length + (jd.match(/(?<![A-Za-z])usesRaw\(/g) ?? []).length;
  const seenCalls = (tr.match(/seenUsesRaw\(/g) ?? []).length + (jd.match(/seenUsesRaw\(/g) ?? []).length;
  out.push(`U0. 本人の usesRaw の呼び手：sellable の1か所（${selfCalls}）、他人を読む seenUsesRaw：交換の相手・売り込みの相手・職の見直しで見た人の3か所（${seenCalls}） ${ok(selfCalls === 1 && seenCalls === 3)}`);
  const otherDirect = /usesRaw\(o\b|usesRaw\(o\.s\b|usesRaw\(b\b/.test(tr.replace(/seenUsesRaw\([^)]*\)/g, '') + jd.replace(/seenUsesRaw\([^)]*\)/g, ''));
  out.push(`U0. 他人を知覚なしで usesRaw に通す行：${otherDirect ? 'あり' : '0 件'} ${ok(!otherDirect)}`);
  const seenGate = /if \(!perceivesPerson\(state, v, o\)\)/.test(ur);
  out.push(`U0. seenUsesRaw は perceivesPerson が偽なら読まずに false：${ok(seenGate)}`);
}

// U1：本人の履歴
{
  const a = mk(0);
  a.job = 'minter';
  setWorld([a]);
  a.larder.rawShiohaku = 3;
  const s0 = sellable(a, 'rawShiohaku');
  out.push(`U1. 職 minter・使った履歴なし：使う ${hasUsedRaw(a, 'rawShiohaku')}、売れる量 ${s0.toFixed(4)}（手元 3−0.5） ${ok(!hasUsedRaw(a, 'rawShiohaku') && Math.abs(s0 - 2.5) < 1e-9)}`);
  useOwn(state, a, 'rawShiohaku', 1, 'mint');
  const s1 = sellable(a, 'rawShiohaku');
  out.push(`U1. 本人の仕事で 1 使った（OwnedStock.useOwn）後：使う ${hasUsedRaw(a, 'rawShiohaku')}、売れる量 ${s1}、履歴 ${JSON.stringify(a.ownGoods.map((g) => [g.out, g.job, g.used, g.made, g.sold]))} ${ok(hasUsedRaw(a, 'rawShiohaku') && s1 === 0)}`);
  a.job = 'farmer';
  const s2 = sellable(a, 'rawShiohaku');
  out.push(`U1. 職を farmer に替えた：今の職で使った記録なし → 使う ${hasUsedRaw(a, 'rawShiohaku')}、売れる量 ${s2.toFixed(4)} ${ok(!hasUsedRaw(a, 'rawShiohaku') && Math.abs(s2 - 1.5) < 1e-9)}`);
  const b = mk(5);
  b.job = 'apothecary';
  b.larder.herbs = 2;
  out.push(`U1. 職 apothecary・薬草を使った履歴なし：売れる量 ${sellable(b, 'herbs').toFixed(4)}（固定表なら 0） ${ok(Math.abs(sellable(b, 'herbs') - 1.5) < 1e-9)}`);
}

// U2・U3：他人
{
  const v = mk(0);
  const near = mk(30);
  const nearJobOnly = mk(40);
  const far = mk(6000);
  near.job = 'minter';
  nearJobOnly.job = 'minter';
  far.job = 'minter';
  setWorld([v, near, nearJobOnly, far]);
  near.larder.rawShiohaku = 2;
  far.larder.rawShiohaku = 2;
  useOwn(state, near, 'rawShiohaku', 1, 'mint');
  useOwn(state, far, 'rawShiohaku', 1, 'mint');
  out.push(`U2. 前提：v は 30m の minter を知覚 ${perceivesPerson(state, v, near)}、6km の minter を知覚 ${perceivesPerson(state, v, far)}、両者とも使った履歴 ${hasUsedRaw(near, 'rawShiohaku') && hasUsedRaw(far, 'rawShiohaku')} ${ok(perceivesPerson(state, v, near) && !perceivesPerson(state, v, far))}`);
  out.push(`U2. seenUsesRaw：知覚した相手 ${seenUsesRaw(state, v, near, 'rawShiohaku', '確認')}、知覚していない相手 ${seenUsesRaw(state, v, far, 'rawShiohaku', '確認')}、知覚したが職の名だけ（履歴なし）${seenUsesRaw(state, v, nearJobOnly, 'rawShiohaku', '確認')} ${ok(seenUsesRaw(state, v, near, 'rawShiohaku', '確認') && !seenUsesRaw(state, v, far, 'rawShiohaku', '確認') && !seenUsesRaw(state, v, nearJobOnly, 'rawShiohaku', '確認'))}`);
  v.rawOutlets = [];
  seenJobSignals(state, v);
  const ids = v.rawOutlets.filter((o) => o.kind === 'rawShiohaku').map((o) => o.id);
  out.push(`U3. seenJobSignals 後の v の売り先（原石潮珀）：${JSON.stringify(ids)}（30m の使った人 #${near.id} だけ。職の名だけの #${nearJobOnly.id}・知覚外の #${far.id} は入らない） ${ok(ids.length === 1 && ids[0] === near.id)}`);
}

console.log(out.join('\n'));
console.log(bad === 0 ? '\n全項目 成立' : `\n不成立 ${bad} 件`);
if (bad > 0) process.exitCode = 1;
