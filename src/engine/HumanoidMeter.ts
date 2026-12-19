/**
 * 測定のみ：人型の山の民の行き先と意識の主（HumanoidSense）を数える。判断・移動へは戻さない。
 * 欄は FamilyMeter.bumpFamily の「人型:」で始まる名前（runOne.ts の result.family.counts）。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { ShiohakuNode } from '../models/types';
import { bumpFamily } from './FamilyMeter';
import { perceivesPerson } from './InterpreterSense';
import type { NearTouch } from './AwakeningMeter';

export type HumanoidGoal = 'perceived' | 'held' | 'node' | 'wander';
const LABEL: Record<HumanoidGoal, string> = {
  perceived: '知覚できた海の民を目標にした',
  held: '最後に見た場所へ向かった',
  node: '潮珀の結節（場所。今回は変更なし）を目標にした',
  wander: '徘徊に落ちた（既存の行き先）',
};

/** 人型の1 Tick の行き先の出どころ。target が海の民なら、いま知覚しているかを確かめ直す（知覚外の現在位置の使用は構造上0） */
export function noteHumanoidGoal(state: SimulationWorldState, a: WorldAgent, goal: HumanoidGoal, target: WorldAgent | null): void {
  bumpFamily(state, `人型:行き先:${LABEL[goal]}`);
  if (target && !perceivesPerson(state, a, target)) bumpFamily(state, '人型:行き先:知覚外の現在位置を使った');
}

/** 意識が満ちて主（awareOf）を覚えた時：相手の種類と、海の民ならいま知覚していたか */
export function noteHumanoidMaster(state: SimulationWorldState, a: WorldAgent, ab: WorldAgent | null, hasNode: boolean): void {
  if (ab) bumpFamily(state, `人型:主:海の民:${perceivesPerson(state, a, ab) ? '知覚した相手' : '知覚していない相手'}`);
  else bumpFamily(state, hasNode ? '人型:主:潮珀の結節（場所）' : '人型:主:なし');
}

/** 測定のみ：既存の接触の測定（AwakeningMeter）に渡す、世界で最寄りの結節と海の民（判断には使わない） */
export function nearForMeter(state: SimulationWorldState, a: WorldAgent): NearTouch {
  let node: ShiohakuNode | null = null;
  let dNode = Infinity;
  for (const n of state.shiohakuNodes) {
    const d = Math.hypot(n.x - a.x, n.y - a.y);
    if (d < dNode) ((dNode = d), (node = n));
  }
  let ab: WorldAgent | null = null;
  let dAb = Infinity;
  for (const o of state.agents) {
    if (o.species !== 'abyssal') continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d < dAb) ((dAb = d), (ab = o));
  }
  return { node, dNode, ab, dAb };
}
