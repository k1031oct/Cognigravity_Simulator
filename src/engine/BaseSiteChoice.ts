/**
 * 拠点の建築地を、地理を読んで選ぶ（2026-12-24 ユーザー判断：定着しているところに建てるのが自然。Family.ensureBase が、使える住まいがなく新しく建てる時だけ呼ぶ）
 *
 * 知覚の閉鎖：読むのは、建てると決めた本人がいま見えている地面（Sight.sightReach の地面＝road の見え方。霧・見晴らし・間の地面と建物の遮りを含む）と、
 * 見えたものの記憶（spatial.seen。人と集まり以外の場所）だけ。世界の走査で候補や水・洞窟・食料の帯を探さない。
 *  - 候補：見えている地面の升と、覚えている場所のうち、子の領域の中の所すべて。水の上でない所を先に、次に歩ける勾配（GRADE_MAX）に収まる所を先に選ぶ（外しはしない）
 *  - 比べる物差し：そこで暮らす道のり＝候補から、本人の知っている 水・洞窟・食料の帯 の最も近い所までの道のりの和。
 *    道のりは既存の hillyKm（登り下りを平らな道の長さに直す）の行きと帰りの平均。どれも同じ「歩く長さ」なので、重みは置かない。
 *    本人の知らないもの（水が見えない・洞窟を覚えていない等）は、どの候補でも読まない（0 と見なして有利にも不利にもしない）
 *  - 道のりは地形の升の幅を単位に丸めて比べ、同じなら二人のあいだから近い方（なお同じなら升の番号の小さい方）
 * 乱数は使わない。測定（bumpFamily）は判断に戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Point2D } from '../models/types';
import { GRADE_MAX } from '../data/terrain';
import { WORLD_SPAN } from '../data/worldScale';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, bandAt, geoIndex, isWaterAt, levelOf, slopeAt } from '../models/Geography';
import { getSpeciesDefinition } from '../models/EcosystemGrid';
import { bodyTermsOf } from '../models/BodyTerms';
import { clearReach, remembers, sightReach } from './space/Sight';
import { hillyKm } from './space/Terrain';
import { bumpFamily } from './FamilyMeter';

/** 地形の升の幅（km）。道のりは、地形を読む細かさのこの単位に丸めて比べる */
const cellKm = (state: SimulationWorldState): number => state.scale.sizeM / GEO_PER_X / 1000;
/** 世界の縁から離す幅（ensureBase の clampWorld と同じ） */
const EDGE = 0.05;

/** 本人にいま見えている地面の升の中心 */
export function seenGround(state: SimulationWorldState, a: WorldAgent): Point2D[] {
  const far = clearReach(state, a, 'road');
  const c0 = Math.max(0, Math.floor((a.x - far) * GEO_PER_X));
  const c1 = Math.min(GEO_COLS - 1, Math.floor((a.x + far) * GEO_PER_X));
  const r0 = Math.max(0, Math.floor((a.y - far) * GEO_PER_Y));
  const r1 = Math.min(GEO_ROWS - 1, Math.floor((a.y + far) * GEO_PER_Y));
  const out: Point2D[] = [];
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      const x = (c + 0.5) / GEO_PER_X;
      const y = (r + 0.5) / GEO_PER_Y;
      const d = Math.hypot(x - a.x, y - a.y);
      if (d <= far && d <= sightReach(state, a, 'road', x, y)) out.push({ x, y });
    }
  return out;
}

/** 本人の食料の帯：身体の食べる帯。帯に縛られない身体（人間）は、野生の食料のある帯すべて */
function foodBands(state: SimulationWorldState, a: WorldAgent): Set<number> {
  const own = bodyTermsOf(a).feedBand;
  if (own) return new Set(own.bands);
  return new Set(state.ecosystem.species.map((s) => getSpeciesDefinition(s.speciesId)).filter((d) => d.product === 'rawFood').map((d) => d.band));
}

/** p から targets の最も近い所（直線）までの、行きと帰りをならした道のり（km） */
function walkTo(state: SimulationWorldState, p: Point2D, targets: readonly Point2D[]): number {
  let to = targets[0];
  let best = Infinity;
  for (const t of targets) {
    const d2 = (t.x - p.x) ** 2 + (t.y - p.y) ** 2;
    if (d2 < best) {
      best = d2;
      to = t;
    }
  }
  const flat = (Math.sqrt(best) * state.scale.sizeM) / 1000;
  return (hillyKm(state, flat, p.x, p.y, to.x, to.y) + hillyKm(state, flat, to.x, to.y, p.x, p.y)) / 2;
}

/**
 * 本人 a の知覚と記憶から建築地を選ぶ。mid＝二人のあいだ、[lo, hi]＝子の領域の段。
 * 子の領域の候補が1つもなければ null（呼び出し側が現行の式へ落とす）
 */
export function chooseBaseSite(state: SimulationWorldState, a: WorldAgent, mid: Point2D, lo: number, hi: number): Point2D | null {
  const ground = seenGround(state, a);
  const held = [...a.spatial.seen.values()].filter((t) => t.kind !== 'person' && t.kind !== 'crowd' && remembers(state, t));
  const fits = (p: Point2D): boolean => {
    const L = levelOf(p);
    return L >= lo && L <= hi && p.x >= EDGE && p.y >= EDGE && p.x <= WORLD_SPAN - EDGE && p.y <= WORLD_SPAN - EDGE;
  };
  const sites = [...ground, ...held.map((t) => ({ x: t.x, y: t.y }))].filter(fits);
  if (sites.length === 0) return null;
  const eats = foodBands(state, a);
  const isFood = (p: Point2D): boolean => eats.has(bandAt(p.x, p.y));
  const known = {
    水: ground.filter((p) => isWaterAt(p.x, p.y)),
    洞窟: held.filter((t) => t.kind === 'cave'),
    食料の帯: ground.filter(isFood),
  };
  for (const [k, v] of Object.entries(known)) bumpFamily(state, `建築地:読めた:${k}:${v.length > 0 ? 'あり' : 'なし'}`);
  const unit = cellKm(state);
  /** 建てにくさの段：0 歩ける勾配の陸、1 急な斜面、2 水の上 */
  const hard = (p: Point2D): number => (isWaterAt(p.x, p.y) ? 2 : slopeAt(p.x, p.y) >= GRADE_MAX ? 1 : 0);
  const least = Math.min(...sites.map(hard));
  bumpFamily(state, `建築地:選んだ所:${['歩ける勾配の陸', '急な斜面（ほかに候補がない）', '水の上（ほかに候補がない）'][least]}`);
  let best: { p: Point2D; life: number; walk: number; key: number } | null = null;
  for (const p of sites) {
    if (hard(p) !== least) continue;
    let km = 0;
    if (known.水.length > 0) km += walkTo(state, p, known.水);
    if (known.洞窟.length > 0) km += walkTo(state, p, known.洞窟);
    if (known.食料の帯.length > 0 && !isFood(p)) km += walkTo(state, p, known.食料の帯);
    const life = Math.round(km / unit);
    const walk = Math.hypot(p.x - mid.x, p.y - mid.y);
    const key = geoIndex(p.x, p.y);
    if (!best || life < best.life || (life === best.life && (walk < best.walk || (walk === best.walk && key < best.key)))) best = { p, life, walk, key };
  }
  return best && { x: best.p.x, y: best.p.y };
}
