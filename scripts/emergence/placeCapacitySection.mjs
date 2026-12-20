/**
 * 砂絵・潮珀結節の場所ごとの容量（2026-12-20。設計判断項目5）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「場所の容量:」（src/engine/PlaceCapacityMeter.ts）と result.placeCapacity（scripts/emergence/placeCapacityTrack.ts）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const COLS = 16;
const ROWS = 24;
const P = '場所の容量:';
const SAND_PATHS = ['稜線の共鳴', '押し出された記憶'];

const placeName = (i) => {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return `${i}（x ${(c / COLS).toFixed(3)}〜${((c + 1) / COLS).toFixed(3)}、y ${(r / ROWS).toFixed(3)}〜${((r + 1) / ROWS).toFixed(3)}）`;
};

export function sectionPlaceCapacity(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family && r.result.placeCapacity);
  if (withF.length === 0) return;
  L.push('## 砂絵・潮珀結節の場所ごとの容量（世界の総数の上限の置き換え。2026-12-20 設計判断項目5）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「場所の容量:」を除く）', '');
  L.push(
    '- 場所：粗い場の区画（src/models/SpaceTypes.coarseIndex。16列×24行＝384区画。placeClimate が霧・風を読む区画、霧水の在庫の区画と同じ）。番号は 行×16＋列。容量は区画ごとに 砂絵 5、結節 30（src/engine/PlaceCapacity。2026-12-20 判断6から素の基本値で、populationFactor を掛けない。以前は scaleCount(5)＝28、scaleCount(30)＝165）。',
    '- 「砂絵:描けた:稜線の共鳴:<場所>」「砂絵:その場所の容量で描けなかった:稜線の共鳴:<場所>」：src/models/BandStages.homeStage（故郷の帯の段・本人の身体の共鳴が sand）。本人の体力が100以上の Tick に、本人のいる場所の区画にいまある砂絵の数が容量未満なら「描けた」（砂絵を1つ置く）、容量以上なら「描けなかった」。【実走】',
    '- 「砂絵:描けた:押し出された記憶:<場所>」「砂絵:その場所の容量で描けなかった:押し出された記憶:<場所>」：src/engine/RecordedMedia.onMemoryDisplaced（記憶が押し出された山の民。記録を書く人でない・体力25以上）。本人のいる場所の区画で同じ判定。「描けた」はその場所の容量の判定を通った件数で、その後の「近くの同じ記録」（hasNearbyRecord）で描かなかった分を含む（その分は別に数えていない＝未分離）。【実走】',
    '- 「潮珀:吐けた:<場所>」「潮珀:その場所の容量で吐けなかった:<場所>」：src/models/BandStages.shedAmber（awayStage から。海の身体・濁り ABYSSAL_SHED_NOISE 以上・本人が潮間帯にいる Tick）。本人のいる座標（世界の端 0.02〜0.98 の既存の制限つき）の区画にいまある結節の数で判定。吐けなかった時は従来どおり shedBlockedTick を立てる（排出の滞り。NativeProblems）。【実走】',
    '- 「結節:深海結晶から浮かんだ:<場所>」「結節:浮かぶ場所の容量で浮かばなかった:<場所>」：src/engine/FateAndMortalityProcessor.processEnvironmentMaintenance。満潮（潮 > 0.72）で溜まる veinCredit が1に達した Tick に、浮かぶ座標（従来どおりの乱数 x 0.15〜0.85、y 0.69〜0.78）の区画で判定。浮かばなかった時は結節を置かず、深海記憶（coreMemory）も減らさない（veinCredit は1減る）。【実走】',
    '- 世界の総数で止められた件数：数える場所はない（世界の総数を上限と比べる行がない。経路なし）。確かめは構造確認 scripts/emergence/placeCapacityStructureCheck.ts（P0）。【構造確認】',
    '- 場所ごとの砂絵・結節の数の分布：scripts/emergence/placeCapacityTrack.ts が毎 Tick の終わりに state.sandArts／state.shiohakuNodes を区画ごとに数える（測定のみ）。区画あたりの最多（全 Tick）、世界の総数の最多、世界の総数が従来の世界の上限（scaleCount(5)＝28／scaleCount(30)＝165）以上だった Tick 数、100 Tick ごとの「区画あたりの数 → 区画の数」、終了時の区画ごとの数。【実走・測定のみ】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const pc = r.result.placeCapacity;
    const sumPrefix = (pre) => {
      let s = 0;
      const places = new Set();
      for (const [k, v] of Object.entries(c)) if (k.startsWith(P + pre)) { s += v; places.add(k.slice((P + pre).length)); }
      return { s, n: places.size };
    };
    const cell = (q) => (q.s === 0 ? '0（実走0件・未検証）' : `${f(q.s, 0)}（${q.n}区画）`);
    L.push(`### シード${r.result.seed}：経路ごとの件数（実行全体）`, '');
    head('経路', 'できた（件・起きた区画の数）', 'その場所の容量でできなかった（件・区画の数）');
    for (const p of SAND_PATHS) row(`砂絵:${p}`, cell(sumPrefix(`砂絵:描けた:${p}:`)), cell(sumPrefix(`砂絵:その場所の容量で描けなかった:${p}:`)));
    row('潮珀（海の民が吐く）', cell(sumPrefix('潮珀:吐けた:')), cell(sumPrefix('潮珀:その場所の容量で吐けなかった:')));
    row('結節（深海結晶から浮かぶ）', cell(sumPrefix('結節:深海結晶から浮かんだ:')), cell(sumPrefix('結節:浮かぶ場所の容量で浮かばなかった:')));
    row('世界の総数で止められた', '経路なし（構造確認 P0）', '経路なし（構造確認 P0）');
    L.push('');
    L.push(`### シード${r.result.seed}：場所ごとの砂絵・結節の数（測定のみ）`, '');
    head('項目', '砂絵', '潮珀結節');
    row('1区画あたりの最多（全 Tick）', f(pc.sandMaxPerPlace, 0), f(pc.nodesMaxPerPlace, 0));
    row('世界の総数の最多（全 Tick。表示・測定のみ）', f(pc.sandWorldMax, 0), f(pc.nodesWorldMax, 0));
    row('世界の総数が従来の世界の上限以上だった Tick 数', f(pc.sandWorldOverOldCapTicks, 0), f(pc.nodesWorldOverOldCapTicks, 0));
    const endS = Object.values(pc.end.sand);
    const endN = Object.values(pc.end.nodes);
    row('終了時：ある区画の数／総数', `${endS.length}／${endS.reduce((a, b) => a + b, 0)}`, `${endN.length}／${endN.reduce((a, b) => a + b, 0)}`);
    L.push('');
    const hs = (h) => Object.entries(h).sort(([a], [b]) => Number(a) - Number(b)).map(([k, v]) => `${k}個:${v}区画`).join('、') || 'なし';
    L.push(`### シード${r.result.seed}：100 Tick ごとの「区画あたりの数 → 区画の数」（500 Tick ごとと最後を表示）`, '');
    head('Tick', '砂絵 総数', '砂絵の分布', '結節 総数', '結節の分布');
    const ss = pc.samples.filter((s) => s.tick % 500 === 0 || s === pc.samples[pc.samples.length - 1]);
    for (const s of ss) row(s.tick, s.sandWorld, hs(s.sandHist), s.nodesWorld, hs(s.nodesHist));
    L.push('');
    // 全標本の区画あたりの数の分布（合計）
    const agg = (key) => {
      const h = {};
      for (const s of pc.samples) for (const [k, v] of Object.entries(s[key])) h[k] = (h[k] ?? 0) + v;
      return hs(h);
    };
    L.push(`- 全標本（${pc.samples.length}回）の延べ：砂絵 ${agg('sandHist')}`, `- 全標本の延べ：結節 ${agg('nodesHist')}`, '');
    // 区画ごと（件数のある区画）
    const places = new Set();
    for (const k of Object.keys(c)) {
      const m = k.match(/^場所の容量:.+:(\d+)$/);
      if (m) places.add(Number(m[1]));
    }
    for (const k of Object.keys(pc.end.sand)) places.add(Number(k));
    for (const k of Object.keys(pc.end.nodes)) places.add(Number(k));
    const list = [...places].sort((a, b) => a - b);
    L.push(`### シード${r.result.seed}：区画ごと（件数があるか終了時に砂絵・結節がある区画。${list.length}区画）`, '');
    const g = (k) => c[P + k] ?? 0;
    head('場所', ...SAND_PATHS.map((p) => `砂絵 描けた:${p}`), ...SAND_PATHS.map((p) => `砂絵 容量で描けなかった:${p}`), '潮珀 吐けた', '潮珀 容量で吐けなかった', '結節 浮かんだ', '結節 容量で浮かばなかった', '終了時 砂絵', '終了時 結節');
    for (const i of list) {
      row(
        placeName(i),
        ...SAND_PATHS.map((p) => g(`砂絵:描けた:${p}:${i}`)),
        ...SAND_PATHS.map((p) => g(`砂絵:その場所の容量で描けなかった:${p}:${i}`)),
        g(`潮珀:吐けた:${i}`),
        g(`潮珀:その場所の容量で吐けなかった:${i}`),
        g(`結節:深海結晶から浮かんだ:${i}`),
        g(`結節:浮かぶ場所の容量で浮かばなかった:${i}`),
        pc.end.sand[i] ?? 0,
        pc.end.nodes[i] ?? 0
      );
    }
    L.push('');
  }
}
