/**
 * 「その原料を仕事で使う人か」（2026-12-21 判断14。Trade.usesRaw の置き換え。社会は人物から）。
 *
 * 本人について（usesOwnRaw）：職の名から引く固定の表は使わない。本人の履歴（OwnGoods）に、今の職でその原料を使った記録
 * （used>0。OwnGoods.noteUsedGood が本人の仕事で原料を使った時に書く）があれば「使う」。履歴がなければ「該当なし」
 * （固定表で補わない）。今の職に限るのは、もとの usesRaw の意味が「自分の（今の）仕事で使う原料」だったため。
 * 他人について（seenUsesRaw）：見る人 v が相手 o をいま知覚している（InterpreterSense.perceivesPerson）時だけ、o の働きの事実
 * （o の履歴）を読む。知覚していない相手は「使う人」と読めない（false）。
 * 新しい値はない。測定（接頭辞「本人の品:原料を使う:」）は数えるだけで判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { RawKind } from '../models/CommerceTypes';
import { perceivesPerson } from './InterpreterSense';
import { noteOwnGoods } from './OwnGoods';

const M = '原料を使う:';

/** 本人の履歴だけ：今の職でその原料を使った記録があるか（記録を読むだけ。測定はしない） */
export const hasUsedRaw = (a: WorldAgent, kind: RawKind): boolean => a.ownGoods.some((g) => g.out === kind && g.job === a.job && g.used > 1e-9);

/**
 * 本人の履歴を読んだ回数（測定のみ。売れる量 Trade.sellable は世界の状態を受け取らないので、世界の測定の欄ではなくこの集計に数える。
 * 1つの実行＝1つのプロセスで使う runOne が終了時に読む。判断へは戻さない）
 */
export const ownRawReads = { withRecord: 0, noRecord: 0 };

/** 本人が自分の仕事でその原料を使う人か（本人の履歴。記録がなければ「該当なし」） */
export function usesOwnRaw(a: WorldAgent, kind: RawKind): boolean {
  const yes = hasUsedRaw(a, kind);
  if (yes) ownRawReads.withRecord++;
  else ownRawReads.noRecord++;
  return yes;
}

/** 見る人 v が、相手 o をその原料を使う人と読めるか（知覚した相手だけ。読むのは o の働きの事実＝o の履歴） */
export function seenUsesRaw(state: SimulationWorldState, v: WorldAgent, o: WorldAgent, kind: RawKind, where: string): boolean {
  if (!perceivesPerson(state, v, o)) {
    noteOwnGoods(state, `${M}他人:${where}:知覚していない相手（読まない）`);
    return false;
  }
  const yes = hasUsedRaw(o, kind);
  noteOwnGoods(state, `${M}他人:${where}:知覚した相手を読んだ:${yes ? '使う' : '使わない'}`);
  return yes;
}
