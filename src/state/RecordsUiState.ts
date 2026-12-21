/**
 * 記録庫の不変UI状態と整形（RecordsModalView・debugRun が共有する）
 *
 * 会話（ワールドログ）を流れていく出来事とは別に、世界に積み上がった記録を確かめるためのもの：
 * - 組織：いま続いている組織（名前・長・人数・金庫・何代目か）
 * - 統治：領域ごとの長老会・領主・税・救済・守りの契約
 * - 外交：国・領域どうしの関係（交易・同盟・戦争）
 * - 年表：組織・長と跡継ぎ・統治・外交の出来事の記録
 * - 信念・遺構：信念の特異点、文明の歪み、文明紀を越えて残る遺構と再興
 * - 刻まれた記録：石碑・木札・砂絵・潮珀結晶・塩像に残っている情報
 */

import { FOOT_ROAD_TRIPS } from '../models/CommerceTypes';
import { displayName, venueDescriptor } from '../models/ItemNaming';
import type { SimulationWorldState } from '../models/WorldState';
import { territoryLabel } from '../models/TerritoryTypes';
import { getCommunityDefinition } from '../data/conflictsAndCommunities';
import { LEADER_TITLES, ORG_RECORD_LABELS, type OrgRecordCategory } from '../data/organizations';
import { MEDIUM_DEFINITIONS, TOPIC_DEFINITIONS } from '../data/informationChannels';
import { CREED_LABELS } from '../models/BeliefTypes';

export type RecordsTab = 'organizations' | 'governance' | 'diplomacy' | 'society' | 'history' | 'chronicle' | 'inscriptions';

export const RECORDS_TAB_LABELS: Record<RecordsTab, string> = {
  organizations: '組織',
  governance: '統治',
  diplomacy: '外交',
  society: '依頼・隊商・市',
  history: '信念・遺構',
  chronicle: '年表',
  inscriptions: '刻まれた記録',
};

export interface RecordsSection {
  heading: string;
  lines: string[];
}

export interface RecordsUiState {
  isOpen: boolean;
  tab: RecordsTab;
  /** 年表の分類の絞り込み（null ならすべて） */
  category: OrgRecordCategory | null;
  title: string;
  counts: Record<RecordsTab, number>;
  sections: RecordsSection[];
}

const fmtTick = (t: number): string => `T${String(t).padStart(5, '0')}`;
const fmtCoin = (v: number): string => v.toFixed(1);

const RELATION_LABELS = { neutral: '中立', trade: '交易協定', alliance: '同盟', war: '戦争' } as const;

function polityName(state: SimulationWorldState, key: string): string {
  const id = Number(key.slice(1));
  if (key.startsWith('n')) return state.nations.find((n) => n.id === id)?.name ?? key;
  const t = state.territories.find((x) => x.id === id);
  return t ? territoryLabel(t) : key;
}

export function organizationLines(state: SimulationWorldState): string[] {
  const place = (id: number | null): string => {
    const t = id !== null ? state.territories.find((x) => x.id === id) : undefined;
    return t ? territoryLabel(t) : '領域の外';
  };
  return [...state.organizations]
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.id - b.id)
    .map((o) => {
      const contract = o.contractTerritoryId !== null ? ` | 守りの契約: ${place(o.contractTerritoryId)}` : '';
      const parent = o.parentId !== null ? ` | 分派元 #${o.parentId}` : '';
      const lineage = o.lineageCycle !== undefined ? ` | 第${o.lineageCycle}文明紀の系譜` : '';
      const zeal = o.creed ? ` | 信念型 ${CREED_LABELS[o.creed].kind}` : '';
      return (
        `『${o.name}』（${getCommunityDefinition(o.kind).label}・${place(o.territoryId)}）` +
        ` ${o.memberIds.length}人（最盛期${o.peakMembers}人） | ${LEADER_TITLES[o.kind]}: ${o.leaderName || '不在'}（${o.generations}代目）` +
        ` | 金庫 ${fmtCoin(o.treasury)} | ${fmtTick(o.foundedTick)}〜${contract}${parent}${lineage}${zeal}`
      );
    });
}

export function governanceLines(state: SimulationWorldState): string[] {
  const out: string[] = [];
  for (const t of state.territories) {
    if (t.ruinTick !== null) continue;
    const g = t.government;
    if (!g) {
      out.push(`『${territoryLabel(t)}』${t.memberIds.length}人 | 統治なし`);
      continue;
    }
    const house = g.houseOrgId !== null ? state.organizations.find((o) => o.id === g.houseOrgId)?.name : undefined;
    const guard = g.guardOrgId !== null ? state.organizations.find((o) => o.id === g.guardOrgId)?.name : undefined;
    const nation = t.nationId !== null ? state.nations.find((n) => n.id === t.nationId)?.name : undefined;
    out.push(
      `『${territoryLabel(t)}』${t.memberIds.length}人${nation ? `（${nation}）` : ''} | ` +
        (g.form === 'lord' ? `領主 ${g.leaderName}（${house ?? '家なし'}）` : `長老会（長 ${g.leaderName}・${g.councilIds.length}人）`) +
        ` | 金庫 ${fmtCoin(g.treasury)} | 税収累計 ${fmtCoin(g.taxCollected)} | 救済累計 ${fmtCoin(g.reliefPaid)}` +
        ` | 守り: ${guard ?? 'なし'} | ${fmtTick(g.foundedTick)}〜`
    );
  }
  return out;
}

export function diplomacyLines(state: SimulationWorldState): string[] {
  return state.relations
    .filter((r) => r.status !== 'neutral' || Math.abs(r.value) >= 0.1 || r.raids > 0 || r.traded > 0)
    .sort((a, b) => b.value - a.value)
    .map(
      (r) =>
        `『${polityName(state, r.a)}』⇔『${polityName(state, r.b)}』 ${RELATION_LABELS[r.status]}（${fmtTick(r.since)}〜）` +
        ` | 関係 ${r.value >= 0 ? '+' : ''}${r.value.toFixed(2)} | 交易した食料 ${r.traded.toFixed(0)} | 小競り合い ${r.raids}回`
    );
}

export function chronicleLines(state: SimulationWorldState, category: OrgRecordCategory | null = null): string[] {
  return state.orgRecords
    .filter((r) => category === null || r.category === category)
    .map((r) => `[${fmtTick(r.tick)} 第${r.cycle}文明紀 | ${ORG_RECORD_LABELS[r.category]}] ${r.text}`);
}

export function inscriptionLines(state: SimulationWorldState): string[] {
  return [...state.infoRecords]
    .sort((a, b) => b.createdTick - a.createdTick)
    .map(
      (r) =>
        `[${fmtTick(r.createdTick)} 第${r.cycle}文明紀] ${r.material}（${MEDIUM_DEFINITIONS[r.kind].label}）` +
        ` | ${TOPIC_DEFINITIONS[r.packet.topic].label}: ${r.packet.detail}${r.packet.corrupted ? '（欠けあり）' : ''}` +
        ` | 判読度 ${(r.legibility * 100).toFixed(0)}% | (${r.x.toFixed(2)}, ${r.y.toFixed(2)})`
    );
}

export function societySummaryLines(state: SimulationWorldState): string[] {
  const s = state.societyStats;
  return [
    `依頼 (掲示 ${s.questsPosted} | 果たした ${s.questsDone} | 果たせず ${s.questsFailed} | 報酬 ${fmtCoin(s.rewardsPaid)} | 討伐 ${s.threatsHunted} | 採取した資材 ${s.materialsGathered}):`,
    `隊商 (出発 ${s.caravansSent} | 到着 ${s.caravansArrived} | 襲われた ${s.caravansRaided} | 運んだ食料 ${s.foodCarried.toFixed(0)} | 奪われた ${s.foodLostOnRoad.toFixed(1)} | 街道 ${s.roadsBuilt}):`,
    `市と祭り (市 ${s.bazaars} | 値切り ${s.bazaarTrades} | 祭り ${s.festivals} | 宴の費え ${fmtCoin(s.festivalSpend)}) | 裁き ${s.trials}（科料 ${fmtCoin(s.finesCollected)}） | 徒弟 ${s.apprenticeships} | 免許料 ${fmtCoin(s.licenseFees)} | 民兵 ${s.militiaDrafted}`,
  ];
}

export function societyLines(state: SimulationWorldState): string[] {
  const name = (id: number): string => {
    const t = state.territories.find((x) => x.id === id);
    return t ? territoryLabel(t) : `#${id}`;
  };
  const out: string[] = [];
  for (const q of state.quests) {
    out.push(`[依頼・${q.status === 'open' ? '募集中' : `引き受け${q.takerIds.length}人`}] ${q.text}（${fmtTick(q.postedTick)}〜${fmtTick(q.expiresTick)}）`);
  }
  for (const c of state.caravans) {
    const cargo = Object.values(c.cargo).reduce((s, v) => s + (v ?? 0), 0);
    out.push(`[隊商] 『${c.fromName}』→『${c.toName}』 食料${cargo.toFixed(1)}・護衛${c.escortIds.length}人（${fmtTick(c.departedTick)}出発${c.attacks > 0 ? `・襲われた${c.attacks}回` : ''}）`);
  }
  // 結晶化した施設：固有名に一般名・ジャンル・機能を併記する（ItemNaming）
  for (const v of state.venues.venues) {
    const d = { ...venueDescriptor(v.kind, v.x, v.y), proper: v.name !== v.generic ? v.name : undefined };
    out.push(`[施設] ${displayName(d)} 利用${v.uses}回（${fmtTick(v.foundedTick)}〜${v.built ? '・建物あり' : ''}）`);
  }
  for (const g of state.gatherings) {
    out.push(`[${g.kind === 'bazaar' ? '市' : '祭り'}] 『${g.name}』 ${g.attendeeIds.length}人（${fmtTick(g.startTick)}〜${fmtTick(g.endTick)}）`);
  }
  for (const r of state.roads) {
    if (r.aId < 0) {
      if (r.trips >= FOOT_ROAD_TRIPS) out.push(`[足の街道] 食料を運ぶ人に${r.trips}回歩かれた道（第${r.cycle}文明紀）`);
      continue;
    }
    const alive = (id: number): boolean => state.territories.some((t) => t.id === id && t.ruinTick === null);
    const old = !alive(r.aId) || !alive(r.bId);
    const kind = old ? `古道・第${r.cycle}文明紀` : r.trips >= 2 ? '街道' : '道';
    out.push(`[${kind}] 『${alive(r.aId) ? name(r.aId) : `${r.aName}の跡`}』⇔『${alive(r.bId) ? name(r.bId) : `${r.bName}の跡`}』 隊商${r.trips}回`);
  }
  return out;
}

export function civilizationLines(state: SimulationWorldState): string[] {
  const o = state.eraObservation;
  const r = state.renownStats;
  const ob = state.objectStats;
  const ends = state.cycleEndings.slice(-3).map((e) => `第${e.cycle}文明紀 ${fmtTick(e.startTick)}〜${fmtTick(e.endTick)}（最大${e.peakHumans}人）`);
  return [
    `いまの時代（後から読んだ名）: ${o.current}${o.pending ? `（${o.pending}へ移りつつある）` : ''} | 第${state.cycleCount}文明紀 ${fmtTick(state.civ.startTick)} から | 再分化した人 ${state.rediffCount}`,
    `語られる人・物 (語られた行い ${r.deeds} | 年代記に記された 人${r.crystallized}・物${r.objectsCrystallized} | 忘れられた ${r.forgotten}) | 物 (いま世界に ${state.worldObjects.length} | 遺品${ob.created.person}・名品${ob.created.craft}・掘り出し${ob.created.ruin}・奇妙な結晶${ob.created.crystal} | 拾われた ${ob.pickedUp} | 失われた ${ob.lost} | 次の世界へ ${ob.carriedOver})`,
    `再興 (遺構の名を継いだ集落 ${state.legacyStats.revivals} | 継がれた組織の系譜 ${state.legacyStats.lineages} | 甦った国 ${state.legacyStats.nations} | 世界に残る遺構 ${state.legacies.length})`,
    ends.length ? `終わった文明紀: ${ends.join(' / ')}` : '終わった文明紀: まだない',
  ];
}

export function beliefSummaryLines(state: SimulationWorldState): string[] {
  const b = state.beliefStats;
  return [
    `信念の特異点 (現れた ${b.risen} | 継承で終わった ${b.inherited} | 崩壊 ${b.collapsed} | 担い手を失った ${b.faded})`,
    `信念型ミッション (果たした ${b.missionsDone} | 果たせなかった ${b.missionsFailed} | 改宗 ${b.converts} | 買われた ${b.bribes} | 焼かれた記録 ${b.recordsBurned} | 刻まれた掟 ${b.steles} | 戦で冷めて離れた ${b.cooledInWar} | 生きるために離れた ${b.leftToSurvive})`,
  ];
}

export function beliefLines(state: SimulationWorldState): string[] {
  const place = (id: number): string => {
    const t = state.territories.find((x) => x.id === id);
    return t ? territoryLabel(t) : `#${id}`;
  };
  return [...state.singularities].reverse().map((s) => {
    const label = CREED_LABELS[s.archetype];
    const span = s.endedTick === null ? `${fmtTick(s.startTick)}〜（続いている）` : `${fmtTick(s.startTick)}〜${fmtTick(s.endedTick)}（${s.outcome}）`;
    return (
      `${s.endedTick === null ? '🌀' : '・'}「${s.title}」 第${s.cycle}文明紀 ${label.kind}（${label.w}の偏差 ${s.deviation.toFixed(2)}） | 『${s.orgName}』・本拠${s.seatId !== null ? `『${place(s.seatId)}』` : 'なし'} | ` +
      `担い手 ${s.leaderName}${s.heirName ? ` → 継いだ ${s.heirName}` : ''} | 信念型ミッション 成功${s.missionsDone}・失敗${s.missionsFailed} | 改宗 ${s.converts}人 | 溜まった不満 ${Math.round(s.accumulated ?? 0)} | ${span}`
    );
  });
}

export function legacyLines(state: SimulationWorldState): string[] {
  return [...state.legacies]
    .sort((a, b) => b.cycle - a.cycle || b.peakPop - a.peakPop)
    .map((l) => {
      const orgs = l.orgs.map((o) => `${o.name}（${o.generations}代）`).join('・');
      const alive = state.territories.some((t) => t.id === l.territoryId && t.ruinTick === null);
      return (
        `『${l.name}』 第${l.cycle}文明紀の${l.wasTown ? '街' : '集落'}（最盛期${l.peakPop}人${l.nationName ? `・${l.nationName}` : ''}${l.revivals > 0 ? `・${l.revivals}度目の再興` : ''}）` +
        `${alive ? ' | いまも続く' : ''}${l.revivedCycle !== null ? ` | 第${l.revivedCycle}文明紀に再興` : ''}${orgs ? ` | 系譜: ${orgs}` : ''}`
      );
    });
}

export function organizationSummaryLines(state: SimulationWorldState): string[] {
  const s = state.orgStats;
  return [
    `組織 (結成 ${s.founded} | 解散 ${s.dissolved} | 同時に最大 ${s.peakOrganizations} | 加入 ${s.joined} | 離脱 ${s.left} | 入信 ${s.converts}):`,
    `  長の代替わり ${s.successions} | 跡継ぎ争い ${s.contests} | 分派 ${s.schisms}`,
    `統治 (成立 ${s.governments} | うち領主制 ${s.lordships} | 税収 ${fmtCoin(s.taxCollected)} | 救済 ${fmtCoin(s.reliefPaid)} | 守りの契約 ${s.contracts}):`,
    `外交 (交易協定 ${s.treaties} | 同盟 ${s.alliances} | 開戦 ${s.wars} | 講和 ${s.peaces} | 小競り合い ${s.raids} | 交易した食料 ${s.foodTraded.toFixed(0)}):`,
  ];
}

export function computeRecordsUiState(
  state: SimulationWorldState,
  isOpen: boolean,
  tab: RecordsTab,
  category: OrgRecordCategory | null
): RecordsUiState {
  const counts: Record<RecordsTab, number> = {
    organizations: state.organizations.length,
    governance: state.territories.filter((t) => t.ruinTick === null && t.government).length,
    diplomacy: state.relations.filter((r) => r.status !== 'neutral').length,
    society: state.quests.length + state.caravans.length + state.gatherings.length,
    history: state.singularities.length + state.legacies.length,
    chronicle: state.orgRecords.length,
    inscriptions: state.infoRecords.length,
  };
  let sections: RecordsSection[];
  switch (tab) {
    case 'organizations':
      sections = [
        { heading: '概況', lines: organizationSummaryLines(state) },
        { heading: `いま続いている組織（${state.organizations.length}）`, lines: organizationLines(state) },
      ];
      break;
    case 'governance':
      sections = [{ heading: '領域ごとの統治', lines: governanceLines(state) }];
      break;
    case 'diplomacy':
      sections = [{ heading: '国・領域どうしの関係', lines: diplomacyLines(state) }];
      break;
    case 'society':
      sections = [
        { heading: '概況', lines: societySummaryLines(state) },
        { heading: 'いまの依頼・道中の隊商・市と祭り・街道', lines: societyLines(state) },
      ];
      break;
    case 'history':
      sections = [
        { heading: '信念の特異点', lines: [...beliefSummaryLines(state), ...beliefLines(state)] },
        { heading: '文明の歪みと再興', lines: civilizationLines(state) },
        { heading: '文明紀を越えて残る遺構（新しい順）', lines: legacyLines(state) },
      ];
      break;
    case 'chronicle':
      sections = [{ heading: '年表（新しい順）', lines: chronicleLines(state, category).reverse() }];
      break;
    case 'inscriptions':
      sections = [{ heading: '世界に残っている記録（新しい順）', lines: inscriptionLines(state) }];
      break;
  }
  return {
    isOpen,
    tab,
    category,
    title: `世界線 #${state.worldSeed} 記録庫（第${state.cycleCount}文明紀 / Tick ${state.tick}）`,
    counts,
    sections,
  };
}

/** コピー用：記録庫の全タブを Markdown に */
export function formatRecordsMarkdown(state: SimulationWorldState): string {
  const lines = [`# 世界線 #${state.worldSeed} 記録庫（第${state.cycleCount}文明紀 / Tick ${state.tick}）`, ''];
  const add = (h: string, ls: string[]): void => {
    lines.push(`## ${h}`, '', ...(ls.length > 0 ? ls.map((l) => `- ${l}`) : ['- （なし）']), '');
  };
  add('概況', organizationSummaryLines(state));
  add('組織', organizationLines(state));
  add('統治', governanceLines(state));
  add('外交', diplomacyLines(state));
  add('依頼・隊商・市', [...societySummaryLines(state), ...societyLines(state)]);
  add('信念の特異点', [...beliefSummaryLines(state), ...beliefLines(state)]);
  add('文明の歪みと遺構', [...civilizationLines(state), ...legacyLines(state)]);
  add('年表', chronicleLines(state));
  add('刻まれた記録', inscriptionLines(state));
  return lines.join('\n');
}
