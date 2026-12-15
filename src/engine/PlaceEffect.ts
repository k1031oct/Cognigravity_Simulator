/**
 * 夕べ・夜の効果（夜の体力回復・夕べの濁りの低下とW[1]の動き）を、そのTickに本人が実際にいる場所で受けるか。
 * 目標へ向かっていること（意図）と、実際にその場所にいることは別：効果は、本人の座標がその場所から radius の内にある時だけ受ける。
 * 場所の判定は既存の線をそのまま使う（夜は自宅から HOME_REST_NEAR＝0.05、夕べは集まり場の席から AT_VENUE_M＝60m）。効果の量・時間帯・humanAutonomy 0.72 は変えない。
 * 測定：対象別（threatGroup）に、受けた／受けなかった・場所までの距離・体力
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Point2D } from '../models/types';
import { bumpFamily } from './FamilyMeter';
import { threatGroup } from './ThreatShiftMeter';

export type PlaceEffectKind = '夜の体力回復' | '夕べの濁り・W';

export function effectHere(state: SimulationWorldState, a: WorldAgent, place: Point2D, radius: number, kind: PlaceEffectKind): boolean {
  const d = Math.hypot(a.x - place.x, a.y - place.y);
  const here = d <= radius;
  const g = `夕べ夜の効果:${kind}:${threatGroup(a)}`;
  bumpFamily(state, `${g}:${here ? '本人がその場所にいて受けた' : '本人がその場所にいなかったので受けなかった'}`);
  const dm = d * state.scale.sizeM;
  bumpFamily(state, `${g}:場所までの距離:${dm <= 60 ? '60m以内' : dm <= 150 ? '〜150m' : dm <= 1000 ? '〜1km' : '1km超'}`);
  if (here) bumpFamily(state, `${g}:受けた時の体力${a.energy < 35 ? '35未満' : '35以上'}`);
  return here;
}

/** 測定のみ：人間の行動（HumanBehavior）が humanAutonomy のどちらの分岐を通ったか（時間帯別。夕べ・夜の分岐は 0.72 以上だけが通る） */
export function noteAutonomyBranch(state: SimulationWorldState, a: WorldAgent, rhythm: number, where: '入口' | '分岐の手前'): void {
  const band = rhythm < 0.22 || rhythm > 0.82 ? '夜' : rhythm >= 0.62 ? '夕べ' : '昼';
  bumpFamily(state, `夕べ夜の効果:${where}:${threatGroup(a)}:${band}:humanAutonomy ${a.humanAutonomy >= 0.72 ? '0.72以上' : '0.72未満'}`);
}
