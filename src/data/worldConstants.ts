/**
 * シミュレーター定数・施設・名前プール定義
 */

import type { FacilityDefinition, Species } from '../models/types';
import { BEATS_PER_DAY, yearsToBeats } from './timeScale';

/**
 * 時間（data/timeScale）：動作の時計（1 Tick = 1秒）と暦の時計（1日 = 86,400 暦秒）。ここの *_TICKS は暦の拍（暦360秒。240拍 = 1日）で数える。
 *
 * - 暦の1日は1つだけ。変換前にあった3つの「1日」（暦 12・生活日 40・社会のリズム 240 Tick）は、どれも暦の1日（240拍）に揃えた。
 * - 社会のリズム：越境の衝動・帰還・日中の行き先などの行動を刻む潮律（SOCIAL_TIDE_TICKS 周期）と霧律（SOCIAL_RHYTHM_TICKS 周期）。
 *   位相は暦秒から取る。月齢は社会のリズムから切り離した 29.53日の周期（models/SkyClock）。
 */
export const TICKS_PER_GAME_DAY = BEATS_PER_DAY;
/** 1拍が表す暦の時間（時間） */
export const GAME_HOURS_PER_TICK = 24 / TICKS_PER_GAME_DAY;
/** 社会のリズムの1巡（霧律・日中の行動サイクル）の拍数 = 暦の1日 */
export const SOCIAL_RHYTHM_TICKS = BEATS_PER_DAY;
/** 社会のリズムの潮律（満ち引き1回）の拍数 = 半日 */
export const SOCIAL_TIDE_TICKS = SOCIAL_RHYTHM_TICKS / 2;
/** 霧律の頂点（濃霧）の来る社会のリズムの位置 */
export const MIST_PEAK_RHYTHM = 0.75;
/** 潮の振幅の最小（上弦・下弦の小潮）。新月・満月の大潮で 1 */
export const NEAP_TIDE_AMPLITUDE = 0.4;

/** ゲーム時間の潮汐周期（時間）。半日周潮 */
export const PHYSICAL_TIDE_PERIOD_HOURS = 12.42;
/** ゲーム時間で白霧が最も濃くなる時刻（明け方） */
export const PHYSICAL_MIST_PEAK_HOUR = 5;

/** 表示上の基準総人口上限（場所からの自然発生により突破しうる） */
export const MAX_POPULATION = 180;

/** 戦乱期に前線が疲弊して停戦する人間人口の下限（第V期ゲートの人間数条件と一致させる） */
export const WAR_EXHAUSTION_HUMAN_FLOOR = 8;

/** 停戦中の人間人口がこの数まで回復すると戦火が再燃する */
export const WAR_RESUME_HUMAN_COUNT = 24;

/** 衰退期は、最盛期の割合にかかわらずこの人数以下まで人間が減ると次の時代判定を行う（絶滅による停止防止） */
export const NEAR_EXTINCTION_HUMAN_COUNT = 4;

/**
 * 時代の臨界（認知重力の臨界質量）。その時代に世界が積み上げた越境チャージの総量を、いま生きている個体の数で
 * 割った値（時代の張力）がこの値に達すると、世界は次の特異点（偉人）を生む準備が整う。
 * 固定の時刻ではなく、越境の積み重ねで時代が進む。
 */
export const ERA_CRITICAL_CHARGE = 35;

/** 衰退期（大潮律・老王の時代以降）は、人間がその時代の最盛期のこの割合まで減ると次の時代へ進む */
export const DECLINE_GATE_RATIO = 0.3;
/** 再分化期は、人だった者（不死を除く）がこの人数まで減ると「最後の観測者」の時代へ進む */
export const LAST_WITNESS_COUNT = 1;

/**
 * 風化の耐久値。遺物（塩像・深海結晶）と不死の個体は、毎ティック環境から風化を受けて蓄積し、
 * この値に達すると自然へ還る。乱数の寿命ではなく、霧・潮にさらされた量と人々に守られた時間で決まる。
 */
export const REMNANT_ENDURANCE = 1400;
export const IMMORTAL_ENDURANCE = 1000;

/**
 * 潮珀の結節が生まれる時の value の上限（創世・満潮の浮上・海の民の吐き出しの3か所で共通。下限 16 は直書きのまま）。
 * 結節の value は生まれた後は減るだけなので、1つの結節の量の上限でもある。
 * 意識直後などの山の民を潮珀で支える回復（AgentBehavior.supportByMistAndAmber）で、結節の量の割合の分母にも使う（2026-12-21 判断26）
 */
export const SHIOHAKU_NODE_VALUE_MAX = 26;

/** 静寂期は、静寂の始まりに生きていた世代がこの割合まで入れ替わると明ける（世代交代による記憶の風化） */
export const DORMANT_GENERATION_TURNOVER = 0.5;
/** 静寂明けは引き潮の底（潮位がこの値以下）で起こる（静寂明けの大干潮） */
export const DORMANT_AWAKENING_TIDE = 0.15;

/** 再分化期：人間それぞれが海・山へ還る引力の伸び（1ティックあたり、基礎＋血筋の偏りに比例） */
export const REDIFF_PULL_BASE = 0.004;
export const REDIFF_PULL_HERITAGE = 0.02;

/**
 * 越境の衝動：家にいる海・山の民は潮の変わり目ごとに（基礎＋好奇心）だけ衝動を溜め、1 に達すると越境に出る
 */
export const EXCURSION_URGE_BASE = 0.48;
export const EXCURSION_URGE_CURIOSITY = 0.35;
/**
 * 帰還の限界：潮が変わった時、故郷までの距離 ÷ (体力/100) がこの値を超える者は帰り損ねて残留する
 * （遠くまで入り込み、疲れきった者ほど帰れない）。手動刺激の帰還失敗ブーストはこの値を縮める
 */
export const RETURN_REACH = 0.5;
/** 戦場の消耗：戦乱期に前線（潮間帯）にいる者は、前線の混み具合に応じて毎ティック体力と思考の濁りを削られる */
export const FRONT_ENERGY_LOSS = 0.21;
export const FRONT_NOISE_GAIN = 0.08;
/** 生まれる子が女性である割合（女性を男性より5ポイント多くする：女性52.5%・男性47.5%） */
export const FEMALE_BIRTH_RATIO = 0.525;
/** 成人の線と、山の民・人間の子を持てる年齢の始まり（寿命に対する割合）。終わりは女性は60%・男性は80%まで */
export const FERTILE_START_RATIO = 0.2;
export const FEMALE_FERTILE_END_RATIO = 0.6;
export const MALE_FERTILE_END_RATIO = 0.8;
/** 寿命に対する、働ける力が出る線。WorldAgent.ageWorkCapacity が使う既存の割合で、海の民の子を持てる年齢の始まりにも使う */
export const WORK_CAPACITY_START_RATIO = 0.08;
/**
 * 種族ごとの成人の線（adult）と、子を持てる窓の始まり（fertileStart）・終わりの線。どれも本人の寿命（maxAge）に掛ける割合。
 * 寿命が平均なら、山の民 4年・人間 12年で成人し、同時に子を持てる窓が始まる（終わりは 女12年／男16年、36年／48年）。
 * 海の民は成人が 20年、窓の始まりは働ける力が出る線の 8年（終わりは 女60年／男80年のまま。2026-12-26 利用者の判断）。
 * 成人の線は3種族とも同じ割合
 */
export interface AgeLines {
  adult: number;
  fertileStart: number;
  femaleFertileEnd: number;
  maleFertileEnd: number;
}
export const AGE_LINES: Record<Species, AgeLines> = {
  highlander: { adult: FERTILE_START_RATIO, fertileStart: FERTILE_START_RATIO, femaleFertileEnd: FEMALE_FERTILE_END_RATIO, maleFertileEnd: MALE_FERTILE_END_RATIO },
  human: { adult: FERTILE_START_RATIO, fertileStart: FERTILE_START_RATIO, femaleFertileEnd: FEMALE_FERTILE_END_RATIO, maleFertileEnd: MALE_FERTILE_END_RATIO },
  abyssal: { adult: FERTILE_START_RATIO, fertileStart: WORK_CAPACITY_START_RATIO, femaleFertileEnd: FEMALE_FERTILE_END_RATIO, maleFertileEnd: MALE_FERTILE_END_RATIO },
};
/**
 * 寿命の平均（年）。個体の幅は変換前の相対半幅のまま（WorldAgent）：
 * 山の民 17.14〜22.86年、人間 49.41〜70.59年、海の民 85.71〜114.29年
 */
export const LIFESPAN_YEARS: Record<Species, number> = { highlander: 20, human: 60, abyssal: 100 };
/**
 * 懐胎に要する時間（約9か月）と、出産後に次の子を持つまでの間（2年）。拍で数える。異種の組も同じ値を使う。
 * 戦乱期の値は、通常の値との比（懐胎 2.0・間隔 2.4）を保った定数だけで、どこからも使われていない
 */
export const HUMAN_GESTATION_TICKS = yearsToBeats(0.75);
export const HUMAN_GESTATION_WAR_TICKS = HUMAN_GESTATION_TICKS * 2;
export const HUMAN_BIRTH_COOLDOWN = yearsToBeats(2);
export const HUMAN_BIRTH_COOLDOWN_WAR = HUMAN_BIRTH_COOLDOWN * 2.4;
/** 人間同士が伴侶になるまでの滞在の蓄積。異性で子を持てる年齢の相手に限られるため、出会えた相手とは早めに結ばれる */
export const HUMAN_BOND_THRESHOLD = 14;
/**
 * 前線で生と死の境を渡った分だけ越境チャージが溜まる（1ティック、前線の混み具合 1 のとき）。
 * 生存力の高い者ほど前線に長く立ち続け、多く溜める。戦乱の時代の主人公は修羅場を生き延びた者から現れる。
 */
export const FRONT_TRANSGRESSION = 0.03;
/** 衰退期の破局：大潮律では共同体の重み w4 がここを下回ると、老王の時代では w2 がここを超えると絆が切れる */
export const UTOPIA_BOND_FLOOR = 0.1;
export const TYRANT_BOND_CEILING = 0.55;
/** 海の民は思考の濁りがここに達すると、越境先で濁りを潮珀として吐き出す（鉱脈の湧出） */
export const ABYSSAL_SHED_NOISE = 50;
/** 海・山の民の生まれ直し：この人数を下回る分だけ、死んだ者が霧・深海結晶から生まれ直す力が溜まる */
export const NATIVE_REBIRTH_CAPACITY = 30;

/**
 * 人間の仕事場での越境（1ティックあたりの基礎量）。境界で働くほど、好奇心が強いほど多く溜まる。
 * 好奇心の平均（約0.725）で割って、平均的な人がこの値を受けるようにしている
 */
export const FIELD_TRANSGRESSION = 0.12;
export const PATROL_TRANSGRESSION = 0.06;
export const TAVERN_TRANSGRESSION = 0.1;
export const MEAN_CURIOSITY = 0.725;
/** 認知重力：その時代に積んだ越境（effCharge）がこの値だけ増えるごとに、境界から受ける越境が基礎分ずつ増える */
export const COGNITIVE_GRAVITY_SCALE = 25;
/** 工房での量産：1ティックの作業で進む量（1 で量産品が1つできる） */
export const CRAFT_PROGRESS_PER_TICK = 0.05;
/** 満潮の浅瀬に潮珀鉱脈が浮かぶ力（満潮1ティックあたり、深海結晶の記憶 400 を基準に比例） */
export const TIDAL_VEIN_RATE = 0.08;
/** 白霧から自然に結露する霧水（霧の濃さ1ティックあたり） */
export const MIST_CONDENSATION = 0.14;
/** 掘られずに残った潮珀鉱脈は、満潮のたびに潮に溶かされて痩せていく（満潮1ティックあたりの価値の減り） */
export const VEIN_TIDAL_EROSION = 0.08;
/** 貯えた霧水は、霧の晴れた乾いた時間に蒸発していく（1ティックあたり、霧の濃さ0の時の割合） */
export const KIRIMIZU_EVAPORATION = 0.004;
/** 霧水の場所ごとの在庫（engine/KirimizuPlaces）：各場所の初期の在庫・凝結の上限・山の民の恵みの上限・凝結の起きる霧の線（従来の世界で一つの在庫の 50・160・180・0.40 の写し） */
export const KIRIMIZU_PLACE_INITIAL = 50;
export const KIRIMIZU_CONDENSE_CAP = 160;
export const KIRIMIZU_GIFT_CAP = 180;
export const KIRIMIZU_CONDENSE_MIST = 0.4;

/** 名もなき旅人が遺物を残すのに必要な思考偏差（W の最大成分の絶対値） */
export const RELIC_DEVIATION_THRESHOLD = 0.75;

/** 遺物を残すには、最大成分が2番目の成分よりこれだけ突出している必要がある（一つの執着に生きた者だけが残す） */
export const RELIC_FOCUS_MARGIN = 0.3;

/** 次の世界へ渡る遺物の最大数（偏差の強い旅人から順に） */
export const MAX_INHERITED_RELICS = 4;

/** 思考偏差成分ごとの、次の世界へ残る遺物の名 */
export const RELIC_NAMES: readonly [string, string, string, string] = [
  '終わらない道標',
  '読めない碑文',
  '埋もれた塩貨壺',
  '止まった潮時計',
];

/** 初期時代名 */
export const INITIAL_ERA_NAME = '第II期：大干潮と最初の越境';

/** 種族別候補名プール */
export const NAME_POOLS: Record<Species, readonly string[]> = {
  highlander: [
    'ガレン',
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

/** 施設の種類（呼び名と色だけ。固定の候補地・座標はない：施設は営みの繰り返しから結晶化する。Venues） */
export const FACILITIES: readonly FacilityDefinition[] = [
  { id: 'shrine', name: '祈りの場', color: '#38bdf8' },
  { id: 'tavern', name: '酒場', color: '#f59e0b' },
  { id: 'clinic', name: '診療所', color: '#fb7185' },
  { id: 'workshop', name: '工房', color: '#a78bfa' },
  { id: 'bellpost', name: '詰所', color: '#34d399' },
  { id: 'market', name: '市', color: '#22d3ee' },
];

/** 滋養が満ちた男性の、紛争の消耗に対する闘う力の上乗せ（vigor 1 で +30%） */
export const VIGOR_COMBAT_BONUS = 0.3;

/** 道具を持つ者の仕事の進み（MissionSystem で市場から買うか自作する） */
export const TOOL_WORK_BONUS = 1.15;
/** 武具を持つ者の、紛争の消耗に対する闘う力 */
export const WEAPON_COMBAT_BONUS = 1.2;
