/**
 * 脅威の高さ・立てる音（2026-12-19 ユーザー判断「脅威の高さ・音の定義はやるべき」で新設）。
 *
 * 既存の視界の定義（data/senses の SEEN_SIZE：ear＝立てる音の届きやすさ、tall＝地面からの高さ m）と同じ尺度で、脅威の種類ごとに置く。
 * 導き方（新しく置いた値はこの式と、そこから出る値だけ）：
 *  - 既存の脅威のデータで体の大きさに当たるのは THREAT_DEFINITIONS の body（死骸の大きさ。人間 1.0 基準）だけ。
 *  - body は量（体積・重さ）の尺度なので、長さ（高さ）と音の届きやすさは body の立方根で人の値に掛ける：
 *      s = ∛body、 tall = SEEN_SIZE.person.tall × s、 ear = SEEN_SIZE.person.ear × s
 *  - 人の尺度（person：tall 2m・ear 0.8）に照らして置いた。種類ごとの鳴き声・水中か陸かの違いは既存のデータから導けないので入れていない。
 * 目で見える距離は既存の threatSee（見晴らし・霧）のままで、ここでは変えない。
 */
import { SEEN_SIZE } from './senses';
import { THREAT_DEFINITIONS, type ThreatKind } from './threats';

export interface ThreatSenseSize {
  /** ∛body（人間 1.0） */
  scale: number;
  /** 地面からの高さ（m）。間の地面・建物の遮蔽（space/Occlusion.shadeOf）に渡す */
  tall: number;
  /** 立てる音・振動の届きやすさ（SEEN_SIZE の ear と同じ倍率。耳の届く距離 earM に掛ける） */
  ear: number;
}

export const THREAT_SENSE_SIZE: Record<ThreatKind, ThreatSenseSize> = Object.fromEntries(
  (Object.keys(THREAT_DEFINITIONS) as ThreatKind[]).map((k) => {
    const s = Math.cbrt(THREAT_DEFINITIONS[k].body);
    return [k, { scale: s, tall: SEEN_SIZE.person.tall * s, ear: SEEN_SIZE.person.ear * s }];
  })
) as Record<ThreatKind, ThreatSenseSize>;

/** すべての脅威のうち、いちばん大きな音の届きやすさ（候補を探す半径にだけ使う。判断の距離ではない） */
export const MAX_THREAT_EAR = Math.max(...Object.values(THREAT_SENSE_SIZE).map((v) => v.ear));
