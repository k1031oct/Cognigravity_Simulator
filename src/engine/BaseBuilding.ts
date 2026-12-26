/**
 * 異種の組（山の民と海の民）の拠点づくり：Family.ensureBase の family 経路を、現地の既存建材で最後までつなぐ（第1段階の追加修正）
 *
 * 決める（Family.ensureBase の既存の drive と建築地の式）→ 歩く → 採る → 運ぶ → 置く → 建てる。
 *  - 一度建てると決めたら、建築地と「その組の拠点づくり」を本人の記憶（WorldAgent.basePlan）として持つ。ensureBase の drive は引き直さない
 *  - 材は、既存の住まいの建材 materials（Exposure.DWELLING_MATERIAL.human＝黒木材）。故郷の材（霧吸い苔・塩晶珊瑚）は使わない
 *  - 材の場所への行き方は、本人の今いる所と data/biomes の帯域だけ（Harvesting.reachableBands に材の帯域が含まれるまで、四方で最も近い材の帯域の所へ。Geography.nearestInBands。
 *    押す力が止まる距離の内でまだ手が届かない時は、その所の少し先を目指す。aimAt）。
 *    生態系のパッチや残量は見ない。既に手の届く帯域に材の帯が含まれていれば、余分な旅はしない
 *  - 採るのは本人が材の帯に着いた（reachableBands に含まれる）Tickだけ、harvestProduct で生態系の台帳から実際に減らす。生態系のパッチの帯域内のx位置は未接続（従来どおり）
 *  - 運ぶのは space/Load の既存の持てる重さ（carryCapKg・fitLoad・MATERIAL_UNIT_KG）の中。持ちきれなければ持てる分だけ持って往復を重ねる。荷は loadKg・歩みの重さに入る
 *  - 置いた材は BaseSite として建築地に残り、その建築地の建築にだけ使う。建てるのは、材が揃い、建てる本人が建築地から Venues.AT_VENUE_M 以内にいる時だけ
 *  - 担い手は伴侶のどちらか実際に動ける者。体力の高い側を第一候補に保つが、動けない時は他方が担う。荷を持つ往復の途中では交代しない
 *  - 総量は従来のまま：必要な材 DWELLING_MIN・採る手間 DWELLING_EFFORT・体力の費え DWELLING_ENERGY は、往復に分けても採った手間に比例して払う
 * 同種の組（kin）：建てる本人が建築地から AT_VENUE_M より遠い時は、本人だけが建築地を覚え、既存の移動で歩いて、着いたら1度だけ buildDwellingAt を試みる（材の往復はない）。
 * 終わりの扱いは異種と同じで、測定は「同種:」の欄に分ける。
 * 乱数は使わない。測定は BaseBuildMeter（判断には戻さない）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Point2D } from '../models/types';
import type { BasePlan, BaseSite } from '../models/BaseBuildTypes';
import type { EcoProduct } from '../data/ecologyAndIndustries';
import { type BandId } from '../data/biomes';
import { bandAt, nearestInBands } from '../models/Geography';
import { getSpeciesDefinition, harvestProduct, isPatchDepleted } from '../models/EcosystemGrid';
import { TARGET_PUSH_STOP } from '../models/AgentInteraction';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from '../models/NativeSocialLife';
import { DWELLING_EFFORT, DWELLING_ENERGY, DWELLING_MATERIAL, DWELLING_MIN, buildDwellingAt, newDwelling } from './Exposure';
import { TRIP_TICKS } from './SelfProvision';
import { reachableBands } from './Harvesting';
import { bandsAim } from './NoWay';
import { isAt } from './Venues';
import { MATERIAL_UNIT_KG, carryCapKg, fitLoad, loadKg, noteHaul } from './space/Load';
import { bump, whyNotAdvanced } from './BaseBuildMeter';
import { headingToRest } from '../models/AgeRest';
import { noteLeak } from './LeakMeter';
import { baseOf, moveIn } from './Family';
import { perceivesPerson } from './InterpreterSense';
import { noteKinRead } from './KinReadMeter';

/** 材の量の端数（これ以下は「足りている・0」とみなす） */
const EPS = 1e-6;

/** 異種の拠点の必須材：既存の住まいの建材 materials（人間の住まいの材と同じ定義）。故郷の材の運搬は必須にしない */
export const crossBaseMaterial = (): EcoProduct => DWELLING_MATERIAL.human;

/** 材の帯域（data の種の定義から。生態系のパッチや残量は見ない） */
function materialBands(state: SimulationWorldState): BandId[] {
  const m = crossBaseMaterial();
  const out = new Set<BandId>();
  for (const sp of state.ecosystem.species) {
    const d = getSpeciesDefinition(sp.speciesId);
    if (d.product === m) out.add(d.band);
  }
  return [...out];
}

const inReach = (a: WorldAgent, bands: readonly BandId[]): boolean => reachableBands(a).some((b) => bands.includes(b));

/**
 * 材の帯域の、四方で最も近い所へ歩く目標（地形から引いた帯域の升。Geography.nearestInBands。歩く途中で reachableBands の判定が先に満たされる）。
 * 手の届かないまま押す力が止まらないよう、その所の近くでは少し先を目指す（aimAt）。呼ぶのは手が届いていない時だけ。
 * 着けないと知った材場は除いて選び直す（本人の記憶 noWay。NoWay.bandsAim。2026-12-26 ユーザー判断）。除くとほかに材場がなければ、これまでどおり最も近い所へ
 */
function nearestBandPoint(state: SimulationWorldState, a: WorldAgent, bands: readonly BandId[]): Point2D {
  const p = bandsAim(state, a, bands);
  return aimAt(a, bands.includes(bandAt(p.x, p.y)) ? p : nearestInBands(a.x, a.y, bands), false);
}

const siteOf = (state: SimulationWorldState, id: number): BaseSite | undefined => state.baseBuild.sites.find((s) => s.id === id);
/**
 * 相方その人（世界にいれば）。InterpreterSense.personFix の o と同じ扱いで、見えているかの判定（perceivesPerson）と、
 * 範囲外の既存の後段（B-13 の build の moveIn）にだけ渡す。往復の入口（B-08）の判断には使わない（存在・死・状態を確かめない）
 */
const partnerBodyOf = (state: SimulationWorldState, id: number): WorldAgent | undefined => state.agents.find((x) => x.id === id);

/** 実際に動ける者か：既存の生理の線（空腹・体力）を下回らず、老いて葬へ向かわず、採食・帰還の往復の中でなく、閉じ込められていない */
function ableToHaul(a: WorldAgent): boolean {
  return a.energy >= AWAY_MIN_ENERGY && a.satiety >= HUNGRY_NATIVE && !headingToRest(a) && !a.forage && !a.homeward && !a.spatial.trapped;
}

export const hasBasePlan = (a: WorldAgent, b: WorldAgent): boolean => !a.basePlan?.kin && a.basePlan?.partnerId === b.id && b.basePlan?.partnerId === a.id;
/** 同種の組の建築地の記憶が、二人のどちらかに残っているか */
export const hasKinPlan = (a: WorldAgent, b: WorldAgent): boolean =>
  (!!a.basePlan?.kin && a.basePlan.partnerId === b.id) || (!!b.basePlan?.kin && b.basePlan.partnerId === a.id);

/** 建築地の記録を1つ作る（組は id の小さい順） */
function newSite(state: SimulationWorldState, p: WorldAgent, q: WorldAgent, x: number, y: number, moved: boolean): BaseSite {
  const bb = state.baseBuild;
  const lo = p.id < q.id ? p : q;
  const hi = lo === p ? q : p;
  const site: BaseSite = {
    id: bb.nextSiteId++, a: lo.id, b: hi.id, speciesA: lo.species, speciesB: hi.species, x, y, band: bandAt(x, y), decidedTick: state.tick, moved,
    units: 0, placed: 0, consumed: 0, stray: 0, trips: 0, delivered: 0, lastCarrier: -1, handovers: 0, builtTick: -1, endTick: -1, endReason: '',
  };
  bb.sites.push(site);
  return site;
}

/** Family.ensureBase が建てると決めた時：建築地と拠点づくりを二人の記憶として持つ（その場では建てない） */
export function beginCrossBase(state: SimulationWorldState, mother: WorldAgent, father: WorldAgent, x: number, y: number, moved: boolean): void {
  const bb = state.baseBuild;
  for (const p of [mother, father]) if (p.basePlan) endPlan(state, p, '新しい決定で置き換わった');
  const site = newSite(state, mother, father, x, y, moved);
  for (const [p, q] of [[mother, father], [father, mother]] as const) {
    p.basePlan = { siteId: site.id, partnerId: q.id, x, y, decidedTick: state.tick, trip: null, carry: 0, advanced: state.tick, kin: false };
  }
  bump(state, 'decided');
  bump(state, `decided:帯${site.band}`);
  bb.samples.siteY.push(y);
}

/** 同種の組：建てる本人が建築地から離れている時、本人だけが建築地を覚える（相方は場所を選んでいないので持たない） */
export function beginKinBase(state: SimulationWorldState, builder: WorldAgent, partner: WorldAgent, x: number, y: number, moved: boolean): void {
  if (builder.basePlan) endPlan(state, builder, '新しい決定で置き換わった');
  const site = newSite(state, builder, partner, x, y, moved);
  builder.basePlan = { siteId: site.id, partnerId: partner.id, x, y, decidedTick: state.tick, trip: null, carry: 0, advanced: state.tick, kin: true };
  bump(state, '同種:決めた');
}

/**
 * 同種の組の建築地へ歩く一歩（HumanBehavior の伴侶のいる枝から毎Tick呼ぶ）。歩くなら行き先、そうでなければ null。
 * 着いていれば1度だけ建てる。時間の限りは maintainBasePlans が見る（体が動けず、務め・自給でここへ届かない間も打ち切れるように）
 */
export function advanceKinBase(state: SimulationWorldState, a: WorldAgent): Point2D | null {
  const plan = a.basePlan;
  if (!plan?.kin || a.partnerId !== plan.partnerId) return null;
  if (!ableToHaul(a)) {
    bump(state, '同種:体が動けず進まなかったTick');
    return null;
  }
  plan.advanced = state.tick;
  if (!isAt(state, a, plan)) {
    bump(state, '同種:歩いたTick');
    a.intent = '決めた拠点の建築地へ歩く';
    return aimAt(a, plan, false);
  }
  bump(state, '同種:着いた');
  bump(state, '同種:着くまでのTick（計）', state.tick - plan.decidedTick);
  const site = siteOf(state, plan.siteId);
  const d = buildDwellingAt(state, a, plan.x, plan.y, 'family');
  if (!d) {
    state.family.baseBuildFailed++;
    endPlan(state, a, '着いたが建てられなかった（材）');
    return null;
  }
  const partner = partnerBodyOf(state, plan.partnerId);
  moveIn(a, d);
  if (partner) moveIn(partner, d);
  state.family.basesBuilt++;
  if (site?.moved) state.family.basesMoved++;
  if (site) site.builtTick = state.tick;
  bump(state, '同種:建った');
  endPlan(state, a, '建った');
  return null;
}

/** 拠点づくりの記憶を終える。背負っていた材は、その場（建築地の外）に落ちた分として残す（物は消えも増えもしない） */
function endPlan(state: SimulationWorldState, a: WorldAgent, reason: string): void {
  const plan = a.basePlan;
  if (!plan) return;
  const site = siteOf(state, plan.siteId);
  if (plan.carry > 0 && site) {
    site.stray += plan.carry;
    bump(state, 'stray:units', plan.carry);
    bump(state, `stray:${reason}`, plan.carry);
  }
  if (plan.trip) bump(state, `trip:終えられず記憶が終わった:${plan.trip.phase === 'out' ? '往路' : '復路'}:${reason}`);
  if (plan.kin) bump(state, `同種:終わり:${reason}`);
  plan.carry = 0;
  plan.trip = null;
  a.basePlan = null;
  if (site && site.endTick < 0) {
    site.endTick = state.tick;
    site.endReason = reason;
  }
}

/** 亡くなる直前（Inheritance.inheritOnDeath）：背負っていた材は、その場に落ちた分として建築地の記録に残す */
export function dropBaseLoadOnDeath(state: SimulationWorldState, a: WorldAgent): void {
  const plan = a.basePlan;
  if (!plan) return;
  bump(state, plan.kin ? '同種:dead:拠点づくりの記憶を持っていた' : 'dead:拠点づくりの記憶を持っていた');
  if (plan.carry > 0) bump(state, 'dead:材を背負っていた');
  endPlan(state, a, '死');
}

/** 拠点づくりの往復の途中か（家族の夜の帰還が、進行中の往復に先を譲るために読む。読むだけ） */
export const hasBaseTrip = (a: WorldAgent): boolean => !!a.basePlan?.trip;

/** 毎ティック（processFamilies）：伴侶を失った・既存の拠点ができた記憶を終え、往復の途中で届かなかったTickの理由を数える */
export function maintainBasePlans(state: SimulationWorldState): void {
  let byId: Map<number, WorldAgent> | null = null;
  for (const a of state.agents) {
    const plan = a.basePlan;
    if (!plan) continue;
    byId ??= new Map(state.agents.map((x) => [x.id, x]));
    const partner = byId.get(plan.partnerId);
    if (!partner) {
      endPlan(state, a, '死（伴侶が亡くなった）');
      continue;
    }
    if (a.partnerId !== plan.partnerId || partner.partnerId !== a.id) {
      endPlan(state, a, '伴侶の喪失（別れ・伴侶でなくなった）');
      continue;
    }
    // 伴侶の拠点は、いま本人が伴侶を知覚している時だけ読む（自分の拠点は自分の記録）
    let shared = baseOf(a);
    if (!shared) {
      const seesPartner = perceivesPerson(state, a, partner);
      noteKinRead(state, 'BaseBuilding:伴侶の拠点（計画の終わり）', seesPartner ? '知覚' : '読まなかった', !seesPartner && baseOf(partner) !== null);
      if (seesPartner) shared = baseOf(partner);
    }
    if (shared) {
      endPlan(state, a, '既存の拠点を共有');
      continue;
    }
    if (plan.kin) {
      bump(state, '同種:記憶を持つ人のTick');
      // 時間の限りは自給の往復と同じ TRIP_TICKS。超えれば覚えを終え、B-04 の決定へ戻る
      if (state.tick - plan.decidedTick > TRIP_TICKS) {
        endPlan(state, a, isAt(state, a, plan) ? '建築地にいたが建てられないまま時間切れ' : '建築地に着けなかった（時間切れ）');
        continue;
      }
      if (plan.advanced !== state.tick) bump(state, `同種:進まなかったTick:${a.provision ? '自給の往復' : a.task ? '務め' : 'その他'}`);
      continue;
    }
    bump(state, 'plan:記憶を持つ人のTick');
    if (plan.trip || plan.carry > 0) {
      bump(state, `trip:往復中のTick:${plan.trip?.phase === 'out' ? '往路' : '復路'}`);
      if (plan.advanced !== state.tick) bump(state, `trip:届かなかったTick:${whyNotAdvanced(a)}`);
    } else if (plan.advanced !== state.tick) bump(state, `plan:往復していない間に行動へ届かなかったTick:${whyNotAdvanced(a)}`);
  }
}

/**
 * 行き先 to へ着いたとみなすまで歩く目標：押す力が止まる距離（TARGET_PUSH_STOP）の内でもまだ着いていなければ（arrived が偽）、行き先の少し先を目指す。
 * arrived は行き先ごとの判定（建築地は AT_VENUE_M 以内の isAt、材の帯域は手の届く inReach）
 */
export function aimAt(a: WorldAgent, to: Point2D, arrived: boolean): Point2D {
  const dx = to.x - a.x;
  const dy = to.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d > 0 && d <= TARGET_PUSH_STOP && !arrived) {
    return { x: to.x + (dx / d) * TARGET_PUSH_STOP, y: to.y + (dy / d) * TARGET_PUSH_STOP };
  }
  return { x: to.x, y: to.y };
}

/**
 * 伴侶のいる山の民・海の民の「結ばれた場所・拠点・見えた伴侶」の留まり方（AgentBehavior）の中で、毎Tick呼ぶ。
 * 拠点づくりの記憶があり、この本人が実際に動けて担い手なら、往復の行き先（目標座標）を返す。そうでなければ null（既存の留まり方のまま）
 */
export function advanceBasePlan(state: SimulationWorldState, a: WorldAgent): Point2D | null {
  const plan = a.basePlan;
  if (!plan || plan.kin) return null;
  // B-08 の入口は本人の側だけで決める（2026-12-21 Muse 判断）：本人の計画（記憶）・本人の伴侶の記録・本人の体（ableToHaul）。
  // 相方は、本人の計画に残る partnerId と本人の伴侶の記録 a.partnerId の突き合わせだけ（世界の一覧から相方を引いて存在・死・状態を確かめない）。
  // 建築地は、台帳（state.baseBuild.sites の endTick 等）を入口では読まない（建築地を知覚・記憶する既存の経路がないため使わない）。
  // 相方を知覚も記憶もできない時は、自分の計画と体で判断する（2026-12-19 決定A。担い手 isCarrierNow の既存の扱い）
  if (a.partnerId !== plan.partnerId) {
    bump(state, 'entry:本人の伴侶の記録が計画の相方と違う（入らない）');
    return null;
  }
  // 実際に動けない（既存の生理の線の下・老い・採食の往復中）なら進めない。往復の途中なら荷を持ったまま、既存の留まり方に任せる
  if (headingToRest(a)) noteLeak(state, '拠点づくり:老い', '本人の体（AgeRest.headingToRest）から動けないとした');
  if (!ableToHaul(a)) {
    bump(state, `entry:本人の体が動けない（ableToHaul 偽）:${a.genesis}`);
    return null;
  }
  // ここから先は入口の後（B-09〜B-13。今回の範囲外の既存の後段）：建築地の記録（材の量・座標）と、相方その人（知覚の判定と建てる時の移り住み）
  const site = siteOf(state, plan.siteId);
  if (!site) return null; // 建築地の記録は消されない（beginCrossBase が作り、削除の経路はない）。型の上の守り
  const partner = partnerBodyOf(state, plan.partnerId);
  // 測定のみ（判断へ戻さない）：入口が世界側の記録を読んでいれば入らなかったTick
  bump(state, `entry:入った:${a.genesis}`);
  if (site.endTick >= 0) bump(state, 'entry:測定のみ:建築地の記録は終わっていたが、本人は知らずに入った');
  if (!partner) bump(state, 'entry:測定のみ:相方は世界にいなかったが、本人は知らずに入った');
  plan.advanced = state.tick;

  const trip = plan.trip;
  if (trip?.phase === 'back') {
    if (isAt(state, a, site)) {
      place(state, a, plan, site);
      a.intent = '拠点の建築地に材を置いた';
      return null;
    }
    a.intent = plan.carry > 0 ? '黒木材を拠点の建築地へ運ぶ' : '材を採れず、拠点の建築地へ戻る';
    return aimAt(a, site, isAt(state, a, site));
  }
  const bands = materialBands(state);
  if (trip?.phase === 'out') {
    if (!inReach(a, bands)) {
      a.intent = '拠点の材（黒木材）を採りに、材の帯域へ歩く';
      return nearestBandPoint(state, a, bands);
    }
    if (trip.arrived < 0) {
      trip.arrived = state.tick;
      bump(state, 'trip:材の帯に着いた');
      bump(state, `trip:材の帯に着いた:${a.species}`);
      state.baseBuild.samples.outTicks.push(state.tick - trip.start);
    }
    gather(state, a, plan, site, trip, bands);
    a.intent = '黒木材を採り、拠点の建築地へ戻る';
    return aimAt(a, site, isAt(state, a, site));
  }
  // 往復していない：材が揃っていれば建てる（建築地に着いている時だけ）。揃っていなければ、担い手なら往復を始める
  const need = DWELLING_MIN - site.units;
  if (need <= EPS) {
    if (isAt(state, a, site)) {
      build(state, a, partner, site);
      return null;
    }
    a.intent = '材の揃った拠点の建築地へ、建てに向かう';
    return aimAt(a, site, isAt(state, a, site));
  }
  if (!isCarrierNow(state, a, partner)) return null;
  const alreadyInReach = inReach(a, bands);
  plan.trip = { phase: 'out', start: state.tick, arrived: -1, harvested: -1, alreadyInReach };
  site.trips++;
  bump(state, 'trip:始めた');
  bump(state, `trip:始めた:${a.species}`);
  bump(state, alreadyInReach ? 'trip:始めた時に既に手の届く帯域に材の帯があった（余分な旅なし）' : 'trip:始めた時は材の帯が手の届く帯域の外だった（歩く）');
  if (site.lastCarrier !== a.id) {
    if (site.lastCarrier !== -1) {
      site.handovers++;
      bump(state, 'trip:担い手の交代');
      bump(state, `trip:担い手の交代:${a.species}へ`);
    }
    site.lastCarrier = a.id;
  }
  a.intent = '拠点の材（黒木材）を採りに出る';
  return alreadyInReach ? { x: a.x, y: a.y } : nearestBandPoint(state, a, bands);
}

/**
 * 往復を始める担い手か：体力の高い側が第一候補。第一候補が動けない（採食・生理の線・老い・帰還等）時は他方が担う。
 * 荷を背負っている往復の途中では交代しない。荷を持っていない（まだ採っていない・空手で戻る）往復なら、動けない運び手に代わって他方が始めてよい
 */
function isCarrierNow(state: SimulationWorldState, a: WorldAgent, partner: WorldAgent | undefined): boolean {
  // 伴侶の計画・体力・動けるかは、いま本人が伴侶を知覚している時だけ読む。知覚できなければ伴侶の様子は分からないので、
  // 自分の記録（自分の計画）と自分の体だけで決める：自分が動ける（advanceBasePlan の ableToHaul を通った）ので自分が担う。
  // 相方が世界にいない（見えるはずがない）時も、知覚できない時と同じ扱い
  const seesPartner = !!partner && perceivesPerson(state, a, partner);
  noteKinRead(state, 'BaseBuilding:伴侶の計画・体力（往復の担い手）', seesPartner ? '知覚' : '読まなかった', !seesPartner);
  if (!seesPartner || !partner) {
    bump(state, 'carrier:伴侶を知覚できず、自分の計画と体で担う');
    bump(state, `carrier:伴侶を知覚できず、自分の計画と体で担う:${a.species}`);
    return true;
  }
  const pp = partner.basePlan;
  const partnerStuck = !ableToHaul(partner) || !pp || pp.advanced < state.tick - 1;
  if (pp && (pp.trip || pp.carry > 0)) {
    if (pp.carry > 0 || !partnerStuck) return false;
    // 伴侶の往復は荷を持たないまま止まっている：その往復は実際には進んでいないので、他方が引き取る
    pp.trip = null;
    bump(state, 'trip:荷を持たない運び手が動けず、往復を他方が引き取った');
    bump(state, `trip:荷を持たない運び手が動けず、往復を他方が引き取った:${a.species}が`);
    return true;
  }
  const first = a.energy > partner.energy || (a.energy === partner.energy && a.id < partner.id) ? a : partner;
  if (first === a) {
    bump(state, 'carrier:第一候補（体力の高い側）が担う');
    return true;
  }
  // 第一候補は伴侶。このTickまでに拠点づくりの行動に届いていて動けるなら任せる。動けない（採食・生理の線・老い等）なら、他方が担う
  if (!partnerStuck) {
    bump(state, 'carrier:第一候補が動けるので任せて待った延べTick');
    return false;
  }
  bump(state, 'carrier:第一候補が動けず、他方が担う');
  bump(state, `carrier:第一候補が動けず、他方が担う:${a.species}`);
  return true;
}

/** 材の帯で採る（本人が帯に着いたTickだけ。生態系の台帳から実際に減らす）。持てる分だけ。採れなければ空手で建築地へ戻る */
function gather(state: SimulationWorldState, a: WorldAgent, plan: BasePlan, site: BaseSite, trip: NonNullable<BasePlan['trip']>, bands: readonly BandId[]): void {
  const material = crossBaseMaterial();
  const reach = reachableBands(a);
  if (!reach.some((b) => bands.includes(b))) {
    bump(state, 'violation:手の届かない所で採ろうとした');
    return;
  }
  trip.harvested = state.tick;
  bump(state, '採取:試み');
  bump(state, `採取:試み:${a.species}`);
  bump(state, `採取:本人の帯域:${bandAt(a.x, a.y)}`);
  bump(state, `採取:建築地の帯域${site.band}から、本人の帯域${bandAt(a.x, a.y)}で採った試み`);
  const need = Math.max(0, DWELLING_MIN - site.units);
  const want = fitLoad(state, a, 'base', need, MATERIAL_UNIT_KG);
  trip.phase = 'back';
  if (want <= EPS) {
    bump(state, '採取:持てない（上限いっぱいで少しも持てず、採らなかった）');
    return;
  }
  if (want < need - EPS) bump(state, '採取:持ちきれず、持てる分だけにした（残りは次の往復）');
  const freeUnits = Math.max(0, carryCapKg(a) - loadKg(state, a)) / MATERIAL_UNIT_KG;
  // 採る手間は DWELLING_EFFORT/DWELLING_MIN の割合（総量は従来のまま）。採れた量が持てる分を越えないよう、手間の上限は持てる量
  const effort = Math.min(want * (DWELLING_EFFORT / DWELLING_MIN), freeUnits);
  const eco0 = materialBiomass(state);
  const got = harvestProduct(state.ecosystem, material, effort, undefined, reach);
  const eco1 = materialBiomass(state);
  a.energy -= (DWELLING_ENERGY * effort) / DWELLING_EFFORT;
  bump(state, '採取:手間の延べ', effort);
  bump(state, '採取:生態系の減った量', eco0 - eco1);
  bump(state, '採取:採れた量（計）', got);
  const bb = state.baseBuild;
  if (got <= EPS) {
    bump(state, '採取:材が枯渇していた（採れた量0）');
    const eco = materialInReach(state, reach);
    bump(state, eco.live > 0 ? '採取:採れた量0（手の届く帯域に枯渇でないパッチはあった）' : '採取:採れた量0（手の届く帯域の材のパッチはすべて枯渇していた）');
    return;
  }
  if (got < effort - 1e-9) bump(state, '採取:最低量不足（手間に対して採れた量が少なかった）');
  plan.carry = got;
  const kg = got * MATERIAL_UNIT_KG;
  const cap = carryCapKg(a);
  const ratio = noteHaul(state, a, 'base', kg);
  bump(state, '採取:採れた件数');
  bump(state, `採取:採れた件数:${a.species}`);
  bump(state, '採取:携行kg（計）', kg);
  bb.samples.got.push(got);
  bb.samples.kg.push(kg);
  bb.samples.ratio.push(ratio);
  (a.species === 'abyssal' ? bb.samples.capAbyssal : bb.samples.capHighlander).push(cap);
  bb.samples.gatherY.push(a.y);
  if (loadKg(state, a) > cap + 1e-6) bump(state, 'violation:持てる上限を越えて携行した');
  if (ratio >= 0.6) bump(state, '採取:上限の6割以上の重い荷');
  if (ratio >= 0.999) bump(state, '採取:上限いっぱいの荷');
}

/** 建築地に材を置く（本人が建築地から AT_VENUE_M 以内にいる時だけここへ届く） */
function place(state: SimulationWorldState, a: WorldAgent, plan: BasePlan, site: BaseSite): void {
  const trip = plan.trip!;
  const bb = state.baseBuild;
  if (!isAt(state, a, site)) {
    bump(state, 'violation:建築地にいないのに置いた');
    return;
  }
  if (plan.carry > 0) {
    site.units += plan.carry;
    site.placed += plan.carry;
    site.delivered++;
    bump(state, 'place:置けた件数');
    bump(state, 'place:置いた量（計）', plan.carry);
    bump(state, 'trip:材を置いて往復が終わった');
    bb.samples.tripTicks.push(state.tick - trip.start);
  } else {
    bump(state, 'trip:空手で建築地へ戻って往復が終わった');
  }
  plan.carry = 0;
  plan.trip = null;
}

/** 建てる：材が揃い、本人が建築地から AT_VENUE_M 以内にいる時だけ。使う材は DWELLING_MIN（建築地の置かれた材から） */
function build(state: SimulationWorldState, a: WorldAgent, partner: WorldAgent | undefined, site: BaseSite): void {
  bump(state, '建築:試み（材が揃い、建築地に在場）');
  if (!isAt(state, a, site)) {
    bump(state, 'violation:建築地にいないのに建てようとした');
    return;
  }
  const d = newDwelling(state, a, site.x, site.y);
  site.units -= DWELLING_MIN;
  site.consumed += DWELLING_MIN;
  moveIn(a, d);
  // 相方が世界にいない時（入口が相方の存在を確かめなくなったため届きうる）は、移り住むのは本人だけ
  if (partner) moveIn(partner, d);
  else bump(state, '建築:相方が世界にいず、本人だけが移り住んだ');
  state.necessities.dwellingsBuilt[a.species]++;
  state.family.basesBuilt++;
  if (site.moved) state.family.basesMoved++;
  site.builtTick = state.tick;
  bump(state, '建築:完成した拠点');
  bump(state, `建築:完成した拠点:建てた人は${a.species}`);
  // 記憶を閉じる（建てたので材の往復はもう要らない）
  site.endTick = state.tick;
  site.endReason = '建った';
  a.basePlan = null;
  if (partner) partner.basePlan = null;
}

/** 測定：生態系の材（黒木材）の総量 */
function materialBiomass(state: SimulationWorldState): number {
  const m = crossBaseMaterial();
  return state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === m ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
}

/** 測定：手の届く帯域の材のパッチの数（枯渇していないもの・全体）。判断には使わない */
function materialInReach(state: SimulationWorldState, reach: readonly number[]): { live: number; all: number } {
  const m = crossBaseMaterial();
  let live = 0;
  let all = 0;
  for (const sp of state.ecosystem.species) {
    const d = getSpeciesDefinition(sp.speciesId);
    if (d.product !== m || !reach.includes(d.band)) continue;
    for (const B of sp.patches) {
      all++;
      if (!isPatchDepleted(d, B)) live++;
    }
  }
  return { live, all };
}
