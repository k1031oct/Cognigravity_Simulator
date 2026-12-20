/**
 * 第1段階の追加修正（2026-12-20）：人型の山の民の知覚／測定の漏れ4経路／経済・産業の一巡りと職場の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の次の接頭辞：
 *  「人型:」（HumanoidMeter）・「漏れ:」（LeakMeter）・「産業:」（WorkSettlement・IndustrySupplyChainEngine）・「職場:」（WorkSettlement・HumanBehavior）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionStage1Economy(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const pick = (c, pre) => Object.entries(c).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]);

  L.push('## 第1段階の追加修正（2026-12-20：人型の知覚／測定の漏れ／経済・産業の一巡りと職場）', '');
  L.push('### カウンタの定義（増やす場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「人型:行き先:…」：AgentBehavior.behaveNascentHighlander（人型の分岐）が毎 Tick、行き先を決めた後に HumanoidMeter.noteHumanoidGoal で1つ数える（知覚できた海の民／最後に見た場所／潮珀の結節／徘徊）。「知覚外の現在位置を使った」は、目標にした海の民を perceivesPerson で確かめ直して知覚していなかった時だけ増える（経路上は0になる）。【実走】',
    '- 「人型:主:…」：意識が満ちて awareOf を覚えた時に HumanoidMeter.noteHumanoidMaster が数える（海の民なら、その時に知覚していたか）。【実走】',
    '- 「漏れ:交渉の引き金:…」：TradeLedger.processLedgers が本人（個人）・住人の覚えの合計（領域）から引き金を引くと決めた時（LeakMeter.noteLeak）。traceTrigger は数えるだけで戻り値はない。【実走】',
    '- 「漏れ:拠点づくり:老い:…」：BaseBuilding.advanceBasePlan で本人の体（AgeRest.headingToRest）が老いの線を越えていた時。【実走】',
    '- 「漏れ:拾った物の物語:…」：WorldObjects.pickUpObjects で拾った時、何から物語のある物として語ったか。年代記の chronicleId は判断に読まず、chronicleId があるのに語らなかった件を測定でだけ数える。【実走】',
    '- 「漏れ:自立欲の食事:…」：Desires.forageForSelf（海・山の民）で feedSelf の戻り値（本人が食べた量）で分岐した時。【実走】',
    '- 「産業:一巡りを仕上げた（本人の働いたティックから）:<職>」：IndustrySupplyChainEngine.processEcologyAndSupply の毎 Tick の部分で、本人がその Tick に仕事場で働き workedTicks が一巡り分（4）に達した時（WorkSettlement.closeRound）。【実走】',
    '- 「産業:一巡り:読んだ情報:…」：同じ時に、その職の仕上げが読む入力を職ごとに数える（WorkSettlement.noteSettleInputs。コードの入力の分類）。【実走】',
    '- 「産業:世界側:…」：03f97be で置き換えていなかった世界側の処理（土地の開発度の更新・土地ごとの労働力の合算）の実行回数。2026-12-20 その2 で両方の経路を外したので、この欄は出ない（下の「土地の開発度と労働力の合算・分け前」の節）。',
    '- 「職場:…」：HumanBehavior の昼の職場の決め方（野の仕事は WorkSettlement.fieldSpot、集まり場・工房・見回りは HumanBehavior で数える）と、野の仕事の場所の覚え（WorkSettlement.noteFieldYield）。延べ Tick。【実走】',
    '- 構造確認（強制した状態）は scripts/emergence/stage1EconomyStructureCheck.ts（P・Q・R）。実走の件数とは別。', ''
  );
  // 実走で0件でも行を出す欄（0件は「実走0件（未検証）」と書く。「知覚外の現在位置を使った」は経路上0の確認の欄）
  const EXPECT = {
    '人型:': ['行き先:知覚できた海の民を目標にした', '行き先:最後に見た場所へ向かった', '行き先:徘徊に落ちた（既存の行き先）', '行き先:潮珀の結節（場所。今回は変更なし）を目標にした', '行き先:知覚外の現在位置を使った', '主:海の民:知覚した相手', '主:海の民:知覚していない相手', '主:潮珀の結節（場所）'],
    '漏れ:': ['交渉の引き金:個人:本人の覚えから引いた', '交渉の引き金:領域:住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない）', '拠点づくり:老い:本人の体（AgeRest.headingToRest）から動けないとした', '拾った物の物語:拾った本人が物語を覚えていた', '拾った物の物語:名声（renownOf）だけ', '拾った物の物語:物語のない物として語った', '拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした', '自立欲の食事:本人が食べた量で分岐:食べた', '自立欲の食事:本人が食べた量で分岐:食べなかった'],
    '職場:': ['野の仕事:本人が獲れた場所の覚え', '野の仕事:基点（住まいのx・職の帯域）', '野の仕事:獲れて場所を覚えた', '野の仕事:獲れず場所を忘れた', '酒場・語り・番頭:集まり場', '昼の集まり場（職場でない日常）:集まり場', '工房:結晶した工房', '工房:住まい', '工房:式（集まり場+50m。置き換えていない）', '見回り:式（集まり場±sin(tick)。置き換えていない）'],
  };
  const table = (title, pre) => {
    const rows = [];
    for (const r of withF) {
      const got = pick(r.result.family.counts, pre);
      const seen = new Set(got.map(([k]) => k));
      for (const k of EXPECT[pre] ?? []) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
      for (const [k, v] of got) rows.push([r.result.seed, k, v]);
    }
    L.push(`### ${title}`, '');
    if (rows.length === 0) {
      L.push('- 実走0件（未検証）', '');
      return;
    }
    head('シード', 'カウンタ', '件数');
    for (const [s, k, v] of rows.sort((a, b) => (a[1] < b[1] ? -1 : 1))) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 1));
    L.push('');
  };
  table('人型の山の民：行き先と主（人型:）', '人型:');
  table('測定の漏れ4経路：判断が何から決めたか（漏れ:）', '漏れ:');
  table('経済・産業：本人の一巡りと、置き換えていない世界側の処理（産業:）', '産業:');
  table('職場の決め方と野の仕事の場所の覚え（職場:）', '職場:');

  L.push('### 仕事・売上・交換（終了時と実行全体。数字は合否にしない）', '');
  head('シード', '職（終了時の人数）', '技能の対価あり（計）', '市の反復', '商人が交換した', '商人の交換相手なし', '保存の同意', '一巡り（WorkReturns）');
  for (const r of withF) {
    const d = r.result;
    const c = d.stage1?.causal ?? {};
    const jobs = Object.entries(d.jobs ?? {}).map(([k, v]) => `${k} ${v}`).join('、') || '0';
    const paid = Object.values(d.skillPaid ?? {}).reduce((t, v) => t + v, 0);
    row(d.seed, jobs, f(paid, 1), d.institutions?.market?.repeats ?? 'n/a', c['work:商人が交換した'] ?? 0, c['work:商人の交換相手なし'] ?? 0, c['preserve:同意'] ?? 0, d.returns?.rounds ?? 'n/a');
  }
  L.push('');
}
