/**
 * 死生・再分化・文明紀の終わり・連続生態系の再出現・環境メンテナンス処理（DATA_FLOW.md Step 11）
 *
 * 偉人に特別な終わり方は置かない。誰もが身体のパラメータで死ぬ（性質定義 10-1-7）。
 * 再分化（殻の民・風の民）は時代の期間ではなく、濁り・濃霧の毒が体を満たした人のうち、血筋の偏った者に起きる体の変化。
 * 人間が一人もいなくなった時、その文明紀は終わり、静寂期に入る。
 */

import { placeClimate } from './space/Climate';
import { capacityPlaceOf, nodeRoomAt } from './PlaceCapacity';
import { noteRise } from './PlaceCapacityMeter';
import { condenseAndEvaporateByPlace } from './KirimizuPlaces';
import { inheritOnDeath } from './Inheritance';
import type { SimulationWorldState } from '../models/WorldState';
import { agentsChanged, appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { concludeWithNamelessTravelers } from './NamelessTravelers';
import { engraveSaltStatue } from './RecordedMedia';
import { DENSE_MIST, SAND_BASE_EROSION, SAND_DENSE_MIST_EROSION, SAND_MIST_EROSION, STRONG_WIND } from '../data/informationChannels';
import {
  NATIVE_REBIRTH_CAPACITY,
  SHIOHAKU_NODE_VALUE_MAX,
  TIDAL_VEIN_RATE,
  VEIN_TIDAL_EROSION,
} from '../data/worldConstants';
import { personRenown, reportDeed } from './Renown';
import { noteDeath } from './LegendChronicle';
import { objectFromPerson } from './WorldObjects';
import { depositRemains } from './DecomposerEngine';
import { kindStats } from './ThreatSystem';
import { classifyDeath } from './Medicine';
import { noteHumanKill } from './WildPredators';
import { addMoment } from '../models/SpeciesEndowment';
import { noteFunnelDeath } from './IgnitionFunnel';
import { noteCausal } from './EmergenceMeter';
import { bumpThreatSpace } from './ThreatSpaceMeter';
import { recordOrigin } from './NativeOrigin';
import { homelandX, homelandAtLevel, nearestAtLevel } from '../models/Geography';
import { canStartAt } from './space/Barriers';
import { amberRiseX } from './space/AmberRise';
import { clampWorld } from '../data/worldScale';

/** 海・山の民が死んだ時、空きに応じて生まれ直す力を溜め、満ちていれば1体が生まれ直す */
function accumulateRebirth(state: SimulationWorldState, species: 'highlander' | 'abyssal'): boolean {
  const pop = state.agents.filter((x) => x.species === species).length;
  // 山は霧へ、海は深海結晶へ還った命が、空いた分だけ生まれ直す力として溜まる
  const vacancy = clamp((NATIVE_REBIRTH_CAPACITY - pop) / 10, 0, 0.8);
  const next = state.rebirthCredit[species] + vacancy;
  if (next >= 1) {
    state.rebirthCredit[species] = next - 1;
    return true;
  }
  state.rebirthCredit[species] = next;
  return false;
}

/** 海・山の民の死を数える（山の民の存在期間、飢えで尽きた数。外から数えるだけ） */
function noteNativeDeath(state: SimulationWorldState, a: WorldAgent): void {
  const st = state.speciesTraits;
  if (a.species === 'highlander' && a.genesis === 'climbed') addMoment(st.highlanderLifespan, a.age);
  if (a.energy <= 0 && a.satiety < 15) st.starvedDeaths[a.species]++;
}

/** 人間の体がこの血筋の偏りを超えていると、毒の進行の果てに死なず、海・山の民へ移る（再分化） */
const REDIFF_HERITAGE = 0.4;

/** 人間を海の民（殻の民）・山の民（風の民）へ移す。人間の貨幣と所有物は手放す */
function redifferentiate(state: SimulationWorldState, a: WorldAgent, to: 'abyssal' | 'highlander'): void {
  if (a.partnerId !== null) {
    const p = state.agents.find((x) => x.id === a.partnerId);
    if (p) p.partnerId = null;
    a.partnerId = null;
  }
  a.formerHuman = true;
  a.job = null;
  a.orgId = null;
  a.task = null;
  a.mission = null;
  a.wealth = 0;
  a.hasGloves = false;
  a.hasGear = false;
  a.species = to;
  a.cycleState = 'home';
  a.gestationTimer = 0;
  if (to === 'abyssal') {
    a.role = '殻の民(深海同化)';
    const p = nearestAtLevel(a.x, a.y, 0.86);
    a.x = p.x;
    a.y = p.y;
    a.saltLevel = 0;
    a.noise = Math.max(a.noise, 40);
  } else {
    a.role = '風の民(山頂昇華)';
    const p = nearestAtLevel(a.x, a.y, 0.14);
    a.x = p.x;
    a.y = p.y;
    a.etherealness = 30;
  }
  state.rediffCount++;
  reportDeed(state, a, 'transformation', 2, `#${a.id}が人間であることを手放し、${to === 'abyssal' ? '深海' : '山頂'}へ還った`);
  const label = to === 'abyssal' ? '殻の民' : '風の民';
  if (state.tick - state.lastRediffLogTick >= 120) {
    state.lastRediffLogTick = state.tick;
    appendWorldLog(
      state,
      to === 'abyssal'
        ? `🐚【再分化：${label}】#${a.id}の体は濁りの毒に侵され切りましたが、海寄りの血はそれを死ではなく同化に変えました。#${a.id}は人間であることを手放し、深海へ還ります。`
        : `🌫️【再分化：${label}】#${a.id}の体は濃霧の毒に満たされましたが、山寄りの血はそれを死ではなく昇華に変えました。#${a.id}は人間であることを手放し、山頂へ昇ります。`,
      'text-teal-200'
    );
  }
}

function releasePartner(state: SimulationWorldState, a: WorldAgent): void {
  if (a.partnerId === null) return;
  const p = state.agents.find((x) => x.id === a.partnerId);
  if (p) p.partnerId = null;
}

/**
 * Step 11a: 一般個体の寿命・死・再分化・環境収容力連動の再出現と、文明紀の終わり（人間が絶えた時）を処理する。
 * 偉人に特別な終わり方は置かない（性質定義 10-1-7）。
 */
export function processLifeCycleAndFates(state: SimulationWorldState, rng: SeededRandom): void {
  const lastHumans: WorldAgent[] = [];
  for (let i = state.agents.length - 1; i >= 0; i--) {
    const a = state.agents[i];
    if (!a) continue;

    if (a.species === 'highlander' && (a.etherealness >= 100 || a.age >= a.maxAge || a.energy <= 0)) {
      noteFunnelDeath(state, a);
      noteNativeDeath(state, a);
      // 手元の物は相続・住まいへの残留で追う（世界から消さない。Inheritance）
      inheritOnDeath(state, a);
      state.dispersedCount++;
      state.naturalDeaths++;
      noteSpeciesDeath(state, a);
      depositRemains(state, a);
      releasePartner(state, a);
      if (accumulateRebirth(state, 'highlander')) {
        state.reemergedCount++;
        const bx = homelandX(rng.range(0.12, 0.88));
        const p = homelandAtLevel(bx, 0.24, canStartAt);
        const reborn = new WorldAgent(state.nextId++, 'highlander', p.x, p.y, state, rng);
        // 元＝この枠の死んだ個体 a（親の記録の片方だけ。NativeOrigin）
        recordOrigin(state, reborn, '再出現', a);
        state.agents.splice(i, 1, reborn);
        agentsChanged(state);
      } else {
        state.agents.splice(i, 1);
        agentsChanged(state);
      }
      continue;
    }

    if (a.species === 'abyssal' && (a.noise >= 98 || a.age >= a.maxAge || a.energy <= 0)) {
      noteFunnelDeath(state, a);
      noteNativeDeath(state, a);
      inheritOnDeath(state, a);
      state.sedimentCount++;
      state.naturalDeaths++;
      noteSpeciesDeath(state, a);
      depositRemains(state, a);
      state.coreMemory += 25;
      releasePartner(state, a);
      const rx = clampWorld(a.x + rng.range(-0.08, 0.08), 0.1);
      state.reefNodes.push({
        ...nearestAtLevel(rx, a.y, rng.range(0.84, 0.96)),
        size: rng.range(7, 13),
      });
      if (state.reefNodes.length > 40) state.reefNodes.shift();
      if (accumulateRebirth(state, 'abyssal')) {
        state.reemergedCount++;
        const bx = homelandX(0.5 + rng.range(-0.2, 0.2));
        const p = homelandAtLevel(bx, 0.9, canStartAt);
        const reborn = new WorldAgent(state.nextId++, 'abyssal', p.x, p.y, state, rng);
        recordOrigin(state, reborn, '再出現', a);
        state.agents.splice(i, 1, reborn);
        agentsChanged(state);
      } else {
        state.agents.splice(i, 1);
        agentsChanged(state);
      }
      continue;
    }

    if (a.species !== 'human') continue;

    // 投入されたプレイヤーキャラクターは倒れても立ち上がり、毒と富の極みにも留まる（方針に沿って行動し続ける。PlayerCharacters）
    if (a.player) {
      a.energy = Math.max(a.energy, 5);
      a.saltLevel = Math.min(a.saltLevel, 90);
      a.etherealness = Math.min(a.etherealness, 90);
      a.wealth = Math.min(a.wealth, 130);
      continue;
    }

    // 濁りの毒（塩化）・濃霧の毒が体を満たした：血筋が偏っていれば海・山の民へ移り、そうでなければ死ぬ（性質定義 9-3）
    if (a.saltLevel >= 100 && a.heritage >= REDIFF_HERITAGE && a.energy > 0) {
      redifferentiate(state, a, 'abyssal');
      continue;
    }
    if (a.etherealness >= 100 && a.heritage <= -REDIFF_HERITAGE && a.energy > 0) {
      redifferentiate(state, a, 'highlander');
      continue;
    }

    if (a.saltLevel >= 100 || a.wealth > 135) {
      // 塩の像は、その人が倒れたその場所に立つ（2026-12-20 脅威・空間の塊。以前は高さを y=0.68 に固定して置いていた）
      if (state.statues.length < 70) state.statues.push({ x: a.x, y: a.y });
      engraveSaltStatue(state, a, a.x, a.y);
      bumpThreatSpace(state, `塩像:倒れた場所に立った（${a.saltLevel >= 100 ? '塩化' : '富の閾値'}）`);
      onHumanDeath(state, a, '塩の像となった');
      state.naturalDeaths++;
      noteSpeciesDeath(state, a);
      releasePartner(state, a);
      lastHumans.push(a);
      state.agents.splice(i, 1);
      agentsChanged(state);
      continue;
    }

    if (a.energy <= 0 || a.age >= a.maxAge || a.etherealness >= 100) {
      state.naturalDeaths++;
      noteSpeciesDeath(state, a);
      // 自然の脅威の傷がもとで倒れた
      if (a.energy <= 0 && state.tick - a.lastThreatHitTick <= 20) {
        state.threatStats.humanDeaths++;
        const t = state.threats.find((x) => x.id === a.lastThreatHitBy);
        if (t) kindStats(state, t.kind).humanDeaths++;
        if (a.lastThreatHitBy !== null) noteHumanKill(state, a.lastThreatHitBy);
      }
      onHumanDeath(state, a, a.etherealness >= 100 ? '霧に溶けた' : a.deathCause === 'childbirth' ? 'お産で亡くなった' : a.deathCause === 'newborn' ? '生まれて間もなく息を引き取った' : a.age >= a.maxAge ? '天寿を全うした' : '倒れた');
      releasePartner(state, a);
      lastHumans.push(a);
      state.agents.splice(i, 1);
      agentsChanged(state);
    }
  }
  checkCivilizationEnd(state, lastHumans);
}

/** 人の死：語られていた人なら死も出来事として語られ、年代記に記され、遺品が世界に残りうる */
function onHumanDeath(state: SimulationWorldState, a: WorldAgent, how: string): void {
  classifyDeath(state, a);
  // 残った塩貨と蓄えは生きている子へ分かれて渡る（子がいなければ消える。Inheritance）
  inheritOnDeath(state, a);
  noteDeath(state, a, how);
  depositRemains(state, a);
  if (personRenown(state, a) > 0) reportDeed(state, a, 'death', 2, `#${a.id}が${how}`);
  objectFromPerson(state, a, how);
  if (a.heldObjectId !== null) {
    const o = state.worldObjects.find((x) => x.id === a.heldObjectId);
    if (o) {
      o.holderId = null;
      o.x = a.x;
      o.y = a.y;
    }
    a.heldObjectId = null;
  }
}

/**
 * 人間が一人もいなくなった時、その文明紀は終わる（時代の門ではなく、起きたことの結果）。
 * 世界の終わりに残っていた者たち（最後の人間・海や山へ還った元人間）を『名もなき旅人』として記す。
 */
function checkCivilizationEnd(state: SimulationWorldState, lastHumans: WorldAgent[]): void {
  if (state.isDormantEra || state.maxHumanPop <= 0) return;
  if (state.agents.some((a) => a.species === 'human')) return;
  const text = concludeWithNamelessTravelers(state, lastHumans);
  state.isDormantEra = true;
  state.dormantStartTick = state.tick;
  state.cycleEndings.push({ cycle: state.cycleCount, endTick: state.tick, startTick: state.civ.startTick, peakHumans: state.maxHumanPop, travelersText: text });
  appendWorldLog(
    state,
    `🌅【第${state.cycleCount}文明紀の終わり】最後の人間が世を去り、人間の文明は土と潮へ還りました。海と山の民はそのまま生き続けます。${text}`,
    'text-white'
  );
}

/**
 * Step 11b: 塩剥ぎ師自動転職・波紋・砂絵・資源自然回復を処理する
 */
export function processEnvironmentMaintenance(
  state: SimulationWorldState,
  rng: SeededRandom,
  tideLevel: number,
  mistLevel: number,
  windLevel: number
): void {
  const humans = state.agents.filter((a) => a.species === 'human');
  state.maxHumanPop = Math.max(state.maxHumanPop, humans.length);

  // 塩剥ぎ師の確保は職業見直し（JobAssignment）の需要で行う

  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const rp = state.ripples[i];
    rp.r += 0.008;
    rp.alpha -= 0.025;
    if (rp.r >= rp.maxR || rp.alpha <= 0) state.ripples.splice(i, 1);
  }

  for (let i = state.sandArts.length - 1; i >= 0; i--) {
    // 砂絵は晴れていても1日ほど（約12tick）で崩れ、濃霧に呑まれるか強風に吹かれると数時間（約3tick）で消える（記録媒体としての寿命。RecordedMedia）
    const air = placeClimate(state, state.sandArts[i].x, state.sandArts[i].y, { mistLevel, windLevel });
    state.sandArts[i].life -=
      SAND_BASE_EROSION + air.mist * SAND_MIST_EROSION + (air.mist > DENSE_MIST || air.wind > STRONG_WIND ? SAND_DENSE_MIST_EROSION : 0);
    if (state.sandArts[i].life <= 0) state.sandArts.splice(i, 1);
  }

  // 満潮の浅瀬には、深海結晶に沈んだ記憶が潮珀となって浮かぶ（結晶片として切り出されるぶん深海記憶も消費される）
  // 浮かぶかどうかは、浮かぶ場所（粗い場の区画）にいまある結節の数だけで決まる。世界の総数は見ない（engine/PlaceCapacity）
  if (tideLevel > 0.72) {
    state.veinCredit += TIDAL_VEIN_RATE * clamp(state.coreMemory / 400, 0.5, 1.5);
  }
  if (state.veinCredit >= 1) {
    state.veinCredit -= 1;
    const nodeValue = rng.range(16, SHIOHAKU_NODE_VALUE_MAX);
    // 浮かぶ x は大結晶の場の偏りで寄る（重みは 1＋効き。届く範囲は潮珀専用の値。engine/space/AmberRise）
    const riseX = amberRiseX(state.worldSeed, rng.range(0, 1), homelandAtLevel);
    const { x, y } = homelandAtLevel(riseX, rng.range(0.69, 0.78));
    const place = capacityPlaceOf(x, y);
    const rose = nodeRoomAt(state, place);
    noteRise(state, place, rose);
    // 浮かぶ場所に余地がなければ、その記憶は結節にならず深海に留まる（深海記憶は減らない）
    if (rose) {
      state.shiohakuNodes.push({ x, y, value: nodeValue, origin: 'crystal', born: state.tick });
      state.coreMemory = Math.max(240, state.coreMemory - nodeValue * 0.55);
      noteCausal(state, 'amber:深海結晶から浮かんだ');
    }
  }
  // 基準容量(400)を超えて堆積した深海記憶は、海流へと少しずつ自然還流して定常域に収束する
  if (state.coreMemory > 400) {
    state.coreMemory = Math.max(400, state.coreMemory - (state.coreMemory - 400) * 0.0014);
  }
  if (tideLevel > 0.72) {
    for (const node of state.shiohakuNodes) node.value -= VEIN_TIDAL_EROSION;
    state.shiohakuNodes = state.shiohakuNodes.filter((node) => node.value > 0);
  }
  // 霧水は場所ごとに、その場所の霧から凝結し、その場所で蒸発する（engine/KirimizuPlaces。世界で一つの在庫は持たない）
  condenseAndEvaporateByPlace(state, { mistLevel, windLevel });
}

/** 死を種族別に数える（脅威の傷がもとなら、そちらにも。外から数えるだけ。docs/threat-society-spec-2026-12-13.md） */
function noteSpeciesDeath(state: SimulationWorldState, a: WorldAgent): void {
  const e = state.threatEncounters;
  e.deaths[a.species]++;
  if (a.energy <= 0 && state.tick - a.lastThreatHitTick <= 20) e.deathsByThreat[a.species]++;
}
