/**
 * 出生後の育ち（2026-12-20。設計判断項目8：出生時の w4・母語の初期仕様を、出生後の蓄積で決まる形へ）の測定の節。emergenceReport.mjs から呼ばれる。
 * 値は runOne.ts が出す result.family.counts の接頭辞「育ち:」（src/engine/Upbringing.ts）・「個体:8 出生:…」（src/models/WorldAgent.ts）と
 * result.upbringing（scripts/emergence/upbringingTrack.ts）。測定のみ・判断へ戻していない。評価・合否・完了判定は書かない。
 * 実走0件は「実走0件（未検証）」と書く。
 */
const P = '育ち:';

export function sectionUpbringing(rs, { L, f, row, head }) {
  const withF = rs.filter((r) => r.result.family && r.result.upbringing);
  if (withF.length === 0) return;
  L.push('## 出生後の育ち：w4・母語（2026-12-20 設計判断項目8）', '');
  L.push('### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「育ち:」を除く）', '');
  L.push(
    '- 「個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子）」：src/models/WorldAgent.ts の constructor（両親のある人間の出生ごと）。【実走】',
    '- 「母語:蓄積:<経路>:<言語>」：src/engine/Languages.ts の gain（母語が未定着の子の習熟が伸びた時、src/engine/Upbringing.ts の noteLangInput）。経路は「会話を聞いた」（InformationPropagation.utter → hearLanguage）・「記録を読んだ」（RecordedMedia → hearLanguage）・「その日に一緒にいた身内:母｜父｜伴侶」（Languages.processLanguages：本人の1生活日の区切りに、その日に本人が見た身内）。【実走】',
    '- 「母語:定着した:<言語>」「母語:定着までのTick（計）」：Upbringing.settleTongue（呼ぶ所は二つ。processUpbringing の settleTongueAtAdultLine：未定着の子が大人の線 FERTILE_START_RATIO を過ぎていて習熟のある言葉がある時、いちばん高い言葉で。Languages.gain：大人の線の前に習熟が PRACTICAL_UNDERSTANDING に達した時）。【実走】',
    '- 「母語:定着した道:<大人の線｜大人の線の後（習熟が付いた時）｜実用水準（大人の線の前）>:<言語>」「…:定着した言葉の理解（直前・計）」「…（直後・計）」「…:定着までのTick（計）」：同じ settleTongue。道は呼んだ所で決まる（大人の線＝線に初めて達したティックに習熟あり、線の後＝線の時点で習熟すべて0だった子が後で習熟を得た時）。直前＝定着前の understanding（未定着の子は習熟そのもの）、直後＝定着後の understanding。2026-12-20 判断1・案1。【実走】',
    '- 「母語:大人の線で習熟すべて0（その時は定着しない）」：Upbringing.settleTongueAtAdultLine（未定着の子が大人の線に初めて達したティックに highestSkillLang が null）。1人1度。【実走】',
    '- 「発話:習熟のある言葉がない未定着の子が話す番になった（話さなかった。発話に数えない）」：InformationPropagation.utter の入口（言葉の様式で speaksNoWords の話し手。infoStats.utterances を増やさずに戻る）。「発話:習熟のある言葉がない未定着の子の骨笛（言葉ではない。止めていない）」：同じ所で様式が骨笛の時。2026-12-20 判断2。【実走】',
    '- 「発話:習熟0の子が話した」「発話:既定値の言葉で話した」：utter の stats.utterances++ の直後（言葉の様式、未定着の人間の話し手で highestSkillLang が null）。入口の止めが漏れた時だけ増える。「発話:習熟のある未定着の子が話した:<言語>」：同じ所で習熟がある時（話した言葉＝いちばん高い言葉）。【実走】',
    '- 「発話:習熟のある言葉がない未定着の子が不足を尋ねる番になった（話さなかった）:<経路>」（JobDemand.tellWantAround）・「…道を尋ねられた（話さなかった）」（space/WayTelling.askTheWay）・「…稼ぎの道を尋ねられた（話さなかった）」（Skills.learnTrade）・「…交渉（言葉では話さない。身ぶりだけ）」（Languages.tradeUnderstood）：話し手になる他の経路の止め。記録を書く（RecordedMedia.canWrite）・概念と学びの語り（SpeciesSociety.crossSpeciesFidelity が0を返す）・第一世代の母語の場の言葉（WorldAgent の constructor で数えない）は欄なし（構造確認で見る）。【実走】',
    '- 「母語:定着した言葉が生きている親の話す言葉と同じ｜どれとも違う」「母語:定着した時に親が世界にいない（比べない）」：同じ所。測定のみ（判断は親の言葉を読まない）。【実走】',
    '- 「w4:蓄積:<経路>:<母｜父｜伴侶｜その他の人>」「w4:蓄積量（絶対値の計）:<経路>」：Upbringing.noteW4Input。経路は「そばで知覚した人の言動（W の伝播）」（AgentInteraction：受け手が送り手を知覚した後）・「聞き取れた会話（接触記憶）」「読んだ記録（接触記憶）」（Relations.noteContact）・「説法」（BeliefMissions）。形成途中（大人の線の前）の子の w4 が動いた時だけ。【実走】',
    '- 「w4:蓄積:<経路>:出どころの人を今は知覚していない（寄せる先は以前に知覚して得た本人の推量）」：会話・説法で、その時に子が話し手を perceivesPerson で知覚していなかった件（W を寄せる先は本人の推量で、推量は知覚した言動からしか動かない）。【実走】',
    '- 「w4:蓄積:本人の暮らし・物など（経路を数えていない変化。未分離）（日）」「w4:蓄積量（絶対値の計）:本人の暮らし・物など（未分離）」：Upbringing.processUpbringing（本人の1生活日の区切りと大人の線で、その間の w4 の変化から上の経路で数えた分を引いた残りが0でない）。活動の日・貯蓄・物の物語・脅威などを分けていない。【実走】',
    '- 「w4:形成が決まった（大人の線で蓄積1件以上）」「w4:形成が決まった時の w4（計）」「…|w4|（計）」「w4:大人の線で蓄積0（中立0のまま。未形成）」：Upbringing.processUpbringing（age/maxAge が FERTILE_START_RATIO に達した時に1度）。【実走】',
    '- 知覚していない人・世界の集計・種族の一覧表から w4・母語が決まった件数：数える場所はない（出生時の式を外し、蓄積の入口は上の経路だけ）。親の言語・w4 が出生時に自動複製された件数：同じく経路なし。確かめは構造確認 scripts/emergence/upbringingStructureCheck.ts（U0〜U5）。【構造確認】',
    '- 終了時（scripts/emergence/upbringingTrack.ts）：終了時に生きている、出生した人間の子（upbringing を持つ人）。【実走・測定のみ】',
    ''
  );
  for (const r of withF) {
    const c = r.result.family.counts;
    const u = r.result.upbringing;
    const cell = (n, d = 0) => (n === 0 ? '0（実走0件・未検証）' : f(n, d));
    L.push(`### シード${r.result.seed}：経路ごとの件数（実行全体）`, '');
    head('欄', '件数・量');
    row('個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子）', cell(c['個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子）'] ?? 0));
    const mine = Object.entries(c).filter(([k]) => k.startsWith(P)).sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [k, v] of mine) row(k.slice(P.length), f(v, /計/.test(k) ? 4 : 0));
    if (mine.length === 0) row('「育ち:」の欄', '0件（実走0件・未検証。どの欄も一度も増えていない）');
    L.push('');
    L.push(`### シード${r.result.seed}：終了時に生きている出生した子`, '');
    head('項目', '値');
    row('出生した子（生存）', u.born);
    row('母語が定着した／未定着', `${u.settled}／${u.unsettled}`);
    row('定着した母語の内訳', Object.keys(u.tongues).length ? JSON.stringify(u.tongues) : 'なし');
    row('w4 の形成：決まった／未形成（蓄積0）／形成途中', `${u.w4Formed}／${u.w4Unformed}／${u.w4Open}`);
    row('w4 がちょうど0の子', u.w4Zero);
    row('母語の蓄積の件数（言語別・生存者の記録）', Object.keys(u.langInputs).length ? JSON.stringify(u.langInputs) : 'なし');
    L.push('');
  }
}
