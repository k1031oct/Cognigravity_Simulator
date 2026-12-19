/**
 * 情報の伝播・種族別翻訳・媒体ごとの物理消失（企画書 v2.2 / 統合プロンプト Step 3-2）の型
 *
 * ゲーム内の知識・噂・レシピ・地形変化を InformationPacket として統一し、
 *   会話（Conversation：瞬間・揮発性）… 発話した瞬間に聞こえる・見える範囲の者の knownMemories へ
 *   記録（Recorded Media：物質媒体・有限寿命）… 空間に刻まれ、読める間だけ読んだ者の knownMemories へ
 * の二つの形で伝わる。シミュレーターは 0〜1 の縦断面なので、霧・水深による減衰と媒体の消失は
 * 既存の霧律（mistLevel）・潮律（tideLevel）・浅瀬の位置（塩害）で近似する。
 */

import type { LangId } from './LanguageTypes';

import type { SandArtNode } from './types';

/** 情報の話題（knownMemories は話題ごとに最新の1件だけを持つ） */
export type InfoTopic =
  /** 噂：自然の脅威の目撃（どこに何がいるか） */
  | 'threat'
  /** 地形変化：潮珀鉱脈が浮かんだ場所 */
  | 'vein'
  /** レシピ：道具と亜鉛手袋の作り方 */
  | 'recipe'
  /**
   * 出来事：誰かの行い・起きたこと（大小と影響期間を持つ。EventMemory として長期・短期の記憶に残る。Renown）。
   * 人や物についての出来事は、その人・物の「情報の大きさ」になる
   */
  | 'event'
  /** 助けを求める声（その場で消える。記憶には残らない） */
  | 'sos';

/** 種族ごとの伝達様式 */
export type CommChannel =
  /** タイダルの人間の音声 */
  | 'voice'
  /** 山の民の指折り手話（目で見る） */
  | 'finger_sign'
  /** 海の民の潮珀低周波共鳴（水の中でよく届く） */
  | 'resonance'
  /** 骨笛ピクトグラム（警告と助けを求める声だけを運ぶ） */
  | 'bone_flute';

/** 記録媒体の種類 */
export type MediumKind =
  /** 砂絵：白霧で数時間のうちに消える */
  | 'SAND_MANDALA'
  /** 塩華アシ紙・木札：満潮の水没・湿気・塩害で滲み、判読できなくなる */
  | 'REED_PAPER_OR_WOOD'
  /** 潮珀結晶・塩像・石碑：世代を越えて残り、触れると記憶残響を再生する */
  | 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE';

/** 伝わる情報そのもの（不変の値。記憶と記録はこれを参照で持つ） */
export interface InformationPacket {
  id: number;
  topic: InfoTopic;
  /** 何についての情報か（脅威の id・鉱脈の id。レシピは 0） */
  subject: number;
  /** 情報の指す場所 */
  x: number;
  y: number;
  /** 中身の分類（脅威の種類、作り方の品名など） */
  detail: string;
  /** 最初に知覚されたティック */
  originTick: number;
  /** 最初に知覚した個体 */
  originId: number;
  /**
   * 元になった出来事の情報 id。伝わる途中で欠けた（場所がずれた・文字が欠けた）情報は新しい id を持つが、
   * rootId は元の出来事のまま。同じ出来事かどうかはこれで見分ける
   */
  rootId: number;
  /** 誤伝で場所や中身が欠けた情報か */
  corrupted: boolean;
  /**
   * 出来事（topic 'event'）の大きさ：課題の範囲（1 個人 / 2 家族・共同体 / 3 集落・街 / 4 国 / 5 世界）。
   * 語られる人・物の情報の大きさが上乗せされて受け取られる（Renown.perceivedMagnitude）
   */
  scope?: number;
  /** 出来事の影響期間（ティック）。短期の記憶はこの間だけ残る */
  span?: number;
  /** 出来事が語っている人・物（偉人・物の偉人の情報の大きさはここから数える） */
  about?: EventSubject[];
  /** 出来事の種類（行いの型。年代記が型を照合するのに使う） */
  deed?: DeedKind;
  /** 行いの主の思考偏差（物語の傾き。物の物語が人を染める向き） */
  tone?: [number, number, number, number];
}

/** 出来事が語っている対象 */
export interface EventSubject {
  kind: 'person' | 'object';
  id: number;
}

/** 行いの型 */
export type DeedKind =
  | 'discovery'
  | 'conflict'
  | 'rescue'
  | 'quest'
  | 'threat_slain'
  | 'founding'
  | 'leadership'
  | 'governance'
  | 'diplomacy'
  | 'belief'
  | 'craft'
  | 'birth'
  | 'transformation'
  | 'death'
  | 'object'
  | 'riot'
  | 'trade'
  | 'festival'
  | 'display';

/** 出来事の記憶（長期・短期） */
export interface EventMemory extends KnownMemory {
  /** 受け取ったときに感じた大きさ（範囲＋語られる人・物の情報の大きさ） */
  magnitude: number;
  /** 長期の記憶か（大きな出来事） */
  lasting: boolean;
  /** 最後に思い出した（聞き直した・語った）ティック。長く思い出さなければ忘れる */
  refreshedTick: number;
}

/** 個体の記憶スロット（話題ごとに最新1件） */
export interface KnownMemory {
  packet: InformationPacket;
  /** 正しく受け取れた度合い（0〜1）。伝わるたび、翻訳のたびに欠けていく */
  fidelity: number;
  /** 知ったティック */
  heardTick: number;
  /** どう知ったか */
  /** decomposer：死者の記憶の断片を分解者層から意図せず取り込んだ（DecomposerEngine） */
  via: 'witness' | CommChannel | MediumKind | 'decomposer';
  /*
   * 以下は話し手への信頼と矛盾する二説（SpeakerTrust。2026-12-14 指示書 2章）。機構が無効の時は付かない。
   * fidelity は世界の側の劣化（欠け・ずれ）として残し、行動するかは本人の確信 confidence で決める
   */
  /** 直接の話し手、または記録の作者（目撃・分解者層なら付かない） */
  src?: number;
  /** 仲介者（言葉を取り持った人） */
  mediator?: number;
  /** 本人が感じた明瞭さ（言葉の通じ方と、霧で途切れた割合。0〜1） */
  clarity?: number;
  /** 本人の主観的な確信（0〜1） */
  confidence?: number;
  /** 独立した裏付け・反証を受けた回数 */
  support?: number;
  refute?: number;
  /** 裏付けた話し手（同じ話し手からの反復では確信を上げない。最大4人まで覚える） */
  backers?: number[];
  /** 検証を済ませたか（同じ説を何度も検証しない） */
  checked?: boolean;
}

/** 空間に刻まれた記録 */
export interface RecordedMedium {
  id: number;
  kind: MediumKind;
  /** 素材の名前（砂絵・塩華アシ紙・木札・潮珀結晶・塩像・石碑） */
  material: string;
  x: number;
  y: number;
  packet: InformationPacket;
  /** 刻まれたときの正確さ */
  fidelity: number;
  /** 判読できる度合い（0〜1）。0.25 を下回ると読めない */
  legibility: number;
  /** 刻んだ者の伝達様式（読む者の種族で翻訳率が決まる） */
  script: CommChannel;
  /** 書かれた言語（三言語。読む者の言葉の理解で減る）と、訳した記録なら元の言語 */
  lang: LangId;
  translatedFrom?: LangId;
  authorId: number;
  /** 書き手が書いた時点の W（読み手は記録に残るこの値だけを読む。書き手の今の W は読まない） */
  authorW?: [number, number, number, number];
  createdTick: number;
  /** 刻まれた文明紀（前の文明紀の記録を読むと記憶残響になる） */
  cycle: number;
  /** 砂絵の実体（sandArts の要素。読める度合いはその life で決まる） */
  anchor?: SandArtNode;
}

/** 情報伝播の累計 */
export interface InformationStats {
  /** 話しかけた回数 */
  utterances: number;
  /** 記憶に届いた回数 */
  deliveries: number;
  /** 聞こえたが意味が取れなかった回数（翻訳できない・ノイズ） */
  garbled: number;
  recordsWritten: Record<MediumKind, number>;
  recordsLost: Record<MediumKind, number>;
  recordsRead: number;
  /** 前の文明紀の記録から読み解いた回数 */
  ancientReads: number;
  /** 目撃したその場で発した警告 */
  warnings: number;
  /** 作り方を近くの者に尋ねた回数と、教わった回数 */
  questions: number;
  answered: number;
  /** 人の集まる場所で生まれた会話 */
  gatheringTalks: number;
  /** 欠けた情報（誤伝）が生まれた回数と、誤伝を信じて空振りした回数 */
  corruptions: number;
  misled: number;
  /** 忘れる前に記録に残した回数 */
  displacedRecords: number;
  nextPacketId: number;
  nextRecordId: number;
  lastLogTick: Record<string, number>;
}

/** 翻訳の段階（プレイヤー向け表示の入口） */
export type TranslationStage = 'glyph' | 'fragment' | 'full';

/** 観測者（将来のプレイヤー）の伝達様式ごとの習熟度 0〜1 */
export interface TranslationProfile {
  skill: Record<CommChannel, number>;
}

export function createInformationStats(): InformationStats {
  const zero = (): Record<MediumKind, number> => ({
    SAND_MANDALA: 0,
    REED_PAPER_OR_WOOD: 0,
    SHIOHAKU_CRYSTAL_OR_SALT_STATUE: 0,
  });
  return {
    utterances: 0,
    deliveries: 0,
    garbled: 0,
    recordsWritten: zero(),
    recordsLost: zero(),
    recordsRead: 0,
    ancientReads: 0,
    warnings: 0,
    questions: 0,
    answered: 0,
    gatheringTalks: 0,
    corruptions: 0,
    misled: 0,
    displacedRecords: 0,
    nextPacketId: 1,
    nextRecordId: 1,
    lastLogTick: {},
  };
}
