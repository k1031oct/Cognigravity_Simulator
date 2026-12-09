/**
 * 年代記（事後の記録）：偉人・物の偉人の結晶と、その結末（性質定義 10-1・10-3・11）
 *
 * 人・物についての情報が「語られるから、さらに語られる」ループに入ったとき（Renown の結晶）、
 * 年代記はループの起点になった行いを、その人（物）の所業として後から記す。本人にもシステムにも「なった瞬間」は見えない。
 *
 * 分岐は世界を書き換える装置ではなく、起きたことを照合して名付けるパターンのカタログ（data/phaseDefinitions*）。
 * 結晶した時の時代の名（EraObserver）から、カタログのどの段の型と照合するかが決まり、型の条件に合う偉人には
 * その型の称号（正史名）が年代記の中で与えられる。カタログの型は因果には関わらない。
 *
 * 偉人の終わりは本人の死ではなく、情報が消えたとき（語る人も読める記録もなくなったとき）。乱数は使わない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EventMemory } from '../models/InformationTypes';
import type { BranchId, ChronicleEntry, CognitionVector, LegendFuel, PhaseBranchDefinition, PhaseWorldStats } from '../models/types';
import { appendWorldLog } from '../models/WorldState';
import { PHASE_DEFINITIONS_1_TO_3 } from '../data/phaseDefinitionsPhase1To3';
import { PHASE_DEFINITIONS_4_TO_6 } from '../data/phaseDefinitionsPhase4To6';
import { personName } from '../data/organizations';
import type { EraLabel } from './EraObserver';
import type { RenownEntry } from './Renown';

const CATALOG = [...PHASE_DEFINITIONS_1_TO_3, ...PHASE_DEFINITIONS_4_TO_6];

/** 時代の名から照合するカタログの段 */
const ERA_TO_CATALOG: Record<EraLabel, number> = {
  黎明: 0,
  発展: 1,
  戦乱: 2,
  爛熟: 3,
  衰退: 3,
  最後の人々: 4,
  静寂期: 5,
};

/** 没入がこの値で燃料として満ちたとみなす */
const MASTERY_FULL = 1;

const FUEL_LABELS: Record<LegendFuel, string> = {
  grievance: '不満',
  zeal: '熱量',
  immersion: '没入',
  discovery: '越境（発見）',
  story: '物語',
};

/** どの燃料が臨界に近いか（偉人の型の出方） */
export function dominantFuel(a: WorldAgent): LegendFuel {
  const fuels: [LegendFuel, number][] = [
    ['grievance', a.grievance / 60],
    ['zeal', a.zeal / 0.6],
    ['immersion', a.mastery / MASTERY_FULL],
    ['discovery', a.scaleCharge / 50],
  ];
  let best = fuels[0];
  for (const f of fuels) if (f[1] > best[1]) best = f;
  return best[0];
}

function worldStats(state: SimulationWorldState): PhaseWorldStats {
  const humans = state.agents.filter((a) => a.species === 'human');
  const open = state.eraObservation.records[state.eraObservation.records.length - 1];
  return {
    totalHybridsBorn: state.totalHybridsBorn,
    cycleHybridsBorn: state.cycleHybridsBorn,
    maxHumanPop: state.maxHumanPop,
    avgHumanHeritage: humans.length > 0 ? humans.reduce((s, h) => s + h.heritage, 0) / humans.length : 0,
    ticksInPhase: open ? state.tick - open.startTick : 0,
    cycleConflicts: state.cycleConflictsCount,
  };
}

/** 時代の名の段のカタログから、条件に合う型を探す（特定の型を先に、どれにも合わなければその段の既定の型） */
function matchCatalog(state: SimulationWorldState, a: WorldAgent): PhaseBranchDefinition | null {
  const phase = CATALOG[ERA_TO_CATALOG[state.eraObservation.current]];
  if (!phase) return null;
  const snap = {
    species: a.species,
    role: a.role,
    w: a.w,
    humanAutonomy: a.humanAutonomy,
    effCharge: a.effCharge,
    heritage: a.heritage,
    saltLevel: a.saltLevel,
    noise: a.noise,
    wealth: a.wealth,
    isRebel: a.isRebel,
    isMute: a.isMute,
    formerHuman: a.formerHuman,
    isImmortal: false,
  };
  const stats = worldStats(state);
  return phase.branches.find((b) => b.match(snap, stats)) ?? null;
}

function usedNames(state: SimulationWorldState): Set<string> {
  return new Set([...state.archivedChronicles, ...state.chronicleEntries].map((e) => e.fullName));
}

function eraTitleNow(state: SimulationWorldState): string {
  return state.eraName;
}

/** 人・物の名 */
export function subjectName(state: SimulationWorldState, kind: 'person' | 'object', id: number): string {
  if (kind === 'object') return state.worldObjects.find((o) => o.id === id)?.name ?? state.lostObjectNames[id] ?? `物#${id}`;
  return personName(state.worldSeed, id);
}

function originLabel(a: WorldAgent): string {
  return `${a.getOriginLabel()}（越境${a.transgressionCount}回 / 世代Gen${a.generation}）`;
}

/**
 * 結晶：年代記に偉人（物の偉人）を記す。記した項目の id を返す
 */
export function crystallizeLegend(
  state: SimulationWorldState,
  e: RenownEntry,
  origin: EventMemory,
  byId: Map<number, WorldAgent>
): string {
  const entryId = `legend_${state.nextLegendSeq++}`;
  const ctx = {
    popAtBirth: state.agents.length,
    hybridsBorn: state.cycleHybridsBorn,
    transgressions: state.totalTransgressions,
    saltStatues: state.statues.length,
  };
  const originDeed = origin.packet.detail;
  let entry: ChronicleEntry;
  if (e.kind === 'person') {
    const a = byId.get(e.id);
    const rawName = personName(state.worldSeed, e.id);
    const fuel: LegendFuel = a ? dominantFuel(a) : 'discovery';
    const branch = a ? matchCatalog(state, a) : null;
    let fullName = rawName;
    let branchId: BranchId | null = null;
    let color = '#facc15';
    let paragraphs: string[] = [];
    let eraTitle = eraTitleNow(state);
    if (branch) {
      branchId = branch.id;
      color = branch.color;
      eraTitle = branch.eraTitle;
      const canonFree = branch.canonName && branch.canonFullName && !usedNames(state).has(branch.canonFullName);
      // 正史名は束縛ではなく称号：型に合う行いをした偉人に、通史で一度だけ与えられる
      fullName = canonFree ? `${branch.canonFullName}と呼ばれた${rawName}` : `${branch.epithetPrefix}・${rawName}`;
      paragraphs = branch.buildLongStory({ name: fullName, originDesc: a ? originLabel(a) : '' }, ctx);
    }
    const w: CognitionVector = a ? [...a.w] : [0, 0, 0, 0];
    paragraphs.unshift(
      `【年代記の記すところ】${rawName}についての語りが「語られるから、さらに語られる」輪に入ったのは、${originDeed}という出来事からだった。` +
        `${a ? `その頃の${rawName}を押し上げていたのは${FUEL_LABELS[fuel]}である。` : ''}` +
        `人々は${state.eraName.replace(/^第\d+文明紀：/, '')}の${rawName}をそう記憶している。本人が何者であったかと、語られた物語とは、必ずしも同じではない。`
    );
    entry = {
      entryId,
      cycleNumber: state.cycleCount,
      phaseCode: state.eraName,
      subjectKind: 'person',
      subjectId: e.id,
      branchId,
      eraTitle,
      rawName,
      fullName,
      originDesc: a ? originLabel(a) : '',
      species: a?.species ?? null,
      w,
      fuel,
      originDeed,
      originTick: origin.packet.originTick,
      birthTick: state.tick,
      renownPeak: e.peak,
      artifactName: '',
      artifactLore: branch?.artifactLore ?? '',
      color,
      worldContext: ctx,
      status: 'told',
      fateOutcomeText: a ? '今も生きて、語られている。' : 'すでに世を去っているが、今も語られている。',
      paragraphs,
    };
    state.renownStats.crystallized++;
  } else {
    const obj = state.worldObjects.find((o) => o.id === e.id);
    const rawName = subjectName(state, 'object', e.id);
    entry = {
      entryId,
      cycleNumber: state.cycleCount,
      phaseCode: state.eraName,
      subjectKind: 'object',
      subjectId: e.id,
      branchId: null,
      eraTitle: state.eraName,
      rawName,
      fullName: `物の偉人『${rawName}』`,
      originDesc: obj ? `${obj.material}（第${obj.originCycle}文明紀・${obj.sourceName}）` : '失われた物',
      species: null,
      w: obj ? [...obj.storyW] : [0, 0, 0, 0],
      fuel: 'story',
      originDeed,
      originTick: origin.packet.originTick,
      birthTick: state.tick,
      renownPeak: e.peak,
      artifactName: rawName,
      artifactLore: obj?.lore ?? '',
      color: '#fde68a',
      worldContext: ctx,
      status: 'told',
      fateOutcomeText: obj ? (obj.holderId !== null ? `いま${personName(state.worldSeed, obj.holderId)}の手にある。` : 'いまは誰の手にもない。') : 'すでに失われているが、語られている。',
      paragraphs: [
        `【年代記の記すところ】『${rawName}』についての語りが輪に入ったのは、${originDeed}という出来事からだった。物には内側の蓄積がない。語られる大きさはすべて、それを覚えている人々と記録の側にある。`,
      ],
    };
    if (obj) obj.chronicleId = entryId;
    state.renownStats.objectsCrystallized++;
  }
  state.chronicleEntries.push(entry);
  appendWorldLog(
    state,
    `📖【年代記】${entry.fullName}の名が、語られるから語られる輪に入りました（語る人${e.value}人）。起点：${originDeed}`,
    'text-yellow-200'
  );
  return entryId;
}

export function findEntry(state: SimulationWorldState, id: string | null): ChronicleEntry | undefined {
  if (!id) return undefined;
  return state.chronicleEntries.find((x) => x.entryId === id) ?? state.archivedChronicles.find((x) => x.entryId === id);
}

/** 語る人も読める記録もなくなった：偉人（物の偉人）は忘れられて消える */
export function noteForgotten(state: SimulationWorldState, e: RenownEntry): void {
  const entry = findEntry(state, e.chronicleId);
  if (!entry || entry.status === 'forgotten') return;
  entry.status = 'forgotten';
  entry.fateOutcomeText += `【Tick ${state.tick}】語る人も読める記録もなくなり、${entry.rawName}は忘れられた。`;
  state.renownStats.forgotten++;
  appendWorldLog(state, `🍂【忘却】${entry.fullName}を語る者はもういません。`, 'text-slate-400');
}

/** 年代記に記された人の死（特別な終わり方は置かない。物語は死後も語られる限り続く） */
export function noteDeath(state: SimulationWorldState, a: WorldAgent, how: string): void {
  const r = state.renown[`p${a.id}`];
  const entry = findEntry(state, r?.chronicleId ?? null);
  if (!entry) return;
  entry.fateOutcomeText = `【Tick ${state.tick}】${how}。物語は今も語られている。`;
}

/** 物の結末（壊れた・失われた） */
export function noteObjectLost(state: SimulationWorldState, chronicleId: string | null, how: string): void {
  const entry = findEntry(state, chronicleId);
  if (!entry) return;
  entry.fateOutcomeText = `【Tick ${state.tick}】${how}。物語が残る限り、失われた伝説として語られる。`;
}
