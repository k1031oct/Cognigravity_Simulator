# 第1段階の追加修正（2026-12-20）：生きている親が自分の子へ手渡す行為（27272f7）の記録と生の測定

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。残りの設計判断項目の7番目「親が子へ手渡す行為を新しく置く」（新しい設計を伴う作業として許可）。基本原則「社会は人物から、物理現象は空間から」
- 基準コミット: d34bb92d4d5e5f376afd4b0bfa9197448c22bf20（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 27272f73371ac2eaabed39fbfe0eaf18555c5c20
- 生の測定レポート（自動生成）: reports/2026-12-20-27272f7-stage1-hand-off-main-base.md（reports/latest.md も同じ内容）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルには、自動生成のレポートに入らない事実（開始時の確認・設計・構造確認・未検証・未分離・質問）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-z55ozr（ccf2a6c。origin/main の祖先）。ルーチンと指示の指定に従い、origin/main（d34bb92）から main を作って作業した
- 未コミット変更なし、競合なし。同じ内容の既存実装：なし（d34bb92 では生きている親が子へ塩貨・手袋を渡す経路はなく、WorldAgent の constructor は塩貨0・素手。手袋を人へ移すのは MissionSystem の買う・作る、塩貨を人へ移すのは callForHelp・解放欲などの他人への経路だけ）。origin に main 以外の新しいコミットはなく、PC側・AntiGravity との二重実装は見当たらない
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base d34bb92 --tag stage1-hand-off（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 構造確認: npx tsx scripts/emergence/handOffStructureCheck.ts（新規）。既存の構造確認7本（placeCapacity・kirimizuPlaces・oneJudgment・mateConsent・wInference・individual・ownGoods）も走らせた（下の「5.」）
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/ParentHandOff.ts（新規）：親が子へ手渡す行為・記録の型・測定の欄
- src/engine/SimulationEngine.ts：processClothingCare の直後・processMissions の前に processParentHandOff を呼ぶ
- src/models/WorldAgent.ts：handOffs（既定は空）。constructor は変更なし
- src/engine/Exposure.ts：CARE_INTERVAL を export（値は変えていない）
- src/engine/MissionSystem.ts：FOOD_RESERVE_DAYS を export（値は変えていない）
- scripts/emergence：handOffStructureCheck.ts・handOffTrack.ts・handOffSection.mjs（新規）、runOne.ts（result.handOff）、emergenceReport.mjs（節の接続）

## 型チェック・ビルド（27272f7）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-u7l1p-Ux.js 1,458.98 kB │ gzip: 475.51 kB）

## 1. 設計（選んだ形と理由）

### 1-1. 品目

- 塩貨と手袋だけ（個体モデル項目3で残された品目）。それ以外の品目は広げていない
- 食料は含めない：既存の家族の食事・扶養の経路（PopulationCarryingCapacity：在場する家族の蓄えから食べる kinAtH、在場する親が買って食べさせる kinBuyH、familyNeed・childHungry・親が子の分を残して食べる）がある。手渡しに食料を入れると同じ子の食事に二つの経路ができるため

### 1-2. 与える判断の組み方と使った既存の信号

1生活日に1度（衣の世話 Exposure.processClothingCare と同じ間隔・位相：id % CARE_INTERVAL＝40）、社会の担い手（isSocialBeing）の親 p について、子（子の motherId・fatherId が p.id。既存の親子の持ち方）を state.agents の順に見る：

| 段 | 条件 | 使った既存の信号・定義 | 当てはまらない時 |
| --- | --- | --- | --- |
| 1 | 親が子を知覚している | InterpreterSense.perceivesPerson（衣の世話で子の身なりを読む時と同じ） | 子の今の状態（不足）を読まない。渡らない（「知覚外」） |
| 2a | 子に塩貨の不足がある | 子の「買う」課題（MissionSystem の Mission、route 'buy'）の目標額−手持ち（MissionSystem.callForHelp の need と同じ式）。知覚している家族の手元を読むのは既存の親族の知覚の持ち方（Family.readyToLeave が知覚した親の蓄えを読む、Exposure が知覚した子の衣・身のさらしを読む）に揃えた | 課題を持たない子（大人でない子。課題は大人だけに立つ）には塩貨の不足はない |
| 2b | 子に手袋の不足がある | 手袋を着けておらず、手元に細工物もない（Trade.accepts の「持っていない手袋」と同じ条件）。身に着けた手袋は見える物（WorldObjects.materialOf） | 不足なし |
| 3 | 子が親から AT_VENUE_M（60m）以内 | Venues.isAt（passOnClothing・家族の食事と同じ） | 渡らない（「不在」）。何も動かさない |
| 4a | 塩貨の余りがある | 親の確保分＝FOOD_RESERVE_DAYS（3）×（本人の1日分×purchasedFoodShare＋familyNeed）×本人の覚えている食料の値段（MissionSystem の food_security の目標と同じ式。扶養分は既存の familyNeed）＋本人の「買う」課題の目標額（食費の課題以外）。余り＝手持ち−確保分。子の不足の分まで、余りの分だけ渡す。同じ見直しで先の子へ渡した分は余りから引く | 余り0以下なら渡らない（「確保分不足」） |
| 4b | 手袋の余りがある | 親の手元の細工物（larder.wares。売る時に手袋として出す欄 Trade.sellable('gloves')）が1以上 | 渡らない（「確保分不足」）。身に着けた手袋は渡さない |

- 塩貨を渡す側・受ける側の帳簿：親は dayExemptLoss を足し、子は引く（FoodMarket.settleSavingsDay の注釈「仕送りは稼ぎにも支出にも数えない」。外した出生時の分与も、親側は dayExemptLoss、子側は dayWealthStart で同じ扱いだった）
- W・関係値による選別は置いていない（相手は本人の子だけで、callForHelp の「思考の近い者」の条件は他人へ応える時の条件なので使わなかった）

### 1-3. 手袋の扱い（親が1つしか持てない物）

- 身に着けた手袋（hasGloves）は渡さない。理由：MissionSystem は手袋のない大人に手袋の課題（「亜鉛手袋を手に入れる」）を立てる＝手袋は大人本人の必要として扱われている。着けた手袋を子へ渡せば、その場で親に同じ不足が生じる（指示の「親が自分の必要な分まで手放さない」に当たる）
- 渡すのは、親の手元にある細工物（作った・買い置き・交換で受け取った在庫。larder.wares）の1つだけ。手袋と歯車は同じ細工物の欄で、Trade も同じ欄を手袋として売り・交換に出している
- 手元の細工物を渡した時は WorkRounds.dispose(p, 'wares', 1, 'given') で一巡りの品の結末「渡した」に入れた（家族の食事で家族の手元の食料を分けた時と同じ扱い）
- 子の側は hasGloves を真にする（MissionSystem の買えた・作れた時と同じ）。保存量は（親の細工物＋親の着けた手袋＋子の細工物＋子の着けた手袋）で合う

### 1-4. 手渡しの記録の置き場

- WorldAgent.handOffs（HandOffRecord の配列）。渡した親と受けた子の両方に1件ずつ。中身は tick・fromId・toId・goods（'coin'｜'gloves'）・amount（取引台帳 TradeLedger の記録 L.log の tick・相手の id・goods・amount の持ち方に揃えた）
- 取引台帳そのものには入れていない：台帳の欄（records・ok・相手ごとの ok／stress・領域をまたぐ売り買い・協定の測定器）は売り買いの記録で、手渡しを入れると売り買いの数え方が変わるため
- 件数の上限は置いていない：1生活日に1度×子の数×品目2で本人の一生の中で閉じる。本人が亡くなれば記録も消える（ownGoods と同じ）
- 世界の集計・他人の持ち分からは渡さない（親本人の wealth・larder.wares だけを減らす）。座標は動かさない

### 1-5. 新しい値

- なし。使った値はすべて既存：CARE_INTERVAL 40（Exposure、export しただけ）、FOOD_RESERVE_DAYS 3（MissionSystem、export しただけ）、AT_VENUE_M 60m（Venues）。保存量の確かめの許容 1e-9 は測定のみ

## 2. 構造確認（強制した状態。実走の事例ではない）

npx tsx scripts/emergence/handOffStructureCheck.ts の出力そのまま：

```
H0. constructor に親の wealth×0.15 の分与・parentA?.hasGloves の複製がない：成立
H0. constructor は this.wealth = 0・this.hasGloves = false：成立
H0. 手渡しを呼ぶのは SimulationEngine の毎ティックの処理だけ（出生処理・家族処理から呼ばない）：src/engine/SimulationEngine.ts 成立
H1. 出生の前後で両親の塩貨・手袋・細工物・記録：[[40,true,0,0],[30,true,2,0]] → [[40,true,0,0],[30,true,2,0]] 成立
H1. 子：塩貨 0、手袋 false、手渡しの記録 0 件 成立
H2. 前提：母は子を知覚 true、子は母から20m（AT_VENUE_M 60m の内）true、母の確保分 1.5000、子の不足 5 成立
H2. 渡した品目 2、母の塩貨 50→45.0000、子 1→6.0000（不足の分だけ） 成立
H2. 塩貨の保存（母＋子）51→51.000000 成立
H2. 手袋：母の細工物 2→1、母の着けた手袋 true（手放さない）、子の手袋 true、手袋の数（母＋子）3→3 成立
H2. 記録：母 [[true,true,"coin",5],[true,true,"gloves",1]]、子 2 件 成立
H2. 不足が満ちた後にもう一度見ても渡らない：0 件 成立
H3. 前提：150m の子を知覚 true・在場 false、6km の子を知覚 false 成立
H3. 渡った品目 0、持ち分と記録 [[50,false,3,0],[0,false,0,0],[0,false,0,0]] → [[50,false,3,0],[0,false,0,0],[0,false,0,0]] 成立
H3. 数えた：不在（塩貨）+1、知覚外 +1 成立
H4. 母の確保分 10.2500（課題の目標 8＋本人と扶養分の食費の蓄え）。手持ち＝確保分・着けた手袋だけ：渡った 0、[[10.25,true,0,0],[0,false,0,0]] → [[10.25,true,0,0],[0,false,0,0]] 成立
H4. 手持ち＝確保分＋3：渡った塩貨 3.0000（3 だけ）、母に残る 10.2500（＝確保分）、着けた手袋は母に残る true 成立
H5. 親でない人の一覧に子を入れて呼んでも・既定の一覧（本人の子なし）でも：渡った 0／0、[[80,false,3,0],[0,false,0,0]] → [[80,false,3,0],[0,false,0,0]] 成立
H6. 課題なし・手袋ありの子：渡った 0、[[80,false,0,0],[0,true,0,0]] → [[80,false,0,0],[0,true,0,0]] 成立
H7. 位相の合うティックの processParentHandOff：子の塩貨 0→4.0000、父 60→56.0000 成立
H7. 位相の合わないティック：子の塩貨 4.0000→4.0000（動かない） 成立

全項目 成立
```

- 指示の5点との対応：在場する不足した子へ親の余りから渡り保存量が合う＝H2・H7、不在の子へは渡らない＝H3（知覚外も H3）、親の確保分を割っては渡らない＝H4、親でない人からは渡らない＝H5、出生時に自動では何も移らない＝H0・H1
- 構造確認は人間の個体で強制した。海・山の民の親子では強制していない

## 3. 測定（シード1000×3,000 Tick。数字は合否にしない）

### 3-1. 手渡し（実行全体。生レポートの「親から子への手渡し」節と同じ値）

| 欄（接頭辞「手渡し:」を除く） | 件数 | 実走／構造確認 |
| --- | --- | --- |
| 見直し:子のいる親（延べ） | 0 | 実走0件（未検証） |
| 試み:塩貨／試み:手袋 | 0／0 | 実走0件（未検証）。構造確認 H2・H3・H4 だけ |
| 成立:塩貨（件・量）／成立:手袋（件） | 0／0 | 実走0件（未検証）。構造確認 H2・H4・H7 だけ |
| 不在（塩貨・手袋）／知覚外 | 0／0 | 実走0件（未検証）。構造確認 H3 だけ |
| 確保分不足（塩貨・手袋） | 0 | 実走0件（未検証）。構造確認 H4 だけ |
| 保存：親の減少（計）／子の増加（計）／合わない件数 | 0／0／0 | 実走0件（未検証）。構造確認 H2 で一致 |
| 出生時の自動移転がないこと | — | 構造確認 H0・H1 |

- 実走で0件になった事実：この実行では、3,000 Tick のどの時点でも、motherId・fatherId を持つ個体が0人だった（1 Tick ごとに数えた別の走らせ方で確かめた：親の id を持つ個体の最大0、生きている親子の組の最大0、人間の最多0）。終了時の生レポートでも出生（Family）0・人間0人。手渡しの見直しは子のいる親にしか起きないので、経路全体が実走では一度も通っていない
- 基準 d34bb92 と今回の主要数字（人間・山の民・海の民・施設・概念・裁き・Tick 時間の人口の欄）は同じ値。手渡しの処理が一度も通らず、乱数も引かないため、世界の歩みは基準と同じになっている（Tick 時間の ms の差は計測の揺れ）

### 3-2. 人口・出生・死因・伴侶・懐胎・脅威・文明紀・仕事（今回 27272f7。基準 d34bb92 は同じ環境で測った主要数字の表）

| 項目 | 基準 d34bb92 | 今回 27272f7 |
| --- | --- | --- |
| 人間（終了時）／人間の最多 | 0／0 | 0／0 |
| 山の民／海の民（終了時） | 33／82 | 33／82 |
| 出生（Family）・混血出生・人間同士の出生 | 0・0・0 | 0・0・0 |
| 人間の死因 | 0 | 0 |
| 伴侶の組（終了時）・伴侶成立（延べTick）・懐胎（延べTick）・gestationTimer>0 の個体 | 0・0・0・0（9e686c0 のレポート。src は d34bb92 と同じ） | 0・0・0・0 |
| 脅威の数（終了時） | 13（9e686c0 のレポート） | 13 |
| 文明紀の終わり（世界の終わり） | 0 | 0 |
| 施設 | 27 | 27 |
| 概念 試み/命名 | 465/8 | 465/8 |
| 裁き | 17 | 17 |
| 職（終了時の人数） | salt_scraper 28、minter 12、miner 13（9e686c0 のレポート） | salt_scraper 28、minter 12、miner 13 |
| 技能の対価あり（計）／市の反復 | 20／79（9e686c0 のレポート） | 20／79 |
| 商人が交換した／交換相手なし／保存の同意 | 0／0／0（9e686c0 のレポート） | 0／0／0 |
| 一巡り（WorkReturns） | 1,333（9e686c0 のレポート） | 1,333 |

## 4. 因果の推測（事実と推測を分けて書く。合否・良し悪しは書かない）

- 事実：この実行には親子の組が一度も現れない（人間0人、Family の出生0、親の id を持つ海・山の民も0）
- 推測：海・山の民は出生の経路（Family の出生）を通らずに現れており（生レポートの「現れた 人/山/海」）、motherId・fatherId を持たない。したがって手渡しの経路は、このシード・この長さでは原理的に通らない。手渡しが世界の歩みに与える影響は、この測定からは何も分からない（**未検証**）
- 分離できない残り：なし（経路が一度も通っていないので、基準との差は主要数字に出ていない）

## 5. 既存の配線を戻していないことの確認

- 既存の構造確認：placeCapacity 不成立0、kirimizuPlaces 不成立0、oneJudgment 不成立0、mateConsent 不成立0、wInference 不成立0、ownGoods 不成立0、individual 不成立1（P12：霧0で知覚した受け手の W が動かない）。individual の P12 は 9e686c0 のレポートで基準 5357348 でも同じく不成立1と記録されたもの。今回の変更から来たものではない
- 今回触っていない：出生時の constructor（塩貨0・素手のまま）、死後の相続（Inheritance）・衣の受け渡し（Exposure.passOnClothing）、家族の食事・扶養（PopulationCarryingCapacity）、decideTarget、霧水の場所ごとの在庫、伴侶成立の相互同意、言動からの W の推量、砂絵・結節の場所ごとの容量、職→品の本人の履歴、MAX_RECORDS

## 6. 未接続・未検証・質問

- 実走0件（未検証）：手渡しの全欄（見直し・試み・成立・不在・知覚外・確保分不足・保存）。理由は 4. の事実（親子の組が現れない）
- 未接続：海・山の民の親子では構造確認をしていない（実走でも親子が現れない）
- 質問（実装は止めていない。設計の選び方として確認したい点）：
  1. 子の塩貨の不足を、子の「買う」課題の目標額−手持ちとして、親が子を知覚している時に読む形にした（既存の親族の知覚の持ち方に揃えた）。課題そのものは子の内側の目標なので、骨笛の助けの声（broadcastSos）など、子が表に出した信号だけに絞るべきか
  2. 身に着けた手袋は親が渡さない形にした。親が塩貨を持たない（手袋が守る物がない）時に着けた手袋を渡す、といった条件を置くべきか
  3. 大人でない子（課題を持たない子）には塩貨が渡らない。大人でない子が塩貨を要する場面は現状のコードにない（食料は親の経路、課題は大人だけ）ため、この形のままでよいか
- 範囲外として指示された件は触っていない：設計判断項目8（出生時の w4・母語）、職→品の戻り（9e686c0）で残した質問（交換で手放した品・Trade.usesRaw・JobDemand.seenJobSignals・FOOD_JOBS・売っただけの品の代金）、ConflictAndCommunityEngine.tryMiningSkirmish の「鉱夫の数 ÷ 世界の結節の総数」、場所ごとの容量への populationFactor の写し、MAX_RECORDS、脅威・biome、第2段階・第3段階、値調整、4シード×8,000 Tick、見た目・手動確認
- 測定の欄の場所：src/engine/ParentHandOff.ts の bump（FamilyMeter.bumpFamily、接頭辞「手渡し:」）。生レポートの節の欄の名前はこの文字列そのまま。終了時の記録は scripts/emergence/handOffTrack.ts
