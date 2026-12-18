/**
 * 測定のみ：脅威への反応の力（ReactionMove）が通常移動の中で効いた Tick の、実際の変位を数える。判断・移動へは戻さない。
 * 値は state.familyMeter.counts の「反応移動:」から始まる欄（FamilyMeter.bumpFamily）へ入る。
 *
 * カウンタの定義（増やす場所）：
 *  - 「通常移動の中で反応の力が効いたTick」＝ AgentInteraction.applyAgentInteractionsAndMovement の中で、前の Tick に置かれた向かう点・離れる点があり、
 *    反応の力を速度へ足した個体の、その Tick を1件（座標を更新した直後に1回だけ増やす）。個体ごとに反応した Tick だけを数える（全個体の走査はしない）
 *  - 「実際の変位」＝その Tick の座標の変化（目標へ押す力・間合い・慣性を含む、その個体の実際の移動。反応の力だけの分は「反応の力の大きさ」）
 *  - 「旧直接一歩の歩幅との比較（参考）」＝ これまで座標を直接動かしていた一歩の歩幅（逃げる 0.005・向かう 0.006／海の民 0.01・通訳へ 0.004）との比。通常移動の既存の定義ではない
 *  - 通常移動の外の直接座標ステップは、社会側の脅威反応にはもう置いていない（構造確認 socialRemainderStructureCheck.ts D1 でコードの書き込み箇所の 0 を確認）。この欄はカウンタを持たない
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';
import { threatGroup } from './ThreatShiftMeter';
import type { ReactionPush } from './ReactionMove';

const OLD_FLEE_STEP = 0.005;
const OLD_INTERPRETER_STEP = 0.004;
const oldStep = (a: WorldAgent, mode: string, kind: string): number =>
  kind.startsWith('通訳') ? OLD_INTERPRETER_STEP : mode === 'flee' ? OLD_FLEE_STEP : a.species === 'abyssal' ? 0.01 : 0.006;

/** 座標を更新した直後に呼ぶ。from＝更新前の座標、raw＝更新前の座標＋速度（境界で切る前） */
export function noteReactionMove(state: SimulationWorldState, a: WorldAgent, from: { x: number; y: number }, raw: { x: number; y: number }, push: ReactionPush): void {
  const M = state.scale.sizeM;
  const c = state.familyMeter.counts;
  const actual = Math.hypot(a.x - from.x, a.y - from.y);
  const force = Math.hypot(push.dx, push.dy) * 0.84;
  const g = push.goals[0];
  const grp = threatGroup(a);
  const P = `反応移動:${grp}:${g.kind}:${g.mode === 'flee' ? '離れる' : '向かう'}:`;
  const ref = oldStep(a, g.mode, g.kind);
  bumpFamily(state, `${P}通常移動の中で反応の力が効いたTick`);
  bumpFamily(state, `${P}実際の変位の計（m）`, actual * M);
  c[`${P}実際の変位の最大（m）`] = Math.max(c[`${P}実際の変位の最大（m）`] ?? 0, actual * M);
  bumpFamily(state, `${P}反応の力の大きさの計（m）`, force * M);
  const r = ref > 0 ? actual / ref : 0;
  bumpFamily(state, `${P}旧直接一歩の歩幅との比較（参考）:${r <= 1.0001 ? '歩幅以下' : r <= 2 ? '歩幅の2倍まで' : r <= 5 ? '歩幅の5倍まで' : '歩幅の5倍超'}`);
  if (r > 1.0001) {
    bumpFamily(state, `${P}旧直接一歩の歩幅を越えたTick（参考）`);
    bumpFamily(state, `${P}旧直接一歩の歩幅を越えた超過距離の計（m・参考）`, (actual - ref) * M);
  }
  const before = Math.hypot(g.x - from.x, g.y - from.y);
  const after = Math.hypot(g.x - a.x, g.y - a.y);
  if (g.mode === 'flee') bumpFamily(state, `${P}点との距離が${after > before ? '開いた' : '開かなかった'}Tick`);
  else {
    bumpFamily(state, `${P}点との距離が${after < before ? '縮まった' : '縮まらなかった（行き過ぎ・押し戻し）'}Tick`);
    if (after < g.stop) bumpFamily(state, `${P}止まる距離の内へ入ったTick`);
  }
  if (raw.x !== a.x || raw.y !== a.y) bumpFamily(state, `${P}世界の物理境界（0.04〜0.96）で切れたTick`);
  if (push.trapped > 0) bumpFamily(state, `${P}閉じ込められていて押せなかった点`, push.trapped);
  bumpFamily(state, `${P}置かれた点の数（同じ Tick）:${push.goals.length}`);
  if (grp === '人間・働けない子') bumpFamily(state, `${P}働けない子の Tick`);
}
