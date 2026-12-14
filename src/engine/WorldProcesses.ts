/**
 * 繁殖・文明紀の始まり・反逆者襲撃プロセス
 *
 * 時代の門・主人公の選出・分岐の効果・再分化の期間は持たない（性質定義 1・10）。
 * 偉人は情報の大きさとして創発し（Renown）、再分化は一人ひとりの体の変化として起きる（FateAndMortalityProcessor）。
 */

import { shelterOf } from './Exposure';
import { beginCivilization } from './CivilizationSystem';
import {
  HUMAN_BIRTH_COOLDOWN,
  HUMAN_GESTATION_TICKS,
} from '../data/worldConstants';
import { addFood } from '../models/EcosystemGrid';
import type { SimulationWorldState } from '../models/WorldState';
import { agentsChanged, appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import { resolveBirth } from './Medicine';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { gestationRate, payBirthFood } from './PopulationCarryingCapacity';
import { carryRelicsIntoNewWorld } from './WorldObjects';
import { reportDeed } from './Renown';
import { noteCrossIncident } from './OrganizationSystem';
import { satisfyDesire } from './Desires';
import { ensureBase, settleNewborn } from './Family';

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
  state.maxHumanPop = 1;
  state.cycleHybridsBorn = 0;
  state.cycleConflictsCount = 0;
  beginCivilization(state);
  carryRelicsIntoNewWorld(state);

  appendWorldLog(
    state,
    `🌱【第${state.cycleCount}文明紀の自然創発】静寂を経て生き続けた海と山の民から再び人間が誕生し、新たな歴史の波が始まりました！`,
    'text-emerald-200'
  );
}

/** 生まれた子が母から受け取る食料値 */
const NEWBORN_SATIETY = 40;
/** 難産で母の体力が落ちる量 */
const HARD_BIRTH_ENERGY = 35;

/** Step 3: 異種および人間同士の繁殖処理（休眠明けの新文明着火トリガーを兼ねる） */
export function processReproduction(state: SimulationWorldState, rng: SeededRandom): boolean {

  const agentMap = new Map(state.agents.map((a) => [a.id, a]));
  const newBorns: WorldAgent[] = [];
  let newCivilizationStarted = false;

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

      // 懐胎は女性が担う。身ごもるには伴侶がそばにいる必要があるが、一度身ごもれば離れて働いていても胎は育つ。
      // 子を持てる年齢を過ぎた女性は新たに身ごもらない
      const mother = a.sex === 'female' ? a : p;
      const father = mother === a ? p : a;
      // 子を成す前に拠点（子の領域の住処）を用意する。拠点が整うまで懐胎しない（Family）
      const conceiving = dist < 0.085 && mother.isFertile && (mother.gestationTimer > 0 || a.sex === p.sex || !(isCross || a.species === 'human') || ensureBase(state, mother, father));
      if (a.sex !== p.sex && (mother.gestationTimer > 0 || conceiving)) {
        // 胎の子は母本人の食料値で育つ（海・山の民の母は自然から糧を得るので、食料値は満ちたまま）
        const gestation = mother.species === 'human' ? gestationRate(state, mother, mother === a ? p : a) : 1;
        mother.gestationTimer += isCross ? Math.min(1, gestation) : gestation;
        const reqTime = isCross ? 34 : HUMAN_GESTATION_TICKS;

        // 人口に固定の上限はない。食料充足率が下がると懐胎が止まり、人口は糧の釣り合いで自然に収束する
        if (mother.gestationTimer >= reqTime && (isCross || payBirthFood(mother, mother === a ? p : a))) {
          const childX = clamp((a.x + p.x) / 2 + rng.range(-0.02, 0.02), 0.12, 0.88);
          const childY = clamp((a.y + p.y) / 2 + rng.range(-0.02, 0.02), 0.34, 0.60);

          if (isCross) {
            if (state.isDormantEra) {
              activateNewCivilizationFromBirth(state);
              newCivilizationStarted = true;
            }
            const hybrid = new WorldAgent(state.nextId++, 'human', childX, childY, state, rng, a, p);
            newBorns.push(hybrid);
            settleNewborn(state, hybrid, mother, father, true);
            // 海と山の親が我が子の揺りかごに境界の自然から摘んだ生の糧だけを添える（人工保存食は0のまま）
            addFood(mother.larder, 'greens', 2.2);
            state.totalHybridsBorn++;
            reportDeed(state, hybrid, 'birth', 2, `山の民と海の民の間に#${hybrid.id}が産まれた`, {
              alsoAbout: [{ kind: 'person', id: a.id }, { kind: 'person', id: p.id }],
            });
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
            // お産は母体の健康度で決まる（医療職の介助者の習熟が帯域を引き上げる。Medicine）
            const outcome = resolveBirth(state, mother, NEWBORN_SATIETY);
            if (outcome === 'mother_dies' || outcome === 'both_die') {
              mother.energy = 0;
              mother.deathCause = 'childbirth';
            }
            if (outcome === 'hard') mother.energy -= HARD_BIRTH_ENERGY;
            if (outcome !== 'child_dies' && outcome !== 'both_die') {
              const child = new WorldAgent(state.nextId++, 'human', childX, childY, state, rng, a, p);
              settleNewborn(state, child, mother, father, false);
              // 子の最初の糧は母の体から：母の食料値が子へ分けられる（食べられていない母の子は、生まれてすぐ腹を空かせる）。
              // 難産では母の体が子に分けられるものが半分になる
              const given = Math.min(mother.satiety, NEWBORN_SATIETY) * (outcome === 'hard' ? 0.5 : 1);
              mother.satiety -= given;
              child.satiety = given;
              newBorns.push(child);
              // 住まいの中で生まれた子は、その住まいに育つ（住まいの子育ての働き。Exposure）
              if (mother.dwelling && shelterOf(mother) > 0) {
                child.dwelling = mother.dwelling;
                state.necessities.shelteredBirths++;
              }
              // 継がせたい欲（残存欲）は、子が生まれることで満たされる
              satisfyDesire(state, a, 'remain');
              satisfyDesire(state, p, 'remain');
              state.totalHybridsBorn++;
              state.cycleHybridsBorn++;
            } else {
              state.medicalStats.deathsByCause.childbirth++;
            }
            a.cooldown = HUMAN_BIRTH_COOLDOWN;
            p.cooldown = HUMAN_BIRTH_COOLDOWN;
          }
          mother.gestationTimer = 0;
        }
      }
    }
  }

  state.agents.push(...newBorns);
  agentsChanged(state);
  return newCivilizationStarted;
}

/** Step 6: 反逆者化と理不尽な同族襲撃（目撃者の反逆鎮静化） */
export function processRebellionAndAttacks(state: SimulationWorldState): void {
  for (const a of state.agents) {
    if (
      (a.species === 'highlander' || a.species === 'abyssal') &&
      !a.isRebel &&
      a.rebellion >= 60
    ) {
      a.triggerRebellion(state);
      if (a.isRebel) a.rebellion = 45;
    }
  }

  for (const a of state.agents) {
    if (!a.isRebel || a.rebellion < 40 || a.attackCooldown > 0) continue;
    const victim = state.agents.find(
      (v) =>
        v.id !== a.id &&
        v.species === a.species &&
        Math.hypot(v.x - a.x, v.y - a.y) < 0.06
    );
    if (!victim) continue;

    victim.energy = Math.max(1, victim.energy - 12);
    // 海・山の民の傷は、治療を受けうる傷として残る（3種族の社会形成：患者の側も開く）
    if (victim.species !== 'human') victim.lastWoundTick = state.tick;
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

    noteCrossIncident(state, a, victim);
    reportDeed(state, a, 'conflict', 1, `反逆者#${a.id}が同族#${victim.id}を襲った`, {
      alsoAbout: [{ kind: 'person', id: victim.id }],
    });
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
