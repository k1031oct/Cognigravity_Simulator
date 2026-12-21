/**
 * 物の創発（遺物の発生）と物の終わり（性質定義 11）
 *
 * 物は世界に置かれた実体で、物語はそれを覚えている人々と記録の側にある（Renown の情報の大きさ）。
 * 1. 発生の経路
 *    ① 人→物：語られている人（情報の大きさが結晶の閾値の半分以上）が世を去るとき、その持ち物が物語を運ぶ物になる。
 *       名工（没入が満ちた職人）が作った品も、作り手の名とともに物になる。
 *    ② 物→人：落ちている物を拾った・受け継いだ・奪った者は、物ゆえに語られる（持ち主は物の情報の大きさを借りる。Renown.reportDeed）。
 *    ③ 物だけの発生：前の文明紀の遺構の近くで働く人が掘り当てた出土物、大きく異様な潮珀の結晶。
 * 2. 物が人を染める：物の近くにいて、その物の物語を知っている人の W は、物語の傾き（物を生んだ人の W）へ寄っていく。
 * 3. 物の終わり：物理の終わり（霧・潮にさらされて風化し、人に持たれ守られていれば遅い）と、情報の終わり
 *    （無傷でも語る人がいなくなれば、ただの古い物になる）。物語が残っていれば、失われても失われた伝説として語られる。
 * 4. 次の文明紀へは、物と物語の両方が残ったものが遺物として渡る（個数の上限はない）。
 *
 * 乱数は使わない。
 */

import { isSocialBeing } from '../models/SpeciesSociety';
import { digAt } from './space/PlacePackets';
import { restsFromDigging } from './space/CaveOmens';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { CognitionVector, EnvClocks } from '../models/types';
import type { EventSubject } from '../models/InformationTypes';
import { infoDistance } from '../data/informationChannels';
import { territoryDistance } from '../data/territories';
import { personName } from '../data/organizations';
import { clamp } from '../utils/math';
import { nearbyAgents } from './InformationPropagation';
import { crystalThreshold, knowsStoryOf, renownOf, reportDeed } from './Renown';
import { noteLeak } from './LeakMeter';
import { findEntry, noteObjectLost } from './LegendChronicle';
import { inMountainBands, inSeaBands } from '../models/Geography';

export type ObjectOrigin = 'person' | 'craft' | 'ruin' | 'crystal';

export interface WorldObject {
  id: number;
  name: string;
  material: string;
  lore: string;
  x: number;
  y: number;
  /** 持ち主（落ちていれば null） */
  holderId: number | null;
  /** 風化の蓄積（OBJECT_ENDURANCE で壊れて失われる） */
  wear: number;
  originCycle: number;
  origin: ObjectOrigin;
  /** 物語の元になった人・場所の名 */
  sourceName: string;
  /** 物語の傾き（物を生んだ人の W）。物の近くで物語に触れる人はこの向きへ寄る */
  storyW: CognitionVector;
  /** 年代記に物の偉人として記された項目 */
  chronicleId: string | null;
}

export interface ObjectStats {
  created: Record<ObjectOrigin, number>;
  lost: number;
  pickedUp: number;
  carriedOver: number;
}

export function createObjectStats(): ObjectStats {
  return { created: { person: 0, craft: 0, ruin: 0, crystal: 0 }, lost: 0, pickedUp: 0, carriedOver: 0 };
}

/** 物理の耐久（霧・潮にさらされた量の蓄積がこの値で壊れる） */
export const OBJECT_ENDURANCE = 1400;
const OBJECT_REVIEW_TICKS = 10;
/** 物語に触れ続けた人の W が物語の傾きへ寄る速さ（1ティックあたり） */
const STORY_PULL_RATE = 0.002;
/** 遺構を掘り当てるまでの、近くで働いた見直しの回数 */
const DIG_REVIEWS = 18;
/** 異様な潮珀の結晶とみなす鉱脈の価値 */
export const STRANGE_CRYSTAL_VALUE = 25.5;
/** 名工の作とみなす没入 */
export const MASTERPIECE_MASTERY = 1;

function byIdMap(state: SimulationWorldState): Map<number, WorldAgent> {
  return new Map(state.agents.map((a) => [a.id, a]));
}

/** 物を世界に置き、その誕生を出来事として出す */
function createObject(
  state: SimulationWorldState,
  init: Omit<WorldObject, 'id' | 'wear' | 'chronicleId' | 'originCycle'>,
  actor: WorldAgent | null,
  text: string,
  scope: number
): WorldObject {
  const obj: WorldObject = { ...init, id: state.nextObjectId++, wear: 0, chronicleId: null, originCycle: state.cycleCount };
  state.worldObjects.push(obj);
  state.objectStats.created[obj.origin]++;
  const about: EventSubject[] = [{ kind: 'object', id: obj.id }];
  if (actor) about.push({ kind: 'person', id: actor.id });
  reportDeed(state, actor, 'object', scope, text, { x: obj.x, y: obj.y, about });
  return obj;
}

function materialOf(a: WorldAgent): string {
  if (a.hasWeapon) return '武具';
  if (a.hasTool) return '道具';
  if (a.hasGloves) return '亜鉛手袋';
  if (a.species === 'highlander') return '指折りの組紐';
  if (a.species === 'abyssal') return '潮珀の欠片';
  return '骨笛';
}

/**
 * ① 人→物：語られている人が世を去るとき、その持ち物が物語を運ぶ物になる（FateAndMortalityProcessor・NamelessTravelers から）。
 * すでに持っている物があれば、新しい物は作らず、その物が人の物語も運ぶ
 */
export function objectFromPerson(state: SimulationWorldState, a: WorldAgent, reason: string): WorldObject | null {
  const renown = renownOf(state, { kind: 'person', id: a.id });
  if (renown < crystalThreshold(state) / 2) return null;
  const name = personName(state.worldSeed, a.id);
  if (a.heldObjectId !== null) {
    const held = state.worldObjects.find((o) => o.id === a.heldObjectId);
    if (held) {
      held.holderId = null;
      reportDeed(state, null, 'object', 2, `${name}が${reason}あと、『${held.name}』が残された`, {
        x: a.x,
        y: a.y,
        about: [{ kind: 'object', id: held.id }, { kind: 'person', id: a.id }],
      });
      return held;
    }
  }
  const entry = findEntry(state, state.renown[`p${a.id}`]?.chronicleId ?? null);
  const material = materialOf(a);
  const objName = `${name}の${material}`;
  const obj = createObject(
    state,
    {
      name: objName,
      material,
      lore: entry?.artifactLore ?? `${name}が身につけていた${material}。持ち主の物語とともに残された。`,
      x: a.x,
      y: a.y,
      holderId: null,
      origin: 'person',
      sourceName: name,
      storyW: [...a.w],
    },
    null,
    `${name}が${reason}あと、その${material}が残された`,
    2
  );
  if (entry) entry.artifactName = obj.name;
  return obj;
}

/** ① 名工の作（工房で没入が満ちた職人が品を仕上げたとき） */
export function masterpieceFrom(state: SimulationWorldState, maker: WorldAgent, goodLabel: string): WorldObject | null {
  if (maker.heldObjectId !== null) return null;
  const name = personName(state.worldSeed, maker.id);
  const obj = createObject(
    state,
    {
      name: `${name}作の${goodLabel}`,
      material: goodLabel,
      lore: `名工${name}が長年の手仕事の果てに仕上げた${goodLabel}。素材でも実用でもなく、作り手の物語で値がつく。`,
      x: maker.x,
      y: maker.y,
      holderId: maker.id,
      origin: 'craft',
      sourceName: name,
      storyW: [...maker.w],
    },
    maker,
    `${name}が名工の${goodLabel}を仕上げた`,
    2
  );
  maker.heldObjectId = obj.id;
  return obj;
}

/** ③ 異様な潮珀の結晶（大きな鉱脈を掘り当てたとき。HumanBehavior から） */
export function strangeCrystalFound(state: SimulationWorldState, miner: WorldAgent, x: number, y: number): WorldObject | null {
  if (miner.heldObjectId !== null) return null;
  const obj = createObject(
    state,
    {
      name: '異様な潮珀の結晶',
      material: '潮珀の結晶',
      lore: '誰の作とも知れない、内側で潮が満ち引きするように光る潮珀の結晶。海の民の濁りが固まったものだと言う者もいる。',
      x,
      y,
      holderId: miner.id,
      origin: 'crystal',
      sourceName: '浅瀬の鉱脈',
      storyW: [-0.3, 0.6, 0.6, 0.5],
    },
    miner,
    `${personName(state.worldSeed, miner.id)}が浅瀬で異様な潮珀の結晶を掘り当てた`,
    2
  );
  miner.heldObjectId = obj.id;
  return obj;
}

/** ③ 前の文明紀の遺構から出土する（近くで働く人が掘り当てる） */
function digRuins(state: SimulationWorldState): void {
  const r = territoryDistance(state.scale, 'settlementRadius');
  for (const site of state.legacies) {
    if (site.cycle >= state.cycleCount || site.excavated) continue;
    const digger = state.agents.find(
      (a) => isSocialBeing(a) && a.heldObjectId === null && a.job !== null && !restsFromDigging(state, a) && Math.hypot(a.x - site.x, a.y - site.y) <= r
    );
    if (!digger) continue;
    site.digProgress = (site.digProgress ?? 0) + 1;
    digAt(state, site.x, site.y, 0.5, digger, `『${site.name}』の遺構を掘った`);
    if (site.digProgress < DIG_REVIEWS) continue;
    site.excavated = true;
    const org = site.orgs[0];
    const material = org ? `${org.name}の紋の入った古い塩貨壺` : '名の刻まれた石碑の欠片';
    const obj = createObject(
      state,
      {
        name: `『${site.name}』の遺構から出た${material}`,
        material,
        lore: `第${site.cycle}文明紀の${site.wasTown ? '街' : '集落'}『${site.name}』（最盛期${site.peakPop}人）の跡から掘り出された。`,
        x: site.x,
        y: site.y,
        holderId: digger.id,
        origin: 'ruin',
        sourceName: site.name,
        storyW: [0, 0.2, 0.2, 0.7],
      },
      digger,
      `${personName(state.worldSeed, digger.id)}が前の文明紀の『${site.name}』の遺構から${material}を掘り出した`,
      2
    );
    digger.heldObjectId = obj.id;
  }
}

/** 物の場所を持ち主に合わせる。持ち主がいなくなれば、その場に落ちる */
function followHolders(state: SimulationWorldState, byId: Map<number, WorldAgent>): void {
  for (const o of state.worldObjects) {
    if (o.holderId === null) continue;
    const h = byId.get(o.holderId);
    if (!h || h.heldObjectId !== o.id) {
      o.holderId = null;
      continue;
    }
    o.x = h.x;
    o.y = h.y;
  }
}

/** ② 落ちている物を拾う（物語を知る人が先に、次に近くの人間） */
function pickUpObjects(state: SimulationWorldState): void {
  const r = infoDistance(state.scale, 'objectPickup');
  for (const o of state.worldObjects) {
    if (o.holderId !== null) continue;
    let finder: WorldAgent | null = null;
    for (const a of nearbyAgents(state, o.x, o.y, r)) {
      if (!isSocialBeing(a) || a.heldObjectId !== null) continue;
      if (Math.hypot(a.x - o.x, a.y - o.y) > r) continue;
      if (!finder || (knowsStoryOf(a, 'object', o.id) && !knowsStoryOf(finder, 'object', o.id))) finder = a;
    }
    if (!finder) continue;
    o.holderId = finder.id;
    finder.heldObjectId = o.id;
    state.objectStats.pickedUp++;
    // 物語のある物として語るかは、拾った本人が物語を覚えているか（年代記の記録 chronicleId は読まない。renownOf は情報の塊で今回は変えていない）
    const knows = knowsStoryOf(finder, 'object', o.id) !== null;
    const storied = renownOf(state, { kind: 'object', id: o.id }) > 0 || knows;
    // 測定のみ：何から物語のある物として語ったか。年代記に記された物（chronicleId）なのに語らなかった件も数える（判断には戻さない）
    noteLeak(state, '拾った物の物語', storied ? (knows ? '拾った本人が物語を覚えていた' : '名声（renownOf）だけ') : '物語のない物として語った');
    if (!storied && o.chronicleId !== null) noteLeak(state, '拾った物の物語', '年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした');
    reportDeed(
      state,
      finder,
      'object',
      storied ? 2 : 1,
      storied ? `${personName(state.worldSeed, finder.id)}が『${o.name}』を手にした` : `${personName(state.worldSeed, finder.id)}が古い${o.material}を拾った`,
      { about: [{ kind: 'object', id: o.id }, { kind: 'person', id: finder.id }] }
    );
  }
}

/** 物を奪う（抗争の勝者が敗者の持ち物を取る。ConflictAndCommunityEngine から） */
export function seizeObject(state: SimulationWorldState, winner: WorldAgent, loser: WorldAgent): void {
  if (loser.heldObjectId === null || winner.heldObjectId !== null) return;
  const o = state.worldObjects.find((x) => x.id === loser.heldObjectId);
  loser.heldObjectId = null;
  if (!o) return;
  o.holderId = winner.id;
  winner.heldObjectId = o.id;
  reportDeed(state, winner, 'object', 2, `${personName(state.worldSeed, winner.id)}が${personName(state.worldSeed, loser.id)}から『${o.name}』を奪った`, {
    about: [{ kind: 'object', id: o.id }, { kind: 'person', id: winner.id }, { kind: 'person', id: loser.id }],
  });
}

/** 風化（霧・潮にさらされた量。人に持たれていれば半分） */
function weather(state: SimulationWorldState, env: EnvClocks): void {
  for (let i = state.worldObjects.length - 1; i >= 0; i--) {
    const o = state.worldObjects[i];
    const exposure = inSeaBands(o) ? env.tideLevel * 0.8 : inMountainBands(o) ? env.mistLevel : 0.2;
    o.wear += (0.5 + exposure) * OBJECT_REVIEW_TICKS * (o.holderId !== null ? 0.5 : 1);
    if (o.wear < OBJECT_ENDURANCE) continue;
    state.worldObjects.splice(i, 1);
    state.objectStats.lost++;
    state.lostObjectNames[o.id] = o.name;
    if (o.holderId !== null) {
      const h = state.agents.find((a) => a.id === o.holderId);
      if (h) h.heldObjectId = null;
    }
    const told = renownOf(state, { kind: 'object', id: o.id }) > 0;
    if (told) {
      reportDeed(state, null, 'object', 2, `『${o.name}』が長い歳月の果てに崩れて失われた`, { x: o.x, y: o.y, about: [{ kind: 'object', id: o.id }] });
    }
    noteObjectLost(state, o.chronicleId, '長い歳月の果てに崩れて失われた');
    if (told || o.chronicleId) {
      appendWorldLog(state, `⏳【物の終わり】『${o.name}』は霧と潮に削られて失われました。物語はまだ語られています。`, 'text-slate-400');
    }
  }
}

/** 物が人を染める：物の近くにいて物語を知る人の W は、物語の傾きへ寄る */
function storyExposure(state: SimulationWorldState): void {
  const r = infoDistance(state.scale, 'objectNear');
  const rate = STORY_PULL_RATE * OBJECT_REVIEW_TICKS;
  for (const o of state.worldObjects) {
    if (renownOf(state, { kind: 'object', id: o.id }) <= 0) continue;
    for (const a of nearbyAgents(state, o.x, o.y, r)) {
      if (Math.abs(a.x - o.x) > r || Math.abs(a.y - o.y) > r || Math.hypot(a.x - o.x, a.y - o.y) > r) continue;
      if (!knowsStoryOf(a, 'object', o.id)) continue;
      for (let k = 0; k < 4; k++) a.w[k] = clamp(a.w[k] + (o.storyW[k] - a.w[k]) * rate, -1, 1);
    }
  }
}

/** 毎ティック呼ぶ */
export function processWorldObjects(state: SimulationWorldState, env: EnvClocks): void {
  if (state.worldObjects.length > 0) followHolders(state, byIdMap(state));
  if (state.tick % OBJECT_REVIEW_TICKS !== 3) return;
  weather(state, env);
  pickUpObjects(state);
  storyExposure(state);
  if (state.tick % (OBJECT_REVIEW_TICKS * 2) === 3) digRuins(state);
}

/**
 * 新しい文明紀の始まりに、前の文明紀から物と物語の両方が残ったものを遺物として記す（世界ループを越えて渡る）
 */
export function carryRelicsIntoNewWorld(state: SimulationWorldState): void {
  for (const o of state.worldObjects) {
    if (o.originCycle >= state.cycleCount) continue;
    const told = renownOf(state, { kind: 'object', id: o.id }) > 0 || state.infoRecords.some((r) => r.legibility >= 0.25 && (r.packet.about ?? []).some((s) => s.kind === 'object' && s.id === o.id));
    if (!told) continue;
    state.objectStats.carriedOver++;
    appendWorldLog(state, `🗝️【前の文明紀の遺物】『${o.name}』（第${o.originCycle}文明紀）が、物語とともに新しい時代の片隅に残っています。`, 'text-amber-200');
  }
}
