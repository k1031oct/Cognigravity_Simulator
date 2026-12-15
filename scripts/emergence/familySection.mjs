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

  L.push('### 家族処理（Family.processFamilies）が座標を動かしたか', '');
  head('シード', '家族処理の呼び出し（Tick）', '処理の前後で座標が変わった個体（延べ。0であるべき定義）', '子への直接座標ステップ（Tick・m）', '親への直接座標ステップ（Tick・m）');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['移動:家族処理の呼び出し'] ?? 0, c['移動:家族処理（processFamilies）の前後で座標が変わった個体（延べ）'] ?? 0, '0・0（コードから削除。processFamilies に座標への代入なし）', '0・0（同上）');
  }
  L.push('', '- 以前（bfe3699）は子の直接ステップが 370 Tick・延べ 8,334m、夜の親の直接ステップが 330 Tick・延べ 16,104m だった（同じシード・同じ Tick 数。世界の歩みが違うので数の比較は因果の分離ではない）。', '');

  const sps = ['highlander', 'abyssal', 'human'];
  const sv = (c, k) => sps.map((x) => c[`${k}:${x}`] ?? 0).join('/');
  L.push('### 夜の親の帰還（家族の拠点が通常の目標に選ばれる。種族別：山の民/海の民/人間）', '');
  head('シード', '対象になった親の実人数', '対象の親の延べTick（夜・独り立ち前の子と同じ拠点）', '子が複数いる親のTick', '閉じ込めで見送り', '既に拠点（AT_BASE 以内）にいたTick', 'care 不成立のTick', 'care 成立のTick', 'care は成立したが身体・往復が先だったTick', '家族の拠点が目標に選ばれたTick', '往路の始まり');
  for (const r of withF) {
    const c = r.result.family.counts;
    const pp = r.result.family.returnPeople ?? {};
    row(r.result.seed, sps.map((x) => pp[x] ?? 0).join('/'), sv(c, '夜帰還:対象の親のTick'), sv(c, '夜帰還:子が複数いる親のTick'), sv(c, '夜帰還:抑えられたTick:閉じ込められている'), sv(c, '夜帰還:既に拠点（AT_BASE 以内）にいたTick'), sv(c, '夜帰還:careが不成立のTick'), sv(c, '夜帰還:careが成立したTick'), sv(c, '夜帰還:careは成立したが身体・往復が先のTick'), sv(c, '夜帰還:家族の拠点が目標に選ばれたTick'), sv(c, '夜帰還:往路の始まり'));
  }
  L.push('');
  head('シード', 'care は成立したが先に譲った理由（件数：種族）');
  for (const r of withF) row(r.result.seed, kv(r.result.family.counts, '夜帰還:先に譲った理由:') );
  L.push('');
  head('シード', '通常移動で実際に近づいた距離（m・正味）', '近づいたTick', '近づけなかった（同じか遠ざかった）Tick', '遠ざかった距離（m）', 'AT_BASE 以内へ着いた往路', '着かずに終わった往路', '往路の終わりの内訳');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, sps.map((x) => f(c[`夜帰還:通常移動で実際に近づいた距離（m・正味）:${x}`] ?? 0, 1)).join('/'), sv(c, '夜帰還:通常移動で近づいたTick'), sv(c, '夜帰還:通常移動で近づけなかった（同じか遠ざかった）Tick'), sps.map((x) => f(c[`夜帰還:通常移動で遠ざかった距離（m）:${x}`] ?? 0, 1)).join('/'), sv(c, '夜帰還:AT_BASE 以内へ着いた往路'), sv(c, '夜帰還:着かずに終わった往路'), kv(c, '夜帰還:往路の終わり:'));
  }
  L.push('', '- 往路＝家族の拠点が連続したTickで目標に選ばれた一続き。「着いた」は通常移動の後の実際の距離が AT_BASE 以内になったTick（目標に選ばれただけでは数えない）。「近づいた距離」は同じTickの判断時の距離と移動後の距離の差。', '');
  head('シード', '1 Tick に目標が複数回上書きされた回数（0であるべき定義）', '複数の子で care が成立したTick（目標は1つ）', '拠点の異なる子がいる親のTick', '見えていない子の現在位置を目標に使った件数');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['夜帰還:1Tickに目標が複数回上書きされた回数'] ?? 0, sv(c, '夜帰還:複数の子でcareが成立したTick（目標は1つ）'), sv(c, '夜帰還:拠点の異なる子がいる親のTick'), '0（目標は親本人の住まい＝拠点の座標。子の位置は読まない：コードの事実）');
  }
  L.push('');
  head('シード', '往路', '種族', '始まりTick', '選ばれたTick数', '最初の距離（m）', '終わりの距離（m）', '終わり');
  for (const r of withF) for (const t of (r.result.family.tripEnds ?? []).slice(0, 60)) row(r.result.seed, `#${t.id}`, sp(t.species), t.start, t.ticks, f(t.d0, 0), f(t.dEnd, 0), t.why);
  L.push('', `- 実行終了時に開いたままの往路 ${withF.map((r) => r.result.family.openTrips ?? 0).join('/')}。`, '');

  L.push('### 幼い子（独り立ち前・拠点あり）の職と既存の通常行動：年齢由来で働けない子（寿命の8%まで）／働ける力ありの子', '');
  const G = ['年齢由来で働けない子', '働ける力ありの子'];
  head('シード', '延べTick（働けない/働ける力あり）', '職を持ったTick（0であるべき定義）', '職由来の務め（建築）を持ったTick（0）', '仕事の一巡りを持ったTick（0）', '職由来の目標のTick（intent に「として働く」等。0）', '仕事を実際に進めたTick（workedTicks が増えた。0）', '務めを持つTick（全体）');
  for (const r of withF) {
    const c = r.result.family.counts;
    const two = (k) => G.map((g) => c[`${g}:${k}`] ?? 0).join('/');
    row(r.result.seed, G.map((g) => c[`${g}:延べTick`] ?? 0).join('/'), two('職を持つTick'), two('職由来の務め（建築）を持つTick'), two('仕事の一巡りを持つTick'), two('職由来の目標のTick'), two('仕事を実際に進めたTick'), c['幼い子（独り立ち前）:務めを持つTick'] ?? 0);
  }
  L.push('');
  head('シード', '働けない子を職選択の対象から身体（年齢）で外したTick', '外した職由来状態（職/建築の務め/一巡り）', '独り立ち前の子が既存の経路で職に就いた件数');
  for (const r of withF) {
    const c = r.result.family.counts;
    row(r.result.seed, c['子の職:働けない子を職選択の対象から身体（年齢）で外したTick'] ?? 0, `${c['子の職:外した職'] ?? 0}/${c['子の職:外した職由来の務め（建築）'] ?? 0}/${c['子の職:閉じた仕事の一巡り'] ?? 0}`, c['子の職:独り立ち前の子が既存の経路で職に就いた'] ?? 0);
  }
  L.push('');
  head('シード', '職に就いた子', '就いたTick', '就いた時の年齢の割合', '就いた時の workCapacity', '職');
  for (const r of withF) for (const k of r.result.family.kidJobs ?? []) row(r.result.seed, `#${k.id}`, k.tick, f(k.ageRatio, 4), f(k.workCapacity, 3), k.job);
  L.push('', '- 就いた経路は既存の JobAssignment.reviewJobs の見直し（無職はすぐ就く。見える範囲・覚えている需要の合図と本人の W から）で、年齢の線・職選択の値は変えていない。誕生日で職を配る処理も全体需要・全知の職場選択も足していない。', '');
  head('シード', '拠点からの距離の延べTick（AT_BASE 以内／〜CHILD_STRAY／〜1km／〜2km／2km超）：働けない子', '同：働ける力ありの子', '親が150m（既存の見える範囲）以内にいたTick（働けない/働ける力あり）');
  for (const r of withF) {
    const c = r.result.family.counts;
    const dd = (g) => ['AT_BASE以内', 'AT_BASE超〜CHILD_STRAY以内', 'CHILD_STRAY超〜1km', '1〜2km', '2km超'].map((b) => c[`${g}の拠点からの距離:${b}（延べTick）`] ?? 0).join('/');
    row(r.result.seed, dd(G[0]), dd(G[1]), G.map((g) => `${c[`${g}:親が150m以内にいたTick`] ?? 0}(60m:${c[`${g}:親が60m以内にいたTick`] ?? 0})`).join('/'));
  }
  L.push('');
  for (const g of G) {
    head('シード', `通常行動で選ばれた目標の種類：${g}（本人の intent の文言。延べTick）`);
    for (const r of withF) row(r.result.seed, pick(r.result.family.counts, `${g}の目標:`).sort(([, x], [, y]) => y - x).slice(0, 14).map(([k, v]) => `${k.slice(g.length + 4)} ${v}`).join('、') || '0');
    L.push('');
  }
  L.push('### 年齢由来で働けない子の留まり（大人の通常周期の受け皿へ自力で向かわない）', '');
  head('シード', '置き換えた大人の周期の目標（昼の集まり場/夕べの集まり場/夜の自宅）', 'うち置き換えた目標が150mより遠かった', '置き換えた目標までの距離（m・計）', '留まる目標のTick：拠点/拠点の外', '拠点にいた/拠点の外にいたTick', '動いたTick', '実際に動いた距離（m・計）', '目標の種類ごとの実際の移動距離（m）');
  for (const r of withF) {
    const c = r.result.family.counts;
    const R = ['昼の集まり場', '夕べの集まり場', '夜の自宅'];
    const g = G[0];
    row(r.result.seed, R.map((x) => c[`子の留まり:大人の周期の目標を置き換えた:${x}`] ?? 0).join('/'), R.map((x) => c[`子の留まり:置き換えた目標が150mより遠かった:${x}`] ?? 0).join('/'), R.map((x) => f(c[`子の留まり:置き換えた目標までの距離（m・計）:${x}`] ?? 0, 0)).join('/'), `${c[`${g}:留まる目標のTick:拠点`] ?? 0}/${c[`${g}:留まる目標のTick:拠点の外`] ?? 0}`, `${c[`${g}:拠点にいたTick`] ?? 0}/${c[`${g}:拠点の外にいたTick`] ?? 0}`, c[`${g}:動いたTick`] ?? 0, f(c[`${g}:実際に動いた距離（m・計）`] ?? 0, 0), pick(c, `${g}の移動距離（m）:`).map(([k, v]) => `${k.slice(`${g}の移動距離（m）:`.length)} ${f(v, 0)}`).join('、') || '0');
  }
  L.push('', '- 留まる目標＝そのTickの本人の実際の位置（座標を固定・代入しない。目標が位置と同じなので「押す力」は止まる）。実際の移動は次の節で力・経路ごとに分けた。', '');

  const GY = G[0];
  const FORCES = ['慣性（前のTickまでの速度の持ち越し）', '目標へ押す力（避ける・救助の向きを含む）', '間合いの押し返し', 'Wの接近'];
  L.push('### 働けない子の座標の動き：力・経路ごと（留まる目標のTickは、目標が今の位置なので「押す力」は止まる）', '');
  head('シード', '区分', '延べTick', '実際に動いたTick', '実際に動いた距離（m・計・通常移動の中）', '力ごと：効いたTick／大きさ（m・計。逆向きの力は実際の移動より大きくなり得る）', '最も大きかった力（Tick）', '合成と実際の移動の差（未分離・m・計）', '歩みの向きが避ける・救助に置き換わったTick', 'Wの接近の相手（分類別）と平均距離（m）');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const grp of ['留まる目標', '留まる目標以外']) {
      const P = `子の力:${grp}:`;
      const nW = c[`${P}Wの接近:効いたTick`] ?? 0;
      row(r.result.seed, grp, c[`${P}延べTick`] ?? 0, c[`${P}実際に動いたTick`] ?? 0, f(c[`${P}実際に動いた距離（m・計）`] ?? 0, 0),
        FORCES.map((x) => `${x.split('（')[0]} ${c[`${P}${x}:効いたTick`] ?? 0}／${f(c[`${P}${x}:大きさ（m・計）`] ?? 0, 0)}`).join('、'),
        kv(c, `${P}最も大きかった力:`), f(c[`${P}合成と実際の移動の差（未分離・m・計）`] ?? 0, 1), kv(c, `${P}歩みの向きが置き換わったTick:`),
        `${kv(c, `${P}Wの接近の相手:`)}（平均 ${nW ? f((c[`${P}Wの接近の相手との距離（m・計）`] ?? 0) / nW, 0) : '—'}）`);
    }
  }
  L.push('');
  head('シード', '通常移動の外で座標を直接動かした経路（働けない子）', '通常移動の外で座標が動いたTick／距離（m・計）', '時間帯別の延べTick（昼/夕べ/夜）', 'humanAutonomy 別の延べTick');
  for (const r of withF) {
    const c = r.result.family.counts;
    const D = pick(c, '子の座標の直接移動:').map(([k, v]) => `${k.slice('子の座標の直接移動:'.length)} ${f(v, 0)}`).join('、') || '0';
    row(r.result.seed, D, `${c[`${GY}:通常移動の外で座標が動いたTick`] ?? 0}／${f(c[`${GY}:通常移動の外で座標が動いた距離（m・計）`] ?? 0, 0)}`, ['昼', '夕べ', '夜'].map((x) => c[`働けない子:時間帯:${x}`] ?? 0).join('/'), kv(c, '働けない子:humanAutonomy:'));
  }
  L.push('', '- 力の分け方：AgentInteraction.applyAgentInteractionsAndMovement の速度の組み立て（慣性＝前の速度、目標へ押す力、間合いの押し返し＋伴侶保持（子に伴侶はいない）、W の接近）を、子のTickだけ呼び出しの前後の差で分けた。風・霧・流体は座標を押さず、歩みの速さ（mul）を変えるだけ。慣性のもとになった力は分けていない（推測で割り振らない）。通常移動の外の直接移動は ThreatSystem（脅威から逃げる一歩 0.005）・BeastTalk（通訳のそばへ寄る）の呼び出しで数えた。', '');

  L.push('### 働けない子の身体・環境経路：置き換えた遠い行き先と実移動（経路ごと）', '');
  head('シード', '経路', '延べTick（置き換え件数）', '置き換えた行き先までの距離（m・計）', 'うち150mより遠かった', '実際に動いたTick／距離（m・計）', '拠点／拠点の外のTick');
  const ROUTES = ['昼の集まり場', '夕べの集まり場', '夜の自宅', '体力35未満:集まり場・酒場へ食事に', '体力35未満:自宅へ休息に', '塩化25以上:診療所へ', '塩化25以上:塩剥ぎ師のもと・自宅へ', '濁り85以上:神殿へ', '山寄り混血周期:山麓へ', '海寄り混血周期:水辺へ'];
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const x of ROUTES) {
      const n = c[`子の留まり:大人の周期の目標を置き換えた:${x}`] ?? 0;
      row(r.result.seed, x, n, n ? f(c[`子の留まり:置き換えた目標までの距離（m・計）:${x}`] ?? 0, 0) : '—', c[`子の留まり:置き換えた目標が150mより遠かった:${x}`] ?? 0, `${c[`働けない子の経路別:${x}:実際に動いたTick`] ?? 0}／${f(c[`働けない子の経路別:${x}:実際に動いた距離（m・計）`] ?? 0, 0)}`, `${c[`働けない子の経路別:${x}:拠点のTick`] ?? 0}/${c[`働けない子の経路別:${x}:拠点の外のTick`] ?? 0}`);
    }
  }
  L.push('');
  head('シード', '近くの人から治療を受けた件数（働けない子・既存の在場処理 Medicine。傷/塩化/霧化）', '働けない子の目標の延べ（intent 別）');
  for (const r of withF) {
    const sc = r.result.stage1?.causal ?? {};
    row(r.result.seed, kv(sc, 'med:働けない子が近くの人から治療を受けた:'), pick(r.result.family.counts, `${GY}の目標:`).map(([k, v]) => `${k.slice(GY.length + 4)} ${v}`).join('、') || '0');
  }
  L.push('', '- 実走で延べ 0 の経路は、その経路の置き換えが実走では起きていない（未検証。構造確認 childBodyStayStructureCheck だけで確認）。身体の状態（体力・塩化・濁り）の変化・その場に着いた時だけ起きる処理（食事・休息の回復・神殿・診療）・近くの人からの治療は残している。', '');

  L.push('### 夕べ・夜の効果（本人が実際にその場所にいる時だけ受ける。夜は自宅から HOME_REST_NEAR=0.05、夕べは席から AT_VENUE_M 60m）', '');
  const GRP = ['人間・独り立ちした大人', '人間・働ける力ありの独り立ち前の子', '人間・働けない子', '山の民', '海の民'];
  head('シード', '効果', '対象', '受けた／受けなかった', '場所までの距離（60m以内/〜150m/〜1km/1km超）', '受けた時の体力（35未満/35以上）');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const k of ['夜の体力回復', '夕べの濁り・W']) for (const g of GRP) {
      const P = `夕べ夜の効果:${k}:${g}:`;
      const got = c[`${P}本人がその場所にいて受けた`] ?? 0;
      const no = c[`${P}本人がその場所にいなかったので受けなかった`] ?? 0;
      if (got + no === 0) { row(r.result.seed, k, g, '0（実走では通っていない＝未検証）', '—', '—'); continue; }
      row(r.result.seed, k, g, `${got}/${no}`, ['60m以内', '〜150m', '〜1km', '1km超'].map((x) => c[`${P}場所までの距離:${x}`] ?? 0).join('/'), `${c[`${P}受けた時の体力35未満`] ?? 0}/${c[`${P}受けた時の体力35以上`] ?? 0}`);
    }
  }
  L.push('');
  head('シード', '対象', '行動（behaveHuman）に入ったTick：時間帯別（昼/夕べ/夜）× humanAutonomy 0.72未満/以上', '夕べ・夜の分岐の手前まで進んだTick：同');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const g of GRP) {
      const f2 = (w) => ['昼', '夕べ', '夜'].map((t) => `${t} ${c[`夕べ夜の効果:${w}:${g}:${t}:humanAutonomy 0.72未満`] ?? 0}/${c[`夕べ夜の効果:${w}:${g}:${t}:humanAutonomy 0.72以上`] ?? 0}`).join('、');
      row(r.result.seed, g, f2('入口'), f2('分岐の手前'));
    }
  }
  L.push('', '- 夕べ・夜の分岐は humanAutonomy が 0.72 以上の人だけが通る（それ未満は混血の環境周期か昼の既定の分岐）。上の表で 0.72 以上が 0 の対象は、実走では夕べ・夜の効果の経路に入っていない（未検証。構造確認 childBodyStayStructureCheck だけ）。「受けなかった」は、目標へ向かっていても実際にはその場所にいなかったTick。', '');

  L.push('### 脅威への反応（通常移動の外で座標を直接動かす一歩）：対象別', '');
  head('シード', '対象', '一歩', 'Tick', '歩幅の計（m）', '実際の変位の計／最大（m）', '変位の分布（歩幅以下/2倍まで/5倍まで/5倍超）', '歩幅を越えたTick／超過距離の計（m）', '逃走前の高さ（帯内0.3〜0.7／帯外）', '反応半径（0.08／0.14（噂・獣を避ける）／0.3）', '脅威までの距離（平均／最大 m）', '向き（離れた・縮まった／そうでない）');
  for (const r of withF) {
    const c = r.result.family.counts;
    for (const g of GRP.concat([])) for (const kd of ['逃げる一歩', '向かう一歩']) {
      const P = `脅威:${g}:${kd}:`;
      const n = c[`${P}Tick`] ?? 0;
      if (!n) continue;
      const open = kd === '逃げる一歩' ? '開いた' : '縮まった', shut = kd === '逃げる一歩' ? '開かなかった' : '縮まらなかった';
      row(r.result.seed, g, kd, n, f(c[`${P}歩幅の計（m）`] ?? 0, 0), `${f(c[`${P}実際の変位の計（m）`] ?? 0, 0)}／${f(c[`${P}実際の変位の最大（m）`] ?? 0, 1)}`, ['歩幅以下', '歩幅の2倍まで', '歩幅の5倍まで', '歩幅の5倍超'].map((x) => c[`${P}変位の分布:${x}`] ?? 0).join('/'), `${c[`${P}歩幅を越えたTick`] ?? 0}／${f(c[`${P}歩幅を越えた超過距離の計（m）`] ?? 0, 0)}`, `${c[`${P}逃走前の高さ:帯内（0.3〜0.7）`] ?? 0}／${c[`${P}逃走前の高さ:帯外`] ?? 0}`, kv(c, `${P}反応半径:`), `${f((c[`${P}脅威までの距離の計（m）`] ?? 0) / n, 0)}／${f(c[`${P}脅威までの距離の最大（m）`] ?? 0, 0)}`, `${c[`${P}脅威との距離が${open}Tick`] ?? 0}／${c[`${P}脅威との距離が${shut}Tick`] ?? 0}`);
    }
  }
  L.push('', '- 逃げる一歩：脅威（退いていない最も近いもの）への実際の距離が反応半径（0.08＝約488m、噂を聞いた人・獣を避けると決めた人は 0.14）の内に入った人が、その脅威から離れる向きへ既存の歩幅 0.005（約31m）だけ座標を直接動かす（通常移動の外）。反応は見える範囲（deedSee 150m）で決まらず、脅威までの実際の距離で決まる（既存。値は変えていない）。向かう一歩：傭兵・武具を持つ大人・飢えて狩る海の民・襲撃を決めた人が、半径 0.3 の内の脅威へ 0.006（海の民 0.01）の歩幅で近づく。帯の切り詰め（人間は y 0.3〜0.7、海・山の民は 0.02〜0.98）は逃げる一歩にだけあり、帯の外にいる人の座標を帯の中へ飛ばしていた（人間の大人・子）。今回は年齢・種族に関わらず切る範囲に今いる高さを含める（帯の端の値は従来のまま）。海・山の民は位置が 0.04〜0.96 に収まるため、この切り詰めで飛ぶことはコード上ない。向かう一歩に切り詰めはない。', '');

  L.push('### 子だった頃の関係記憶（本人の既存の記憶 contacts／bondWith だけを読む。親子・きょうだい／それ以外）', '');
  const ks = (r) => r.result.family.kidRel ?? [];
  const tallyBy = (xs, fn) => xs.reduce((o, x) => { const k = fn(x); o[k] = (o[k] ?? 0) + 1; return o; }, {});
  const fmt = (o) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join('、') || '0';
  head('シード', '追跡した子', '働けなかった間に記憶へ入った相手（延べ・分類別）', '働けるようになった時に残っていた', '独り立ちした時に残っていた', '働けるようになった後に、その相手の記憶が更新された（再接触・分類別）', '独り立ちした後に更新された（再接触・分類別）', '働けるようになった後に新しく記憶へ入った相手（分類別）');
  for (const r of withF) {
    const K = ks(r);
    const ys = K.flatMap((k) => Object.values(k.young).map((y) => y.cls));
    const sum = (key) => { const o = {}; for (const k of K) for (const [c, n] of Object.entries(k[key])) o[c] = (o[c] ?? 0) + n; return o; };
    const re = (key) => fmt(tallyBy(K.flatMap((k) => Object.values(k[key])), (x) => x));
    row(r.result.seed, K.length, fmt(tallyBy(ys, (x) => x)), fmt(sum('keptAble')), fmt(sum('keptIndep')), re('reAble'), re('reIndep'), fmt(tallyBy(K.flatMap((k) => Object.values(k.late)), (x) => x)));
  }
  L.push('');
  head('シード', '子', '生まれたTick', '働けるようになったTick', '独り立ちしたTick', '働けなかった間の記憶の相手', '働けるようになった後の再接触', '独り立ち後の再接触', '終わり');
  for (const r of withF) for (const k of ks(r)) row(r.result.seed, `#${k.id}`, k.born, k.ableTick < 0 ? '—' : k.ableTick, k.indepTick < 0 ? '—' : k.indepTick, Object.entries(k.young).map(([id, y]) => `#${id}（${y.cls}）`).join('、') || 'なし', Object.entries(k.reAble).map(([id, c]) => `#${id}（${c}）`).join('、') || 'なし', Object.entries(k.reIndep).map(([id, c]) => `#${id}（${c}）`).join('、') || 'なし', k.end || '実行終了時も続いていた');
  L.push('', '- 観測できるのは、本人の記憶に残る範囲だけ：contacts＝会話・記録で受けた送り手の記憶（8人の器。押し出されれば消える）、bondWith＝実際に接触して蓄積した相手（最大4件。海・山の民の絆が中心）。同じ場所に居合わせただけで会話も蓄積も起きなかった相手は、人間の記憶には残らないため観測できない（居合わせた Tick の全個体対の表は持たない）。再接触＝子の頃に記憶へ入った相手の記憶が、働けるようになった後・独り立ち後に更新されたこと（更新のTick＝contacts の refreshed／bondWith の seen）。相手が既にいなければ親族の分類は「不明」になる。旧友などの型・ラベル・関係補正・再会台本は置いていない。関係値・信頼の値は変えていない。', '');

  head('シード', '拠点の外で生まれた子', '出生時の拠点との距離（m）', '拠点（AT_BASE 以内）に着いたTick', '終わり');
  for (const r of withF) for (const o of r.result.family.outsideKids ?? []) row(r.result.seed, `#${o.id}（Tick ${o.born}）`, f(o.d0, 0), o.reached < 0 ? '着かなかった' : o.reached, o.end || '実行終了時も続いていた');
  L.push('', '- 子は直接ステップで寄せられない。年齢由来で働けない子は、拠点外で生まれても大人の周期の受け皿（集まり場・遠い自宅）へ向かわず、今いる場所が目標になる（上の「留まり」の表）。拠点に着いた Tick は、その後の既存の通常移動（慣性・間合い・W の接近・風）や、働ける力が出てからの既存の目標の結果で、どれによるかはこの測定では分けていない（断定しない）。', '');

  L.push('### 未接続のまま残したもの・コードの事実（今回の家族の移動）', '');
  L.push('- 子の留まり：年齢由来で働けない独り立ち前の子は、昼の集まり場・夕べの集まり場・夜の遠い自宅に加えて、身体・環境が先に決める遠い行き先（体力35未満の食事・自宅休息、塩化25以上の診療所・塩剥ぎ師・自宅、濁り85以上の神殿、山寄り・海寄りの混血周期）でも、目標を本人の今の位置にする（ChildWork.stayIfTooYoung、HumanBehavior の各 return）。身体の状態の変化（体力・塩化・濁り）、その場に着いた時だけ起きる処理（食事・自宅の近くでの休息・神殿・診療）、近くの人からの治療（Medicine。治療者が AT_VENUE_M 60m の内にいる時）は残している。')
  L.push('- 夕べ・夜の効果：夜の体力回復（+0.35）は本人が自宅から HOME_REST_NEAR=0.05（既存の自宅休息と同じ近さ）の内にいる時だけ、夕べの濁りの低下・W[1] の動きは集まり場の席から AT_VENUE_M 60m の内にいる時だけ、人間の大人・子とも受ける（PlaceEffect.effectHere）。目標が自宅・席でも着くまでは受けない。効果の量・時間帯・humanAutonomy 0.72 は変えていない。夕べ・夜に場所無関係で効く効果は HumanBehavior のこの2か所だけ（rhythmProgress を読む他の箇所は環境の寒さ・日照で、本人の実際の場所の値を使う）。');
  L.push('- 座標の動き（コード上の力）：通常移動の中は、慣性（前の速度×0.84）・目標へ押す力（目標が今の位置なら止まる。避ける・救助の向きは歩みの向き自体が置き換わる）・間合いの押し返し（minSpace の内の相手。見えるかどうかに関わらず近さで効く）・W の接近（影響圏かつ見える範囲 deedSee 150m の内の相手のうち引力の最も強い一人。見えない相手へは効かない）。風・霧・流体は座標を押さず歩みの速さだけを変える。通常移動の外は、脅威から逃げる一歩（ThreatSystem。実際に脅威が近い時）・通訳のそばへ寄る（BeastTalk。通訳を頼った人）・閉じ込め（CaveIns。位置を固定）。');
  L.push('- 配線の不具合として直したもの：脅威から逃げる一歩の y を人間は帯 0.3〜0.7 に切る処理が、帯の外にいる人の座標を帯の中へ飛ばしていた（前回は働けない子だけ直した）。今回は年齢・種族に関わらず、切る範囲に今いる高さを含める（帯の端の値・歩幅・半径・向きは不変）。');
  L.push('- 直していないもの：W の接近（見える範囲の内の相手へ。親・それ以外の内訳を出した）と間合いの押し返しは、本人の知覚と実際の近さに結びついているため配線は変えていない。慣性はこれらの力の持ち越しで、もとの力は分けていない。');
  L.push('- 今回も広げていないもの（未接続）：抱っこ・同行・護送・託児・遊び・学校、居合わせそのものの関係記憶、新生児の初期満腹70・母の身体からの分け方、懐胎近接距離0.085、黒木材の住まいの建てた材の記録、moveIn 全体、台帳の継承、familyNeed／childHungry、gestationRate、buyFood／receiveCharity の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜の産業集計、霧のパッチ量、生態系のパッチ x 位置、あふれの行き先、固定の仕事場（漁師 workY=0.64）、バイオーム、第2・第3段階の経路。');
}
