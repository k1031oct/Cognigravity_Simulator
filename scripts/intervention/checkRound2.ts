/**
 * 介入の第2ラウンド判断5件の実走の数え上げ（合否は評価しない。src の振る舞いには触らない）。言葉は checkSix.ts の lang で見る。
 *
 * 使い方: npx tsx scripts/intervention/checkRound2.ts <goods|gather|sell|rush|once|terrain|voice> <シード> [投入の拍=20] [続ける拍] [方針]
 *   goods   無一物で入り、拍ごとに持ち物の増えた分を、その時の様子とともに出す。掘る行いを頼み続ける
 *   gather  食料値を 55 に下げた介入者（強制した状態）が、自給の場所へ歩いて採るか
 *   sell    鉱脈で6回掘り、塩貨60ずつを持つ人間12人（検査が置いた）のそばで、潮珀が塩貨に換わるか。塩貨の出どころを人ごとの増減で見る
 *   rush    人間12人を置いた場面（検査が置いた、強制した状態）で、知り合う前・後に助けを呼び、向かった人・着いた人を追う。民の声も同じ形で上げさせる
 *   once    助けを続けて頼み、何度成り立ったか・受け取った塩貨を出す
 *   terrain 投入した所のまわりの16方向へ 1,000 m ずつ歩かせ、着いた所を民の歩みの判定（walkTo）と並べる。離れた所を「地図で置く」
 *   voice   同じ輪で、民のすべてについて、声に出す言葉が母語かを数える
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { insertPlayer, moveManual, placeManual, placeNearby, setManual } from '../../src/engine/PlayerCharacters';
import { orderAct, tellable, troubleOf } from '../../src/engine/PlayerActs';
import type { PlayerOrder, PlayerPolicy, TellTopic } from '../../src/models/PlayerTypes';
import { WorldAgent, langOf } from '../../src/models/WorldAgent';
import { voiceLang } from '../../src/models/LanguageTypes';
import { callForHelp } from '../../src/engine/MissionSystem';
import { walkTo } from '../../src/engine/space/Barriers';
import { guessOf } from '../../src/engine/WInference';
import { wForce } from '../../src/engine/WForces';
import { SeededRandom } from '../../src/utils/prng';
import { clampWorld, metersToNorm } from '../../src/data/worldScale';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [mode, seedA, atA = '20', lenA = '60', policyA = 'recorder'] = process.argv.slice(2);
const seed = Number(seedA);
const len = Number(lenA);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
for (let i = 0; i < Number(atA); i++) stepBeat(e);
const s = e.getState();
const M = (v: number): number => metersToNorm(s.scale, v);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y) * s.scale.sizeM;
const crowd = (): WorldAgent => {
  const f = s.agents.filter((a) => a.species === 'highlander');
  const n = (a: WorldAgent): number => f.filter((o) => dist(o, a) <= 15).length;
  return f.reduce((p, q) => (n(q) > n(p) ? q : p));
};
const act = (o: PlayerOrder): string => {
  const n = s.players.acts?.length ?? 0;
  orderAct(s, o);
  for (let k = 0; k < 6 && (s.players.acts?.length ?? 0) === n; k++) stepBeat(e);
  const x = s.players.acts!.at(-1)!;
  return `拍 ${x.tick} ${x.ok ? '成' : '否'}「${x.note}」`;
};
/** 持ち物：塩貨・背負った潮珀・蓄えの中身・身に着けた物 */
const goodsOf = (a: WorldAgent): Record<string, number> => {
  const out: Record<string, number> = { 塩貨: a.wealth, 背負った潮珀: a.spatial.amber, 衣: a.clothing, 手袋: +a.hasGloves, 防護具: +a.hasGear, 道具: +a.hasTool, 武具: +a.hasWeapon, 靴: +a.hasShoes, 防寒具: +a.hasColdwear };
  for (const [k, v] of Object.entries(a.larder)) {
    if (typeof v === 'number') out[`蓄え:${k}`] = v;
    else for (const [f, q] of Object.entries(v)) out[`食べ物:${f}`] = q as number;
  }
  return out;
};
const held = (a: WorldAgent): string => Object.entries(goodsOf(a)).filter(([, v]) => v > 1e-9).map(([k, v]) => `${k} ${v.toFixed(3)}`).join('・') || '何も持っていない';

if (mode === 'goods') {
  // 方針が recorder なら、自給に出る場所（本人の判断 a.provision）まで、操作する人の代わりに歩かせる。pioneer なら鉱脈を掘り、持ちきれなければ住まいへ歩いて持ち帰る
  const n = [...s.shiohakuNodes].sort((p, q) => q.value - p.value)[0];
  const digs = policyA === 'pioneer';
  const a = insertPlayer(s, policyA as PlayerPolicy, digs ? n : crowd());
  console.log(`投入の直後 #${a.id}（${policyA}）：${held(a)}`);
  setManual(s, a.id);
  if (digs) placeManual(s, n.x, n.y);
  let was = goodsOf(a);
  const got: Record<string, number> = {};
  const walk = (to: { x: number; y: number }): number => {
    const left = dist(a, to);
    const d = Math.min(left, 400); // 1拍（360 Tick）に歩ける長さほど
    for (let k = 0; k < d; k += 10) moveManual(s, ((to.x - a.x) * s.scale.sizeM * 10) / Math.max(10, dist(a, to)), ((to.y - a.y) * s.scale.sizeM * 10) / Math.max(10, dist(a, to)));
    return dist(a, to);
  };
  const picked = (): number => Object.entries(s.familyMeter.counts).filter(([k]) => k.includes('気づいた人が拾った')).reduce((t, [, v]) => t + (v as number), 0);
  let asked = 0;
  for (let i = 0; i < len; i++) {
    let way = '';
    if (digs && asked < 6 && !s.players.orders?.length) {
      asked++;
      orderAct(s, { kind: 'dig' });
    } else if (digs && asked >= 6 && !s.players.orders?.length && a.spatial.amber > 0) way = `住まいへ歩く（残り ${walk({ x: a.homeX, y: a.homeY }).toFixed(0)}m）`;
    else if (a.provision) way = `自給の場所へ歩く（残り ${walk(a.provision).toFixed(0)}m）`;
    const acts = s.players.acts?.length ?? 0;
    const p0 = picked();
    const prov = a.provision?.got ?? 0;
    const hand = a.handOffs.length;
    stepBeat(e);
    const now = goodsOf(a);
    const up = Object.keys(now).filter((k) => now[k] > (was[k] ?? 0) + 1e-9);
    for (const k of up) got[k] = (got[k] ?? 0) + now[k] - (was[k] ?? 0);
    const x = (s.players.acts?.length ?? 0) > acts ? s.players.acts!.at(-1)! : null;
    const src = [x?.ok ? `行い「${x.note}」` : '', a.provision && a.provision.got > prov ? `自給で採った ${(a.provision.got - prov).toFixed(3)}` : '', picked() > p0 ? '誰かが獲物の体・落ちた荷を拾った拍' : '', a.handOffs.length > hand ? '手渡された' : ''].filter(Boolean).join('・');
    if (up.length > 0 || way) console.log(`拍 ${s.tick} ${up.length > 0 ? `増えた ${up.map((k) => `${k} +${(now[k] - (was[k] ?? 0)).toFixed(3)}`).join('・')}` : '増えない'}｜${src || '—'}｜${way}｜食料値 ${a.satiety.toFixed(0)}｜${a.intent}`);
    was = now;
  }
  console.log(`終わり（拍 ${s.tick}）：${held(a)}。食料値 ${a.satiety.toFixed(1)}・体力 ${a.energy.toFixed(1)}・困りごと ${troubleOf(s, a)?.label ?? 'なし'}`);
  console.log(`増えた分の計：${Object.entries(got).map(([k, v]) => `${k} ${v.toFixed(3)}`).join('・') || 'なし'}`);
}

/** 強制した状態：c のそばに人間の大人を12人、gap m おきに置く */
function settle(c: { x: number; y: number }, gap: number): WorldAgent[] {
  const rng = new SeededRandom(seed);
  const hs: WorldAgent[] = [];
  for (let k = 0; k < 12; k++) {
    const h = new WorldAgent(s.nextId++, 'human', c.x + M(gap * (k % 4)), c.y + M(gap * Math.floor(k / 4)), s, rng);
    h.age = Math.round(h.maxAge * 0.4);
    h.newbornChecked = true;
    hs.push(h);
  }
  s.agents.push(...hs);
  s.agentGrid = null;
  return hs;
}
const counts = (): string => Object.entries(s.familyMeter.counts).filter(([k]) => k.startsWith('駆けつけ:')).map(([k, v]) => `${k.slice(5)} ${v}`).join('・');
/** 声の後、向かった人の隔たりを拍ごとに追う */
function follow(ids: number[], at: { x: number; y: number }, beats: number): void {
  for (let i = 0; i < beats; i++) {
    stepBeat(e);
    const f = ids.map((id) => s.agents.find((o) => o.id === id)).filter((o): o is WorldAgent => !!o);
    console.log(`  拍 ${s.tick}：${f.map((o) => `#${o.id} ${dist(o, at).toFixed(0)}m${o.spatial.answering ? '（向かっている）' : ''}`).join(' ')}`);
    if (f.every((o) => !o.spatial.answering)) break;
  }
}

if (mode === 'gather') {
  const a = insertPlayer(s, policyA as PlayerPolicy, crowd());
  setManual(s, a.id);
  a.satiety = 55;
  for (let i = 0; i < len; i++) {
    const t = a.provision;
    if (t) for (let k = 0; k < 40 && dist(a, t) > 10; k++) moveManual(s, ((t.x - a.x) * s.scale.sizeM * 10) / dist(a, t), ((t.y - a.y) * s.scale.sizeM * 10) / dist(a, t));
    const f0 = held(a);
    stepBeat(e);
    if (t || held(a) !== f0) console.log(`拍 ${s.tick}：${t ? `自給の場所まで ${dist(a, t).toFixed(0)}m・採れた計 ${t.got.toFixed(3)}` : '自給に出ていない'}｜${held(a)}｜食料値 ${a.satiety.toFixed(0)}・体力 ${a.energy.toFixed(0)}｜${a.intent}`);
  }
}

if (mode === 'sell') {
  const n = [...s.shiohakuNodes].sort((p, q) => q.value - p.value)[0];
  const a = insertPlayer(s, policyA as PlayerPolicy, n);
  setManual(s, a.id);
  placeManual(s, n.x, n.y);
  for (let k = 0; k < 6; k++) act({ kind: 'dig' });
  const hs = settle(a, 4);
  for (const h of hs) h.wealth = 60;
  console.log(`掘った後：${held(a)}`);
  for (let i = 0; i < len; i++) {
    const h = hs.find((x) => s.agents.includes(x));
    if (h) placeManual(s, h.x + M(2), h.y);
    const w = new Map(s.agents.map((o) => [o.id, o.wealth]));
    const f0 = held(a);
    stepBeat(e);
    if (a.wealth > w.get(a.id)! + 1e-9) {
      const paid = s.agents.filter((o) => o !== a && (w.get(o.id) ?? 0) - o.wealth > 0.02 + 0.005 * (w.get(o.id) ?? 0)).map((o) => `#${o.id} ${(o.wealth - w.get(o.id)!).toFixed(3)}`);
      console.log(`拍 ${s.tick} 塩貨 +${(a.wealth - w.get(a.id)!).toFixed(3)}｜減った人 ${paid.join(' ') || 'なし'}｜前 ${f0}｜後 ${held(a)}`);
    }
  }
  console.log(`終わり：${held(a)}`);
}

if (mode === 'rush' || mode === 'once') {
  const c = crowd();
  const hs = settle(c, 4);
  const a = insertPlayer(s, policyA as PlayerPolicy, c);
  setManual(s, a.id);
  const call = (label: string): void => {
    // 置いた人間のうち、介入者を知る人（いなければ最初の人）から 150 m 離れて呼ぶ
    const live = hs.filter((x) => s.agents.includes(x));
    const near = live.find((x) => guessOf(x, a.id)) ?? live[0] ?? c;
    placeManual(s, near.x + M(150), near.y);
    for (let k = 0; k < 70 && !troubleOf(s, a); k++) stepBeat(e);
    if (live[0]) {
      const o = s.agents.includes(near) ? near : live[0];
      placeManual(s, o.x + M(150), o.y);
    }
    const t = troubleOf(s, a);
    console.log(`${label}：困りごと ${t ? `${t.label}${t.asked ? '（もう求めた）' : ''}` : 'なし'}`);
    const w0 = a.wealth;
    console.log(`  ${act({ kind: 'help' })}（塩貨 ${w0.toFixed(2)}→${a.wealth.toFixed(2)}）`);
    const x = s.players.acts!.at(-1)!;
    for (const id of x.direct) {
      const o = s.agents.find((q) => q.id === id)!;
      const g = guessOf(o, a.id);
      const f = g ? wForce(o.w, g) : null;
      if (o.species === 'human' || g) console.log(`    聞き手 #${o.id}（${o.species}）体力 ${o.energy.toFixed(0)}・働ける力 ${o.workCapacity.toFixed(1)}・推量 ${f ? `引力 ${f.pull.toFixed(2)}・斥力 ${f.push.toFixed(2)}` : 'なし'} → ${x.went?.includes(id) ? '向かった' : '向かわない'}`);
    }
    if (x.went?.length) follow(x.went, x, 12);
    if (x.went) console.log(`  向かった人 [${x.went}]・着いた人 [${x.arrived}]`);
  };
  if (mode === 'once') {
    // 応えの条件がそろうよう、人間に余りの塩貨を持たせる（強制した状態）
    for (const h of hs) h.wealth = 60;
  } else call('知り合う前');
  // 知り合う：輪の中で語る（語れる話がなければ、そばの鉱脈を1拍見てくる）
  const n = [...s.shiohakuNodes].sort((p, q) => dist(p, c) - dist(q, c))[0];
  placeManual(s, n.x + M(2), n.y);
  for (let k = 0; k < 8 && !a.knownMemories.vein; k++) stepBeat(e);
  let told = 0;
  for (let k = 0; k < 40; k++) {
    const h = hs.filter((x) => s.agents.includes(x));
    if (h.length === 0) break;
    placeManual(s, h[k % h.length].x + M(2), h[k % h.length].y);
    const topic = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).find((x) => tellable(s, a, x));
    if (topic && k % 4 === 0) {
      act({ kind: 'tell', topic });
      told += s.players.acts!.at(-1)!.direct.length;
    } else stepBeat(e);
  }
  console.log(`輪の中で40拍：語りを聞き取った人 延べ${told}、介入者への推量を持つ人間 ${hs.filter((h) => s.agents.includes(h) && guessOf(h, a.id)).length}人`);
  if (mode === 'rush') {
    // 前の困りごとで求めていれば、検査がその印を外して、次の困りごとの代わりにする（強制した状態。困りごとは何百拍も続く）
    if (a.mission?.askedHelp) a.mission.askedHelp = false;
    call('知り合った後');
    // 民どうし：置いた人間の1人に、民の課題と同じ入口で声を上げさせる
    const f = hs.filter((x) => s.agents.includes(x));
    const known = (x: WorldAgent): number => f.filter((o) => o !== x && guessOf(o, x.id)).length;
    const b = f.length > 0 ? f.reduce((p, q) => (known(q) > known(p) ? q : p)) : null;
    if (b) {
      b.x += M(100);
      const at = { x: b.x, y: b.y };
      b.mission ??= { kind: 'food_security', route: 'buy', target: 10, since: s.tick, progress: 0, urgency: 1, deadline: s.tick + 200 };
      const v = callForHelp(s, b, b.mission);
      console.log(`民 #${b.id} の声（強制）：聞き取った ${v.heard.length}人（人間 ${v.heard.filter((o) => o.species === 'human').length}）・この人への推量を持つ人間 ${known(b)}人・向かった [${v.went.map((o) => o.id)}]`);
      if (v.went.length) follow(v.went.map((o) => o.id), at, 12);
    }
  } else {
    let sum = 0;
    for (let k = 0; k < 6; k++) {
      const h = hs.find((x) => s.agents.includes(x));
      if (h) placeManual(s, h.x + M(5), h.y);
      const t = troubleOf(s, a);
      const w0 = a.wealth;
      console.log(`${k + 1}回目（困りごと ${t?.label ?? 'なし'}）：${act({ kind: 'help' })}`);
      sum += Math.max(0, a.wealth - w0);
    }
    console.log(`続けて6回頼んで、受け取った塩貨 ${sum.toFixed(2)}`);
  }
  console.log(`数えた分：${counts()}`);
}

if (mode === 'terrain') {
  // 民のうち、1 km の内に岩壁・段差のある人（種族ごとに最初の1人）のそばから歩く
  const walled = (o: WorldAgent): boolean => Array.from({ length: 16 }, (_, k) => (k / 16) * Math.PI * 2).filter((t) => walkTo(o.x, o.y, clampWorld(o.x + M(1000 * Math.cos(t)), 0.04), clampWorld(o.y + M(1000 * Math.sin(t)), 0.04)).hit).length >= 3;
  const from = s.agents.find((o) => o.species === (lenA === 'sea' ? 'abyssal' : 'highlander') && walled(o));
  console.log(from ? `#${from.id}（${from.species}）のそばから` : '1 km の内に岩壁・段差のある民がいないので、人の輪から');
  const a = insertPlayer(s, policyA as PlayerPolicy, from ?? crowd());
  setManual(s, a.id);
  const p0 = { x: a.x, y: a.y };
  let blocked = 0;
  let same = 0;
  const N = 16;
  for (let k = 0; k < N; k++) {
    placeManual(s, p0.x, p0.y);
    const ux = Math.cos((k / N) * Math.PI * 2);
    const uy = Math.sin((k / N) * Math.PI * 2);
    // 民の歩みと同じ判定を、同じ小刻み（5 m）でなぞる
    let q = { x: p0.x, y: p0.y };
    let hit = false;
    const e0 = a.energy;
    for (let i = 0; i < 200; i++) {
      const w = walkTo(q.x, q.y, clampWorld(q.x + M(5 * ux), 0.04), clampWorld(q.y + M(5 * uy), 0.04));
      hit ||= w.hit;
      q = { x: w.x, y: w.y };
      moveManual(s, 5 * ux, 5 * uy);
    }
    if (hit) blocked++;
    if (a.x === q.x && a.y === q.y) same++;
    console.log(`向き ${((k / N) * 360).toFixed(0)}°：${dist(a, p0).toFixed(0)}m 進んだ${hit ? '（遮られた）' : ''}・民の判定との差 ${dist(a, q).toFixed(3)}m・体力 ${e0.toFixed(2)}→${a.energy.toFixed(2)}`);
  }
  console.log(`16方向：遮られた ${blocked}・民の判定と同じ所に着いた ${same}`);
  placeManual(s, p0.x, p0.y);
  for (const m of [30, 59, 61, 1000]) {
    placeManual(s, p0.x, p0.y);
    const r = placeNearby(s, p0.x + M(m), p0.y);
    console.log(`地図で ${m}m 離れた所へ置く：${r ? `動いた ${dist(a, p0).toFixed(1)}m` : `断られた（動いた ${dist(a, p0).toFixed(1)}m）`}`);
  }
}

if (mode === 'voice') {
  insertPlayer(s, policyA as PlayerPolicy, crowd());
  for (let i = 0; i < len; i++) stepBeat(e);
  let native = 0;
  let other = 0;
  let able = 0;
  for (const a of s.agents) {
    if (a.player) continue;
    if (a.langSkill.some((v, l) => l !== langOf(a) && v > 0)) able++;
    if (voiceLang(a).lang === langOf(a)) native++;
    else other++;
  }
  console.log(`拍 ${s.tick}：民 ${native + other}人のうち、母語で話す ${native}・母語でない言葉で話す ${other}（よその言葉の習熟を持つ民 ${able}人）`);
}
