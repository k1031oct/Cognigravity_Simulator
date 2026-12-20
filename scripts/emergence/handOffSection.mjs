/**
 * 親から子への手渡し（2026-12-20。設計判断項目7）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「手渡し:」（src/engine/ParentHandOff.ts）と result.handOff（scripts/emergence/handOffTrack.ts）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const P = '手渡し:';

const KEYS = [
  '見直し:子のいる親（延べ）',
  '見直し:子を見た（延べ）',
  '知覚外:親が子を知覚していない（不足は読まない。渡らない）',
  '不足なし:知覚した子に塩貨・手袋の不足がない',
  '試み:塩貨',
  '不在:塩貨（子が AT_VENUE_M の外。渡らない）',
  '確保分不足:塩貨（親の手持ちが本人と扶養分の確保に届かない。渡らない）',
  '成立:塩貨（件）',
  '成立:塩貨（量）',
  '保存:塩貨:親の減少（計）',
  '保存:塩貨:子の増加（計）',
  '保存:塩貨:親の減少と子の増加が合わない（件）',
  '試み:手袋',
  '不在:手袋（子が AT_VENUE_M の外。渡らない）',
  '確保分不足:手袋（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない）',
  '成立:手袋（件）',
  '保存:手袋:親の減少（計）',
  '保存:手袋:子の増加（計）',
  '保存:手袋:親の減少と子の増加が合わない（件）',
  '親子でない相手（渡さない）',
];

export function sectionHandOff(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family && r.result.handOff);
  if (withF.length === 0) return;
  L.push('## 親から子への手渡し（2026-12-20 設計判断項目7）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「手渡し:」を除く）', '');
  L.push(
    '- すべて src/engine/ParentHandOff.ts。processParentHandOff（SimulationEngine の毎ティック、processClothingCare の直後・processMissions の前）が、衣の世話と同じ位相（id % CARE_INTERVAL）の社会の担い手の親ごとに parentHandOff を呼ぶ。【実走】',
    '- 「見直し:子のいる親（延べ）」：位相の合う親のうち、子（子の motherId・fatherId が親の id）が1人以上いる親。「見直し:子を見た（延べ）」：その子1人ごと（社会の担い手の子だけ）',
    '- 「知覚外:…」：親が子を知覚していない（InterpreterSense.perceivesPerson が偽）。子の不足は読まない',
    '- 「不足なし:…」：知覚した子に、塩貨の不足（「買う」課題の目標額−手持ち>0）も手袋の不足（手袋を着けておらず手元の細工物が1未満）もない',
    '- 「試み:<品>」：知覚した子にその品の不足があった（品ごと）。試み＝不在＋確保分不足＋成立',
    '- 「不在:<品>」：子が親から AT_VENUE_M（Venues.isAt）の外。「確保分不足:<品>」：塩貨は親の手持ち−確保分（coinKeepOf）が0以下（その親のその見直しで先の子へ渡して余りが尽きた場合も含む）、手袋は親の手元の細工物（larder.wares）が1未満',
    '- 「成立:<品>（件）」「成立:塩貨（量）」：渡した。「保存:<品>:親の減少（計）」「…子の増加（計）」：移転の直前・直後の親と子の持ち分の差（塩貨は wealth、手袋は手元の細工物＋着けた手袋の数）。「…合わない（件）」：差が1e-9を超えた件数',
    '- 「親子でない相手（渡さない）」：parentHandOff に渡された一覧に本人の子でない人がいた（実走の processParentHandOff は本人の子だけを渡すので、構造確認でだけ増える）',
    '- 出生時に自動で何も移らないこと：構造確認 scripts/emergence/handOffStructureCheck.ts（H0・H1）。【構造確認】',
    '- 終了時の記録（scripts/emergence/handOffTrack.ts）：終了時に生きている人の handOffs。亡くなった人の記録はその人と共に消える。【実走・測定のみ】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const h = r.result.handOff;
    const get = (k) => c[P + k] ?? 0;
    const cell = (n, d = 0) => (n === 0 ? '0（実走0件・未検証）' : f(n, d));
    L.push(`### シード${r.result.seed}：経路ごとの件数（実行全体）`, '');
    head('欄', '件数・量');
    for (const k of KEYS) row(k, cell(get(k), /量|計/.test(k) ? 4 : 0));
    const other = Object.entries(c).filter(([k]) => k.startsWith(P) && !KEYS.includes(k.slice(P.length)));
    for (const [k, v] of other) row(k.slice(P.length), f(v, 4));
    L.push('');
    L.push(`### シード${r.result.seed}：終了時に生きている人の手渡しの記録`, '');
    head('項目', '値');
    row('渡した記録のある人', h.givers);
    row('受けた記録のある人', h.receivers);
    for (const [g, v] of Object.entries(h.byGoods)) row(`${g}：渡した件数／受けた件数／渡した量`, `${v.gave}／${v.got}／${f(v.amountGave, 4)}`);
    if (Object.keys(h.byGoods).length === 0) row('記録', 'なし');
    L.push('');
  }
}
