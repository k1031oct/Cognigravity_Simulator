/**
 * 自然洞窟の分布（docs/natural-caves-spec-2026-12-13.md）
 *
 * 自然洞窟は地形の側の状態で、世界生成の時にシードで決まり、6帯域の全体に置かれる。
 * 帯域ごとに性質が違う：山（1・2）は岩の洞窟、潮間帯（3・4）は潮に浸かる洞窟、海（5・6）は塩晶珊瑚に覆われた海中洞窟。
 * 掘った洞窟とは場所の origin で区別し、疲労と崩落（PlacePackets.wearPits・CaveIns）は両方に効く。
 * 洞窟は場所として履歴を持ち、初めて人が入った事・誰が入った事が残る。社会の側へは数字を渡さず、
 * 中の気候（壁が霧・風・熱を遮る）と、霧の中でも見分けられる洞窟の口（目印）として知覚される。
 * 乱数は使わない（位置と深さは spaceHash）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { spaceHash, coarseIndex, type PlacePacket, type SpaceState } from '../../models/SpaceTypes';
import { BAND_DEFINITIONS, BANDS, type BandId } from '../../data/biomes';
import { pointInBands } from '../../models/Geography';
import type { WorldScale } from '../../data/worldScale';
import { isSocialBeing } from '../../models/SpeciesSociety';
import { windSpeedAt } from './CoarseField';
import { notePlace } from './PlacePackets';

/** 帯域ごとの自然洞窟の数（6km四方の世界で。山は場所と痕跡が濃い）・深さの幅（掘る仕事の量と同じ単位）・呼び名 */
const PER_BAND: Record<BandId, { count: number; depth: [number, number]; label: string }> = {
  1: { count: 14, depth: [8, 16], label: '岩の洞窟' },
  2: { count: 12, depth: [6, 12], label: '岩の洞窟' },
  3: { count: 5, depth: [4, 7], label: '岩陰の洞窟' },
  4: { count: 8, depth: [4, 8], label: '潮に浸かる洞窟' },
  5: { count: 8, depth: [5, 10], label: '珊瑚の海中洞窟' },
  6: { count: 6, depth: [6, 12], label: '海溝の海中洞窟' },
};
/** 自然洞窟どうしの最小の間（m）・世界の縁から離す割合・位置を選び直す回数 */
const SPACING_M = 250;
const EDGE = 0.04;
const TRIES = 8;
/** 入った人として覚えておく数（新しい順） */
const VISITORS_MAX = 12;

/** 世界生成：自然洞窟を帯域ごとに置く（シードだけで決まる） */
export function seedNaturalCaves(sp: SpaceState, seed: number, scale: WorldScale): SpaceState {
  const norm = (m: number): number => m / scale.sizeM;
  const share = scale.sizeM / 6000;
  const placed: { x: number; y: number }[] = [];
  let k = 0;
  for (const band of BANDS) {
    const def = PER_BAND[band];
    const count = Math.max(1, Math.round(def.count * share * share));
    for (let n = 0; n < count; n++) {
      let x = 0.5;
      let y = 0.5;
      for (let t = 0; t < TRIES; t++) {
        k++;
        // 帯域の場所（地形から引く）。世界の縁 EDGE の内
        const at = pointInBands([band], spaceHash(seed ^ 0xca7e, k * 2), spaceHash(seed ^ 0xca7e, k * 2 + 1), EDGE, 1 - EDGE);
        x = at.x;
        y = Math.min(1 - EDGE, Math.max(EDGE, at.y));
        if (!placed.some((q) => Math.hypot(q.x - x, q.y - y) < norm(SPACING_M))) break;
      }
      placed.push({ x, y });
      const depth = def.depth[0] + (def.depth[1] - def.depth[0]) * spaceHash(seed ^ 0xde9, k);
      const i = coarseIndex(x, y);
      const p: PlacePacket = {
        id: sp.nextPlaceId++, kind: 'cave', x, y, radius: norm(Math.min(60, 12 + 5 * depth)), depth,
        wall: Math.min(0.9, 0.3 + 0.12 * depth), integrity: 1,
        mist: sp.field.mist[i], wind: windSpeedAt(sp.field, i), heat: sp.field.heat[i], updatedTick: 0,
        refId: -1, history: [], workers: {}, rests: [], omen: 0, omenRound: 0, noticed: 0, shoredUntil: -1, blocked: 0, nest: null, shunUntil: -1,
        origin: 'natural', band, visits: 0, visitors: [],
      };
      notePlace(p, 0, 'formed', null, `${def.label}（${BAND_DEFINITIONS[band].label}）`);
      sp.places.push(p);
      sp.stats.caves.naturalByBand[band]++;
    }
  }
  return sp;
}

/** 個体が洞窟に入った（足元の場所が洞窟に変わった）：数え、初めて入った事は場所の履歴に、誰が入ったかは入った人の一覧に残す */
export function enterCave(state: SimulationWorldState, a: WorldAgent, p: PlacePacket): void {
  if (!isSocialBeing(a)) return;
  const st = state.space.stats.caves;
  st.entries[p.origin]++;
  if (p.band !== null) st.entriesByBand[p.band]++;
  if (p.origin === 'natural' && p.visits === 0) {
    st.found++;
    notePlace(p, state.tick, 'found', a.id, '初めて人が入った');
  }
  // 誰が入ったかは、出来事の履歴を押し流さないよう、別に新しい順で覚える
  const at = p.visitors.indexOf(a.id);
  if (at >= 0) p.visitors.splice(at, 1);
  p.visitors.unshift(a.id);
  if (p.visitors.length > VISITORS_MAX) p.visitors.length = VISITORS_MAX;
  p.visits++;
}
