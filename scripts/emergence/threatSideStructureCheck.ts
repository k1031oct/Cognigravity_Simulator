/**
 * 脅威の側の知覚の構造確認。**実走の事例ではない**（状態・位置・蓄えを強制する）。実際の processThreats（行き先）→ moveThreats（拍1つ分の移動と襲撃）を通す。
 * 使い方: npx tsx scripts/emergence/threatSideStructureCheck.ts
 *  1. 知覚の内（その種類の sense）の人へは向かう（歩幅の内）
 *  2. 知覚の外の人（いちばん近い人・集まり・蓄えのいちばん多い人・倉庫の位置）には、対象への反応が生じない：人がいない場合と動きが同じ
 *  3. 知覚の外へ人が出れば、今の位置を追わない（人がいない場合と動きが同じ）
 *  4. 二息ガニは知覚している人のうち蓄えのいちばん多い人からだけ取る（知覚の外の、より多い蓄えは減らない）
 *  5. 帰る時は、保持している巣へ（巣がなければ棲み家の側の縁へ）。そばの人へは向かわない
 *  6. 既存の生理・環境の優先（満腹・居座りの限り・潮）は、近くの人がいても保たれる
 *  7. 群れの先頭への追従：先頭が知覚の内の時だけ（既存の寄り添い位置）。知覚の外の先頭（退却の状態も含め）は先頭がいない場合と同じ動き。知覚の内でも退いている先頭は追わない。知覚している人は先頭より優先
 *  8. 接触して襲うのは CONTACT の内の人だけ
 *  9. 空間の区切り（agentGrid）を使っても使わなくても、同じ動き
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { moveThreats, processThreats, THREAT_DEFINITIONS } from '../../src/engine/ThreatSystem';
import { MOTION_SCALE } from '../../src/data/timeScale';
import { homeland, levelOf, nearestAtLevel, terrainLevelAt } from '../../src/models/Geography';
import { WORLD_SPAN } from '../../src/data/worldScale';
import { CONTACT } from '../../src/engine/ThreatReaction';
import { addFood, rawFoodTotal, preservedFoodTotal, takeFood } from '../../src/models/EcosystemGrid';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { ThreatKind } from '../../src/data/threats';
import { moveThreatsOneBeat, runBeats, ticksPerBeat } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const M = state.scale.sizeM;
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
if (pool.length < 4) throw new Error('個体が足りない（未検証）');
const P = pool.slice(0, 4);
state.tick = 1237; // 出現の周期（ECOLOGY_MACRO_TICK）に当たらない Tick（出現の乱数を使わせない）
const held = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
const emptyLarder = (a: WorldAgent): void => { takeFood(a.larder, 1e9); };
function prep(x: WorldAgent): void {
  x.species = 'human'; x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 0;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.hasArmor = false;
  x.knownMemories = {}; x.altMemories = {};
  x.spatial.avoidBeastUntil = -1; x.spatial.raidUntil = -1;
  x.vx = 0; x.vy = 0; x.independent = true;
  x.age = Math.floor(x.maxAge * 0.3);
  emptyLarder(x);
}
const FAR = 0.95;
function world(people: Array<{ i: number; x: number; y: number; food?: number }>): void {
  for (const a of P) { prep(a); a.x = FAR; a.y = FAR; }
  const used: WorldAgent[] = [];
  for (const p of people) {
    const a = P[p.i]; a.x = p.x; a.y = p.y;
    if (p.food) addFood(a.larder, 'meat', p.food);
    used.push(a);
  }
  // 人のいない者は世界の隅へ置く（脅威の知覚の外。人を数えるだけのために世界に残す）
  state.agents = P as typeof state.agents;
  state.agentGrid = null;
  state.threats = [];
  state.quests = [];
}
let tid = 100;
function threat(kind: ThreatKind, x: number, y: number, o: Partial<{ leaderId: number | null; retreating: boolean; fed: number; denId: number }> = {}): (typeof state.threats)[number] {
  const t = { id: ++tid, kind, x, y, hp: 30, leaderId: o.leaderId ?? null, fed: o.fed ?? 0, retreating: o.retreating ?? false, bornTick: state.tick, homeY: y, denId: o.denId };
  const th = t as (typeof state.threats)[number];
  state.threats.push(th);
  return th;
}
const decide = (tide = 0.5): void => processThreats(state, new SeededRandom(7), tide, 0);
/** 拍の判断（行き先を置く）→ 拍1つ分の移動 */
const step = (tide = 0.5): void => { decide(tide); moveThreatsOneBeat(state); };
const mOf = (a: { x: number; y: number }, x: number, y: number): number => Math.hypot(a.x - x, a.y - y) * M;
const senseM = (k: ThreatKind): number => THREAT_DEFINITIONS[k].sense * M;
/** 拍1つ分の歩幅（m）：moveThreats の 動作 Tick ごとの speed × MOTION_SCALE を、拍の動作 Tick の数だけ */
const speedM = (k: ThreatKind): number => THREAT_DEFINITIONS[k].speed * MOTION_SCALE * ticksPerBeat(state) * M;
/** 1回動かして脅威の位置を返す（tide 以外は同じ条件） */
function once(kind: ThreatKind, x: number, y: number, people: Array<{ i: number; x: number; y: number; food?: number }>, tide = 0.5): { x: number; y: number } {
  world(people);
  tid = 100; // 同じ個体 id（徘徊の揺れが id に依るため、人がいない場合と並べて比べられるように）
  const t = threat(kind, x, y);
  step(tide);
  return { x: t.x, y: t.y };
}
const same = (p: { x: number; y: number }, q: { x: number; y: number }): boolean => Math.abs(p.x - q.x) < 1e-12 && Math.abs(p.y - q.y) < 1e-12;

/**
 * 2026-12-24 の地理の再構築で y は地形の段ではなくなった。脅威は入れる段（rangeLevel）の内でしか歩けないので、
 * 半径 rM の内の段がすべて [lo, hi] の所を、始まりの土地に近い順に探して置く（決定的）
 */
function flatSpot(lo: number, hi: number, rM: number): { x: number; y: number } {
  const h = homeland();
  const r = rM / M, step0 = 0.05;
  const inside = (x: number, y: number): boolean => {
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      if (Math.hypot(i, j) > 4) continue;
      const L = terrainLevelAt(x + (i * r) / 4, y + (j * r) / 4);
      if (L < lo || L > hi) return false;
    }
    return true;
  };
  for (let n = 0; n * step0 < WORLD_SPAN; n++)
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== n) continue;
      const x = h.x + i * step0, y = h.y + j * step0;
      if (x > 1.5 && x < WORLD_SPAN - 0.5 && y > 1.5 && y < WORLD_SPAN - 0.5 && inside(x, y)) return { x, y };
    }
  throw new Error(`段 ${lo}〜${hi} の平らな所がない（未検証）`);
}
// 塩食いウツボ（段 0.58〜0.82）の所。記憶クラゲ（6b は退くので段で切られない）もここ
const { x: ex, y: ey } = flatSpot(0.64, 0.78, 200);
// 二息ガニ（段 0.44〜0.7）の所
const crabAt = flatSpot(0.5, 0.68, 150);
// 霧狼（段 0.14〜0.5）の所
const wolf = flatSpot(0.25, 0.4, 250);
/** 人がいない場合の脅威が実際に動いたか（「同じ動き」の比べが、動かないもの同士の空の成立にならないための対照） */
const moved2 = (p: { x: number; y: number }, x: number, y: number): boolean => mOf(p, x, y) > 1;
// 1. 知覚の内の人へ向かう
{
  const d = senseM('salt_eel') * 0.6;
  const r = once('salt_eel', ex, ey, [{ i: 0, x: ex + d / M, y: ey }]);
  const moved = mOf(r, ex, ey);
  const toward = r.x > ex && Math.abs(r.y - ey) < 1e-9;
  out.push(`0. 前提：置いた所の段 ${terrainLevelAt(ex, ey).toFixed(3)}（塩食いウツボ）・${terrainLevelAt(wolf.x, wolf.y).toFixed(3)}（霧狼）、人を退避させる隅までの距離 ${Math.min(mOf({ x: FAR, y: FAR }, ex, ey), mOf({ x: FAR, y: FAR }, wolf.x, wolf.y)).toFixed(0)}m ${ok(Math.min(mOf({ x: FAR, y: FAR }, ex, ey), mOf({ x: FAR, y: FAR }, wolf.x, wolf.y)) > 3 * senseM('abyss_wyrm') / 2)}`);
  out.push(`1. 知覚（${senseM('salt_eel').toFixed(0)}m）の内 ${d.toFixed(0)}m の人へ：動いた距離 ${moved.toFixed(1)}m（歩幅 ${speedM('salt_eel').toFixed(1)}m）、人の方へ=${toward} ${ok(toward && moved <= speedM('salt_eel') * 1.0001 && moved > 0)}`);
}
// 2. 知覚の外の人（いちばん近い人・集まり・蓄えのいちばん多い人）には反応しない：人がいない場合と同じ動き
{
  const s = senseM('salt_eel');
  const ctl = once('salt_eel', ex, ey, []);
  const near = once('salt_eel', ex, ey, [{ i: 0, x: ex + (s * 1.1) / M, y: ey, food: 9 }]);
  const crowd = once('salt_eel', ex, ey, [0, 1, 2, 3].map((i) => ({ i, x: ex + (s * 1.5 + i * 20) / M, y: ey, food: 9 })));
  out.push(`2a. 知覚の外（${(s * 1.1).toFixed(0)}m）の人（蓄え大）：人がいない場合と同じ動き=${same(near, ctl)} ${ok(same(near, ctl) && moved2(ctl, ex, ey))}`);
  out.push(`2b. 知覚の外（${(s * 1.5).toFixed(0)}m〜）に4人の集まり（蓄え大）：人がいない場合と同じ動き=${same(crowd, ctl)} ${ok(same(crowd, ctl) && moved2(ctl, ex, ey))}`);
  const crabCtl = once('twobreath_crab', crabAt.x, crabAt.y, []);
  const crab = once('twobreath_crab', crabAt.x, crabAt.y, [{ i: 0, x: crabAt.x + (senseM('twobreath_crab') * 1.2) / M, y: crabAt.y, food: 20 }, { i: 1, x: 0.5, y: 0.5, food: 50 }]);
  out.push(`2c. 二息ガニ：知覚の外の蓄えの多い人と、倉庫の位置（0.5,0.5）の人：人がいない場合と同じ動き=${same(crab, crabCtl)} ${ok(same(crab, crabCtl) && moved2(crabCtl, crabAt.x, crabAt.y))}`);
  const wolfCtl = once('mist_wolf', wolf.x, wolf.y, []);
  const wolfSeen = once('mist_wolf', wolf.x, wolf.y, [0, 1, 2].map((i) => ({ i, x: wolf.x + (senseM('mist_wolf') * 1.3 + i * 10) / M, y: wolf.y, food: 3 })));
  out.push(`2d. 霧狼：知覚の外の集まり：人がいない場合と同じ動き=${same(wolfSeen, wolfCtl)} ${ok(same(wolfSeen, wolfCtl) && moved2(wolfCtl, wolf.x, wolf.y))}`);
}
// 3. 知覚の内から外へ人が出た次の1歩：今の位置を追わない
{
  const s = senseM('salt_eel');
  const ctl = once('salt_eel', ex, ey, []);
  const a = once('salt_eel', ex, ey, [{ i: 0, x: ex + (s * 0.5) / M, y: ey }]);
  const b = once('salt_eel', ex, ey, [{ i: 0, x: ex + (s * 3) / M, y: ey }]);
  out.push(`3. 人が知覚の内（${(s * 0.5).toFixed(0)}m）では向かい（${!same(a, ctl)}）、知覚の外（${(s * 3).toFixed(0)}m）へ出た後は人がいない場合と同じ動き=${same(b, ctl)} ${ok(!same(a, ctl) && same(b, ctl) && moved2(ctl, ex, ey))}`);
}
// 4. ガニは知覚している人のうち蓄えのいちばん多い人からだけ取る
{
  const kind = 'twobreath_crab' as const;
  const s = senseM(kind);
  const cx = 0.3, cy = 0.6;
  world([
    { i: 0, x: cx + 100 / M, y: cy, food: 4 }, // 近い・蓄え小
    { i: 1, x: cx, y: cy + 150 / M, food: 12 }, // 知覚の内・蓄えいちばん多い（盗る相手）
    { i: 2, x: cx - (s * 1.1) / M, y: cy, food: 80 }, // 知覚の外・蓄え最大
  ]);
  const [a0, a1, a2] = P;
  const before = [held(a0), held(a1), held(a2)];
  const stolen0 = state.threatStats.foodStolen;
  threat(kind, cx, cy);
  step();
  const after = [held(a0), held(a1), held(a2)];
  const richPerceived = after[1] < before[1] - 1e-9;
  out.push(`4. 二息ガニ：知覚の内の蓄えのいちばん多い人 ${before[1].toFixed(1)}→${after[1].toFixed(1)}（取られた=${richPerceived}）、近い蓄え小の人 ${before[0].toFixed(1)}→${after[0].toFixed(1)}、知覚の外の蓄え最大の人 ${before[2].toFixed(1)}→${after[2].toFixed(1)}（減らない=${after[2] === before[2]}）、取られた計 ${(state.threatStats.foodStolen - stolen0).toFixed(2)} ${ok(richPerceived && after[2] === before[2] && after[0] === before[0])}`);
}
// 5. 帰る時：保持している巣へ（巣がなければ棲み家の側の縁へ）。そばの人へは向かわない
{
  world([{ i: 0, x: ex + 60 / M, y: ey }]);
  // 棲み家の側の縁の段（ThreatSystem.homeEdge と同じ形）へ、四方で最も近い所を目指す
  const def = THREAT_DEFINITIONS.salt_eel;
  const edgeUp = def.spawnLevel[1] < 0.5;
  const aimLevel = edgeUp ? def.spawnLevel[0] - 0.04 - 0.01 : def.spawnLevel[1] + 0.04 + 0.01;
  const aim = nearestAtLevel(ex, ey, aimLevel);
  const t = threat('salt_eel', ex, ey, { retreating: true });
  step();
  const moved = mOf(t, ex, ey);
  const cos = ((t.x - ex) * (aim.x - ex) + (t.y - ey) * (aim.y - ey)) / (Math.hypot(t.x - ex, t.y - ey) * Math.hypot(aim.x - ex, aim.y - ey));
  const toEdge = edgeUp ? levelOf(t) < levelOf({ x: ex, y: ey }) : levelOf(t) > levelOf({ x: ex, y: ey });
  out.push(`5a. 帰る（巣なし）：そば 60m の人がいても、動きは棲み家の側の縁（段 ${aimLevel.toFixed(2)} の所）の方向（内積 ${cos.toFixed(4)}、段が縁の側へ=${toEdge}）、歩幅 ${moved.toFixed(1)}m（拍1つの ×1.2 = ${(speedM('salt_eel') * 1.2).toFixed(1)}m） ${ok(cos > 0.9999 && toEdge && moved > 0 && moved <= speedM('salt_eel') * 1.2 * 1.0001)}`);
  // 保持している巣
  world([{ i: 0, x: ex, y: ey - 60 / M }]);
  const den = { id: 9001, x: ex - 400 / M, y: ey + 0.02, radius: 0.005, nest: {} } as unknown as (typeof state.space.places)[number];
  const saved = state.space.places;
  state.space.places = [...saved, den];
  const t2 = threat('salt_eel', ex, ey, { retreating: true, denId: 9001 });
  step();
  const dd = Math.hypot(den.x - ex, den.y - ey);
  const dot = ((t2.x - ex) * (den.x - ex) + (t2.y - ey) * (den.y - ey)) / (Math.hypot(t2.x - ex, t2.y - ey) * dd);
  out.push(`5b. 帰る（巣 id 9001 を保持）：反対側 60m の人がいても、巣の方向へ（内積 ${dot.toFixed(4)}）、歩幅 ${mOf(t2, ex, ey).toFixed(1)}m ${ok(dot > 0.9999 && mOf(t2, ex, ey) <= speedM('salt_eel') * 1.2 * 1.0001)}`);
  state.space.places = saved;
}
// 6. 既存の生理・環境の優先は、近くの人がいても保たれる
{
  const sat = THREAT_DEFINITIONS.salt_eel.satiety;
  // 退く先は段の縁（x は保たれない）。「人へ向かわない」は、人がいない場合と同じ動きで確かめる
  const retreatRun = (kind: ThreatKind, near: boolean, tide: number, fed = 0): { x: number; y: number; retreating: boolean } => {
    world(near ? [{ i: 0, x: ex + 50 / M, y: ey }] : []);
    tid = 100;
    const t = threat(kind, ex, ey, { fed });
    step(tide);
    return { x: t.x, y: t.y, retreating: t.retreating };
  };
  const full = retreatRun('salt_eel', true, 0.5, sat * 2);
  const fullCtl = retreatRun('salt_eel', false, 0.5, sat * 2);
  out.push(`6a. 満ちた脅威（fed ≧ satiety）：近くの人（50m）がいても退く（retreating=${full.retreating}）、人へ向かわず人がいない場合と同じ動き=${same(full, fullCtl)} ${ok(full.retreating && same(full, fullCtl) && moved2(full, ex, ey))}`);
  const jelly = retreatRun('memory_jelly', true, 0.3);
  const jellyCtl = retreatRun('memory_jelly', false, 0.3);
  out.push(`6b. 記憶クラゲ：潮が引くと（0.3）近くの人（50m）がいても退く（retreating=${jelly.retreating}）、人へ向かわず人がいない場合と同じ動き=${same(jelly, jellyCtl)} ${ok(jelly.retreating && same(jelly, jellyCtl) && moved2(jelly, ex, ey))}`);
  world([{ i: 0, x: ex + 50 / M, y: ey }]);
  const e = threat('salt_eel', ex, ey);
  e.bornTick = state.tick - 241;
  step();
  out.push(`6c. 居座りの限りを過ぎた脅威：近くの人がいても退く（retreating=${e.retreating}） ${ok(e.retreating)}`);
}
// 7. 群れの先頭への追従：先頭がその個体自身の知覚（sense）の内にいる時だけ。外の先頭の位置・退却の状態は判断に使わない
{
  const s = senseM('salt_eel');
  const sp = THREAT_DEFINITIONS.salt_eel.speed;
  /** 追従する個体（先頭より先に処理される＝先頭がまだ動く前）の動いた後の位置。先頭の置き方・状態・人の有無だけを変える */
  const follow = (leaderAt: { x: number; y: number } | null, o: { retreating?: boolean; people?: Array<{ i: number; x: number; y: number }>; oneTick?: boolean } = {}): { x: number; y: number; retreating: boolean } => {
    world(o.people ?? []);
    tid = 100;
    const f = threat('salt_eel', ex, ey);
    if (leaderAt) {
      const l = threat('salt_eel', leaderAt.x, leaderAt.y, { retreating: o.retreating });
      f.leaderId = l.id;
    }
    if (o.oneTick) {
      decide();
      state.motionTick++;
      moveThreats(state, 1, false);
    } else step();
    return { x: f.x, y: f.y, retreating: f.retreating };
  };
  const ctl = follow(null);
  // 7a. 知覚の内（0.6×sense）の先頭：既存の寄り添い位置（id に依るずらし）へ向かう。歩幅の内
  const lx = ex + (s * 0.6) / M;
  const a1 = follow({ x: lx, y: ey }, { oneTick: true });
  const a = follow({ x: lx, y: ey });
  const gx = lx + ((101 % 5) - 2) * 0.012, gy = ey;
  const d = Math.hypot(gx - ex, gy - ey);
  const st1 = sp * MOTION_SCALE; // 動作 1 Tick の歩幅
  const ex1 = ex + ((gx - ex) / d) * Math.min(st1, d), ey1 = ey + ((gy - ey) / d) * Math.min(st1, d);
  out.push(`7a. 群れの先頭が知覚の内（${(s * 0.6).toFixed(0)}m）：既存の寄り添い位置（ずらし ${(((101 % 5) - 2) * 0.012 * M).toFixed(0)}m）の方へ動く（動作 1 Tick の予想との差 ${(Math.hypot(a1.x - ex1, a1.y - ey1) * M).toExponential(1)}m、拍1つの動き ${mOf(a, ex, ey).toFixed(1)}m、人がいない場合と違う=${!same(a, ctl)}） ${ok(Math.hypot(a1.x - ex1, a1.y - ey1) < 1e-12 && moved2(a, ex, ey) && !same(a, ctl))}`);
  // 7b. 知覚の外の先頭：先頭がいない場合と同じ動き（先頭の位置・向き・退却の状態を使わない）
  const farA = follow({ x: ex + (s * 1.05) / M, y: ey });
  const farB = follow({ x: ex - (s * 1.5) / M, y: ey - 0.05 });
  const farC = follow({ x: ex + (s * 1.05) / M, y: ey }, { retreating: true });
  const farD = follow({ x: ex + 0.3, y: ey }, { retreating: true });
  out.push(`7b. 知覚の外の先頭（${(s * 1.05).toFixed(0)}m／反対側 ${(s * 1.5).toFixed(0)}m・別の高さ／退却中／遠方 ${(0.3 * M).toFixed(0)}m 退却中）：先頭がいない場合と同じ動き=${same(farA, ctl)}／${same(farB, ctl)}／${same(farC, ctl)}／${same(farD, ctl)} ${ok(moved2(ctl, ex, ey) && same(farA, ctl) && same(farB, ctl) && same(farC, ctl) && same(farD, ctl))}`);
  // 7c. 知覚の内でも退いている先頭は追わない（既存の条件）
  const ret = follow({ x: lx, y: ey }, { retreating: true });
  out.push(`7c. 知覚の内（${(s * 0.6).toFixed(0)}m）でも退いている先頭：追わない（先頭がいない場合と同じ動き=${same(ret, ctl)}） ${ok(moved2(ctl, ex, ey) && same(ret, ctl))}`);
  // 7d. 知覚している獲物は先頭より優先（先頭と人が同時に知覚の内）
  const px = ex - (s * 0.5) / M;
  const withPrey = follow(null, { people: [{ i: 0, x: px, y: ey }] });
  const both = follow({ x: lx, y: ey }, { people: [{ i: 0, x: px, y: ey }] });
  out.push(`7d. 先頭（右 ${(s * 0.6).toFixed(0)}m）と人（左 ${(s * 0.5).toFixed(0)}m）が同時に知覚の内：人へ向かう（人だけの場合と同じ動き=${same(both, withPrey)}、左へ=${both.x < ex}） ${ok(same(both, withPrey) && both.x < ex)}`);
}
// 8. 接触して襲うのは CONTACT の内の人だけ
{
  const cm = CONTACT * M;
  world([{ i: 0, x: ex + (cm * 0.5) / M, y: ey }, { i: 1, x: ex + (cm * 3) / M, y: ey }]);
  const hits0 = { ...state.threatEncounters.hitsOn };
  const e = threat('salt_eel', ex, ey);
  e.hp = 30;
  step();
  const dh = state.threatEncounters.hitsOn.human - hits0.human;
  out.push(`8. 接触（CONTACT ${cm.toFixed(0)}m）の内の人 ${(cm * 0.5).toFixed(0)}m と外の人 ${(cm * 3).toFixed(0)}m：襲った件数 ${dh}（1件=内の人だけ） ${ok(dh === 1)}`);
}
// 9. 空間の区切りの有無で同じ動き
{
  const s = senseM('salt_eel');
  const people = [{ i: 0, x: ex + (s * 0.4) / M, y: ey }, { i: 1, x: ex + (s * 0.9) / M, y: ey + 30 / M }, { i: 2, x: ex - (s * 0.7) / M, y: ey }];
  const noGrid = once('salt_eel', ex, ey, people);
  world(people);
  // 実際の区切りを作る（SimulationEngine の使うものと同じ種類）
  const grid = (engine as unknown as { agentGrid: { rebuild(a: unknown[]): void } }).agentGrid;
  grid.rebuild(state.agents as unknown[]);
  state.agentGrid = grid as unknown as typeof state.agentGrid;
  tid = 100;
  const t = threat('salt_eel', ex, ey);
  step();
  const g = { x: t.x, y: t.y };
  state.agentGrid = null;
  out.push(`9. 空間の区切り（agentGrid）あり／なし：脅威の動きが同じ=${same(g, noGrid)}（動いた ${mOf(g, ex, ey).toFixed(1)}m） ${ok(same(g, noGrid) && moved2(g, ex, ey))}`);
}

console.log('# 脅威の側の知覚の構造確認（強制した状態。実走の事例ではない）');
console.log(`- 既存の定義（sense）：${(Object.keys(THREAT_DEFINITIONS) as ThreatKind[]).map((k) => `${THREAT_DEFINITIONS[k].label} ${senseM(k).toFixed(0)}m`).join('、')}`);
for (const l of out) console.log(l);
console.log(out.some((l) => l.includes('不成立')) ? 'FAIL' : 'OK');
