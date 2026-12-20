/**
 * 本人の作った・売った品の履歴（2026-12-20。設計判断項目6）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「本人の品:」（src/engine/OwnGoods.noteOwnGoods）と
 * result.ownGoods（scripts/emergence/ownGoodsTrack.ts。終了時の要約）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const P = '本人の品:';

export function sectionOwnGoods(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family && r.result.ownGoods);
  if (withF.length === 0) return;
  L.push('## 本人の作った・売った品の履歴（職→品の固定表の置き換え。2026-12-20 設計判断項目6）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「本人の品:」を除く）', '');
  L.push(
    '- 「記録:作った:<品の欄>」：src/engine/WorkRounds.finishProduction（作った量が0より多い一巡りを作り終えた時）と WorkRounds.producedLot（一度に作り終えた品）から src/engine/OwnGoods.noteMadeGood。本人の ownGoods に（品の欄×巡りの技能）の1件を書く・足す。【実走】',
    '- 「記録:売った:<品>」：src/engine/Trade.noteDeal（売り買いが成った時）と Trade.noteBarter（交換が成った時。2026-12-20 判断7から）から OwnGoods.noteSoldGood。売り手・交換で品を渡した側の ownGoods に（品の欄×その時の本人の職）の1件を書く・足す。対価の有無で区別しない。【実走】',
    '- 「記録:交換で渡した:<品>」：上の「記録:売った」のうち Trade.noteBarter から数えた分（品を渡した側は <品>、食料を渡した側は food）。「記録:交換で食料が0（食料の側は数えない）」：noteBarter で移った食料が0だった件。測定のみ。【実走】',
    '- 「見直し:履歴の品で見込みが決まった（人）」「見直し:履歴なし（どの働き方にも品を仮定しない）」「見直し:履歴の品で見込みが決まった働き方（件）」「見直し:うち今の職でない働き方（件）」：src/engine/JobAssignment.reviewJobs の見直しのたび（見直した人1人につき1回、noteReviewGoods）。priceHope と同じ OwnGoods.ownKindsUnder で、全職のうち本人がその働き方で作った・売った品のある職を数える。測定のみ。【実走】',
    '- 「尋ねられた品:聞き手の履歴で作り手と決まった」「…（今の職と違う働き方）」「尋ねられた品:聞き手に履歴なし（作り手としない）」：src/engine/JobDemand.producerJob（tellWant から。尋ねた人に支払いの見込みがあり、言葉が通じた時）。聞き手本人の履歴（OwnGoods.ownWorkFor、職の働き方だけ）で決める。【実走】',
    '- 「売れ残り:履歴の働き方の実績へ返した」「…（今の職と違う働き方）」「売れ残り:履歴なし（どの働き方の実績へも返さない）」：src/engine/Trade.processUnsold（本人の日の区切りで、今日売れず、売れる量が残っている品ごと）。【実走】',
    '- 「売上:作った履歴の技能へ数えた」「…（今の職と違う働き方）」「売上:作った履歴なし（技能へ数えない）」：src/engine/Skills.noteSale（noteDeal から。運び売りの食料は従来どおり carry で、この欄には入らない）。売り手本人の作った記録（OwnGoods.ownWorkFor、作った記録だけ）。【実走】',
    '- 固定表を読む経路が残っていないこと：構造確認 scripts/emergence/ownGoodsStructureCheck.ts（G0）。【構造確認】',
    '- 終了時の要約（scripts/emergence/ownGoodsTrack.ts）：生きている社会の担い手（isSocialBeing）ごとの履歴の有無、品の欄ごとの件数・作った量・売れた回数、職の名と履歴の品の食い違い（基準 5357348 の JOB_PRODUCT の写しと比べる。写しは測定の比べる先だけで、src は読まない）。【実走・測定のみ】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const og = r.result.ownGoods;
    const get = (k) => c[P + k] ?? 0;
    const sumPrefix = (pre) => Object.entries(c).filter(([k]) => k.startsWith(P + pre)).reduce((s, [, v]) => s + v, 0);
    const cell = (n) => (n === 0 ? '0（実走0件・未検証）' : f(n, 0));
    L.push(`### シード${r.result.seed}：経路ごとの件数（実行全体）`, '');
    head('欄', '件数');
    for (const [k, v] of Object.entries(c).filter(([k]) => k.startsWith(P + '記録:')).sort()) row(k.slice(P.length), f(v, 0));
    row('記録:作った（合計）', cell(sumPrefix('記録:作った:')));
    row('記録:売った（合計）', cell(sumPrefix('記録:売った:')));
    for (const k of [
      '見直し:履歴の品で見込みが決まった（人）',
      '見直し:履歴なし（どの働き方にも品を仮定しない）',
      '見直し:履歴の品で見込みが決まった働き方（件）',
      '見直し:うち今の職でない働き方（件）',
      '尋ねられた品:聞き手の履歴で作り手と決まった',
      '尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方）',
      '尋ねられた品:聞き手に履歴なし（作り手としない）',
      '売れ残り:履歴の働き方の実績へ返した',
      '売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方）',
      '売れ残り:履歴なし（どの働き方の実績へも返さない）',
      '売上:作った履歴の技能へ数えた',
      '売上:作った履歴の技能へ数えた（今の職と違う働き方）',
      '売上:作った履歴なし（技能へ数えない）',
    ])
      row(k, cell(get(k)));
    row('固定表を読む経路', '経路なし（構造確認 G0）');
    L.push('');
    L.push(`### シード${r.result.seed}：終了時の履歴（生きている社会の担い手）`, '');
    head('種族', '人数', '履歴あり', '履歴なし（品なし）', '職あり', '職ありで履歴なし');
    for (const [sp, v] of Object.entries(og.bySpecies)) row(sp, v.people, v.withHistory, v.noHistory, v.withJob, v.withJobNoHistory);
    L.push('');
    head('項目', '値');
    row('記録の件数（品の欄×働き方）', og.entries);
    row('作っただけ／売っただけ／両方', `${og.entriesMadeOnly}／${og.entriesSoldOnly}／${og.entriesBoth}`);
    row('記録の働き方が今の職と違う件数', og.entriesOtherThanJob);
    row('品の欄ごとの件数', Object.entries(og.entriesByOut).map(([k, v]) => `${k}:${v}`).join('、') || 'なし');
    row('品の欄ごとの作った量', Object.entries(og.madeByOut).map(([k, v]) => `${k}:${v}`).join('、') || 'なし');
    row('品の欄ごとの売れた回数', Object.entries(og.soldByOut).map(([k, v]) => `${k}:${v}`).join('、') || 'なし');
    L.push('');
    L.push(`### シード${r.result.seed}：職の名と履歴の品の食い違い（終了時。基準の固定表の写しと比べる。測定のみ）`, '');
    head('項目', '人数');
    row('表に品のある職に就いている人', og.jobTablePeople);
    row('うち表の品を一つも作った・売ったことがない（品なし扱い）', og.jobTableNoneOfTable);
    row('うち表にない品を作った・売ったことがある', og.jobTableHasOutside);
    row('表に品のない職に就いていて履歴のある人', og.jobNoTableButHistory);
    row('表にない品の内訳（職→品の欄：人数）', Object.entries(og.outsideByJob).map(([k, v]) => `${k}:${v}`).join('、') || 'なし');
    L.push('');
  }
}
