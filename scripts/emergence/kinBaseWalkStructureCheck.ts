/**
 * 同種の組の建築地の記憶（本人だけが覚えて歩き、着いたら建てる）の構造確認。
 * **実走の事例ではない**（状態・位置・時刻・記憶を強制する）。Family.ensureBase と BaseBuilding を直接通し、歩く確認だけは通常の拍（stepBeat）を回す。
 * 使い方: npx tsx scripts/emergence/kinBaseWalkStructureCheck.ts
 *  K1. 選んだ所が建てる本人から 60 m より遠ければ、記憶は本人だけに残り、住まいはまだ建たない
 *  K2. 記憶がある間、ensureBase は B-04 を引き直さない
 *  K3. 通常の拍で本人が歩き、着いたら建てて、二人が同じ住まいを持つ
 *  K4. 着いても材が手の外なら、記憶は終わり、何も建たない
 *  K5. 伴侶の死　K6. 別れ　K7. 建てる本人の死
 *  K8. 時間の限り（着いていれば、限りを過ぎた拍でも建てる）
 *  K9. 選んだ所が 60 m 以内なら、これまでどおりその場で建て、記憶は持たない
 *  K10. 異種の往復（advanceBasePlan・hasBasePlan）は同種の記憶を読まない
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { ensureBase } from '../../src/engine/Family';
import { advanceBasePlan, advanceKinBase, beginKinBase, dropBaseLoadOnDeath, hasBasePlan, hasKinPlan, maintainBasePlans } from '../../src/engine/BaseBuilding';
import { TRIP_TICKS } from '../../src/engine/SelfProvision';
import { DWELLING_MATERIAL } from '../../src/engine/Exposure';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition, isPatchDepleted } from '../../src/models/EcosystemGrid';
import { levelOf } from '../../src/models/Geography';
import * as Geo from '../../src/models/Geography';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats, stepBeat } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const M = state.scale.sizeM;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const cnt = (k: string): number => state.baseBuild.counts[k] ?? 0;
const calls = (): number => Object.entries(state.familyMeter.counts).filter(([k]) => k.startsWith('拠点の決定(B-04):呼び出し')).reduce((t, [, v]) => t + v, 0);

/** 一様な点（子の領域の段。乱数はこの確認だけの流れ） */
const h = { ...Geo.homeland() };
const rng = new SeededRandom(5);
const points: { x: number; y: number }[] = [];
while (points.length < 400) {
  const p = { x: h.x + rng.next(), y: h.y + rng.next() };
  const L = levelOf(p);
  if (L >= 0.36 && L <= 0.58 && !Geo.isWaterAt(p.x, p.y) && Geo.slopeAt(p.x, p.y) < 0.3) points.push(p);
}

/** 材（黒木材）が、その点に立つ本人の手の届く帯域にあり、枯れていないパッチがあるか */
function materialAt(a: WorldAgent, p: { x: number; y: number }): boolean {
  const at = { x: a.x, y: a.y };
  Object.assign(a, p);
  const reach = reachableBands(a);
  Object.assign(a, at);
  return state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === DWELLING_MATERIAL.human && reach.includes(d.band) && sp.patches.some((v) => !isPatchDepleted(d, v));
  });
}

function prep(x: WorldAgent, sex: 'male' | 'female', partner: WorldAgent): void {
  x.partnerId = partner.id; x.energy = 90; x.satiety = 100; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.provision = null; x.hasWeapon = false; x.species = 'human'; x.independent = true;
  x.genesis = 'climbed'; x.formerHuman = false; x.awareOf = null; x.cycleState = 'home';
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3);
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
  x.dwelling = null; x.basePlan = null; x.contacts = []; x.w = [0.3, 0.2, 0.1, 0.4];
  const f = x.larder.food as Record<string, number>;
  for (const k of Object.keys(f)) f[k] = 6;
}
function reset(p = points[0]): void {
  prep(A, 'female', B);
  prep(B, 'male', A);
  for (const x of [A, B]) Object.assign(x, { x: p.x, y: p.y, homeX: p.x, homeY: p.y, bondX: p.x, bondY: p.y, bondSet: true });
  B.x += 20 / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = [];
  if (state.space.running) state.space.field.mist.fill(0);
}
/** p から d m 離れた、材のある／ない点 */
const farPoint = (p: { x: number; y: number }, d: number, material: boolean): { x: number; y: number } => {
  const q = points.find((r) => Math.abs(Math.hypot(r.x - p.x, r.y - p.y) * M - d) < d / 2 && materialAt(A, r) === material);
  if (!q) throw new Error(`${d}m 先の点がない（未検証）`);
  return q;
};
/** 建てる本人 A の記憶を、A から遠い材のある点に置く */
function plant(material = true): { x: number; y: number } {
  const from = points.find((p) => points.some((r) => Math.abs(Math.hypot(r.x - p.x, r.y - p.y) * M - 300) < 150 && materialAt(A, r) === material))!;
  reset(from);
  const site = farPoint(from, 300, material);
  beginKinBase(state, A, B, site.x, site.y, false);
  return site;
}
const lastSite = () => state.baseBuild.sites[state.baseBuild.sites.length - 1];
const T0 = state.tick;

// K1・K9：ensureBase を通し、記憶になる場面と、その場で建つ場面を探す
let k1: string | null = null;
let k9: string | null = null;
let k1Tick = 0;
let k1Point = points[0];
for (const p of points) {
  if (k1 && k9) break;
  for (let t = 1; t <= 200; t++) {
    reset(p);
    state.tick = T0 + t;
    const n = state.baseBuild.sites.length;
    const built = state.family.basesBuilt;
    const failed = state.family.baseBuildFailed;
    const r = ensureBase(state, A, B);
    const plan = A.basePlan ?? B.basePlan;
    if (plan) {
      const [builder, other] = A.basePlan ? [A, B] : [B, A];
      const d = Math.hypot(builder.x - plan.x, builder.y - plan.y) * M;
      if (!k1) {
        k1 = `builder から建築地 ${d.toFixed(0)} m → ensureBase=${r}・本人の記憶 kin=${plan.kin}・相方の記憶 ${other.basePlan ? 'あり' : 'なし'}・住まい ${A.dwelling || B.dwelling ? 'あり' : 'なし'}・建築地の記録 +${state.baseBuild.sites.length - n} ${ok(!r && plan.kin && !other.basePlan && !A.dwelling && !B.dwelling && d > 60 && state.baseBuild.sites.length === n + 1)}`;
        k1Tick = t;
        k1Point = p;
      }
      break;
    }
    if (r || state.family.baseBuildFailed > failed) {
      if (!k9 && r) k9 = `その場で ensureBase=${r}・建った +${state.family.basesBuilt - built}・二人の記憶なし・建築地の記録 +${state.baseBuild.sites.length - n} ${ok(!A.basePlan && !B.basePlan && !!A.dwelling && A.dwelling === B.dwelling && state.baseBuild.sites.length === n)}`;
      break;
    }
  }
}
out.push(`K1. ${k1 ?? `記憶になる場面が見つからない ${ok(false)}`}`);

// K2
if (k1) {
  reset(k1Point);
  state.tick = T0 + k1Tick;
  ensureBase(state, A, B);
  const n = state.baseBuild.sites.length;
  const c0 = calls();
  let any = false;
  for (let t = 1; t <= 100; t++) {
    state.tick = T0 + k1Tick + t;
    any = ensureBase(state, A, B) || any;
  }
  out.push(`K2. 記憶がある 100 拍：B-04 の呼び出し +${calls() - c0}・建築地の記録 +${state.baseBuild.sites.length - n}・懐胎してよい ${any} ${ok(hasKinPlan(A, B) && calls() === c0 && state.baseBuild.sites.length === n && !any)}`);
}

// K3：通常の拍で歩く
{
  state.tick = T0;
  const site = plant();
  const d0 = Math.hypot(A.x - site.x, A.y - site.y) * M;
  const [walk0, built0, arr0] = [cnt('同種:歩いたTick'), cnt('同種:建った'), cnt('同種:着いた')];
  let beats = 0;
  while (A.basePlan && beats < TRIP_TICKS + 5) {
    for (const x of [A, B]) { x.satiety = 100; x.energy = 90; }
    stepBeat(engine);
    beats++;
  }
  const d = A.dwelling;
  const dd = d ? Math.hypot(d.x - site.x, d.y - site.y) * M : -1;
  out.push(`K3. ${d0.toFixed(0)} m 先：${beats} 拍（歩いた +${cnt('同種:歩いたTick') - walk0}・着いた +${cnt('同種:着いた') - arr0}・建った +${cnt('同種:建った') - built0}）・終わり「${lastSite().endReason}」・住まいは建築地から ${dd.toFixed(0)} m・二人が同じ住まい ${!!d && d === B.dwelling} ${ok(!!d && d === B.dwelling && dd < 1 && cnt('同種:建った') === built0 + 1 && !A.basePlan && !B.basePlan)}`);
}

// K4
{
  state.tick = T0;
  const site = plant(false);
  A.x = site.x; A.y = site.y;
  const failed = state.family.baseBuildFailed;
  const t = advanceKinBase(state, A);
  out.push(`K4. 材が手の外：行き先 ${t ? 'あり' : 'なし'}・記憶 ${A.basePlan ? 'あり' : 'なし'}・住まい ${A.dwelling || B.dwelling ? 'あり' : 'なし'}・baseBuildFailed +${state.family.baseBuildFailed - failed}・終わり「${lastSite().endReason}」 ${ok(!t && !A.basePlan && !A.dwelling && !B.dwelling && state.family.baseBuildFailed === failed + 1)}`);
}

// K5〜K7
for (const [name, act, reason] of [
  ['K5. 伴侶の死', () => { state.agents = [A] as typeof state.agents; maintainBasePlans(state); }, '死（伴侶が亡くなった）'],
  ['K6. 別れ', () => { A.partnerId = null; B.partnerId = null; maintainBasePlans(state); }, '伴侶の喪失（別れ・伴侶でなくなった）'],
  ['K7. 建てる本人の死', () => { dropBaseLoadOnDeath(state, A); }, '死'],
] as const) {
  plant();
  const before = cnt(`同種:終わり:${reason}`);
  const crossBefore = JSON.stringify(Object.entries(state.baseBuild.counts).filter(([k]) => !k.startsWith('同種:')).sort());
  act();
  const crossSame = crossBefore === JSON.stringify(Object.entries(state.baseBuild.counts).filter(([k]) => !k.startsWith('同種:')).sort());
  out.push(`${name}：記憶 ${A.basePlan ? 'あり' : 'なし'}・終わり「${lastSite().endReason}」・同種の欄 +${cnt(`同種:終わり:${reason}`) - before}・異種の欄は不変 ${crossSame}・住まい ${A.dwelling ? 'あり' : 'なし'} ${ok(!A.basePlan && lastSite().endReason === reason && cnt(`同種:終わり:${reason}`) === before + 1 && crossSame && !A.dwelling)}`);
}

// K8（毎拍の順と同じく、歩く一歩 → maintainBasePlans。限りは後者が見る）
{
  const beat = (): boolean => {
    const t = !!advanceKinBase(state, A);
    maintainBasePlans(state);
    return t;
  };
  state.tick = T0;
  plant();
  state.tick = T0 + TRIP_TICKS;
  const onLimit = beat() && !!A.basePlan;
  state.tick = T0 + TRIP_TICKS + 1;
  beat();
  const over = !A.basePlan && lastSite().endReason === '建築地に着けなかった（時間切れ）';
  state.tick = T0;
  const site = plant();
  A.x = site.x; A.y = site.y;
  state.tick = T0 + TRIP_TICKS + 1;
  beat();
  const built = !!A.dwelling && A.dwelling === B.dwelling;
  state.tick = T0;
  const near = plant();
  A.x = near.x; A.y = near.y; A.energy = 35;
  state.tick = T0 + TRIP_TICKS;
  beat();
  const waits = !!A.basePlan;
  state.tick = T0 + TRIP_TICKS + 1;
  beat();
  const weak = waits && !A.basePlan && !A.dwelling && lastSite().endReason === '建築地にいたが建てられないまま時間切れ';
  out.push(`K8. 限り ${TRIP_TICKS} 拍：ちょうどは歩き続ける ${onLimit}・超えて遠ければ打ち切る ${over}・超えた拍でも着いていれば建てる ${built}・着いても体が動けないままなら限りまで待って打ち切る ${weak} ${ok(onLimit && over && built && weak)}`);
}

out.push(`K9. ${k9 ?? `その場で建つ場面が見つからない ${ok(false)}`}`);

// K10
{
  state.tick = T0;
  plant();
  B.basePlan = { ...A.basePlan!, partnerId: A.id };
  const t = advanceBasePlan(state, A);
  out.push(`K10. 二人に同種の記憶を置いても：advanceBasePlan の行き先 ${t ? 'あり' : 'なし'}・hasBasePlan ${hasBasePlan(A, B)}・hasKinPlan ${hasKinPlan(A, B)} ${ok(!t && !hasBasePlan(A, B) && hasKinPlan(A, B))}`);
}

console.log(out.join('\n'));
console.log(fails === 0 ? 'すべて成立' : `不成立 ${fails} 件`);
if (fails) process.exitCode = 1;
