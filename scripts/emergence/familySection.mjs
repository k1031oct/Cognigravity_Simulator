/**
 * 家族の因果（出生位置・出生時の食料・出産後の関係と周期・懐胎の距離）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family（FamilyMeter。測定のみ・判断には戻さない）と、既存の result.stage1.causal の ign:／hum: の生の件数。
 * 評価・合否・完了判定は書かない。
 */

const AT_BASE = 0.02;
const M_PER_UNIT = 6100; // 1.0 = 約6.1km（AT_BASE 0.02 ≒ 122 m）

export function sectionFamily(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  const q = (xs, p) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] : null);
  const dist = (xs, d = 3) => (xs.length ? `${xs.length}件 最小/10%/中央/90%/最大 = ${f(Math.min(...xs), d)}/${f(q(xs, 0.1), d)}/${f(q(xs, 0.5), d)}/${f(q(xs, 0.9), d)}/${f(Math.max(...xs), d)}` : '0件');
  const pick = (o, pre) => Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).sort(([a], [b]) => a.localeCompare(b));
  const kv = (o, pre, d = 0) => pick(o, pre).map(([k, v]) => `${k.slice(pre.length)} ${f(v, d)}`).join('、') || '0';
  const sp = (s) => (s === 'abyssal' ? '海の民' : s === 'highlander' ? '山の民' : '人間');
  const tally = (xs) => Object.entries(xs.reduce((r, k) => ((r[k] = (r[k] ?? 0) + 1), r), {})).map(([k, v]) => `${k} ${v}`).join('、') || '0';

  L.push('## 家族の因果：出生位置・出生時の食料・出産後の関係と周期（今回の追加修正）', '');
  L.push('- 測定のみ：FamilyMeter（state.familyMeter。判断・移動・出生へ戻していない）。「異種の出産」＝混血（mother＝女の側）、「人間同士」＝pure。距離は世界座標（1.0＝約6.1km）と m（×6100）の両方で示す。', '');

  L.push('### 出生の位置（出産した Tick の母の実際の位置）', '');
  head('シード', '出生（混血/人間同士）', '母の種族（山の民/海の民/人間）', '母と子の距離：最大（0であるべき定義）', '子が母と同じ位置でなかった件数', '父と母の距離の分布（m）', '母の y の分布', '母が拠点を持っていた', '母と拠点の距離の分布（m）', '拠点で生まれた（母と拠点の距離≦AT_BASE）', '拠点の外で生まれた', '拠点なしで生まれた');
  for (const r of withF) {
    const bs = r.result.family.births;
    const hy = bs.filter((b) => b.kind === 'hybrid').length;
    const pu = bs.filter((b) => b.kind === 'pure').length;
    const withBase = bs.filter((b) => b.hasBase);
    row(r.result.seed, `${hy}/${pu}`, tally(bs.map((b) => sp(b.motherSpecies))), bs.length ? f(Math.max(...bs.map((b) => b.dMotherChild)), 6) : '—', bs.filter((b) => b.dMotherChild > 1e-9).length, dist(bs.map((b) => b.dFatherMother * M_PER_UNIT), 0), dist(bs.map((b) => b.motherY), 3), withBase.length, dist(withBase.map((b) => b.dMotherBase * M_PER_UNIT), 0), bs.filter((b) => b.atBase).length, withBase.filter((b) => !b.atBase).length, bs.filter((b) => !b.hasBase).length);
  }
  L.push('', `- 「拠点で生まれた」の定義：出産 Tick の母の実際の位置と、その組の拠点（Family.baseOf）の距離が既存の AT_BASE（${AT_BASE}＝約${f(AT_BASE * M_PER_UNIT, 0)}m）以内。新しい半径は置いていない。子の住まいの記録（home＝拠点。moveIn）は物理座標とは別に残る。`, '- 出産時に母が拠点の外にいても、その Tick に母も子も動かしていない。出産後の動きは既存の帰る・採食・家族・仕事の挙動のまま（下の「出産後」）。', '');

  L.push('### 出生の拠点との位置：出生ごとの内訳（母と拠点の距離 m・父と母の距離 m）', '');
  head('シード', '出生Tick', '種別', '母', '母と拠点の距離（m）', '拠点で生まれたか', '父と母の距離（m）', '母の y');
  for (const r of withF) for (const b of r.result.family.births.slice(0, 80)) row(r.result.seed, b.tick, b.kind === 'hybrid' ? '混血' : '人間同士', sp(b.motherSpecies), b.dMotherBase === null ? '拠点なし' : f(b.dMotherBase * M_PER_UNIT, 0), b.hasBase ? (b.atBase ? 'はい' : 'いいえ') : '—', f(b.dFatherMother * M_PER_UNIT, 0), f(b.motherY, 3));
  L.push('');

  L.push('### 出生時の食料（出生処理の前後）', '');
  head('シード', '出生の件数', '出生処理の前後で両親の蓄えが増えた件数（混血は0であるべき定義）', '両親の蓄えの変化の分布（出生後−出生前。人間同士は難産・子への分与で動く）', '新生児の最初の満腹値の分布：混血', '新生児の最初の満腹値の分布：人間同士', '母の満腹値の変化（出生後−出生前）の分布');
  for (const r of withF) {
    const bs = r.result.family.births;
    const hy = bs.filter((b) => b.kind === 'hybrid');
    const pu = bs.filter((b) => b.kind === 'pure');
    row(r.result.seed, bs.length, `混血 ${hy.filter((b) => b.foodAfter > b.foodBefore + 1e-9).length}／人間同士 ${pu.filter((b) => b.foodAfter > b.foodBefore + 1e-9).length}`, `混血 ${dist(hy.map((b) => b.foodAfter - b.foodBefore), 4)}／人間同士 ${dist(pu.map((b) => b.foodAfter - b.foodBefore), 4)}`, dist(hy.map((b) => b.childSatiety), 1), dist(pu.map((b) => b.childSatiety), 1), dist(bs.map((b) => b.motherSatAfter - b.motherSatBefore), 1));
  }
  L.push('', '- コードの事実：新生児の初期満腹値は WorldAgent の既定（satiety=70）。人間同士の出産は母の満腹値から NEWBORN_SATIETY（40）を上限に分け与え（難産は半分）、子の満腹値をその量にする（母の満腹値も同量減る）。混血の出産は子の満腹値を上書きしない（既定の70のまま。母の満腹値も動かない）。出生で larder に足す処理は削除した（以前は混血の出産で母の larder に greens 2.2 を足していた）。', '');

  L.push('### 子が実際に食べた経路（出生から300Tickまで追跡。満腹値が増えたTickと蓄えの変化の同じTickの共起。因果の断定はしない）', '');
  head('シード', '追跡した子のTick（延べ）', '満腹値が増えたTick', '自分の蓄えが減った（自分で食べた）', '同じTickに親の蓄えが減った（親が食べさせた／買った可能性）', '蓄えの減りが見えない（海・山の民の自然の糧・難産以外の経路・不明）');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['child:追跡したTick'] ?? 0, c['child:満腹値が増えたTick'] ?? 0, c['child:満腹値が増えたTick:自分の蓄えが減った（自分で食べた）'] ?? 0, c['child:満腹値が増えたTick:同じTickに親の蓄えが減った（親が食べさせた／買った可能性。共起）'] ?? 0, c['child:満腹値が増えたTick:蓄えの減りが見えない（海・山の民の自然の糧・難産以外の経路・不明）'] ?? 0);
  }
  L.push('', '- 経路の件数が0・追跡Tickが0のものは「未検証」（この実行では通らなかった）。親が買う・子が食べる経路そのものは既存のまま（Trade／Family の存在条件は変えていない）。', '');

  L.push('### 出産後の伴侶関係と周期（出産した組ごとの追跡）', '');
  head('シード', '出産した組', '種別（混血/人間同士）', '組の出産数（分布）', '出産後に関係が続いたTick（延べ）', 'うち cycleState=stranded を含んだTick', '終わりの理由', '同じ組の次の懐胎（件）', '出産から次の懐胎までのTick', '冷却で新しい懐胎が延びたTick（延べ）', '実行終了時も続いていた組');
  for (const r of withF) {
    const ps = r.result.family.pairs;
    const gaps = ps.flatMap((p) => p.gaps);
    row(r.result.seed, ps.length, `${ps.filter((p) => p.kind === 'hybrid').length}/${ps.filter((p) => p.kind === 'pure').length}`, dist(ps.map((p) => p.births), 0), ps.reduce((t, p) => t + p.keptTicks, 0), ps.reduce((t, p) => t + p.strandedTicks, 0), tally(ps.filter((p) => p.endTick >= 0).map((p) => p.endReason.replace(/\d+ が亡くなった/, 'N が亡くなった'))), ps.reduce((t, p) => t + p.conceptionsAfter, 0), dist(gaps, 0), ps.reduce((t, p) => t + p.cooldownDeferred, 0), ps.filter((p) => p.endTick < 0).length);
  }
  L.push('');
  head('シード', '出生した Tick の組の状態：伴侶のまま/伴侶でなくなった', '母の cycleState（出産前→出産後）の件数', '父の cycleState（出産前→出産後）の件数', 'cycleState が出産で変わった件数');
  for (const r of withF) {
    const bs = r.result.family.births;
    row(r.result.seed, `${bs.filter((b) => b.partnersKept).length}/${bs.filter((b) => !b.partnersKept).length}`, tally(bs.map((b) => `${b.motherCycleBefore}→${b.motherCycleAfter}`)), tally(bs.map((b) => `${b.fatherCycleBefore}→${b.fatherCycleAfter}`)), bs.filter((b) => b.motherCycleBefore !== b.motherCycleAfter || b.fatherCycleBefore !== b.fatherCycleAfter).length);
  }
  L.push('', '- 出産の台本としての伴侶関係の解消・cycleState=stranded・を削除した。残る終わりは既存の死・乖離・帰還の失敗などの結果（上の「終わりの理由」に出たものだけ）。冷却（cooldown）の値（異種70・人間 HUMAN_BIRTH_COOLDOWN）は変えていない。', '');

  L.push('### 冷却（cooldown）の意味の接続：母の出産後の冷却が終わるまで、新しい懐胎は始まらない', '');
  head('シード', '冷却で新しい懐胎が始まらなかった延べTick', 'うち組の出産に紐づく追跡あり/なし');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['cooldown:母の出産後の冷却で新しい懐胎が始まらなかった延べTick'] ?? 0, `${r.result.family.pairs.reduce((t, p) => t + p.cooldownDeferred, 0)}/${c['cooldown:延びたが出産を追跡していない組（冷却が組の出産以外から来た）'] ?? 0}`);
  }
  L.push('', '- 母のみを条件にした理由（コードの事実）：cooldown の既存の消費者（AgentInteraction の新しい絆の形成・AttentionMeter・AgentBehavior の意識時の「結ばれうる」判定）は、伴侶のいない個体どうしの新しい絆の成立にだけ両者の cooldown=0 を要求している。懐胎は胎を担う母の身体の過程であり、既に伴侶の組では父の cooldown を見る既存の読み手がない。始まっている懐胎（gestationTimer>0）は止めない。新しい出産間隔・子の数の上限・家族の人数の上限は置いていない。', '');

  L.push('### 懐胎が成立した距離（実際に成立した懐胎の、成立時の母と父の距離）', '');
  head('シード', '懐胎（混血/人間同士）', '成立時の母と父の距離（m）の分布', '成立時の母と拠点の距離（m）の分布');
  for (const r of withF) {
    const cs = r.result.family.conceptions;
    const wb = cs.filter((c) => c.dMotherBase !== null);
    row(r.result.seed, `${cs.filter((c) => c.kind === 'hybrid').length}/${cs.filter((c) => c.kind === 'pure').length}`, dist(cs.map((c) => c.dist * M_PER_UNIT), 0), dist(wb.map((c) => c.dMotherBase * M_PER_UNIT), 0));
  }
  L.push('', '- 懐胎の近接条件（dist < 0.085）は変えていない。分布は実行の観測のみ。', '');

  L.push('### 漏斗：拠点 → 懐胎 → 母の位置での出生 → 関係の継続と自然な終わり → 次の子', '');
  head('シード', '伴侶成立（異種・延べTick）', '拠点不足で懐胎が延びた（異種/人間・延べTick）', '拠点が整った（異種/人間）', '懐胎', '出生（混血/人間同士）', '拠点で生まれた/拠点の外で生まれた', '出産後に続いた組/終わった組', '同じ組の次の懐胎', '人間数（終了時）', '人間の最多：この時代（state.maxHumanPop）', '人間の最多：実行全体（測定側）', '山の民/海の民（終了時）', '時代の終わり（cycleEndings）');
  for (const r of withF) {
    const k = r.result.stage1?.causal ?? {};
    const fm = r.result.family;
    const bs = fm.births;
    row(r.result.seed, k['ign:意識直後:伴侶成立:延べTick'] ?? 0, `${k['ign:意識直後:拠点不足で懐胎が延びた'] ?? 0}/${k['hum:拠点不足で懐胎が延びた'] ?? 0}`, `${k['ign:意識直後:拠点が整った'] ?? 0}/${k['hum:拠点が整った'] ?? 0}`, fm.conceptions.length, `${bs.filter((b) => b.kind === 'hybrid').length}/${bs.filter((b) => b.kind === 'pure').length}`, `${bs.filter((b) => b.atBase).length}/${bs.filter((b) => b.hasBase && !b.atBase).length}`, `${fm.pairs.filter((p) => p.endTick < 0).length}/${fm.pairs.filter((p) => p.endTick >= 0).length}`, fm.pairs.reduce((t, p) => t + p.conceptionsAfter, 0), r.result.pop.human, fm.humanPeakEra, `${fm.humanPeakRun}（Tick ${fm.humanPeakTick}）`, `${r.result.pop.highlander}/${r.result.pop.abyssal}`, r.result.endings);
  }
  L.push('', '- 人間の最多は2つ示す：state.maxHumanPop は時代の開始で1に戻る（EraObserver・FateAndMortalityProcessor・phaseDefinitionsPhase4To6・LegendChronicle が読むので意味は変えていない）。実行全体の最多は測定側（familyMeter.humanPeak）が毎 Tick 数えた値。', '');

  head('シード', '人間の死因（実行全体）');
  for (const r of withF) row(r.result.seed, kv(r.result.stage1?.fix?.humanDeathCauses, '', 0));
  L.push('');

  L.push('### 既存の直接座標の歩み（Family.processFamilies：触っていない。未接続として残る不自然さの件数）', '');
  head('シード', '幼い子が拠点へ直接座標で寄せられたTick', '距離（m・延べ）', '夜に親が拠点へ直接座標で寄せられたTick', '距離（m・延べ）');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['移動:幼い子が拠点へ直接座標で寄せられたTick'] ?? 0, f((c['移動:幼い子が拠点へ直接座標で寄せられた距離（m）'] ?? 0), 0), c['移動:夜に親が拠点へ直接座標で寄せられたTick'] ?? 0, f((c['移動:夜に親が拠点へ直接座標で寄せられた距離（m）'] ?? 0), 0));
  }
  L.push('', '- これは既存の processFamilies の位置を直接書き換える歩み（子の「拠点へ寄る」、夜の親の「拠点へ戻る」）で、今回は書き直していない（移動系の再設計は範囲外）。件数は残っている不自然さの量の測定。', '');

  L.push('### 未接続のまま残したもの（コードの事実）', '');
  L.push('- 台帳の継承、familyNeed／childHungry、gestationRate、buyFood／receiveCharity の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチ量、生態系のパッチ x 位置、あふれの行き先、固定の仕事場（漁師 workY=0.64）、第2・第3段階の経路。', '- 出生で動かさない：母の位置・子の位置・父の位置。出生の位置から母が帰るのは既存の帰還・採食・家族の挙動に任せ、瞬間移動は置いていない。', '- 乱数の流れ：出生位置の rng.range(-0.02,0.02) を2回取り除いたので、出生が起きた後の世界の乱数の流れが基準（26ab29e）と変わる。', '- WorldAgent の生成は座標を 0.05〜0.95 に丸めるため、子は生成の後に母の x,y を直接代入している（住まい homeX/homeY は生成時のまま）。', '');
}
