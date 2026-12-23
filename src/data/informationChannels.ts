/**
 * 伝達様式・翻訳率・記録媒体・話題の定義（情報の伝播 Step 3-2）
 *
 * 距離はシミュレーターの正規化座標（0〜1）。霧は足元の霧、水の中かどうかは潮で動く海面と地面の高さで決まる
 * （engine/space/Terrain。浅瀬の塩害と同じ境界）。
 */

import { perCalendarBeat } from '../data/timeScale';
import type { CommChannel, InfoTopic, MediumKind } from '../models/InformationTypes';
import type { Species } from '../models/types';
import { metersToNorm, type WorldScale } from './worldScale';

/** 濃霧（砂絵が数時間で消える霧の濃さ） */
export const DENSE_MIST = 0.65;
/** 強風（砂絵が数時間で消える風の強さ。風の仕組みが入るまで windLevel は常に 0） */
export const STRONG_WIND = 0.6;

export interface ChannelDefinition {
  label: string;
  /** 晴れた空気中で届く現実の距離（m） */
  rangeM: number;
  /** 霧の濃さ1あたりの減衰（届く距離 × (1 − mistDamping × 霧)） */
  mistDamping: number;
  /** 風の強さ1あたりの減衰（届く距離 × (1 − windDamping × 風)） */
  windDamping: number;
  /** 水の中での届く距離の倍率 */
  waterFactor: number;
  /** 霧の濃さ1あたり、届いても言葉が途切れて欠ける割合（受け取る正確さ × (1 − mistNoise × 霧)） */
  mistNoise: number;
  /** 受け取れる正確さの上限（骨笛は「危険・集合」の圧縮コードしか運べない） */
  maxFidelity: number;
  /** この様式で運べる話題（骨笛は警告と助けを求める声だけ） */
  topics: InfoTopic[];
}

export const CHANNEL_DEFINITIONS: Record<CommChannel, ChannelDefinition> = {
  voice: {
    label: 'タイダル音声',
    // ふつうの会話の声（10〜20m）
    rangeM: 15,
    mistDamping: 0.5,
    windDamping: 0.4,
    mistNoise: 0.4,
    maxFidelity: 1,
    waterFactor: 0.3,
    topics: ['threat', 'vein', 'recipe', 'event', 'sos'],
  },
  finger_sign: {
    label: '指折り手話',
    // 見通しのよいところで手の形が読める距離
    rangeM: 40,
    mistDamping: 0.85,
    windDamping: 0.1,
    mistNoise: 0,
    maxFidelity: 1,
    waterFactor: 0.2,
    topics: ['threat', 'vein', 'recipe', 'event', 'sos'],
  },
  resonance: {
    label: '潮珀低周波共鳴',
    // 空気中の低周波ハミング（水中は waterFactor 倍）
    rangeM: 30,
    mistDamping: 0,
    windDamping: 0,
    mistNoise: 0,
    maxFidelity: 1,
    waterFactor: 2.5,
    topics: ['threat', 'vein', 'recipe', 'event', 'sos'],
  },
  bone_flute: {
    label: '骨笛ピクトグラム',
    // 以前の「助けを求める」半径 0.2 を晴れた空気中の届く距離として引き継ぐ
    // 骨笛・指笛（500m〜1km）
    rangeM: 700,
    mistDamping: 0.2,
    windDamping: 0.3,
    mistNoise: 0.1,
    maxFidelity: 0.6,
    waterFactor: 0.3,
    topics: ['threat', 'sos'],
  },
};

/** 種族のふだんの伝達様式 */
export const NATIVE_CHANNEL: Record<Species, CommChannel> = {
  human: 'voice',
  highlander: 'finger_sign',
  abyssal: 'resonance',
};

/**
 * 伝達様式そのものの受け取りやすさ（0〜1）。言葉の隔たりは別に、聞き手の言語の理解（LanguageTypes.understanding）で掛ける
 * （三言語 2026-12-12。それまでは出自 heritage で様式の翻訳率を決めていた）。
 * 声は誰にでも聞こえる。指話は山の民の身ぶりで、ほかの者には形が読み取りにくい。共鳴は水を伝わる内部振動なので、
 * 水に浸かっていない海の民以外には聞き取りにくい。骨笛は言葉ではなく圧縮コード（危険・集合）なので言語によらない
 */
export function translationRate(channel: CommChannel, listener: Species, listenerInWater = false): number {
  switch (channel) {
    case 'voice':
      return 1;
    case 'finger_sign':
      return listener === 'highlander' ? 1 : 0.8;
    case 'resonance':
      return listener === 'abyssal' || listenerInWater ? 1 : 0.7;
    case 'bone_flute':
      return listener === 'human' ? 0.9 : 0.5;
  }
}

/** 骨笛は言葉ではないので、聞き手の言語の理解を掛けない */
export const isLanguageChannel = (channel: CommChannel): boolean => channel !== 'bone_flute';

export interface TopicDefinition {
  label: string;
  /** 会話で知った記憶が古びて使えなくなるまでのティック（Infinity は忘れない） */
  memoryTicks: number;
  /** 記録に残す価値（w2 の高い者が外部メモリ化する衝動に掛かる） */
  importance: number;
}

export const TOPIC_DEFINITIONS: Record<InfoTopic, TopicDefinition> = {
  threat: { label: '脅威の目撃', memoryTicks: 24, importance: 0.6 },
  vein: { label: '潮珀鉱脈の浮上', memoryTicks: 240, importance: 0.8 },
  recipe: { label: '道具と亜鉛手袋の作り方', memoryTicks: Infinity, importance: 1 },
  event: { label: '出来事（人の行い・起きたこと）', memoryTicks: Infinity, importance: 0.9 },
  sos: { label: '助けを求める声', memoryTicks: 0, importance: 0 },
};

export interface MediumDefinition {
  label: string;
  /** ふだんの1ティックあたりの判読度の低下 */
  baseDecay: number;
  /** 霧律1あたりの追加の低下（湿気） */
  mistDecay: number;
  /** 濃霧（DENSE_MIST 超え）での追加の低下 */
  denseMistDecay: number;
  /** 風の強さ1あたりの追加の低下（飛ばされる・削られる） */
  windDecay: number;
  /** 水没しているティックの追加の低下 */
  floodDecay: number;
  /** 海の領域（海の帯域。地形から引く Geography.inSeaBands）に置かれている間の塩害 */
  saltDecay: number;
}

export const MEDIUM_DEFINITIONS: Record<MediumKind, MediumDefinition> = {
  // 砂絵の物理的な寿命は sandArts の life が持つ（FateAndMortalityProcessor）。ここは表示用
  SAND_MANDALA: { label: '砂絵', baseDecay: 0, mistDecay: 0, denseMistDecay: 0, windDecay: 0, floodDecay: 0, saltDecay: 0 },
  // 乾いた内陸なら判読の下限まで約1500tick（ゲーム内4か月）、霧の湿気で縮み、満潮に浸かると数ティックで滲む
  REED_PAPER_OR_WOOD: {
    label: '塩華アシ紙・木札',
    baseDecay: perCalendarBeat(0.0005),
    mistDecay: perCalendarBeat(0.003),
    denseMistDecay: 0,
    windDecay: perCalendarBeat(0.01),
    floodDecay: perCalendarBeat(0.12),
    saltDecay: perCalendarBeat(0.004),
  },
  SHIOHAKU_CRYSTAL_OR_SALT_STATUE: {
    label: '潮珀結晶・塩像・石碑',
    baseDecay: 0,
    mistDecay: 0,
    denseMistDecay: 0,
    windDecay: 0,
    floodDecay: 0,
    saltDecay: 0,
  },
};

/** 判読できる下限 */
export const LEGIBLE_THRESHOLD = 0.25;
/** 砂絵がふだん1拍で失う life（晴れていても約1日で崩れる） */
export const SAND_BASE_EROSION = perCalendarBeat(7.5);
/** 霧の濃さ1あたりに加わる分 */
export const SAND_MIST_EROSION = perCalendarBeat(0.8);
/** 砂絵が濃霧・強風の1拍で失う life（100 から約6時間で消える） */
export const SAND_DENSE_MIST_EROSION = perCalendarBeat(35);

/**
 * 情報の伝播で使う距離（現実の長さ m）。ワールドの広さで割って正規化座標にする
 */
export const INFO_DISTANCES = {
  /** 脅威が見える距離 */
  threatSee: 80,
  /** 同じ脅威が動いて新しい目撃になる距離 */
  threatResight: 30,
  /** 鉱脈が見える距離 */
  veinSee: 30,
  /** 人の行い・出来事を目撃する距離 */
  deedSee: 150,
  /** 物の物語に触れ続ける距離（物の近くにいる人は、知っている物語の傾きへ W が寄る） */
  objectNear: 100,
  /** 落ちている物を拾える距離 */
  objectPickup: 6,
  /** 人の集まりとみなす距離 */
  gathering: 8,
  /** 作り方を尋ねる相手を探す距離 */
  ask: 20,
  /** 脅威の噂を行動に使う範囲（噂の場所から） */
  threatWarn: 300,
  /** 誤伝で場所がずれる最大の距離 */
  maxDrift: 500,
  /** 噂の場所に着いたとみなす距離 */
  arrive: 10,
  /** 噂の鉱脈が本物と同じ場所とみなす距離 */
  veinMatch: 30,
  /** 同じ出来事の記録が近くにあるとみなす距離 */
  duplicateRecord: 100,
  /** 記録を読める距離 */
  read: 3,
} as const satisfies Record<string, number>;

export type InfoDistanceKey = keyof typeof INFO_DISTANCES;

/** 規模に合わせた情報の距離（正規化座標） */
export function infoDistance(scale: WorldScale, key: InfoDistanceKey): number {
  return metersToNorm(scale, INFO_DISTANCES[key]);
}

/** 規模に合わせた伝達様式の基準距離（正規化座標） */
export function channelBaseRange(scale: WorldScale, channel: CommChannel): number {
  const def = CHANNEL_DEFINITIONS[channel];
  return metersToNorm(scale, def.rangeM);
}
