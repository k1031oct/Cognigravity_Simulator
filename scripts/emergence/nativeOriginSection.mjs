/**
 * 2026-12-21 判断19 (b)：海・山の民の現れ方の「元」を親の記録として付けた測定の節。
 * emergenceReport.mjs から呼ばれる。値は runOne.ts の result.family.counts の接頭辞「元の記録:」（src/engine/NativeOrigin.ts）と、
 * result.nativeOrigin（終了時の originSnapshot）。測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。
 * 実走0件は「0（実走0件・未検証）」と書く。
 */
const P = '元の記録:';

export function sectionNativeOrigin(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 海・山の民の現れ方の元を親の記録に（判断19 (b)、2026-12-21）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「元の記録:」を除く）', '');
  L.push(
    '- 「現れた（件）:経路:種族」：src/engine/NativeOrigin.recordOrigin が呼ばれた件。呼ぶ場所：創世＝SimulationEngine.initSimulation の第一世代、再出現＝FateAndMortalityProcessor.processLifeCycleAndFates（accumulateRebirth が立ち、死んだ個体の枠を置き換えた時）、原型＝WorldLifecycleProcesses.processPlaceGeneration の山の民、湧き＝同じ関数の海の民。【実走】',
    '- 「記録あり（件）:経路:種族:母|父:元の種族 X」：元の個体が渡され、その性別の側（motherId か fatherId の片方だけ）に元の id を書いた件。「記録あり・未成年で現れた（件）」：そのうち書いた時点で age/maxAge < FERTILE_START_RATIO。【実走】',
    '- 「記録なし（件）:経路:種族:理由」：元の個体が渡されなかった件（創世・湧き）。【実走】',
    '- 「親子経路:<経路名>:<内容>:<現れ方>:<種族>」：元の記録を得た個体（NativeOrigin の測定専用の索引に入った個体）が、既存の親子の経路の判定に届いた件。場所：手渡し（見直し）＝ParentHandOff.parentHandOff、声の手渡し＝ChildVoiceHandOff.answerChildVoice、身内の言葉＝Languages.processLanguages（母・父の id のとき）、家族の蓄え＝NativeMetabolism.feedFromSociety（母・父）、子の衣＝Exposure.processClothingCare、独り立ちの見直し＝Family.processFamilies（REVIEW_TICKS の見直しの時）、相続＝Inheritance.inheritOnDeath（子の段の相続人）。【実走】',
    '- 「生存:…」「生存・未成年:…」「親が生きている|親は生きていない:…」「社会の担い手でない（原型・登りの途中）:…」：終了時（最後の Tick の後）の state.agents を1度なぞって数えた値（result.nativeOrigin）。【実走・終了時点の値】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const cell = (n) => (n === 0 ? '0（実走0件・未検証）' : f(n, 0));
    const keys = Object.keys(c).filter((k) => k.startsWith(P)).sort();
    L.push(`### シード${r.result.seed}：現れ方と元の記録（実行全体）`, '');
    head('欄', '件数');
    const appear = keys.filter((k) => !k.startsWith(P + '親子経路:'));
    for (const k of appear) row(k.slice(P.length), cell(c[k]));
    for (const p of ['創世', '再出現', '原型', '湧き'])
      for (const sp of ['highlander', 'abyssal'])
        if (!appear.some((k) => k.startsWith(`${P}現れた（件）:${p}:${sp}`))) row(`現れた（件）:${p}:${sp}`, '0（実走0件・未検証）');
    L.push('');
    L.push(`### シード${r.result.seed}：元の記録を持つ個体が親子の経路に届いた件（実行全体）`, '');
    head('欄', '件数');
    const kin = keys.filter((k) => k.startsWith(P + '親子経路:'));
    if (kin.length === 0) row('（どの経路にも届かなかった）', '0（実走0件・未検証）');
    for (const k of kin) row(k.slice(P.length), cell(c[k]));
    L.push('');
    L.push(`### シード${r.result.seed}：終了時に生きている、元の記録を持つ海・山の民`, '');
    head('欄', '人数');
    const snap = r.result.nativeOrigin ?? {};
    const sk = Object.keys(snap).sort();
    if (sk.length === 0) row('（いない）', '0');
    for (const k of sk) row(k, f(snap[k], 0));
    L.push('');
  }
}
