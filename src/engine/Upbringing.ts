/**
 * 出生後の育ち（2026-12-20。残りの設計判断項目8。社会は人物から）：出生した子の w4 と母語は、生まれた時に親・種族・世界から
 * 受け取らず、出生後に本人が知覚して蓄積したものから決まる。
 *
 * 初期状態（WorldAgent の constructor）：
 *  - w4 は中立 0（以前の式で「知覚した人がいなかった」時の値と同じ既存の持ち方。W の個体のずれ（種族の幅）も w4 には掛けない）
 *  - 母語は未定着（tongueSettled = false）。習熟は全言語 0（langSkill の既定）。素の理解（母語との隔たり）を持たないので、
 *    聞いて覚えた習熟の分だけ理解する（LanguageTypes.understanding）。話す時は覚えた習熟のいちばん高い言葉（LanguageTypes.spokenLang）
 *
 * 母語の蓄積と定着（既存の言語の学び Languages.gain をそのまま使う。新しい値なし）：
 *  - 材料：会話を聞いた（InformationPropagation.utter：声の届く範囲で本人の耳に届いた言葉。LEARN_PER_HEAR）・記録を読んだ（RecordedMedia）・
 *    その日に一緒にいた身内の言葉（Languages.processLanguages：その日に本人が見た母・父・伴侶。LEARN_COHABIT）。
 *    知覚していない人・世界の言葉の集計・種族の一覧表は読まない
 *  - 定着（2026-12-20 判断1・案1）：子が大人の線（FERTILE_START_RATIO。w4 の形成を記録する線と同じ既存の線）に達した時、
 *    その時点で本人の習熟がいちばん高い言葉（LanguageTypes.highestSkillLang。並べば最後に聞いた方＝話す言葉と同じ選び方）が
 *    母語になる（settleTongue）。量ではなく順位で決める。新しい線・速さ・倍率は置かない。
 *    大人の線の前は、案1のとおり現行の実用水準（PRACTICAL_UNDERSTANDING 0.8）に達した言葉が母語になる道も残る（Languages.gain）。
 *    大人の線で習熟がすべて0の子はその時は定着しない（いちばん高い言葉が存在しない）。未定着のまま残るので、大人の線を過ぎた後に
 *    習熟が付けば、その時（毎ティックの processUpbringing）にいちばん高い言葉で定着する（定着の条件「大人の線を過ぎ、習熟のある言葉がある」を
 *    毎ティック見る形。線を一度だけの出来事にしない）。親の言葉の自動の複製はない。使わない言葉の習熟は既存の衰え（DECAY_PER_DAY）で減る
 *  - 定着した後の扱いは既存のまま（素の理解の帯に入る。定着の瞬間に理解が跳ぶ不連続は今回の対象外で、直前・直後の値を記録する）
 *
 * w4 の形成（既存の W の経路をそのまま使う。新しい値なし）：
 *  - 材料：本人がそばで知覚した人の言動からの W の伝播（AgentInteraction：受け手が送り手を知覚している時だけ、本人の推量へ寄る）、
 *    聞き取れた会話・読んだ記録の接触記憶（Relations.noteContact：本人の推量へ寄る）、説法（BeliefMissions）、本人の暮らしの経験
 *    （活動の日・貯蓄・物の物語など。経路ごとには数えず、1生活日の区切りの残りとして「未分離」で数える）
 *  - 推量（WInference.guessW）は「他人の W を推し量る」もので、本人の w4 そのものではない。ここでは既存の伝播・接触の経路が
 *    「本人の W を寄せる先」として本人の推量を使う部品をそのまま流用している（推量は本人が知覚した言動からしか作られない）
 *  - 決まる時：大人の線（FERTILE_START_RATIO。子を持てる年齢の始まり＝既存の大人の線）に達した時、それまでに蓄積が1件以上あれば
 *    「形成が決まった」と記録する。蓄積0なら w4 は中立 0 のまま「未形成」と記録する。決まった後も w4 は大人と同じ既存の経路で動く
 *
 * 判断・行動はこの記録を読まない（記録は測定のため）。測定は FamilyMeter.bumpFamily の接頭辞「育ち:」。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { langOf } from '../models/WorldAgent';
import { LANG_SHORT, highestSkillLang, understanding, type LangId } from '../models/LanguageTypes';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { bumpFamily } from './FamilyMeter';
import { isOwnDayBoundary } from './OwnDay';

const P = '育ち:';
export const bumpUpbringing = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, P + k, n);

/** 材料の出どころの続き柄（測定のため。母・父・伴侶・その他の人） */
function relOf(a: WorldAgent, fromId: number): string {
  if (fromId === a.motherId) return '母';
  if (fromId === a.fatherId) return '父';
  if (a.partnerId !== null && fromId === a.partnerId) return '伴侶';
  return 'その他の人';
}

const w4Open = (a: WorldAgent): boolean => !!a.upbringing && a.upbringing.w4FormedTick < 0 && !a.upbringing.w4Unformed;

/**
 * 形成途中の子の w4 が、人を出どころとする経路で動いた（呼ぶのは W を書いた直後）。before は書く前の w4。
 * perceivedNow：その時に本人が出どころの人をいま知覚していたか（null は経路の側で知覚を通した後なので数え分けない）
 */
export function noteW4Input(state: SimulationWorldState, a: WorldAgent, before: number, source: string, fromId: number, perceivedNow: boolean | null): void {
  if (!w4Open(a)) return;
  const d = a.w[3] - before;
  if (d === 0) return;
  const u = a.upbringing!;
  u.w4Inputs++;
  u.w4Attributed += d;
  bumpUpbringing(state, `w4:蓄積:${source}:${relOf(a, fromId)}`);
  bumpUpbringing(state, `w4:蓄積量（絶対値の計）:${source}`, Math.abs(d));
  if (perceivedNow === false) bumpUpbringing(state, `w4:蓄積:${source}:出どころの人を今は知覚していない（寄せる先は以前に知覚して得た本人の推量）`);
}

/** 母語が未定着の子の習熟が伸びた（Languages.gain から）。via は材料の経路 */
export function noteLangInput(state: SimulationWorldState, a: WorldAgent, lang: LangId, via: string): void {
  const u = a.upbringing;
  if (u) u.langInputs[lang]++;
  bumpUpbringing(state, `母語:蓄積:${via}:${LANG_SHORT[lang]}`);
}

export type TongueSettleRoute = '大人の線' | '大人の線の後（習熟が付いた時）' | '実用水準（大人の線の前）';

/** 母語の定着：大人の線でいちばん高い言葉（processUpbringing）、または大人の線の前に実用水準に達した言葉（Languages.gain）が母語になる */
export function settleTongue(state: SimulationWorldState, a: WorldAgent, lang: LangId, route: TongueSettleRoute): void {
  const before = understanding(a, lang);
  a.tongue = lang;
  a.tongueSettled = true;
  const after = understanding(a, lang);
  const u = a.upbringing;
  if (u) {
    u.tongueSettledTick = state.tick;
    u.tongueSettleRoute = route;
    u.tongueUnderstandingBefore = before;
    u.tongueUnderstandingAfter = after;
  }
  const ls = state.languages;
  ls.births[lang]++;
  bumpUpbringing(state, `母語:定着した:${LANG_SHORT[lang]}`);
  bumpUpbringing(state, `母語:定着した道:${route}:${LANG_SHORT[lang]}`);
  bumpUpbringing(state, `母語:定着した道:${route}:定着した言葉の理解（直前・計）`, before);
  bumpUpbringing(state, `母語:定着した道:${route}:定着した言葉の理解（直後・計）`, after);
  if (u) {
    bumpUpbringing(state, '母語:定着までのTick（計）', state.tick - u.bornTick);
    bumpUpbringing(state, `母語:定着した道:${route}:定着までのTick（計）`, state.tick - u.bornTick);
  }
  // 測定のみ：定着した言葉が親の話す言葉と同じだったか（親が世界にいれば。判断には使わない）
  let mother: WorldAgent | undefined;
  let father: WorldAgent | undefined;
  for (const o of state.agents) {
    if (o.id === a.motherId) mother = o;
    else if (o.id === a.fatherId) father = o;
  }
  if (!mother && !father) {
    bumpUpbringing(state, '母語:定着した時に親が世界にいない（比べない）');
    return;
  }
  const same = (mother && langOf(mother) === lang) || (father && langOf(father) === lang);
  bumpUpbringing(state, same ? '母語:定着した言葉が生きている親の話す言葉と同じ' : '母語:定着した言葉が生きている親の話す言葉のどれとも違う');
  if (!same && mother && father) ls.shiftedBirths++;
}

/**
 * 母語の定着を大人の線で見る（毎ティック。2026-12-20 判断1・案1）。未定着の子が大人の線（FERTILE_START_RATIO）を過ぎていて、
 * 習熟のある言葉があれば、いちばん高い言葉で定着する。読むのは本人の年齢・寿命と本人の習熟（langSkill・langHeard）だけ
 */
function settleTongueAtAdultLine(state: SimulationWorldState, a: WorldAgent): void {
  if (a.species !== 'human' || a.tongueSettled !== false) return;
  if (a.age / Math.max(1, a.maxAge) < FERTILE_START_RATIO) return;
  const u = a.upbringing;
  const first = !!u && !u.tongueLineReached;
  if (u) u.tongueLineReached = true;
  const lang = highestSkillLang(a);
  if (lang === null) {
    if (first) {
      u!.tongueZeroAtLine = true;
      bumpUpbringing(state, '母語:大人の線で習熟すべて0（その時は定着しない）');
    }
    return;
  }
  settleTongue(state, a, lang, u && !u.tongueZeroAtLine ? '大人の線' : '大人の線の後（習熟が付いた時）');
}

/** 毎ティック：大人の線での母語の定着と、形成途中の子の w4 の未分離の変化（本人の1生活日の区切り）と、大人の線での形成の決まり */
export function processUpbringing(state: SimulationWorldState): void {
  for (const a of state.agents) {
    settleTongueAtAdultLine(state, a);
    if (!w4Open(a)) continue;
    const u = a.upbringing!;
    const adult = a.age / Math.max(1, a.maxAge) >= FERTILE_START_RATIO;
    if (isOwnDayBoundary(a) || adult) {
      const rest = a.w[3] - u.w4DayStart - u.w4Attributed;
      if (Math.abs(rest) > 1e-12) {
        u.w4OtherDays++;
        bumpUpbringing(state, 'w4:蓄積:本人の暮らし・物など（経路を数えていない変化。未分離）（日）');
        bumpUpbringing(state, 'w4:蓄積量（絶対値の計）:本人の暮らし・物など（未分離）', Math.abs(rest));
      }
      u.w4DayStart = a.w[3];
      u.w4Attributed = 0;
    }
    if (!adult) continue;
    if (u.w4Inputs + u.w4OtherDays > 0) {
      u.w4FormedTick = state.tick;
      u.w4AtFormed = a.w[3];
      bumpUpbringing(state, 'w4:形成が決まった（大人の線で蓄積1件以上）');
      bumpUpbringing(state, 'w4:形成が決まった時の w4（計）', a.w[3]);
      bumpUpbringing(state, 'w4:形成が決まった時の |w4|（計）', Math.abs(a.w[3]));
    } else {
      u.w4Unformed = true;
      bumpUpbringing(state, 'w4:大人の線で蓄積0（中立0のまま。未形成）');
    }
  }
}
