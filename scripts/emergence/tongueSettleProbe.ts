/**
 * 母語の定着（2026-12-20 判断1・案1：大人の線でいちばん高い言葉）と、習熟のない未定着の子の発話（判断2）の測定のみ。
 * 判断・行動へ戻す配線はない（読むのは state.familyMeter の「育ち:」・state.family・state.infoStats と、個体の upbringing・langSkill・age）。
 * 強制状態の置き方は scripts/emergence/tongueInputProbe.ts（15fa459 の候補レポートの F1・F2）と同じ（同じ乱数の種・同じ点・同じ年齢）。
 *
 * 使い方: npx tsx scripts/emergence/tongueSettleProbe.ts [実走のTick=3000] [強制の拍=2520（10.5 生活日）]
 *
 * A. 実走：シード1000、三機構すべて有効、指定 Tick。出生した子ごとに、大人の線・定着（道・言葉・年齢・直前と直後の理解）・亡くなった時を記録
 * B. 強制状態の構造測定：F1（一家だけ）・F2（6組の夫婦と子6、半径約30m）。子ごとに同じ記録と、本人の1生活日ごとの習熟
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged, type SimulationWorldState } from '../../src/models/WorldState';
import { LANG_SHORT, PRACTICAL_UNDERSTANDING, spokenLang, type LangId } from '../../src/models/LanguageTypes';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { FERTILE_START_RATIO } from '../../src/data/worldConstants';
import { lifeBeats } from '../../src/data/timeScale';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { addFood } from '../../src/models/EcosystemGrid';
import { personalDailyFoodNeed } from '../../src/engine/PopulationCarryingCapacity';
import { settleNewborn } from '../../src/engine/Family';
import { runBeats, stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; stdout: { write(s: string): void } };

const realTicks = Number(process.argv[2] ?? 3000);
const forcedTicks = Number(process.argv[3] ?? lifeBeats(420)); // 10.5 生活日
setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
setMeterCompare(true);

const newEngine = (): SimulationEngine => new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const upb = (s: SimulationWorldState): Record<string, number> =>
  Object.fromEntries(Object.entries(s.familyMeter.counts).filter(([k]) => k.startsWith('育ち:')));
const humans = (s: SimulationWorldState): number => s.agents.filter((a) => a.species === 'human').length;

interface Life {
  id: number;
  bornTick: number;
  maxAge: number;
  lineAge: number;
  atLine: { age: number; skills: string; top: string | null } | null;
  settled: { tick: number; age: number; days: number; lang: string; route: string; before: number; after: number } | null;
  zeroAtLine: boolean;
  diedAtAge: number | null;
  diedUnsettled: boolean;
}
const LANG_KIND = (l: LangId): string => (l === 0 ? '山の民の言葉' : l === 4 ? '海の民の言葉' : '人間の言葉');
function track(s: SimulationWorldState, lives: Map<number, { a: WorldAgent; r: Life }>, tick: number): void {
  const alive = new Set<number>();
  for (const a of s.agents) {
    if (!a.upbringing) continue;
    alive.add(a.id);
    let e = lives.get(a.id);
    if (!e) {
      e = { a, r: { id: a.id, bornTick: a.upbringing.bornTick, maxAge: a.maxAge, lineAge: Math.ceil(a.maxAge * FERTILE_START_RATIO), atLine: null, settled: null, zeroAtLine: false, diedAtAge: null, diedUnsettled: false } };
      lives.set(a.id, e);
    }
    const r = e.r;
    if (!r.atLine && a.age / Math.max(1, a.maxAge) >= FERTILE_START_RATIO) {
      const top = a.langSkill.some((v) => v > 0) ? a.langSkill.indexOf(Math.max(...a.langSkill)) : -1;
      r.atLine = { age: a.age, skills: a.langSkill.map((v) => v.toFixed(3)).join('/'), top: top < 0 ? null : LANG_SHORT[top as LangId] };
    }
    if (a.upbringing.tongueZeroAtLine) r.zeroAtLine = true;
    if (!r.settled && a.tongueSettled) {
      const u = a.upbringing;
      r.settled = { tick: u.tongueSettledTick, age: a.age, days: +(a.age / FOOD_DAY_TICKS).toFixed(3), lang: `${LANG_SHORT[a.tongue]}（${LANG_KIND(a.tongue)}）`, route: u.tongueSettleRoute, before: +u.tongueUnderstandingBefore.toFixed(4), after: u.tongueUnderstandingAfter };
    }
  }
  for (const e of lives.values()) {
    if (e.r.diedAtAge === null && !alive.has(e.r.id)) {
      e.r.diedAtAge = e.a.age;
      e.r.diedUnsettled = !e.r.settled;
    }
  }
  void tick;
}
// ---- A. 実走 ----
const real = (() => {
  const engine = newEngine();
  const s = engine.getState();
  let maxHumans = humans(s);
  let utter0 = s.infoStats.utterances;
  let humanTicks = 0;
  const lives = new Map<number, { a: WorldAgent; r: Life }>();
  for (let i = 0; i < realTicks; i++) {
    stepBeat(engine);
    const h = humans(s);
    if (h > maxHumans) maxHumans = h;
    humanTicks += h;
    track(s, lives, s.tick);
  }
  const utterances = s.infoStats.utterances - utter0;
  return {
    ticks: realTicks,
    humansEnd: humans(s),
    maxHumans,
    humanTicks,
    births: s.family.births,
    birthsPure: s.family.birthsPure,
    birthsHybrid: s.family.birthsHybrid,
    utterances,
    children: [...lives.values()].map((e) => e.r),
    upbringing: upb(s),
  };
})();

// ---- B. 強制状態の構造測定 ----
interface DayRow { day: number; inputs: number; byLang: string; maxSkill: number; skills: string; partner: boolean }
interface KidRow {
  id: number;
  maxAge: number;
  adultAge: number;
  learnRateNote: string;
  momTongue: string;
  dadTongue: string;
  diedAtAge: number | null;
  settled: boolean;
  settledAtAge: number | null;
  settledTongue: string | null;
  /** 大人の線（FERTILE_START_RATIO）・独り立ち（Family.independent）に達した最初のティックの状態 */
  atAdult: Snap | null;
  atIndependent: Snap | null;
  days: DayRow[];
}
interface Snap { age: number; ratio: string; skills: string; inputsByLang: string; spoken: string; settled: boolean }

function forced(pairs: number, spreadM: number, label: string): { label: string; birthsDuring: number; kids: KidRow[]; lives: Life[]; meter: Record<string, number>; adultsAliveEnd: number; utterances: number; humanUtterHint: string } {
  const engine = newEngine();
  const s = engine.getState();
  runBeats(engine, 5);
  const rng = new SeededRandom(4242 + pairs);
  const m = metersToNorm(s.scale, 1);
  const O = { x: 0.5, y: 0.47 };
  const meter0 = upb(s);
  const kids: { a: WorldAgent; row: KidRow; lastDay: number; lastInputs: number; lastByLang: number[] }[] = [];
  const births0 = s.family.births;
  const adults: WorldAgent[] = [];
  for (let p = 0; p < pairs; p++) {
    const ang = (p / Math.max(1, pairs)) * Math.PI * 2;
    const px = O.x + Math.cos(ang) * spreadM * m;
    const py = O.y + Math.sin(ang) * spreadM * m;
    const mk = (sex: 'female' | 'male', dx: number): WorldAgent => {
      const a = new WorldAgent(s.nextId++, 'human', px + dx * m, py, s, rng);
      a.sex = sex;
      a.age = Math.round(a.maxAge * 0.3);
      a.energy = 95;
      a.satiety = 90;
      a.homeX = a.x;
      a.homeY = a.y;
      addFood(a.larder, 'salted_fish', 3 * personalDailyFoodNeed(a));
      return a;
    };
    const mom = mk('female', 0);
    const dad = mk('male', 2);
    mom.partnerId = dad.id;
    dad.partnerId = mom.id;
    s.agents.push(mom, dad);
    agentsChanged(s);
    const kid = new WorldAgent(s.nextId++, 'human', mom.x, mom.y, s, rng, mom, dad);
    s.agents.push(kid);
    agentsChanged(s);
    settleNewborn(s, kid, mom, dad, false);
    kid.satiety = 60;
    adults.push(mom, dad);
    kids.push({
      a: kid,
      lastDay: 0,
      lastInputs: 0,
      lastByLang: [0, 0, 0, 0, 0],
      row: {
        id: kid.id,
        maxAge: kid.maxAge,
        adultAge: Math.ceil(kid.maxAge * FERTILE_START_RATIO),
        learnRateNote: `intellect=${kid.effectiveIntellect.toFixed(3)} w2=${kid.w[1].toFixed(3)} learnRate=${((0.5 + Math.min(1, kid.effectiveIntellect)) * (1 + Math.max(-0.5, Math.min(0.5, kid.w[1])))).toFixed(3)}`,
        momTongue: LANG_SHORT[mom.tongue],
        dadTongue: LANG_SHORT[dad.tongue],
        diedAtAge: null,
        settled: false,
        settledAtAge: null,
        settledTongue: null,
        atAdult: null,
        atIndependent: null,
        days: [],
      },
    });
  }
  const utter0 = s.infoStats.utterances;
  const lives = new Map<number, { a: WorldAgent; r: Life }>();
  const inputsOf = (a: WorldAgent): number => (a.upbringing ? a.upbringing.langInputs.reduce((x, y) => x + y, 0) : 0);
  for (let t = 0; t < forcedTicks; t++) {
    stepBeat(engine);
    track(s, lives, s.tick);
    const alive = new Set(s.agents.map((x) => x.id));
    for (const k of kids) {
      if (k.row.diedAtAge !== null) continue;
      const a = k.a;
      if (!alive.has(a.id)) {
        k.row.diedAtAge = a.age;
        continue;
      }
      if (a.tongueSettled && !k.row.settled) {
        k.row.settled = true;
        k.row.settledAtAge = a.age;
        k.row.settledTongue = LANG_SHORT[a.tongue];
      }
      const snap = (): Snap => ({
        age: a.age,
        ratio: (a.age / a.maxAge).toFixed(3),
        skills: a.langSkill.map((v) => v.toFixed(3)).join('/'),
        inputsByLang: (a.upbringing ? a.upbringing.langInputs : []).map((v, i) => `${LANG_SHORT[i as 0]}${v}`).join(' '),
        spoken: LANG_SHORT[spokenLang(a)],
        settled: a.tongueSettled,
      });
      if (!k.row.atAdult && a.age >= k.row.adultAge) k.row.atAdult = snap();
      if (!k.row.atIndependent && a.independent) k.row.atIndependent = snap();
      const d = Math.floor(a.age / FOOD_DAY_TICKS);
      if (d > k.lastDay) {
        const inp = inputsOf(a);
        const bl = a.upbringing ? [...a.upbringing.langInputs] : [0, 0, 0, 0, 0];
        k.row.days.push({
          day: d,
          inputs: inp - k.lastInputs,
          byLang: bl.map((v, i) => `${LANG_SHORT[i as 0]}${v - k.lastByLang[i]}`).join(' '),
          partner: a.partnerId !== null,
          maxSkill: Math.max(...a.langSkill),
          skills: a.langSkill.map((v) => v.toFixed(3)).join('/'),
        });
        k.lastInputs = inp;
        k.lastByLang = bl;
        k.lastDay = d;
      }
    }
  }
  const meter1 = upb(s);
  const meter: Record<string, number> = {};
  for (const [k, v] of Object.entries(meter1)) {
    const dv = v - (meter0[k] ?? 0);
    if (dv !== 0) meter[k] = dv;
  }
  const aliveIds = new Set(s.agents.map((x) => x.id));
  return {
    label,
    birthsDuring: s.family.births - births0 - pairs,
    kids: kids.map((k) => k.row),
    lives: [...lives.values()].map((e) => e.r),
    meter,
    adultsAliveEnd: adults.filter((a) => aliveIds.has(a.id)).length,
    utterances: s.infoStats.utterances - utter0,
    humanUtterHint: `practical=${PRACTICAL_UNDERSTANDING}`,
  };
}

const f1 = forced(1, 0, 'F1 一家だけ（母・父・子1）');
const f2 = forced(6, 30, 'F2 人間の集まり（6組の夫婦と子6、半径約30m）');
process.stdout.write(JSON.stringify({ real, forced: [f1, f2] }, null, 1) + '\n');
