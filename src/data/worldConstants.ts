/**
 * シミュレーター定数・施設・名前プール定義
 */

import type { FacilityDefinition, Species } from '../models/types';

/** 1日あたりのティック数 */
export const DAY_TICKS = 240;

/** 表示上の基準総人口上限（場所からの自然発生により突破しうる） */
export const MAX_POPULATION = 180;

/** 人間の繁殖ゲート上限（海・山の民はこの上限の外で場所から生まれ続ける） */
export const HUMAN_POPULATION_CAP = 150;

/** 人間同士の出産1回で消費する潮間帯の糧（foodStock）。人口ピークを糧の供給で自然に決めるための係数 */
export const BIRTH_FOOD_COST = 2;

/** 戦乱期に前線が疲弊して停戦する人間人口の下限（第V期ゲートの人間数条件と一致させる） */
export const WAR_EXHAUSTION_HUMAN_FLOOR = 8;

/** 停戦中の人間人口がこの数まで回復すると戦火が再燃する */
export const WAR_RESUME_HUMAN_COUNT = 24;

/** 衰退期にこの人数以下まで人間が減ると、解錠Tickを待たずに次の時代判定を行う（絶滅による停止防止） */
export const NEAR_EXTINCTION_HUMAN_COUNT = 4;

/** 初期時代名 */
export const INITIAL_ERA_NAME = '第II期：大干潮と最初の越境';

/** 種族別候補名プール */
export const NAME_POOLS: Record<Species, readonly string[]> = {
  highlander: [
    'カゼ',
    'トガ',
    'ハヤテ',
    'スズ',
    'キリ',
    'ミネ',
    'イワオ',
    'シラネ',
    'カゲロウ',
    'ツムジ',
    'タカネ',
    'ユキナ',
  ],
  abyssal: [
    'ネレイス',
    'シオン',
    'オルカ',
    'ルミナ',
    'アビス',
    'ウシオ',
    'サンゴ',
    'ミナモ',
    'ワダツミ',
    'ウズシオ',
    'ナギサ',
    'ミオ',
  ],
  human: [
    'ユナ',
    'バルガス',
    'カイン',
    'リュシア',
    'ソロン',
    'レン',
    'ミア',
    'ゼノ',
    'セナ',
    'トオル',
    'エレナ',
    'ギル',
    'アリア',
    'レオン',
  ],
};

/** 潮間帯〜海辺の6施設マスター定義 */
export const FACILITIES: readonly FacilityDefinition[] = [
  { id: 'shrine', name: '霧水の神殿', rx: 0.20, ry: 0.36, color: '#38bdf8' },
  { id: 'tavern', name: '半塩の酒場', rx: 0.50, ry: 0.48, color: '#f59e0b' },
  { id: 'clinic', name: '塩剥ぎ診療所', rx: 0.80, ry: 0.38, color: '#fb7185' },
  { id: 'workshop', name: '量産品工房', rx: 0.32, ry: 0.58, color: '#a78bfa' },
  { id: 'bellpost', name: '鈴守り詰所', rx: 0.74, ry: 0.28, color: '#34d399' },
  { id: 'market', name: '水没市場', rx: 0.50, ry: 0.73, color: '#22d3ee' },
];
