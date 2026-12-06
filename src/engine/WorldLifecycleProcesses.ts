/**
 * 場所生成・不死融解・世界ループ・施設/文化/信仰創発プロセス（DATA_FLOW.md Step 7〜10 準拠）
 */

import type { Species } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog, createInitialFacilityState } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SeededRandom } from '../utils/prng';
import { emergeCulture, emergeFaith } from './LegendForger';
import { carryRelicsIntoNewWorld } from './NamelessTravelers';

/** Step 7: 海・山の場所からの無上限自然発生 */
export function processPlaceGeneration(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): void {
  const { maxPopulation } = configRepo.getConstants();
  const speciesList: readonly Species[] = ['highlander', 'abyssal'];

  for (const sp of speciesList) {
    const pop = state.agents.filter((a) => a.species === sp).length;
    const due =
      pop < 30
        ? state.tick % 100 === 0
        : pop < 60
          ? state.tick % 200 === 0
          : state.tick % 400 === 0;
    if (due) {
      const y = sp === 'highlander' ? rng.range(0.08, 0.20) : rng.range(0.80, 0.92);
      state.agents.push(new WorldAgent(state.nextId++, sp, rng.range(0.12, 0.88), y, state, rng));
      state.placeGenCount++;
    }
  }

  if (!state.capBreakLogged && state.agents.length > maxPopulation) {
    state.capBreakLogged = true;
    appendWorldLog(
      state,
      '🌊【上限突破】海と山が生み出し続け、世界の個体数がついに上限を超えました。場所ある限り、民は生まれ続けます。',
      'text-cyan-200'
    );
  }
}

/** Step 8: 非伝説の不死個体の長期融解・風化消滅 */
export function processImmortalDissolution(
  state: SimulationWorldState,
  rng: SeededRandom
): void {
  for (let i = state.agents.length - 1; i >= 0; i--) {
    const a = state.agents[i];
    if (!a.isImmortal || a.isLegend) continue;
    if (a.dissolveLimit === undefined) a.dissolveLimit = rng.range(1000, 1700);
    a.dissolveTicks++;
    if (a.dissolveTicks >= a.dissolveLimit) {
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
}

/** Step 9: 第IX期完結後の世界サイクルリセット */
export function processCycleReset(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): boolean {
  if (!state.pendingCycleReset || state.tick < state.cycleResetTick) return false;

  state.pendingCycleReset = false;
  state.cycleCount++;
  state.agents = [];
  for (let s = 0; s < 20; s++) {
    state.agents.push(
      new WorldAgent(
        state.nextId++,
        'highlander',
        rng.range(0.10, 0.90),
        rng.range(0.08, 0.22),
        state,
        rng
      )
    );
  }
  for (let s = 0; s < 20; s++) {
    state.agents.push(
      new WorldAgent(
        state.nextId++,
        'abyssal',
        rng.range(0.10, 0.90),
        rng.range(0.78, 0.94),
        state,
        rng
      )
    );
  }
  state.chronicleEntries = [];
  state.legendStatuses = {};
  state.activeBranchIds.clear();
  state.currentPhaseIdx = 0;
  state.eraName = configRepo.getConstants().initialEraName;
  state.phaseStartTick = state.tick;
  state.nextPhaseTick = state.tick + 240 + Math.floor(rng.range(0, 160));
  state.totalHybridsBorn = 0;
  state.maxHumanPop = 0;
  state.warExhausted = false;
  state.rediffActive = false;
  state.rediffDone = false;
  state.mistBoost = 0;
  state.returnFailBoost = 0;
  state.cultures = {};
  state.faiths = {};
  state.facilityActive = createInitialFacilityState();
  state.statues = [];
  state.ripples = [];
  state.capBreakLogged = false;
  state.selectedId = null;

  appendWorldLog(
    state,
    `♻️【世界サイクル ${state.cycleCount} 開始】海と山だけが残り、新しい歴史が始まります。`,
    'text-white'
  );
  carryRelicsIntoNewWorld(state);
  return true;
}

/** Step 10: 6施設・失敗文化・信仰の創発条件チェック */
export function checkCultureAndFaithEmergence(state: SimulationWorldState): void {
  const fa = state.facilityActive;
  const humansNow = state.agents.filter((a) => a.species === 'human');

  if (!fa.tavern && state.totalHybridsBorn >= 1) {
    fa.tavern = true;
    appendWorldLog(
      state,
      '🍶【施設の発生：半塩の酒場】最初の混血が生まれ、海と山のあいだを行き交う者たちの憩い場が生まれました。',
      'text-amber-200'
    );
  }
  if (fa.tavern && state.totalHybridsBorn >= 3) {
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
  if (!fa.workshop && state.chronicleEntries.length >= 1) {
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
  if (!fa.bellpost && state.strandedEvents >= 12) {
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
  if (!fa.shrine && state.muteEvents >= 1) {
    fa.shrine = true;
    appendWorldLog(
      state,
      '⛲【施設の発生：霧水の神殿】声を失う者が現れ、霧水で思考を浄化する神殿が整えられました。',
      'text-sky-200'
    );
  }
  if (state.coreMemory >= 700) {
    emergeFaith(
      state,
      'abyssal_circulation',
      '深淵環流教',
      '深海に蓄積した記憶結晶への信仰「深淵環流教」が、海の民と混血のあいだに広がりました。'
    );
  }
  if (state.muteEvents >= 3) {
    emergeFaith(
      state,
      'silent_ridgeline',
      '無言の稜線',
      '声を失い沈黙を選ぶ者たちのあいだに、信仰なき信仰「無言の稜線」が生まれました。'
    );
  }
  if (state.totalHybridsBorn >= 10) {
    emergeFaith(
      state,
      'dual_poles',
      '双極信仰',
      '海と山の双方を拝する双極信仰が、混血の世代に根づきました。'
    );
  }
}
