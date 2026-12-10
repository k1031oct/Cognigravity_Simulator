/**
 * 施設を建てる（性質定義 9-1）
 *
 * 施設は世界のカウンタで自動に現れるのではなく、誰かが目的を持って建てるもの：
 *   酒場     … 時を共にする場を求める人（w4 の高い人）
 *   市場     … 商いで栄えたい人（商人・仲介屋、または「商いで栄える未来」を目的にする人）
 *   工房     … 作り方を知る職人
 *   診療所   … 塩化（濁りの毒）に苦しむ人、またはその仲間
 *   鈴守り詰所 … 白霧で迷う人が重なった土地で、仲間を案じる人（w4 の高い人）
 *   神殿     … 霧の毒で声を失った人、または「霧の静けさに還る未来」を目的にする人
 * 建てると決めた人は、建てる手間賃（塩貨）を預け、材（黒木材）は倉庫から集める。足りなければ自分で採取の依頼を出す。
 * 手を動かすのは建築家・大工：建築の予定がある間、大工の職は求められ（JobAssignment）、大工は現場へ通って手間を積む。
 * 建ち上がると、建てた人・大工が出来事として語られる。使う人がいない間は傷み、崩れれば施設はなくなる。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { BuildingKind, BuildProject } from '../models/SocialTypes';
import type { FacilityId } from '../models/types';
import { FACILITIES } from '../data/worldConstants';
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
/** 傷み：使う人間がいない見直しごとに進み、1 で崩れる */
const WEAR_PER_REVIEW = 0.04;

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

const PURPOSE_TEXT: Record<BuildingKind, string> = {
  tavern: '時を共にする場がほしい',
  market: '商いの場がほしい',
  workshop: '作る場がほしい',
  clinic: '塩化を治す場がほしい',
  bellpost: '霧で迷う仲間を導く場がほしい',
  shrine: '霧の毒を鎮める場がほしい',
};

/** その人がいま建てたい施設（なければ null） */
function wantsToBuild(state: SimulationWorldState, a: WorldAgent): BuildingKind | null {
  const fa = state.facilityActive;
  const purpose = purposeOf(state, a);
  if (!fa.tavern && a.w[3] > 0.3) return 'tavern';
  if (!fa.market && (a.job === 'merchant' || a.job === 'broker' || purpose === 'future_trade')) return 'market';
  if (!fa.workshop && knowsRecipe(state, a)) return 'workshop';
  if (!fa.clinic && (a.saltLevel >= 25 || purpose === 'relieve_poison')) return 'clinic';
  if (!fa.bellpost && state.strandedEvents >= 12 && a.w[3] > 0.3 && a.cycleState === 'stranded') return 'bellpost';
  if (!fa.shrine && (a.isMute || purpose === 'future_mist')) return 'shrine';
  return null;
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
    const kind = wantsToBuild(state, a);
    if (!kind || state.buildProjects.some((p) => p.kind === kind)) continue;
    const def = FACILITIES.find((f) => f.id === kind)!;
    a.wealth -= BUILD_FEE;
    a.dayExemptLoss += BUILD_FEE;
    state.buildProjects.push({
      id: state.nextSocialId++,
      kind,
      ownerId: a.id,
      purpose: PURPOSE_TEXT[kind],
      x: def.rx,
      y: def.ry,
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
    // 材を倉庫から集める。足りなければ建てる人が採取の依頼を出す
    const take = Math.min(state.warehouse.materials, p.materialsNeeded - p.materials);
    if (take > 0) {
      state.warehouse.materials -= take;
      p.materials += take;
    }
    const owner = byId.get(p.ownerId);
    if (p.materials < p.materialsNeeded && owner && owner.territoryId !== null && !state.quests.some((q) => q.kind === 'gather' && q.targetId === p.id)) {
      postPersonalQuest(state, owner, {
        kind: 'gather',
        territoryId: owner.territoryId,
        targetId: p.id,
        x: Math.min(0.95, Math.max(0.05, p.x + 0.08)),
        y: 0.54,
        slots: 2,
        expiresTick: state.tick + 80,
        text: `${PURPOSE_TEXT[p.kind]}：建築の材の採取を依頼`,
      });
    }
    // 大工を現場へ通わせる
    if (p.materials < p.materialsNeeded) continue;
    for (const a of humans) {
      if (a.job !== 'builder' || (a.task !== null && a.task.kind !== 'build')) continue;
      a.task = { kind: 'build', refId: p.id, x: p.x, y: p.y, until: state.tick + REVIEW_TICKS + 1, intent: `${FACILITIES.find((f) => f.id === p.kind)!.name}を建てる` };
    }
  }
  wearBuildings(state, humans.length > 0);
}

function complete(state: SimulationWorldState, p: BuildProject): void {
  state.buildProjects = state.buildProjects.filter((x) => x !== p);
  const kind = p.kind as FacilityId;
  state.facilityActive[kind] = true;
  const builders = p.builderIds.map((id) => state.agents.find((a) => a.id === id)).filter((a): a is WorldAgent => a !== undefined);
  for (const b of builders) {
    b.wealth += p.fee / Math.max(1, builders.length);
    if (b.task?.kind === 'build') b.task = null;
    satisfyDesire(state, b, 'complete');
  }
  if (builders.length === 0) state.warehouse.saltCurrency += p.fee;
  state.buildings.push({ id: p.id, kind: p.kind, ownerId: p.ownerId, builderIds: [...p.builderIds], x: p.x, y: p.y, builtTick: state.tick, wear: 0, purpose: p.purpose });
  state.socialStats.buildingsBuilt++;
  const def = FACILITIES.find((f) => f.id === kind)!;
  const owner = state.agents.find((a) => a.id === p.ownerId);
  if (owner) {
    satisfyDesire(state, owner, 'complete');
    satisfyDesire(state, owner, 'remain');
  }
  const who = owner ? `${personName(state.worldSeed, owner.id)}（#${owner.id}）` : '今はいない人';
  const by = builders.length > 0 ? `大工${builders.map((b) => `#${b.id}`).join('・')}の手で` : '';
  const text = `🏗️【施設の建立：${def.name}】「${p.purpose}」と願った${who}が建てると決め、${by}${def.name}が建ち上がりました。`;
  appendWorldLog(state, text, 'text-amber-200');
  if (owner) reportDeed(state, owner, 'founding', 2, text, { alsoAbout: builders.slice(0, 2).map((b) => ({ kind: 'person' as const, id: b.id })) });
}

/** 使う人のいない間は傷み、崩れれば施設はなくなる */
function wearBuildings(state: SimulationWorldState, inUse: boolean): void {
  if (inUse) return;
  for (const b of [...state.buildings]) {
    b.wear += WEAR_PER_REVIEW;
    if (b.wear < 1) continue;
    state.buildings = state.buildings.filter((x) => x !== b);
    state.facilityActive[b.kind as FacilityId] = false;
    state.socialStats.buildingsCollapsed++;
  }
}
