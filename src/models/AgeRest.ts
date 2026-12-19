/**
 * 本人の体の状態：老いて（沈殿葬・霧散葬へ）向かっているか。behaveAbyssal／behaveHighlander の先頭の条件と同じ線。
 * 判断（BaseBuilding の動けるか）と測定（BaseBuildMeter の理由の分類）の両方がここを読む。測定器のファイルには置かない
 */
import type { WorldAgent } from './WorldAgent';

export function headingToRest(a: WorldAgent): boolean {
  return a.age > a.maxAge * 0.88 || (a.species === 'abyssal' && a.noise > 94) || (a.species === 'highlander' && a.etherealness > 85);
}
