/**
 * 親子：拠点づくり → 懐胎 → 拠点での出生 → 拠点の共有 → 独り立ち（docs/threat-society-spec-2026-12-13.md）
 *
 * 固定の家族システムとしてではなく、W・関係値・身体・食料・既存の住まいから創発する形にする。
 *  - 混血・純血を問わず、子を成す前に住処（拠点）を用意する。拠点の場所は子の領域（人間・混血の子は潮間帯）に合わせて選ぶ。
 *    伴侶が子の領域に住まいを持っていればそこへ移り、なければ二人のあいだ（子の領域の中）に建てる。
 *    建てると決める速さは W（継承第一 w4 が強いほど早い）・二人の関係値・体力・食料の見込みで決まる
 *  - 拠点が整うまで懐胎しない（WorldProcesses が ensureBase を見る）
 *  - 子は拠点で生まれ、拠点を親と共にする。親は働き・採食へ出ながら、夜には拠点へ戻る（戻るかどうかも W と子への関係値と食料で決まる）
 *  - 独り立ちは、年齢に W（継承第一は遅く、能力第一は早い）・親との関係値・身体・食料・自分の住まいが重なって決まる
 * 乱数は個体の id とティックのハッシュ（spaceHash）で、世界の乱数の流れを消費しない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Dwelling } from '../models/NecessityTypes';
import type { EnvClocks } from '../models/types';
import { spaceHash } from '../models/SpaceTypes';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { clamp } from '../utils/math';
import { relationTo } from './Relations';
import { buildDwellingAt } from './Exposure';
import { beginCrossBase, hasBasePlan, maintainBasePlans } from './BaseBuilding';
import { perceivesPerson } from './InterpreterSense';
import { noteKinRead } from './KinReadMeter';
import { bumpFamily, trackFamilyTick } from './FamilyMeter';
import { noteOriginKin } from './NativeOrigin';

/** 子の領域（人間・混血の子は潮間帯で育つ） */
const CHILD_DOMAIN: [number, number] = [0.34, 0.6];
/** 拠点として住めるとみなす住まいの傷み具合 */
const BASE_INTEGRITY = 0.3;
/** 拠点づくりを考えるのに要る体力 */
const BUILD_ENERGY = 30;
/** 拠点にいるとみなす距離・子が離れすぎとみなす距離 */
export const AT_BASE = 0.02;
export const CHILD_STRAY = 0.06;
/** 親が拠点へ戻る夜（社会のリズムの位置） */
const NIGHT_FROM = 0.85;
const NIGHT_TO = 0.12;
/** 独り立ちの基準（寿命に対する年齢の割合）と、見直しの間隔・拠点共有の標本の間隔 */
const INDEPENDENCE_BASE = 0.2;
const REVIEW_TICKS = 40;
const SAMPLE_TICKS = 50;

const inDomain = (y: number): boolean => y >= CHILD_DOMAIN[0] && y <= CHILD_DOMAIN[1];
const usable = (d: Dwelling | null): d is Dwelling => !!d && d.integrity >= BASE_INTEGRITY;
const foodHeld = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 子を成すのに使える拠点（子の領域の中の、住める住まい） */
export function baseOf(a: WorldAgent): Dwelling | null {
  return usable(a.dwelling) && inDomain(a.dwelling.y) ? a.dwelling : null;
}

export function moveIn(a: WorldAgent, d: Dwelling): void {
  a.dwelling = d;
  a.homeX = d.x;
  a.homeY = d.y;
}

/**
 * 懐胎の前：二人の拠点が整っているか。なければ拠点づくりを試みる（伴侶の拠点へ移る／子の領域に建てる）。
 * 拠点が整っていれば true（懐胎してよい）
 */
export function ensureBase(state: SimulationWorldState, mother: WorldAgent, father: WorldAgent): boolean {
  const fs = state.family;
  const mb = baseOf(mother);
  const fb = baseOf(father);
  if (mb && mb === father.dwelling) return true;
  // どちらかが子の領域に拠点を持っていれば、もう一方がそこへ移る（よい関係なら迷わず、悪ければ時間がかかる）
  const shared = mb ?? fb;
  const rel = clamp((relationTo(state, mother, father.id) + relationTo(state, father, mother.id)) / 2, -1, 1);
  if (shared) {
    if (spaceHash(mother.id * 31 + father.id, state.tick) < clamp(0.25 + 0.5 * rel, 0.05, 0.9)) {
      moveIn(mother, shared);
      moveIn(father, shared);
      fs.basesJoined++;
      return true;
    }
    fs.conceptionDeferred++;
    return false;
  }
  // 山の民と海の民の組：建てると決めたら、その拠点づくりは本人の記憶として続く（BaseBuilding）。drive は毎Tick引き直さない
  const cross = mother.species !== father.species;
  if (cross && hasBasePlan(mother, father)) {
    fs.conceptionDeferred++;
    return false;
  }
  // 拠点を建てるかどうか・速さ：継承第一（w4）・関係値・体力・食料の見込み・既存の住まい（子の領域の外の住まいを移すのは腰が重い）
  const builder = mother.energy >= father.energy ? mother : father;
  const w4 = (Math.max(0, mother.w[3]) + Math.max(0, father.w[3])) / 2;
  const food = clamp((foodHeld(mother) + foodHeld(father)) / 6 + (mother.satiety + father.satiety) / 400, 0, 1);
  const body = clamp(builder.energy / 100, 0, 1);
  const hasElsewhere = usable(mother.dwelling) || usable(father.dwelling);
  const drive = clamp((0.04 + 0.12 * w4 + 0.08 * Math.max(0, rel)) * (0.4 + 0.6 * food) * (0.3 + 0.7 * body) * (hasElsewhere ? 0.6 : 1), 0, 0.5);
  if (builder.energy < BUILD_ENERGY || spaceHash(builder.id * 131 + 7, state.tick) >= drive) {
    fs.conceptionDeferred++;
    return false;
  }
  // 場所：二人のあいだ（子の領域の中へ寄せる）。既存の住まいがあれば、そちらに少し寄せる
  const old = usable(mother.dwelling) ? mother.dwelling : usable(father.dwelling) ? father.dwelling : null;
  let x = (mother.x + father.x) / 2;
  let y = (mother.y + father.y) / 2;
  if (old) {
    x = (x + old.x) / 2;
    y = (y + old.y) / 2;
  }
  x = clamp(x, 0.05, 0.95);
  y = clamp(y, CHILD_DOMAIN[0] + 0.01, CHILD_DOMAIN[1] - 0.01);
  if (cross) {
    // 異種の組：現地の既存建材を歩いて採り、運び、置き、建てる往復へ（BaseBuilding）。建築地は上の式のまま。この場では建てない
    beginCrossBase(state, mother, father, x, y, !!old);
    fs.conceptionDeferred++;
    return false;
  }
  const d = buildDwellingAt(state, builder, x, y, 'family');
  if (!d) {
    fs.baseBuildFailed++;
    fs.conceptionDeferred++;
    return false;
  }
  moveIn(mother, d);
  moveIn(father, d);
  fs.basesBuilt++;
  if (old) fs.basesMoved++;
  return true;
}

/** 出産時の母と、子の住まいになる拠点の実際の距離（拠点がなければ d は null）。AT_BASE 以内なら実際に拠点で生まれた（測定） */
export function birthBaseOf(mother: WorldAgent, father: WorldAgent): { d: number | null; at: boolean } {
  const base = baseOf(mother) ?? baseOf(father);
  if (!base) return { d: null, at: false };
  const d = Math.hypot(mother.x - base.x, mother.y - base.y);
  return { d, at: d <= AT_BASE };
}

/**
 * 生まれた子の住まい（拠点）を記録する。子の物理的な座標は出産した母の実際の位置のまま（呼び出し側が置く）で、ここでは動かさない。
 * 拠点で生まれたか（birthsAtBase）は、住まいの記録ではなく、出産時の母と拠点の実際の距離（AT_BASE 以内）で数える
 */
export function settleNewborn(state: SimulationWorldState, child: WorldAgent, mother: WorldAgent, father: WorldAgent, hybrid: boolean): void {
  const fs = state.family;
  fs.births++;
  if (hybrid) fs.birthsHybrid++;
  else fs.birthsPure++;
  child.independent = false;
  const base = baseOf(mother) ?? baseOf(father);
  if (!base) return;
  moveIn(child, base);
  if (Math.hypot(mother.x - base.x, mother.y - base.y) <= AT_BASE) fs.birthsAtBase++;
}

/** 夜か（親が拠点へ戻る夜。社会のリズムの位置） */
export const isFamilyNight = (env: EnvClocks): boolean => env.rhythmProgress >= NIGHT_FROM || env.rhythmProgress < NIGHT_TO;

/** 親が子のために拠点へ戻る気持ち（W・子への関係値・食料値。式はこれまでのまま）。24 Tickごとの既存のハッシュで決まる */
export function parentReturnsForChild(state: SimulationWorldState, p: WorldAgent, c: WorldAgent): { care: number; yes: boolean } {
  const care = clamp(0.35 + 0.35 * Math.max(0, p.w[3]) + 0.3 * relationTo(state, p, c.id) + (p.satiety > 40 ? 0.1 : -0.2), 0, 1);
  return { care, yes: spaceHash(p.id * 17 + c.id, Math.floor(state.tick / 24)) < care };
}

/**
 * 毎ティック：独り立ちを見直し、拠点共有を数える。座標は動かさない
 * （子の居場所・親の夜の帰還は、通常の目標の決定と通常の移動を通る：FamilyReturn → AgentBehavior.decideTarget → AgentInteraction の移動）。
 * 測定のみ：この処理の前後で座標の変わった個体の数
 */
export function processFamilies(state: SimulationWorldState, env: EnvClocks): void {
  const fs = state.family;
  const before = new Float64Array(state.agents.length * 2);
  for (let i = 0; i < state.agents.length; i++) {
    before[2 * i] = state.agents[i].x;
    before[2 * i + 1] = state.agents[i].y;
  }
  maintainBasePlans(state);
  let byId: Map<number, WorldAgent> | null = null;
  const sample = state.tick % SAMPLE_TICKS === 0;
  for (const c of state.agents) {
    if (c.independent || c.energy <= 0) continue;
    byId ??= new Map(state.agents.map((x) => [x.id, x]));
    const parents = [byId.get(c.motherId), byId.get(c.fatherId)].filter((p): p is WorldAgent => !!p && p.energy > 0);
    const base = c.dwelling;
    // 独り立ちの見直し
    if ((c.id + state.tick) % REVIEW_TICKS === 0) noteOriginKin(state, c, parents.length > 0 ? '独り立ちの見直し:生きている親あり' : '独り立ちの見直し:生きている親なし');
    if ((c.id + state.tick) % REVIEW_TICKS === 0 && readyToLeave(state, c, parents)) {
      c.independent = true;
      fs.independent++;
      fs.independentAgeSum += c.age / Math.max(1, c.maxAge);
      continue;
    }
    if (sample) {
      fs.childSamples++;
      if (base && parents.some((p) => p.dwelling === base)) fs.sharedSamples++;
    }
  }
  let moved = 0;
  for (let i = 0; i < state.agents.length; i++) if (state.agents[i].x !== before[2 * i] || state.agents[i].y !== before[2 * i + 1]) moved++;
  bumpFamily(state, '移動:家族処理（processFamilies）の前後で座標が変わった個体（延べ）', moved);
  bumpFamily(state, '移動:家族処理の呼び出し');
  trackFamilyTick(state, isFamilyNight(env), env.rhythmProgress);
}

/**
 * 独り立ちしてよいか：年齢（寿命に対する割合）が、W・親との関係値・身体・食料・自分の住まいで動く線を越えたか。
 * 親がいなくなった子は、働けるようになれば独り立ちする
 */
function readyToLeave(state: SimulationWorldState, c: WorldAgent, parents: readonly WorldAgent[]): boolean {
  const ratio = c.age / Math.max(1, c.maxAge);
  if (parents.length === 0) return c.workCapacity > 0;
  const rel = parents.reduce((s, p) => s + relationTo(state, c, p.id), 0) / parents.length;
  // 親の蓄えは、いま子が知覚している親の分だけ読む。知覚している親がいなければ、親の蓄えの項は読まない（遠くの親の今の蓄えは読まない）
  const seen = parents.filter((p) => perceivesPerson(state, c, p));
  noteKinRead(state, 'Family.readyToLeave:親の蓄え', seen.length > 0 ? '知覚' : '読まなかった', seen.length === 0);
  const parentFood = seen.length > 0 ? seen.reduce((s, p) => s + foodHeld(p), 0) : Infinity;
  let line = INDEPENDENCE_BASE;
  line += 0.05 * c.w[3]; // 継承第一は家に長く留まる
  line -= 0.04 * c.w[0]; // 能力第一は早く出る
  line += 0.04 * rel; // 親を慕うほど長く留まる
  line -= 0.03 * clamp(c.energy / 100 - 0.7, -1, 1); // 体ができていれば早い
  line += parentFood < 1 ? -0.03 : 0; // 親の蓄えが乏しければ早く出る
  line -= usable(c.dwelling) && c.dwelling.builtTick > 0 && !parents.some((p) => p.dwelling === c.dwelling) ? 0.05 : 0; // 自分の住まいがあれば早い
  return ratio >= clamp(line, 0.12, 0.32);
}
