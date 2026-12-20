/**
 * 第1段階の追加修正（2026-12-20 その4）：Venues の tick%40==23 を、区画・施設・覚え自身の経過へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄。VenueOwnTime.noteVenueOwn が増やす）の接頭辞「場所:」。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionVenueOwnTime(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '場所:';
  L.push('## Venues の tick%40==23 の置き換え（2026-12-20 その4）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅）」：数える場所はない。以前の経路（Venues.processVenues の先頭の tick%40!==23 で戻る判定の後の一括処理）から、この4つを外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/venueOwnTimeStructureCheck.ts の V1・V2・V4b・V5・V6）。【構造確認】',
    '- 「場所:区画:区画自身の1生活日で薄れた（×0.85）」：VenueOwnTime.fadeCellsOwn（processVenues から毎 Tick）。区画が作られた tick を起点に丸1生活日経つごとに n・sx・sy を ×0.85 した日数の計。【実走】',
    '- 「場所:区画:薄れて消えた（区画の量が0.5未満）」：同じ fadeCellsOwn で、薄れた直後に量が 0.5 未満になって消えた区画の数。【実走】',
    '- 「場所:営んだ人:最後に営んでから自身の経過で外れた」：同じ fadeCellsOwn で、営んだ人の覚え（最後にそこで営んだ tick）から 200 Tick（USER_MEMORY）経って外れた件数。【実走】',
    '- 「場所:施設:最後に使われてから自身の経過で消えた」：VenueOwnTime.fadeVenuesOwn（processVenues から毎 Tick）。最後に使われてから 400 Tick（FADE_TICKS）経って消えた施設の数。【実走】',
    '- 「場所:残した:結晶化（世界の tick%40==23 の見直しのまま）」：2026-12-20 その9 で結晶化を営んだ本人の営みの時（Venues.crystallizeBy）へ移したので、この欄を増やす場所はない（経路なし）。結晶化の件数は「社会・組織の塊の置き換え」の節の「結晶化:」の欄。【構造確認】',
    '- 「…（世界の tick%40==23 と同じティックだった）」：上の各件のうち、そのティックが以前の世界の合図の位相 tick%40==23 と同じだった件数（VenueOwnTime.noteVenueOwn）。結晶化は必ずこの位相。【実走】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/venueOwnTimeStructureCheck.ts（V）。', ''
  );
  const EXPECT = [
    '区画:区画自身の1生活日で薄れた（×0.85）',
    '区画:薄れて消えた（区画の量が0.5未満）',
    '営んだ人:最後に営んでから自身の経過で外れた',
    '施設:最後に使われてから自身の経過で消えた',
  ];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅）', '0（経路なし。構造確認 V1・V2・V4b・V5・V6）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（場所:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
