/**
 * 異種の組の拠点づくり（BaseBuilding）の構造確認。**実走の事例ではない**。位置・体力・食料値・組の記憶を強制して、AgentBehavior の実際の経路（decideAgentTarget）を通す。
 * 使い方: npx tsx scripts/emergence/baseBuildStructureCheck.ts
 * 確認：
 *  1. 帯域3の建築地から材の帯域へ歩いて採る（材の帯に手が届くまで採らない・手の届いた所で1回採る）。生態系のパッチ・残量を見ない（行き先は残量を空にしても同じ）
 *  1x. 採る前の往路の行き先は、四方で最も近い材の帯の升（2026-12-24 ユーザー判断）。src の探索を使わず升を総当たりして、より近い材の帯の升がないことを確かめる
 *  2. 持ちきれない量（必要量 DWELLING_MIN ≒ 29kg > 山の民の持てる上限）は、持てる分だけ持って往復に分かれる。携行は上限を越えない
 *  3. 生理の線（食料値）以下では採食が先になり、荷は持ったまま、往復はその間進まない
 *  4. 建築地に在場していなければ建たない。材が揃い、建築地にいれば建つ
 *  5. 体力の高い第一候補が動けない時は他方が担う。動ける時は第一候補に任せる。荷を持っている運び手は交代させない
 *  6. 材が枯渇していれば、無から補わず空手で戻る（生態系・荷・置かれた材のどれも増えない）
 *  7. 持てない（上限いっぱいの荷を別に持っている）時は採らない
 * シード1000の Tick5 の山の民1人・海の民1人を借り、state.agents を一時的にその2人だけにして呼ぶ。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { SeededRandom } from '../../src/utils/prng';
import { beginCrossBase } from '../../src/engine/BaseBuilding';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { AMBER_KG, MATERIAL_UNIT_KG, carryCapKg, loadKg } from '../../src/engine/space/Load';
import { DWELLING_MIN } from '../../src/engine/Exposure';
import { isAt } from '../../src/engine/Venues';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, bandAt, bandsNear, geographyFor, homeland, nearestInBands } from '../../src/models/Geography';
import { SEA_BANDS } from '../../src/engine/NativeMetabolism';
import { DWELLING_MATERIAL } from '../../src/engine/Exposure';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const env = computeEnvClocks(state);
const rng = new SeededRandom(7);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const A = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id)[0];
const H = state.agents.filter((x) => x.species === 'highlander' && x.genesis === 'climbed').sort((p, q) => p.id - q.id)[0];
if (!A || !H) throw new Error('海の民か山の民がいない（未検証）');
const cnt = (k: string): number => state.baseBuild.counts[k] ?? 0;
const matBiomass = (): number => state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === 'materials' ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
const matBands = [...new Set(state.ecosystem.species.map((sp) => getSpeciesDefinition(sp.speciesId)).filter((d) => d.product === 'materials').map((d) => d.band))];

function setup(sx: number, sy: number, who: { h: [number, number]; a: [number, number] }): void {
  for (const x of [A, H]) {
    x.partnerId = x === A ? H.id : A.id;
    x.forage = null; x.homeward = null; x.isRebel = false; x.basePlan = null; x.dwelling = null;
    x.age = 1; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.cycleState = 'home'; x.vx = 0; x.vy = 0;
    x.spatial.amber = 0; x.spatial.trapped = null as never;
  }
  H.genesis = 'climbed'; H.x = who.h[0]; H.y = who.h[1]; A.x = who.a[0]; A.y = who.a[1];
  A.bondX = A.x; A.bondY = A.y; A.bondSet = true; H.bondX = H.x; H.bondY = H.y; H.bondSet = true;
  state.baseBuild.sites = [];
  state.agents = [A, H] as typeof state.agents;
  state.agentGrid = null;
  beginCrossBase(state, A, H, sx, sy, false);
}
/** 1 Tick：行動を決め、目標へ歩く（実走の移動そのものではない。1 Tick に 0.004 まで進む） */
function step(x: WorldAgent, walk = true): { x: number; y: number } {
  state.tick++;
  const t = decideAgentTarget(x, env, state, rng);
  if (walk) {
    const d = Math.hypot(t.x - x.x, t.y - x.y);
    if (d > 1e-9) {
      const s = Math.min(0.004, d);
      x.x += ((t.x - x.x) / d) * s;
      x.y += ((t.y - x.y) / d) * s;
    }
  }
  return t;
}
const site = (): NonNullable<typeof state.baseBuild.sites[number]> => state.baseBuild.sites[0];

// 行き先の総当たり：升の中心の帯域を直に読む（src の nearestInBands は使わない）。行き先は升の中心そのもの（Geography.nearestInBands）なので許容は丸めの 1e-9 だけ
const bandGrid = geographyFor(state.worldSeed).band;
/** from から d より近い所にある、bands の升の中心の数 */
function closerBandCells(from: { x: number; y: number }, d: number, bands: readonly number[]): number {
  let n = 0;
  for (let row = Math.max(0, Math.floor((from.y - d) * GEO_PER_Y)); row <= Math.min(GEO_ROWS - 1, Math.floor((from.y + d) * GEO_PER_Y)); row++)
    for (let col = Math.max(0, Math.floor((from.x - d) * GEO_PER_X)); col <= Math.min(GEO_COLS - 1, Math.floor((from.x + d) * GEO_PER_X)); col++)
      if (bands.includes(bandGrid[row * GEO_COLS + col]) && Math.hypot((col + 0.5) / GEO_PER_X - from.x, (row + 0.5) / GEO_PER_Y - from.y) < d - 1e-9) n++;
  return n;
}
/** t が bands の升の中心で、from から見てそれより近い bands の升がない */
function isNearestBandCell(from: { x: number; y: number }, t: { x: number; y: number }, bands: readonly number[]): boolean {
  const col = Math.floor(t.x * GEO_PER_X), row = Math.floor(t.y * GEO_PER_Y);
  const center = Math.abs((col + 0.5) / GEO_PER_X - t.x) < 1e-9 && Math.abs((row + 0.5) / GEO_PER_Y - t.y) < 1e-9;
  return center && bands.includes(bandGrid[row * GEO_COLS + col]) && closerBandCells(from, Math.hypot(t.x - from.x, t.y - from.y), bands) === 0;
}

// 建築地は地形から選ぶ（世界の地理が変わって、座標の直書きはもう帯域を決めない）。材の帯域は src の建材の定義から
const wantBands = [...new Set(state.ecosystem.species.map((sp) => getSpeciesDefinition(sp.speciesId)).filter((d) => d.product === DWELLING_MATERIAL.human).map((d) => d.band))];
/** 始まりの土地の中心から近い順に升目をたどり、条件に合う所を返す */
function findSpot(cond: (x: number, y: number) => boolean): { x: number; y: number } {
  const h = homeland();
  for (let r = 0; r <= 200; r++)
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const x = h.x + 0.5 + i * 0.01, y = h.y + 0.5 + j * 0.01;
        if (cond(x, y)) return { x, y };
      }
  throw new Error('条件に合う地形がない（未検証）');
}
/** 帯域3にいて材の帯に手が届かず、最も近い材の帯の所まで 0.05〜0.5（歩き 0.004/Tick で往復が 400 Tick に2回以上入る） */
const farSpot = findSpot((x, y) => {
  if (bandAt(x, y) !== 3 || bandsNear(x, y).some((b) => wantBands.includes(b))) return false;
  const n = nearestInBands(x, y, wantBands);
  const d = Math.hypot(n.x - x, n.y - y);
  return d >= 0.05 && d <= 0.5;
});
/** 材の帯の上 */
const inSpot = findSpot((x, y) => wantBands.includes(bandAt(x, y)));
/** 相方を置く所（建築地から遠く、知覚できない） */
const apart = (p: { x: number; y: number }): [number, number] => [p.x + 0.4, p.y + 0.5];

let walkTargets = 0, walkNotNearest = 0;
// ── 1・2. 帯域3の建築地から材の帯へ歩いて採る。持ちきれない量は往復に分かれる ──
{
  setup(farSpot.x, farSpot.y, { h: [farSpot.x, farSpot.y], a: apart(farSpot) });
  H.energy = 95; A.energy = 60; // 山の民が第一候補
  A.satiety = 80;
  const bio0 = matBiomass();
  let firstGatherY = -1, firstGatherBand = -1, beforeReachAttempts = 0, firstGatherTick = -1;
  let outTargets = 0, notNearest = 0, reachedAtGather = false;
  let maxLoadRatio = 0, built = false;
  const t0 = state.tick;
  for (let i = 0; i < 400 && !built; i++) {
    const wasAttempts = cnt('採取:試み');
    const reached = reachableBands(H).some((b) => matBands.includes(b));
    const px = H.x, py = H.y, outBefore = H.basePlan?.trip?.phase === 'out' && cnt('採取:試み') === 0;
    const t = step(H);
    if (outBefore && !reached) { outTargets++; if (!isNearestBandCell({ x: px, y: py }, t, wantBands)) notNearest++; }
    if (cnt('採取:試み') > wasAttempts) {
      if (!reached) beforeReachAttempts++;
      if (firstGatherTick < 0) { firstGatherTick = state.tick; firstGatherY = py; firstGatherBand = bandAt(px, py); reachedAtGather = reached; }
    }
    maxLoadRatio = Math.max(maxLoadRatio, loadKg(state, H) / carryCapKg(H));
    if (H.dwelling) built = true;
  }
  walkTargets = outTargets;
  walkNotNearest = notNearest;
  const s = site();
  const cap = carryCapKg(H);
  const trips = cnt('trip:始めた');
  out.push(`1. 帯域3（${farSpot.x.toFixed(3)}, ${farSpot.y.toFixed(3)}）の建築地から：材の帯に手が届く前に採った試み＝${beforeReachAttempts}（0なら成立）・最初に採ったのは本人の y=${firstGatherY.toFixed(3)}（本人の帯域${firstGatherBand}。採る時に手の届く帯域に材の帯が含まれていた＝${reachedAtGather}）・採る前の往路 ${outTargets} Tick＝${ok(beforeReachAttempts === 0 && reachedAtGather && outTargets > 0)}／始めた往復 ${trips}・要した Tick ${state.tick - t0}・生態系の材の減少 ${(bio0 - matBiomass()).toFixed(3)}（採れた量 ${cnt('採取:採れた量（計）').toFixed(3)} と一致＝${ok(Math.abs(bio0 - matBiomass() - cnt('採取:採れた量（計）')) < 1e-9)}）`);
  out.push(`2. 持ちきれない量：必要 ${DWELLING_MIN} 単位（${(DWELLING_MIN * MATERIAL_UNIT_KG).toFixed(1)}kg）に対し山の民の持てる上限 ${cap.toFixed(1)}kg → 往復 ${trips} 回に分かれ（2以上なら成立）、最大の携行は上限の ${(maxLoadRatio * 100).toFixed(1)}%（100%を越えない）＝${ok(trips >= 2 && maxLoadRatio <= 1 + 1e-9)}／持ちきれず分けた件数 ${cnt('採取:持ちきれず、持てる分だけにした（残りは次の往復）')}・置かれた材 ${s.placed.toFixed(3)} 単位のうち建築で使った ${s.consumed} ・完成 ${built ? 'した' : 'しなかった'}＝${ok(built)}`);
  out.push(`   上限を越えた携行 ${cnt('violation:持てる上限を越えて携行した')}・手の届かない所での採取 ${cnt('violation:手の届かない所で採ろうとした')}・建築地にいない置き ${cnt('violation:建築地にいないのに置いた')}・建築地にいない建築 ${cnt('violation:建築地にいないのに建てようとした')}（すべて0なら成立）`);
}

// ── 1b. 行き先は生態系の残量を見ない：材の帯のパッチを空にしても、往路の目標は同じ ──
{
  const target = (): { x: number; y: number } => {
    setup(farSpot.x, farSpot.y, { h: [farSpot.x, farSpot.y], a: apart(farSpot) });
    H.energy = 95; A.energy = 60;
    step(H, false); // 往復を始める
    const t = step(H, false);
    return t;
  };
  const t1 = target();
  const saved = state.ecosystem.species.map((sp) => sp.patches.slice());
  for (const sp of state.ecosystem.species) if (getSpeciesDefinition(sp.speciesId).product === 'materials') sp.patches.fill(0);
  const t2 = target();
  state.ecosystem.species.forEach((sp, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
  const moved = Math.hypot(t1.x - farSpot.x, t1.y - farSpot.y) > 0;
  out.push(`1b. 往路の目標：材の量があるとき (${t1.x.toFixed(4)}, ${t1.y.toFixed(4)})／材のパッチをすべて0にしたとき (${t2.x.toFixed(4)}, ${t2.y.toFixed(4)})（建築地の外の同じ所なら残量を見ていない）＝${ok(moved && Math.hypot(t1.x - t2.x, t1.y - t2.y) < 1e-12)}`);
}

// ── 1x. 往路の行き先は四方で最も近い材の帯の升。建築地を変えて、x も動く標本を含める ──
{
  const h = homeland();
  const samples: { x: number; y: number }[] = [farSpot];
  // 始まりの土地を 0.02 間隔でたどり、材の帯に手が届かず歩いて届く（0.05〜0.5）所を、互いに 0.15 以上離して拾う
  for (let i = 0; i < 50 && samples.length < 8; i++)
    for (let j = 0; j < 50 && samples.length < 8; j++) {
      const p = { x: h.x + 0.01 + j * 0.02, y: h.y + 0.01 + i * 0.02 };
      if (bandsNear(p.x, p.y).some((b) => wantBands.includes(b)) || samples.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.15)) continue;
      const n = nearestInBands(p.x, p.y, wantBands);
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d >= 0.05 && d <= 0.5) samples.push(p);
    }
  let bad = 0, movedX = 0, columnTried = 0, columnRejected = 0;
  const lines: string[] = [];
  for (const p of samples) {
    setup(p.x, p.y, { h: [p.x, p.y], a: apart(p) });
    H.energy = 95; A.energy = 60;
    step(H, false);
    const t = step(H, false);
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (!isNearestBandCell(p, t, wantBands)) bad++;
    if (Math.abs(t.x - p.x) > 1 / GEO_PER_X) movedX++;
    lines.push(`(${p.x.toFixed(2)}, ${p.y.toFixed(2)})→(${t.x.toFixed(3)}, ${t.y.toFixed(3)}) ${(d * state.scale.sizeM).toFixed(0)}m`);
    // 対照：旧い行き先（本人の x の列の中の最も近い材の帯の升）が別の遠い所なら、同じ検査に落ちるはず
    const col = Math.floor(p.x * GEO_PER_X);
    let old: { x: number; y: number } | null = null;
    for (let row = 0; row < GEO_ROWS; row++)
      if (wantBands.includes(bandGrid[row * GEO_COLS + col] as never)) {
        const c = { x: (col + 0.5) / GEO_PER_X, y: (row + 0.5) / GEO_PER_Y };
        if (!old || Math.abs(c.y - p.y) < Math.abs(old.y - p.y)) old = c;
      }
    if (old && Math.hypot(old.x - p.x, old.y - p.y) - d > 1 / GEO_PER_Y) {
      columnTried++;
      if (!isNearestBandCell(p, old, wantBands)) columnRejected++;
    }
  }
  out.push(`1x. 往路の目標は四方で最も近い材の帯の升：往復の歩きの間の ${walkTargets} Tick 中そうでない ${walkNotNearest}／建築地を変えた ${samples.length} 標本（${lines.join('、')}）でそうでない ${bad}・x が本人と違う標本 ${movedX}（対照：x の列の中の行き先が落ちる ${columnRejected}/${columnTried}）＝${ok(walkTargets > 0 && walkNotNearest === 0 && samples.length >= 3 && bad === 0 && movedX > 0 && columnTried > 0 && columnRejected === columnTried)}`);
}

// ── 6. 材が枯渇していれば、無から補わず空手で戻る ──
{
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: apart(inSpot) });
  H.energy = 95; A.energy = 60;
  const saved = state.ecosystem.species.map((sp) => sp.patches.slice());
  for (const sp of state.ecosystem.species) if (getSpeciesDefinition(sp.speciesId).product === 'materials') sp.patches.fill(0);
  const g0 = cnt('採取:試み'), got0 = cnt('採取:採れた件数');
  const larder0 = H.larder.materials;
  for (let i = 0; i < 6; i++) step(H);
  state.ecosystem.species.forEach((sp, i) => sp.patches.splice(0, sp.patches.length, ...saved[i]));
  out.push(`6. 枯渇：採取の試み +${cnt('採取:試み') - g0}・採れた件数 +${cnt('採取:採れた件数') - got0}・背負った材 ${H.basePlan?.carry ?? 0}・置かれた材 ${site().units}・本人の larder.materials の増減 ${H.larder.materials - larder0}（採れず、どこにも材が生まれなければ成立）＝${ok(cnt('採取:試み') - g0 >= 1 && cnt('採取:採れた件数') - got0 === 0 && (H.basePlan?.carry ?? 0) === 0 && site().units === 0 && H.larder.materials === larder0)}`);
}

// ── 7. 持てない：上限いっぱいの別の荷を持っていれば採らない ──
{
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: apart(inSpot) });
  H.energy = 95; A.energy = 60;
  H.spatial.amber = carryCapKg(H) / AMBER_KG + 1; // 潮珀を持ち帰る途中の荷で上限いっぱい（上限を越える量を持たせて空きを0にする）
  const free = carryCapKg(H) - loadKg(state, H);
  const g0 = cnt('採取:持てない（上限いっぱいで少しも持てず、採らなかった）'), bio0 = matBiomass();
  for (let i = 0; i < 4; i++) step(H);
  out.push(`7. 持てない（空き ${free.toFixed(2)}kg）：持てなくて採らなかった +${cnt('採取:持てない（上限いっぱいで少しも持てず、採らなかった）') - g0}・生態系の材の減少 ${(bio0 - matBiomass()).toFixed(4)}（空きが0なら「持てない」を数え、生態系は減らさない）＝${ok(free <= 1e-6 && cnt('採取:持てない（上限いっぱいで少しも持てず、採らなかった）') - g0 >= 1 && bio0 === matBiomass())}`);
  H.spatial.amber = 0;
}

// ── 3. 生理の線以下では採食が先になり、荷は持ったまま、往復は進まない ──
{
  setup(inSpot.x, inSpot.y, { h: apart(inSpot), a: [inSpot.x, inSpot.y] });
  A.energy = 95; H.energy = 60; // 海の民が第一候補
  for (let i = 0; i < 3; i++) step(A, false);
  A.basePlan!.carry = 1.0; // 材を背負って運んでいる途中
  A.basePlan!.trip = { phase: 'back', start: state.tick - 2, arrived: state.tick - 2, harvested: state.tick - 1, alreadyInReach: true };
  A.x = inSpot.x; A.y = inSpot.y + 0.08; // 建築地の外
  A.satiety = 10; // HUNGRY_NATIVE（30）未満
  const t = step(A, false);
  const foraged = A.forage !== null;
  const carry1 = A.basePlan!.carry;
  const adv1 = A.basePlan!.advanced;
  const toSea = SEA_BANDS.includes(bandAt(t.x, t.y)) && foraged;
  // 満ち足りて、結ばれた場所へ戻れば、往復が続く
  A.satiety = 90; A.x = A.bondX; A.y = A.bondY;
  for (let i = 0; i < 3; i++) step(A, false);
  out.push(`3. 生理の線以下（食料値10）：行き先 (${t.x.toFixed(3)}, ${t.y.toFixed(3)})（帯域${bandAt(t.x, t.y)}。海の食料帯＝${SEA_BANDS.join('・')}）・採食の往復に入った（forage ${foraged ? 'あり' : 'なし'}）＝${ok(toSea)}／荷は持ったまま（${carry1}）＝${ok(carry1 === 1)}／その Tick に往復は進まない（advanced ${adv1}・今 ${state.tick}）＝${ok(adv1 !== state.tick - 3)}／食べ終えて戻れば往復は続く（往復の記憶 ${A.basePlan?.trip ? 'あり' : 'なし'}・advanced ${A.basePlan?.advanced}）`);
}

// ── 4. 在場していなければ建たない ──
{
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: apart(inSpot) });
  H.energy = 95; A.energy = 60;
  site().units = DWELLING_MIN; // 材は建築地に揃っている
  H.x = inSpot.x + 300 / state.scale.sizeM; H.y = inSpot.y; // 建築地から300m
  const d0 = cnt('建築:完成した拠点');
  const t = step(H, false);
  const away = H.dwelling === null && A.dwelling === null && cnt('建築:完成した拠点') === d0;
  const builtAway = H.dwelling !== null;
  H.x = inSpot.x + 30 / state.scale.sizeM; // 30m（AT_VENUE_M=60m 以内）
  const near = isAt(state, H, site());
  step(H, false);
  out.push(`4. 材が揃っていても建築地から300m離れていれば建たない（目標は建築地 (${t.x.toFixed(3)}, ${t.y.toFixed(3)})・300m の時に建った ${builtAway ? 'はい' : 'いいえ'}）＝${ok(away && Math.hypot(t.x - inSpot.x, t.y - inSpot.y) < 1e-9)}／30m（在場）なら建つ（建った ${H.dwelling ? 'はい' : 'いいえ'}・伴侶も同じ住まいへ ${A.dwelling === H.dwelling && !!H.dwelling ? 'はい' : 'いいえ'}・使った材 ${site().consumed}・在場 ${near}）＝${ok(!!H.dwelling && A.dwelling === H.dwelling && near)}`);
}

// ── 5. 動けない第一候補の代わりに他方が担う ──
{
  // 5a. 第一候補（海の民・体力が高い）が動ける：山の民は待つ
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: [inSpot.x, inSpot.y] });
  A.energy = 95; H.energy = 60;
  step(A); const aMoved = A.basePlan?.trip !== null;
  const wait0 = cnt('carrier:第一候補が動けるので任せて待った延べTick');
  A.basePlan!.trip = null; // この確認のためだけに、第一候補の往復を空に戻す
  A.basePlan!.advanced = state.tick; // 動いている
  step(H);
  const waited = H.basePlan?.trip === null && cnt('carrier:第一候補が動けるので任せて待った延べTick') === wait0 + 1;
  // 5b. 第一候補が動けない（食料値が線以下）：山の民が担う
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: [inSpot.x, inSpot.y] });
  A.energy = 95; H.energy = 60; A.satiety = 10;
  const fb0 = cnt('carrier:第一候補が動けず、他方が担う');
  state.tick += 3; // 第一候補が直近の Tick に拠点づくりの行動へ届いていない
  step(H);
  const took = H.basePlan?.trip !== null && cnt('carrier:第一候補が動けず、他方が担う') === fb0 + 1;
  // 5c. 荷を背負った運び手は交代させない
  setup(inSpot.x, inSpot.y, { h: [inSpot.x, inSpot.y], a: [inSpot.x, inSpot.y] });
  A.energy = 95; H.energy = 60;
  A.basePlan!.trip = { phase: 'back', start: state.tick, arrived: state.tick, harvested: state.tick, alreadyInReach: true };
  A.basePlan!.carry = 1; A.satiety = 10; // 運び手は荷を持ったまま動けない
  state.tick += 3;
  step(H);
  const kept = H.basePlan?.trip === null && A.basePlan?.carry === 1;
  out.push(`5. 第一候補（体力の高い海の民）が動ける時：第一候補が往復を始める（${aMoved ? '始めた' : '始めなかった'}）・山の民は待つ＝${ok(aMoved && waited)}／第一候補が動けない（食料値10）時：山の民が担う＝${ok(took)}／荷を背負った運び手が動けなくても、その往復は交代させない（山の民は始めない・荷 ${A.basePlan?.carry}）＝${ok(kept)}`);
}

console.log(out.join('\n'));
