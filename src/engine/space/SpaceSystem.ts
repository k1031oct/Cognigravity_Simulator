/**
 * 空間の1ティック（DATA_FLOW.md 7章）：粗い層 → 中区画 → 個体の足元、と、社会の後の後始末
 */

import { finishProduction } from '../WorkRounds';
import { AMBER_KG, noteHaul, noteHeavyHaul } from './Load';
import type { SimulationWorldState } from '../../models/WorldState';
import type { EnvClocks } from '../../models/types';
import { coarseIndex } from '../../models/SpaceTypes';
import { stepCoarseField, windSpeedAt } from './CoarseField';
import { placeAt, updatePlaces } from './PlacePackets';
import { wearGround } from './Ground';
import { stepTerrain } from './Terrain';
import { processOmens } from './CaveOmens';
import { processCaveIns } from './CaveIns';
import { refreshBlockers } from './Occlusion';
import { processSight, refreshScene } from './Sight';
import { learnGround } from './SpatialMovement';
import { processDrops } from './SpatialEvents';
import { stepStores } from './FoodStores';
import { processSocialPackets } from './SocialPackets';
import { processFatigue } from './Fatigue';
import { collapseBuilding } from '../Construction';
import { enterCave } from './NaturalCaves';
import { perceive } from './Perception';

const REFRESH_INTERVAL = 20;
/** 道しるべが傷んで消えるまで（風が強いほど早い） */
const WAYMARK_LIFE = 1500;
/** 持ち帰った潮珀を置く、住まいからの距離 */
const HOME_REACH = 0.03;

/** 個体の行動の前：場を進め、足元の気候を入れる */
export function beginSpace(state: SimulationWorldState, env: EnvClocks): void {
  const sp = state.space;
  if (state.tick % REFRESH_INTERVAL === 1) {
    refreshLandmarks(state);
    refreshScene(state);
    refreshBlockers(state);
  }
  sp.running = true;
  stepCoarseField(sp, env, state.worldSeed, state.tick);
  stepTerrain(state, env.tideLevel);
  wearGround(state);
  const index = updatePlaces(state, env.tideLevel);
  const f = sp.field;
  const st = sp.stats;
  for (const a of state.agents) {
    const s = a.spatial;
    const cell = coarseIndex(a.x, a.y);
    if (cell !== s.cell) learnGround(a, cell);
    s.cell = cell;
    s.sensed = true;
    s.windX = f.windX[cell];
    s.windY = f.windY[cell];
    const p = placeAt(index, a.x, a.y);
    if (p && p.kind === 'cave' && s.placeId !== p.id) enterCave(state, a, p);
    s.placeId = p ? p.id : null;
    s.underground = p !== null && (p.kind === 'cave' || p.kind === 'pit');
    if (p) {
      s.mist = p.mist;
      s.wind = p.wind;
      s.heat = p.heat;
    } else {
      s.mist = f.mist[cell];
      s.wind = windSpeedAt(f, cell);
      s.heat = f.heat[cell];
    }
    perceive(state, a, env, p !== null);
    if (s.amber > 0 && Math.hypot(a.x - a.homeX, a.y - a.homeY) <= HOME_REACH) {
      // 掘った潮珀を住まいまで運び終えた：重い荷の道のりは覚えになり、重なれば住まいを掘る所の近くへ移す（Load）
      const ratio = noteHaul(state, a, 'amber', s.amber * AMBER_KG);
      noteHeavyHaul(state, a, ratio, s.amberX, s.amberY);
      // 運び終えた潮珀は本人の手元の在庫になる（場の f.amber へは積まない。売れた時だけ収入になる。docs/human-emergence-stage1-fix-spec-2026-12-14.md 1章）
      a.larder.rawShiohaku += s.amber;
      st.amberCarried += s.amber;
      s.amber = 0;
      // 持ち帰った：掘る一巡りの作り終え（売る・交換・使うまで結末は出ない。WorkRounds）
      if (a.workRound?.kind === 'rawShiohaku') finishProduction(state, a);
    }
    if (a.species === 'human') {
      st.samples++;
      st.mistSum += s.mist;
      st.windSum += s.wind;
      if (p) st.indoorSamples++;
    }
  }
  processOmens(state);
  processCaveIns(state);
  processSight(state);
}

/** 社会の行動の後：落ちた荷・マテリアルの疲労・道しるべの傷み・社会の区画 */
export function endSpace(state: SimulationWorldState, tide: number): void {
  const sp = state.space;
  processDrops(state);
  stepStores(state);
  processFatigue(state, tide, (b) => collapseBuilding(state, b));
  if (sp.waymarks.length > 0) {
    const before = sp.waymarks.length;
    for (const w of sp.waymarks) w.wear += (1 + windSpeedAt(sp.field, coarseIndex(w.x, w.y))) / WAYMARK_LIFE;
    sp.waymarks = sp.waymarks.filter((w) => w.wear < 1);
    sp.stats.waymarksLost += before - sp.waymarks.length;
  }
  processSocialPackets(state);
}

/** 霧の中の目印を集め直す */
function refreshLandmarks(state: SimulationWorldState): void {
  const sp = state.space;
  sp.landmarks = [
    ...sp.waymarks.map((w) => ({ x: w.x, y: w.y })),
    ...sp.places.filter((p) => p.kind === 'building' || p.kind === 'settlement' || p.kind === 'ruin').map((p) => ({ x: p.x, y: p.y })),
    // 自然洞窟の口は、霧の中でも岩の裂け目として見分けられる
    ...sp.places.filter((p) => p.origin === 'natural').map((p) => ({ x: p.x, y: p.y })),
    // 世代を越えて残る記録（潮珀結晶・塩像・石碑）は、霧の中でも立っているのが見える
    ...state.infoRecords.filter((r) => r.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE').map((r) => ({ x: r.x, y: r.y })),
  ];
}

