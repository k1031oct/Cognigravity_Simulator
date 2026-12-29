/**
 * プレイヤーキャラクターの投入（docs/necessities-commerce-spec-2026-12-11.md 8章）
 *
 * 介入の方針を選んで、その方針の W を持つ人間を世界へ投入する。投入された人は方針に沿って行動し続ける（単発の目的ではない）。
 * NPC との近似率 S=(1+cos)/2 が信頼度のように働き、方針ごとの W の偏りで組める相手や組織の形が変わる。
 */

import type { CognitionVector } from './types';
import type { EventSubject } from './InformationTypes';
import type { JobId } from '../data/ecologyAndIndustries';
import type { ProvisionTrip } from '../engine/SelfProvision';

export type PlayerPolicy = 'evangelist' | 'mediator' | 'guardian' | 'pioneer' | 'merchant' | 'recorder' | 'hermit' | 'adventurer';

export interface PolicyDefinition {
  label: string;
  /** 分類（UI で同じ分類を隣り合わせ、分類どうしを区切る） */
  category: PolicyCategory;
  /** 方針の W（能力・過程 w1／言語・名誉 w2／財・社会 w3／継承・時間 w4）。投入された人はこの W を保ち続ける */
  w: CognitionVector;
  job: JobId;
  /** 何をし続けるか（UI の説明） */
  summary: string;
}

export type PolicyCategory = 'society' | 'livelihood' | 'outside';
export const POLICY_CATEGORIES: { id: PolicyCategory; label: string }[] = [
  { id: 'society', label: '人と人に働きかける' },
  { id: 'livelihood', label: '営みをつくる' },
  { id: 'outside', label: '外れて生きる' },
];

export const POLICIES: Record<PlayerPolicy, PolicyDefinition> = {
  evangelist: {
    label: '伝道者',
    category: 'society',
    w: [0.1, 0.8, 0, 0.5],
    job: 'storyteller',
    summary: 'いちばん人の多い集まり場へ行き、覚えていることを語る。聞いた人がどう受け取るかは、その人の言葉の理解と、話し手への見方しだい',
  },
  mediator: {
    label: '調停者',
    category: 'society',
    w: [0.4, 0.6, 0.3, 0.3],
    job: 'broker',
    summary: '妨害や揉め事の多い領域どうしを行き来する。言葉は聞いて覚え、両方の言葉がわかるようになれば取り持つ（恨みを鎮める行いは止めている）',
  },
  guardian: {
    label: '守護者',
    category: 'society',
    w: [0.3, 0.3, 0, 0.7],
    job: 'mercenary',
    summary: '住む領域の集まり場に立ち、見えた脅威に向かって戦う（売り買いを締め出しから守る行いは止めている）',
  },
  pioneer: {
    label: '開拓者',
    category: 'livelihood',
    w: [0.8, 0, 0.2, 0.1],
    job: 'farmer',
    summary: '人の住む所から離れた土地に住まいを構えて畑を拓く（人を呼び寄せる行いは止めている）',
  },
  merchant: {
    label: '商人',
    category: 'livelihood',
    w: [0.2, 0.1, 0.9, 0],
    job: 'merchant',
    summary: '食料の余っている領域で買い、飢えている領域へ運んで売る。運ぶ担い手として隊商も率いる',
  },
  recorder: {
    label: '記録者',
    category: 'livelihood',
    w: [0.1, 0.9, 0, 0.4],
    job: 'bell_warden',
    summary: '領域を巡って見聞きしたことを毎日木札・アシ紙に書き残す',
  },
  hermit: {
    label: '隠者',
    category: 'outside',
    w: [0.6, -0.5, -0.5, 0],
    job: 'forester',
    summary: '人から離れた稜線のそばで暮らす（訪ねてきた人の濁りを鎮める行いは止めている）',
  },
  adventurer: {
    label: '冒険者',
    category: 'outside',
    w: [0.9, 0.2, 0.3, -0.3],
    job: 'fisher_hunter',
    summary: '世界の果てまで決まった巡りで歩き回り、鉱脈や脅威を見て回る',
  },
};

export const POLICY_ORDER: PlayerPolicy[] = ['evangelist', 'mediator', 'guardian', 'pioneer', 'merchant', 'recorder', 'hermit', 'adventurer'];

/** 投入された人の記録（方針に沿った行いの数と、NPC との信頼の様子） */
export interface PlayerRecord {
  agentId: number;
  policy: PlayerPolicy;
  insertedTick: number;
  endedTick: number | null;
  /** 方針ごとの行い（語りを聞き取った人・書いた記録・売った量・巡った地点。止めている行いは 0 のまま） */
  acts: number;
  /** 1km 以内の人間との S の平均（毎日の標本）と、S≥0.9 の人の数 */
  trustSum: number;
  trustDays: number;
  closeAllies: number;
  /** 入った組織の id と類型、最後の領域 */
  orgId: number | null;
  orgType: string | null;
  territoryId: number | null;
}

export interface PlayerState {
  list: PlayerRecord[];
  /**
   * 手動確認モードで直接動かしている人の id（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md）。
   * 使っていない時はキー自体を持たない（状態ハッシュを変えない）。同時に1人だけ
   */
  manualId?: number;
  /** 手動の人へ頼んで、まだ行っていない行い（使っていない時はキー自体を持たない。engine/PlayerActs） */
  orders?: PlayerOrder[];
  /** 行った行いと、その後の跡（同上） */
  acts?: PlayerAct[];
  /** 戦うと頼まれて、次の拍の脅威への応じ方（engine/ThreatReaction）を待っている間だけ持つ。拍の終わりに消える */
  fight?: PlayerFight;
}

export interface PlayerFight {
  agentId: number;
  actId: number;
  /** 見えていたいちばん近い脅威までの距離（m） */
  seenM?: number;
  /** 手が届いて打った脅威の種類と、削った体力 */
  struck?: { kind: string; harm: number };
}

/* ─────────── 介入者の行い（engine/PlayerActs） ─────────── */

export type TellTopic = 'threat' | 'vein' | 'event' | 'recipe';
export type PlayerOrder = { kind: 'tell'; topic: TellTopic } | { kind: 'write' } | { kind: 'dig' } | { kind: 'store' } | { kind: 'build' }
  /** 手渡す。amount は食べ物・塩貨の量（渡す本人が決める。省けば、食べ物は1日分、塩貨は民の親の手渡しと同じ「余り」） */
  | { kind: 'give'; goods: GiveGoods; amount?: number }
  | { kind: 'help' } | { kind: 'fight' }
  /** 採る：いまいる場所で自給の一巡りを始める。売り込む：手元の潮珀を、そばの使う人へ売る */
  | { kind: 'gather' } | { kind: 'sell' };

export type GiveGoods = 'food' | 'coin' | 'gloves';
export const GIVE_LABELS: Record<GiveGoods, string> = { food: '食べ物', coin: '塩貨', gloves: '手袋' };

export const PLAYER_ACT_LABELS: Record<PlayerOrder['kind'], string> = {
  tell: '語る',
  write: '書き残す',
  dig: '掘る',
  store: '食べ物を置く',
  build: '建てる',
  give: '手渡す',
  help: '助けを呼ぶ',
  fight: '戦う',
  gather: '採る',
  sell: '売り込む',
};
export const TELL_TOPIC_LABELS: Record<TellTopic, string> = { event: '出来事', threat: '脅威', vein: '鉱脈', recipe: '作り方' };

/** 行いの記録。ok・note・direct は行った拍の結果、残りはその後に外から数えた跡（判断には使わない） */
export interface PlayerAct {
  id: number;
  tick: number;
  agentId: number;
  kind: PlayerOrder['kind'];
  x: number;
  y: number;
  ok: boolean;
  note: string;
  /** その場で聞き取った人 */
  direct: number[];
  /** 語った・書いた話の、元の出来事と、語られている人・物 */
  topic?: TellTopic;
  rootId?: number;
  about?: EventSubject[];
  /** 行う前からその話を知っていた人 */
  knewBefore?: number[];
  /** 行いの後に、その話を新しく覚えた人（人づて・記録・別の目撃を含む） */
  reached: number[];
  /** 語った人・物のうち、行いの後に年代記に記されたもの */
  chronicle: { entryId: string; name: string; tick: number }[];
  /** 助けを求めた困りごと（課題の種類）・声の場所へ向かった人・そのうち着いた人 */
  trouble?: string;
  went?: number[];
  arrived?: number[];
  /** 掘った・置いた・採った・売った量 */
  qty?: number;
  /** 採っている間だけ持つ：本人の自給の一巡り（a.provision と同じ物）と、頼んだ時にもう採れていた量 */
  trip?: ProvisionTrip;
  gotBefore?: number;
  /** 売り込みで成った売り買い（相手・渡した潮珀・受け取った塩貨と食べ物） */
  deals?: { toId: number; qty: number; coin: number; food: number }[];
  /** 置いた蓄えと、そこから取られた回数 */
  storeId?: number;
  takesBefore?: number;
  taken?: number;
  /** 手渡した物 */
  goods?: GiveGoods;
  /** 戦った時の、頼んだ時と拍の終わりの体力・その間に脅威の傷を受けたか */
  energy?: [number, number];
  wounded?: boolean;
}

export const createPlayerState = (): PlayerState => ({ list: [] });

/** 方針ごとの行いの呼び名 */
export const POLICY_ACT_LABELS: Record<PlayerPolicy, string> = {
  evangelist: '語りを聞き取った人（延べ）',
  mediator: '鎮めた恨み（止めている）',
  guardian: '締め出しから守った売り買い（止めている）',
  pioneer: '呼び寄せた人（止めている）',
  merchant: '運んで売った食料',
  recorder: '書き残した記録',
  hermit: '濁りを鎮めた人（止めている）',
  adventurer: '巡った地点',
};
