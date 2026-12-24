/**
 * 海・山の民の現れ方の元を親の記録に（2026-12-21 判断19 (b)）の構造確認。**実走の事例ではない**（死・霧・位置・持ち物を強制する）。
 * 実際の関数（SimulationEngine.initSimulation、FateAndMortalityProcessor.processLifeCycleAndFates、
 * WorldLifecycleProcesses.processPlaceGeneration、ParentHandOff.parentHandOff、ChildVoiceHandOff.answerChildVoice）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/nativeOriginStructureCheck.ts
 *  N0. ソース：海・山の民を作る new WorldAgent は親を constructor に渡さない（記録は NativeOrigin.recordOrigin で後から書く）。recordOrigin は乱数を使わない
 *  N1. 創世の第一世代：親の記録なし（-1／-1）
 *  N2. 再出現：死んだ個体の枠を置き換えた個体に、死んだ個体の id が性別の側の片方だけに書かれ、もう片方は -1
 *  N3. 原型：潮間帯の海の民 src から成った山の民の原型に、src の id が性別の側の片方だけに書かれる。湧きの海の民は記録なし
 *  N4. 原型の子（強制で山を登り終えた＝社会の担い手）を、元の海の民が知覚し在場すれば手袋の見直しで渡る。知覚していなければ渡らない
 *  N5. 声の手渡し：聞き取った元の海の民が子を知覚し在場すれば塩貨が渡る。聞き取っても知覚していなければ渡らない
 *  N6. 再出現の子：元（死んだ個体）は生きていないので、親子の経路で親から物は渡らない（親の見直し・声の手渡しの相手がいない）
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
import { parentHandOff } from '../../src/engine/ParentHandOff';
import { answerChildVoice } from '../../src/engine/ChildVoiceHandOff';
import { processLifeCycleAndFates } from '../../src/engine/FateAndMortalityProcessor';
import { processPlaceGeneration } from '../../src/engine/WorldLifecycleProcesses';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { isAt } from '../../src/engine/Venues';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { originPathOf } from '../../src/engine/NativeOrigin';
import { runBeats } from '../timescale/clock';
import { homelandAtLevel, homelandX, levelOf } from '../../src/models/Geography';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const configRepo = new WorldConfigRepository();
const engine = new SimulationEngine(configRepo, new SimulationHistoryRepository(), 1000);
const state = engine.getState();
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const cnt = (k: string): number => state.familyMeter.counts['元の記録:' + k] ?? 0;
const sides = (a: WorldAgent): string => `母 ${a.motherId}／父 ${a.fatherId}`;
const oneSide = (a: WorldAgent, o: WorldAgent): boolean =>
  o.sex === 'female' ? a.motherId === o.id && a.fatherId === -1 : a.fatherId === o.id && a.motherId === -1;

// N0：ソース
{
  const files = ['src/engine/SimulationEngine.ts', 'src/engine/FateAndMortalityProcessor.ts', 'src/engine/WorldLifecycleProcesses.ts'];
  const natives = files.flatMap((f) => (src(f).match(/new WorldAgent\([^;]*?\);/gs) ?? []).filter((s) => !/'human'/.test(s)));
  const noParent = natives.every((s) => /state,\s*(this\.)?rng\s*\)\s*;$/.test(s.replace(/\s+/g, ' ').replace(/ \)/g, ')')));
  out.push(`N0. 海・山の民を作る new WorldAgent ${natives.length} か所、どれも親を constructor に渡さない（state, rng で閉じる）：${ok(natives.length === 6 && noParent)}`);
  const no = src('src/engine/NativeOrigin.ts');
  out.push(`N0. NativeOrigin は乱数（rng・Math.random）を使わない：${ok(!/rng|Math\.random/.test(no))}`);
  const calls = files.map((f) => (src(f).match(/recordOrigin\(/g) ?? []).length);
  out.push(`N0. recordOrigin の呼び出し（SimulationEngine／Fate／WorldLifecycle）：${calls.join('／')} ${ok(calls[0] === 2 && calls[1] === 2 && calls[2] === 2)}`);
}

// N1：創世の第一世代
{
  const first = state.agents.filter((a) => a.species !== 'human');
  const none = first.every((a) => a.motherId === -1 && a.fatherId === -1);
  out.push(`N1. 創世の第一世代 ${first.length} 体：親の記録なし ${none}、「記録なし（件）:創世」の計 ${cnt('記録なし（件）:創世:highlander:創世の第一世代（元の個体が実在しない）') + cnt('記録なし（件）:創世:abyssal:創世の第一世代（元の個体が実在しない）')} ${ok(none && first.length > 0)}`);
}

runBeats(engine, 5);
const rng = new SeededRandom(7);
const m = metersToNorm(state.scale, 1);
state.agentGrid = null;
state.space.running = false;
state.threats = [];

// N2：再出現（山の民・海の民）
for (const sp of ['highlander', 'abyssal'] as const) {
  const dead = state.agents.find((a) => a.species === sp)!;
  const prior = new Set(state.agents.map((a) => a.id));
  dead.energy = 0;
  // 強制：生まれ直す力を満たしておく（空きの加算が0でも立つ）
  state.rebirthCredit[sp] = 1;
  const before = state.reemergedCount;
  processLifeCycleAndFates(state, rng);
  const fresh = state.agents.filter((a) => !prior.has(a.id) && a.species === sp);
  const reborn = fresh[0] ?? dead;
  const replaced = state.reemergedCount === before + 1 && fresh.length === 1 && !state.agents.includes(dead);
  out.push(`N2. 再出現（${sp}）：死んだ #${dead.id}（${dead.sex}）の枠を #${reborn.id} が置き換え ${replaced}、記録 ${sides(reborn)}、片方だけ ${oneSide(reborn, dead)}、経路 ${originPathOf(state, reborn)} ${ok(replaced && oneSide(reborn, dead) && originPathOf(state, reborn) === '再出現')}`);
  // N6：元は生きていない。親の見直し・声の手渡しの相手がいない
  const living = state.agents.some((p) => p.id === reborn.motherId || p.id === reborn.fatherId);
  out.push(`N6. 再出現（${sp}）の子の元 #${dead.id} は生きていない：${ok(!living)}`);
}

// N3：原型（山の民）・湧き（海の民）
{
  const hs = state.agents.filter((a) => a.species === 'highlander');
  for (const h of hs.slice(1)) h.energy = -1; // 人数を減らして湧く間隔を短くする（強制）
  state.agents = state.agents.filter((a) => a.energy >= 0 || a.species !== 'highlander');
  agentsChanged(state);
  const ex = state.agents.find((a) => a.species === 'abyssal')!;
  // 潮間帯の段（世界の座標の y は段ではない）へ置き、潮珀を吐く海の民が少なくとも1人いる状態にする
  Object.assign(ex, homelandAtLevel(homelandX(0.5), 0.55));
  let proto: WorldAgent | undefined;
  let spawned: WorldAgent | undefined;
  const ids = new Set(state.agents.map((a) => a.id));
  for (let t = 0; t < 400 && (!proto || !spawned); t++) {
    state.tick++;
    processPlaceGeneration(state, configRepo, rng, 1);
    for (const a of state.agents) {
      if (ids.has(a.id)) continue;
      ids.add(a.id);
      if (a.species === 'highlander' && a.genesis === 'prototype') proto ??= a;
      if (a.species === 'abyssal') spawned ??= a;
    }
  }
  const srcA = proto ? state.agents.find((a) => a.id === proto!.motherId || a.id === proto!.fatherId) : undefined;
  out.push(`N3. 原型 #${proto?.id}：${proto ? sides(proto) : 'n/a'}、元は潮間帯（地形の段 0.4〜0.72）の海の民 #${srcA?.id}（段=${srcA ? levelOf(srcA).toFixed(3) : 'n/a'}）、片方だけ ${!!(proto && srcA && oneSide(proto, srcA))} ${ok(!!proto && !!srcA && srcA.species === 'abyssal' && levelOf(srcA) > 0.4 && levelOf(srcA) < 0.72 && oneSide(proto, srcA) && originPathOf(state, proto) === '原型')}`);
  out.push(`N3. 湧きの海の民 #${spawned?.id ?? 'n/a'}：${spawned ? sides(spawned) : 'n/a（強制の 400 Tick で湧かなかった）'} ${spawned ? ok(spawned.motherId === -1 && spawned.fatherId === -1 && originPathOf(state, spawned) === undefined) : '未確認'}`);

  // N4・N5：原型の子と元の海の民
  if (proto && srcA) {
    const kid = proto;
    const par = srcA;
    const place = (dxM: number): void => {
      kid.x = par.x + dxM * m;
      kid.y = par.y;
      kid.homeX = kid.x;
      kid.homeY = kid.y;
      state.agentGrid = null;
    };
    const prep = (): void => {
      for (const a of [kid, par]) {
        a.energy = 90;
        a.satiety = 80;
        a.noise = 0;
        a.spatial.mist = 0;
        a.mission = null;
        a.familyNeed = 0;
      }
      kid.hasGloves = false;
      kid.larder.wares = 0;
      par.larder.wares = 2;
      kid.wealth = 0;
      par.wealth = 500;
    };
    // 社会の担い手でない原型（登りの途中）：見直しに入らない
    prep();
    place(20);
    const n0 = parentHandOff(state, par);
    out.push(`N4. 原型（genesis=prototype、社会の担い手でない）は見直しに入らない：渡った ${n0} 件 ${ok(n0 === 0)}`);
    kid.genesis = 'climbed'; // 強制：山を登り終えた
    prep();
    place(20);
    const seen = perceivesPerson(state, par, kid);
    const here = isAt(state, kid, par);
    const n1 = parentHandOff(state, par);
    out.push(`N4. 20m（知覚 ${seen}・在場 ${here}）：手袋が渡った ${n1} 件、子の手袋 ${kid.hasGloves}、計「親子経路:手渡し（見直し）:手袋が渡った:原型:highlander」${cnt('親子経路:手渡し（見直し）:手袋が渡った:原型:highlander')} ${ok(seen && here && n1 === 1 && kid.hasGloves)}`);
    prep();
    place(6000);
    const seenFar = perceivesPerson(state, par, kid);
    const n2 = parentHandOff(state, par);
    out.push(`N4. 6km（知覚 ${seenFar}）：渡った ${n2} 件、子の手袋 ${kid.hasGloves} ${ok(!seenFar && n2 === 0 && !kid.hasGloves)}`);
    // N5：声
    prep();
    place(20);
    const g1 = answerChildVoice(state, kid, [par]);
    out.push(`N5. 声を聞き取った元の海の民（20m・知覚・在場）：塩貨を渡した親 ${g1}、子の塩貨 ${kid.wealth.toFixed(3)} ${ok(g1 === 1 && kid.wealth > 0)}`);
    prep();
    place(6000);
    const g2 = answerChildVoice(state, kid, [par]);
    out.push(`N5. 声を聞き取ったとして渡しても（6km・知覚 ${perceivesPerson(state, par, kid)}）：渡した親 ${g2}、子の塩貨 ${kid.wealth} ${ok(g2 === 0 && kid.wealth === 0)}`);
  } else out.push('N4・N5. 原型が現れず確認できなかった：【不成立】');
}

out.push('', `不成立 ${bad} 件`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
