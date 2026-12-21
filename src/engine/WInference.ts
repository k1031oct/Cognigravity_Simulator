/**
 * 言動から他人の W を推し量る（2026-12-20 ユーザー判断。残りの設計判断項目4。基本原則「社会は人物から」）
 *
 * 他人の W（内側）は本人以外には直接見えない。各人は、相手ごとの推量を本人の接触の記憶（ContactMemory.guessW）に持ち、
 * 本人が実際に見聞きした言動の時だけ動かす。会話・接触・伝播の判断は、本物の W ではなくこの推量を読む。
 *
 * - 器：既存の接触の記憶（Relations。8人分・薄れ・押し出し）。新しい器は作らない。記憶が押し出されれば推量も消える
 * - 始まり：その相手について初めて手がかりを得た時、本人自身の W から始める（人は他人を自分に似ていると見ることから始める）
 * - 一回の動き：手がかりの指す W へ、感じた明瞭さ ÷ 記憶の強さの上限（CONTACT_STRENGTH_CAP＝3）だけ寄る
 *   （明瞭さ1の見聞き一回は、記憶の強さの一単位ぶん。新しい率は置かない）
 * - 手がかり：コードにある「W → 言動」の規則を、見聞きした側から逆に読んだもの（その言動と両立する W の範囲へ寄せる）。
 *   範囲の外にいる軸だけが範囲の端へ寄り、範囲の内にいる軸は動かない（一度で本物の W とは一致しない）
 *     語り（話題 vein・recipe・event、手話でない）：黙る人は w2 ≤ −0.3（InformationSituations.processInformation／askForRecipe）→ w2 > −0.3
 *     語り（話題 vein）：鉱脈を独り占めする人は w3 > 0.3 かつ w3 > w2（InformationSituations.hoardsVeins）→ w3 ≤ max(0.3, w2)
 *     見た行い（職）：banker は w3 > 0.65、mercenary は w1 > 0.45 の時だけ就く（JobAssignment.jobConditionBonus）
 *     見た行い（掘り集める）：潮珀の結節を掘り集めている相手（採掘の巡り rawShiohaku の内で、いま仕事場で働いた＝OwnedStock.atWorkNow）を
 *       知覚した → w3 ≥ 0.3（2026-12-21 ユーザー判断。値は CommunityPatterns.INVITER_W3「共同体へ誘う」と同じ。「W → 行い」の逆読みではなく、
 *       ユーザーが認めた対応付け。掘りの潮位の限度 HumanBehavior の w3 > 0.45 とは別の値）
 *     声（ふだんの語り・呼びかけの声を聞いた）：話題 vein・recipe・event の声（音声 voice・共鳴 resonance。手話は声でないので除く）が
 *       聞き手に届いた（InformationPropagation.utter の、言葉の理解を掛ける前の正確さが UNDERSTAND_FIDELITY 以上＝既存の
 *       「声は届いたが言葉で取れなかった」talkLost と同じ届き方）→ w2 ≥ 0.3（2026-12-21 ユーザー判断。沈黙側 SILENT_W2 と対称の大きさ）。
 *       言葉の理解は問わない（明瞭さ1。理解の閾値・聞き取れた語りの経路は変えない）。器（接触の記憶）に話し手がいる時だけ動く
 *     見た行い（手話を使っている）：話題 vein・recipe・event の手話（finger_sign。目で見る様式）が見る側に届いた（声と同じ届き方）
 *       → w2 ≥ 0.3（2026-12-22 ユーザー判断。w2 は声ではなく言葉への寄り＝公理2。値は声の手がかり VOICE_W2 と同じ）。
 *       置き方・前提は声の手がかりと対称：理解は問わない（見たこと自体が手がかり）・見る側が話し手を知覚していて器に話し手がいる時だけ動く・
 *       緊急の話題（threat・sos）は手話でも手がかりにしない
 *     記録：記録に残る書いた時点の語り口（authorW。古い記録は tone）へ寄る（既存の配線。直接の受け取りと同等の点はレポートに）
 *   緊急の話題（threat・sos）は誰でも語るので W の手がかりにしない。手話（失語）の人は w2 に関わらず語るので w2 の手がかりにしない
 * 乱数は使わない。測定（WInferenceMeter）は外から数えるだけで、判断へ戻さない。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { CONTACT_STRENGTH_CAP, type ContactMemory } from '../models/RelationTypes';
import type { CognitionVector } from '../models/types';
import type { CommChannel, InfoTopic } from '../models/InformationTypes';
import { clamp } from '../utils/math';
import { noteWI } from './WInferenceMeter';
import { atWorkNow } from './OwnedStock';

export type WGuess = CognitionVector;

/** 手がかり：今の推量から、その言動と両立する W（寄せる先）を返す。how は測定の経路名 */
export interface WCue {
  how: '語り' | '見た行い' | '記録' | '声';
  target: (g: readonly number[]) => WGuess;
}

/* 既存の値の写し（それぞれの規則の側の値。ここで新しく決めた値ではない） */
/** 黙る人の w2（InformationSituations：w[1] <= -0.3 は話さない） */
const SILENT_W2 = -0.3;
/** 鉱脈を独り占めする人の w3（InformationSituations.hoardsVeins：w[2] > 0.3 かつ w[2] > w[1]） */
const HOARD_W3 = 0.3;
/** 職に就く条件（JobAssignment.jobConditionBonus） */
const BANKER_W3 = 0.65;
const MERCENARY_W1 = 0.45;
/** 潮珀・結節を掘り集める行いを見た時の推量の w3 の下限（2026-12-21 ユーザー判断。CommunityPatterns.INVITER_W3 と同じ値） */
export const DIG_DEED_W3 = 0.3;

/** ふだんの語り・呼びかけの声を聞いた時の推量の w2 の下限（2026-12-21 ユーザー判断。沈黙側 SILENT_W2 と対称の大きさ） */
export const VOICE_W2 = 0.3;

/** 手話を使っているのを見た時の推量の w2 の下限（2026-12-22 ユーザー判断。声の手がかり VOICE_W2 と同値） */
export const SIGN_W2 = 0.3;

const copy = (g: readonly number[]): WGuess => [g[0], g[1], g[2], g[3]];

/** 聞き取れた語りの手がかり（話題・様式から読める範囲）。手がかりがなければ null */
export function speechCue(topic: InfoTopic, channel: CommChannel): WCue | null {
  if (topic === 'threat' || topic === 'sos') return null;
  const signing = channel === 'finger_sign';
  if (signing && topic !== 'vein') return null;
  return {
    how: '語り',
    target: (g) => {
      const t = copy(g);
      if (!signing) t[1] = Math.max(t[1], SILENT_W2);
      if (topic === 'vein') t[2] = Math.min(t[2], Math.max(HOARD_W3, t[1]));
      return t;
    },
  };
}

/**
 * ふだんの語り・呼びかけの声を聞いた手がかり（言葉の理解は問わない）。緊急の声（threat・sos）と手話（声でない）は null。
 * 寄せ先は max(推量の w2, 0.3)（それを超えて押し上げない）
 */
export function voiceCue(topic: InfoTopic, channel: CommChannel): WCue | null {
  if (topic === 'threat' || topic === 'sos') return null;
  if (channel === 'finger_sign') return null;
  return { how: '声', target: (g) => { const t = copy(g); t[1] = Math.max(t[1], VOICE_W2); return t; } };
}

/**
 * 聞き手 l に話し手 speaker の声が届いた（呼ぶ側 utter が届き方を確かめた）。言葉で取れたかは問わない。
 * 聞き手が話し手を知覚していて、聞き手の接触の記憶に話し手がいる時だけ、推量の w2 を下限へ寄せる（器は作らない）
 */
export function hearVoice(state: SimulationWorldState, l: WorldAgent, speaker: WorldAgent, topic: InfoTopic, channel: CommChannel, perceived: () => boolean): void {
  const cue = voiceCue(topic, channel);
  if (!cue) {
    noteWI(state, `声:届いたが手がかりにしない:${topic === 'threat' || topic === 'sos' ? '緊急の声' : '手話'}`);
    return;
  }
  // 測定のみ：手がかりの発火（延べ聞き手。判断には使わない）
  noteWI(state, '声:手がかりが出た:語りの声');
  if (!perceived()) {
    noteWI(state, '声:手がかりはあるが本人が話し手を知覚していない（推量は動かない）');
    return;
  }
  const c = l.contacts.find((x) => x.fromId === speaker.id);
  if (!c) {
    noteWI(state, '声:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない）');
    return;
  }
  moveGuess(state, l, c, cue, 1, true);
}

/**
 * 手話を使っているのを見た手がかり（2026-12-22。見た行い。言葉の理解は問わない）。緊急の話題（threat・sos）と手話でない様式は null。
 * 寄せ先は max(推量の w2, 0.3)（それを超えて押し上げない）
 */
export function signCue(topic: InfoTopic, channel: CommChannel): WCue | null {
  if (channel !== 'finger_sign') return null;
  if (topic === 'threat' || topic === 'sos') return null;
  return { how: '見た行い', target: (g) => { const t = copy(g); t[1] = Math.max(t[1], SIGN_W2); return t; } };
}

/**
 * 見る側 l に話し手 speaker の手話が届いた（呼ぶ側 utter が声と同じ届き方を確かめた）。言葉で取れたかは問わない。
 * 見る側が話し手を知覚していて、見る側の接触の記憶に話し手がいる時だけ、推量の w2 を下限へ寄せる（器は作らない。hearVoice と対称）
 */
export function seeSign(state: SimulationWorldState, l: WorldAgent, speaker: WorldAgent, topic: InfoTopic, channel: CommChannel, perceived: () => boolean): void {
  if (channel !== 'finger_sign') return;
  const cue = signCue(topic, channel);
  if (!cue) {
    noteWI(state, '見た行い:手話が届いたが手がかりにしない:緊急の話題');
    return;
  }
  // 測定のみ：手がかりの発火（延べ見る側。判断には使わない）
  noteWI(state, '見た行い:手がかりが出た:手話');
  if (!perceived()) {
    noteWI(state, '見た行い:手がかりはあるが本人が話し手を知覚していない（推量は動かない）:手話');
    return;
  }
  const c = l.contacts.find((x) => x.fromId === speaker.id);
  if (!c) {
    noteWI(state, '見た行い:手がかりはあるが接触の記憶にいない相手:手話');
    return;
  }
  // 測定のみ：手話で推量が動いた件（見た行いの欄は職・掘ると合わさるので、手話の分を別に数える）
  if (!c.guessW) noteWI(state, '見た行い:推量を持ち始めた:手話');
  noteWI(state, '見た行い:推量が動いた:手話');
  moveGuess(state, l, c, cue, 1, true);
}

/** 知覚した相手の行い（就いている職）の手がかり。手がかりがなければ null */
export function deedCue(o: WorldAgent): WCue | null {
  if (o.job === 'banker') return { how: '見た行い', target: (g) => { const t = copy(g); t[2] = Math.max(t[2], BANKER_W3); return t; } };
  if (o.job === 'mercenary') return { how: '見た行い', target: (g) => { const t = copy(g); t[0] = Math.max(t[0], MERCENARY_W1); return t; } };
  return null;
}

/**
 * 知覚した相手が潮珀の結節を掘り集めている（採掘の巡りの内で、いま仕事場で働いた）時の手がかり。そうでなければ null。
 * 掘りの行いの表し方は既存のもの（HumanBehavior の採掘：startRound(…'rawShiohaku') と、実際に掘れた Tick の markWork＝atWorkTick）だけを読む
 */
export function digDeedCue(state: SimulationWorldState, o: WorldAgent): WCue | null {
  if (o.workRound?.kind !== 'rawShiohaku' || !atWorkNow(state, o)) return null;
  return { how: '見た行い', target: (g) => { const t = copy(g); t[2] = Math.max(t[2], DIG_DEED_W3); return t; } };
}

/** 記録の手がかり：記録に残る書いた時点の語り口 */
export function recordCue(tone: readonly number[]): WCue {
  return { how: '記録', target: () => copy(tone) };
}

/** 本人 a の、相手 id についての推量（無ければ null）。本物の W は読まない */
export function guessOf(a: WorldAgent, id: number): WGuess | null {
  return a.contacts.find((c) => c.fromId === id)?.guessW ?? null;
}

/**
 * 本人 observer が見聞きした手がかりで、接触の記憶 c の推量を動かす。perceived＝呼ぶ側が確かめた「本人がその相手を知覚していた」。
 * 知覚していなければ動かさない（呼ぶ側が止めるので、ここへ偽で来た回数は数えるだけ）
 */
export function moveGuess(state: SimulationWorldState, observer: WorldAgent, c: ContactMemory, cue: WCue, clarity: number, perceived: boolean): void {
  if (!perceived) {
    noteWI(state, '知覚していない・聞き取れなかったのに推量が動きかけた（止めた）');
    return;
  }
  if (!c.guessW) {
    c.guessW = copy(observer.w);
    noteWI(state, `推量を持ち始めた（本人のWから）:${cue.how}`);
  }
  const g = c.guessW;
  const t = cue.target(g);
  const k = clamp(clarity, 0, 1) / CONTACT_STRENGTH_CAP;
  let moved = 0;
  for (let i = 0; i < 4; i++) {
    const before = g[i];
    g[i] = clamp(g[i] + (t[i] - g[i]) * k, -1, 1);
    moved += Math.abs(g[i] - before);
  }
  noteWI(state, `推量が更新された:${cue.how}`);
  if (moved === 0) noteWI(state, `推量が更新された:${cue.how}:既に範囲の内（動きは0）`);
}

/** 知覚した相手 o の行いを本人 a が見た（AgentInteraction の影響圏の内、a が o を知覚している時だけ呼ぶ） */
export function seeDeed(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): void {
  const cues: [string, WCue | null][] = [[o.job === 'banker' ? '銀行家' : '傭兵', deedCue(o)], ['掘り集める', digDeedCue(state, o)]];
  for (const [kind, cue] of cues) {
    if (!cue) continue;
    // 測定のみ：手がかりの種類別の発火（Tick×組。判断には使わない）
    noteWI(state, `見た行い:手がかりが出た:${kind}`);
    const c = a.contacts.find((x) => x.fromId === o.id);
    if (!c) {
      noteWI(state, '見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組）');
      noteWI(state, `見た行い:手がかりはあるが接触の記憶にいない相手:${kind}`);
      continue;
    }
    moveGuess(state, a, c, cue, 1, true);
  }
}
