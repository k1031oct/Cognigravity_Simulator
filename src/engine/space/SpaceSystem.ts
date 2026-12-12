/**
 * 空間の1ティック（DATA_FLOW.md 7章）：粗い層 → 中区画 → 個体の足元、と、社会の後の後始末
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { EnvClocks } from '../../models/types';
import { COARSE_COLS, COARSE_ROWS, coarseIndex } from '../../models/SpaceTypes';
import { FOOT_ROAD_TRIPS } from '../../models/CommerceTypes';
import { stepCoarseField, windSpeedAt } from './CoarseField';
import { placeAt, updatePlaces } from './PlacePackets';
import { learnGround } from './SpatialMovement';
import { processDrops } from './SpatialEvents';
import { processSocialPackets } from './SocialPackets';

const REFRESH_INTERVAL = 20;
/** 道しるべが傷んで消えるまで（風が強いほど早い） */
const WAYMARK_LIFE = 1500;
/** 持ち帰った潮珀を置く、住まいからの距離 */
const HOME_REACH = 0.03;

/** 個体の行動の前：場を進め、足元の気候を入れる */
export function beginSpace(state: SimulationWorldState, env: EnvClocks): void {
  const sp = state.space;
  if (state.tick % REFRESH_INTERVAL === 1) refreshGround(state);
  sp.running = true;
  stepCoarseField(sp, env, state.worldSeed, state.tick);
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
    s.placeId = p ? p.id : null;
    if (p) {
      s.mist = p.mist;
      s.wind = p.wind;
      s.heat = p.heat;
    } else {
      s.mist = f.mist[cell];
      s.wind = windSpeedAt(f, cell);
      s.heat = f.heat[cell];
    }
    if (s.amber > 0 && Math.hypot(a.x - a.homeX, a.y - a.homeY) <= HOME_REACH) {
      f.amber[cell] += s.amber;
      st.amberCarried += s.amber;
      s.amber = 0;
    }
    if (a.species === 'human') {
      st.samples++;
      st.mistSum += s.mist;
      st.windSum += s.wind;
      if (p) st.indoorSamples++;
    }
  }
}

/** 社会の行動の後：落ちた荷・道しるべの傷み・社会の区画 */
export function endSpace(state: SimulationWorldState): void {
  const sp = state.space;
  processDrops(state);
  if (sp.waymarks.length > 0) {
    const before = sp.waymarks.length;
    for (const w of sp.waymarks) w.wear += (1 + windSpeedAt(sp.field, coarseIndex(w.x, w.y))) / WAYMARK_LIFE;
    sp.waymarks = sp.waymarks.filter((w) => w.wear < 1);
    sp.stats.waymarksLost += before - sp.waymarks.length;
  }
  processSocialPackets(state);
}

/** 踏み跡（街道の通る升）と目印を集め直す */
function refreshGround(state: SimulationWorldState): void {
  const sp = state.space;
  const t = sp.field.trodden;
  t.fill(0);
  for (const r of state.roads) {
    if (r.trips <= 1) continue;
    const worn = Math.min(1, r.trips / FOOT_ROAD_TRIPS);
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(r.bx - r.ax) * COARSE_COLS, Math.abs(r.by - r.ay) * COARSE_ROWS) * 2));
    for (let i = 0; i <= steps; i++) {
      const c = coarseIndex(r.ax + ((r.bx - r.ax) * i) / steps, r.ay + ((r.by - r.ay) * i) / steps);
      t[c] = Math.max(t[c], worn);
    }
  }
  sp.landmarks = [
    ...sp.waymarks.map((w) => ({ x: w.x, y: w.y })),
    ...sp.places.filter((p) => p.kind === 'building' || p.kind === 'settlement' || p.kind === 'ruin').map((p) => ({ x: p.x, y: p.y })),
    // 世代を越えて残る記録（潮珀結晶・塩像・石碑）は、霧の中でも立っているのが見える
    ...state.infoRecords.filter((r) => r.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE').map((r) => ({ x: r.x, y: r.y })),
  ];
}

