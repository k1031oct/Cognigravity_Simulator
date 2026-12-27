/**
 * 2026-12-27 の版：../2026-12-26-murk-deaths/murkTrace.ts に「吐けなかった拍の内訳」（その拍の意図・待ちの長さ・場所の数・同じ越境のうちに別の区画で吐けたか）を足したもの。ほかは同じ。
 * 海の民の「濁り」（agent.noise）の増減を、出どころ別・個体別に追う（測定のみ。src は変えない。相対 import だけ）。
 * 濁りは98以上で亡くなる（FateAndMortalityProcessor）。組み立て・拍の進め方・死因・最後のハッシュは ../2026-12-26-hunger-band5/foodTrace.ts と同じ。
 *
 * 既定は速い方式：1拍ごとの濁りの差を、同期 +0.14・吐き出し −8・反逆者の襲撃 +6 の組み合わせに分ける（どれにも合わなければ「不明」の桶へ。
 * 結果の「出どころ別」で不明が0なら、分け方は一意）。この方式では、区分・帯は拍の後の標本で見る。
 * 環境変数 MURK_STACK=on か all で、下のアクセサの方式（書き込みの呼び出し元を直接読む。2倍遅い）になる。
 *
 * 注意：アクセサへの置き換えで個体のオブジェクトが V8 の辞書モードになり、実行は素の約2倍遅い（結果は同じ）。
 * 出どころの取り方：海の民の noise を、値をクロージャに持つアクセサ（列挙可・再定義可）に置き換え、書き込みの差分を
 * 呼び出し元の関数名@ファイル名（new Error().stack）の桶へ足す。値は変えないので振る舞いは変わらない（ハッシュで確かめる）。
 * 差分が 0.14 の書き込みは stack を省いて processGreatCrystal とする（環境変数 MURK_STACK=all で常に stack を取り、この近道を確かめる）。
 * 個体を初めて見た拍の中の変化（生まれた拍）は桶に入らない（初期値は初めて見た時の値）。
 *
 * 数え方：拍の数（beats*）は stepBeat の後の1拍1回の標本。濁りの増分（gain*）と同期の区分は、書き込みが起きたその時の
 * 本人の位置・状態（葬送は足す前の濁り>94）で分ける。
 * 区分：RP=反抗+伴侶、R=反抗、P=伴侶、NH=ふつう(home)、NE=ふつう(excursion|stranded)
 *
 * 使い方: npx tsx reports/2026-12-26-murk-deaths/murkTrace.ts <シード> <拍数> <出力の接頭辞> [none|meal|shed|room|feed]
 *   meal＝反実仮想：拍の後、食料値30未満の海の民の食料値を70にする（往復も飢えも要らない世界で、濁りの死が起きるかを見る）
 *   shed＝反実仮想：拍の後、浅瀬（潮間帯）にいる濁り50以上の反抗者・伴侶持ちの濁りを8下げる（越境中の人だけの吐き出しと同じ量。結節は作らない）
 *   room＝反実仮想：結節の容量で吐き出せなかった拍に、吐き出せた時と同じく濁りを8下げる（結節は作らない）
 * 襲撃の濁りを除く反実仮想は、襲撃と死の判定が同じ拍の中で続くので外からはできない。使い捨ての作業コピーに nohit.diff を当てて none で走らせる
 *   feed＝反実仮想：拍の後、食料値70未満の海の民の食料値を80にする（食べに行く用がなく、大結晶へ通い続ける世界）
 * 出力: <接頭辞>_agents.jsonl（海の民1人1行。亡くなった順に追記、終わりに生きている人）、_agents_alive.jsonl（250拍ごとの生存者の途中経過。上書き）、
 *       _series.jsonl（25拍ごと）、_summary.txt（250拍ごと。追記）
 */
// @ts-ignore reports/ は型検査の対象外で @types/node もない
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
// @ts-ignore 同上
import { basename, dirname } from 'node:path';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { atGreatCrystal } from '../../src/engine/GreatCrystal';
import { crystalPlace } from '../../src/models/GreatCrystalTypes';
import { bandAt } from '../../src/models/Geography';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[]; env: Record<string, string | undefined> };
const seed = Number(process.argv[2] ?? 1598);
const BEATS = Number(process.argv[3] ?? 6500);
const OUT = process.argv[4] ?? `murk_${seed}`;
const MODE = process.argv[5] ?? 'none';
if (!['none', 'meal', 'shed', 'room', 'feed'].includes(MODE)) throw new Error(`mode は none・meal・shed・room・feed: ${MODE}`);
const ACCESSOR = process.env.MURK_STACK === 'on' || process.env.MURK_STACK === 'all';
const STACK_ALL = process.env.MURK_STACK === 'all';
const SYNC = 0.14;
const SYNC_SOURCE = 'processGreatCrystal@GreatCrystal.ts';
(Error as unknown as { stackTraceLimit: number }).stackTraceLimit = 2;

const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();

type Cls = 'RP' | 'R' | 'P' | 'NH' | 'NE';
const clsOf = (a: WorldAgent): Cls =>
  a.isRebel ? (a.partnerId !== null ? 'RP' : 'R') : a.partnerId !== null ? 'P' : a.cycleState === 'home' ? 'NH' : 'NE';
const distM = (a: WorldAgent): number => {
  const p = crystalPlace(st.greatCrystal);
  return st.scale.sizeM * Math.hypot(a.x - p.x, a.y - p.y);
};
/** 採食・帰還の往復中、または空腹 */
const onEatingTrip = (a: WorldAgent): boolean => Boolean(a.homeward || a.forage || a.satiety < 30);
const byClass = (): Record<Cls, number> => ({ RP: 0, R: 0, P: 0, NH: 0, NE: 0 });

interface Bucket { n: number; pos: number; neg: number }
const addTo = (book: Record<string, Bucket>, key: string, d: number): void => {
  const b = (book[key] ??= { n: 0, pos: 0, neg: 0 });
  b.n++;
  if (d > 0) b.pos += d;
  else b.neg += d;
};

const newCounters = () => ({
  beats: 0,
  beatsAtCrystal: 0,
  syncedBeats: 0,
  syncedByClass: byClass(),
  syncedFuneralByClass: byClass(),
  beatsByClass: byClass(),
  beatsBand5: 0,
  beatsBand6: 0,
  beatsBandOther: 0,
  beatsTidal: 0,
  beatsNoise50TidalByClass: byClass(),
  sheds: 0,
  shedRemoved: 0,
  gainBand5: 0,
  gainBand5AwayCrystal: 0,
  eatingBeats: 0,
  eatingGain: 0,
  eatingBeatsBand5: 0,
  eatingGainBand5: 0,
  crystalReceipts: 0,
  meals: 0,
  blocked: 0,
});
const newMilestones = () => ({
  firstNoise50: null as number | null,
  rebelTick: null as number | null,
  rebelNoise: null as number | null,
  firstPartnerTick: null as number | null,
  firstPartnerId: null as number | null,
  lastShedTick: null as number | null,
  firstNoise94: null as number | null,
  firstSyncTick: null as number | null,
});
interface Rec {
  a: WorldAgent;
  firstSeen: number;
  initialNoise: number;
  maxAge: number;
  c: ReturnType<typeof newCounters>;
  m: ReturnType<typeof newMilestones>;
  buckets: Record<string, Bucket>;
  seenHypotheses: Set<number>;
  flushed: boolean;
  prev: number;
  lastBlocked: number;
}
const recs = new Map<WorldAgent, Rec>();

/** 全体の累計 */
const total = { synced: byClass(), syncedFuneral: byClass(), sheds: 0, shedRemoved: 0, meals: 0, shortcutMismatch: 0 };
let blockedTotal = 0;
/** 吐けなかった拍の内訳（拍の後の意図で分ける） */
const blockedBy: Record<string, number> = {};
/** 続けて吐けなかった拍の長さの分布（区切り：1・2〜5・6〜20・21〜60・61以上） */
const waits: Record<string, number> = {};
const waitBeats: Record<string, number> = {};
const waitKey = (n: number): string => (n <= 1 ? '1' : n <= 5 ? '2-5' : n <= 20 ? '6-20' : n <= 60 ? '21-60' : '61+');
interface Trip { start: number; blockedPlaces: Set<number>; shed: number; shedElsewhere: number; blocked: number; path: number }
const trips = new Map<WorldAgent, Trip>();
const tripStats = { trips: 0, blockedTrips: 0, blockedThenShed: 0, blockedPlaces: 0, blockedPathM: 0, blockedLen: 0 };
const run = new Map<WorldAgent, number>();
const lastPos = new Map<WorldAgent, { x: number; y: number }>();
const endRun = (a: WorldAgent): void => {
  const n = run.get(a) ?? 0;
  if (n > 0) { waits[waitKey(n)] = (waits[waitKey(n)] ?? 0) + 1; waitBeats[waitKey(n)] = (waitBeats[waitKey(n)] ?? 0) + n; }
  run.delete(a);
};
const endTrip = (a: WorldAgent): void => {
  const t = trips.get(a);
  if (!t) return;
  trips.delete(a);
  tripStats.trips++;
  if (t.blocked === 0) return;
  tripStats.blockedTrips++;
  if (t.shedElsewhere > 0) tripStats.blockedThenShed++;
  tripStats.blockedPlaces += t.blockedPlaces.size;
  tripStats.blockedPathM += t.path;
  tripStats.blockedLen += st.tick - t.start;
};
/** 拍の後：越境中（反抗していない・伴侶のない）の一続きと、吐けなかった拍の続きを数える */
const tripBeat = (a: WorldAgent, blockedNow: boolean): void => {
  const out = !a.isRebel && a.partnerId === null && (a.cycleState === 'excursion' || a.cycleState === 'stranded');
  const p = lastPos.get(a);
  const step = p ? st.scale.sizeM * Math.hypot(a.x - p.x, a.y - p.y) : 0;
  lastPos.set(a, { x: a.x, y: a.y });
  if (out && !trips.has(a)) trips.set(a, { start: st.tick, blockedPlaces: new Set(), shed: 0, shedElsewhere: 0, blocked: 0, path: 0 });
  const t = trips.get(a);
  if (t) t.path += step;
  if (blockedNow) {
    run.set(a, (run.get(a) ?? 0) + 1);
    const k = a.intent.replace(/\d+/g, 'n');
    blockedBy[k] = (blockedBy[k] ?? 0) + 1;
    if (t) { t.blocked++; t.blockedPlaces.add(coarseIndex(a.x, a.y)); }
  } else endRun(a);
  if (t && recs.get(a)?.m.lastShedTick === st.tick) {
    t.shed++;
    if (t.blocked > 0) t.shedElsewhere++;
  }
  if (!out) endTrip(a);
};

const sources: Record<string, Bucket> = {};

/** setter の呼び出し元（captureStackTrace で setter より内側を除いた最初の行） */
const callerOf = (setter: (v: number) => void): string => {
  const holder: { stack?: string } = {};
  (Error as unknown as { captureStackTrace(o: object, f: unknown): void }).captureStackTrace(holder, setter);
  const line = (holder.stack ?? '').split('\n')[1] ?? '';
  const m = /^\s*at (?:(.*?) \()?(.*?):\d+:\d+\)?$/.exec(line);
  return m ? `${m[1] ?? 'anonymous'}@${basename(m[2])}` : `unknown(${line.trim()})`;
};

const onWrite = (r: Rec, old: number, value: number, setter: ((v: number) => void) | null, known?: string): void => {
  const a = r.a;
  const d = value - old;
  const is014 = Math.abs(d - SYNC) < 1e-9;
  let src: string;
  if (setter === null) src = known!;
  else if (is014 && !STACK_ALL) src = SYNC_SOURCE;
  else {
    src = callerOf(setter);
    if (is014 !== (src === SYNC_SOURCE)) total.shortcutMismatch++;
  }
  addTo(r.buckets, src, d);
  addTo(sources, src, d);
  if (value >= 50) r.m.firstNoise50 ??= st.tick;
  if (value > 94) r.m.firstNoise94 ??= st.tick;
  if (src === SYNC_SOURCE) {
    const k = clsOf(a);
    r.c.syncedBeats++;
    r.c.syncedByClass[k]++;
    total.synced[k]++;
    if (old > 94) {
      r.c.syncedFuneralByClass[k]++;
      total.syncedFuneral[k]++;
    }
    r.m.firstSyncTick ??= st.tick;
  }
  if (src.startsWith('shedAmber@')) {
    r.c.sheds++;
    r.c.shedRemoved -= d;
    total.sheds++;
    total.shedRemoved -= d;
    r.m.lastShedTick = st.tick;
  }
  if (d > 0) {
    const five = bandAt(a.x, a.y) === 5;
    if (five) {
      r.c.gainBand5 += d;
      if (!atGreatCrystal(st, a)) r.c.gainBand5AwayCrystal += d;
    }
    if (onEatingTrip(a)) {
      r.c.eatingGain += d;
      if (five) r.c.eatingGainBand5 += d;
    }
  }
};

/** 速い方式：前の拍からの差を、既知の書き込みの組み合わせに分ける */
const split = (r: Rec): void => {
  const v = r.a.noise;
  const old = r.prev;
  r.prev = v;
  if (v === old) return;
  const near = (n: number): boolean => Math.abs(v - old - n) < 1e-9;
  // 襲撃は上限100で切れる。襲撃は同期より前か後か分からないので、切れた時は残りを襲撃とする
  for (const hit of [0, 1, 2]) for (const shed of [0, 1]) for (const sync of [0, 1]) {
    if (!near(hit * 6 - shed * 8 + sync * SYNC)) continue;
    let at = old;
    const put = (d: number, src: string): void => {
      onWrite(r, at, at + d, null, src);
      at += d;
    };
    if (shed) put(-8, 'shedAmber@BandStages.ts');
    if (sync) put(SYNC, SYNC_SOURCE);
    for (let i = 0; i < hit; i++) put(6, 'processRebellionAndAttacks@WorldProcesses.ts');
    return;
  }
  // 襲撃（+6）が上限100で切れた、または記憶の断片（DecomposerEngine の +3）
  if (v === 100 && st.tick - r.a.lastWoundTick <= 1) return onWrite(r, old, v, null, '襲撃（上限100で切れた）');
  if (near(3) || near(3 + SYNC)) return onWrite(r, old, v, null, '断片 +3（同期を含むことがある）');
  onWrite(r, old, v, null, `不明:${(v - old).toFixed(3)}`);
};

const wrap = (): void => {
  for (const a of st.agents) {
    if (a.species !== 'abyssal' || recs.has(a)) continue;
    let value = a.noise;
    const r: Rec = {
      a, firstSeen: st.tick, initialNoise: value, maxAge: a.maxAge,
      c: newCounters(), m: newMilestones(), buckets: {},
      seenHypotheses: new Set(), flushed: false, prev: value, lastBlocked: a.shedBlockedTick,
    };
    if (value >= 50) r.m.firstNoise50 = st.tick;
    if (value > 94) r.m.firstNoise94 = st.tick;
    recs.set(a, r);
    if (!ACCESSOR) continue;
    const setter = (v: number): void => {
      const old = value;
      value = v;
      if (v !== old) onWrite(r, old, v, setter);
    };
    Object.defineProperty(a, 'noise', {
      enumerable: true,
      configurable: true,
      get: (): number => value,
      set: setter,
    });
  }
};

const sample = (r: Rec): void => {
  const a = r.a;
  const c = r.c;
  const k = clsOf(a);
  const band = bandAt(a.x, a.y);
  const tidal = a.getZone() === 'tidal';
  c.beats++;
  c.beatsByClass[k]++;
  if (atGreatCrystal(st, a)) c.beatsAtCrystal++;
  if (band === 5) c.beatsBand5++;
  else if (band === 6) c.beatsBand6++;
  else c.beatsBandOther++;
  if (tidal) {
    c.beatsTidal++;
    if (a.noise >= 50) c.beatsNoise50TidalByClass[k]++;
  }
  if (onEatingTrip(a)) {
    c.eatingBeats++;
    if (band === 5) c.eatingBeatsBand5++;
  }
  for (const h of a.learning?.hypotheses ?? []) {
    if (h.fromCrystal === true && !r.seenHypotheses.has(h.id)) {
      r.seenHypotheses.add(h.id);
      c.crystalReceipts++;
    }
  }
  if (a.isRebel && r.m.rebelTick === null) {
    r.m.rebelTick = st.tick;
    r.m.rebelNoise = a.noise;
  }
  if (a.partnerId !== null && r.m.firstPartnerTick === null) {
    r.m.firstPartnerTick = st.tick;
    r.m.firstPartnerId = a.partnerId;
  }
};

const agentLine = (r: Rec, cause: string | null): string => {
  const a = r.a;
  const sum = Object.values(r.buckets).reduce((s, b) => s + b.pos + b.neg, 0);
  return JSON.stringify({
    id: a.id,
    maxAge: r.maxAge,
    firstSeen: r.firstSeen,
    initialNoise: r.initialNoise,
    deathTick: cause === null ? null : st.tick,
    cause,
    finalNoise: a.noise,
    residual: a.noise - r.initialNoise - sum,
    satiety: a.satiety,
    energy: a.energy,
    cycleState: a.cycleState,
    isRebel: a.isRebel,
    partnerId: a.partnerId,
    distM: distM(a),
    ...r.m,
    ...r.c,
    buckets: r.buckets,
  }) + '\n';
};

mkdirSync(dirname(OUT), { recursive: true });
const files = { agents: `${OUT}_agents.jsonl`, alive: `${OUT}_agents_alive.jsonl`, series: `${OUT}_series.jsonl`, summary: `${OUT}_summary.txt` };
for (const f of Object.values(files)) writeFileSync(f, '');
const say = (s: string): void => appendFileSync(files.summary, s + '\n');

const deaths: Record<string, number> = {};
const taken = (band: number): number =>
  st.ecosystem.species.reduce((t, sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === 'rawFood' && d.band === band ? t + (st.harvest.stats.personalTaken[sp.speciesId] ?? 0) : t;
  }, 0);
const maxResidual = (): number => {
  let m = 0;
  for (const r of recs.values()) {
    const sum = Object.values(r.buckets).reduce((s, b) => s + b.pos + b.neg, 0);
    m = Math.max(m, Math.abs(r.a.noise - r.initialNoise - sum));
  }
  return m;
};
const fullPlaces = (): number => {
  const n: Record<number, number> = {};
  for (const x of st.shiohakuNodes) n[coarseIndex(x.x, x.y)] = (n[coarseIndex(x.x, x.y)] ?? 0) + 1;
  return Object.values(n).filter((v) => v >= 30).length;
};
const row = (b: number): void => {
  const ab = st.agents.filter((a) => a.species === 'abyssal');
  say(
    `${b} 海の民 ${ab.length}・死 ${JSON.stringify(deaths)}・同期の延べ ${JSON.stringify(total.synced)}（うち葬送 ${JSON.stringify(total.syncedFuneral)}）・` +
      `吐き出し ${total.sheds}回（${total.shedRemoved.toFixed(1)}）・反抗 ${ab.filter((a) => a.isRebel).length}・濁り50以上 ${ab.filter((a) => a.noise >= 50).length}/80以上 ${ab.filter((a) => a.noise >= 80).length}/94超 ${ab.filter((a) => a.noise > 94).length}・` +
      `採った量 帯5 ${taken(5).toFixed(0)}/帯6 ${taken(6).toFixed(0)}${MODE !== 'none' ? `・反実仮想の介入 ${total.meals}回` : ''}・容量で吐けなかった延べ ${blockedTotal}・結節 ${st.shiohakuNodes.length}（満ちた区画 ${fullPlaces()}）・残差の最大 ${maxResidual().toExponential(1)}`,
  );
};

say(`シード ${seed}・拍数 ${BEATS}・モード ${MODE}${STACK_ALL ? '・stack 常時' : ''}`);
wrap();
row(0);
for (let b = 1; b <= BEATS; b++) {
  const before = st.agents.filter((a) => a.species === 'abyssal');
  stepBeat(e);
  const now = new Set(st.agents);
  if (!ACCESSOR) for (const a of before) split(recs.get(a)!);
  for (const a of before) if (!now.has(a)) {
    const c = deathInfoOf(st, a).cause;
    deaths[c] = (deaths[c] ?? 0) + 1;
    const r = recs.get(a);
    if (r && !r.flushed) {
      appendFileSync(files.agents, agentLine(r, c));
      r.flushed = true;
    }
    endRun(a);
    endTrip(a);
  }
  wrap();
  for (const a of st.agents) {
    const r = recs.get(a);
    if (r) sample(r);
  }
  if (b % 25 === 0) {
    let out = '';
    for (const a of st.agents) {
      if (a.species !== 'abyssal') continue;
      out += JSON.stringify({ tick: st.tick, id: a.id, noise: Math.round(a.noise * 10) / 10, distM: Math.round(distM(a)), satiety: Math.round(a.satiety), cls: clsOf(a), band: bandAt(a.x, a.y) }) + '\n';
    }
    appendFileSync(files.series, out);
  }
  if (MODE === 'meal') {
    for (const a of st.agents) {
      if (a.species !== 'abyssal' || a.satiety >= 30) continue;
      a.satiety = 70;
      total.meals++;
      const r = recs.get(a);
      if (r) r.c.meals++;
    }
  }
  for (const a of st.agents) {
    const r = recs.get(a);
    if (!r) continue;
    tripBeat(a, a.shedBlockedTick !== r.lastBlocked);
    if (a.shedBlockedTick === r.lastBlocked) continue;
    r.lastBlocked = a.shedBlockedTick;
    r.c.blocked++;
    blockedTotal++;
    if (MODE === 'room' && a.noise >= 50) {
      const old = a.noise;
      a.noise -= 8;
      r.prev = a.noise;
      onWrite(r, old, a.noise, null, '反実仮想の吐き出し');
      total.meals++;
    }
  }
  if (MODE === 'feed') for (const a of st.agents) if (a.species === 'abyssal' && a.satiety < 70) {
    a.satiety = 80;
    total.meals++;
  }
  if (MODE === 'shed') {
    for (const a of st.agents) {
      if (a.species !== 'abyssal' || a.noise < 50 || a.noise > 94 || a.getZone() !== 'tidal' || !(a.isRebel || a.partnerId !== null)) continue;
      const r = recs.get(a)!;
      const old = a.noise;
      a.noise -= 8;
      if (!ACCESSOR) {
        r.prev = a.noise;
        onWrite(r, old, a.noise, null, '反実仮想の吐き出し');
      }
      total.meals++;
    }
  }
  if (b % 250 === 0) {
    row(b);
    say(`  吐けなかった拍の意図別 ${JSON.stringify(blockedBy)}・続きの回数 ${JSON.stringify(waits)}・続きの延べ拍 ${JSON.stringify(waitBeats)}・越境 ${JSON.stringify(tripStats)}`);
    writeFileSync(files.alive, [...recs.values()].filter((r) => !r.flushed).map((r) => agentLine(r, null)).join(''));
  }
}
if (BEATS % 250 !== 0) row(BEATS);
for (const r of recs.values()) if (!r.flushed) appendFileSync(files.agents, agentLine(r, null));
say(`出どころ別 ${JSON.stringify(sources)}`);
say(`0.14 の近道の食い違い ${total.shortcutMismatch}（MURK_STACK=all の時だけ意味を持つ）`);
let h = 2166136261;
for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
say(`状態のハッシュ ${(h >>> 0).toString(16)}（拍 ${st.tick}）`);
console.log(`状態のハッシュ ${(h >>> 0).toString(16)}（拍 ${st.tick}）`);
