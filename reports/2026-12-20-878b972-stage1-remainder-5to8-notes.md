# 第1段階の追加修正（2026-12-20 判断5〜8）：鉱山の小競り合いの局所化・場所ごとの容量の倍率外し・交換を「売った」に・親の手渡しの見積もり（未実装）、Trade.usesRaw の事実確認。記録と生の測定

- 指示: Muse の指示（2026-12-20 ユーザー判断5〜8。リポジトリ内の指示書ファイルなし）
- 基準コミット: c21523f1dab42113fb3582a8fcdf2f9805a7f22f（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 878b972875ee4a85ca4c888638e540d0d2856d66
- 生の測定レポート（自動生成）: reports/2026-12-20-878b972-stage1-remainder-5to8-main-base.md（reports/latest.md も同じ内容）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは事実の記録。評価・合否・完了判定は書かない

## 0. 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-bioyao（ccf2a6c）。ルーチンと指示の指定に従い、origin/main（c21523f）から main を作って作業した
- 未コミット変更なし、競合なし。同じ内容の既存実装：なし（c21523f の tryMiningSkirmish は世界の鉱夫数÷世界の結節数、PlaceCapacity は scaleCount、Trade.noteBarter は OwnGoods を書かない）。コミット前にもう一度 fetch し、origin/main に新しいコミットがないことを確認（PC側・AntiGravity との二重実装は見当たらない）
- 指示どうしの矛盾：見当たらない。ただし判断8は下の 4 のとおり、値（見積もりの基準額）が必要になったので実装していない
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick のみ、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定1（自動生成レポート）: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base c21523f --tag stage1-remainder-5to8`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 測定2（runOne の生の JSON）: `npx tsx scripts/emergence/runOne.ts 1000 3000 all` を今回と基準の worktree で1本ずつ（自動生成レポートと同じ値になることを人口・市の反復で照合）
- 測定3（抗争の種類別・売り買い・交換）: `npx tsx scripts/emergence/conflictTradeProbe.ts 1000 3000`（新規・測定のみ）を今回と基準の worktree（同じファイルを一時的に写した）で1本ずつ
- 構造確認: `npx tsx scripts/emergence/stage1RemainderStructureCheck.ts`（新規）、`placeCapacityStructureCheck.ts`（新しい容量の形へ）、`ownGoodsStructureCheck.ts`・`handOffStructureCheck.ts`（変更なし）。ほかに scripts/emergence の *StructureCheck.ts 54本をすべて走らせた（下の「型チェック・ビルド」）
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2（測定1は約57秒）

## 変更ファイル（基準から）

| ファイル | 変更 |
| --- | --- |
| src/engine/MiningSkirmishSense.ts | 新規。行為者の知覚による奪い合いの場（skirmishSightOf・skirmishActor）と測定の欄（接頭辞「鉱山の小競り合い:」） |
| src/engine/ConflictAndCommunityEngine.ts | tryMiningSkirmish：激しさと組を上の形へ。世界の鉱夫数・結節の総数の読みを削除 |
| src/engine/PlaceCapacity.ts | sandRoomAt・nodeRoomAt から scaleCount（populationFactor の乗算）を外す |
| src/engine/Trade.ts | noteBarter：品を渡した側・食料を渡した側を OwnGoods.noteSoldGood で「売った」に数える。測定の欄「本人の品:記録:交換で渡した:<品>」 |
| scripts/emergence/stage1RemainderStructureCheck.ts | 新規。構造確認 K5〜K8 |
| scripts/emergence/miningSkirmishSection.mjs | 新規。測定の節（emergenceReport.mjs から） |
| scripts/emergence/conflictTradeProbe.ts | 新規。測定のみ（抗争の種類別・売り買い・交換の件数） |
| scripts/emergence/emergenceReport.mjs | 上の節の接続 |
| scripts/emergence/ownGoodsSection.mjs | 「記録:売った」の定義に noteBarter を追加、「記録:交換で渡した」の定義 |
| scripts/emergence/placeCapacitySection.mjs・placeCapacityStructureCheck.ts | 容量の文面と比べる値を素の基本値へ。「世界の総数が従来の世界の上限以上でも」の強制は、従来の世界の上限（28・165）を超えるよう別の場所の数を増やした |

- 新しい値（閾値・確率・半径・倍率）：なし
- 触っていないもの：母語・発話の経路、親の手渡し（ParentHandOff。判断8・9・10）、Trade.usesRaw、脅威・biome、他の値

## 型チェック・ビルド（878b972）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any ×2）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-Dnmwxrlr.js 1,465.10 kB │ gzip: 477.71 kB）
- scripts/emergence の構造確認 54本：不成立のあったもの 5本（childBodyStay 1、individual 1、perceptionClosure 1、socialRemainder 2、threatPerception 1）。5本とも基準 c21523f の worktree で同じ行が同じく不成立（差分なし）。今回の変更による新しい不成立はない

---

## 1. 判断5：鉱山の小競り合いを、行為者の知覚できる量だけで

### 1-1. 置き換えた形

- 以前（c21523f）：`competition = min(2, miners.length / max(1, state.shiohakuNodes.length))`（世界の鉱夫数÷世界の結節の総数）。火種の足し＝鉱夫2人以上なら 0.2＋competition。起きる時は世界の鉱夫の中で最も強欲な2人（pickPair）
- 今回：
  - 鉱夫かどうかの条件は従来のまま（本人の職の働き方が market、本人の w3 > MINING_W3 か本人の鉱脈の噂の覚え）
  - 鉱夫を強欲の順（従来の pickPair と同じ並び）に見て、**本人の目に入る鉱脈**（既存の VeinSight.veinsInSight：deedSee×3）が1以上、かつ**本人がいま知覚している他の鉱夫**（既存の InterpreterSense.perceivesPerson）が1以上の最初の者を行為者とする
  - 激しさ＝min(2, (1＋知覚している他の鉱夫の数) ÷ 目に入る鉱脈の数)。上限2・足し 0.2 は従来の値のまま（量だけを局所の量へ置き換えた）
  - 行為者がいなければ火種を溜めない（従来の「鉱夫2人未満なら 0」に当たる）。火種が満ち、干潮で、行為者がいれば、行為者と、行為者が知覚している鉱夫のうち最も強欲な者が奪い合う（勝敗・奪い・半塩化は従来のまま）
- 読まないもの：世界の鉱夫の数、世界の結節の総数、populationFactor
- 残っている世界側の構造（今回の指示の範囲外として変えていない事実）：火種（state.conflictFuse.mining_skirmish）は世界に1つの溜まりのまま。行為者を選ぶ時に鉱夫の一覧（経済の範囲ごとの働く人間）を強欲の順に並べる部分は従来の pickPair の並びを使っている（並べるのに他人の w3 を読む）。これらを本人ごとにするかは指示にないので触っていない

### 1-2. 世界総数・populationFactor を読んだ回数

- 構造確認 K5a：tryMiningSkirmish の本体と MiningSkirmishSense のコードで miners.length・shiohakuNodes.length・populationFactor・scaleCount を読む箇所 0件、MiningSkirmishSense が state.shiohakuNodes・state.agents を直接読む箇所 0件（鉱脈は veinsInSight、人は perceivesPerson を通す）
- 実走での「読んだ回数」：読む行がないので数える場所がない（0）。上の構造確認で確かめた

### 1-3. 実走（測定1・3。シード1000×3,000 Tick）

| 欄（接頭辞「鉱山の小競り合い:」） | 今回 878b972 |
| --- | --- |
| 判断:見た（Tick） | 148 |
| 判断:奪い合いの場にいる行為者あり（Tick） | 52 |
| 判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick） | 96 |
| 火種は満ちたが干潮でない（Tick） | 9 |
| 起きた（件） | 6 |
| 起きた:行為者の目に入る鉱脈（計） | 84 |
| 起きた:行為者が知覚した鉱夫・本人を含む（計） | 12 |
| 起きた:激しさ（計） | 3.591 |
| 監査:相手を行為者が知覚していなかった（件） | 0 |

- 起きた6件はすべて、行為者が知覚した鉱夫は本人を含めて2人（12÷6）。目に入る鉱脈は平均14（84÷6）。激しさの平均 0.599
- 抗争の種類別（測定3、state.conflictCounts）：基準 c21523f は mining_skirmish 6・faction_strife 46・salt_riot 0・tidepool_duel 43。今回は 6・45・0・44
- 鉱夫の欄は「人間」の欄が0でも動いた：一覧は isWorkingHuman（人間と社会の担い手の山の民など）で、終了時の職は minter 10・salt_scraper 28・miner 8（基準は 12・28・13）

### 1-4. 構造確認（強制した状態。実走ではない）

```
K5a. tryMiningSkirmish の本体（コード）で世界の鉱夫の数・結節の総数・populationFactor を読む箇所：0 件 成立
K5a. MiningSkirmishSense のコードで同じものを読む箇所：0 件 成立
K5a. MiningSkirmishSense が state.shiohakuNodes・state.agents を直接読む箇所：0 件（鉱脈は VeinSight.veinsInSight、人は perceivesPerson を通す） 成立
K5a. tryMiningSkirmish が skirmishActor の結果で火種を溜める：成立
K5b. 前提：M1 は M2 を知覚 true、遠くの M3 を知覚 false、M1 の目に入る鉱脈 1
K5b. M1 の奪い合いの場：目に入る鉱脈 1、知覚した他の鉱夫 #2、激しさ 2 成立
K5b. 遠くに鉱脈 200 を足した（世界の総数 201）：激しさ 2（足す前 2） 成立
K5b. 鉱夫の一覧に遠くの者を足した：激しさ 2 成立
K5b. 目に入る鉱脈を2にした：激しさ 1 成立
K5b. populationFactor を 100 にしても：激しさ 1 成立
K5b. 行為者：#1（M1=#1。いちばん強欲な遠くの M3=#3 は場にいない）相手 #2 成立
K5c. 目に入る鉱脈がない（世界には鉱脈1）：null 成立
K5c. 知覚している他の鉱夫がいない（世界には鉱夫3）：null 成立
K5c. その時の行為者：なし 成立
```

## 2. 判断6：砂絵・潮珀結節の場所ごとの容量から populationFactor の乗算を外す

### 2-1. 実装前の形（c21523f のコード）

- src/engine/PlaceCapacity.ts：`SAND_ARTS_PER_PLACE = 5`、`NODES_PER_PLACE = 30`
- `sandRoomAt = sandArtsAt(state, place) < scaleCount(state.scale, SAND_ARTS_PER_PLACE)`、`nodeRoomAt = nodesAt(state, place) < scaleCount(state.scale, NODES_PER_PLACE)`
- scaleCount(scale, base) = max(1, round(base × populationFactor))、populationFactor = 5.5 → 区画ごとの容量は砂絵 28、結節 165
- 場所の単位は粗い場の区画（coarseIndex。16×24）

### 2-2. 変えた形

- `sandRoomAt = sandArtsAt(state, place) < SAND_ARTS_PER_PLACE`（5）、`nodeRoomAt = nodesAt(state, place) < NODES_PER_PLACE`（30）。PlaceCapacity から scaleCount の import を削除
- 呼び手（BandStages.homeStage・shedAmber、RecordedMedia.onMemoryDisplaced、FateAndMortalityProcessor の深海結晶、NativeProblems.shedBlockedAt）は変えていない。場所の単位・数え方も変えていない
- 他の容量（worldScale.scaleCount を使う野生のパッチ数・海山の民の湧き上限・脅威や鉱脈の上限・初期の海山の民など）は変えていない

### 2-3. populationFactor を読んだ回数

- 構造確認 K6：PlaceCapacity のコードで populationFactor・scaleCount を読む箇所 0件。populationFactor を 100 にしても余地の判定は同じ
- 実走での回数：読む行がないので数える場所がない（0）

### 2-4. 実走（測定2。シード1000×3,000 Tick。runOne の「場所の容量:」の欄の合計と placeCapacityTrack）

| 欄 | 基準 c21523f | 今回 878b972 |
| --- | --- | --- |
| 砂絵:描けた（2経路の計） | 45 | 44 |
| 砂絵:その場所の容量で描けなかった | 0 | 0 |
| 潮珀:吐けた | 534 | 562 |
| 潮珀:その場所の容量で吐けなかった | 0 | 0 |
| 結節:深海結晶から浮かんだ | 113 | 113 |
| 結節:浮かぶ場所の容量で浮かばなかった | 0 | 0 |
| 区画あたりの最多（全 Tick）砂絵／結節 | 2／13 | 2／19 |
| 世界の総数の最多 砂絵／結節 | 2／293 | 2／293 |

- 実走で、どの区画も新しい容量（砂絵5・結節30）に達していない（最多 2・19）。「容量で止められた」分岐は実走0件＝**未検証**。止められる形は構造確認（P1〜P4、K6）だけで確かめた
- 区画ごとの数が容量に達しないので、この変更は実走の判断を変えていない（どの Tick でも、変更前後で余地の判定は同じ真）

### 2-5. 構造確認（強制した状態。実走ではない）

```
容量（区画ごと）：砂絵 5、結節 30（素の基本値。populationFactor を掛けない）。従来の世界の上限：砂絵 28、結節 165
P0. src で sandArts.length／shiohakuNodes.length を読む行：5 件
P0. 世界の総数を上限（scaleCount）と比べる行：0 件 成立
P1. 稜線の共鳴：容量いっぱい（5）の場所 36 で描こうとした：その場所の増分 0、世界の増分 0 成立
P1. 稜線の共鳴：世界の総数 31（従来の世界の上限 28 以上）で、空きのある場所 43 で描いた：その場所の増分 1、世界の増分 1 成立
P1. 同じ場所 43 で続けて 8 回描こうとした：描けた 4 回、その場所の数 5 成立
P2. 押し出された記憶：容量いっぱいの場所 51：その場所の増分 0、世界の増分 0 成立
P2. 押し出された記憶：世界の総数 31（従来の世界の上限 28 以上）で、空きのある場所 60：その場所の増分 1、世界の増分 1 成立
P2. 同じ場所 60 で続けて 8 回：描けた 4 回、その場所の数 5 成立
P3. 潮珀：容量いっぱい（30）の場所 229（領域 tidal）で吐こうとした：その場所の増分 0、世界の増分 0、吐けなかった印（shedBlockedTick=5／今 5） 成立
P3. 潮珀：世界の総数 168（従来の世界の上限 165 以上）で、空きのある場所 234：その場所の増分 1、世界の増分 1 成立
P3. 同じ場所 234 で続けて 33 回：吐けた 29 回、その場所の数 30 成立
P4. 深海結晶：浮かぶ場所 290（x 0.180, y 0.753）が容量いっぱい：その場所の増分 0、世界の増分 0、深海記憶 400→400 成立
P4. 深海結晶：世界の総数 168（従来の世界の上限 165 以上。別の場所に）で、浮かぶ場所 290 は空き：その場所の増分 1、世界の増分 1、深海記憶 400→388.86 成立
不成立: 0
K6. PlaceCapacity のコードで populationFactor・scaleCount を読む箇所：0 件 成立
K6. 区画ごとの容量：砂絵 5、結節 30
K6. 基本値−1 の時の余地（砂絵・結節）：true・true 成立
K6. 基本値ちょうどの時の余地：false・false 成立
K6. populationFactor を 100 にしても：false・false 成立
```

## 3. 判断7：交換で相手に渡した品を、渡した側の履歴で「売った」に数える

### 3-1. 置いた形

- 交換が成る唯一の場所 Trade.noteBarter（呼び手は Trade.offerHeldRaw の「塩貨で折り合わない時の原料と食料の交換」と Trade.barterForFood の「手元の品と食料の交換」の2つ）で、
  - 品を渡した側（giver）：OwnGoods.noteSoldGood(state, giver, kind)
  - 食料を渡した側（taker）：OwnGoods.noteSoldGood(state, taker, 'food')（移った食料が 0 より多い時）
- 売り買い（Trade.noteDeal）と同じ関数で同じ欄（sold・soldKinds・最後の場所と時刻）を書く。対価の有無で区別しない。作った履歴（noteMadeGood）・Skills.noteSale・売上の勘定は変えていない
- 商人の交換（MerchantExchange）は以前から noteSeenFoodDeal→noteDeal を通り、売り手の「売った」に数えられていた（変更なし）
- 測定の欄：「本人の品:記録:交換で渡した:<品>」（品を渡した側は <品>、食料を渡した側は food）、「本人の品:記録:交換で食料が0（食料の側は数えない）」。「本人の品:記録:売った:<品>」には交換の分も入る

### 3-2. 実走（測定1・3）

- 交換の成立：基準 0件、今回 0件（測定3の barter の欄：基準は「rawShiohaku:売り込んで売れた 2」（塩貨の売り買い）と「相手が足りている 1」だけ、今回は barter の欄なし）
- 「記録:交換で渡した」：実走0件＝**未検証**。交換の経路で履歴を書く形は構造確認 K7 だけで確かめた
- 本人の品の欄（今回）：記録:作った:rawShiohaku 94、記録:売った:food 105（売り買いの food 105 件と一致）

### 3-3. 構造確認（強制した状態。実走ではない）

```
K7. Trade.noteBarter が渡した側の履歴を書く（noteSoldGood(state, giver, kind)・noteSoldGood(state, taker, 'food')）：成立
K7. （前提）T の売りに出せる食料 39.650、G の出せる道具 1、G から見た言葉 true
K7. 強制：G（artisan、塩貨0、道具1）が T（farmer、食料40、道具なし）と食料を交換（求める量 30）：得た食料 4.000、G の道具 0、T の道具 1
K7. G の履歴 tools：sold 1、job artisan、soldKinds tool 成立
K7. T の履歴 food：sold 1、job farmer 成立
K7. 作った記録は増えない（G の tools made 0、T の food made 0） 成立
K7. 塩貨は動かない（G 0→0、T 3→3） 成立
```

## 4. 判断8：親から子への手渡しの塩貨の不足 — 実装していない（事実と理由）

### 4-1. 現行コード（c21523f・878b972 とも同じ）の事実

- 内部状態を読む経路は**ある**：src/engine/ParentHandOff.coinShortOf(c) は子の内部の課題 `c.mission`（`m.route === 'buy'`、`m.target`）を読み、不足＝目標額−子の手持ち（c.wealth）とする（構造確認 K8：c.mission・m.route・m.target の3箇所）。parentHandOff は、親が子を知覚した（perceivesPerson）後にこれを呼ぶ
- 子の課題（Mission）は MissionSystem.reviewMission が立てる。`isAdultCitizen`（age/maxAge ≥ FERTILE_START_RATIO）でない者は毎回 mission を null にする。したがって現行コードでは、大人でない子の coinShortOf は常に0で、塩貨は渡らない。ParentHandOff 自体には年齢の線はない（判断10「大人でない子にも渡す・現行維持」との関係は下の質問2）
- 課題の目標額 target は MissionSystem.perceiveMissions が、本人の W・状態から決めた候補の品の値段（prices.gloves など）
- 子の振る舞いとして表に出るものの現行の持ち方：
  - 子の塩貨の量（c.wealth）：親が知覚した時に読める（指示の手がかりの例）
  - 子の身なり（hasGloves など）：既に手袋の不足の判定（glovesShortOf）で読んでいる
  - 子の「助けを求める声」（MissionSystem.callForHelp→InformationSituations.broadcastSos。骨笛。detail は課題の種類）：聞き手の記憶には残らない（InformationPropagation.wouldRemember が topic 'sos' で false）。手渡しの見直し（1生活日に1度・CARE_INTERVAL の位相）とは別の時点に起きる

### 4-2. 止めた理由

- 子の内部の課題を読まずに親が「不足の量」を見積もるには、子の手持ちと比べる**基準額**（子にいくら要ると親が見るか）が要る。現行コードにも指示にも、その基準額の定義がない
- 考えられる候補はどれも、新しい値か、指示にない方針の選択になる（下の 4-3）。指示の「新しい値・線・倍率が必要になった項目は、値を発明せず、その項目は実装せずに事実と理由を残して止める」「質問が実装を止める場合は推測で方針を決めない」に従い、ParentHandOff は変更していない

### 4-3. ユーザーの判断材料（候補。どれも実装していない）

- 候補A（子の身なりの欠け×親の覚えている値段）：親が知覚した子の身なりで欠けている品（手袋・防護具・道具・武具）について、親自身の覚えた値段 p.priceSeen − 子の手持ち。どの欠けを「子が買いたい物」と見るかの規則が新しく要る（課題の候補は子の W・濁りなど内部状態で決まっているため、同じ規則は使えない）
- 候補B（子の助けを求める声を聞いたことを手がかりに）：聞いた親が、声の種類（detail）を親の覚えた値段に直して見積もる。聞いたことを手渡しの時点まで持つための新しい記憶の欄と、その保持の長さ（新しい値）が要る
- 候補C（親の食費の確保の式を子に当てはめる）：既存の式（coinKeepOf の食費の部分：FOOD_RESERVE_DAYS × 子の1日分 × 親の覚えた食料の値段）− 子の手持ち。新しい数は要らないが、塩貨の不足の意味が「子の買う課題」から「子の食費の蓄え」へ変わる（方針の選択）。子の1日分（personalDailyFoodNeed(c)）は子の身体の値を読む
- 手袋（判断9：身に着けたものは渡さず予備だけ）・塩貨を大人でない子にも渡す（判断10）は触っていない

### 4-4. 実走

- 親から子への手渡し：シード1000×3,000 Tick で人間の出生0・子のいる社会の担い手の親の見直し0件（「手渡し:見直し:子のいる親（延べ）」0）。経路は実走0件＝未検証（基準・今回とも）

## 5. 事実確認のみ（変更なし）：Trade.usesRaw の範囲

### 5-1. 何を読むか

- src/engine/Trade.ts `usesRaw(a, kind)`：本人 a の**職の名（a.job）だけ**を読む固定の職→原料の表
  - rawShiohaku：minter
  - materials：artisan・weaponsmith・builder
  - reeds：weaponsmith
  - mistMoss：apothecary
  - herbs：apothecary・salt_scraper・bell_warden
- 本人の作った・使った履歴（OwnGoods・技能の uses）、本人の手元・仕事の一巡り、知覚は読まない。職に就いていれば、その原料を実際に使ったことがなくても「使う人」になる

### 5-2. 呼び出し元と、誰が・どの判断で使うか

| 呼び出し元 | 誰の usesRaw を、誰が使うか | 判断 | 知覚・本人の履歴との関係 |
| --- | --- | --- | --- |
| Trade.sellable(a, 原料)（Trade.ts:92） | 本人 a の職を本人が使う | 自分の仕事で使う原料は売りに出さない（売れる量0） | 本人の職の名で決まる（本人の履歴ではない） |
| Trade.accepts(state, o, 原料)（Trade.ts:634。barterForFood から） | 交換の相手 o（食料の売り手）の職を、交換を持ちかける b の側の判断に使う | 相手がその原料を受け取ってくれるか（usesRaw か、相手が覚えている売り先 freshOutlets があれば受け取る） | b は相手の職の名を読む。相手の知覚の確かめはない（相手は findSellers の売り買いの届く距離の内の売り手） |
| Trade.offerHeldRaw（Trade.ts:654） | 近くの o の職を、売り込む s が使う | 売り込む相手の候補（その原料を仕事で使う人だけ） | s は tradeReach の距離の内の相手の職の名を読む。perceivesPerson の確かめはない |
| JobDemand.seenJobSignals（JobDemand.ts:287） | 見える距離（deedSee）の内の o の職を、職を見直す a が使う | その原料の売り先として a の覚え（noteOutlet）に書く | 距離だけで、perceivesPerson の確かめはない。o の職の名から「使う原料」を表で引く |

- sellable(…, 原料) を通る間接の呼び手：Trade.findSellers（buyRawNear の売り手探し）、Trade.processUnsold（本人の売れ残り）、Trade.offerHeldRaw（売る量）、Trade.barterForFood（出せる品・量）、Trade.destroyHeld は原料を渡されない（GoodKind だけ）
- 本人の履歴や知覚を迂回する経路になっているか（コードの事実）：
  - 本人について：仕事で使う原料かどうかを、本人が実際に使った履歴ではなく職の名で決めている（sellable）
  - 他人について：accepts・offerHeldRaw・seenJobSignals の3箇所で、相手の職の名を読んで「その原料を使う人」と決めている。3箇所とも、相手をいま知覚しているかの確かめ（perceivesPerson）は通らない（距離の内であることだけ）
- scripts での使用：なし（grep で src の4箇所だけ）

## 6. 人口・出生・死因・仕事・売上（シード1000×3,000 Tick。数字は合否にしない）

| 項目 | 基準 c21523f | 今回 878b972 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 0／33／82 | 0／34／75 |
| 人間の最多（実行全体） | 0 | 0 |
| 出生（Family）／混血／人間同士 | 0／0／0 | 0／0／0 |
| 人間の死因（実行全体） | 0（人間なし） | 0（人間なし） |
| 死（種族別。threatSummary.enc.deaths）海の民／山の民 | 540／297 | 538／296 |
| うち脅威による死 海の民／山の民 | 129／24 | 121／32 |
| 伴侶の組（終了時） | 0 | 0 |
| 伴侶成立（延べ Tick）／懐胎（延べ Tick） | n/a（基準の値は取り出していない） | 1／0（自動生成レポートの「結果（伴侶の組・拠点・懐胎・出生・人間数）」） |
| 懐胎中の個体（終了時） | 0 | 0 |
| 脅威の数（終了時）／出現（実行全体） | 13／888 | 14／842 |
| 文明紀の終わり | 0 | 0 |
| 終了時の職 | salt_scraper 28、minter 12、miner 13 | salt_scraper 28、minter 10、miner 8 |
| 技能の支払いあり（skillPaid） | minter 15、salt_scraper 5 | minter 25、salt_scraper 8 |
| 技能の支払いなし（skillUnpaid） | salt_scraper 153 | salt_scraper 181 |
| 売り買いの成立（commerce.trades） | food 77、rawShiohaku 2 | food 105 |
| 市の反復（EmergenceMeter market）／対価合計 | 79／7.49 | 105／7.21 |
| 工房の反復 | 2 | 0 |
| 交換の成立（noteBarter） | 0 | 0 |
| 異種間の売り買い（commerce.crossSpecies） | 27 | 31 |
| 施設（終了時） | 27 | 22 |
| 抗争 mining_skirmish／faction_strife／salt_riot／tidepool_duel | 6／46／0／43 | 6／45／0／44 |

- 世界の歩みの差の出どころ（コードと件数から言えることだけ）：判断6は実走で容量に達した区画がなく余地の判定が変わらない、判断7は交換が0件で履歴の書き込みが起きていない。判断5の経路は実走で148回判断し6件起きた（起きた件数は基準と同じ6だが、火種の溜まり方・起きた Tick・組は変わりうる）。runOne の結果は同じコミットで2回とも同じ値（決定的）。差がどの出来事から広がったかは追っていない＝**未分離**

## 7. 未接続・未検証・失敗

- 判断8：実装していない（4 のとおり。質問1）
- 判断6の「容量で止められた」分岐：実走0件（未検証）。構造確認だけ
- 判断7の交換の経路：実走0件（未検証）。構造確認だけ
- 判断5の監査「相手を行為者が知覚していなかった」：構造上0。実走でも0
- 判断5で残した世界側の構造：火種が世界に1つ、行為者選びの強欲の並び（1-1）
- 構造確認の不成立 5本は基準でも同じ（今回の変更とは別）
- 型チェックの3件は基準でも出るもの

## 8. 質問（実装を止めた点）

1. 判断8：親が子の塩貨の不足を見積もる時の基準額をどうするか（4-3 の候補A・B・C、またはほかの形）。今回は ParentHandOff を変えていない
2. 判断10「塩貨は大人でない子にも渡す（現行維持）」：現行コードでは大人でない子は課題を持たない（MissionSystem が null にする）ので、塩貨の不足が0になり実際には渡らない。判断8の置き換えの形しだいで、大人でない子にも不足が見積もられるようになる。現行維持の意味が「ParentHandOff に年齢の線を置かない」のか「大人でない子にも実際に渡る」のかの確認が要る
