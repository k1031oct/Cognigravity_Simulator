/**
 * 第1段階の追加修正（2026-12-20 その3）：tick%40 の一斉減衰を、本人・覚え自身の経過へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄。OwnDay.noteOwnDay が増やす）の接頭辞「減衰:」。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionOwnDayDecay(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '減衰:';
  L.push('## tick%40 の一斉減衰の置き換え（2026-12-20 その3）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「世界の合図（tick%40）で進んだ」：数える場所はない。以前の経路（FoodMarket.isSavingsDayBoundary＝tick%40==0 の settleSavingsDay、Trade.processUnsold の tick%40==0、TradeLedger.processLedgers の tick%40==17 の recentObs×0.9・stress×0.95）をコードから外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/ownDayDecayStructureCheck.ts の D1・D2・D4・D6）。【構造確認】',
    '- 「減衰:貯蓄の日の締め:本人の日の区切りで締めた」：PopulationCarryingCapacity.processFoodConsumptionAndRegime の人間の食卓の繰り返しの中で、OwnDay.isOwnDayBoundary（本人の age が 40 の倍数）の時に settleSavingsDay を呼んだ件数。【実走】',
    '- 「減衰:言い値の覚え:本人の日の区切りで下げた（売れ残り）」「…上げた（売り切れ）」：Trade.processUnsold で、本人の日の区切りに品ごとに priceSeen を ×0.95／×1.03 した件数（品ごとに1）。【実走】',
    '- 「減衰:取引の覚え:覚え自身の経過で薄れた（読む・書く時）」「減衰:取引の覚え:薄れた1生活日の数（計）」：TradeLedger.fadeEntry。覚えを読む・書く時に、置かれてから（fadedTick 起点）丸1生活日以上経っていて recentObs か stress が0でなかった件数と、進めた日数の計。【実走】',
    '- 「…（世界の tick%40 の境目と重なった。偶然の一致）」：上の各件のうち、そのティックが以前の世界の合図の位相（貯蓄・言い値は tick%40==0、取引の覚えは tick%40==17）と同じだった件数。創始の世代は tick 0 に生まれていて本人の age と世界の tick が一致するため、本人の日の区切りが世界の境目と重なる。取引の覚えは processLedgers（tick%40==17 の交渉の引き金の見直し。今回の範囲外で残る）が読む時に薄れが進むことがある。どちらも進む量は本人・覚え自身の経過で決まる。【実走】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/ownDayDecayStructureCheck.ts（D）。', ''
  );
  const EXPECT = [
    '貯蓄の日の締め:本人の日の区切りで締めた',
    '言い値の覚え:本人の日の区切りで下げた（売れ残り）',
    '言い値の覚え:本人の日の区切りで上げた（売り切れ）',
    '取引の覚え:覚え自身の経過で薄れた（読む・書く時）',
    '取引の覚え:薄れた1生活日の数（計）',
  ];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '世界の合図（tick%40）で進んだ', '0（経路なし。構造確認 D1・D2・D4・D6）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 減衰の項目ごとの件数（減衰:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
