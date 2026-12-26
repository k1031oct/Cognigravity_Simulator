/**
 * 出口のない囲いへの対処の構造確認（2026-12-26 正本指示）
 * 使い方: npx tsx scripts/emergence/noWayStructureCheck.ts [シード]
 *  a 始まりの場所：創世の民と、始まりの土地で引く再出現・原型の場所が、岩壁・溶岩・囲いだった升でない
 *  b 記憶：輪を回りきった時だけ残り、行き先はその所（RETARGET の内）を除いて選び直され、選び直した所に着けば忘れる
 *  c 表示：反抗した山の民は、稜線の帯にいれば home、離れれば stranded
 */
import { newEngine } from '../timescale/lib';
import { activeGeography, homelandAtLevel, homelandX, nearestAtLevel, nearestInLevels, useGeography } from '../../src/models/Geography';
import { GEO_COLS, geoIndex } from '../../src/models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { moveAgent, planMotion, TARGET_PUSH_STOP } from '../../src/models/AgentMotion';
import { canStartAt, RETARGET } from '../../src/engine/space/Barriers';
import { knowsNoWay, levelAim, noteNoWay } from '../../src/engine/NoWay';
import { excursionDestination } from '../../src/engine/Attention';
import { rebelWhereaboutsStage } from '../../src/models/BandStages';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { SeededRandom } from '../../src/utils/prng';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1148);
let bad = 0;
const say = (name: string, ok: boolean, note: string): void => {
  if (!ok) bad++;
  console.log(`${ok ? '成立' : '【不成立】'} ${name}：${note}`);
};
const state = newEngine(seed).getState();
useGeography(seed);
const at = (p: { x: number; y: number }): boolean => canStartAt(geoIndex(p.x, p.y));

const born = state.agents.filter((a) => !at(a));
say('a1 創世の民', born.length === 0, `${state.agents.length}人のうち、避ける升にいる人 ${born.length}`);
let free = 0;
let kept = 0;
let moved = 0;
let same = 0;
for (let k = 0; k < 400; k++) {
  const x = homelandX(0.12 + (0.76 * (k + 0.5)) / 400);
  for (const level of [0.24, 0.9]) {
    const p = homelandAtLevel(x, level, canStartAt);
    const q = homelandAtLevel(x, level);
    if (!at(p)) free++;
    if (at(q)) p.x === q.x && p.y === q.y ? same++ : moved++;
    else kept++;
  }
  const from = homelandAtLevel(x, 0.36 + (0.34 * (k % 20)) / 20);
  const p = nearestInLevels(from.x, from.y, 0.4, 0.66, canStartAt);
  const q = nearestInLevels(from.x, from.y, 0.4, 0.66);
  if (!at(p)) free++;
  if (at(q)) p.x === q.x && p.y === q.y ? same++ : moved++;
  else kept++;
}
say('a2 再出現・原型の場所', free === 0 && moved === 0, `1200か所のうち、避ける升 ${free}。避ける必要のない所は従来と同じ ${same}・変わった ${moved}、避けて移した ${kept}`);

const a = state.agents.find((x) => x.species === 'highlander')!;
const usual = levelAim(state, a, 0.52);
const plain = nearestAtLevel(a.x, a.y, 0.52);
say('b1 覚えがなければ従来と同じ行き先', usual.x === plain.x && usual.y === plain.y, `(${usual.x.toFixed(4)}, ${usual.y.toFixed(4)})`);
noteNoWay(state, a, usual);
noteNoWay(state, a, { x: usual.x + RETARGET / 2, y: usual.y });
const next = levelAim(state, a, 0.52);
say('b2 覚えのある所を除いて選び直す', a.noWay.length === 1 && Math.hypot(next.x - usual.x, next.y - usual.y) > RETARGET && Math.hypot(next.x - a.x, next.y - a.y) >= Math.hypot(usual.x - a.x, usual.y - a.y), `覚え ${a.noWay.length}、離れ ${Math.hypot(next.x - usual.x, next.y - usual.y).toFixed(4)}（RETARGET ${RETARGET}）`);
const o = state.agents.find((x) => x.species === 'abyssal')!;
a.partnerId = null;
a.bondWith = [{ id: o.id, v: 1, t: state.tick, x: usual.x, y: usual.y, seen: state.tick }];
state.tick++;
const known = excursionDestination(state, a);
const gaveUp = a.bondWith[0].missed !== undefined;
a.noWay = [];
delete a.bondWith[0].missed;
const open = excursionDestination(state, a);
say('b3 着けないと知った「最後に見た場所」へは向かわない', known === null && gaveUp && open !== null, `覚えあり ${known === null ? '向かわない' : '向かう'}・覚えなし ${open === null ? '向かわない' : '向かう'}`);
a.bondWith = [];
noteNoWay(state, a, usual);
const was = { x: a.x, y: a.y };
const step = { ux: 1, uy: 0, mul: 1, rel: 1 };
planMotion(a, next, step, null, null);
const still = a.noWay.length;
a.x = usual.x;
a.y = usual.y;
const here = levelAim(state, a, 0.52);
say('b4a もう着いている人は、覚えがあっても動かさない', Math.hypot(here.x - a.x, here.y - a.y) <= TARGET_PUSH_STOP, `隔たり ${Math.hypot(here.x - a.x, here.y - a.y).toFixed(4)}`);
a.x = next.x;
a.y = next.y;
planMotion(a, next, step, null, null);
say('b4b 選び直した所に着けば忘れる', still === 1 && a.noWay.length === 0 && !knowsNoWay(a, usual.x, usual.y), `歩き出した時 ${still}、着いた後 ${a.noWay.length}`);
a.x = was.x;
a.y = was.y;
// 四角い4升を（写しの上で）閉じ、実際の移動で回らせる：4升すべてでやめてみるまでは覚えず、その後に覚える。閉じた辺は元へ戻す
const { shut } = placeMapsOf(activeGeography());
const kept4 = shut.slice();
const corner = geoIndex(a.x, a.y);
const ring = [corner, corner + 1, corner + GEO_COLS, corner + GEO_COLS + 1];
ring.forEach((c, k) => (shut[c] = (k % 2 === 0 ? SHUT_W : SHUT_E) | (k < 2 ? SHUT_N : SHUT_S)));
const alone = { ...state, agents: [a], threats: [], agentGrid: null } as typeof state;
a.detour = null;
a.vx = 0;
a.vy = 0;
const far = { x: a.x + 1, y: a.y + 0.3 };
planMotion(a, far, { ux: 1, uy: 0, mul: 1, rel: 1 }, null, null);
a.motion!.cos = 1;
a.motion!.sin = 0;
let early = 0;
let ticks = 0;
for (; ticks < 40000 && a.noWay.length === 0; ticks++) {
  const tried = ring.every((c) => a.loopExits.cells.includes(c));
  moveAgent(a, alone, 1 / 360, false, []);
  if (a.noWay.length > 0 && !tried) early++;
}
say('b5 閉じた4升を回りきって初めて、着けないと知る', a.noWay.length === 1 && early === 0 && ring.includes(geoIndex(a.x, a.y)), `${ticks} Tick で覚え ${a.noWay.length}、伝うのをやめてみた升 ${a.loopExits.cells.length}/4`);
shut.set(kept4);
a.detour = null;
a.noWay = [];
a.x = was.x;
a.y = was.y;
const ctx = { agent: a, env: {} as never, state, rng: new SeededRandom(1), tide: 0.5, mist: 0, body: bodyTermsOf(a) };
a.isRebel = true;
a.cycleState = 'stranded';
const ridge = nearestAtLevel(a.x, a.y, 0.15);
const shore = nearestAtLevel(a.x, a.y, 0.52);
const seen: string[] = [];
for (const p of [ridge, shore, ridge]) {
  a.x = p.x;
  a.y = p.y;
  rebelWhereaboutsStage(ctx);
  seen.push(a.cycleState);
}
say('c1 反抗した山の民の表示がいる所で変わる', seen.join() === 'home,stranded,home', `稜線→潮間帯→稜線：${seen.join('→')}`);
console.log(bad === 0 ? '全項目 成立' : `不成立 ${bad}件`);
if (bad > 0) process.exitCode = 1;
