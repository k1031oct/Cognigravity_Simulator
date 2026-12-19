# 世界側のシステムの棚卸し（e0171f3、監査のみ）

- 指示書: Muse の指示（2026-12-19 ユーザー指示「世界側のシステムとして実装されているものがないか改めて確認してほしい。基本は1次創発としたい。」第1段階の棚卸し。監査のみ。リポジトリ内の指示書ファイルなし）
- 実行した条件: main、監査のみ（シミュレーションの測定は指示されていないので実行していない）
- 基準コード: e0171f345f8e0ec2d87cc08befa10f1d9fc7fa9f（開始時に origin/main を fetch した HEAD。指示書の作成時点の値と同じ）
- 対象コミット: 基準と同じ（src の変更なし。このレポートの追加だけ）
- 開始時の作業ツリー: 未コミット変更なし、競合なし
- 変更ファイル（基準から）: reports/2026-12-19-e0171f3-world-side-systems-inventory-main-base.md（このファイルだけ）。reports/latest.md は更新していない
- 型チェック（npx tsc --noEmit）: 失敗（src 以外の scripts のエラー3件。基準のまま）

```
scripts/emergence/socialRemainderStructureCheck.ts(12,30): error TS2307: Cannot find module 'node:fs' or its corresponding type declarations.
scripts/emergence/socialRemainderStructureCheck.ts(231,18): error TS7006: Parameter 'line' implicitly has an 'any' type.
scripts/emergence/socialRemainderStructureCheck.ts(231,24): error TS7006: Parameter 'i' implicitly has an 'any' type.
```

- ビルド（npx vite build）: 成功（dist/index.html 29.14 kB │ gzip: 7.76 kB、dist/assets/index-BAPOLPCM.css 55.37 kB │ gzip: 10.60 kB、dist/assets/index-Bgyl_nul.js 1,402.11 kB │ gzip: 455.54 kB）
- 実行環境: Node v22.23.5

## 調べ方

- src/ の .ts（engine・models・data・repositories。views・viewmodels・state は表示側として、判断への読み戻しの確認にだけ使った）を、ファイル群ごとに読み取りだけで読んだ。
  - 経済・産業
  - 社会・組織
  - 脅威・空間・生死
  - 情報・学習・概念
  - 個体モデル・測定器
- 呼び出しの入口は SimulationEngine.step()（src/engine/SimulationEngine.ts:159-258）。tick ごとの順序をここで確かめた。
- 「測定専用（C）」は、書き込み先を src 全体で grep し、判断側のコードが読んでいないことを確かめたものだけに付けた。
- 行番号は基準コミット e0171f3 のもの。関数名を主な手がかりにしている。次の主要な関数は定義行を grep で照合した。
  - processPlaceGeneration（WorldLifecycleProcesses.ts:41）
  - processWorldDecayAndHealing（:110）
  - checkCultureAndFaithEmergence（:127）
  - processSocialPackets（space/SocialPackets.ts:54）
  - noteHeavyHaul（space/Load.ts:138）
  - observeEra（EraObserver.ts:73）
  - Medicine・ThreatSystem・FateAndMortalityProcessor の各関数
- 次の項目は、コードを直接開いて確かめた。
  - 隊商の被害
  - 討伐依頼の達成
  - isHunter
  - 共同体の平均位置
  - MacroTick の産業処理
  - hasLocalEconomies
  - countJobs
  - traceTrigger
  - dyingOfAge
  - speciesTraits.eaten
- 分類:
  - A：世界側のシステムとして結果を生んでいる（1次創発への置き換え候補）
  - B：世界の物理・生理として置くしかないもの
  - C：測定専用で判断に影響しないもの
  - 「A（軽）」：世界の集計ではないが、他人の内部状態を知覚なしで直接読む（全知の参照）もの
- 観点:
  - ①：世界側の集計値を、判断や結果に使う
  - ②：世界側が達成・成否・被害・報酬を判定する
  - ③：世界側が目標・行き先・関係・所属・職を直接決める（種別による因果の切り替えを含む）
  - ④：定期の一括処理、全体リセット、全体の再配分

## 過去に「範囲外」として名前が挙がった項目の現状（コード事実）

| 項目 | 現状 |
| --- | --- |
| MacroTick の産業集計 | 有る。IndustrySupplyChainEngine.ts:143-159 が `tick % ECOLOGY_MACRO_TICK(10)` のたびに次を順に回す：updateDevelopment(countJobLabor) → runPrimaryIndustry / runSecondaryIndustry / runTertiaryIndustry（入力は本人の workedTicks）→ 全働き手の workedTicks=0。workedTicks は HumanBehavior.ts の markWork で数える。下の A-経済 1〜6 に入れた |
| 固定の職場 | 定数座標の職場の表は無い。ただし式で決まる職場が有る：<br>・field 系：y は JOBS[].workY（固定）、x は homeX+((id%7)-3)×120m（HumanBehavior.ts:365-376）<br>・workshop の bench：工房、集まり場+50m、住まいのいずれか（:342）<br>・spot：住まい+id×120m（:372）<br>・spotC：集まり場+id×40m（:394）<br>・patrol：集まり場±sin(tick)（:379-385）<br>A-個体 8 に入れた |
| 実体への在場 | 在場を判定する単一の仕組みは無い。各所でそれぞれ距離で判定している：<br>・祭り・市：Gatherings.ts:161、領域半径×0.6+40m<br>・討伐：依頼地点から250m<br>・採取の依頼：60m<br>・隊商の護衛：200m<br>・掟を刻む：BeliefMissions.ts:118<br>・発掘：WorldObjects.ts:209<br>・施設：Venues.isAt:121<br>抗争の鎮圧（傭兵）と一揆の鎮圧（衛兵）では在場を見ていない |
| 隊商の被害判定 | 有る。SocietySystem.ts:333-355 moveCaravans。世界が直接動かす隊商（c.x/c.y）から120m以内に退却していない脅威がいるとき：<br>・200m以内に護衛（escortIds）がいれば、世界が th.hp を 0.8×combatPower×(武具なら1.5) 減らす<br>・護衛がいなければ、積荷を品目ごとに毎tick 5% 減らし、その分を th.fed に移す<br>護衛本人の知覚・判断は通らない |
| 討伐依頼の達成判定 | 有る。SocietySystem.ts:137-151 followTasks。標的の脅威が消えたか退却中で、引き受け手の誰かが依頼の地点（q.x/q.y。脅威の今の位置ではない）から250m以内にいれば達成、いなければ失敗。誰が倒したかは問わない |
| 護衛の報酬の支払い判定 | 有る。SocietySystem.ts:367-376 finishCaravan → completeQuest:115-126 → QuestBoard.ts payQuest:93-114 / rewardTakers:126-139。<br>・隊商が着いた時点で、生きている引き受け手が1人でもいれば達成。そばにいるかは見ない（370行は生死だけで絞る）<br>・預かり金から仲介の手数料を引き、等分して払う |
| 共同体の構成員の現在位置の平均 | 有る。CommunityPatterns.ts:157-163 processCommunities。平均 cx/cy から near×4 より離れれば共同体を抜ける |
| 共同体の蓄え・集まりの合計の再計算 | 共同体（Community 型、CommunityPatterns.ts:55-64）の蓄えの合計を再計算する処理は無い（共同体は蓄えを持たない）。似た集計は次のとおり（下の各表に入れた）：<br>・組織の本拠＝構成員の住まいの平均<br>・集落の中心＝住まいの平均<br>・祭りの懐の合計（Gatherings.ts:102）<br>・領域の1人あたり食料（OrganizationSystem.ts:774-775）<br>・PlayerCharacters の領域食料平均 |
| 全体需要からの職の配分 | 無い。<br>・職は reviewJobs（JobAssignment.ts:160-246）で、本人の見直しの日（(tick+id)%20）に本人の合図（seenJobSignals）・値段の覚え・技能から選び直す<br>・countJobs（JobAssignment.ts:87）は呼び出し元が無い<br>・ただし世界全体の職別労働力の合計 countJobLabor（:96-102）は、土地の開発度と分け前に使われている（A-経済 1, 2） |
| 地域別の経済（LocalEconomy） | 働いていない。syncLocalEconomies（LocalEconomy.ts:200）が常に hasLocalEconomies=false にし、true にする箇所は無い。forEachEconomy は fn を絞り込みなしで1回呼ぶだけ |

## 分類 A：世界側のシステムとして結果を生んでいるもの

各行の書式は「名前と場所／入力／決めること／受け手／1次創発へ置き換えるのに要るもの」。

### A-経済・産業

| # | 観点 | 名前と場所 | 入力 | 決めること | 受け手 | 置き換えに要るもの |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ①④ | updateDevelopment（IndustrySupplyChainEngine.ts:409-419）＋countJobLabor（JobAssignment.ts:96-102） | 世界全体の職別 workCapacity の合計 | 世界で一つの aquacultureLevel / farmlandLevel の増減 | 世界の結果（下の2と3へ） | 区画ごとの開発度と、そこで働いた個人の作業の積み上げ |
| 2 | ① | deliverWorkerFood の土地の合算と分け前（同:217-245, 275-291） | 領域ごとの人間の数（6人以上で「拓かれた土地」）、同じ土地・同じ職の労働力の合計、世界の開発度 | 養殖・農耕・牧畜の1人分＝cultivated(合計,上限,開発度)÷合計。漁は 1/(1+土地の漁師/10)。量は式で決まり、生態系を減らさない | 世界の結果（本人の蓄え） | 区画ごとの土地の状態と、その場所を使う個人どうしの物理的な取り合い |
| 3 | ②④ | runPrimaryIndustry（同:425-463） | 本人の workedTicks（OwnedStock.workShare:300）、世界の開発度 | 10tickごとに原料をまとめて蓄えへ入れる。潮珀・苔・シダ・アシは式から湧く。forester / fisher は harvestProduct を全帯域で呼び、本人の位置を使わない | 世界の結果 | 働いたその時その場所で、手の届くパッチから採ること |
| 4 | ④ | runSecondaryIndustry（同:469-528） | 本人の手元の原料、値段の覚え、workedTicks | 10tickごとに一括で加工する（塩貨の鋳造、道具、霧水、武具） | 世界の結果 | 工房にいる各tickで加工を進めること |
| 5 | ③④ | runTertiaryIndustry（同:536-598） | 見える範囲の働く人間 | 酒場は受け手の energy+12・noise−6、語りは noise 減、傭兵は rebellion 減。受け手は選ばず、10tickごとに一括 | 世界の結果（受け手の状態） | 受け手が来る・聞く・食べると選ぶ行為と、その場の作用 |
| 6 | ④ | workedTicks の一斉リセット（同:158） | なし | MacroTick ごとに全働き手を0にする | 3〜5の入力 | 本人の作業の記録の中で一巡りを閉じること |
| 7 | ③ | 商人の交換（deliverWorkerFood、同:293-315） | 見える範囲の非人間の蓄え | 蓄えの半分まで、0.5塩貨/単位の固定値で移す。相手の同意なし | 世界の結果 | 相手側の売る判断（Trade と同じ交渉） |
| 8 | ③ | 非人間の食料職の種族分岐（同:263-270）、shareFor / countsAsWorker / isWorkingHuman（JobAssignment.ts:39-79）、nativeWayScore / SPECIES_ORIGIN_W（同:47-55, 212-225） | 種族、FOOD_JOBS 表、種族ごとに固定した起源の W | 海の民の漁は自分が食べる。山の民の食料職は何も生まない。非人間は「種族の営み」の点が職の点以上なら職を離れ、role を種族名に書き換える | 個人の判断と世界の結果 | 食べられる物を身体の性質として持ち、職ラベルと種族による分岐をやめること。本人が経験した暮らしの成果との比較 |
| 9 | ③ | 家庭の塩漬け（preserveFoodPerTick、同:370） | 全働き手の workCapacity | 毎tick、全働き手の生食料を自動で保存食へ移す | 世界の結果 | 本人が塩漬けを選び、手間・塩・時間を払う行為 |
| 10 | ① | familyNeed / childHungry の付け替え（PopulationCarryingCapacity.ts:228-241） | 全個体の motherId / fatherId と、子の必要量・満腹度（距離を問わない） | 子の1日分を親の familyNeed に加える。childHungry を立てる。読み手：食べる時に残す量（:253）、売れる量（Trade.ts:79）、自給に出るか（SelfProvision.ts:85-86）、懐胎（gestationRate） | 個人の判断 | 親が子の空腹を見た・聞いたという知覚の記憶 |
| 11 | ① | lastFedHumans（PopulationCarryingCapacity.ts:390） | 人間の数（世界の合計） | 記録する。ThreatSystem.ts:135（foodSmell の分母）と :168（prosperity。30人以上で特異点獣が来る）が読む | 世界の結果 | 獣が知覚した人の数・匂い |
| 12 | ④ | settleSavingsDay の一斉実行（PopulationCarryingCapacity.ts:378 → FoodMarket.ts:34-49） | その日の本人の稼ぎと支出 | tick%40==0 に全員一斉に w[3] を動かす | 個人の W | 本人ごとの日の区切り |
| 13 | ④ | processUnsold（Trade.ts:520-533） | 各個体の lastSoldTick と売れ残り | tick%40==0 に全員一斉に priceSeen を ×0.95 / ×1.03 し、職の実績にも入れる | 個人の判断 | 売れ残りを本人が知ったその場での更新 |
| 14 | ② | destroyHeld（Trade.ts:541-551。ConflictAndCommunityEngine.ts:228-230 から呼ぶ） | 世界全員の手持ち | 騒ぎの場と関係なく、id 順に職人の品を壊す | 世界の結果 | 騒ぎの場所にあった品だけを物理的に壊すこと |
| 15 | ③ | buyFeast（Trade.ts:557-581。Gatherings.ts:149 から呼ぶ） | 地点の周りの売り手の売れる量と言い値 | 売り手の同意・在場なしに id 順で買い取る | 世界の結果 | 主催者と売り手の個別の売り買い |
| 16 | ④ | processLedgers の一斉減衰（TradeLedger.ts:309-319） | 全員の ledger | tick%40==17 に一斉に recentObs×0.9、stress×0.95 | 個人の判断 | 時刻つきの記憶を、読む時に薄れさせること |
| 17 | ①③ | 領域としての交渉の引き金（TradeLedger.ts:353-396。traceTrigger は TradeTrace.ts:40-52） | 領域の住人全員の ledger の合計（ok / obs / recent / loss） | 引き金を引くか。交渉役（治める人、いなければ stress 最大の住人） | 世界の結果 | 住人が不満を伝え合い、代表が知ったことによる判断 |
| 18 | ①② | negotiate の受け入れ判定（TradeLedger.ts:436-527） | 相手領域の住人全員の ledger のうち、こちらについての合計、過去の協定破り、領域の関係値 | 受け入れか拒否か、塩貨1の移転、協定、rel.status を neutral→trade（:519-522。隊商の入口） | 世界の結果 | 相手方の代表が自分の記憶と、聞き取った声だけで判断すること |
| 19 | ①② | 協定の評価（TradeLedger.ts:398-413） | 世界全体の領域ペアの統計 L.pairs、協定の preRate | 協定の強さの回復、交渉者の pactLearned=true | 個人の判断 | 交渉者が自分で見た妨害の前後比較 |
| 20 | ②① | noteIncidentObstruction / noteViolation（TradeLedger.ts:292-306, 196-221） | 協定の有無、ハッシュ | 揉め事の8割を「協定で収めた」として無効にする。協定破りで強さを削り、尽きれば関係値を下げて neutral に戻す | 世界の結果 | 当人どうしの和解の行為と、破りを知った人の反応 |
| 21 | ①（軽） | obstructs / crossDealBlocked / carryExcluded（TradeLedger.ts:256-289） | 領域どうしの関係値と war（世界の値）、恨み、ハッシュ | 締め出すか | 世界の結果 | 領域の値ではなく、host 本人の経験で決めること |
| 22 | ③ | inheritLedger（TradeLedger.ts:530-546） | 死者の ledger、相続人の言葉の理解 | 不在の相続人にも取引の覚えを分ける | 個人の判断 | 相続人が書かれた記録を読む行為 |
| 23 | ② | processWorkRounds / closeLot（WorkRounds.ts:227-251, 184-221） | 本人の workLots と手元の量 | 足りない分を「失った」、作り終えて120tick経てば「売れ残り」として閉じる。いちばん多い行き先で ok を判定する | 個人の判断（returnFactor → 職選び） | 本人が品の行方に気づいた時の評価。世界の閾値で区切らないこと |
| 24 | ④ | processHarvesting の一括（Harvesting.ts:469-490） | 全個体 | tick%10==5 に、薬の使用・装備の損耗・採取・作る・買うをまとめて行う | 世界の結果 | 本人の tick ごとの選択として行うこと |
| 25 | ① | driftPrices と harvest.prices / goodPrices（Harvesting.ts:422-443） | 全社会個体の pouch / crafted の合計、その回の世界全体の不足・売上 | 素材と品の世界共通の時価。読み手：tripUrge（:159-166）、targetScore（:200）、buyMaterial（:265, 278）、buyGoodFromMaker（:403） | 個人の判断と結果 | 個人ごとの値段の覚えと交渉（Trade と同じ） |
| 26 | ②③ | goHarvest（Harvesting.ts:206-235） | 本人の帯域、ハッシュ | 出かけると決めた時点で、移動なしに生態系から即時に採る | 世界の結果 | 採取地まで歩くこと |
| 27 | ③ | buyMaterial / buyGoodFromMaker（Harvesting.ts:275-304, 402-419） | 範囲内の持ち主 | 25の世界の時価で、相手の同意なしに移す | 世界の結果 | 相手の売る判断 |
| 28 | ③ | inheritOnDeath の相続人の選定と分配（Inheritance.ts:81-192） | 世界全員から子・伴侶・同居者を探す、死者の位置からの在場者 | 塩貨・蓄えを在場者で均等に分ける。いなければ Estate を残す | 世界の結果 | 遺族や居合わせた人が自分で持ち去る行為 |
| 29 | ③（軽） | processEstates（Inheritance.ts:198-268） | 遺物、近くの人 | 5tickごとに、60m以内で最も近い人が自動で全部持ち帰る | 世界の結果 | 見つけた人の拾う判断 |
| 30 | ②（軽） | settleLoans（DesireWealth.ts:137-164） | 借り手の wealth を距離を問わず読む | 即時の返済、期限切れなら半分の取り立て | 世界の結果 | 会って取り立て・返済する行為 |
| 31 | ③（軽） | display（DesireWealth.ts:83-108） | 見る者の人数 | 振る舞いの塩貨を見る者全員に均等割りする（:101） | 世界の結果 | 受け取る行為 |
| 32 | ③ | reviewConstruction（Construction.ts:92-147、tick%20==13） | venueFor、持ち主の手元の材、大工の contacts | 材を持ち主の蓄えから距離を問わず現場へ移す（:123）。持ち主を知っている大工に a.task を直接書き込む（:144。大工の同意なし） | 世界の結果と、大工の行き先 | 材を運ぶ行為、大工が依頼を聞いて受けるかを決めること |
| 33 | ② | complete（Construction.ts:149-181） | builderIds | 手間賃を等分する（大工がいなければ持ち主へ戻す）。venue.built=true | 世界の結果 | 持ち主が支払う行為 |
| 34 | ①③ | noteRouteSuccess と commerce.routeOk（Carrying.ts:606-619） | 同じ道での全員の運び売りの成功の通算 | 3回以上なら、本人の成功が少なくても a.carrier=true | 個人の役割 | 道の成功を見聞きした記憶 |
| 35 | ① | tryMarket の買い手の判定（Carrying.ts:383-386） | 全個体の trip（市へ荷を持って向かう人）を世界全体から探す | 買い手として出かけるか | 個人の判断 | 知覚だけ（sawSellerAt のような） |
| 36 | ② | finish / stay の成否判定（Carrying.ts:431-445, 565-587） | 売れた割合≥40%、塩貨が増えたか | 成功か失敗か。noteRound、carrySuccess、demandAt | 個人の判断 | 本人の評価 |
| 37 | ①④ | noteActivity と processVenues の結晶化・消滅（Venues.ts:126-150, 178-209、tick%40==23） | 250m の区画ごとに全員の営みの回数を集計、利用者を数える | 施設の誕生と消滅。venueFor を通して次が読む：JobDemand.ts:302、Construction の wantsToBuild（:56-71）、HumanBehavior の工房位置（:342） | 個人の判断 | 個人が「そこに人が集まる」と覚えた場所の記憶 |
| 38 | ①③ | gatherPlace（Venues.ts:56-96） | 所属領域の中心、2km以内の領域の中心、なければ1km以内の全社会個体の住まいの重心 | 集まり場の位置 | 個人の行き先（tryMarket、見張り、仕事場） | 本人が知っている集まり場の記憶 |
| 39 | 軽 | 他人の内部を直接読むもの：<br>・pruneDemand（JobDemand.ts:209-224。相手の懐）<br>・pickSpot（SelfProvision.ts:116-122。家族の foodSpots）<br>・sourceFor（Carrying.ts:156-170。家族の foodSource）<br>・lend（DesireWealth.ts:111-134。他人の mission）<br>・isCarrierNow（BaseBuilding.ts:240-264。伴侶の状態）<br>・deathPlaceForgetFactor（DecomposerEngine.ts:168-177。世界の死に場所） | 他人の内部状態 | 需要の失効、行き先、貸すか、運ぶ役、忘れる長さ | 個人の判断 | 会って聞く・見る行為の記憶 |

### A-社会・組織・制度

| # | 観点 | 名前と場所 | 入力 | 決めること | 受け手 | 置き換えに要るもの |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ①④ | 抗争の火種 fuseLit（ConflictAndCommunityEngine.ts:101-109、20tickごと :74） | 経済圏全体の人数・偏り（採掘者÷鉱脈、二派の偏り、貧困層、決闘者） | 火種が1を超えたら抗争 | 世界の結果 | 個人どうしの遭遇と、恨み・欲の蓄積から衝突が起きる経路 |
| 2 | ①② | 採掘権の小競り合い（同:147-183） | 経済圏全体の採掘者のうち w3 が上位の2人（距離を見ない） | 勝敗、富30%の移転、塩化+20、消耗 | 世界の結果 | 同じ鉱脈に居合わせた2人が、各自で争うと判断すること |
| 3 | ①② | 拝海派と仰山派の衝突（同:185-246） | 派閥の分類、組、経済圏全体の傭兵・護衛の人数 | 鎮圧の成否（傭兵が1人いれば成功。在場は見ない）、destroyHeld、傭兵3人に出どころの無い +3（:236） | 世界の結果 | その場にいた傭兵の介入判断と、実際の破壊行為 |
| 4 | ①② | 塩一揆（同:248-300） | 経済圏の平均の富、貧困層の人数、怒りの合計、衛兵の人数 | 成功なら富裕層（場所を問わない）から30%を没収・分配。失敗なら首謀者を saltLevel=100・energy=0 にし、像を置く | 世界の結果 | 集まる・襲う・守るという個人の行為 |
| 5 | ①② | 潮だまりの決闘（同:302-329） | 経済圏全体の決闘候補のうち濁りが上位の2人 | 勝敗、濁りの減り、消耗、恨みの消去 | 世界の結果 | 居合わせと、当人どうしの選択 |
| 6 | ②④ | recordConflict（同:111-136） | 抗争の参加者 | 火種を0に戻す、生活効果を一括で掛ける（LifestyleFeedback）、領域間の揉め事の数 | 世界の結果（外交の関係値へ） | 個人の体験から更新すること |
| 7 | ③④ | 共同体の取り込みと組織への所属の付与（OrganizationSystem.ts:236-293。reviewOrganizations:196-214 は100tickごと） | 共同体の構成員、c.type、kindAptitude、住まいの平均 | a.orgId の付与、移籍、合流、結成 | 個人の所属（会費・税・民兵・信念型ミッションに効く） | 本人が加わる・抜けると判断すること |
| 8 | ②④ | 小さい組織の解散（同:345-372） | 人数 | 解散し、金庫を等分する | 世界の結果 | 構成員の離脱の積み重ね |
| 9 | ①② | 長の選定と跡継ぎ争い（同:376-442） | 構成員の W の平均・標準偏差、zeal、年齢、偉業 | 長、争いの勝敗（energy/100+点）、分派の振り分け | 世界の結果と所属 | 構成員それぞれの支持と、当人どうしの対決 |
| 10 | ① | 信念型の決定 setLeader（同:444-456） | unitStats（住人の W の平均・標準偏差） | org.creed（信念型ミッションの種類） | 世界の結果 | 長の判断 |
| 11 | ④③ | 会費・相互扶助・傭兵の賃金（同:469-489） | 構成員全員 | 一律の率で徴収、最も貧しい人から給付、団員に均等に賃金 | 世界の結果 | 支払いと給付を個人が判断すること |
| 12 | ③ | 信仰組織による引き入れ（同:491-512） | 本拠の領域の未所属者の drawnTo | orgId の付与、W[1]+0.02 または noise−5 の直接書き込み | 個人の所属と内部状態 | 本人が加わると判断すること |
| 13 | ④ | 調停教による火種の減衰（同:514-517） | 火種 | 見直しごとに一律 ×0.85 | 世界の結果 | 調停者の行為 |
| 14 | ①③ | 統治の成立と長老会（同:606-639） | 領域の人数、貴族の家、住人の年齢・同調性・W[1] の順位 | 統治の形、長の任命 | 世界の結果 | 住人の支持の積み重ね |
| 15 | ①② | 支配者の交代と奪取（同:584-604, 641-695） | 組織の人数、金庫どうしの比較 | 長老会から領主への移行など | 世界の結果 | 当人どうしの行為 |
| 16 | ④ | 徴税（同:697-709） | 住人全員（場所を問わない） | 率に応じた徴収、領主制なら反逆心を加算 | 世界の結果 | 徴税者が出向き、住人が払う行為 |
| 17 | ① | 救済と守りの契約（同:711-745） | 空腹（satiety<30）の住人。位置・知覚は見ない | 救済の分配、傭兵団との契約と報酬 | 世界の結果 | 見た人の判断 |
| 18 | ①② | 外交の関係値と状態の移行（同:805-842 と updateStatus:844-892） | 領域間の揉め事の件数、運んだ量、beliefDrift、memoryDrift（Relations.ts:150-159。住人の関係の平均）、wearyShare | 関係値。戦争・同盟・講和への移行 | 世界の結果 | 統治者の判断と交渉 |
| 19 | ①③ | 交易の隊商の派遣量（同:898-908） | 1人あたりの食料の差 | 送る量の割合、dispatchCaravan | 世界の結果 | 送り手の判断 |
| 20 | ①② | 戦の小競り合い（同:911-957） | 政体の住人から職・体力の順で選んだ戦い手（前線にいるかは見ない）、体力の合計、武具の数 | 勝敗、消耗、略奪と分配、不満 | 世界の結果 | 戦場に居合わせた個人どうしの戦闘 |
| 21 | ④ | 依頼の見直し（SocietySystem.ts:81。20tickごと、位相7） | — | reviewRequests を呼ぶ | — | — |
| 22 | ② | 討伐依頼の達成（SocietySystem.ts:137-151） | 上の表を参照 | 達成か失敗か、報酬 | 世界の結果 | 倒した・追い払ったことを本人が知って報告し、依頼主が確かめる過程 |
| 23 | ②③ | 採取の依頼の達成（SocietySystem.ts:154-175） | 60m以内への到着と経過時間 | 資材を何も無いところから生成し、建築現場・雇い主・依頼主の手元へ遠隔で入れる | 世界の結果 | 実際に採り、運び、手渡すこと |
| 24 | ③① | 隊商の派遣（SocietySystem.ts:201-294） | 領域の住人 | 率いる人（商人の最小 id、いなければ体力最大の人）、場所を問わない食料の買い集め、務めの割り当て、契約団員2人の護衛割り当て（:273-278） | 個人の務めと行き先 | 本人が率いる・護衛すると判断すること、売り手の売る判断 |
| 25 | ②③ | 隊商の移動・被害・到着（SocietySystem.ts:303-332, 333-355, 359-413、sellCargo:424-456） | 上の表を参照 | 隊商は率いる人の位置と無関係に進む。被害の判定。着けば行き先の住人へ場所を問わず売る。2往復で街道 | 世界の結果 | 荷を運ぶ人の移動そのものと、道中で脅威を知覚した人の行為 |
| 26 | ②（報酬） | 護衛の報酬（finishCaravan → completeQuest → payQuest / rewardTakers） | 上の表を参照 | 支払い | 世界の結果 | 依頼主が到着を見て払うこと |
| 27 | ③ | 討伐依頼の発出 postFromWitnesses（QuestBoard.ts:168-221） | 脅威から threatSee 以内で最も近い大人（距離だけ。知覚は見ない） | 依頼主、報酬（組織の金庫から出す場合あり）、依頼の地点 | 世界の結果 | 目撃者本人が依頼すると判断すること |
| 28 | ③ | 掲示板の開設・維持・閉鎖（QuestBoard.ts:224-259） | 仲介屋の富 | 費用、手数料率、領域の依頼の結びつけ | 世界の結果 | 仲介屋本人の判断 |
| 29 | ① | 依頼の引き受け acceptByChoice（QuestBoard.ts:262-306） | 掲示板があれば、領域の住人全員が依頼を知っている扱い（:274）。無ければ依頼主の今の位置が hear 以内か（知覚は見ない） | 引き受け手の登録、需要の記憶、務めの割り当て | 個人の判断（情報は世界が配る） | 掲示板を見に行く・聞くという知覚 |
| 30 | ② | 期限切れと返金（QuestBoard.ts:117-123, 145-161） | 期限 | 不満、預かり金の返金 | 世界の結果 | — |
| 31 | ①③ | 祭りの開催 tryFestival（Gatherings.ts:94-126。20tickごと、位相11） | 共同体の構成員の不満の平均と懐の合計、組織の金庫 | 開くか、全員からの徴収、主催者、参加者（距離・情報を見ない） | 世界の結果 | 主催者が決めて知らせ、聞いた人が来ること |
| 32 | ①③ | 市の開催 tryBazaar（Gatherings.ts:66-92） | 買い手の人数 | 開く人（w3 の最大）、費用、参加者 | 世界の結果 | 同上 |
| 33 | ③ | 行き先の付与 open（Gatherings.ts:128-154） | 参加者 | 全員に、領域の中心付近を行き先とする務めを割り当てる。宴の食料の購入 | 個人の行き先 | 同上 |
| 34 | ② | 会の進行 tickGathering（Gatherings.ts:156-183） | 在場（:161） | 人数に比例した濁り・不満の緩和、値切り×0.85、手数料（受け手を統計カウンタ bazaarTrades の添字で選ぶ :180） | 世界の結果 | 参加者どうしの個別の行為 |
| 35 | ① | 共同体からの離脱（CommunityPatterns.ts:152-170） | 構成員の平均位置（:157-163）、groupForces | 離脱 | 個人の所属 | 本人が覚えている仲間の位置・接触 |
| 36 | ③ | 芽の結成と加入、誘い invite（CommunityPatterns.ts:172-192, 223-242） | 近くの人の目的の一致 | 2人を同時に登録。誘った人の判断だけで相手を構成員にする | 個人の所属 | 相手側の応じる判断 |
| 37 | ① | 類型の再分類 classifyCommunity（CommunityPatterns.ts:106-135） | 構成員の富・血筋・自律性の平均、職の割合 | c.type。コメント（:58）は「因果に関わらない」とするが、OrganizationSystem.ts:237-291 で組織の kind になり、会費・傭兵の契約・引き入れ・kindAptitude に効く | 世界の結果 | — |
| 38 | ③④ | 住む領域の付与（TerritorySystem.ts reviewTerritories:78-137。50tickごと） | 住まいの位置 | 全員の territoryId を一度消して付け直す（:80, 121-127）。税・救済・市・祭り・民兵・依頼の範囲が決まる | 個人の所属 | 本人がどこに属すると思っているか |
| 39 | ①④ | 集落の創発・更新・合流・国（TerritorySystem.ts:139-349） | 未所属の人数、共同体の核、住まいの平均、人数 | 集落の生成、中心（住まいの平均）、半径、段階、廃墟化、合流、国の成立と解体（創始者は renown 最大 :332） | 世界の結果 | 住人の行為の積み重ねとしての集落 |
| 40 | ④③ | 遺構の記録・名の再興・系譜の継承（CivilizationSystem.ts:43-141。100tickごと） | 遺構、石碑の可読性 | 名を継ぐ。org.generations を前の文明紀の値にする（初回の長の選定の経路が変わる。OrganizationSystem.ts:386, 393） | 世界の結果 | 石碑を読んだ人が名を名乗る行為 |
| 41 | ① | 戦時の熱量の冷え・離脱（BeliefSystem.ts:174-192） | 関係の状態が war か | zeal を減らし、離脱させる | 個人 | 本人が経験した戦の被害 |
| 42 | ① | 特異点の成立 rise（BeliefSystem.ts:200-247） | unitStats に対する長の偏差、長の不満 | 特異点の成立（信念型ミッションの勢いが2倍） | 世界の結果 | — |
| 43 | ③② | 継承と崩壊 upkeep / collapse（BeliefSystem.ts:249-316） | 構成員の熱量 | 熱量最大の人を長に任命。崩壊時は金庫の分配、全員の所属を外す、不満+8 | 世界の結果 | 構成員の支持と離脱 |
| 44 | ② | beliefDrift / afterSkirmish（BeliefSystem.ts:321-353） | — | 関係値への加算、敗者への不満 | 世界の結果 | — |
| 45 | ③ | 信念型ミッション（BeliefMissions.ts:42-205） | nearestNonMember（全個体を走査し、距離だけを見る） | 相手の W の直接書き換え、creedPressure≥1 で joinOrg。買収、記録の削除、成否は世界が判定（:163-180） | 相手個人の内部状態と所属 | 相手が聞いて自分の側で更新すること |
| 46 | ③ | 助けを求める callForHelp（MissionSystem.ts:223-253） | 骨笛を聞けた人のうち、富があり引力が最大の人 | 助ける人と送金（助ける側の判断を経ない） | 世界の結果 | 聞いた人の応じる判断 |
| 47 | ① | 語られる大きさの集計 processRenown（Renown.ts:225-294。20tickごと） | 全個体の長期記憶と全記録の数え上げ | renown。読み手：記憶の大きさ（:102-106, 135）、期待による不満（:287-293）、学習で権威として受け入れるか（LearningExchange.ts:130 付近, 316）、国の創始者（TerritorySystem.ts:332）、遺物の発生（WorldObjects.ts:115-116）、物語による W の染め（WorldObjects.ts:323） | 個人の判断と世界の結果 | 各人が自分で覚えている評判 |
| 48 | ③④ | 物の拾得・染め・発掘（WorldObjects.ts:204-237, 254-278, 319-330。10tick / 20tickごと） | — | 拾う人・掘る人を世界が選ぶ。W を直接書き換える | 世界の結果と個人の内部状態 | 見つけた人の判断、本人の側での更新 |
| 49 | ① | memoryDrift（Relations.ts:150-159） | 住人の関係値の平均 | 外交の関係値（18）へ | 世界の結果 | — |
| 50 | ③（軽） | ensureBase（Family.ts:62-124）、partnerStrainStep（MateBonds.ts:75-87） | 2人の値 | 2人の住まいを同時に移す。別れを2人に同時に書き込む | 個人 | 片方ずつの判断と、相手の応答 |
| 51 | ③ | 大結晶との同期（GreatCrystal.ts:186-194。20tickごと） | 海の民であること、y≥0.82 | 世界に一つの共有の記録庫に知識を預け、受け取る | 個人の知識 | 結晶の場所に実際に行って読む・刻むこと。種族の生理として残すなら B |
| 52 | ①② | 裁き holdTrials（SocialInstitutions.ts:71-136）＋judgeByExpectation（InstitutionExpectation.ts:205-249）。統治の見直しの中（100tickごと） | 住人全員の予期を票として集計、無ければ unitStats による W の選定 | 裁き手、当事者の場所を見ずに科料と恨みの解消 | 世界の結果 | 当事者が裁き手のところへ行き、裁き手がその場で判断すること |
| 53 | ①③ | 民兵の徴集 draftMilitia（SocialInstitutions.ts:139-160） | unitStats に対する z 値と zeal | 前線を行き先とする務めの付与 | 個人の行き先 | 本人が応じる判断 |
| 54 | ①③ | 徒弟と免許 guildCrafts（SocialInstitutions.ts:163-240） | ギルドの w3 の平均（:194） | 親方と弟子の組み合わせ、免許の有無、免許料、無免許への恨み。noteLicense は在場を見ずに予期を積む（InstitutionExpectation.ts:316-322） | 世界の結果 | 本人どうしの弟子入り、払う・取り立てる行為 |
| 55 | ③ | 外部の介入者（PlayerCharacters.ts）：busiestPlace（:43-50。最も人数の多い領域）、act（:174-303。他人の W・濁り・恨み・homeX/Y を直接書き換える。商人は領域の食料平均、調停者は台帳の妨害件数の合計で行き先を決める）、guardedBy（:91-104。TradeLedger.ts:274 から） | 世界の集計 | 介入 | 世界の結果 | 外から入れた介入者の仕様として意図されたもの（置き換えの対象かどうかは方針しだい） |
| 56 | 軽 | Attention.ts pullTo（:118-121。同値の決め手で、見えていない相手の今の W を読む） | 他人の内部 | 注意の向き | 個人 | — |

### A-脅威・空間・生死

| # | 観点 | 名前と場所 | 入力 | 決めること | 受け手 | 置き換えに要るもの |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ①④ | 脅威の出現の動機 motive（ThreatSystem.ts:192-220）と出現（processThreats:311 以降、tick%10） | 世界の集計：shareInWater（:126-129）、foodSmell（:134-139。全員の蓄え÷lastFedHumans）、prosperity（:167-171）、cognitiveExcess（:152-163。浜近くの全員の w[3] とノイズの平均）、森の近くの割合、predatorHunger（:184-189）、社会の者が5人未満なら×0.3 | 種類別の出現確率 | 世界の結果 | 獣の側の個体が、自分の位置で嗅いだ・見た局所の情報で里へ下りるかを決めること |
| 2 | ② | 仕留めた報酬の帰属（ThreatSystem.ts:417-429） | t.lastHitBy（最後に傷を負わせた1人） | 肉の全量、素材、功績を一括で渡す | 世界の結果 | 獲物の体が場に残り、誰かが拾う・分ける・運ぶ過程 |
| 3 | ③ | 記憶クラゲが W を直接書き換える（ThreatSystem.ts:389-392。w[3]−0.004） | 接触 | 認知の書き換え（体の傷の部分は B） | 個人の内部 | — |
| 4 | ① | 特異点獣への昇格（WildPredators.ts:215-228、toldSize:161） | 全個体の記憶を数えた「その獣の噂を覚えている人数」≥5、種類ごとに世界で1体まで | apex への昇格 | 世界の結果（出現の動機、群れ、肉の量） | 獣の側の体・経験だけで変わること |
| 5 | ③（軽） | raidDen / leaveOffering（space/ThreatDens.ts:266, 284） | 巣にいる全ての獣 | 全員の即時出撃、全員の飢え−0.3 | 世界の結果 | 獣の側が実際に気づくこと、実際に食べること |
| 6 | ①④ | 近隣の危ない升の共有 processSocialPackets（space/SocialPackets.ts:54〜。tick%120） | 人間全員の迷った記憶の升を、家族→近隣→地域で数え上げる | 2人以上の覚えがある升を hazardsByHome に書く → hazardsFor → SpatialMovement の dangerous → 回り道 | 個人の判断 | 人から人への伝達（会話・記録）で升が伝わること |
| 7 | ③ | 救助への動員（space/CaveIns.ts witness:104 → goRescue、callHelp:231） | 目撃者の視界（知覚あり）、isDear。callHelp は声の届く全員の W を直接比べる（drawnBy） | 本人の spatial.rescue（行き先と期限）を世界が設定する | 個人の行き先 | 助けに行くかを本人が決めること |
| 8 | ③（軽） | 落とした荷の拾得 processDrops（space/SpatialEvents.ts:148） | 60m以内で最も近い人間（気づいたかの判定なし） | 食料を自動でその人へ移す | 世界の結果 | 知覚と、拾う判断 |
| 9 | ③（軽） | 重い荷の道のりで住まいを移す noteHeavyHaul（space/Load.ts:138） | 本人の道のりの記憶（同じ先への重い荷3回） | homeX/Y を道のりの線の上で1/3動かす | 個人の住まい | 閾値による固定の規則をやめ、本人が移ると決めること |
| 10 | ③（軽） | 伴侶の住まいへの同居 processClothingCare（Exposure.ts:198〜:215） | 伴侶の dwelling と種族 | a.dwelling=partner.dwelling（:210）、条件つきで住まいを建てる | 個人 | 本人が移り住む行為 |
| 11 | ① | 帯域の資源プールからの採取（harvestProduct の各呼び出し：Exposure.ts:178, 419、space/Fatigue.ts:388、space/CaveOmens.ts:212、space/SpatialCountermeasures.ts:144。本体は EcosystemGrid.ts:185-232） | 手の届く帯域の全パッチの合計（コメントに「帯域の中の個々のx位置を持たない（未接続）」） | 採れた量 | 世界の結果 | 位置を持つ資源 |
| 12 | ① | 霧水の在庫（世界で一つの kirimizuStock）：補充 AgentBehavior.ts:225、凝結と蒸発 FateAndMortalityProcessor.ts:316-319、消費 HumanBehavior.ts:133-157 と LearningCountermeasures.ts:295-302 | 世界で一つの在庫 | どの神殿に着いても同じ在庫から減る | 個人の行動の成否 | 場所ごとに置かれた、持ち主のいる霧水 |
| 13 | ② | 富が閾値を超えると塩像になる死（FateAndMortalityProcessor.ts:190-201） | a.wealth>135 または saltLevel≥100 | その人の死。塩像を y=0.68 に固定で置く | 世界の結果 | 富から体への因果の経路（何が体を削るか） |
| 14 | ③ | 再分化に伴う一括処理（redifferentiate、FateAndMortalityProcessor.ts:63-103） | saltLevel / etherealness≥100、heritage の閾値 | 種族の切り替え（体の変化は B）。partner・job・orgId・task・mission・wealth・道具を一括で null / 0、y を 0.86 / 0.14 へ瞬間移動、role の付与 | 世界の結果と個人 | 本人が移動し、関係を解く過程 |
| 15 | ③ | プレイヤーの保護（FateAndMortalityProcessor.ts:172-178） | 外から入れた個体 | energy≥5 に保つ、塩化・霧化・富を丸める | 世界の結果 | 介入者の仕様 |
| 16 | ④③ | 次の文明紀の起動 activateNewCivilizationFromBirth（WorldProcesses.ts:35-54） | isDormantEra と、異種の組の出生 | cycleCount++、各種の値のリセット、civ.startTick。cycleCount の変化で次が起きる：作り方のパケットの作り直し（InformationSituations.ts:105-107）、2文明紀より前の街道の削除（SocietySystem.ts:399）、遺構の再興の資格（CivilizationSystem.ts:105-113）、当文明紀の記録の選別（BeliefMissions.ts:144） | 世界の結果 | 時代の区切りでの一括の消去をやめ、局所の忘却や劣化に任せること |
| 17 | ③② | 反逆者化（WorldProcesses.ts processRebellionAndAttacks 内、WorldAgent.triggerRebellion:694-720。蓄積は AgentBehavior.ts:130-140、AgentInteraction.ts:221-224） | rebellion≥60 | isRebel、種族ごとに固定量で W をずらす（山の民 w1,w2+0.65 など）、cycleState='stranded'、rebellion=45 | 個人の状態 | 判断の結果として行動が変わる過程 |
| 18 | ①② | 反逆者の同族襲撃と目撃者の鎮静（WorldProcesses.ts processRebellionAndAttacks） | 全個体から同族で0.06以内の最初の者（state.agents.find） | 被害者の energy−12、noise か etherealness+6。0.09以内の全ての海・山の民の rebellion−8（知覚の判定なし） | 世界の結果 | 本人が標的を知覚して選ぶこと、目撃者が実際に見たかの判定 |
| 19 | ③④ | 治療の割り当てと成否 processMedicine（Medicine.ts:237〜。tick%5） | 社会の者の全員から患者を集め、世界で重い順に並べる、治療者の busy 容量 | どの治療者がどの患者を診るか（治療者に選択権なし）、成否（care.level≥severity かつ supplied）、固定の回復量、手間賃、未治療なら不満 | 世界の結果と個人 | 治療者が自分の知覚と予定で引き受け、患者が頼みに行くこと |
| 20 | ③ | お産・新生児の介助者の自動割り当て bestCarer（Medicine.ts:403。resolveBirth:422、checkNewborns:453 から） | その場で習熟が最も高い医療職 | 介助者の体力−2、手間賃、技能 | 世界の結果 | 介助者が自分で駆けつけると決めること（判定そのものは B） |
| 21 | 軽 | 他人の内部を直接読むもの：<br>・learnTrade（Skills.ts:194。他人の recentEarn）<br>・learnWay（space/SpatialCountermeasures.ts:238。相手の known の升を一括コピー）<br>・nearLandmark（space/SpatialMovement.ts:53。本人が見たかに関係なく220m以内の目印で迷いが解ける） | 他人の内部 / 世界の一覧 | 師の選択、知識のコピー、迷いの解除 | 個人 | 見た・聞いたことの記憶 |
| 22 | — | stimulateTransgression（SimulationEngine.ts:264-286） | 乱数 | 非人間の最大10人を excursion にする、rebellion+38、returnFailBoost=0.45、mistBoost=0.55 | 個人の判断 | デバッグ用の外部刺激。src 内に呼び出し元は無い |

### A-情報・学習・概念・言語

| # | 観点 | 名前と場所 | 入力 | 決めること | 受け手 | 置き換えに要るもの |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ① | 記録を書くかの判定（InformationSituations.ts processInformation:182-189 → RecordedMedia.considerWritingRecord:158） | 社会的存在の全員の w[1] の平均 avgHumanW2 | 平均を下回る人は記録の衝動を溜めない | 個人の判断 | 本人が接した相手から作る比較基準 |
| 2 | ③④ | 作り方の情報（recipePacket:104-110、learnRecipeByPractice:113-115、isCraftsman:117-120） | 世界で一つの state.recipePacket、a.job | 職人の職に就いていれば、正確さ1で作り方を記憶に入れる。文明紀ごとにパケットを作り直す | 個人の知識 | 個人の試行と発見で作り方が生まれること |
| 3 | 軽 | askForRecipe（InformationSituations.ts:222-241） | 近くの人の記憶の正確さ | 教え手 | 個人の知識 | 見える手がかり（評判・実演） |
| 4 | 軽 | recalledVeinTarget（InformationPropagation.ts:372-387） | state.shiohakuNodes 全体と rootId の照合 | 鉱脈が尽きていれば、行かずに記憶を捨てる。行き先が本物かも世界が決める | 個人の判断 | 現地で知覚したときだけ知ること |
| 5 | 軽 | 聞き手が話し手の本当の W を受け取る（InformationPropagation.utter:310, 315 → SpeakerTrust.initialConfidence:98）、記録を読むと生きている書き手の今の W を受け取る（RecordedMedia.readRecords:335-342） | 他人の内部ベクトル W | 確信の初期値、関係記憶 | 個人の判断 | 言動を観察して推定した値 |
| 6 | ③② | 仲介者の選定と自動の取り持ち（Languages.ts findMediator:143-166、mediateTalk:201-211、tradeUnderstood:217-240、noteMediation:103-116） | 近くの人の言語の習熟・技能・interpretTrust | 誰が取り持つか、手間賃の自動支払い | 世界の結果 | 当事者が頼み、仲介者が応じる行為 |
| 7 | ④ | 同居学習 processLanguages（Languages.ts:243-265。tick%FOOD_DAY_TICKS===11） | 伴侶・両親の住まいが300m以内か（実際に一緒にいるかは見ない） | 言語の習熟の伸び（衰えは B） | 個人の能力 | 実際に一緒にいて聞いたことの積み重ね |
| 8 | ① | 母語の決定 motherTongue（LanguageTypes.ts:308-326。WorldAgent.ts:488-502 から） | 生まれた場所から1km以内の全員の言語の平均、両親 | 子の母語 | 個人の属性 | 生まれた後に聞いた言葉の積み重ね |
| 9 | ①② | 記録の世界上限と間引き（RecordedMedia.inscribe:120-130）、砂絵の世界上限（onMemoryDisplaced:202、AgentBehavior.ts:248）、潮珀結晶は1つの情報につき世界に1つ（inscribeShiohakuCrystal:229）、近くの同じ記録（hasNearbyRecord:150-154、considerTranslating:289-291） | 全記録・全砂絵の数 | どれが消えるか、描けるか、刻めるか | 世界の結果と個人の行動 | 媒体ごとの物理的な劣化と、その場の知覚 |
| 10 | ②① | 評価の窓の一括判定 reviewEvaluations（LearningCycle.ts:448-516） | 患者の今の体の状態（治療者が見ていなくても読む :468, 479）、byId と種族による見失いの判定 | 成否、窓の延長、settleHypothesis | 個人の判断と知性の伸び | 治療者が再び会って知覚したときだけ評価すること |
| 11 | ② | 手柄の規則表（creditFor:433-441、DIRECT_COUNTERS:396-431）、利用者の評価の配送（deliverVerdict:519-533） | 他人の lastCuredBy、openEvals の全体検索 | 成功の重み、配送先 | 個人の判断 | — |
| 12 | ① | 失敗を世界の記録に積む rememberProblem（LearningCycle.ts:120-130） | — | state.learning.failures（概念の定着の判定 13 に使う） | 世界の結果 | — |
| 13 | ①② | 概念の定着・命名（ConceptEmergence.ts settleTrial:391-421、failuresNear:293-299、humansAll / humansNear:302-313、foundInstance:328-333、conceptName:102-114） | 世界の失敗記録、半径内と世界全体の人数 | established か abandon か、named、名前（表から）、reportDeed、satisfyDesire | 世界の結果と個人の判断 | 個人が自分の経験した改善を評価すること、名前が語りから生まれること |
| 14 | ③ | 発明 invent（ConceptEmergence.ts:351-375。MOTIVE_PRIMITIVES:87-92） | 失敗の構造 | 部品の組み合わせを表で引き、世界の登録簿に置く | 世界の結果 | — |
| 15 | ④③ | 概念の効果の一括適用 runEffects（ConceptEmergence.ts:228-274。tick%10）、当番の治療日 careDayInstance（:171-174。tick%20）、runNativeStore（NativeConcepts.ts:33-73）、runStrandedGathering（同:75-83）、runClothingStore（NecessityConcepts.ts:262-278） | 半径内の人 | 溜め場で飢えた人に食べさせる、印、集いの日の energy+15、溜め場が濁りを減らし塩貨を0にして最も貧しい者へ配る（世界全体を走査）、衣を与える（a.clothing=0.8） | 世界の結果 | 個人が自分で使いに行く・預ける・受け取る行為 |
| 16 | ③ | 後継者の選定 succeed（ConceptEmergence.ts:427-444） | 半径内の住人の評価 | 担い手 | 世界の結果 | 本人が引き継ぐと決めること |
| 17 | 軽 | instanceNear（ConceptEmergence.ts:130-145）、noteFailureNearConcepts（:457-466） | 世界の実体一覧 | 近くの実体を知る、近くの実体の評価を自動で下げる | 個人の判断 | 知覚 |
| 18 | ① | 語る・真似るかを世界の「名前付き」フラグで決める（ConceptSpread.ts processConceptTalk:130, 146、ConceptViews.viewToTell:242）、imitate（:55-86）、useBox（:101-124） | conceptOf(id).named、世界の登録簿、治療者の生死 | 語るか、真似るか | 個人の判断 | 話者が自分の名で呼んでいるか |
| 19 | 軽 | passVerdicts（LearningExchange.ts:263-266）、sharePattern（:299, 316） | 治療者の生死、相手の仮説、世界の renown | 照合なしで取り込むか（byAuthority） | 個人の知識 | 聞き手が覚えている評判 |
| 20 | 軽 | bestMaster（LearningCountermeasures.ts:347-359 → learn_from_master:386-397） | 同じ経済の全員から探す（距離を見ない） | 離れたまま学ぶ、師の体力も減る | 個人 | 会って学ぶ |
| 21 | 軽 | seek_skilled_healer（LearningCountermeasures.ts:461-471）、give_away（:326-336）、Desires.release（:302-305）、BeastTalk.betterSpeakerNear（:178-190） | 他人の技能・財産・獣語の力 | 相手の選択 | 個人 | 見た手がかり |

### A-個体モデル（個体の step の中にある世界側の規則）

| # | 観点 | 名前と場所 | 入力 | 決めること | 受け手 | 置き換えに要るもの |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | ① | 出生時の w4（WorldAgent.ts constructor:423-434） | 半径0.18内の全個体の w[3] の平均（知覚の判定なし） | 子の w[3] | 個人の性質 | 実際に受けた接触・語りの履歴 |
| 2 | ③ | 種族による初期値の台本（WorldAgent.ts:389-390, 474-484） | species と id | homeY（山 0.10+(id%4)×0.04、海 0.88+sin(id)×0.05）、role の名、maxAge（W の分布は B） | 個人 | — |
| 3 | ③ | 親からの財産分与（WorldAgent.ts:509-528） | 両親の wealth | 親の財産の15%を子へ自動で移す。手袋も自動で継ぐ | 世界の結果 | 親が与える判断と手渡す行為 |
| 4 | ③ | 種族で行動経路を切り替える decideTarget（AgentBehavior.ts:147-161） | species | nativePurposeTarget / behaveHighlander / behaveAbyssal / behaveHuman のどれを通るか | 個人の行き先 | 共通の知覚・欲求・記憶から行き先を選び、種族差は身体と生理の係数だけにすること |
| 5 | ③ | 山の民・海の民の固定式の行き先（AgentBehavior.ts behaveHighlander:174-260、behaveAbyssal:269-418） | id・tick・本人の状態 | 葬送・反抗者・伴侶あり・霧からの避難・稜線・帰還先などの座標（海の民の越境先は、知覚した相手か最後に見た場所が優先。式は関係記憶がないときだけ） | 個人の移動 | 本人が知覚・記憶した場所や相手 |
| 6 | ② | 山の民の帰還判定（AgentBehavior.ts:188-206、NativeImpulses.canReturnHome:32-36） | 潮の位相、種族で固定の homeY、体力、グローバルな returnFailBoost | 帰れなければ stranded（海の民は実際に届いたかで決めている） | 個人の状態 | 実際に歩いて届いたかどうか |
| 7 | ① | 世界全体の数で行為の可否が決まる（AgentBehavior.ts:248 砂絵、:372-376 潮珀を吐く、HumanBehavior.ts:263 採掘） | state.sandArts.length、state.shiohakuNodes.length | 作れるか、吐けるか | 個人の行為と世界の結果 | その場の空き（局所の密度・容量） |
| 8 | ① | 人型の山の民の全域走査 behaveNascentHighlander（AgentBehavior.ts:564-614） | 全鉱脈と全海の民の距離（知覚の判定なし） | 最寄りを行き先にする。意識の主 awareOf を割り当てる | 個人の行き先と記憶 | 知覚範囲内の候補だけを使い、見えなければ探すこと |
| 9 | ③ | 職・血統・時刻による台本（HumanBehavior.ts）：<br>・務めの行き先（:62-67）<br>・伴侶の住まいを全域から id で引く（:79-85）<br>・血統による周期（:160-176。固定地点へ行き、W を固定量変える）<br>・昼夜（:178-203。席は id で決まる）<br>・職の behavior で経路を切り替える（:115, 206-397）<br>・固定職場（:342-397） | job、heritage、世界の時計、id | 行き先、W の固定変化 | 個人の行き先 | 本人の記憶・知覚による行き先 |
| 10 | ③ | 鈴守りの救助（HumanBehavior.ts:206-230） | 見える範囲の迷子 | 迷子を y=0.36 に瞬間移動、isMute の解除、w=[0,0,0,0.2] | 他個体の位置と W | 誘導し、本人が自分で移動・回復すること |
| 11 | ① | 神殿の霧水（HumanBehavior.ts:133-157） | 世界の kirimizuStock | 在庫−1、支払い、noise−45、W の固定変化 | 世界の結果 | A-脅威 12 と同じ |
| 12 | ③ | W の伝播（AgentInteraction.ts:213-218） | 影響圏内の相手、種族の組で違う率 | 相手の w を書き換える | 相手個人 | 受け手が知覚・会話した内容から、自分の側で更新すること |
| 13 | ③ | 失語で W を固定値にする（AgentInteraction.ts:382-390。y<0.26 の固定線） | 位置 | isMute=true、w[1]=−0.85、noise=0（被曝そのものは B） | 個人 | — |
| 14 | ③④ | 活動ごとの W・濁りの固定変化 applyLifestyleDay（LifestyleFeedback.ts:55-92） | 活動の種類だけ（内容や相手は見ない）、グローバルな生活日ごと | 個人の W | 個人 | 実際の体験（誰と何を共有したか） |
| 15 | ③ | 職→品の固定表 JOB_PRODUCT（data/jobProducts.ts:7-19）と JOBS の idealW / behavior / workY（data/ecologyAndIndustries.ts:175-200） | 職ラベル。読み手：JobAssignment:106, 152、JobDemand:158-159、Trade:529、Carrying:234（他人の o.job ラベルで売り手を探す） | 稼ぎの見込み、需要の結びつけ、台本、職場 | 個人の判断 | 本人が作った・売った履歴 |
| 16 | 境界 | 伴侶の成立（AgentInteraction.ts:231-277 異種、:281-316 人間） | 知覚で絞った蓄積値と閾値、発生段階で組める相手を限る規則 | partnerId を相互に割り当てる | 関係 | 閾値で双方に同時に書く点と、種族の台本の部分が世界側の規則として残る |

## 分類 B：世界の物理・生理として置くしかないもの

| 名前と場所 | 内容 | B とする理由・注記 |
| --- | --- | --- |
| computeEnvClocks（models/WorldState.ts:467） | 世界で一つの tideLevel・mistLevel・rhythmProgress・moonPhase。windLevel は常に0 | 天体と潮の物理。潮は場所ごとに分かれていない（霧は CoarseField で場所ごとに変わる） |
| beginSpace / endSpace、CoarseField、Terrain、Ground、Perception、Sight、Occlusion | 粗い場、地形、踏み固め、知覚の段 | 物理と個人の知覚 |
| processPlaceGeneration（WorldLifecycleProcesses.ts:41） | 海の民と山の民の原型の湧き出し。山の民は潮間帯の海の民の近く、霧が要る | 生成は世界の物理。注記：湧く間隔は種族の人口数で 25/50/110/320 に変わり、海の民は海の生食料の全体比で止まる。集計で率を決める人口の調整器の性質がある |
| accumulateRebirth（FateAndMortalityProcessor.ts:39） | 種族の人口と NATIVE_REBIRTH_CAPACITY=30 の差で生まれ直しの credit を積む | 生成。注記：全体の人口を見て空きを埋める調整器の性質がある |
| processReproduction（WorldProcesses.ts） | 懐胎と出生、子を母の位置に置く | 出生の物理。注記：異種の組で拠点が整うと両親の bondX/Y を拠点にする代入（:114-120）は A（軽） |
| resolveBirth / checkNewborns（Medicine.ts:422, 453） | お産・新生児の結果 | 生理（介助者の割り当ては A） |
| processLifeCycleAndFates（FateAndMortalityProcessor.ts:115） | 寿命・体力・塩化・霧化による死。海の民の死で coreMemory+25 と珊瑚 | 死の物理（富の閾値による死は A-脅威 13） |
| redifferentiate の体の変化 | 人間から殻の民・風の民への種族の変化 | 生理（付随する一括処理は A-脅威 14） |
| processEnvironmentMaintenance（FateAndMortalityProcessor.ts:264） | 潮珀の鉱脈の発生と満潮の侵食、波紋と砂絵の減衰 | 物理。注記：鉱脈の総数（世界の集計）を個人が読む点は A-個体 7 |
| processWorldDecayAndHealing（WorldLifecycleProcesses.ts:110） | 人間がいないとき、塩像・coreMemory・無人の倉庫が風化する | 風化。「人間が0人」という世界の門で動く |
| growEcosystem（EcosystemGrid.ts:150-177）、processDecomposers / stepDecomposition / uptakeFragments / applyTurbidityPressure（DecomposerEngine.ts、DecomposerLayer.ts） | 生態系の繁殖、分解、濁り、断片の水平伝播 | 生態の物理（MacroTick=10 の周期） |
| processWildPredators（WildPredators.ts:168） | 野の捕食者の飢え・育ち・出産（全体の頭数 CAP）・死 | 生態。注記：位置を持たない一括処理で、台帳の全パッチから比例配分で食べる（eatFrom:107-131） |
| processDens の巣の選択・去る・出撃（space/ThreatDens.ts:185） | 巣の周りの人数、帯域の集計による獲物の位置 | 生態 |
| spawnPack（ThreatSystem.ts:228）、脅威の移動と標的、接触の傷、退却 | 脅威の個体の知覚に基づく | 物理・生態（出現そのものは A-脅威 1 の結果） |
| ThreatReaction（反撃と逃走） | 本人の知覚と記憶による判断、傷の式 | 接触の物理 |
| processExposure（Exposure.ts） | 寒さ・濃霧・濁りへの曝露が体を削る | 生理 |
| PopulationCarryingCapacity の満腹度の低下・飢え・滋養、payBirthFood、gestationRate / canBond | 体と出産の糧 | 生理 |
| rotLarders、decayFoodPerTick / preserveRawFood / takeFood、wearGear、MissionSystem.wearItems | 物の腐敗と損耗 | 物の性質 |
| processFatigue、wearPits、caveIn、escapeStep（space/） | 岩の疲労、崩落、閉じ込め、住まい・施設・道具の破損 | 物理 |
| syncPlaces（space/PlacePackets.ts:148） | 場所の更新、集落の壁の厚さ（人数/250）、場所の上限260 | 物理（人数の集計が微気候に効く点に注意） |
| processNativeMetabolism（NativeMetabolism.ts:305〜） | 海・山の民の食事。霧から得る量は世界の mistLevel から | 生理。注記：speciesTraits.eaten の前後差を戻り値にしている（下の「測定の漏れ」4） |
| InformationPropagation の発話の物理、corruptOnReceipt、garbleText、翻訳率、媒体の劣化 decayRecords | 届く距離、霧・風・水、誤伝、読み取り | 伝達の物理 |
| perceiveThreats / perceiveVeins、processTrustChecks、trialRecipe | 知覚による目撃と確かめ、作り方の試行の成否 | 知覚・物理 |
| IntellectEndowment、SpeciesEndowment の分布、informationChannels の種族の伝達様式、NativeProblems の種族の生理、isSocialBeing（SpeciesSociety.ts:21-23） | 生まれつきの分布と種族の生理 | 生理 |
| Grievance（:38-47）、ReactionMove、Family の settleNewborn / readyToLeave / stayIfTooYoung / familyNightTarget、restOnHomeGround、behaveNascentHighlander の発生段階のタイマー（固定の行き先と role は A） | 個人内部の減衰、年齢による身体の制約、発生の生理 | 生理・個人 |
| 終末の物理：checkCivilizationEnd（FateAndMortalityProcessor.ts:247）が isDormantEra を立てる、NamelessTravelers | フラグそのものは記録。次の文明紀の起動（A-脅威 16）の条件になる | — |

## 分類 C：測定専用で判断に影響しないもの

書き込み先を src 全体で grep し、判断側の読み手が無いことを確かめた。

- 測定器：
  - EmergenceMeter（meterOf / skillStat / observe*、sampleMeter は tick%100 で meter だけに書く）
  - IgnitionFunnel、AttentionMeter（sweepRelations）、AwakeningMeter、ChildMoveMeter、ReactionMoveMeter、CopresenceMeter、FamilyMeter、ThreatSideMeter、InterpreterMeter、ThreatShiftMeter
  - MeterScope と ThreatPerceptionMeter：meterScope.compare が on のときだけ omniscientAction を呼び、結果は noteNoPlace に流すだけ
  - データは WeakMap など state の外に置かれている
- 履歴・表示：
  - SimulationHistoryRepository
  - EraObserver.observeEra（EraObserver.ts:73、tick%50。eraName の読み手は年代記・views・履歴だけ）
  - CultureLabels と checkCultureAndFaithEmergence（WorldLifecycleProcesses.ts:127。cultures / faiths は書き込むだけ）
  - Skills.relabel（:166。label と role は呼び名と年代記・表示だけ）
  - gainTransgression の波紋（WorldAgent.ts:671-691）
- 統計・観測値：
  - foodSufficiency / Felt / foodRegime / foodInflowDaily / R_food（PopulationCarryingCapacity.ts:158-181, 383-391）
  - FoodSources の noteFood / foodSources
  - state.commerce の各統計（notePrice・commerce.prices を含む）
  - harvest.stats と trackDepletion
  - TradeLedger の stats と log
  - facilityActive（読み手は文化ラベルだけ。コメントにある「職の見込みが読む」は grep で該当なし）
  - Medicine の careDemand
  - interpreter / diplomat の称号（Skills.ts:130 の統計と表示だけ）
  - someoneSpeaks / noteUnmediated
  - auditCandidates（gridAudit）
  - speciesSociety.problems
  - nativeFailures
  - Renown の a.ambition（書き込むだけ）
  - SocialPackets のその他の欄（members / memories / trades / pacts / facilities）
  - interventionMetrics（PlayerCharacters.ts:330-363。SimulatorViewModel だけが読む）
  - GameTimeClock の physicalTide / physicalMist（gameHour は Perception の月の見え方に使うので B）
  - WorkReturns の skillStat / rc
  - OwnedStock の noteFlow / lostWithoutOwner
  - IndustrySupplyChainEngine の noteTertiary・fishWild: / self: の noteCausal キー
  - JobDemand.noteDemandLink
  - wildBiomassIndex
  - Mechanisms（測定条件のスイッチ）
  - translateForObserver（InformationTranslation.ts。外部の呼び出し元なし）
  - ItemNaming（名前の文字列で判断を分ける箇所なし）
- 書き込みだけで読み手が無い世界の値：strandedEvents、menRationFactor・maternalFoodSufficiency・maternalFoodRegime（読み手なし）。totalTransgressions・cycleHybridsBorn・cycleConflictsCount・muteEvents・internalConflictsCount（ラベル・年代記・ログだけ）。

### 測定の漏れ・境界（測定器のファイルや統計にあるが、判断や世界の結果へつながっている箇所）

1. TradeTrace.traceTrigger（TradeTrace.ts:40-52）：判断の条件（ok∧obstructed∧recent∧stress∧loss）を測定関数が評価して返し、その戻り値で TradeLedger.ts:328（個人）と :375（領域）の交渉が始まる。
2. BaseBuildMeter.dyingOfAge（BaseBuildMeter.ts:15）：BaseBuilding.ts:72 の ableToHaul（拠点づくりの往復の判断）が使う。純関数だが、判断の条件が測定器のファイルに置かれている。
3. LegendChronicle.crystallizeLegend：obj.chronicleId を設定し、WorldObjects.ts:268 がそれを読んで、拾ったときの reportDeed の重みを2か1に切り替える。
4. SpeciesEndowment の speciesTraits：NativeMetabolism.feedSelf（:294-301）が統計カウンタ speciesTraits.eaten の前後差を「食べた量」の戻り値にし、Desires.ts:247 がその値で分岐する。

## 使われていない関数（呼び出し元が無いことを grep で確認）

- countJobs（JobAssignment.ts:87）
- computeDailyFoodNeed / countFedHumans（PopulationCarryingCapacity.ts:84-112）
- estateTotals（Inheritance.ts:271）
- turbiditySummary（DecomposerLayer.ts:193）
- countDepletedPatches（EcosystemGrid.ts）
- shedBlocked（NativeProblems.ts:127-129）
- seizeObject（WorldObjects.ts:281-291）
- translateForObserver（InformationTranslation.ts）
- stimulateTransgression（SimulationEngine.ts:264。src 内に呼び出し元なし）
- LocalEconomy の地域別の経済の入れ替え（hasLocalEconomies が常に false）

## 未接続・失敗・確かめていないこと

- isHunter（SocietySystem.ts:185-187）は `a.intent.startsWith('依頼を受けて脅威')` で判定する。一方、討伐の務めの intent は `'依頼を引き受けて脅威の討伐へ'`（SocietySystem.ts:102）で、「依頼を受けて脅威」で始まる intent を作るコードは src 内に見つからなかった。したがって静的には isHunter は常に false になる。読み手は ThreatReaction.ts:47 と space/ThreatDens.ts:254（戦える人の判定）。実行して確かめてはいない。
- コード中のコメントと実装が食い違う箇所：
  - CommunityPatterns.ts:58（c.type は「因果に関わらない」→ 実際は組織の kind に効く）
  - Venues.ts:211（facilityActive を「職の見込みが読む」→ 読み手なし）
  - RecordedMedia.readRecords（「測定のみ」→ 書き手の W が関係記憶に入る）
- 次は担当範囲の境界にあり、中身を全ては読んでいない：
  - SocietySystem.ts:193 が state.roads をどう使うか
  - PlayerCharacters.ts:360 が state.languages.interpreters を判断に使うか
  - state.warehouse の LocalEconomy 以外の用途
  - 脅威・空間の統計欄（state.threatStats、threatEncounters、wild の births / deaths / promotions、space.stats、necessities）は、grep で確かめた範囲で C と見ているが、全ての欄を一つずつは確かめていない
- 行番号は、関数の定義行を中心に照合した。関数の中の行番号は読み取り時の値で、全ては再照合していない。
- 測定（シミュレーションの実行）は指示に含まれていないので行っていない。src は変更していない。
