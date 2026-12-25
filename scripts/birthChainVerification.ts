/**
 * 人間が生まれるまでの鎖を区間に分けて確かめる（**実走の事例ではない**。組を各区間の入口の状態に置く）
 *
 *  年齢（窓の重なり。異種）→ 形成（二人が伴侶になる）→ 拠点（子の領域に住処が整う）→ 懐胎（胎が始まり育つ）→ 出生
 *
 * 懐胎は 0.75 年（HUMAN_GESTATION_TICKS 拍）で、短い実行では人間は生まれない。年単位の実行はせず、区間ごとに入口を置いて
 * src の実際の処理を stepBeat で通し、出口の条件が満たされるかを見る。
 *  - 組は異種（山の民×海の民）と人間同士の2種類
 *  - 年齢の区間だけは、0歳どうしの二人に同じ拍数 N（両方が子を持てる年齢になる最小の生活日の倍数）を足した強制の入口を置く。
 *    変えるのは age だけ（機械的に確かめる）。二人が N 拍を生き延び、伴侶のまま拠点を持ってそばにいることは、ここでは確かめない。
 *    他の区間は年齢を寿命の30%に置く
 *  - どの区間でも：二人（と生まれた子）以外の個体は毎拍取り除き、脅威は消す（孤立させた組）
 *  - 前の区間の出口は次の区間の入口として強制する（強制した内容は出力に書く）
 *  - 止まった区間は、満たされなかった条件を名指しする。条件を1つ外した対照が、その条件の名で止まることも確かめる
 * 異種の形成は入口の時刻を2つ置く。区間の合否は「満ち始め」（潮が満ち始め、接触の蓄積が始まりうる時点）で見る。
 * 「干潮0時」は測って記録するだけで合否に数えない（2026-12-25 の注意の段から、故郷の組は通り、越境中の組は通らない）。
 * 区間が止まっている、または対照がその名で止まらなければ失敗にする。
 * 使い方: npx tsx scripts/birthChainVerification.ts
 */
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import type { SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { computeEnvClocks } from '../src/models/WorldState';
import { bodyTermsOf, tidePhaseOf } from '../src/models/BodyTerms';
import { SeededRandom } from '../src/utils/prng';
import { nearestInLevels } from '../src/models/Geography';
import { liveBondOf } from '../src/engine/MateBonds';
import { baseOf, moveIn } from '../src/engine/Family';
import { newDwelling } from '../src/engine/Exposure';
import { feltTide } from '../src/engine/space/Perception';
import { perceivesPerson } from '../src/engine/InterpreterSense';
import { canBond, gestationRate } from '../src/engine/PopulationCarryingCapacity';
import { meterOf } from '../src/engine/EmergenceMeter';
import { addFood, getSpeciesDefinition, preservedFoodTotal, rawFoodTotal } from '../src/models/EcosystemGrid';
import { FORCE_REFERENCE_SIDE_M } from '../src/models/AgentMotion';
import { AGE_LINES, HUMAN_BOND_THRESHOLD, HUMAN_GESTATION_TICKS, LIFESPAN_YEARS, SOCIAL_TIDE_TICKS } from '../src/data/worldConstants';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { PRESERVED_FOOD_ITEMS } from '../src/data/foodItems';
import { BEATS_PER_YEAR } from '../src/data/timeScale';
import { stepBeat } from './timescale/clock';

declare const process: { argv: string[]; exitCode?: number };

type Kind = '異種' | '人間同士';
const KINDS: readonly Kind[] = ['異種', '人間同士'];
/** 意識直後の異種の伴侶成立の閾値（src/models/AgentInteraction.ts の CROSS_BOND_THRESHOLD の写し。出力の表示だけに使う） */
const CROSS_THRESHOLD = 20;
const G = HUMAN_GESTATION_TICKS;
const SEEDS = [1000, 1148, 1296] as const;
/** 出生の個体を引く固定の乱数（世界のシードは 1000。新しい世界シードは地形の生成に数十秒かかる） */
const BIRTH_AGENT_SEEDS = [1000, 1148, 1296, 4242, 7] as const;
/** 人間同士の形成の対照の上限（外さなければ18拍で成立する） */
const HUMAN_CONTROL_BEATS = 60;
/** 位置を固定した対照の上限（固定すれば101拍で成立する） */
const HELD_CONTROL_BEATS = 120;
/** 形成の上限。意識直後の佇み（NascentBody の CONSCIOUS_LINGER 70拍）と、そばに居続けた場合に同意までかかる拍（約100）より長い */
const FORM_BEATS = 150;
const BASE_BEATS = 600;
const RATE_BEATS = 40;

interface Pair {
  engine: SimulationEngine;
  state: SimulationWorldState;
  /** 母（女性）・父（男性） */
  f: WorldAgent;
  m: WorldAgent;
  kind: Kind;
}

interface Entrance {
  seed: number;
  /** 二人の個体を引く乱数（省略時は世界のシード） */
  agentSeed?: number;
  /** 置く地形の段（子の領域は 0.34〜0.6） */
  level?: number;
  /** 異種：山の民を母にするか */
  highlanderMother?: boolean;
  /** 異種：海の民の周期の状態 */
  cycle?: 'home' | 'excursion' | 'stranded';
  /** 置く時刻：干潮の0時（省略時）か、潮の満ち始め（advanceToFlood） */
  tide?: '干潮0時' | '満ち始め';
}

/** 海の民が感じる今の潮の相（src の周期の判断と同じ読み方） */
const feltPhase = (state: SimulationWorldState): 'low_tide' | 'high_tide' => tidePhaseOf(bodyTermsOf({ species: 'abyssal' } as WorldAgent), feltTide(computeEnvClocks(state, false)));

/**
 * 満ち始め：海の民が感じる潮の相が、引き（low_tide）から満ち（high_tide）へ変わった最初の拍の終わり。
 * 拍の番号は決め打ちせず、人のいない世界を src の時計で進めて相の変わり目で止める（組は次の拍から動く）
 */
function advanceToFlood(engine: SimulationEngine): void {
  const s = engine.getState();
  s.agents = [] as typeof s.agents;
  s.agentGrid = null;
  let sawLow = false;
  for (let i = 0; i < SOCIAL_TIDE_TICKS * 2; i++) {
    stepBeat(engine);
    s.agents = [] as typeof s.agents;
    s.agentGrid = null;
    s.threats = [];
    if (feltPhase(s) === 'low_tide') sawLow = true;
    else if (sawLow) return;
  }
  throw new Error('潮の満ち始めが2周期のうちに見つかりません');
}

/** 二人だけの世界（同じ所に置く。年齢は寿命の30%、体力・食料値90、冷却0、胎なし、伴侶なし） */
function place(kind: Kind, e: Entrance): Pair {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), e.seed);
  if (e.tide === '満ち始め') advanceToFlood(engine);
  const state = engine.getState();
  const rng = new SeededRandom(e.agentSeed ?? e.seed);
  const level = e.level ?? 0.45;
  const p = nearestInLevels(0.5, 0.45, level - 0.01, level + 0.01);
  const hlMother = e.highlanderMother ?? true;
  const species = kind === '異種' ? (hlMother ? (['highlander', 'abyssal'] as const) : (['abyssal', 'highlander'] as const)) : (['human', 'human'] as const);
  const f = new WorldAgent(state.nextId++, species[0], p.x, p.y, state, rng);
  const m = new WorldAgent(state.nextId++, species[1], p.x, p.y, state, rng);
  f.sex = 'female';
  m.sex = 'male';
  for (const x of [f, m]) {
    x.x = p.x;
    x.y = p.y;
    x.age = x.maxAge * 0.3;
    x.energy = 90;
    x.satiety = 90;
    x.cooldown = 0;
    x.gestationTimer = 0;
  }
  m.x += 0.0005;
  if (kind === '異種') {
    // 前の段（意識を得る。NascentBody）の出口：山の民は意識直後で、海の民を意識の主として覚えている
    const hl = f.species === 'highlander' ? f : m;
    const ab = hl === f ? m : f;
    hl.genesis = 'conscious';
    hl.genesisTimer = 0;
    hl.awareOf = { kind: 'abyssal', id: ab.id };
    hl.awareX = ab.x;
    hl.awareY = ab.y;
    hl.awareSeen = state.tick;
    ab.cycleState = e.cycle ?? ab.cycleState;
    // 満ち始めに置く海の民は、今の潮の相を既に感じている（干潮0時の入口では未設定のまま＝最初の拍が必ず変わり目になる）
    if (e.tide === '満ち始め') ab.lastCyclePhase = feltPhase(state);
  }
  state.agents = [f, m] as typeof state.agents;
  state.agentGrid = null;
  state.threats = [];
  state.quests = [];
  return { engine, state, f, m, kind };
}

/**
 * 1拍進め、二人と生まれた子以外を取り除く（孤立させた組）。hold があれば拍の間の動作の Tick ごとにかけ直す
 * （拍の処理は拍の終わりに来るので、拍の前に位置を置き直すだけでは、その拍の間の歩みで離れる）
 */
function beat(w: Pair, hold?: () => void): void {
  if (hold) {
    const from = w.state.tick;
    while (w.state.tick === from) {
      hold();
      w.engine.step();
    }
  } else stepBeat(w.engine);
  const s = w.engine.getState();
  s.agents = s.agents.filter((a) => a === w.f || a === w.m || a.motherId === w.f.id) as typeof s.agents;
  s.agentGrid = null;
  s.threats = [];
}

const foodOf = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);
const metres = (w: Pair): number => Math.hypot(w.f.x - w.m.x, w.f.y - w.m.y) * w.state.scale.sizeM;

/** そば（src/engine/WorldProcesses.ts の near と AgentInteraction の蓄積の範囲と同じ式）。満たさない条件の名を返す */
function nearUnmet(w: Pair): string[] {
  const k = FORCE_REFERENCE_SIDE_M / w.state.scale.sizeM;
  const d = Math.hypot(w.f.x - w.m.x, w.f.y - w.m.y);
  const out: string[] = [];
  if (d >= 0.085 * k) out.push('距離');
  if (!perceivesPerson(w.state, w.f, w.m) || !perceivesPerson(w.state, w.m, w.f)) out.push('知覚');
  return out;
}

function formationUnmet(w: Pair): string[] {
  const { f, m } = w;
  const out = nearUnmet(w);
  if (f.sex === m.sex) out.push('性（同性）');
  if (f.cooldown > 0 || m.cooldown > 0) out.push('冷却');
  if (w.kind === '人間同士') {
    if (!canBond(f, m)) out.push('食料値（canBond）');
    if (!f.isFertile || !m.isFertile) out.push('年齢');
  } else {
    const hl = f.species === 'highlander' ? f : m;
    const ab = hl === f ? m : f;
    if (hl.genesis !== 'conscious') out.push('意識直後でない（佇みを終えて山を登った）');
    if (hl.awareOf?.kind === 'abyssal' && hl.awareOf.id !== ab.id) out.push('覚えた主でない');
  }
  return out;
}

function ageCooldownUnmet(w: Pair): string[] {
  const out: string[] = [];
  if (!w.f.isFertile || (w.kind === '異種' && !w.m.isFertile)) out.push('年齢');
  if (w.f.cooldown > 0) out.push('冷却');
  return out;
}

function materialBiomass(state: SimulationWorldState): number {
  return state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === 'materials' ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
}

function baseUnmet(w: Pair): string[] {
  const out = [...nearUnmet(w), ...ageCooldownUnmet(w)];
  if (w.f.energy < 30 && w.m.energy < 30) out.push('体力（二人とも30未満）');
  if (materialBiomass(w.state) <= 0) out.push('拠点の材');
  return out;
}

const sharedBase = (w: Pair): boolean => !!baseOf(w.f) && baseOf(w.f) === w.m.dwelling;

function gestationUnmet(w: Pair): string[] {
  const pregnant = w.f.gestationTimer > 0;
  const out = pregnant ? [] : [...nearUnmet(w), ...ageCooldownUnmet(w)];
  if (!pregnant && !baseOf(w.f) && !baseOf(w.m)) out.push('拠点なし');
  if (w.kind === '人間同士' && gestationRate(w.state, w.f, w.m) <= 0) {
    out.push(w.f.satiety < 60 ? '食料値（母60未満）' : '食料（子の糧の見込み：蓄え＋塩貨、または子の飢え）');
  }
  return out;
}

/** 拍ごとの満たされない条件を数え、半分を超える拍で満たされなかったものを名指しする */
class Unmet {
  private readonly n = new Map<string, number>();
  private beats = 0;
  add(list: string[]): void {
    this.beats++;
    for (const c of list) this.n.set(c, (this.n.get(c) ?? 0) + 1);
  }
  named(): string[] {
    return [...this.n].filter(([, v]) => v * 2 > this.beats).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  }
  text(): string {
    return [...this.n].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}/${this.beats}拍`).join('・') || 'なし';
  }
}

interface Result {
  ok: boolean;
  beats: number;
  unmet: Unmet;
  detail: string;
}

/** 対照などでかけ直す強制：each は拍の前、hold は動作の Tick ごと（位置） */
interface Force {
  each?: (w: Pair) => void;
  hold?: () => void;
}

const holdAt = (w: Pair): (() => void) => {
  const fx = w.f.x, fy = w.f.y, mx = w.m.x, my = w.m.y;
  return () => {
    w.f.x = fx;
    w.f.y = fy;
    w.m.x = mx;
    w.m.y = my;
  };
};
const holdApart = (w: Pair): Force => {
  w.m.x = w.f.x + 0.5;
  return { hold: holdAt(w) };
};

// ── 年齢（窓の重なり） ──
/** 0歳どうしの二人の窓の重なり（拍）。from は遅いほうの始まり、to は早いほうの終わり。N は両方が子を持てる年齢になる最小の生活日の倍数 */
function ageWindow(w: Pair): { from: number; to: number; N: number } {
  const both = [w.f, w.m];
  const from = Math.max(...both.map((a) => a.maxAge * AGE_LINES[a.species].fertileStart));
  const to = Math.min(...both.map((a) => a.maxAge * (a.sex === 'female' ? AGE_LINES[a.species].femaleFertileEnd : AGE_LINES[a.species].maleFertileEnd)));
  return { from, to, N: Math.ceil(from / FOOD_DAY_TICKS) * FOOD_DAY_TICKS };
}

/** 世界と乱数の中身（個体の age を除く） */
function withoutAge(w: Pair): string {
  return JSON.stringify([w.state, (w.engine as unknown as { rng: unknown }).rng], function (this: unknown, key: string, v: unknown) {
    if (key === 'age' && this instanceof WorldAgent) return undefined;
    return v instanceof Map || v instanceof Set ? [...v] : v;
  });
}

/** 二人の age を同じ値にし、変わったのが age だけであることを確かめる */
function setAges(w: Pair, age: number): void {
  const before = withoutAge(w);
  w.f.age = age;
  w.m.age = age;
  if (withoutAge(w) !== before) throw new Error('検証失敗: 年齢の入口で age 以外が変わっています');
}

/** 二人の isFertile が、age を替えたときにどうなるか（置いた age は元に戻す） */
function bothFertileAt(w: Pair, age: number): boolean {
  const saved = [w.f.age, w.m.age];
  w.f.age = w.m.age = age;
  const ok = w.f.isFertile && w.m.isFertile;
  [w.f.age, w.m.age] = saved;
  return ok;
}

// ── 形成 ──
function formation(w: Pair, force: Force = {}, beats = FORM_BEATS): Result {
  const unmet = new Unmet();
  let best = 0;
  let i = 0;
  // 異種：山の民が佇みを終えて山を登り切ると（genesis が conscious でなくなる）、この組の蓄積はもう起きないのでそこで打ち切る
  const climbed = (): boolean => w.kind === '異種' && (w.f.species === 'highlander' ? w.f : w.m).genesis !== 'conscious';
  for (; i < beats && !climbed() && !(w.f.partnerId === w.m.id && w.m.partnerId === w.f.id); i++) {
    force.each?.(w);
    beat(w, force.hold);
    unmet.add(formationUnmet(w));
    best = Math.max(best, Math.min(liveBondOf(w.state, w.f, w.m.id), liveBondOf(w.state, w.m, w.f.id)));
  }
  const ok = w.f.partnerId === w.m.id && w.m.partnerId === w.f.id;
  const thr = w.kind === '異種' ? CROSS_THRESHOLD : HUMAN_BOND_THRESHOLD;
  return { ok, beats: i, unmet, detail: ok ? `${i}拍で相互の同意` : `${i}拍で不成立。双方の蓄積の最大 ${best.toFixed(2)}／閾値 ${thr}、終了時の距離 ${metres(w).toFixed(0)}m` };
}

// ── 拠点 ──
/** 前の区間（形成）の出口：同意で書かれる内容（partnerId と、戻る場所・伴侶の居場所の覚え） */
function forcePartnered(w: Pair): void {
  const { f, m, state } = w;
  f.partnerId = m.id;
  m.partnerId = f.id;
  for (const [x, o] of [[f, m], [m, f]] as const) {
    x.bondX = x.x;
    x.bondY = x.y;
    x.bondSet = true;
    x.mateX = o.x;
    x.mateY = o.y;
    x.mateSeen = state.tick;
    x.bondWith = [];
  }
}

function base(w: Pair, force: Force = {}, beats = BASE_BEATS): Result {
  const unmet = new Unmet();
  const built0 = w.state.family.basesBuilt;
  let i = 0;
  for (; i < beats && !sharedBase(w); i++) {
    force.each?.(w);
    beat(w, force.hold);
    unmet.add(baseUnmet(w));
  }
  const ok = sharedBase(w);
  const sites = w.state.baseBuild.sites;
  return {
    ok,
    beats: i,
    unmet,
    detail: ok
      ? `${i}拍で二人の拠点（${sites.length > 0 ? `往復して材を置く経路 置いた材 ${sites[0].placed.toFixed(1)}` : `その場で建てる経路 ${w.state.family.basesBuilt - built0}軒`}）`
      : `${i}拍で拠点なし（建築地 ${sites.length}・置いた材 ${sites[0]?.placed.toFixed(1) ?? '-'}・懐胎の延期 ${w.state.family.conceptionDeferred}）`,
  };
}

// ── 懐胎 ──
/** 前の区間（拠点）の出口：二人の拠点。人間同士はさらに、懐胎の区間の条件である食料（保存食 20・塩貨 50 を二人それぞれ）を置く */
function forceBase(w: Pair, food = true): void {
  forcePartnered(w);
  const d = newDwelling(w.state, w.f, w.f.x, w.f.y);
  moveIn(w.f, d);
  moveIn(w.m, d);
  if (w.kind === '人間同士') {
    for (const x of [w.f, w.m]) {
      for (const k of Object.keys(x.larder.food) as (keyof typeof x.larder.food)[]) x.larder.food[k] = 0;
      if (food) addFood(x.larder, PRESERVED_FOOD_ITEMS[0].id, 20);
      x.wealth = food ? 50 : 0;
    }
  }
}

/** timer の胎から RATE_BEATS 拍の育ちを測る。timer=0 は胎が始まってから測る */
function gestation(w: Pair, timer: number, force: Force = {}): Result {
  const unmet = new Unmet();
  w.f.gestationTimer = timer;
  let i = 0;
  if (timer <= 0) {
    for (; i < RATE_BEATS && w.f.gestationTimer <= 0; i++) {
      force.each?.(w);
      beat(w, force.hold);
      unmet.add(gestationUnmet(w));
    }
    if (w.f.gestationTimer <= 0) return { ok: false, beats: i, unmet, detail: `${i}拍で胎が始まらない` };
  }
  const g0 = w.f.gestationTimer;
  const food0 = foodOf(w.f) + foodOf(w.m);
  let minSatiety = w.f.satiety;
  let advanced = 0;
  for (let k = 0; k < RATE_BEATS; k++) {
    force.each?.(w);
    const before = w.f.gestationTimer;
    beat(w, force.hold);
    unmet.add(gestationUnmet(w));
    if (w.f.gestationTimer > before) advanced++;
    minSatiety = Math.min(minSatiety, w.f.satiety);
  }
  const rate = (w.f.gestationTimer - g0) / RATE_BEATS;
  const ok = rate > 0;
  const food = w.kind === '人間同士' ? `・母の食料値の最小 ${minSatiety.toFixed(0)}・二人の蓄えの減り ${(food0 - foodOf(w.f) - foodOf(w.m)).toFixed(2)}` : '';
  return {
    ok,
    beats: i + RATE_BEATS,
    unmet,
    detail: `胎 ${g0.toFixed(0)}→${w.f.gestationTimer.toFixed(1)}（${RATE_BEATS}拍中${advanced}拍で育つ、${rate.toFixed(2)}/拍${ok ? `、この速さが続けば満期まであと約${Math.ceil((G - w.f.gestationTimer) / rate)}拍` : ''}）${food}`,
  };
}

// ── 出生 ──
interface Birth extends Result {
  outcome: string;
}

function birth(w: Pair, timer: number, force: Force = {}): Birth {
  const unmet = new Unmet();
  w.f.gestationTimer = timer;
  const causal = (): Record<string, number> => meterOf(w.state).causal as Record<string, number>;
  let i = 0;
  let processed = false;
  let outcome = '';
  for (; i < 30 && !processed; i++) {
    force.each?.(w);
    beat(w, force.hold);
    const child = w.state.agents.find((a) => a.motherId === w.f.id);
    const hum = Object.keys(causal()).find((k) => k.startsWith('hum:お産:'));
    if (child || hum) {
      processed = w.f.gestationTimer === 0;
      outcome = hum ? hum.slice('hum:お産:'.length) : `混血が生まれた（母 ${w.f.species}）`;
    }
    if (!processed) {
      const list = w.f.partnerId === null ? ['伴侶なし'] : gestationUnmet(w);
      if (w.f.gestationTimer + 2 < G) list.push('満期未達');
      unmet.add(list);
    }
  }
  return { ok: processed, beats: i, unmet, outcome, detail: processed ? `${i}拍でお産の処理が通った：${outcome}` : `${i}拍でお産に至らない（胎 ${w.f.gestationTimer.toFixed(0)}／${G}）` };
}

export function runBirthChainVerification(): void {
  const lines: string[] = [];
  const failures: string[] = [];
  const log = (s: string): void => {
    lines.push(s);
    console.log(s);
  };

  /** 区間×組のまとめ。1例も通らなければ止まっている。recordOnly は測って記録するだけで、合否に数えない */
  const stage = (name: string, kind: Kind, forced: string, trials: { label: string; r: Result }[], recordOnly = false): void => {
    const okN = trials.filter((t) => t.r.ok).length;
    const stopped = trials.filter((t) => !t.r.ok);
    const names = [...new Set(stopped.flatMap((t) => t.r.unmet.named()))];
    const state = okN === 0 ? '止まっている' : '生きている';
    log(`[${state}${recordOnly ? '・記録のみ' : ''}] ${name}・${kind}：${okN}/${trials.length}例が出口に到達${stopped.length > 0 ? `。通らなかった例で満たされなかった条件：${names.join('・') || '名指しできる条件なし（蓄積・抽選）'}` : ''}`);
    log(`     入口で強制：${forced}`);
    for (const t of trials) log(`     - ${t.label}：${t.r.detail}${t.r.ok ? '' : `。条件（満たされなかった拍）：${t.r.unmet.text()}`}`);
    if (okN === 0 && !recordOnly) failures.push(`${name}・${kind}（${names.join('・')}）`);
  };

  /** 対照：条件を1つ外すと、その条件の名で止まる */
  const control = (label: string, r: Result, expected: string): void => {
    const named = r.unmet.named();
    const hit = !r.ok && named.some((n) => n.startsWith(expected));
    log(`  対照 ${hit ? '成立' : '【不成立】'}　${label} → ${r.ok ? '通った' : `止まっている（${named.join('・') || '名指しなし'}）`}（期待「${expected}」）`);
    if (!hit) failures.push(`対照 ${label}`);
  };

  log('# 出生の鎖の区間ごとの確認（強制した状態。実走の事例ではない。二人と生まれた子以外は毎拍取り除き、脅威は消す）');

  // 年齢はどの区間でも置いている（寿命の30%）。実走では年齢は拍ごとに1増え、創世の海・山の民は0から始まる
  const startText = (label: string, s: 'highlander' | 'abyssal' | 'human'): string => `${label} 寿命の${Math.round(AGE_LINES[s].fertileStart * 100)}%（約${+(LIFESPAN_YEARS[s] * AGE_LINES[s].fertileStart).toFixed(1)}年）`;
  log(`年齢の前提：形成から出生までの区間は組を寿命の30%に置く。子を持てる年齢の始まりは ${startText('山の民', 'highlander')}・${startText('海の民', 'abyssal')}・${startText('人間', 'human')}で、0歳からのこの待ちはそれらの区間に含めていない。異種の年齢は「年齢（窓の重なり）」の区間で、強制した入口として扱う`);

  // ── 年齢（窓の重なり） ──
  {
    const agePair = (seed: number, highlanderMother: boolean): Pair => {
      const w = place('異種', { seed, highlanderMother });
      forceBase(w);
      return w;
    };
    let notAdult = 0;
    let trialN = 0;
    const trials = SEEDS.flatMap((seed) => [true, false].map((highlanderMother) => {
      const w = agePair(seed, highlanderMother);
      const { from, to, N } = ageWindow(w);
      const ab = w.f.species === 'abyssal' ? w.f : w.m;
      const label = `seed ${seed}・母=${highlanderMother ? '山の民' : '海の民'}・N=${N}拍（${(N / BEATS_PER_YEAR).toFixed(2)}年）・窓の重なり ${((to - from) / BEATS_PER_YEAR).toFixed(2)}年`;
      if (from >= to) {
        const unmet = new Unmet();
        unmet.add(['年齢']);
        return { label, r: { ok: false, beats: 0, unmet, detail: '窓が重ならない' } };
      }
      if (!bothFertileAt(w, N) || bothFertileAt(w, N - FOOD_DAY_TICKS)) throw new Error(`検証失敗: N=${N} が両方が子を持てる年齢になる最小の生活日の倍数ではありません`);
      setAges(w, N);
      trialN++;
      if (!ab.isAdultAge) notAdult++;
      return { label: `${label}・海の民の成人の線の${ab.isAdultAge ? '後' : '前'}`, r: gestation(w, 0) };
    }));
    stage('年齢（窓の重なり）', '異種', `拠点の出口（partnerId と二人の拠点を直接置く）に、0歳どうし（創世0歳どうし）の二人の age へ同じ N を足した値を置く（age 以外の世界と乱数は置く前と一致）。この入口は「二人が0歳から N 拍（X年。N と年数は例ごと）を生き延びて、伴侶のままで、拠点を持ち、そばにいること」の代わり。それはここでは確かめていない`, trials);
    log(`     N の時点で海の民は成人の線の前（isAdultAge が偽）：${notAdult}/${trialN}例（成人の線は子を持てる年齢の始まりとは別）`);

    const early = agePair(SEEDS[0], true);
    const w0 = ageWindow(early);
    setAges(early, w0.N - FOOD_DAY_TICKS);
    log(`     対照の入口（seed ${SEEDS[0]}・母=山の民）：age=${w0.N - FOOD_DAY_TICKS}。窓の重なりの始まり ${w0.from.toFixed(1)}拍まで ${(w0.from - (w0.N - FOOD_DAY_TICKS)).toFixed(1)}拍`);
    control('異種・年齢・N より1生活日早い', gestation(early, 0), '年齢');
    const line = AGE_LINES.abyssal.fertileStart;
    try {
      const old = agePair(SEEDS[0], true);
      setAges(old, ageWindow(old).N);
      AGE_LINES.abyssal.fertileStart = AGE_LINES.abyssal.adult;
      control('異種・年齢・海の民の窓の始まりを成人の線にする', gestation(old, 0), '年齢');
    } finally {
      AGE_LINES.abyssal.fertileStart = line;
    }
  }

  // ── 形成 ──
  const crossEntrances: Entrance[] = SEEDS.flatMap((seed, i) => [
    { seed, level: 0.45, cycle: 'excursion' as const, highlanderMother: i % 2 === 0 },
    { seed, level: 0.66, cycle: 'home' as const, highlanderMother: i % 2 === 1 },
  ]);
  const crossForced = '同じ所（0.8m）に異性を置く。年齢・体力・食料値・冷却。山の民は意識直後（genesis=conscious、海の民を意識の主として覚えている）。partnerId・蓄積・接触の記憶は置かない';
  const crossTrials = (tide: NonNullable<Entrance['tide']>): { label: string; r: Result }[] =>
    crossEntrances.map((e) => {
      const w = place('異種', { ...e, tide });
      const at = w.state.tick;
      return { label: `seed ${e.seed}・段${e.level}・海の民 ${e.cycle}・母=${e.highlanderMother ? '山の民' : '海の民'}・${at}拍目の後に置く`, r: formation(w) };
    });
  stage('形成（入口：満ち始め）', '異種', `${crossForced}。時刻は潮の満ち始め（海の民が感じる潮の相が引きから満ちへ変わった最初の拍の終わり）で、海の民はその相を既に感じている`, crossTrials('満ち始め'));
  stage('形成（入口：干潮0時）', '異種', `${crossForced}。時刻は0拍（干潮）で、海の民はまだ潮の相を感じていない。故郷の組は注意の段（2026-12-25）から通るようになり、越境中の組は通らない（記録のみ）`, crossTrials('干潮0時'), true);
  stage('形成', '人間同士', '同じ所（0.8m）に異性を置く。年齢・体力・食料値・冷却。partnerId・蓄積・接触の記憶は置かない',
    SEEDS.map((seed) => ({ label: `seed ${seed}`, r: formation(place('人間同士', { seed })) })));

  // 異種の参考と対照：二人の位置を動作の Tick ごとに入口へ戻す（そばに居続けたら成立するか）。区間の合否には数えない
  {
    const held = (change: (w: Pair) => void = () => {}, each?: (w: Pair) => void, beats = HELD_CONTROL_BEATS): Result => {
      const w = place('異種', { seed: 1000 });
      change(w);
      return formation(w, { hold: holdAt(w), each }, beats);
    };
    const r = held(undefined, undefined, FORM_BEATS);
    log(`  参考（区間の結果に数えない）異種・二人の位置を固定する：${r.ok ? '成立' : '不成立'}（${r.detail}。条件（満たされなかった拍）：${r.unmet.text()}）`);
    control('異種・形成・位置を固定して同性にする', held((w) => { w.m.sex = 'female'; }), '性');
    control('異種・形成・位置を固定して冷却中にする', held(undefined, (w) => { w.f.cooldown = 1000; }), '冷却');
    const far = place('異種', { seed: 1000 });
    control('異種・形成・離して固定する', formation(far, holdApart(far)), '距離');
  }
  {
    const far = place('人間同士', { seed: 1148 });
    control('人間同士・形成・離して固定する', formation(far, holdApart(far), HUMAN_CONTROL_BEATS), '距離');
    const hungry = place('人間同士', { seed: 1148 });
    control('人間同士・形成・食料値を30にする', formation(hungry, { each: (x) => { x.f.satiety = 30; } }, HUMAN_CONTROL_BEATS), '食料値');
    const young = place('人間同士', { seed: 1148 });
    control('人間同士・形成・父を子どもにする', formation(young, { each: (x) => { x.m.age = 1; } }, HUMAN_CONTROL_BEATS), '年齢');
  }

  // ── 拠点 ──
  for (const kind of KINDS) {
    stage('拠点', kind, '形成の出口（partnerId を直接書く、戻る場所・伴侶の居場所の覚え）。同じ所・年齢・体力90・食料値90。拠点は置かない',
      SEEDS.map((seed) => {
        const w = place(kind, { seed });
        forcePartnered(w);
        return { label: `seed ${seed}`, r: base(w) };
      }));
  }
  {
    const noMat = place('異種', { seed: 1000 });
    forcePartnered(noMat);
    control('異種・拠点・生態系の材を毎拍0にする', base(noMat, { each: (x) => {
      for (const sp of x.state.ecosystem.species) if (getSpeciesDefinition(sp.speciesId).product === 'materials') sp.patches.fill(0);
    } }, 100), '拠点の材');
    const weak = place('人間同士', { seed: 1148 });
    forcePartnered(weak);
    control('人間同士・拠点・体力を毎拍10にする', base(weak, { each: (x) => { x.f.energy = 10; x.m.energy = 10; } }, 100), '体力');
    const far = place('人間同士', { seed: 1148 });
    forcePartnered(far);
    control('人間同士・拠点・離して固定する', base(far, holdApart(far), 100), '距離');
  }

  // ── 懐胎 ──
  const timers: [string, number][] = [['始まり（胎0から）', 0], ['中ほど', G * 0.5], ['満期直前', G - 200]];
  for (const kind of KINDS) {
    const trials = timers.map(([label, t]) => {
      const w = place(kind, { seed: 1000 });
      forceBase(w);
      return { label, r: gestation(w, t) };
    });
    stage('懐胎', kind, `拠点の出口（partnerId と二人の拠点を直接置く）。${kind === '人間同士' ? '食料（保存食 20・塩貨 50 を二人それぞれ）。' : ''}中ほど・満期直前は胎の値を直接書く`, trials);
    // 懐胎は、胎のどの時点でも育たなければ止まっている
    for (const t of trials) if (!t.r.ok) failures.push(`懐胎・${kind}・${t.label}で育たない`);
  }
  log(`     満期は ${G} 拍（${(G / FOOD_DAY_TICKS).toFixed(0)}生活日）。上の見込みは条件が続く場合の線形の外挿で、人間の母の食料値と蓄えが満期まで続くかは確かめていない`);
  {
    const make = (kind: Kind, food = true): Pair => {
      const w = place(kind, { seed: 1000 });
      forceBase(w, food);
      return w;
    };
    control('人間同士・懐胎・蓄えと塩貨を置かない', gestation(make('人間同士', false), 0), '食料（子の糧');
    control('人間同士・懐胎・母の食料値を30にする', gestation(make('人間同士'), 0, { each: (x) => { x.f.satiety = 30; } }), '食料値');
    control('人間同士・懐胎・胎の途中で母の食料値を30にする', gestation(make('人間同士'), G * 0.5, { each: (x) => { x.f.satiety = 30; } }), '食料値');
    control('異種・懐胎・母を冷却中にする', gestation(make('異種'), 0, { each: (x) => { x.f.cooldown = 1000; } }), '冷却');
    control('異種・懐胎・母を子を持てる年齢の後にする', gestation(make('異種'), 0, { each: (x) => { x.f.age = x.f.maxAge * 0.7; } }), '年齢');
    const far = make('異種');
    control('異種・懐胎・離して固定する', gestation(far, 0, holdApart(far)), '距離');
    const noBase = make('異種');
    control('異種・懐胎・拠点を外し二人の体力を10にする', gestation(noBase, 0, { each: (x) => { x.f.dwelling = null; x.m.dwelling = null; x.f.energy = 10; x.m.energy = 10; } }), '拠点');
  }

  // ── 出生 ──
  for (const kind of KINDS) {
    const trials = BIRTH_AGENT_SEEDS.map((agentSeed) => {
      const w = place(kind, { seed: 1000, agentSeed, highlanderMother: agentSeed % 2 === 0 });
      forceBase(w);
      return { label: `個体の乱数 ${agentSeed}`, r: birth(w, G - 5) };
    });
    stage('出生', kind, `懐胎の出口（partnerId・二人の拠点・胎 ${G - 5}＝満期の5拍手前を直接書く）。${kind === '人間同士' ? '食料（保存食 20・塩貨 50）。' : ''}`, trials);
    const tally = new Map<string, number>();
    for (const t of trials) if (t.r.ok) tally.set(t.r.outcome, (tally.get(t.r.outcome) ?? 0) + 1);
    log(`     お産の結果の内訳（処理が通るかとは別）：${[...tally].map(([k, v]) => `${k} ${v}`).join('・') || 'なし'}`);
  }
  {
    const make = (kind: Kind): Pair => {
      const w = place(kind, { seed: 1000 });
      forceBase(w);
      return w;
    };
    control('異種・出生・胎を満期の1000拍手前にする', birth(make('異種'), G - 1000), '満期未達');
    const alone = make('異種');
    control('異種・出生・伴侶の指し示しを外す', birth(alone, G - 5, { each: (x) => { x.f.partnerId = null; x.m.partnerId = null; } }), '伴侶なし');
    control('人間同士・出生・母の食料値を30にする', birth(make('人間同士'), G - 5, { each: (x) => { x.f.satiety = 30; } }), '食料値');
  }

  if (failures.length > 0) throw new Error(`検証失敗: 出生の鎖で止まっている区間・不成立の対照があります：${failures.join(' ／ ')}`);
  console.log('[OK] 出生の鎖：全区間が生きていて、対照は外した条件の名で止まる');
}

if (process.argv[1]?.endsWith('birthChainVerification.ts')) runBirthChainVerification();
