/**
 * 人間の行き先のうち、伴侶との暮らしの場所と夕べの席（2026-12-20 その12：個体モデルの塊 A-個体 9）。
 *
 *  - 伴侶との暮らし：これまで、伴侶の住まいを世界から id で引き（state.agents.find）、id の小さいほうの住まいへ行っていた。
 *    ここでは本人の住まい（共に住めば同じ住まい。Family.moveIn）へ。自分の住まい（dwelling）を持たず、伴侶の住まいを見た覚え
 *    （見えたものの記憶。space/Sight.rememberedHomeOf）があれば、その覚えている場所へ
 *  - 夕べの席：これまで集まりの中心から cos(id×1.3)・sin(id) の方角へ 30m の所（id で席が決まる）。ここでは、同じ 30m の輪のうち本人の今いる所の方角
 * 新しい閾値・確率は置いていない。測定（「個体:」の欄）は数えるだけ。
 */
import type { Point2D } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { metersToNorm } from '../data/worldScale';
import { rememberedHomeOf } from './space/Sight';
import { bumpIndividual } from './IndividualMeter';

/** 伴侶のいる人の暮らしの場所（本人の住まい、または本人が覚えている伴侶の住まい） */
export function partnerHomeAim(state: SimulationWorldState, a: WorldAgent): Point2D {
  if (!a.dwelling && a.partnerId !== null) {
    const t = rememberedHomeOf(state, a, a.partnerId);
    if (t) {
      bumpIndividual(state, '9 伴侶との暮らし:自分の住まいがなく、見た覚えのある伴侶の住まいへ（Tick）');
      return { x: t.x, y: t.y };
    }
  }
  bumpIndividual(state, a.dwelling ? '9 伴侶との暮らし:本人の住まいへ（Tick）' : '9 伴侶との暮らし:本人の住まいの場所へ（住まいの建物なし・伴侶の住まいの覚えなし。Tick）');
  return { x: a.homeX, y: a.homeY };
}

/** 集まりの中心から 30m の輪のうち、本人の今いる所の方角の席（本人が中心にいれば中心） */
export function seatFacing(state: SimulationWorldState, a: WorldAgent, center: Point2D): Point2D {
  const r = metersToNorm(state.scale, 30);
  const dx = a.x - center.x;
  const dy = a.y - center.y;
  const d = Math.hypot(dx, dy);
  if (d <= 1e-9) return { x: center.x, y: center.y };
  return { x: center.x + (dx / d) * r, y: center.y + (dy / d) * r };
}
