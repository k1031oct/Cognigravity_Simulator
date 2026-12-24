/**
 * 山の民・海の民の現れ方と死に方の記録（測定のみ。src の判断・値・乱数には触れない）。
 * 使い方：tsx scripts/geography/nativeLives.ts <シード> <日数> <書き出しの名前>
 * 前後の版のどちらでも動くよう、段の探し方の関数は使わない。集計は nativeLives.py。
 *
 * <名前>.jsonl の行：
 *  - appear：現れた個体（創世・再出現・原型・湧き・出生）
 *  - death：いなくなった個体。死因は既存の区分（IgnitionFunnel.deathInfoOf）
 *  - live：6時間ごとの、生きている個体の標本（death と同じ項目。比べるため）
 *  - trip：自分の食料帯（山＝稜線、海＝海の帯域）を離れてから戻る（または死ぬ）まで
 *  - budget：種・10日の窓・意図・食料帯の内外ごとの延べ拍と体力の増減
 *  - jumps：種・10日の窓ごとの、1拍で大きく動いた体力の量の件数
 *  - check：1日ごとの人口。10日ごとに指紋と既存のカウンタ
 */
// @ts-expect-error node の型は入れていない
import * as fs from 'node:fs';
import { countOf, fingerprint, newEngine } from '../timescale/lib';
import { WorldAgent } from '../../src/models/WorldAgent';
import { activeGeography, geoIndex, homeland } from '../../src/models/Geography';
import { distanceFrom, markWhere } from '../../src/models/geo/GeoGrid';
import { deathInfoOf, pairBookOf } from '../../src/engine/IgnitionFunnel';
import { inNativeMetabolism, naturalFoodAtHand } from '../../src/engine/NativeMetabolism';
import { originPathOf } from '../../src/engine/NativeOrigin';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { HOME_REST_ENERGY } from '../../src/models/AgentBehavior';

declare const process: { argv: string[] };
const [seedArg, daysArg, out] = process.argv.slice(2);
const seed = Number(seedArg);
const days = Number(daysArg);
const BEAT = 360;
const DAY_BEATS = 240;
/** 直前の様子を見る長さ（拍）：1日と2日 */
const RING = 2 * DAY_BEATS;
const NEAR_M = 150; // 既存の「人の行いが見える距離」deedSee
const TOUCH_M = 60; // 既存の「同じ場所にいる」AT_VENUE_M

const lines: string[] = [];
const write = (o: unknown): void => {
  lines.push(JSON.stringify(o));
  if (lines.length > 500) flush();
};
const flush = (): void => {
  if (lines.length) fs.appendFileSync(`${out}.jsonl`, `${lines.join('\n')}\n`);
  lines.length = 0;
};
fs.writeFileSync(`${out}.jsonl`, '');

/* 体力の傷の減りを、呼んだ処理ごとに数える（元の処理をそのまま呼ぶ） */
interface Loss { combat: number; famine: number }
const losses = new Map<number, Loss>();
const lossOf = (id: number): Loss => {
  let l = losses.get(id);
  if (!l) losses.set(id, (l = { combat: 0, famine: 0 }));
  return l;
};
const woundBy: Record<string, number> = {};
const combat0 = WorldAgent.prototype.sufferCombatAttrition;
WorldAgent.prototype.sufferCombatAttrition = function (this: WorldAgent, amount: number): void {
  const e = this.energy;
  combat0.call(this, amount);
  lossOf(this.id).combat += e - this.energy;
  const from = (new Error().stack ?? '').split('\n')[2]?.trim().split(' ')[1] ?? '?';
  const k = `${this.species}:${from}`;
  woundBy[k] = (woundBy[k] ?? 0) + (e - this.energy);
};
const famine0 = WorldAgent.prototype.sufferAttrition;
WorldAgent.prototype.sufferAttrition = function (this: WorldAgent, amount: number): void {
  const e = this.energy;
  famine0.call(this, amount);
  lossOf(this.id).famine += e - this.energy;
};

const engine = newEngine(seed);
const state = engine.getState();
const M = state.scale.sizeM;
const g = activeGeography();
const toFood = {
  highlander: distanceFrom(markWhere((i) => g.band[i] === 1 || g.band[i] === 2)),
  abyssal: distanceFrom(markWhere((i) => g.band[i] >= 5)),
};
const h = { ...homeland() };

const CH = ['food', 'ate', 'walk', 'combat', 'famine', 'rest', 'other', 'same', 'cross'] as const;
type Ch = (typeof CH)[number];
interface Life {
  a: WorldAgent;
  sp: 'highlander' | 'abyssal';
  path: string;
  born: number;
  n: number;
  ring: Record<Ch, Float32Array>;
  energies: Float32Array;
  lastFood: number;
  away: { start: number; e0: number; minE: number; maxM: number } | null;
  /** 直前の拍の終わり・次の拍の直前の体力、直前の食料値 */
  eEnd: number;
  ePre: number;
  sat: number;
  pre: Loss;
}
const lives = new Map<number, Life>();
const window10 = (beat: number): number => Math.floor(Math.max(0, beat - 1) / (10 * DAY_BEATS));
const jumps: Record<string, number> = {};
const budget = new Map<string, number[]>();

const sum = (l: Life, c: Ch, back: number): number => {
  let s = 0;
  for (let k = 1; k <= Math.min(back, l.n, RING); k++) s += l.ring[c][(l.n - k) % RING];
  return s;
};
const r2 = (v: number): number => Math.round(v * 100) / 100;
/** その時の様子（死んだ個体と生きている個体で同じ項目） */
function features(l: Life): Record<string, unknown> {
  const { a } = l;
  const d1 = Math.min(l.n, DAY_BEATS);
  const d2 = Math.min(l.n, RING);
  const t = (a as unknown as { motion?: { target?: { x: number; y: number } } | null }).motion?.target ?? null;
  const e1 = l.n > DAY_BEATS ? l.energies[(l.n - 1 - DAY_BEATS) % RING] : null;
  return {
    id: a.id, sp: l.sp, path: l.path, genesis: a.genesis, days: r2((state.tick - l.born) / DAY_BEATS), ageRatio: r2(a.age / Math.max(1, a.maxAge)),
    e: r2(a.energy), eDayAgo: e1 === null ? null : r2(e1), sat: r2(a.satiety), ether: r2(a.etherealness), noise: r2(a.noise),
    cycle: a.cycleState, returning: a.ridgeReturnStart >= 0 || a.homeward !== null, partner: a.partnerId !== null, rebel: a.isRebel, job: a.job,
    intent: a.intent, atFood: naturalFoodAtHand(a), foodDistM: Math.round(toFood[l.sp][geoIndex(a.x, a.y)]),
    targetDistM: t ? Math.round(Math.hypot(t.x - a.x, t.y - a.y) * M) : null, targetAtFood: t ? toFood[l.sp][geoIndex(t.x, t.y)] === 0 : null,
    hoursSinceFood: l.lastFood < 0 ? null : r2((state.tick - l.lastFood) / 10), n: l.n,
    food1: r2(sum(l, 'food', DAY_BEATS) / Math.max(1, d1)), food2: r2(sum(l, 'food', RING) / Math.max(1, d2)), ate1: sum(l, 'ate', DAY_BEATS), ate2: sum(l, 'ate', RING),
    walk2: r2(sum(l, 'walk', RING)), combat2: r2(sum(l, 'combat', RING)), famine2: r2(sum(l, 'famine', RING)), rest2: r2(sum(l, 'rest', RING)), other2: r2(sum(l, 'other', RING)),
    same1: r2(sum(l, 'same', DAY_BEATS) / Math.max(1, d1)), cross1: r2(sum(l, 'cross', DAY_BEATS) / Math.max(1, d1)),
    outside: a.x < h.x || a.y < h.y || a.x > h.x + 1 || a.y > h.y + 1,
  };
}
/** 今の近さ：同種・他種の数（60 m・150 m）と最も近い同種 */
function nearNow(a: WorldAgent): Record<string, number | null> {
  const c = { same60: 0, same150: 0, cross60: 0, cross150: 0 };
  let nearest = Infinity;
  for (const o of state.agents) {
    if (o === a) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y) * M;
    const k = o.species === a.species ? 'same' : 'cross';
    if (d <= TOUCH_M) c[`${k}60`]++;
    if (d <= NEAR_M) c[`${k}150`]++;
    if (k === 'same' && d < nearest) nearest = d;
  }
  return { ...c, nearestSameM: nearest === Infinity ? null : Math.round(nearest) };
}
/** 既存の接触の記録（影響圏の内にいた組の延べ拍）を個体ごとに足す */
function contactsById(): Map<number, { same: number; cross: number }> {
  const m = new Map<number, { same: number; cross: number }>();
  for (const [key, r] of pairBookOf(state).contacts) {
    if (key.startsWith('ign:')) continue;
    const [p, q] = r.cat.split('×');
    for (const id of key.split(':').map(Number)) {
      let v = m.get(id);
      if (!v) m.set(id, (v = { same: 0, cross: 0 }));
      v[p === q ? 'same' : 'cross'] += r.total;
    }
  }
  return m;
}

const add = (a: WorldAgent, path: string): Life => {
  const sp = a.species as Life['sp'];
  const ring = Object.fromEntries(CH.map((c) => [c, new Float32Array(RING)])) as Life['ring'];
  const l: Life = { a, sp, path, born: state.tick, n: 0, ring, energies: new Float32Array(RING), lastFood: naturalFoodAtHand(a) ? state.tick : -1, away: null, eEnd: a.energy, ePre: a.energy, sat: a.satiety, pre: { combat: 0, famine: 0 } };
  if (!naturalFoodAtHand(a)) l.away = { start: state.tick, e0: a.energy, minE: a.energy, maxM: 0 };
  lives.set(a.id, l);
  write({ k: 'appear', beat: state.tick, id: a.id, sp, path, genesis: a.genesis, atFood: naturalFoodAtHand(a), e: r2(a.energy), foodDistM: Math.round(toFood[sp][geoIndex(a.x, a.y)]) });
  return l;
};
for (const a of state.agents) add(a, '創世');

const endTrip = (l: Life, end: string): void => {
  if (!l.away) return;
  write({ k: 'trip', sp: l.sp, id: l.a.id, start: l.away.start, beats: state.tick - l.away.start, end, e0: r2(l.away.e0), minE: r2(l.away.minE), maxM: Math.round(l.away.maxM), climbed: l.a.genesis === 'climbed' });
  l.away = null;
};

/** 拍の処理が終わった直後 */
function afterBeat(): void {
  const here = new Set<number>();
  const w = window10(state.tick);
  // 近さ（150 m）
  const near = new Map<number, [number, number]>();
  const list = state.agents;
  const r = NEAR_M / M;
  for (const a of list) near.set(a.id, [0, 0]);
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const p = list[i];
      const q = list[j];
      const dx = p.x - q.x;
      const dy = p.y - q.y;
      if (dx > r || dx < -r || dy > r || dy < -r || dx * dx + dy * dy > r * r) continue;
      const k = p.species === q.species ? 0 : 1;
      near.get(p.id)![k]++;
      near.get(q.id)![k]++;
    }
  for (const a of list) {
    here.add(a.id);
    let l = lives.get(a.id);
    if (!l) {
      if (a.species === 'human') continue;
      l = add(a, originPathOf(state, a) ?? (a.motherId >= 0 || a.fatherId >= 0 ? '出生' : '湧き'));
      continue;
    }
    step(l, near.get(a.id)!, w);
  }
  let contacts: ReturnType<typeof contactsById> | null = null;
  for (const [id, l] of lives) {
    if (here.has(id)) continue;
    // 亡くなった個体の最後の拍（近さは残った人との間で数える）
    const c = nearNow(l.a);
    step(l, [c.same150!, c.cross150!], w);
    contacts ??= contactsById();
    write({ k: 'death', beat: state.tick, cause: deathInfoOf(state, l.a).cause, threatWithin20: state.tick - l.a.lastThreatHitTick <= 20, ...features(l), ...c, contact: contacts.get(id) ?? { same: 0, cross: 0 } });
    endTrip(l, '死');
    lives.delete(id);
    losses.delete(id);
  }
  if (state.tick % 60 === 0) {
    contacts = contactsById();
    for (const [id, l] of lives) write({ k: 'live', beat: state.tick, ...features(l), ...nearNow(l.a), contact: contacts.get(id) ?? { same: 0, cross: 0 } });
  }
}
function step(l: Life, near: [number, number], w: number): void {
  const { a } = l;
  const food = naturalFoodAtHand(a);
  const loss = lossOf(a.id);
  const combat = loss.combat - l.pre.combat;
  const famine = loss.famine - l.pre.famine;
  l.pre = { ...loss };
  // 拍の間の歩き：前の拍の終わりから今の拍の直前までの減り（基本代謝 0.1／拍 と傷を除く。1拍分へ直す）
  const walk = Math.max(0, l.eEnd - l.ePre - moveCombat(l) - (0.1 * (BEAT - 1)) / BEAT) * (BEAT / (BEAT - 1));
  const rest = food && inNativeMetabolism(a) ? Math.min(HOME_REST_ENERGY, Math.max(0, 100 - l.ePre)) : 0;
  const change = a.energy - l.eEnd;
  const k = l.n % RING;
  const v: Record<Ch, number> = { food: food ? 1 : 0, ate: a.satiety > l.sat ? 1 : 0, walk, combat, famine, rest, other: change + 0.1 + walk + combat + famine - rest, same: near[0], cross: near[1] };
  for (const c of CH) l.ring[c][k] = v[c];
  l.energies[k] = a.energy;
  l.n++;
  if (food) l.lastFood = state.tick;
  if (food) endTrip(l, '戻った');
  else {
    l.away ??= { start: state.tick, e0: a.energy, minE: a.energy, maxM: 0 };
    l.away.minE = Math.min(l.away.minE, a.energy);
    l.away.maxM = Math.max(l.away.maxM, toFood[l.sp][geoIndex(a.x, a.y)]);
  }
  const key = [l.sp, w, inNativeMetabolism(a) ? '代謝あり' : '形成中', a.intent.replace(/[0-9]+/g, '#'), food ? 1 : 0].join('|');
  let b = budget.get(key);
  if (!b) budget.set(key, (b = [0, 0, 0, 0, 0, 0, 0, 0]));
  [1, change, walk, combat, famine, rest, v.other, v.ate].forEach((x, i) => (b![i] += x));
  // 1拍に一度に動いた大きな増減（砂絵 25、反逆者の襲撃 12、採取 4 など、処理ごとに決まった量）を量ごとに数える
  if (Math.abs(v.other) >= 0.75) {
    const j = `${l.sp}|${w}|${Math.round(v.other)}`;
    jumps[j] = (jumps[j] ?? 0) + 1;
  }
  l.sat = a.satiety;
  l.eEnd = a.energy;
}
/** 拍の間（拍の処理の外）に受けた傷：拍の直前に控えた分 */
const midCombat = new Map<number, number>();
const beatCombat = new Map<number, number>();
const moveCombat = (l: Life): number => midCombat.get(l.a.id) ?? 0;

const t0 = performance.now();
for (let day = 1; day <= days; day++) {
  for (let t = 0; t < DAY_BEATS; t++) {
    // 次の Tick が拍：直前の体力と、拍の間に受けた傷を控える
    for (const l of lives.values()) {
      l.ePre = l.a.energy;
      midCombat.set(l.a.id, lossOf(l.a.id).combat - (beatCombat.get(l.a.id) ?? 0));
    }
    const beat = state.tick;
    engine.step(1);
    if (state.tick !== beat + 1) throw new Error('拍の番がずれた');
    afterBeat();
    for (const l of lives.values()) beatCombat.set(l.a.id, lossOf(l.a.id).combat);
    for (let k = 1; k < BEAT; k++) engine.step(1);
  }
  const big = day % 10 === 0 || day === days || day === 1 || day === 30;
  write({ k: 'check', day, sec: Math.round((performance.now() - t0) / 1000), count: countOf(state), deaths: { ...state.threatEncounters.deaths }, rebirthCredit: { ...state.rebirthCredit }, ...(big ? { fingerprint: fingerprint(state), causal: meterOf(state).causal, woundBy } : {}) });
  flush();
}
for (const l of lives.values()) endTrip(l, '窓の終わり');
for (const [key, b] of budget) write({ k: 'budget', key, b: b.map(r2) });
write({ k: 'jumps', jumps });
flush();
