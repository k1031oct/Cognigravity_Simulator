/**
 * 崩落の予兆（docs/coupling-fix-plan-2026-12-12.md 3章。DATA_FLOW.md 7章）
 *
 * 穴や洞窟は崩れに近づくにつれて、ひび → 落石 → 地鳴りの音 の順に予兆を出す。崩れ方そのもの（傷む速さ・崩れる条件）は変えない。
 * 届く所にいた個体は予兆に気づいて覚え、崩れる範囲の中で気づいた時は学習のサイクルの問題（omen）になって、
 * 避ける・補強する・掘るのをやめるが試される。
 * 問題の値は「予兆のある穴の近くにいた機会のうち、崩れる範囲にいた割合」。乱数は使わない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { OmenKind, PlacePacket } from '../../models/SpaceTypes';
import { getSpeciesDefinition, harvestProduct } from '../../models/EcosystemGrid';
import { bandAt } from '../../models/Geography';
import { reachableBands } from '../Harvesting';
import { AT_VENUE_M } from '../Venues';
import { noteCausal } from '../EmergenceMeter';
import { metersToNorm } from '../../data/worldScale';
import { nearbyAgents } from '../InformationPropagation';
import { noteChance, spatialFailure } from './SpatialEvents';
import { notePlace } from './PlacePackets';
import { nearestDeepHole } from './CaveIns';

interface OmenStage {
  kind: OmenKind;
  /** 崩れ具合（integrity）がこれを下回ると出る */
  below: number;
  /** 穴の縁から、気づける距離（m） */
  reachM: number;
  label: string;
}

/** 崩れに近い順に後ろへ並ぶ（段 1〜3） */
const STAGES: readonly OmenStage[] = [
  { kind: 'crack', below: 0.45, reachM: 60, label: '壁にひびが走った' },
  { kind: 'rockfall', below: 0.25, reachM: 150, label: '石が落ち始めた' },
  { kind: 'rumble', below: 0.1, reachM: 350, label: '地の底から鳴る音がした' },
];
/** 崩れる範囲とみなす、穴の縁からの距離（m）と、危ない機会を数える範囲・間隔 */
const DANGER_M = 60;
const NEAR_M = 350;
const CHANCE_INTERVAL = 12;
const KNOWN_OMENS_MAX = 8;
/** 補強：材の手間・要る体力・戻る丈夫さ */
const SHORE_EFFORT = 0.6;
const SHORE_ENERGY = 5;
const SHORE_GAIN = 0.4;

const stageOf = (p: PlacePacket): number => {
  let s = 0;
  while (s < STAGES.length && p.integrity < STAGES[s].below) s++;
  return s;
};

/** 予兆が一巡して消えた（崩れた・補強された）：次の予兆は新しい予兆として気づかれる */
export function clearOmen(p: PlacePacket): void {
  if (p.omen === 0) return;
  p.omen = 0;
  p.omenRound++;
  p.noticed = 0;
}

/** その穴の、いまの予兆に気づいているか */
export const knowsOmen = (a: WorldAgent, p: Pick<PlacePacket, 'id' | 'omenRound'>): boolean => (a.spatial.omens.get(p.id) ?? -1) > p.omenRound * 4;

function perceive(state: SimulationWorldState, a: WorldAgent, p: PlacePacket, kind: OmenKind, inDanger: boolean): void {
  const known = a.spatial.omens;
  const code = p.omenRound * 4 + p.omen;
  if ((known.get(p.id) ?? -1) >= code) return;
  known.delete(p.id);
  known.set(p.id, code);
  if (known.size > KNOWN_OMENS_MAX) known.delete(known.keys().next().value as number);
  p.noticed++;
  state.space.stats.omensNoticed[kind]++;
  state.space.fatigue.noticed.cave[p.omen - 1]++;
  if (!inDanger) return;
  noteChance(state, a, 'omen', true);
  spatialFailure(state, a, 'omen');
}

/** 毎ティック（個体の足元を入れた後）：予兆を出し、近くの個体に気づかせ、危ない機会を数える */
export function processOmens(state: SimulationWorldState): void {
  const sp = state.space;
  const m = (meters: number): number => metersToNorm(state.scale, meters);
  sp.warned = [];
  for (const p of sp.places) {
    if (p.kind !== 'pit' && p.kind !== 'cave') continue;
    const stage = stageOf(p);
    if (stage === 0) clearOmen(p);
    else if (stage > p.omen) {
      for (let s = p.omen; s < stage; s++) {
        sp.stats.omens[STAGES[s].kind]++;
        sp.fatigue.signs.cave[s]++;
      }
      notePlace(p, state.tick, 'omen', null, STAGES[stage - 1].label);
    }
    p.omen = stage;
    const shored = stage === 0 && p.shoredUntil > state.tick;
    if (stage === 0 && !shored) continue;
    const danger = p.radius + m(DANGER_M);
    if (stage > 0) sp.warned.push({ placeId: p.id, round: p.omenRound, x: p.x, y: p.y, r: danger });
    const near = p.radius + m(NEAR_M);
    for (const a of nearbyAgents(state, p.x, p.y, near)) {
      const d = Math.hypot(a.x - p.x, a.y - p.y);
      if (d > near) continue;
      if (stage > 0 && d <= p.radius + m(STAGES[stage - 1].reachM)) perceive(state, a, p, STAGES[stage - 1].kind, d <= danger);
      if ((a.id + state.tick) % CHANCE_INTERVAL !== 0 || !a.spatial.omens.has(p.id)) continue;
      noteChance(state, a, 'omen', stage > 0 && d <= danger);
    }
  }
}

/** 予兆のある所を避けると決めた人の歩み：範囲の中なら外へ出て、行き先が範囲の中なら手前で止まる。避ける所がなければ null */
export function avoidOmens(state: SimulationWorldState, a: WorldAgent, dx: number, dy: number): { ux: number; uy: number; stop: boolean } | null {
  if (a.spatial.avoidOmenUntil <= state.tick) return null;
  const edge = metersToNorm(state.scale, 150);
  for (const w of state.space.warned) {
    if (!knowsOmen(a, { id: w.placeId, omenRound: w.round })) continue;
    const ox = a.x - w.x;
    const oy = a.y - w.y;
    const d = Math.hypot(ox, oy);
    if (d < w.r) {
      state.space.stats.omensAvoided++;
      return d > 1e-6 ? { ux: ox / d, uy: oy / d, stop: false } : { ux: 1, uy: 0, stop: false };
    }
    if (d < w.r + edge && Math.hypot(ox + dx, oy + dy) < w.r) {
      state.space.stats.omensAvoided++;
      return { ux: 0, uy: 0, stop: true };
    }
  }
  return null;
}

/** 気づいている、いちばん近い危ない穴 */
function nearestWarned(state: SimulationWorldState, a: WorldAgent): PlacePacket | null {
  let best: PlacePacket | null = null;
  let bd = Infinity;
  for (const p of state.space.places) {
    if (p.omen === 0 || !knowsOmen(a, p)) continue;
    const d = Math.hypot(p.x - a.x, p.y - a.y) - p.radius;
    if (d < bd) {
      best = p;
      bd = d;
    }
  }
  return best && bd <= metersToNorm(state.scale, NEAR_M) ? best : null;
}

/** その人が、危ない穴を掘ったことがあるか（掘った人ほど、補強と掘り方を思いつく） */
export const dugWarned = (state: SimulationWorldState, a: WorldAgent): boolean => (nearestWarned(state, a)?.workers[a.id] ?? 0) > 0;

/** 補強の材（materials）の生態系の量（測定のためだけ。判断には戻さない） */
function shoreBiomass(state: SimulationWorldState): number {
  return state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === 'materials' ? t + sp.patches.reduce((v, q) => v + q, 0) : t), 0);
}

/** 補強で動く物の状態（測定のためだけ。範囲外で何も動いていないかの確認に使う。判断には戻さない） */
function shoreSnapshot(state: SimulationWorldState, a: WorldAgent, p: PlacePacket): string {
  return `${a.energy}/${p.integrity}/${p.shoredUntil}/${p.history.length}/${state.space.stats.shored}/${state.space.fatigue.mended.cave}`;
}

/**
 * 対策：材で支えを入れる（気づいた予兆がなければ、近くの深い穴に）。丈夫さが戻り、予兆がやむ。
 * 材（materials＝黒木マングローブ・帯4だけ）は、補強する本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。
 * 住まい・衣・薬草・道しるべ・修繕・SelfProvision・goHarvest と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけから採る。
 * 手の届く帯域に帯4がなければ、生態系・穴の丈夫さ・shoredUntil・履歴・体力・shored・mended.cave のどれも動かさず、成立しなかった（false）。
 * 手の届く範囲だったが量0の時（何も変えず false）と値（体力25以上・SHORE_EFFORT・SHORE_ENERGY・SHORE_GAIN・NEAR_M）は従来のまま。
 * 本人が穴に着いているか：選ばれた穴の縁から Venues.AT_VENUE_M（既存の「着いたとみなす距離」60m）以内にいる時だけ、以下の材の採取と補強へ進む。
 * 穴を探す350m（NEAR_M）・気づいた予兆・落盤経験・深さの選び方は従来のまま。350m以内でも着いていなければ、生態系・穴の丈夫さ・shoredUntil・履歴・体力・shored・mended.cave のどれも動かさず false（成立しなかった）。
 * 新しい半径・閾値・移動や旅・記憶・在庫・補強の所要時間は置いていない。
 * 生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。測定は shoreMat:<予兆|深い穴>: のキーで数える（判断には戻さない）
 */
export function shoreUp(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  const warned = nearestWarned(state, a);
  const p = warned ?? (a.spatial.caveinTick >= 0 ? nearestDeepHole(state, a) : null);
  if (!p || a.energy < 25) return false;
  const kind = warned ? '予兆' : '深い穴';
  const ak = `shoreAt:${kind}:`;
  const eco00 = shoreBiomass(state);
  const snap00 = shoreSnapshot(state, a, p);
  noteCausal(state, `${ak}穴が選ばれ体力条件を満たした延べ（種族）:${a.species}`);
  const distM = (Math.hypot(a.x - p.x, a.y - p.y) - p.radius) * state.scale.sizeM;
  if (distM > AT_VENUE_M) {
    // 穴の縁から AT_VENUE_M の外：350m以内で選ばれても、穴へ着いていない本人は何も動かさない（測定のためだけ。判断には戻さない）
    noteCausal(state, `${ak}着いていなかった（縁から${AT_VENUE_M}m超）件数（種族）:${a.species}`);
    if (shoreBiomass(state) < eco00 - 1e-9 || shoreSnapshot(state, a, p) !== snap00) {
      noteCausal(state, `${ak}着いていないのに動いた:生態系減少・穴の変化・体力消費・回数の増加`);
    }
    return false;
  }
  noteCausal(state, `${ak}着いていた（縁から${AT_VENUE_M}m以内）件数（種族）:${a.species}`);
  const mk = `shoreMat:${kind}:`;
  const reach = reachableBands(a);
  const inReach = state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === 'materials' && reach.includes(d.band);
  });
  const eco0 = shoreBiomass(state);
  const snap0 = shoreSnapshot(state, a, p);
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に帯4が${inReach ? '含まれていた' : '含まれていなかった'}`);
  noteCausal(state, `${mk}${inReach ? '手の届く帯域に帯4が含まれていた' : '手の届く帯域に帯4が含まれていなかった'}（種族）:${a.species}`);
  if (!inReach) {
    noteCausal(state, `${mk}手の届く範囲になく採らなかった`);
    // 範囲外では何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (shoreBiomass(state) < eco0 - 1e-9 || shoreSnapshot(state, a, p) !== snap0) {
      noteCausal(state, `${mk}範囲外で起きた:生態系減少・穴の変化・体力消費・回数の増加`);
    }
    return false;
  }
  const got = harvestProduct(state.ecosystem, 'materials', SHORE_EFFORT, undefined, reach);
  if (got <= 0) {
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
    return false;
  }
  noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
  noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}採れた量（計）`, got);
  a.energy -= SHORE_ENERGY;
  p.integrity = Math.min(1, p.integrity + SHORE_GAIN);
  p.shoredUntil = until;
  notePlace(p, state.tick, 'shored', a.id, '支えを入れて補強した');
  state.space.stats.shored++;
  state.space.fatigue.mended.cave++;
  noteCausal(state, `${mk}成立した件数（種族）:${a.species}`);
  noteCausal(state, `${mk}成立した件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  return true;
}

/** 掘るのをやめると決めた人か */
export const restsFromDigging = (state: { tick: number }, a: WorldAgent): boolean => a.spatial.stopDigUntil > state.tick;
