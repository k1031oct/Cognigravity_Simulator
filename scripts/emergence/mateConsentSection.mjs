/**
 * 伴侶成立の一方ずつの相互同意（2026-12-20）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「相互同意:」（src/engine/MateConsentMeter.ts）と result.mateConsent。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const P = '相互同意:';
const KINDS = ['人間同士', '意識直後の異種'];

export function sectionMateConsent(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 伴侶成立の一方ずつの相互同意（閾値到達の瞬間の双方同時の成立の置き換え。2026-12-20）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「相互同意:」を除く）', '');
  L.push(
    '- 対象経路：src/models/AgentInteraction.applyAgentInteractionsAndMovement の伴侶形成（人間同士／意識直後の異種）→ src/engine/MateConsent.mateIntent。本人（agent）の番に、既存の組の条件と copresent（本人が相手を知覚）を満たして本人の相手への蓄積を足した後に呼ばれる。閾値は 人間同士 HUMAN_BOND_THRESHOLD（14）／意識直後の異種 20（従来の値の写し）。',
    '- 「申し出:<種類>」：本人の蓄積が閾値以上で、相手の本人への申し出が生きていない時、本人の相手ごとの蓄積の記録（bondWith の offer）に申し出のティックを書いた回数（同じ記録への2度目以降は数えない）。partnerId は書かない。【実走】',
    '- 「同意で成立:<種類>」：本人の蓄積が閾値以上で、相手の本人への申し出が生きている（MateConsent.offerOpen：相手の記録に offer があり、相手の今の蓄積が閾値以上、相手に伴侶なし）時、本人が同意して、本人の処理の中で双方の partnerId を書いた回数。【実走】',
    '- 「申し出から同意までのTick:<種類>」：成立した申し出の、申し出のティックから同意のティックまでの和（平均＝和÷同意で成立）。【実走】',
    '- 「知覚していない相手への申し出:<種類>」「知覚していない相手への同意:<種類>」：申し出・同意の時に、本人が相手を知覚していなかった（InterpreterSense.perceivesPerson が偽）回数。呼ぶ側の copresent を通った後なので構造上は0。【実走】',
    '- 閾値到達の瞬間に双方同時で成立した件数：数える場所はない（双方の partnerId を書くのは mateIntent が consented を返した時だけで、consented は相手の生きている申し出がある時だけ）。確かめは構造確認 scripts/emergence/mateConsentStructureCheck.ts（M0・M1）。【構造確認】',
    '- 「申し出を受けている側の番:<止まった条件>（Tick×組）:<種類>」：相手（other）の本人（agent）への申し出が生きている組が伴侶形成の距離内にいる、本人の番の1回ごとに、既存の組の条件のどれで止まったか（条件の順の最初。AgentInteraction.humanGateOf／crossGateOf。測定のみで、知覚は perceivesPerson で見る）。「条件はそろった（蓄積へ進む）」はその後の蓄積・同意へ進んだ回数。【実走】',
    '- 「申し出を受けている側の番:蓄積が閾値未満（Tick×組）:<種類>」：条件がそろって本人の蓄積を足したが、本人の蓄積が閾値未満で同意しなかった回数（mateIntent）。【実走】',
    '- 「成立時に申し出た側が伴侶の場所を覚えた元:<perceived|held|none>」：異種の成立時、申し出た側（other）の伴侶の居場所の覚え（mateX/mateY）を、いま知覚している位置（perceived）／本人の最後に見た場所（held。InterpreterSense.personFix）から書いたか、どちらもなく書き換えなかったか（none）。【実走】',
    '- 終了時の分類（result.mateConsent。MateConsentMeter.mateConsentSummary）：申し出の帳面（申し出1件ごと）を、成立／同じ組へ再び申し出（前の記録が消えた後）／終了時の状態（死亡・別の相手と成立・記録の押し出し・申し出が薄れた・相手の蓄積不足・相手が知覚していない・体の条件・冷却中・未分離）に、この順の最初で分けた。終了時の状態は終了時点の値で、途中の理由ではない。【実走】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const g = (k) => c[P + k];
    const v0 = (x, d = 0) => (x === undefined ? '0' : f(x, d));
    L.push(`### シード${r.result.seed}：申し出・同意`, '');
    head('欄', ...KINDS);
    row('申し出', ...KINDS.map((k) => (g(`申し出:${k}`) === undefined ? '実走0件（未検証）' : f(g(`申し出:${k}`), 0))));
    row('同意で成立', ...KINDS.map((k) => (g(`同意で成立:${k}`) === undefined ? '実走0件（未検証）' : f(g(`同意で成立:${k}`), 0))));
    row('申し出から同意までのTick（平均）', ...KINDS.map((k) => (g(`同意で成立:${k}`) ? f((g(`申し出から同意までのTick:${k}`) ?? 0) / g(`同意で成立:${k}`), 1) : 'n/a')));
    row('同意したが帳面に申し出がない', ...KINDS.map((k) => v0(g(`同意したが帳面に申し出がない:${k}`))));
    row('知覚していない相手への申し出', ...KINDS.map((k) => v0(g(`知覚していない相手への申し出:${k}`))));
    row('知覚していない相手への同意', ...KINDS.map((k) => v0(g(`知覚していない相手への同意:${k}`))));
    row('閾値到達の瞬間に双方同時で成立', ...KINDS.map(() => '0（経路なし。構造確認 M0・M1）'));
    L.push('');
    const gates = new Set();
    for (const k of Object.keys(c)) {
      const m = k.match(/^相互同意:申し出を受けている側の番:(.+):(人間同士|意識直後の異種)$/);
      if (m) gates.add(m[1]);
    }
    L.push(`### シード${r.result.seed}：申し出を受けている側の番（Tick×組）`, '');
    if (gates.size === 0) L.push('- 実走0件（未検証）', '');
    else {
      head('止まった条件', ...KINDS);
      for (const gname of [...gates].sort()) row(gname, ...KINDS.map((k) => v0(g(`申し出を受けている側の番:${gname}:${k}`))));
      L.push('');
    }
    L.push(`### シード${r.result.seed}：異種の成立時に申し出た側が伴侶の場所を覚えた元`, '');
    head('元', '件数');
    for (const how of ['perceived', 'held', 'none']) row(how, v0(g(`成立時に申し出た側が伴侶の場所を覚えた元:${how}`)));
    L.push('');
    const mc = r.result.mateConsent;
    L.push(`### シード${r.result.seed}：申し出ごとの終了時の分類（帳面の申し出 ${mc ? mc.offers : 'n/a'} 件）`, '');
    if (!mc || mc.offers === 0) L.push('- 実走0件（未検証）', '');
    else {
      const whys = new Set();
      for (const k of KINDS) for (const w of Object.keys(mc.byKind[k] ?? {})) whys.add(w);
      head('分類', ...KINDS);
      for (const w of [...whys]) row(w, ...KINDS.map((k) => f(mc.byKind[k]?.[w] ?? 0, 0)));
      L.push('');
    }
  }
}
