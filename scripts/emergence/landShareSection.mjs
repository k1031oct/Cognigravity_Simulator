/**
 * 第1段階の追加修正（2026-12-20 その2）：土地の開発度と労働力の合算・分け前を、本人の働きと区画の状態へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「土地:」と、result.landPlots（LandPlots.summarizePlots。終了時）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionLandShare(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '土地:';
  L.push('## 土地の開発度と労働力の合算・分け前（2026-12-20 その2）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「世界が労働力を合算した」「世界が式で分け前を配った」：数える場所はない。以前の経路（JobAssignment.countJobLabor、IndustrySupplyChainEngine.updateDevelopment・deliverWorkerFood の landLabor／perLand／cultivated÷合計・漁の 1/(1+土地の漁師/10)）をコードから外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/landShareStructureCheck.ts の L1・L2。ソース）。【構造確認】',
    '- 「土地:本人の働いた分と区画の残りから取り分が決まった:<職>」：LandPlots.workPlot。IndustrySupplyChainEngine.deliverWorkerFood で、人間の養殖・畑・牧畜の本人が仕事場で働き、supplyProgress が一巡した時に1つ。取り分＝本人のいる区画の残りの実り×(1−exp(−本人の人日×3.25／区画の上限\'))。【実走】',
    '- 「土地:取り分0（区画の残りが尽きていた・働いた分0）:<職>」「土地:取り分の量（計）:<職>」：同じ時に、取り分が0だった件数と取り分の合計量。【実走】',
    '- 「土地:本人の働きが区画の開発度に積み上がった:<aqua|farm>」：同じ時に、本人の人日×0.012 が本人のいる区画の開発度に足されて増えた件数（満ちていて増えなければ「積み上がらなかった」）。【実走】',
    '- 「土地:放置の間に区画の開発度が荒れた（区画の時計で読んだ時）」：LandPlots.readPlot。区画を読んだ時に、最後に働かれた後の放置の分（0.01／1生活日）で開発度が下がった件数。世界が全区画を回す処理はない。【実走】',
    '- 「土地:漁:本人の人日で野生から獲った（土地の漁師の合算なし）」：deliverWorkerFood の fisher_hunter の一巡り。漁の量は本人の人日×3.55 を harvestWildFood へ渡し、野生の群れの減りだけで決まる。【実走】',
    '- 「産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots）」：養殖の本人が一巡りを仕上げた時（潮珀）。WorkSettlement.noteSettleInputs。【実走】',
    '- 取り分を「相手との接触・取引・記録」から決める経路は、今回置いていない（取り分は本人の人日と区画の残りだけ。取った後の売り買い・渡しは既存の経路）。',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/landShareStructureCheck.ts（L）。', ''
  );
  const EXPECT = [
    '本人の働いた分と区画の残りから取り分が決まった:aquaculturist', '本人の働いた分と区画の残りから取り分が決まった:farmer', '本人の働いた分と区画の残りから取り分が決まった:herder',
    '本人の働きが区画の開発度に積み上がった:aqua', '本人の働きが区画の開発度に積み上がった:farm',
    '放置の間に区画の開発度が荒れた（区画の時計で読んだ時）', '漁:本人の人日で野生から獲った（土地の漁師の合算なし）',
  ];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '世界が労働力を合算した', '0（経路なし。構造確認 L1）']);
    rows.push([r.result.seed, '世界が式で分け前を配った', '0（経路なし。構造確認 L2）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
    const k2 = '産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots）';
    rows.push([r.result.seed, k2, c[k2] ?? '実走0件（未検証）']);
  }
  L.push('### 土地の取り分と開発度（土地:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
  L.push('### 終了時の区画の状態（LandPlots.summarizePlots。最後の文明紀の生態系の区画）', '');
  head('シード', '種類', '働かれたことのある区画', '開発度の最大', '開発度の平均');
  for (const r of withF) {
    const lp = r.result.landPlots ?? {};
    const ks = Object.keys(lp);
    if (ks.length === 0) row(r.result.seed, 'なし', 0, 'n/a', 'n/a');
    for (const k of ks) row(r.result.seed, k, lp[k].plots, f(lp[k].devMax, 3), f(lp[k].devMean, 3));
  }
  L.push('');
}
