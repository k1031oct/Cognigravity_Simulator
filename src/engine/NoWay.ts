/**
 * 着けないと知った行き先（2026-12-26 正本指示）
 *
 * 伝い歩きで輪を回り、輪のどの升でも伝うのをやめてみて、それでもまた同じ輪を回った人は、その行き先へ抜ける所がないと知る（space/Barriers の spent）。
 * それを本人の記憶 noWay に残し、行き先の判断は、覚えのある所を除いた中で同じ決め方（本人の今いる所から最も近い所）で選び直す。
 *  - 形は、すでにある二つの記憶と同じ：最後に見た場所に着いて相手がいなければ、また見るまで向かわない missed（Attention）、採れなかった帯を行く先から外す seaEmpty（BandStages.feedAim）
 *  - 同じ行き先とみなす隔たりは、伝い歩きが「別の移動」とみなす隔たり RETARGET と同じ。新しい値は置いていない
 *  - 効くのはその移動の間だけ：どこかの行き先に着けば忘れる（伝うのをやめた升の覚え loopExits と同じ）。次は別の所から歩き出すので、前に着けなかった所にも着けるかもしれない
 *  - いまの行き先にもう着いている（押す力の止まる距離の内）・もうその帯にいる人は、覚えがあっても動かさない
 *  - 見ているのは本人の歩いた跡と本人の位置だけで、地形の通れる・通れないの地図も、ほかの人の歩みも読まない
 *
 * 選び直すのは、帯の高さ・食料帯・拠点の材の帯域（BaseBuilding）・接触した相手へ向かう段だけ。結ばれた場所・拠点・住まい・仕事場のように行き先が一つに決まっている段は、ほかの候補がないので、覚えは残るが行き先は変わらない
 */
import type { BandId } from '../data/biomes';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Point2D } from '../models/types';
import { nearestAtLevel, nearestInBands } from '../models/Geography';
import { TARGET_PUSH_STOP } from '../models/AgentMotion';
import { RETARGET } from './space/Barriers';
import { bumpIndividual } from './IndividualMeter';

/** 本人が、(x, y) へは着けないと知っているか */
export const knowsNoWay = (a: WorldAgent, x: number, y: number): boolean => a.noWay.some((p) => Math.hypot(p.x - x, p.y - y) <= RETARGET);

/** 輪を回りきった：いまの行き先へは着けないと覚える（もう知っていれば足さない） */
export function noteNoWay(state: SimulationWorldState, a: WorldAgent, to: Point2D): void {
  if (knowsNoWay(a, to.x, to.y)) return;
  a.noWay.push({ x: to.x, y: to.y, t: state.tick });
  bumpIndividual(state, `7 着けないと知った:${a.species}${a.isRebel ? ':反抗' : ''}`);
}

const passable = (a: WorldAgent) => (a.noWay.length === 0 ? undefined : (x: number, y: number): boolean => !knowsNoWay(a, x, y));

/** 覚えがなければ選んだだろう所と違う所を選んだ時に数える（測定のみ） */
function noteRechosen(state: SimulationWorldState, a: WorldAgent, usual: Point2D): void {
  if (knowsNoWay(a, usual.x, usual.y)) bumpIndividual(state, `7 着けない所を除いて行き先を選び直した拍:${a.species}${a.isRebel ? ':反抗' : ''}`);
}

/** 本人の今いる所から四方で最も近い、地形の段 level の所（着けないと知った所を除く） */
export function levelAim(state: SimulationWorldState, a: WorldAgent, level: number): Point2D {
  const usual = nearestAtLevel(a.x, a.y, level);
  const ok = passable(a);
  if (!ok || Math.hypot(usual.x - a.x, usual.y - a.y) <= TARGET_PUSH_STOP) return usual;
  noteRechosen(state, a, usual);
  return nearestAtLevel(a.x, a.y, level, ok);
}

/** 本人の今いる所から四方で最も近い、地形の段 level の所のうち、fits に合う所（着けないと知った所も除く）。なければ null */
export function levelAimWhere(a: WorldAgent, level: number, fits: (x: number, y: number) => boolean): Point2D | null {
  const p = nearestAtLevel(a.x, a.y, level, (x, y) => fits(x, y) && !knowsNoWay(a, x, y));
  // 合う所が世界になければ nearestAtLevel は今の位置を返す
  return p.x === a.x && p.y === a.y ? null : p;
}

/** 本人の今いる所から四方で最も近い、帯域 bands の所（着けないと知った所を除く） */
export function bandsAim(state: SimulationWorldState, a: WorldAgent, bands: readonly BandId[]): Point2D {
  const usual = nearestInBands(a.x, a.y, bands);
  const ok = passable(a);
  if (!ok || (usual.x === a.x && usual.y === a.y)) return usual;
  noteRechosen(state, a, usual);
  return nearestInBands(a.x, a.y, bands, ok);
}
