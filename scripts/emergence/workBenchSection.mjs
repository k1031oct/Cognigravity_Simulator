/**
 * 第1段階の追加修正（2026-12-20 その6）：工房の職場（bench）を、本人が見て覚えている工房／住まいから決める形へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「工房:」。増やすのは WorkBench.noteBench / noteBenchMade（HumanBehavior の workshop の分岐から）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionWorkBench(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '工房:';
  L.push('## 工房の職場の置き換え（2026-12-20 その6）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに）」：数える場所はない。HumanBehavior の workshop の分岐から venueFor と集まり場+50m を外し、WorkBench.benchFor だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/workBenchStructureCheck.ts の W1〜W3）。【構造確認】',
    '- 「工房:仕事場を決めた:<本人が覚えている工房|住まい>（延べTick）」：workshop の分岐に入った Tick ごと（WorkBench.noteBench）。【実走】',
    '- 「工房:仕事場に着いていた:<…>（延べTick）」：その Tick に本人が仕事場から AT_VENUE_M（60m）以内にいた。【実走】',
    '- 「工房:仕事場に着いて働いた:<…>（延べTick）」：着いていて、材の待ち（waitingForSupply）でなく markWork が働いたことにした Tick。【実走】',
    '- 「工房:品を作り終えた:<…>」：道具職人が品を作り終え、Venues.noteActivity（工房の営み）を記した時（WorkBench.noteBenchMade）。【実走】',
    '- 「工房:監査:覚えていない工房を仕事場にした」「工房:監査:住まいから通える距離の外の工房を仕事場にした」：noteBench の監査（構造上0）。欄が無ければ0。【実走の監査】',
    '- 「工房:（測定のみ）以前の式なら:<住まいから通える工房（知覚を問わない）|集まり場+50m|住まい>／今:<…>（延べTick）」：比べるためだけに以前の式（venueFor ?? 集まり場+50m ?? 住まい）を計算し、今の仕事場の種類と組にして数える。集まり場は gatherPlace を呼ばず（呼ぶと gatherPlace の毎ティックの使い回しの順が変わるため）、住む生きた領域の中心を直接読む。住む領域が廃れていた時は位置を求めない。判断へは戻さない。【実走・測定のみ】',
    '- 「工房:（測定のみ）働いたが、以前の式の仕事場の位置を測定で求めなかった（未分離）:<…>（延べTick）」：上の廃れた領域の場合に働いた Tick。以前の式の内か外かを分けていない。【実走・測定のみ】',
    '- 「工房:（測定のみ）通える距離に工房があるが本人は覚えていない（延べTick）」：以前の式なら工房を使えたが、本人は見て覚えていない Tick。【実走・測定のみ】',
    '- 「工房:（測定のみ）以前の式の仕事場の外で、本人の営みで働いた:<…>（延べTick）」：働いた Tick のうち、以前の式の仕事場から 60m の外だった Tick（式の範囲外だが本人の営みで使えた）。【実走・測定のみ】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/workBenchStructureCheck.ts（W）。', ''
  );
  const EXPECT = [
    '仕事場を決めた:本人が覚えている工房（延べTick）',
    '仕事場を決めた:住まい（延べTick）',
    '仕事場に着いて働いた:本人が覚えている工房（延べTick）',
    '仕事場に着いて働いた:住まい（延べTick）',
    '品を作り終えた:本人が覚えている工房',
    '品を作り終えた:住まい',
    '（測定のみ）以前の式の仕事場の外で、本人の営みで働いた:本人が覚えている工房（延べTick）',
    '（測定のみ）以前の式の仕事場の外で、本人の営みで働いた:住まい（延べTick）',
  ];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに）', '0（経路なし。構造確認 W1〜W3）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const k of ['監査:覚えていない工房を仕事場にした', '監査:住まいから通える距離の外の工房を仕事場にした']) if (!seen.has(k)) got.push([k, 0]);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（工房:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
