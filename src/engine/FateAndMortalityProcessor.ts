/**
 * 偉人の結末確定・連続生態系の死生/再出現・環境メンテナンス処理（DATA_FLOW.md v3.5 Step 11 準拠）
 */

import type { SimulationWorldState } from '../models/WorldState';
import { preservedFoodTotal } from '../models/EcosystemGrid';
import { appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { scaleCount } from '../data/worldScale';
import { concludeWithNamelessTravelers } from './NamelessTravelers';
import { engraveSaltStatue } from './RecordedMedia';
import { announceLegendFate } from './InformationSituations';
import { DENSE_MIST, SAND_BASE_EROSION, SAND_DENSE_MIST_EROSION, STRONG_WIND } from '../data/informationChannels';
import {
  KIRIMIZU_EVAPORATION,
  MIST_CONDENSATION,
  NATIVE_REBIRTH_CAPACITY,
  TIDAL_VEIN_RATE,
  VEIN_TIDAL_EROSION,
} from '../data/worldConstants';

/** 海・山の民が死んだ時、空きに応じて生まれ直す力を溜め、満ちていれば1体が生まれ直す */
function accumulateRebirth(state: SimulationWorldState, species: 'highlander' | 'abyssal'): boolean {
  const pop = state.agents.filter((x) => x.species === species && x.legendState !== 'remnant').length;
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

/**
 * 最後の観測者が目を閉じる時：人の営みの痕跡（稼働する施設・塩像）がすべて自然へ還り、
 * もう見届けるものが残っていない時（固定の寿命は持たない）。
 */
function hasWitnessedEverything(state: SimulationWorldState): boolean {
  const anyFacility = Object.values(state.facilityActive).some((v) => v);
  return !anyFacility && state.statues.length === 0 && preservedFoodTotal(state.warehouse) <= 0.1;
}

/**
 * Step 11a: 偉人の結末確定と一般個体の寿命・死・環境収容力連動の再出現を処理する
 */
export function processLifeCycleAndFates(
  state: SimulationWorldState,
  rng: SeededRandom,
  isWarEra: boolean
): void {
  for (let i = state.agents.length - 1; i >= 0; i--) {
    const a = state.agents[i];
    if (!a) continue;

    if (a.isLegend && a.legendState === 'active' && a.legendEntryId) {
      const entry = state.chronicleEntries.find((e) => e.entryId === a.legendEntryId);

      if (a.fateType === 'core_melt' && a.y >= 0.94) {
        state.legendStatuses[a.legendEntryId] = 'completed';
        state.naturalDeaths++;
        if (entry) {
          entry.fateOutcomeText = `【結末：炉心溶解（Tick ${state.tick}）】深海最深部の熱水炉心へ到達し、胸の潮珀が溶けて満面の笑みで風化消滅した。永きにわたる未完の過程がここに完結した。`;
        }
        appendWorldLog(
          state,
          `⚔️【偉人の結末：${a.name}】深海最深部の炉心に到達し、胸の結晶が溶解して笑顔で消えました。`,
          'text-rose-300'
        );
        state.agents.splice(i, 1);
        continue;
      }

      const lifeEnded =
        a.fateType === 'final_shore' ? hasWitnessedEverything(state) : a.age >= a.maxAge;
      if (a.fateType !== 'core_melt' && lifeEnded) {
        if (a.fateType === 'salt_statue_remnant') {
          a.legendState = 'remnant';
          a.remnantTicks = 0;
          a.role = '塩像遺物(残留)';
          state.legendStatuses[a.legendEntryId] = 'remnant';
          state.statues.push({ x: a.x, y: a.y });
          if (entry) {
            entry.fateOutcomeText = `【結末：塩像遺物化（Tick ${state.tick}）】死を許されず蒼白い潮珀の彫像となり、境界の礎石として残留した。後の世代にもその姿と磁場を残し続ける。`;
          }
          appendWorldLog(
            state,
            `🗿【偉人の結末：${a.name}】全身が蒼白い塩の彫像となり、遺物として残留しました。`,
            'text-amber-300'
          );
          announceLegendFate(state, a, `${a.name}が塩の彫像になった`);
        } else if (a.fateType === 'abyss_crystal_remnant') {
          a.legendState = 'remnant';
          a.remnantTicks = 0;
          a.y = 0.88;
          a.role = '深海結晶遺物(残留)';
          state.legendStatuses[a.legendEntryId] = 'remnant';
          if (entry) {
            entry.fateOutcomeText = `【結末：深海結晶化（Tick ${state.tick}）】深海の底で巨大な記憶結晶となり、周囲へ強い偏差の磁場を放ち続けた。沈黙の海底に刻まれた記憶は長く残った。`;
          }
          appendWorldLog(
            state,
            `💎【偉人の結末：${a.name}】深海の底で記憶結晶となり残留しました。`,
            'text-sky-300'
          );
          announceLegendFate(state, a, `${a.name}が深海の記憶結晶になった`);
        } else if (a.fateType === 'fade_mountain') {
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.naturalDeaths++;
          if (entry) {
            entry.fateOutcomeText = `【結末：沈黙の老衰（Tick ${state.tick}）】白霧の山麓へ退き、言葉を発さず静かに息を引き取った。言葉の檻と自由の狭間を生きた生涯の幕が静かに下りた。`;
          }
          appendWorldLog(
            state,
            `🕊️【偉人の結末：${a.name}】白霧の山麓で沈黙のうちに寿命を迎えました。`,
            'text-amber-200'
          );
          state.agents.splice(i, 1);
        } else if (a.fateType === 'wind_dispersal') {
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.dispersedCount++;
          state.naturalDeaths++;
          if (entry) {
            entry.fateOutcomeText = `【結末：山頂への風化（Tick ${state.tick}）】白霧の山頂へ歩き出し、一陣の風となって消えた。名前も痕跡も手放したその姿は、山の静寂へと溶け込んでいった。`;
          }
          appendWorldLog(
            state,
            `🍃【偉人の結末：${a.name}】白霧の山頂へ歩き出し、風化して消えました。`,
            'text-emerald-300'
          );
          state.agents.splice(i, 1);
        } else if (a.fateType === 'peaceful_end') {
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.naturalDeaths++;
          if (entry) {
            entry.fateOutcomeText = `【結末：穏やかな終焉（Tick ${state.tick}）】戦後の海辺で言葉のない孤児たちに見守られ穏やかに寿命を迎えた。静かな波音の中で一つの時代が落ち着きを取り戻した。`;
          }
          appendWorldLog(
            state,
            `🤍【偉人の結末：${a.name}】戦後の海辺で穏やかに寿命を迎えました。`,
            'text-fuchsia-300'
          );
          state.agents.splice(i, 1);
        } else if (a.fateType === 'lonely_control') {
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.naturalDeaths++;
          if (entry) {
            entry.fateOutcomeText = `【結末：制御室の孤独死（Tick ${state.tick}）】無人化していく都市の制御室で数式を解き続けながら孤独死した。整いすぎた静けさの中で、最後の問いだけが宙に残された。`;
          }
          appendWorldLog(
            state,
            `🏛️【偉人の結末：${a.name}】無人化する制御室で孤独死しました。`,
            'text-purple-300'
          );
          state.agents.splice(i, 1);
        } else if (a.fateType === 'final_shore') {
          // v3.5 バイオリズム化: 山・海の民をワイプせず、観測者自身のみが退場し世界は原初静寂の呼吸へ入る
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.legendStatuses['phase4_done'] = true;
          state.naturalDeaths++;
          state.eraName = '第IX期：原初の二元坩堝（静寂の呼吸）';
          const travelersText = concludeWithNamelessTravelers(state, a);
          if (entry) {
            entry.fateOutcomeText = `【結末：一文明紀の完結（Tick ${state.tick}）】波打ち際で目を閉じ、第${state.cycleCount}文明紀の歴史に幕を下ろした。海と山の民は変わらず息づき、世界は次の交わりの季節まで静かな呼吸を続ける。${travelersText}`;
          }
          state.agents.splice(i, 1);
          state.isDormantEra = true;
          state.dormantStartTick = state.tick;
          state.dormantGenerationIds = state.agents
            .filter((x) => !x.isLegend && x.legendState !== 'remnant')
            .map((x) => x.id);
          state.awakeningLogged = false;
          appendWorldLog(
            state,
            `🌅【第${state.cycleCount}文明紀の完結：${a.name}の死】最後の観測者が目を閉じ、人間文明は土と潮へ還りました。海と山の民はそのまま生き続け、静かな季節が巡ります。`,
            'text-white'
          );
          continue;
        }
        continue;
      }
    }

    if (a.isLegend) continue;

    const isPrimordialEra = state.legendStatuses['phase4_done'] === true;

    if (
      a.species === 'highlander' &&
      !a.isImmortal &&
      (a.etherealness >= 100 || a.age >= a.maxAge || a.energy <= 0)
    ) {
      state.dispersedCount++;
      state.naturalDeaths++;
      if (a.partnerId !== null) {
        const p = state.agents.find((x) => x.id === a.partnerId);
        if (p) p.partnerId = null;
      }
      if (accumulateRebirth(state, 'highlander')) {
        state.reemergedCount++;
        state.agents.splice(
          i,
          1,
          new WorldAgent(
            state.nextId++,
            'highlander',
            rng.range(0.12, 0.88),
            isPrimordialEra ? 0.16 : 0.24,
            state,
            rng
          )
        );
      } else {
        state.agents.splice(i, 1);
      }
      continue;
    }

    if (
      a.species === 'abyssal' &&
      !a.isImmortal &&
      (a.noise >= 98 || a.age >= a.maxAge || a.energy <= 0)
    ) {
      state.sedimentCount++;
      state.naturalDeaths++;
      state.coreMemory += 25;
      if (a.partnerId !== null) {
        const p = state.agents.find((x) => x.id === a.partnerId);
        if (p) p.partnerId = null;
      }
      state.reefNodes.push({
        x: clamp(a.x + rng.range(-0.08, 0.08), 0.1, 0.9),
        y: rng.range(0.84, 0.96),
        size: rng.range(7, 13),
      });
      if (state.reefNodes.length > 40) state.reefNodes.shift();

      if (accumulateRebirth(state, 'abyssal')) {
        state.reemergedCount++;
        state.agents.splice(
          i,
          1,
          new WorldAgent(
            state.nextId++,
            'abyssal',
            0.5 + rng.range(-0.2, 0.2),
            isPrimordialEra ? 0.86 : 0.90,
            state,
            rng
          )
        );
      } else {
        state.agents.splice(i, 1);
      }
      continue;
    }

    if (a.species === 'human' && (a.saltLevel >= 100 || a.wealth > 135)) {
      if (state.statues.length < 70) state.statues.push({ x: a.x, y: 0.68 });
      engraveSaltStatue(state, a, a.x, 0.68);
      state.naturalDeaths++;
      if (a.partnerId !== null) {
        const p = state.agents.find((x) => x.id === a.partnerId);
        if (p) p.partnerId = null;
      }
      state.agents.splice(i, 1);
      continue;
    }

    if (a.species === 'human' && !a.isImmortal && (a.energy <= 0 || a.age >= a.maxAge)) {
      state.naturalDeaths++;
      if (a.energy <= 0 && isWarEra) state.warCasualties++;
      // 自然の脅威の傷がもとで倒れた
      if (a.energy <= 0 && state.tick - a.lastThreatHitTick <= 20) state.threatStats.humanDeaths++;
      if (a.partnerId !== null) {
        const p = state.agents.find((x) => x.id === a.partnerId);
        if (p) p.partnerId = null;
      }
      state.agents.splice(i, 1);
    }
  }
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
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend);
  state.maxHumanPop = Math.max(state.maxHumanPop, humans.length);
  state.phasePeakHumans = Math.max(state.phasePeakHumans, humans.length);

  // 塩剥ぎ師の確保は職業見直し（JobAssignment）の需要で行う

  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const rp = state.ripples[i];
    rp.r += 0.008;
    rp.alpha -= 0.025;
    if (rp.r >= rp.maxR || rp.alpha <= 0) state.ripples.splice(i, 1);
  }

  for (let i = state.sandArts.length - 1; i >= 0; i--) {
    // 砂絵は晴れていても1日ほど（約12tick）で崩れ、濃霧に呑まれるか強風に吹かれると数時間（約3tick）で消える（記録媒体としての寿命。RecordedMedia）
    state.sandArts[i].life -=
      SAND_BASE_EROSION + mistLevel * 0.8 + (mistLevel > DENSE_MIST || windLevel > STRONG_WIND ? SAND_DENSE_MIST_EROSION : 0);
    if (state.sandArts[i].life <= 0) state.sandArts.splice(i, 1);
  }

  // 満潮の浅瀬には、深海結晶に沈んだ記憶が潮珀となって浮かぶ（結晶片として切り出されるぶん深海記憶も消費される）
  if (tideLevel > 0.72 && state.shiohakuNodes.length < scaleCount(state.scale, 30)) {
    state.veinCredit += TIDAL_VEIN_RATE * clamp(state.coreMemory / 400, 0.5, 1.5);
  }
  if (state.veinCredit >= 1) {
    state.veinCredit -= 1;
    const nodeValue = rng.range(16, 26);
    state.shiohakuNodes.push({
      x: rng.range(0.15, 0.85),
      y: rng.range(0.69, 0.78),
      value: nodeValue,
    });
    state.coreMemory = Math.max(240, state.coreMemory - nodeValue * 0.55);
  }
  // 基準容量(400)を超えて堆積した深海記憶は、海流へと少しずつ自然還流して定常域に収束する
  if (state.coreMemory > 400) {
    state.coreMemory = Math.max(400, state.coreMemory - (state.coreMemory - 400) * 0.0014);
  }
  if (tideLevel > 0.72) {
    for (const node of state.shiohakuNodes) node.value -= VEIN_TIDAL_EROSION;
    state.shiohakuNodes = state.shiohakuNodes.filter((node) => node.value > 0);
  }
  if (mistLevel > 0.40 && state.kirimizuStock < 160) {
    state.kirimizuStock += MIST_CONDENSATION * mistLevel;
  }
  state.kirimizuStock -= state.kirimizuStock * KIRIMIZU_EVAPORATION * (1 - mistLevel);
}
