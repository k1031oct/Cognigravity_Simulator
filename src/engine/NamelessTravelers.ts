/**
 * 名もなき旅人と、次の世界へ渡る遺物（ISSUE-05）
 *
 * 『名もなき旅人』は一人の偉人の名ではなく、世界が終わる瞬間にそこに残っていた者たちの総称。
 * 終幕を迎えた偉人だけでなく、まだ在る偉人・遺物となった偉人、そして人の系譜に連なる
 * 名もなき者たち（人間・元人間・不死個体）も含む。
 * 旅人の思考偏差 W がひとつの成分に強く突出していれば（一つの執着に生きた者）、その性質に応じた遺物を残し、
 * 遺物は世界ループを越えて次の世界の住人の思考を自分の W へと引き寄せる。
 */

import type { InheritedRelic, NamelessTraveler } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import {
  MAX_INHERITED_RELICS,
  RELIC_DEVIATION_THRESHOLD,
  RELIC_FOCUS_MARGIN,
  RELIC_NAMES,
} from '../data/worldConstants';
import { clamp } from '../utils/math';

const RELIC_INFLUENCE_RADIUS = 0.1;
const RELIC_PULL_RATE = 0.002;

function isTraveler(a: WorldAgent): boolean {
  return a.isLegend || a.species === 'human' || a.formerHuman || a.isImmortal;
}

function displayNameOf(a: WorldAgent): string {
  return a.name ?? `名もなき${a.getOriginLabel()} #${a.id}`;
}

/** 最大成分の軸・その絶対値・2番目の成分との差（突出度） */
function dominantAxis(w: readonly number[]): {
  axis: 0 | 1 | 2 | 3;
  magnitude: number;
  focus: number;
} {
  const order = [0, 1, 2, 3].sort((x, y) => Math.abs(w[y]) - Math.abs(w[x]));
  const magnitude = Math.abs(w[order[0]]);
  return {
    axis: order[0] as 0 | 1 | 2 | 3,
    magnitude,
    focus: magnitude - Math.abs(w[order[1]]),
  };
}

/**
 * 世界の終わり（final_shore）の瞬間に呼ぶ。名もなき旅人を確定し、次の世界へ渡す遺物を選ぶ。
 * 返り値は年代記の結末文に添える一文。
 */
export function concludeWithNamelessTravelers(
  state: SimulationWorldState,
  finalFigure: WorldAgent
): string {
  const travelers = state.agents.filter((a) => a === finalFigure || isTraveler(a));
  state.namelessTravelers = travelers.map((a) => ({
    agentId: a.id,
    displayName: displayNameOf(a),
    species: a.species,
    isLegend: a.isLegend,
    w: [...a.w] as NamelessTraveler['w'],
  }));

  const relics: InheritedRelic[] = travelers
    .map((a) => ({ a, ...dominantAxis(a.w) }))
    .filter((t) => t.magnitude >= RELIC_DEVIATION_THRESHOLD && t.focus >= RELIC_FOCUS_MARGIN)
    .sort((x, y) => y.magnitude - x.magnitude)
    .slice(0, MAX_INHERITED_RELICS)
    .map(({ a, axis }) => ({
      relicId: `relic-${state.cycleCount}-${a.id}`,
      name: RELIC_NAMES[axis],
      axis,
      x: a.x,
      y: a.y,
      w: [...a.w] as InheritedRelic['w'],
      sourceName: displayNameOf(a),
      originCycle: state.cycleCount,
    }));
  state.pendingRelics = relics;

  const legendCount = travelers.filter((a) => a.isLegend).length;
  appendWorldLog(
    state,
    `🧳【名もなき旅人】世界の終わりに残っていたのは${travelers.length}人（うち偉人${legendCount}人）。彼らはまとめて『名もなき旅人』と呼ばれることになります。`,
    'text-slate-100'
  );
  for (const r of relics) {
    appendWorldLog(
      state,
      `🗝️【遺物】${r.sourceName}は『${r.name}』を残しました。それは次の世界へと持ち越されます。`,
      'text-amber-200'
    );
  }

  const relicText =
    relics.length > 0
      ? `次の世界には『${relics.map((r) => r.name).join('』『')}』が残された。`
      : '誰も遺物を残さず、次の世界はまっさらなまま始まる。';
  return `最後まで残った${travelers.length}人は『名もなき旅人』として語られる。${relicText}`;
}

/** 世界ループの再創世時に呼ぶ。前の世界の遺物をこの世界へ据える */
export function carryRelicsIntoNewWorld(state: SimulationWorldState): void {
  state.inheritedRelics = state.pendingRelics;
  state.pendingRelics = [];
  state.namelessTravelers = [];
  for (const r of state.inheritedRelics) {
    if (r.axis === 2) {
      for (let i = 0; i < 3; i++) {
        state.shiohakuNodes.push({ x: r.x, y: clamp(r.y, 0.69, 0.78), value: 20 });
      }
    }
    appendWorldLog(
      state,
      `🗝️【前の世界の遺物】${r.sourceName}の『${r.name}』が、新しい世界の片隅に残っています。`,
      'text-amber-200'
    );
  }
}

/** 毎Tick：遺物の周囲の個体の思考偏差を、遺物を残した旅人の W へ微弱に引き寄せる */
export function applyInheritedRelicFields(state: SimulationWorldState): void {
  if (state.inheritedRelics.length === 0) return;
  for (const r of state.inheritedRelics) {
    for (const a of state.agents) {
      if (a.isLegend) continue;
      if (
        Math.abs(a.x - r.x) > RELIC_INFLUENCE_RADIUS ||
        Math.abs(a.y - r.y) > RELIC_INFLUENCE_RADIUS
      ) {
        continue;
      }
      if (Math.hypot(a.x - r.x, a.y - r.y) >= RELIC_INFLUENCE_RADIUS) continue;
      for (let k = 0; k < 4; k++) {
        a.w[k] = clamp(a.w[k] + (r.w[k] - a.w[k]) * RELIC_PULL_RATE, -1, 1);
      }
    }
  }
}
