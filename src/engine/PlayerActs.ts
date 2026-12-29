/**
 * 介入者の行い（コア設計 A「介入者」。手動モードの人へ、プレイヤーが頼む）
 *
 * 行いは、ほかの人と同じ既存の仕組みの入口を呼ぶだけ。ほかの人の W・記憶・身体や、世界の集計はここでは書き換えない：
 *   語る       → InformationPropagation.utter（届く距離・霧・風・言葉の理解・話し手への信頼・接触の記憶・推量は、受け手の側の既存の規則のまま）
 *   書き残す   → RecordedMedia.writeWhatIKnow（その場の記録になり、来て読んだ人だけに伝わる）
 *   掘る       → HumanBehavior.mineVein（人間の採掘と同じ計算。鉱脈が減り、穴・洞窟・粗い場に跡が残る）
 *   食べ物を置く → space/FoodStores.depositHere（その場にいて気づいた人だけが、腹の減った時に食べる）
 *   建てる     → Exposure.buildDwellingAt（いまいる場所に、手の届く帯の材で）
 *   手渡す     → 民の親から子への手渡し（ParentHandOff・ChildVoiceHandOff）と同じ移転：見えていて AT_VENUE_M の内にいる相手へ、
 *                本人の手元から減った分だけ相手の手元が増える。身に着けた手袋は渡さず、手元の細工物だけ。記録は両者の handOffs
 *   助けを呼ぶ → MissionSystem.callForHelp（民の助けを求める声。本人の困りごと（課題・脅威に襲われたこと）1つに1度だけで、課題では民と同じ長さを待ち、襲われた時は待たない。塩貨を分けるか・駆けつけるかは、聞き取った人の状態と推量で決まる）
 *   採る       → SelfProvision.provisionHere（民の自給の一巡りを、いまいる場所で始める。拍ごとの採れる量・枯渇・引き上げる条件は民と同じ）
 *   売り込む   → Trade.offerHeldRaw（民が集まり場で潮珀を売り込むのと同じ計算。売れるのは住まいへ持ち帰った潮珀だけで、相手は、その原料を
 *                仕事で使っているのが見えている人だけ）
 *   戦う       → ThreatReaction（次の拍に、戦う民と同じ応じ方をする。打つ強さも、脅威から受ける傷も民と同じ）
 *
 * いつ：頼まれた行いは待ち行列に入り、次の Tick の初めに、その時の位置で行う（拍まで待つと、相手が歩いて離れてしまう）。
 *       ほかの人の行いが拍ごとに1回なのに合わせて、1拍に1つまで。語る間隔は、ほかの人のふだんの会話と同じ SPEAK_INTERVAL。
 * 乱数：世界のシード乱数は使わない（投入と同じく、拍と本人から作る別の乱数列）。
 * 跡（PlayerAct の reached・chronicle など）は外から読むだけの観測で、判断には戻さない。
 * 行いを一度も頼んでいない世界は、状態にキーを持たない（世界の指紋を変えない）。
 * 新しい距離・確率・効果の値は置いていない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks } from '../models/types';
import type { EventMemory, KnownMemory } from '../models/InformationTypes';
import { GIVE_LABELS, PLAYER_ACT_LABELS, type GiveGoods, type PlayerAct, type PlayerOrder, type TellTopic } from '../models/PlayerTypes';
import { digTideLimit, mineVein } from '../models/HumanBehavior';
import { SeededRandom } from '../utils/prng';
import { infoDistance } from '../data/informationChannels';
import { appendWorldLog, computeEnvClocks } from '../models/WorldState';
import { SPEAK_INTERVAL, UNDERSTAND_FIDELITY, confirmVeinRumor, recalledVeinTarget, transmissionRange, usableMemory, utter } from './InformationPropagation';
import { channelFor } from './InformationSituations';
import { eventToShare, noteToldEvent } from './Renown';
import { canWrite, memoryWorthRecording, writeWhatIKnow } from './RecordedMedia';
import { DWELLING_BUILD_MIN_ENERGY, buildDwellingAt } from './Exposure';
import { depositHere } from './space/FoodStores';
import { provisionHere } from './SelfProvision';
import { restsFromDigging } from './space/CaveOmens';
import { RESCUE_TICKS } from './space/CaveIns';
import { personalDailyFoodNeed } from './PopulationCarryingCapacity';
import { foodHeld, offerHeldRaw, sellable } from './Trade';
import { startRound } from './WorkRounds';
import { veinsInSight } from './VeinSight';
import { perceivesPerson } from './InterpreterSense';
import { manualAgent } from './PlayerCharacters';
import { TROUBLE_LABELS, callForHelp, helpWait, type Trouble } from './MissionSystem';
import { coinKeepOf, glovesShortOf, recordHandOff } from './ParentHandOff';
import { dispose } from './WorkRounds';
import { isAt } from './Venues';
import { isSocialBeing } from '../models/SpeciesSociety';
import { langOf } from '../models/WorldAgent';
import { clarityBetween, speakableLangs, understanding, voiceLang, type LangId } from '../models/LanguageTypes';
import { FOOD_ITEMS } from '../data/foodItems';
import { addFood } from '../models/EcosystemGrid';
import { THREAT_DEFINITIONS, type ThreatKind } from '../data/threats';

/** 人間が鉱脈に着いたとみなす近さ（HumanBehavior の採掘と同じ） */
const AT_VEIN = 0.04;

/* ─────────────── 頼む ─────────────── */

/** 手動の人へ行いを頼む（次の Tick に行う。1拍に1つまで）。手動の人がいなければ false */
export function orderAct(state: SimulationWorldState, order: PlayerOrder): boolean {
  if (!manualAgent(state)) return false;
  (state.players.orders ??= []).push({ ...order });
  return true;
}

/** 本人がいま語れる、その話題の記憶（古びておらず、意味の取れるもの） */
export function tellable(state: SimulationWorldState, a: WorldAgent, topic: TellTopic): KnownMemory | null {
  if (topic === 'event') return eventToShare(state, a);
  const m = a.knownMemories[topic];
  return usableMemory(state, m, UNDERSTAND_FIDELITY) ? m : null;
}

/** 話す言葉を選ぶ。選べるのは、母語と、話せる線（LanguageTypes.speaksLearned）に達した言葉だけ。選べなければ false */
export function choosePlayerLang(a: WorldAgent, lang: LangId): boolean {
  if (!a.player || !speakableLangs(a).includes(lang)) return false;
  if (lang === langOf(a)) delete a.playerLang;
  else a.playerLang = lang;
  return true;
}

/** いちばん近い人と、言葉の通じ方（mine：本人が相手の言葉をわかる割合、theirs：いま話す言葉で、本人の話が相手に通じる割合） */
export interface Nearest {
  id: number;
  meters: number;
  mine: number;
  theirs: number;
  /** いま声に出す言葉（画面で選んだ言葉か、母語） */
  lang: LangId;
}

/** 助けを求める困りごと：課題と脅威に襲われたことのうち、まだ求めていないもの、その中では先に呼べるもの（同じなら襲われたこと） */
function troubleToAsk(state: SimulationWorldState, a: WorldAgent): Trouble | null {
  const ts = [a.attacked, a.mission].filter((t): t is Trouble => !!t);
  return ts.length === 0 ? null : ts.reduce((p, q) => (!!q.askedHelp !== !!p.askedHelp ? (p.askedHelp ? q : p) : helpWait(state, q) < helpWait(state, p) ? q : p));
}

/** 画面の表示用：いま抱えている困りごとと、もう助けを求めたか、あと何拍で呼べるか（民と同じ） */
export function troubleOf(state: SimulationWorldState, a: WorldAgent): { label: string; asked: boolean; wait: number } | null {
  const t = troubleToAsk(state, a);
  return t && { label: TROUBLE_LABELS[t.kind], asked: !!t.askedHelp, wait: helpWait(state, t) };
}

/** 画面の表示用：いま声の届く所にいる人の数と、本人が姿を捉えているいちばん近い人（読むだけ。聞き取れるかは言葉・霧・濁りで決まる） */
export function aroundPlayer(state: SimulationWorldState, a: WorldAgent): { hearers: number; nearest: Nearest | null } {
  const range = transmissionRange(state, channelFor(a), a, computeEnvClocks(state));
  let hearers = 0;
  let near: WorldAgent | null = null;
  let best = infoDistance(state.scale, 'deedSee');
  for (const o of state.agents) {
    if (o === a) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d <= range) hearers++;
    if (d <= best && perceivesPerson(state, a, o)) {
      best = d;
      near = o;
    }
  }
  if (!near) return { hearers, nearest: null };
  return { hearers, nearest: { id: near.id, meters: best * state.scale.sizeM, mine: understanding(a, langOf(near)), theirs: clarityBetween(a, near), lang: voiceLang(a).lang } };
}

/* ─────────────── 行う ─────────────── */

const remembers = (a: WorldAgent, rootId: number): boolean =>
  a.eventMemories.some((m) => m.packet.rootId === rootId) || Object.values(a.knownMemories).some((m) => m?.packet.rootId === rootId);

/** 話の跡を追い始める：いま既に知っている人は、後で知った人に数えない */
function traceTalk(state: SimulationWorldState, a: WorldAgent, act: PlayerAct, m: Pick<KnownMemory, 'packet'>): void {
  act.topic = m.packet.topic as TellTopic;
  act.rootId = m.packet.rootId;
  act.about = (m.packet.about ?? []).map((s) => ({ ...s }));
  act.knewBefore = state.agents.filter((o) => o !== a && remembers(o, m.packet.rootId)).map((o) => o.id);
}

function tell(state: SimulationWorldState, env: EnvClocks, a: WorldAgent, topic: TellTopic, act: PlayerAct): void {
  const m = tellable(state, a, topic);
  if (!m) {
    act.note = '語れる記憶がない（見聞きしていないか、もう古びた）';
    return;
  }
  traceTalk(state, a, act, m);
  const lost = state.infoStats.garbled;
  act.direct = utter(state, env, a, m.packet, m.fidelity, channelFor(a)).map((o) => o.id);
  if (topic === 'event') noteToldEvent(state, m as EventMemory);
  act.ok = act.direct.length > 0;
  act.note = act.ok ? `「${m.packet.detail}」を${act.direct.length}人が聞き取った` : state.infoStats.garbled > lost ? '声は届いたが、言葉が通じなかった' : '声の届く所に、聞く人がいなかった';
}

function write(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (!canWrite(a)) {
    act.note = 'この方針の人は文字に残さない（言葉の偏差 w2 が低い）';
    return;
  }
  if (!memoryWorthRecording(state, a)) {
    act.note = '書き残せるほど確かな記憶がない';
    return;
  }
  if (!writeWhatIKnow(state, a)) {
    act.note = '近くに同じことを記した記録がある';
    return;
  }
  // 数の上限であふれると、書いたばかりの記録がすぐ埋もれることもある
  const r = state.infoRecords[state.infoRecords.length - 1];
  if (r && r.authorId === a.id && r.createdTick === state.tick) {
    traceTalk(state, a, act, r);
    act.note = `「${r.packet.detail}」を${r.material}に残した`;
  } else act.note = '書いたが、すぐに埋もれた';
  act.ok = true;
}

function dig(state: SimulationWorldState, env: EnvClocks, a: WorldAgent, act: PlayerAct): void {
  if (env.tideLevel >= digTideLimit(a)) act.note = '潮が高くて掘れない';
  else if (a.spatial.trapped) act.note = '閉じ込められていて掘れない';
  else if (restsFromDigging(state, a)) act.note = '崩れの前触れに気づいて、掘るのを控えている';
  else {
    const node = veinsInSight(state, a).find((n) => Math.hypot(n.x - a.x, n.y - a.y) < AT_VEIN);
    if (!node) {
      act.note = '近くに鉱脈がない';
      return;
    }
    if (recalledVeinTarget(state, a)?.node === node) confirmVeinRumor(state, a);
    startRound(state, a, 'miner', 'dig', 'rawShiohaku');
    const rng = new SeededRandom((state.worldSeed * 7919 + state.tick * 31 + a.id * 101) >>> 0);
    const got = mineVein(state, a, node, node.value, rng);
    act.qty = got;
    act.x = node.x;
    act.y = node.y;
    act.ok = got > 0;
    act.note = act.ok ? `潮珀を ${got.toFixed(2)} 掘った（鉱脈の残り ${Math.max(0, node.value).toFixed(1)}）` : '荷が重くて、これ以上は背負えない';
  }
}

function store(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  // 1回に置くのは本人の1日分まで
  const put = depositHere(state, a, Math.min(foodHeld(a), personalDailyFoodNeed(a)));
  if (!put) {
    act.note = '置ける食べ物を持っていない';
    return;
  }
  act.ok = true;
  act.qty = put.put;
  act.storeId = put.store.id;
  act.takesBefore = put.store.takes;
  act.taken = 0;
  act.note = `食べ物を ${put.put.toFixed(2)} 置いた`;
}

function build(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (a.energy < DWELLING_BUILD_MIN_ENERGY) {
    act.note = '体力が足りず建てられない';
    return;
  }
  if (!buildDwellingAt(state, a, a.x, a.y)) {
    act.note = '手の届く所に、住まいの材が足りない';
    return;
  }
  a.homeX = a.x;
  a.homeY = a.y;
  act.ok = true;
  act.note = 'ここに住まいを建てた';
}

/** 手渡せる相手：本人に見えていて、手の届く場（AT_VENUE_M）にいる、いちばん近い人 */
function receiverOf(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  let best: WorldAgent | null = null;
  let bd = Infinity;
  for (const o of state.agents) {
    if (o === a || !isSocialBeing(o) || !isAt(state, o, a)) continue;
    const d = Math.hypot(o.x - a.x, o.y - a.y);
    if (d < bd && perceivesPerson(state, a, o)) {
      bd = d;
      best = o;
    }
  }
  return best;
}

function give(state: SimulationWorldState, a: WorldAgent, goods: GiveGoods, amount: number | undefined, act: PlayerAct): void {
  act.goods = goods;
  const o = receiverOf(state, a);
  if (!o) {
    act.note = '手の届く所に、渡せる人がいない';
    return;
  }
  const asked = amount !== undefined && Number.isFinite(amount) ? Math.max(0, amount) : undefined;
  let given = 0;
  if (goods === 'food') {
    let left = Math.min(foodHeld(a), asked ?? personalDailyFoodNeed(a));
    // 置く時（FoodStores.depositHere）と同じく、長く持つ物から渡す
    for (let i = FOOD_ITEMS.length - 1; i >= 0 && left > 1e-9; i--) {
      const id = FOOD_ITEMS[i].id;
      const take = Math.min(a.larder.food[id], left);
      if (take <= 0) continue;
      a.larder.food[id] -= take;
      addFood(o.larder, id, take);
      left -= take;
      given += take;
    }
    dispose(state, a, 'food', given, 'given');
    if (given <= 1e-9) act.note = '渡せる食べ物を持っていない';
  } else if (goods === 'coin') {
    given = Math.min(a.wealth, asked ?? Math.max(0, a.wealth - coinKeepOf(state, a)));
    if (given <= 1e-9) act.note = a.wealth > 0 ? '渡せる余りの塩貨がない' : '塩貨を持っていない';
    else {
      // 贈る側の支出・受ける側の稼ぎには数えない（ChildVoiceHandOff と同じ）
      a.wealth -= given;
      a.dayExemptLoss += given;
      o.wealth += given;
      o.dayExemptLoss -= given;
    }
  } else if (a.larder.wares < 1) act.note = '手元に余りの手袋がない（身に着けた手袋は渡さない）';
  else if (!glovesShortOf(o)) act.note = `#${o.id} はもう手袋を持っている`;
  else {
    a.larder.wares -= 1;
    dispose(state, a, 'wares', 1, 'given');
    o.hasGloves = true;
    given = 1;
  }
  if (given <= 1e-9) return;
  recordHandOff(state, a, o, goods, given);
  act.ok = true;
  act.qty = given;
  act.direct = [o.id];
  act.note = `#${o.id} に${GIVE_LABELS[goods]}を ${goods === 'gloves' ? '1つ' : given.toFixed(2)} 渡した`;
}

function help(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  // 民と同じく、本人の抱えている困りごとについて、1度だけ（課題は行き詰まって STUCK_TICKS たってから、襲われた時はすぐ。helpWait）
  const m = troubleToAsk(state, a);
  if (!m) {
    act.note = '助けを求める困りごとを抱えていない';
    return;
  }
  if (m.askedHelp) {
    act.note = `「${TROUBLE_LABELS[m.kind]}」では、もう助けを求めた（1つの困りごとに1度だけ）`;
    return;
  }
  const wait = helpWait(state, m);
  if (wait > 0) {
    act.note = `「${TROUBLE_LABELS[m.kind]}」で助けを求められるのは、あと${wait}拍たってから`;
    return;
  }
  const { heard, answered, went } = callForHelp(state, a, m);
  act.trouble = m.kind;
  act.direct = heard.map((o) => o.id);
  act.went = went.map((o) => o.id);
  act.arrived = [];
  act.ok = heard.length > 0;
  const coin = answered ? `、#${answered.helper.id} が塩貨を ${answered.amount.toFixed(2)} 分けた` : '';
  const rush = went.length > 0 ? `、${went.length}人がこちらへ向かった` : '';
  act.note = act.ok ? `「${TROUBLE_LABELS[m.kind]}」で助けを求め、${heard.length}人が聞き取り${coin}${rush}${coin || rush ? '' : '、応える人はいなかった'}` : '声を聞き取った人がいなかった';
}

/** 採る：自給の一巡りを、いまいる場所で始める。採るのは次の拍から（provisionStep）で、結果は observePlayerActs が書く */
function gather(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  const trip = provisionHere(state, a);
  if (typeof trip === 'string') {
    act.note = trip;
    return;
  }
  const running = state.players.acts?.find((x) => x.trip === trip);
  if (running) {
    act.note = 'もうここで採っている';
    return;
  }
  act.trip = trip;
  act.gotBefore = trip.got;
  act.qty = 0;
  act.note = 'ここで食べ物を採り始めた';
}

/** 売り込む：住まいへ持ち帰った潮珀を、そばにいて、それを仕事で使っているのが見えている人へ */
function sell(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (a.spatial.trapped) {
    act.note = '閉じ込められていて売り込めない';
    return;
  }
  if (sellable(a, 'rawShiohaku') < 0.5) {
    act.note = a.spatial.amber > 0 ? '掘った潮珀は、住まいへ持ち帰るまで売れない' : '売り込めるほどの潮珀を持っていない';
    return;
  }
  const deals: NonNullable<PlayerAct['deals']> = [];
  act.qty = offerHeldRaw(state, a, ['rawShiohaku'], (b, qty, coin, food) => deals.push({ toId: b.id, qty, coin, food }));
  act.deals = deals;
  act.direct = deals.map((d) => d.toId);
  act.ok = deals.length > 0;
  act.note = act.ok
    ? deals.map((d) => `#${d.toId} に潮珀を ${d.qty.toFixed(2)} 渡し、${d.coin > 0 ? `塩貨を ${d.coin.toFixed(2)}` : `食べ物を ${d.food.toFixed(2)}`} 受け取った`).join('、')
    : '売れなかった（潮珀を仕事で使う人がそばに見えないか、折り合わなかった）';
}

/** 採る一巡りの様子を記す。終わったら（民と同じ条件。provisionStep）結果をログに残す */
function settleGather(state: SimulationWorldState, act: PlayerAct): void {
  const trip = act.trip!;
  const a = state.agents.find((x) => x.id === act.agentId);
  act.qty = trip.got - (act.gotBefore ?? 0);
  act.ok = act.qty > 1e-6;
  const running = a?.provision === trip;
  act.note = running ? `ここで食べ物を採っている（${trip.worked}拍で ${act.qty.toFixed(2)}）` : act.ok ? `食べ物を ${act.qty.toFixed(2)} 採った（${trip.worked}拍）` : '何も採れなかった';
  if (running) return;
  delete act.trip;
  delete act.gotBefore;
  appendWorldLog(state, `🧭【介入】#${act.agentId}（${PLAYER_ACT_LABELS.gather}）：${act.note}。`, act.ok ? 'text-fuchsia-300' : 'text-slate-400');
}

/** 戦うと決める。応じるのは次の拍（ThreatReaction）で、結果は observePlayerActs が書く */
function fight(state: SimulationWorldState, a: WorldAgent, act: PlayerAct): void {
  if (a.workCapacity <= 0) {
    act.note = '閉じ込められていて戦えない';
    return;
  }
  act.energy = [a.energy, a.energy];
  act.note = '構えた（次の拍に、見えている脅威へ応じる）';
  state.players.fight = { agentId: a.id, actId: act.id };
}

/** 拍の終わり：戦った結果を記す */
function settleFight(state: SimulationWorldState): void {
  const f = state.players.fight;
  if (!f) return;
  delete state.players.fight;
  const act = state.players.acts?.find((x) => x.id === f.actId);
  const a = state.agents.find((x) => x.id === f.agentId);
  if (!act || !a) return;
  act.energy = [act.energy?.[0] ?? a.energy, a.energy];
  act.wounded = a.lastThreatHitTick >= act.tick;
  act.ok = !!f.struck;
  const body = `体力 ${act.energy[0].toFixed(0)}→${act.energy[1].toFixed(0)}${act.wounded ? '、傷を負った' : ''}`;
  act.note = f.struck
    ? `${THREAT_DEFINITIONS[f.struck.kind as ThreatKind].label}と戦い、${f.struck.harm.toFixed(2)} 削った（${body}）`
    : f.seenM !== undefined
      ? `見えている脅威に手が届かなかった（${Math.round(f.seenM)}m。${body}）`
      : '見えている脅威がいなかった';
  appendWorldLog(state, `🧭【介入】#${a.id}（${PLAYER_ACT_LABELS.fight}）：${act.note}。`, act.ok ? 'text-fuchsia-300' : 'text-slate-400');
}

/** Tick の初め：待っている行いを1つ行う。頼まれていなければ何もしない */
export function processPlayerActs(state: SimulationWorldState, env: EnvClocks): void {
  const orders = state.players.orders;
  if (!orders || orders.length === 0) return;
  const a = manualAgent(state);
  if (!a) {
    // 手動を解いたら、待っていた行いは取りやめる
    orders.length = 0;
    return;
  }
  const acts = (state.players.acts ??= []);
  const order = orders[0];
  // 1拍に1つまで（掘る量・体力の費えなどは、既存の仕組みが拍1つ分として決めている）
  if (acts.some((x) => x.agentId === a.id && x.tick === state.tick)) return;
  // 声を出す間隔は、ほかの人のふだんの会話と同じ
  if ((order.kind === 'tell' || order.kind === 'help') && acts.some((x) => (x.kind === 'tell' || x.kind === 'help') && x.agentId === a.id && state.tick - x.tick < SPEAK_INTERVAL)) return;
  orders.shift();
  const act: PlayerAct = { id: acts.length + 1, tick: state.tick, agentId: a.id, kind: order.kind, x: a.x, y: a.y, ok: false, note: '', direct: [], reached: [], chronicle: [] };
  switch (order.kind) {
    case 'tell':
      tell(state, env, a, order.topic, act);
      break;
    case 'write':
      write(state, a, act);
      break;
    case 'dig':
      dig(state, env, a, act);
      break;
    case 'store':
      store(state, a, act);
      break;
    case 'build':
      build(state, a, act);
      break;
    case 'give':
      give(state, a, order.goods, order.amount, act);
      break;
    case 'help':
      help(state, a, act);
      break;
    case 'fight':
      fight(state, a, act);
      break;
    case 'gather':
      gather(state, a, act);
      break;
    case 'sell':
      sell(state, a, act);
      break;
  }
  acts.push(act);
  appendWorldLog(state, `🧭【介入】#${a.id}（${PLAYER_ACT_LABELS[act.kind]}）：${act.note}。`, act.ok ? 'text-fuchsia-300' : 'text-slate-400');
}

/* ─────────────── 跡を読む（観測だけ） ─────────────── */

/**
 * 毎拍の終わり：行いの跡を外から数える。世界の判断には戻さない。
 * - reached：語った・書いた話を、その後に新しく覚えた人（直接聞いた人も、人づて・記録・別の目撃で知った人も含む）
 * - chronicle：その話が語っている人・物のうち、行いの後に年代記へ記されたもの
 * - qty（採る）：自給の一巡りで、頼んだ後に採れた量
 * - taken：置いた食べ物が、その場で取られた回数
 * - arrived：助けを求めた声に向かった人のうち、その後に声の場所へ着いた人
 * 前後の関係を示すだけで、「介入のせいで起きた」とは言い切らない（介入しなかった世界との比較は画面の「比較」と scripts/intervention）
 */
export function observePlayerActs(state: SimulationWorldState): void {
  settleFight(state);
  const acts = state.players.acts;
  if (!acts || acts.length === 0) return;
  for (const act of acts) {
    if (act.trip) settleGather(state, act);
    // 助けを求めた声の場所へ、向かっている長さの内に着いた人
    for (const id of state.tick - act.tick <= RESCUE_TICKS ? (act.went ?? []) : []) {
      if (act.arrived!.includes(id)) continue;
      const o = state.agents.find((x) => x.id === id);
      if (o && Math.hypot(o.x - act.x, o.y - act.y) <= infoDistance(state.scale, 'arrive')) act.arrived!.push(id);
    }
    if (act.rootId !== undefined) {
      const skip = new Set([...(act.knewBefore ?? []), ...act.reached, act.agentId]);
      for (const o of state.agents) if (!skip.has(o.id) && remembers(o, act.rootId)) act.reached.push(o.id);
      for (const e of state.chronicleEntries) {
        if (e.birthTick <= act.tick || act.chronicle.some((c) => c.entryId === e.entryId)) continue;
        if (act.about?.some((s) => s.kind === e.subjectKind && s.id === e.subjectId)) act.chronicle.push({ entryId: e.entryId, name: e.fullName, tick: e.birthTick });
      }
    }
    if (act.storeId !== undefined) {
      const s = state.space.stores.list.find((x) => x.id === act.storeId);
      if (s) act.taken = s.takes - (act.takesBefore ?? 0);
    }
  }
}
