/**
 * 第2部の一巡（余った食料を運ぶ → 置く → 取り崩す）の構造確認。**実走の事例ではない**（組・位置・腹具合を強制する）。
 * 使い方: npx tsx scripts/fields/placeStoreCheck.ts [シード=1000]
 *  S1. 結ばれた異種の組：海の民が腹を減らして食べに下り、食べ終えて採り、結ばれた場所へ運んで置く（通常の拍だけで動かす）
 *  S2. その場にいる山の民の伴侶が、腹が減ると蓄えから食べる
 *  S3. その場にいなければ、同じ山の民でも食べられない
 *  S4. 人間：自給で採れた当面の分を超える残りが住まいの蓄えになり、足りなくなると採りに出る前に取りに戻る
 *  S5. 自分で置いた覚えも気づきもない人は、遠くの蓄えへ向かわない
 *  S6. 量の釣り合い（置いた ＝ 取った ＋ 傷んだ ＋ 残り）
 */
import { bandAt, homeland, isSeaAt, levelOf, nearestAtLevel, useGeography } from '../../src/models/Geography';
import { newDwelling } from '../../src/engine/Exposure';
import { feedFromSociety } from '../../src/engine/NativeMetabolism';
import { haulFromTrip, storeStep } from '../../src/engine/PlaceStoring';
import { storeTotal } from '../../src/engine/space/FoodStores';
import { spaceHash } from '../../src/models/SpaceTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1000);
const engine = newEngine(seed);
const state = engine.getState();
useGeography(seed);
const M = state.scale.sizeM;
let fails = 0;
const say = (name: string, c: boolean, text: string): void => {
  if (!c) fails++;
  console.log(`${c ? '成立' : '【不成立】'} ${name}：${text}`);
};
stepBeat(engine);
const hi = state.agents.find((a) => a.species === 'highlander')!;
const ab = state.agents.find((a) => a.species === 'abyssal')!;
const st = state.space.stores;
// 海の食べる段まで近い、陸の潮間帯の場所
const h = homeland();
let base = { x: h.x + 0.5, y: h.y + 0.5 };
let bestD = Infinity;
for (let i = 0; i < 4000; i++) {
  const p = { x: h.x + spaceHash(seed, 2 * i), y: h.y + spaceHash(seed, 2 * i + 1) };
  if (bandAt(p.x, p.y) !== 4 || isSeaAt(p.x, p.y) || levelOf(p) > 0.62) continue;
  const q = nearestAtLevel(p.x, p.y, 0.88);
  const d = Math.hypot(q.x - p.x, q.y - p.y);
  if (d < bestD) {
    bestD = d;
    base = p;
  }
}
const prep = (a: WorldAgent, partner: WorldAgent): void => {
  Object.assign(a, { x: base.x, y: base.y, vx: 0, vy: 0, partnerId: partner.id, bondX: base.x, bondY: base.y, bondSet: true, energy: 90, satiety: 90, noise: 0, etherealness: 0, saltLevel: 0, genesis: 'climbed', isRebel: false, job: null, task: null, forage: null, homeward: null, cycleState: 'home', ridgeReturnStart: -1, basePlan: null, dwelling: null, cooldown: 99999, gestationTimer: 0 });
  a.age = Math.floor(a.maxAge * 0.4);
  for (const k of Object.keys(a.larder.food)) (a.larder.food as Record<string, number>)[k] = 0;
};
prep(hi, ab);
prep(ab, hi);
ab.satiety = 25;
const only = (): void => {
  state.agents = [hi, ab];
  state.agentGrid = null;
  state.threats = [];
};
let put = -1;
let farthest = 0;
for (let t = 0; t < 960 && put < 0; t++) {
  only();
  hi.satiety = Math.max(hi.satiety, 80);
  stepBeat(engine);
  farthest = Math.max(farthest, Math.hypot(ab.x - base.x, ab.y - base.y) * M);
  if (st.stats.puts.abyssal > 0) put = t;
}
only();
const s = st.list[0];
const near = s ? Math.hypot(s.x - base.x, s.y - base.y) * M : NaN;
say('S1 海の民が運んで置いた', put >= 0 && near <= 60, `拠点から海まで ${(bestD * M).toFixed(0)} m、最も遠くで ${farthest.toFixed(0)} m、${put}拍目に ${st.stats.put.abyssal.toFixed(2)} 単位、置いた所は拠点から ${near.toFixed(0)} m、採り始めから ${st.stats.haulBeats}拍、荷 ${state.space.load.kg.store.toFixed(1)} kg`);
const empty = (a: WorldAgent): void => { for (const k of Object.keys(a.larder.food)) (a.larder.food as Record<string, number>)[k] = 0; };
if (s) {
  // 手元に何もない時だけ、その場の蓄えの分が分かる
  empty(hi);
  Object.assign(hi, { x: s.x, y: s.y, satiety: 40 });
  hi.spatial.mist = 0;
  const before = storeTotal(s);
  const want = 0.3;
  const left = feedFromSociety(state, hi, want, null);
  say('S2 伴侶がその場で取り崩した', left < want && storeTotal(s) < before, `欲しい ${want} のうち ${(want - left).toFixed(2)} を食べ、蓄え ${before.toFixed(2)} → ${storeTotal(s).toFixed(2)}、食料値 40 → ${hi.satiety.toFixed(1)}`);
  Object.assign(hi, { x: s.x + 200 / M, satiety: 40 });
  empty(hi);
  const b3 = storeTotal(s);
  const l3 = feedFromSociety(state, hi, want, null);
  say('S3 その場にいなければ食べられない', l3 === want && storeTotal(s) === b3, `200 m 先で欲しい ${want}、残り ${l3}`);
}
// 人間（家を持つ）
const man = hi;
empty(man);
Object.assign(man, { species: 'human', partnerId: null, x: base.x + 300 / M, y: base.y, satiety: 90, energy: 90, storeNote: null, storeHaul: null });
man.dwelling = newDwelling(state, man, base.x + 300 / M, base.y);
man.larder.food.fish = 1.5;
haulFromTrip(state, man, 1.5, 1);
const puts0 = st.stats.puts.human;
storeStep(state, man, () => 0);
const note = man.storeNote;
Object.assign(man, { x: base.x + 700 / M });
man.larder.food.fish = 0;
const back = storeStep(state, man, () => 1);
Object.assign(man, { x: man.dwelling.x, y: man.dwelling.y });
storeStep(state, man, () => 1);
say('S4 人間の蓄えと取りに戻り', st.stats.puts.human > puts0 && !!note && !!back && Math.hypot(back.x - note.x, back.y - note.y) < 1e-6 && man.larder.food.fish > 0, `置いた ${st.stats.put.human.toFixed(2)}、覚え ${note ? note.left.toFixed(2) : 'なし'}、離れた所での行き先 ${back ? '蓄えの場所' : 'なし'}、戻って手元へ ${man.larder.food.fish.toFixed(2)}`);
Object.assign(ab, { species: 'human', partnerId: null, x: base.x + 500 / M, storeNote: null, storeHaul: null });
say('S5 覚えのない人は向かわない', storeStep(state, ab, () => 1) === null, '自分の覚えがなければ行き先を返さない');
const total = (r: Record<string, number>): number => Object.values(r).reduce((p, q) => p + q, 0);
const rest = st.list.reduce((t, x) => t + storeTotal(x), 0);
const gap = total(st.stats.put) - total(st.stats.taken) - st.stats.rotted - rest;
say('S6 量の釣り合い', Math.abs(gap) < 1e-6, `置いた ${total(st.stats.put).toFixed(3)} − 取った ${total(st.stats.taken).toFixed(3)} − 傷んだ ${st.stats.rotted.toFixed(3)} − 残り ${rest.toFixed(3)} ＝ ${gap.toExponential(1)}`);
if (fails > 0) process.exitCode = 1;
