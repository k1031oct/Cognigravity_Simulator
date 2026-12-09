/**
 * プロシージャル特異点（偉人）鋳造・分岐効果・文化フック・派生記録サービス（DATA_FLOW.md v3.5 準拠）
 */

import { declineDepth, DECLINE_BREAK_DEPTH, foundEnclave } from './CivilizationSystem';
import type {
  BranchId,
  ChronicleEntry,
  CognitionVector,
  PhaseBranchDefinition,
  PhaseDefinition,
} from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { appendWorldLog } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { WorldConfigRepository } from '../repositories/WorldConfigRepository';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';

/**
 * 失敗の文化を創発登録しログ出力する
 */
export function emergeCulture(
  state: SimulationWorldState,
  id: string,
  name: string,
  desc: string
): void {
  if (state.cultures[id]) return;
  state.cultures[id] = { name, tick: state.tick };
  appendWorldLog(state, `🕯️【失敗の文化：${name}】${desc}`, 'text-lime-300');
}

/**
 * 信仰を創発登録しログ出力する
 */
export function emergeFaith(
  state: SimulationWorldState,
  id: string,
  name: string,
  desc: string
): void {
  if (state.faiths[id]) return;
  state.faiths[id] = { name, tick: state.tick };
  appendWorldLog(state, `⛩️【信仰の成立：${name}】${desc}`, 'text-violet-300');
}

/**
 * 候補個体と分岐定義から長編年代記エントリ（偉人データ）を鋳造する
 */
export function forgeProceduralLegendData(
  agent: WorldAgent,
  phaseDef: PhaseDefinition,
  branch: PhaseBranchDefinition,
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): ChronicleEntry {
  const pool = configRepo.getNamePool(agent.species);
  const currentCycleUsed = new Set(state.chronicleEntries.map((e) => e.rawName));
  const allHistoryUsed = new Set([
    ...state.archivedChronicles.map((e) => e.rawName),
    ...currentCycleUsed,
  ]);

  const availableFresh = pool.filter((n) => !allHistoryUsed.has(n));
  const availableInCycle = pool.filter((n) => !currentCycleUsed.has(n));
  const sourceList =
    availableFresh.length > 0
      ? availableFresh
      : availableInCycle.length > 0
        ? availableInCycle
        : pool;

  let rawName = sourceList[Math.floor(rng.next() * sourceList.length)];
  // 正史偉人名は通史を通じて一度だけ優先束縛する（続く世界における歴史の一回性）
  if (branch.canonName && !allHistoryUsed.has(branch.canonName)) {
    rawName = branch.canonName;
  }

  let originPrefix = '';
  if (agent.isRebel && agent.species === 'abyssal') originPrefix = '陸上がりの';
  else if (agent.isRebel && agent.species === 'highlander') originPrefix = '下山せし';
  else if (agent.saltLevel >= 25) originPrefix = '半塩の';
  else if (agent.isMute) originPrefix = '声なき';
  else if (agent.wealth > 65) originPrefix = '黄金の';
  else if (agent.species === 'highlander') originPrefix = '白嶺の';
  else if (agent.species === 'abyssal') originPrefix = '深淵の';
  else originPrefix = '狭間の';

  const fullName =
    branch.canonFullName && rawName === branch.canonName
      ? branch.canonFullName
      : `${originPrefix}${branch.epithetPrefix}・${rawName}`;
  const originDesc = `${agent.getOriginLabel()}（越境${agent.transgressionCount}回 / 世代Gen${agent.generation}）`;

  const forgedW = agent.w.map((v, idx) => {
    if (branch.id === 'lang_translator' && idx === 1) return clamp(Math.max(0.75, v + 0.4), -1, 1);
    if (branch.id === 'silent_merchant' && idx === 2) return clamp(Math.max(0.85, v + 0.4), -1, 1);
    if (branch.id === 'spiral_admiral' && idx === 3) return clamp(Math.max(0.85, v + 0.4), -1, 1);
    if (branch.id === 'nameless_hermit' && idx === 1) return -0.92;
    if (branch.id === 'immortal_swordsman' && idx === 0) return 0.96;
    if (branch.id === 'silent_saint' && idx === 1) return -0.88;
    if (branch.id === 'utopia_architect' && idx === 3) return -0.92;
    if (branch.id === 'bloodline_tyrant' && idx === 3) return 0.94;
    return clamp(v * 1.25, -1, 1);
  }) as CognitionVector;

  const worldContext = {
    popAtBirth: state.agents.length,
    hybridsBorn: state.cycleHybridsBorn,
    transgressions: state.totalTransgressions,
    saltStatues: state.statues.length,
  };

  const paragraphs = branch.buildLongStory({ name: fullName, originDesc }, worldContext);

  return {
    entryId: `legend_${state.nextLegendSeq++}`,
    cycleNumber: state.cycleCount,
    phaseCode: `第${state.cycleCount}文明紀・${phaseDef.phaseCode}`,
    branchId: branch.id,
    eraTitle: branch.eraTitle,
    rawName,
    fullName,
    originDesc,
    species: agent.species,
    w: forgedW,
    artifactName: `${rawName}の『${branch.artifactBase}』`,
    artifactLore: branch.artifactLore,
    massProduct: branch.massProduct,
    massProductLore: branch.massProductLore,
    streetScene: branch.streetScene,
    fateType: branch.fateType,
    color: branch.color,
    birthTick: state.tick,
    worldContext,
    fateOutcomeText: '現在、時代の特異点として活動中…（結末はまだ確定していません）',
    paragraphs,
  };
}

/**
 * 時代分岐発火時の世界全体へのパラメータ変動効果を適用する
 */
export function applyBranchEffects(
  branchId: BranchId,
  oldId: number,
  forgedData: ChronicleEntry,
  state: SimulationWorldState,
  rng: SeededRandom
): void {
  appendWorldLog(
    state,
    `✨【第${state.cycleCount}文明紀・特異点鋳造：${forgedData.eraTitle}】個体#${oldId}（${forgedData.originDesc}）が『${forgedData.fullName}』へ昇格！`,
    'text-amber-300'
  );

  if (branchId === 'lang_translator') {
    for (const a of state.agents) {
      if (a.species !== 'human') a.curiosity = Math.min(1.0, a.curiosity + 0.2);
      else a.w[1] = clamp(a.w[1] + 0.18, -1, 1);
    }
  } else if (branchId === 'silent_merchant') {
    for (const a of state.agents) {
      if (a.species === 'human') {
        a.wealth += 55;
        a.w[2] = clamp(a.w[2] + 0.35, -1, 1);
        a.w[1] = clamp(a.w[1] - 0.2, -1, 1);
      }
    }
    for (let i = 0; i < 16; i++) {
      state.shiohakuNodes.push({ x: rng.range(0.15, 0.85), y: rng.range(0.69, 0.78), value: 26 });
    }
  } else if (branchId === 'nomad_bridge') {
    state.returnFailBoost = 0.35;
    for (const a of state.agents) {
      a.w[0] = clamp(a.w[0] + 0.3, -1, 1);
      a.curiosity = 1.0;
    }
  } else if (branchId === 'spiral_admiral') {
    for (const a of state.agents) {
      if (a.species === 'human') {
        a.w[1] = clamp(a.w[1] + (a.id % 2 === 0 ? 0.45 : -0.45), -1, 1);
        a.w[3] = clamp(a.w[3] + 0.30, -1, 1);
      }
    }
  } else if (branchId === 'salt_theocracy') {
    for (const a of state.agents) {
      if (a.species === 'human') {
        a.w[1] = clamp(a.w[1] + 0.45, -1, 1);
        a.w[2] = clamp(a.w[2] + 0.45, -1, 1);
        a.saltLevel += 18;
      }
    }
  } else if (branchId === 'nameless_hermit') {
    state.mistBoost = 0.75;
    for (const a of state.agents) {
      if (a.species === 'human' && a.w[1] < 0.15) {
        a.w[1] = -0.65;
        a.noise = 0;
      }
    }
  } else if (branchId === 'immortal_swordsman') {
    // 全労働者が消滅しないよう、生身の人間を最低4人残して最大35%（上限6人）までを不死の結晶兵へ改造する
    const candidates = state.agents.filter((a) => a.species === 'human' && !a.isLegend && !a.isImmortal);
    const maxConvert = Math.min(6, Math.max(1, Math.min(candidates.length - 4, Math.floor(candidates.length * 0.35))));
    for (let i = 0; i < Math.max(0, maxConvert); i++) {
      const a = candidates[i];
      a.isImmortal = true;
      a.role = '不死の結晶兵';
      a.job = null;
      a.w[0] = 0.9;
    }
  } else if (branchId === 'silent_saint') {
    for (const a of state.agents) {
      a.isImmortal = false;
      if (a.role === '不死の結晶兵') a.role = '見習い';
      a.noise = 0;
      a.w[1] *= 0.3;
    }
  } else if (branchId === 'tidal_alchemist') {
    state.mistBoost = 0.85;
    for (let i = 0; i < 20; i++) {
      state.shiohakuNodes.push({ x: rng.range(0.15, 0.85), y: rng.range(0.65, 0.78), value: 30 });
    }
  } else if (branchId === 'utopia_architect') {
    // 食料は一度に配らない。大潮律の計画（配給・管理倉庫・職業の割り振り）で生産と消費が整っていく
    state.kirimizuStock = 220;
    // 衰えを最も浅くやり過ごせる街は、隠れ里として時代から離れる（CivilizationSystem）
    foundEnclave(state);
    // 管理の届き方は暮らす場所の歪みで違う。歪みの大きい場所ほど深く染まり、絆も解ける（CivilizationSystem）
    for (const a of state.agents) {
      if (a.holdout) continue;
      const k = declineDepth(state, a);
      a.energy = 100;
      a.noise = 0;
      a.w[3] = a.w[3] + (-0.78 - a.w[3]) * k;
      if (k >= DECLINE_BREAK_DEPTH) a.partnerId = null;
    }
  } else if (branchId === 'bloodline_tyrant') {
    foundEnclave(state);
    for (const a of state.agents) {
      if (a.holdout) continue;
      const k = declineDepth(state, a);
      a.w[3] = a.w[3] + (0.92 - a.w[3]) * k;
      a.w[1] = clamp(a.w[1] + (a.id % 2 === 0 ? 0.6 : -0.6) * k, -1, 1);
      if (k >= DECLINE_BREAK_DEPTH) a.partnerId = null;
    }
  } else if (branchId === 'shell_people' || branchId === 'wind_people') {
    state.rediffActive = true;
    appendWorldLog(
      state,
      '🌗【再分化の開始】人間社会の解体が始まり、殻の民と風の民への再分化が進みます。',
      'text-teal-300'
    );
  } else if (branchId === 'last_witness' || branchId === 'eternal_shell') {
    appendWorldLog(
      state,
      '🌅【最後の観測者】人間のいない世界で、かつての記憶を抱えた存在が静かに世界を見届け始めました。',
      'text-slate-200'
    );
  }
}

/**
 * 分岐ごとの文化・信仰フックを適用する
 */
export function applyBranchCultureHooks(branchId: BranchId, state: SimulationWorldState): void {
  if (branchId === 'silent_merchant') {
    emergeCulture(
      state,
      'finger_counting',
      '指折り語',
      '言葉を持たない取引の作法として、指折りで数と意思を示す文化が広がりました。'
    );
  }
  if (branchId === 'nameless_hermit') {
    emergeCulture(
      state,
      'blank_registry',
      '白紙の戸籍',
      '名と記録を残さない生き方が広がり、白紙の戸籍が静かに受け入れられました。'
    );
    emergeFaith(
      state,
      'nameless_pilgrims',
      '無名巡礼団',
      '名を捨てた巡礼者たちが、信仰なき信仰の徒として山麓を歩き始めました。'
    );
  }
  if (branchId === 'salt_theocracy') {
    emergeFaith(
      state,
      'salt_saints',
      '塩化聖者派',
      '結晶化を救済とみなす塩化聖者派が、教団として形を持ちました。'
    );
  }
  if (branchId === 'lang_translator' || branchId === 'silent_saint') {
    emergeFaith(
      state,
      'tidal_mediation',
      '潮汐の調停教',
      '海と山のあいだを調停する潮汐の調停教が、人々のあいだに根づきました。'
    );
  }
}

/**
 * 退場・遺物化済みの偉人エントリに市井の派生継承者記録を追記する
 */
export function addDerivedFigures(
  state: SimulationWorldState,
  configRepo: WorldConfigRepository,
  rng: SeededRandom
): void {
  const humanNames = configRepo.getNamePool('human');
  for (const e of state.chronicleEntries) {
    const st = state.legendStatuses[e.entryId];
    if ((st === 'completed' || st === 'remnant') && !e.derivedAdded) {
      e.derivedAdded = true;
      const used = new Set(state.chronicleEntries.map((x) => x.rawName));
      const cand = humanNames.filter((n) => !used.has(n));
      const name = cand.length > 0 ? cand[Math.floor(rng.next() * cand.length)] : '名もなき継承者';
      e.paragraphs.push(
        `【派生の記録】${e.fullName}の時代が終わった後、その遺した「${e.massProduct}」を受け継いだ${name}の名が、市井の記録に残っている。偉人ではない。しかし量産品とともにその作法が広がったことで、${name}もまた時代を形づくった一人として数えられるようになった。`
      );
    }
  }
}
