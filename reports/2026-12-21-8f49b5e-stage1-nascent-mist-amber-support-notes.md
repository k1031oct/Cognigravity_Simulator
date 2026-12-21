# 判断26：原型・人型・意識直後の山の民を、足元の霧と周りの潮珀の結節で支える回復経路 — 実装と生の測定

- 指示: 2026-12-21 Muse の指示（判断26 の値と尺度の決定。2回の停止報告 741f047・859dea7 への回答を含む）
- 基準コミット: 859dea765888eafd5221eaba5fcc3525b91feef5（origin/main を fetch して HEAD が一致することを確認。src は 48cc0d6 と同じ）
- 作業ブランチ: main（開始時のチェックアウトは claude/happy-cerf-1l9c3j＝ccf2a6c、origin/main の祖先、未コミット変更なし。main を origin/main の 859dea7 から作って作業）
- 実装コミット: 8f49b5e47bad9ffa480cc02bd087d1ede6c3dab0（main）
- 未コミット変更・競合・指示同士の矛盾: なし
- 自動生成の測定レポート: reports/2026-12-21-8f49b5e-stage1-nascent-mist-amber-support-main-base.md（reports/latest.md も同じ内容に差し替え）
- 測定コマンド:
  - `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 859dea765888eafd5221eaba5fcc3525b91feef5 --tag stage1-nascent-mist-amber-support`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
  - `npx tsx scripts/emergence/nascentSupportWireTrack.ts 1000 3000`（今回と、基準 859dea7 の worktree に同じファイルを置いて実行）
  - `npx tsx scripts/emergence/nascentSupportStructureCheck.ts`
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22.23.5、CPU 4、並列度 2。依存は `pnpm install --frozen-lockfile --ignore-scripts`
- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）: 失敗。出たのは既存の scripts 由来の3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件。基準でも出る）。今回の変更による指摘はなし
- ビルド（`./node_modules/.bin/vite build`）: 成功（dist/assets/index-bRBF6Vu9.js 1,475.12 kB │ gzip 481.34 kB）

## 1. 変更ファイル

| ファイル | 変更 |
| --- | --- |
| src/models/AgentBehavior.ts | `supportByMistAndAmber`（新規・export）を追加し、`decideAgentTarget` の `restOnHomeGround` の直後で1 Tick に1回呼ぶ。`HOME_REST_ENERGY` を export（値 0.18 は不変）。`restOnHomeGround` の中身は変えていない |
| src/models/NascentBody.ts | `AWARENESS_TOUCH` を export しただけ（値 0.07・元の用途〈意識が満ちる判定〉は不変） |
| src/data/worldConstants.ts | `SHIOHAKU_NODE_VALUE_MAX = 26` を新設 |
| src/engine/SimulationEngine.ts・src/engine/FateAndMortalityProcessor.ts・src/models/BandStages.ts | 結節が生まれる時の上限 26 の直書きを `SHIOHAKU_NODE_VALUE_MAX` に置き換え（下限 16 は直書きのまま） |
| scripts/emergence/nascentSupportStructureCheck.ts | 構造確認（新規） |
| scripts/emergence/nascentSupportWireTrack.ts | 実走の測定（新規。基準でも同じ欄が出る） |

## 2. 実装の形

`supportByMistAndAmber(agent, state)`：

- 対象：`agent.species === 'highlander' && !inNativeMetabolism(agent)`（＝原型・人型・意識直後。現行の切り分け `inNativeMetabolism` をそのまま使う）。それ以外は何もしない
- 霧の割合：`agent.spatial.sensed` の時だけ `agent.spatial.mist`（0〜1）。sensed でなければ 0。`mistOf`・世界の霧律 `mistLevel` は使わない（関数は env を受け取らない）
- 潮珀の割合：本人の座標から直線距離（`Math.hypot`）0.07 以内の、value>0 の結節の value の合計 ÷ `SHIOHAKU_NODE_VALUE_MAX`（26）、上限 1。範囲は `MIST_AMBER_SUPPORT_REACH = AWARENESS_TOUCH`（同じ値を当てただけ）。`veinsInSight` では絞らない
- 回復 ＝ `HOME_REST_ENERGY × 霧の割合 ＋ HOME_REST_ENERGY × 潮珀の割合`、体力の上限は `restOnHomeGround` と同じ 100
- 結節の value は書かない。`field.amber` は読まない。satiety・食料・`restOnHomeGround`・`NativeMetabolism` には触らない
- 測定のみの欄（`noteCausal`、判断へ戻さない）：`nascentSupport:回復を受けたTick:<霧のみ|潮珀のみ|両方>:<genesis>`、`回復量:…`、`霧の分（切る前）`、`潮珀の分（切る前）`、`上限で切り捨てた量`、`回復なし（霧も結節もない）`

### 26 の定数化の判断（指示で報告を求められた点）
- 3か所（創世・満潮の浮上・海の民の吐き出し）の上限 26 を `SHIOHAKU_NODE_VALUE_MAX` に置き換えた。値が同じなので乱数の引き方も結果も変わらない
- 確認：基準 859dea7 の worktree に今回の src を置き、回復の呼び出し1行だけを外して `nascentSupportWireTrack.ts 1000 3000` を走らせた出力は、基準の出力とバイト単位で一致した（定数化と export は振る舞いを変えない）
- 下限 16 は今回の割合に関わらないため直書きのまま

## 3. 構造確認（`nascentSupportStructureCheck.ts`。状態を強制して関数を直接呼ぶ。実走の事例ではない）

17 項目すべて成立。

```
S1 prototype 霧0・範囲内に結節なし（0.2 先に26）: 増分 0 → 成立
S1 humanoid 霧0・範囲内に結節なし（0.2 先に26）: 増分 0 → 成立
S1 conscious 霧0・範囲内に結節なし（0.2 先に26）: 増分 0 → 成立
S2 結節 value 前 [10,20] 後 [10,20]、増分 0.270000 → 成立
S3 登り終えた山の民（genesis climbed）霧0.9・結節26が0.01先: 増分 0 → 成立
S3 海の民（genesis climbed）霧0.9・結節26が0.01先: 増分 0 → 成立
S3 人間（海の民の体を借りて species を human に）（genesis climbed）霧0.9・結節26が0.01先: 増分 0 → 成立
S4 全升の霧を1・場の潮珀を999・範囲外（0.08・0.0701 先）に結節26を置いても: 増分 0.162000（基準 0.162000）→ 成立
S5 sensed でない・足元の霧0.9・結節なし: 増分 0 → 成立／結節13あり: 増分 0.090000（期待 0.090000）→ 成立
S6 霧0.3のみ: 増分 0.054000（期待 0.054000）→ 成立
S6 結節13が0.0699（境界の内）: 増分 0.090000（期待 0.090000）→ 成立
S6 結節13が斜め（x・y各0.0494、直線0.0699：内。箱ではなく直線で測る）: 増分 0.090000（期待 0.090000）→ 成立
S6 結節13が斜め（x・y各0.06、直線0.085：外）: 増分 0.000000（期待 0.000000）→ 成立
S6 結節20+20（合計40→上限1）: 増分 0.180000（期待 0.180000）→ 成立
S6 霧1・結節26（両方）: 増分 0.360000（期待 0.360000）→ 成立
S6 霧0.2・結節6.5（両方）: 増分 0.081000（期待 0.081000）→ 成立
S6 上限：体力99.9 に 0.36 → 100（100 で切る）→ 成立
```

- S4 は、関数の引数に env（世界の霧律）がなく、`mistOf` を呼ばないことをコードで確かめた上で、全升の霧（field.mist）を 1、場の潮珀（field.amber）を 999 にし、範囲の外に結節を足しても結果が同じことを確かめた。
- S3 の人間は Tick5 の世界に人間がいないため、海の民の体を借りて species だけ human にして確かめた（確認後に戻した）。
- 対象外の個体の既存の回復経路（restOnHomeGround）はコードを変えていない（diff は呼び出しの後ろに1行足しただけ）。実走でも 1 Tick あたりの量は基準と同じ（4章）。

## 4. 実走の測定（シード1000 × 3,000 Tick、全機能ON）

`nascentSupportWireTrack.ts` は各 Tick の engine.step() の後に外から数える。回復の内訳は src の測定キー（回復の時点で数えた値）。同じ条件の再実行で内訳は一致した（決定的）。

### 対象範囲の個体数（異なる個体）

| genesis | 基準 859dea7 | 今回 8f49b5e |
| --- | --- | --- |
| prototype（原型） | 207 | 209 |
| humanoid（人型） | 207 | 209 |
| conscious（意識直後） | 207 | 208 |
| 意識直後から登り終えて 3,000 Tick 時点で生存 | 29 | 33 |
| 3,000 Tick 時点でまだ conscious | 4 | 3 |
| 原型・人型・意識直後のまま世界から消えた | 0 | 1（humanoid、最後の体力 53.2、伴侶なし。消えた理由は測っていない） |

### 回復が起きた件数と量（今回。基準はこの経路がなく 0）

| genesis | 霧のみ 件数 | 霧のみ 量 | 潮珀のみ 件数 | 潮珀のみ 量 | 両方 件数 | 両方 量 | 霧の分（切る前） | 潮珀の分（切る前） | 上限100で切った量 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prototype | 990 | 113.99 | 0 | 0 | 5,071 | 1,220.36 | 631.91 | 732.81 | 30.37 |
| humanoid | 958 | 37.74 | 0 | 0 | 6,807 | 1,278.44 | 407.16 | 1,059.06 | 150.03 |
| conscious | 1,922 | 10.82 | 0 | 0 | 16,177 | 2,247.49 | 96.18 | 2,549.10 | 386.96 |

- 「回復なし（霧も結節もない）」の件数：0。「潮珀のみ」：0。この実走では、経路を通った Tick はすべて sensed で足元の霧が 0 より大きかった（霧の値がちょうど 0 になる Tick はなかった）。
- 経路を通った延べ（件数の合計）：prototype 6,061、humanoid 7,765、conscious 18,099。外から数えた延べ Tick（prototype 6,270・humanoid 7,764・conscious 18,099）との差 prototype 209 は、生まれた Tick（sensed でない・この経路を通る前に生まれた）の数と同じ。humanoid の 1 の差は Tick の途中の genesis の切り替わりの数え方の差（未確認）。
- 意識直後の霧の分は延べ 18,099 Tick で合計 96.18（1 Tick 平均 約 0.0053）。回復のほとんどは潮珀の分。
- 外から見た「体力が前 Tick より上がった Tick」：基準 0、今回 20,484（上がった量の合計 2,017.6。他の消耗と差し引いた値）。

### 体力の分布（延べ Tick、20刻み）

| genesis | 出所 | 0-20 | 20-40 | 40-60 | 60-80 | 80-100 | 最小 | 平均 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prototype | 基準 | 0 | 0 | 0 | 1,601 | 4,609 | 64.5 | 85.4 |
| prototype | 今回 | 0 | 0 | 0 | 1,024 | 5,246 | 67.5 | 87.9 |
| humanoid | 基準 | 0 | 64 | 200 | 3,129 | 4,112 | 33.5 | 80.3 |
| humanoid | 今回 | 0 | 0 | 84 | 957 | 6,723 | 53.2 | 89.1 |
| conscious | 基準 | 14 | 124 | 615 | 11,585 | 5,545 | 1.8 | 74.8 |
| conscious | 今回 | 0 | 8 | 41 | 1,540 | 16,510 | 28.8 | 92.7 |

### 対象外の個体の既存の回復経路（restOnHomeGround、`homeRest:*` の測定キー）

| 欄 | 基準 | 今回 |
| --- | --- | --- |
| 回復を受けたTick：海の民 | 210,720 | 208,756 |
| 回復量：海の民 | 37,890.03 | 37,496.21 |
| 回復を受けたTick：山の民（登り終えた） | 63,007 | 63,407 |
| 回復量：山の民（登り終えた） | 11,341.26 | 11,413.26（1 Tick あたり 0.18 で同じ） |
| 上限で切り捨てた量：海の民 | 39.57 | 79.87 |
| 故郷の帯にいたTick：山の民（代謝の対象外） | 203 | 205（この欄は回復を受けない側として数えられ、基準と同じ扱い） |

- 世界の歩みが変わったため件数は違うが、経路の形（対象・1 Tick の量）は同じ。`nascentSupport:*` のキーに climbed の genesis は1件も出ていない。
- 既存の事実（今回の変更と無関係）：「回復を受けたTick：山の民」と「故郷の帯にいたTick：山の民」が基準でも今回でも一致しない（基準 63,007／62,804、今回 63,407／63,202）。海の民は一致。

### 拠点往復・伴侶・申し出（直近の報告と並べる）

| 欄 | B-08 報告（48cc0d6） | 基準 859dea7（src 同じ） | 今回 8f49b5e |
| --- | --- | --- | --- |
| 伴侶あり conscious の山の民（異なる個体／延べTick） | 0／0 | 0／0 | 0／0 |
| 伴侶の組の成立（partnerId が null→値の延べ） | 0 | 0 | 0 |
| ign:意識直後:伴侶成立:延べTick | 0 | 0 | 0 |
| 申し出（人間同士／意識直後の異種） | 実走0件／実走0件 | 同じ | 実走0件／実走0件 |
| 申し出の表れ（Tick×組） | 0 | 0 | 0 |
| 同意で成立（人間同士／意識直後の異種） | 実走0件／実走0件 | 同じ | 実走0件／実走0件 |
| ign:意識直後:蓄積:延べTick | 3,937 | 3,937 | 4,153 |
| ign:意識直後:蓄積（異なる組） | 289 | 289 | 335 |
| ign:意識直後:覚えた主:延べTick | 71 | 71 | 185 |
| ign:意識を得た時:主（海の民）を覚えた | 6 | 6 | 14 |
| mate:蓄積の押し出し | 429 | 429 | 442 |
| 拠点づくりを決めた／往復を始めた／採取の試み・採れた／完成 | 0／0／0・0／0 | 0／0／0・0／0 | 0／0／0・0／0 |
| 人間／山の民／海の民（3,000 Tick 時点） | 0／33／73 | 0／33／73 | 0／36／72 |
| 施設／概念 試み・命名／裁き | 23／394・2／7 | 23／394・2／7 | 17／425・7／9 |

- このシード・Tick 数では伴侶の組が成立しないため、拠点往復の入口は今回も実走で通っていない。体力の分布は上がったが、伴侶・申し出・拠点の欄は 0 のまま。

## 5. 未接続・失敗

- 型チェックは既存の3件で失敗（基準でも出る）。
- 伴侶の成立・申し出・拠点往復が 0 のため、この回復が往復の入口（ableToHaul の体力 40）に効くかは実走では確かめられていない。
- 「潮珀のみ」の経路は構造確認（S5・S6）でしか通っていない（実走 0 件）。
- 人型1体が原型・人型・意識直後のまま世界から消えた（基準 0）。消えた理由は測っていない。
- 人間数・出生数などは合否にしていない（生の数のみ）。
