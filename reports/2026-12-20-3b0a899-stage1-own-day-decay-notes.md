# 第1段階の追加修正（2026-12-20 その3）：tick%40 の一斉減衰の置き換えの記録と生の測定（9c030a1・3b0a899）

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。分類A（経済・産業）の残りのうち「一斉減衰（tick%40）」だけを対象
- 基準コミット: 3cda4665359eb262f0abc6430e32089cc241e969（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット: 9c030a1eeb5808b5321fec5092769ad665c82a53（置き換え）、3b0a89934db4fe5498efeb32651a2eae0ec5ad57（測定の欄の名前だけの変更。判断・世界の処理は変えていない）。どちらも main
- 生の測定レポート（自動生成）: reports/2026-12-20-3b0a899-stage1-own-day-decay-main-base.md（reports/latest.md にも同じ内容）。自動生成レポートの「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・対象の特定・置き換えの中身・構造確認・未検証）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-5xw9nn（ccf2a6c。origin/main の祖先）。指示どおり main で作業するため、origin/main（3cda466）から main を作り直して作業した
- 未コミット変更なし、競合なし。基準より後の origin/main のコミットなし（PC側・AntiGravity との二重実装は見当たらない）
- 同じ内容の既存実装：なし（基準では FoodMarket.isSavingsDayBoundary＝tick%40==0、Trade.processUnsold の tick%40==0、TradeLedger.processLedgers の tick%40==17 の一斉の薄れが残っていた）
- 指示どうしの矛盾：見当たらない。ただし対象の範囲に一つ確認の要る点がある（下の「範囲の確認が要る点」）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 3cda466… --tag stage1-own-day-decay（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 下の「人口・出生…」の表の伴侶・懐胎・出生の内訳・一巡りなどは、今回と基準の worktree でそれぞれ scripts/emergence/runOne.ts 1000 3000 all を走らせた結果（@@RESULT@@ の JSON）から読んだ。基準側の値は前回レポート（8ad9218）の値と一致した
- 4シード×8,000 Tick は実行していない
- 実行環境: Node v22.23.5、CPU 4、メモリ 15.7GB、並列度 2
- 作業の途中で pnpm install --frozen-lockfile を実行した（node_modules がなかったため。lockfile は変えていない）

## 1. tick%40 の世界の時計で進む処理（コード事実。基準 3cda466）

`grep` で `tick % 40`・`tick % FOOD_DAY_TICKS`（FOOD_DAY_TICKS＝40）・値40の間隔の定数を洗い、世界の tick の位相で全員・全件を一斉に動かすものを挙げた。

| # | 場所（基準） | 位相 | 何が減衰・減少していたか | 区分 | 今回 |
| --- | --- | --- | --- | --- | --- |
| 1 | FoodMarket.isSavingsDayBoundary → PopulationCarryingCapacity.processFoodConsumptionAndRegime の settleSavingsDay（棚卸し A-経済12） | tick%40==0 | 人間全員の時間執着 w[3]（その日の貯蓄率×0.02。使い込めば減る）、日の帳簿（dayWealthStart・daySpend・dayExemptLoss を0から開き直す） | 世界の合図で一斉 | 置き換えた |
| 2 | Trade.processUnsold（A-経済13） | tick%40==0 | 全個体の言い値の覚え priceSeen（売れ残りで×0.95、売り切れで×1.03）。売れ残りは職の実績（WorkReturns.noteMiss 'unsold'）にも入る | 世界の合図で一斉 | 置き換えた |
| 3 | TradeLedger.processLedgers の先頭（A-経済16） | tick%40==17 | 全個体の取引の覚え（ledger）の近ごろの妨害 recentObs×0.9・販売ストレス stress×0.95 | 世界の合図で一斉 | 置き換えた |
| 4 | Venues.processVenues（A-経済37 の一部） | tick%40==23 | 営みの区画（cells）の繰り返し n・sx・sy×0.85、近ごろ営んだ人（200 Tick より前）を外す、n<0.5 の区画を消す、400 Tick 使われない施設を消す | 世界の合図で一斉 | 置き換えていない（下の「範囲の確認が要る点」） |
| 5 | Languages.processLanguages（A-情報・学習7） | tick%40==11 | 1生活日以上聞いていない言葉の習熟 langSkill×0.97（0.005 未満で0） | 世界の合図で一斉（量は本人の langHeard からの経過で決まる） | 置き換えていない：分類Aの情報・学習の塊で、今回入れないことに明示されている |

40 Tick の間隔だが、世界の一斉ではない・減衰ではないもの（今回は触っていない。事実のみ）：

- Skills の recentUse・recentEarn×0.8（(tick+id)%40。本人の id でずらした位相。情報・学習／個体の塊）
- Family.readyToLeave の見直し（(id+tick)%40）、Exposure.processClothingCare（id%40 の位相）、WorkRounds.processWorkRounds（id%40 の位相）：id でずらした見直しで、減衰ではない
- CommunityPatterns:290 の tick%40==0 の行いの記録（reportDeed）、PlayerCharacters の DAY_PHASE（方針ボットの行い）：減衰ではない
- TradeLedger.processLedgers の交渉の引き金の見直し・協定の評価（tick%40==17）：減衰ではない。棚卸し A-経済17〜19（領域・協定。社会・組織の塊）なので位相は残した

### 物理として残してよいものと、合図で一斉に進めることが問題なものの分け方（コードに書いた判断）

- 減衰そのもの（w4 が貯蓄で動くこと、売れ残りで言い値の覚えが下がること、妨害の覚え・ストレスが時間で薄れること）は、本人・覚えの中の時間の流れとして残した。値（0.02、×0.95、×1.03、×0.9、×0.95）は変えていない
- 問題として扱ったのは「進むきっかけが世界の tick の位相であること」。1〜3 を、本人・覚え自身の経過で進む形にした

## 2. 置き換え（9c030a1）

| 項目 | 基準 3cda466 | 9c030a1 |
| --- | --- | --- |
| 本人の日の区切り | なし（世界の tick%40==0） | OwnDay.isOwnDayBoundary：本人が生きてきたティック a.age（AgentBehavior で本人の step ごとに1増える）が 40 の倍数の時。世界の tick は読まない |
| 1 貯蓄の日の締め | tick%40==0 に人間の食卓の繰り返しで全員 | 同じ繰り返しの中で、本人の日の区切りの時だけ settleSavingsDay（式・値は同じ） |
| 2 言い値の覚えの見直し | tick%40==0 に全個体 | processUnsold は毎 Tick 呼ばれ、本人の日の区切りの個体だけ見直す。「今日売れたか」は従来どおり tick − lastSoldTick < 40（本人の直近1生活日） |
| 3 取引の覚えの薄れ | tick%40==17 に全個体の全件を ×0.9／×0.95 | TradeLedger.fadeEntry：覚え（LedgerEntry）に fadedTick（置かれた tick）を持たせ、読む・書く時に、fadedTick から経った丸1生活日の数 d だけ ×0.9^d／×0.95^d。進めた分だけ fadedTick を進め、端数は持ち越す。読む・書く場所：entryOf（記録・協定破り・継承の書き込み）、processLedgers の引き金（個人・領域の合計）、negotiate の相手側の読み、inheritLedger の死者の覚え |
| 40 Tick ごとの一括の経路 | 3つ | なし（FoodMarket.isSavingsDayBoundary を削除。processLedgers の一斉の薄れのループを削除。processUnsold の tick%40 の判定を削除） |

- 新しい閾値・確率・割合は置いていない。1生活日（40 Tick）あたりの割合は以前と同じで、進む区切りが「世界の位相」から「本人・覚えの起点からの丸1生活日」に変わった
- 置き換えで生じる振る舞いの違い（コード事実）：
  - 創始の世代は tick 0 に生まれていて age と tick が一致するので、本人の日の区切りが以前の世界の境目と同じティックになる。後から生まれた人は、生まれたティックからの1生活日ごとになる（欄「…（世界の tick%40 の境目と同じティックだった）」で件数を分けて出した）
  - 取引の覚えは、読まれない間は値がそのまま残り、次に読まれた時に経った日数の分がまとめて掛かる。processLedgers は tick%40==17 に引き金を見るために読むので、そこで薄れが進むことがある（進む量は覚えの起点からの日数）
  - PlayerCharacters は方針ボットの年齢を書き換える（a.age を maxAge×0.3 に戻す）。方針ボットの本人の日の区切りはその時点で位相がずれる
- 測定スクリプトの scripts/ledgerReport.ts（ストレスの平均を読む）は、状態を変えずに今の値を読む TradeLedger.stressNow を使うようにした
- 置き換えが因果的に成立しなかった項目：1〜3 にはなし

## 範囲の確認が要る点（推測で決めず、置き換えていない）

- 4 Venues.processVenues の一斉の薄れ（tick%40==23）は、literal には「tick%40 の一斉減衰」に当たり、棚卸しでは A-経済37（noteActivity と processVenues の結晶化・消滅）に入っている。一方、前々回のレポート（reports/2026-12-19-03f97be-stage1-economy-humanoid-leak-notes.md）は Venues の施設の結晶を「社会・組織の塊」と書いており、今回の指示は社会・組織の塊を入れないとしている。また、薄れ・消滅は結晶化と同じ一回の処理の中にあり、工房 bench の式（今回触らない）は施設の結晶の場所に効く
- この点は「A-経済37 の区画の薄れ・施設の消滅を、今回の一斉減衰の置き換えに含めるか」という確認として残す。区画の薄れを区画自身の経過（区画の last／新しい起点）で進めること自体は、コード上は 1〜3 と同じ形でできる（因果的に成立しないわけではない）

## 変更ファイル（基準から）

- 新規: src/engine/OwnDay.ts、scripts/emergence/ownDayDecaySection.mjs、scripts/emergence/ownDayDecayStructureCheck.ts
- 変更: src/engine/FoodMarket.ts（isSavingsDayBoundary の削除）、src/engine/PopulationCarryingCapacity.ts、src/engine/Trade.ts（processUnsold）、src/engine/TradeLedger.ts（fadeEntry・stressNow・entryOf の引数）、src/models/LedgerTypes.ts（fadedTick）、scripts/ledgerReport.ts、scripts/emergence/emergenceReport.mjs（節の呼び出し）

## 型チェック・ビルド

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-D1xgIbzA.js 1,413.27 kB │ gzip: 460.26 kB）

## 測定カウンタ（シード1000 × 3,000 Tick）

すべて FamilyMeter.bumpFamily の欄（result.family.counts）。増やすのは OwnDay.noteOwnDay。判断へは戻していない。

| カウンタ（コードの欄） | 対象経路 | 増やす条件と場所 | 区別 | 3b0a899 |
| --- | --- | --- | --- | --- |
| 世界の合図（tick%40）で進んだ | 以前の 1〜3 の経路 | 経路なし（コードから削除） | 構造確認 D1・D2・D4・D6 | 0（経路なし） |
| 減衰:貯蓄の日の締め:本人の日の区切りで締めた | settleSavingsDay | PopulationCarryingCapacity の人間の食卓の繰り返しで isOwnDayBoundary の時 | 実走 | 61 |
| 同（世界の tick%40 の境目と同じティックだった） | 同上 | 上のうち tick%40==0 | 実走 | 6 |
| 減衰:言い値の覚え:本人の日の区切りで下げた（売れ残り） | Trade.processUnsold | 本人の日の区切りに、品ごとに売れ残りで ×0.95 | 実走 | 952 |
| 同（世界の tick%40 の境目と同じティックだった） | 同上 | 上のうち tick%40==0 | 実走 | 241 |
| 減衰:言い値の覚え:本人の日の区切りで上げた（売り切れ） | Trade.processUnsold | 本人の日の区切りに、品ごとに売り切れで ×1.03 | 実走 | 819（tick%40==0 と同じティックの欄は出ていない＝0） |
| 減衰:取引の覚え:覚え自身の経過で薄れた（読む・書く時） | TradeLedger.fadeEntry | 読む・書く時に丸1生活日以上経ち、recentObs か stress が0でなかった | 実走 | 8 |
| 同（世界の tick%40 の境目と同じティックだった） | 同上 | 上のうち tick%40==17 | 実走 | 1 |
| 減衰:取引の覚え:薄れた1生活日の数（計） | 同上 | 上の各件で進めた日数の合計 | 実走 | 13（うち tick%40==17 のティック 1） |

- 取引の覚えの薄れが、どの読み手（entryOf・引き金・negotiate・継承）で進んだかは経路別に数えていない：未分離
- 置き換えず残した項目：4 Venues（範囲の確認が要る）、5 Languages（今回入れないことに明示された情報・学習の塊）。どちらも以前どおり世界の tick%40 の位相で進んでいる（件数は数えていない）

## 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/ownDayDecayStructureCheck.ts

```
D1. ソース：言い値の見直し（processUnsold）・貯蓄の日の締め（settleSavingsDay の呼び出し）が世界の tick%40 を読まず本人の日の区切り（isOwnDayBoundary）で進む。processLedgers に覚えの一斉の薄れ（recentObs×0.9・stress×0.95）がない 成立
D2. 世界の tick%40==0（tick 40）・本人の日の境目でない（年齢 173）・売れ残り 49.5：言い値の覚え 0.6000→0.6000（動かない） 成立
D3. 世界の tick%40!=0（tick 41、%40=1）・本人の日の境目（年齢 160）・売れ残り：言い値の覚え 0.6000→0.5700（×0.95 の 0.5700） 成立
D4. 世界の tick%40==0・本人の日の境目でない（年齢 173）：w4 0.2151→0.2151、日の帳簿の始まり -1.000→-1.000（締めない） 成立
D5. 世界の tick%40!=0（%40=1）・本人の日の境目（年齢 160）・その日の稼ぎ1：w4 0.2151→0.2351、日の帳簿の始まり＝今の手持ち はい 成立
D6. 覚えを tick 85 に置き、世界の tick%40==17（tick 97）で processLedgers を通して読む：近ごろの妨害 1.000→1.000、ストレス 0.600→0.600（薄れない） 成立
D7. 置いてから丸1生活日（tick 125、%40=5）で読む：近ごろの妨害 0.9000（×0.9 の 0.9000）、ストレス 0.5700（×0.95 の 0.5700） 成立
D8. 置いてから3生活日と7Tick（読まずに放置）：近ごろの妨害 0.7290（×0.9^3 の 0.7290）、端数の7Tickは次へ持ち越し（起点 205） 成立
不成立 0
```

- D2〜D8 は、世界の合図の位相でも本人・覚え自身の1生活日が経っていなければ進まず、世界の位相でないティックでも自身の1生活日が経てば進むことを、実際の processUnsold・processFoodConsumptionAndRegime・processLedgers・fadeEntry を通して強制した状態で確かめたもの
- D6 の個体は processLedgers の引き金の対象（社会の個体・領域あり・塩貨）に当たるかを固定していない。D6 の「読む」は直後の fadeEntry による

### 既存の配線の構造確認を走らせ直した結果（3b0a899 の作業ツリー。9c030a1 と src は同じ）

scripts/emergence/*StructureCheck.ts の 35 本をすべて走らせた（並列2）。終了コードはすべて0。出力に「不成立」があったもの：

| スクリプト | 不成立の行 | 基準 3cda466 |
| --- | --- | --- |
| socialRemainderStructureCheck | B1・B3 | 同じ2行が不成立（基準の worktree で確認） |
| threatPerceptionStructureCheck | 「3. 飢えた海の民・記憶の場所は 1200m 先…動いた距離 11.0m」 | 同じ行が同じ値で不成立（基準の worktree で確認） |
| familyReturnStructureCheck | なし（「6b. care 不成立の夜」は行の文言で、判定は成立） | — |

- stage1EconomyStructureCheck（一巡り化・人型・漏れ4経路）、landShareStructureCheck（土地の開発度と分け前）、perceptionClosure、copresence、threatSide、childStay、familyBirth、familyReturn、fishWild ほかは不成立0

## 人口・出生・伴侶・仕事など（シード1000 × 3,000 Tick。数字は合否にしない）

| 欄 | 基準 3cda466 | 3b0a899 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 3／34／82 | 2／36／84 |
| 人間の最多（そのティック） | 3（863） | 6（2799） |
| 文明紀の終わり | 2 | 1 |
| 出生（Family）／混血出生／人間同士の出生 | 10／10／0 | 10／10／0 |
| 出生のティック | 640、858、863、1836、2065、2068、2490、2777、2822、2886 | 640、858、863、2519、2535、2546、2604、2638、2793、2799 |
| 懐胎（実行全体）／懐胎中（終了時） | 10（混血10）／0 | 10（混血10）／0 |
| 出生のあった伴侶の組（実行全体）／伴侶の組（終了時） | 9／2 | 9／1 |
| 脅威の数（終了時） | 15 | 26 |
| 亡くなった人間／人間の死因 | 7／age 4・poison 2・wound 1 | 8／age 4・poison 3・wound 1 |
| 食べられなかった食事 | 86 | 2 |
| 施設（種類別）／住まい | bellpost 12・clinic 3／7 | bellpost 10・clinic 3／3 |
| 終了時の職 | miner 5・minter 15・salt_scraper 32・farmer 1・fisher_hunter 2 | minter 14・miner 7・salt_scraper 39・forester 1 |
| 技能の対価あり（計）／市の反復 | 24／48 | 62／117 |
| 商人が交換した／商人の交換相手なし／保存の同意 | 0／0／0 | 0／0／0 |
| 一巡り（WorkReturns）／食料職の巡り（self:食料職の巡り） | 1,179／134 | 1,270／187 |
| 交換（barter:食料との交換が成らなかった） | 93 | 19 |

- 基準の欄は基準の worktree で同じ条件で測った値（自動生成レポートの基準の行と、runOne の JSON）
- 500 Tick ごとの標本の人口は 1000 Tick まで基準と同じで、1500 Tick（海の民 88→90）から分かれる。出生は 863 Tick まで同じ
- 基準と今回の差が、1 貯蓄の日の締め・2 言い値の覚え・3 取引の覚えのどれから来たかは分けて測っていない：未分離

## 未検証・未接続・失敗

- 実走で件数の少ない経路：取引の覚えの薄れは 8 件（13 日分）。どの読み手で進んだかは未分離
- 実走0件（未検証）：なし（測った欄はすべて1件以上）。ただし「言い値の覚え:上げた」の tick%40==0 と同じティックの欄は0件で、欄が出ていない
- 未接続：4 Venues の一斉の薄れ・消滅（範囲の確認が要る点）、5 Languages の言葉の衰え（今回入れないことに明示の塊）。processLedgers の交渉の引き金・協定の評価の tick%40==17 の位相（減衰ではない。社会・組織の塊）。今回入れないことに挙がった項目（商人の交換、工房 bench の式、見回りの式、三次産業の受け手の知覚判定ほか）は触っていない
- 失敗：型チェックの既存3件（基準と同じ）。それ以外のコマンドの失敗はなし
