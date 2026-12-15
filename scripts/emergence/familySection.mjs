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
  L.push('', '- 留まる目標＝そのTickの本人の実際の位置（座標を固定・代入しない。目標が位置と同じなので「押す力」は止まる）。それでも動いた距離は、既存の通常移動の側（慣性・W の接近・間合いの押し返し・風や流体・避ける動き）の結果で、どれがどれだけかはこの測定では分けていない（推測で断定しない）。空腹・体力・塩化・環境適応の周期の経路は書き換えていないので、その経路を通った Tick は上の「目標の種類」に別の文言で残る。', '');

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
  L.push('- 子の留まり：年齢由来で働けない独り立ち前の子は、昼の集まり場・夕べの集まり場・夜の遠い自宅の3つの大人の周期の受け皿（HumanBehavior の昼の既定・夕べ・夜の分岐）で、目標を本人の今の位置にする（ChildWork.stayIfTooYoung）。空腹・体力（energy<35 の食事／自宅休息）・塩化の診療・環境適応（humanAutonomy<0.72 の混血周期）・務めは書き換えていない。拠点にいる子の目標は今いる拠点、拠点外の子は今いる場所。', '- 子の職：年齢由来で働けない独り立ち前の子（WorldAgent.tooYoungToWork）は、職選択（JobAssignment.reviewJobs）の対象から外し、目標決定前に職・職由来の務め（建築）・仕事の一巡りだけを外す（ChildWork）。技能・持ち物・W・関係値・住まい・家族・需要の記憶は触らない。職の入口の監査：reviewJobs（需要記憶からの割り当て・乗り換えもここ）・LearningCountermeasures の take_up_healing（既存の workCapacity>0 の条件）・PlayerCharacters（投入されたキャラの方針の職。子ではない）・出生時（WorldAgent は職を持たず生まれる）。職由来の務めの入口：Construction の建築（job が builder のみ）。他の務め（依頼・隊商・民兵・祭り・欲求）は既存の isAdult（workCapacity>0）の条件。自給（SelfProvision）は既存の workCapacity>0 の条件で職とは別の経路。閉じ込め中の大人は年齢由来ではないので外さない（workCapacity=0 は閉じ込めでも起きるため ageWorkCapacity で分けた）。', '- 幼い子の移動：Family.processFamilies の「拠点へ寄せる」直接ステップは削除した。子は既存の通常行動（HumanBehavior の職・自宅・環境適応等）で動くか留まる。働けない子の職は外し（子の職）、大人の周期の受け皿へは向かわない（子の留まり）。働ける力ありの子は既存の職・昼の仕事の目標のまま。今回は行動系全体を書き換えていない（抱っこ・同行・護送・子だけが全知で拠点へ歩く台本も置いていない）＝未接続。', '- 夜の親の帰還の配線位置：AgentBehavior.decideTarget の種族別ディスパッチの直前（FamilyReturn.familyNightTarget）。身体・往復の先譲り：閉じ込め（目標を作らない）、老い・葬送・体力と食料値の生理の線・濁り・風化欲求・霧化／濃霧（NativeSocialLife.nativeBodyReason。physiologyPulls の身体の線と同じ値）、潮・生理の帰還中（homeward）、採食の往復（forage）、拠点づくりの往復（basePlan.trip）、人間の自給の往復（provision）・空腹（satiety<30）・塩化の診療、伴侶のいない山の民・海の民の潮の相の切り替わりTick（既存の周期の判断が先）、伴侶のいない山の民の霧の稜線（霧>0.38）。', '- 山の民の原型・人型（genesis が climbed でない親）は、既存の振る舞い（behaveNascentHighlander）が別なので、家族の夜帰還は繋いでいない（先譲りの理由として件数を出している）＝未接続。', '- 伴侶のいない山の民・海の民が、潮の相が切り替わらず身体の線にも掛からない夜に家族の拠点を目標にした時、その Tick は種族の既存の分岐（海の民の濁りの蓄積 noise+=0.14・山の民の霧の漂い・砂絵）を通らない。', '- 子の拠点が親の住まいと異なる子は対象にしない（親の住まいが子の拠点と同じ子だけ。従来の p.dwelling === base と同じ）。同じ親の子が拠点の異なる状態は件数で上に出した。', '- 親の目標は親本人の住まい（＝子の拠点）の座標。子の現在位置は読まない。親から子へ向かう全世界の走査・見えない子の追跡は置いていない。', '- 乱数の流れ：この修正は乱数を引かないが、動きが変わるので、同じシードでも直前の基準（bfe3699）と同じ世界にはならない。基準との数の差は、この変更の寄与とその後の歩みの違いを分けていない。', '- そのほか今回も広げていないもの：台帳の継承、familyNeed／childHungry、gestationRate、buyFood／receiveCharity の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチ量、生態系のパッチ x 位置、あふれの行き先、固定の仕事場（漁師 workY=0.64）、新生児の初期満腹70、懐胎近接距離 0.085、黒木材の住まいの傷み・Dwelling の建てた材の記録、moveIn、第2・第3段階の経路。', '');
}
