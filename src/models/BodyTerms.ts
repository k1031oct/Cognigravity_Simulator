/**
 * 身体の条件（2026-12-20 decideTarget の種族切替の統合）。
 *
 * 行き先の判断（OneJudgment.decideOne）は種族を読まない。種族の違いは、ここで本人の身体の条件として一度だけ読み、
 * 判断の流れの各段はこの条件だけを見る。値はすべて既存の値（故郷の帯の段 NATIVE_HOME_LEVEL、食料帯 SEA_BANDS・RIDGE_BANDS、
 * 葬送の線、潮の段の線、反抗・越境・霧の帯の段）をそのまま写したもので、新しい値は置いていない。
 * 帯の「高さ」は 2026-12-22 から y ではなく地形の段（models/Geography。以前の y と同じ値）で、行き先は本人の今いる所から四方で最も近い、その段の所。
 */
import type { WorldAgent } from './WorldAgent';
import { NATIVE_HOME_LEVEL } from './WorldAgent';
import { RIDGE_BANDS, SEA_BANDS } from '../engine/NativeMetabolism';
import type { BandId } from '../data/biomes';
import { bandAt } from './Geography';

export interface BodyTerms {
  /** 故郷の帯の高さ（NATIVE_HOME_LEVEL。種族の生理と地形）。帯に縛られない身体（人間）は null */
  homeBandLevel: number | null;
  /** 体が食べ・休める帯（NativeMetabolism.naturalFoodAtHand と同じ線）。帯がなければ null */
  feedBand: { bands: readonly BandId[] } | null;
  /** 身体が形を成し終えているか（genesis === 'climbed'。霧と潮珀から生まれる身体だけが原型・人型・意識直後を通る） */
  formed: boolean;
  /** 終わりの身体：何が溜まると還るか（霧化 etherealness／濁り noise）、その線、還る先。なければ null */
  funeral: { dissolve: 'etherealness' | 'noise'; line: number; to: 'mistPeak' | 'deepCrystal' } | null;
  /** 潮の段：本人が感じた潮がこの線を下回れば干潮（lowAtLine は線ちょうどを干潮に含めるか。既存の 0.48 / 0.52 の判定そのまま） */
  tide: { line: number; lowAtLine: boolean } | null;
  /** 越境に出る潮の段（山の民は干潮に下り、海の民は満潮に上がる） */
  outPhase: 'low_tide' | 'high_tide' | null;
  /** 故郷への帰り方：潮が満ちて稜線へ歩いて帰る（霧の身体）／潮が引くか生理の線で海の食料帯へ帰る（海の身体） */
  homing: 'ridgeWalk' | 'seaFeed' | null;
  /** 伴侶と暮らしながら、腹が減れば故郷の食料帯へ食べに下りる（海の身体は食料帯でしか食べられない） */
  bondForage: boolean;
  /** 反抗した時の帯の高さと、反抗が伴侶との暮らしより先か（既存の分岐の順） */
  rebel: { bandLevel: number; overBond: boolean } | null;
  /** 越境中に向かう帯の高さ（以前の式の中心の値） */
  awayBandLevel: number | null;
  /** 霧の身体：霧で体が霧化へ寄り、霧水を恵む */
  mistBody: boolean;
  /** 濁りを潮珀として吐く身体 */
  shedsAmber: boolean;
  /** 故郷の帯での共鳴：稜線の砂絵／深海大結晶との同期 */
  homeResonance: 'sand' | 'crystal' | null;
}

/** 読み込みの循環（WorldAgent → AgentBehavior → ここ）で既存の定数がまだ評価されていない時に読まないよう、最初に使う時に作る */
function mistBody(): BodyTerms {
  return {
    homeBandLevel: NATIVE_HOME_LEVEL.highlander,
    feedBand: { bands: RIDGE_BANDS },
    formed: true,
    funeral: { dissolve: 'etherealness', line: 85, to: 'mistPeak' },
    tide: { line: 0.48, lowAtLine: false },
    outPhase: 'low_tide',
    homing: 'ridgeWalk',
    bondForage: false,
    rebel: { bandLevel: 0.52, overBond: true },
    awayBandLevel: 0.46,
    mistBody: true,
    shedsAmber: false,
    homeResonance: 'sand',
  };
}

function seaBody(): BodyTerms {
  return {
    homeBandLevel: NATIVE_HOME_LEVEL.abyssal,
    feedBand: { bands: SEA_BANDS },
    formed: true,
    funeral: { dissolve: 'noise', line: 94, to: 'deepCrystal' },
    tide: { line: 0.52, lowAtLine: true },
    outPhase: 'high_tide',
    homing: 'seaFeed',
    bondForage: true,
    rebel: { bandLevel: 0.44, overBond: false },
    awayBandLevel: 0.5,
    mistBody: false,
    shedsAmber: true,
    homeResonance: 'crystal',
  };
}

let made: { mist: BodyTerms; sea: BodyTerms } | null = null;

const SETTLED_BODY: BodyTerms = {
  homeBandLevel: null,
  feedBand: null,
  formed: true,
  funeral: null,
  tide: null,
  outPhase: null,
  homing: null,
  bondForage: false,
  rebel: null,
  awayBandLevel: null,
  mistBody: false,
  shedsAmber: false,
  homeResonance: null,
};

/** 本人の身体の条件（種族を読むのはここだけ。形成の段は本人の genesis） */
export function bodyTermsOf(a: WorldAgent): BodyTerms {
  if (!made) made = { mist: mistBody(), sea: seaBody() };
  const base = a.species === 'highlander' ? made.mist : a.species === 'abyssal' ? made.sea : SETTLED_BODY;
  return a.genesis === 'climbed' ? base : { ...base, formed: false };
}

/** 本人が今、体の食べ・休める帯にいるか（naturalFoodAtHand と同じ線を身体の条件から読む） */
export function atFeedBand(body: BodyTerms, a: WorldAgent): boolean {
  const f = body.feedBand;
  if (!f) return false;
  return f.bands.includes(bandAt(a.x, a.y));
}

/** 本人が感じた潮の段（既存の判定：山 tide < 0.48 で干潮、海 tide > 0.52 で満潮） */
export function tidePhaseOf(body: BodyTerms, tide: number): 'low_tide' | 'high_tide' {
  const t = body.tide;
  if (!t) return 'low_tide';
  return (t.lowAtLine ? tide <= t.line : tide < t.line) ? 'low_tide' : 'high_tide';
}
