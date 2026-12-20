# 第1段階の追加修正（2026-12-20 その2）：土地の開発度と労働力の合算・分け前の置き換えの記録と生の測定（8ad9218）

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。分類A（経済・産業）のうち「土地の開発度と労働力の合算・分け前」だけを対象
- 基準コミット: 44f640b0d81ecb237e56236fee060f9e96fdf0cc（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット: 8ad9218b54ac1097d2bac285a8f489f8a75e3b04（main）
- 生の測定レポート（自動生成）: reports/2026-12-20-8ad9218-stage1-land-share-main-base.md（reports/latest.md にも同じ内容）。自動生成レポートの「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・対象の特定・置き換えの中身・構造確認・未検証）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-huh42z（ccf2a6c。origin/main の祖先）。指示どおり main で作業するため、origin/main（44f640b）から main を作り直して作業した
- 未コミット変更なし、競合なし。基準より後の origin/main のコミットなし（PC側・AntiGravity との二重実装は見当たらない）
- 同じ内容の既存実装：なし（基準では countJobLabor・updateDevelopment・deliverWorkerFood の土地の合算と分け前が残り、測定の欄「産業:世界側:…（置き換えていない）」が出ていた）
- 指示どうしの矛盾：見当たらない

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 44f640b… --tag stage1-land-share（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 基準側の「産業:世界側:…」の件数は、基準の worktree で scripts/emergence/runOne.ts 1000 3000 all を別に走らせて読んだ
- 4シード×8,000 Tick は実行していない
- 実行環境: Node v22.23.5、CPU 4、メモリ 15.7GB、並列度 2
- 作業の途中で pnpm install --frozen-lockfile を実行した（node_modules がなかったため。lockfile は変えていない）

## 対象の特定（コード事実。基準 44f640b）

棚卸し（025bb89）の A-経済・産業 1・2 と、3 のうち養殖の潮珀が読む開発度。

| 項目 | 基準のコード | 何を合算し、何を配っていたか |
| --- | --- | --- |
| A-経済1 | JobAssignment.countJobLabor（全個体の職別 workCapacity の合計）→ IndustrySupplyChainEngine.updateDevelopment（MacroTick ごと） | 世界で一つの aquacultureLevel／farmlandLevel を、世界の養殖師・農耕師＋牧畜師の労働力の合計×0.012／日で上げ、0人なら 0.01／日で下げる |
| A-経済2 | deliverWorkerFood の humansIn・landOf・landLabor・perLand（毎 Tick） | 領域ごとの人間の数（6人以上で「拓かれた土地」）で土地を決め、同じ土地・同じ職の労働力を合算し、1人分＝cultivated(合計, 上限, 世界の開発度)÷合計 を配る。漁は 1/(1+土地の漁師の労働力/10) で割る |
| A-経済3 の一部 | runPrimaryIndustry の aquaculturist | 潮珀の量に世界の aquacultureLevel を掛ける |

- 区画ごとの土地の状態そのもの（土地がどういう状態か）は基準になかった（世界で一つの値だけ）

## 置き換え（8ad9218）

| 項目 | 基準 44f640b | 8ad9218 |
| --- | --- | --- |
| 土地の区切り | 領域（人間6人以上）／入会地 | 既存の生態系・分解者層の区切り（帯域 bandAt(y) × x 方向のパッチ patchAt(x, パッチ数)）。新しい区画の大きさは置いていない（LandPlots.plotKey） |
| 開発度 | 世界で一つ（2種類）。MacroTick ごとに世界の労働力の合計で増減 | 区画ごと・種類（aqua／farm）ごと。本人が一巡り（supplyProgress が1に達した時）働いた人日×0.012 が本人のいる区画に積み上がる（LandPlots.workPlot）。荒廃は、その区画で最後に誰かが働いた次のティックからの経過を、区画を読む時に 0.01／生活日で差し引く（LandPlots.readPlot。世界が全区画を回す処理はない） |
| 養殖・畑・牧畜の取り分 | cultivated(土地の同じ職の労働力の合計)÷合計 | 本人のいる区画に残っている実り × (1−exp(−本人の人日×3.25／上限'))、上限'＝既存の上限（16／20／8）×(0.3+0.7×区画の開発度)。取った分だけ区画の残りが減る（同じ区画で先に取った人の分だけ後の人は少ない）。残りは区画の時計で 上限'／生活日 の速さで 上限' まで戻る |
| 漁 | WILD_HARVEST_PER_WORKER×人日 ÷ (1+土地の漁師の労働力/10) | WILD_HARVEST_PER_WORKER×人日。量は野生の群れの減り（harvestWildFood、手の届く帯域）だけで決まる |
| 養殖の潮珀 | 世界の aquacultureLevel | 仕上げた時に本人のいる区画の開発度（LandPlots.devHere） |
| 区画の時計を進める | なし | 人間の養殖・畑・牧畜の本人が仕事場で働いた Tick（deliverWorkerFood の atWorkNow の後。LandPlots.tendPlot） |

- 使った値はすべて既存（DEVELOPMENT_GROWTH 0.012、DEVELOPMENT_DECAY 0.01、CULTIVATION_PER_WORKER 3.25、上限 16／20／8、WILD_HARVEST_PER_WORKER 3.55）。LandPlots へ移しただけ
- 置き換えで決めたこと（コード事実として記す）：
  - 区画に残る実りの上限を「区画の1生活日の上限'」とし、戻る速さを「上限'／1生活日」とした。同じ区画・同じ1日に何人かが順に取ると、合計は以前の cultivated(合計) と同じ形の式になる（構造確認 L4：二人の合計 3.939、一度に入れた式 3.969。差は1人目の働きで開発度が上がった分）
  - 荒廃は「最後に働かれた後の放置」のティックすべてに掛かる。基準では世界に1人でも該当職がいれば荒れなかったので、夜など誰も働かない時間にも区画は荒れる（値は同じ 0.01／生活日）
  - 漁の混み合いの割り引き（FISHING_GROUNDS=10）は削除した。漁師どうしの取り合いは野生の群れの減りだけになる
- 取り分を「相手との接触・取引・記録」から決める経路は置いていない。今回の置き換えでは、取り分は本人の人日と区画の状態（他の人が先に取った残り）だけで決まり、相手との接触・取引・記録を取り分の決定に使う因果がコード上に見当たらなかったため（取った後の売り買い・渡し・自給は既存の経路のまま）
- 置き換えが因果的に成立しなかった部分：なし（区画の状態を持たせたので、取り分・潮珀とも区画から決まる）
- 外したもの：JobAssignment.countJobLabor、IndustrySupplyChainEngine の updateDevelopment・cultivated・landLabor／perLand／humansIn／SETTLED_LAND_HUMANS・FISHING_GROUNDS・preserveFoodPerTick の未使用の引数（jobs・totalLabor）、EcosystemState の aquacultureLevel／farmlandLevel（plots に置き換え）
- scripts/emergence/emergenceReport.mjs の 667 行目の固定の文面（以前の指示の説明。「FISHING_GROUNDS=10・土地ごとの混み合い…は変えていない」）は書き換えていない。今のコードとは合わない文面として残っている

## 変更ファイル（基準から）

- 新規: src/engine/LandPlots.ts、scripts/emergence/landShareSection.mjs、scripts/emergence/landShareStructureCheck.ts
- 変更: src/engine/IndustrySupplyChainEngine.ts、src/engine/JobAssignment.ts、src/engine/WorkSettlement.ts（養殖の読んだ情報の欄の名前）、src/models/EcosystemGrid.ts、scripts/emergence/runOne.ts（landPlots の要約を出す）、scripts/emergence/emergenceReport.mjs（節の呼び出し）、scripts/emergence/stage1EconomySection.mjs（「産業:世界側」の定義の文面）

## 型チェック・ビルド

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-COqODH32.js 1,412.47 kB │ gzip: 459.50 kB）

## 測定カウンタ（シード1000 × 3,000 Tick）

| カウンタ（コードの欄） | 対象経路 | 増やす条件と場所 | 区別 | 基準 44f640b | 8ad9218 |
| --- | --- | --- | --- | --- | --- |
| 世界が労働力を合算した | countJobLabor・landLabor | 経路なし（コードから削除） | 構造確認 L1 | 産業:世界側:MacroTick:土地の開発度の更新 300、産業:世界側:毎Tick:土地ごとの同じ職の労働力の合算と分け前 2,950（Tick） | 0（経路なし） |
| 世界が式で分け前を配った | cultivated÷合計・漁の割り引き | 経路なし（コードから削除） | 構造確認 L2 | 上と同じ 2,950 Tick（合算と分け前が同じ欄） | 0（経路なし） |
| 土地:本人の働きが区画の開発度に積み上がった:farm | LandPlots.workPlot | 人間の畑・牧畜の本人の一巡りで区画の開発度が増えた時 | 実走 | （欄なし） | 10 |
| 土地:本人の働きが区画の開発度に積み上がった:aqua | 同上（養殖） | 同上 | 実走 | （欄なし） | 実走0件（未検証。養殖師がいなかった） |
| 土地:本人の働いた分と区画の残りから取り分が決まった:farmer | LandPlots.workPlot | 人間の農耕師の一巡り | 実走 | （欄なし） | 10（取り分の量の計 8.82） |
| 同 :aquaculturist／:herder | 同上 | 同上 | 実走 | （欄なし） | 実走0件（未検証） |
| 土地:放置の間に区画の開発度が荒れた（区画の時計で読んだ時） | LandPlots.readPlot | 区画を読んだ時に放置の分で下がった | 実走 | （欄なし） | 3 |
| 土地:漁:本人の人日で野生から獲った（土地の漁師の合算なし） | deliverWorkerFood の fisher_hunter | 漁師の一巡り | 実走 | （欄なし） | 124（fishWild:採れた量（計） 基準 26.98 → 47.08） |
| 産業:一巡り:読んだ情報:本人のいる区画の開発度 | runPrimaryIndustry の養殖の潮珀 | 養殖師の一巡りの仕上げ | 実走 | （欄は「世界の開発度」） | 実走0件（未検証） |

- 「土地:取り分0…」は0件だった（欄が出ていない）
- 終了時の区画（最後の文明紀）：farm の区画3つ、開発度の最大 0・平均 0（働かれた後に放置で荒れ切っていた）
- 「本人が自分の働き・接触・記録から取り分を決めた件数」：取り分は本人の働き（人日）と区画の残りから決まり、接触・記録は使っていないので、件数は上の「取り分が決まった」の farmer 10 だけ。接触・記録から決めた件数は経路なし

## 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/landShareStructureCheck.ts

```
L1. ソース：世界の職別労働力の合算（countJobLabor）・土地ごとの労働力の合算（landLabor/humansIn）・世界で一つの開発度（aquacultureLevel/farmlandLevel・updateDevelopment）がない 成立
L2. ソース：合計で割る分け前（cultivated(合計)÷合計・漁の 1/(1+土地の漁師/10)）がない・区画の取り分（LandPlots）は他の個体を読まない 成立
L3. 開発度0の区画で本人が1人日：取り分 2.509（本人の人日と区画の残りからの式 2.509）、区画Aの開発度 0→0.012、別の区画Bは 触れられていない 成立
L4. 同じ区画・同じティックの二人：先 2.509、後 1.430（後は残りから）。合計 3.939（合計労働を一度に入れた式 3.969） 成立
L5. 別の区画で他の二人が5人日ずつ働いた時の本人の取り分 2.5093、他に誰も働かない時 2.5093 成立
L6. 開発度0.5の区画を1生活日放置：0.4900（同じティックにもう一度読んでも 0.4900） 成立
L7. processEcologyAndSupply：本人の潮待ち草 +0.8952（他の区画に二人いる時）、+0.8952（一人の時）、本人の区画の開発度 0.0036 成立
L8. 養殖の潮珀：開発度0の区画で仕上げ +0.0000、開発度1の区画で仕上げ +0.0375 成立
```

- L7・L8 は世界側の合算・配分の経路がない状態で、実際の processEcologyAndSupply を通して本人の取り分・開発度・潮珀が進むことを強制した状態で確かめたもの。養殖（aqua）は実走0件なので、L8 が唯一の確認

### 既存の配線の構造確認を走らせ直した結果（8ad9218）

| スクリプト | 不成立 |
| --- | --- |
| stage1EconomyStructureCheck（前回の一巡り化・人型・漏れ4経路） | 0 |
| perceptionClosureStructureCheck | 0 |
| copresenceStructureCheck | 0 |
| threatSideStructureCheck | 0 |
| childStayStructureCheck・familyBirthStructureCheck | 0 |
| familyReturnStructureCheck | 0（「6b. care 不成立の夜」は行の文言で、判定は成立） |
| fishWildStructureCheck | 0 |
| socialRemainderStructureCheck | B1・B3 の2行が不成立（基準・前回レポートでも同じ2行が不成立） |

## 人口・出生・伴侶・仕事など（シード1000 × 3,000 Tick。数字は合否にしない）

| 欄 | 基準 44f640b | 8ad9218 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 2／33／81 | 3／34／82 |
| 人間の最多 | 3 | 3 |
| 文明紀の終わり | 1 | 2 |
| 出生（Family）／混血出生／人間同士の出生 | 15／15／0 | 10／10／0 |
| 伴侶の組（終了時）／懐胎中（終了時） | 2／0 | 2／0 |
| 脅威の数（終了時） | 10 | 15 |
| 人間の死因 | age 12・wound 1 | age 4・poison 2・wound 1 |
| 施設／住まい | 17／6 | 15／7 |
| 終了時の職 | minter 16・weaponsmith 1・salt_scraper 37・miner 12 | miner 5・minter 15・salt_scraper 32・farmer 1・fisher_hunter 2 |
| 技能の対価あり（計）／市の反復 | 81.0／149 | 24／48 |
| 商人の交換／保存の同意 | 0／0 | 0／0 |
| 一巡り（WorkReturns） | 1,325 | 1,179 |
| 食料職の巡り（self:食料職の巡り） | 166 | 134 |

- 基準の欄は基準の worktree で同じ条件で測った値（自動生成レポートの基準の行と、03f97be のレポートの値）
- 基準と今回の差（文明紀の終わり 1→2、出生 15→10、市の反復 149→48 など）が、開発度の区画化・取り分の物理化・漁の割り引きの削除のどれから来たかは分けて測っていない：未分離

## 未検証・未接続・失敗

- 実走0件（未検証）：養殖（aquaculturist）・牧畜（herder）の取り分と開発度、養殖の潮珀が区画の開発度を読む経路（構造確認 L8 のみ）、取り分0の件
- 未接続：取り分を相手との接触・取引・記録から決める経路（因果がコード上に見当たらず、置いていない）。今回入れないことに挙がった項目（一斉減衰 tick%40、商人の交換、工房 bench の式、見回りの式、三次産業の受け手の知覚判定ほか）は触っていない
- 失敗：型チェックの既存3件（基準と同じ）。それ以外のコマンドの失敗はなし
