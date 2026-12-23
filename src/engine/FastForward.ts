/**
 * 早送りの適応的な刻み幅（reports/ の早送りの報告を参照）
 *
 * 世界の静けさが QUIET_STEPS 歩続くごとに、1歩の長さを ×4（1 → 4 → 16 → 60秒）に広げ、活動を見つけたら次の歩から 1秒へ戻す。
 * 静けさは、次の5つがすべて成り立つこと：
 *  (a) 平均の移動量が MEAN_SPEED_MAX 未満（m/秒/個体。1歩の前後の座標の差）
 *  (b) 速度が MOVING_SPEED 以上の個体の割合が MOVING_SHARE_MAX 未満（速度 vx・vy から。変位だけでは、粗く進める → 動かない → 静か、と自分を強め続ける）
 *  (c) 出生・死亡・出現がない（個体に加えて脅威の出現も数える）
 *  (d) 申し出の数が変わらない（伴侶の申し出。MateConsent）
 *  (e) 反応目標の待ちがない（脅威・通訳への反応で置いた点を、これからの移動が読む）
 *
 * ここは刻み幅だけを決める。世界の状態は読むだけで、書かない・乱数を引かない・個体の判断へ渡さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { BEAT_SECONDS } from '../data/timeScale';
import { offerCount } from './MateConsentMeter';
import { hasPendingReactions } from './ReactionMove';

export const STEP_WIDTHS = [1, 4, 16, 60] as const;
const QUIET_STEPS = 3;
const MEAN_SPEED_MAX = 0.02;
const MOVING_SPEED = 0.3;
const MOVING_SHARE_MAX = 0.02;

/** 静けさが破れた条件。1歩で複数成り立てば、すべて返す */
export type Activity = 'a' | 'b' | 'c' | 'd' | 'e';

export class FastForward {
  private level = 0;
  private quiet = 0;
  private agents: WorldAgent[] = [];
  private from: number[] = [];
  /** 前の歩の終わりの数。歩と歩の間の外からの変化（プレイヤーの投入など）も、次の歩の終わりに活動として見つかる */
  private counts: number[] | null = null;

  /** 刻み 1秒からやり直す */
  public reset(): void {
    this.level = 0;
    this.quiet = 0;
    this.counts = null;
  }

  /**
   * 次の1歩の長さ（Tick）。拍の境目をまたがない：判断はいつも歩の初めに起き、その後の移動だけがまとめて進む
   */
  public nextTicks(state: SimulationWorldState, limit: number): number {
    const beatEnd = (Math.floor(state.calendarSec / BEAT_SECONDS) + 1) * BEAT_SECONDS;
    const toBeat = Math.floor((beatEnd - state.calendarSec) / state.dayPace);
    return Math.max(1, Math.min(STEP_WIDTHS[this.level], toBeat, limit));
  }

  /** 1歩の前に呼ぶ：座標を控える */
  public before(state: SimulationWorldState): void {
    this.counts ??= countsOf(state);
    this.agents = state.agents.slice();
    this.from.length = 0;
    for (const a of state.agents) this.from.push(a.x, a.y);
  }

  /** 1歩の後に呼ぶ：静けさを測り、次の刻み幅を決める。静けさを破った条件を返す（静かなら空） */
  public after(state: SimulationWorldState, ticks: number): Activity[] {
    const broken: Activity[] = [];
    const sizeM = state.scale.sizeM;
    const n = Math.max(1, this.agents.length);
    let moved = 0;
    let moving = 0;
    this.agents.forEach((a, i) => {
      moved += Math.hypot(a.x - this.from[i * 2], a.y - this.from[i * 2 + 1]);
      if (Math.hypot(a.vx, a.vy) * sizeM >= MOVING_SPEED) moving++;
    });
    const now = countsOf(state);
    const was = this.counts ?? now;
    if ((moved * sizeM) / n / ticks >= MEAN_SPEED_MAX) broken.push('a');
    if (moving / n >= MOVING_SHARE_MAX) broken.push('b');
    if (now[0] !== was[0] || now[1] !== was[1] || now[2] !== was[2]) broken.push('c');
    if (now[3] !== was[3]) broken.push('d');
    if (hasPendingReactions(state)) broken.push('e');
    this.counts = now;
    if (broken.length > 0) {
      this.level = 0;
      this.quiet = 0;
    } else if (++this.quiet >= QUIET_STEPS) {
      this.quiet = 0;
      this.level = Math.min(STEP_WIDTHS.length - 1, this.level + 1);
    }
    return broken;
  }
}

/** 個体の数・これまでに生まれた／現れた個体の数・現れた脅威の数・申し出の数 */
const countsOf = (state: SimulationWorldState): number[] => [state.agents.length, state.nextId, state.threatStats.appeared, offerCount(state)];
