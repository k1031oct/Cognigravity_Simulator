/**
 * 自然洞窟の分布（docs/natural-caves-spec-2026-12-13.md）
 *
 * 自然洞窟は地形の側の状態で、世界生成の時にシードで決まる。2026-12-22 から、帯域ごとの数ではなく成因で置く（ユーザー指示）：
 * 山間部の石灰岩体の中の鍾乳洞、内海・外海の岩壁の付け根の海食洞、珊瑚の石灰岩体の中の海中洞窟、深海の岩壁の海中洞窟
 * （できる所と深さは models/Geography の caves）。
 * 掘った洞窟とは場所の origin で区別し、疲労と崩落（PlacePackets.wearPits・CaveIns）は両方に効く。
 * 洞窟は場所として履歴を持ち、初めて人が入った事・誰が入った事が残る。社会の側へは数字を渡さず、
 * 中の気候（壁が霧・風・熱を遮る）と、霧の中でも見分けられる洞窟の口（目印）として知覚される。
 * 乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import { coarseIndex, type PlacePacket, type SpaceState } from '../../models/SpaceTypes';
import { BAND_DEFINITIONS } from '../../data/biomes';
import { bandAt, geographyFor, type CaveKind } from '../../models/Geography';
import type { WorldScale } from '../../data/worldScale';
import { isSocialBeing } from '../../models/SpeciesSociety';
import { windSpeedAt } from './CoarseField';
import { notePlace } from './PlacePackets';

/** 洞窟の成り立ちごとの呼び名 */
const LABEL: Record<CaveKind, string> = { karst: '鍾乳洞', sea: '海食洞', coral: '珊瑚の海中洞窟', trench: '海溝の海中洞窟' };
/** 入った人として覚えておく数（新しい順） */
const VISITORS_MAX = 12;

/** 世界生成：地理が決めた洞窟のできる所（models/Geography の caves）に、場所としての洞窟を置く */
export function seedNaturalCaves(sp: SpaceState, seed: number, scale: WorldScale): SpaceState {
  const norm = (m: number): number => m / scale.sizeM;
  for (const site of geographyFor(seed).caves) {
    const { x, y, depth } = site;
    const band = bandAt(x, y);
    const i = coarseIndex(x, y);
    const p: PlacePacket = {
      id: sp.nextPlaceId++, kind: 'cave', x, y, radius: norm(Math.min(60, 12 + 5 * depth)), depth,
      wall: Math.min(0.9, 0.3 + 0.12 * depth), integrity: 1,
      mist: sp.field.mist[i], wind: windSpeedAt(sp.field, i), heat: sp.field.heat[i], updatedTick: 0,
      refId: -1, history: [], workers: {}, rests: [], omen: 0, omenRound: 0, noticed: 0, shoredUntil: -1, blocked: 0, nest: null, shunUntil: -1,
      origin: 'natural', band, visits: 0, visitors: [],
    };
    notePlace(p, 0, 'formed', null, `${LABEL[site.kind]}（${BAND_DEFINITIONS[band].label}）`);
    sp.places.push(p);
    sp.stats.caves.naturalByBand[band]++;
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
