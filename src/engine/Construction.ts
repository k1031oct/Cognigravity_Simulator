/**
 * 施設を建てる（性質定義 9-1）
 *
 * 施設の場所と種類は、営みの繰り返しから結晶化する（Venues）。建てるのは、結晶化した施設に建物を与えること。
 * 固定の候補地はなく、建物は結晶化した場所に建つ。建てたいと思うのは、住まいの近くの施設をよく使う次の人：
 *   酒場     … 時を共にする場を求める人（w4 の高い人）
 *   市       … 商いで栄えたい人（商人・仲介屋・運ぶ担い手、または「商いで栄える未来」を目的にする人）
 *   工房     … 作り方を知る職人
 *   診療所   … 塩化（濁りの毒）に苦しむ人、塩剥ぎ師、またはその仲間
 *   詰所     … 取り残された時に、仲間を案じる人（w4 の高い人）
 *   祈りの場 … 霧の毒で声を失った人、または「霧の静けさに還る未来」を目的にする人
 * 建てると決めた人は、建てる手間賃（塩貨）を預け、材（黒木材）は倉庫から集める。足りなければ自分で採取の依頼を出す。
 * 手を動かすのは建築家・大工：建築の予定がある間、大工の職は求められ（JobAssignment）、大工は現場へ通って手間を積む。
 * 建ち上がると、建てた人・大工が出来事として語られる。建物はマテリアルの疲労（霧・潮・濁り・高低差・経年・使う人）で傷み、崩れれば建物はなくなる（space/Fatigue）（施設そのものは営みが続く限り残る）。
 */

import { useOwn, waitingForSupply, lostWithoutOwner } from './OwnedStock';
import { noteDemand } from './JobDemand';
import { infoDistance } from '../data/informationChannels';
import { raiseBuilding } from './space/PlacePackets';
import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Building, BuildingKind, BuildProject } from '../models/SocialTypes';
import type { FacilityId } from '../models/types';
import type { Venue } from '../models/VenueTypes';
import { venueAt, venueFor } from './Venues';
import { genericName, venueDescriptor } from '../models/ItemNaming';
import { personName } from '../data/organizations';
import { metersToNorm } from '../data/worldScale';
import { purposeOf } from './CommunityPatterns';
import { knowsRecipe } from './InformationPropagation';
import { reportDeed } from './Renown';
import { postPersonalQuest } from './QuestBoard';
import { satisfyDesire } from './Desires';

const REVIEW_TICKS = 20;
/** 建てる手間賃（建てる人が預け、建ち上がったら大工で分ける）・要る材・要る手間 */
const BUILD_FEE = 6;
const MATERIALS_NEEDED = 6;
const LABOR_NEEDED = 60;

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

const PURPOSE_TEXT: Record<BuildingKind, string> = {
  tavern: '時を共にする場がほしい',
  market: '商いの場がほしい',
  workshop: '作る場がほしい',
  clinic: '塩化を治す場がほしい',
  bellpost: '霧で迷う仲間を導く場がほしい',
  shrine: '霧の毒を鎮める場がほしい',
};

/** その人がいま建物を与えたい施設（住まいから通える、まだ建物のない結晶化した施設。なければ null） */
function wantsToBuild(state: SimulationWorldState, a: WorldAgent): Venue | null {
  const purpose = purposeOf(state, a);
  const open = (kind: BuildingKind): Venue | null => {
    const v = venueFor(state, a, kind);
    return v && !v.built ? v : null;
  };
  const pick = (kind: BuildingKind, wants: boolean): Venue | null => (wants ? open(kind) : null);
  return (
    pick('tavern', a.w[3] > 0.3) ??
    pick('market', a.job === 'merchant' || a.job === 'broker' || a.carrier || purpose === 'future_trade') ??
    pick('workshop', knowsRecipe(state, a)) ??
    pick('clinic', a.saltLevel >= 25 || a.job === 'salt_scraper' || purpose === 'relieve_poison') ??
    pick('bellpost', a.w[3] > 0.3 && a.cycleState === 'stranded') ??
    pick('shrine', a.isMute || purpose === 'future_mist')
  );
}

/** 毎ティック呼ぶ */

export function processConstruction(state: SimulationWorldState): void {
  if (state.tick % REVIEW_TICKS === 13) reviewConstruction(state);
  // 大工は毎ティック現場で手間を積む
  for (const p of state.buildProjects) {
    if (p.materials < p.materialsNeeded) continue;
    const near = metersToNorm(state.scale, 40) + 0.03;
    for (const a of state.agents) {
      if (a.job !== 'builder' || a.task?.kind !== 'build' || a.task.refId !== p.id) continue;
      if (Math.hypot(a.x - p.x, a.y - p.y) <= near) {
        p.labor += a.workCapacity;
        if (!p.builderIds.includes(a.id)) p.builderIds.push(a.id);
      }
    }
  }
  for (const p of [...state.buildProjects]) if (p.labor >= p.laborNeeded) complete(state, p);
}

function reviewConstruction(state: SimulationWorldState): void {
  const humans = state.agents.filter(isSocialBeing);
  const byId = new Map(humans.map((a) => [a.id, a]));
  // 建てると決める（同じ施設の建築は一つだけ）
  for (const a of humans) {
    if (!isAdult(a) || a.wealth < BUILD_FEE * 1.5) continue;
    const venue = wantsToBuild(state, a);
    if (!venue || state.buildProjects.some((p) => p.kind === venue.kind && p.x === venue.x && p.y === venue.y)) continue;
    const kind = venue.kind;
    a.wealth -= BUILD_FEE;
    a.dayExemptLoss += BUILD_FEE;
    state.buildProjects.push({
      id: state.nextSocialId++,
      kind,
      ownerId: a.id,
      purpose: PURPOSE_TEXT[kind],
      x: venue.x,
      y: venue.y,
      materialsNeeded: MATERIALS_NEEDED,
      materials: 0,
      laborNeeded: LABOR_NEEDED,
      labor: 0,
      startedTick: state.tick,
      fee: BUILD_FEE,
      builderIds: [],
    });
    state.socialStats.projectsStarted++;
  }
  for (const p of state.buildProjects) {
    // 材は建てる人の手元から運ぶ。足りなければ本人が買い付けに出て（Carrying の supply）、採取の依頼も出す（倉庫はない）
    const owner = byId.get(p.ownerId);
    if (owner && p.materials < p.materialsNeeded && !waitingForSupply(state, owner)) p.materials += useOwn(state, owner, 'materials', p.materialsNeeded - p.materials, 'build');
    if (p.materials < p.materialsNeeded && owner && owner.territoryId !== null && !state.quests.some((q) => q.kind === 'gather' && q.targetId === p.id)) {
      postPersonalQuest(state, owner, {
        kind: 'gather',
        territoryId: owner.territoryId,
        targetId: p.id,
        x: Math.min(0.95, Math.max(0.05, p.x + 0.08)),
        y: p.y,
        slots: 2,
        expiresTick: state.tick + 80,
        text: `${PURPOSE_TEXT[p.kind]}：建築の材の採取を依頼`,
      });
    }
    // 大工は、建てる人が知る（接触の記憶がある・見える範囲にいる）大工だけが依頼を受けて現場へ行く
    if (p.materials < p.materialsNeeded || !owner) continue;
    const see = infoDistance(state.scale, 'deedSee');
    for (const a of humans) {
      if (a.job !== 'builder' || (a.task !== null && a.task.kind !== 'build')) continue;
      const known = owner.contacts.some((c) => c.fromId === a.id) || Math.hypot(a.x - owner.x, a.y - owner.y) <= see;
      if (!known) continue;
      if (a.task?.kind !== 'build') noteDemand(state, a, 'builder', 1, '受けた依頼', { x: p.x, y: p.y, partner: owner.id });
      a.task = { kind: 'build', refId: p.id, x: p.x, y: p.y, until: state.tick + REVIEW_TICKS + 1, intent: `${venueLabel(state, p)}を建てる` };
    }
  }
}

function complete(state: SimulationWorldState, p: BuildProject): void {
  state.buildProjects = state.buildProjects.filter((x) => x !== p);
  const kind = p.kind as FacilityId;
  const venue = venueAt(state, kind, p.x, p.y);
  if (venue) venue.built = true;
  const builders = p.builderIds.map((id) => state.agents.find((a) => a.id === id)).filter((a): a is WorldAgent => a !== undefined);
  for (const b of builders) {
    b.wealth += p.fee / Math.max(1, builders.length);
    if (b.task?.kind === 'build') b.task = null;
    satisfyDesire(state, b, 'complete');
  }
  // 手間賃を受け取る大工がいなければ、建てた人へ戻す（倉庫はない）
  if (builders.length === 0) {
    const owner = state.agents.find((a) => a.id === p.ownerId);
    if (owner) owner.wealth += p.fee;
    else lostWithoutOwner(state, '建築の手間賃', p.fee);
  }
  state.buildings.push({ id: p.id, kind: p.kind, ownerId: p.ownerId, builderIds: [...p.builderIds], x: p.x, y: p.y, builtTick: state.tick, wear: 0, fatigue: 0, sign: 0, noticedSign: 0, purpose: p.purpose });
  state.socialStats.buildingsBuilt++;
  const label = venue?.name ?? venueLabel(state, p);
  // 建った建物は、霧と風を遮る区画になる（engine/space/PlacePackets）
  raiseBuilding(state, state.buildings[state.buildings.length - 1], label);
  const owner = state.agents.find((a) => a.id === p.ownerId);
  if (owner) {
    satisfyDesire(state, owner, 'complete');
    satisfyDesire(state, owner, 'remain');
  }
  const who = owner ? `${personName(state.worldSeed, owner.id)}（#${owner.id}）` : '今はいない人';
  const by = builders.length > 0 ? `大工${builders.map((b) => `#${b.id}`).join('・')}の手で` : '';
  const text = `🏗️【施設の建立：${label}】「${p.purpose}」と願った${who}が建てると決め、${by}${label}の建物が建ち上がりました。`;
  appendWorldLog(state, text, 'text-amber-200');
  if (owner) reportDeed(state, owner, 'founding', 2, text, { alsoAbout: builders.slice(0, 2).map((b) => ({ kind: 'person' as const, id: b.id })) });
}

/** 建物が崩れた（マテリアルの疲労が限界を超えた。space/Fatigue）：施設は建物のない営みに戻る */
export function collapseBuilding(state: SimulationWorldState, b: Building): void {
  {
    state.buildings = state.buildings.filter((x) => x !== b);
    const venue = venueAt(state, b.kind as FacilityId, b.x, b.y);
    if (venue) venue.built = false;
    state.socialStats.buildingsCollapsed++;
  }
}

/** 建築の現場の呼び名（結晶化した施設の名、なければ形と機能の一般名） */
function venueLabel(state: SimulationWorldState, p: BuildProject): string {
  return venueAt(state, p.kind as FacilityId, p.x, p.y)?.name ?? genericName(venueDescriptor(p.kind as FacilityId, p.x, p.y));
}
