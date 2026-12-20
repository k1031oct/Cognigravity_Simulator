/**
 * 霧水の場所ごとの在庫（2026-12-20）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「霧水在庫:」（src/engine/KirimizuMeter.ts）と result.kirimizuPlacesEnd。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const COLS = 16;
const ROWS = 24;
const P = '霧水在庫:';
const CONSUME_PATHS = ['神殿（HumanBehavior）', '神殿の代替（LearningCountermeasures）'];
const MOVE_PATHS = ['山の民の恵み', '神殿（HumanBehavior）', '神殿へ向かう途中（HumanBehavior）', '神殿の代替（LearningCountermeasures）', '神殿の代替に着いていない（LearningCountermeasures）'];

const placeName = (i) => {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return `${i}（x ${(c / COLS).toFixed(3)}〜${((c + 1) / COLS).toFixed(3)}、y ${(r / ROWS).toFixed(3)}〜${((r + 1) / ROWS).toFixed(3)}）`;
};

export function sectionKirimizu(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 霧水の場所ごとの在庫（世界で一つの kirimizuStock の置き換え。2026-12-20）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「霧水在庫:」を除く）', '');
  L.push(
    '- 場所：粗い場の区画（src/models/SpaceTypes.coarseIndex。16列×24行＝384区画。placeClimate が霧を読む区画と同じ）。番号は 行×16＋列。',
    '- 「凝結:量:<場所>」「凝結:件:<場所>」：src/engine/KirimizuPlaces.condenseAndEvaporateByPlace（FateAndMortalityProcessor.processEnvironmentMaintenance から毎Tick）。その場所の霧（placeClimate）が 0.40 を超え、その場所の在庫が 160 未満の時、MIST_CONDENSATION × その場所の霧 を足した量と回数。【実走】',
    '- 「蒸発:量:<場所>」：同じ場所。その場所の在庫 × KIRIMIZU_EVAPORATION × (1 − その場所の霧) を引いた量。【実走】',
    '- 「山の民が恵んだ:量:<場所>」「山の民が恵んだ:件:<場所>」：src/models/BandStages.mistStage（霧の身体の段。本人の感じた霧 > 0.38）。本人のいる場所（kirimizuPlaceOf(本人の x, y)）の在庫へ 0.1 × 世界の霧の時計（従来の rawMist）を足した量（上限180で切れた後の実際の増分）と回数。【実走】',
    '- 「神殿で消費された:<経路>:<場所>」：本人が着いた神殿の立つ場所の在庫を1減らした回数。経路は 神殿（HumanBehavior。濁り85以上・塩貨8以上で向かい、Venues.isAt で着いた時）／神殿の代替（LearningCountermeasures の drink_mist_water。売り手から買えず、Venues.venueAt＋isAt で神殿に着いている時）。【実走】',
    '- 「着いた場所の在庫がなかった:<経路>:<場所>」：着いたが、その神殿の場所の在庫が足りなかった回数（神殿の代替は塩貨が足りた時だけ）。【実走】',
    '- 「比べた:<経路>」「着いていない場所の在庫が動いた:<経路>」：src/engine/KirimizuMeter.noteOthersMoved。各経路の前後で384区画すべての在庫を比べ、本人の場所（恵みは本人のいる場所、消費は着いた神殿の場所。着いていない時は場所なし）以外で値が変わった場所の数。経路：' + MOVE_PATHS.join('／') + '。【実走】',
    '- 世界の在庫を読んだ・減らした件数：数える場所はない（state.kirimizuStock を消した。読み手・書き手なし）。確かめは構造確認 scripts/emergence/kirimizuPlacesStructureCheck.ts（K0）。【構造確認】',
    '- 霧の濃い場所と薄い場所で在庫の付き方が違うこと、遠くの神殿の在庫が本人の消費で減らないこと、山の民の恵みが本人のいる場所にだけ付くこと：同じ構造確認（K1〜K4。強制した状態）。【構造確認】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const g = (k) => c[P + k];
    const sumPrefix = (pre) => {
      let s = 0;
      let n = 0;
      for (const [k, v] of Object.entries(c)) if (k.startsWith(P + pre)) { s += v; n++; }
      return { s, n };
    };
    const v0 = (x, d = 0) => (x === undefined ? '実走0件（未検証）' : f(x, d));
    L.push(`### シード${r.result.seed}：経路ごとの合計`, '');
    head('経路', '量（計）', '件数（計）', '起きた場所の数');
    const cq = sumPrefix('凝結:量:');
    const cn = sumPrefix('凝結:件:');
    row('凝結', cq.n ? f(cq.s, 2) : '実走0件（未検証）', cn.n ? f(cn.s, 0) : '0', cq.n);
    const eq = sumPrefix('蒸発:量:');
    row('蒸発', eq.n ? f(eq.s, 2) : '実走0件（未検証）', 'n/a（毎Tick全区画）', eq.n);
    const gq = sumPrefix('山の民が恵んだ:量:');
    const gn = sumPrefix('山の民が恵んだ:件:');
    row('山の民が恵んだ', gn.n ? f(gq.s, 2) : '実走0件（未検証）', gn.n ? f(gn.s, 0) : '0', gn.n);
    for (const p of CONSUME_PATHS) {
      const q = sumPrefix(`神殿で消費された:${p}:`);
      row(`神殿で消費された:${p}`, q.n ? f(q.s, 0) : '実走0件（未検証）', q.n ? f(q.s, 0) : '0', q.n);
      const e = sumPrefix(`着いた場所の在庫がなかった:${p}:`);
      row(`着いた場所の在庫がなかった:${p}`, 'n/a', e.n ? f(e.s, 0) : '0', e.n);
    }
    row('世界の在庫を読んだ・減らした', '0（経路なし。構造確認 K0）', '0（経路なし。構造確認 K0）', 'n/a');
    L.push('');
    L.push(`### シード${r.result.seed}：着いていない場所の在庫が動いた件数（経路ごと）`, '');
    head('経路', '比べた回数', '着いていない場所の在庫が動いた（場所の数の計）');
    for (const p of MOVE_PATHS) row(p, v0(g(`比べた:${p}`)), g(`比べた:${p}`) === undefined ? '実走0件（未検証）' : f(g(`着いていない場所の在庫が動いた:${p}`) ?? 0, 0));
    L.push('');
    const end = r.result.kirimizuPlacesEnd ?? [];
    const places = new Set();
    for (const k of Object.keys(c)) {
      if (!k.startsWith(P)) continue;
      const m = k.match(/^霧水在庫:(凝結:量|山の民が恵んだ:量|神殿で消費された:[^:]+|着いた場所の在庫がなかった:[^:]+):(\d+)$/);
      if (m) places.add(Number(m[2]));
    }
    const list = [...places].sort((a, b) => a - b);
    L.push(`### シード${r.result.seed}：場所ごと（凝結・恵み・消費・在庫切れのどれかが起きた場所。${list.length}区画）`, '');
    head('場所', '凝結 量', '凝結 件', '蒸発 量', '山の民が恵んだ 量', '山の民が恵んだ 件', ...CONSUME_PATHS.map((p) => `消費:${p}`), ...CONSUME_PATHS.map((p) => `在庫がなかった:${p}`), '終了時の在庫');
    for (const i of list) {
      row(
        placeName(i),
        f(g(`凝結:量:${i}`) ?? 0, 2),
        f(g(`凝結:件:${i}`) ?? 0, 0),
        f(g(`蒸発:量:${i}`) ?? 0, 2),
        f(g(`山の民が恵んだ:量:${i}`) ?? 0, 2),
        f(g(`山の民が恵んだ:件:${i}`) ?? 0, 0),
        ...CONSUME_PATHS.map((p) => f(g(`神殿で消費された:${p}:${i}`) ?? 0, 0)),
        ...CONSUME_PATHS.map((p) => f(g(`着いた場所の在庫がなかった:${p}:${i}`) ?? 0, 0)),
        end[i] === undefined ? 'n/a' : f(end[i], 2)
      );
    }
    L.push('');
    if (end.length) {
      const others = end.map((v, i) => [i, v]).filter(([i]) => !places.has(i));
      const vals = others.map(([, v]) => v).sort((a, b) => a - b);
      const evOthers = others.reduce((s, [i]) => s + (g(`蒸発:量:${i}`) ?? 0), 0);
      L.push(`- 上の表にない ${others.length} 区画（凝結・恵み・消費のどれも起きなかった場所）：蒸発の量の計 ${f(evOthers, 2)}、終了時の在庫 最小 ${vals.length ? f(vals[0], 3) : 'n/a'}／中央 ${vals.length ? f(vals[Math.floor(vals.length / 2)], 3) : 'n/a'}／最大 ${vals.length ? f(vals[vals.length - 1], 3) : 'n/a'}（初期値はどの場所も50）`, '');
      // 行ごとの終了時の在庫の合計（y の帯ごと。表示のため）
      head('行（y の帯）', '終了時の在庫の合計（16区画）', '凝結 量の計', '山の民が恵んだ 量の計');
      for (let rr = 0; rr < ROWS; rr++) {
        let s = 0;
        let cq2 = 0;
        let gq2 = 0;
        for (let cc = 0; cc < COLS; cc++) {
          const i = rr * COLS + cc;
          s += end[i] ?? 0;
          cq2 += g(`凝結:量:${i}`) ?? 0;
          gq2 += g(`山の民が恵んだ:量:${i}`) ?? 0;
        }
        row(`${rr}（y ${(rr / ROWS).toFixed(3)}〜${((rr + 1) / ROWS).toFixed(3)}）`, f(s, 2), f(cq2, 2), f(gq2, 2));
      }
      L.push('');
    }
  }
}
