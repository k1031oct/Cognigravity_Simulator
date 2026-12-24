/**
 * 母語定着の入力量の測定（2026-12-20。設計判断項目8の戻り・判断1「子の時期だけ別の線・速さ」の候補を出すための測定のみ）。
 * src の振る舞いは変えない。判断・行動へ戻す配線はない（読むのは既存の欄 state.familyMeter の「育ち:」と、個体の upbringing・langSkill だけ）。
 *
 * 使い方: npx tsx scripts/emergence/tongueInputProbe.ts [実走のTick=3000] [強制の拍=2520（10.5 生活日）]
 *
 * A. 実走：シード1000、三機構すべて有効（runOne の all と同じ）、指定 Tick。人間の数・出生・「育ち:」の欄を数える
 * B. 強制状態の構造測定：シード1000の世界（5 Tick 進めた所）に、人間の大人と、その子（WorldAgent の constructor に両親を渡した
 *    出生と同じ作り方。母語未定着・upbringing あり）を置き、エンジンをそのまま進める。子ごとに本人の1生活日ごとの入力の数と習熟を記録する
 *    - F1：一家だけ（母・父・子1）
 *    - F2：人間の集まり（6組の夫婦と、それぞれの子1。半径約30mに置く）
 *    置き方・食料・年齢は強制（世界の歩みから生まれた状態ではない）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged, type SimulationWorldState } from '../../src/models/WorldState';
import { LANG_SHORT, PRACTICAL_UNDERSTANDING, spokenLang } from '../../src/models/LanguageTypes';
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

// ---- A. 実走 ----
const real = (() => {
  const engine = newEngine();
  const s = engine.getState();
  let maxHumans = humans(s);
  let utter0 = s.infoStats.utterances;
  let humanTicks = 0;
  for (let i = 0; i < realTicks; i++) {
    stepBeat(engine);
    const h = humans(s);
    if (h > maxHumans) maxHumans = h;
    humanTicks += h;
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

function forced(pairs: number, spreadM: number, label: string): { label: string; birthsDuring: number; kids: KidRow[]; meter: Record<string, number>; adultsAliveEnd: number; utterances: number; humanUtterHint: string } {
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
  const inputsOf = (a: WorldAgent): number => (a.upbringing ? a.upbringing.langInputs.reduce((x, y) => x + y, 0) : 0);
  for (let t = 0; t < forcedTicks; t++) {
    stepBeat(engine);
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
    meter,
    adultsAliveEnd: adults.filter((a) => aliveIds.has(a.id)).length,
    utterances: s.infoStats.utterances - utter0,
    humanUtterHint: `practical=${PRACTICAL_UNDERSTANDING}`,
  };
}

const f1 = forced(1, 0, 'F1 一家だけ（母・父・子1）');
const f2 = forced(6, 30, 'F2 人間の集まり（6組の夫婦と子6、半径約30m）');
process.stdout.write(JSON.stringify({ real, forced: [f1, f2] }, null, 1) + '\n');
