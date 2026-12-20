/**
 * 第1段階の追加修正（2026-12-20 その7）：見回り（patrol）の行き先・順序を、本人が覚えている受け持ちの場所から決める形へ置き換えた測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「見回り:」。増やすのは Patrol.notePatrol（HumanBehavior の patrol の分岐から毎 Tick）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionPatrol(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '見回り:';
  L.push('## 見回りの置き換え（2026-12-20 その7）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま', '');
  L.push(
    '- 「式で行き先・順序が決まった（集まり場±sin(tick)×400m）」：数える場所はない。HumanBehavior の patrol の分岐から gatherPlace と sin(tick) の式を外し、Patrol.patrolAim だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/patrolStructureCheck.ts の P1・P2）。【構造確認】',
    '- 「見回り:行き先を決めた:<本人が覚えている場所|住まい（受け持ちに覚えている場所なし）>（延べTick）」：patrol の分岐に入った Tick ごと（Patrol.notePatrol）。【実走】',
    '- 「見回り:行き先の種類（本人の覚え）:<kind>（延べTick）」：行き先にした覚えの種類（本人がそうだと思っている種類）。【実走】',
    '- 「見回り:行き先を決めた理由:<見てからいちばん長い|着いて確かめてからいちばん長い>（延べTick）」：選んだ場所の「確かめた時」が、見た時（記憶の tick）か、着いた時（patrolled）か。【実走】',
    '- 「見回り:着いて確かめた（件）」：行き先から AT_VENUE_M（60m）以内にいて、本人の patrolled に記した Tick（Patrol.patrolArrive）。【実走】',
    '- 「見回り:監査:覚えていない場所を行き先にした」「見回り:監査:受け持ち（住まいから通える距離）の外を行き先にした」「見回り:監査:行き先が本人の記憶の位置と違う」：notePatrol の監査（構造上0。最後の欄は、知覚していない場所の今の状態を参照した件数にあたる）。欄が無ければ0。【実走の監査】',
    '- 「見回り:（測定のみ）行き先の今の実物:<記憶どおり|位置が記憶と違う|今は一覧に無い|見誤った種類のまま|集まり（比べない）>（延べTick）」：測定のためだけに Sight の見る対象の一覧（scene）を鍵で引いて比べる。判断へは戻さない。【実走・測定のみ】',
    '- 「職場:見回り:<本人が覚えている場所|住まい>」：HumanBehavior の同じ分岐の bumpFamily（これまでの「職場:」の欄の続き）。【実走】',
    '- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/patrolStructureCheck.ts（P）。', ''
  );
  const EXPECT = [
    '行き先を決めた:本人が覚えている場所（延べTick）',
    '行き先を決めた:住まい（受け持ちに覚えている場所なし）（延べTick）',
    '着いて確かめた（件）',
  ];
  const AUDIT = ['監査:覚えていない場所を行き先にした', '監査:受け持ち（住まいから通える距離）の外を行き先にした', '監査:行き先が本人の記憶の位置と違う'];
  const rows = [];
  for (const r of withF) {
    rows.push([r.result.seed, '式で行き先・順序が決まった（集まり場±sin(tick)×400m）', '0（経路なし。構造確認 P1・P2）']);
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    const ran = got.some(([k]) => k.startsWith('行き先を決めた:'));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    for (const k of AUDIT) if (!seen.has(k)) got.push([k, ran ? 0 : '0（経路を通っていない）']);
    for (const [k, v] of got.sort((a, b) => (a[0] < b[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（見回り:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
