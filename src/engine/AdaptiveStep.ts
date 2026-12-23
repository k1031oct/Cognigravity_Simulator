/**
 * 適応的な刻み幅（デバッグ用の早送り。SimulationEngine.stepAdaptive だけが使う。通常の step(1) はここを通らない）
 *
 * 世界の静けさが QUIET_STEPS ステップ続くごとに刻み幅を ×4（1→4→16→60秒）へ広げ、活動があれば次のステップから1秒へ戻す。
 * 活動はステップを進めた後に分かるので、活動の始まったそのステップは広い刻みのまま終わっている（巻き戻さない）。
 * 静けさの条件（すべて満たす時だけ静か）：
 *  (a) 個体の平均移動量が QUIET_MEAN_MPS 未満（ステップの実際の座標の差 ÷ 秒）
 *  (b) 速度が MOVING_MPS 以上の個体の割合が QUIET_MOVING_SHARE 未満。座標の差でなく速度そのものを見る：
 *      変位だけだと「粗く進める → 動かない → 静か」と自分で自分を強めてしまう
 *  (c) 出生・死亡・出現（個体と脅威）がない
 *  (d) 伴侶の申し出の数が変わらない
 *  (e) 脅威への反応の目標が置かれていない
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { BEAT_SECONDS } from '../data/timeScale';
import { offerCount } from './MateConsentMeter';

export const STEP_WIDTHS = [1, 4, 16, 60] as const;
export const QUIET_STEPS = 3;
const QUIET_MEAN_MPS = 0.02;
const MOVING_MPS = 0.3;
const QUIET_MOVING_SHARE = 0.02;

/** 静けさを破った条件 */
export type Activity = 'a' | 'b' | 'c' | 'd' | 'e';

export interface StepBaseline {
  at: Map<WorldAgent, { x: number; y: number }>;
  nextId: number;
  population: number;
  appeared: number;
  offers: number;
}

/** ステップの前の控え */
export const takeBaseline = (state: SimulationWorldState): StepBaseline => ({
  at: new Map(state.agents.map((a) => [a, { x: a.x, y: a.y }])),
  nextId: state.nextId,
  population: state.agents.length,
  appeared: state.threatStats.appeared,
  offers: offerCount(state),
});

/** ステップの後に、控えと比べて静けさを破った条件を並べる（空なら静か） */
export function activityOf(state: SimulationWorldState, before: StepBaseline, ticks: number): Activity[] {
  const sizeM = state.scale.sizeM;
  let moved = 0;
  let compared = 0;
  let moving = 0;
  for (const a of state.agents) {
    if (Math.hypot(a.vx, a.vy) * sizeM >= MOVING_MPS) moving++;
    const p = before.at.get(a);
    if (!p) continue;
    moved += Math.hypot(a.x - p.x, a.y - p.y) * sizeM;
    compared++;
  }
  const out: Activity[] = [];
  if (compared > 0 && moved / compared / ticks >= QUIET_MEAN_MPS) out.push('a');
  if (state.agents.length > 0 && moving / state.agents.length >= QUIET_MOVING_SHARE) out.push('b');
  // 個体が生まれるたび nextId が進む。同じ数の死と誕生が重なっても、置き換わっても、どちらかで分かる
  if (state.nextId !== before.nextId || state.agents.length !== before.population || state.threatStats.appeared !== before.appeared) out.push('c');
  if (offerCount(state) !== before.offers) out.push('d');
  if (state.reactionGoals.size > 0) out.push('e');
  return out;
}

/**
 * 次に進める Tick 数。拍（判断・社会・環境）の番の Tick はいつも単独の1 Tick にし、その手前で刻みを切る：
 * 拍が通常モードと同じ暦秒に来て、判断が決めた行き先がそれより前の時間へさかのぼって効かない。切っても刻み幅の段は変えない
 */
export function ticksToTake(state: SimulationWorldState, limit: number): number {
  const toBeat = Math.ceil(state.calendarSec / BEAT_SECONDS) * BEAT_SECONDS - state.calendarSec;
  return Math.min(state.macroDt, limit, Math.max(1, Math.floor(toBeat / state.dayPace)));
}
