/**
 * 繁殖・主人公選出型創発・再分化・反逆者襲撃プロセス（DATA_FLOW.md v3.5 Step 3〜6 準拠）
 */

import { beginCivilization, localStrainOf, STEADY_LOCAL_STRAIN, ENCLAVE_MAX_FOLK } from './CivilizationSystem';
import type { ChronicleEntry, PhaseDefinition } from '../models/types';
import {
  HUMAN_BIRTH_COOLDOWN,
  HUMAN_BIRTH_COOLDOWN_WAR,
  HUMAN_GESTATION_TICKS,
  HUMAN_GESTATION_WAR_TICKS,
} from '../data/worldConstants';
import { addFood } from '../models/EcosystemGrid';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog, isWarEraActive, isWarPhase } from '../models/WorldState';
import {
  REDIFF_PULL_BASE,
  REDIFF_PULL_HERITAGE,
  WAR_EXHAUSTION_HUMAN_FLOOR,
  WAR_RESUME_HUMAN_COUNT,
} from '../data/worldConstants';
import { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import {
  applyBranchCultureHooks,
  applyBranchEffects,
  emergeCulture,
  forgeProceduralLegendData,
} from './LegendForger';
import { countLivingHumans, findPhaseCandidate, isPhaseGateOpen } from './PhaseGate';
import type { PhaseCandidate } from './PhaseGate';
import { humanGestationRate, payBirthFood } from './PopulationCarryingCapacity';
import { economyOf, withAgentEconomy } from './LocalEconomy';

/**
 * Step 1b: 戦乱期の前線疲弊（創発的な一時停戦）を更新する。
 * 人間が第V期ゲート条件（8人）を割ると前線を維持できず戦火が止み、人口が回復すると再燃する。
 * これにより「戦乱で人間が減りすぎて第V期の偉人が永久に現れない」デッドロックを防ぐ。
 */
export function updateWarExhaustion(state: SimulationWorldState): void {
  if (!isWarPhase(state)) {
    state.warExhausted = false;
    return;
  }
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend).length;
  if (!state.warExhausted && humans < WAR_EXHAUSTION_HUMAN_FLOOR) {
    state.warExhausted = true;
    appendWorldLog(
      state,
      `🕊️【前線疲弊】戦う人間がわずか${humans}人となり、前線は維持できなくなりました。戦火は一時的に止み、潮間帯に静けさが戻ります。`,
      'text-slate-200'
    );
  } else if (state.warExhausted && humans >= WAR_RESUME_HUMAN_COUNT) {
    state.warExhausted = false;
    appendWorldLog(
      state,
      `⚔️【戦火再燃】人間が${humans}人まで戻り、忘れられかけた憎しみが再び前線を形づくりました。`,
      'text-rose-300'
    );
  }
}

/**
 * 原初静寂期明けに自然な混血誕生をトリガーとして次代文明紀（Cycle + 1）を起動する
 */
function activateNewCivilizationFromBirth(state: SimulationWorldState): void {
  if (state.chronicleEntries.length > 0) {
    state.archivedChronicles.push(...state.chronicleEntries);
  }
  state.chronicleEntries = [];
  state.cycleCount++;
  state.isDormantEra = false;
  state.awakeningLogged = false;
  state.currentPhaseIdx = 0;
  state.activeBranchIds.clear();
  state.maxHumanPop = 1;
  state.cycleHybridsBorn = 0;
  state.cycleConflictsCount = 0;
  beginCivilization(state);
  state.eraName = `第II期（第${state.cycleCount}文明紀）：再来せし交わりと新世代の誕生`;
  state.phaseStartTick = state.tick;
  state.phasePeakHumans = 0;
  state.eraTension = 0;

  for (const a of state.agents) {
    a.chargeBase = a.scaleCharge;
  }

  appendWorldLog(
    state,
    `🌱【第${state.cycleCount}文明紀の自然創発】静寂を経て生き続けた海と山の民から再び人間が誕生し、新たな歴史の波が始まりました！`,
    'text-emerald-200'
  );
}

/** Step 3: 異種および人間同士の繁殖処理（休眠明けの新文明着火トリガーを兼ねる） */
export function processReproduction(
  state: SimulationWorldState,
  _configRepo: WorldConfigRepository,
  rng: SeededRandom
): boolean {
  const isDeclineEra =
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant');
  // 静寂期に子を産むのは、隠れ里の遺民だけ
  const primordial = state.legendStatuses['phase4_done'] === true;
  const enclaveFolk = state.civ.enclave ? state.agents.filter((x) => x.holdout).length : 0;

  const agentMap = new Map(state.agents.map((a) => [a.id, a]));
  const newBorns: WorldAgent[] = [];
  const isWarEra = isWarEraActive(state);
  let newCivilizationStarted = false;
  // 食料充足率による懐胎の進み（v3_5.md 第4節）。傾斜配給後に女性と子どもが感じる局面で決まり、
  // 人間同士は豊穣期1.3倍・緊縮期以下で停止。
  // 海・山の民の異種交配も、生まれる子を養えない緊縮期以下では進まない（豊穣による加速はない）。
  const humanGestation = humanGestationRate(state.maternalFoodRegime);

  for (const a of state.agents) {
    if (a.partnerId === null) continue;
    const p = agentMap.get(a.partnerId);
    if (!p) {
      a.partnerId = null;
      a.gestationTimer = 0;
      continue;
    }

    if (a.id < p.id) {
      const dist = Math.hypot(a.x - p.x, a.y - p.y);
      const isCross = a.species !== p.species;
      // 衰退期に子を産み続けられるのは、歪みの小さい場所で暮らす人間の伴侶だけ（CivilizationSystem）
      const enclavePair = a.holdout && p.holdout;
      // 隠れ里は小さな里のまま、人の数を保つだけ子を持つ
      if (enclavePair && enclaveFolk >= ENCLAVE_MAX_FOLK) continue;
      if (primordial && !enclavePair) continue;
      if (isDeclineEra && !enclavePair && (isCross || a.species !== 'human' || localStrainOf(state, a) >= STEADY_LOCAL_STRAIN)) continue;

      // 懐胎は女性が担う。身ごもるには伴侶がそばにいる必要があるが、一度身ごもれば離れて働いていても胎は育つ。
      // 子を持てる年齢を過ぎた女性は新たに身ごもらない
      const mother = a.sex === 'female' ? a : p;
      const conceiving = dist < 0.085 && mother.isFertile;
      if (a.sex !== p.sex && (mother.gestationTimer > 0 || conceiving)) {
        // 自分の倉庫を持つ集落・街の母は、その領域の食料事情で懐胎が進む（LocalEconomy）
        const motherEcon = economyOf(state, mother);
        const gestation =
          motherEcon === state ? humanGestation : humanGestationRate(motherEcon.maternalFoodRegime);
        mother.gestationTimer += isCross ? Math.min(1, gestation) : gestation;
        const reqTime = isCross ? 34 : isWarEra ? HUMAN_GESTATION_WAR_TICKS : HUMAN_GESTATION_TICKS;

        // 人口に固定の上限はない。食料充足率が下がると懐胎が止まり、人口は糧の釣り合いで自然に収束する
        if (mother.gestationTimer >= reqTime && (isCross || withAgentEconomy(state, mother, () => payBirthFood(state)))) {
          const childX = clamp((a.x + p.x) / 2 + rng.range(-0.02, 0.02), 0.12, 0.88);
          const childY = clamp((a.y + p.y) / 2 + rng.range(-0.02, 0.02), 0.34, 0.60);

          if (isCross) {
            if (state.isDormantEra) {
              activateNewCivilizationFromBirth(state);
              newCivilizationStarted = true;
            }
            const hybrid = new WorldAgent(state.nextId++, 'human', childX, childY, state, rng, a, p);
            newBorns.push(hybrid);
            // 海と山の親が我が子の揺りかごに境界の自然から摘んだ生の糧だけを添える（人工保存食は0のまま）
            addFood(economyOf(state, mother).warehouse, 'greens', 2.2);
            state.totalHybridsBorn++;
            state.cycleHybridsBorn++;
            if (state.cycleHybridsBorn <= 2) {
              appendWorldLog(
                state,
                `👶【混血誕生】山の民と海の民の交わりから『${hybrid.getOriginLabel()} #${hybrid.id}』が産まれました！`,
                'text-pink-400'
              );
            }
            a.partnerId = null;
            p.partnerId = null;
            a.cycleState = 'stranded';
            p.cycleState = 'stranded';
            a.cooldown = 70;
            p.cooldown = 70;
          } else if (a.species === 'human') {
            const child = new WorldAgent(state.nextId++, 'human', childX, childY, state, rng, a, p);
            child.holdout = enclavePair;
            newBorns.push(child);
            state.totalHybridsBorn++;
            state.cycleHybridsBorn++;
            a.cooldown = isWarEra ? HUMAN_BIRTH_COOLDOWN_WAR : HUMAN_BIRTH_COOLDOWN;
            p.cooldown = isWarEra ? HUMAN_BIRTH_COOLDOWN_WAR : HUMAN_BIRTH_COOLDOWN;
          }
          mother.gestationTimer = 0;
        }
      }
    }
  }

  state.agents.push(...newBorns);
  return newCivilizationStarted;
}

/**
 * 再分化完了または自然消滅完了時に「最後の観測者」の種となる証人個体を確保する
 */
function ensureFinalWitnessSeed(state: SimulationWorldState): void {
  const existingImmortalNonLegend = state.agents.find((a) => !a.isLegend && a.isImmortal);
  let witness = state.agents
    .filter((a) => a.formerHuman && !a.isLegend)
    .sort((x, y) => y.age - x.age)[0];
  if (!witness && !existingImmortalNonLegend) {
    witness = state.agents
      .filter((a) => !a.isLegend)
      .sort((x, y) => y.age - x.age)[0];
    if (witness) witness.formerHuman = true;
  }
  if (witness && !witness.isImmortal) {
    witness.isImmortal = true;
    appendWorldLog(
      state,
      `🌅 個体#${witness.id}が人間の記憶を抱えたまま老いることを止め、「最後の観測者」の種として世界に残りました。`,
      'text-slate-200'
    );
  }
}

/** Step 4: 主人公選出ファースト方式による特異点（偉人）の創発昇格チェック */
export function checkProceduralEmergence(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): { forged: ChronicleEntry; oldId: number } | null {
  if (state.isDormantEra) return null;
  const phaseDef = configRepo.getPhaseByIndex(state.currentPhaseIdx);
  if (!phaseDef) return null;
  const humanCount = countLivingHumans(state);
  if (!isPhaseGateOpen(state, humanCount)) return null;

  // 第VI期後に人間が全員自然寿命で消滅済みの場合、第VII期を自然通過して第VIII期へ接続する
  // （小さな文明紀で最盛期が10人に届かなかった場合も、人がいなくなれば同じく先へ進む）
  if (state.currentPhaseIdx === 4 && humanCount === 0) {
    state.rediffActive = false;
    state.rediffDone = true;
    ensureFinalWitnessSeed(state);
    state.currentPhaseIdx = 5;
    return null;
  }

  const found = findPhaseCandidate(state, phaseDef, humanCount, rng);
  if (!found) return null;
  return promotePhaseLegend(state, configRepo, rng, phaseDef, found);
}

/**
 * 選出済みの主人公を偉人へ昇格させ、時代を進めて分岐効果を適用する。
 * 種族は問わない（例：人間がガレンとなっても炉心潜行の結末は同じく機能する）。
 */
export function promotePhaseLegend(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom,
  phaseDef: PhaseDefinition,
  found: PhaseCandidate
): { forged: ChronicleEntry; oldId: number } {
  const candidate = found.candidate;
  const selectedBranch = found.branch;

  const forgedData = forgeProceduralLegendData(
    candidate,
    phaseDef,
    selectedBranch,
    state,
    configRepo,
    rng
  );
  const oldId = candidate.id;
  candidate.promoteToProceduralLegend(forgedData, state);

  state.currentPhaseIdx++;
  state.activeBranchIds.add(selectedBranch.id);
  state.chronicleEntries.push(forgedData);
  state.eraName = selectedBranch.eraTitle;

  for (const a of state.agents) {
    a.chargeBase = a.scaleCharge;
  }
  state.phaseStartTick = state.tick;
  state.phasePeakHumans = countLivingHumans(state);
  state.eraTension = 0;

  applyBranchEffects(selectedBranch.id, oldId, forgedData, state, rng);
  applyBranchCultureHooks(selectedBranch.id, state);

  return { forged: forgedData, oldId };
}

/** Step 5: 第VII期以降の人間再分化（殻の民・風の民）進行 */
export function processRedifferentiation(state: SimulationWorldState): void {
  if (!state.rediffActive && !state.rediffDone) return;

  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.holdout);
  if (humans.length === 0) {
    if (state.rediffActive) {
      state.rediffActive = false;
      state.rediffDone = true;
      appendWorldLog(
        state,
        '🌗【再分化の完了】人間は殻の民と風の民へ分かれ、人間という種は一度歴史から姿を消しました。',
        'text-teal-200'
      );
      ensureFinalWitnessSeed(state);
    }
    return;
  }

  // 一人ひとりが海・山へ還る引力を積み上げ、血筋の偏った者（純血に近い者）ほど早く還る
  const target = humans.find((h) => {
    h.rediffPull += REDIFF_PULL_BASE + Math.abs(h.heritage) * REDIFF_PULL_HERITAGE;
    return h.rediffPull >= 1;
  });
  if (!target) return;
  if (target.partnerId !== null) {
    const p = state.agents.find((a) => a.id === target.partnerId);
    if (p) p.partnerId = null;
    target.partnerId = null;
  }
  target.formerHuman = true;
  target.job = null;
  // 人間の貨幣と所有物を手放して元の海・山へ還る
  target.wealth = 0;
  target.hasGloves = false;
  // 不死の結晶兵は結晶の呪いを抱えたまま海・山へ移る（役割は残り、永劫残骸ルートの担い手になりうる）
  const isCrystal = target.role === '不死の結晶兵';
  if (target.heritage >= 0) {
    target.species = 'abyssal';
    if (!isCrystal) target.role = '殻の民(深海同化)';
    target.y = 0.86;
    target.noise = Math.max(target.noise, 40);
  } else {
    target.species = 'highlander';
    if (!isCrystal) target.role = '風の民(山頂昇華)';
    target.y = 0.14;
    target.etherealness = Math.max(target.etherealness, 30);
  }
  target.cycleState = 'home';
  emergeCulture(
    state,
    'second_birthday',
    '二度目の誕生日',
    '再分化した者たちは、人間として生まれた日とは別に「二度目の誕生日」を祝うようになりました。'
  );
}

/** Step 6: 反逆者化と理不尽な同族襲撃（目撃者の反逆鎮静化） */
export function processRebellionAndAttacks(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (
      (a.species === 'highlander' || a.species === 'abyssal') &&
      !a.isRebel &&
      !a.isLegend &&
      a.rebellion >= 60
    ) {
      a.triggerRebellion(state);
      if (a.isRebel) a.rebellion = 45;
    }
  }

  for (const a of state.agents) {
    if (!a.isRebel || a.isLegend || a.rebellion < 40 || a.attackCooldown > 0) continue;
    const victim = state.agents.find(
      (v) =>
        v.id !== a.id &&
        v.species === a.species &&
        !v.isLegend &&
        Math.hypot(v.x - a.x, v.y - a.y) < 0.06
    );
    if (!victim) continue;

    victim.energy = Math.max(1, victim.energy - 12);
    if (victim.species === 'abyssal') victim.noise = clamp(victim.noise + 6, 0, 100);
    else victim.etherealness = clamp(victim.etherealness + 6, 0, 100);

    a.rebellion = Math.max(0, a.rebellion - 15);
    a.attackCooldown = 40;

    for (const b of state.agents) {
      if (
        b.id !== a.id &&
        (b.species === 'highlander' || b.species === 'abyssal') &&
        Math.hypot(b.x - a.x, b.y - a.y) < 0.09
      ) {
        b.rebellion = Math.max(0, b.rebellion - 8);
      }
    }

    if (state.tick - state.lastAttackLogTick > 60) {
      state.lastAttackLogTick = state.tick;
      appendWorldLog(
        state,
        `⚔️【反逆者の襲撃】反逆者#${a.id}が同族#${victim.id}を襲いました。その場にいた者たちの反逆思想は、目の前の理不尽を前に静まっていきます。`,
        'text-red-300'
      );
    }
  }
}
