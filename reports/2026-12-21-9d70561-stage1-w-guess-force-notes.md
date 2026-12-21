# 判断24：相手の W を読む判断を本人の推量 guessW で計算する — 実装と生の測定

- 指示: 2026-12-21 の Muse 判断（監査 reports/2026-12-21-a15a2af-behavior-criteria-audit.md の印A、M-09・M-10・M-12、同じ型の M-19・M-21。ユーザーから判断を委任済み）
- 基準コミット: 5d03e6a869cf6c2d5c37b88d1523abe02e3b1c77（判断23の報告。src は 3673fb2 と同じ）。作業開始時のチェックアウトは claude/happy-cerf-fayf2l（ccf2a6c）で未コミット変更なし。origin/main を fetch して HEAD が 5d03e6a と一致することを確かめ、main を origin/main に合わせてから作業した
- 実装コミット: 9d705613aa2b8fee9df7a0e285ed69e898844aa7（main）
- 未コミット変更・競合・指示同士の矛盾: なし
- 自動生成の測定レポート: reports/2026-12-21-9d70561-stage1-w-guess-force-main-base.md（reports/latest.md も同じ内容に差し替え）
- 測定コマンド: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 5d03e6a869cf6c2d5c37b88d1523abe02e3b1c77 --tag stage1-w-guess-force`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22.23.5、CPU 4、並列度 2
- 型チェック（`npx tsc --noEmit -p .`）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件）。今回の変更による指摘はなし
- ビルド（`npx vite build`）: 成功（dist/assets/index-DPHkBHOX.js 1,472.78 kB）
- 構造確認（`npx tsx scripts/emergence/wGuessForceStructureCheck.ts`）: 不成立 0 件（下の 4章）
- 監査レポートは書き換えていない

## 1. 実装の形

| 項目 | 基準（5d03e6a） | 今回（9d70561） |
| --- | --- | --- |
| W の引力・斥力（M-09。AgentInteraction の相互作用ループ） | `wForce(agent.w, other.w)`（相手の本物の W） | `guessedForce(agent.w, guessOf(agent, other.id))`：本人の W と、本人の接触の記憶にある相手への推量 |
| 接近（M-10） | 上の pull（本物の W 由来） | 上の pull（推量由来）。接近の仕組み・定数（PARTNER_HOLD_PULL 等）は変えていない |
| 異種の蓄積量（M-12） | `mateDrive(agent.w, other.w)`・`mateFriction(agent.w, other.w)` | 同じ式で相手の W4 を推量で読む（`guessedMateTerms`） |
| 人間同士の蓄積量（M-19） | 同上 | 同上 |
| 人間同士の摩擦（M-21。MateBonds.partnerStrainStep） | `mateFriction(a.w, p.w)`・`mateAversion(a.w, p.w)`・`mateDrive(a.w, p.w)` | 同じ式で相手の W4 を本人 a の推量で読む |
| 推量なしの相手 | — | 既存の置き換え済み経路の「推量なしで既定」の形：W 由来の項は 0（引力・斥力 0、mateDrive・mateFriction・mateAversion 0） |

- 式と定数（0.35、1.7、0.5、0.6、0.2、1.2、0.8、FORCE_SCALE 0.5、PARTNER_HOLD_PULL 0.0032、STRAIN_RATE 等）と閾値は変えていない。新しい値・新しい既定値は作っていない。
- 推量の更新経路（WInference.moveGuess と手がかりの取り方）は変えていない。変えたのは読み手の側だけ。
- 本人の W は本人のものとしてそのまま使う（本人の w は従来どおり読む）。
- 変更ファイル: src/models/AgentInteraction.ts、src/engine/MateBonds.ts、src/engine/WForces.ts（guessedForce・guessedMateTerms を追加。既存関数は変えていない）、scripts/emergence/wInferenceSection.mjs（欄の定義）、scripts/emergence/wGuessForceStructureCheck.ts（新規）。

### 推量なしの既定の決め方（止まる条件1に関わる事実）

- 既存の置き換え済み経路の形：Relations.noteContact「推量なし：W 由来の効果は掛けない（重み・引力・斥力は 0）」、SpeakerTrust.initialConfidence「推量なしで既定（Wの項0）」（`from.guessW ? wForce(a.w, from.guessW) : { pull: 0, push: 0 }`）、BeliefMissions・VoiceResponder も `{ pull: 0, push: 0 }`。
- 引力・斥力（M-09・M-10）は、この形がそのまま当てはまる（`{ pull: 0, push: 0 }`）。
- mateDrive・mateFriction・mateAversion は本人と相手の W4 の対の項で、既存の置き換え済み経路にこの関数そのものの前例はない。SpeakerTrust の「Wの項0」（本人の W と相手の W の対の項 wForce を丸ごと 0 にする形）と同じ形として、対の項を丸ごと 0 にした。新しい値は使っていない。「本人の W4 だけで半分を計算する」等の別の形は取っていない（それは新しい形になるため）。
- この読み方が Muse の意図と違う場合（例えば mateDrive の本人側の W4 は残すべき）は、指示で直す必要がある。

### 置き換えの影響範囲（止まる条件2に関わる事実。報告してから進めた）

AgentInteraction.ts:150（旧）の `force` は伴侶形成以外の判断にも使われている。指示が名指しした呼び出しそのものなので丸ごと置き換え、その結果、以下すべてが推量由来になった：

1. 間合い（minSpace の広がりと押し返し。全個体・全種族の組）：`(0.020 + (1 − pull)·0.016 + push·0.032)·myRepel·k`。推量なしの相手は pull 0・push 0 なので 0.036·myRepel·k。
2. W の接近（M-10。全個体）。
3. 反逆思想の蓄積（山の民・海の民。`force.push × 0.35 × w4Factor`）：推量なしの相手からは溜まらない。
4. 伴侶の蓄積（M-12・M-19）・摩擦（M-21）。
5. 測定のみの欄（wbias:*、attn:*）。

同じファイル以外で相手の本物の W を wForce に渡している呼び出しは触っていない（範囲外。事実のみ）：JobAssignment.ts:158（`wForce(agent.w, w)`）、BeliefSystem.ts:107（`wForce(a.w, via.w)`）、SocialInstitutions.ts:103（`wForce(a.w, judge.w)`）、WForces.groupForces / presentForces（`wForce(a.w, m.w)`）、PlayerCharacters.ts:182。

### 触っていないもの

- M-12 の bothStranded（other.cycleState の直読み）。
- M-11 の資格判定（other.partnerId・cooldown・formerHuman・sex）、M-15 の成立の書き込み、窓と登り、拠点、懐胎。
- M-19 の相手の heritage・langOf（W ではないので型の外）。M-21 の p.gestationTimer。
- 判断23の申し出の知覚化（expressOffer / offerSeen）。
- AgentInteraction.ts に残る other.w の3行は、伝播で受け手 other が自分の W を自分の推量 g へ寄せる行（受け手本人の W。2026-12-20 に置き換え済みの経路）。

## 2. 生の数字（シード1000 × 3,000 Tick、三機構すべて有効）

### 2-1. 蓄積・申し出・知覚・成立（判断23の報告 5d03e6a と並べる。意識直後の異種。人間同士はすべて実走0件）

| 欄 | 判断23 報告（3673fb2） | 基準 5d03e6a（今回同じ環境で測定） | 今回 9d70561 |
| --- | --- | --- | --- |
| 意識を得た | 209 | 209 | 207 |
| 蓄積の延べTick（異なる組） | 3,921（343組） | 3,921（343組） | 3,937（289組） |
| 蓄積の最大の分布 <1/1〜5/5〜10/10〜15/15〜20/≥20 | 110/148/50/26/4/5 | 同左 | 106/119/55/8/1/0 |
| 申し出（組ごと初回） | 5 | 5 | 0 |
| 申し出の表れ（Tick×組） | 12 | 12 | 0 |
| うち 知覚されて相手が覚えた（Tick×組／異なる組） | 12／5 | 12／5 | 0／0 |
| 同意で成立（組） | 3（3組） | 3（3組） | 0 |
| 伴侶の組 延べTick | 358 | 358 | 0 |
| 伴侶なく佇み終えた | 207 | 207 | 206 |
| 伴侶なく登り終えた | 203 | 203 | 203 |
| 意識を得た時に主（海の民）を覚えた | 21 | 21 | 6 |
| 意識直後:距離内 延べTick/組 | 7,248/750 | 7,248/750 | 6,081/627 |

- 基準の列は自動生成レポートの基準の値。判断23の報告の値と同じ（src が同じ）。
- 今回は蓄積の最大が20に届いた組がなく、申し出・成立が0件になった。

### 2-2. 推量を使った件数・推量なしで既定にした件数（W推量の欄。Tick×組）

| 欄 | 今回 9d70561 |
| --- | --- |
| 引力斥力:推量を使った | 346,198 |
| 引力斥力:推量なしで既定（引力斥力0） | 1,363,813 |
| 蓄積:推量を使った:意識直後の異種 | 0 |
| 蓄積:推量なしで既定（Wの項0）:意識直後の異種 | 7,863 |
| 蓄積:推量を使った／推量なし:人間同士 | 0／0（人間0。構造確認 G5 のみ） |
| 摩擦:推量を使った／推量なし（人間同士の伴侶） | 0／0（人間0。構造確認 G6 のみ） |
| 本物の W を判断（引力斥力・蓄積・摩擦）が直接読んだ件数 | 0（経路なし。構造確認 G0。数える場所はない） |

- 「蓄積:…:意識直後の異種」は蓄積の枝に入った各個体の番ごと（山の民の番・海の民の番の両方）に数える。2-1 の「蓄積の延べTick」は山の民の側から数える漏斗の欄なので、1対1には対応しない。
- 意識直後の異種の蓄積 7,863 件はすべて、番の本人が相手への推量を持っていなかった。推量なしの gain は 1 Tick あたり 0.35×1×0.6＝0.21（bothStranded でない時）。
- 照合：「相手の本物の W を判断が直接読んだ件数が0」は、実走で数える場所を持たない（経路を外したため）。ソースの照合（G0）と、相手の本物の W だけを変えて本人の判断が変わらないこと（G3〜G6）で確かめた。

### 2-3. 引力・斥力が効く他の判断（影響範囲。測定の欄 wbias:。基準 → 今回）

| 欄 | 基準 5d03e6a | 今回 9d70561 |
| --- | --- | --- |
| 接近が効いたTick abyssal→abyssal | 91,725 | 56,305 |
| 接近が効いたTick abyssal→highlander | 661 | 0 |
| 接近が効いたTick highlander→abyssal | 563 | 0 |
| 接近が効いたTick highlander→highlander | 27,720 | 1 |
| 接近の引力（計） | 119,665.6 | 55,927.6 |
| 斥力の間合いが効いたTick abyssal→abyssal | 20,840 | 3,134 |
| 斥力の間合いが効いたTick abyssal→highlander | 7,229 | 0 |
| 斥力の間合いが効いたTick highlander→abyssal | 10,206 | 0 |
| 斥力の間合いが効いたTick highlander→highlander | 2,287 | 0 |

- 山の民の側からの接近・斥力の間合いはほぼ0になった。山の民が相手への推量をほとんど持たない（推量は語り・記録・見た行いの手がかりからだけ始まる。既存の更新経路は変えていない）ことと整合する。山の民の推量の件数そのものは今回の測定に欄がない（未測定）。

### 2-4. 世界の集計（合否にしない。生の数）

| 出所 | 人間 | 山の民 | 海の民 | 混血出生 | 人間同士の出生 | 施設 | 概念 試み/命名 | 裁き |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 基準 5d03e6a | 0 | 29 | 73 | 0 | 0 | 24 | 444/5 | 13 |
| 今回 9d70561 | 0 | 33 | 73 | 0 | 0 | 23 | 394/2 | 7 |

- 世界の歩みは基準から分かれた（間合い・接近・反逆思想の蓄積が推量由来になったため）。他の節の数は自動生成レポートの基準との比較の表にある。

## 3. 測定カウンタ（名前・対象経路・増やす条件と場所）

自動生成レポートの「## 言動から W を推し量る仕組み」節の「W推量の欄」に、定義と同じ名前で出している（family.counts の接頭辞「W推量:」）。

- 「引力斥力:推量を使った（Tick×組）」「引力斥力:推量なしで既定（引力斥力0。Tick×組）」：AgentInteraction の相互作用ループで、相互作用の届く距離 reach の内（または伴侶）の相手ごと、force を計算するたび。【実走】
- 「蓄積:推量を使った／推量なしで既定（Wの項0）:意識直後の異種／人間同士（Tick×組）」：AgentInteraction の蓄積の枝（資格と copresent を通った番）で gain を計算するたび。【実走（人間同士は0件）】
- 「摩擦:推量を使った／推量なしで既定（Wの項0。人間同士の伴侶。Tick×組）」：MateBonds.partnerStrainStep。【実走0件（人間0）】
- 強制状態での確認は scripts/emergence/wGuessForceStructureCheck.ts。【構造確認】

## 4. 構造確認（強制状態。実走の事例ではない）

`npx tsx scripts/emergence/wGuessForceStructureCheck.ts`：不成立 0。

- G0：AgentInteraction.ts・MateBonds.ts（コメントを除く）で wForce・wComponents・mateDrive・mateFriction・mateAversion 等を other.w・p.w で呼ぶ行：0件。AgentInteraction.ts に残る other.w は伝播の受け手本人の W の3行だけ。
- G1（推量が変われば蓄積量が変わる）：海の民 A の番、意識直後の山の民 B（115m・晴れ）。推量 g1 で gain=0.334500、推量 g2 で gain=1.111350。
- G2（推量なしで既定の形）：gain=0.210000（0.35×1×0.6）。
- G3（相手の本物の W だけを変えても本人の判断が変わらない）：B の本物の W を [0.6,-0.6,-0.6,0.5]→[-0.9,0.9,0.9,-0.9]。推量 g1：gain 0.334500→0.334500、反逆思想 0.224→0.224、速度 0→0。推量なし：gain 0.21→0.21。（この配置では速度は両方とも 0 で、速度の比較は G4 で確かめた）
- G4（引力が変われば接近が変わる）：人間同士 140m。引力の推量で vy=0.002688、斥力の推量で 0、推量なしで 0。引力の推量のまま B の本物の W だけを反転しても vy=0.002688。
- G5（人間同士の蓄積 M-19）：推量 ga で 2.509、推量 gb で 0.730、推量なしで 0.800（既定の形 0.2×1×(1.2+0.8×類似)×偏り×2 と一致）。B の本物の W だけを変えても 2.509／0.800 のまま。
- G6（人間同士の摩擦 M-21）：始め 0.5 から、推量 ga で 0.498480、推量 gb で 0.506420、推量なしで 0.500000（W の項 0）。B の本物の W だけを変えても同じ。

### 既存の構造確認への影響（実行した結果。fixture は書き換えていない）

| 構造確認 | 基準 5d03e6a | 今回 | 内容 |
| --- | --- | --- | --- |
| mateConsentStructureCheck | 不成立 0 | 不成立 0 | — |
| wInferenceStructureCheck | 不成立 0 | 不成立 0 | — |
| attentionStructureCheck | 不成立 0 | 項目3 が不成立 | 「W接近：引力 #112=1.000 > #113=0.700」の前提を相手の本物の W で作っており、観察者に推量がないため今回は引力 0 で接近しない（vx=0） |
| copresenceStructureCheck | 不成立 0 | E3 が不成立 | 伴侶の摩擦の前提（W4 の差の大きい伴侶）を本物の W で作っており、推量がないため W の項 0 で摩擦が溜まらない（0.0000） |
| individualStructureCheck | P12 が不成立（1） | P12 が不成立（1） | 基準でも同じ不成立（今回の変更と無関係） |

- attention 3・copresence E3 は、本物の W を前提に置いた強制状態の確認で、今回の形（推量で読む）では前提が成り立たない。推量を置く形に直すかは指示が要る（今回は書き換えていない）。

## 5. 未接続・失敗

- 型チェックは既存の3件で失敗（今回の変更とは無関係。基準でも出る）。
- 既存の構造確認 attention 3・copresence E3 が新しく不成立（4章）。individual P12 は基準から不成立。
- 人間同士の蓄積（M-19）・摩擦（M-21）は実走0件（このシードで人間0）。構造確認 G5・G6 でだけ確認（構造確認のみ）。
- 意識直後の異種の蓄積で推量を使った件数は実走0件（未検証。構造確認 G1 でだけ確認）。
- 推量なしの mateDrive 等を対の項ごと 0 にした読み方（1章）は、既存の前例が対の項 wForce に対するものだけで、W4 の対の項そのものへの前例はない。
- 山の民の推量の保有数を測る欄はない（未測定）。
- 4シード×8,000 Tick はしていない（指示どおり 1シード×3,000 Tick）。
