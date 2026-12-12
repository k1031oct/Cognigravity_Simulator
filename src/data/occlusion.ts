/**
 * 視線を遮る建物の形（docs/vision-occlusion-spec-2026-12-12.md。DATA_FLOW.md 7章）
 *
 * 高さは見る対象としての高さ（data/senses の SEEN_SIZE）と同じものを使う。ここに置くのは幅だけ。
 */

/** 建物の中心から壁まで（m）：施設・住まい */
export const FACILITY_HALF_M = 14;
export const HOME_HALF_M = 6;
