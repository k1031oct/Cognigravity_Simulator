/**
 * 居合わせの関係記憶と、抱っこ・同行・護送・子守りの測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の「居合わせ:」「同行:」（src/engine/CopresenceMeter.ts。測定のみ・判断へ戻していない）と、
 * result.endState・result.family・result.pop。評価・合否・完了判定は書かない。実走0件は「未検証」、経路のないものは「経路なし」と書く。
 */
export function sectionCopresence(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const pick = (c, pre) => Object.entries(c).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]);

  L.push('## 居合わせの関係記憶と、抱っこ・同行・護送・子守り（今回の追加修正）', '');
  L.push('### カウンタの定義（増やす場所）。表の列名はカウンタの名前（src/engine/CopresenceMeter.ts）と同じ', '');
  L.push(
    '- 知覚：既存の視界の定義 InterpreterSense.perceivesPerson（space/Sight.sightReach の「人」：見晴らし・霧・間の地面と建物の遮蔽・種族の目と耳）。新しい半径・確率・閾値は置いていない。',
    '- 「居合わせ:蓄積:<経路>:…」：AgentInteraction.applyAgentInteractionsAndMovement の個体対のループ（既存の空間索引 agentGrid.candidates の候補）で、既存の距離条件（伴侶形成の距離 0.085k・影響圏）と既存の条件を満たした組ごとに1回。知覚できた時だけ蓄積（addBondProgress・partnerStrainStep）を呼ぶ。【実走】',
    '- 「居合わせ:接触:<経路>」：Relations.noteContact の呼び出し箇所ごと（InformationPropagation.utter の話し手・仲介者、RecordedMedia.readRecords の書き手）。会話は既存の声の届く範囲（様式ごとの距離・霧・風・水）で聞き取れた時だけ（今回は変えていない）。【実走】',
    '- 「居合わせ:期待:<制度>:<誰>:…」：InstitutionExpectation.noteInterpretation（通訳の利用者）・noteTrialOutcome（裁きの当人）・trialWitnesses（裁きの目撃者）・Languages.witnessesOf（通訳の目撃者）で、担い手（通訳・裁き手）を知覚できたか。【実走】',
    '- 「居合わせ:信頼:噂の脅威の確かめ:…」：SpeakerTrust.processTrustChecks。噂の場所の threatSee の内に来た人が、噂の脅威を既存の脅威の視界（ThreatPerception.threatSightReach）で知覚できたか。「旧（距離だけ）なら裏付けていたが…」は比較のための件数。【実走】',
    '- 「居合わせ:最後に見た場所の更新:…」：MateBonds.addBondProgress。「居合わせ:見えているか（seenById）:…」：Attention.seenById（注意対象・伴侶・意識の主の再会の判断に使う）。「旧（距離だけ）なら現在位置を使っていた」は、見える距離の内だが知覚できなかった件。【実走】',
    '- 「居合わせ:接近:…」：AgentInteraction の W の引力・注意対象への接近の候補で、注意対象か、いまの最強の候補を置き換える相手にだけ知覚を確かめた件数（全候補の件数ではない）。【実走】',
    '- 「同行:伴侶の接近維持:…」：AgentInteraction で伴侶が調べる箱の内にいた Tick ごと。【実走】',
    '- 「同行:隊商:<役>:…」：CaravanCompany.followCaravan（SocietySystem.moveCaravans が隊商を進めた後、隊の者1人1回）。「保持している場所と隊商の今の位置の差」は測定のためだけに隊商の位置を読む。「率いる者と隊商の距離」は隊商（自分の速さで進む）と率いる者の距離。【実走】',
    '- 「居合わせ:未変更:…」：今回変えていない経路の事実（人型の山の民の全個体走査・免許の予期）を数えるだけ。【実走】',
    '- 構造確認（強制した状態）は scripts/emergence/copresenceStructureCheck.ts（E〜I）。実走の件数とは別。', ''
  );

  const table = (title, pre) => {
    const rows = [];
    for (const r of withF) for (const [k, v] of pick(r.result.family.counts, pre)) rows.push([r.result.seed, k, v]);
    L.push(`### ${title}`, '');
    if (rows.length === 0) {
      L.push('- 実走0件（未検証）', '');
      return;
    }
    head('シード', 'カウンタ', '件数');
    for (const [s, k, v] of rows.sort((a, b) => (a[1] < b[1] ? -1 : 1))) row(s, k, f(v, Number.isInteger(v) ? 0 : 1));
    L.push('');
  };
  table('関係・接触の蓄積（情報源別。居合わせ:蓄積:／居合わせ:接触:）', '居合わせ:蓄積:');
  table('接触記憶へ入った経路（居合わせ:接触:）', '居合わせ:接触:');
  table('期待（制度予期）の蓄積（居合わせ:期待:）', '居合わせ:期待:');
  table('信頼（居合わせ:信頼:）', '居合わせ:信頼:');
  table('再会・最後に見た場所（居合わせ:見えているか／最後に見た場所の更新／接近）', '居合わせ:見えているか');
  table('最後に見た場所の更新', '居合わせ:最後に見た場所の更新:');
  table('接近の候補の知覚', '居合わせ:接近:');
  table('同行：伴侶の接近維持', '同行:伴侶の接近維持:');
  table('同行・護送：隊商', '同行:隊商:');
  table('今回変えていない経路の事実（居合わせ:未変更:）', '居合わせ:未変更:');

  L.push('### 抱っこ・同行・護送・子守り・遊び・学校：経路の有無（コード上の事実）', '');
  head('項目', 'コード上の経路', '知覚中の件数', '最後に見た場所までの件数', '直接座標書き込み', '通常移動の制約を越えた件数');
  for (const r of withF) {
    const c = r.result.family.counts;
    const g = (k) => c[k] ?? 0;
    const sumP = (pre, part) => pick(c, pre).filter(([k]) => k.includes(part)).reduce((s, [, v]) => s + v, 0);
    row('抱っこ', '経路なし（子を抱える・運ぶ処理はない。働けない子は留まる目標と通常移動で動く）', '経路なし', '経路なし', '経路なし', '経路なし');
    row('同行（伴侶の接近維持）', 'AgentInteraction の伴侶の接近維持', sumP('同行:伴侶の接近維持:', '知覚中'), '0（最後に見た場所へは引かない。伴侶の最後に見た場所への帰りは既存の目標の側：山の民・海の民の mateX/mateY・bondX/bondY）', '0（構造確認 I1）', '0（速度へ力を足すだけ。歩みは通常移動）');
    row('同行（隊商を率いる者）', 'SocietySystem.moveCaravans → CaravanCompany.followCaravan', sumP('同行:隊商:率いる者:', '知覚中'), sumP('同行:隊商:率いる者:', '保持している場所へ') + sumP('同行:隊商:率いる者:', '到着時不在'), '0（構造確認 I1。務めの行き先だけを書く）', '0（歩みは通常移動）');
    row('護送（隊商の護衛：守りの契約・依頼）', '同上', sumP('同行:隊商:護衛', '知覚中'), sumP('同行:隊商:護衛', '保持している場所へ') + sumP('同行:隊商:護衛', '到着時不在'), '0（構造確認 I1）', '0（歩みは通常移動）');
    row('子守り', '経路なし（親以外が子を見守る・預かる処理はない。親の夜の帰還は FamilyReturn の通常目標で、今回は触っていない）', '経路なし', '経路なし', '経路なし', '経路なし');
    row('遊び', '経路なし', '経路なし', '経路なし', '経路なし', '経路なし');
    row('学校', '経路なし（data の伝承文に「遊び・育児」の記事はあるが、シミュレーションの処理はない）', '経路なし', '経路なし', '経路なし', '経路なし');
    void g;
  }
  L.push('', '- 「通常移動の制約を越えた件数」は、該当の経路が個体の座標・速度の上限・生理を書き換えるコードを持たないことによる0（構造確認 I1 のソース検査）。実際の変位を通常移動の上限と突き合わせる測定は置いていない（未測定）。', '');

  L.push('### 人口・出生・伴侶・懐胎・脅威（終了時と実行全体。数字は合否にしない）', '');
  head('シード', '人間/山/海（終了時）', '人間の最多', '出生（Family）', '混血出生', '人間同士の出生', '伴侶の組（終了時）', 'gestationTimer>0 の個体（終了時・種族別）', '脅威の数（終了時）', '文明紀の終わり');
  for (const r of withF) {
    const d = r.result;
    const e = d.endState ?? {};
    const fam = d.stage1?.funnel?.family ?? {};
    row(d.seed, `${d.pop.human}/${d.pop.highlander}/${d.pop.abyssal}`, d.maxHumanPop, fam.births ?? 'n/a', fam.birthsHybrid ?? 'n/a', fam.birthsPure ?? 'n/a', e.partnerPairs ?? 'n/a', Object.entries(e.gestating ?? {}).map(([k, v]) => `${k} ${v}`).join('、') || '0', e.threats ?? 'n/a', d.endings);
  }
  L.push('', '- 死因は上の「人口・出生・死因・施設」の表。', '');
}
