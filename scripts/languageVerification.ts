/**
 * 三言語の場面検証（docs/necessities-commerce-spec-2026-12-11.md 5章）
 *
 * - 母語：海・山の民の母の子は隣の寄り言語、山寄りと海寄りの親の子は独自言語、母の言葉を重く受け継ぎ独自へ自動で収束しない、
 *   生まれた場所の言葉と血統で寄ることがある
 * - 理解：同じ母語だけが完全、隣り合う言語は約0.49、離れるほど低い。学習は素の理解を上回って引き上げ、使わなければ衰える
 * - 会話：母語の違う話し手の言葉は理解で減り、関係の記憶も弱く残る。通じない時は両方の言葉がわかる人が取り持ち、重なると通訳になる
 * - 交渉：言葉が通じなければ売り買いが成らないことがあり、仲介者がいれば成る
 * - 記録：書いた言語を持ち、読み手の理解で減る。実用水準でわかる書き手は自分の母語へ訳して書き残す
 * - 同じ場面は同じ結果になる（決定性）
 */

import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { motherTongue, understanding, type LangId } from '../src/models/LanguageTypes';
import { hearLanguage, learnedLanguages, processLanguages, tradeUnderstood } from '../src/engine/Languages';
import { newPacket, remember, utter } from '../src/engine/InformationPropagation';
import { inscribe, processRecordedMedia } from '../src/engine/RecordedMedia';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import type { EnvClocks, Species } from '../src/models/types';
import { runBeats, stepBeat } from './timescale/clock';
import { newDwelling } from '../src/engine/Exposure';
import { moveIn } from '../src/engine/Family';
import { addFood } from '../src/models/EcosystemGrid';
import { PRESERVED_FOOD_ITEMS } from '../src/data/foodItems';
import { nearestInLevels } from '../src/models/Geography';
import { FERTILE_START_RATIO, HUMAN_GESTATION_TICKS } from '../src/data/worldConstants';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

const CLEAR: EnvClocks = { day: 1, gameHour: 0, physicalTide: 0.2, physicalMist: 0, rhythmProgress: 0, tideLevel: 0.2, moonPhase: 0, sunAltitude: 60, mistLevel: 0, windLevel: 0 };

function person(state: SimulationWorldState, rng: SeededRandom, tongue: LangId, x: number, y: number, species: Species = 'human'): WorldAgent {
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  a.x = x;
  a.y = y;
  a.noise = 0;
  a.tongue = tongue;
  a.w = [0, 0.5, 0, 0];
  a.age = a.maxAge * 0.5;
  state.agents.push(a);
  return a;
}

function birthRules(): string {
  const hum = (tongue: LangId, sex: 'male' | 'female') => ({ species: 'human' as const, tongue, sex });
  const ridgeMother = motherTongue(0, 0, { species: 'highlander', tongue: 0, sex: 'female' }, { species: 'abyssal', tongue: 4, sex: 'male' });
  const seaMother = motherTongue(0, 0, { species: 'abyssal', tongue: 4, sex: 'female' }, { species: 'highlander', tongue: 0, sex: 'male' });
  assert(ridgeMother === 1 && seaMother === 3, `海・山の民の母の子が隣の寄り言語になりません（山の母 ${ridgeMother}・海の母 ${seaMother}）`);
  const creole = motherTongue(0, 0, hum(1, 'female'), hum(3, 'male'));
  assert(creole === 2, '山寄りと海寄りの親の子が独自言語になりません');
  const keep = motherTongue(0, 0, hum(1, 'female'), hum(2, 'male'));
  assert(keep === 1, '山寄りの母の子が独自言語へ寄ってしまいます（自動で収束しない）');
  const placed = motherTongue(-0.8, -1, hum(2, 'female'), hum(2, 'male'));
  assert(placed === 1, '山の言葉が話される場所に生まれ山の血の濃い子が、寄り言語を母語にしません');
  return `山の民の母→山寄り・海の民の母→海寄り・山寄り×海寄り→独自・山寄りの母×独自の父→山寄り・独自の両親でも山の言葉の場所と血統→山寄り`;
}

function scenario(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  state.agents = [];
  const rng = new SeededRandom(seed);
  const ls = state.languages;
  // 理解の素の値
  const a = person(state, rng, 2, 0.5, 0.45);
  assert(understanding(a, 2) === 1 && Math.abs(understanding(a, 1) - 0.49) < 1e-9 && understanding(a, 0) < 0.49 && understanding(a, 4) < 0.49, '素の理解が言語の隔たりに合いません');
  const ridgeLean = person(state, rng, 1, 0.9, 0.9);
  assert(understanding(ridgeLean, 0) > understanding(a, 0) && understanding(ridgeLean, 3) < 0.49, '山寄り母語者が山の民の言葉を独自母語者より理解しません／反対側の寄り言語を理解しすぎます');

  // 学習：聞き続ければ素の理解を上回り、知性と w2 で速まる。使わなければ衰える
  const quick = person(state, rng, 2, 0.1, 0.1);
  const slow = person(state, rng, 2, 0.1, 0.2);
  quick.innateIntellect = quick.intellect = 0.9;
  quick.w = [0, 0.5, 0, 0];
  slow.innateIntellect = slow.intellect = 0.05;
  slow.w = [0, -0.5, 0, 0];
  let hearsQuick = 0;
  while (learnedLanguages(quick) < 1 && hearsQuick < 5000) {
    hearLanguage(state, quick, 1);
    hearsQuick++;
  }
  for (let k = 0; k < hearsQuick; k++) hearLanguage(state, slow, 1);
  assert(learnedLanguages(quick) === 1 && understanding(quick, 1) >= 0.8, '聞き続けても学習で実用水準に達しません');
  assert(understanding(slow, 1) < understanding(quick, 1), '知性と w2 が学びの速さに効いていません');
  const learned = understanding(quick, 1);
  // 30生活日使わない（衰えは本人の生活日の境目＝年齢で区切る）
  quick.age = Math.floor(quick.age / FOOD_DAY_TICKS) * FOOD_DAY_TICKS;
  for (let d = 0; d < 30; d++) {
    quick.age += FOOD_DAY_TICKS;
    state.tick += FOOD_DAY_TICKS;
    state.tick -= state.tick % FOOD_DAY_TICKS;
    state.tick += 11;
    processLanguages(state);
  }
  assert(understanding(quick, 1) < learned && understanding(quick, 1) >= 0.49, '使わない言葉が衰えません（素の理解は下回らない）');

  // 会話：同じ母語は届き、母語の違う相手には理解で減る。関係の記憶も弱く残る
  const speaker = person(state, rng, 1, 0.3, 0.45);
  const same = person(state, rng, 1, 0.3 + 0.0012, 0.45);
  const far = person(state, rng, 3, 0.3, 0.45 + 0.0012);
  const p = newPacket(state, 'vein', 1, 0.5, 0.5, '潮珀鉱脈', speaker.id);
  const heard = utter(state, CLEAR, speaker, p, 1, 'voice');
  assert(heard.includes(same) && !heard.includes(far), '同じ母語は届き、隔たった母語には届かない、になっていません');
  assert(ls.talkLost >= 1, '言葉の隔たりで取れなかった会話が数えられていません');
  // 両方の言葉がわかる人がそばにいれば取り持つ。5回で通訳になる
  const bridge = person(state, rng, 2, 0.3 - 0.0012, 0.45);
  bridge.langSkill[1] = 1;
  bridge.langSkill[3] = 1;
  for (let k = 0; k < 5; k++) {
    far.knownMemories = {};
    const q = newPacket(state, 'vein', 1, 0.5, 0.5 + k * 0.01, '潮珀鉱脈', speaker.id);
    utter(state, CLEAR, speaker, q, 1, 'voice');
  }
  assert(ls.mediatedTalk >= 5 && bridge.interpreter && ls.interpreters === 1, '仲介が重なっても通訳になりません');
  assert(far.knownMemories.vein !== undefined, '仲介で情報が伝わりません');
  const cFar = far.contacts.find((c) => c.fromId === speaker.id);
  const cSame = same.contacts.find((c) => c.fromId === speaker.id)!;
  assert(!!cSame && (!cFar || cFar.strength < cSame.strength), '言葉の通じにくい相手の記憶が弱く残りません');

  // 交渉：隔たった言葉の売り買いは通じないことがあり、仲介者がいれば成る
  const buyer = person(state, rng, 3, 0.7, 0.45);
  const seller = person(state, rng, 1, 0.7 + 0.0012, 0.45);
  let ok = 0;
  let fail = 0;
  for (let k = 0; k < 40; k++) {
    state.tick++;
    if (tradeUnderstood(state, buyer, seller)) ok++;
    else fail++;
  }
  assert(fail > 0 && ok > 0, `隔たった言葉の交渉が身ぶりで半ば通じ半ば通じない、になっていません（通じた ${ok}・通じず ${fail}）`);
  const broker = person(state, rng, 2, 0.7, 0.45 + 0.0012);
  broker.langSkill[1] = 1;
  broker.langSkill[3] = 1;
  buyer.langSkill.fill(0);
  seller.langSkill.fill(0);
  const before = ls.mediatedTrade;
  let allOk = true;
  for (let k = 0; k < 20; k++) {
    state.tick++;
    buyer.langSkill.fill(0);
    seller.langSkill.fill(0);
    if (!tradeUnderstood(state, buyer, seller)) allOk = false;
  }
  assert(allOk && ls.mediatedTrade > before, '仲介者がいても交渉が成りません');

  // 記録：書いた言語を持ち、読み手の理解で減る。実用水準でわかる w2 の高い人は母語へ訳す
  const author = person(state, rng, 1, 0.2, 0.4);
  const rp = newPacket(state, 'recipe', 0, 0.3, 0.6, '道具・亜鉛手袋', author.id);
  remember(state, author, rp, 1, 'witness');
  const rec = inscribe(state, author, 'REED_PAPER_OR_WOOD', '木札', 0.2, 0.4, rp, 0.6);
  assert(rec.lang === 1, '記録が書き手の言語を持ちません');
  const foreigner = person(state, rng, 3, 0.2, 0.4);
  const translator = person(state, rng, 2, 0.2, 0.4);
  translator.w = [0, 0.9, 0, 0];
  translator.langSkill[1] = 1;
  for (let k = 0; k < 8; k++) {
    state.tick++;
    processRecordedMedia(state, CLEAR);
  }
  assert(foreigner.knownMemories.recipe === undefined && ls.recordForeignLost > 0, '隔たった言葉の記録が読めてしまいます');
  assert(translator.knownMemories.recipe !== undefined && ls.translatedRecords === 1, '実用水準でわかる人が記録を訳しません');
  const tr = state.infoRecords.find((r) => r.translatedFrom === 1)!;
  assert(!!tr && tr.lang === 2, '訳した記録が訳し手の母語で書かれていません');
  return {
    text: `学習 ${hearsQuick}回聞いて実用水準（知性の低い人は ${understanding(slow, 1).toFixed(2)}）、30日使わず ${learned.toFixed(2)}→${understanding(quick, 1).toFixed(2)}、会話の仲介 ${ls.mediatedTalk}・通訳 ${ls.interpreters}、交渉 通じた ${ok}・通じず ${fail}・仲介 ${ls.mediatedTrade - before}、翻訳記録 ${ls.translatedRecords}`,
    key: `${hearsQuick}|${understanding(quick, 1).toFixed(9)}|${ok}|${fail}|${ls.mediatedTalk}|${ls.translatedRecords}|${cSame.strength.toFixed(9)}`,
  };
}

/**
 * 出生した子が親の言葉を母語に受け継ぐ場面（強制した状態。実走の事例ではない）。
 * 強制：人間の両親（同じ母語）・伴侶・二人の拠点・蓄えと塩貨・満期の5拍手前の胎、育った後に子の年齢を大人の線へ。
 * 出産（processReproduction）・言葉の学び（processLanguages）・母語の定着（processUpbringing）は本物の処理を通す。両親と子以外は取り除く
 */
function inheritScene(tongue: LangId): string {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 4242);
  const state = engine.getState();
  const rng = new SeededRandom(17);
  const p = nearestInLevels(0.5, 0.45, 0.44, 0.46);
  state.agents = [];
  const mother = person(state, rng, tongue, p.x, p.y);
  const father = person(state, rng, tongue, p.x, p.y);
  mother.sex = 'female';
  father.sex = 'male';
  mother.partnerId = father.id;
  father.partnerId = mother.id;
  const home = newDwelling(state, mother, p.x, p.y);
  for (const a of [mother, father]) {
    moveIn(a, home);
    a.age = a.maxAge * 0.3;
    a.energy = 90;
    a.satiety = 90;
    a.wealth = 50;
    addFood(a.larder, PRESERVED_FOOD_ITEMS[0].id, 20);
  }
  mother.gestationTimer = HUMAN_GESTATION_TICKS - 5;
  let child: WorldAgent | undefined;
  const beat = (): void => {
    stepBeat(engine);
    const st = engine.getState();
    child ??= st.agents.find((a) => a.motherId === mother.id);
    st.agents = st.agents.filter((a) => a === mother || a === father || a === child) as typeof st.agents;
    st.agentGrid = null;
    st.threats = [];
  };
  for (let i = 0; i < 30 && !child; i++) beat();
  assert(!!child, `母語${tongue}の両親の子が生まれません（出産の処理が通らない）`);
  const c = child!;
  assert(c.tongueSettled === false, '生まれた直後の子の母語がもう定着しています');
  for (let i = 0; i < 2 * FOOD_DAY_TICKS && c.tongueSettled === false; i++) beat();
  const before = state.languages.births[tongue];
  if (c.tongueSettled === false) c.age = Math.ceil(c.maxAge * FERTILE_START_RATIO);
  beat();
  assert(state.agents.includes(c), `母語${tongue}の子が大人の線の前にいなくなりました`);
  assert(c.tongueSettled === true && c.tongue === tongue, `親の母語${tongue}が子の母語になりません（定着=${c.tongueSettled}・母語=${c.tongue}・習熟=${c.langSkill.map((v) => v.toFixed(2)).join(',')}）`);
  const counted = state.languages.births[tongue];
  assert(counted >= 1 && counted >= before, `母語別の出生に数えられません（${tongue}: ${counted}）`);
  return `母語${tongue}の両親の子→母語${c.tongue}`;
}

export function runLanguageVerification(): void {
  const inherited = [inheritScene(1), inheritScene(3)].join('・');
  const rules = birthRules();
  const a = scenario(6);
  const b = scenario(6);
  assert(a.key === b.key, '同じ場面で言葉の結果が食い違います（決定性）');
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 4242);
  runBeats(engine, 2400);
  const st = engine.getState();
  const tongues = new Set(st.agents.filter((x) => x.species === 'human').map((x) => x.tongue));
  const births = st.languages.births;
  // 寄り言語を母語にする人は、上の場面（inheritScene）で確かめる。この実行（出生は起きない長さ）は壊れないことと実測の表示
  console.log(
    `[OK] 三言語：${rules}。${a.text}。出生を置いた場面：${inherited}。自然の実行 2400tick で母語別の出生 山寄り${births[1]}・独自${births[2]}・海寄り${births[3]}（今いる母語 ${tongues.size}種）。決定性 OK`
  );
}
