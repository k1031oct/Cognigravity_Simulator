/**
 * 繁殖・特異点創発・再分化・反逆者襲撃プロセス（DATA_FLOW.md Step 3〜6 準拠）
 */

import type { ChronicleEntry, PhaseDefinition } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog, isWarEraActive, isWarPhase } from '../models/WorldState';
import {
  BIRTH_FOOD_COST,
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

/** Step 3: 異種および人間同士の繁殖処理（人間個体数上限でゲート） */
export function processReproduction(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): void {
  const isDeclineEra =
    state.activeBranchIds.has('utopia_architect') ||
    state.activeBranchIds.has('bloodline_tyrant');
  if (isDeclineEra || state.legendStatuses['phase4_done']) return;

  const { humanPopulationCap } = configRepo.getConstants();
  const agentMap = new Map(state.agents.map((a) => [a.id, a]));
  const newBorns: WorldAgent[] = [];
  const isWarEra = isWarEraActive(state);
  const humanPopNow = state.agents.filter((x) => x.species === 'human').length;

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

      if (dist < 0.085) {
        a.gestationTimer++;
        const reqTime = isCross ? 34 : isWarEra ? 78 : 44;

        // 人間同士の出産は潮間帯の糧（foodStock）を消費する。糧が足りなければ出産を見送る。
        // これにより人間人口は上限ではなく、糧の回復速度と消費の釣り合いで自然にピークを迎える（ISSUE-03）
        const fedEnough = isCross || state.foodStock >= BIRTH_FOOD_COST;
        if (
          a.gestationTimer >= reqTime &&
          fedEnough &&
          humanPopNow + newBorns.length < humanPopulationCap
        ) {
          const childX = clamp((a.x + p.x) / 2 + rng.range(-0.02, 0.02), 0.12, 0.88);
          const childY = clamp((a.y + p.y) / 2 + rng.range(-0.02, 0.02), 0.34, 0.60);

          if (isCross) {
            const hybrid = new WorldAgent(state.nextId++, 'human', childX, childY, state, rng, a, p);
            newBorns.push(hybrid);
            state.totalHybridsBorn++;
            if (state.totalHybridsBorn <= 3) {
              appendWorldLog(
                state,
                `👶【第1世代混血誕生】山の民と海の民の交わりから『${hybrid.getOriginLabel()} #${hybrid.id}』が産まれました！`,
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
            newBorns.push(child);
            state.foodStock -= BIRTH_FOOD_COST;
            state.totalHybridsBorn++;
            a.cooldown = isWarEra ? 115 : 55;
            p.cooldown = isWarEra ? 115 : 55;
          }
          a.gestationTimer = 0;
        }
      }
    }
  }

  state.agents.push(...newBorns);
}

/** Step 4: フェーズゲートと特異点（偉人）の創発昇格チェック */
export function checkProceduralEmergence(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): { forged: ChronicleEntry; oldId: number } | null {
  const phaseDef = configRepo.getPhaseByIndex(state.currentPhaseIdx);
  if (!phaseDef) return null;
  const humanCount = countLivingHumans(state);
  if (!isPhaseGateOpen(state, humanCount)) return null;

  const found = findPhaseCandidate(state, phaseDef, humanCount, rng);
  if (!found) return null;
  return promotePhaseLegend(state, configRepo, rng, phaseDef, found);
}

/**
 * 選出済みの候補を偉人へ昇格させ、時代を進めて分岐効果を適用する。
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
  state.nextPhaseTick = state.tick + 240 + Math.floor(rng.range(0, 160));

  applyBranchEffects(selectedBranch.id, oldId, forgedData, state, rng);
  applyBranchCultureHooks(selectedBranch.id, state);

  return { forged: forgedData, oldId };
}

/** Step 5: 第VII期以降の人間再分化（殻の民・風の民）進行 */
export function processRedifferentiation(state: SimulationWorldState): void {
  if (!state.rediffActive && !state.rediffDone) return;
  if (state.tick % 6 !== 0) return;

  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend);
  if (humans.length === 0) {
    if (state.rediffActive) {
      state.rediffActive = false;
      state.rediffDone = true;
      appendWorldLog(
        state,
        '🌗【再分化の完了】人間は殻の民と風の民へ分かれ、人間という種は歴史から姿を消しました。',
        'text-teal-200'
      );
      let witness = state.agents
        .filter((a) => a.formerHuman && !a.isLegend)
        .sort((x, y) => y.age - x.age)[0];
      if (!witness) {
        witness = state.agents
          .filter((a) => !a.isLegend)
          .sort((x, y) => y.age - x.age)[0];
        if (witness) witness.formerHuman = true;
      }
      if (witness) {
        witness.isImmortal = true;
        appendWorldLog(
          state,
          `🌅 個体#${witness.id}が人間の記憶を抱えたまま老いることを止め、「最後の観測者」の種として世界に残りました。`,
          'text-slate-200'
        );
      }
    }
    return;
  }

  const target = humans[0];
  if (target.partnerId !== null) {
    const p = state.agents.find((a) => a.id === target.partnerId);
    if (p) p.partnerId = null;
    target.partnerId = null;
  }
  target.formerHuman = true;
  if (target.heritage >= 0) {
    target.species = 'abyssal';
    target.role = '殻の民(深海同化)';
    target.y = 0.86;
    target.noise = Math.max(target.noise, 40);
  } else {
    target.species = 'highlander';
    target.role = '風の民(山頂昇華)';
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
