/**
 * 出口のない囲いへの対処の構造確認（2026-12-26 正本指示）
 * 使い方: npx tsx scripts/emergence/noWayStructureCheck.ts [シード]
 *  a 始まりの場所：創世の民と、始まりの土地で引く再出現・原型の場所が、岩壁・溶岩・囲いだった升でない
 *  b 記憶：輪を回りきった時だけ残り、行き先はその所（RETARGET の内）を除いて選び直され、選び直した所に着けば忘れる
 *  c 表示：反抗した山・海の民は、体の食べ・休める帯にいれば apart、離れれば stranded。残留のカウント・帰還の記録・職と務めの停止は stranded のまま変わらない。山へ登る前の身体でも同じ
 *  d 湧き：海の民の湧きの場所が、岩壁・溶岩・囲いだった升でない
 *  e 拠点の材：着けないと知った材場を除いて選び直し、着いて採る。ほかに材場がなければ、これまでと同じ所へ
 */
import { newEngine } from '../timescale/lib';
import { activeGeography, bandAt, homelandAtLevel, homelandX, nearestAtLevel, nearestInBands, nearestInLevels, useGeography } from '../../src/models/Geography';
import { GEO_COLS, geoIndex } from '../../src/models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { moveAgent, planMotion, TARGET_PUSH_STOP } from '../../src/models/AgentMotion';
import { canStartAt, RETARGET } from '../../src/engine/space/Barriers';
import { knowsNoWay, levelAim, noteNoWay } from '../../src/engine/NoWay';
import { excursionDestination } from '../../src/engine/Attention';
import { rebelWhereaboutsStage } from '../../src/models/BandStages';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { nativePurposeTarget } from '../../src/models/NativeSocialLife';
import { advanceBasePlan, beginCrossBase } from '../../src/engine/BaseBuilding';
import { processPlaceGeneration } from '../../src/engine/WorldLifecycleProcesses';
import { reachableBands } from '../../src/engine/Harvesting';
import { DWELLING_MATERIAL } from '../../src/engine/Exposure';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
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

// c：山の民と海の民。職を持たせ、残留のカウントと帰還の記録に印を入れておき、帯を出入りしても動かないこと・止まったままのことを見る
const env = computeEnvClocks(state);
env.rhythmProgress = 0.4;
for (const [name, who, inside, outside] of [['山', a, 0.15, 0.52], ['海', o, 0.88, 0.44]] as const) {
  const keep = { x: who.x, y: who.y, job: who.job, partnerId: who.partnerId, energy: who.energy, satiety: who.satiety, noise: who.noise, eth: who.etherealness, w: who.weatherUrge, age: who.age };
  Object.assign(who, { isRebel: true, cycleState: 'stranded', strandedCycles: 3, ridgeReturnStart: 77, job: 'broker', partnerId: null, energy: 90, satiety: 90, noise: 0, etherealness: 0, weatherUrge: 0, age: 1 });
  const ctx = { agent: who, env, state, rng: new SeededRandom(1), tide: 0.5, mist: 0, body: bodyTermsOf(who) };
  const p = nearestAtLevel(who.x, who.y, inside);
  const q = nearestAtLevel(who.x, who.y, outside);
  const seen: string[] = [];
  let working = 0;
  let touched = 0;
  for (const at2 of [p, q, p]) {
    who.x = at2.x;
    who.y = at2.y;
    if (rebelWhereaboutsStage(ctx) !== null) touched++;
    seen.push(who.cycleState);
    if (nativePurposeTarget(who, env, state, new SeededRandom(1)) !== null) working++;
    if (who.strandedCycles !== 3 || who.ridgeReturnStart !== 77) touched++;
  }
  say(`c1 反抗した${name}の民の表示がいる所で変わる`, seen.join() === 'apart,stranded,apart', `帯${bandAt(p.x, p.y)}→帯${bandAt(q.x, q.y)}→帯${bandAt(p.x, p.y)}：${seen.join('→')}`);
  say(`c2 ${name}：カウント・帰還の記録・行き先に触れない`, touched === 0, `残留のカウント ${who.strandedCycles}（初め3）・帰還の記録 ${who.ridgeReturnStart}（初め77）`);
  who.cycleState = 'home';
  const control = nativePurposeTarget(who, env, state, new SeededRandom(1)) !== null;
  say(`c3 ${name}：職・務めの停止が続く`, working === 0 && control, `向かった ${working}/3。対照（home にした時）は${control ? '向かう' : '向かわない'}`);
  who.isRebel = false;
  rebelWhereaboutsStage(ctx);
  say(`c4 ${name}：反抗していない人の表示は変えない`, who.cycleState === 'home', who.cycleState);
  Object.assign(who, { x: keep.x, y: keep.y, job: keep.job, partnerId: keep.partnerId, energy: keep.energy, satiety: keep.satiety, noise: keep.noise, etherealness: keep.eth, weatherUrge: keep.w, age: keep.age, strandedCycles: 0, ridgeReturnStart: -1 });
}

// c5〜c7：山へ登る前の身体（原型・人型・意識直後）の反抗者
for (const genesis of ['prototype', 'humanoid', 'conscious'] as const) {
  const keep = { x: a.x, y: a.y, genesis: a.genesis, isRebel: a.isRebel, cycleState: a.cycleState, strandedCycles: a.strandedCycles, ridgeReturnStart: a.ridgeReturnStart };
  Object.assign(a, { genesis, isRebel: true, cycleState: 'stranded', strandedCycles: 3, ridgeReturnStart: 77 });
  const body = bodyTermsOf(a);
  const ctx = { agent: a, env, state, rng: new SeededRandom(1), tide: 0.5, mist: 0, body };
  const p = nearestAtLevel(a.x, a.y, 0.15);
  const q = nearestAtLevel(a.x, a.y, 0.52);
  const seen: string[] = [];
  let touched = 0;
  for (const at2 of [p, q, p]) {
    a.x = at2.x;
    a.y = at2.y;
    if (rebelWhereaboutsStage(ctx) !== null) touched++;
    seen.push(a.cycleState);
    if (a.strandedCycles !== 3 || a.ridgeReturnStart !== 77 || a.genesis !== genesis) touched++;
  }
  say(`c5 登る前の身体（${genesis}）の反抗者の表示がいる所で変わる`, !body.formed && seen.join() === 'apart,stranded,apart', `帯${bandAt(p.x, p.y)}→帯${bandAt(q.x, q.y)}→帯${bandAt(p.x, p.y)}：${seen.join('→')}`);
  say(`c6 登る前の身体（${genesis}）：カウント・帰還の記録・行き先に触れない`, touched === 0, `残留のカウント ${a.strandedCycles}（初め3）・帰還の記録 ${a.ridgeReturnStart}（初め77）`);
  a.isRebel = false;
  a.cycleState = 'home';
  rebelWhereaboutsStage(ctx);
  say(`c7 登る前の身体（${genesis}）：反抗していない人の表示は変えない`, a.cycleState === 'home', a.cycleState);
  Object.assign(a, keep);
}

// d：海の民の湧きを、実際の processPlaceGeneration で繰り返す。同じ乱数で、避けない引き方なら避ける升になった数も数える
{
  const s2 = newEngine(seed).getState();
  const people = s2.agents.filter((x) => x.species === 'highlander').slice(0, 1);
  const rng = new SeededRandom(seed);
  const twin = new SeededRandom(seed);
  let n = 0;
  let inside = 0;
  let wouldBe = 0;
  let other = 0;
  // 霧の濃さ 0 では山の民の原型は生まれず、乱数も引かない
  for (let t = 1; n < 1000 && t < 200000; t++) {
    s2.tick = t;
    s2.agents = people.slice();
    s2.agentGrid = null;
    processPlaceGeneration(s2, new WorldConfigRepository(), rng, 0);
    for (const b of s2.agents.slice(1)) {
      n++;
      if (!at(b)) inside++;
    }
    if (s2.agents.length !== 2) continue;
    const x = homelandX(twin.range(0.12, 0.88));
    const old = homelandAtLevel(x, twin.range(0.8, 0.92));
    const b = s2.agents[1];
    if (!at(old)) wouldBe++;
    else if (old.x !== b.x || old.y !== b.y) other++;
    // 個体を作る時に引かれる分も合わせる
    (twin as unknown as { state: unknown }).state = (rng as unknown as { state: unknown }).state;
  }
  say('d1 海の民の湧きの場所', n >= 1000 && inside === 0 && other === 0, `${n}人のうち、避ける升 ${inside}。避けない引き方なら避ける升だった ${wouldBe}、避ける必要がないのに場所が変わった ${other}`);
  // 海の段には避ける升が少ない（上の「避ける升だった」が0なら、上だけでは避けていることを示せない）ので、実際に湧く升に印を付けて確かめる
  const { noStart } = placeMapsOf(activeGeography());
  const keptStart = noStart.slice();
  const spawn = (r0: SeededRandom, t: number): (typeof s2.agents)[number] | undefined => {
    s2.tick = t;
    s2.agents = people.slice();
    s2.agentGrid = null;
    processPlaceGeneration(s2, new WorldConfigRepository(), r0, 0);
    return s2.agents[1];
  };
  let tried = 0;
  let avoided = 0;
  for (let t = 1; tried < 100 && t < 20000; t++) {
    const p = spawn(new SeededRandom(t), t);
    if (!p) continue;
    tried++;
    const cell = geoIndex(p.x, p.y);
    noStart[cell] = 1;
    const q = spawn(new SeededRandom(t), t)!;
    if (geoIndex(q.x, q.y) !== cell && at(q)) avoided++;
    noStart[cell] = keptStart[cell];
  }
  say('d2 湧く升に避ける印を付けると、同じ乱数でほかの升へ移る', tried === 100 && avoided === tried, `${avoided}/${tried}`);
}

// e：拠点の材。材の帯に手の届かない所を建築地にして、実際の判断（advanceBasePlan）で行き先を見る
{
  const mats = [...new Set(state.ecosystem.species.map((x) => getSpeciesDefinition(x.speciesId)).filter((d) => d.product === DWELLING_MATERIAL.human).map((d) => d.band))];
  const ready = (who: typeof a, p: { x: number; y: number }): void => {
    Object.assign(who, { x: p.x, y: p.y, vx: 0, vy: 0, isRebel: false, cycleState: 'home', age: 1, energy: 90, satiety: 90, noise: 0, etherealness: 0, forage: null, homeward: null, basePlan: null, detour: null, noWay: [], loopExits: { cells: [], tx: 0, ty: 0 }, motion: null });
  };
  // 建築地：材の帯に手の届かない所。始まりの土地の中を段ごとに横に見て、最初に合う所
  let spot: { x: number; y: number } | null = null;
  for (let k = 0; k < 600 && !spot; k++) {
    const p = homelandAtLevel(homelandX(0.05 + (0.9 * (k % 100)) / 100), [0.4, 0.5, 0.56, 0.62, 0.3, 0.7][Math.floor(k / 100)], canStartAt);
    ready(a, p);
    const near = nearestInBands(p.x, p.y, mats);
    if (!reachableBands(a).some((b) => mats.includes(b)) && Math.hypot(near.x - p.x, near.y - p.y) > 2 * TARGET_PUSH_STOP) spot = p;
  }
  if (!spot) say('e 建築地', false, `材の帯に手の届かない所が見つからない（材の帯 ${mats.join('・')}）`);
  else {
    const plan = (): void => {
      ready(a, spot!);
      ready(o, { x: spot!.x + 0.4, y: spot!.y + 0.4 });
      a.partnerId = o.id;
      o.partnerId = a.id;
      state.baseBuild.sites = [];
      beginCrossBase(state, a, o, spot!.x, spot!.y, false);
    };
    plan();
    const first = advanceBasePlan(state, a)!;
    const near = nearestInBands(a.x, a.y, mats);
    say('e1 覚えがなければ従来と同じ材場', first.x === near.x && first.y === near.y, `隔たり ${Math.hypot(first.x - a.x, first.y - a.y).toFixed(4)}`);
    // 本人を4升に閉じ込めて実際に歩かせ、材場へ着けないと知るまで回らせてから、開けて歩かせる
    const c = geoIndex(a.x, a.y);
    const cells = [c, c + 1, c + GEO_COLS, c + GEO_COLS + 1];
    const kept5 = shut.slice();
    cells.forEach((q, k) => (shut[q] = (k % 2 === 0 ? SHUT_W : SHUT_E) | (k < 2 ? SHUT_N : SHUT_S)));
    const two = { ...state, agents: [a], threats: [], agentGrid: null } as typeof state;
    let know = -1;
    let arrived = -1;
    let second = first;
    for (let b = 0; b < 480 && arrived < 0; b++) {
      state.tick++;
      const t = advanceBasePlan(state, a);
      if (a.basePlan!.trip?.phase !== 'out') {
        arrived = b;
        break;
      }
      if (know >= 0 && second === first) second = t!;
      const dx = t!.x - a.x;
      const dy = t!.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      planMotion(a, t!, { ux: dx / d, uy: dy / d, mul: 1, rel: 1 }, null, null);
      for (let k = 0; k < 360; k++) moveAgent(a, two, 1 / 360, false, []);
      a.energy = 90;
      a.satiety = 90;
      if (know < 0 && a.noWay.length > 0) {
        know = b;
        shut.set(kept5);
        a.detour = null;
      }
    }
    shut.set(kept5);
    say('e2 着けないと知った材場を除いて、別の材場を選び直す', know >= 0 && Math.hypot(second.x - first.x, second.y - first.y) > RETARGET && mats.includes(bandAt(second.x, second.y)), `${know}拍で知り、前の材場から ${Math.hypot(second.x - first.x, second.y - first.y).toFixed(4)} 離れた所へ（RETARGET ${RETARGET}）`);
    say('e3 選び直した後、材の帯に着いて採る段へ進む', arrived > know && know >= 0, `${arrived}拍`);
    // 材の升を1つだけにする：除くとほかに候補がないので、覚えがあっても同じ所へ
    const band = activeGeography().band;
    const keptBand = band.slice();
    const only = geoIndex(first.x, first.y);
    for (let k = 0; k < band.length; k++) if (k !== only && mats.includes(band[k] as never)) band[k] = 3;
    plan();
    const solo = advanceBasePlan(state, a)!;
    noteNoWay(state, a, solo);
    const again = advanceBasePlan(state, a)!;
    say('e4 材場が1つしかなければ、知っても同じ所へ', geoIndex(solo.x, solo.y) === only && a.noWay.length === 1 && again.x === solo.x && again.y === solo.y, `覚え ${a.noWay.length}、行き先の差 ${Math.hypot(again.x - solo.x, again.y - solo.y)}`);
    band.set(keptBand);
    // 建築地へ戻る道（行き先が一つ）は、覚えがあっても変わらない
    a.basePlan!.trip!.phase = 'back';
    a.x = first.x;
    a.y = first.y;
    a.noWay = [];
    const back = advanceBasePlan(state, a)!;
    noteNoWay(state, a, back);
    const back2 = advanceBasePlan(state, a)!;
    say('e5 建築地へ戻る行き先は、知っても変わらない', back.x === spot.x && back.y === spot.y && back2.x === back.x && back2.y === back.y, `覚え ${a.noWay.length}`);
  }
}
console.log(bad === 0 ? '全項目 成立' : `不成立 ${bad}件`);
if (bad > 0) process.exitCode = 1;
