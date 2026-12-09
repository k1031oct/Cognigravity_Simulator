/**
 * 環境収容力呼吸・不死/遺物風化還流・原初静寂バイオリズム遷移・文化創発プロセス（DATA_FLOW.md v3.5 Step 7〜10 準拠）
 */

import type { EnvClocks, FacilityId, Species } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import {
  DORMANT_AWAKENING_TIDE,
  DORMANT_GENERATION_TURNOVER,
  IMMORTAL_ENDURANCE,
  REMNANT_ENDURANCE,
} from '../data/worldConstants';
import { emergeCulture, emergeFaith } from './LegendForger';
import { carryRelicsIntoNewWorld } from './NamelessTravelers';
import { createInitialWarehouse, weatherAbandonedWarehouse } from '../models/EcosystemGrid';

/** Step 7: 海・山の場所からの環境収容力に応じた呼吸発生（定常バイオリズム波を形成） */
export function processPlaceGeneration(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): void {
  const { maxPopulation } = configRepo.getConstants();
  const speciesList: readonly Species[] = ['highlander', 'abyssal'];

  for (const sp of speciesList) {
    // 規模が大きいワールドでは、場所の収容力（人数の段階）も湧く頻度も広さに比例する
    const f = state.scale.populationFactor;
    const pop = state.agents.filter((a) => a.species === sp && a.legendState !== 'remnant').length / f;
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
      const y = sp === 'highlander' ? rng.range(0.08, 0.20) : rng.range(0.80, 0.92);
      state.agents.push(new WorldAgent(state.nextId++, sp, rng.range(0.12, 0.88), y, state, rng));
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

/** Step 8: 非伝説不死個体・前時代残留遺物・塩像・深海記憶・廃墟施設の長期風化と自然還流 */
export function processWorldDecayAndHealing(state: SimulationWorldState, env: EnvClocks): void {
  // （隠れ里の遺民は世界の遺物の手入れには関わらない）
  const humanAliveNow = state.agents.some((a) => a.species === 'human' && !a.isLegend && !a.holdout);
  // 人々が生きて手入れ・参拝している間は、遺物の風化は半分の速さになる
  const tending = humanAliveNow ? 0.5 : 1;
  const waitingForFinalWitness = state.rediffDone && state.currentPhaseIdx === 5 && !state.isDormantEra;
  const nonLegendImmortals = state.agents.filter((a) => a.isImmortal && !a.isLegend);

  for (let i = state.agents.length - 1; i >= 0; i--) {
    const a = state.agents[i];

    // 1. 永続残留遺物（remnant）の超長期風化・融解（約1〜1.5文明紀後に自然へ還る）
    //    塩像は白霧の湿りで、深海結晶は潮の流れで少しずつ削られる
    if (a.legendState === 'remnant') {
      const exposure = a.fateType === 'abyss_crystal_remnant' ? env.tideLevel * 0.6 : env.mistLevel;
      a.remnantTicks += (0.5 + exposure) * tending;
      if (a.remnantTicks >= REMNANT_ENDURANCE) {
        state.agents.splice(i, 1);
        state.dissolvedCount++;
        if (a.legendEntryId) {
          state.legendStatuses[a.legendEntryId] = 'completed';
        }
        appendWorldLog(
          state,
          `⏳【遺物の風化還流】時代を超えて残っていた『${a.name}』の結晶遺物は、長い歳月の果てに自然の海と風へ還りました。`,
          'text-slate-400'
        );
      }
      continue;
    }

    // 2. 非伝説の不死個体の融解・風化（第VIII期証人昇格待ちの最後の1体のみ昇格まで保護）
    if (!a.isImmortal || a.isLegend) continue;
    if (waitingForFinalWitness && nonLegendImmortals.length <= 1) continue;

    // 海の個体は潮に、山の個体は霧に、陸の結晶兵は塩の進行に削られて融けていく
    const exposure =
      a.species === 'abyssal'
        ? env.tideLevel * 0.6
        : a.species === 'highlander'
          ? env.mistLevel
          : 0.3 + a.saltLevel / 200;
    a.dissolveTicks += 0.5 + exposure;
    if (a.dissolveTicks >= IMMORTAL_ENDURANCE) {
      state.agents.splice(i, 1);
      state.dissolvedCount++;
      state.naturalDeaths++;
      if (a.partnerId !== null) {
        const p = state.agents.find((x) => x.id === a.partnerId);
        if (p) p.partnerId = null;
      }
      if (a.species === 'abyssal') {
        appendWorldLog(
          state,
          `🌊【融解】不死の個体#${a.id}は、長い時の果てに海へ融けて完全に消滅しました。`,
          'text-sky-300'
        );
      } else if (a.species === 'highlander') {
        appendWorldLog(
          state,
          `🍃【風化】不死の個体#${a.id}は、長い時の果てに風化して白霧へ消えました。`,
          'text-emerald-300'
        );
      } else {
        appendWorldLog(
          state,
          `💠【融解】不死の結晶兵#${a.id}は、長い時の果てに結晶が融けて完全に消滅しました。`,
          'text-rose-300'
        );
      }
    }
  }

  // 3. 人間不在の黄昏・静寂期における塩像・過剰深海記憶・無人の施設・廃墟倉庫の自然風化
  const humanAlive = state.agents.some((a) => a.species === 'human' && !a.isLegend && !a.holdout);
  if (!humanAlive && (state.isDormantEra || state.rediffDone)) {
    if (state.statues.length > 0 && state.tick % 90 === 0) {
      state.statues.shift();
    }
    if (state.coreMemory > 400) {
      state.coreMemory = Math.max(400, state.coreMemory - ((state.coreMemory - 400) * 0.008 + 1.4));
    }
    weatherAbandonedWarehouse(state.warehouse);
    if (state.goodsStock > 0) {
      state.goodsStock = Math.max(0, state.goodsStock * 0.98 - 0.1);
      if (state.goodsStock < 0.1) state.goodsStock = 0;
    }
    if (state.tick % 110 === 0) {
      const activeKeys = (Object.keys(state.facilityActive) as FacilityId[]).filter(
        (k) => state.facilityActive[k]
      );
      if (activeKeys.length > 0) {
        const decayingKey = activeKeys[0];
        state.facilityActive[decayingKey] = false;
      }
    }
  }
}

/**
 * 静寂期の明け：静寂の始まりに生きていた世代が DORMANT_GENERATION_TURNOVER の割合まで世を去り
 * （世代交代による記憶の風化）、潮が引き潮の底に達した時（静寂明けの大干潮）。
 */
function isDormancyOver(state: SimulationWorldState, tideLevel: number): boolean {
  if (tideLevel > DORMANT_AWAKENING_TIDE) return false;
  const generation = state.dormantGenerationIds;
  if (generation.length === 0) return true;
  const alive = new Set(state.agents.map((a) => a.id));
  const survivors = generation.filter((id) => alive.has(id)).length;
  return survivors <= generation.length * (1 - DORMANT_GENERATION_TURNOVER);
}

/**
 * Step 9: 原初静寂期（バイオリズムの谷間）から越境再開への連続移行処理
 * 個体ワイプや強制40体リセットは一切行わず、生きている山・海の民のまま次の越境期へ移行する。
 */
export function processBiorhythmTransition(
  state: SimulationWorldState,
  tideLevel: number,
  force = false
): boolean {
  if (!state.isDormantEra || state.awakeningLogged) return false;
  if (!force && !isDormancyOver(state, tideLevel)) return false;

  state.awakeningLogged = true;
  state.legendStatuses['phase4_done'] = false;
  state.activeBranchIds.clear();
  state.warExhausted = false;
  state.rediffActive = false;
  state.rediffDone = false;
  state.cultures = {};
  state.faiths = {};
  state.capBreakLogged = false;
  state.warehouse = createInitialWarehouse();
  state.goodsStock = 0;
  state.eraName = '第II期：静寂明けの大干潮と再び始まる越境';

  // 世代交代による記憶の風化：生存個体の前文明ロック（formerHuman・極端な負のw4）を自然状態へ馴染ませる
  for (const a of state.agents) {
    if (a.legendState === 'remnant') continue;
    a.formerHuman = false;
    a.isRebel = false;
    a.rebellion = Math.min(a.rebellion, 15);
    if (a.w[3] < 0.15) {
      a.w[3] = clamp(a.w[3] + 0.45, 0.15, 0.55);
    }
    a.curiosity = Math.max(a.curiosity, 0.65);
  }

  appendWorldLog(
    state,
    '🌊【越境の再胎動】長い原初の静寂を経て、山と海の民が再び潮間帯へと足を踏み入れ始めました。',
    'text-sky-200'
  );
  carryRelicsIntoNewWorld(state);
  return true;
}

/** Step 10: 6施設・失敗文化・信仰の創発条件チェック */
export function checkCultureAndFaithEmergence(state: SimulationWorldState): void {
  if (state.isDormantEra) return;
  const fa = state.facilityActive;
  const humansNow = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.holdout);

  if (!fa.tavern && humansNow.length >= 1) {
    fa.tavern = true;
    appendWorldLog(
      state,
      '🍶【施設の発生：半塩の酒場】混血の民が集い、海と山のあいだを行き交う者たちの憩い場が生まれました。',
      'text-amber-200'
    );
  }
  if (fa.tavern && state.cycleHybridsBorn >= 3) {
    emergeCulture(
      state,
      'half_salt_narrators',
      '半塩の語り部',
      '酒場に集う混血の語り部たちが、海と山双方の物語を伝える文化が生まれました。'
    );
  }
  if (!fa.market && humansNow.length >= 8) {
    fa.market = true;
    appendWorldLog(
      state,
      '🏪【施設の発生：水没市場】人間の集住が進み、潮珀と塩貨を扱う市場が常設化しました。',
      'text-cyan-200'
    );
  }
  if (!fa.workshop && state.chronicleEntries.length >= 1 && humansNow.length >= 3) {
    fa.workshop = true;
    appendWorldLog(
      state,
      '⚒️【施設の発生：量産品工房】偉人の遺物の量産が始まり、工房が立ち上がりました。',
      'text-violet-200'
    );
  }
  if (!fa.clinic && humansNow.some((a) => a.saltLevel >= 25)) {
    fa.clinic = true;
    appendWorldLog(
      state,
      '🩺【施設の発生：塩剥ぎ診療所】半塩化に苦しむ者が現れ、結晶を剥ぐ診療所が開かれました。',
      'text-rose-200'
    );
    emergeCulture(
      state,
      'salt_peelers',
      '塩剥ぎ師',
      '塩化した身体から結晶を剥がす専門職「塩剥ぎ師」が生まれました。'
    );
  }
  if (!fa.bellpost && state.strandedEvents >= 12 && humansNow.length >= 4) {
    fa.bellpost = true;
    appendWorldLog(
      state,
      '🔔【施設の発生：鈴守り詰所】帰還失敗と迷子が重なり、白霧で迷う者を導く鈴守りの詰所が置かれました。',
      'text-emerald-200'
    );
    emergeCulture(
      state,
      'bell_keepers',
      '鈴守り',
      '霧のなかで鈴の音を頼りに人を導く「鈴守り」の作法が文化として定着しました。'
    );
  }
  if (!fa.shrine && state.muteEvents >= 1 && humansNow.length >= 2) {
    fa.shrine = true;
    appendWorldLog(
      state,
      '⛲【施設の発生：霧水の神殿】声を失う者が現れ、霧水で思考を浄化する神殿が整えられました。',
      'text-sky-200'
    );
  }
  if (state.coreMemory >= 700 && humansNow.length >= 5) {
    emergeFaith(
      state,
      'abyssal_circulation',
      '深淵環流教',
      '深海に蓄積した記憶結晶への信仰「深淵環流教」が、海の民と混血のあいだに広がりました。'
    );
  }
  if (state.muteEvents >= 3 && humansNow.length >= 3) {
    emergeFaith(
      state,
      'silent_ridgeline',
      '無言の稜線',
      '声を失い沈黙を選ぶ者たちのあいだに、信仰なき信仰「無言の稜線」が生まれました。'
    );
  }
  if (state.cycleHybridsBorn >= 10) {
    emergeFaith(
      state,
      'dual_poles',
      '双極信仰',
      '海と山の双方を拝する双極信仰が、混血の世代に根づきました。'
    );
  }
}
