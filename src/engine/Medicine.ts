/**
 * 医療（docs/medicine-system-spec-2026-12-10.md）
 *
 * 医療は「医療レベル」のような社会の値にしない。治療の知識と実践は個人が持ち、成否は確率で振らず、
 * 治療者の治す技能の習熟（Skills）と患者の重症度だけで決まる（習熟 ≧ 重症度 なら回復する）。
 * 新しい身体の値は作らない。既存の5つ（食料値・滋養・体力・塩化・霧化）から健康度と重症度を導くだけ。
 *
 * - 習熟：職に就いて働くほど（年齢による働ける力で重み付け）、治療するたび・教わるたびに溜まり、転職しても残る（Skills）。
 *   治す技能が身についた人は、ほかの職に就いていても頼られれば治す。治療のたびに患者が手間賃を払う
 * - 治療の単位：傷の手当て・塩剥ぎ・薬の調合と投与・霧からの救助と安静・出産介助・新生児のケア。
 *   塩剥ぎ師は塩剥ぎと傷、調合師は薬（塩化・霧化）と傷、鈴守りは霧からの救助と傷。出産と新生児は医療職みな
 * - 患者は治せる人を探す：治療の評判（覚えている治療の出来事）がある治療者のうち習熟の高い人へ、なければ近くの治療者へ。
 *   治療者は見直し1回に1人（診療所があれば2人）を診る。治療は時間と物資（薬草、なければ食料）を使い、届かなければ回復しない
 * - 重症度は傷（体力の欠け）も毒（塩化・霧化）も 0.25 刻みの帯域（0.25〜0.75）
 * - 治せた重い治療は出来事として語られ、治療者は知られていく。治らない苦しみは不満として溜まる
 * - 濁り（分解者層）は塩化を通して効くので、塩剥ぎ・薬で同じように治る
 * - 老化・風化は治らない（医療は不自然な死を減らすもの）
 */

import { daysToBeats } from '../data/timeScale';
import { meterOf, noteCausal } from './EmergenceMeter';
import { infoDistance } from '../data/informationChannels';
import { metersToNorm } from '../data/worldScale';
import { dispose } from './WorkRounds';
import { noteRound } from './WorkReturns';
import { AT_VENUE_M, isAt, noteActivity, venueAt } from './Venues';
import { nearbyAgents } from './InformationPropagation';
import { buyToLarder, foodHeld } from './Trade';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { JobId } from '../data/ecologyAndIndustries';
import type { ProblemUnit } from '../models/LearningTypes';
import { careDayInstance, conceptRadius, drawConceptHerbs, useInstance } from './ConceptEmergence';
import { experienceConcept } from './ConceptViews';
import { clamp } from '../utils/math';
import { noteFlow } from './OwnedStock';
import { takeFood } from '../models/EcosystemGrid';
import { knowsStoryOf, reportDeed } from './Renown';
import { SALT_CURE_FEE } from './MissionSystem';
import { earnFrom, practise, processSkills, skillLevel } from './Skills';
import { CURE_EPOCH_TICKS, encounterProblem, noteOwnerCured } from './LearningCycle';
import { learningOf } from './LearningVectors';
import { perceivesPerson } from './InterpreterSense';
import { bumpThreatSpace } from './ThreatSpaceMeter';
import { noteUsedGood } from './OwnGoods';

export type CareUnit = 'wound' | 'salt' | 'mist' | 'childbirth' | 'newborn';
export type DeathCause = 'wound' | 'poison' | 'childbirth' | 'newborn' | 'age' | 'other';


const UNIT_LABEL: Record<CareUnit, string> = {
  wound: '傷',
  salt: '塩化',
  mist: '霧の毒',
  childbirth: 'お産',
  newborn: '赤子の弱り',
};

/** 治療の単位ごとに、その知識と実践を持つ職 */
const CARE_JOBS: Record<CareUnit, readonly JobId[]> = {
  wound: ['salt_scraper', 'apothecary', 'bell_warden'],
  salt: ['salt_scraper', 'apothecary'],
  mist: ['bell_warden', 'apothecary'],
  childbirth: ['salt_scraper', 'apothecary', 'bell_warden'],
  newborn: ['salt_scraper', 'apothecary', 'bell_warden'],
};
export const MEDICAL_JOBS: ReadonlySet<JobId> = new Set(['salt_scraper', 'apothecary', 'bell_warden']);
/** その治療の単位の知識と実践を持つ職 */
export const careJobsFor = (unit: CareUnit): readonly JobId[] => CARE_JOBS[unit];

/** 治す職に就いていなくても、この習熟があれば治療者として頼られる（いちばん軽い重症度を治せる腕） */
const ABLE_LEVEL = 0.25;
/** 治せなかった治療・お産の介助の手間賃（塩貨。治せば SALT_CURE_FEE） */
const TRY_FEE = 1;
const BIRTH_FEE = 1;
/** 治療の見直しの間隔（ティック） */
const CARE_INTERVAL = 5;
/** 傷とみなす：最後の傷からの時間と、手当てを要する体力の欠け */
const WOUND_RECENT_TICKS = 60;
const WOUND_MIN_SEVERITY = 0.25;
/** 1回の治療で使う物資：薬草（冷却薬草）があれば薬草を、なければ食料を使う */
const CARE_HERBS = 0.3;
const CARE_FOOD = 0.3;
/** 医療の需要をならす速さ（見直しごと） */
const CARE_DEMAND_SMOOTHING = 0.05;
/** 新生児の脆弱期（28日。拍）。この終わりに新生児自身の健康度で生死が決まる */
export const NEWBORN_FRAGILE_TICKS = daysToBeats(28);
/** 健康度の帯域（出産・新生児）：高い ≥ HIGH、中ほど ≥ MID、それより下は低い */
const HEALTH_HIGH = 0.45;
const HEALTH_MID = 0.25;
/** 介助・ケアをする人の習熟が帯域を1つ引き上げる刻み（0.4で1つ、0.8で2つ） */
const LIFT_STEP = 0.4;

/* ─────────────────────── 導出 ─────────────────────── */

/**
 * 健康度（0〜1）：栄養状態（食料値・滋養）と今の体力を主軸に、毒の蓄積（塩化・霧化）が引く
 */
export function healthOf(a: WorldAgent): number {
  const nutrition = 0.35 * clamp(a.satiety / 100, 0, 1) + 0.15 * clamp(a.vigor, 0, 1);
  const stamina = 0.5 * clamp(a.energy / 100, 0, 1);
  const toxin = 0.3 * clamp(a.saltLevel / 100, 0, 1) + 0.3 * clamp(a.etherealness / 100, 0, 1);
  return clamp(nutrition + stamina - toxin, 0, 1);
}

/** 毒の深さ：値の帯域（25ごと）を 0.25 刻みの重症度にする */
const toxinBand = (v: number): number => Math.min(0.75, Math.floor(clamp(v, 0, 99.9) / 25) * 0.25);

/** 重症度（0〜1）：傷の重さ＝体力の欠け（傷を負って間もない時だけ）、毒の深さ＝塩化・霧化の帯域 */
export function severityOf(state: SimulationWorldState, a: WorldAgent, unit: CareUnit): number {
  switch (unit) {
    case 'wound': {
      const hurt = Math.max(a.lastWoundTick, a.lastThreatHitTick);
      if (state.tick - hurt > WOUND_RECENT_TICKS) return 0;
      // 体力の欠けも毒と同じく 0.25 刻みの帯域で測る（0.25〜0.75）
      const s = toxinBand(100 - a.energy);
      return s >= WOUND_MIN_SEVERITY ? s : 0;
    }
    case 'salt':
      return toxinBand(a.saltLevel);
    case 'mist':
      return toxinBand(a.etherealness);
    default:
      return 0;
  }
}

/** いちばん重い状態 */
function worstCondition(state: SimulationWorldState, a: WorldAgent): { unit: CareUnit; severity: number } | null {
  let best: { unit: CareUnit; severity: number } | null = null;
  // 海・山の民の濁り・霧化は毒ではなく生理（NativeProblems）。治療の対象は傷だけ
  const units = a.species === 'human' ? (['wound', 'salt', 'mist'] as const) : (['wound'] as const);
  for (const unit of units) {
    const s = severityOf(state, a, unit);
    if (s > 0 && (!best || s > best.severity)) best = { unit, severity: s };
  }
  return best;
}

/** 健康度の帯域（0 低い・1 中ほど・2 高い）に、介助者の習熟の引き上げを足したもの */
function effectiveBand(health: number, carer: WorldAgent | null, unit: CareUnit): number {
  const band = health >= HEALTH_HIGH ? 2 : health >= HEALTH_MID ? 1 : 0;
  const lift = carer ? Math.floor(careLevel(carer, unit) / LIFT_STEP) : 0;
  return Math.min(2, band + lift);
}

/* ─────────────────────── 治す技能 ─────────────────────── */

/** その単位を治すのに使う技能：治す職に就いていればその技能か、より身についた治す技能。頼られる腕でなければ null */
export function careSkillOf(a: WorldAgent, unit: CareUnit): { skill: JobId; level: number } | null {
  let best: { skill: JobId; level: number } | null = null;
  for (const skill of CARE_JOBS[unit]) {
    const level = skillLevel(a, skill);
    if (a.job !== skill && level < ABLE_LEVEL) continue;
    if (!best || level > best.level) best = { skill, level };
  }
  return best;
}
const careLevel = (a: WorldAgent, unit: CareUnit): number => careSkillOf(a, unit)?.level ?? 0;

/* ─────────────────────── 治療 ─────────────────────── */

function isAbleHealer(a: WorldAgent, unit: CareUnit): boolean {
  return isSocialBeing(a) && a.energy > 30 && careSkillOf(a, unit) !== null && a.workCapacity > 0;
}

/** 治療者の選び方（測定の内訳） */
type HealerPick = 'preferred' | 'known' | 'nearest';

/**
 * 患者が頼る治療者（候補は実際にその場にいる、手の空いた治せる人だけ）：頼ると決めた治療者（学習の対策「腕の立つ治療者を探して頼る」）が
 * その場にいればその人、でなければその場にいる、患者が出来事を覚えている人のうち、覚えている出来事の大きい人（2026-12-20 その11 から。以前は習熟の高い人）、
 * いなければその場でいちばん近い治療者。
 * 同点は id の小さい人（走査の順に依らない）
 */
function chooseHealer(patient: WorldAgent, healers: readonly WorldAgent[], _unit: CareUnit): { h: WorldAgent; pick: HealerPick } | null {
  const preferred = patient.learning?.preferredHealerId;
  if (preferred !== null && preferred !== undefined) {
    const p = healers.find((h) => h.id === preferred && h !== patient);
    if (p) return { h: p, pick: 'preferred' };
  }
  let known: WorldAgent | null = null;
  let knownLevel = -1;
  let near: WorldAgent | null = null;
  let nearD = Infinity;
  for (const h of healers) {
    if (h === patient) continue;
    // 覚えている評判：患者自身の記憶にある、その人についての出来事の大きさ（受け取った時に感じた大きさ）。
    // 2026-12-20 その11 から、治療者の習熟（相手の内側）では並べない
    const story = knowsStoryOf(patient, 'person', h.id);
    if (story) {
      const lv = story.magnitude;
      if (!known || lv > knownLevel || (lv === knownLevel && h.id < known.id)) {
        known = h;
        knownLevel = lv;
      }
    }
    const d = Math.hypot(h.x - patient.x, h.y - patient.y);
    if (!near || d < nearD || (d === nearD && h.id < near.id)) {
      nearD = d;
      near = h;
    }
  }
  if (known) return { h: known, pick: 'known' };
  return near ? { h: near, pick: 'nearest' } : null;
}

/**
 * その場（着いたとみなす距離 AT_VENUE_M の内）にいる、治せる人（本人を除く）。候補は近傍の走査から取り、経済の境界では消さない。
 * 2026-12-20（脅威・空間の塊）から、治せる人と患者（産む母・新生児）が互いをいま知覚している（既存の人の視界）時だけ：
 * 治せる人は目の前の人の具合に気づいて手を貸し、患者は見えている人に頼る。その場にいても霧・遮蔽で互いに見えなければ候補にならない
 */
function presentHealers(state: SimulationWorldState, of: WorldAgent, unit: CareUnit): WorldAgent[] {
  const r = metersToNorm(state.scale, AT_VENUE_M);
  const out: WorldAgent[] = [];
  for (const h of nearbyAgents(state, of.x, of.y, r)) {
    if (h === of || !isAt(state, h, of) || !isAbleHealer(h, unit)) continue;
    if (!perceivesPerson(state, h, of) || !perceivesPerson(state, of, h)) {
      bumpThreatSpace(state, `治療:その場の治せる人と患者が互いに知覚していない（候補にしない。${unit}。延べ）`);
      continue;
    }
    out.push(h);
  }
  return out;
}

/** 測定のみ：測定器の欄に最大値を残す */
function noteMax(state: SimulationWorldState, key: string, v: number): void {
  const c = meterOf(state).causal;
  if ((c[key] ?? 0) < v) c[key] = v;
}

/** 測定のみ：治療者と患者の距離の帯（m） */
function distBand(state: SimulationWorldState, a: WorldAgent, b: WorldAgent): string {
  const d = Math.hypot(a.x - b.x, a.y - b.y) * state.scale.sizeM;
  return d <= 10 ? '0-10m' : d <= 30 ? '10-30m' : d <= AT_VENUE_M ? '30-60m' : '60m超';
}

function cure(a: WorldAgent, unit: CareUnit): void {
  if (unit === 'wound') {
    a.energy = Math.min(100, a.energy + 35);
    a.lastWoundTick = -9999;
    a.lastThreatHitTick = Math.min(a.lastThreatHitTick, -9999);
  } else if (unit === 'salt') {
    a.saltLevel = Math.max(0, a.saltLevel - 25);
  } else if (unit === 'mist') {
    a.etherealness = Math.max(0, a.etherealness - 25);
  }
}

/** 毎ティック呼ぶ：技能を進め（Skills）、見直しの間隔で患者を診て、新生児の脆弱期を判定する */
export function processMedicine(state: SimulationWorldState): void {
  processSkills(state);
  checkNewborns(state);
  if (state.tick % CARE_INTERVAL !== 0) return;
  // 治療者・患者の両側を3種族に開く（3種族の社会形成）
  const humans = state.agents.filter(isSocialBeing);
  const patients: { a: WorldAgent; unit: CareUnit; severity: number }[] = [];
  for (const a of humans) {
    const c = worstCondition(state, a);
    if (c) patients.push({ a, ...c });
  }
  // 医療の需要：患者と身重の人の数（世界全体）をならした観測用の値。判断の読み手はない（測定のみ）
  const expecting = humans.filter((a) => a.species === 'human' && a.gestationTimer > 0).length;
  state.medicalStats.careDemand += CARE_DEMAND_SMOOTHING * (patients.length + expecting - state.medicalStats.careDemand);
  if (patients.length === 0) return;
  // 重い人から診る（同じ重さなら id 順）
  patients.sort((p, q) => q.severity - p.severity || p.a.id - q.a.id);
  const busy = new Map<number, number>();
  const ms = state.medicalStats;
  const patientSet = new Set(patients.map((q) => q.a));
  const atR = metersToNorm(state.scale, AT_VENUE_M);
  for (const p of patients) {
    noteCausal(state, 'med:患者の見直し');
    // 候補は実際にその場（AT_VENUE_M の内）にいる治せる人だけ。同じ経済の一覧や世界全体は使わない
    const healers = presentHealers(state, p.a, p.unit);
    noteCausal(state, healers.length > 0 ? 'med:在場の治せる人がいた' : 'med:在場の治せる人がいなかった');
    // 当番の治療日（概念の実体）：決まった日に、患者も治療者もその実体の場所（実体の既存の半径 conceptRadius の内）にいれば、1人多く診る
    const day = careDayInstance(state, p.a, CARE_INTERVAL);
    const dayR = conceptRadius(state);
    const atDay = (h: WorldAgent): boolean => !!day && Math.hypot(h.x - day.x, h.y - day.y) <= dayR && Math.hypot(p.a.x - day.x, p.a.y - day.y) <= dayR;
    // 結晶化した診療所にいる治療者は、1人多く診られる（施設の有無は世界の印ではなく、治療者のいる場所で決まる）
    const capacityOf = (h: WorldAgent): number => (venueAt(state, 'clinic', h.x, h.y) ? 2 : 1) + (atDay(h) ? 1 : 0);
    const free = healers.filter((h) => (busy.get(h.id) ?? 0) < capacityOf(h));
    const chosen = chooseHealer(p.a, free, p.unit);
    // 学習へ渡す混み具合：患者本人から AT_VENUE_M の内にいる患者（本人を含む）÷（在場の治せる人＋1）。世界全体の患者数は使わない
    let localPatients = 0;
    for (const o of nearbyAgents(state, p.a.x, p.a.y, atR)) if (patientSet.has(o) && isAt(state, o, p.a)) localPatients++;
    const load = localPatients / (healers.length + 1);
    const band = (n: number): string => (n <= 1 ? String(n) : n <= 2 ? '2' : n <= 5 ? '3-5' : n <= 10 ? '6-10' : '11+');
    noteCausal(state, `load:その場の患者数:${band(localPatients)}`);
    noteCausal(state, `load:在場の治せる人数:${band(healers.length)}`);
    noteMax(state, 'load:その場の患者数（最大）', localPatients);
    noteMax(state, 'load:在場の治せる人数（最大）', healers.length);
    if (!chosen) {
      // その場に治せる人がいない（またはみな手がふさがっている）：苦しみは不満として溜まる。患者は自分の問題として要因と対策を考える（LearningCycle）
      noteCausal(state, healers.length > 0 ? 'med:未治療:在場の治せる人がみな手いっぱい' : 'med:未治療:その場に治せる人がいない');
      p.a.grievance = Math.min(100, p.a.grievance + 0.4 * p.severity);
      ms.untreated++;
      encounterProblem(state, p.a, p.a, p.unit as ProblemUnit, false, { untreated: true, load });
      noteCausal(state, 'load:学習へ渡した:未治療');
      noteCausal(state, 'med:未治療の問題遭遇（患者）');
      continue;
    }
    const h = chosen.h;
    noteCausal(state, `med:選び方:${chosen.pick}`);
    const used = (busy.get(h.id) ?? 0) + 1;
    busy.set(h.id, used);
    // 測定のみ：人数の追加が効いた（この患者で1人目を超えた）。その場所にいなかったのに効いた件数も数える（構成上0）
    if (used > 1) {
      const clinic = venueAt(state, 'clinic', h.x, h.y);
      const dayOn = atDay(h);
      if (clinic) noteCausal(state, 'med:診療所の追加が効いた');
      if (dayOn) noteCausal(state, 'med:治療日の追加が効いた');
      if (!clinic && !dayOn) noteCausal(state, 'med:人数の追加が場所なしに効いた');
    }
    // 測定のみ：治療者と患者の距離。60m の外で起きた治療（構成上0）と、見える範囲（deedSee）との比較
    const far = !isAt(state, h, p.a);
    noteCausal(state, `med:距離:${distBand(state, h, p.a)}`);
    if (far) noteCausal(state, 'med:60mの外で治療');
    if (Math.hypot(h.x - p.a.x, h.y - p.a.y) > infoDistance(state.scale, 'deedSee')) noteCausal(state, 'nocontact:治療（相手から離れたまま）');
    else noteCausal(state, 'nocontact:治療（そばで）');
    // 治す営みは、治療者のいる場所で起きる（繰り返されれば、その場所が診療所になる。Venues）
    noteActivity(state, 'clinic', h, h.x, h.y);
    // 治療は時間と物資を使う（届かなくても使う）。薬草があれば薬草を、なければ食料を使い、どちらもなければ手当てにならない
    h.energy -= 2;
    let source: SupplySource = 'none';
    const reserve = h.learning;
    // 薬草は治療者の手元のもの。なければ他の手当てで代え、薬草の買い付けを望む（Carrying の supply。倉庫はない。OwnedStock）
    if (h.larder.herbs >= CARE_HERBS) {
      h.larder.herbs -= CARE_HERBS;
      noteFlow(state, 'herbs', 'consumed', CARE_HERBS);
      dispose(state, h, 'herbs', CARE_HERBS, 'self');
      noteUsedGood(state, h, 'herbs', CARE_HERBS);
      source = 'herbs';
    } else if (reserve && reserve.herbReserve >= CARE_HERBS) {
      // 自分で集めて蓄えた薬草（学習の対策「薬草を集めて蓄える」）
      reserve.herbReserve -= CARE_HERBS;
      source = 'reserve';
    } else if (drawConceptHerbs(state, h, CARE_HERBS)) {
      // 薬草の蓄え場（概念の実体。ConceptEmergence）
      source = 'concept';
    } else if (foodHeld(h) >= CARE_FOOD && takeFood(h.larder, CARE_FOOD) >= CARE_FOOD * 0.99) {
      // 倉庫はない：滋養の食料は治療者の蓄えから、なければ患者が持ち寄り、それもなければ治療者が近くで買う
      source = 'healerFood';
    } else if (foodHeld(p.a) >= CARE_FOOD && takeFood(p.a.larder, CARE_FOOD) >= CARE_FOOD * 0.99) {
      source = 'patientFood';
    } else if (h.wealth > 0 && buyToLarder(state, h, CARE_FOOD) >= CARE_FOOD * 0.99 && takeFood(h.larder, CARE_FOOD) >= CARE_FOOD * 0.99) {
      source = 'bought';
    }
    ms.supplyFrom[source]++;
    if (far && source !== 'none') noteCausal(state, 'med:60mの外で物資消費');
    // 手元の薬草が尽きた治療者は、薬草の買い付けを望む（仕事は止めない。Carrying の supply）
    if (source !== 'herbs' && h.larder.herbs < CARE_HERBS && !h.supplyWant) h.supplyWant = { kind: 'herbs', qty: CARE_HERBS * 6, since: state.tick };
    const supplied = source !== 'none';
    ms.treated++;
    const ss = state.speciesSociety;
    ss.healerTreated[h.species]++;
    ss.patientTreated[p.a.species]++;
    if (h.species !== p.a.species) ss.crossTreated++;
    const epoch = (state.learning.stats.cureByEpoch[Math.floor(state.tick / CURE_EPOCH_TICKS)] ??= { treated: 0, cured: 0 });
    epoch.treated++;
    const care = careSkillOf(h, p.unit)!;
    const offJob = h.job !== care.skill;
    if (offJob) state.skills.treatedOffJob++;
    if (care.level >= p.severity && supplied) {
      cure(p.a, p.unit);
      if (p.a.tooYoungToWork) noteCausal(state, `med:働けない子が近くの人から治療を受けた:${p.unit}`);
      ms.cured++;
      ss.healerCured[h.species]++;
      ss.patientCured[p.a.species]++;
      epoch.cured++;
      const P = learningOf(p.a);
      P.lastCuredBy = h.id;
      P.lastCuredTick = state.tick;
      // 治療者の側にも、自分の手で治した覚えが残る（成功の帰属。LearningCycle.creditFor。2026-12-20 その11）
      noteOwnerCured(state, h, p.a);
      if (day && atDay(h)) {
        // 概念の使用は、患者と治療者がその実体の場所にいる時だけ
        useInstance(state, day, 'care_day', [p.a, h]);
        experienceConcept(state, p.a, day.conceptId, 1);
        experienceConcept(state, h, day.conceptId, 1);
        noteCausal(state, 'med:治療日の概念を使った');
        if (isAt(state, p.a, day) && isAt(state, h, day)) noteCausal(state, 'med:治療日の概念を使った:双方が実体から60m内');
      } else if (day) noteCausal(state, 'med:治療日だが治療者が実体の場所にいない');
      ms.curedBySeverity[Math.min(3, Math.floor(p.severity * 4))]++;
      earnFrom(state, h, p.a, care.skill, SALT_CURE_FEE);
      if (far) noteCausal(state, 'med:60mの外で手間賃');
      if (offJob) state.skills.curedOffJob++;
      if (p.severity >= 0.5) {
        reportDeed(state, h, 'rescue', 2, `#${h.id}が#${p.a.id}の${UNIT_LABEL[p.unit]}を治した`, { alsoAbout: [{ kind: 'person', id: p.a.id }] });
      }
    } else {
      ms.failed++;
      if (!supplied) {
        ms.failedNoSupply++;
        if (care.level >= p.severity) ms.failedOnlySupply++;
      } else {
        earnFrom(state, h, p.a, care.skill, TRY_FEE);
        if (far) noteCausal(state, 'med:60mの外で手間賃');
      }
      p.a.grievance = Math.min(100, p.a.grievance + 0.2 * p.severity);
      // 治せなかった：治療者は提供側の失敗として、患者は自分の身体の問題として、要因と対策を考える（LearningCycle）
      encounterProblem(state, h, p.a, p.unit as ProblemUnit, true, { noSupply: !supplied, load });
      encounterProblem(state, p.a, p.a, p.unit as ProblemUnit, false, { load });
      noteCausal(state, 'load:学習へ渡した:失敗（治療者）');
      noteCausal(state, 'load:学習へ渡した:失敗（患者）');
    }
    practise(state, h, care.skill);
    noteRound(state, h, care.skill, { ok: care.level >= p.severity && supplied, route: 'care' });
    if (far) {
      noteCausal(state, 'med:60mの外で技能');
      noteCausal(state, 'med:60mの外で一巡り');
    }
  }
}

/* ─────────────────────── 出産と新生児 ─────────────────────── */

/**
 * お産・新生児の介助者：その場にいて互いに知覚している治せる人（presentHealers）のうち、産む母（新生児）本人が頼る人（chooseHealer：
 * 頼ると決めた治療者・評判を覚えている治療者・いちばん近い人の順。治療と同じ選び方）。世界がその場の最も習熟の高い医療職を割り当てることはしない
 * （2026-12-20 脅威・空間の塊）
 */
function bestCarer(state: SimulationWorldState, of: WorldAgent, unit: CareUnit): WorldAgent | null {
  const chosen = chooseHealer(of, presentHealers(state, of, unit), unit);
  if (chosen) bumpThreatSpace(state, `介助:本人が頼った（${unit}:${chosen.pick}）`);
  return chosen ? chosen.h : null;
}

export type BirthOutcome = 'normal' | 'hard' | 'mother_dies' | 'child_dies' | 'both_die';

/**
 * 出産の判定（母体の健康度の帯域。医療職の介助者がいれば、その習熟が帯域を引き上げる）。
 * 低い帯域では、母の健康度がとても低ければ母子とも、子に分ける食料値が残っていなければ子が、そうでなければ母が亡くなる
 */
export function resolveBirth(state: SimulationWorldState, mother: WorldAgent, newbornSatiety: number): BirthOutcome {
  const carer = bestCarer(state, mother, 'childbirth');
  const health = healthOf(mother);
  const band = effectiveBand(health, carer, 'childbirth');
  const ms = state.medicalStats;
  const group = carer ? ms.birthsWithHealer : ms.birthsWithoutHealer;
  group.births++;
  noteCausal(state, carer ? 'med:出産:在場の介助者がいた' : 'med:出産:在場の介助者がいなかった');
  if (carer) {
    if (!isAt(state, carer, mother)) noteCausal(state, 'med:出産:60mの外で介助（帯域・手間賃・技能）');
    if (effectiveBand(health, carer, 'childbirth') > effectiveBand(health, null, 'childbirth')) noteCausal(state, 'med:出産:帯域を引き上げた');
    noteCausal(state, Math.hypot(carer.x - mother.x, carer.y - mother.y) > infoDistance(state.scale, 'deedSee') ? 'nocontact:出産介助（母から離れたまま）' : 'nocontact:出産介助（そばで）');
    carer.energy -= 2;
    const { skill } = careSkillOf(carer, 'childbirth')!;
    earnFrom(state, carer, mother, skill, BIRTH_FEE);
    practise(state, carer, skill);
    noteRound(state, carer, skill, { ok: true, route: 'birth' });
  }
  let outcome: BirthOutcome;
  if (band >= 2) outcome = 'normal';
  else if (band === 1) outcome = 'hard';
  else if (health < HEALTH_MID / 3) outcome = 'both_die';
  else if (mother.satiety < newbornSatiety * 0.5) outcome = 'child_dies';
  else outcome = 'mother_dies';
  if (outcome === 'mother_dies' || outcome === 'both_die') group.motherDeaths++;
  if (outcome === 'child_dies' || outcome === 'both_die') group.childDeaths++;
  if (outcome === 'hard') group.hard++;
  return outcome;
}

/** 新生児の脆弱期の終わり：新生児自身の健康度で判定し、ケアする医療職の習熟が帯域を引き上げる */
function checkNewborns(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (a.species !== 'human' || a.newbornChecked || a.age < NEWBORN_FRAGILE_TICKS || a.generation === 0) continue;
    a.newbornChecked = true;
    const carer = bestCarer(state, a, 'newborn');
    const group = carer ? state.medicalStats.newbornsWithHealer : state.medicalStats.newbornsWithoutHealer;
    noteCausal(state, carer ? 'med:新生児:在場のケアする人がいた' : 'med:新生児:在場のケアする人がいなかった');
    if (carer && !isAt(state, carer, a)) noteCausal(state, 'med:新生児:60mの外で帯域を引き上げうる介助');
    if (carer && effectiveBand(healthOf(a), carer, 'newborn') > effectiveBand(healthOf(a), null, 'newborn')) noteCausal(state, 'med:新生児:帯域を引き上げた');
    group.checked++;
    if (effectiveBand(healthOf(a), carer, 'newborn') === 0) {
      group.deaths++;
      a.energy = 0;
      a.deathCause = 'newborn';
    }
  }
}

/* ─────────────────────── 記録 ─────────────────────── */

export type SupplySource = 'herbs' | 'reserve' | 'concept' | 'healerFood' | 'patientFood' | 'bought' | 'none';

export interface MedicalStats {
  /** 患者と身重の人の数をならした値（世界全体。観測用。判断の読み手はない） */
  careDemand: number;
  treated: number;
  cured: number;
  failed: number;
  /** 失敗のうち、物資（薬草・食料）がなかったもの（残りは習熟が届かなかった） */
  failedNoSupply: number;
  /** 物資の出どころ（治療1回ごと）：世界の薬草の蓄え・自分で集めた薬草・薬草の蓄え場・治療者の食料・患者の食料・買った食料・なし */
  supplyFrom: Record<SupplySource, number>;
  /** 物資がなかった失敗のうち、習熟は届いていた（物資さえあれば治った） */
  failedOnlySupply: number;
  untreated: number;
  /** 治せた重症度の帯域（0〜0.25・〜0.5・〜0.75・それ以上） */
  curedBySeverity: [number, number, number, number];
  birthsWithHealer: BirthGroup;
  birthsWithoutHealer: BirthGroup;
  newbornsWithHealer: { checked: number; deaths: number };
  newbornsWithoutHealer: { checked: number; deaths: number };
  deathsByCause: Record<DeathCause, number>;
}

interface BirthGroup {
  births: number;
  hard: number;
  motherDeaths: number;
  childDeaths: number;
}

export function createMedicalStats(): MedicalStats {
  const birth = (): BirthGroup => ({ births: 0, hard: 0, motherDeaths: 0, childDeaths: 0 });
  return {
    careDemand: 0,
    treated: 0,
    cured: 0,
    failed: 0,
    failedNoSupply: 0,
    supplyFrom: { herbs: 0, reserve: 0, concept: 0, healerFood: 0, patientFood: 0, bought: 0, none: 0 },
    failedOnlySupply: 0,
    untreated: 0,
    curedBySeverity: [0, 0, 0, 0],
    birthsWithHealer: birth(),
    birthsWithoutHealer: birth(),
    newbornsWithHealer: { checked: 0, deaths: 0 },
    newbornsWithoutHealer: { checked: 0, deaths: 0 },
    deathsByCause: { wound: 0, poison: 0, childbirth: 0, newborn: 0, age: 0, other: 0 },
  };
}

/** 人の死因を数える（死の直前に呼ぶ） */
export function classifyDeath(state: SimulationWorldState, a: WorldAgent): DeathCause {
  let cause: DeathCause;
  if (a.deathCause) cause = a.deathCause;
  else if (a.saltLevel >= 100 || a.etherealness >= 100) cause = 'poison';
  else if (a.energy <= 0 && state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= 20) cause = 'wound';
  else if (a.age >= a.maxAge) cause = 'age';
  else cause = 'other';
  state.medicalStats.deathsByCause[cause]++;
  return cause;
}
