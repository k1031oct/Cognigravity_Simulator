/**
 * 関係記憶と注意・意識成立までの接触（第1段階の追加修正）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.attention（AttentionMeter・AwakeningMeter）と result.stage1.causal の attn:／rel:／awk: の生の件数。
 * 評価・合否・完了判定は書かない。
 */
import { execSync } from 'node:child_process';

export function sectionAttention(rs, { L, f, row, head }) {
  const withA = rs.filter((r) => r.result.attention);
  if (withA.length === 0) return;
  const kv = (o, d = 0) => Object.entries(o ?? {}).sort(([a], [b]) => a.localeCompare(b)).map(([a, b]) => `${a} ${typeof b === 'number' ? f(b, d) : b}`).join('、') || '0';
  const pick = (o, pre) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).map(([k, v]) => [k.slice(pre.length), v]));
  const dist = (d) => (d && d.n ? `${d.n}人 10%/中央/90%/最大 = ${f(d.p10, 0)}/${f(d.p50, 0)}/${f(d.p90, 0)}/${f(d.max, 0)}` : '0人');
  const bins = (edges, xs) => xs.map((n, i) => `${i === 0 ? `<${edges[0]}` : i === edges.length ? `≥${edges[edges.length - 1]}` : `${edges[i - 1]}〜${edges[i] - 1}`}: ${n}`).join('、');

  L.push('## 関係記憶と注意（今回の追加修正。実行全体の測定器の生の件数）', '');
  L.push('- 測定のみ：AttentionMeter・AwakeningMeter（判断・移動・主の選定へ戻していない）。件数は EmergenceMeter.causal の attn: / rel: / awk:。', '');

  L.push('### 意識成立までの接触（人型の山の民。意識接触距離 0.07＝約427m 以内で触れていたTick）', '');
  head('シード', '意識を得た人数', '記憶対象（主＝海の民／場所＝結節）', '人型の延べTick：結節のみ', '海の民のみ', '両方', 'どちらにも触れていない', '意識を得た人だけの延べTick：結節のみ/海の民のみ/両方/どちらでもない');
  for (const r of withA) {
    const c = r.result.stage1.causal;
    const a = r.result.attention.awakening;
    const aw = pick(c, 'awk:接触Tick:');
    row(r.result.seed, a.rows, kv(a.kinds), f(aw['結節のみ'] ?? 0, 0), f(aw['海の民のみ'] ?? 0, 0), f(aw['結節と海の民の両方'] ?? 0, 0), f(aw['どちらにも触れていない'] ?? 0, 0), `${a.touchTotals.node}/${a.touchTotals.ab}/${a.touchTotals.both}/${a.touchTotals.neither}`);
  }
  L.push('', '- 人型の延べTickは、意識を得る前に亡くなった・得られなかった人型のTickも含む（人型になった全員）。「意識を得た人だけ」は意識が満ちた個体の、それまでの延べTick。', '');
  head('シード', '記憶対象別の、意識を得るまでの接触Tick（人数・10%/中央/90%/最大）');
  for (const r of withA) {
    const a = r.result.attention.awakening;
    for (const [k, v] of Object.entries(a.touchBy)) {
      if (!v.n) continue;
      row(r.result.seed, `${k === 'master' ? '主を覚えた' : k === 'node' ? '場所を覚えた' : '主も場所もない'}（${v.n}人）：結節のみ ${dist(v.node)}／海の民のみ ${dist(v.ab)}／どちらでもない ${dist(v.neither)}`);
    }
  }
  L.push('');
  head('シード', '意識が満ちたTickに結節と海の民の両方へ触れていた（記憶対象の内訳）', '同時接触の時の距離差（結節−海の民の絶対値 m）', '最寄りの結節までの距離 m', '最寄りの海の民までの距離 m', '対象結節の由来（場所を覚えた人の）', '対象結節に吐き手がいた時：吐き手の生死', '生きている吐き手との距離 m', '最も長く触れた相手と記憶対象');
  for (const r of withA) {
    const a = r.result.attention.awakening;
    row(r.result.seed, `${a.simultaneous}（${kv(a.simultaneousKinds)}）`, dist(a.simDiffM), dist(a.dNodeM), dist(a.dAbM), kv(a.origins), kv(a.shedders), dist(a.shedderDistM), kv(a.longest));
  }
  L.push('', '- 吐き手の生死は意識が満ちた時点の世界の記録（測定のみ）。吐き手が亡くなっていれば距離は出さない。「由来なし」の結節は無い（initial＝創世の時から、crystal＝深海結晶から浮かんだ、shed＝海の民が吐いた）。', '');
  head('シード', '終了時に残る結節（由来別）', '吐き出した（累計）', '深海結晶から浮かんだ（累計）');
  for (const r of withA) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(r.result.attention.awakening.nodesNow), c['amber:吐き出し:海の民'] ?? 0, c['amber:深海結晶から浮かんだ'] ?? 0);
  }
  L.push('');

  L.push('### 関係の蓄積（方向別。本人→相手の bondWith への更新）', '');
  head('シード', '方向', '蓄積の更新回数', '増分の合計', '押し出し', '組（本人→相手）', '組ごとの蓄積Tickの分布', '蓄積Tickの最大', '接触の一続き', '再接触した組', '再接触の回数', '蓄積の最大の分布');
  for (const r of withA) {
    const R = r.result.attention.relation;
    for (const [dir, d] of Object.entries(R.dirs)) {
      row(r.result.seed, dir, d.upd, f(d.gain, 1), d.pushed, d.pairs, bins(R.edges, d.pairTicksBins), d.pairTicksMax, d.episodes, d.pairsRecontact, d.recontacts, bins([1, 5, 10, 15, 20], d.maxVBins));
    }
  }
  L.push('', '- 接触の一続き＝連続したTickで蓄積した区間（1Tickでも途切れたら別の一続き）。再接触＝同じ本人→相手の組の次の一続き。蓄積の最大の分布は組ごとの最大値（山の民→海の民の伴侶成立は蓄積20）。組の数は本人→相手の向きごとに数える（山の民→海の民と海の民→山の民は別の組）。', '');
  head('シード', '再接触までの空き（Tick。<2/2〜5/6〜20/21〜100/101〜500/≥501）', '同じTickに蓄積した候補の数（本人の種族別。1人/2人/3人/4人以上の本人×Tick）', '開いたままの一続き（実行終了時）');
  for (const r of withA) {
    const R = r.result.attention.relation;
    row(r.result.seed, R.gapBins.join('/'), Object.entries(R.candDist).map(([k, v]) => `${k} ${v.join('/')}`).join('、'), R.open);
  }
  L.push('');
  head('シード', '再接触（方向別。「直前の注意」は再接触の1Tick前の本人の注意対象がその相手だったか）');
  for (const r of withA) row(r.result.seed, kv(pick(r.result.stage1.causal, 'rel:再接触:')));
  L.push('');

  L.push('### 接触の終わり（その Tick に観測できる状態で分けた理由）', '');
  L.push('- 順に見て最初に当てはまったもの：死 → 資格喪失（伴侶・冷却・元人間・体の余裕）→ 佇み終了・登り → 潮・帰還／生理・帰還（海の民）→ 生理・採食の往復 → 潮・越境が終わり故郷の周期へ → 範囲外へ移動したその他 → 不明。当てはまらないものは推測で断定せず「不明」。「注意が残った」は、一続きが終わった時点で本人の注意対象がその相手だった数。「その後再接触」は、その後に同じ相手へまた蓄積した数。', '');
  head('シード', '方向／終了理由', '一続きの数', '注意が残った', 'その後再接触');
  for (const r of withA) {
    for (const [k, v] of Object.entries(r.result.attention.relation.ends).sort(([a], [b]) => a.localeCompare(b))) row(r.result.seed, k, v.n, v.attended, v.recontacted);
  }
  L.push('');

  L.push('### 注意が実際に行動を変えたか（測定器の件数。Tick は本人ごと）', '');
  head('シード', '注意対象がいたTick（本人の種族：注意の種類：見えているか）', '滞留（山の民が佇む間）', '接近の相手の分類（本人の種族）', '注意が一般の最強引力の相手を変えたTick', '注意対象が見えているが引力が0で接近の候補にならなかったTick');
  for (const r of withA) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(pick(c, 'attn:注意対象がいたTick:')), kv(pick(c, 'attn:滞留:')), kv(pick(c, 'attn:接近の相手:')), kv(pick(c, 'attn:接近:注意が一般の最強引力の相手を変えたTick:')), c['attn:接近:注意対象が見えているが引力が0（接近の候補にならない）'] ?? 0);
  }
  L.push('');
  head('シード', '海の民の越境中の行き先（Tick。固定式＝関係記憶なし／見えている注意対象／最後に見た場所）', '行き先の基準になった蓄積の今の値', '帰還・生理で注意を抑えた（越境先：潮／生理の線）', '帰還・生理で注意を抑えた（W接近：理由別）', '見えていない相手の現在位置を行動に使った', '見えていない時：最後に見た場所と相手の実際の現在位置');
  for (const r of withA) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(pick(c, 'attn:越境先:')), kv(pick(c, 'attn:越境先の基準になった蓄積の今の値:')), kv(pick(c, 'attn:帰還・生理で注意を抑えた:越境先:')), kv(pick(c, 'attn:帰還・生理で注意を抑えた:接近:')), c['attn:見えていない相手の現在位置を行動に使った'] ?? 0, kv(pick(c, 'attn:見えていない時の確認:')));
  }
  L.push('', '- 注意対象がいたTickは、本人ごとに1Tick1回（注意対象の候補＝bondWith に相手がいる、または主を覚えた山の民）。海の民の越境先は、帰還中でなく越境中・残留中のTickだけ数える（帰還中は「帰還・生理で注意を抑えた」へ）。W接近の「抑えた」は、注意対象が接近の候補だったのに既存の抑え（帰還中・採食の往復中・伴侶あり・生理の線以下）で動かなかった Tick。', '');

  L.push('### 構造確認（強制した状態。実走の事例ではない）', '');
  try {
    const out = execSync('npx tsx scripts/emergence/attentionStructureCheck.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    L.push('```', out.trim(), '```', '');
  } catch (e) {
    L.push(`- 構造確認の実行に失敗：${String(e.stderr ?? e).slice(-1500)}`, '');
  }
  L.push('- 構造確認 scripts/emergence/attentionStructureCheck.ts は、シード1000 の Tick5 の個体を借り、位置・W・関係の記録を強制して直接呼ぶ。実走の事例ではない。実走で通った経路は上の表の件数（0 の欄は実走で通っていない＝未検証）。', '');
}
