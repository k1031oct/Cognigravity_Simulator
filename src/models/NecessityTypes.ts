/**
 * 必需品（衣・住）と商売の型（docs/necessities-commerce-spec-2026-12-11.md）
 *
 * 衣と住まいは個体の持ち物として置き、種族ごとに形が違う（他種族の物はそのまま使えない）。
 * 世界の側に置くのは外から数えるための累計だけ（社会の値にしない）。
 */

import type { Species } from './types';

/** 住まい：建てた場所と傷み。そこにいる間は曝露を遮り、子を守る。持ち主の種族の形で建つ */
export interface Dwelling {
  x: number;
  y: number;
  /** 1 で新しく、0 で崩れる */
  integrity: number;
  species: Species;
  builtTick: number;
}

type PerSpecies<T> = Record<Species, T>;
const per = <T>(f: () => T): PerSpecies<T> => ({ human: f(), abyssal: f(), highlander: f() });

export interface NecessityStats {
  /** 曝露で削れた体力（種族別）・曝露の失敗として学習に渡した件数 */
  exposureDamage: PerSpecies<number>;
  exposureFailures: PerSpecies<number>;
  /** 衣を作った・住まいを建てた・住まいが崩れた（種族別） */
  clothingMade: PerSpecies<number>;
  dwellingsBuilt: PerSpecies<number>;
  dwellingsCollapsed: PerSpecies<number>;
  /** 材が採れず作れなかった */
  materialShort: number;
  /** 衣の材の溜め場で仕立てた衣 */
  clothingFromStore: number;
  /** 標本：衣を着ている・住まいを持つ（種族別）と標本数 */
  clothedSamples: PerSpecies<number>;
  housedSamples: PerSpecies<number>;
  samples: PerSpecies<number>;
  /** 住まいに守られたお産（母が住まいを持つ） */
  shelteredBirths: number;
  /** 衣の循環：擦り切れてなくなった・持ち主の死で失われた・繕った・子へ受け継がれた・親が子に作った */
  clothingWornOut: number;
  clothingLostAtDeath: number;
  clothingRepaired: number;
  clothingInherited: number;
  clothingForChild: number;
  /** 住まいの循環：伴侶の住まいに共に住んだ・親の住まいを見て育った人が建てた */
  dwellingsShared: number;
  dwellingsLearned: number;
}

export function createNecessityStats(): NecessityStats {
  return {
    exposureDamage: per(() => 0),
    exposureFailures: per(() => 0),
    clothingMade: per(() => 0),
    dwellingsBuilt: per(() => 0),
    dwellingsCollapsed: per(() => 0),
    materialShort: 0,
    clothingFromStore: 0,
    clothedSamples: per(() => 0),
    housedSamples: per(() => 0),
    samples: per(() => 0),
    shelteredBirths: 0,
    clothingWornOut: 0,
    clothingLostAtDeath: 0,
    clothingRepaired: 0,
    clothingInherited: 0,
    clothingForChild: 0,
    dwellingsShared: 0,
    dwellingsLearned: 0,
  };
}
