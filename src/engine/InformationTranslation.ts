/**
 * 観測者（将来のプレイヤー）向けの翻訳パイプラインの入口（統合プロンプト Step 3-2）
 *
 * シミュレーターにはプレイヤーがいないため、データ構造と変換だけを用意する。
 * 伝達様式ごとの習熟度 skill（0〜1）から翻訳率を決め、
 *   翻訳率 < 0.35 … 幾何学アイコン（glyph）
 *   翻訳率 < 0.75 … ノイズ混じりの断片（fragment）
 *   それ以上     … 完全翻訳テキスト（full）
 * として見せる。記録に触れたときの記憶残響（潮珀結晶・塩像・石碑）は翻訳字幕が付くので +0.3。
 * 乱数は使わず、どの文字が欠けるかはパケット id から決まる（同じ情報は同じように欠けて見える）。
 */

import type {
  CommChannel,
  InfoTopic,
  InformationPacket,
  TranslationProfile,
  TranslationStage,
} from '../models/InformationTypes';
import { TOPIC_DEFINITIONS } from '../data/informationChannels';
import { THREAT_DEFINITIONS, type ThreatKind } from './ThreatSystem';

const GLYPHS: Record<InfoTopic, string> = {
  threat: '◆▲◆',
  vein: '◇〰◇',
  recipe: '□△○',
  event: '◎⌒◎',
  sos: '！！！',
};

/** 何も学んでいない観測者 */
export function createTranslationProfile(): TranslationProfile {
  return { skill: { voice: 0, finger_sign: 0, resonance: 0, bone_flute: 0 } };
}

export function translationStage(rate: number): TranslationStage {
  if (rate < 0.35) return 'glyph';
  if (rate < 0.75) return 'fragment';
  return 'full';
}

/** 情報の完全な文 */
export function describePacket(p: InformationPacket): string {
  const where = `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
  switch (p.topic) {
    case 'threat': {
      const label = THREAT_DEFINITIONS[p.detail as ThreatKind]?.label ?? p.detail;
      return `${where}に${label}が出た。近づくな`;
    }
    case 'vein':
      return `${where}に潮珀鉱脈が浮かんだ`;
    case 'recipe':
      return `${p.detail}の作り方：黒木と亜鉛を合わせ、塩を落として打つ`;
    case 'event':
      return `${p.detail}`;
    case 'sos':
      return `助けてくれ（${p.detail}）`;
  }
}

/** 文字の一部をノイズに置き換える（欠ける割合 = 1 − 翻訳率）。誤伝で欠けた情報にも使う */
export function garbleText(text: string, rate: number, seed: number): string {
  const chars = Array.from(text);
  let h = Math.imul(seed, 0x9e3779b1);
  return chars
    .map((c) => {
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const r = ((h >>> 0) % 1000) / 1000;
      return r < 1 - rate ? '…' : c;
    })
    .join('');
}

/**
 * 観測者がある情報を受け取ったときの見え方。
 * fidelity は情報そのものの正確さ（伝聞・劣化で欠けた分）、echo は記憶残響の字幕があるか
 */
export function translateForObserver(
  packet: InformationPacket,
  channel: CommChannel,
  fidelity: number,
  profile: TranslationProfile,
  echo = false
): { stage: TranslationStage; rate: number; text: string } {
  const rate = Math.min(1, profile.skill[channel] + (echo ? 0.3 : 0)) * Math.max(0, Math.min(1, fidelity));
  const stage = translationStage(rate);
  if (stage === 'glyph') return { stage, rate, text: GLYPHS[packet.topic] };
  const full = describePacket(packet);
  if (stage === 'full') return { stage, rate, text: full };
  return { stage, rate, text: `${TOPIC_DEFINITIONS[packet.topic].label}？ ${garbleText(full, rate, packet.id)}` };
}
