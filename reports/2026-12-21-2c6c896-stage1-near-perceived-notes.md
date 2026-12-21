# G-03：懐胎・拠点の入口の「そば（near）」を蓄積側（M-08）と同じ定義に — 実装と生の測定

- 指示: 2026-12-21 の Muse 判断（監査 reports/2026-12-21-a15a2af-behavior-criteria-audit.md の G-03。ユーザーから判断を委任済み）
- 基準コミット: 16a18741df77bdd458e6ca8c2ff5b695d921666c（判断24の報告。src は 9d70561 と同じ）。作業開始時のチェックアウトは claude/happy-cerf-2o7bmk（ccf2a6c。origin/main の祖先）で未コミット変更なし。origin/main を fetch して HEAD が 16a1874 と一致することを確かめ、main を origin/main に合わせてから作業した
- 実装コミット: 2c6c89614d1e2d29fe508d835f532828022a2c5e（main）
- 未コミット変更・競合・指示同士の矛盾: なし
- 自動生成の測定レポート: reports/2026-12-21-2c6c896-stage1-near-perceived-main-base.md（reports/latest.md も同じ内容に差し替え）
- 測定コマンド: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 16a18741df77bdd458e6ca8c2ff5b695d921666c --tag stage1-near-perceived`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22.23.5、CPU 4、並列度 2。4シード×8,000 Tick はしていない（指示どおり）
- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件）。今回の変更による指摘はなし
- ビルド（`./node_modules/.bin/vite build`）: 成功（dist/assets/index-O5wxYvqd.js 1,473.13 kB）
- 構造確認（`npx tsx scripts/emergence/nearPerceivedStructureCheck.ts`）: 不成立 0（下の 4章）
- 監査レポート・docs/ は書き換えていない

## 1. 実装の形

| 項目 | 基準（16a1874） | 今回（2c6c896） |
| --- | --- | --- |
| near（WorldProcesses.processReproduction） | `dist < 0.085`（世界座標の直接の距離、約518m。k なし・知覚なし） | `dist < 0.085 × k` かつ `perceivesPerson(母, 父)` かつ `perceivesPerson(父, 母)` |
| k | — | `FORCE_REFERENCE_SIDE_M / state.scale.sizeM`（AgentInteraction.ts の既存の定義と同じ式。sizeM 6100 で k=0.2623、0.085×k ≒ 136.0m） |

- k は WorldProcesses 側で既存の定数・状態から導けた（止まる条件1に当たらない）。既存の定数 `FORCE_REFERENCE_SIDE_M`（1600）は AgentInteraction.ts の中だけの const だったので、`export` を付けて WorldProcesses から読む形にした（値・式は変えていない。AgentInteraction.ts の変更はこの1語とコメントだけ）。
- 知覚は既存の InterpreterSense.perceivesPerson をそのまま使った。AgentInteraction.ts の共有ヘルパー `copresent` は非公開で、呼ぶと伴侶形成の蓄積の測定（CopresenceMeter.noteCopresentBond、経路名は「伴侶形成の蓄積（人間同士／意識直後の異種）」に限られる）を数えるため、懐胎の入口から呼ぶと別の経路の欄を汚す。そのため copresent は使わず、その中身と同じ perceivesPerson を直接呼んだ。新しい知覚・距離の仕組みは作っていない。
- 閾値 0.085、ageOk、cooldown の扱い、ensureBase の中身、懐胎の成立・進行（始まった胎は `mother.gestationTimer > 0 || conceiving` で near を再要求せず育つ）、推量（guessW）・判断24の変更は触っていない。
- 波及範囲（止まる条件2の確認）：near は processReproduction の中だけのローカル変数で、使われているのは測定段（notePairStage／noteCausal）と `near && ageOk` の分岐（始まった胎の継続判定・cooldown による先送り・ensureBase）だけ。ensureBase の呼び出し元は src 全体で WorldProcesses.ts の1か所だけ。始まった胎の進行は near を読まない（構造確認 N5・N5b）。懐胎の進行・ensureBase 以外の経路への波及はない。
  - 事実として：`near && ageOk` のとき「始まった胎（gestationTimer>0）」は分岐(1)で conceiving=true になるが、その後の進行条件 `mother.gestationTimer > 0 || conceiving` は near がなくても真なので、進行は変わらない。
- perceivesPerson は乱数・状態を書かない（Sight.sightReach の読み取りだけ）。
- 変更ファイル: src/engine/WorldProcesses.ts、src/models/AgentInteraction.ts（export のみ）、scripts/emergence/nearPerceivedStructureCheck.ts（新規）。

## 2. 測定カウンタ（今回足したもの。同じファイル WorldProcesses.ts の中だけ。判断へ戻さない）

すべて既存の noteCausal（EmergenceMeter の causal）。接頭辞は既存の pre（`ign:意識直後`／`hum`／`ign:その他の組`）。伴侶の組ごとに1Tick1回（id の小さい側の番）。

- 「伴侶:旧定義のそば（dist<0.085・kなし・知覚なし）」：旧定義なら near だった延べTick（並べるための欄）
- 「伴侶:距離内（0.085×k）」：新しい距離の内にいた延べTick
- 「伴侶:距離内で知覚が両方向なし」「伴侶:距離内で知覚が片方向だけ（母だけ知覚）」「伴侶:距離内で知覚が片方向だけ（父だけ知覚）」：新しい距離の内で、知覚で落ちた延べTick
- 既存の欄「伴侶:そばにいる」（notePairStage 段11）以降の段は、新しい near で数える
- 「ensureBase が呼ばれた件数」の専用欄はない。ensureBase の直後に必ず「拠点が整った」か「拠点不足で懐胎が延びた」のどちらか1つが数えられるので、その和が呼ばれた件数（src の呼び出し元は1か所）

## 3. 生の数字（シード1000 × 3,000 Tick、三機構すべて有効）

### 3-1. 懐胎・拠点の入口（意識直後の異種。人間同士・その他の組はすべて実走0件）

| 欄 | 旧定義の数（既存レポート、基準 2fe8da1 系） | 基準 16a1874（今回同じ環境で測定） | 今回 2c6c896 |
| --- | --- | --- | --- |
| 伴侶の組 延べTick | — | 0 | 0 |
| 伴侶:そばにいる 延べTick（near） | 102 | 0 | 0 |
| 伴侶:旧定義のそば（今回の新しい欄） | — | 欄なし | 0 |
| 伴侶:距離内（0.085×k）（新しい欄） | — | 欄なし | 0 |
| 距離内で知覚が片方向だけ（母だけ／父だけ） | — | 欄なし | 0／0 |
| 距離内で知覚が両方向なし | — | 欄なし | 0 |
| 拠点不足で懐胎が延びた | 53 | 0 | 0 |
| 拠点が整った | 0 | 0 | 0 |
| ensureBase が呼ばれた件数（上2欄の和） | 53 | 0 | 0 |
| 懐胎 延べTick | 0 | 0 | 0 |

- 「102」「53」は監査レポートに引かれた既存レポートの値（判断24より前の src）。判断24（9d70561）以降、このシードでは伴侶の組が1組も成立していない（判断24の報告 2-1：同意で成立 0、伴侶の組 延べTick 0）ので、基準・今回とも懐胎の入口に立った組がなく、新しい欄はすべて0。新しい定義が実走で効いた件数は、このシード・Tick数では測れなかった（未検証。構造確認 4章でだけ確認）。
- 新しい欄（旧定義のそば・距離内・知覚の内訳）は自動生成レポートの表には出ていない（実走0件で causal に鍵が作られないため）。数は伴侶の組0から読んだ。

### 3-2. 申し出・成立・出生（判断24の報告と並べる。意識直後の異種）

| 欄 | 判断24 報告（9d70561） | 基準 16a1874（今回同じ環境） | 今回 2c6c896 |
| --- | --- | --- | --- |
| 意識を得た | 207 | 207 | 207 |
| 蓄積の延べTick（異なる組） | 3,937（289組） | 3,937（289組） | 3,937（289組） |
| 申し出（組ごと初回） | 0 | 0 | 0 |
| 同意で成立 | 0 | 0 | 0 |
| 伴侶の組 延べTick | 0 | 0 | 0 |
| 混血出生 | 0 | 0 | 0 |
| 人間同士の出生 | 0 | 0 | 0 |

### 3-3. 世界の集計（合否にしない。生の数）

| 出所 | 人間 | 山の民 | 海の民 | 混血出生 | 人間同士の出生 | 施設 | 概念 試み/命名 | 裁き |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 基準 16a1874 | 0 | 33 | 73 | 0 | 0 | 23 | 394/2 | 7 |
| 今回 2c6c896 | 0 | 33 | 73 | 0 | 0 | 23 | 394/2 | 7 |

- 伴侶の組がないため near は一度も評価されず、世界の歩みは基準と同じ（Tick 時間の差は実行環境の揺れ）。

## 4. 構造確認（強制状態。実走の事例ではない）

`npx tsx scripts/emergence/nearPerceivedStructureCheck.ts`：不成立 0。実際の processReproduction を1回通し、ensureBase の呼び出しは直後の「拠点が整った／拠点不足で懐胎が延びた」の増分で数えた。

- N0：k = 1600 / 6100 = 0.2623。新しい距離 0.085×k = 136.0m、旧定義 0.085 = 518.5m。
- N1（約136m〜518m で双方知覚 → near でない）：山の民の母・海の民の父、300m・晴れ。母→父・父→母とも知覚 true、ensureBase 0回、「旧定義のそば」+1、「距離内」+0。成立
- N2（136m 以内で双方知覚していない → near でない）：異種の組では、海の民の耳（earM 500、霧での減り 0.08）が 136m 以内では霧でも届くため、霧の強制で「双方とも知覚しない」状態を作れなかった。人間同士の組・120m・濃い霧（双方 mist 1・場 1）で確認：知覚 false/false、ensureBase 0回、「距離内で知覚が両方向なし」+1。成立
- N3（136m 以内で片方向だけ知覚 → near でない）：異種、100m、霧（母 mist 1・父 0・場 1）。母→父 false、父→母 true、ensureBase 0回、「片方向だけ（父だけ知覚）」+1。成立
- N4（136m 以内で双方知覚 → near）：異種、100m・晴れ。知覚 true/true、ensureBase 1回、「距離内」+1。成立
- N5（始まった胎は near でなくても進む）：gestationTimer=5、300m。ensureBase 0回、gestationTimer 5→6。成立
- N5b：gestationTimer=5、100m・霧で片方向だけ知覚（near でない）。gestationTimer 5→6。成立

### 既存の構造確認への影響（基準 16a1874 と今回で実行。fixture は書き換えていない）

| 構造確認 | 基準 16a1874 の不成立 | 今回の不成立 |
| --- | --- | --- |
| familyBirthStructureCheck（processReproduction を通す） | 0 | 0 |
| baseBuildStructureCheck | 0 | 0 |
| mateConsentStructureCheck | 0 | 0 |
| birthFoodStructureCheck | 0 | 0 |
| familyReturnStructureCheck | 0 | 0 |
| wGuessForceStructureCheck | 0 | 0 |
| copresenceStructureCheck | 1 | 1 |
| attentionStructureCheck | 2（【不成立】の出現数） | 2 |
| individualStructureCheck | 1 | 1 |

- 基準から不成立のもの（copresence E3・attention 3・individual P12。判断24の報告 4章）は今回も同じ数。今回の変更で新しく不成立になった確認はない。

## 5. 未接続・失敗

- 型チェックは既存の3件で失敗（基準でも出る。今回の変更とは無関係）。
- 新しい near が実走で効いた件数（そば・知覚の内訳・ensureBase の呼び出し）は、このシード×3,000 Tick では伴侶の組が0のため0件（未検証）。構造確認でだけ確かめた。
- 異種の組で「136m 以内で双方とも知覚しない」状態は、霧の強制では作れなかった（海の民の耳の届く距離による）。遮蔽（間の地面・建物）での強制は試していない。N2 は人間同士の組で確かめた。
- ensureBase の呼び出し回数の専用欄はない（「拠点が整った」＋「拠点不足で懐胎が延びた」の和で代える）。
- ensureBase の中身（B-04）・懐胎の成立条件（G-05〜G-08）は範囲外として触っていない。
