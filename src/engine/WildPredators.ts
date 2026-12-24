/**
 * 野の捕食者（③）と特異点獣（④）の個体群（docs/ecosystem-biome-threats-spec-2026-12-10.md 4節・5節）
 *
 * ③の捕食者は人里の外でも個体として生きている（名簿 `wild.roster`）。MacroTick ごとに本来の獲物＝②の台帳を食べ、
 * 食べられなかった分だけ飢える。飢えがそのまま人里へ来る動機になる（獲物を獲り尽くすと捕食圧として跳ね返る：飢餓スイッチ）。
 * 満ちていれば子を産み、老いるか飢え切れば死ぬ（死骸は棲み家の分解者層へ）。
 * 人里へ出るのは名簿の個体そのもので、生きて帰れば人を襲った履歴を持ち帰る。仕留められれば名簿から消える。
 *
 * 特異点獣は固定の種ではない。長く生き、人を襲った履歴を重ねた（獣自身の体と経験。2026-12-20 から人々に語られているかの数え上げは読まない）
 * ③の個体が昇格する（偉人と同じく、情報が大きいだけ）。山の捕食者は岩喰いの巨獣（棲み家：結晶峰）、
 * 海の捕食者は深淵の海竜（棲み家：外洋）になる。特異点獣は繁栄（人の多さと倉庫の蓄え）に呼応して人里へ来る。
 */

import { lifeBeats } from '../data/timeScale';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { SeededRandom } from '../utils/prng';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import type { EcoSpeciesId } from '../data/ecologyAndIndustries';
import { bandMidPoint, homelandX } from '../models/Geography';
import { addDetritusToPatch } from '../models/DecomposerLayer';
import { getSpeciesDefinition, isPatchDepleted } from '../models/EcosystemGrid';
import {
  APEX_OF,
  APEX_PREY,
  LAIR_BAND,
  PREDATOR_PREY,
  THREAT_DEFINITIONS,
  type ApexKind,
  type PredatorKind,
} from '../data/threats';
import { HARVEST_RESIDUE } from '../data/decomposerConstants';
import { depositThreatRemains } from './DecomposerEngine';
import { scaleCount } from '../data/worldScale';
import { bumpThreatSpace } from './ThreatSpaceMeter';

export interface WildIndividual {
  /** 人里に出た時の脅威の id と同じ（目撃の噂の subject もこの id） */
  id: number;
  kind: PredatorKind;
  /** 昇格していれば特異点獣の種類 */
  apex: ApexKind | null;
  bornTick: number;
  /** 飢え（0〜1） */
  hunger: number;
  /** 人里に出ているか */
  out: boolean;
  /** 人に与えた傷の累計と、もとで倒れた人の数 */
  humanHarm: number;
  humanKills: number;
  /** 次に傷を与えられる動作の Tick。巣へ帰ってすぐ出直しても、命中の間隔は続く（ThreatSystem.hitPrey） */
  nextHitTick?: number;
  /** 住み着いた巣（場所の id。なければ null。space/ThreatDens） */
  denId: number | null;
  /** 体の育ち（幼体 JUVENILE_SIZE → 成体 1）。獲物を食べて育つ。傷の強さ・体力・与える傷に掛かる */
  size: number;
  /** 親の id（親の巣で群れに育つ。初めからいる個体は −1） */
  parentId: number;
}

export interface WildState {
  roster: WildIndividual[];
  initialized: boolean;
  births: number;
  deaths: number;
  promotions: number;
  /** 幼体が成体に育った数（のべ） */
  matured: number;
  /** 親の巣で生まれた幼体（のべ） */
  bornInDen: number;
  /** 特異点獣が人里に現れた記録（その時の文明紀・人間の数） */
  apexAppearances: { tick: number; cycle: number; kind: ApexKind; humans: number }[];
}

export function createWildState(): WildState {
  return { roster: [], initialized: false, births: 0, deaths: 0, promotions: 0, matured: 0, bornInDen: 0, apexAppearances: [] };
}

/** 初めにいる捕食者の数と、獲物が満ちているときに増えられる上限（基準の値。規模の倍率 scaleCount を掛ける） */
const INITIAL: Record<PredatorKind, number> = { mist_wolf: 6, salt_eel: 4, scissor_shark: 4 };
const CAP: Record<PredatorKind, number> = { mist_wolf: 12, salt_eel: 8, scissor_shark: 8 };
/** 1回の MacroTick に食べる量（②の台帳から）。特異点獣は大食い */
const APPETITE: Record<PredatorKind, number> = { mist_wolf: 0.12, salt_eel: 0.15, scissor_shark: 0.2 };
const APEX_APPETITE = 1;
const LIFESPAN: Record<PredatorKind, number> = { mist_wolf: lifeBeats(3000), salt_eel: lifeBeats(4000), scissor_shark: lifeBeats(4000) };
const APEX_LIFESPAN = lifeBeats(12000);
/** 飢えの寄り方（食べられなかった割合へ） */
const HUNGER_ADAPT = 0.1;
/**
 * 発生と成長（docs/threat-society-spec-2026-12-13.md）：幼体で生まれ、獲物を食べて育つ。満腹の MacroTick で GROWTH ずつ育つ
 * （食べた割合に比例。約 400tick で成体）。成体だけが子を産み、子は親の巣で群れに育つ。幼体は里へ出ない
 */
export const JUVENILE_SIZE = 0.35;
const GROWTH = 0.016;
/** 里へ出られる育ち */
export const VENTURE_SIZE = 0.7;
/** 子を産める育ち */
const ADULT_SIZE = 0.95;
/** 満ちた個体（飢え0.3未満）が MacroTick ごとに子を産む確率と、飢え切った個体（0.9超）が死ぬ確率 */
const BIRTH_CHANCE = 0.012;
const STARVE_CHANCE = 0.02;
/** 昇格の条件：生きた長さ・人を襲った履歴（傷の累計か倒した人数）。獣自身の体と経験だけ（語られる大きさの人数の条件は 2026-12-20 に外した） */
const APEX_MIN_AGE = lifeBeats(2000);
const APEX_MIN_HARM = 60;
const APEX_MIN_KILLS = 2;
/** 同じ種類の特異点獣は世界に1体まで（基準の値。規模の倍率 scaleCount を掛ける） */
const APEX_MAX_PER_KIND = 1;

/** 獲物の台帳から量を食べる（枯渇していないパッチから、バイオマスに比例して）。戻り値は食べた量 */
function eatFrom(state: SimulationWorldState, prey: readonly EcoSpeciesId[], amount: number): number {
  const eco = state.ecosystem;
  const targets: { patches: number[]; p: number; avail: number; band: 1 | 2 | 3 | 4 | 5 | 6 }[] = [];
  let total = 0;
  for (const sp of eco.species) {
    if (!prey.includes(sp.speciesId)) continue;
    const def = getSpeciesDefinition(sp.speciesId);
    for (let p = 0; p < sp.patches.length; p++) {
      if (isPatchDepleted(def, sp.patches[p])) continue;
      const avail = sp.patches[p] - 0.15 * def.carryingCapacity;
      if (avail <= 0) continue;
      targets.push({ patches: sp.patches, p, avail, band: def.band });
      total += avail;
    }
  }
  if (total <= 0) return 0;
  let eaten = 0;
  for (const t of targets) {
    const take = Math.min(t.avail, amount * (t.avail / total));
    t.patches[t.p] -= take;
    eaten += take;
    addDetritusToPatch(eco.decomposer, t.band, t.p, take * HARVEST_RESIDUE);
  }
  return eaten;
}

/** 名簿の個体の飢えの平均（その種がいない時は 0：来る者がいない） */
export function meanHunger(state: SimulationWorldState, kind: PredatorKind): number {
  let sum = 0;
  let n = 0;
  for (const w of state.wild.roster) {
    if (w.kind !== kind || w.apex) continue;
    sum += w.hunger;
    n++;
  }
  return n > 0 ? sum / n : 0;
}

function newIndividual(state: SimulationWorldState, kind: PredatorKind): WildIndividual {
  return { id: state.nextThreatId++, kind, apex: null, bornTick: state.tick, hunger: 0.3, out: false, humanHarm: 0, humanKills: 0, denId: null, size: 1, parentId: -1 };
}

/** 食べた割合（0〜1）だけ育つ */
function grow(state: SimulationWorldState, w: WildIndividual, fedShare: number): void {
  if (w.size >= 1) return;
  w.size = Math.min(1, w.size + GROWTH * Math.max(0, Math.min(1, fedShare)));
  if (w.size >= 1) state.wild.matured++;
}

/** 棲み家の帯域の、横の位置 x に対応する所（始まりの土地の中の帯域の升の中ほど。x の列に帯域がなければ最も近い列。bandMidPoint） */
function lairPoint(w: WildIndividual, x: number): { x: number; y: number } {
  return bandMidPoint(x, LAIR_BAND[w.apex ?? w.kind]);
}

/** 毎ティック呼ぶ（MacroTick の境目だけ動く）：食べ、飢え、産み、死に、昇格する */
export function processWildPredators(state: SimulationWorldState, rng: SeededRandom): void {
  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;
  const wild = state.wild;
  if (!wild.initialized) {
    wild.initialized = true;
    for (const kind of Object.keys(INITIAL) as PredatorKind[]) {
      for (let i = 0; i < scaleCount(state.scale, INITIAL[kind]); i++) {
        const w = newIndividual(state, kind);
        w.bornTick = state.tick - rng.int(0, LIFESPAN[kind] / 2);
        // 初めからいる群れにも、まだ育ちきらない若い個体が混じる
        if (i % 3 === 2) w.size = rng.range(JUVENILE_SIZE, 0.8);
        wild.roster.push(w);
      }
    }
  }
  const survivors: WildIndividual[] = [];
  const newborns: WildIndividual[] = [];
  for (const w of wild.roster) {
    if (!w.out) {
      const need = w.apex ? APEX_APPETITE : APPETITE[w.kind];
      // 幼体は体が小さいぶん少なく食べる
      const want = need * (0.5 + 0.5 * w.size);
      const eaten = eatFrom(state, w.apex ? APEX_PREY[w.apex] : PREDATOR_PREY[w.kind], want);
      w.hunger += HUNGER_ADAPT * (1 - eaten / want - w.hunger);
      grow(state, w, eaten / want);
    }
    const age = state.tick - w.bornTick;
    const old = age > (w.apex ? APEX_LIFESPAN : LIFESPAN[w.kind]);
    const starved = w.hunger > 0.9 && rng.next() < STARVE_CHANCE;
    if (!w.out && (old || starved)) {
      wild.deaths++;
      const rx = homelandX(rng.range(0.1, 0.9));
      const p = lairPoint(w, rx);
      depositThreatRemains(state, THREAT_DEFINITIONS[w.apex ?? w.kind].body, p.x, p.y);
      continue;
    }
    survivors.push(w);
    if (!w.apex && !w.out && w.size >= ADULT_SIZE && w.hunger < 0.3 && rng.next() < BIRTH_CHANCE) {
      const count = wild.roster.filter((x) => x.kind === w.kind && !x.apex).length + newborns.filter((x) => x.kind === w.kind).length;
      if (count < scaleCount(state.scale, CAP[w.kind])) {
        // 子は幼体で、親の巣に生まれて群れに育つ
        const child = newIndividual(state, w.kind);
        child.size = JUVENILE_SIZE;
        child.parentId = w.id;
        child.denId = w.denId;
        if (w.denId !== null) wild.bornInDen++;
        newborns.push(child);
      }
    }
    const apexRoom = (k: ApexKind): boolean => survivors.filter((x) => x.apex === k).length + wild.roster.filter((x) => x.apex === k && !survivors.includes(x)).length < scaleCount(state.scale, APEX_MAX_PER_KIND);
    if (!w.apex && !w.out && age >= APEX_MIN_AGE && (w.humanHarm >= APEX_MIN_HARM || w.humanKills >= APEX_MIN_KILLS) && apexRoom(APEX_OF[w.kind])) {
      // 昇格は獣自身の体と経験（生きた長さ・人を襲った履歴）だけで決まる。人々がその獣を語っているか（全個体の記憶の数え上げ）は読まない（2026-12-20 脅威・空間の塊）
      bumpThreatSpace(state, '特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から）');
      w.apex = APEX_OF[w.kind];
      w.hunger = 0.5;
      w.size = 1;
      // 特異点獣は自分の生息域（棲み家の帯域）の巣を探し直す
      w.denId = null;
      wild.promotions++;
      appendWorldLog(
        state,
        `🐉【野生の特異点】長く生き、人を襲い続けた${THREAT_DEFINITIONS[w.kind].label}が、${THREAT_DEFINITIONS[w.apex].label}になりました。`,
        'text-rose-300'
      );
    }
  }
  wild.births += newborns.length;
  wild.roster = survivors.concat(newborns);
}

/** 人里へ出られる（いま野にいる）個体を、飢えた順に */
export function availableIndividuals(state: SimulationWorldState, kind: PredatorKind | ApexKind): WildIndividual[] {
  const isApex = kind === 'rock_devourer' || kind === 'abyss_wyrm';
  return state.wild.roster
    .filter((w) => !w.out && (w.apex !== null || w.size >= VENTURE_SIZE) && (isApex ? w.apex === kind : w.kind === kind && !w.apex))
    .sort((a, b) => b.hunger - a.hunger || a.id - b.id);
}

/** 人里から生きて帰った：満たされた分だけ飢えが和らぎ、人を襲った履歴を持ち帰る */
export function returnToWild(state: SimulationWorldState, id: number, fed: number, satiety: number): void {
  const w = state.wild.roster.find((x) => x.id === id);
  if (!w) return;
  w.out = false;
  const share = Math.min(1, fed / Math.max(1, satiety));
  w.hunger = Math.max(0, w.hunger - 0.6 * share);
  grow(state, w, share);
}

export function wildIndividual(state: SimulationWorldState, id: number): WildIndividual | undefined {
  return state.wild.roster.find((x) => x.id === id);
}

/** 人里で仕留められた */
export function slainInVillage(state: SimulationWorldState, id: number): void {
  state.wild.roster = state.wild.roster.filter((w) => w.id !== id);
}

export function noteHumanHarm(state: SimulationWorldState, id: number, harm: number): void {
  const w = state.wild.roster.find((x) => x.id === id);
  if (w) w.humanHarm += harm;
}

/** 脅威の傷がもとで人が倒れた */
export function noteHumanKill(state: SimulationWorldState, id: number): void {
  const w = state.wild.roster.find((x) => x.id === id);
  if (w) w.humanKills++;
}

/** その個体が特異点獣なら種類を返す */
export function apexOf(state: SimulationWorldState, id: number): ApexKind | null {
  return state.wild.roster.find((x) => x.id === id)?.apex ?? null;
}
