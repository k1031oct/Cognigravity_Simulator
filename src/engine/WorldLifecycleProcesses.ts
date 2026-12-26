/**
 * 環境収容力呼吸・不死/遺物風化還流・原初静寂バイオリズム遷移・文化創発プロセス（DATA_FLOW.md v3.5 Step 7〜10 準拠）
 */

import { noteIgnition } from './IgnitionFunnel';
import type { Species } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { agentsChanged, appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SeededRandom } from '../utils/prng';
import { emergeCulture, emergeFaith } from './CultureLabels';
import { getSpeciesDefinition, weatherAbandonedWarehouse } from '../models/EcosystemGrid';
import { SEA_BANDS } from './NativeMetabolism';
import { recordOrigin } from './NativeOrigin';
import { nearestInLevels, levelOf, homelandX, homelandAtLevel } from '../models/Geography';
import { canStartAt } from './space/Barriers';
import { clampWorld } from '../data/worldScale';

/** Step 7: 海・山の場所からの環境収容力に応じた呼吸発生（定常バイオリズム波を形成） */
/** 山の民の原型が生まれる霧の濃さ */
const HIGHLANDER_GENESIS_MIST = 0.35;

/** 海の民が生まれるのに要る、海の生食料の種のバイオマス（収容力に対する割合） */
const ABYSSAL_GENESIS_SEA = 0.55;
/** 海の民の場所の収容力がこれまでどおりになる海のバイオマス（収容力に対する割合。実測の平常値） */
const SEA_REFERENCE = 0.75;

/** 海（珊瑚棚・発光藻場と深淵海溝・外洋）の生食料の種のバイオマスが、収容力のどれだけか */
export function seaFoodRatio(state: SimulationWorldState): number {
  let b = 0;
  let k = 0;
  for (const sp of state.ecosystem.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    if (def.product !== 'rawFood' || !SEA_BANDS.includes(def.band)) continue;
    for (const v of sp.patches) {
      b += v;
      k += def.carryingCapacity;
    }
  }
  return k > 0 ? b / k : 0;
}

export function processPlaceGeneration(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom,
  mistLevel: number
): void {
  const { maxPopulation } = configRepo.getConstants();
  const speciesList: readonly Species[] = ['highlander', 'abyssal'];

  for (const sp of speciesList) {
    // 規模が大きいワールドでは、場所の収容力（人数の段階）も湧く頻度も広さに比例する
    const f = state.scale.populationFactor;
    // 海の民の場所の収容力は海のバイオマスに縛られる：海が痩せるほど、同じ人数でも湧きにくくなり、
    // 海が枯れれば（収容力の55%未満）湧かない（食性と食料事情）
    const sea = sp === 'abyssal' ? seaFoodRatio(state) : 1;
    if (sp === 'abyssal' && sea < ABYSSAL_GENESIS_SEA) continue;
    const foodScale = sp === 'abyssal' ? Math.min(1.2, sea / SEA_REFERENCE) : 1;
    const pop = state.agents.filter((a) => a.species === sp).length / (f * foodScale);
    const interval =
      pop < 16
        ? 25
        : pop < 24
          ? 50
          : pop < 32
            ? 110
            : 320;
    // 規模1では interval ごとに1体（これまでどおり）、規模 f では interval の間に f 体を均して湧かせる
    const spawns =
      f === 1
        ? state.tick % interval === 0
          ? 1
          : 0
        : Math.floor(((state.tick + 1) * f) / interval) - Math.floor((state.tick * f) / interval);

    for (let k = 0; k < spawns; k++) {
      if (sp === 'highlander') {
        // 山の民は潮間帯で生まれる：海の民が吐き出した潮珀が霧となって昇り、霧が潮珀と再び混ざり合って原型を成す（性質定義 9-2）。
        // 霧が立たず、潮間帯に潮珀を吐く海の民もいなければ、山の民は生まれない
        const exhalers = state.agents.filter((a) => a.species === 'abyssal' && levelOf(a) < 0.72 && levelOf(a) > 0.4);
        if (mistLevel < HIGHLANDER_GENESIS_MIST || exhalers.length === 0) {
          noteIgnition(state, mistLevel < HIGHLANDER_GENESIS_MIST ? '原型:霧が立たず生まれなかった' : '原型:潮間帯に海の民がおらず生まれなかった');
          continue;
        }
        const src = exhalers[Math.floor(rng.next() * exhalers.length)];
        const hx = clampWorld(src.x + rng.range(-0.04, 0.04), 0.05);
        const p = nearestInLevels(hx, src.y - rng.range(0.02, 0.08), 0.4, 0.66, canStartAt);
        const h = new WorldAgent(state.nextId++, 'highlander', p.x, p.y, state, rng);
        h.genesis = 'prototype';
        noteIgnition(state, '原型が生まれた');
        h.role = '山の民の原型（霧と潮珀）';
        // 元＝潮珀を吐いた潮間帯の海の民 src（霧は個体ではないので記録しない。NativeOrigin）
        recordOrigin(state, h, '原型', src);
        state.agents.push(h);
        agentsChanged(state);
      } else {
        const sx = homelandX(rng.range(0.12, 0.88));
        // 岩壁・溶岩・囲いの升は避ける（創世・再出現・原型と同じ。2026-12-26 ユーザー判断）
        const p = homelandAtLevel(sx, rng.range(0.80, 0.92), canStartAt);
        const spawned = new WorldAgent(state.nextId++, sp, p.x, p.y, state, rng);
        // 元にあたる個体を選ぶ行がない（位置は乱数、条件は人数と海の食料の比の集計）。記録しない
        recordOrigin(state, spawned, '湧き', null, '元にあたる個体がコードにない（位置は乱数・条件は集計）');
        state.agents.push(spawned);
        agentsChanged(state);
      }
      state.placeGenCount++;
    }
  }

  if (!state.capBreakLogged && state.agents.length > maxPopulation * state.scale.populationFactor) {
    state.capBreakLogged = true;
    appendWorldLog(
      state,
      '🌊【生態系の膨張】繁栄する人間社会と海・山の生命が重なり、世界の総個体数が基準値を超えました。',
      'text-cyan-200'
    );
  }
}

/** Step 8: 人間のいない静寂期における塩像・過剰深海記憶・無人の施設・廃墟倉庫の自然風化 */
export function processWorldDecayAndHealing(state: SimulationWorldState): void {
  const humanAlive = state.agents.some((a) => a.species === 'human');
  if (humanAlive) return;
  if (state.statues.length > 0 && state.tick % 90 === 0) {
    state.statues.shift();
  }
  if (state.coreMemory > 400) {
    state.coreMemory = Math.max(400, state.coreMemory - ((state.coreMemory - 400) * 0.008 + 1.4));
  }
  weatherAbandonedWarehouse(state.warehouse);
}

/**
 * Step 10: 文化・信仰のラベル（性質定義 9-1）
 * 施設はここでは現れない（誰かが目的を持って建てる：Construction）。文化・信仰は、人々に実際に起きたこと・
 * 人々が実際にしていることを後から読んで付ける名で、行いを変えない。静寂の後にも消さない（次の文明紀へ名が残る）。
 */
export function checkCultureAndFaithEmergence(state: SimulationWorldState): void {
  if (state.tick % 20 !== 17) return; // （静寂期は観測ラベル。人間が0でも止めない。docs/human-emergence-causal-repair-spec-2026-12-14.md）
  const humansNow = state.agents.filter((a) => a.species === 'human');
  if (humansNow.length === 0) return;
  const doing = (job: string): boolean => humansNow.some((a) => a.job === job);
  if (state.facilityActive.tavern && doing('storyteller') && state.cycleHybridsBorn >= 3) {
    emergeCulture(state, 'half_salt_narrators', '半塩の語り部', '酒場に集う混血の語り部たちが、海と山双方の物語を伝えるようになりました。');
  }
  if (state.facilityActive.clinic && doing('salt_scraper')) {
    emergeCulture(state, 'salt_peelers', '塩剥ぎ師', '塩化した身体から結晶を剥がす人々が、職として根づきました。');
  }
  if (state.facilityActive.bellpost && doing('bell_warden')) {
    emergeCulture(state, 'bell_keepers', '鈴守り', '霧のなかで鈴の音を頼りに人を導く作法が、文化として定着しました。');
  }
  if (state.coreMemory >= 700 && humansNow.length >= 5) {
    emergeFaith(state, 'abyssal_circulation', '深淵環流教', '深海に蓄積した記憶結晶への信仰「深淵環流教」が、海の民と混血のあいだに広がりました。');
  }
  if (state.muteEvents >= 3 && humansNow.filter((a) => a.isMute).length >= 2) {
    emergeFaith(state, 'silent_ridgeline', '無言の稜線', '声を失い沈黙を選ぶ者たちのあいだに、信仰なき信仰「無言の稜線」が生まれました。');
  }
  if (state.cycleHybridsBorn >= 10) {
    emergeFaith(state, 'dual_poles', '双極信仰', '海と山の双方を拝する双極信仰が、混血の世代に根づきました。');
  }
}
