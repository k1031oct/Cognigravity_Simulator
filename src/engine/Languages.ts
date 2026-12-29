/**
 * 三言語の働き（docs/necessities-commerce-spec-2026-12-11.md 5章）。型と母語の決まり方は models/LanguageTypes.ts
 *
 * - 理解：聞き手の母語と話し手の言語の隔たりで素の理解が決まり、学習した習熟がそれを上回って引き上げる。
 *   会話（InformationPropagation.utter）・学びと概念の語り（SpeciesSociety.crossSpeciesFidelity）・記録の読み取り（RecordedMedia）・
 *   関係記憶への寄与（Relations.noteContact の clarity）・売り買いの交渉（Trade）が理解で減る
 * - 習熟：聞くたび（接触）と、伴侶・親と暮らす間（同居、1生活日ごと）に上がり、知性と w2（言語・枠組み）で速まる。
 *   1生活日聞かなければ衰える。学習して実用水準（理解0.8）に達した母語以外の言語の数でバイリンガル・トリリンガルを数える
 * - 仲介：言葉が通じずに会話・売り買いが成らない時、近く（20m）に両方の言葉が実用水準でわかる人がいれば取り持つ。
 *   取り持つたびに、双方が手間賃を払う（技能「通訳」の稼ぎ。Skills）。
 *   仲介の成功が5回で通訳になり、別々の領域に住む人どうしの仲介が5回重なると外交官的役割になる（あらかじめ置く職業ではない）
 * - 記録：記録は書き手の言語を持つ。読み手の言葉と違えば理解で減り、実用水準でわかる言葉を重んじる人（w2）は自分の母語へ訳して書き残す
 *
 * 乱数は使わない（交渉の通じ方は id とティックの決定的なハッシュ）。CSV の35列は不変
 */

import { perceivesPerson } from './InterpreterSense';
import { noteExpectationCopresence } from './CopresenceMeter';
import { bump, meterOf, observe, observeLabel, observeReaction } from './EmergenceMeter';
import { interpretTrust, noteInterpretation, noteInterpreterOutOfReach, WITNESS_CAP } from './InstitutionExpectation';
import { mechanisms } from './Mechanisms';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import { langOf, type WorldAgent } from '../models/WorldAgent';
import { LANG_COUNT, LANG_SHORT, PRACTICAL_UNDERSTANDING, mutualClarity, speaksLearned, speaksNoWords, understanding, type LangId } from '../models/LanguageTypes';
import { metersToNorm } from '../data/worldScale';
import { FOOD_DAY_TICKS } from '../data/ecologyAndIndustries';
import { nearbyAgents } from './InformationPropagation';
import { earnFrom, practise, skillLevel } from './Skills';
import { noteRound } from './WorkReturns';
import { noteKinRead } from './KinReadMeter';
import { isOwnDayBoundary } from './OwnDay';
import { bumpInfoLearn } from './InfoLearnMeter';
import { bumpUpbringing, noteLangInput, settleTongue } from './Upbringing';
import { noteOriginKin } from './NativeOrigin';

/** 1回聞くごとの習熟の伸び（残りの伸びしろ × 知性と w2 の係数に掛かる） */
const LEARN_PER_HEAR = 0.01;
/** 伴侶・親と同居する1生活日ごとの伸び */
const LEARN_COHABIT = 0.05;
/** 1生活日聞かなかった言葉の習熟の衰え */
const DECAY_PER_DAY = 0.97;
/** 仲介者を探す距離（作り方を尋ねる距離と同じ） */
const MEDIATE_M = 20;
/** 売り買いの仲介者を探す距離（施設の通いの近さ、同じ場に居合わせた人） */
const TRADE_MEDIATE_M = 300;
/** 通訳・外交官的役割になる仲介の回数 */
const INTERPRETER_AT = 5;
const DIPLOMAT_AT = 5;
/** 仲介1回の手間賃（塩貨。双方で半分ずつ。習熟0なら半額、1なら全額）：会話・売り買い・領域どうしの約束 */
const MEDIATION_FEE = { talk: 0.1, trade: 0.4, pact: 2 } as const;
export type MediationKind = keyof typeof MEDIATION_FEE;
/** 交渉は身ぶりと物を指して半ばは通じる：通じる割合＝0.3＋0.7×互いの理解 */
const TRADE_GESTURE = 0.3;

function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul(c + 0x2545f491, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export const understands = (a: WorldAgent, lang: LangId): number => understanding(a, lang);
export const isPractical = (a: WorldAgent, lang: LangId): boolean => understanding(a, lang) >= PRACTICAL_UNDERSTANDING;

/** 学習して実用水準に達した、母語以外の言語の数（素の理解だけで実用水準に届く言語は数えない） */
export function learnedLanguages(a: WorldAgent): number {
  const own = langOf(a);
  let n = 0;
  for (let l = 0 as LangId; l < LANG_COUNT; l = (l + 1) as LangId) {
    if (l !== own && a.langSkill[l] > 0 && isPractical(a, l)) n++;
  }
  return n;
}

function learnRate(a: WorldAgent): number {
  return (0.5 + Math.min(1, a.effectiveIntellect)) * (1 + Math.max(-0.5, Math.min(0.5, a.w[1])));
}

function gain(state: SimulationWorldState, a: WorldAgent, lang: LangId, amount: number, via: string): void {
  if (a.tongueSettled === false) {
    // 母語が未定着の子：習熟の伸びは大人と同じ式。大人の線でいちばん高い言葉が母語になる（Upbringing.processUpbringing。2026-12-20 判断1・案1）。
    // 大人の線の前に実用水準に達した言葉は、案1のとおり現行の形でその時に母語になる
    a.langSkill[lang] = Math.min(1, a.langSkill[lang] + amount * (1 - a.langSkill[lang]));
    noteLangInput(state, a, lang, via);
    if (a.langSkill[lang] >= PRACTICAL_UNDERSTANDING && !a.isAdultAge) settleTongue(state, a, lang, '実用水準（大人の線の前）');
    return;
  }
  const before = isPractical(a, lang);
  a.langSkill[lang] = Math.min(1, a.langSkill[lang] + amount * (1 - a.langSkill[lang]));
  if (before || !isPractical(a, lang)) return;
  const ls = state.languages;
  ls.practicalReached++;
  // 学習して実用水準に達した言語の数の、その人の最高（バイリンガル・トリリンガルを人で数える）
  const n = learnedLanguages(a);
  if (n > a.langPeak) {
    if (a.langPeak < 1 && n >= 1) ls.bilingualPeople++;
    if (a.langPeak < 2 && n >= 2) ls.trilingualPeople++;
    a.langPeak = n;
  }
}

/** 言葉を聞いた（意味が取れなくても、聞くことが学びになる） */
export function hearLanguage(state: SimulationWorldState, a: WorldAgent, lang: LangId, via = '会話を聞いた'): void {
  // 母語が未定着の子は、いま話している言葉（覚えた習熟のいちばん高い言葉）も聞くたびに覚える
  if (a.tongueSettled !== false && lang === langOf(a)) return;
  a.langHeard[lang] = state.tick;
  gain(state, a, lang, LEARN_PER_HEAR * learnRate(a), via);
}

/**
 * 声を出す時の言葉と、その話せる割合。民は母語（割合1）。介入者は、声の届く範囲で姿を捉えているいちばん近い人へ話しかけるとみなし、
 * その人の言葉を覚えて話せれば（LanguageTypes.speaksLearned）その言葉で、話せなければ母語で話す。1回の声は1つの言葉で、まわりの人もその言葉で聞く
 */
export function voiceLang(state: SimulationWorldState, speaker: WorldAgent, range: number): { lang: LangId; level: number } {
  const own = langOf(speaker);
  if (!speaker.player) return { lang: own, level: 1 };
  let near: WorldAgent | null = null;
  let best = range;
  for (const o of nearbyAgents(state, speaker.x, speaker.y, range)) {
    if (o === speaker) continue;
    const d = Math.hypot(o.x - speaker.x, o.y - speaker.y);
    if (d > best || (near && d === best) || !perceivesPerson(state, speaker, o)) continue;
    best = d;
    near = o;
  }
  // 習熟のある言葉が1つもない未定着の子には、合わせる言葉がない
  const level = near && !speaksNoWords(near) ? speaksLearned(speaker, langOf(near)) : 0;
  return near && level > 0 ? { lang: langOf(near), level } : { lang: own, level: 1 };
}

/** 仲介した人の記録。重なると通訳・外交官的役割になる */
export function noteMediation(state: SimulationWorldState, m: WorldAgent, a: WorldAgent, b: WorldAgent, kind: MediationKind): void {
  m.mediations++;
  const half = (MEDIATION_FEE[kind] * (0.5 + 0.5 * skillLevel(m, 'interpret'))) / 2;
  const paidA = earnFrom(state, m, a, 'interpret', half);
  const paidB = earnFrom(state, m, b, 'interpret', half);
  const coin = paidA + paidB;
  // 測定器：通訳の反復・利用者・担い手・対価（EmergenceMeter。判断には戻さない）
  observe(state, 'interpret', m, a, { coin, paid: coin > 0 });
  meterOf(state).institutions.interpret.users.add(b.id);
  if (paidA <= 0 || paidB <= 0) observeReaction(state, 'interpret', 'unpaid');
  // 双方と、近くで見ていた人の通訳への予期（InstitutionExpectation）
  noteInterpretation(state, m, a, b, paidA, paidB, witnessesOf(state, m, a, b));
  practise(state, m, 'interpret');
  noteRound(state, m, 'interpret', { ok: true, route: 'mediate' });
  if (m.interpreter) {
    state.skills.mediationsAfter++;
    state.skills.coinAfter += coin;
  }
  // 外交の口：別々の領域に住む人どうしを取り持つ（同じ領域の中や、領域に住まない人との仲介は数えない）
  const across = a.territoryId !== null && b.territoryId !== null && a.territoryId !== b.territoryId;
  if (across) m.mediationsAcross++;
  const ls = state.languages;
  if (!m.interpreter && m.mediations >= INTERPRETER_AT) {
    m.interpreter = true;
    ls.interpreters++;
    observeLabel(state, 'interpret');
    if (ls.interpreters <= 3) {
      appendWorldLog(state, `🗣️【通訳】#${m.id}（${LANG_SHORT[langOf(m)]}母語）が言葉の違う人どうしを${m.mediations}度取り持ち、通訳として頼られるようになりました。`, 'text-teal-300');
    }
  }
  if (m.interpreter && !m.diplomat && m.mediationsAcross >= DIPLOMAT_AT) {
    m.diplomat = true;
    ls.diplomats++;
    if (ls.diplomats <= 3) {
      appendWorldLog(state, `🤝【外交の口】#${m.id}が領域をまたいで言葉を取り持ち、外の人と話す役目を担うようになりました。`, 'text-teal-300');
    }
  }
}

/**
 * 取り持つ人（いなければ null）。2026-12-20 その11：
 * - 応じるのは、近くにいて当人どうしの両方をいま知覚している（既存の人の視界）人のうち、自分の覚えで両方の言葉が実用水準でわかる人（応じる本人の判断）
 * - 当人どうしは、応じた人のうち、自分たちが覚えている担い手と予期（interpretTrust。当人の記憶）の強い人を先に頼り、
 *   覚えがなければいちばん近い人に頼る（同じなら id の小さい人）。応じる人の取り持つ技（相手の内側）は見ない
 */
export function findMediator(state: SimulationWorldState, a: WorldAgent, b: WorldAgent, meters = MEDIATE_M, la: LangId = langOf(a)): WorldAgent | null {
  const r = metersToNorm(state.scale, meters);
  const lb = langOf(b);
  let best: WorldAgent | null = null;
  let bestKnown = 0;
  let bestD = Infinity;
  let unseen = false;
  for (const m of nearbyAgents(state, a.x, a.y, r)) {
    if (m === a || m === b || m.age < 1 || m.spatial.trapped) continue;
    const d = Math.hypot(m.x - a.x, m.y - a.y);
    if (Math.abs(m.x - a.x) > r || Math.abs(m.y - a.y) > r || d > r) continue;
    if (!isPractical(m, la) || !isPractical(m, lb)) continue;
    if (!perceivesPerson(state, m, a) || !perceivesPerson(state, m, b)) {
      unseen = true;
      continue;
    }
    const known = interpretTrust(state, a, m) + interpretTrust(state, b, m);
    const better = !best || known > bestKnown || (known === bestKnown && (d < bestD || (d === bestD && m.id < best.id)));
    if (better) {
      best = m;
      bestKnown = known;
      bestD = d;
    }
  }
  if (best) bumpInfoLearn(state, `仲介:当人どうしを知覚した人が応じた（${bestKnown > 0 ? '覚えている担い手を頼った' : '近い人を頼った'}）`);
  else if (unseen) bumpInfoLearn(state, '仲介:両方の言葉がわかる人がそばにいたが当人どうしを知覚していなかった（応じなかった）');
  if (best && mechanisms.expectation) bump(bestKnown > 0 ? meterOf(state).expectation.pickedByExpectation : meterOf(state).expectation.pickedByW, 'interpret');
  return best;
}

/** 両方の言葉がわかる人が世界にいる組（ティックごとに一度だけ数える。外から数えるための覚え） */
const spoken = new WeakMap<SimulationWorldState, { tick: number; pairs: Set<number> }>();

function someoneSpeaks(state: SimulationWorldState, la: LangId, lb: LangId): boolean {
  let c = spoken.get(state);
  if (!c || c.tick !== state.tick) {
    c = { tick: state.tick, pairs: new Set() };
    for (const a of state.agents) {
      if (a.age < 1) continue;
      for (let p = 0 as LangId; p < LANG_COUNT; p = (p + 1) as LangId) {
        if (!isPractical(a, p)) continue;
        for (let q = 0 as LangId; q < LANG_COUNT; q = (q + 1) as LangId) if (isPractical(a, q)) c.pairs.add(p * LANG_COUNT + q);
      }
    }
    spoken.set(state, c);
  }
  return c.pairs.has(la * LANG_COUNT + lb);
}

/** 取り持つ人が見つからなかった理由を数える（LanguageStats.unmediatedTalk の並び） */
function noteUnmediated(state: SimulationWorldState, to: number[], a: WorldAgent, b: WorldAgent, meters: number): void {
  const la = langOf(a);
  const lb = langOf(b);
  if (isPractical(a, lb) || isPractical(b, la)) to[0]++;
  else if (!someoneSpeaks(state, la, lb)) to[1]++;
  else {
    const r = metersToNorm(state.scale, meters);
    const other = nearbyAgents(state, a.x, a.y, r).some((m) => m !== a && m !== b && m.age >= 1 && Math.hypot(m.x - a.x, m.y - a.y) <= r);
    to[other ? 3 : 2]++;
  }
}

/** 会話の仲介：話し手の言葉（lang。いま声に出した言葉）がわからなかった聞き手に、近くの人が取り持って伝える。取り持った人を返す */
export function mediateTalk(state: SimulationWorldState, speaker: WorldAgent, listener: WorldAgent, lang: LangId = langOf(speaker)): WorldAgent | null {
  const m = findMediator(state, speaker, listener, MEDIATE_M, lang);
  if (!m) {
    noteUnmediated(state, state.languages.unmediatedTalk, speaker, listener, MEDIATE_M);
    noteInterpreterOutOfReach(state, speaker, listener);
    return null;
  }
  state.languages.mediatedTalk++;
  noteMediation(state, m, speaker, listener, 'talk');
  return m;
}

/**
 * 売り買いの交渉が言葉で通じるか。同じ言葉なら通じ、違えば身ぶりと物を指して 0.3＋0.7×互いの理解 の割合で通じ、
 * 通じなければ近くの仲介者が取り持つ。交渉そのものが互いの言葉を学ぶ機会になる
 */
export function tradeUnderstood(state: SimulationWorldState, b: WorldAgent, s: WorldAgent): boolean {
  // 2026-12-20 判断2：習熟のある言葉が1つもない未定着の子は言葉で交渉しない。話す側の言葉を聞く（学ぶ）だけで、通じるのは身ぶりと物を指す分だけ。
  // 子の側に取り持てる言葉がないので仲介も起きない（欄の既定値の言葉を交渉に使わない）
  const bMute = speaksNoWords(b);
  const sMute = speaksNoWords(s);
  if (bMute || sMute) {
    if (!bMute) hearLanguage(state, s, langOf(b));
    if (!sMute) hearLanguage(state, b, langOf(s));
    bumpUpbringing(state, '発話:習熟のある言葉がない未定着の子の交渉（言葉では話さない。身ぶりだけ）');
    if (hash01(b.id, s.id, state.tick) < TRADE_GESTURE) {
      state.languages.tradeForeignOk++;
      return true;
    }
    state.languages.tradeCommFail++;
    return false;
  }
  const lb = langOf(b);
  const lsr = langOf(s);
  if (lb === lsr) return true;
  hearLanguage(state, b, lsr);
  hearLanguage(state, s, lb);
  const ls = state.languages;
  const mutual = mutualClarity(b, s);
  if (mutual >= PRACTICAL_UNDERSTANDING || hash01(b.id, s.id, state.tick) < TRADE_GESTURE + (1 - TRADE_GESTURE) * mutual) {
    ls.tradeForeignOk++;
    return true;
  }
  // 売り買いの場（300m）に居合わせた、両方の言葉がわかる人が取り持つ
  const m = findMediator(state, b, s, TRADE_MEDIATE_M);
  if (m) {
    ls.mediatedTrade++;
    noteMediation(state, m, b, s, 'trade');
    return true;
  }
  noteUnmediated(state, ls.unmediatedTrade, b, s, TRADE_MEDIATE_M);
  noteInterpreterOutOfReach(state, b, s);
  ls.tradeCommFail++;
  return false;
}

/**
 * 本人の1生活日ごと（OwnDay.isOwnDayBoundary：本人が生きてきたティック。2026-12-20 その11 から世界の tick%40==11 では進めない）：
 * - 伴侶・親と実際に一緒にいた日（その日のうちに本人がその人を見た・聞いた＝本人の見えたものの記憶 spatial.seen に、
 *   1生活日の内に人として残っている）は、その人の言葉を学ぶ。住まいどうしが300mの内かどうか（実際に一緒にいたかを見ない）では決めない
 * - 1生活日聞かなかった言葉は衰える（量は以前と同じ）
 */
export function processLanguages(state: SimulationWorldState): void {
  let byId: Map<number, WorldAgent> | null = null;
  for (const a of state.agents) {
    if (!isOwnDayBoundary(a)) continue;
    const own = langOf(a);
    for (const kinId of [a.partnerId, a.motherId, a.fatherId]) {
      if (kinId === null || kinId < 0) continue;
      const seen = a.spatial.seen.get(kinId);
      const together = seen !== undefined && seen.kind === 'person' && state.tick - seen.tick < FOOD_DAY_TICKS;
      if (kinId !== a.partnerId) noteOriginKin(state, a, together ? '身内の言葉:その日に親を見ていた（学びへ）' : '身内の言葉:その日に親を見ていない（学ばない）');
      if (!together) {
        noteKinRead(state, 'Languages:同居の言葉の学び', '読まなかった');
        bumpInfoLearn(state, '同居の言葉:その日に身内を見ていない（学ばない）');
        continue;
      }
      // 話している言葉は、その日に一緒にいた身内の口から聞いたもの（身内の母語）
      byId ??= new Map(state.agents.map((x) => [x.id, x]));
      const k = byId.get(kinId);
      if (!k) continue;
      const kl = langOf(k);
      if (a.tongueSettled !== false && kl === own) continue;
      noteKinRead(state, 'Languages:同居の言葉の学び', '保持');
      bumpInfoLearn(state, '同居の言葉:その日に一緒にいた身内の言葉を学んだ');
      a.langHeard[kl] = state.tick;
      if (kinId !== a.partnerId) noteOriginKin(state, a, '身内の言葉:親の言葉を学んだ');
      gain(state, a, kl, LEARN_COHABIT * learnRate(a), `その日に一緒にいた身内:${kinId === a.motherId ? '母' : kinId === a.fatherId ? '父' : '伴侶'}`);
    }
    for (let l = 0; l < LANG_COUNT; l++) {
      if (a.langSkill[l] <= 0 || state.tick - a.langHeard[l] < FOOD_DAY_TICKS) continue;
      a.langSkill[l] *= DECAY_PER_DAY;
      if (a.langSkill[l] < 0.005) a.langSkill[l] = 0;
    }
  }
}

/** 仲介を近くで見ていた人（取り持った人のそばの、当人どうし以外。近い順に WITNESS_CAP 人まで） */
function witnessesOf(state: SimulationWorldState, m: WorldAgent, a: WorldAgent, b: WorldAgent): WorldAgent[] {
  if (!mechanisms.expectation) return [];
  const r = metersToNorm(state.scale, MEDIATE_M);
  const out: { o: WorldAgent; d: number }[] = [];
  for (const o of nearbyAgents(state, m.x, m.y, r)) {
    if (o === m || o === a || o === b || o.age < 1) continue;
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d > r) continue;
    // 見ていた＝そばにいて、取り持った人をいま実際に知覚できた人だけ（既存の視界の定義。InterpreterSense.perceivesPerson）
    const seen = perceivesPerson(state, o, m);
    noteExpectationCopresence(state, 'interpret', '目撃者', seen);
    if (seen) out.push({ o, d });
  }
  return out.sort((p, q) => p.d - q.d || p.o.id - q.o.id).slice(0, WITNESS_CAP).map((x) => x.o);
}
