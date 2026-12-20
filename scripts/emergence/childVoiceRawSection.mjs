/**
 * 2026-12-21 判断8（候補B：子の助けを求める声から親が塩貨を手渡す）・判断10・判断14（usesRaw：本人は履歴、他人は知覚）の測定の節。
 * emergenceReport.mjs から呼ばれる。値は runOne.ts の result.family.counts の接頭辞「手渡し:声:」（src/engine/ChildVoiceHandOff.ts・
 * MissionSystem.callForHelp）・「手渡し:声なしで渡った塩貨（件）」（ParentHandOff.recordHandOff）・「本人の品:原料を使う:」「本人の品:記録:使った:」
 * 「本人の品:記録:使い残して戻した:」（OwnRawUse・OwnGoods.noteUsedGood）と result.ownRawReads（OwnRawUse.ownRawReads）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const PV = '手渡し:声:';
const PR = '本人の品:原料を使う:';
const PU = '本人の品:記録:';

const VOICE_KEYS = [
  '声を上げた（件）:成人した子',
  '声を上げた（件）:未成年の子',
  '子が助けを求めた（生きている親あり。件）:成人した子',
  '子が助けを求めた（生きている親あり。件）:未成年の子',
  '親に届かなかった（親ごと。渡らない）',
  '親が聞き取った（親ごと）',
  '聞き取ったが親が子を知覚していない（渡らない）',
  '不在（子が AT_VENUE_M の外。渡らない）',
  '確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない）',
  '成立（件）:成人した子',
  '成立（件）:未成年の子',
  '成立（量）',
  '保存:親の減少（計）',
  '保存:子の増加（計）',
  '保存:親の減少と子の増加が合わない（件）',
];

export function sectionChildVoiceRaw(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 子の声からの塩貨の手渡し（判断8 候補B・判断10）と usesRaw（判断14）（2026-12-21）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま', '');
  L.push(
    '- 「手渡し:声:声を上げた（件）:<区分>」：src/engine/MissionSystem.callForHelp が broadcastSos（骨笛の助けを求める声）を発した直後、および ChildVoice.processChildVoices（2026-12-21 判断15：未成年の子が飢えで上げる声）が broadcastSos の後に呼ぶ ChildVoiceHandOff.answerChildVoice の入口（声を上げた社会の担い手1人につき1回。親の有無を問わない）。「…子が助けを求めた（生きている親あり。件）:<区分>」：そのうち、生きている社会の担い手の親（motherId・fatherId）が1人以上いた件。区分は age/maxAge と FERTILE_START_RATIO の比較（測定の区分だけ。判断に使わない）。callForHelp は MissionSystem の課題が行き詰まった大人だけが通る（既存）。processChildVoices は自分で食料を買わない社会の担い手（未成年の子）だけが通る。【実走】',
    '- 「…親に届かなかった（親ごと。渡らない）」：声を上げた子の親（motherId・fatherId）で、broadcastSos の聞き手（意味が取れた者）に入っていない親ごと。「…親が聞き取った（親ごと）」：聞き手に入った親ごと。【実走】',
    '- 「…聞き取ったが親が子を知覚していない（渡らない）」：聞き取った親で InterpreterSense.perceivesPerson(親, 子) が偽。「…不在」：Venues.isAt が偽。「…確保分不足」：親の手持ち−ParentHandOff.coinKeepOf が0以下。【実走】',
    '- 「…成立（件）:<区分>」「…成立（量）」：親の余りの全部を子へ移した。「…保存:…」：移転の直前・直後の親と子の wealth の差。【実走】',
    '- （2026-12-21 判断16）以前の欄「…既存の応え手として親が need を分けた（件）」は、応え手を VoiceResponder へ置き換えたので無くした。応え手に親が選ばれた件は「応え手:応答:応え手が呼び手の親（件）」（下の節）。',
    '- 「手渡し:声なしで渡った塩貨（件）」：ParentHandOff.recordHandOff が塩貨の記録を viaVoice=false で受けた件（構造上 0）。【実走】',
    '- 内部の買い課題を読む経路の残り：ParentHandOff・ChildVoiceHandOff に c.mission・coinShortOf を読む行がないこと（scripts/emergence/childVoiceRawStructureCheck.ts V0）。【構造確認】',
    '- 「本人の品:記録:使った:<原料>」：OwnGoods.noteUsedGood（OwnedStock.useOwn で本人の仕事に原料を使った時、Medicine の治療で薬草を使った時）。「…使い残して戻した:reeds」：武具師が使わなかったアシを手元へ戻した時の差し引き。【実走】',
    '- 本人の履歴を読んだ回数（result.ownRawReads）：OwnRawUse.usesOwnRaw（Trade.sellable の原料の欄から。今の職で使った記録があれば「記録あり」、なければ「記録なし（該当なし）」）の呼び出しごと。sellable は世界の状態を受け取らないので、モジュールの集計に数え runOne が終了時に読む。【実走】',
    '- 「本人の品:原料を使う:他人:<場所>:知覚した相手を読んだ:<使う|使わない>」「…:知覚していない相手（読まない）」：OwnRawUse.seenUsesRaw の呼び出しごと（原料の種類ごと）。場所は「交換の相手」（Trade.accepts、barterForFood から）・「売り込みの相手」（Trade.offerHeldRaw）・「職の見直しで見た人」（JobDemand.seenJobSignals）。【実走】',
    '- 固定表の読み手の残り・他人を知覚なしで読む経路の残り：childVoiceRawStructureCheck.ts U0。【構造確認】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const cell = (n, d = 0) => (n === 0 ? '0（実走0件・未検証）' : f(n, d));
    L.push(`### シード${r.result.seed}：子の声からの塩貨の手渡し（実行全体）`, '');
    head('欄（接頭辞「手渡し:声:」）', '件数・量');
    for (const k of VOICE_KEYS) row(k, cell(c[PV + k] ?? 0, /量|計/.test(k) ? 4 : 0));
    for (const [k, v] of Object.entries(c).filter(([k]) => k.startsWith(PV) && !VOICE_KEYS.includes(k.slice(PV.length)))) row(k.slice(PV.length), f(v, 4));
    row('（手渡し:）声なしで渡った塩貨（件）', f(c['手渡し:声なしで渡った塩貨（件）'] ?? 0, 0));
    L.push('');
    L.push(`### シード${r.result.seed}：usesRaw（実行全体）`, '');
    head('欄', '件数');
    const rr = r.result.ownRawReads;
    if (rr) {
      row('本人の履歴を読んだ:今の職で使った記録あり', f(rr.withRecord, 0));
      row('本人の履歴を読んだ:記録なし（該当なし）', f(rr.noRecord, 0));
    }
    const uses = Object.entries(c).filter(([k]) => k.startsWith(PU + '使った:') || k.startsWith(PU + '使い残して戻した:')).sort();
    for (const [k, v] of uses) row(k.slice('本人の品:'.length), f(v, 0));
    if (uses.length === 0) row('記録:使った', '0（実走0件・未検証）');
    const others = Object.entries(c).filter(([k]) => k.startsWith(PR)).sort();
    for (const [k, v] of others) row(k.slice('本人の品:'.length), f(v, 0));
    if (others.length === 0) row('原料を使う:他人', '0（実走0件・未検証）');
    row('固定表の読み手・他人を知覚なしで読む経路', '経路なし（構造確認 U0）');
    L.push('');
  }
}
