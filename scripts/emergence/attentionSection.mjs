/**
 * 関係記憶と注意・意識成立までの接触（第1段階の追加修正）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.attention（AttentionMeter・AwakeningMeter）と result.stage1.causal の attn:／rel:／awk: の生の件数。
 * 評価・合否・完了判定は書かない。
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

export function sectionAttention(rs, { L, f, row, head, baseDir }) {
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
  head('シード', '意識が満ちたTickに結節と海の民の両方へ触れていた（記憶対象の内訳）', '同時接触の時の距離差（結節−海の民の絶対値 m）', '最寄りの結節までの距離 m', '最寄りの海の民までの距離 m', '距離差（結節−海の民 m。負は結節が近い／絶対値）', '対象結節の由来（場所を覚えた人の）', '対象結節に吐き手がいた時：吐き手の生死', '生きている吐き手との距離 m', '最も長く触れた相手と記憶対象');
  for (const r of withA) {
    const a = r.result.attention.awakening;
    row(r.result.seed, `${a.simultaneous}（${kv(a.simultaneousKinds)}）`, dist(a.simDiffM), dist(a.dNodeM), dist(a.dAbM), `${dist(a.diffSignedM)}／${dist(a.diffAbsM)}`, kv(a.origins), kv(a.shedders), dist(a.shedderDistM), kv(a.longest));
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
  head('シード', '海の民の越境中の行き先（Tick。関係記憶なし＝固定式（基準）・本人の今いる所から帯へ（2026-12-20 その12 以降）／見えている注意対象／最後に見た場所）', '行き先の基準になった蓄積の今の値', '帰還・生理で注意を抑えた（越境先：潮／生理の線）', '帰還・生理で注意を抑えた（W接近：理由別）', '見えていない相手の現在位置を行動に使った', '見えていない時：最後に見た場所と相手の実際の現在位置');
  for (const r of withA) {
    const c = r.result.stage1.causal;
    row(r.result.seed, kv(pick(c, 'attn:越境先:')), kv(pick(c, 'attn:越境先の基準になった蓄積の今の値:')), kv(pick(c, 'attn:帰還・生理で注意を抑えた:越境先:')), kv(pick(c, 'attn:帰還・生理で注意を抑えた:接近:')), c['attn:見えていない相手の現在位置を行動に使った'] ?? 0, kv(pick(c, 'attn:見えていない時の確認:')));
  }
  L.push('', '- 注意対象がいたTickは、本人ごとに1Tick1回（注意対象の候補＝bondWith に相手がいる、または主を覚えた山の民）。海の民の越境先は、帰還中でなく越境中・残留中のTickだけ数える（帰還中は「帰還・生理で注意を抑えた」へ）。W接近の「抑えた」は、注意対象が接近の候補だったのに既存の抑え（帰還中・採食の往復中・伴侶あり・生理の線以下）で動かなかった Tick。', '');

  if (baseDir && existsSync(`${baseDir}/scripts/emergence/runOne.ts`)) {
    // 基準コードの runOne.ts を同じ環境・同じシード・同じ Tick で走らせ、同じ測定器の件数を並べる（基準に無い欄は n/a）
    L.push('### 基準との比較（同じ環境・シード1000・3000 Tick・三機構すべて有効。基準は基準コードの runOne.ts で測った生の件数）', '');
    let b = null;
    try {
      const out = execSync('npx tsx scripts/emergence/runOne.ts 1000 3000 all', { cwd: baseDir, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
      b = JSON.parse(out.slice(out.indexOf('@@RESULT@@') + 10));
    } catch (e) {
      L.push(`- 基準の実行に失敗：${String(e).slice(0, 300)}`, '');
    }
    const n = withA[0].result;
    if (b) {
      head('項目', '基準', '今回');
      const bc = b.stage1.causal;
      const nc = n.stage1.causal;
      const keys = ['ign:人型になった', 'ign:意識を得た', 'ign:意識を得た時:主（海の民）を覚えた', 'ign:意識を得た時:場所（潮珀の結節）を覚えた', 'ign:意識:伴侶なく佇み終えた', 'ign:意識:伴侶なく登り終えた', 'ign:意識直後:距離内:延べTick', 'ign:意識直後:覚えた主:延べTick', 'ign:意識直後:覚えた場所で触れた海の民:延べTick', 'ign:意識直後:蓄積:延べTick', 'ign:意識直後:伴侶成立:延べTick', 'ign:意識直後:伴侶の組:延べTick', 'ign:意識直後:懐胎:延べTick', 'ign:混血出生', 'amber:吐き出し:海の民', 'amber:深海結晶から浮かんだ', 'mate:蓄積の押し出し', 'exc:越境に出た', 'home:帰ろうとした:潮が引いた'];
      for (const k of keys) row(k, bc[k] ?? 0, nc[k] ?? 0);
      for (const k of [...new Set([...Object.keys(bc), ...Object.keys(nc)])].filter((x) => x.startsWith('wbias:')).sort()) row(k, bc[k] ?? 0, nc[k] ?? 0);
      const sp = (x, k) => x.stage1.funnel?.stagePairs?.[k] ?? 0;
      for (const k of ['ign:意識直後:距離内', 'ign:意識直後:蓄積', 'ign:意識直後:伴侶成立', 'ign:意識直後:伴侶の組']) row(`${k}（異なる組）`, sp(b, k), sp(n, k));
      const ct = (x) => x.stage1.funnel?.contacts?.['意識直後の異種'];
      row('意識直後の異種の影響圏内の接触（延べTick/異なる組/組ごとの延べの最大/連続の最大）', ct(b) ? `${ct(b).ticks}/${ct(b).pairs}/${ct(b).maxTotal}/${ct(b).maxRun}` : 'n/a', ct(n) ? `${ct(n).ticks}/${ct(n).pairs}/${ct(n).maxTotal}/${ct(n).maxRun}` : 'n/a');
      row('異種の蓄積の最大の分布（<1/1〜5/5〜10/10〜15/15〜20/≥20）', b.stage1.funnel.bondCross.join('/'), n.stage1.funnel.bondCross.join('/'));
      row('結ばれた組', b.stage1.bonded.pairs, n.stage1.bonded.pairs);
      row('人口 人間/山/海', `${b.pop.human}/${b.pop.highlander}/${b.pop.abyssal}`, `${n.pop.human}/${n.pop.highlander}/${n.pop.abyssal}`);
      L.push('', '- 基準は 2720fec で、関係記憶の最後に見た場所・注意・越境先の置き換えが無い。今回との差は、この変更（と、その後の世界の歩みの違い）から来る。差の良し悪しはここでは評価しない。', '');
    }
  }

  L.push('### 構造確認（強制した状態。実走の事例ではない）', '');
  try {
    const out = execSync('npx tsx scripts/emergence/attentionStructureCheck.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    L.push('```', out.trim(), '```', '');
  } catch (e) {
    L.push(`- 構造確認の実行に失敗：${String(e.stderr ?? e).slice(-1500)}`, '');
  }
  L.push('- 構造確認 scripts/emergence/attentionStructureCheck.ts は、シード1000 の Tick5 の個体を借り、位置・W・関係の記録を強制して直接呼ぶ。実走の事例ではない。実走で通った経路は上の表の件数（0 の欄は実走で通っていない＝未検証）。', '');

  L.push('### 未接続・未検証（今回の追加修正）', '');
  const none = withA.every((r) => r.result.pop.human === 0);
  L.push(
    `- 経路を通らなかった：${none ? '人間（このシード・この Tick では人間が0人）の注意・W接近は実走で通っていない。構造確認でも人間は使っていない（海の民を借りて同じ接近の経路を確認）。人間の蓄積（HUMAN_BOND_THRESHOLD）への注意の効きは未検証' : '（人間がいるので、人間の件数は上の表を参照）'}。`,
    '- 注意は bondWith に残っている間だけ続く。蓄積は約1000 Tickで1/eに薄れるだけで0にはならず、押し出されるまで記録は残るので、越境先の基準になった蓄積の今の値が小さい場合も数える（上の「行き先の基準になった蓄積の今の値」）。相手のいる所に着いて相手がいなくても、記録は捨てない（新しい閾値・台本の段階を置かないため。選択肢：着いて見えなければ記録を弱める等は、ユーザー判断）。',
    '- 見えていない相手の死は本人に分からないので、亡くなった相手の最後に見た場所へも向かう（全知で死を知らない）。実走の件数は上の「見えていない時：…相手が世界にいない」。',
    '- 山の民の越境・残留先、務め・仕事・故郷・反抗者の行き先、人間の行き先は注意に使っていない（指示どおり）。W接近は引力が0以下の相手を候補にしない既存のままなので、注意対象が見えていても引力が0なら接近は動かない（上の件数）。',
    '- 注意対象が接近の候補になるのは、既存の影響圏（約120m×√scaleFactor）の内で見える距離の内にいる時だけ。影響圏の外 150m までは、山の民の佇む行き先（場所を覚えた者）と海の民の越境先でだけ見える相手へ向く。',
    '- 今回入れていない（未接続）：成立後の拠点候補への移動、拠点候補や建てる者の決め方、懐胎時の近接距離の換算、moveIn、子の出生位置。取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、生態系パッチのx位置、上限で切れた分の行き先、第2段階・第3段階の経路。',
    '- 意識の主の決め方（意識が満ちたティックに最も近い結節か海の民）は変えていない。原型が海の民を覚えるか、不在の吐き手を主にするか、同時接触で人を優先するか、最も長く触れた相手を主にするかは、上の測定を見たユーザー判断（今回どれも実装していない）。',
    '- 接触の一続きは1Tickの途切れでも別とする（再接触の空きの分布は上の表。1〜5 Tick の空きは範囲の境目の出入りを含む）。終了理由は終了のTickに観測できる状態の順の判定で、複数当てはまっても最初の一つだけに数える。',
    '',
  );
}
