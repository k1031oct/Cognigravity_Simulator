/**
 * 第1段階の追加修正（2026-12-20 判断5〜8）の構造確認。**実走の事例ではない**（状態・位置・数を強制する）。
 * 使い方: npx tsx scripts/emergence/stage1RemainderStructureCheck.ts
 *  K5. 判断5：鉱山の小競り合いの激しさ（MiningSkirmishSense）
 *      K5a ソース：tryMiningSkirmish と MiningSkirmishSense のコードに、世界の鉱夫の数（miners.length）・世界の結節の総数
 *          （shiohakuNodes.length）・populationFactor／scaleCount を読む行がないこと。MiningSkirmishSense が state.shiohakuNodes・state.agents を直接読まないこと
 *      K5b 強制：行為者の目に入る鉱脈1・知覚した他の鉱夫1 → 激しさ min(2, 2/1)=2。遠くに鉱脈と鉱夫を足して世界の総数を変えても同じ
 *      K5c 強制：目に入る鉱脈がない行為者／知覚している他の鉱夫がいない行為者は奪い合いの場にいない（null）
 *  K6. 判断6：場所ごとの容量（PlaceCapacity）に populationFactor が掛からないこと（ソース）と、倍率を変えても余地の判定が変わらないこと
 *  K7. 判断7：Trade.barterForFood で成った交換で、品を渡した側と食料を渡した側の ownGoods の sold が増えること（塩貨は動かない）
 *  K8. 判断8：ParentHandOff.coinShortOf が子の内部の課題（c.mission）を読む行が残っていること（今回は変更していない。事実の確認だけ）
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { skirmishActor, skirmishSightOf } from '../../src/engine/MiningSkirmishSense';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { veinsInSight } from '../../src/engine/VeinSight';
import { capacityPlaceOf, nodeRoomAt, sandRoomAt, NODES_PER_PLACE, SAND_ARTS_PER_PLACE } from '../../src/engine/PlaceCapacity';
import { barterForFood, sellable } from '../../src/engine/Trade';
import { tradeUnderstood } from '../../src/engine/Languages';
import { infoDistance } from '../../src/data/informationChannels';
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
const src = (p: string): string => readFileSync(p, 'utf8');
const body = (p: string, fn: string): string => {
  const s = src(p);
  const i = s.indexOf(`function ${fn}(`);
  return i < 0 ? '' : s.slice(i, s.indexOf('\n}\n', i));
};
const codeOnly = (s: string): string =>
  s
    .split('\n')
    .filter((l) => !/^\s*(\*|\/\*\*|\/\/)/.test(l))
    .map((l) => l.replace(/\/\/.*$/, ''))
    .join('\n');

// K5a
{
  const fn = codeOnly(body('src/engine/ConflictAndCommunityEngine.ts', 'tryMiningSkirmish'));
  const sense = codeOnly(src('src/engine/MiningSkirmishSense.ts'));
  const worldReads = (s: string): string[] => (s.match(/miners\.length|shiohakuNodes\.length|populationFactor|scaleCount/g) ?? []);
  out.push(`K5a. tryMiningSkirmish の本体（コード）で世界の鉱夫の数・結節の総数・populationFactor を読む箇所：${worldReads(fn).length} 件 ${ok(worldReads(fn).length === 0)}`);
  out.push(`K5a. MiningSkirmishSense のコードで同じものを読む箇所：${worldReads(sense).length} 件 ${ok(worldReads(sense).length === 0)}`);
  const direct = sense.match(/state\.(shiohakuNodes|agents)/g) ?? [];
  out.push(`K5a. MiningSkirmishSense が state.shiohakuNodes・state.agents を直接読む箇所：${direct.length} 件（鉱脈は VeinSight.veinsInSight、人は perceivesPerson を通す） ${ok(direct.length === 0)}`);
  out.push(`K5a. tryMiningSkirmish が skirmishActor の結果で火種を溜める：${ok(/skirmishActor\(state, miners\)/.test(fn) && /fuseLit\(state, "mining_skirmish", sight \? 0\.2 \+ sight\.competition : 0\)/.test(fn))}`);
}

const agents = state.agents.slice(0, 6) as WorldAgent[];
const [M1, M2, M3, M4] = agents;
const asHuman = (a: WorldAgent, x: number, y: number, greed: number): void => {
  a.species = 'human';
  a.x = x;
  a.y = y;
  a.w[2] = greed;
  a.spatial.trapped = null;
};

// K5b・K5c
{
  const sight = infoDistance(state.scale, 'deedSee');
  const X = 0.5;
  const Y = 0.55;
  asHuman(M1, X, Y, 0.9);
  asHuman(M2, X + sight * 0.2, Y, 0.6);
  asHuman(M3, 0.05, 0.62, 0.95); // 遠くの鉱夫（M1 から知覚されない）
  asHuman(M4, 0.95, 0.62, 0.8); // 遠くの鉱夫
  state.agents = agents as typeof state.agents;
  state.agentGrid = null;
  state.shiohakuNodes = [{ x: X + sight * 0.5, y: Y, value: 20, origin: 'initial', born: 0 }];
  const p12 = perceivesPerson(state, M1, M2);
  const p13 = perceivesPerson(state, M1, M3);
  out.push(`K5b. 前提：M1 は M2 を知覚 ${p12}、遠くの M3 を知覚 ${p13}、M1 の目に入る鉱脈 ${veinsInSight(state, M1).length}`);
  const miners = [M1, M2, M3, M4];
  const s1 = skirmishSightOf(state, M1, miners);
  out.push(`K5b. M1 の奪い合いの場：目に入る鉱脈 ${s1?.veinsSeen}、知覚した他の鉱夫 ${s1?.rivals.map((r) => '#' + r.id).join(',')}、激しさ ${s1?.competition} ${ok(!!s1 && s1.veinsSeen === 1 && s1.rivals.length === 1 && s1.rivals[0] === M2 && s1.competition === 2)}`);
  // 遠くに鉱脈を足す（世界の総数を変える）
  for (let i = 0; i < 200; i++) state.shiohakuNodes.push({ x: 0.05 + (i % 10) * 0.005, y: 0.66, value: 20, origin: 'initial', born: 0 });
  const s2 = skirmishSightOf(state, M1, miners);
  out.push(`K5b. 遠くに鉱脈 200 を足した（世界の総数 ${state.shiohakuNodes.length}）：激しさ ${s2?.competition}（足す前 ${s1?.competition}） ${ok(!!s2 && s2.competition === s1?.competition && s2.veinsSeen === s1?.veinsSeen)}`);
  const s3 = skirmishSightOf(state, M1, [...miners, ...state.agents.slice(6)]);
  out.push(`K5b. 鉱夫の一覧に遠くの者を足した：激しさ ${s3?.competition} ${ok(!!s3 && s3.competition === s1?.competition)}`);
  // 近くに鉱脈をもう1つ：激しさ 2/2=1
  state.shiohakuNodes.push({ x: X - sight * 0.5, y: Y, value: 20, origin: 'initial', born: 0 });
  const s4 = skirmishSightOf(state, M1, miners);
  out.push(`K5b. 目に入る鉱脈を2にした：激しさ ${s4?.competition} ${ok(!!s4 && s4.veinsSeen === 2 && s4.competition === 1)}`);
  const pf0 = state.scale.populationFactor;
  (state.scale as { populationFactor: number }).populationFactor = 100;
  const s5 = skirmishSightOf(state, M1, miners);
  (state.scale as { populationFactor: number }).populationFactor = pf0;
  out.push(`K5b. populationFactor を 100 にしても：激しさ ${s5?.competition} ${ok(!!s5 && s5.competition === s4?.competition)}`);
  // 行為者：強欲の順で、場にいる最初の者（M3 は強欲が最大だが、目に入る鉱脈も知覚した鉱夫もない）
  const act = skirmishActor(state, miners);
  out.push(`K5b. 行為者：#${act?.actor.id}（M1=#${M1.id}。いちばん強欲な遠くの M3=#${M3.id} は場にいない）相手 #${act?.rivals[0]?.id} ${ok(act?.actor === M1 && act?.rivals[0] === M2)}`);
  // K5c
  state.shiohakuNodes = [{ x: 0.05, y: 0.66, value: 20, origin: 'initial', born: 0 }];
  const n1 = skirmishSightOf(state, M1, miners);
  out.push(`K5c. 目に入る鉱脈がない（世界には鉱脈1）：${n1 === null ? 'null' : '場あり'} ${ok(n1 === null)}`);
  state.shiohakuNodes = [{ x: X + sight * 0.5, y: Y, value: 20, origin: 'initial', born: 0 }];
  const n2 = skirmishSightOf(state, M1, [M1, M3, M4]);
  out.push(`K5c. 知覚している他の鉱夫がいない（世界には鉱夫3）：${n2 === null ? 'null' : '場あり'} ${ok(n2 === null)}`);
  const n3 = skirmishActor(state, [M1, M3, M4]);
  out.push(`K5c. その時の行為者：${n3 === null ? 'なし' : '#' + n3.actor.id} ${ok(n3 === null)}`);
}

// K6
{
  const s = codeOnly(src('src/engine/PlaceCapacity.ts'));
  const reads = s.match(/populationFactor|scaleCount/g) ?? [];
  out.push(`K6. PlaceCapacity のコードで populationFactor・scaleCount を読む箇所：${reads.length} 件 ${ok(reads.length === 0)}`);
  out.push(`K6. 区画ごとの容量：砂絵 ${SAND_ARTS_PER_PLACE}、結節 ${NODES_PER_PLACE}`);
  const x = 0.4;
  const y = 0.5;
  const place = capacityPlaceOf(x, y);
  state.sandArts = [];
  state.shiohakuNodes = [];
  for (let i = 0; i < SAND_ARTS_PER_PLACE - 1; i++) state.sandArts.push({ x, y, life: 100 });
  for (let i = 0; i < NODES_PER_PLACE - 1; i++) state.shiohakuNodes.push({ x, y, value: 20, origin: 'initial', born: 0 });
  const r1 = [sandRoomAt(state, place), nodeRoomAt(state, place)];
  state.sandArts.push({ x, y, life: 100 });
  state.shiohakuNodes.push({ x, y, value: 20, origin: 'initial', born: 0 });
  const r2 = [sandRoomAt(state, place), nodeRoomAt(state, place)];
  const pf0 = state.scale.populationFactor;
  (state.scale as { populationFactor: number }).populationFactor = 100;
  const r3 = [sandRoomAt(state, place), nodeRoomAt(state, place)];
  (state.scale as { populationFactor: number }).populationFactor = pf0;
  out.push(`K6. 基本値−1 の時の余地（砂絵・結節）：${r1.join('・')} ${ok(r1[0] && r1[1])}`);
  out.push(`K6. 基本値ちょうどの時の余地：${r2.join('・')} ${ok(!r2[0] && !r2[1])}`);
  out.push(`K6. populationFactor を 100 にしても：${r3.join('・')} ${ok(!r3[0] && !r3[1])}`);
}

// K7
{
  const fn = codeOnly(body('src/engine/Trade.ts', 'noteBarter'));
  out.push(`K7. Trade.noteBarter が渡した側の履歴を書く（noteSoldGood(state, giver, kind)・noteSoldGood(state, taker, 'food')）：${ok(/noteSoldGood\(state, giver, kind\)/.test(fn) && /noteSoldGood\(state, taker, 'food'\)/.test(fn))}`);
  const [, , , , G, T] = agents;
  for (const a of [G, T]) {
    a.species = 'human';
    a.tongue = 0;
    a.tongueSettled = true;
    a.spatial.trapped = null;
    a.ownGoods = [];
    a.x = 0.5;
    a.y = 0.45;
    a.workLots = [];
    a.workRound = null;
  }
  G.job = 'artisan';
  G.wealth = 0;
  G.larder.tools = 1;
  G.hasTool = true;
  for (const k of Object.keys(G.larder.food) as (keyof typeof G.larder.food)[]) G.larder.food[k] = 0;
  T.job = 'farmer';
  T.wealth = 3;
  T.hasTool = false;
  T.larder.tools = 0;
  T.larder.wares = 1;
  T.setAside = 0;
  const fk = Object.keys(T.larder.food)[0] as keyof typeof T.larder.food;
  T.larder.food[fk] = 40;
  state.agents = [G, T] as typeof state.agents;
  state.agentGrid = null;
  const g0 = G.wealth;
  const t0 = T.wealth;
  out.push(`K7. （前提）T の売りに出せる食料 ${sellable(T, 'food').toFixed(3)}、G の出せる道具 ${sellable(G, 'tool')}、G から見た言葉 ${tradeUnderstood(state, G, T)}`);
  let got = 0;
  for (let k = 0; k < 20 && got <= 0; k++) got = barterForFood(state, G, 30);
  const gs = G.ownGoods.find((g) => g.out === 'tools');
  const ts = T.ownGoods.find((g) => g.out === 'food');
  out.push(`K7. 強制：G（artisan、塩貨0、道具1）が T（farmer、食料40、道具なし）と食料を交換（求める量 30）：得た食料 ${got.toFixed(3)}、G の道具 ${G.larder.tools}、T の道具 ${T.larder.tools}`);
  out.push(`K7. G の履歴 tools：sold ${gs?.sold ?? 0}、job ${gs?.job ?? '-'}、soldKinds ${gs?.soldKinds.join(',') ?? '-'} ${ok(got > 0 && gs?.sold === 1 && gs.job === 'artisan')}`);
  out.push(`K7. T の履歴 food：sold ${ts?.sold ?? 0}、job ${ts?.job ?? '-'} ${ok(got > 0 && ts?.sold === 1 && ts.job === 'farmer')}`);
  out.push(`K7. 作った記録は増えない（G の tools made ${gs?.made ?? 0}、T の food made ${ts?.made ?? 0}） ${ok((gs?.made ?? 0) === 0 && (ts?.made ?? 0) === 0)}`);
  out.push(`K7. 塩貨は動かない（G ${g0}→${G.wealth}、T ${t0}→${T.wealth}） ${ok(G.wealth === g0 && T.wealth === t0)}`);
}

// K8（事実の確認だけ。変更していない）
{
  const fn = codeOnly(body('src/engine/ParentHandOff.ts', 'coinShortOf'));
  const reads = fn.match(/c\.mission|m\.route|m\.target/g) ?? [];
  out.push(`K8. （事実）ParentHandOff.coinShortOf のコードが子の内部の課題を読む箇所：${reads.join('・') || 'なし'}（${reads.length} 件。今回は変更していない）`);
}

for (const l of out) console.log(l);
console.log(`不成立: ${bad}`);
if (bad > 0) process.exitCode = 1;
