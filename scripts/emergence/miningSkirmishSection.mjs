/**
 * 鉱山の小競り合いの、本人の知覚による激しさ（2026-12-20 判断5）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「鉱山の小競り合い:」（src/engine/MiningSkirmishSense.noteSkirmish）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const P = '鉱山の小競り合い:';

export function sectionMiningSkirmish(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 鉱山の小競り合いの激しさ（本人の知覚による。2026-12-20 判断5）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「鉱山の小競り合い:」を除く）', '');
  L.push(
    '- 対象経路：src/engine/ConflictAndCommunityEngine.tryMiningSkirmish（processConflicts から。抗争の見直しの Tick に、経済の範囲ごとの働く人間の一覧で呼ばれる）。激しさは src/engine/MiningSkirmishSense（行為者の目に入る鉱脈＝VeinSight.veinsInSight、行為者が知覚している他の鉱夫＝InterpreterSense.perceivesPerson）。',
    '- 「判断:見た（Tick）」：tryMiningSkirmish が呼ばれるたび。【実走】',
    '- 「判断:奪い合いの場にいる行為者あり（Tick）」「判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick）」：skirmishActor の結果（鉱夫を強欲の順に見て、目に入る鉱脈が1以上かつ知覚している他の鉱夫が1以上の最初の者）。【実走】',
    '- 「火種は満ちたが干潮でない（Tick）」：火種が1に達し、行為者がいるが干潮でない Tick。【実走】',
    '- 「起きた（件）」：小競り合いが起きた（勝敗・奪い・半塩化）。「起きた:行為者の目に入る鉱脈（計）」「起きた:行為者が知覚した鉱夫・本人を含む（計）」「起きた:激しさ（計）」：起きた時の行為者の量の合計。【実走】',
    '- 「監査:相手を行為者が知覚していなかった（件）」：起きた時に相手を知覚していなかった件（構造上0）。【実走・監査】',
    '- 世界の鉱夫の数・世界の結節の総数・populationFactor を読んだ回数：読む行がない（数える場所がない）。確かめは構造確認 scripts/emergence/stage1RemainderStructureCheck.ts（K5a）。【構造確認】',
    ''
  );
  const keys = [
    '判断:見た（Tick）',
    '判断:奪い合いの場にいる行為者あり（Tick）',
    '判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick）',
    '火種は満ちたが干潮でない（Tick）',
    '起きた（件）',
    '起きた:行為者の目に入る鉱脈（計）',
    '起きた:行為者が知覚した鉱夫・本人を含む（計）',
    '起きた:激しさ（計）',
    '監査:相手を行為者が知覚していなかった（件）',
  ];
  for (const r of withF) {
    const c = r.result.family.counts;
    L.push(`### シード${r.result.seed}：経路ごとの件数（実行全体）`, '');
    head('欄', '件数');
    for (const k of keys) {
      const v = c[P + k] ?? 0;
      row(k, v === 0 ? '0（実走0件・未検証）' : f(v, k.includes('激しさ') ? 3 : 0));
    }
    for (const [k, v] of Object.entries(c).filter(([k]) => k.startsWith(P) && !keys.includes(k.slice(P.length)))) row(k.slice(P.length), f(v, 0));
    L.push('');
  }
}
