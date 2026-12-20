/**
 * 第1段階の追加修正（2026-12-20 その10）：脅威・空間の塊（棚卸し 025bb89 の A-脅威・空間・生死 1〜22）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts（FamilyMeter.bumpFamily の欄）の接頭辞「脅威空間:」（src/engine/ThreatSpaceMeter.ts）。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
export function sectionThreatSpace(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const P = '脅威空間:';
  L.push('## 脅威・空間の塊の置き換え（2026-12-20 その10）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「脅威空間:」を除く）', '');
  L.push(
    '- 「出現:出てきた（獣が居る所で嗅いだ人 あり｜なし・巣から｜出現の帯から）」：1。ThreatSystem.processThreats の出現（MacroTick）→ ThreatMotive.noteMotive。動機から出てきた群れごとに1。巣の縄張りに入った人へ巣から出る経路（ThreatDens.processDens → launchFromDen）はこの欄に入らない（既存の「現れた脅威」の累計には両方が入る）。【実走】',
    '- 「獲物の体:場に残った（体）」「獲物の体:場に残った肉の量」：2。ThreatSystem の仕留めた処理 → SpatialEvents.leaveCarcass。【実走】',
    '- 「獲物の体:気づいた人が拾った（種族・最後に傷を負わせた人｜他の人）」「獲物の体:拾われた肉の量」「獲物の体:誰も拾わず傷んだ」：2・8。SpatialEvents.processDrops。【実走】',
    '- 「落ちた荷:気づいた人が拾った（human・落とした本人｜他の人）」「落ちた荷:誰も拾わず傷んだ」：8。同上。【実走】',
    '- 「獲物の体｜落ちた荷:拾える距離の内に人がいたが気づかなかった（延べ。以前なら拾われていた）」：8。同上（荷ごと・Tickごと）。【実走】',
    '- 「特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から）」：4。WildPredators.processWildPredators。【実走】',
    '- 「巣:荒らすと決めた（いま縄張りの中｜縄張りの外。獣はまだ気づかない）」「巣:獣が荒らす人に気づいた（…）」「巣:荒らす人に気づいた獣が出てきた（頭）」：5。ThreatDens.raidDen・noticeRaider・processDens。【実走】',
    '- 「巣:供え物を置けなかった（縄張りの外にいる）」「巣:供え物を置いた（縄張りの中で。巣にいた獣 あり｜なし）」「巣:供え物を巣にいた獣が食べた（頭数の延べ）」：5。ThreatDens.leaveOffering。【実走】',
    '- 「道を教わる:知覚している人に尋ねて教わった」「道を教わる:尋ねたが教わるほどの道ではなかった」「道を教わる:尋ねられなかった（…知覚していない）」：21（learnWay）。space/WayTelling.askTheWay。【実走】',
    '- 「危ない升:話して伝わった（迷った所を聞いた件数）」：6。WayTelling.askTheWay。「危ない升:人から聞いた升を危ないと見た（延べ）」：6。SpatialMovement.dangerous。【実走】',
    '- 「救助:声を聞いて向かった（身内・親しい人｜声の主についての接触の記憶で引かれる）」「救助:声を聞いたが向かわなかった（…）」：7。space/CaveIns.callHelp。【実走】',
    '- 「同居:伴侶の住まいを知って共に住んだ」「同居:伴侶の住まいを知らず共に住まなかった（…以前なら共に住んだ）」：10。Exposure.processClothingCare。【実走】',
    '- 「塩像:倒れた場所に立った（塩化｜富の閾値）」：13。FateAndMortalityProcessor。【実走】',
    '- 「反逆者の襲撃:知覚した同族を襲った」「…:0.06の内に同族がいたが知覚していない（襲わなかった）」「…:目撃して鎮まった（延べ）」「…:0.09の内にいたが見ていない（鎮まらない。延べ）」：18。WorldProcesses.rebelTarget・processRebellionAndAttacks。【実走】',
    '- 「治療:その場の治せる人と患者が互いに知覚していない（候補にしない。単位。延べ）」：19・20。Medicine.presentHealers。【実走】',
    '- 「介助:本人が頼った（childbirth｜newborn:preferred｜known｜nearest）」：20。Medicine.bestCarer。【実走】',
    '- 世界側の決定で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/threatSpaceStructureCheck.ts（T）。【構造確認】',
    '- 知覚していない事実・他人の内部を参照した件数（置き換えた経路）：同上（経路なし）。【構造確認】', ''
  );
  const EXPECT = [
    '出現:出てきた（獣が居る所で嗅いだ人 あり・巣から）',
    '出現:出てきた（獣が居る所で嗅いだ人 あり・出現の帯から）',
    '出現:出てきた（獣が居る所で嗅いだ人 なし・巣から）',
    '出現:出てきた（獣が居る所で嗅いだ人 なし・出現の帯から）',
    '獲物の体:場に残った（体）',
    '落ちた荷:気づいた人が拾った（human・落とした本人）',
    '落ちた荷:気づいた人が拾った（human・他の人）',
    '塩像:倒れた場所に立った（塩化）',
    '塩像:倒れた場所に立った（富の閾値）',
    '特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から）',
    '巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる）',
    '道を教わる:知覚している人に尋ねて教わった',
    '危ない升:話して伝わった（迷った所を聞いた件数）',
    '危ない升:人から聞いた升を危ないと見た（延べ）',
    '救助:声を聞いて向かった（身内・親しい人）',
    '救助:声を聞いて向かった（声の主についての接触の記憶で引かれる）',
    '同居:伴侶の住まいを知って共に住んだ',
    '反逆者の襲撃:知覚した同族を襲った',
    '介助:本人が頼った（childbirth:nearest）',
  ];
  const rows = [];
  for (const r of withF) {
    const c = r.result.family.counts;
    const got = Object.entries(c).filter(([k]) => k.startsWith(P)).map(([k, v]) => [k.slice(P.length), v]);
    const seen = new Set(got.map(([k]) => k));
    for (const k of EXPECT) if (!seen.has(k)) got.push([k, '実走0件（未検証）']);
    rows.push([r.result.seed, '世界側の決定で進んだ件数（置き換えた経路）', '0（経路なし。構造確認 T）']);
    rows.push([r.result.seed, '知覚していない事実・他人の内部を参照した件数（置き換えた経路）', '0（経路なし。構造確認 T）']);
    for (const [k, v] of got.sort((x, y) => (x[0] < y[0] ? -1 : 1))) rows.push([r.result.seed, k, v]);
  }
  L.push('### 項目ごとの件数（脅威空間:）', '');
  head('シード', 'カウンタ', '件数');
  for (const [s, k, v] of rows) row(s, k, typeof v === 'string' ? v : f(v, Number.isInteger(v) ? 0 : 2));
  L.push('');
}
