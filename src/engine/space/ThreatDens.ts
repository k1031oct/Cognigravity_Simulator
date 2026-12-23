/**
 * 洞窟・遺跡を脅威の巣にする（docs/threat-dens-spec-2026-12-13.md）
 *
 * 野の捕食者（③）と特異点獣（④）は、洞窟・遺跡を巣として選んで住み着く。選ぶのは獣の側で、
 * 入ってこられる高さの範囲にあり、ほかの種類が住んでいない（同じ種類の群れなら一緒に住む）、本来の獲物に近い、
 * 人の少ない静かな所ほど選ばれる。人が増えて騒がしくなれば巣を去る。人に潰された巣には、しばらく寄りつかない。
 * 巣の周りは縄張りになり、飢えた獣・荒らされたばかりの獣は、縄張りに入った人へ巣から出て向かう。
 * 人里へ下りる時も、巣のある個体は巣から出て巣へ帰る（ThreatSystem）。
 *
 * 人の側へは数字を渡さない。巣の近くを通った人は兆候（骨・糞・爪痕）に、巣に入った人は痕跡に気づいて巣を覚え、
 * 知っている巣の縄張りで襲われると学習のサイクルの問題（den）になる。対策は 縄張りを避ける・巣を潰しに行く・
 * 巣の近くに食べ物を置いて共に暮らす（供え物で獣が満たされている間は、縄張りに入っても向かって来ない）。
 * 乱数は世界の乱数（シードで決まる）だけを使う。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { PlacePacket } from '../../models/SpaceTypes';
import type { CountermeasureId, FactorId } from '../../models/LearningTypes';
import type { SeededRandom } from '../../utils/prng';
import type { WildIndividual } from '../WildPredators';
import { THREAT_DEFINITIONS, MAX_THREATS, PREDATOR_PREY, APEX_PREY, HABITAT_BANDS, type ApexKind, type PredatorKind } from '../../data/threats';
import { ECOLOGY_MACRO_TICK, type EcoSpeciesId } from '../../data/ecologyAndIndustries';
import { inHomeland, bandAt, bandMidLevel, levelOf } from '../../models/Geography';
import { metersToNorm, scaleCount } from '../../data/worldScale';
import { getSpeciesDefinition, preservedFoodTotal, rawFoodTotal, takeFood } from '../../models/EcosystemGrid';
import { isSocialBeing } from '../../models/SpeciesSociety';
import { spaceHash } from '../../models/SpaceTypes';
import { nearbyAgents } from '../InformationPropagation';
import { launchFromDen } from '../ThreatSystem';
import { isHunter } from '../SocietySystem';
import { notePlace } from './PlacePackets';
import { noteChance, spatialFailure } from './SpatialEvents';
import { bumpThreatSpace } from '../ThreatSpaceMeter';

type DenKind = PredatorKind | ApexKind;

/** 縄張り・兆候に気づける距離・静かさを見る距離（巣の縁から、m） */
export const TERRITORY_M = 350;
const SIGN_M = 220;
const QUIET_M = 450;
/** 1つの巣に住める数（同じ種類の群れ。特異点獣は1体） */
const MAX_RESIDENTS = 4;
/** 巣のない個体が MacroTick ごとに巣を探す確率と、住み着くのに要る良さ */
const SETTLE_CHANCE = 0.25;
const SETTLE_SCORE = 0.45;
/** 縄張りの中にこれだけ人がいると騒がしく、MacroTick ごとに LEAVE_CHANCE で巣を去る */
const NOISY = 6;
const LEAVE_CHANCE = 0.2;
/** 縄張りに入った人へ、巣にいる獣が向かう確率（1ティック）・その飢え */
const SORTIE_CHANCE = 0.03;
const SORTIE_HUNGER = 0.35;
/** 巣の縁からこれより近くに入った人には、飢えていなくても巣を守って向かう（供え物で満たされていれば向かわない） */
const GUARD_M = 120;
/** 荒らされてから気が立っている間・人に潰された巣に寄りつかない間 */
const PROVOKED = 60;
const RAID_MEMORY = 360;
const SHUN_TICKS = 2000;
/** 危ない機会を数える間隔・覚えておく巣の数 */
const CHANCE_INTERVAL = 12;
const KNOWN_DENS_MAX = 8;
/** 対策が届く距離（m）・荒らしに行くのに要る体力・供え物の量と、獣の飢えが和らぐ量 */
const REACH_M = 1000;
const RAID_ENERGY = 30;
const OFFER_FOOD = 1;
const OFFER_RELIEF = 0.3;

const kindOf = (w: WildIndividual): DenKind => w.apex ?? w.kind;
const m = (state: SimulationWorldState, meters: number): number => metersToNorm(state.scale, meters);
const heldFood = (a: WorldAgent): number => rawFoodTotal(a.larder) + preservedFoodTotal(a.larder);

export const denPlace = (state: SimulationWorldState, id: number | null | undefined): PlacePacket | null =>
  id === null || id === undefined ? null : state.space.places.find((p) => p.id === id && p.nest !== null) ?? null;

export const denResidents = (state: SimulationWorldState, p: PlacePacket): WildIndividual[] => state.wild.roster.filter((w) => w.denId === p.id);

/** その場所がその種類の生息域（巣を作れる帯域。地形から引く）の中か */
export const inHabitat = (kind: DenKind, x: number, y: number): boolean => HABITAT_BANDS[kind].includes(bandAt(x, y));

/** 巣の縄張りの半径（正規化座標） */
export const territoryOf = (state: SimulationWorldState, p: PlacePacket): number => p.radius + m(state, TERRITORY_M);

function peopleNear(state: SimulationWorldState, x: number, y: number, r: number): WorldAgent[] {
  return nearbyAgents(state, x, y, r).filter((a) => isSocialBeing(a) && Math.hypot(a.x - x, a.y - y) <= r);
}

/** 本来の獲物のいる地形の段（獲物の台帳の満ち具合で重みをつけた帯域の段の中ほど） */
function preyLevel(state: SimulationWorldState, kind: DenKind): number {
  const prey: readonly EcoSpeciesId[] = kind === 'rock_devourer' || kind === 'abyss_wyrm' ? APEX_PREY[kind] : PREDATOR_PREY[kind];
  let sum = 0;
  let wsum = 0;
  for (const sp of state.ecosystem.species) {
    if (!prey.includes(sp.speciesId)) continue;
    const def = getSpeciesDefinition(sp.speciesId);
    const full = sp.patches.reduce((s, b) => s + b / def.carryingCapacity, 0) / Math.max(1, sp.patches.length);
    sum += bandMidLevel(def.band) * (full + 0.01);
    wsum += full + 0.01;
  }
  return wsum > 0 ? sum / wsum : bandMidLevel(1);
}

/** 巣としての良さ（住めなければ −1） */
function denScore(state: SimulationWorldState, w: WildIndividual, p: PlacePacket, py: number): number {
  const kind = kindOf(w);
  const def = THREAT_DEFINITIONS[kind];
  if (p.kind !== 'cave' && p.kind !== 'ruin') return -1;
  if (p.blocked >= 0.9 || p.shunUntil > state.tick || levelOf(p) < def.rangeLevel[0] || levelOf(p) > def.rangeLevel[1]) return -1;
  // 名簿の獣（数・獲物の台帳）は始まりの土地の分なので、巣もその中だけ（世界じゅうの洞窟から選ぶと、人のいない遠くへ散る）
  if (!inHomeland(p)) return -1;
  // 巣は生息域の中の洞窟・遺跡にだけ作れる
  if (!inHabitat(kind, p.x, p.y)) return -1;
  if (p.nest) {
    if (p.nest.kind !== kind || w.apex) return -1;
    if (denResidents(state, p).length >= MAX_RESIDENTS) return -1;
  }
  const prey = Math.max(0, 1 - Math.abs(levelOf(p) - py) * 5);
  const quiet = 1 / (1 + peopleNear(state, p.x, p.y, p.radius + m(state, QUIET_M)).length / 2);
  return 0.5 * prey + 0.5 * quiet + (p.nest ? 0.3 : 0) + 0.05 * spaceHash(p.id, w.id);
}

function settle(state: SimulationWorldState, w: WildIndividual, rng: SeededRandom): void {
  const st = state.space.dens;
  const kind = kindOf(w);
  const py = preyLevel(state, kind);
  let best: PlacePacket | null = null;
  let bs = SETTLE_SCORE;
  for (const p of state.space.places) {
    const s = denScore(state, w, p, py);
    if (s > bs) {
      best = p;
      bs = s;
    }
  }
  if (!best || rng.next() >= SETTLE_CHANCE) return;
  if (!best.nest) {
    best.nest = { kind, since: state.tick, raidedTick: -1, raiderId: null, fedUntil: -1 };
    if (best.kind === 'ruin') st.formedRuin++;
    else st.formedCave++;
    st.byKind[kind] = (st.byKind[kind] ?? 0) + 1;
    notePlace(best, state.tick, 'nested', null, `${THREAT_DEFINITIONS[kind].label}が住み着いた`);
  }
  w.denId = best.id;
  st.settled++;
}

/** 住む個体がいなくなった巣を片付ける（荒らされたばかりなら、人が潰した） */
function settleEmpty(state: SimulationWorldState): void {
  const st = state.space.dens;
  for (const p of state.space.places) {
    if (!p.nest || denResidents(state, p).length > 0) continue;
    const n = p.nest;
    p.nest = null;
    if (n.raidedTick >= 0 && state.tick - n.raidedTick <= RAID_MEMORY) {
      st.cleared++;
      p.shunUntil = state.tick + SHUN_TICKS;
      notePlace(p, state.tick, 'den_cleared', n.raiderId, `${THREAT_DEFINITIONS[n.kind].label}の巣が潰された`);
    } else {
      st.diedOut++;
      notePlace(p, state.tick, 'den_left', null, `${THREAT_DEFINITIONS[n.kind].label}の巣が空になった`);
    }
  }
}

function remember(state: SimulationWorldState, a: WorldAgent, p: PlacePacket, inside: boolean): void {
  const known = a.spatial.dens;
  const since = p.nest!.since;
  if (known.get(p.id) === since) return;
  known.delete(p.id);
  known.set(p.id, since);
  if (known.size > KNOWN_DENS_MAX) known.delete(known.keys().next().value as number);
  const st = state.space.dens;
  if (inside) {
    st.tracesNoticed++;
    // 痕跡は場所の履歴にも残る（巣ごとに最初の1回）
    if (!p.history.some((e) => e.kind === 'trace' && e.tick >= since)) notePlace(p, state.tick, 'trace', a.id, '獣の寝床と食い残しの跡');
  } else st.signsNoticed++;
}

/** 巣にいる獣が、縄張りに入った人へ向かうか */
function provoked(state: SimulationWorldState, p: PlacePacket, w: WildIndividual, close: boolean): boolean {
  const n = p.nest!;
  if (state.tick - n.raidedTick <= PROVOKED && n.raidedTick >= 0) return true;
  if (n.fedUntil > state.tick) return false;
  return close || w.hunger > SORTIE_HUNGER;
}

/** 毎ティック（脅威の前）：住み着く・去る・兆候に気づかせる・縄張りの人へ向かう */
export function processDens(state: SimulationWorldState, rng: SeededRandom): void {
  const st = state.space.dens;
  if (state.tick % ECOLOGY_MACRO_TICK === 0) {
    for (const w of state.wild.roster) {
      if (w.out) continue;
      const den = denPlace(state, w.denId);
      if (w.denId !== null && !den) w.denId = null;
      if (den && peopleNear(state, den.x, den.y, territoryOf(state, den)).length >= NOISY && rng.next() < LEAVE_CHANCE) {
        w.denId = null;
        st.vacated++;
      }
      if (w.denId === null) settle(state, w, rng);
    }
  }
  if (state.tick % CHANCE_INTERVAL === 0) settleEmpty(state);
  const cap = scaleCount(state.scale, MAX_THREATS);
  for (const p of state.space.places) {
    if (!p.nest) continue;
    const terr = territoryOf(state, p);
    const near = peopleNear(state, p.x, p.y, p.radius + Math.max(m(state, SIGN_M), terr));
    if (near.length === 0) continue;
    let inTerritory = false;
    let close = false;
    for (const a of near) {
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d <= p.radius + m(state, SIGN_M)) remember(state, a, p, d <= p.radius);
      if (d > terr) continue;
      inTerritory = true;
      if (d <= p.radius + m(state, GUARD_M)) close = true;
      if ((a.id + state.tick) % CHANCE_INTERVAL === 0 && a.spatial.dens.get(p.id) === p.nest.since) noteChance(state, a, 'den', false);
      // 巣を荒らすと決めた人が縄張りに入った：巣の獣が気づく
      if (a.spatial.raidUntil > state.tick) noticeRaider(state, p, a);
    }
    if (!inTerritory) continue;
    for (const w of denResidents(state, p)) {
      if (w.out || state.threats.length >= cap || !provoked(state, p, w, close) || rng.next() >= SORTIE_CHANCE) continue;
      launchFromDen(state, w, p);
      st.sorties++;
      if (p.nest.raidedTick >= 0 && state.tick - p.nest.raidedTick <= PROVOKED) bumpThreatSpace(state, '巣:荒らす人に気づいた獣が出てきた（頭）');
    }
  }
}

/** 巣から出た獣に襲われた（同じ獣の続けての傷は1件に数える） */
export function noteDenAttack(state: SimulationWorldState, a: WorldAgent, denId: number): void {
  const st = state.space.dens;
  st.attacks++;
  const p = denPlace(state, denId);
  if (!p || Math.hypot(a.x - p.x, a.y - p.y) > territoryOf(state, p) || !isSocialBeing(a)) return;
  st.attacksInTerritory++;
  // 縄張りの中で襲われた人は、獣がどこから来たかを知る
  remember(state, a, p, false);
  noteChance(state, a, 'den', true);
  spatialFailure(state, a, 'den');
}

/** 気づいている、いちばん近い巣（届く距離の中） */
function nearestKnownDen(state: SimulationWorldState, a: WorldAgent): PlacePacket | null {
  let best: PlacePacket | null = null;
  let bd = m(state, REACH_M);
  for (const [id, since] of a.spatial.dens) {
    const p = denPlace(state, id);
    if (!p || p.nest!.since !== since) continue;
    const d = Math.hypot(p.x - a.x, p.y - a.y) - p.radius;
    if (d < bd) {
      best = p;
      bd = d;
    }
  }
  return best;
}

const fighter = (a: WorldAgent): boolean => a.workCapacity > 0 && (a.job === 'mercenary' || a.hasWeapon || isHunter(a));

export function denCandidates(state: SimulationWorldState, a: WorldAgent, list: { factor: FactorId; counter: CountermeasureId; score: number }[]): void {
  const s = a.spatial;
  list.push({ factor: 'den_near', counter: 'avoid_den', score: s.avoidDenUntil > state.tick ? 0.1 : 0.55 });
  // 闘える人ほど、巣を潰せば済むと考える
  list.push({ factor: 'den_alive', counter: 'clear_den', score: s.raidUntil > state.tick ? 0.1 : fighter(a) ? 0.7 : 0.25 });
  // 蓄えのある人は、獣を満たしておけば襲われないと考えることもある
  list.push({ factor: 'den_hungry', counter: 'leave_offering', score: heldFood(a) >= OFFER_FOOD ? 0.4 : 0.1 });
}

/**
 * 対策：巣を潰しに行くと決める（raidUntil の間、脅威に向かう側になる）。巣の獣が荒らしに気づくのは、荒らす人が実際に縄張りに入った時だけ
 * （noticeRaider。いま縄張りの中にいればその場で、そうでなければ processDens で入った時）。気づいた獣は既存の向かい方（provoked・SORTIE_CHANCE）で
 * 一頭ずつ出てくる。決めた瞬間に、遠くの巣の全ての獣を出撃させることはしない（2026-12-20 脅威・空間の塊）
 */
export function raidDen(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  const p = nearestKnownDen(state, a);
  if (!p || a.energy < RAID_ENERGY || a.workCapacity <= 0) return false;
  a.spatial.raidUntil = until;
  state.space.dens.raids++;
  const inside = Math.hypot(a.x - p.x, a.y - p.y) <= territoryOf(state, p);
  bumpThreatSpace(state, `巣:荒らすと決めた（${inside ? 'いま縄張りの中' : '縄張りの外。獣はまだ気づかない'}）`);
  if (inside) noticeRaider(state, p, a);
  return true;
}

/** 巣の獣が、縄張りに入った荒らす人に気づいた */
function noticeRaider(state: SimulationWorldState, p: PlacePacket, a: WorldAgent): void {
  const n = p.nest!;
  if (n.raiderId === a.id && state.tick - n.raidedTick <= PROVOKED) return;
  n.raidedTick = state.tick;
  n.raiderId = a.id;
  notePlace(p, state.tick, 'raided', a.id, '巣を荒らしに来た');
  bumpThreatSpace(state, '巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる）');
}

/**
 * 対策：巣の近く（縄張りの中）に食べ物を置く。置けるのは、いま縄張りの中にいる人だけ。置いた時に巣にいる獣（出ていない個体）だけが食べて飢えが和らぎ、
 * 満たされている間は縄張りの人へ向かって来ない。遠くから手元の食料を減らして巣の獣を満たすことはしない（2026-12-20 脅威・空間の塊）
 */
export function leaveOffering(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  const p = nearestKnownDen(state, a);
  if (!p || heldFood(a) < OFFER_FOOD) return false;
  if (Math.hypot(a.x - p.x, a.y - p.y) > territoryOf(state, p)) {
    bumpThreatSpace(state, '巣:供え物を置けなかった（縄張りの外にいる）');
    return false;
  }
  if (takeFood(a.larder, OFFER_FOOD) <= 0) return false;
  let ate = 0;
  for (const w of denResidents(state, p)) {
    if (w.out) continue;
    w.hunger = Math.max(0, w.hunger - OFFER_RELIEF);
    ate++;
  }
  p.nest!.fedUntil = Math.max(p.nest!.fedUntil, until);
  state.space.dens.offerings++;
  bumpThreatSpace(state, `巣:供え物を置いた（縄張りの中で。巣にいた獣 ${ate > 0 ? 'あり' : 'なし'}）`);
  if (ate > 0) bumpThreatSpace(state, '巣:供え物を巣にいた獣が食べた（頭数の延べ）', ate);
  return true;
}

/** 巣の縄張りを避けると決めた人の歩み（知っている巣だけ） */
export function avoidDens(state: SimulationWorldState, a: WorldAgent, dx: number, dy: number): { ux: number; uy: number; stop: boolean } | null {
  if (a.spatial.avoidDenUntil <= state.tick || a.spatial.dens.size === 0) return null;
  const edge = m(state, 150);
  for (const [id, since] of a.spatial.dens) {
    const p = denPlace(state, id);
    if (!p || p.nest!.since !== since) continue;
    const r = territoryOf(state, p);
    const ox = a.x - p.x;
    const oy = a.y - p.y;
    const d = Math.hypot(ox, oy);
    if (d >= r && !(d < r + edge && Math.hypot(ox + dx, oy + dy) < r)) continue;
    state.space.dens.avoidedSteps++;
    if (d >= r) return { ux: 0, uy: 0, stop: true };
    return d > 1e-6 ? { ux: ox / d, uy: oy / d, stop: false } : { ux: 1, uy: 0, stop: false };
  }
  return null;
}
