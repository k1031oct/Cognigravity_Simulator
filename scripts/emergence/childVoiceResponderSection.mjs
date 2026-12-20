/**
 * 2026-12-21 判断15（未成年の子が自分の状態から声を上げる）・判断16（声への既存の応え手が呼び手の内部を読まない）の測定の節。
 * emergenceReport.mjs から呼ばれる。値は runOne.ts の result.family.counts の接頭辞「声:子:」（src/engine/ChildVoice.ts）・
 * 「応え手:」（src/engine/VoiceResponder.ts）。手渡しの成立の内訳は childVoiceRawSection.mjs の「手渡し:声:」の表。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const PC = '声:子:';
const PR = '応え手:';
const CHILD_KEYS = ['飢えで声を上げた（件）', '聞き取った人（人数の計）', '誰にも聞き取られなかった（件）', '声から塩貨が渡った（件。親の数ではなく声の数）'];
const RESP_KEYS = [
  '聞き手（延べ）',
  '聞き手:余りなし（応えない）',
  '聞き手:呼び手の推量なし（引力0。応えない）',
  '聞き手:推量の斥力が勝る（応えない）',
  '応答（件）',
  '応答（量）',
  '応答:応え手が呼び手の親（件）',
  '保存:応え手の減少と呼び手の増加が合わない（件）',
];

export function sectionChildVoiceResponder(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 未成年の子の声（判断15）と声への応え手の置き換え（判断16）（2026-12-21）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま', '');
  L.push(
    '- 「声:子:飢えで声を上げた（件）」：src/engine/ChildVoice.processChildVoices（SimulationEngine で processParentHandOff の直後・processMissions の前に毎ティック）。自分で食料を買わない社会の担い手（FoodMarket.purchasedFoodShare＝0）が、食料値 < STARVING_SATIETY で、この飢えの間にまだ声を上げていない時に broadcastSos を発した件。【実走】',
    '- 「声:子:聞き取った人（人数の計）」「…誰にも聞き取られなかった（件）」：その broadcastSos の戻り（意味の取れた聞き手）の人数の計と、0人だった件。【実走】',
    '- 「声:子:声から塩貨が渡った（件。親の数ではなく声の数）」：その声の後の ChildVoiceHandOff.answerChildVoice が1人以上の親から渡した件。親ごとの内訳・未成年／成人の区分は「手渡し:声:」の表。【実走】',
    '- 「応え手:聞き手（延べ）」：MissionSystem.callForHelp（大人の課題の声）から呼ぶ VoiceResponder.answerVoice で、声を聞き取った社会の担い手1人ごと。「…余りなし」：手持ち−ParentHandOff.coinKeepOf ≤ 0。「…呼び手の推量なし」：WInference.guessOf(応え手, 呼び手) が無い。「…推量の斥力が勝る」：wForce(応え手の W, 推量) の push > pull。【実走】',
    '- 「応え手:応答（件）」「…応答（量）」：応え手が選ばれ、余りの全部を呼び手へ移した件と量。「…応答:応え手が呼び手の親（件）」：そのうち応え手が呼び手の motherId・fatherId。「…保存:…合わない」：移転前後の差の不一致（構造上0）。【実走】',
    '- 呼び手の内部を読む経路の残り：VoiceResponder と callForHelp の応え手の部分に、呼び手の課題・目標額・不足（need）・本物の W・内部の状態を読む行がないこと（scripts/emergence/childVoiceResponderStructureCheck.ts R0）。実走で数える場所はない（読む行がない）。【構造確認】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const cell = (n, d = 0) => (n === 0 ? '0（実走0件・未検証）' : f(n, d));
    L.push(`### シード${r.result.seed}：未成年の子の声（実行全体）`, '');
    head('欄（接頭辞「声:子:」）', '件数');
    for (const k of CHILD_KEYS) row(k, cell(c[PC + k] ?? 0, 0));
    L.push('');
    L.push(`### シード${r.result.seed}：声への応え手（実行全体）`, '');
    head('欄（接頭辞「応え手:」）', '件数・量');
    for (const k of RESP_KEYS) row(k, cell(c[PR + k] ?? 0, /量/.test(k) ? 4 : 0));
    row('呼び手の内部を読む経路の残り', '0（構造確認 R0。実走で数える場所はない）');
    L.push('');
  }
}
