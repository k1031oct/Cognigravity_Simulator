/**
 * 三言語：母語を持つ近縁異言語（docs/necessities-commerce-spec-2026-12-11.md 5章）
 *
 * 言語のグラデーション：山の民の言語(0) — 山寄り人間言語(1) — 独自人間言語(2) — 海寄り人間言語(3) — 海の民の言語(4)。
 * 人間は1〜3のいずれかを母語に持ち、同じ母語どうしだけが完全に伝わる。隣り合う言語でも素の理解は約0.49で、
 * 離れるほど下がる。学習した習熟 skill（0〜1）は素の理解を上回って理解を引き上げる：理解＝素＋(1−素)×習熟。
 * 母語は親（母を重く）・血統・生まれた場所の言葉の環境から決まり、独自言語へ自動では収束しない。
 * 言語圏を社会パラメータとして置かない。領域の言語構成は住人の母語を後から数えて読む。
 */

import type { Species } from './types';

export type LangId = 0 | 1 | 2 | 3 | 4;
export const LANG_COUNT = 5;
export const LANG_LABELS: Record<LangId, string> = {
  0: '山の民の言語',
  1: '山寄り人間言語',
  2: '独自人間言語',
  3: '海寄り人間言語',
  4: '海の民の言語',
};
export const LANG_SHORT: Record<LangId, string> = { 0: '山の民', 1: '山寄り', 2: '独自', 3: '海寄り', 4: '海の民' };

/** 言語の隔たり（並びの上の距離）ごとの素の理解。隣り合う言語の会話の理解0.49（スペース試行の参考値）を出発点にする */
export const BASE_UNDERSTANDING = [1, 0.49, 0.2, 0.08, 0.03] as const;
/** 学習して実用水準に達したとみなす理解（バイリンガル・トリリンガルはこれを超えた学習言語の数で数える） */
export const PRACTICAL_UNDERSTANDING = 0.8;

export function nativeLangOf(species: Species): LangId {
  return species === 'highlander' ? 0 : species === 'abyssal' ? 4 : 2;
}

/** 素の理解（学習なし） */
export function baseUnderstanding(from: LangId, to: LangId): number {
  return BASE_UNDERSTANDING[Math.abs(from - to)];
}

/** 母語の位置（山寄り −1・独自 0・海寄り +1。海・山の民の言語は人間の側から見て ±1 に寄せる） */
const POS: Record<LangId, number> = { 0: -1, 1: -1, 2: 0, 3: 1, 4: 1 };
/** 母語の決まり方の重み：母・父・血統（出自 heritage）・生まれた場所の言葉の環境 */
const MOTHER_W = 0.5;
const FATHER_W = 0.15;
const HERITAGE_W = 0.15;
const PLACE_W = 0.2;
/** 合わせた位置がこれを超えて寄れば、寄り言語を母語にする */
const LEAN_LINE = 0.3;

export interface TongueParent {
  sex: 'male' | 'female';
  species: Species;
  tongue: LangId;
}

export function langOfParent(p: TongueParent): LangId {
  return p.species === 'human' ? p.tongue : nativeLangOf(p.species);
}

/**
 * 子の母語（人間のみ）。親が無ければ生まれた場所の言葉の環境と血統だけで決まる。
 * placeLean は生まれた場所（1km）で話されている言葉の位置の平均（−1〜1）。乱数は使わない
 */
export function motherTongue(heritage: number, placeLean: number, mother: TongueParent | null, father: TongueParent | null): LangId {
  let s = HERITAGE_W * heritage + PLACE_W * placeLean;
  let w = HERITAGE_W + PLACE_W;
  const pm = mother ? POS[langOfParent(mother)] : 0;
  const pf = father ? POS[langOfParent(father)] : 0;
  // 山寄りと海寄りの人間の親の間に育つ子は、両方の間の言葉（独自言語）を母語にする（隔たった二つの言葉の混ざり）。
  // 海・山の民の母の子は、母の言語に隣り合う寄り言語を受け継ぐ
  const creole = mother?.species === 'human' && father?.species === 'human' && pm * pf < 0;
  if (mother) {
    s += MOTHER_W * (creole ? 0 : pm);
    w += MOTHER_W;
  }
  if (father) {
    s += FATHER_W * (creole ? 0 : pf);
    w += FATHER_W;
  }
  const lean = s / w;
  return lean < -LEAN_LINE ? 1 : lean > LEAN_LINE ? 3 : 2;
}

export const langPos = (l: LangId): number => POS[l];

/** 言語の累計（検証で外から数える） */
export interface LanguageStats {
  /** 母語ごとの出生（人間） */
  births: number[];
  /** 母語が両親のどちらとも違った出生（環境・血統で寄った） */
  shiftedBirths: number;
  /** 言葉の隔たりで意味が取れなかった会話（同じ母語なら取れた） */
  talkLost: number;
  /** 通じた会話のうち、隔たりのある言葉を聞いた回数 */
  talkForeign: number;
  /** 学習で実用水準に達した（人・言語ごとに初めての時） */
  practicalReached: number;
  /** 学習で母語以外の1言語・2言語以上を実用水準にした人（その人の最高で一度ずつ） */
  bilingualPeople: number;
  trilingualPeople: number;
  /** 仲介（会話・売り買い）の成功と、通訳・外交官的役割の結晶化 */
  mediatedTalk: number;
  mediatedTrade: number;
  interpreters: number;
  diplomats: number;
  /** 売り買いの交渉が言葉で通じなかった */
  tradeCommFail: number;
  /**
   * 仲介が使われなかった理由（会話・売り買い）：0 どちらかが相手の言葉もわかる（自分は取り持ちに数えない）・
   * 1 両方の言葉がわかる人が世界にいない・2 いるが離れていて、そばに他の人もいない・3 いるが離れていて、そばの人は片方しかわからない
   */
  unmediatedTalk: number[];
  unmediatedTrade: number[];
  /** 隔たりのある言葉の売り買いが通じた */
  tradeForeignOk: number;
  /** 隔たりのある言葉の記録を読んだ・読めなかった・訳して書いた */
  recordForeignRead: number;
  recordForeignLost: number;
  translatedRecords: number;
}

export function createLanguageStats(): LanguageStats {
  return {
    births: [0, 0, 0, 0, 0],
    shiftedBirths: 0,
    talkLost: 0,
    talkForeign: 0,
    practicalReached: 0,
    bilingualPeople: 0,
    trilingualPeople: 0,
    mediatedTalk: 0,
    mediatedTrade: 0,
    interpreters: 0,
    diplomats: 0,
    unmediatedTalk: [0, 0, 0, 0],
    unmediatedTrade: [0, 0, 0, 0],
    tradeCommFail: 0,
    tradeForeignOk: 0,
    recordForeignRead: 0,
    recordForeignLost: 0,
    translatedRecords: 0,
  };
}

export interface Speaker {
  species: Species;
  tongue: LangId;
  langSkill: number[];
  /** 母語が定着したか（出生した人間の子は false で生まれ、大人の線で習熟のいちばん高い言葉が母語になった時に true。既定 true。engine/Upbringing） */
  tongueSettled?: boolean;
  langHeard?: number[];
}

type SkillHolder = { species: Species; tongue: LangId; tongueSettled?: boolean; langSkill?: number[]; langHeard?: number[] };

/**
 * 本人が聞いて覚えた習熟のいちばん高い言葉（並べば最後に聞いた方）。習熟がすべて0なら null（最も高い言葉が存在しない）。
 * 未定着の子の話す言葉と、大人の線での母語の定着（engine/Upbringing）が同じ選び方を使う。読むのは本人の蓄積だけ
 */
export function highestSkillLang(a: SkillHolder): LangId | null {
  if (!a.langSkill) return null;
  let best: LangId | null = null;
  let bestSkill = 0;
  let bestHeard = -Infinity;
  for (let l = 0 as LangId; l < LANG_COUNT; l = (l + 1) as LangId) {
    const s = a.langSkill[l] ?? 0;
    const h = a.langHeard?.[l] ?? -Infinity;
    if (s > bestSkill || (s > 0 && s === bestSkill && h > bestHeard)) {
      best = l;
      bestSkill = s;
      bestHeard = h;
    }
  }
  return best;
}

/**
 * 話す言葉を持たない（2026-12-20 判断2）：母語が未定着で、習熟のある言葉が1つもない人間（何も覚えていない子）。
 * この人は言葉で話さない（InformationPropagation.utter など話し手になる経路が、この人を話し手にしない）
 */
export function speaksNoWords(a: SkillHolder): boolean {
  return a.species === 'human' && a.tongueSettled === false && highestSkillLang(a) === null;
}

/**
 * 話す言葉（人間は母語、海・山の民は種族の言語）。
 * 母語がまだ定着していない子（tongueSettled === false）は、これまでに本人が聞いて覚えた習熟のいちばん高い言葉を話す
 * （並べば最後に聞いた方）。まだ何も覚えていない子（speaksNoWords）は話さない（2026-12-20 判断2）。その子について返る
 * 欄の既定値（tongue の初期値）は、話す経路では使われない（話し手になる経路が speaksNoWords で止まる）。
 * 伴侶の言葉の比べ・取引の記録の言葉の欄など、話す以外の読み手は既存のまま既定値を読む
 */
export function spokenLang(a: SkillHolder): LangId {
  if (a.species !== 'human') return nativeLangOf(a.species);
  if (a.tongueSettled !== false || !a.langSkill) return a.tongue;
  return highestSkillLang(a) ?? a.tongue;
}

export function speakerLang(a: SkillHolder): LangId {
  return spokenLang(a);
}

/**
 * 聞き手が言語 lang をどれだけ理解するか（素の理解を学習した習熟が上回って引き上げる）。
 * 母語がまだ定着していない子には素の理解（母語との隔たり）がなく、本人が聞いて覚えた習熟だけで理解する
 */
export function understanding(listener: Speaker, lang: LangId): number {
  if (listener.species === 'human' && listener.tongueSettled === false) return listener.langSkill[lang] ?? 0;
  const base = baseUnderstanding(speakerLang(listener), lang);
  if (base >= 1) return 1;
  return base + (1 - base) * (listener.langSkill[lang] ?? 0);
}

/* ─────────── 介入者の話す言葉（2026-12-29 の決定。民には効かない） ─────────── */

type LearnedSpeaker = Speaker & { player?: unknown; playerLang?: LangId };

/**
 * 介入者 a が、覚えた言葉 lang をどれだけ話せるか（0＝話せない）。聞いて積み上がった習熟があり、その言葉の理解が実用水準
 * （PRACTICAL_UNDERSTANDING。バイリンガルを数える線と同じ）に達していれば、理解と同じ割合で話せる。
 * 理解は習熟から決まる（understanding）ので、聞けば上がり、聞かずに習熟が衰えれば下がり、線を切れば話せなくなる。
 * 民はいつも 0（大人は母語でしか話さない。spokenLang のまま）
 */
export function speaksLearned(a: LearnedSpeaker, lang: LangId): number {
  if (!a.player || lang === spokenLang(a) || (a.langSkill[lang] ?? 0) <= 0) return 0;
  const u = understanding(a, lang);
  return u >= PRACTICAL_UNDERSTANDING ? u : 0;
}

/** いま声に出す言葉と、その話せる割合 */
export interface VoiceLang {
  lang: LangId;
  level: number;
}

/**
 * 声に出す言葉。民は母語（割合1）。介入者は、画面で選んだ言葉（WorldAgent.playerLang）をいま話せれば（speaksLearned）その言葉で、
 * 選んでいない・習熟が衰えて話せなくなった時は母語で話す。相手に合わせて自動で替えることはしない（2026-12-29 第3ラウンドの決定）
 */
export function voiceLang(a: LearnedSpeaker): VoiceLang {
  const own = spokenLang(a);
  const level = a.player && a.playerLang !== undefined ? speaksLearned(a, a.playerLang) : 0;
  return level > 0 ? { lang: a.playerLang!, level } : { lang: own, level: 1 };
}

/** 一人の相手へ話した時の通じ方：話し手がいま声に出す言葉を、聞き手がわかる割合 */
export function clarityBetween(speaker: LearnedSpeaker, listener: Speaker): number {
  const v = voiceLang(speaker);
  return understanding(listener, v.lang) * v.level;
}

/** 二人の話し合いの通じ方：互いがいま声に出す言葉の通じ方の低い方 */
export function mutualClarity(a: LearnedSpeaker, b: LearnedSpeaker): number {
  return Math.min(clarityBetween(b, a), clarityBetween(a, b));
}

/** 介入者が話す言葉として選べる言葉：母語と、話せる線に達した言葉（並び順） */
export function speakableLangs(a: LearnedSpeaker): LangId[] {
  return ([0, 1, 2, 3, 4] as LangId[]).filter((l) => l === spokenLang(a) || speaksLearned(a, l) > 0);
}
