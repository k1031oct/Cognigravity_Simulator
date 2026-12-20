# 第1段階の追加修正（2026-12-20）：霧水の世界で一つの在庫を場所ごとの在庫へ（1f74765）の記録と生の測定

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。残りの設計判断項目の2番目「霧水の世界で一つの在庫（kirimizuStock）を場所ごとの在庫へ置き換える」（新しい設計を伴う作業として許可）。基本原則「社会は人物から、物理現象は空間から」
- 基準コミット: bed768066ef9d9ea0b4415b4423e418dad4ea9d9（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 1f7476565298613113b35ffb30b42d347503dc06
- 生の測定レポート（自動生成）: reports/2026-12-20-1f74765-stage1-kirimizu-places-main-base.md（reports/latest.md にも同じ内容）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・設計・構造確認・未検証・未分離）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-naugun（ccf2a6c。origin/main の祖先）。指示とルーチンの指定に従い、origin/main（bed7680）から main を作り直して作業した
- 未コミット変更なし、競合なし。実装のコミット前にもう一度 fetch し、origin/main が bed7680 のままであることを確かめた
- 同じ内容の既存実装：なし（bed7680 では state.kirimizuStock が世界で一つ。HumanBehavior の注記にも「場所ごとの在庫の新しい設計が要る」と残っていた）。リモートの他のブランチ（claude/happy-cerf-naugun・claude/project-thread-1kml06）は基準より古く、場所ごとの在庫は見当たらない（PC側・AntiGravity との二重実装は見当たらない）
- 指示どうしの矛盾：見当たらない
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base bed7680… --tag stage1-kirimizu-places（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 構造確認: npx tsx scripts/emergence/kirimizuPlacesStructureCheck.ts（新規）。霧水・神殿に触れる既存の構造確認4本（childBodyStay・oneJudgment・socialOrg・venueOwnTime）を基準と今回の両方で走らせ、「不成立」の数を比べた（下の「5.」）
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/KirimizuPlaces.ts（新規）：場所ごとの在庫の入口（kirimizuPlaceOf・kirimizuAt・takeKirimizuAt・giveKirimizuAt・condenseAndEvaporateByPlace・表示専用の kirimizuDisplayTotal）
- src/engine/KirimizuMeter.ts（新規）：測定の欄（接頭辞「霧水在庫:」。FamilyMeter.bumpFamily）
- src/models/WorldState.ts：kirimizuStock を消し、kirimizuPlaces（384区画。各区画に初期値50）と createKirimizuPlaces
- src/data/worldConstants.ts：KIRIMIZU_PLACE_INITIAL（50）・KIRIMIZU_CONDENSE_CAP（160）・KIRIMIZU_GIFT_CAP（180）・KIRIMIZU_CONDENSE_MIST（0.4）。どれも従来の式の中の数値の写し
- src/engine/FateAndMortalityProcessor.ts：世界の凝結・蒸発の3行を condenseAndEvaporateByPlace の呼び出しへ
- src/models/BandStages.ts（mistStage）：山の民の恵みを本人のいる場所の在庫へ。「残した経路:11 …世界の在庫へ霧水を足した」の欄は消えた（経路がなくなった）
- src/models/HumanBehavior.ts：神殿に着いた時、その神殿の立つ場所の在庫だけを読み・減らす。「残した経路:11 …着いて世界の在庫を読んだ」の欄は消えた
- src/engine/LearningCountermeasures.ts（drink_mist_water）：神殿に着いている時、その神殿の立つ場所の在庫だけを読み・減らす
- src/repositories/SimulationHistoryRepository.ts：履歴の欄 kirimizuStock は表示専用の合計（下の「1-4」）
- scripts/emergence/kirimizuSection.mjs（新規）・emergenceReport.mjs（節の接続、霧水の節の説明文の更新）・runOne.ts（終了時の場所ごとの在庫 kirimizuPlacesEnd）・individualSection.mjs（「残した経路:11」の説明文）
- scripts/emergence/kirimizuPlacesStructureCheck.ts（新規）
- scripts/speciesSocietyVerification.ts・scripts/emergence/childBodyStayStructureCheck.ts・scripts/emergence/oneJudgmentStructureCheck.ts：state.kirimizuStock = N の設定を state.kirimizuPlaces.fill(N) へ（欄が消えたため。speciesSocietyVerification の確かめは「1区画だけ 10→9、他は10のまま」に書き換えた）

## 型チェック・ビルド（1f74765）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外。新しい構造確認は node:fs を型のない動的な読み込みで使い、新しい指摘は出していない
- ビルド（npx vite build）: 成功（dist/assets/index-TWv1ae4I.js 1,449.59 kB │ gzip: 471.85 kB）

## 1. 設計

### 1-1. 在庫の単位として選んだ場所と理由

- 単位：粗い場の区画（src/models/SpaceTypes.coarseIndex。16列×24行＝384区画）。在庫は state.kirimizuPlaces[区画番号]
- 理由（コード事実とロア）：
  - 霧は、この区画ごとに場（state.space.field.mist）として持たれ、既存の placeClimate(state, x, y, env) はこの区画の霧を返す（砂絵の寿命と同じ読み口）。凝結は霧という物理現象なので、霧そのものが載っている単位に溜めると、「その場所の霧から、その場所の在庫へ」がそのまま書ける
  - 神殿（venues の kind='shrine'）は営みの繰り返しから結晶化し、使われなければ薄れて消える（Venues.ts の冒頭）。神殿を単位にすると、在庫が社会の出来事（神殿の誕生・消滅）で生まれたり消えたりし、物理現象を社会の側へ寄せることになる。また神殿のない場所で山の民が恵んだ霧水の行き先がなくなる
  - 霧のパッチ（生態系の帯）は y の帯の単位で、x の場所を持たない（同じ帯なら世界のどこでも同じ）ので、「遠くの神殿」を分けられない
  - 本人のいる場所（個人の位置）は人と共に動くので、在庫が「場所に溜まる」にならない
  - ロア（02_lore/lore_wiki.html）：人間は「高地の神殿から霧水を買って身を清める」、「空き家が増えると…霧水が自然再生する」。霧水は霧（山・高地）から生まれ、神殿で使われる。区画の在庫は、神殿が立つ場所の霧と山の民の恵みで満ち、そこに着いた人が汲む
- 神殿の在庫＝神殿の立つ区画の在庫（kirimizuPlaceOf(神殿の x, y)）。同じ区画に神殿が2つあれば同じ在庫を共有する（区画は約 1/16 × 1/24 の広さ）
- 場がまだ進んでいない時（state.space.running が false。生まれた直後・場面だけの検証）は、placeClimate が世界の霧の時計を返すので、全区画が同じ霧で凝結・蒸発する（既存の placeClimate の振る舞いのまま）

### 1-2. 既存の値の写しの対応表

| 従来（世界で一つ。bed7680） | 場所ごと（1f74765） | 値 |
| --- | --- | --- |
| 初期値 kirimizuStock: 50（WorldState:354） | 各区画の初期値 KIRIMIZU_PLACE_INITIAL | 50（384区画すべて） |
| 凝結：世界の mistLevel > 0.40 かつ在庫 < 160 で += MIST_CONDENSATION × mistLevel（FateAndMortality:319-321） | 区画ごと：その区画の霧（placeClimate）> KIRIMIZU_CONDENSE_MIST かつ区画の在庫 < KIRIMIZU_CONDENSE_CAP で += MIST_CONDENSATION × その区画の霧 | 0.40・160・0.14 |
| 蒸発：在庫 × KIRIMIZU_EVAPORATION × (1 − mistLevel)（:322） | 区画ごと：区画の在庫 × KIRIMIZU_EVAPORATION × (1 − その区画の霧) | 0.004 |
| 山の民の恵み：世界の在庫 = min(180, 在庫 + 0.1 × rawMist)（BandStages:364） | 本人のいる区画の在庫 = min(KIRIMIZU_GIFT_CAP, 区画の在庫 + 0.1 × rawMist) | 180・0.1 |
| 神殿（HumanBehavior）：在庫 > 0 なら 支払い8・在庫−1・濁り−45・w1+0.035・w3−0.030 | 着いた神殿の区画の在庫 > 0 なら同じ | 同じ |
| 神殿の代替（drink_mist_water）：在庫 ≥ 1 かつ塩貨 ≥ MIST_WATER_PRICE なら 支払い・在庫−1・濁り−45 | 着いた神殿の区画の在庫 ≥ 1 なら同じ | 同じ |

- rawMist（山の民の恵みの量）は従来どおり c.env.mistLevel（世界の霧の時計）のまま写した。恵みが起きる条件は本人の感じた霧（mist > 0.38）。量を本人のいる場所の霧（placeClimate）に変えることは指示の「値の写し」から外れるので、変えていない（事実として記す）

### 1-3. 新しい値の候補

- 新しい数値は入れていない。上の値はすべて従来の値の写し
- 候補として記す（合否には使わない）：各区画の初期値 50 は従来の世界の在庫の初期値をそのまま各区画へ写したもの。結果として初期の在庫の合計は 384 × 50 ＝ 19,200 になる（従来は世界で50）。代わりに「初期値0」や「霧の濃い区画だけ50」にする案はあるが、どれも新しい値・新しい条件になるので採っていない

### 1-4. 世界の在庫 kirimizuStock の読み手・書き手の洗い出し（基準 bed7680 → 今回）

| 場所（bed7680） | 読み/書き | 今回 |
| --- | --- | --- |
| src/models/WorldState.ts:126・354（型と初期値50） | 定義 | 消した。kirimizuPlaces（区画ごと）に置き換え |
| src/engine/FateAndMortalityProcessor.ts:319-322（凝結・蒸発） | 読み・書き | 区画ごとの condenseAndEvaporateByPlace |
| src/models/BandStages.ts:364（山の民の恵み） | 読み・書き | 本人のいる区画へ giveKirimizuAt |
| src/models/HumanBehavior.ts:149-166（神殿） | 読み・書き（到着前の確認は読み） | 着いた神殿の区画を kirimizuAt・takeKirimizuAt。到着前の確認はその区画の前後と全区画の前後 |
| src/engine/LearningCountermeasures.ts:281-303（神殿の代替） | 読み・書き（着いていない時の確認は読み） | 着いた神殿の区画を kirimizuAt・takeKirimizuAt。着いていない時の確認は全区画の前後（測定のみ） |
| src/repositories/SimulationHistoryRepository.ts:113・179（履歴の欄・CSV） | 読み | **表示専用として残した**：履歴の欄の名前 kirimizuStock はそのまま、値は全区画の合計（kirimizuDisplayTotal）。判断・行動へは戻さない |
| src/models/types.ts:305（履歴の型 HistoryRecord.kirimizuStock） | 型 | 表示専用の欄として残した |
| src/views/StatusContentRenderer.ts:39（画面の「霧水 / 砂絵 / 霧散」の表示） | 読み（履歴の latest） | 表示専用として残した（全区画の合計を表示する。場所ごとの表示は作っていない） |
| scripts/speciesSocietyVerification.ts:46・57、scripts/emergence/childBodyStayStructureCheck.ts:116、scripts/emergence/oneJudgmentStructureCheck.ts:144 | 検証の設定・確かめ | kirimizuPlaces.fill(N) へ |
| scripts/emergence/emergenceReport.mjs:502-503 | 説明文 | 場所ごとの在庫の説明へ更新 |
| 01_simulator/cognigravity_simulator_v3_4.html | 旧版の単体HTML（今のビルドに入らない） | 触っていない |

- 構造確認 K0 の結果：src で state.kirimizuStock を読み書きする行は0件、世界の状態に kirimizuStock の欄はない。src に残る「kirimizuStock」の文字列は、履歴の欄（SimulationHistoryRepository:115・181、types.ts:305）と表示（StatusContentRenderer:39）と注記（KirimizuPlaces.ts:2）だけ
- kirimizuPlaces の読み手・書き手（K0 の出力）：KirimizuPlaces.ts（読み・書きの入口）、KirimizuMeter.ts（前後の写しと比べ。測定のみ）、LearningCountermeasures.ts:294（着いていない時に、全区画の前後で減った区画があるかの確かめ。測定のみ）、WorldState.ts（定義・初期化）

## 2. 既存の自然な配線（触っていないこと）

- 神殿へ向かう条件（濁り85以上・塩貨8以上・通える神殿）、着いた時だけ効果が起きること（isAt）、買えなかった場合の代替が神殿に着いている時だけであること（venueAt＋isAt）、山の民の霧の段の行き先（mistStage の返す座標）は変えていない。変えたのは在庫の読み書きの先だけ
- 到着前の支払い・在庫減少・濁り低下の確かめ（shrine:到着前に効果が起きた）は残し、在庫は着く先の区画で比べる形にした。加えて全区画の前後を比べる欄（「神殿へ向かう途中（HumanBehavior）」）を足した
- 構造確認 K2・K3（下）で、着いていない時に支払い・在庫・濁りが動かないことを強制した状態で確かめた

## 3. 測定カウンタ（シード1000 × 3,000 Tick、1f74765）

カウンタの定義（対象経路・増やす条件と場所・実走と構造確認の区別）は、自動生成レポートの節「霧水の場所ごとの在庫（世界で一つの kirimizuStock の置き換え。2026-12-20）」に、コードの欄の名前そのままで書いた。数字の抜き書き：

| 経路 | 量（計） | 件数（計） | 起きた場所の数 | 実走/構造 |
| --- | --- | --- | --- | --- |
| 凝結 | 24,083.10 | 240,420 | 269 区画 | 実走 |
| 蒸発 | 42,505.43 | 毎Tick全区画 | 384 区画 | 実走 |
| 山の民が恵んだ | 1,580.94 | 18,353 | 192 区画 | 実走 |
| 神殿で消費された:神殿（HumanBehavior） | — | 0 | 0 | 実走0件（未検証）。構造確認 K2 |
| 神殿で消費された:神殿の代替（LearningCountermeasures） | — | 0 | 0 | 実走0件（未検証）。構造確認 K3 |
| 着いた場所の在庫がなかった（両経路） | — | 0 | 0 | 実走0件（未検証） |
| 世界の在庫を読んだ・減らした | — | 0（経路なし） | — | 構造確認 K0 |

| 経路 | 前後を比べた回数 | 着いていない場所の在庫が動いた | 実走/構造 |
| --- | --- | --- | --- |
| 山の民の恵み | 18,353 | 0 | 実走 |
| 神殿（HumanBehavior。着いた時） | 0 | — | 実走0件（未検証）。構造確認 K2 |
| 神殿へ向かう途中（HumanBehavior） | 0 | — | 実走0件（未検証）。構造確認 K2 |
| 神殿の代替（LearningCountermeasures。着いた時） | 0 | — | 実走0件（未検証）。構造確認 K3 |
| 神殿の代替に着いていない（LearningCountermeasures） | 1 | 0 | 実走（1件。理由は「神殿が世界にない」） |

- 場所ごとの量（凝結・蒸発・恵み・消費・終了時の在庫）は自動生成レポートの同じ節の「場所ごと」の表（269区画）と「行（y の帯）」の表にある
- 終了時の在庫：凝結・恵み・消費のどれも起きなかった115区画は 0.001（初期値50が蒸発した）。行ごとでは y 0.708 より下（行17〜23。海の側）の各行の合計が 0.02、y 0.000〜0.667（行0〜15）の各行の合計が 68.69〜199.47、行16（y 0.667〜0.708）が 19.77
- 山の民の恵みが最も多かった行は行10（y 0.417〜0.458。598.34）。終了時の在庫の最大は 19.02（場所ごとの表）。実行中に凝結の上限160・恵みの上限180へ達したかは数えていない（未測定）
- 実走の神殿の経路：「神殿へ向かった延べ」0、drink_mist_water の試み1件（海の民。売り手から買えず、神殿が世界にない）。この実走では神殿（shrine の施設）が結晶化していない時に代替が試みられた1件だけで、消費の経路は通っていない

### 人口・出生・死因など（数字は合否にしない。自動生成レポートから）

| 項目 | 基準 bed7680 | 今回 1f74765 |
| --- | --- | --- |
| 人間/山の民/海の民（終了時） | 5/35/75 | 5/35/75 |
| 人間の最多 | 9 | 9 |
| 文明紀の終わり | 3 | 3 |
| 混血出生／人間同士の出生 | 19／2 | 19／2 |
| 出生（Family） | n/a（基準は主要数字の表のみ） | 21 |
| 人間の死因（実行全体） | n/a（同上） | age 12、other 2、wound 2 |
| 伴侶の組（終了時）・伴侶成立（延べTick） | n/a（同上） | 5・36 |
| 懐胎（延べTick）／終了時の gestationTimer>0 | n/a（同上） | 19／0 |
| 脅威の数（終了時） | n/a（同上） | 16 |
| 施設・住まい | 22・14 | 22・14 |
| 職（終了時の人数） | — | miner 10、minter 17、salt_scraper 28、forester 1、artisan 2、weaponsmith 2、fisher_hunter 3 |
| 技能の対価あり（計）・市の反復・商人が交換した・保存の同意 | — | 142・214・0・0 |
| 商人の交換が成立した（本人の知覚・相手の申し出・本人の覚えから） | — | 実走0件（未検証） |

- 主要数字の表（自動生成レポートの冒頭）は基準と今回で全欄同じ。在庫の読み書きが神殿の消費経路を通らなかった（上）ので、霧水の在庫の変化が行動へ届く経路はこの実走では通っていない（事実）。Tick 時間：busiest1000 の中央値 基準 18.49ms／今回 18.85ms（384区画の凝結・蒸発の毎Tickの計算と測定の欄を足した分を含む。分離していない）

## 4. 構造確認（強制した状態。実走の事例ではない。scripts/emergence/kirimizuPlacesStructureCheck.ts）

```
K0. state.kirimizuStock の読み書き（src）：0 件 成立
K0. 世界の状態に kirimizuStock の欄があるか：ない 成立
K1. 霧0.9に固定した場所 24：在庫 50→70.37／霧0.1に固定した場所 200：在庫 50→24.31（200回、世界の霧の時計は 0.5 のまま） 成立
K2. 神殿（HumanBehavior）に着いている：着いた神殿の場所 199 10→9、遠くの神殿の場所 125 10→10、他に動いた場所 0、塩貨 20→11.9844、濁り 90→45 成立
K2. 神殿（HumanBehavior）へ向かうが着いていない（約 61m 手前）：着く先の場所 199 10→10、他に動いた場所 0、塩貨 20→19.9844（decideTarget の前の塩貨の溶け方の分だけ。支払い8は起きていない）、濁り 90→90 成立
K3. 神殿の代替（drink_mist_water）・神殿に着いている：結果 true、着いた神殿の場所 199 10→9、遠くの神殿の場所 125 10→10、他に動いた場所 0、塩貨 20→12、濁り 70→25 成立
K3. 神殿の代替（drink_mist_water）・神殿に着いていない：結果 false、神殿の場所 199 10→10、他に動いた場所 0、塩貨 20→20、濁り 70→70 成立
K4. 山の民（x 0.3, y 0.1）が濃い霧（0.8）で恵む：本人のいる場所 36 10→10.08（0.1×0.8＝0.08 の写し）、他に動いた場所 0 成立
K4. 山の民（x 0.7, y 0.2）が濃い霧（0.8）で恵む：本人のいる場所 75 10→10.08（0.1×0.8＝0.08 の写し）、他に動いた場所 0 成立
不成立: 0
```

- K1 は state.space.running を true にし、2区画の霧の場を毎回固定して condenseAndEvaporateByPlace を200回呼んだ（他の区画は場の値のまま。終わった後に場の値と running を戻した）
- K2 は実際の decideAgentTarget（→ decideOne → 人里の暮らしの段 → behaveHuman）を通した。K3 は executeCountermeasure（drink_mist_water）を通した（近くに霧水の売り手のいない状態）。K4 は mistStage を直接呼んだ
- K2 の「着いていない」の塩貨 0.0156 の減りは、decideTarget の判断の前の塩貨の溶け方（人間の手袋）で、在庫・支払いとは別（同じ減りが「着いている」場合の 20→11.9844 にも含まれる）

## 5. 既存の構造確認（基準と今回）

| 構造確認 | 基準 bed7680 の「不成立」 | 今回 1f74765 の「不成立」 |
| --- | --- | --- |
| childBodyStayStructureCheck | 1 | 1（同じ行「3. 夕べの濁り・W：…受けなかった」。基準でも出る） |
| oneJudgmentStructureCheck | 0 | 0 |
| socialOrgStructureCheck | 0 | 0 |
| venueOwnTimeStructureCheck | 0 | 0 |
| speciesSocietyVerification（終了コード） | 0 | 0 |

- 他の構造確認（40本ほど）は今回走らせていない（霧水・神殿に触れないもの）

## 6. 未検証・未接続・未分離

- 未検証（実走0件）：神殿（HumanBehavior）の消費・在庫切れ・到着前の比べ、神殿の代替（drink_mist_water）の消費・在庫切れ。シード1000 × 3,000 Tick では人間が神殿へ向かわず（向かった延べ0）、代替の試み1件は神殿が世界にない時だった。構造確認 K2・K3 は強制した状態で、実走ではない
- 未接続（事実）：山の民の恵みの量は世界の霧の時計（rawMist＝env.mistLevel）の写しのまま。場所ごとの表示（画面・履歴）は作っていない（履歴・画面は全区画の合計を表示専用で出す）
- 未分離：Tick 時間の差（基準 18.49ms・今回 18.85ms）のうち、区画ごとの凝結・蒸発の計算と測定の欄（毎Tick 384区画）の分は分けていない。実走で神殿が結晶化しなかった理由（施設の結晶化の条件・人間の数）は今回の変更とは別の経路で、分けていない
- 今回入れていないこと：残りの設計判断項目（伴侶成立の相互同意、言動から W を推し量る仕組み、砂絵・潮珀結節の場所ごとの容量、職→品、親から子への手渡し、出生時の w4・母語）、脅威の巣・出現・縄張り、biome、第2・第3段階、値調整、4シード×8,000 Tick、見た目・手動確認、Node/Chromium 差の調査
