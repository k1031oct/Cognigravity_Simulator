/**
 * 第1段階の追加修正（2026-12-20 その9）：社会・組織の塊（棚卸し 025bb89 の A-社会・組織・制度 と 施設の結晶化）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「社会組織:」。
 * 増やす場所：QuestWitness（threatWitness・bumpSocialOrg）、QuestBoard（postFromWitnesses・acceptByChoice）、SocietySystem（followTasks の討伐・moveCaravans）、
 * Venues（crystallizeBy）、Attention（pullTo）、CommunityPatterns（invite）、BeliefMissions（nearestNonMember）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionSocialOrg(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '社会組織:';
  L.push('## 社会・組織の塊の置き換え（2026-12-20 その9）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「社会組織:」を除く）', '');
  L.push(
    '- 「討伐発出:頼んだ（脅威を知覚した目撃者から）」「討伐発出:頼んだ（同じ脅威の依頼があるが目撃者は知らない）」「討伐発出:頼めなかった（目撃者が報酬を預けられない）」「討伐発出:見送った（目撃者が同じ脅威の依頼を知っている）」：QuestBoard.postFromWitnesses。目撃者は QuestWitness.threatWitness（脅威を既存の知覚 threatSense で知覚している大人のうち最も近い人）。【実走】',
    '- 「討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た）」：threatWitness の中。【実走】',
    '- 「引き受け:引き受けた（掲示板の前で読んだ｜依頼主から聞いた｜自分の依頼）」：QuestBoard.acceptByChoice。依頼を知る経路は QuestWitness.knowsQuest。【実走】',
    '- 「引き受け:知らなかった（基準なら掲示板の領域の住人として知っていた）」：acceptByChoice で、掲示板のある依頼の領域の住人だが掲示板の前にいない・依頼主を知覚していない（延べ。人×依頼×見直し）。【実走】',
    '- 「討伐達成:果たした（引き受け手が退くのを知覚した｜消える直前まで知覚していた）」：SocietySystem.followTasks の討伐。QuestWitness.huntWitnesses。【実走】',
    '- 「討伐達成:結末を知る引き受け手がいない（…。期限まで務めが続く）」：同じ所。依頼ごとに1回。【実走】',
    '- 「隊商被害:護衛が獣を知覚して守った」「隊商被害:そばの護衛が獣を知覚していない（延べ。基準なら守っていた）」「隊商被害:奪われた（隊の者が知覚していた｜隊の者は誰も知覚していない）」：SocietySystem.moveCaravans の道中の脅威。【実走】',
    '- 「結晶化:結晶化した（…名:本人の領域の名｜一般名）」「結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている）」「結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた）」：Venues.crystallizeBy（noteActivity の中、営んだ本人の営みの時）。【実走】',
    '- 「注意の決め手:接触の記憶の引力｜記憶なし（-1）」：Attention.pullTo（関係記憶の注意で、蓄積と最後に見たティックが同じだった時の決め手）。【実走】',
    '- 「誘い:応じた（…）」「誘い:届かなかった（誘われる側が誘う人を知覚していない）」：CommunityPatterns.invite。【実走】',
    '- 「説法の相手:見送った（距離の内だが説く本人が知覚していない）」：BeliefMissions.nearestNonMember（延べ）。【実走】',
    '- 世界側の決定で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/socialOrgStructureCheck.ts（S）。【構造確認】',
    '- 知覚していない事実を参照した件数：同上（経路なし）。構造確認の S で、知覚していない人・依頼・施設を強制した状態で確かめる。【構造確認】', ''
  );
  const EXPECT = [
    '討伐発出:頼んだ（脅威を知覚した目撃者から）',
    '引き受け:引き受けた（掲示板の前で読んだ）',
    '引き受け:引き受けた（依頼主から聞いた）',
    '討伐達成:果たした（引き受け手が退くのを知覚した）',
    '討伐達成:果たした（引き受け手が消える直前まで知覚していた）',
    '隊商被害:護衛が獣を知覚して守った',
    '結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:本人の領域の名）',
    '結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:一般名）',
    '注意の決め手:接触の記憶の引力',
    '誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で）',
  ];
  const rows = [];
  for (const r of withF) {
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    rows.push([r.result.seed, '世界側の決定で進んだ件数（置き換えた経路）', '0（経路なし。構造確認 S）']);
    rows.push([r.result.seed, '知覚していない事実を参照した件数（置き換えた経路）', '0（経路なし。構造確認 S）']);
    for (const [k, v] of got.sort((x, y) => (x[0] < y[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（社会組織:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
