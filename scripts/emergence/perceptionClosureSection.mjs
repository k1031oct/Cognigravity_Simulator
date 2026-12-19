/**
 * 第1段階の追加修正（2026-12-19）：脅威の高さ・音、共同体の加入・離脱、親族情報、記録の書き手の W、護衛の報酬の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の次の接頭辞：
 *  「知覚:」（ThreatPerceptionMeter）・「共同体:」（CommunityMeter）・「親族:」（KinReadMeter）・「記録:」（CopresenceMeter.noteRecordAuthorW）・
 *  「護衛:」（CaravanCompany.noteEscortPay）・「同行:隊商:」（CopresenceMeter）。測定のみ・判断へ戻していない。
 * 評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionPerceptionClosure(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const pick = (c, pre, has = '') => Object.entries(c).filter(([k]) => k.startsWith(pre) && k.includes(has)).map(([k, v]) => [k.slice(pre.length), v]);

  L.push('## 知覚・記憶に閉じる追加修正（2026-12-19：脅威の高さ・音／共同体／親族情報／記録の W／護衛の報酬）', '');
  L.push('### カウンタの定義（増やす場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「知覚:<対象>:視界:…」：ThreatPerception.seenThreatsByAgent（社会の者の直接反応の前段。脅威ごとに nearbyAgents の候補×脅威の組、延べTick）で ThreatPerceptionMeter.noteSightPair が数える。目で見えた／音・振動で知った（種族別）／threatSee の内だが知覚できなかった（原因：遮蔽:地面・遮蔽:建物・霧のみ・見晴らし（窪地）のみ・霧と見晴らし）。【実走】',
    '- 「知覚:<対象>:反応先:…」：ThreatReaction.reactToSeen が反応の点を置くたび（向かう・逃げる）。知覚した脅威（目／音）の位置か。「知覚外の現在位置（使用）」はコード上の経路がない。【実走】',
    '- 「知覚:<対象>:視界:見えなかった脅威（threatSee の内）がいた人:…」：ThreatReaction.reactToThreats で、知覚した脅威がない人のその Tick の反応（記録の場所へ／反応なし）。【実走】',
    '- 「共同体:…」：CommunityPatterns.processCommunities（本人の見直しの日）。加入・誘い（相手の出どころ＝知覚した相手が接触の記憶にいたか）、加入の候補（既存の距離 deedSee×0.6 の内で知覚できたか）、離脱（根拠別）、離脱の判定（仲間の居場所の知り方の延べ人数）、比較（測定のみ。旧の判定＝構成員の現在位置の平均と食い違った件数。比較の測定 on の時だけ）。【実走】',
    '- 「親族:<経路>:<読み方>」：KinReadMeter.noteKinRead を各経路の関数で呼ぶ（Carrying.sourceFor・SelfProvision.pickSpot・Exposure.processClothingCare（親の住まい・子の衣）・BaseBuilding（担い手・計画の終わり）・Family.readyToLeave・Languages.processLanguages）。【実走】',
    '- 「記録:書き手のW:…」：RecordedMedia.readRecords で noteContact を呼ぶたび。書き手の今の W を id で引く経路はコードにない。【実走】',
    '- 「護衛:報酬:…」：SocietySystem.finishCaravan で護衛の依頼（taken）があった隊商ごと（CaravanCompany.noteEscortPay）。【実走】',
    '- 構造確認（強制した状態）は scripts/emergence/perceptionClosureStructureCheck.ts（J〜N）。実走の件数とは別。', ''
  );

  const table = (title, pre, has = '') => {
    const rows = [];
    for (const r of withF) for (const [k, v] of pick(r.result.family.counts, pre, has)) rows.push([r.result.seed, k, v]);
    L.push(`### ${title}`, '');
    if (rows.length === 0) {
      L.push('- 実走0件（未検証）', '');
      return;
    }
    head('シード', 'カウンタ', '件数');
    for (const [s, k, v] of rows.sort((a, b) => (a[1] < b[1] ? -1 : 1))) row(s, k, f(v, Number.isInteger(v) ? 0 : 1));
    L.push('');
  };
  table('脅威知覚：目・音・振動・遮蔽・霧と見晴らし（知覚:<対象>:視界:）', '知覚:', ':視界:');
  table('脅威知覚：反応先（知覚:<対象>:反応先:）', '知覚:', ':反応先:');
  table('共同体：加入・誘い・離脱（共同体:）', '共同体:');
  table('親族情報の読み取り（親族:）', '親族:');
  table('記録の書き手の W（記録:）', '記録:');
  table('護衛の報酬（護衛:）', '護衛:');
  table('隊商の同行・護送（同行:隊商:）', '同行:隊商:');

  L.push('### 人口・出生・死因・伴侶・懐胎・脅威（終了時と実行全体。数字は合否にしない）', '');
  head('シード', '人間/山/海（終了時）', '人間の最多', '出生（Family）', '混血出生', '人間同士の出生', '伴侶の組（終了時）', 'gestationTimer>0 の個体（終了時・種族別）', '脅威の数（終了時）', '文明紀の終わり', '人間の死因');
  for (const r of withF) {
    const d = r.result;
    const e = d.endState ?? {};
    const fam = d.stage1?.funnel?.family ?? {};
    const causes = Object.entries(d.stage1?.fix?.humanDeathCauses ?? {}).map(([k, v]) => `${k} ${v}`).join('、') || '0';
    row(d.seed, `${d.pop.human}/${d.pop.highlander}/${d.pop.abyssal}`, d.maxHumanPop, fam.births ?? 'n/a', fam.birthsHybrid ?? 'n/a', fam.birthsPure ?? 'n/a', e.partnerPairs ?? 'n/a', Object.entries(e.gestating ?? {}).map(([k, v]) => `${k} ${v}`).join('、') || '0', e.threats ?? 'n/a', d.endings, causes);
  }
  L.push('');
}
