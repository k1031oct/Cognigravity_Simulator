/**
 * 記録（Recorded Media：物質媒体・有限寿命）— 外部メモリ化・媒体ごとの物理消失・読み取り（統合プロンプト Step 3-2）
 *
 * 記録を刻む者：
 *   - 人間：言語の偏差 w2 が 0.12 を超え、人間の平均以上の大人は、話すたびに「残したい」衝動を w2 × 正確さ × 話題の重み × 0.08 ずつ溜め、
 *     1 に達すると、まだ近く（0.1 以内）に同じ情報の読める記録がなければ、その場に刻む。
 *     作り方・鉱脈を、時間執着 w4 が 0.3 を超えて w3 を上回り、倉庫に資材があれば資材1で石碑に、そうでなければ内陸は木札・浜は塩華アシ紙に書く
 *   - 山の民：体力が満ちて砂絵を描くとき（AgentBehavior）、覚えていることを砂絵に描き込む
 *   - 海の民：濁りを潮珀として吐き出すとき（AgentBehavior）、覚えていることを潮珀結晶に封じる
 *   - 人間が塩像になるとき（FateAndMortalityProcessor）、覚えていた作り方・鉱脈が塩像に残る
 *
 * 消失（毎ティック）：
 *   - 砂絵：物理的な寿命は sandArts の life（濃霧で1ティック −35、約6時間で消える）。読める度合い = life / 100
 *   - 塩華アシ紙・木札：ふだん −0.0015、霧律 × 0.003（湿気）、海の領域で −0.004（塩害）、水没中 −0.12
 *   - 潮珀結晶・塩像・石碑：劣化しない（世代・文明紀を越えて残る）
 *   読める度合いが 0.25 を下回った記録は失われる。
 *
 * 読み取り（4ティックに1回、id でずらす）：記録から 0.04 以内にいる者は、
 *   刻まれた正確さ × 読める度合い × 翻訳率（刻んだ者の伝達様式 × 読む者）で知る。
 *   潮珀結晶・塩像・石碑は触れると記憶残響（シルエット＋翻訳字幕）を再生するので翻訳率に +0.3。
 */

import { noteContactSource, noteRecordAuthorW } from './CopresenceMeter';
import { dispose } from './WorkRounds';
import { noteFlow } from './OwnedStock';
import { isSocialBeing } from '../models/SpeciesSociety';
import { placeClimate } from './space/Climate';
import { noteAtPlace } from './space/PlacePackets';
import { waterDepth } from './space/Terrain';
import { noteContact } from './Relations';
import { recordCue } from './WInference';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import { langOf, type WorldAgent } from '../models/WorldAgent';
import { LANG_SHORT, speaksNoWords, understanding, type LangId } from '../models/LanguageTypes';
import { hearLanguage, isPractical } from './Languages';
import type { EnvClocks, SandArtNode } from '../models/types';
import type { EventMemory, InformationPacket, KnownMemory, MediumKind, RecordedMedium } from '../models/InformationTypes';
import {
  DENSE_MIST,
  LEGIBLE_THRESHOLD,
  STRONG_WIND,
  MEDIUM_DEFINITIONS,
  NATIVE_CHANNEL,
  TOPIC_DEFINITIONS,
  infoDistance,
  translationRate,
} from '../data/informationChannels';
import { scaleCount } from '../data/worldScale';
import { capacityPlaceOf, sandRoomAt } from './PlaceCapacity';
import { noteSand } from './PlaceCapacityMeter';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import {
  SPEAK_INTERVAL,
  UNDERSTAND_FIDELITY,
  isInformationAgent,
  corruptOnReceipt,
  isPacketCurrent,
  remember,
  wouldRemember,
  usableMemory,
} from './InformationPropagation';
import { satisfyDesire } from './Desires';
import { goodsReach } from './space/Sight';
import { bumpInfoLearn } from './InfoLearnMeter';
import { bandAt, inSeaBands, levelOf } from '../models/Geography';

/** 記録を残す者の w2 の下限（2026-12-20 その11 から、人間の平均との比較はしない） */
const WRITER_MIN_W2 = 0.12;
const RECORD_URGE_RATE = 0.08;
/** 石碑を刻む者の w4 の下限（あわせて w3 を上回ること） */
const STELE_MIN_W4 = 0.3;
const ECHO_BONUS = 0.3;
/** 記録の総数の上限（砂絵を除く） */
const MAX_RECORDS = 80;
/** 記録のログ間隔（ティック） */
const RECORD_LOG_INTERVAL = 200;
/** 砂絵を描くのに使う体力（同時に残る砂絵の上限は世界の総数ではなく場所ごと：engine/PlaceCapacity の SAND_ARTS_PER_PLACE。値は従来の MAX_SAND_ARTS の写し） */
const SAND_DRAW_ENERGY = 25;
/** 原初炉心の熱で記録が溶ける深さ */
/** 原初炉心の熱の届く地形の段（以前の y と同じ値） */
const CORE_HEAT_LEVEL = 0.93;

function logOnce(state: SimulationWorldState, key: string, text: string, color: string): void {
  const last = state.infoStats.lastLogTick[key] ?? -9999;
  if (state.tick - last < RECORD_LOG_INTERVAL) return;
  state.infoStats.lastLogTick[key] = state.tick;
  appendWorldLog(state, text, color);
}

/** 記録を空間に刻む */
export function inscribe(
  state: SimulationWorldState,
  author: WorldAgent,
  kind: MediumKind,
  material: string,
  x: number,
  y: number,
  packet: InformationPacket,
  fidelity: number,
  anchor?: SandArtNode,
  translatedFrom?: LangId
): RecordedMedium {
  const record: RecordedMedium = {
    id: state.infoStats.nextRecordId++,
    kind,
    material,
    x,
    y,
    packet,
    fidelity,
    legibility: 1,
    script: author.species === 'human' && author.isMute ? 'bone_flute' : NATIVE_CHANNEL[author.species],
    lang: langOf(author),
    translatedFrom,
    authorId: author.id,
    authorW: [author.w[0], author.w[1], author.w[2], author.w[3]],
    createdTick: state.tick,
    cycle: state.cycleCount,
    anchor,
  };
  state.infoRecords.push(record);
  // 刻んだ跡は、その場所の履歴とそこに眠るものになる（engine/space）
  noteAtPlace(state, x, y, 'inscribed', author.id, `${material}の記録`);
  state.infoStats.recordsWritten[kind]++;
  if (state.infoRecords.length > scaleCount(state.scale, MAX_RECORDS)) {
    // あふれたら、もう古びた出来事の記録、読みにくい記録、古い記録の順に埋もれる（今も役立つ作り方の石碑は残る）
    const rank = (r: RecordedMedium): [number, number, number] => [isPacketCurrent(state, r.packet) ? 1 : 0, r.legibility, r.createdTick];
    let worst = 0;
    for (let i = 1; i < state.infoRecords.length; i++) {
      const a = rank(state.infoRecords[i]);
      const b = rank(state.infoRecords[worst]);
      if (a[0] < b[0] || (a[0] === b[0] && (a[1] < b[1] || (a[1] === b[1] && a[2] < b[2])))) worst = i;
    }
    state.infoRecords.splice(worst, 1);
  }
  return record;
}

/** 記録に残したい記憶（作り方・偉人の結末の噂・鉱脈・脅威の順で、正確なもの）。長く残る媒体には、すぐ古びる脅威の目撃は刻まない */
function memoryWorthRecording(state: SimulationWorldState, a: WorldAgent, lasting = false): KnownMemory | null {
  for (const topic of lasting ? (['recipe', 'event', 'vein'] as const) : (['recipe', 'event', 'vein', 'threat'] as const)) {
    const m = topic === 'event' ? biggestLastingEvent(a) : a.knownMemories[topic];
    if (usableMemory(state, m, 0.5)) return m;
  }
  return null;
}

/** 長期の記憶のうち、いちばん大きな出来事 */
function biggestLastingEvent(a: WorldAgent): KnownMemory | undefined {
  let best: EventMemory | undefined;
  for (const m of a.eventMemories) if (m.lasting && (!best || m.magnitude > best.magnitude)) best = m;
  return best;
}

/**
 * 近くに同じ情報の読める記録があると、本人が分かるか（2026-12-20 その11）：近い記録（duplicateRecord の内）のうち、
 * 本人がいま見分けられる（Sight.goodsReach：置かれた物を見分ける既存の視界。霧で縮み、遮られれば見えない）ものだけ。
 * 世界の全記録の中に同じ情報があるかは見ない。filter は媒体・言葉の条件
 */
function perceivedRecord(state: SimulationWorldState, a: WorldAgent, rootId: number, filter: (r: RecordedMedium) => boolean, what: string): boolean {
  const near = infoDistance(state.scale, 'duplicateRecord');
  let unseen = false;
  for (const r of state.infoRecords) {
    if (r.packet.rootId !== rootId || !filter(r)) continue;
    const d = Math.hypot(r.x - a.x, r.y - a.y);
    if (d >= near) continue;
    if (d <= goodsReach(state, a, r.x, r.y)) {
      bumpInfoLearn(state, `記録:近くの同じ記録を見て書かなかった（${what}）`);
      return true;
    }
    unseen = true;
  }
  if (unseen) bumpInfoLearn(state, `記録:近くに同じ記録があったが見えず書いた（${what}。以前なら書かなかった）`);
  return false;
}

function hasNearbyRecord(state: SimulationWorldState, a: WorldAgent, rootId: number, what: string): boolean {
  return perceivedRecord(state, a, rootId, (r) => r.legibility >= LEGIBLE_THRESHOLD, what);
}

/** 人間の外部メモリ化（InformationPropagation が発話のたびに呼ぶ） */
export function considerWritingRecord(state: SimulationWorldState, a: WorldAgent, m: KnownMemory): void {
  // 2026-12-20 その11：社会の全員の w2 の平均とは比べない（本人の w2 が WRITER_MIN_W2 を超えるか＝canWrite だけ）
  if (!canWrite(a)) return;
  bumpInfoLearn(state, '記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない）');
  a.recordUrge += a.w[1] * m.fidelity * TOPIC_DEFINITIONS[m.packet.topic].importance * RECORD_URGE_RATE;
  if (a.recordUrge < 1) return;
  a.recordUrge = 0;
  if (writeRecord(state, a, m)) {
    // 記したい・残したい欲は、書き残すことで満たされる（Desires）
    if (a.desire?.goal) state.desires.stats.recordsByDesire++;
    satisfyDesire(state, a, 'order');
    satisfyDesire(state, a, 'remain');
  }
}

/** 人間が覚えていることを書く（石碑・木札・塩華アシ紙）。書いたら true */
function writeRecord(state: SimulationWorldState, a: WorldAgent, m: KnownMemory): boolean {
  if (hasNearbyRecord(state, a, m.packet.rootId, '人間の書き付け')) return false;
  if (m.packet.topic !== 'threat' && a.w[3] > STELE_MIN_W4 && a.w[3] > a.w[2] && a.larder.materials >= 1) {
    // 石碑の材は刻む本人の手元の材（倉庫はない）
    a.larder.materials--;
    noteFlow(state, 'materials', 'consumed', 1);
    dispose(state, a, 'materials', 1, 'self');
    inscribe(state, a, 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE', '石碑', a.x, a.y, m.packet, m.fidelity);
    logOnce(state, 'stele', `🪨【石碑】#${a.id}が「${TOPIC_DEFINITIONS[m.packet.topic].label}」を後の世まで残そうと石に刻みました。`, 'text-sky-300');
    return true;
  }
  const material = bandAt(a.x, a.y) >= 4 ? '塩華アシ紙' : '木札';
  inscribe(state, a, 'REED_PAPER_OR_WOOD', material, a.x, a.y, m.packet, m.fidelity);
  logOnce(state, 'reed', `📜【記録】#${a.id}が「${TOPIC_DEFINITIONS[m.packet.topic].label}」を${material}に書き留めました。`, 'text-sky-300');
  return true;
}

function canWrite(a: WorldAgent): boolean {
  // 2026-12-20 判断2：習熟のある言葉が1つもない未定着の人は言葉で書かない（欄の既定値の言葉で書く経路を残さない）
  return isSocialBeing(a) && !a.isMute && a.w[1] > WRITER_MIN_W2 && a.age / Math.max(1, a.maxAge) >= FERTILE_START_RATIO && !speaksNoWords(a);
}

/**
 * 記憶スロットは話題ごとに1件なので、新しい情報に押し出される大事な記憶（作り方・偉人の結末の噂・鉱脈）は、
 * 忘れる前に書き残す（言葉を重んじる人間は木札・石碑に、体力の残る山の民は砂絵に）
 */
export function onMemoryDisplaced(state: SimulationWorldState, a: WorldAgent, old: KnownMemory): void {
  if (old.packet.topic === 'threat' || !usableMemory(state, old, 0.5) || !isInformationAgent(a)) return;
  if (canWrite(a)) {
    if (writeRecord(state, a, old)) state.infoStats.displacedRecords++;
    return;
  }
  if (a.species === 'highlander' && a.energy >= SAND_DRAW_ENERGY) {
    // 砂絵は本人のいる場所の砂に描く。描けるかはその場所（粗い場の区画）にいまある砂絵の数だけで決まり、世界の総数は見ない
    const place = capacityPlaceOf(a.x, a.y);
    const room = sandRoomAt(state, place);
    noteSand(state, '押し出された記憶', place, room);
    if (!room) return;
    if (hasNearbyRecord(state, a, old.packet.rootId, '山の民の砂絵')) return;
    const art = { x: a.x, y: a.y, life: 100 };
    state.sandArts.push(art);
    a.energy -= SAND_DRAW_ENERGY;
    inscribe(state, a, 'SAND_MANDALA', '砂絵', art.x, art.y, old.packet, old.fidelity, art);
    state.infoStats.displacedRecords++;
  }
}


/** 山の民が砂絵を描くとき、覚えていることを描き込む */
export function inscribeSandMandala(state: SimulationWorldState, a: WorldAgent, art: SandArtNode): void {
  if (!isInformationAgent(a)) return;
  const m = memoryWorthRecording(state, a);
  if (!m) return;
  inscribe(state, a, 'SAND_MANDALA', '砂絵', art.x, art.y, m.packet, m.fidelity, art);
  // 山の民の記したい・残したい欲は、砂絵に描くことで満たされる（3種族の社会形成）
  satisfyDesire(state, a, 'order');
  satisfyDesire(state, a, 'remain');
}

/** 海の民が潮珀を吐き出すとき、覚えていることを潮珀結晶に封じる */
export function inscribeShiohakuCrystal(state: SimulationWorldState, a: WorldAgent, x: number, y: number): void {
  if (!isInformationAgent(a)) return;
  const m = memoryWorthRecording(state, a, true);
  // ひとつの情報を封じた潮珀結晶は、吐く場所で同じ情報の結晶が見えれば重ねない（2026-12-20 その11。以前は世界にひとつだけ）
  if (!m || perceivedRecord(state, a, m.packet.rootId, (r) => r.material === '潮珀結晶', '海の民の潮珀結晶')) return;
  if (state.infoRecords.some((r) => r.packet.rootId === m.packet.rootId && r.material === '潮珀結晶')) bumpInfoLearn(state, '記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった）');
  inscribe(state, a, 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE', '潮珀結晶', x, y, m.packet, m.fidelity);
  // 海の民の記したい・残したい欲は、潮珀結晶に封じることで満たされる（3種族の社会形成）
  satisfyDesire(state, a, 'order');
  satisfyDesire(state, a, 'remain');
}

/** 人間が塩像になるとき、覚えていた作り方・鉱脈が塩像に残る */
export function engraveSaltStatue(state: SimulationWorldState, a: WorldAgent, x: number, y: number): void {
  const m = memoryWorthRecording(state, a, true);
  if (!m || hasNearbyRecord(state, a, m.packet.rootId, '塩像')) return;
  inscribe(state, a, 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE', '塩像', x, y, m.packet, m.fidelity);
}

/** 媒体ごとの劣化。読めなくなった記録を取り除く */
function decayRecords(state: SimulationWorldState, env: EnvClocks): void {
  const records = state.infoRecords;
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    const def = MEDIUM_DEFINITIONS[r.kind];
    const air = placeClimate(state, r.x, r.y, env);
    let cause = '';
    if (r.kind === 'SAND_MANDALA') {
      r.legibility = r.anchor ? Math.max(0, r.anchor.life / 100) : 0;
      if (r.legibility < LEGIBLE_THRESHOLD) {
        cause = air.wind > STRONG_WIND ? '強風' : air.mist > DENSE_MIST ? '濃霧' : '風化';
      }
    } else {
      const flooded = waterDepth(state, r.x, r.y, env.tideLevel) > 0;
      if (flooded) state.space.terrain.stats.recordsFlooded++;
      r.legibility -=
        def.baseDecay +
        def.mistDecay * air.mist +
        (air.mist > DENSE_MIST ? def.denseMistDecay : 0) +
        def.windDecay * air.wind +
        (inSeaBands(r) ? def.saltDecay : 0) +
        (flooded ? def.floodDecay : 0);
      if (r.legibility < LEGIBLE_THRESHOLD) cause = flooded ? '満潮の水没' : '湿気と塩害';
    }
    // 物理的に壊れない記録も、原初炉心の熱には溶ける
    if (!cause && levelOf(r) > CORE_HEAT_LEVEL) cause = '原初炉心の熱';
    if (!cause) continue;
    records.splice(i, 1);
    state.infoStats.recordsLost[r.kind]++;
    logOnce(
      state,
      `lost-${r.kind}`,
      `🌫️【記録の消失】${cause}で${r.material}に残された「${TOPIC_DEFINITIONS[r.packet.topic].label}」が読めなくなりました。`,
      'text-slate-400'
    );
  }
}

/**
 * 訳して書き残す（三言語）：母語と違う言葉の記録を実用水準でわかる、書く人（w2 の高い大人の人間）は、
 * 近くに同じ出来事の自分の言葉の記録がなければ、自分の母語へ訳して木札・アシ紙に書き残す
 */
function considerTranslating(state: SimulationWorldState, a: WorldAgent, r: RecordedMedium, got: number): void {
  // 母語が未定着の人には訳して書く先の母語がない（Upbringing）
  if (!canWrite(a) || a.tongueSettled === false || !isPractical(a, r.lang) || r.lang === a.tongue) return;
  if (perceivedRecord(state, a, r.packet.rootId, (o) => o.lang === a.tongue, '訳して書く')) return;
  const material = bandAt(a.x, a.y) >= 4 ? '塩華アシ紙' : '木札';
  inscribe(state, a, 'REED_PAPER_OR_WOOD', material, a.x, a.y, r.packet, got, undefined, r.lang);
  state.languages.translatedRecords++;
  logOnce(state, 'translate', `📜【翻訳】#${a.id}が${LANG_SHORT[r.lang]}の言葉の「${TOPIC_DEFINITIONS[r.packet.topic].label}」を${LANG_SHORT[a.tongue]}の言葉へ訳して${material}に書き留めました。`, 'text-sky-300');
}

/** 記録のそばにいる者が読む */
function readRecords(state: SimulationWorldState): void {
  const readR = infoDistance(state.scale, 'read');
  if (state.infoRecords.length === 0) return;
  let byId: Map<number, WorldAgent> | null = null;
  const phase = (state.tick + 2) % SPEAK_INTERVAL;
  for (const a of state.agents) {
    if (a.id % SPEAK_INTERVAL !== phase || !isInformationAgent(a)) continue;
    for (const r of state.infoRecords) {
      if (Math.abs(r.x - a.x) > readR || Math.abs(r.y - a.y) > readR) continue;
      if (Math.hypot(r.x - a.x, r.y - a.y) > readR) continue;
      // もう古びた出来事（消えた脅威・掘られた鉱脈）は、読めても今の行動には使えない
      if (!isPacketCurrent(state, r.packet)) continue;
      const echo = r.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE' ? ECHO_BONUS : 0;
      // 様式の読み取りやすさ × 書かれた言語の理解（三言語。訳された記録は読み手の言葉で書かれていれば素直に読める）
      const lang = r.lang ?? 2;
      const clarity = r.script === 'bone_flute' ? 1 : understanding(a, lang);
      const tr = Math.min(1, translationRate(r.script, a.species) * clarity + echo);
      const got = r.fidelity * r.legibility * tr;
      // 母語が未定着の子には、どの言葉もまだ自分の言葉ではない（読めば覚える。Upbringing）
      const foreign = r.script !== 'bone_flute' && (a.tongueSettled === false || lang !== langOf(a));
      if (got < UNDERSTAND_FIDELITY) {
        if (foreign && r.fidelity * r.legibility * Math.min(1, translationRate(r.script, a.species) + echo) >= UNDERSTAND_FIDELITY) {
          state.languages.recordForeignLost++;
          hearLanguage(state, a, lang, '記録を読んだ');
        }
        continue;
      }
      if (foreign) {
        state.languages.recordForeignRead++;
        hearLanguage(state, a, lang, '記録を読んだ');
        considerTranslating(state, a, r, got);
      }
      // 滲みかけた記録は欠けたまま読まれる（誤伝）
      if (!wouldRemember(state, a, r.packet, got)) continue;
      remember(state, a, corruptOnReceipt(state, r.packet, got, a.id), got, r.kind, { speaker: r.authorId, clarity: Math.min(1, tr) * r.legibility });
      state.infoStats.recordsRead++;
      // 読んだ側の記憶に書き手を残す。書き手の W は記録に残る、書いた時点の W（authorW）だけを読む（生きていても今の W は引かない）。
      // authorW を持たない記録（この変更より前に刻まれた記録）は、これまでの記録に残る語り口（tone）で（死者との関係も記録の間は続く。Relations）
      const tone = r.authorW ?? r.packet.tone;
      if (tone) {
        // alive は関係の統計（rs.fromDead）にだけ使う。W・位置は読まない
        byId ??= new Map(state.agents.map((x) => [x.id, x]));
        // 2026-12-20（WInference）：記録の語り口は、読み手本人の推量を動かす手がかりとして読む（S・重み・W の寄りは推量から）。
        // 書かれた文面は読み手の目の前にあるので、読めた（UNDERSTAND_FIDELITY 以上）時は知覚したものとして扱う
        noteContact(state, a, r.authorId, recordCue(tone), 'record', byId.has(r.authorId), clarity, true);
        noteContactSource(state, '記録の書き手（記録を読んだ）');
        noteRecordAuthorW(state, r.authorW ? '記録に残る書いた時点のW' : '記録に残る語り口（tone。authorW のない記録）');
      }
      if (r.cycle < state.cycleCount) {
        state.infoStats.ancientReads++;
        logOnce(
          state,
          'ancient',
          `✨【記憶残響】#${a.id}が第${r.cycle}文明紀の${r.material}に触れ、「${TOPIC_DEFINITIONS[r.packet.topic].label}」を読み解きました。`,
          'text-amber-200'
        );
      }
    }
  }
}

/** 毎ティック呼ぶ（processInformation から） */
export function processRecordedMedia(state: SimulationWorldState, env: EnvClocks): void {
  decayRecords(state, env);
  readRecords(state);
}

/** 書き残すことを務めにする人（プレイヤーキャラクターの記録者）が、覚えている大事なことを今書く。書いたら true */
export function writeWhatIKnow(state: SimulationWorldState, a: WorldAgent): boolean {
  const m = memoryWorthRecording(state, a);
  return m ? writeRecord(state, a, m) : false;
}
