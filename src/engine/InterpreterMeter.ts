/**
 * 測定のみ：通訳まわり（追随・案内・選択）が、何を根拠にしたかを数える。判断・移動へは戻さない。
 * 実際の現在位置との比較は、数えるためだけに読む。値は state.familyMeter.counts の「通訳:」から始まる欄。
 *
 * カウンタの定義（増やす場所）：
 *  - 追随（InterpreterFollow.followInterpreter が個体ごとに1回）：通訳を頼っている関係（interpreterId・interpreterUntil）が続いている個体の、反応を決める Tick ごと
 *  - 案内（BeastTalk.interpreterNear が tryGuide から呼ばれた時）：通訳を頼っている者が、脅威に語りかけようとした時
 *  - 選択（BeastTalk.betterSpeakerNear が呼ばれた時）：通訳・教わる相手の候補（400m の内で自分より通じる者）を調べた時
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { infoDistance } from '../data/informationChannels';
import { bumpFamily } from './FamilyMeter';
import { meterScope } from './MeterScope';

const bin = (m: number, edges: readonly number[]): string => {
  for (const e of edges) if (m <= e) return `${e}m以下`;
  return `${edges[edges.length - 1]}m超`;
};
const maxOf = (state: SimulationWorldState, k: string, v: number): void => {
  const c = state.familyMeter.counts;
  c[k] = Math.max(c[k] ?? 0, v);
};

export type FollowSource =
  | '知覚中（見えている通訳へ）'
  | '保持している場所（最後に見た場所へ）'
  | '情報なし非反応（見えず、見た記録もない）'
  | '止まる距離の内（寄らない）'
  | '遠すぎて寄らない（既存の0.2超）'
  | '本人の脅威の情報がなく寄らない（見えている脅威も記録の場所もない）';

/** 追随：source＝何を根拠にしたか。fix＝使った場所、actual＝その通訳の今の実際の位置（比較のためだけに読む。なければ null） */
export function noteFollow(
  state: SimulationWorldState, a: WorldAgent, source: FollowSource, fix: { x: number; y: number; how: 'perceived' | 'held' } | null, actual: { x: number; y: number } | null
): void {
  const P = `通訳:追随:${a.species}:`;
  bumpFamily(state, `${P}${source}`);
  if (!fix || !actual) return;
  const M = state.scale.sizeM;
  const off = Math.hypot(actual.x - fix.x, actual.y - fix.y) * M;
  if (fix.how === 'held') {
    const arrive = infoDistance(state.scale, 'arrive') * M;
    if (off <= arrive) bumpFamily(state, `${P}保持している場所と今の位置の比較:同じ場所（${Math.round(arrive)}m以内）`);
    else {
      bumpFamily(state, `${P}保持している場所と今の位置の比較:場所が違った`);
      bumpFamily(state, `${P}保持している場所と今の位置の比較:違った距離の計（m）`, off);
      maxOf(state, `${P}保持している場所と今の位置の比較:違った距離の最大（m）`, off);
      bumpFamily(state, `${P}保持している場所と今の位置の比較:違った距離の分布:${bin(off, [80, 300, 1000, 2000])}`);
    }
  }
}

/** 追随：保持している場所に着いたが通訳が見えない（延べ Tick） */
export function noteFollowArrivedAbsent(state: SimulationWorldState, a: WorldAgent): void {
  bumpFamily(state, `通訳:追随:${a.species}:到着時不在（保持している場所に着いたが通訳が見えない。現在位置へ追尾しない）`);
}

/** 追随：通訳を頼る関係が続いている Tick と、本人の脅威の情報の有無。old＝これまでの全体の門（世界のどこかに脅威がいれば寄る）なら寄っていたか */
export function noteFollowGate(state: SimulationWorldState, a: WorldAgent, aware: boolean): void {
  const P = `通訳:追随:${a.species}:`;
  bumpFamily(state, `${P}通訳を頼る関係が続いていたTick`);
  bumpFamily(state, `${P}本人の脅威の情報（見えている脅威か記録の場所）:${aware ? 'あり' : 'なし'}`);
  if (!aware && state.threats.length > 0) bumpFamily(state, `${P}これまでの全体の門（世界のどこかに脅威）なら寄っていた Tick（今は本人の情報がなく寄らない）`);
}

/** 案内：通訳を頼る者が脅威へ語りかけようとした時の、通訳の扱い */
export function noteGuide(state: SimulationWorldState, a: WorldAgent, got: 'perceived' | 'absent', oldWouldHave: boolean): void {
  const P = `通訳:案内:${a.species}:`;
  bumpFamily(state, `${P}通訳を頼っていた（語りかけの判断）`);
  bumpFamily(state, `${P}${got === 'perceived' ? '通訳が知覚中で近い（通訳あり）' : '通訳を知覚していない（通訳なし扱い）'}`);
  if (got === 'absent' && oldWouldHave) bumpFamily(state, `${P}これまでの判定（現在位置だけ）なら通訳が近くにいた Tick（今は知覚していないので通訳なし）`);
}

/** 選択：通訳・教わる相手の候補（自分より通じる者）。perceived＝知覚中か */
export function noteSeek(state: SimulationWorldState, a: WorldAgent, perceived: boolean): void {
  bumpFamily(state, `通訳:選択:${a.species}:400m内で自分より通じる者:${perceived ? '知覚中（候補にする）' : '知覚外（候補にしない）'}`);
}

export const compareOn = (): boolean => meterScope.compare;
