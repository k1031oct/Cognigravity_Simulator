/**
 * 言動から W を推し量る仕組み（2026-12-20。設計判断項目4）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「W推量:」（src/engine/WInferenceMeter.ts）と result.wInference。
 * 測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。実走0件は「実走0件（未検証）」と書く。
 */
const P = 'W推量:';

/** 欄の名前（コードの欄の名前そのまま）・対象経路・増やす場所 */
const DEFS = [
  ['推量が更新された:語り', 'InformationPropagation.utter → Relations.noteContact → WInference.moveGuess', '言葉で聞き取れ（garbled でない）・記憶に入る（fresh）語りで、話題・様式に W の手がかり（speechCue）があり、聞き手が話し手を知覚していた（perceivesPerson）時'],
  ['推量が更新された:見た行い', 'AgentInteraction（影響圏の内）→ WInference.seeDeed → moveGuess', '受け手が送り手を知覚し、送り手の職に手がかり（banker・mercenary）があり、受け手の接触の記憶に送り手がいる時（Tick×組）'],
  ['推量が更新された:声', 'InformationPropagation.utter → WInference.hearVoice → moveGuess', 'ふだんの語りの声（vein・recipe・event、音声・共鳴）が聞き手に届き（言葉の理解を掛ける前の正確さが閾値以上。理解は問わない）、聞き手が話し手を知覚し、聞き手の接触の記憶に話し手がいる時（2026-12-21）'],
  ['見た行い:手がかりが出た:手話', 'InformationPropagation.utter → WInference.seeSign', '話題 vein・recipe・event の手話（finger_sign）が見る側に声と同じ届き方で届いた（理解は問わない。延べ見る側。2026-12-22）'],
  ['見た行い:推量が動いた:手話', 'InformationPropagation.utter → WInference.seeSign → moveGuess', '上のうち、見る側が話し手を知覚し、器に話し手がいて推量を w2 ≥ 0.3 へ寄せた（「推量が更新された:見た行い」に含まれる）'],
  ['見た行い:手話が届いたが手がかりにしない:緊急の話題', 'WInference.seeSign', '手話の threat・sos（推量は動かない）'],
  ['推量が更新された:記録', 'RecordedMedia.readRecords → noteContact → moveGuess', '記録が読めて記憶に入り、記録に語り口（authorW、古い記録は tone）がある時'],
  ['推量が更新された:<経路>:既に範囲の内（動きは0）', 'WInference.moveGuess', '上の更新のうち、推量が既に手がかりの範囲の内で動かなかった回数（上の件数に含まれる）'],
  ['推量を持ち始めた（本人のWから）:<経路>', 'WInference.moveGuess', 'その相手について初めて手がかりを得て、推量を本人自身の W から始めた回数'],
  ['語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない）', 'InformationPropagation.utter', '話題 threat・sos、または手話の vein 以外の話題（推量は動かない）'],
  ['語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない）', 'Relations.noteContact', '聞き取れた語りに手がかりがあるが、聞き手が話し手を知覚していなかった（推量は動かない）'],
  ['見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組）', 'WInference.seeDeed', '知覚した相手の職に手がかりがあるが、受け手の接触の記憶にその相手がいない'],
  ['知覚していない・聞き取れなかったのに推量が動きかけた（止めた）', 'WInference.moveGuess', 'moveGuess へ perceived=偽で来た回数（呼ぶ側が止めるので構造上は0。来ても動かさない）'],
  ['確信:推量を使った', 'SpeakerTrust.initialConfidence', '会話で聞いた説の確信を作る時、聞き手の話し手への推量があった（W の項を推量で計算）'],
  ['確信:推量なしで既定（Wの項0）', 'SpeakerTrust.initialConfidence', '会話で聞いた説の確信を作る時、推量がなく W の項（引力・斥力）を 0 にした'],
  ['接触:推量を使った:talk', 'Relations.noteContact', '会話の接触で S・引力斥力・非対称の重み・W の寄りを推量から計算した（仲介者を含む）'],
  ['接触:推量を使った:record', 'Relations.noteContact', '記録の接触で同上'],
  ['接触:推量なしで既定（重み0・Wは寄らない）:talk', 'Relations.noteContact', '会話の接触で推量がなく、重み・引力斥力 0、S 0.5、W は寄らない既定にした'],
  ['接触:推量なしで既定（重み0・Wは寄らない）:record', 'Relations.noteContact', '記録の接触で同上'],
  ['伝播:推量を寄せる先にした（Tick×組）', 'AgentInteraction', '受け手が送り手を知覚し、推量があり、寄せる率が0でなく、受け手の W を推量へ寄せた'],
  ['伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組）', 'AgentInteraction', '受け手が送り手を知覚したが推量がなく、寄せなかった'],
  ['説法:聞く側の推量を使った', 'BeliefMissions.advance（preach）', '説く相手（target）がいて、聞く側の説く人への推量があり、引力・斥力・W の寄る先を推量から計算した'],
  ['説法:聞く側に推量なしで既定（引力0）', 'BeliefMissions.advance（preach）', '聞く側に推量がなく、引力・斥力 0（改宗の圧も W の寄りもない）にした'],
  ['引力斥力:推量を使った（Tick×組）', 'AgentInteraction（相互作用の届く距離 reach の内の相手ごと。判断24・M-09）', '本人の接触の記憶に相手への推量があり、W の引力・斥力（間合い・接近・反逆思想の蓄積・伴侶の蓄積と摩擦に使う force）を推量から計算した'],
  ['引力斥力:推量なしで既定（引力斥力0。Tick×組）', 'AgentInteraction（同上）', '推量がなく、引力・斥力を 0 にした'],
  ['蓄積:推量を使った:意識直後の異種（Tick×組）', 'AgentInteraction（意識直後の異種の蓄積。判断24・M-12）', '蓄積の資格を通った番で、mateDrive・mateFriction の相手の W4 を推量で読んだ'],
  ['蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組）', 'AgentInteraction（同上）', '推量がなく、mateDrive・mateFriction を 0 にした'],
  ['蓄積:推量を使った:人間同士（Tick×組）', 'AgentInteraction（人間同士の蓄積。判断24・M-19）', '同上（人間同士）'],
  ['蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組）', 'AgentInteraction（同上）', '同上（人間同士）'],
  ['摩擦:推量を使った（人間同士の伴侶。Tick×組）', 'MateBonds.partnerStrainStep（判断24・M-21）', '伴侶のそばで知覚できた番に、mateFriction・mateAversion・mateDrive の相手の W4 を推量で読んだ'],
  ['摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組）', 'MateBonds.partnerStrainStep（同上）', '推量がなく、W4 の項を 0 にした'],
];

export function sectionWInference(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family);
  if (withF.length === 0) return;
  L.push('## 言動から W を推し量る仕組み（会話・接触・伝播の本物の W の直接の受け取りの置き換え。2026-12-20）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「W推量:」を除く）。すべて実走の数', '');
  for (const [k, where, when] of DEFS) L.push(`- 「${k}」：${where}。${when}。【実走】`);
  L.push(
    '- 本物の W を判断（確信・接触・伝播）が直接読んだ件数：数える場所はない（経路を外した）。確かめは構造確認 scripts/emergence/wInferenceStructureCheck.ts（W0〜W2）。【構造確認】',
    '- 本物の W を判断（引力斥力・蓄積・摩擦。判断24）が直接読んだ件数：数える場所はない（経路を外した）。確かめは構造確認 scripts/emergence/wGuessForceStructureCheck.ts（G0〜G6）。【構造確認】',
    '- 終了時の推量と本物の W の差（result.wInference。WInferenceMeter.wInferenceSummary）：終了時に生きている全員の接触の記憶のうち推量を持つもの（相手が生きている分）について、4軸の絶対差の平均。比較のため同じ組の「本人自身の W と相手の本物の W の差」も並べる。測定のみ（判断へ戻さない）。【実走・終了時点】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    L.push(`### シード${r.result.seed}：W推量の欄`, '');
    head('欄', '件数');
    const keys = Object.keys(c).filter((k) => k.startsWith(P)).sort();
    const seen = new Set(keys);
    for (const k of keys) row(k.slice(P.length), f(c[k], 0));
    for (const [k] of DEFS) if (!k.includes('<') && !seen.has(P + k)) row(k, '実走0件（未検証）');
    row('本物のWを判断が直接読んだ', '0（経路なし。構造確認 W0〜W2）');
    row('本物のWを判断（引力斥力・蓄積・摩擦）が直接読んだ', '0（経路なし。構造確認 G0〜G6）');
    L.push('');
    const s = r.result.wInference;
    L.push(`### シード${r.result.seed}：終了時の推量と本物の W の差（測定のみ）`, '');
    if (!s) {
      L.push('- n/a', '');
      continue;
    }
    head('欄', '値');
    row('推量を持つ接触の記憶（相手が生きている）', f(s.guesses, 0));
    row('推量を持つ接触の記憶（相手が世界にいない）', f(s.guessesOfAbsent, 0));
    row('推量なしの接触の記憶', f(s.noGuess, 0));
    row('推量と本物のWがすべての軸で一致', f(s.exact, 0));
    row('軸ごとの絶対差の平均 w1/w2/w3/w4', s.axisMean.map((x) => f(x, 3)).join('/'));
    L.push('');
    const bins = [...new Set([...Object.keys(s.bins), ...Object.keys(s.selfBins)])].sort((a, b) => parseFloat(a) - parseFloat(b));
    head('差（4軸の絶対差の平均）', '推量と相手の本物のW', '本人自身のWと相手の本物のW（同じ組）');
    for (const b of bins) row(b, f(s.bins[b] ?? 0, 0), f(s.selfBins[b] ?? 0, 0));
    L.push('');
  }
}
