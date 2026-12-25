/**
 * 民の「いましていること」と身体の状態の読み出し（reports/2026-12-25-render-coverage.md A2〜A14）
 * 3D の描画のためだけに読む。世界の状態は書き換えない。three.js には依存しない。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { JobId } from '../../data/ecologyAndIndustries';
import { IMMERSED_M } from '../../data/terrain';
import { AMBER_KG, MATERIAL_UNIT_KG, carryCapKg, foodMixKg, loadKg } from '../space/Load';
import { clamp } from '../../utils/math';

export type Activity =
  | 'idle' | 'rest' | 'eat' | 'social' | 'dig' | 'gather' | 'build' | 'craft' | 'trade' | 'heal' | 'ail'
  | 'watch' | 'commune' | 'bond' | 'funeral' | 'travel' | 'flee' | 'confront' | 'trapped' | 'rescue';

/**
 * 構造に残らない行動は intent の文から引く（上から順に、最初に当たった行）。
 * 文を足した時はここに足す。当たらない文は classifyIntent が null を返す
 */
export const ACTIVITY_RULES: readonly (readonly [RegExp, Activity])[] = [
  [/霧散葬|沈殿葬/, 'funeral'],
  // 運ぶ・帰る・探して歩く（「〜を食べに戻る」「〜を持ち帰る」は行き先の行いではなく道中）
  [/家へ帰る|持ち帰る$|へ戻る$|に戻る$|戻って|歩いて戻る|戻ろうとしている|帰ろうとしている|残留中|拠点へ運ぶ|建築地へ運ぶ|建築地へ戻る|取りに戻る/, 'travel'],
  [/食料を採る|を採りに|食べ物を探す/, 'gather'],
  [/鉱脈を探す|建築地へ歩く|下山|越境|山を登る|鈴の音|のもとへ$|場所へ$|山麓へ|水辺へ|入り込む|脱走/, 'travel'],
  [/隊商(を率いて|を護衛|の護衛)/, 'travel'],
  [/脅威の討伐/, 'confront'],
  [/資材の採取|畑を耕す|として働く/, 'gather'],
  [/潮珀採掘/, 'dig'],
  [/クラフト/, 'craft'],
  [/を建てる$|建てに向かう|材を置いた/, 'build'],
  [/治療/, 'heal'],
  [/迷子.*救助/, 'rescue'],
  [/結晶除去を待つ|塩化に耐える/, 'ail'],
  [/見張る|見回る|国境を守る/, 'watch'],
  [/摂取/, 'eat'],
  [/睡眠|休息|休んでいる/, 'rest'],
  [/社交|祭りに加わる|語り、/, 'social'],
  [/塩貨取引|の市へ|売りに行く|買いに|持って行って売る|売り買い|買い付け|運んで売る/, 'trade'],
  [/霧水を恵む|霧水を買い|を同期|言語外共鳴|意識を得ようと/, 'commune'],
  [/寄り添う|佇む|伴侶と境界の営み|結ばれた場所（拠点）に留まる/, 'bond'],
  [/歩く$|巡り歩く|行き来する|書き残す/, 'travel'],
  // 決まった行いのない暮らし・まだ働けない子・形を成しつつある原型
  [/日常活動|今いる場所に留まる|稜線のそばで暮らす|タイダルゾーンで活動|原型|環境適応中/, 'idle'],
];

export function classifyIntent(text: string): Activity | null {
  for (const [re, a] of ACTIVITY_RULES) if (re.test(text)) return a;
  return null;
}

/** 職ごとの、仕事場で働いている時の行い（data/ecologyAndIndustries の 20 職） */
const JOB_ACTIVITY: Record<JobId, Activity> = {
  miner: 'dig',
  fisher_hunter: 'gather', aquaculturist: 'gather', farmer: 'gather', herder: 'gather', forester: 'gather',
  food_preserver: 'craft', minter: 'craft', artisan: 'craft', apothecary: 'craft', weaponsmith: 'craft',
  builder: 'build',
  merchant: 'trade', banker: 'trade', broker: 'trade',
  salt_scraper: 'heal',
  bell_warden: 'watch', mercenary: 'watch',
  innkeeper: 'social', storyteller: 'social',
};

/** 前の拍に置かれた反応の点（engine/ReactionMove.reactionPush と同じ有効の条件） */
const reactionsOf = (state: SimulationWorldState, a: WorldAgent) => (state.reactionGoals.get(a.id) ?? []).filter((g) => g.tick >= state.tick - 1);

/** 逃げる・脅威へ向かう時の、向く点（描画の向きに使う）。通訳のそばへ寄るのは立ち向かいではない */
export function threatFacing(state: SimulationWorldState, a: WorldAgent): { x: number; y: number; flee: boolean } | null {
  const list = reactionsOf(state, a);
  const g = list.find((r) => r.mode === 'flee') ?? list.find((r) => r.kind === '見えている脅威' || r.kind === '記録の場所');
  return g ? { x: g.x, y: g.y, flee: g.mode === 'flee' } : null;
}

export function activityOf(state: SimulationWorldState, a: WorldAgent): Activity {
  if (a.spatial.trapped) return 'trapped';
  const threat = threatFacing(state, a);
  if (threat) return threat.flee ? 'flee' : 'confront';
  if (a.spatial.rescue && state.tick <= a.spatial.rescue.until) return 'rescue';
  const said = classifyIntent(a.intent);
  // 仕事場に着いて働いている（HumanBehavior.markWork）。文が行いを言っていればそれ、道中の文なら職で決める
  const working = state.tick - a.atWorkTick <= 1;
  if (working) return said && said !== 'travel' && said !== 'idle' ? said : a.job ? JOB_ACTIVITY[a.job] : (said ?? 'idle');
  // 引き受けた務めに従っている間
  if (a.task && a.intent === a.task.intent) {
    switch (a.task.kind) {
      case 'build': return 'build';
      case 'militia': return 'watch';
      case 'caravan': return 'travel';
      case 'bazaar': return 'trade';
      case 'festival': return 'social';
      case 'fetch': case 'carry': case 'market': case 'supply':
        if (a.trip) return a.trip.phase === 'stay' ? 'trade' : 'travel';
    }
  }
  // 自給の道中：採る場所に着いたか（SelfProvision.ProvisionTrip.arrived）
  if (a.provision && a.intent.startsWith('自給')) return (a.provision.arrived ?? -1) >= 0 ? 'gather' : 'travel';
  // 昼の仕事の文でも、働いた拍がなければまだ着いていない
  if (a.intent.startsWith('独自人間周期[昼]') && (said === 'dig' || said === 'craft' || said === 'gather' || said === 'trade')) return 'travel';
  return said ?? 'idle';
}

/* ─────────────────────── 身体 ─────────────────────── */

export interface PersonBody {
  /** どれも 0〜1：霧化・塩化（25 から見え、100 で全身）・弱り（体力 35 未満）・傷 */
  mist: number;
  salt: number;
  weak: number;
  wound: number;
}

/** 傷が新しいとみなす拍（engine/Medicine の WOUND_RECENT_TICKS と同じ値） */
const WOUND_RECENT_TICKS = 60;
/** 塩化・霧化が姿に出始める線（治療の要る線 25。HumanBehavior・Medicine の帯域） */
const toxinShown = (v: number): number => (v < 25 ? 0 : 0.15 + 0.85 * clamp((v - 25) / 75, 0, 1));

export const bodyOf = (state: SimulationWorldState, a: WorldAgent): PersonBody => ({
  mist: toxinShown(a.etherealness),
  salt: toxinShown(a.saltLevel),
  // 35：倒れそうな線（務めより休みを選ぶ。HumanBehavior・RestMeal）
  weak: a.energy < 35 ? 0.5 + 0.5 * clamp((35 - a.energy) / 35, 0, 1) : 0,
  wound: state.tick - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= WOUND_RECENT_TICKS ? 1 : 0,
});

/**
 * 年頃の背丈の倍率と老い（0〜1）。線は WorldAgent.ageWorkCapacity と同じ寿命の 8・20・70%。
 * 小さいのは、生まれて独り立ちする前の子だけ（tooYoungToWork と同じ区別。創世の民や霧・結晶から現れた民は、年齢 0 でも初めから大人の姿）
 */
export function ageLookOf(a: WorldAgent): { size: number; elder: number } {
  const r = a.age / Math.max(1, a.maxAge);
  const size = a.independent ? 1 : r < 0.08 ? 0.45 + 0.17 * (r / 0.08) : r < 0.2 ? 0.66 + 0.34 * ((r - 0.08) / 0.12) : 1;
  return { size, elder: r < 0.7 ? 0 : clamp(0.5 + (r - 0.7) / 0.6, 0, 1) };
}

/** 水に浸かっているか（描く海面 sea と足元の地面の高さ。深さの線は Terrain.isInWater と同じ IMMERSED_M） */
export const swimsAt = (ground: number, sea: number): boolean => sea - ground >= IMMERSED_M;

/** 背負っている荷の、持てる上限に対する割合（品ごと）。cargo は率いる隊商の積荷（荷車が描くので人には背負わせない） */
export interface PersonCarry {
  food: number;
  timber: number;
  amber: number;
  cargo: number;
}

export function carryOf(state: SimulationWorldState, a: WorldAgent): PersonCarry {
  const total = loadKg(state, a);
  if (total <= 0) return { food: 0, timber: 0, amber: 0, cargo: 0 };
  const caravan = a.task?.kind === 'caravan' ? state.caravans.find((c) => c.id === a.task!.refId && c.leaderId === a.id) : undefined;
  const cargo = caravan ? foodMixKg(caravan.cargo) : 0;
  let timber = a.basePlan && a.basePlan.carry > 0 ? a.basePlan.carry * MATERIAL_UNIT_KG : 0;
  let amber = a.spatial.amber * AMBER_KG;
  let food = Math.max(0, total - cargo - timber - amber);
  // 原料の買い付けで持ち帰るのが材・潮珀なら、その形で背負う
  if (a.trip?.kind === 'supply' && (a.trip.rawKind === 'materials' || a.trip.rawKind === 'rawShiohaku') && food > 0) {
    if (a.trip.rawKind === 'materials') timber += food;
    else amber += food;
    food = 0;
  }
  const cap = Math.max(1, carryCapKg(a));
  const share = (kg: number): number => (kg > 1e-3 ? Math.round((kg / cap) * 1000) / 1000 : 0);
  return { food: share(food), timber: share(timber), amber: share(amber), cargo: share(cargo) };
}

/** 身に着けた物（あるものだけ描く） */
export interface PersonGear {
  tool: boolean;
  weapon: boolean;
  armor: boolean;
  coldwear: boolean;
  shoes: boolean;
  gloves: boolean;
  protective: boolean;
  ornaments: boolean;
  /** 着ている衣の種族（衣がなければ null） */
  clothing: WorldAgent['species'] | null;
  /** 遺物を手に持っている */
  held: boolean;
}

export const gearOf = (a: WorldAgent): PersonGear => ({
  tool: a.hasTool,
  weapon: a.hasWeapon,
  armor: a.hasArmor,
  coldwear: a.hasColdwear,
  shoes: a.hasShoes,
  gloves: a.hasGloves,
  protective: a.hasGear,
  ornaments: a.ornaments > 0,
  clothing: a.clothing > 0 ? (a.clothingSpecies ?? a.species) : null,
  held: a.heldObjectId !== null,
});
