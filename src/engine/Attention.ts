/**
 * 関係記憶の注意（第1段階の追加修正：実際に接触した相手の記憶を、本人の注意・接近・再接触へ戻す）
 *
 * 注意は一人に向ける。選び方は新しい閾値や台本の段階を置かず、既存の材料だけを次の順で使う。
 *  (a) 意識の主（海の民）を覚えた山の民（意識を得たばかり・登る前）は、その主だけが注意対象。別の相手へは乗り換えない。
 *  (b) それ以外は、bondWith（実際に接触して蓄積した相手。最大4件）のうち、今の蓄積（古いほど薄れる）が最も大きい一人。
 *      同値の時だけ、最後に見たティックが新しい方、それでも同じなら本人の接触の記憶に残る引力が大きい方。
 *
 * 注意対象が見える距離（deedSee）以内で実際に知覚できていれば（既存の視界の定義。霧・遮蔽で見えなければ見えていない）、その相手の今の位置を移動の材料にする。見えていなければ
 * 現在位置は使わず、最後に実際に見た場所（bondWith の x・y・seen。主を覚えた山の民は主の最後に見た場所 awareX/Y）を使う。
 * ただし行き先（excursionDestination）としては、本人がその場所に着いて相手を知覚できなければ、また実際に見るまでそこへは向かわない（bondWith の missed。記憶と注意対象の選び方は変えない）。
 * 全個体どうしの表や全人口の走査は持たない（見えているかの確認は注意対象の一人だけ）。乱数は使わない。
 *
 * 優先順位：潮・生理（帰還・採食の往復・生理の線以下）・老齢・沈殿葬・伴侶・採食・務め（nativePurposeTarget）はこれより前に来る。
 * ここは、それらに当たらない時の行き先の基準だけを与える。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { infoDistance } from '../data/informationChannels';
import { nearbyAgents } from './InformationPropagation';
import { BOND_FADE_TICKS, markSeen } from './MateBonds';
import { TARGET_PUSH_STOP } from '../models/AgentMotion';
import { knowsNoWay } from './NoWay';
import { noteCausal } from './EmergenceMeter';
import { noteAttention } from './AttentionMeter';
import { perceivesPerson } from './InterpreterSense';
import { noteSeenById } from './CopresenceMeter';
import { bumpFamily } from './FamilyMeter';

export interface Attention {
  id: number;
  /** master＝意識の主（山の民の決定済みの形）／bond＝実際に接触して蓄積した相手のうち蓄積が最も大きい一人 */
  kind: 'master' | 'bond';
  /** 見える距離以内で、今実際に見えているか */
  visible: boolean;
  /** x・y が使えるか（見えている、または最後に見た場所の記録がある） */
  has: boolean;
  /** 見えていれば相手の今の位置、見えていなければ最後に見た場所（has が false の時は無効） */
  x: number;
  y: number;
  /** 最後に見たティック（見えていれば今のティック。記録がなければ -1） */
  seen: number;
}

/**
 * 見える範囲（r）の内にいて、いま実際に知覚できている、その id の個体（索引の近くの候補から。見えなければ null）。
 * 知覚は既存の視界の定義（InterpreterSense.perceivesPerson：見晴らし・霧・間の地面と建物の遮蔽・種族の目と耳）。
 * 距離の内でも霧・遮蔽で知覚できない相手の今の位置は返さない（呼ぶ側は最後に見た場所を使う）
 */
export function seenById(state: SimulationWorldState, a: WorldAgent, id: number, r: number): WorldAgent | null {
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o.id !== id) continue;
    if (Math.hypot(o.x - a.x, o.y - a.y) > r) break;
    const perceived = perceivesPerson(state, a, o);
    noteSeenById(state, a, true, perceived);
    return perceived ? o : null;
  }
  noteSeenById(state, a, false, false);
  return null;
}

const memo = new WeakMap<WorldAgent, { tick: number; att: Attention | null }>();

/** 今の本人の注意対象（なければ null）。1ティックに1回だけ決める */
export function attentionOf(state: SimulationWorldState, a: WorldAgent): Attention | null {
  // 注意対象の候補がいない個体は、何も調べない（全人口の走査はしない）
  if (a.partnerId !== null || (a.bondWith.length === 0 && !masterAware(a))) return null;
  const m = memo.get(a);
  if (m && m.tick === state.tick) return m.att;
  const att = decide(state, a);
  memo.set(a, { tick: state.tick, att });
  if (att) noteAttention(state, a, att);
  return att;
}

/** 意識の主を覚えた山の民か（意識を得たばかりで、伴侶なく、登る前） */
export function masterAware(a: WorldAgent): boolean {
  return a.species === 'highlander' && a.genesis === 'conscious' && a.partnerId === null && a.awareOf?.kind === 'abyssal';
}

function decide(state: SimulationWorldState, a: WorldAgent): Attention | null {
  if (a.partnerId !== null) return null;
  if (a.bondWith.length === 0 && !masterAware(a)) return null;
  const see = infoDistance(state.scale, 'deedSee');
  // (a) 意識の主を覚えた山の民：主だけ。主の最後に見た場所は awareX/Y（決定済みの形）
  if (masterAware(a)) {
    const id = a.awareOf!.kind === 'abyssal' ? a.awareOf!.id : -1;
    const o = seenById(state, a, id, see);
    const e = a.bondWith.find((x) => x.id === id);
    if (o) {
      if (e) markSeen(state, e, o);
      return { id, kind: 'master', visible: true, has: true, x: o.x, y: o.y, seen: state.tick };
    }
    return { id, kind: 'master', visible: false, has: a.awareSeen >= 0, x: a.awareX, y: a.awareY, seen: a.awareSeen };
  }
  // (b) 蓄積が最も大きい一人（同値だけ、最後に見たティックの新しい方、それでも同じなら既存の W の引力の大きい方）
  let best = a.bondWith[0];
  let bestV = nowOf(state, best);
  for (let i = 1; i < a.bondWith.length; i++) {
    const e = a.bondWith[i];
    const v = nowOf(state, e);
    if (v > bestV || (v === bestV && (e.seen > best.seen || (e.seen === best.seen && pullTo(state, a, e.id) > pullTo(state, a, best.id))))) {
      best = e;
      bestV = v;
    }
  }
  const o = seenById(state, a, best.id, see);
  if (o) {
    markSeen(state, best, o);
    return { id: best.id, kind: 'bond', visible: true, has: true, x: o.x, y: o.y, seen: state.tick };
  }
  return { id: best.id, kind: 'bond', visible: false, has: best.seen >= 0, x: best.x, y: best.y, seen: best.seen };
}

/** 蓄積の今の値（会わない間はゆっくり薄れる。MateBonds と同じ式） */
export function nowOf(state: SimulationWorldState, e: { v: number; t: number }): number {
  return e.v * Math.exp(-(state.tick - e.t) / BOND_FADE_TICKS);
}

/**
 * 同値の時の最後の決め手：本人の接触の記憶（会話・記録で受け取った時に残した引力。ContactMemory.pull）のうち、その相手から受け取った最も強い記憶の引力。
 * 記憶がなければ -1。相手の今の W は読まない（以前は相手が見えていなくても世界の個体の今の W から引力を計算していた。2026-12-20 社会・組織の塊）
 */
function pullTo(state: SimulationWorldState, a: WorldAgent, id: number): number {
  let best: { pull: number; strength: number } | null = null;
  for (const c of a.contacts) {
    if (c.fromId !== id || c.pull === undefined) continue;
    if (!best || c.strength > best.strength) best = { pull: c.pull, strength: c.strength };
  }
  bumpFamily(state, `社会組織:注意の決め手:${best ? '接触の記憶の引力' : '記憶なし（-1）'}`);
  return best ? best.pull : -1;
}

/**
 * 海の民の行き先の基準（越境中と、帰還・生理の線に当たらない故郷の周期）：注意対象がいて、見えていればその相手の今の位置、見えていなければ最後に見た場所。
 * 関係記憶がない時（または最後に見た場所の記録がない時）は null＝呼ぶ側の段の既存の形のまま（越境の帯・故郷の帯）。
 * 見えていない相手の最後に見た場所に本人が着いた（押す力の止まる距離 TARGET_PUSH_STOP の内）のに知覚できなければ、記憶に missed を残し、
 * また実際に見る（markSeen が消す）まで null。使うのは本人の位置・記憶・知覚だけで、相手が世界にいるかは調べない
 */
export function excursionDestination(state: SimulationWorldState, a: WorldAgent): { x: number; y: number; visible: boolean; att: Attention } | null {
  const att = attentionOf(state, a);
  if (!att || att.kind !== 'bond' || !att.has) return null;
  if (!att.visible) {
    const e = a.bondWith.find((x) => x.id === att.id);
    if (e) {
      if (e.missed !== undefined) return null;
      if (Math.hypot(att.x - a.x, att.y - a.y) <= TARGET_PUSH_STOP) {
        e.missed = state.tick;
        noteCausal(state, `attn:注意をやめた:最後に見た場所に着いて相手が見えなかった:${a.species}`);
        return null;
      }
    }
  }
  // 伝い歩きで輪を回り、着けないと知った場所へは向かわない（呼ぶ側の段の既存の形のまま。engine/NoWay）。
  // 最後に見た場所なら、着いて会えなかった時と同じ missed を残し、また実際に見るまで向かわない
  if (knowsNoWay(a, att.x, att.y)) {
    const e = att.visible ? undefined : a.bondWith.find((x) => x.id === att.id);
    if (e) {
      e.missed = state.tick;
      noteCausal(state, `attn:注意をやめた:最後に見た場所へは着けないと知った:${a.species}`);
    }
    return null;
  }
  return { x: att.x, y: att.y, visible: att.visible, att };
}
