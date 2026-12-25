/**
 * decideTarget の種族切替の統合（2026-12-20）：行き先の一つの判断の測定の節。
 * emergenceReport.mjs から呼ばれる。値は runOne.ts が出す result.family.counts の接頭辞「判断:」
 * （src/engine/JudgmentMeter.ts の noteDecided。OneJudgment.decideOne が段の終わりに1回呼ぶ）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const SPECIES = ['highlander', 'abyssal', 'human'];
const GROUNDS = ['知覚した対象', '最後に見た場所', '本人の今いる位置＋帯', '記憶', '身体の状態', '本能', '未分離'];
/** 身体の条件から行き先を返しうる段（種族ごと。行き先を返さない段は入れない） */
const REACH = {
  highlander: ['夜の家族の拠点', '引き受けた務め・職', '形を成していない身体', '終わりの身体', '反抗（伴侶との暮らしより先の身体）', '伴侶との暮らし', '稜線へ歩いて帰る途中', '越境中', '霧', '故郷の帯'],
  abyssal: ['夜の家族の拠点', '引き受けた務め・職', '終わりの身体', '伴侶との暮らし', '反抗（伴侶のない時）', '越境中', '接触した相手への注意（故郷の周期の海の身体）', '故郷の帯'],
  human: ['夜の家族の拠点', '人里の暮らし'],
};

export function sectionJudgment(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '判断:';
  L.push('## 行き先の一つの判断（decideTarget の種族切替の統合。2026-12-20）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「判断:」を除く）', '');
  L.push(
    '- 「一つの判断で行き先が決まった:<種族>」：src/models/OneJudgment.ts の decideOne が、段の並び（JUDGMENT_STAGES）を上から通り、最初に行き先を返した段で決まった時に1回（engine/JudgmentMeter.noteDecided）。個体の行き先の判断（AgentBehavior.decideTarget → decideOne）ごと。種族は測定のためだけに読む。【実走】',
    '- 「段:<種族>:<段の名前>」：同じ場所。行き先を返した段。【実走】',
    '- 「材料:<種族>:<判断材料>」「段と材料:<種族>:<段>:<判断材料>」：同じ場所。判断材料は、行き先を返す場所で groundFrom が付けた印（知覚した対象／最後に見た場所／本人の今いる位置＋帯／記憶／身体の状態／本能＝海の民が生まれつき知る大結晶の場所）。印を付けていない返りは「未分離」（人里の暮らしの段の中＝HumanBehavior は今回印を付けていない）。【実走】',
    '- 種族で関数が切り替わった件数：数える場所はない（decideTarget から種族で nativePurposeTarget／behaveHighlander／behaveAbyssal／behaveHuman を切り替える経路を外した）。確かめは構造確認 scripts/emergence/oneJudgmentStructureCheck.ts（J0）。【構造確認】',
    '- 同じ知覚・欲求・記憶・身体の条件なら種族が違っても同じ判断の流れを通ること、種族差が身体の条件の違いだけから出ること：同じ構造確認（J1・J2。身体の条件を強制した状態）。【構造確認】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const g = (k) => c[P + k];
    const v = (x) => (x === undefined ? '実走0件（未検証）' : f(x, 0));
    L.push(`### シード${r.result.seed}：種族ごとの件数`, '');
    head('種族', '種族で関数が切り替わった件数', '一つの判断で行き先が決まった', ...GROUNDS);
    for (const sp of SPECIES) row(sp, '0（経路なし。構造確認 J0）', v(g(`一つの判断で行き先が決まった:${sp}`)), ...GROUNDS.map((gr) => (g(`材料:${sp}:${gr}`) ?? 0) === 0 ? '0' : f(g(`材料:${sp}:${gr}`), 0)));
    L.push('');
    L.push(`### シード${r.result.seed}：段ごと・判断材料ごとの件数（身体の条件から行き先を返しうる段。0件は「実走0件（未検証）」）`, '');
    head('種族', '段', '件数', ...GROUNDS);
    for (const sp of SPECIES) {
      const seen = new Set(Object.keys(c).filter((k) => k.startsWith(`${P}段:${sp}:`)).map((k) => k.slice(`${P}段:${sp}:`.length)));
      const stages = [...REACH[sp], ...[...seen].filter((s) => !REACH[sp].includes(s))];
      for (const s of stages) {
        const n = g(`段:${sp}:${s}`);
        row(sp, s + (REACH[sp].includes(s) ? '' : '（想定外の段）'), v(n), ...GROUNDS.map((gr) => { const x = g(`段と材料:${sp}:${s}:${gr}`); return x === undefined ? '0' : f(x, 0); }));
      }
    }
    L.push('');
  }
}
