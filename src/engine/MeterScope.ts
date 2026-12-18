/**
 * 測定のための走査の範囲。通常の実行（画面・テスト）では off のまま：
 * 「これまでの全知の判定なら反応していたか」を数えるための、全脅威・全人口にまたがる比較は、測定スクリプト（emergence の runOne など）が on にした時だけ走る。
 * on でも判断には使わない（数えるだけ）。off の時の判断・移動・乱数は on の時と同じ。
 */
export const meterScope = { compare: false };
export const setMeterCompare = (on: boolean): void => {
  meterScope.compare = on;
};
