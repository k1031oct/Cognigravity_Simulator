/**
 * 第1段階の追加修正（2026-12-20 その5）：商人の交換を、商人本人の知覚・相手の申し出・本人の覚えから決める形へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄。MerchantExchange.merchantExchange が増やす）の接頭辞「商人:」。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionMerchantExchange(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '商人:';
  L.push('## 商人の交換の置き換え（2026-12-20 その5）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分）」：数える場所はない。以前の経路（IndustrySupplyChainEngine.deliverWorkerFood の merchant の分岐）を外し、MerchantExchange.merchantExchange だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/merchantExchangeStructureCheck.ts の M1〜M4・M9）。【構造確認】',
    '- 「商人:交換を試みた（一巡り）」：merchantExchange の入口（商人の仕事の一巡りが満ちた時、deliverWorkerFood から）。【実走】',
    '- 「商人:閉じ込められていて相手に会えなかった」：商人本人が spatial.trapped。【実走】',
    '- 「商人:見える距離（deedSee）の内だが知覚していない非人間を相手にしなかった（延べ）」：deedSee の内の非人間のうち perceivesPerson が偽だった延べ人数（基準ではこの相手も選ばれえた）。【実走】',
    '- 「商人:知覚している相手がいなかった」：知覚した非人間が0人。【実走】',
    '- 「商人:知覚した相手が売りに出す食料を持たなかった」：知覚した相手の sellable(food) がすべて 0.05 未満。【実走】',
    '- 「商人:値が折り合わなかった（双方の言い値の覚えが寄った）」：Trade.settlePrice が null。【実走】',
    '- 「商人:手持ちの塩貨で払えなかった」：払える量が0。【実走】',
    '- 「商人:交換が成立した（本人の知覚・相手の申し出・本人の覚えから）」と、その量・塩貨：noteSeenFoodDeal まで進んだ件数。【実走】',
    '- 「商人:監査:知覚していない相手と成立した」「商人:監査:相手が売りに出した量を超えて移した」：成立の直後に数える監査（構造上0）。欄が無ければ0。【実走の監査】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/merchantExchangeStructureCheck.ts（M）。', ''
  );
  const EXPECT = [
    '交換を試みた（一巡り）',
    '知覚している相手がいなかった',
    '知覚した相手が売りに出す食料を持たなかった',
    '値が折り合わなかった（双方の言い値の覚えが寄った）',
    '交換が成立した（本人の知覚・相手の申し出・本人の覚えから）',
  ];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分）', '0（経路なし。構造確認 M1〜M4・M9）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const k of ['監査:知覚していない相手と成立した', '監査:相手が売りに出した量を超えて移した']) if (!seen.has(k)) got.push([k, 0]);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（商人:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
