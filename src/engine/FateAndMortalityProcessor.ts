/**
 * 偉人の結末確定・一般個体の死生/再出現・環境メンテナンス処理（DATA_FLOW.md Step 11 準拠）
 */

import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import { WorldAgent } from '../models/WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { concludeWithNamelessTravelers } from './NamelessTravelers';

/**
 * Step 11a: 偉人の結末確定と一般個体の寿命・死・再出現を処理する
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

      if (a.fateType !== 'core_melt' && a.age >= a.maxAge) {
        if (a.fateType === 'salt_statue_remnant') {
          a.legendState = 'remnant';
          a.role = '塩像遺物(永続残留)';
          state.legendStatuses[a.legendEntryId] = 'remnant';
          state.statues.push({ x: a.x, y: a.y });
          if (entry) {
            entry.fateOutcomeText = `【結末：塩像遺物化（Tick ${state.tick}）】死を許されず蒼白い潮珀の彫像となり、境界の礎石として永続残留した。後の世代にもその姿と磁場を残し続けている。`;
          }
          appendWorldLog(
            state,
            `🗿【偉人の結末：${a.name}】全身が蒼白い塩の彫像となり、遺物として永続残留しました。`,
            'text-amber-300'
          );
        } else if (a.fateType === 'abyss_crystal_remnant') {
          a.legendState = 'remnant';
          a.y = 0.88;
          a.role = '深海結晶遺物(永続残留)';
          state.legendStatuses[a.legendEntryId] = 'remnant';
          if (entry) {
            entry.fateOutcomeText = `【結末：深海結晶化（Tick ${state.tick}）】深海の底で巨大な記憶結晶となり、周囲へ強い偏差の磁場を放ち続けた。沈黙の海底に刻まれた記憶は消えず残った。`;
          }
          appendWorldLog(
            state,
            `💎【偉人の結末：${a.name}】深海の底で記憶結晶となり永続残留しました。`,
            'text-sky-300'
          );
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
          state.legendStatuses[a.legendEntryId] = 'completed';
          state.legendStatuses['phase4_done'] = true;
          state.naturalDeaths++;
          state.eraName = '第IX期：知性社会の消滅と原初の二元坩堝への回帰';
          const travelersText = concludeWithNamelessTravelers(state, a);
          if (entry) {
            entry.fateOutcomeText = `【結末：世界の完結（Tick ${state.tick}）】創世の波打ち際で目を閉じ、知性社会の歴史に幕を下ろした。すべては原初の海と山へと還り、静かな完成を迎えた。${travelersText}`;
          }
          const remnants = state.agents.filter((rem) => rem.legendState === 'remnant');
          state.agents = [...remnants];
          state.pendingCycleReset = true;
          state.cycleResetTick = state.tick + 150;
          appendWorldLog(
            state,
            `🌅【第IX期完結：${a.name}の死】最後に残った者が目を閉じ、世界は遺物と原初の「海」「山」だけが在る静寂へ還りました。やがて、また新しい歴史が始まります。`,
            'text-white'
          );
          break;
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
      state.reefNodes.push({
        x: clamp(a.x + rng.range(-0.08, 0.08), 0.1, 0.9),
        y: rng.range(0.84, 0.96),
        size: rng.range(7, 13),
      });
      if (state.reefNodes.length > 40) state.reefNodes.shift();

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
      continue;
    }

    if (a.species === 'human' && (a.saltLevel >= 100 || a.wealth > 135)) {
      if (state.statues.length < 70) state.statues.push({ x: a.x, y: 0.68 });
      state.naturalDeaths++;
      state.agents.splice(i, 1);
      continue;
    }

    if (a.species === 'human' && !a.isImmortal && (a.energy <= 0 || a.age >= a.maxAge)) {
      state.naturalDeaths++;
      if (a.energy <= 0 && isWarEra) state.warCasualties++;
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
  mistLevel: number
): void {
  const humans = state.agents.filter((a) => a.species === 'human' && !a.isLegend);
  state.maxHumanPop = Math.max(state.maxHumanPop, humans.length);

  const afflicted = humans.filter((a) => a.saltLevel >= 25).length;
  const healers = humans.filter((a) => a.role === '塩剥ぎ師').length;
  if (state.facilityActive.clinic && afflicted >= 2 && healers < Math.ceil(afflicted / 2)) {
    const cand = humans.find((a) => a.role === '商人・採掘' && a.saltLevel === 0 && a.wealth < 45);
    if (cand) cand.role = '塩剥ぎ師';
  }

  for (let i = state.ripples.length - 1; i >= 0; i--) {
    const rp = state.ripples[i];
    rp.r += 0.008;
    rp.alpha -= 0.025;
    if (rp.r >= rp.maxR || rp.alpha <= 0) state.ripples.splice(i, 1);
  }

  for (let i = state.sandArts.length - 1; i >= 0; i--) {
    state.sandArts[i].life -= 0.4 + mistLevel * 0.8;
    if (state.sandArts[i].life <= 0) state.sandArts.splice(i, 1);
  }

  if (tideLevel > 0.72 && state.shiohakuNodes.length < 30 && rng.next() < 0.08) {
    state.shiohakuNodes.push({
      x: rng.range(0.15, 0.85),
      y: rng.range(0.69, 0.78),
      value: rng.range(16, 26),
    });
  }
  if (mistLevel > 0.40 && state.kirimizuStock < 160 && rng.next() < 0.10) {
    state.kirimizuStock++;
  }
  if (state.foodStock < 140 && rng.next() < 0.08) {
    state.foodStock++;
  }
}
