/**
 * 文化・信仰のラベルの登録（後付けのラベル。因果には関わらない）
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';

/**
 * 失敗の文化を創発登録しログ出力する
 */
export function emergeCulture(
  state: SimulationWorldState,
  id: string,
  name: string,
  desc: string
): void {
  if (state.cultures[id]) return;
  state.cultures[id] = { name, tick: state.tick };
  appendWorldLog(state, `🕯️【失敗の文化：${name}】${desc}`, 'text-lime-300');
}

/**
 * 信仰を創発登録しログ出力する
 */
export function emergeFaith(
  state: SimulationWorldState,
  id: string,
  name: string,
  desc: string
): void {
  if (state.faiths[id]) return;
  state.faiths[id] = { name, tick: state.tick };
  appendWorldLog(state, `⛩️【信仰の成立：${name}】${desc}`, 'text-violet-300');
}
