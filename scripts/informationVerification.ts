/**
 * 情報の伝播・種族別翻訳・媒体ごとの物理消失の検証（統合プロンプト Step 3-2）
 *
 * 1. 会話：霧で音声・手話の届く距離が縮み、潮珀共鳴は水の中で遠くまで届く。異種族の様式は翻訳しきれない
 * 2. 媒体：砂絵は濃霧で数時間（6時間）で消え、アシ紙は満潮の水没で滲み、内陸の木札は残り、石碑は文明紀を越えて残る
 * 3. 翻訳パイプライン：習熟度でアイコン → 断片 → 完全翻訳と変わる
 * 4. 通しの実行：会話で情報が広がり、記録が書かれ、読まれる（作り方が人間に広がるのは、置いた人々の場面で確かめる）
 */

import { calendarBeats } from '../src/data/timeScale';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import type { EnvClocks, Species } from '../src/models/types';
import type { CommChannel } from '../src/models/InformationTypes';
import { SeededRandom } from '../src/utils/prng';
import { newPacket, remember, utter } from '../src/engine/InformationPropagation';
import { considerWritingRecord, inscribeSandMandala, processRecordedMedia } from '../src/engine/RecordedMedia';
import { createTranslationProfile, translateForObserver } from '../src/engine/InformationTranslation';
import { DENSE_MIST, SAND_BASE_EROSION, SAND_MIST_EROSION, SAND_DENSE_MIST_EROSION } from '../src/data/informationChannels';
import { corruptOnReceipt } from '../src/engine/InformationPropagation';
import { askForRecipe, learnRecipeByPractice } from '../src/engine/InformationSituations';
import { nearestInLevels } from '../src/models/Geography';
import { SpatialGrid } from '../src/utils/spatialGrid';
import { WORLD_SCALE } from '../src/data/worldScale';
import { channelBaseRange } from '../src/data/informationChannels';
import { stepBeat } from './timescale/clock';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function env(mistLevel: number, tideLevel: number, windLevel = 0): EnvClocks {
  return { day: 1, gameHour: 0, physicalTide: tideLevel, physicalMist: mistLevel, rhythmProgress: 0, tideLevel, moonPhase: 0, sunAltitude: 60, mistLevel, windLevel };
}

function makeAgent(state: SimulationWorldState, rng: SeededRandom, species: Species, x: number, y: number): WorldAgent {
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  a.x = x;
  a.y = y;
  a.noise = 0;
  a.w = [0, 0.5, 0, 0];
  state.agents.push(a);
  return a;
}

/** 話し手から dist 離れた聞き手に届くか */
function reaches(species: Species, listener: Species, channel: CommChannel, dist: number, y: number, e: EnvClocks): boolean {
  const state = createInitialWorldState(1);
  const rng = new SeededRandom(1);
  const s = makeAgent(state, rng, species, 0.5, y);
  const l = makeAgent(state, rng, listener, 0.5 + dist, y);
  const p = newPacket(state, channel === 'bone_flute' ? 'threat' : 'vein', 1, 0.5, 0.5, '潮珀鉱脈', s.id);
  return utter(state, e, s, p, 1, channel).includes(l);
}

/** メートルを正規化座標に */
const M = (meters: number): number => meters / WORLD_SCALE.sizeM;

function verifyConversation(): void {
  const clear = env(0, 0.2);
  const mist = env(0.9, 0.2);
  assert(reaches('human', 'human', 'voice', M(10), 0.5, clear), '晴れた空気で音声が 10m 先に届きません');
  assert(!reaches('human', 'human', 'voice', M(10), 0.5, mist), '濃霧でも音声が 10m 先に届いています');
  assert(reaches('highlander', 'highlander', 'finger_sign', M(25), 0.15, clear), '晴れた空気で手話が見えません');
  assert(!reaches('highlander', 'highlander', 'finger_sign', M(25), 0.15, mist), '濃霧でも手話が見えています');
  assert(reaches('abyssal', 'abyssal', 'resonance', M(50), 0.9, clear), '潮珀共鳴が水の中で遠くへ届きません');
  assert(!reaches('abyssal', 'abyssal', 'resonance', M(50), 0.5, env(0, 0.2)), '潮珀共鳴が空気中でも遠くへ届いています');
  assert(!reaches('highlander', 'abyssal', 'finger_sign', M(10), 0.5, clear), '海の民が山の民の手話をそのまま読めています');
  assert(reaches('human', 'human', 'bone_flute', M(500), 0.5, clear), '骨笛が晴れた空気で 500m 先に届きません');
  assert(!reaches('human', 'human', 'voice', M(10), 0.5, env(0, 0.2, 1)), '強風でも音声が 10m 先に届いています（風の受け口）');
  // 誤伝：欠けて受け取った鉱脈の噂は場所がずれ、元の出来事（rootId）は変わらない
  const st = createInitialWorldState(9);
  const vein = newPacket(st, 'vein', 1, 0.5, 0.7, '潮珀鉱脈', 1);
  const blurred = corruptOnReceipt(st, vein, 0.4, 42);
  assert(blurred.rootId === vein.rootId && blurred.corrupted, '欠けた噂が元の出来事とつながっていません');
  assert(Math.hypot(blurred.x - vein.x, blurred.y - vein.y) > M(100), '正確さ0.4の噂の場所がずれていません');
  assert(corruptOnReceipt(st, vein, 0.95, 42) === vein, '正確に聞いた噂まで欠けています');
  // 骨笛は「危険」の圧縮コードしか運ばない
  const s2 = createInitialWorldState(10);
  const r2 = new SeededRandom(10);
  const caller = makeAgent(s2, r2, 'human', 0.5, 0.5);
  const near = makeAgent(s2, r2, 'human', 0.5 + M(100), 0.5);
  utter(s2, clear, caller, newPacket(s2, 'threat', 1, 0.3, 0.6, 'salt_eel', caller.id), 1, 'bone_flute');
  const heard = near.knownMemories.threat;
  assert(!!heard && heard.packet.detail === '危険' && heard.fidelity <= 0.6, '骨笛が圧縮コード以上の情報を運んでいます');
  // 作り方を尋ねると、近くで知っている者が教える
  const s3 = createInitialWorldState(11);
  const r3 = new SeededRandom(11);
  const novice = makeAgent(s3, r3, 'human', 0.5, 0.5);
  const master = makeAgent(s3, r3, 'human', 0.5 + M(4), 0.5);
  remember(s3, master, newPacket(s3, 'recipe', 0, 0.3, 0.6, '道具・亜鉛手袋', master.id), 1, 'witness');
  assert(askForRecipe(s3, novice) && (novice.knownMemories.recipe?.fidelity ?? 0) >= 0.5, '尋ねた作り方を教わっていません');
  console.log('[OK] 会話の伝播：霧で音声・手話が縮み、潮珀共鳴は水中で遠く届き、異種族の様式は翻訳しきれない');
}

function verifyMedia(): void {
  const state = createInitialWorldState(2);
  const rng = new SeededRandom(2);
  const yama = makeAgent(state, rng, 'highlander', 0.4, 0.15);
  const scribe = makeAgent(state, rng, 'human', 0.5, 0.4);
  scribe.age = scribe.maxAge * 0.5;
  scribe.w = [0, 0.9, 0, 0];
  const recipe = newPacket(state, 'recipe', 0, 0.3, 0.6, '道具・亜鉛手袋', scribe.id);
  remember(state, yama, recipe, 1, 'witness');
  remember(state, scribe, recipe, 1, 'witness');

  // 砂絵：濃霧で6時間以内に消える
  const art = { x: yama.x, y: yama.y, life: 100 };
  state.sandArts.push(art);
  inscribeSandMandala(state, yama, art);
  assert(state.infoRecords.some((r) => r.kind === 'SAND_MANDALA'), '砂絵に情報が描き込まれていません');
  for (let t = 0; t < calendarBeats(3); t++) {
    art.life -= SAND_BASE_EROSION + 0.9 * SAND_MIST_EROSION + (0.9 > DENSE_MIST ? SAND_DENSE_MIST_EROSION : 0);
    processRecordedMedia(state, env(0.9, 0.2));
  }
  assert(!state.infoRecords.some((r) => r.kind === 'SAND_MANDALA'), `濃霧の${calendarBeats(3)}拍（6時間）で砂絵が消えていません`);

  // アシ紙・木札：浜は満潮で滲み、内陸は残る
  const write = (x: number, y: number): void => {
    scribe.x = x;
    scribe.y = y;
    scribe.recordUrge = 1;
    considerWritingRecord(state, scribe, scribe.knownMemories.recipe!);
  };
  write(0.2, 0.4);
  write(0.8, 0.75);
  const inland = state.infoRecords.find((r) => r.material === '木札');
  const shore = state.infoRecords.find((r) => r.material === '塩華アシ紙');
  assert(!!inland && !!shore, '内陸の木札と浜の塩華アシ紙が書かれていません');
  // 石碑：w4 が強く資材がある者は石に刻む
  scribe.w = [0, 0.9, 0, 0.9];
  state.warehouse.materials = 1;
  write(0.6, 0.75);
  const stele = state.infoRecords.find((r) => r.material === '石碑');
  assert(!!stele, '時間執着の強い者が石碑を刻んでいません');

  for (let t = 0; t < calendarBeats(12); t++) processRecordedMedia(state, env(0.2, 0.9));
  assert(!state.infoRecords.includes(shore!), `満潮に${calendarBeats(12)}拍浸かった塩華アシ紙が読めるままです`);
  assert(state.infoRecords.includes(inland!), '内陸の木札が満潮で失われています');
  for (let t = 0; t < calendarBeats(3000); t++) processRecordedMedia(state, env(0.5, t % 2 ? 0.9 : 0.1));
  assert(state.infoRecords.includes(stele!) && stele!.legibility === 1, `石碑が${calendarBeats(3000)}拍で劣化しています`);
  assert(!state.infoRecords.includes(inland!), `木札が${calendarBeats(3000)}拍経っても読めるままです`);

  // 次の文明紀に石碑に触れた者は、作り方を記憶残響として読み解く
  state.cycleCount++;
  const heir = makeAgent(state, rng, 'human', stele!.x, stele!.y);
  for (let t = 0; t < 4; t++) {
    state.tick++;
    processRecordedMedia(state, env(0, 0.2));
  }
  assert(heir.knownMemories.recipe?.packet === recipe, '前の文明紀の石碑から作り方を読み解けていません');
  assert(state.infoStats.ancientReads > 0, '記憶残響の読み取りが数えられていません');
  console.log('[OK] 記録媒体：砂絵は濃霧の6時間で消え、浜のアシ紙は満潮で滲み、内陸の木札は残り、石碑は文明紀を越えて読まれる');
}

function verifyTranslation(): void {
  const state = createInitialWorldState(3);
  const p = newPacket(state, 'threat', 1, 0.5, 0.7, 'salt_eel', 1);
  const profile = createTranslationProfile();
  assert(translateForObserver(p, 'finger_sign', 1, profile).stage === 'glyph', '未習熟でアイコン表示になりません');
  profile.skill.finger_sign = 0.5;
  const frag = translateForObserver(p, 'finger_sign', 1, profile);
  assert(frag.stage === 'fragment' && frag.text.includes('…'), '中程度の習熟で断片表示になりません');
  profile.skill.finger_sign = 0.9;
  const full = translateForObserver(p, 'finger_sign', 1, profile);
  assert(full.stage === 'full' && full.text.includes('塩食いウツボ'), '習熟して完全翻訳になりません');
  assert(translateForObserver(p, 'resonance', 1, createTranslationProfile(), true).stage === 'glyph', '字幕だけで翻訳が進みすぎています');
  console.log(`[OK] 翻訳パイプライン：アイコン「${translateForObserver(p, 'voice', 1, createTranslationProfile()).text}」→ 断片「${frag.text}」→ 完全「${full.text}」`);
}

/** 作り方が広がったとみなす、知っている人間の割合（規模の統一 2026-12-10 後の実測で 0.49 前後のため 0.3） */
const RECIPE_SPREAD = 0.3;

/**
 * 作り方が職人から人々へ広がる場面（強制した状態。実走の事例ではない）。人間は懐胎0.75年を経て生まれるので短い実行にはいない。
 * 強制：人間12人を置き（拍の前に位置を戻す。母語は同じ）、1人が実際に作って覚える（learnRecipeByPractice）。ほかの個体は取り除く。
 * 会話・尋ねる・記録は本物の拍の処理を通す
 */
function verifyRecipeSpread(): void {
  const together = recipeSpread(2);
  assert(together.share >= RECIPE_SPREAD, `作り方が職人から人々へ広がっていません: ${together.share}（${together.beats}拍）`);
  // 対照：互いに声の届かない 1km 間隔に置けば、同じ拍数では広がらない
  const apart = recipeSpread(1000, together.beats);
  assert(apart.share < RECIPE_SPREAD, `離して置いても作り方が広がりました（場面が会話を確かめていない）: ${apart.share}`);
  console.log(`[OK] 作り方の広がり（置いた12人の場面）：1人から${together.beats}拍で知る人の割合 ${Math.round(together.share * 100)}%（1km 間隔の対照は ${Math.round(apart.share * 100)}%）`);
}

/** 12人を gapM 間隔の格子に固定し、知る人の割合が RECIPE_SPREAD に達するか limit 拍まで進める */
function recipeSpread(gapM: number, limit = 600): { share: number; beats: number } {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), HEADLESS_SEED);
  const state = engine.getState();
  const rng = new SeededRandom(HEADLESS_SEED);
  const p = nearestInLevels(0.5, 0.45, 0.44, 0.46);
  const people = Array.from({ length: 12 }, (_, i) => {
    const a = makeAgent(state, rng, 'human', p.x + (i % 4) * M(gapM), p.y + Math.floor(i / 4) * M(gapM));
    a.age = a.maxAge * 0.4;
    a.tongue = 2;
    a.satiety = 90;
    a.energy = 90;
    return a;
  });
  state.agents = [...people];
  learnRecipeByPractice(state, people[0]);
  const spots = people.map((a) => [a.x, a.y] as const);
  const known = (): number => people.filter((a) => (a.knownMemories.recipe?.fidelity ?? 0) >= 0.5).length / people.length;
  let best = known();
  assert(best < RECIPE_SPREAD, `場面の最初から作り方を知る人が多すぎます: ${best}`);
  let beats = 0;
  for (; beats < limit && best < RECIPE_SPREAD; beats++) {
    people.forEach((a, i) => {
      a.x = spots[i][0];
      a.y = spots[i][1];
      a.satiety = 90;
    });
    stepBeat(engine);
    const st = engine.getState();
    st.agents = st.agents.filter((a) => people.includes(a)) as typeof st.agents;
    st.agentGrid = null;
    st.threats = [];
    best = Math.max(best, known());
  }
  return { share: best, beats };
}

/** 通しの実行（会話で情報が広がり、記録が書かれ、読まれる）。人間の出生と、人間の間の作り方の広がりは要件にしない */
const HEADLESS_SEED = 1001;
function verifyHeadlessRun(): void {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), HEADLESS_SEED);
  const usedSeed = HEADLESS_SEED;
  let maxKnowRecipe = 0;
  for (let t = 0; t < 6000; t++) {
    stepBeat(engine);
    if (t % 250 === 0) {
      const humans = engine.getState().agents.filter((a) => a.species === 'human');
      if (humans.length > 10) {
        maxKnowRecipe = Math.max(maxKnowRecipe, humans.filter((a) => (a.knownMemories.recipe?.fidelity ?? 0) >= 0.5).length / humans.length);
      }
    }
  }
  const st = engine.getState().infoStats;
  const written = Object.values(st.recordsWritten).reduce((x, y) => x + y, 0);
  for (const a of engine.getState().agents) {
    for (const m of Object.values(a.knownMemories)) {
      assert(!!m && Number.isFinite(m.fidelity) && m.fidelity >= 0 && m.fidelity <= 1, `記憶の正確さが範囲外です: #${a.id}`);
    }
  }
  assert(st.deliveries > 1000, `会話で情報がほとんど広がっていません: ${st.deliveries}`);
  assert(st.garbled > 0, '異種族の様式が翻訳しきれない場面がありません');
  assert(st.recordsWritten.REED_PAPER_OR_WOOD > 0 && st.recordsWritten.SHIOHAKU_CRYSTAL_OR_SALT_STATUE > 0, '記録が書かれていません');
  assert(st.recordsRead > 0, '記録が読まれていません');
  assert(st.warnings > 0, '脅威を見たその場の警告が起きていません');
  assert(st.gatheringTalks > 0, '人の集まる場所で会話が生まれていません');
  assert(st.corruptions > 0, '誤伝が起きていません');
  assert(st.displacedRecords > 0, '忘れる前に記録に残す場面がありません');
  console.log(
    `[OK] 通しの実行 (Seed=${usedSeed}, 6000Tick): 発話${st.utterances}回、記憶に届いた${st.deliveries}回、翻訳しきれず${st.garbled}回、` +
      `記録${written}件（砂絵${st.recordsWritten.SAND_MANDALA}・アシ紙/木札${st.recordsWritten.REED_PAPER_OR_WOOD}・結晶/塩像/石碑${st.recordsWritten.SHIOHAKU_CRYSTAL_OR_SALT_STATUE}）、` +
      `失われた記録${Object.values(st.recordsLost).reduce((x, y) => x + y, 0)}件、読まれた${st.recordsRead}回（うち前の文明紀${st.ancientReads}回）、作り方を知る人間の割合 最大${Math.round(maxKnowRecipe * 100)}%
` +
      `     状況起点：その場の警告${st.warnings}回・集まりでの会話${st.gatheringTalks}回・作り方を尋ねた${st.questions}回（教わった${st.answered}回）・誤伝${st.corruptions}回（空振り${st.misled}回）・忘れる前の記録${st.displacedRecords}件`
  );
}

/** 近くの相手を探す空間の区切りが、全員と比べたときと同じ相手を同じ順で返すこと／規模ごとの距離 */
function verifySpatialGridAndScale(): void {
  const rng = new SeededRandom(77);
  const pts = Array.from({ length: 1500 }, () => ({ x: rng.next(), y: rng.next() }));
  const grid = new SpatialGrid<{ x: number; y: number }>(0.1);
  grid.rebuild(pts);
  for (let q = 0; q < 300; q++) {
    const x = rng.next();
    const y = rng.next();
    const r = rng.range(0.001, 0.3);
    const brute = pts.filter((p) => Math.hypot(p.x - x, p.y - y) <= r);
    const fast = grid.within(x, y, r);
    assert(
      brute.length === fast.length && brute.every((p, i) => p === fast[i]),
      `空間の区切りが全員比較と違う相手を返しました (q=${q}, r=${r.toFixed(3)})`
    );
  }
  // 距離は現実のメートル（音声 15m）をワールドの広さで割った値
  assert(Math.abs(channelBaseRange(WORLD_SCALE, 'voice') * WORLD_SCALE.sizeM - 15) < 1e-9, '音声が 15m 届きません');
}

export function runInformationVerification(): void {
  verifySpatialGridAndScale();
  verifyConversation();
  verifyMedia();
  verifyTranslation();
  verifyRecipeSpread();
  verifyHeadlessRun();
}
