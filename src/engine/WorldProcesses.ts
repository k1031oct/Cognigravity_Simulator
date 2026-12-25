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
import { birthBaseOf, ensureBase, settleNewborn } from './Family';
import { birthPre, noteBirth, noteConception, noteCooldownDeferred } from './FamilyMeter';
import { noteBondedEvent, notePairStage } from './IgnitionFunnel';
import { noteCausal } from './EmergenceMeter';
import { foodHeld } from './Trade';
import { BIRTH_FOOD_COST } from './PopulationCarryingCapacity';
import { nearbyAgents } from './InformationPropagation';
import { perceivesPerson } from './InterpreterSense';
import { bumpThreatSpace } from './ThreatSpaceMeter';
import { FORCE_REFERENCE_SIDE_M } from '../models/AgentMotion';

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

/** 子は出産した母の実際の位置にいる。WorldAgent の生成は座標を世界の端（0.05〜0.95）で丸めるので、母の位置そのものへ置く（住まいの記録 homeX/homeY は触らない） */
function placeAtMother(child: WorldAgent, mother: WorldAgent): void {
  child.x = mother.x;
  child.y = mother.y;
}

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
      // 測定のみ（IgnitionFunnel）：伴侶の組の段。条件と副作用（ensureBase）の順はこれまでと同じ
      const pre = isCross ? 'ign:意識直後' : a.species === 'human' && p.species === 'human' ? 'hum' : 'ign:その他の組';
      // そば（near）：伴侶形成の蓄積（AgentInteraction。M-08）と同じ定義。距離 0.085 を同じ k（ワールドの広さとの比）で縮め、
      // そのうえで二人が互いを実際に知覚している（既存の視界 InterpreterSense.perceivesPerson）ときだけ。世界座標の距離だけでは「そば」にしない
      const k = FORCE_REFERENCE_SIDE_M / state.scale.sizeM;
      const inReach = dist < 0.085 * k;
      const motherSees = inReach && perceivesPerson(state, mother, father);
      const fatherSees = inReach && perceivesPerson(state, father, mother);
      const near = inReach && motherSees && fatherSees;
      notePairStage(state, pre, '伴侶の組', 10, a, p);
      // 測定のみ（判断へ戻さない）：旧定義（世界座標の dist < 0.085、k なし・知覚なし）でそばだった延べTick と、新しい定義の距離内で知覚が落ちた内訳
      if (dist < 0.085) noteCausal(state, `${pre}:伴侶:旧定義のそば（dist<0.085・kなし・知覚なし）`);
      if (inReach) {
        noteCausal(state, `${pre}:伴侶:距離内（0.085×k）`);
        if (!near) noteCausal(state, `${pre}:伴侶:距離内で知覚が${!motherSees && !fatherSees ? '両方向なし' : motherSees ? '片方向だけ（母だけ知覚）' : '片方向だけ（父だけ知覚）'}`);
      }
      if (near) notePairStage(state, pre, '伴侶:そばにいる', 11, a, p);
      if (near && mother.isFertile) notePairStage(state, pre, '伴侶:母が子を持てる年齢', 12, a, p);
      // 新しく身ごもるのは、そばにいて子を持てる年齢の時だけ。異種の組（意識直後の山の民と海の民）は伴侶が年齢前に成り立つので、
      // 双方が子を持てる年齢になるのを待つ（canConceiveWith 相当）。人間同士はこれまでどおり母の年齢だけを見る。始まった胎の育ちは止めない
      const ageOk = mother.isFertile && (!isCross || father.isFertile);
      if (near && ageOk && isCross) notePairStage(state, pre, '伴侶:双方子を持てる年齢', 12.5, a, p);
      if (near && isCross && mother.gestationTimer <= 0 && !ageOk) noteCausal(state, `${pre}:伴侶:そばにいるが年齢前で懐胎を待つTick`);
      let conceiving = false;
      if (near && ageOk) {
        if (mother.gestationTimer > 0 || a.sex === p.sex || !(isCross || a.species === 'human')) conceiving = true;
        else if (mother.cooldown > 0) {
          // 母本人の出産後の間隔（cooldown。HUMAN_BIRTH_COOLDOWN。異種の出生後も同じ）が終わるまで、新しい懐胎は始まらない（始まっている胎は上の分岐で止めない）。
          // 父の cooldown は見ない：胎を担い出産で身体が変わるのは母であり、cooldown の他の消費者（新しい伴侶の関係蓄積）は新しい相手との成立の条件だったため
          conceiving = false;
          noteCooldownDeferred(state, mother, father);
        } else {
          conceiving = ensureBase(state, mother, father);
          // 異種の組：拠点が整えば、その拠点が二人の戻る場所になる
          if (conceiving && isCross && mother.dwelling) {
            for (const x of [mother, father]) {
              x.bondX = mother.dwelling.x;
              x.bondY = mother.dwelling.y;
              x.bondSet = true;
            }
          }
          noteCausal(state, `${pre}:${conceiving ? '拠点が整った' : '拠点不足で懐胎が延びた'}`);
          if (conceiving) notePairStage(state, pre, '伴侶:拠点', 13, a, p);
        }
      }
      if (a.sex !== p.sex && (mother.gestationTimer > 0 || conceiving)) {
        // 胎の子は母本人の食料値で育つ（海・山の民の母は自然から糧を得るので、食料値は満ちたまま）
        const gestation = mother.species === 'human' ? gestationRate(state, mother, mother === a ? p : a) : 1;
        if (mother.gestationTimer <= 0) {
          if (gestation > 0) {
            notePairStage(state, pre, '懐胎', 14, a, p);
            noteConception(state, isCross ? 'hybrid' : 'pure', mother, father, birthBaseOf(mother, father).d);
            if (isCross) noteBondedEvent(state, a, p, 'conceived');
          }
          else noteCausal(state, `${pre}:食料・子の飢えで懐胎が進まないTick`);
        }
        mother.gestationTimer += isCross ? Math.min(1, gestation) : gestation;
        // 異種の組も人間と同じ長さ（約9か月）
        const reqTime = HUMAN_GESTATION_TICKS;

        // 人口に固定の上限はない。食料充足率が下がると懐胎が止まり、人口は糧の釣り合いで自然に収束する
        const birthFoodBefore = isCross ? 0 : foodHeld(mother) + foodHeld(mother === a ? p : a);
        const metered = birthPre(mother, father);
        if (mother.gestationTimer >= reqTime && (isCross || payBirthFood(state, mother, mother === a ? p : a))) {
          if (!isCross) {
            const paid = birthFoodBefore - foodHeld(mother) - foodHeld(mother === a ? p : a);
            noteCausal(state, `${pre}:出産時の食料支払い`, paid);
            noteCausal(state, `${pre}:${paid >= BIRTH_FOOD_COST - 1e-6 ? '出産時の食料を払えた' : '出産時の食料が足りなかった（出産は進む）'}`);
          }

          if (isCross) {
            if (state.isDormantEra) {
              activateNewCivilizationFromBirth(state);
              newCivilizationStarted = true;
            }
            // 子は出産した母の実際の位置で生まれる（両親の中点・乱数・子の領域への丸め・拠点への置き直しで動かさない）
            const hybrid = new WorldAgent(state.nextId++, 'human', mother.x, mother.y, state, rng, a, p);
            placeAtMother(hybrid, mother);
            newBorns.push(hybrid);
            settleNewborn(state, hybrid, mother, father, true);
            // 出生で食料は増やさない（保証食料・無からの糧を置かない）。新生児の食料値は WorldAgent の既定のまま
            state.totalHybridsBorn++;
            noteCausal(state, 'ign:混血出生');
            noteBondedEvent(state, a, p, 'born');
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
            // 伴侶関係と周期（cycleState）は出産の台本で切らない。残留は帰ろうとして届かなかった結果としてだけ起きる。
            // 出産後の間隔（2年。人間と同じ）は、母本人の次の懐胎の条件として働く（上）
            a.cooldown = HUMAN_BIRTH_COOLDOWN;
            p.cooldown = HUMAN_BIRTH_COOLDOWN;
            noteBirth(state, 'hybrid', mother, father, hybrid, metered, birthBaseOf(mother, father));
          } else if (a.species === 'human') {
            // お産は母体の健康度で決まる（医療職の介助者の習熟が帯域を引き上げる。Medicine）
            const outcome = resolveBirth(state, mother, NEWBORN_SATIETY);
            noteCausal(state, `hum:お産:${outcome}`);
            if (outcome === 'mother_dies' || outcome === 'both_die') {
              mother.energy = 0;
              mother.deathCause = 'childbirth';
            }
            if (outcome === 'hard') mother.energy -= HARD_BIRTH_ENERGY;
            if (outcome !== 'child_dies' && outcome !== 'both_die') {
              const child = new WorldAgent(state.nextId++, 'human', mother.x, mother.y, state, rng, a, p);
              placeAtMother(child, mother);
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
              // 混血の誕生（累計）の欄は人間同士の出生でも増える（これまでどおり）。測定では分けて数える
              state.totalHybridsBorn++;
              noteCausal(state, a.species === 'human' && p.species === 'human' ? 'hum:出生' : 'ign:その他の組の出生');
              state.cycleHybridsBorn++;
              noteBirth(state, 'pure', mother, father, child, metered, birthBaseOf(mother, father));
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

/** 反逆者の襲う距離・目撃者の距離（以前の値のまま） */
const ATTACK_R = 0.06;
const WITNESS_R = 0.09;

/** 反逆者 a がいま知覚している同族のうち、ATTACK_R の内でいちばん近い人（同じ近さなら id の小さい人） */
function rebelTarget(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  let best: WorldAgent | null = null;
  let bd = Infinity;
  let unseen = false;
  for (const v of nearbyAgents(state, a.x, a.y, ATTACK_R)) {
    if (v.id === a.id || v.species !== a.species) continue;
    const d = Math.hypot(v.x - a.x, v.y - a.y);
    if (d >= ATTACK_R) continue;
    if (!perceivesPerson(state, a, v)) {
      unseen = true;
      continue;
    }
    if (d < bd || (d === bd && best && v.id < best.id)) {
      best = v;
      bd = d;
    }
  }
  if (best) bumpThreatSpace(state, '反逆者の襲撃:知覚した同族を襲った');
  else if (unseen) bumpThreatSpace(state, '反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった）');
  return best;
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
    // 襲う相手は、反逆者本人がいま知覚している（既存の人の視界）同族のうち、0.06 の内でいちばん近い人。世界の一覧の先頭の人は選ばない（2026-12-20 脅威・空間の塊）
    const victim = rebelTarget(state, a);
    // 既に命の尽きた人（致命打）は、襲撃の下限 1 で息を吹き返さない
    if (!victim || victim.energy <= 0) continue;

    victim.energy = Math.max(1, victim.energy - 12);
    // 海・山の民の傷は、治療を受けうる傷として残る（3種族の社会形成：患者の側も開く）
    if (victim.species !== 'human') victim.lastWoundTick = state.tick;
    if (victim.species === 'abyssal') victim.noise = clamp(victim.noise + 6, 0, 100);
    else victim.etherealness = clamp(victim.etherealness + 6, 0, 100);

    a.rebellion = Math.max(0, a.rebellion - 15);
    a.attackCooldown = 40;

    // 目撃者：0.09 の内で、襲う者か襲われた者をいま実際に知覚している海・山の民だけが、目の前の理不尽を見て鎮まる
    for (const b of nearbyAgents(state, a.x, a.y, WITNESS_R)) {
      if (b.id === a.id || (b.species !== 'highlander' && b.species !== 'abyssal') || Math.hypot(b.x - a.x, b.y - a.y) >= WITNESS_R) continue;
      if (!perceivesPerson(state, b, a) && !perceivesPerson(state, b, victim)) {
        bumpThreatSpace(state, '反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ）');
        continue;
      }
      b.rebellion = Math.max(0, b.rebellion - 8);
      bumpThreatSpace(state, '反逆者の襲撃:目撃して鎮まった（延べ）');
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
