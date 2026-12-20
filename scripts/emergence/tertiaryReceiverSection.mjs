/**
 * 第1段階の追加修正（2026-12-20 その8）：三次産業（酒場・語り・傭兵）の受け手の判定を、受け手本人の知覚と本人の兆しに閉じた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「三次受け手:」。増やすのは TertiaryService（runTertiaryIndustry・receiversOf・noteReceived）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionTertiaryReceiver(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '三次受け手:';
  const JOBS = ['innkeeper', 'storyteller', 'mercenary'];
  L.push('## 三次産業の受け手の知覚判定の置き換え（2026-12-20 その8）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「知覚を介さず判定した（配り手から見える距離の内の働く人間を、受け手の知覚を問わず受け手にした）」：数える場所はない。基準の runTertiaryIndustry の around()（deedSee の内の働く人間全員）を外し、受け手は TertiaryService.receiversOf だけで決まるので、件数は経路なしの0。確かめは構造確認（scripts/emergence/tertiaryReceiverStructureCheck.ts の T1〜T5）。【構造確認】',
    '- 「三次受け手:配る一巡り:<job>」：一巡り分働いた配り手が配りに入った回（runTertiaryIndustry。tert:働いたティックあり と同じ所）。【実走】',
    '- 「三次受け手:候補（deedSee 内の働く人間＝基準の受け手の範囲）:<job>」：receiversOf が拾った候補ごと（延べ）。【実走】',
    '- 「三次受け手:受けなかった:配り手を知覚していない:<job>」：候補のうち、受け手が配り手を perceivesPerson で知覚していない（延べ）。基準ではこの人も受け手だった。【実走】',
    '- 「三次受け手:受けなかった:本人に兆しなし（…）:<job>」：知覚していたが本人の状態に兆しがない（酒場：RestMeal.wantsRestMeal が偽、語り：濁り0、傭兵：反逆20以下）。【実走】',
    '- 「三次受け手:受けなかった:亭主の振る舞える保存食が尽きた:innkeeper」「三次受け手:受けなかった:見張りの一巡りの人数（3人）を超えた:mercenary」：受けに来たが配り手の側の量（基準の値）が尽きた。【実走】',
    '- 「三次受け手:受けた（本人の知覚と本人の兆しから）:<job>」：効果が届いた受け手ごと（noteReceived）。本人の知覚・本人の状態から判定した件数。【実走】',
    '- 「三次受け手:監査:配り手を知覚せずに受けた:<job>」：noteReceived の監査（構造上0）。知覚していない相手を参照した件数にあたる。欄が無ければ0。【実走の監査】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/tertiaryReceiverStructureCheck.ts（T）。',
    '- 既存の「tert:」の欄（三次産業（tert:。実行全体。職ごと）の表）は数える場所・条件を変えていない。tert:受け手 は「三次受け手:受けた…」と同じ数になる。', ''
  );
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '知覚を介さず判定した（基準の around()）', '0（経路なし。構造確認 T1）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const j of JOBS) {
      const ran = seen.has(`配る一巡り:${j}`);
      for (const k of [`配る一巡り:${j}`, `候補（deedSee 内の働く人間＝基準の受け手の範囲）:${j}`, `受けた（本人の知覚と本人の兆しから）:${j}`])
        if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
      const a = `監査:配り手を知覚せずに受けた:${j}`;
      if (!seen.has(a)) got.push([a, ran ? 0 : '0（経路を通っていない）']);
    }
    for (const [k, v] of got.sort((x, y) => (x[0] < y[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（三次受け手:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
