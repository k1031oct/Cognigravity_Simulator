/**
 * 体力を大きく減らした処理の記録（測定のみ。src の判断・値・乱数には触れない）。
 * 使い方：tsx scripts/geography/energyLedger.ts <シード> <日数> <書き出しの名前>
 * 拍の前後の体力の差を、既存の印で処理に分ける：
 *  - 襲撃：反逆者の襲撃（WorldProcesses。12 減る）。傷の時刻がこの拍で、傷の共通の入り口（sufferCombatAttrition）を通っていないもの
 *  - 砂絵（押し出された記憶）：RecordedMedia.onMemoryDisplaced。1枚 25。この拍に本人が刻んだ砂絵の記録の数で数える（1拍に何枚も描く）
 *  - 砂絵（稜線の共鳴）：BandStages.homeStage。体力 100 の時に1枚 25
 *  - 崩落：穴が崩れて埋まった（PlacePackets.wearPits。12 減る）。この拍に閉じ込められたもの
 *  - 救助：閉じ込められた人を外から掘った（CaveIns.rescueStep。1拍 0.8）。閉じ込め：中から掘った（CaveIns.escapeStep）
 *  - 脅威など：sufferCombatAttrition を通った傷
 *  - 飢え：sufferAttrition を通った消耗
 *  - 曝露：寒さ・霧・濁りが体を削った分（Exposure.processExposure）。本人の exposureStrain の増えで読む
 *  - 身体の上限への切り下げ：body.energyCap（NativeMetabolism）
 *  - ほか：上のどれでもない差（故郷での回復 0.18 を足し戻した残り）
 *
 * <名前>.jsonl の行：
 *  - death：亡くなった個体。生きていた間・最後の2日の、処理ごとの件数と量、最後に大きく減らした処理
 *  - day：1日ごとの人口、反抗者の数、処理ごとの件数と量（種ごと）、反抗者のまわり（襲撃の届く 0.06）の同族の数
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { WorldAgent } from '../../src/models/WorldAgent';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { turbidityAt } from '../../src/models/DecomposerLayer';
import { inNativeMetabolism, naturalFoodAtHand } from '../../src/engine/NativeMetabolism';
import { HOME_REST_ENERGY } from '../../src/models/AgentBehavior';

declare const process: { argv: string[] };
const [seedArg, daysArg, out] = process.argv.slice(2);
const DAY_BEATS = 240;
const ATTACK_REACH = 0.06; // 反逆者の襲撃の届く距離（WorldProcesses.rebelTarget の既存の値）

interface Hit { beat: number; from: string; d: number }
interface Rec { a: WorldAgent; born: number; hits: Hit[]; rebelBeats: number; beats: number; pre: number; x: number; y: number; strain: number; trapped: boolean; rescue: boolean }
const recs = new Map<number, Rec>();
const engine = newEngine(Number(seedArg));
const state = engine.getState();
/** 砂絵に描かれた記憶の話題（累計） */
const topics: Record<string, number> = {};
let today: Record<string, [number, number]> = {};
const write = (o: unknown): void => fs.appendFileSync(`${out}.jsonl`, `${JSON.stringify(o)}\n`);
fs.writeFileSync(`${out}.jsonl`, '');
const r2 = (v: number): number => Math.round(v * 100) / 100;

/* 傷・飢えの共通の入り口を通った分（元の処理をそのまま呼ぶ） */
const through = new Map<number, { combat: number; famine: number }>();
for (const [name, k] of [['sufferCombatAttrition', 'combat'], ['sufferAttrition', 'famine']] as const) {
  const original = WorldAgent.prototype[name];
  WorldAgent.prototype[name] = function (this: WorldAgent, amount: number): void {
    const e = this.energy;
    original.call(this, amount);
    let t = through.get(this.id);
    if (!t) through.set(this.id, (t = { combat: 0, famine: 0 }));
    t[k] += this.energy - e;
  };
}
function watch(a: WorldAgent): void {
  if (!recs.has(a.id) && a.species !== 'human') recs.set(a.id, { a, born: state.tick, hits: [], rebelBeats: 0, beats: 0, pre: a.energy, x: a.x, y: a.y, strain: a.exposureStrain, trapped: false, rescue: false });
}
const hit = (r: Rec, from: string, d: number): void => {
  r.hits.push({ beat: state.tick, from, d });
  const t = (today[`${r.a.species}|${from}`] ??= [0, 0]);
  t[0]++;
  t[1] += d;
};
/** 助ける穴のそばに着いているか（CaveIns.rescueStep が掘る条件と同じ） */
function atRescue(a: WorldAgent): boolean {
  const to = a.spatial.rescue;
  if (!to || a.spatial.trapped || to.until <= state.tick + 1 || a.energy < 17.5) return false;
  const p = state.space.places.find((q) => q.id === to.placeId);
  return !!p && Math.hypot(a.x - p.x, a.y - p.y) <= p.radius + 20 / state.scale.sizeM;
}
/** 拍の前（r.pre）からの差を処理に分ける */
function split(r: Rec): void {
  const { a } = r;
  const t = through.get(a.id) ?? { combat: 0, famine: 0 };
  through.delete(a.id);
  if (t.combat < 0) hit(r, '脅威など', t.combat);
  if (t.famine < 0) hit(r, '飢え', t.famine);
  const rest = naturalFoodAtHand(a) && inNativeMetabolism(a) ? Math.min(HOME_REST_ENERGY, Math.max(0, 100 - r.pre)) : 0;
  let left = a.energy - r.pre - t.combat - t.famine - rest;
  const strain = a.exposureStrain - r.strain;
  if (strain > 0) {
    hit(r, '曝露', -strain);
    left += strain;
  } else if (strain < 0 && left <= -0.05) {
    // 溜まって 0 に戻った拍：増えた分は残りから読む（4拍に1回で、1 を大きく超えない）
    const d = Math.max(-1.7, left);
    hit(r, '曝露', d);
    left -= d;
  }
  // 閉じ込められた人がまだいる時だけ掘る。掘ったかは量でも確かめる（0.8 に届かなければ掘っていない）
  if (r.rescue && left <= -0.75) {
    hit(r, '救助', -0.8);
    left += 0.8;
  }
  if (r.trapped) {
    // 掘り方で 0.1・0.6・1.6
    const d = [-1.6, -0.6, -0.1].find((v) => left <= v + 0.02) ?? 0;
    if (d < 0) hit(r, '閉じ込め', d);
    left -= d;
  } else if (a.spatial.trapped && a.lastWoundTick === state.tick && left <= -11.9) {
    hit(r, '崩落', -12);
    left += 12;
  }
  let drawn = 0;
  for (let i = state.infoRecords.length - 1; i >= 0 && state.infoRecords[i].createdTick === state.tick; i--)
    if (state.infoRecords[i].authorId === a.id && state.infoRecords[i].kind === 'SAND_MANDALA') {
      drawn++;
      const k = `${state.infoRecords[i].packet.topic}`;
      topics[k] = (topics[k] ?? 0) + 1;
    }
  // 稜線の共鳴は体力 100 で拍に入った時だけ。描いた記録が付くとは限らないので、量からも確かめる
  const ridge = r.pre >= 100 && a.species === 'highlander' && left < -24 && a.intent.includes('稜線');
  if (ridge) {
    hit(r, '砂絵（稜線の共鳴）', -25);
    left += 25;
    drawn = Math.min(drawn, Math.max(0, Math.round(-left / 25)));
  }
  for (let i = 0; i < drawn; i++) {
    hit(r, '砂絵（押し出された記憶）', -25);
    left += 25;
  }
  if (a.lastWoundTick === state.tick && t.combat === 0 && left < -0.5 && (r.trapped || !a.spatial.trapped || left <= -11)) {
    const d = Math.max(-12, left);
    hit(r, '襲撃', d);
    left -= d;
  }
  if (Math.abs(left) >= 0.5) hit(r, left < 0 && Math.abs(a.energy - a.body.energyCap) < 1e-6 ? '身体の上限への切り下げ' : `ほか（${Math.round(left)}）`, left);
}
const bySource = (hits: Hit[]): Record<string, [number, number]> => {
  const o: Record<string, [number, number]> = {};
  for (const h of hits) {
    const t = (o[h.from] ??= [0, 0]);
    t[0]++;
    t[1] = r2(t[1] + h.d);
  }
  return o;
};
const t0 = performance.now();
const counters = (): Record<string, number> => Object.fromEntries([...Object.entries(meterOf(state).causal), ...Object.entries(state.familyMeter.counts)].filter(([k]) => /反逆者の襲撃|砂絵/.test(k)));
for (const a of state.agents) watch(a);
const reach: Record<string, number[]> = {};
const murk: Record<string, number[]> = {};
for (let day = 1; day <= Number(daysArg); day++) {
  for (let b = 0; b < DAY_BEATS; b++) {
    // 拍の間（移動の時計）に受けた傷は、拍の前にまとめて控える
    for (const r of recs.values()) {
      const t = through.get(r.a.id);
      if (t && t.combat < 0) hit(r, '脅威など', t.combat);
      through.delete(r.a.id);
      r.pre = r.a.energy;
      r.strain = r.a.exposureStrain;
      r.x = r.a.x;
      r.y = r.a.y;
      r.trapped = r.a.spatial.trapped !== null;
      r.rescue = atRescue(r.a);
    }
    engine.step(1);
    const here = new Set<number>();
    for (const a of state.agents) {
      here.add(a.id);
      watch(a);
      const r = recs.get(a.id);
      if (!r) continue;
      split(r);
      r.beats++;
      if (a.isRebel) r.rebelBeats++;
    }
    for (const [id, r] of recs) {
      if (here.has(id)) continue;
      split(r);
      const last2 = r.hits.filter((h) => h.beat > state.tick - 2 * DAY_BEATS);
      const fell = r.hits.filter((h) => h.d < 0).pop();
      write({ k: 'death', beat: state.tick, id, sp: r.a.species, cause: deathInfoOf(state, r.a).cause, sat: r2(r.a.satiety), beats: r.beats, rebel: r.a.isRebel, rebelBeats: r.rebelBeats, life: bySource(r.hits), last2: bySource(last2), fell: fell ? { from: fell.from, ago: state.tick - fell.beat, d: r2(fell.d) } : null });
      recs.delete(id);
    }
    if (state.tick % 60 === 0) for (const a of state.agents) if (a.species !== 'human') (murk[a.species] ??= []).push(turbidityAt(state.ecosystem.decomposer, a.x, a.y));
    if (state.tick % 60 === 0)
      for (const a of state.agents) {
        if (!a.isRebel || a.species === 'human') continue;
        let n = 0;
        for (const o of state.agents) if (o !== a && o.species === a.species && Math.hypot(o.x - a.x, o.y - a.y) < ATTACK_REACH) n++;
        (reach[a.species] ??= []).push(n);
      }
    for (let k = 1; k < 360; k++) engine.step(1);
  }
  const rebels = { highlander: 0, abyssal: 0 };
  for (const a of state.agents) if (a.isRebel && a.species !== 'human') rebels[a.species]++;
  const mean = (o: Record<string, number[]>): Record<string, number> => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round((v.reduce((p, q) => p + q, 0) / v.length) * 1000) / 1000]));
  const near = Object.fromEntries(Object.entries(reach).map(([s, v]) => [s, r2(v.reduce((p, q) => p + q, 0) / v.length)]));
  write({ k: 'day', day, sec: Math.round((performance.now() - t0) / 1000), count: countOf(state), rebels, kinNearRebel: near, murk: mean(murk), topics: { ...topics }, exposure: { ...state.necessities.exposureDamage }, by: Object.fromEntries(Object.entries(today).map(([k, [n, d]]) => [k, [n, r2(d)]])), counters: counters(), info: Object.fromEntries(Object.entries(state.infoStats).filter(([, v]) => typeof v === 'number')), caves: { ...state.space.stats.caveIns, buried: state.space.stats.buried, collapses: state.space.stats.collapses }, fingerprint: fingerprint(state) });
  today = {};
  for (const k of Object.keys(murk)) delete murk[k];
  for (const s of Object.keys(reach)) delete reach[s];
}
