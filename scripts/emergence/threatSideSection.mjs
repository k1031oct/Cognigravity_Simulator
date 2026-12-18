/**
 * 脅威の側の知覚（脅威が実際に知覚している人・保持している巣だけから動く）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の「脅威知覚:」（ThreatSideMeter。測定のみ・判断へ戻していない）と result.threatSummary。
 * 評価・合否・完了判定は書かない。実走0件の経路は「未検証」と書く。
 */
const BINS_NEAR = ['100m以下', '300m以下', '600m以下', '900m以下'];
const BINS_OLD = ['300m以下', '1000m以下', '2000m以下', '3000m以下', '3000m超'];
const SRC = ['知覚中の人へ接近', '群れの先頭へ追従', '徘徊（人里の方へ。知覚している獲物なし）', '帰巣（保持している巣へ）', '帰る（棲み家の側の縁へ）'];

export function sectionThreatSide(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 脅威の側の知覚：脅威が実際に知覚している人と、保持している巣だけから動く（今回の追加修正）', '');
  L.push('- 測定のみ：state.familyMeter.counts の「脅威知覚:」欄（ThreatSideMeter。判断・移動へ戻していない）。1 Tick に動いた脅威1体を1件と数える（延べ）。知覚＝その脅威の種類の既存の定義 THREAT_DEFINITIONS[kind].sense（社会の者の見える距離 threatSee とは別）。空間の区切り（agentGrid）で候補を絞り、距離の判定は現在位置で行う。', '');
  const kindsOf = (c) => [...new Set(Object.keys(c).filter((k) => k.startsWith('脅威知覚:')).map((k) => k.split(':')[1]))];

  L.push('### 脅威の種類・行動（情報の根拠）別の件数（Tick）と、1 Tick の移動', '');
  head('シード', '脅威', '行動（根拠）', '件（Tick）', '実際の変位 平均／最大（m）', '歩幅以下／2倍まで／2倍超', '歩幅を越えたTick／超過距離の計（m）', '通常移動の外の直接座標ステップ（Tick）');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const k of kindsOf(c)) for (const s of SRC) {
      const P = `脅威知覚:${k}:歩み:${s}:`;
      const n = c[`${P}Tick`] ?? 0;
      if (!n) continue;
      row(r.result.seed, k, s, n, `${f((c[`${P}実際の変位の計（m）`] ?? 0) / n, 1)}／${f(c[`${P}実際の変位の最大（m）`] ?? 0, 1)}`, ['歩幅以下', '歩幅の2倍まで', '歩幅の2倍超'].map((b) => c[`${P}変位の分布:${b}`] ?? 0).join('／'), `${c[`${P}歩幅を越えたTick`] ?? 0}／${f(c[`${P}歩幅を越えた超過距離の計（m）`] ?? 0, 1)}`, c[`${P}通常移動の外の直接座標ステップ（Tick）`] ?? 0);
    }
  }
  L.push('', '- 脅威の移動はすべて座標を直接動かす1歩（moveToward。通常の経路移動はない）。「歩幅」は既存の def.speed（帰る時は ×1.2）。', '');

  L.push('### 知覚している人へ向かった時の、その人までの実際の距離（知覚＝sense の内であることの確認）', '');
  head('シード', '脅威', '対象種別（人）', '件（Tick）', '平均／最大（m）', '分布（100m以下/300m以下/600m以下/900m以下）', '知覚外の現在位置を使った');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const k of kindsOf(c)) {
      const P = `脅威知覚:${k}:`;
      const n = c[`${P}行動:知覚中の人へ接近`] ?? 0;
      if (!n) continue;
      row(r.result.seed, k, '人（社会の者）', n, `${f((c[`${P}知覚中の人への距離の計（m）`] ?? 0) / n, 0)}／${f(c[`${P}知覚中の人への距離の最大（m）`] ?? 0, 0)}`, BINS_NEAR.map((b) => c[`${P}知覚中の人への実際の距離:${b}`] ?? 0).join('/'), c[`${P}知覚外の現在位置を使った`] ?? 0);
    }
  }
  L.push('');

  L.push('### 知覚している獲物がなかった時（群れの先頭へ追従／徘徊）と、これまでの全知の判定なら向かっていた先', '');
  head('シード', '脅威', '群れの先頭へ追従（Tick）', 'うち先頭が知覚の外だった（検知）', '先頭までの距離 最大／分布（100m以下/300m以下/600m以下/900m以下）', '徘徊（Tick）', 'うち先頭はいるが知覚の外で追従せず徘徊（Tick）／先頭までの距離 最大（m）／分布（300m以下/600m以下/900m以下/1500m以下/1500m超）', 'これまでなら向かっていた先（情報がなく対象へ向かわなかった Tick）', 'その対象までの実際の距離 最大（m）', '距離の分布（300m以下/1000m以下/2000m以下/3000m以下/3000m超）');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const k of kindsOf(c)) {
      const P = `脅威知覚:${k}:`;
      const old = Object.entries(c).filter(([x]) => x.startsWith(`${P}情報がなく対象へ向かわなかった（`)).map(([x, v]) => `${x.split(':').pop()} ${v}`).join('、') || '0';
      const lead = c[`${P}行動:群れの先頭へ追従`] ?? 0, wan = c[`${P}行動:徘徊（人里の方へ。知覚している獲物なし）`] ?? 0;
      if (!lead && !wan) continue;
      row(r.result.seed, k, lead, c[`${P}追従のうち先頭が知覚の外だった（検知。判断側で絞るので 0 のはず）`] ?? 0, `${f(c[`${P}群れの先頭までの距離の最大（m）`] ?? 0, 0)}／${BINS_NEAR.map((b) => c[`${P}群れの先頭までの実際の距離:${b}`] ?? 0).join('/')}`, wan, `${c[`${P}先頭はいるが知覚の外で追従せず徘徊`] ?? 0}／${f(c[`${P}先頭はいるが知覚の外で追従せず徘徊:先頭までの距離の最大（m）`] ?? 0, 0)}／${['300m以下', '600m以下', '900m以下', '1500m以下', '1500m超'].map((b) => c[`${P}先頭はいるが知覚の外で追従せず徘徊:先頭までの実際の距離:${b}`] ?? 0).join('/')}`, old, f(c[`${P}情報がなく対象へ向かわなかった:その対象までの距離の最大（m）`] ?? 0, 0), BINS_OLD.map((b) => c[`${P}情報がなく対象へ向かわなかった:その対象までの実際の距離:${b}`] ?? 0).join('/'));
    }
  }
  L.push('', '- 「これまでなら向かっていた先」は、これまでの全知の判定（世界全体の社会の者の集まり・蓄えのいちばん多い人・倉庫の固定座標）をその Tick の状態から数え直したもの。数えるためだけに読み、判断には使っていない。いま、知覚している獲物がない脅威は、群れの先頭がその個体自身の知覚（sense）の内にいて退いていなければその先頭へ（既存の寄り添い位置）、そうでなければ既存の徘徊をする。知覚の外の先頭の位置・退却の状態は使わない。', '- 対象種別の内訳：人（社会の者）／群れの先頭／なし（既存の徘徊）。集まり場・倉庫・住まい・店・蓄えの場所を向かう先として使う配線は、いま 0（コード上ない。蓄えは知覚している人の蓄えとしてだけ使う）。', '');

  L.push('### 帰る：保持している巣へ／棲み家の側の縁へ、と、直前の知覚の場所を覚える仕組み', '');
  head('シード', '脅威', '帰巣（巣あり）Tick', '帰る（縁）Tick');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const k of kindsOf(c)) {
      const P = `脅威知覚:${k}:歩み:`;
      const a = c[`${P}帰巣（保持している巣へ）:Tick`] ?? 0, b = c[`${P}帰る（棲み家の側の縁へ）:Tick`] ?? 0;
      if (!a && !b) continue;
      row(r.result.seed, k, a, b);
    }
  }
  L.push('', '- 「直前に知覚した場所」を覚える記憶は、今回は作らない（未接続）。知覚が途切れた脅威は、群れの先頭へ追従するか、既存の徘徊をする。着いて対象がいなかった件数・記憶の場所と現在位置の食い違い・記憶の出どころ／時刻は、記憶がないので 0（未検証ではなく、経路が存在しない）。', '');

  L.push('### 脅威による被害・傷・死（既存の累計。測定のみ）', '');
  head('シード', '出現', '仕留められた', '撃退された', '人の死', 'ガニが取った食料', '傷を受けた回数（人/山の民/海の民）', '狩られた回数（人/山の民/海の民）', '死んだ数（人/山の民/海の民）', 'うち脅威による死（人/山の民/海の民）');
  for (const r of withF) {
    const ts = r.result.threatSummary;
    if (!ts) continue;
    const h = ts.enc?.hitsOn ?? {};
    const hu = ts.enc?.hunts ?? {};
    row(r.result.seed, ts.stats.appeared, ts.stats.slain, ts.stats.repelled, ts.stats.humanDeaths, f(ts.stats.foodStolen, 1), `${h.human ?? 0}/${h.highlander ?? 0}/${h.abyssal ?? 0}`, `${hu.human ?? 0}/${hu.highlander ?? 0}/${hu.abyssal ?? 0}`, `${ts.enc?.deaths?.human ?? 0}/${ts.enc?.deaths?.highlander ?? 0}/${ts.enc?.deaths?.abyssal ?? 0}`, `${ts.enc?.deathsByThreat?.human ?? 0}/${ts.enc?.deathsByThreat?.highlander ?? 0}/${ts.enc?.deathsByThreat?.abyssal ?? 0}`);
  }
  L.push('');
  head('シード', '脅威', '出現', '仕留められた', '撃退された', '人の死');
  for (const r of withF) {
    const bk = r.result.threatSummary?.stats?.byKind ?? {};
    for (const [k, v] of Object.entries(bk)) row(r.result.seed, k, v.appeared, v.slain, v.repelled, v.humanDeaths);
  }
  L.push('');

  L.push('### 未接続（今回は扱わない。コード上の事実）', '');
  L.push(
    '- 社会側の残り（B）：通訳の全体の関門・現在位置の参照、霧・見晴らしの接続、社会側の直接移動の通常移動化、測定専用の走査の分離は今回の追加修正で扱った（下の「社会側の残り」の節）。遮蔽・高さ・音は脅威の定義がなく未接続。',
    '- 脅威側：直前に知覚した場所を覚える仕組み（新しい個体ごとの記憶が要り、保持期間・消える条件の新しい値が要る）。群れの先頭が知覚の外へ出た後の行き先（最後に知覚した場所の記憶は作らない。知覚の外の先頭へは追従しない）。MacroTick 内の巣の選び方（settle・denScore。巣の生成）。巣の縄張りに入った人への出撃（processDens の peopleNear。既存の縄張りの定義）。出現の動機（motive・prosperity・foodSmell・shareInWater・cognitiveExcess：人口・蓄えの集計値を使う。出現は範囲外）。徘徊の向き（人里の帯域の向き。人の位置ではない）。',
    '- 家族・子ども・その他（今回の範囲外）：家族の同居の関係記憶・古い友人・運搬／付き添い／子守／遊び／学校、新生児の満腹70・受胎の距離・住まいの資材と疲労・moveIn 全体・交易台帳の相続・familyNeed/childHungry・gestationRate・buyFood/receiveCharity の届く距離・実体への在席・MacroTick の産業の集計・固定の職場・生物群系・段階2/3。',
    '- 脅威の生態系・攻撃の強さ・巣の生成・出現数・群れの編成・繁殖・強さの再設計や値の調整は行わない。', ''
  );
}
