/**
 * 親子：拠点づくり → 懐胎 → 拠点での出生 → 拠点の共有 → 独り立ち（docs/threat-society-spec-2026-12-13.md）
 *
 * 固定の家族システムとしてではなく、W・関係値・身体・食料・既存の住まいから創発する形にする。
 *  - 混血・純血を問わず、子を成す前に住処（拠点）を用意する。拠点の場所は子の領域（人間・混血の子は潮間帯）に合わせて選ぶ。
 *    伴侶が子の領域に住まいを持っていればそこへ移り、なければ、建てると決めた本人が見えている・覚えている子の領域の中から地理を読んで選んで建てる（BaseSiteChoice）。
 *    同種の組で建てる本人が選んだ所から離れていれば、本人が建築地を覚えて歩き、着いてから建てる（BaseBuilding）
 *    建てると決める速さは W（継承第一 w4 が強いほど早い）・二人の関係値・体力・食料の見込みで決まる
 *  - 拠点が整うまで懐胎しない（WorldProcesses が ensureBase を見る）
 *  - 子は拠点で生まれ、拠点を親と共にする。親は働き・採食へ出ながら、夜には拠点へ戻る（戻るかどうかも W と子への関係値と食料で決まる）
 *  - 独り立ちは、年齢に W（継承第一は遅く、能力第一は早い）・親との関係値・身体・食料・自分の住まいが重なって決まる
 * 乱数は個体の id とティックのハッシュ（spaceHash）で、世界の乱数の流れを消費しない。
 */

import { yearsToBeats } from '../data/timeScale';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Dwelling } from '../models/NecessityTypes';
import type { EnvClocks } from '../models/types';
import { spaceHash } from '../models/SpaceTypes';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { clamp } from '../utils/math';
import { relationTo } from './Relations';
import { buildDwellingAt } from './Exposure';
import { chooseBaseSite } from './BaseSiteChoice';
import { beginCrossBase, beginKinBase, hasBasePlan, hasKinPlan, maintainBasePlans } from './BaseBuilding';
import { isAt } from './Venues';
import { perceivesPerson } from './InterpreterSense';
import { guessOf } from './WInference';
import { remembersHomeOf } from './space/Sight';
import { noteKinRead } from './KinReadMeter';
import { bumpFamily, trackFamilyTick } from './FamilyMeter';
import { noteOriginKin } from './NativeOrigin';
import { clampWorld } from '../data/worldScale';
import { nearestInLevels, levelOf } from '../models/Geography';

/** 子の領域（人間・混血の子は潮間帯で育つ）。始まりの土地の中の縦の位置 */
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
/** 独り立ちの線の動きの基準（W・関係・体力で 0.12〜0.32 に動く。中心 0.2 との比だけを使う）と、線の中心の年齢、見直しの間隔・拠点共有の標本の間隔 */
const INDEPENDENCE_BASE = 0.2;
/** 独り立ちの中心の年齢（約3年。線は ×0.6〜×1.6 ＝ 1.8〜4.8年に動く） */
export const INDEPENDENCE_AGE = yearsToBeats(3);
const REVIEW_TICKS = 40;
const SAMPLE_TICKS = 50;

const inDomain = (p: { x: number; y: number }): boolean => levelOf(p) >= CHILD_DOMAIN[0] && levelOf(p) <= CHILD_DOMAIN[1];
const usable = (d: Dwelling | null): d is Dwelling => !!d && d.integrity >= BASE_INTEGRITY;
const foodHeld = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

/** 子を成すのに使える拠点（子の領域の中の、住める住まい） */
export function baseOf(a: WorldAgent): Dwelling | null {
  return usable(a.dwelling) && inDomain(a.dwelling) ? a.dwelling : null;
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
  // 同種の組：建築地を覚えて歩いている間も、引き直さない
  if (!cross && hasKinPlan(mother, father)) {
    fs.conceptionDeferred++;
    return false;
  }
  // 拠点を建てると決める（B-04。2026-12-21 Muse 判断）：世界処理が二人を合算して決めるのでなく、二人のそれぞれが本人の側で決める。
  // 呼ばれるのは「そば（0.085×k かつ双方が互いを知覚）」の時だけ（WorldProcesses）。母・父の順に本人の判定を見て、先に決めた本人が建てる側（builder）。
  // 二人の体力を世界側で比べて builder を選ぶことはしない。式の係数・上限 0.5・BUILD_ENERGY・ハッシュ抽選の形（本人の id）はこれまでのまま
  let builder: WorldAgent | null = null;
  for (const self of [mother, father]) {
    if (decidesToBuild(state, self, self === mother ? father : mother)) {
      builder = self;
      break;
    }
  }
  bumpFamily(state, `拠点の決定(B-04):呼び出し:${builder === null ? '決めなかった' : builder === mother ? '母が決めた' : '父が決めた'}`);
  if (!builder) {
    fs.conceptionDeferred++;
    return false;
  }
  // 場所：使える住まいがなければ、建てると決めた本人が知覚・記憶する子の領域の中から、地理を読んで選ぶ（BaseSiteChoice。2026-12-24 ユーザー判断）。
  // 既存の住まいがある時と、本人の知覚・記憶に子の領域の候補が1つもない時は、これまでの式：二人のあいだ（子の領域の中へ寄せる。既存の住まいがあれば、そちらに少し寄せる）
  const old = usable(mother.dwelling) ? mother.dwelling : usable(father.dwelling) ? father.dwelling : null;
  let x = (mother.x + father.x) / 2;
  let y = (mother.y + father.y) / 2;
  if (old) {
    x = (x + old.x) / 2;
    y = (y + old.y) / 2;
  }
  const [lo, hi] = [CHILD_DOMAIN[0] + 0.01, CHILD_DOMAIN[1] - 0.01];
  const chosen = old ? null : chooseBaseSite(state, builder, { x, y }, lo, hi);
  // 測定のみ（判断に戻さない）
  bumpFamily(state, `建築地:決め方:${old ? '既存の住まいへ寄せる式' : chosen ? '知覚・記憶から選んだ' : '候補がなく、これまでの式に落ちた'}:${cross ? '異種' : '同種'}`);
  if (chosen) ({ x, y } = chosen);
  else {
    x = clampWorld(x, 0.05);
    ({ x, y } = nearestInLevels(x, y, lo, hi));
  }
  if (cross) {
    // 異種の組：現地の既存建材を歩いて採り、運び、置き、建てる往復へ（BaseBuilding）。建築地は上で決めた所。この場では建てない
    beginCrossBase(state, mother, father, x, y, !!old);
    fs.conceptionDeferred++;
    return false;
  }
  // 同種の組：建築地に着いていなければ、建てる本人が覚えて歩く（BaseBuilding）。この場では建てない
  if (!isAt(state, builder, { x, y })) {
    beginKinBase(state, builder, builder === mother ? father : mother, x, y, !!old);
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

/**
 * B-04：本人 self が、拠点を建てると決めるか（本人の判定。2026-12-21 Muse 判断）。
 * 読むのは本人の身体（energy）・本人の W4・本人の蓄えと食料値・本人の住まい・本人の接触の記憶（relationTo の本人の側）と、
 * 相手 other について本人が持っている範囲だけ：
 *  - 相手の W4：本人の接触の記憶の推量（WInference.guessOf の guessW。判断24と同じ形）。推量がなければその項は 0。本物の W は読まない
 *  - 相手の住まい：本人がいま相手を知覚しているか、見えたものの記憶に相手の住まいが残っている時だけ（Exposure.processClothingCare の伴侶の住まいと同じ既存の経路）
 *  - 相手の体力・蓄え・食料値：読まない（その項は 0）
 * 式の係数・上限 0.5・BUILD_ENERGY・spaceHash(本人の id·131+7, tick) の抽選はこれまでのまま
 */
export function decidesToBuild(state: SimulationWorldState, self: WorldAgent, other: WorldAgent): boolean {
  if (self.energy < BUILD_ENERGY) {
    bumpFamily(state, '拠点の決定(B-04):本人の判定:体力不足');
    return false;
  }
  const g = guessOf(self, other.id);
  bumpFamily(state, `拠点の決定(B-04):相手のW4:${g ? '推量を使った' : '推量なし（項0）'}`);
  const w4 = (Math.max(0, self.w[3]) + (g ? Math.max(0, g[3]) : 0)) / 2;
  const rel = clamp(relationTo(state, self, other.id), -1, 1);
  const food = clamp(foodHeld(self) / 6 + self.satiety / 400, 0, 1);
  const body = clamp(self.energy / 100, 0, 1);
  const seesOther = !!other.dwelling && perceivesPerson(state, self, other);
  const holdsOtherHome = !!other.dwelling && !seesOther && remembersHomeOf(state, self, other.id);
  bumpFamily(state, `拠点の決定(B-04):相手の住まい:${seesOther ? '知覚' : holdsOtherHome ? '保持' : other.dwelling ? '読まなかった（知覚も記憶もない）' : '相手に住まいなし'}`);
  const hasElsewhere = usable(self.dwelling) || ((seesOther || holdsOtherHome) && usable(other.dwelling));
  const drive = clamp((0.04 + 0.12 * w4 + 0.08 * Math.max(0, rel)) * (0.4 + 0.6 * food) * (0.3 + 0.7 * body) * (hasElsewhere ? 0.6 : 1), 0, 0.5);
  const yes = spaceHash(self.id * 131 + 7, state.tick) < drive;
  bumpFamily(state, `拠点の決定(B-04):本人の判定:${yes ? '決めた' : '抽選外れ'}`);
  return yes;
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

/** 線（0.12〜0.32。中心 0.2）を絶対年齢（拍）へ直す */
export const independenceAge = (line: number): number => (INDEPENDENCE_AGE * clamp(line, 0.12, 0.32)) / INDEPENDENCE_BASE;

/**
 * 独り立ちしてよいか：年齢（寿命によらない絶対の年齢）が、W・親との関係値・身体・食料・自分の住まいで動く線を越えたか。
 * 親がいなくなった子は、働けるようになれば独り立ちする
 */
function readyToLeave(state: SimulationWorldState, c: WorldAgent, parents: readonly WorldAgent[]): boolean {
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
  return c.age >= independenceAge(line);
}
