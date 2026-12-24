/**
 * 三次産業の受け手の知覚判定の置き換え（2026-12-20 その8）の構造確認。**実走の事例ではない**（位置・体力・濁り・反逆・霧・職を強制する）。
 * 実際の TertiaryService.runTertiaryIndustry を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/tertiaryReceiverStructureCheck.ts
 *  T. 世界の集計・配り手の側の走査なしに、受け手の判定が受け手本人の知覚（配り手を知覚しているか）と本人の兆しで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { runTertiaryIndustry } from '../../src/engine/TertiaryService';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { isWorkingHuman } from '../../src/engine/JobAssignment';
import { wantsRestMeal } from '../../src/engine/RestMeal';
import { sightReach } from '../../src/engine/space/Sight';
import { infoDistance } from '../../src/data/informationChannels';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_ITEMS } from '../../src/data/foodItems';
import { preservedFoodTotal } from '../../src/models/EcosystemGrid';
import type { WorldAgent } from '../../src/models/WorldAgent';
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
const counts = state.familyMeter.counts;
const cnt = (k: string): number => counts[`三次受け手:${k}`] ?? 0;

const all = [...state.agents].sort((p, q) => p.id - q.id);
const humans = all.filter((a) => a.species === 'human');
const pool = [...humans, ...all.filter((a) => a.species !== 'human')];
// 配り手には働ける力のある者（年齢）を選ぶ。いなければ先頭の者の年齢を寿命の3割に強制する（強制した状態）
let giver = pool.find((a) => a.workCapacity > 0);
if (!giver) {
  giver = pool[0];
  giver.age = giver.maxAge * 0.3;
  out.push(`（注）tick 5 に働ける力のある個体がいないので、#${giver.id} の年齢を寿命の3割に強制した`);
}
const pick = [giver, ...pool.filter((a) => a !== giver)].slice(0, 5);
if (pick.length < 5) throw new Error('個体が足りない（未検証）');
const [P, SEE, FOG, CALM, FAR] = pick;
if (pick.some((a) => a.species !== 'human')) out.push(`（注）tick 5 の人間は ${humans.length} 人。足りない役は非人間（${pick.filter((a) => a.species !== 'human').map((a) => `#${a.id} ${a.species}`).join('、')}）を使い、職を持たせて働く者にした。種族は書き換えていない`);
// 強制した状態：空間の区切りを外し（nearbyAgents は state.agents を返す）、世界にはこの5人だけを置く
state.agentGrid = null;
state.agents = [P, SEE, FOG, CALM, FAR];
state.space.running = false;
const deed = infoDistance(state.scale, 'deedSee');
const m = metersToNorm(state.scale, 1);
// 東西に見通しのきく低地。(0.5,0.5) は今の地形では尾根の陰で、霧でなく地形で目が切れる
const ORIGIN = { x: 2, y: 5 };
const place = (a: WorldAgent, dxM: number): void => {
  a.x = ORIGIN.x + dxM * m;
  a.y = ORIGIN.y;
};
for (const a of [SEE, FOG, CALM, FAR]) a.job = 'fisher_hunter';
const workingAll = [SEE, FOG, CALM, FAR].every(isWorkingHuman);
out.push(`（前提）受け手の役4人が働く者（isWorkingHuman）である ${ok(workingAll)}。配り手 #${P.id}（${P.species}）の働ける力 ${P.workCapacity.toFixed(3)} ${ok(P.workCapacity > 0)}`);

// 霧で FOG が配り手を知覚しない距離を探す（deedSee の内）
FOG.spatial.mist = 1;
place(P, 0);
place(FOG, -40); // 見晴らしは立っている所で決まるので、受け手の役の置き場の近くから測る
const reachMist = sightReach(state, FOG, 'person', ORIGIN.x, ORIGIN.y);
const dFog = Math.min(deed - 1 * m, reachMist + 5 * m) / m;
FOG.spatial.mist = 0;

const reset = (job: 'innkeeper' | 'storyteller' | 'mercenary'): void => {
  P.job = job;
  P.workedTicks = 6;

  for (const f of FOOD_ITEMS) P.larder.food[f.id] = 0;
  P.larder.food['salted_fish'] = 10;
  for (const a of [P, SEE, FOG, CALM, FAR]) {
    a.spatial.mist = 0;
    a.spatial.trapped = null;
    a.energy = 80;
    a.noise = 0;
    a.rebellion = 0;
  }
  FOG.spatial.mist = 1;
  place(P, 0);
  place(SEE, 30);
  place(FOG, -dFog);
  place(CALM, 40);
  place(FAR, 50000);
};

// T1：ソース
{
  const ts = src('src/engine/TertiaryService.ts');
  const ind = src('src/engine/IndustrySupplyChainEngine.ts');
  const recv = ts.slice(ts.indexOf('export function receiversOf'), ts.indexOf('function noteReceived'));
  const run = ts.slice(ts.indexOf('export function runTertiaryIndustry'), ts.indexOf('function noteTertiary'));
  const c =
    !/state\.agents/.test(ts) &&
    !/function runTertiaryIndustry/.test(ind) &&
    !/around\(/.test(ind + ts) &&
    /import \{ runTertiaryIndustry \} from '\.\/TertiaryService'/.test(readFileSync('src/engine/IndustrySupplyChainEngine.ts', 'utf8')) &&
    /perceivesPerson\(state, o, a\)/.test(recv) &&
    /wants\(job, o\)/.test(recv) &&
    (run.match(/receiversOf\(state, a, '/g) ?? []).length === 3 &&
    !/nearbyAgents/.test(run);
  out.push(`T1. ソース：IndustrySupplyChainEngine に runTertiaryIndustry・around() がない（TertiaryService から読み込む）。TertiaryService は state.agents を読まない。受け手は receiversOf（受け手が配り手を perceivesPerson(state, o, a) で知覚し、本人の兆し wants(job, o) がある）だけで決まり、三つの職とも receiversOf を通る ${ok(c)}`);
}

const reachSee = deed / m;
out.push(`（条件）deedSee ${reachSee.toFixed(0)}m。霧（受け手の mist=1）で知覚できる距離 ${(reachMist / m).toFixed(1)}m、霧の受け手は ${dFog.toFixed(1)}m に置く`);
if (reachMist >= deed - 1e-9) out.push('（注）霧を強制しても deedSee の内で知覚しない状態を作れなかった。T2〜T4 の霧の受け手の行は未検証');

// 対照：霧がなければ、霧の受け手の役はその距離から配り手を知覚する（知覚が切れるのは霧のせい）
{
  reset('innkeeper');
  FOG.spatial.mist = 0;
  const clear = perceivesPerson(state, FOG, P);
  FOG.spatial.mist = 1;
  const misted = perceivesPerson(state, FOG, P);
  out.push(`（前提）霧の受け手は晴れていれば配り手を知覚する ${clear}、霧では知覚しない ${!misted} ${ok(clear && !misted)}`);
}

// T2：酒場
{
  reset('innkeeper');
  SEE.energy = 20;
  FOG.energy = 20;
  CALM.energy = 80;
  FAR.energy = 20;
  const pre = { see: perceivesPerson(state, SEE, P), fog: perceivesPerson(state, FOG, P), calm: perceivesPerson(state, CALM, P), wSee: wantsRestMeal(SEE), wCalm: wantsRestMeal(CALM) };
  const food0 = preservedFoodTotal(P.larder);
  const got0 = cnt('受けた（本人の知覚と本人の兆しから）:innkeeper');
  runTertiaryIndustry(state, [P]);
  const got = cnt('受けた（本人の知覚と本人の兆しから）:innkeeper') - got0;
  const c = pre.see && !pre.fog && pre.calm && pre.wSee && !pre.wCalm && SEE.energy === 32 && FOG.energy === 20 && CALM.energy === 80 && FAR.energy === 20 && got === 1 && Math.abs(food0 - preservedFoodTotal(P.larder) - 0.25) < 1e-9;
  out.push(
    `T2. 酒場：知覚して疲れた人（体力20）は 20→${SEE.energy}、霧で亭主を知覚しない疲れた人（体力20、知覚 ${pre.fog ? 'する' : 'しない'}）は 20→${FOG.energy}、知覚しているが疲れていない人（体力80、一皿を欲しがる ${pre.wCalm ? '真' : '偽'}）は 80→${CALM.energy}、50km 先の疲れた人は 20→${FAR.energy}。受けた ${got} 人、亭主の保存食 ${food0}→${preservedFoodTotal(P.larder)}（基準の around() なら deedSee の内の3人に振る舞っていた） ${ok(c)}`
  );
}

// T3：語り
{
  reset('storyteller');
  SEE.noise = 30;
  FOG.noise = 30;
  CALM.noise = 0;
  FAR.noise = 30;
  const got0 = cnt('受けた（本人の知覚と本人の兆しから）:storyteller');
  const no0 = cnt('受けなかった:本人に兆しなし（晴らす濁りがない）:storyteller');
  runTertiaryIndustry(state, [P]);
  const got = cnt('受けた（本人の知覚と本人の兆しから）:storyteller') - got0;
  const no = cnt('受けなかった:本人に兆しなし（晴らす濁りがない）:storyteller') - no0;
  const c = SEE.noise < 30 && FOG.noise === 30 && FAR.noise === 30 && got === 1 && no === 1;
  out.push(`T3. 語り：聞き取れる人の濁り 30→${SEE.noise.toFixed(3)}、霧で語り手を知覚しない人 30→${FOG.noise}、50km 先 30→${FAR.noise}、濁り0の人は受け手に数えない（${no}）。受けた ${got} 人 ${ok(c)}`);
}

// T4：傭兵
{
  reset('mercenary');
  SEE.rebellion = 50;
  FOG.rebellion = 50;
  CALM.rebellion = 10;
  FAR.rebellion = 50;
  const got0 = cnt('受けた（本人の知覚と本人の兆しから）:mercenary');
  runTertiaryIndustry(state, [P]);
  const got = cnt('受けた（本人の知覚と本人の兆しから）:mercenary') - got0;
  const c = SEE.rebellion < 50 && FOG.rebellion === 50 && CALM.rebellion === 10 && FAR.rebellion === 50 && got === 1;
  out.push(`T4. 傭兵：見張りを知覚した反逆者 50→${SEE.rebellion.toFixed(3)}、霧で知覚しない反逆者 50→${FOG.rebellion}、知覚しているが反逆10の人 10→${CALM.rebellion}、50km 先 50→${FAR.rebellion}。鎮まった ${got} 人 ${ok(c)}`);
}

// T5：働いていない配り手は誰にも配らない（基準どおり）
{
  reset('storyteller');
  SEE.noise = 30;
  P.workedTicks = 0;
  runTertiaryIndustry(state, [P]);
  out.push(`T5. 配り手の workedTicks=0：知覚して濁り30の人 30→${SEE.noise} ${ok(SEE.noise === 30)}`);
}

// T6：監査の欄
{
  const audit = Object.entries(counts).filter(([k]) => k.startsWith('三次受け手:監査:')).reduce((s, [, v]) => s + v, 0);
  const notSeen = ['innkeeper', 'storyteller', 'mercenary'].map((j) => cnt(`受けなかった:配り手を知覚していない:${j}`));
  out.push(`T6. 監査:配り手を知覚せずに受けた の合計 ${audit}。受けなかった:配り手を知覚していない（酒場/語り/傭兵）${notSeen.join('/')} ${ok(audit === 0 && (reachMist >= deed - 1e-9 || notSeen.every((n) => n === 1)))}`);
}

out.push(`不成立 ${bad}`);
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
