/**
 * 異種の組の拠点づくり（決める → 歩く → 採る → 運ぶ → 置く → 建てる。BaseBuilding）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.baseBuild（BaseBuildMeter。測定のみ・判断には戻さない）の生の件数と、result.stage1.causal の ign:／hum: の生の件数。
 * 評価・合否・完了判定は書かない。
 */
import { execSync } from 'node:child_process';

export function sectionBaseBuild(rs, { L, f, row, head }) {
  const withB = rs.filter((r) => r.result.baseBuild);
  if (withB.length === 0) return;
  const q = (xs, p) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))] : null);
  const dist = (xs, d = 2) => (xs.length ? `${xs.length}件 10%/中央/90%/最大 = ${f(q(xs, 0.1), d)}/${f(q(xs, 0.5), d)}/${f(q(xs, 0.9), d)}/${f(Math.max(...xs), d)}` : '0件');
  const pick = (o, pre) => Object.entries(o ?? {}).filter(([k]) => k.startsWith(pre)).sort(([a], [b]) => a.localeCompare(b));
  const kv = (o, pre, d = 0) => pick(o, pre).map(([k, v]) => `${k.slice(pre.length)} ${f(v, d)}`).join('、') || '0';

  L.push('## 異種の組（山の民と海の民）の拠点づくり：現地の既存建材（黒木材）を、歩いて採り、運び、置き、建てる（今回の追加修正）', '');
  L.push('- 測定のみ：BaseBuilding・BaseBuildMeter（件数は state.baseBuild.counts。判断・移動・建築へ戻していない）。材は既存の住まいの建材 materials（Exposure.DWELLING_MATERIAL.human＝黒木材 blackwood_tree。帯域4）。通常の住まい（normal）・衣・人間同士の拠点（buildDwellingAt の family 経路）の材の決め方は変えていない。', '');

  L.push('### 段ごとの件数（決める → 歩く → 採る → 運ぶ → 置く → 建てる）', '');
  head('シード', '決めた組（拠点づくりの記憶）', '往復を始めた', '材の帯に着いた', '採取の試み', '採れた件数（量>0）', '置けた件数', '建築の試み（材が揃い建築地に在場）', '完成した拠点', '実行終了時：往復の途中の人（往路/復路）', '実行終了時：記憶を持つ人', '実行終了時：背負っている材（単位）');
  for (const r of withB) {
    const b = r.result.baseBuild;
    const c = b.counts;
    const open = b.openTrips.reduce((t, x) => ((t[x.phase] = (t[x.phase] ?? 0) + 1), t), {});
    row(r.result.seed, c['decided'] ?? 0, c['trip:始めた'] ?? 0, c['trip:材の帯に着いた'] ?? 0, c['採取:試み'] ?? 0, c['採取:採れた件数'] ?? 0, c['place:置けた件数'] ?? 0, c['建築:試み（材が揃い、建築地に在場）'] ?? 0, c['建築:完成した拠点'] ?? 0, `${open.out ?? 0}/${open.back ?? 0}`, b.plansOpen, f(b.carriedNow, 3));
  }
  L.push('', '- 往復を始めた＝担い手が材を採りに出ると決めた回数。材の帯に着いた＝本人の今いる位置から手の届く帯域（Harvesting.reachableBands）に材の帯域（4）が含まれた回数。採取の試み＝その Tick に生態系の台帳（harvestProduct）から採ろうとした回数。置けた件数＝建築地から AT_VENUE_M（60m）以内で材を置いた回数。往復の途中は終了時に開いたままのものを数える。', '');

  L.push('### 拠点づくりを決めた組と建築地（組ごと）', '');
  head('シード', '建築地', '組（小さい id・大きい id と種族）', '建築地の x', '建築地の y', '建築地の帯域', '決めたTick', '往復の数', '置けた回数', '置いた材（単位）', '建築で使った材', '建築地に残った材', '運び手を失い落ちた材', '運び手の交代', '建ったTick', '終わりの理由');
  for (const r of withB) {
    for (const s of r.result.baseBuild.sites) {
      row(r.result.seed, s.id, `${s.a}（${s.speciesA === 'abyssal' ? '海' : '山'}）・${s.b}（${s.speciesB === 'abyssal' ? '海' : '山'}）`, f(s.x, 3), f(s.y, 3), s.band, s.decidedTick, s.trips, s.delivered, f(s.placed, 3), f(s.consumed, 2), f(s.units, 3), f(s.stray, 3), s.handovers, s.builtTick < 0 ? '—' : s.builtTick, s.endReason || '実行終了時も続いていた');
    }
  }
  L.push('');
  head('シード', '建築地の帯域別の決めた数', '建築地の y の分布');
  for (const r of withB) row(r.result.seed, kv(r.result.baseBuild.counts, 'decided:帯'), dist(r.result.baseBuild.samples.siteY, 3));
  L.push('', '- 建築地は既存の式のまま（二人のあいだを子の領域 y=0.34〜0.60 の内 0.35〜0.59 へ寄せる。既存の住まいがあれば少し寄せる）。drive・BUILD_ENERGY も既存のまま。', '');

  L.push('### 担い手（種族・交代）', '');
  head('シード', '往復を始めた：山の民/海の民', '建築を完成させた人：山の民/海の民', '第一候補（体力の高い側）が担った', '第一候補に任せて待った延べTick', '第一候補が動けず他方が担った（山の民/海の民）', '荷を持たない運び手が動けず他方が引き取った', '担い手の交代（山の民へ/海の民へ）');
  for (const r of withB) {
    const c = r.result.baseBuild.counts;
    row(r.result.seed, `${c['trip:始めた:highlander'] ?? 0}/${c['trip:始めた:abyssal'] ?? 0}`, `${c['建築:完成した拠点:建てた人はhighlander'] ?? 0}/${c['建築:完成した拠点:建てた人はabyssal'] ?? 0}`, c['carrier:第一候補（体力の高い側）が担う'] ?? 0, c['carrier:第一候補が動けるので任せて待った延べTick'] ?? 0, `${c['carrier:第一候補が動けず、他方が担う:highlander'] ?? 0}/${c['carrier:第一候補が動けず、他方が担う:abyssal'] ?? 0}`, c['trip:荷を持たない運び手が動けず、往復を他方が引き取った'] ?? 0, `${c['trip:担い手の交代:highlanderへ'] ?? 0}/${c['trip:担い手の交代:abyssalへ'] ?? 0}`);
  }
  L.push('', '- 交代＝同じ建築地で、前の往復の運び手と違う人が次の往復を始めた回数（荷を背負っている往復の途中の交代は起こさない。交代は往復が終わった後、または荷を持たないまま運び手が動けない時の引き取り）。', '');

  L.push('### 採る（本人の帯域・建築地の帯域との関係）', '');
  head('シード', '材種と採取地の帯域（定義）', '採取の試み：山の民/海の民', '採った時の本人の帯域別の件数', '建築地の帯域→本人の帯域（試み）', '往復を始めた時に既に手の届く帯域に材の帯があった（余分な旅なし）', '始めた時は手の届く帯域の外だった（歩いた）', '手間の延べ（DWELLING_EFFORT 割合）', '生態系の材の減った量', '採れた量（計）', '採った量の分布（単位）');
  for (const r of withB) {
    const b = r.result.baseBuild;
    const c = b.counts;
    row(r.result.seed, 'materials（黒木材 blackwood_tree）：帯域4（y 0.50〜0.68）', `${c['採取:試み:highlander'] ?? 0}/${c['採取:試み:abyssal'] ?? 0}`, kv(c, '採取:本人の帯域:'), pick(c, '採取:建築地の帯域').map(([k, v]) => `${k.replace('採取:建築地の帯域', '').replace('で採った試み', '')} ${v}`).join('、') || '0', c['trip:始めた時に既に手の届く帯域に材の帯があった（余分な旅なし）'] ?? 0, c['trip:始めた時は材の帯が手の届く帯域の外だった（歩く）'] ?? 0, f(c['採取:手間の延べ'] ?? 0, 3), f(c['採取:生態系の減った量'] ?? 0, 3), f(c['採取:採れた量（計）'] ?? 0, 3), dist(b.samples.got, 3));
  }
  L.push('', '- 採ったのは本人が実際に手の届く帯域に材の帯が含まれた Tick の1回の試みだけ（帯域の中の個々のパッチのx位置は未接続のまま）。採る手間は、持てる分 × DWELLING_EFFORT/DWELLING_MIN（＝1.2）を上限に持てる量で切る。体力の費えは DWELLING_ENERGY（12）× 手間/DWELLING_EFFORT で、採った手間に比例して払う（総量は従来の 12 を越えない）。', '');

  L.push('### 携行（重量・上限）', '');
  head('シード', '携行した量（単位）の分布', '携行kgの分布', '持てる上限に対する割合の分布', '上限の6割以上の荷/上限いっぱいの荷', '持ちきれず持てる分だけにした/持てなくて採らなかった', '上限（kg）山の民（中央）/海の民（中央）', '1単位の重さ kg', '必要量 DWELLING_MIN の重さ kg', 'space/Load の base の集計：荷を持って出た/運んだ kg/置いていった kg');
  for (const r of withB) {
    const b = r.result.baseBuild;
    const c = b.counts;
    row(r.result.seed, dist(b.samples.got, 3), dist(b.samples.kg, 1), dist(b.samples.ratio, 3), `${c['採取:上限の6割以上の重い荷'] ?? 0}/${c['採取:上限いっぱいの荷'] ?? 0}`, `${c['採取:持ちきれず、持てる分だけにした（残りは次の往復）'] ?? 0}/${c['採取:持てない（上限いっぱいで少しも持てず、採らなかった）'] ?? 0}`, `${f(q(b.samples.capHighlander, 0.5), 1)}/${f(q(b.samples.capAbyssal, 0.5), 1)}`, f(11.6, 1), f(2.5 * 11.6, 1), `${b.loadBase.hauls}/${f(b.loadBase.kg, 1)}/${f(b.loadBase.leftKg, 1)}`);
  }
  L.push('', '- 荷は space/Load の loadKg（背負い荷）に入り、歩みの重さ（loadDrag）・出る時の体力の費えと同じ既存の経路で重く歩く。1単位の重さ・必要量の重さは MATERIAL_UNIT_KG（約11.6kg）× DWELLING_MIN（2.5）。', '');

  L.push('### 往復の回数と Tick', '');
  head('シード', '往復を始めてから材の帯に着くまで（Tick）', '往復を始めてから材を置くまで（Tick。中断の待ちを含む）', '往復中のTick：往路/復路', '往復をしていない間の記憶を持つ人のTick（記憶を持つ人の延べ Tick の内訳は下）', '記憶を持つ人の延べTick');
  for (const r of withB) {
    const b = r.result.baseBuild;
    const c = b.counts;
    row(r.result.seed, dist(b.samples.outTicks, 0), dist(b.samples.tripTicks, 0), `${c['trip:往復中のTick:往路'] ?? 0}/${c['trip:往復中のTick:復路'] ?? 0}`, kv(c, 'plan:往復していない間に行動へ届かなかったTick:'), c['plan:記憶を持つ人のTick'] ?? 0);
  }
  L.push('');

  L.push('### 中断・失敗の理由（そのTickに観測できる本人の状態で分ける。観測できない理由は推測で断定せず「不明」）', '');
  head('シード', '往復の途中で、拠点づくりの行動に届かなかったTick（理由別）', '往復をしていない間に届かなかったTick（理由別）', '採れなかった（量0）：理由別', '最低量不足（手間に対して採れた量が少なかった）', '持てなくて採らなかった', '往復が終えられず記憶が終わった（往路/復路・理由別）', '背負ったまま落ちた材（理由別・単位）', '死んだ時に拠点づくりの記憶を持っていた/材を背負っていた');
  for (const r of withB) {
    const c = r.result.baseBuild.counts;
    row(r.result.seed, kv(c, 'trip:届かなかったTick:'), kv(c, 'plan:往復していない間に行動へ届かなかったTick:'), kv(c, '採取:採れた量0（'), c['採取:最低量不足（手間に対して採れた量が少なかった）'] ?? 0, c['採取:持てない（上限いっぱいで少しも持てず、採らなかった）'] ?? 0, kv(c, 'trip:終えられず記憶が終わった:'), pick(c, 'stray:').filter(([k]) => k !== 'stray:units').map(([k, v]) => `${k.slice(6)} ${f(v, 3)}`).join('、') || '0', `${c['dead:拠点づくりの記憶を持っていた'] ?? 0}/${c['dead:材を背負っていた'] ?? 0}`);
  }
  L.push('', '- 理由の順（先に当てはまったもの）：老い（沈殿葬・霧散葬へ）→生理・採食（採食の往復中）→生理（空腹か体力の線以下）→潮・帰還（越境・帰還）→その他（反抗者・原型・閉じ込め）→不明。死・伴侶の喪失は記憶が終わった時の理由（往復中だった分を「終えられず」に数える）。「届かなかった」は往路が材の帯に着く前に記憶が終わった数（上の「往路」）と、終了時に往路の途中だった人。', '');

  L.push('### 禁止事項が0であることの確認（実走の計数）', '');
  head('シード', '遠隔採取（手の届かない所での採取）', '上限を越えた携行', '建築地にいない置き', '建築地にいない建築', '無から生成：生態系の減った量 − 採れた量', '全知の資源選択（目標の決定に生態系を読んだ回数）');
  for (const r of withB) {
    const c = r.result.baseBuild.counts;
    row(r.result.seed, c['violation:手の届かない所で採ろうとした'] ?? 0, c['violation:持てる上限を越えて携行した'] ?? 0, c['violation:建築地にいないのに置いた'] ?? 0, c['violation:建築地にいないのに建てようとした'] ?? 0, f((c['採取:生態系の減った量'] ?? 0) - (c['採取:採れた量（計）'] ?? 0), 9), '0（構造：目標の y は本人の今の y と data/biomes の帯域の定義だけから決める。コードは目標の決定で state.ecosystem を読まない。構造確認の 1b）');
  }
  L.push('');
  head('シード', '採れた量（計）', '置いた量（計）', '背負ったまま落ちた量（計）', '終了時に背負っている量', '採れた − 置いた − 落ちた − 背負っている', '建築で使った（完成×2.5）', '建築地に残った材（終了時）');
  for (const r of withB) {
    const b = r.result.baseBuild;
    const c = b.counts;
    const got = c['採取:採れた量（計）'] ?? 0;
    const placed = c['place:置いた量（計）'] ?? 0;
    const stray = c['stray:units'] ?? 0;
    row(r.result.seed, f(got, 3), f(placed, 3), f(stray, 3), f(b.carriedNow, 3), f(got - placed - stray - b.carriedNow, 9), f(b.sites.reduce((t, s) => t + s.consumed, 0), 2), f(b.unitsAtSitesEnd, 3));
  }
  L.push('', '- 物は消えも増えもしない：採れた量は、置いた量・背負ったまま落ちた量・終了時に背負っている量のどれかに入る（差が0）。差が0でない時は、亡くなる経路のうち Inheritance.inheritOnDeath を通らない除去がある（その場合は差の分が除去で失われた）。組が解けた・二人が死んだ後に建築地に残った材は、新しい保管制度を作らず、上の「建築地に残った材」「運び手を失い落ちた材」として測定に残している（その建築地の建築にだけ使い、別の場所の建築へ流用しない）。', '');

  L.push('### 結果（伴侶の組・拠点・懐胎・出生・人間数）', '');
  head('シード', '伴侶成立（延べTick）', '意識直後：そばにいる延べTick', '拠点不足で懐胎が延びた（延べ）', '拠点が整った（延べ）', '懐胎（延べTick）', '混血出生', '完成した拠点（建てた/伴侶の拠点へ移った/既存の住まいから移した/しくじった）', '人間数', '人間の最多', '山の民', '海の民');
  for (const r of withB) {
    const k = r.result.stage1.causal;
    const fm = r.result.baseBuild.family;
    row(r.result.seed, k['ign:意識直後:伴侶成立:延べTick'] ?? 0, k['ign:意識直後:伴侶:そばにいる:延べTick'] ?? 0, k['ign:意識直後:拠点不足で懐胎が延びた'] ?? 0, k['ign:意識直後:拠点が整った'] ?? 0, k['ign:意識直後:懐胎:延べTick'] ?? 0, k['ign:混血出生'] ?? 0, `${fm.basesBuilt}/${fm.basesJoined}/${fm.basesMoved}/${fm.baseBuildFailed}`, r.result.pop.human, r.result.maxHumanPop, r.result.pop.highlander, r.result.pop.abyssal);
  }
  L.push('', '- 基準（2fe8da1）：シード1000×3000 Tick で、双方が子を持てる年齢でそばにいた 1,417 Tick のすべてが拠点不足で延び、懐胎0・人間0人・建築場所に在場した44件のすべてで材が手の届く帯域になかった。上の数との差はこの変更（と、その後の世界の歩みの違い）から来る。差の良し悪しはここでは評価しない。', '');

  L.push('### 構造確認（強制した状態。実走の事例ではない）', '');
  try {
    const out = execSync('npx tsx scripts/emergence/baseBuildStructureCheck.ts', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    L.push('```', out.trim(), '```', '');
  } catch (e) {
    L.push(`- 構造確認の実行に失敗：${String(e.stderr ?? e).slice(-1500)}`, '');
  }
  L.push('- 構造確認 scripts/emergence/baseBuildStructureCheck.ts は、シード1000 の Tick5 の山の民・海の民1人ずつを借り、位置・体力・食料値・組の記憶を強制して、AgentBehavior の実際の経路（decideAgentTarget）を通す。歩みは1 Tick に最大 0.004 の手動の歩みで、実走の移動（相互作用・斥力・霧・荷の重さ）そのものではない。実走の事例ではない。実走で通った経路は上の表の件数（0 の欄は実走で通っていない＝未検証）。', '');

  L.push('### 既存の Dwelling の形で表せない点・コード上の事実（値は黙って変えていない）', '');
  L.push(
    '- 完成した拠点の Dwelling.species は建てた本人の種族（山の民 highlander または海の民 abyssal。buildDwellingAt と同じ newDwelling）。材は黒木材（materials）だが、species は人間の住まいにしていない。コード上の事実：space/Fatigue の疲労・崩れ方（DWELLING[d.species]。限界・傷み方の材）は species ごとの Matter（Exposure の DWELLING_MATTER：海の民は塩晶珊瑚・貝、山の民は霧吸い苔・石）で決まり、実際に建てた材（黒木材）では決まらない。つまり黒木材で建てた山の民・海の民の住まいは、疲労の上では種族の材の住まいとして傷む（既存の Dwelling の形に「建てた材」の欄がないため）。値は黙って変えていない。守り（Exposure.shelterOf）は species を見ず DWELLING_GUARD × integrity。住まいの species・守り・疲労を、材の変更を理由に新しい世界設定として広げていない（選択肢：Dwelling に建てた材の欄を足して疲労の材を引く、は世界設定の広がりなのでユーザー判断）。',
    '- Exposure.processClothingCare の「伴侶の住まいに共に住む」は partner.dwelling.species === a.species の時だけで、異種の組には効かない（今回の経路は、完成時に moveIn で二人とも同じ Dwelling を持つ）。今回変えていない。',
    '- 海の民・山の民の buildDwelling（normal 経路）は、種族固定の材（霧吸い苔・塩晶珊瑚）のまま。今回変えていない。Family の人間同士の拠点（buildDwellingAt の family 経路）は従来のまま（材は人間 materials）。',
    '- 材の運搬は space/Load の loadKg に basePlan.carry を足した（荷の重さ・歩みの重さ loadDrag の経路）。他の荷（潮珀・食料・隊商）の重さの計算は変えていない。HaulKind に base を足した（既存の kind の件数は動かない）。',
    '- 荷を持ったまま採食の往復・生理の線以下・潮・帰還に入った時は、荷を持ち続ける（plan.carry は本人の記憶のまま。消えも置かれもしない）。伴侶を失った・亡くなった時は、背負っていた材をその場に落ちた分として建築地の記録（BaseSite.stray）に残す（潮珀の荷の扱い＝亡くなると手元の物に数える、に合わせて、物は消えも増えもしない）。',
    '',
  );

  L.push('### 未接続・今回入れていないこと', '');
  L.push(
    '- 拠点要件自体の変更（C）、故郷材（霧吸い苔・塩晶珊瑚）の運搬の必須化（B）、意識の主の決め方、原型が海の民を覚えるか、不在の吐き手を主にするかは入れていない。',
    '- moveIn（住まい・home座標の書き換え。完成時に既存の moveIn を二人に呼ぶだけ）、懐胎時の近接距離 dist < 0.085 の換算、子の出生位置、取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、生態系パッチのx位置（帯域の中の個々のパッチの x は未接続のまま。同じ帯域に入っていれば帯域の中のどこにいても採れる）、上限で切れた分の行き先、固定された職場（漁師 workY=0.64 等）、第2段階・第3段階の経路は広げていない。',
    '- 仕事・務め・故郷・反抗者の行き先は書き換えていない（伴侶のいる山の民・海の民は physiologyPulls が常に true で、仕事・務めの経路へは入らない。反抗者の山の民は既存の反抗者の行き先が先のまま＝往復が進まないTick。反抗者の海の民は伴侶があれば既存どおり partneredAbyssal へ入るので往復に参加する）。',
    '- 材の場所への行き方は本人の今の y と帯域の定義だけ。聞き伝え・地図・在庫の知識・新しい探索は置いていない。材が枯渇していれば採れず、その往復は空手で終わる（無から補わない）。',
    '- 建築地へ着いたかの判定は AT_VENUE_M（60m）。目的地へ押す力が止まる距離（TARGET_PUSH_STOP=0.015＝約92m）が着いたとみなす距離より広いため、止まる距離の内で在場の外にいる時だけ、建築地の少し先を目指して押す力を保つ（aimAt。新しい値は置いていない）。',
    '',
  );
}
