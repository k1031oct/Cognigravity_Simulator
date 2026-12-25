/**
 * 場所への蓄積の往路の切れ方、3件の構造確認（2026-12-26 正本指示）。**実走の事例ではない**（位置・組・荷を強制する）。
 * 使い方: npx tsx scripts/fields/storeWayCheck.ts [シード=1000]
 *  P. 伴侶へ引く力：ふだんは引く／採食の往復の間・伝い歩きの間は引かない／終われば戻る
 *  L. 輪：同じ升を同じ向きに歩き直した時だけ気づき、輪の中で行き先にいちばん近い升でやめ、次は逆の手で伝う
 *  A. 到着：拍の間に拠点の60 m以内へ入れば、そこで置く／直前の拍に運ぶと決めていなければ置かない
 */
import { homeland, isSeaAt, useGeography } from '../../src/models/Geography';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y } from '../../src/models/geo/GeoGrid';
import { spaceHash } from '../../src/models/SpaceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { moveAgent } from '../../src/models/AgentMotion';
import { beginDetour, followStep, walkTo } from '../../src/engine/space/Barriers';
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1000);
const engine = newEngine(seed);
const state = engine.getState();
useGeography(seed);
const M = state.scale.sizeM;
let fails = 0;
const say = (name: string, ok: boolean, text: string): void => {
  if (!ok) fails++;
  console.log(`${ok ? '成立' : '【不成立】'} ${name}：${text}`);
};
stepBeat(engine);
const ab = state.agents.find((a) => a.species === 'abyssal')!;
const hi = state.agents.find((a) => a.species === 'highlander')!;
state.agents = [hi, ab];
state.agentGrid = null;
state.threats = [];
state.reactionGoals.clear();

// 四方の升が開けた陸の所
const h = homeland();
const open = (x: number, y: number): boolean => {
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (walkTo(x, y, x + i / GEO_PER_X, y + j / GEO_PER_Y).hit) return false;
  return true;
};
let found: { x: number; y: number } | null = null;
for (let i = 0; i < 20000 && !found; i++) {
  const p = { x: h.x + spaceHash(seed, 2 * i), y: h.y + spaceHash(seed, 2 * i + 1) };
  if (!isSeaAt(p.x, p.y) && open(p.x, p.y)) found = p;
}
if (!found) throw new Error('四方の開けた陸の所が見つからない（この確認の前提が作れない）');
const at = found;

/* P：伴侶は西へ 100 m、行き先はその場（目標へ押す力なし）か東。1 Tick の速度の西向きの成分で見る */
const put = (a: WorldAgent, x: number, y: number): void => void Object.assign(a, { x, y, vx: 0, vy: 0, energy: 90, detour: null, loopHand: 0, storeHaul: null });
const tick = (rel: number, set: (a: WorldAgent) => void): number => {
  put(ab, at.x, at.y);
  put(hi, at.x - 100 / M, at.y);
  Object.assign(ab, { partnerId: hi.id, forage: null });
  ab.motion = { target: { x: at.x + 0.2, y: at.y }, rel, leave: null, cos: 1, sin: 0, partner: hi, approach: null };
  set(ab);
  moveAgent(ab, state, 0, false);
  return ab.vx;
};
const trip = { start: 0, reached: -1, fed: -1, ate: 0, energyLine: false };
const usual = tick(0, () => {});
const onTrip = tick(0, (a) => (a.forage = trip));
const after = tick(0, (a) => (a.forage = null));
say('P1 ふだんは伴侶へ引く', usual < 0, `1 Tick の速度 ${usual.toExponential(2)}`);
say('P2 採食の往復の間は引かない', onTrip === 0, `${onTrip}`);
say('P3 往復が終われば戻る', after === usual, `${after.toExponential(2)}`);
const straight = beginDetour(at.x, at.y, at.x + 0.2, at.y);
const along = tick(1, (a) => (a.detour = { ...straight, trail: [...straight.trail] }));
const heading = followStep({ ...straight, trail: [...straight.trail] }, at.x, at.y, at.x + 0.2, at.y)!;
const speed = Math.hypot(ab.vx, ab.vy);
const hd = Math.hypot(heading.x - at.x, heading.y - at.y);
say('P4 伝い歩きの間は引かない', Math.hypot(ab.vx / speed - (heading.x - at.x) / hd, ab.vy / speed - (heading.y - at.y) / hd) < 1e-9, `速度の向きが伝う向きと一致（西向きの成分の混じりなし。vx ${along.toExponential(2)}）`);

/* L：開けた所で伝い始めると、壁がないので4升の輪になる（塞がれた時の隔たりを小さく置き、近づいて抜ける条件は満たさせない） */
const goal = { x: at.x + 0.2, y: at.y + 0.03 };
const circle = (loopHand: 1 | 0 | -1): { cells: number[]; hand: number; looped: boolean; steps: number; counted: number } => {
  const d = beginDetour(at.x, at.y, goal.x, goal.y, loopHand);
  d.hitD = 0;
  let p = { x: at.x, y: at.y };
  const cells = [d.cell];
  let steps = 0;
  for (; steps < 300; steps++) {
    const n = followStep(d, p.x, p.y, goal.x, goal.y);
    if (!n) break;
    p = n;
    cells.push(Math.floor(p.y * GEO_PER_Y) * GEO_COLS + Math.floor(p.x * GEO_PER_X));
  }
  return { cells, hand: d.hand, looped: d.looped, steps, counted: d.steps };
};
const one = circle(0);
const far = (cell: number): number => Math.hypot(goal.x - ((cell % GEO_COLS) + 0.5) / GEO_PER_X, goal.y - (Math.floor(cell / GEO_COLS) + 0.5) / GEO_PER_Y);
const last = one.cells[one.cells.length - 1];
say('L1 輪に気づいて抜ける', one.looped && one.steps < 12, `${one.steps}升で抜けた（輪は ${new Set(one.cells).size}升）`);
say('L2 抜ける所は輪の中で行き先にいちばん近い升', far(last) === Math.min(...one.cells.map(far)), `行き先まで ${(far(last) * M).toFixed(0)} m、輪の中の最小 ${(Math.min(...one.cells.map(far)) * M).toFixed(0)} m`);
const two = circle(one.hand as 1 | -1);
say('L3 次は逆の手で伝う', two.hand === -one.hand, `${one.hand} → ${two.hand}`);
// 行き先へ近づける伝い歩きでは、輪とみなさない（同じ升・向きが出ない）
const d3 = beginDetour(at.x, at.y, goal.x, goal.y);
say('L4 伝い始めは輪とみなさない', d3.exit === -1 && !d3.looped && d3.trail.length === 1, `跡 ${d3.trail.length}升`);

say('L5 もう歩いた升は、手を替えるまでの数に入れない', one.counted === new Set(one.cells).size - 1, `${one.steps}升歩き、数えたのは ${one.counted}升`);

/* A：拠点の手前 90 m から、拍をまたがずに歩かせる */
const base = { x: at.x, y: at.y };
const carry = (decided: boolean): { puts: number; at: number } => {
  put(ab, base.x + 80 / M, base.y);
  Object.assign(ab, { forage: trip, partnerId: hi.id });
  ab.larder.food.fish = 1;
  ab.storeHaul = { units: 1, start: state.tick, worked: 0, full: true, to: base, toTick: decided ? state.tick : state.tick - 1 };
  ab.motion = { target: { x: base.x - 0.05, y: base.y }, rel: 1, leave: null, cos: 1, sin: 0, partner: null, approach: null };
  const before = state.space.stores.stats.puts.abyssal;
  for (let i = 0; i < 300; i++) {
    moveAgent(ab, state, 0, false);
    if (state.space.stores.stats.puts.abyssal > before) return { puts: 1, at: Math.hypot(ab.x - base.x, ab.y - base.y) * M };
  }
  return { puts: 0, at: Math.hypot(ab.x - base.x, ab.y - base.y) * M };
};
const no = carry(false);
say('A1 直前の拍に運ぶと決めていなければ置かない', no.puts === 0, `300 Tick 後 拠点から ${no.at.toFixed(0)} m`);
const yes = carry(true);
say('A2 歩いている間に着けば置く', yes.puts === 1 && yes.at <= 60 && yes.at > 50 && ab.storeHaul === null && ab.larder.food.fish < 1e-9, `拠点から ${yes.at.toFixed(1)} m で置いた、手元 ${ab.larder.food.fish.toFixed(2)}`);
if (fails > 0) process.exitCode = 1;
