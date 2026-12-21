# 行動基準の棚卸しと不自然な基準の洗い出し（監査。a15a2af）

- 種別: 監査（実装なし）。src・docs・wiki・scripts は変更していない。値も変えていない。成果物はこのレポート1ファイルのみ。
- 基準コミット: 35dcc9c（main の HEAD。指示の基準と一致）。src の最終変更コミット: a15a2af586c20c9ec393e15e4f81c4e25862fc09
- 実装コミット: なし（監査のため。このレポートを追加するコミットのみ）
- 作業開始時の状態: main は origin/main と一致（35dcc9c）、作業ツリーの未コミット変更なし、競合なし
- 実行条件: 新しい実走は回していない。実走の数はすべて既存レポート reports/2026-12-20-a15a2af-stage1-native-origin-record-main-base.md（シード1000×3000 Tick、三機構すべて有効）から引用
- 変更ファイル: reports/2026-12-21-a15a2af-behavior-criteria-audit.md（新規）のみ
- 型チェック（npx tsc --noEmit、src 未変更の a15a2af のまま）: 失敗（終了コード2。src の外の scripts の3件。前レポートと同じ内容）

```
scripts/emergence/socialRemainderStructureCheck.ts(12,30): error TS2307: Cannot find module 'node:fs' or its corresponding type declarations.
scripts/emergence/socialRemainderStructureCheck.ts(231,18): error TS7006: Parameter 'line' implicitly has an 'any' type.
scripts/emergence/socialRemainderStructureCheck.ts(231,24): error TS7006: Parameter 'i' implicitly has an 'any' type.
```

- ビルド（npx vite build）: 成功（dist/index.html 29.14 kB │ gzip: 7.76 kB、dist/assets/index-BAPOLPCM.css 55.37 kB │ gzip: 10.60 kB、dist/assets/index-BNXx4Ivp.js 1,470.50 kB │ gzip: 479.82 kB）。dist は .gitignore 対象でコミットしていない
- 実行環境: Node v22.23.5
- 作業の仕方: コードの読み取りを7つの領域に分け、領域ごとに読み取り専用の調査を並行して行い、その記録をこのレポートに綴じた。連鎖の要所（MateBonds・MateConsent・AgentInteraction の伴侶形成部・WorldProcesses.processReproduction・Family.ensureBase）、距離の換算（sizeM=6100、k=1600/6100）、D の一部（SocietySystem.ts:103/189 の文言の不一致、WorldObjects の masterpieceFrom・strangeCrystalFound の呼び出し元なし）は、綴じる前に直接コードで照合した。それ以外の項目は各領域の調査記録のままで、項目ごとの再照合はしていない。

---

## 要約

### 行動選択の総件数と印の内訳

総件数 **642件**（領域ごとの件数の和。同じ基準が複数の領域から入口として記録されている重なりは除いていない。重なりは下の「領域をまたぐ重なり」に列挙）。

| 領域（節） | ID の接頭 | 件数 | 印A | 印B | 印C | 印D | 未分類 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 必須の連鎖（異種の伴侶の成立・拠点の準備・懐胎、人間同士の伴侶と懐胎を含む） | M・B・G | 56 | 30 | 14 | 11 | 0 | 1 |
| 2 生理・移動 | P・V | 71 | 25 | 15 | 26 | 0 | 5 |
| 3 仕事と生産 | W | 93 | 39 | 15 | 32 | 2 | 5 |
| 4 取引・手渡しと応答 | T・H | 92 | 47 | 13 | 25 | 4 | 3 |
| 5 脅威・対立・領域 | X（X 付きの接頭） | 93 | 51 | 11 | 25 | 2 | 4 |
| 6 学習・言語・情報 | L | 129 | 52 | 13 | 47 | 6 | 11 |
| 7 社会・組織・信念・名声・方針ボット | S | 108 | 76 | 10 | 18 | 1 | 3 |
| **合計** | | **642** | **320** | **91** | **184** | **15** | **32** |

- 1件の基準が複数の読みを持つ時は、本文に読みごとの印を書き、件数表は総合の印（D>A>B>C の順で重いほう）で数えた。
- 未分類32件には「追えない」（呼び先が領域の外・呼び出し元が見つからない等）の6件を含む（生理・移動2、仕事2、学習2）。社会の「追えない」3件も未分類に含めた。理由は各項目に書いてある。
- 第5節の A 51件には、時計の位相だけ（tick%N・id%N で見直しの日をずらすだけ。値の入力は本人のもの）の5件と、シミュレーションから呼ばれない旧関数1件（XW-06）を含む。
- 測定専用ファイル（*Meter.ts）・state の測定欄を判断が読んでいる箇所: 第3・2・5・1節では見つからなかった。第4節で3件（Carrying.ts:619-624 が state.commerce.routeOk を担い手になる判断に使う、TradeLedger.ts:438-448 が ledger.pairs から pactLearned を立て引き金の閾値が変わる、Gatherings.ts:401 が societyStats.bazaarTrades を仲介者の選択に使う）。第7節で Renown の数（その人を覚えている人の数・全個体数×0.2）が記憶と不満に入る箇所。いずれも印A。

### 既知の2件（新規の発見としては扱わない）

- 火種の溜まりが世界に1つの共通プール → 第5節 **XK-02**（印A）。実体は state.conflictFuse（models/WorldState.ts:259, :424）。ConflictAndCommunityEngine.ts:104-111 fuseLit が溜め・判定し、4種類の抗争それぞれの「起きうるか」の門になる。LocalEconomy は街ごとの入れ替え対象に含めるが、syncLocalEconomies（LocalEconomy.ts:196-201）が hasLocalEconomies=false に戻すので分かれない。ConflictAndCommunityEngine.ts:75 のコメント「火種も街ごとに溜まる」は現行では成り立たない。
- 行為者選びの強欲順が他人の w3 を読む → 第5節 **XK-05**（相手の選び XK-04 を含む。印A）。MiningSkirmishSense.ts:34 greedier が他者の w[2] を読み、:40（知覚した相手の並べ替え、rivals[0] が相手）と :50（世界の鉱夫を強欲順に走査し、最初に見えた者を行為者にする）で使う。勝敗（XK-07）も両者の w[2]・富・体力を世界が比べて決める。

### 必須の連鎖が止まる場所（基準の側から。数は a15a2af の既存レポート、シード1000×3000 Tick）

連鎖は直列で、各段は前段の書き込みを前提にする：成立（partnerId）→ ensureBase の呼び出し（partnerId・near・双方が子を持てる年齢・母の cooldown=0）→ 拠点づくりの決定（B-04）→ 往復（B-08〜B-13）→ 完成（moveIn で二人の dwelling）→ conceiving=true（G-05）→ 懐胎。

1. **成立（連鎖1）**：異種の蓄積の窓は、genesis='conscious' の山の民にしか開かない（nascentPair、AgentInteraction.ts:257,264。M-11）。conscious の山の民の源は原型の湧き（M-01、世界の霧・世界の件数を読む。印A）だけで、初期の山の民は 'climbed'。伴侶なしで70Tick佇むと登り、y≦0.28 で 'climbed' になって窓が閉じる（M-05、固定70Tick。印B）。主を覚えた山の民は主以外と蓄積しない（nascentMayBond）。成立は双方の蓄積が閾値20に達し、片方の申し出が生きているうちに相手の番が来ることを要し、その判定 offerOpen（MateConsent.ts:116-121）は相手の bondWith の offer・蓄積値・partnerId を直接読む（M-14。印A。相手の申し出を知覚・伝達で知る経路はコードにない）。蓄積量は双方の本物の W（mateDrive・wForce）を読む（M-09,M-12。印A）。既存レポートの数：意識を得た209、蓄積の延べ3,921Tick（343組）、伴侶成立3（3組）、伴侶なく佇み終えた207・登り終えた203。
2. **拠点（連鎖2）**：成立は年齢前でも起きるが、ensureBase が呼ばれるのは「そば（dist<0.085＝約518m、k を掛けない・知覚を通らない。G-03）」かつ双方が子を持てる年齢・母の cooldown=0 の時だけ。蓄積の側の「そば」は 0.085×k＝約136m・知覚つき（M-08）で、二つの距離が別。ensureBase の「建てると決める」drive（Family.ts:89-99。B-04）は二人の体力・W4・蓄え・住まい・関係値を直接読み、ハッシュ抽選をかける（上限0.5、builder.energy<30 なら不可。印A）。建築地は二人の中点を y∈[0.35,0.59] に丸める式（B-05）で、材（黒木材）の帯域4は y≧0.5。往復の入口 ableToHaul（BaseBuilding.ts:75-77。B-08）は体力≧40・食料値≧30・採食の往復中でない等を要し、伴侶のできた conscious の山の民は代謝の対象外（NativeMetabolism.ts:162-164、genesis が 'climbed' でない）で、体力の回復の書き手は第1節の範囲では見つからなかった。既存レポートの数：そばにいる延べ102、拠点不足で懐胎が延びた53、拠点が整った0、決めた組1（記憶は相方の死で終了）、往復を始めた0、採取0、完成0。
3. **懐胎（連鎖3）**：conceiving=true になるのは「始まった胎」か「ensureBase が true」の時だけ（WorldProcesses.ts:107-127。G-05）。ensureBase が true になる経路は、二人が同じ使える拠点にいる（B-01）、一方の拠点へ移る抽選（B-02）、人間同士がその場で建てる（B-07）の3つ。異種で自然に true になるのは B-13 の完成のあと。異種の懐胎は gestation=1 固定で食料の条件がなく、出産は保証される（G-07,G-09,G-10。印B）。既存レポートの数：懐胎0、混血出生0、人間0。人間同士の連鎖は、混血の出生がないと入口に立たない（人間は混血の出生でしか現れない）。

### 領域をまたいで見えた事実（印D・食い違い。修正案は書かない）

- 印D（第7節 S）：SocietySystem.ts:189 isHunter は intent.startsWith('依頼を受けて脅威') と照合するが、書く側（:103）の文言は '依頼を引き受けて脅威の討伐へ' で先頭が一致しない。前者を書く箇所は src にない（直接照合済み）。参照元は ThreatReaction.ts:47、space/ThreatDens.ts:258。
- 印D（第3節 W-72）：WorldObjects.ts の masterpieceFrom・strangeCrystalFound は src に呼び出し元がない（直接照合済み）。
- 印D（第3節 W-20）：JobDemand.ts:337-338 の mem('builder')・mem('broker')。broker を書く noteDemand は src にない。
- 印D（第4節 H-03,H-04,H-06,T-02）：familyNeed は PopulationCarryingCapacity.ts:229-238 が人間の親と人間の子の間でしか書かず、山の民・海の民の親では常に0。人間の親では世界が全員の子を走査して書く値（印A）。親子の手渡しの参照量（以前の D）は現在は定義されている：量は p.wealth − coinKeepOf(p)（ChildVoiceHandOff.ts:231）、coinKeepOf（ParentHandOff.ts:58-63）の入力は全部書かれている。handOffs は書かれるだけで読む判断がない。
- 印D（第5節 XT-07, XC-07）、（第6節 L の6件）：既定値で埋めて判断する箇所。本文参照。
- 値の食い違い（第4節）：FOOD_RESERVE_DAYS が MissionSystem.ts:99 では 3、Trade.ts:45 では 0.5（ParentHandOff は前者を使う）。JobDemand.ts:149 のコメントは「TRADE_REACH_M と同じ 300m」だが、TRADE_REACH_M は 2000m。
- 異種の組には摩擦による解消がない（partnerStrainStep は人間×人間だけ。AgentInteraction.ts:161）。外れるのは死・再分化・相方の消失のときだけ（第1節 M-17）。

### 印の付け方で領域ごとに読みが分かれた点（再分類はしていない）

各領域の記録の印をそのまま綴じた。次の点は領域ごとに付け方が違うので、件数を比べる時の注意として書く。

- `(tick+id)%N`・`id%N==tick%N` のような個体ごとにずらした世界時計の番：第3節（仕事）は B、第2・5・6・7節は A（第5節は「時計位相のみ」と注記）。指示の「世界の時計（tick%N のような全体信号）」にどちらが当たるかは、ずらしの有無で判断が分かれた。第3節の付け方は本文の第3節「0. 前提・読み方」の印の運用規則2（id を足さない tick%N は A、個体ごとにずらした周期は B）に書かれている。
- 本人自身の W を読む基準：第6節は C（「C(自己w)」と注記。例 L-92 強欲な者が鉱脈を独り占めして話さない、InformationSituations.ts:65-67,90）。
- 潮位・霧：第2節は環境の物理量として知覚できるので単独では C（ただし feltTide は水辺にいなくても世界一様の値を読む設計、Perception.ts:111 と注記）。第1節は海の民の越境 M-06 を未分類（世界の潮位を3段に丸めた「感じた潮」で、元の信号は全個体共通の世界時計）。第7節は本人が感じた霧ではなく世界の生の霧 env.mistLevel を読む箇所を A（BandStages.ts:369-386）。
- env.rhythmProgress（世界のリズムの位相）を読む「昼・夜」の判断：第2・7節は A。
- 擬似乱数 hash01・spaceHash(id, tick)：第2・3・6節は未分類（世界の時計を種にした決定的な乱数で、全体信号か乱数かで迷う）。第1節は ensureBase の抽選を含む項目を、同じ項目の他の読み（他人の内部値）で A。
- 第3節は、上流の A を受けて比較・選択するだけの判断（argmax、転職の抑えなど）も A とし、本人の読み自体は C と別記している。

### 領域をまたぐ重なり（同じ基準を複数の節が入口として記録したもの）

- familyNeed・childHungry → SelfProvision.needsProvision：第2節 P-11、第3節 W-54、第4節 H-03/H-04/H-06/T-02
- venueFor・gatherPlace（Venues.ts:60,103）：第2節（人間の食事・診療所・神殿・夕べ・商い・既定の昼の行き先）、第3節 W-18/W-83
- 治療の引き合わせ（Medicine.ts:252-423）：第2節 P-22、第6節 L-03 ほか
- BeastTalk の語りかけ：第5節 XT-06/XT-08、第6節
- 意識直後の山の民の行き先・帯の高さ（BandStages・NascentBody）：第1節 M-02/M-05、第2節 V-03〜V-06、第7節
- 強欲な者の情報の独り占め（InformationSituations.ts:9, 65-67）：第6節 L-92（自己w で C）。行為者選び XK-05（他人の w3 で A）とは別の基準

### ID の読み方

各節の中で ID は一意。第5節（脅威）は他の節と接頭が重なるため、元の ID の前に X を付けた（例 XT-07, XK-02, XB-01）。第1節の B（拠点）と第5節の XB（脅威側）は別物。

---


# 第1節 必須の連鎖（異種の伴侶の成立・拠点の準備・懐胎）

## 判断基準の監査：三つの必須の連鎖（異種の伴侶の成立 → 拠点の準備 → 懐胎）

対象：リポジトリ（main, HEAD 35dcc9c）。読むだけ。実行・修正なし。事実と印のみで、修正案は書かない。
引用する数は reports/2026-12-20-a15a2af-stage1-native-origin-record-main-base.md（以下「a15a2af報告」）のシード1000×3000Tick の行。

### 0. 読み方・前提（コードから確認した事実）

#### 0.1 印の定義（指示どおり）
- A：本人が知覚も記憶もできないものを読む（世界の集計・他者の内部値・他者の伴侶/冷却/W・世界時計・世界の台帳）。*Meter.ts の測定値を判断が読む場合もA。
- B：台本・固定表・固定値・本人の状態と無関係に保証される結果。
- C：本人の知覚・記憶・身体・履歴にもとづく（自然）。
- D：入力が未定義・欠落（誰も書かないフィールド等）。
- 未分類：迷うもの（理由つき）。
- 総合印は D＞A＞B＞C の重さで、内訳を併記する。

#### 0.2 エンジンの順序（src/engine/SimulationEngine.ts:164-268 step()）
1. 全個体の `a.step()`（:188-192）＝ decideAgentTarget（行き先の判断。AgentBehavior.ts:30 → OneJudgment.decideOne）→ applyAgentInteractionsAndMovement（AgentInteraction.ts:80。**蓄積・申し出・同意・伴侶成立・摩擦はここ**）。
2. …（代謝 :202、曝露 :204、収穫 :215 等）…
3. `processReproduction`（:247）＝ 懐胎・出産・ensureBase（拠点づくりの決定）。
4. `processFamilies`（:249）＝ maintainBasePlans・独り立ち。
5. `processLifeCycleAndFates`（:255）＝ 死・再分化に伴う伴侶の解除（FateAndMortalityProcessor.ts）。

つまり「建てると決める」は 3 番（世界処理）、「歩く・採る・運ぶ・置く・建てる」は 1 番（各個体の行き先の判断の中、advanceBasePlan）。

#### 0.3 距離の換算（WORLD_SCALE：src/data/worldScale.ts:19-21 sizeM=6100m）
| 値 | 正規化 | 実距離 | 定義 |
|---|---|---|---|
| 伴侶形成の近さ（AgentInteraction）0.085×k, k=1600/6100=0.2623 | 0.0223 | 約136m | AgentInteraction.ts:116,259,262,322（FORCE_REFERENCE_SIDE_M :44） |
| 懐胎の近さ dist<0.085（**k を掛けない**） | 0.085 | 約518m | WorldProcesses.ts:97 |
| 影響圏 0.075·√scaleFactor·k | 0.0197·√sf（sf≥1） | 約120m·√sf | AgentInteraction.ts:117 |
| 見える距離 deedSee 150m | 0.0246 | 150m | informationChannels.ts:187 |
| AT_VENUE_M（建築地・在場） | 0.0098 | 60m | Venues.ts:45,125 |
| AT_BASE（拠点にいる） | 0.02 | 約122m | Family.ts:36 |
| 子の領域 CHILD_DOMAIN y | 0.34〜0.6 | | Family.ts:30 |
| 人を知覚する距離：山の民 目900m×0.7、耳60×0.8 / 海の民 目200×0.7、耳500×0.8 / 人間 目600×0.7 | | 約630m / 約400m / 約420m（霧・遮蔽で縮む） | senses.ts:25-27, SEEN_SIZE.person(eye0.7, ear0.8) |

（注）同じ「そば」でも、蓄積は約136m以内（かつ影響圏内）、懐胎は約518m以内と、距離の定義が二つある（AgentInteraction.ts:262 と WorldProcesses.ts:97）。a15a2af報告 :539 も「懐胎時の近接距離 dist < 0.085 の換算」は未接続と書く。

#### 0.4 種族の初期値と時間の枠
- 初期の山の民20・海の民20（SimulationEngine.ts:108-134）。山の民の `genesis` は既定 `'climbed'`（WorldAgent.ts:362）。初期個体は全員 'climbed'。人間は初期にいない（人間は混血出生でのみ増える：WorldProcesses.ts:158、再分化の人間→山/海は逆方向）。
- 蓄積（異種の伴侶形成）を許す `nascentPair` は「山の民の genesis==='conscious'」の間だけ（AgentInteraction.ts:257）。conscious は人型が意識を得て（NascentBody.ts:92-94）から、伴侶なく登り終える（y≦0.28、:190-195）まで。**conscious の山の民は湧き（WorldLifecycleProcesses.ts:76-92）→原型→人型→意識の経路でしか生じない**。
- 寿命 maxAge：山の民 420〜560、海の民 450〜600、人間 280〜400（WorldAgent.ts:519,522,525）。子を持てる年齢＝寿命比 [0.2, 女0.6／男0.8)（worldConstants.ts:91-93, WorldAgent.ts:640-643）。age は毎Tick +1（AgentBehavior.ts:87）。初期の体力 energy は 75〜98（WorldAgent.ts:563）、毎Tick −0.10（AgentBehavior.ts:89）。
- 山の民は genesis==='climbed' の間だけ代謝（食べる・故郷で休む）の対象（`inNativeMetabolism`：NativeMetabolism.ts:162-164）。AgentBehavior.ts:50-51 の故郷の回復（+0.18/Tick）も同じ条件。**伴侶ができた conscious の山の民は 'climbed' にならない**（NascentBody.ts:119-143 が伴侶ありの枝で return し、:190-195 の climbed への遷移は伴侶なしの枝）。コード上、その間は代謝の対象外＝体力は毎Tick −0.10 のまま回復経路が本スコープでは見つからない（他の減りを無視して 0.1/Tick の直線なら、初期 75〜98 は約350〜580Tick で AWAY_MIN_ENERGY=40 を下回る。これは式の読みで、走らせた値ではない）。

#### 0.5 測定器の判断への読み込み
本スコープの判断で、*Meter.ts の戻り値・計数を条件に使う箇所は見つからなかった（`birthPre` の戻り値は noteBirth にだけ渡る：WorldProcesses.ts:144,181,213。`noteHaul` の戻り値 ratio は BaseBuilding.ts:329 で標本 bb.samples に入るだけ）。よって *Meter 由来のA印はなし。

---

## 連鎖1：異種の伴侶の成立（知覚 → 蓄積 → 同意 → 成立）と解消

流れ：山の民の原型の湧き（M-01）→人型（M-02）→意識（M-03,04）→佇み（M-05）／海の民の越境（M-06）→出会う（M-07〜M-10）→蓄積資格（M-11）→蓄積量（M-12）→記録（M-13）→申し出・同意（M-14）→成立（M-15）→居場所（M-16）。解消は M-17。人間同士は M-18〜M-22。

#### M-01　山の民の原型の湧き（世界処理。conscious の山の民の唯一の源）
- 誰の・何：世界。山の民の原型を1体足すか。
- 入力：世界の集計（山の民の数÷(populationFactor 5.5×foodScale)）、世界の霧 mistLevel、世界の海の民のうち y∈(0.4,0.72) の一覧（exhalers）、世界の乱数 rng（吐き手の選択）、世界時計 tick。
- 順序：種ごとに [海の民のみ：seaFoodRatio<0.55 なら湧かない] → pop から interval（pop<16:25, <24:50, <32:110, 他:320）→ spawns = tick%interval===0（規模1）または均し式 → 山の民：mistLevel<0.35 または exhalers なし → 湧かない → exhalers から rng で一体選び、その x±0.04・y−0.02〜0.08（y∈[0.4,0.66]）に原型（genesis='prototype'）。
- 閾値：HIGHLANDER_GENESIS_MIST 0.35（WorldLifecycleProcesses.ts:20）、ABYSSAL_GENESIS_SEA 0.55（:23）、interval 表（:62-70）。
- 場所：WorldLifecycleProcesses.ts:processPlaceGeneration:45-110（山の民の枝 :76-92）。
- 印：**A**。根拠：state.agents の件数（:59）、世界の霧 mistLevel（引数）、全海の民の走査 exhalers（:80）、`tick % interval`（:71）、rng。個体の知覚・記憶は読まない。a15a2af報告 :351 では人型になったのは209体。

#### M-02　原型→人型（固定の時間）
- 誰：genesis==='prototype' の山の民。入力：自分の genesisTimer のみ。順序：毎Tick+1、≧30 で 'humanoid'。閾値 PROTOTYPE_TICKS=30（NascentBody.ts:25）。場所 NascentBody.ts:behaveNascentHighlander:39-49。
- 印：**B**（固定30Tick。個体の状態・知覚と無関係に必ず進む）。

#### M-03　人型が潮珀・海の民に触れて意識が満ちる
- 誰：genesis==='humanoid' の山の民。
- 入力：知覚：目に入る潮珀の結節（veinsInSight＝deedSee×3 以内の結節。VeinSight.ts:10-15）、知覚している海の民（nearestPerceivedAbyssal：clearReach 内かつ perceivesPerson を通る最近の海の民。HumanoidSense.ts:17-29）、記憶：知覚した海の民の最後に見た場所（seekX/seekY）、本人の awareness。
- 順序：結節（あれば候補）→ 知覚した海の民が結節より近ければそちらに向かう →（海の民が見えなければ）最後に見た場所を使う → touchD=min(dNode, 海の民との距離) ≦ AWARENESS_TOUCH(0.07) なら awareness += 0.03（AWARENESS_RATE）→ ≧1 で 'conscious'。
- 閾値：AWARENESS_RATE 0.03、AWARENESS_TOUCH 0.07（≒427m。NascentBody.ts:27-28）。≧約34Tick触れ続ける計算。
- 場所：NascentBody.ts:behaveNascentHighlander:50-116。
- 印：**C**。根拠：入力はすべて本人の目（結節は deedSee×3 の内側）・知覚した海の民・自分の記憶。`nearForMeter`（:88）等は測定のみ（noteHumanoidTick へ渡るだけ）。
- 注：a15a2af報告 :348-349 の意識を得た数 209。

#### M-04　意識の主（awareOf）を決める
- 誰：意識が満ちたティックの山の民。入力：そのTickに知覚していた海の民 seen.o、目に入る結節 nearNode（M-03 と同じ）。順序：seen.o があり seen.d≦dNode なら主＝その海の民（awareOf={kind:'abyssal', id}）、そうでなければ結節（{kind:'node'}）。結節も海の民もなければ awareOf=null。
- 場所：NascentBody.ts:100-111。印：**C**（知覚したものだけ）。
- 数：a15a2af報告 :348-350 — 主（海の民）を覚えた 21、場所（結節）を覚えた 188（209体中）。

#### M-05　意識直後の佇み → 70Tickで登り始める（伴侶なしの場合）
- 誰：genesis==='conscious' の山の民。入力：自分の partnerId、genesisTimer、awareOf、見える範囲の主（seenById＝deedSee内かつperceivesPerson）、自分の y、attentionOf（注意対象）。
- 順序（NascentBody.ts:117-199）：伴侶あり → 結ばれた場所/拠点に留まる（advanceBasePlan が先 :131、なければ bondX/bondY :136、なければ最後に見た伴侶 :140-142）／伴侶なし → genesisTimer++ → <70 かつ awareOf あり：主（abyssal）なら主が見えれば主の位置、見えなければ最後に見た場所（awareX/Y）、場所（node）なら注意対象が見えればその位置、なければ覚えた場所へ → ≧70 または awareOf なし：y=0.15 へ登る → y≦0.28 で genesis='climbed'（以後 nascentPair=false。蓄積の窓が閉じる）。
- 閾値：CONSCIOUS_LINGER=70、CLIMBED_Y=0.28（NascentBody.ts:30,32）。
- 印：**B**（固定の70Tick。到達後は伴侶がいなければ必ず登る）。内訳：伴侶・主・位置の読みはC。総合はB。
- 数：a15a2af報告 :351-352 — 伴侶なく佇み終えた 207、伴侶なく登り終えた 203。

#### M-06　海の民が潮間帯へ出る（越境の発生）— 出会いの相手側
- 誰：海の民（cycleState==='home'）。
- 入力：本人の好奇心 curiosity・空腹（satiety）・体力、本人が感じた潮の段 `c.tide`（feltTide：env.tideLevel を 0.25/0.5/0.75 で3段に丸めた値。Perception.ts:101,111-118）、本人の lastCyclePhase。
- 順序（BandStages.ts:seaTideStage:160-193）：潮の相が変わった Tick のみ評価 → 相が outPhase かつ home → excursionHeldBack（生理の線）でなければ feelsExcursionUrge：excursionUrge += (0.48+0.35·curiosity)·(1+2·hunger)·weather；≧1 で越境（cycleState='excursion'）。越境中の行き先は awayStage（:295-324）：帰還中でなければ注意対象（attentionOf、bondWith の最大の相手）の位置か最後に見た場所、なければ今の x のまま越境の帯へ。
- 閾値：EXCURSION_URGE_BASE 0.48、EXCURSION_URGE_CURIOSITY 0.35（worldConstants.ts:78-79）、AWAY_MIN_ENERGY 40・HUNGRY_NATIVE 30（NativeSocialLife.ts:21,23）。
- 印：**未分類**。根拠：本人の身体・好奇心はC、帰還中・注意対象はC、だが「潮の相が切り替わる」信号は世界の潮位 env.tideLevel（世界時計から作る。WorldState.ts:471 computeEnvClocks）を知覚の段に丸めた値で、全個体が同じ時計で一斉に切り替わる。知覚段として渡される設計（JudgeCtx.tide）だが元は全員共通の世界信号。AかCか判定を保留。
- 数：a15a2af報告 :339「越境先の行き先」の内訳（最後に見た場所10532、本人の今いる所から帯へ42875、見えている注意対象3002）。

#### M-07　注意対象（Attention）の決定
- 誰：伴侶のいない個体で、bondWith が非空、または主を覚えた山の民。
- 入力：本人の bondWith（蓄積の記憶）、見える範囲の相手（seenById）、本人の接触記憶の引力（pullTo＝contacts の pull。同値の決め手だけ）、awareOf。
- 順序（Attention.ts:62-110）：伴侶あり→null → 候補なし→null → 主を覚えた山の民：主のみ → それ以外：bondWith の今の蓄積（e.v·exp(−Δt/1000)）が最大の一人（同値→最後に見た tick の新しい方→記憶の引力）→ 見えていれば位置を更新、見えなければ最後に見た場所。
- 閾値：BOND_FADE_TICKS=1000（MateBonds.ts:20）。
- 印：**C**。根拠：すべて本人の記憶と知覚。pullTo は他者の今の W を読まない（:118-121 コメントと実装一致）。

#### M-08　伴侶形成の距離・知覚のゲート（相互作用ループの入口）
- 誰：全個体（自分の番）。入力：候補（agentGrid／全員）の位置、perceivesPerson。
- 順序（AgentInteraction.ts:134-148,188）：|Δx|,|Δy|≦maxCheckBox → odist ≧ reach（max(影響圏, 0.052·myRepel·k)）なら次へ → [W引力/斥力 M-09] → 間合い（押し返し :178-185）→ odist<影響圏 の中で、異種の組（:262）は odist<0.085k（約136m）→ 蓄積資格 M-11 で copresent（perceivesPerson）。
- 閾値：影響圏 0.075·√max(0.1,scaleFactor)·k（:117）。scaleFactor は gainTransgression で増える（WorldAgent.ts:713-721、:263 で毎Tick+0.3〜0.8）。
- 印：**C**。根拠：距離は物理的な近さで、最終的に perceivesPerson（視界・霧・遮蔽・種族の目と耳。InterpreterSense.ts:14-17, Sight.ts:90-93）を通る。（注）距離の門の側は相手の実際の位置を読むが、知覚距離（約400m〜）が 136m を上回るので実質は知覚と同じ。霧・遮蔽では知覚で落ちる。

#### M-09　W の引力・斥力（相手の W を直接読む）
- 誰：全個体。入力：**本人の w と相手 other の w**（`wForce(agent.w, other.w)`：AgentInteraction.ts:150）。
- 式（WForces.ts:32-59）：q_k = a_k·b_k + λ·a_k·(M b)_k/2（k=0..2、M=Relations.ASYMMETRIC_W）。正の和＝引力、負の大きさの和＝斥力。FORCE_SCALE 0.5 で割って 0〜1。W4（k=3）は引力・斥力に入れず、mateDrive/mateFriction/mateAversion（:100-113）へ。
- 事実：初期の山の民の w1 は正（0.45〜0.90）、w2,w3 は負（−0.90〜−0.45）。海の民の w1 は負（−0.60〜−0.15）、w2,w3 は正（0.45〜0.90）（WorldAgent.ts:484-509、個体差 dev は後で加算 :515）。同軸積 a_k·b_k は 3軸とも符号が逆（＝斥力側）。引力側は非対称項 a_k·(M b)_k/2 からのみ生じる。
- 印：**A**。根拠：相手の内部値 other.w をそのまま読む。同ファイルの Relations.noteContact（:76-）や Attention.pullTo は「推量 guessW／接触記憶の pull」に置き換え済みだが、この呼び出し（:150）には置き換えがない。

#### M-10　W による接近（相手へ寄る方向づけ）
- 誰：全個体。入力：M-09 の pull（相手の真の W 由来）、見える距離 deedSee 内、perceivesPerson、注意対象（M-07）、自分の状態（帰還中 homeward／採食の往復 forage／伴侶あり／生理の線以下）。
- 順序（AgentInteraction.ts:191-207, 364-386）：影響圏内 → pull>0 → odist≦deedSee → 注意対象か最強候補の置き換え時だけ perceivesPerson → 候補。注意対象が見えていればそれを優先 → wApproachHeldBy（:59-65：帰還中・採食の往復中・伴侶あり・生理の線以下なら抑える）→ 抑えなければ速度に PARTNER_HOLD_PULL(0.0032)·pull を足す。
- 閾値：PARTNER_HOLD_PULL 0.0032、PARTNER_HOLD_STOP 0.022（:52-53）。
- 印：**A**（内訳：pull は相手の W＝A、知覚・注意・本人の身体はC）。
- 注：pull≦0 の相手は接近の候補にならない（:190-191,:129-130 コメント）。

#### M-11　異種の蓄積の資格（成立の前段）
- 誰：自分の番の個体 agent と、影響圏内かつ 0.085k 以内の異種（山×海）other。
- 入力・順序（AgentInteraction.ts:262-274、&& の評価順）：
  1. `isCrossSpecies && (tidalPair || nascentPair) && odist<0.085k`
  2. `nascentPair`（山の民の genesis==='conscious'。:257）… 山の民の本人の状態（C）。海の民の番でも山の民側を見る。
  3. `!agent.formerHuman && !other.formerHuman`（他者の元人間フラグ：A）
  4. `agent.partnerId===null && other.partnerId===null`（**他者の伴侶状態：A**）
  5. `agent.sex !== other.sex`（他者の性：コードは内部フィールド直読み。外見で分かる量だが知覚経路を通さない：未分類）
  6. `nascentMayBond(agent, other)`（:514-518：山の民が主を覚えているなら主だけ。本人の記憶awareOf＋other.id：C）
  7. `agent.cooldown===0 && other.cooldown===0`（**他者の出産後の冷却：A**）
  8. `copresent`＝perceivesPerson（C）
- **年齢は条件にない**（子を持てる年齢の前から蓄積が進む。:277-278 コメント）。
- なお tidalPair（取り残された組。:211-215）だけで nascentPair でない組は、:263 の gainTransgression だけ起きて蓄積・成立の枝に入らない（:264 の条件が nascentPair を要求）。
- 閾値：cooldown 0（出産後に 70、WorldProcesses.ts:179）。
- 印：**A**。根拠：other.partnerId、other.cooldown、other.formerHuman の直読み。
- a15a2af報告 :357-358：意識直後の 伴侶の組 延べ358Tick／3組、蓄積 3921Tick（:356）。

#### M-12　異種の蓄積量（1Tickの gain）
- 式（AgentInteraction.ts:280）：gain = (0.35 + 1.7·(mateDrive(agent.w, other.w) + force.pull)) × (1 − 0.5·clamp(mateFriction(agent.w, other.w) + force.push, 0, 1)) × (bothStranded ? 1 : 0.6)。
- 入力：本人と**相手の w（w4 の正の部分の平均、w4 の差、w1〜3 の引力・斥力：他者の内部値）**、`bothStranded`＝`agent.cycleState==='stranded' && other.cycleState==='stranded'`（:209-210。他者の周期状態）。
- 閾値・定数：0.35、1.7、0.5、0.6（コード内固定）。mateDrive 範囲 0〜1（WForces.ts:100-103）。山の民の cycleState は意識直後は既定 'home'（WorldAgent.ts:355）で、'stranded' は反抗（triggerRebellion :743,752）か越境・帰還の失敗でだけ。
- 印：**A**（other.w・other.cycleState）。定数部分はB。

#### M-13　蓄積の記録・薄れ・押し出し（相手ごとの記憶）
- 誰：本人（bondWith を持つ）。入力：本人の bondWith（最大4人。id,v,t,x,y,seen,offer）、perceivesPerson（見えた時だけ最後に見た場所を更新）。
- 順序（MateBonds.ts:30-57）：既存の相手 → v = 薄れた現在値 + max(0,gain)、t=今、見えていれば markSeen／なければ新規 push、5件目で最も薄い相手を splice（押し出し。noteCausal 'mate:蓄積の押し出し'）。薄れ：exp(−Δt/BOND_FADE_TICKS)。
- 閾値：BOND_SLOTS=4（:19）、BOND_FADE_TICKS=1000（:20）。
- 印：**C**。根拠：本人の記憶のみ。見えた時だけ位置を更新（:33-35,41）。
- 他の読み手：liveBondOf（:60-63）、Attention.nowOf（Attention.ts:113）。bondWith の書き手は MateBonds.addBondProgress と、成立時の `= []`（AgentInteraction.ts:311-312,352-353）と、申し出の offer 印（MateConsent.ts:141）だけ。

#### M-14　申し出と同意（一方ずつの相互同意）
- 誰：自分の番の本人 self と相手 other。
- 入力：**本人の bond（M-13）**、閾値、`offerOpen(other→self)`：**相手 other の bondWith の中の self への記録（offer が立っているか）・相手の今の蓄積・相手の partnerId**（MateConsent.ts:116-121）。perceivesPerson（測定用の perceived のみ。判断ではなく、呼ぶ側の copresent が先にゲート）。
- 順序（MateConsent.ts:129-145）：bond<閾値 → 'none' → 相手の申し出が生きている（相手が無伴侶 && offer 立ち && liveBondOf(相手→自分)≧閾値）なら 'consented'（本人が同意）→ そうでなければ、本人の記録に offer=tick を立てて 'offered'。申し出は相手の partnerId を書かない。
- 閾値：CROSS_BOND_THRESHOLD=20（AgentInteraction.ts:72）、HUMAN_BOND_THRESHOLD=14（worldConstants.ts:103）。
- 印：**A**。根拠：offerOpen が相手の内部記録（bondWith.offer, v, t）と相手の partnerId を読む。両者が互いの申し出を知覚・伝達する経路（言葉・身振り等）はコードにない。本人側（bond≧閾値、自分の offer）はC。
- 数：a15a2af報告 :357「伴侶成立 延べ3」。蓄積は多数のTickあるが、双方が閾値20に達し、一方の申し出が生きているうちに他方の番が来て、が重なった回数。

#### M-15　伴侶成立の書き込み（異種）
- 誰：同意した側 agent の番（呼ぶ側）。
- 入力：agent・other の位置、**other の見えたものの記憶 personFix(other, agent.id, agent)**（:295：other がいま agent を知覚していればその位置、なければ other の最後に見た場所の記憶。InterpreterSense.ts:30-35）。
- 書くもの（AgentInteraction.ts:285-314）：agent.mateX/Y/Seen；other.mateX/Y/Seen（fix があれば）；双方の bondX/bondY=その時の実際の位置・bondSet=true；`agent.partnerId=other.id; other.partnerId=agent.id`；双方の bondWith=[]；agent.gestationTimer=0。
- 印：**A**（personFix が相手の記憶を読む）。同時に**B**（同意の一方の番で、相手の partnerId・bondX・bondWith を相手の関与なしに書く。結果は条件が整えば保証される）。総合A、内訳 A＋B。
- 注：成立に子を持てる年齢は要らない。`!agent.canConceiveWith(other)` は測定のみ（:287）。

#### M-16　伴侶ができた後の居場所（成立後の暮らし）
- 誰：伴侶のいる山の民・海の民。順序（OneJudgment.ts:70-86 の段の並び）：夜の家族の拠点 → 務め・職（伴侶ありは physiologyPulls が常にtrue：NativeSocialLife.ts:32 で入らない）→ 形成中の身体（NascentBody：山の民 conscious。伴侶あり枝 :119-143）→ 終わりの身体 → 反抗 → 伴侶を失った往復の片付け → 潮の変わり目 → **伴侶との暮らし（BandStages.bondStage:118-136）**：海の身体（bondForage）は bondForageAim（空腹・体力が線 HUNGRY_NATIVE30/AWAY_MIN_ENERGY40 を下回れば故郷の海の深みへ食べに行き、戻ってから拠点づくりの往復→伴侶が見えればそのそば→bondX/bondY→最後に見た場所）、山の身体は advanceBasePlan→partneredHighlanderAim（NativeWays.ts:48-70）。
- 入力：本人の体力・食料値、seenById（見える伴侶）、bondX/Y・mateX/Y/Seen（本人の記憶）、basePlan（本人の記憶）。
- 印：**C**。根拠：すべて本人の知覚・記憶・身体。（注）山の民の conscious は代謝対象外（§0.4）なので、体力が回復しない。

#### M-17　異種の組が解消される経路（摩擦による解消は異種にはない）
- 摩擦の解消 partnerStrainStep の呼び出しは `agent.species==='human' && other.species==='human'`（AgentInteraction.ts:161）の中にだけある。**異種の組（山×海）に摩擦で別れる判断はコード上存在しない。**
- 異種の組の伴侶が外れる経路は、(a) 死・再分化：FateAndMortalityProcessor.ts:releasePartner:107-111（呼び出し :132,156,205,223）、redifferentiate:66-70；(b) processReproduction で相方が世界にいない時の掃除：WorldProcesses.ts:79-84。
- 印：**B**（解消の判断なし。保証された存続）。内訳：(a)(b) は世界処理が全個体を走査して行う（A相当だが判断ではない）。

#### M-18　人間同士：蓄積の資格
- 誰：人間×人間、odist<0.085k。
- 順序（AgentInteraction.ts:329-336）：`canBond(agent, other)`（**双方の satiety ≧ BOND_SATIETY=60**：PopulationCarryingCapacity.ts:52,204-206）→ 双方 partnerId===null → `agent.canConceiveWith(other)`（**異性・双方子を持てる年齢**：WorldAgent.ts:646-648）→ 双方 cooldown===0 → copresent。
- 印：**A**。根拠：other.satiety・other.partnerId・other.cooldown・other の年齢と寿命・性の直読み。copresent は C。
- a15a2af報告：人間の数 0（標準の走りでは人間が生まれない）。

#### M-19　人間同士：蓄積量
- 式（AgentInteraction.ts:340-344）：gain = (0.5·mateDrive + 0.5·pull + 0.2) × (1−0.5·clamp(mateFriction+push,0,1)) × (1.2+0.8·heritageSim) × bondBias × 2。heritageSim = 1−|agent.heritage−other.heritage|·0.5（:327）。bondBias（MateBonds.ts:73-78）= tongue(同語1／異0.7) × (0.8+0.4·trust(既定0.5))、tongue は langOf(a)/langOf(b)。
- 入力：本人と相手の w（A）、**相手の heritage（A）**、**相手の言語 langOf(b)（A）**、本人の接触記憶の trust（c=a.contacts.find(fromId=b.id)。C。SpeakerTrust.ts:299 が書く）。
- 印：**A**。

#### M-20　人間同士：申し出・同意・成立
- AgentInteraction.ts:345-356。mateIntent は M-14 と同じ（閾値14）。成立：双方の partnerId・bondWith=[]・gestationTimer=0。bondX 等は書かない（異種とは違う）。印：**A**（M-14 と同じ根拠）。

#### M-21　人間同士：摩擦による解消
- 誰：人間×人間の伴侶、odist<0.085k かつ perceivesPerson（:161-163）。
- 式（MateBonds.ts:81-93）：strain = mateFriction(a.w,p.w) + force.push + mateAversion(a.w,p.w)；hold = mateDrive + force.pull；partnerStrain = max(0, partnerStrain + 0.004·strain − 0.002·hold)。partnerStrain ≧ 1 かつ 双方の gestationTimer≦0 → 双方 partnerId=null、partnerStrain=0。
- 閾値：STRAIN_RATE 0.004、STRAIN_LIMIT 1（MateBonds.ts:22-23）。身ごもっている間は別れない（:87）。
- 印：**A**。根拠：p.w（相手の真の W）、force（M-09 の真の W 由来）、p.gestationTimer（相手の内部値）。本人側の知覚ゲートはC。

#### M-22　人間の伴侶との暮らしの行き先
- HumanBehavior.ts:92-96 → HumanWays.ts:partnerHomeAim:18-28。入力：本人の住まい（dwelling）、見た覚えのある伴侶の住まい（rememberedHomeOf：本人の見えたものの記憶）、homeX/homeY。印：**C**。

---

## 連鎖2：拠点の準備（場所の決定 → 材 → 現地にいる → 完成）

決定は processReproduction の中の ensureBase（B-01〜B-06）。実際の建築は、異種の組なら BaseBuilding の往復（B-08〜B-14）、人間同士なら ensureBase の中でその場で一度に（B-07）。

#### B-01　既存の拠点の判定（baseOf）と「もう整っている」の早期 return
- 誰：世界処理（processReproduction → ensureBase）が mother・father 二人を見る。
- 入力：mother.dwelling・father.dwelling（**二人分の内部記録**）。baseOf(a)＝`usable(a.dwelling) && inDomain(a.dwelling.y)`：integrity≧BASE_INTEGRITY(0.3) かつ y∈[0.34,0.6]（Family.ts:30,32,47,51-53）。
- 順序（Family.ts:65-69）：mb=baseOf(mother)、fb=baseOf(father) → `mb && mb===father.dwelling` なら true（懐胎してよい）。
- 閾値：BASE_INTEGRITY 0.3、CHILD_DOMAIN [0.34,0.6]。
- 印：**A**。根拠：他方の dwelling を読む（同一オブジェクト参照の比較）。
- 注：山の民・海の民の通常の住まいは homeY=NATIVE_HOME_Y（WorldAgent.ts:436）で子の領域の外にあり、baseOf は null（Family.ts:47 の inDomain 条件）。

#### B-02　一方が拠点を持つ時、他方が移る（共有）
- 順序（Family.ts:70-82）：shared = mb ?? fb。rel = clamp((relationTo(mother→father)+relationTo(father→mother))/2, −1, 1)（二人の接触記憶：Relations.ts:relationTo:111-115）。shared があれば `spaceHash(mother.id·31+father.id, tick) < clamp(0.25+0.5·rel, 0.05, 0.9)` で moveIn(mother, shared), moveIn(father, shared)（座標は動かさず homeX/homeY と dwelling を書き換えるだけ）、true／でなければ conceptionDeferred++ して false。
- 閾値：0.25, 0.5, [0.05,0.9]（Family.ts:74）。spaceHash は id と tick のハッシュ（SpaceTypes。乱数の流れを使わない）。
- 印：**A**（father の dwelling・contacts：二人分の記憶を世界処理が合算）。内訳：ハッシュ抽選は個体の状態と無関係な固定の抽選＝B相当。移動は物理的な移動なしの書き換え（B）。総合A。

#### B-03　異種の組：計画済みなら待つ
- Family.ts:83-88：`cross && hasBasePlan(mother, father)` → conceptionDeferred++ して false。hasBasePlan（BaseBuilding.ts:79）は双方の basePlan.partnerId の突き合わせ（**二人分の記憶**）。印：**A**。

#### B-04　建てると決める（drive）
- 誰：世界処理が、体力の高い側（builder）を選び、二人から式で。
- 入力：builder＝`mother.energy>=father.energy ? mother : father`（**二人の体力**）、w4=(max(0,mother.w[3])+max(0,father.w[3]))/2（**二人の W4**）、food=clamp((foodHeld(mother)+foodHeld(father))/6 + (mother.satiety+father.satiety)/400, 0, 1)（**二人の蓄え larder と食料値**）、body=clamp(builder.energy/100,0,1)、hasElsewhere=usable(mother.dwelling)||usable(father.dwelling)、rel（B-02）。
- 式（Family.ts:89-99）：drive = clamp((0.04+0.12·w4+0.08·max(0,rel))·(0.4+0.6·food)·(0.3+0.7·body)·(hasElsewhere?0.6:1), 0, 0.5)。`builder.energy < BUILD_ENERGY(30) || spaceHash(builder.id·131+7, tick) ≧ drive` → conceptionDeferred++ して false。
- 閾値：BUILD_ENERGY 30（Family.ts:34）、drive 上限 0.5、係数 0.04/0.12/0.08/0.4/0.6/0.3/0.7/0.6。
- 印：**A**。根拠：二人の energy・w・larder・satiety・dwelling・接触記憶を世界処理が直接読む。ハッシュ抽選（≒毎Tick drive の確率）はB相当。他方の内部状態を本人が知覚する経路を通らない。
- 注：natives の larder（foodHeld の元）に食料が入る経路は Harvesting.ts:233 などが書くが、山の民・海の民が実際に蓄えを持つかは本スコープでは追えない（追えない：natives が goHarvest を走らせるかの確認が必要）。持たなければ food は (satiety の和)/400 ≦0.5 になる（式の読み）。

#### B-05　建築地の式
- Family.ts:100-109：x=(mother.x+father.x)/2、y=(mother.y+father.y)/2（**二人の実際の位置**。知覚と無関係）。既存の使える住まい old（mother優先）があれば (x,y) と old の中点。x∈[0.05,0.95]、y∈[0.35,0.59]（CHILD_DOMAIN±0.01）に丸める。
- 印：**A**（二人の現在位置を世界処理が直接読む）。固定の範囲丸めはB。総合A。
- 注：a15a2af報告 :442-446 の唯一の建築地は (0.461, 0.444)＝帯域3（0.28〜0.5）で、材（blackwood_tree）は帯域4（y 0.5〜0.68）。

#### B-06　異種：拠点づくりの記憶を二人に書く
- Family.ts:110-115 → BaseBuilding.ts:beginCrossBase:82-98。site（建築地の台帳 state.baseBuild.sites）を作り、**二人の basePlan を同時に書く**（siteId, partnerId, x, y, decidedTick）。その場では建てず conceptionDeferred++ して false。
- 印：**B**（相手の関与・知覚なしに二人の「記憶」が同時に成立する。決定は B-04 のA入力で、記録は保証）。
- 数：a15a2af報告 :438-442 — 決めた組 1（550海・602山、決めた Tick 1785、終わりの理由「死」）、往復を始めた 0。

#### B-07　人間同士：その場で建てる（buildDwellingAt, route='family'）
- Family.ts:116-127 → Exposure.ts:buildDwellingAt:482-。
- 入力：builder の位置と建築地の距離、builder の手の届く帯域（reachableBands(a)＝今の y と±0.03 の帯域：Harvesting.ts:139-142）、DWELLING_MATERIAL[builder.species]（人間→'materials'）、生態系の台帳（harvestProduct）、builder の体力。
- 順序（Exposure.ts:482-530）：`isAt(builder, 建築地)`（≦60m）でなければ null＝建たない（歩かせない）→ gatherDwellingMaterial：手の届く帯域に材の帯（materials＝blackwood_tree：band4。ecologyAndIndustries.ts:112）があるか → なければ null → harvestProduct(DWELLING_EFFORT=3) → `builder.energy -= DWELLING_ENERGY(12)` → got<DWELLING_MIN(2.5) なら materialShort++ して null → newDwelling → moveIn(mother), moveIn(father)。
- 閾値：DWELLING_EFFORT 3、DWELLING_MIN 2.5、DWELLING_ENERGY 12（Exposure.ts:56-59）、AT_VENUE_M 60。
- 印：**B**。根拠：材の種類・帯域は固定表 DWELLING_MATERIAL（Exposure.ts:70）と種の定義から決まり、本人の知覚・記憶に依らない。成立時に他方の dwelling/home を書く（moveIn）のも保証。内訳：在場（isAt）・手の届く帯域・体力はC、生態系の出来高は世界の台帳（物理結果）。
- 注：Family 経路では、建築地に builder が「たまたま」いる時だけ建つ。建築地へ行く移動は生じない。人間が生まれていない標準の走りでは通らない（a15a2af報告 人間数0）。

#### B-08　異種の拠点づくりの往復に入る（advanceBasePlan の入口）
- 誰：basePlan を持つ伴侶のいる個体の、自分の番（bondStage／NascentBody の conscious 伴侶枝から呼ばれる。BandStages.ts:bondStage:118-136, bondForageAim:226- の末尾, NascentBody.ts:131）。
- 入力：本人の basePlan（記憶）、**site 台帳 siteOf（state.baseBuild.sites。site.endTick）**、**partner＝state.agents.find（世界から相方を引く）**、本人の体（ableToHaul）。
- 順序（BaseBuilding.ts:182-191）：plan なし→null → site なし／site.endTick≧0／partner なし／plan.partnerId≠partner.id → null → headingToRest（age>0.88maxAge、海の民 noise>94、山の民 etherealness>85。AgeRest.ts:7-9）は測定のみ → `ableToHaul`（:75-77）：energy≧40（AWAY_MIN_ENERGY）&& satiety≧30（HUNGRY_NATIVE）&& !headingToRest && !forage && !homeward && !trapped でなければ null（その間は既存の留まり方）。
- 閾値：AWAY_MIN_ENERGY 40、HUNGRY_NATIVE 30（NativeSocialLife.ts:21,23）。
- 印：**A**。根拠：site 台帳と、世界から引く partner（存在・死）を距離・知覚なしに読む。ableToHaul は本人の体＝C。
- 注：conscious の山の民は代謝対象外のため体力が回復せず（§0.4）、energy<40 になれば ableToHaul が false になる（式の読み）。

#### B-09　往復の担い手（isCarrierNow）
- BaseBuilding.ts:252-285。入力：perceivesPerson(a, partner) が偽なら「自分の計画と体で担う」（true）。真なら partner.basePlan・ableToHaul(partner)・pp.advanced・両者の energy。体力の高い側が第一候補（同値は id 小）。第一候補が動けなければ他方。荷を背負った往復の途中は交代しない。荷なしで止まっている相方の往復は `pp.trip=null`（相方の記憶を書き換える）で引き取る。
- 印：**C**（相方の内部は知覚している時だけ読む。noteKinRead は測定のみ）。内訳：pp.trip=null の書き込みは相方の記憶への書き込み（B相当だが知覚ゲート下）。総合C。

#### B-10　材の帯へ歩く（往路）
- 入力：materialBands(state)（BaseBuilding.ts:43-51：生態系の**種の定義表**から product==='materials' の band を集める＝帯域4）、本人の y、reachableBands、nearestBandY（:56-69：今の x のまま、材の帯の境目の内側の最も近い y）。
- 順序（:203-208）：往路 phase='out' で、手の届く帯域に材の帯が含まれていなければ `{x:a.x, y:nearestBandY}` へ歩く。
- 印：**B**。根拠：材の場所を「固定の帯域表」から知る（本人は材の場所を見ても覚えてもいない。コメント :7-8「生態系のパッチや残量は見ない」）。位置・身体はC。総合B。

#### B-11　材を採る（gather）
- BaseBuilding.ts:288-341。入力：reachableBands（本人の今の y）、`need = max(0, DWELLING_MIN − site.units)`（**建築地の台帳の置かれた材の量。本人は建築地にいない**）、fitLoad／carryCapKg／loadKg（本人の身体の持てる重さ。space/Load）、harvestProduct の実際の出来（生態系）。
- 順序：手の届く帯域に材の帯がなければ violation → trip.phase='back' → want=fitLoad(need)≦EPS なら採らない → effort=min(want·(3/2.5), freeUnits) → harvestProduct → 体力 −(12·effort/3) → got≦EPS なら空手で戻る → plan.carry=got。
- 閾値：DWELLING_MIN 2.5・EFFORT 3・ENERGY 12、MATERIAL_UNIT_KG（Load.ts）。
- 印：**A**（site.units の読み）。内訳：持てる量・帯域はC、生態系の出来は物理結果。
- 数：a15a2af報告 :438 採取の試み 0（往復を始めた 0）。基準 2fe8da1（:510）では「建築場所に在場した44件のすべてで材が手の届く帯域になかった」。

#### B-12　運ぶ（復路）と置く
- BaseBuilding.ts:194-202, 344-364。入力：plan.x/y（本人の記憶の建築地）、isAt(a, site)（≦60m）、plan.carry。復路は aimAt(site)（建築地の少し先を目指す :168-176）、isAt で place：site.units += carry、plan.trip=null。
- 印：**C**（本人の記憶の座標と本人の位置）。書き込み先の site 台帳は結果。

#### B-13　建てる（材が揃い、建築地に在場）
- 誰：往復をしていない担い手候補。順序（BaseBuilding.ts:219-228,367-389）：`need = DWELLING_MIN − site.units`（**site 台帳**）≦EPS なら：isAt(a, site) → build（newDwelling → `site.units -= 2.5` → moveIn(a), **moveIn(partner)**、basePlan を二人とも null、site.endReason='建った'）；isAt でなければ建築地へ歩く。need>EPS なら担い手判定（B-09）→ 往復開始（plan.trip=out）。
- 閾値：DWELLING_MIN 2.5、AT_VENUE_M 60（建築地から約60m以内）。
- 印：**A**（site.units を遠くから読む）＋**B**（建った時、相方の dwelling/home を相方がその場にいなくても書き、双方の basePlan を消す）。総合A。
- 数：完成した拠点 0（a15a2af報告 :438, :506, :608）。

#### B-14　拠点づくりの記憶の終わり（maintainBasePlans）
- BaseBuilding.ts:133-165（processFamilies から毎Tick。Family.ts:174）。条件の順：相方が世界にいない→終了('死（伴侶が亡くなった）')（**世界の死を知覚なしに知る**）→ `a.partnerId !== plan.partnerId || partner.partnerId !== a.id`→終了（**相方の伴侶状態**）→ baseOf(a) があれば終了('既存の拠点を共有')。なければ、本人が相方を知覚している時だけ baseOf(partner) を読む（noteKinRead は測定）。
- 印：**A**（相方の存在・partnerId の直読み）。拠点を知覚で読む部分はC。
- 数：a15a2af報告 :442-446 終わりの理由「死」。

#### B-15　拠点が「使える」条件と傷み
- usable：integrity≧0.3（Family.ts:32,47）。integrity は space/Fatigue.ts:181（d.integrity = clamp(1−ratio,0,1)）で疲労から決まる（式はこのスコープでは追わない：追えない）。integrity≦0 で a.dwelling=null（Exposure.ts:107）。
- 印：**C**（本人の住まいの状態）。

#### B-16　拠点が整った時、二人の戻る場所を拠点にする
- WorldProcesses.ts:117-123：異種の組で conceiving かつ mother.dwelling があれば、**mother の dwelling の座標を二人の bondX/bondY に書く**（bondSet=true）。
- 印：**B**（相手の記憶 bondX を一括して書く）。

---

## 連鎖3：懐胎（伴侶成立後の条件・出産・出生・親のふるまい）

processReproduction（WorldProcesses.ts:71-229）は、全個体の step のあとに世界処理として全員を走査する。以下、すべて「世界処理が二人の内部状態を直接読む」形。

#### G-01　ペア走査の入口
- WorldProcesses.ts:77-88：`a.partnerId===null`なら飛ばす → `agentMap.get(a.partnerId)` が無ければ a.partnerId=null・gestationTimer=0（死んだ相方の掃除）→ `a.id < p.id` の側だけが組を処理（一組一回）。
- 印：**A**（相方の存在を世界から引く）。

#### G-02　母と父の決め方
- :92-93：mother = a.sex==='female' ? a : p（同性の組なら p が mother になるが、後段 :128 の `a.sex !== p.sex` で弾かれる）。性は誕生時の乱数 FEMALE_BIRTH_RATIO=0.525（WorldAgent.ts:443, worldConstants.ts:89）。
- 印：**B**（固定の性別割当）。

#### G-03　そばにいる（near）
- :97：`near = dist < 0.085`（二人の**実際の位置**の距離、約518m）。知覚（perceivesPerson）を通らない。
- 印：**A**。根拠：二人の座標を世界処理が直接読む。知覚が条件にない（蓄積側は M-08 の約136mで知覚つき。この門は別の定義）。
- 注：異種の組は、海の民が採食に故郷の海の深み（y≈0.88）へ下りる間（BandStages.ts:bondForageAim）は二人の距離が約0.3以上になる（式の読み）。

#### G-04　子を持てる年齢（ageOk）
- :103：`ageOk = mother.isFertile && (!isCross || father.isFertile)`。isFertile＝age/maxAge ∈ [0.2, 女0.6／男0.8)（WorldAgent.ts:640-643）。異種の組は双方、人間同士は母だけ。
- 閾値：FERTILE_START_RATIO 0.2、FEMALE_FERTILE_END_RATIO 0.6、MALE_FERTILE_END_RATIO 0.8（worldConstants.ts:91-93）。
- 印：**A**（二人の age・maxAge を直読み）。閾値はB。
- 数（式の読み）：山の民で fertile 開始は age 84〜112、女の終わりは 252〜336。

#### G-05　conceiving の分岐の順
- :107-127：`near && ageOk` のとき、(1) mother.gestationTimer>0 または a.sex===p.sex または「異種でも人間同士でもない」→ conceiving=true（始まった胎は止めない）／ (2) else if mother.cooldown>0 → false（noteCooldownDeferred は測定）／ (3) else conceiving = **ensureBase(mother, father)**（B-01〜B-06）。異種で conceiving なら B-16。
- 印：**A**（二人の内部状態を直読み）。

#### G-06　母の出産後の冷却
- 値：異種の出産後 70（WorldProcesses.ts:179）、人間同士 HUMAN_BIRTH_COOLDOWN=10（worldConstants.ts:100、:217）。毎Tick −1（AgentBehavior.ts:88）。母の cooldown のみを見る（:109-113。父の cooldown は見ない）。
- 印：**A**（mother の cooldown。伴侶側の内部値）。値はB。

#### G-07　懐胎の成立（gestation）
- :128-139：`a.sex !== p.sex && (mother.gestationTimer>0 || conceiving)`。`gestation = mother.species==='human' ? gestationRate(...) : 1`。mother.gestationTimer≦0 の最初のTick：gestation>0 なら懐胎を記録（noteConception）、＝0 なら「食料・子の飢えで懐胎が進まない」。mother.gestationTimer += isCross ? min(1,gestation) : gestation。
- **異種（母が山の民・海の民）**：gestation=1 固定。食料・子の飢え・拠点以外の条件なし。印 **B**（固定の1）。
- **人間同士**：gestationRate（PopulationCarryingCapacity.ts:190-201）：mother.satiety≧60（GESTATION_SATIETY :54）→ 胎が始まる前は mother.childHungry||partner.childHungry なら0（childHungry は PCC.ts:229-240 が世界の全個体を走査して、子の satiety<15 の時に親に立てる：**子の内部値を世界処理が親へ書く**）→ means=二人の larder＋(二人の wealth)/mother.priceSeen.food、dependents=max(familyNeed)（同じ走査で積む）、`means < (4·1 + dependents·2)·0.7` なら0（CHILD_FOOD_DAYS 4、DEPENDENT_FOOD_DAYS 2、:57,59）→ satiety≧85 で1.3、他は1。印 **A**（partner の larder・wealth・childHungry・familyNeed、子の satiety）。母の satiety・priceSeen はC。
- 総合：異種B、人間同士A。

#### G-08　妊娠の進行と所要
- :139-140：reqTime = 異種 34、人間 HUMAN_GESTATION_TICKS=6（worldConstants.ts:98）。一度身ごもれば、二人が離れても胎は育つ（near を再度要求しない：:128 の条件は gestationTimer>0 で足りる）。ただし伴侶関係が残っていることが走査の前提（G-01）。
- 印：**B**（固定の所要）。

#### G-09　出産の成立
- :145：`mother.gestationTimer ≧ reqTime && (isCross || payBirthFood(mother, partner))`。payBirthFood（PopulationCarryingCapacity.ts:121-155）は母の larder から BIRTH_FOOD_COST=2 を取り、足りなければ父が母から AT_VENUE_M 以内にいる時だけ父の larder から取るが、**足りなくても最後に必ず true を返す**（:154）。異種は食料を払わない。
- 印：**B**（出産は保証。人間同士の支払いは結果に影響しない）。内訳：父の在場判定は世界の距離（A相当だが結果に効かない）。

#### G-10　出産（異種）
- :152-181：isDormantEra なら activateNewCivilizationFromBirth（G-18）。`new WorldAgent(..., 'human', mother.x, mother.y, state, rng, a, p)`＋placeAtMother（:64-68）。settleNewborn（G-13）。a.cooldown=p.cooldown=70。伴侶関係・cycleState は切らない（:177-178）。mother.gestationTimer=0。
- 母の健康・介助は見ない（人間同士の resolveBirth と違う）。印：**B**（保証された出産）。

#### G-11　出産（人間同士）
- :182-219：resolveBirth（Medicine.ts:437-465）：bestCarer（世界から介助者を探す）、healthOf(mother)、band→outcome（normal／hard／child_dies／mother_dies／both_die）。hard で母の体力 −35（HARD_BIRTH_ENERGY）。child_dies・both_die 以外は子を生み、母の satiety から min(satiety, 40)（難産は半分）を子へ（:197-200）、住まい内なら child.dwelling=mother.dwelling（G-14）。
- 印：**A**（bestCarer：世界の医療職を走査）。

#### G-12　出産後
- 冷却：G-06。人間同士：satisfyDesire(a/p, 'remain')（:207-208）。誕生ログ（cycleHybridsBorn、totalHybridsBorn）は世界の集計。
- 印：**B**（固定値の書き込み）。

#### G-13　出生の場所と拠点の記録
- 子の座標：出産した母の実際の位置（placeAtMother）。拠点には動かさない。settleNewborn（Family.ts:141-151）：births++、child.independent=false、`base = baseOf(mother) ?? baseOf(father)`（母の拠点を優先）；あれば `moveIn(child, base)`（**子の home と dwelling を、母が拠点にいなくても拠点にする**）、母と拠点の距離≦AT_BASE(0.02) なら birthsAtBase++（測定）。
- 印：**B**（保証された記録の書き込み）。

#### G-14　人間同士：住まいの中で生まれた子の住まい
- WorldProcesses.ts:202-205：`mother.dwelling && shelterOf(mother) > 0`（shelterOf は母が dwelling から DWELLING_REACH=0.03 以内かつ integrity>0：Exposure.ts:92-96）なら child.dwelling=mother.dwelling（settleNewborn の moveIn の後に上書き）。
- 印：**C**（本人の位置と住まい）。

#### G-15　親が夜に拠点へ戻る
- OneJudgment.ts:70-73 の最初の段 → FamilyReturn.ts:familyNightTarget:68-121。
- 入力・順序：`isFamilyNight(env)`＝env.rhythmProgress≧0.85 || <0.12（Family.ts:39-40,154。**世界の社会のリズム時計**）→ kidsIndex（世界の全個体を走査して、独り立ち前・生きている・dwelling ありの子を親 id で索引。**子の independent・energy・dwelling を読む**：FamilyReturn.ts:24-39）→ mine＝親の dwelling と同じ dwelling の子 → 閉じ込め（自分）→ 拠点までの距離≦AT_BASE なら戻らない → 各子について parentReturnsForChild：care=clamp(0.35+0.35·max(0,p.w[3])+0.3·relationTo(p→c)+(satiety>40?0.1:−0.2),0,1)、`spaceHash(p.id·17+c.id, floor(tick/24)) < care`（Family.ts:157-160）→ 身体・往復が先なら譲る（yieldReason：人間は自給の往復・satiety<30・塩化。natives は `genesis!=='climbed'` なら「原型・人型（未成）」で譲る。FamilyReturn.ts:42-62）→ 目標＝子の dwelling の座標。
- 印：**A**。内訳：世界時計 rhythmProgress（A）、子の内部値（A）、care の入力（本人の w4・関係値・食料値：C）、ハッシュ抽選（B相当）。
- 注：**伴侶ができた conscious の山の民は genesis が 'climbed' にならない**（§0.4）ので、yieldReason は常に「原型・人型（未成）」を返し、夜の帰還の目標に選ばれない（FamilyReturn.ts:49）。海の民は 'climbed'。

#### G-16　子の独り立ち
- Family.ts:167-200,206-222：子ごとに `(c.id + tick) % 40 === 0` の Tick だけ readyToLeave。ratio=age/maxAge、親なし（生きている=energy>0 の親が0人）なら workCapacity>0、いれば line=0.2+0.05·c.w[3]−0.04·c.w[0]+0.04·rel−0.03·clamp(energy/100−0.7,−1,1)+(知覚した親の蓄えの合計<1 なら −0.03)−(自分の住まいがあり親と共有でない時 0.05) を [0.12,0.32] に丸め、ratio≧line で独り立ち。
- 閾値：INDEPENDENCE_BASE 0.2、REVIEW_TICKS 40、clamp [0.12,0.32]（Family.ts:42-43,221）。
- 印：**A**。内訳：`(id+tick)%40`（世界時計の位相）、親の生死を `p.energy>0` で世界から（:180）、親の dwelling との比較（:220）はA。本人の w・関係値・体力はC。親の蓄えは知覚した親だけ（:211-213、Infinity で読まない）＝C。

#### G-17　子の初期値（出生）
- WorldAgent.ts:440-515：出生した人間の w4 は 0 から始まる（`const w3 = 0` :475）。w1〜w3 は両親の平均×retainBias＋乱数±0.18。maxAge 280〜400、性は乱数。母語は未定着（Upbringing）。体力 energy=rng 75〜98（:563）。
- 印：**B**（固定値・乱数）。人間同士の蓄積の mateDrive は w4 の正の部分のみ（WForces.ts:100-103）なので、出生した子の w4 が後から動く経路（書き手）は FoodMarket.ts:40（貯蓄で＋）、ThreatSystem.ts:395（−0.004）、W の伝播（AgentInteraction.ts:239-241、Relations.noteContact）に限られる。

#### G-18　休眠明けの新文明紀の着火
- :153-156：異種の出産時 `state.isDormantEra`（世界のフラグ）なら activateNewCivilizationFromBirth（:38-57）。印：**A**（世界の時代フラグ）。

---

## 連鎖の止まりうる箇所（形成 → 拠点 → 懐胎の順）

各ゲートについて：要る入力、その入力が上流のコードで作られるか（書き手）、を事実で書く。「標準の走り」の数は a15a2af報告（シード1000×3000）。

#### 第1部：異種の伴侶の成立
| 順 | ID | ゲート | 要る入力 | 上流で作られるか（書き手） |
|---|---|---|---|---|
|1| M-01 | conscious の山の民の源（原型の湧き） | 霧 mistLevel≧0.35、潮間帯(0.4<y<0.72)に海の民 | 霧・海の民の位置は世界の状態。湧きは WorldLifecycleProcesses.ts:76-92 が書く。初期の山の民は 'climbed' で nascentPair にならない（SimulationEngine.ts:108-122, WorldAgent.ts:362） |
|2| M-03,04 | 人型が触れて意識 | 目に入る結節か知覚した海の民に≧約34Tick 触れる | 結節 shiohakuNodes は初期と海の民の吐き出し（amber）が書く。触れる海の民は M-06 の越境で来る |
|3| M-05 | 佇み70Tick／窓 | 伴侶が70Tick内に成立 | 成立は M-14,15。70を過ぎると登り、y≦0.28 で 'climbed' になり nascentPair 終了（NascentBody.ts:190-195）。a15a2af報告：佇み終え207／登り終え203／成立3 |
|4| M-06,M-08 | 海の民が潮間帯に出て、約136m以内に入る | 潮の相の切替、curiosity、体力・食料の線、注意対象 | 潮は env.tideLevel（世界時計）、curiosity は初期乱数（WorldAgent.ts:440）、注意対象は M-13 の記憶 |
|5| M-11 | 蓄積の資格 | 双方無伴侶、異性、双方 cooldown=0、元人間でない、覚えた主だけ（主を覚えていれば）、知覚 | other の partnerId・cooldown・formerHuman・sex は各個体の内部フィールド（書き手：成立／出産／再分化）。知覚は Sight.ts。**主を覚えた山の民（awareOf=abyssal）は主以外の海の民と蓄積しない（nascentMayBond）**。報告：主を覚えた 21 体、場所を覚えた 188 体 |
|6| M-09,M-12 | 蓄積量（gain） | 本人と相手の w（mateDrive、pull、friction、push）、bothStranded | w は初期 W（WorldAgent.ts:484-509。同軸積は斥力側）。蓄積は bothStranded でなければ×0.6 |
|7| M-13 | 蓄積が閾値20へ（4人枠・1000Tickで1/e の薄れ） | 同じ相手に繰り返し知覚つきで接触 | bondWith は M-13 のみが書く。報告：蓄積 3921Tick／伴侶の組 3組 |
|8| M-14 | 申し出→同意 | 双方の bond≧20、一方の申し出（offer）が他方の番まで生きている（相手の bondWith.offer と相手の partnerId を読む） | offer は MateConsent.ts:140-143 が書く。**相手の申し出を本人が知覚・伝達で知る経路はコードにない（直読み）**。報告：成立 3 |
|9| M-15 | 成立の書き込み | M-14 の結果、personFix | partnerId・bondX を双方に書く（AgentInteraction.ts:309-313）。**年齢は要らない** |
|10| M-17 | 成立後の存続 | — | 異種に摩擦の解消はない（M-17）。外れるのは死・再分化・相方の消失のみ（報告 :1785 の組は「死」で終了） |

#### 第2部：拠点の準備
| 順 | ID | ゲート | 要る入力 | 上流で作られるか |
|---|---|---|---|---|
|11| G-03 → B 呼び出し | ensureBase が呼ばれる条件 | near（約518m）かつ ageOk（双方子を持てる）かつ mother.cooldown=0 かつ mother.gestationTimer≦0 | 位置は移動（M-16 の行き先）、age は毎Tick+1（AgentBehavior.ts:87）。**成立時 cooldown=0 は M-11 の条件で満たされ、成立は年齢前でも起きる**ため、fertile になるまで ensureBase は呼ばれない（WorldProcesses.ts:103-105）。報告：双方が子を持てる年齢でそばにいた延べTick 1,417（基準 2fe8da1）、今回 そばにいる 102／拠点不足で延び 53 |
|12| B-01〜B-03 | 既存拠点・共有 | どちらかの baseOf≠null | 自然に作られる拠点は B-13 か B-07 のみ（natives の通常の住まいは子の領域の外）。標準の走りでは完成 0 |
|13| B-04 | 建てると決める | builder.energy≧30、drive（二人の w4・蓄え・satiety・体力）に対しハッシュ抽選 | energy：初期 75〜98 から毎Tick−0.1（conscious の山の民は回復の書き手が見つからない：§0.4）。蓄え：natives が larder を持つかは追えない。drive の上限は 0.5、0.04+0.12·w4+0.08·rel の下限は 0.04 付近（式の読み） |
|14| B-05 | 建築地 | 二人の位置の中点を y∈[0.35,0.59] に丸める | 報告の建築地 (0.461,0.444) は帯域3。材の帯域4は y≧0.5（biomes.ts:28-35） |
|15| B-06 | 二人の basePlan | B-04 通過 | beginCrossBase が二人に書く。報告：決めた組 1 |
|16| B-08 | 往復の入口 | 本人が ableToHaul（energy≧40, satiety≧30, 老いなし, 採食・帰還の往復なし, 閉じ込めなし）、site 台帳・partner の存在、**伴侶ありの枝から呼ばれる** | 体力：conscious の山の民は代謝対象外。海の民は伴侶あり枝が bondForage（空腹・体力の線を下回れば故郷の海へ食べに出て往復が止まる：BandStages.ts:bondForageAim） |
|17| B-09 | 担い手 | 体力の高い側（相方が見えている時だけ読む） | 知覚つき（C）。見えなければ自分が担う |
|18| B-10 | 材の帯へ歩く | 固定表 materialBands（帯域4）、nearestBandY | 材の場所は種の定義表（ecologyAndIndustries.ts:112）。本人の知覚・記憶ではない |
|19| B-11 | 採る | 手の届く帯域に材（reachableBands）、持てる重さ、パッチの残り | 生態系 patches（世界の台帳）、持てる重さは space/Load。報告：採取の試み 0 |
|20| B-12 | 運ぶ・置く | 建築地から60m以内 | 建築地の座標は B-05 の式（本人の記憶 plan.x/y） |
|21| B-13 | 建てる | site.units≧2.5（建築地の台帳）、建築地から60m以内 | site.units は B-12 の place のみが書く。完成 0 |
|22| B-14 | 記憶の終わり | 相方が生きている、伴侶関係が続く | 報告の唯一の計画は相方の「死」で終了 |

#### 第3部：懐胎
| 順 | ID | ゲート | 要る入力 | 上流で作られるか |
|---|---|---|---|---|
|23| G-01〜G-05 | 走査入口・near・ageOk・conceiving の分岐 | partnerId 非null、dist<0.085、双方 fertile（異種）、母の cooldown=0、ensureBase=true | 上の第2部。**conceiving=true になるのは、(1) 始まった胎、(2) ensureBase が true の時だけ**（:107-127）。ensureBase が true になる経路は 3 つのみ：B-01（二人が同じ使える拠点）、B-02（一方の拠点へ移る抽選）、B-07（人間同士その場で建てる）。異種で自然に true になるのは、B-13 の完成のあと（または B-02 の抽選）。 |
|24| G-07 | 懐胎の成立 | 異種：なし（gestation=1）。人間同士：母 satiety≧60 ほか | 異種は拠点だけが実質の条件。報告：懐胎 0 |
|25| G-08,G-09,G-10 | 妊娠34Tick→出産 | 伴侶関係が続く（G-01） | 出産は保証（payBirthFood は常に true）。報告：混血出生 0 |
|26| G-13〜G-16 | 出生後の子・親 | — | 出生が 0 のため標準の走りでは通らない |

#### 結論として、コード上のつながり（事実の列挙）
- 連鎖1→2→3 は直列で、各段は前段の書き込みを前提にする：成立（partnerId）→ensureBase の呼び出し（partnerId と near と fertile）→basePlan の決定（B-04）→往復（B-08〜B-13、本人が伴侶ありの枝で ableToHaul）→dwelling（moveIn で二人）→ conceiving=true（G-05）→懐胎。
- 入力の上流に D（書き手のない入力）は見つからなかった。ただし、(1) natives の larder（B-04 の food）、(2) 異種の組の relationTo（B-02/B-04 の rel。接触記憶 contacts を書くのは会話・記録：InformationPropagation.ts:348, RecordedMedia.ts:375 で、異種の組に会話が起きるかは追えない）、(3) dwelling の integrity の式（Fatigue.ts:181）は、値が書かれるか・動くかを本スコープでは確かめきれていない（追えない）。

---

## 件数

エントリ数（ID）：連鎖1＝M-01〜M-22（22）、連鎖2＝B-01〜B-16（16）、連鎖3＝G-01〜G-18（18）、合計 56。

総合印の内訳：
| 印 | 件数 | ID |
|---|---|---|
| A | 30 | M-01, M-09, M-10, M-11, M-12, M-14, M-15, M-18, M-19, M-20, M-21, B-01, B-02, B-03, B-04, B-05, B-08, B-11, B-13, B-14, G-01, G-03, G-04, G-05, G-06, G-11, G-15, G-16, G-18, G-07（人間同士はA、異種はB。総合はAで数える） |
| B | 14 | M-02, M-05, M-17, B-06, B-07, B-10, B-16, G-02, G-08, G-09, G-10, G-12, G-13, G-17 |
| C | 11 | M-03, M-04, M-07, M-08, M-13, M-16, M-22, B-09, B-12, B-15, G-14 |
| D | 0 | — |
| 未分類 | 1 | M-06 |

（突き合わせ：連鎖1 A11/B3/C7/未分類1＝22、連鎖2 A9/B4/C3＝16、連鎖3 A10/B7/C1＝18。合計 A30＋B14＋C11＋未分類1＝56。G-07 は内訳が異種B・人間同士Aで、総合Aに数えた。M-15 は内訳A＋B、総合A。）

読み分けの注記：
- 「他者の内部値を直読み」(A) の主な読み先：other.w（M-09,12,19,21）、other.partnerId（M-11,14,18,B-14）、other.cooldown（M-11,18,G-06）、other.bondWith.offer・v（M-14）、other.satiety（M-18）、other.heritage・langOf（M-19）、other.cycleState（M-12）、二人の energy・larder・dwelling・位置・w4（B-01〜B-05）、世界の台帳 site.units（B-08,11,13）、世界時計 rhythmProgress・(id+tick)%40（G-15,16）、世界の件数・霧（M-01）、世界のフラグ isDormantEra（G-18）。
- B の主な保証：固定の材の表・帯域（B-07,10）、成立時の相方への一括書き込み（M-15,B-06,B-13,B-16,G-13）、固定の所要・出産の保証・出産後の冷却（G-08,09,10,12）、固定の佇み70Tick・原型30Tick（M-02,05）。

---

# 第2節 生理・移動

## 個体の行動判断の監査：生理（食・休・曝露・医療）と移動（行き先）

対象: リポジトリ（branch main, HEAD 35dcc9c）。読むだけで、リポジトリは変更していない。
種族: highlander＝山の民、abyssal＝海の民、human＝人間。
範囲外として扱ったもの: Trade／LearningCycle／BaseBuilding／Family／MateBonds の内部。呼び出しの入口だけ書き、「追えない」か「範囲外」と明記した。

### 0. 読み方

#### 0.1 印の定義
- **A**: 個体が知覚も記憶もできないものを読む。世界の集計、全体の件数、他個体の内部状態（内部値・務め・職・欠乏）、世界時計（`tick % N`）。
- **B**: 台本・固定値。固定表、固定座標、個体の状態と無関係に決まる結果。
- **C**: 個体自身の知覚、記憶、身体、履歴。
- **D**: 入力が未定義。書かれないフィールドや常に既定値のもの。
- **未分類**: 理由を添えて保留したもの。
- **追えない**: 追えない理由を添えたもの。
- 読みが混ざる場合は、読みごとに印を書き、全体は **D > A > B > C** の優先で決める。

#### 0.2 判断の前提（共通の入力の扱い）

**E-01　潮の段 `feltTide(env)`**（`engine/space/Perception.ts:111`、`TIDE_FELT` は :102）
- `env.tideLevel` を4段（0.12/0.38/0.62/0.88）に丸めて読む。
- `env.tideLevel` は `computeEnvClocks`（`models/WorldState.ts:479-480`）が `state.tick % 240` の位相と月齢から計算する、世界一様の値。
- **判定: 環境の潮は物理的に知覚できるので、それだけでは A にしない（C 扱い）。**
- 注記: 水辺にいなくても全個体が同じ値を読む設計（`Perception.ts:100` のコメント「水辺にいなくても段では分かる」）。位置ごとの差はない。

**E-02　霧の段 `feltMist`**（`Perception.ts:105`、`MIST_FELT` は :99）
- 本人の足元の霧 `a.spatial.perceived.mist`（`perceive()` が `a.spatial.mist` を段に丸めたもの）を読む。
- まだ知覚していない個体（`pv.mist<0`）だけ、世界の `env.mistLevel` を段に丸めて読む。
- `env.mistLevel` は月齢の関数に、デバッグ刺激用の `state.mistBoost`（`SimulationEngine.stimulateTransgression:277` だけが書く）が加わった値。
- **判定: 霧も環境の物理量なので、それだけでは A にしない（C 扱い）。**

**E-03　世界時計 `env.rhythmProgress`**
- `= (state.tick % 240) / 240`（`WorldState.ts:473-474`）。昼夜・夕べ・夜の判断が直接読む。
- **判定: 世界時計そのものを読んでいるので A。**
- 光という知覚できるものの代理だとしても、コードは知覚値ではなく世界の位相を直接読んでいる。

**E-04　`(a.id + state.tick) % N`、`a.id % N === state.tick % N` 型の周期ゲート**
- 個体の「番」を世界 tick で決める。個体ごとに位相をずらしてあり、全員一斉の信号ではない。
- ただし tick の剰余を使うので、規則どおり **A（周期ゲート）** と記す。

**E-05　`venueFor`（`engine/Venues.ts:103`）と `gatherPlace`（:60）**
- `venueFor` は世界の `state.venues.venues` を全走査し、本人の**住まい** homeX/Y から VISIT_M=1500m（:41）以内で最も近い施設を返す。
- 本人の記憶・知覚は通らない。
- `gatherPlace` は `state.territories`（世界の領域一覧）を `a.territoryId` で引く。
  - なければ住まいから 2km 以内の最寄りの領域の中心を返す。
  - それもなければ、住まいから 1km 以内の**全個体の住まい座標の重心**（他者の homeX/Y）を返す。
- どちらも **A**（世界の施設・領域の一覧と他者の住まい位置を、知覚・記憶なしに読む）。

**E-06　`veinsInSight`（`engine/VeinSight.ts:10`）**
- 世界の `state.shiohakuNodes` のうち、本人から `deedSee×3 = 450m`（`data/informationChannels.ts:187`、deedSee=150m）以内のものを返す。
- 霧・遮蔽・見晴らしは見ない。距離だけ。
- 「見える」の近似であって知覚判定ではない。**未分類（C 寄り。距離だけで、遮蔽・霧を通らない）**。

**E-07　`nearestSeen` 系（`HumanBehavior.ts:454-510`）**
- `nearbyAgents` のうち deedSee 以内の相手を、`perceivesPerson` を通さずに距離だけで選ぶ。
- 相手の `species`、`y`、`job`、`saltLevel` を直接読む。

**E-08　「体力」「満腹」「濁り」などの値**
- 本人の `energy`、`satiety`、`noise`、`etherealness`、`saltLevel` は身体値で **C**。

#### 0.3 判断の段の並び
海・山の民も人間も同じ並びを上から通り、最初に行き先を返した段で決まる（`models/OneJudgment.ts:70-86`）。種族差は `bodyTermsOf`（`models/BodyTerms.ts:97`）が身体の条件として一度だけ読む。人間は `SETTLED_BODY`（:80）で、帯に縛られない。

1. 夜の家族の拠点（`FamilyReturn`）
2. 引き受けた務め・職（`nativePurposeTarget`。海・山の民だけ）
3. 形を成していない身体（`NascentBody`）
4. 終わりの身体（葬送）
5. 反抗（伴侶より先。山の民）
6. 伴侶を失った往復の片付け
7. 潮の変わり目（山の民）
8. 伴侶との暮らし
9. 反抗（伴侶なし。海の民）
10. 潮と生理の線（海の民）
11. 稜線へ帰る途中（山の民）
12. 越境中
13. 霧
14. 故郷の帯
15. 人里の暮らし（`behaveHuman`。人間はここから、海・山の民で職のある者は 2. から呼ばれる）

`AgentBehavior.decideTarget`（`models/AgentBehavior.ts:72-120`）が段の前に行うこと:
- `shedWorkFromChild`、年齢進行、体力 −0.10、塩貨の目減り。
- 文化反抗の蓄積（V-45）。

その後で `restOnHomeGround`（P-05）。

#### 0.4 測定欄を判断が読んでいないかの確認
- `*Meter.ts` や `state.*counts` の測定値を判断分岐が読んでいる箇所は、読んだ範囲では見つからなかった。
- `noteCausal`、`bumpFamily`、`bumpIndividual`、`state.foodSources`、`state.medicalStats.careDemand`、`speciesTraits.eaten` は書き込み専用。
- `Medicine.ts:263` のコメントも「医療の需要は判断の読み手なし」としている。
- そのため**測定値を読む A（印A）の該当は 0 件**。

近い例（判断ではないが記す）:
- `NativeImpulses.canReturnHome`（`NativeImpulses.ts:32-35`）。
  - 世界の `state.returnFailBoost` を読む。
  - 呼び先は `SeaHomeward.startHomeward:51` の `gateOk` で、測定にだけ使われる。
  - `returnFailBoost` は `stimulateTransgression`（デバッグ刺激）だけが書く。
- `AgentBehavior.ts:93-95` は、個体ごとの step の中で、世界の `returnFailBoost` を**先頭個体の step のときだけ**減衰させている。個体判断ではなく世界状態の更新が個体ループに紛れている。

---

### 1. 生理（P-xx）

#### P-01　食事の番（海・山の民。山を登り終えた個体）
- 誰: highlander／abyssal のうち `genesis==='climbed'`（`inNativeMetabolism`、`NativeMetabolism.ts:162`）。
- 場所: `engine/NativeMetabolism.ts:processNativeMetabolism:314-350`。
- 入力: 本人の `satiety`。世界の `state.tick`。本人の `id`。
- 順序:
  1. `inNativeMetabolism` でなければ何もしない。
  2. `satiety -= 30/40`（:323）。
  3. `a.id % 4 === state.tick % 4`（:324）かつ `satiety < APPETITE_SATIETY(70)` なら食べる。
     - 食べる関数は海の民なら `feedAbyssal`、山の民なら `feedHighlander`。
  4. `satiety < STARVING_SATIETY(15)` なら体が削れる（受動）。
- 閾値: `FEED_INTERVAL=4`（NativeMetabolism.ts:46）、`NATIVE_SATIETY_PER_DAY=30`（:44）、`APPETITE_SATIETY=70`（PopulationCarryingCapacity.ts:43）、`STARVING_SATIETY=15`（:47）。
- 印: `tick%4`＝**A**（周期ゲート、E-04）、`satiety`＝C。全体 **A**。

#### P-02　海の民の食べ方（社会の食べ物の後に海の生食料）
- 誰: abyssal。
- 場所: `NativeMetabolism.ts:feedAbyssal:229-233`、`eatSeaBiomass:183-227`、`wantedFood:167-170`。
- 順序:
  1. `feedFromSociety(want)`（P-03）。
  2. `a.y < SEA_FEED_Y(0.68)`（:50）なら終わり。深い所にいなければ海からは食べない。
  3. `eatSeaBiomass`:
     - `reachableBands(a)`（本人の位置から手の届く帯域）と `SEA_BANDS=[5,6]` の共通部分が空なら 0。
     - あれば `harvestProduct` で世界の生態系パッチから採る。
- 入力: 本人の `y`、`satiety`、`body.satietyUse`（`want=min(need*0.5, need*(100-satiety)/30)`）。
- 世界から取る分（量）は生態系の残量で決まる。**結果**であって判断入力ではない。
- 印: **C**。

#### P-03　自分の蓄え → 家族の蓄え → 買う（海・山の民、社会の食べ物）
- 誰: 山・海の民の社会個体（`isSocialBeing`）。
- 場所: `NativeMetabolism.ts:feedFromSociety:101-151`。
- 順序:
  1. 海の民は `eatMeatFirst`（自分の larder の肉）を先に取る。
  2. `eatFromLarder(自分の larder)`。
  3. 足りなければ家族を伴侶→母→父の順に `byId.get(id)`。
     - `isAt(kin, a)`（実位置が 60m 以内、`AT_VENUE_M=60`）なら `kin.larder` から食べる。不在なら見送る。
  4. なお足りず、`wealth>0` かつ `purchasedFoodShare>0`（子でない）かつ `!naturalFoodAtHand`（帯の外）なら `buyFood(BUY_URGENCY=0.6)`。
- 読み:
  - 自分の larder、`wealth`、`naturalFoodAtHand`（本人の `y`・種族）＝C。
  - 家族の在場は**実座標の距離**だけで、`perceivesPerson` を通らない。取る先は他個体の `larder`（内部在庫）。
  - `buyFood` は `findSellers`（`Trade.ts:165`）で `nearbyAgents` の `sellable(s)`、`s.priceSeen`、`s.spatial.trapped` を読む。他者の在庫・言い値という内部値を距離だけで読む。
- 印: 家族の蓄え＝**未分類（A 寄り。他者の在庫を位置だけで読む）**、売り手探索＝**A**。全体 **A**。

#### P-04　山の民の食べ方（霧・鉱物・潮珀）
- 誰: highlander。
- 場所: `NativeMetabolism.ts:feedHighlander:267-301`。
- 順序:
  1. `feedFromSociety`（P-03）。
  2. 霧を吸う条件: `a.y < RIDGE_Y(0.28)` または（`mistLevel > DENSE_MIST_REACH(0.45)` かつ `a.y < 0.5`）。
     - 吸う量は `MIST_NUTRITION(4) × 霧 × FEED_INTERVAL / FOOD_DAY_TICKS`。
     - 風化欲求を抜く（`spendWeatherUrge`、P-24）。
     - `a.y < PEAK_Y(0.16)` なら続けて `suckMineral`（本人の x のパッチの栄養塩。`patchAt(a.x)`）。
  3. そうでなければ潮間帯（`getZone()==='tidal'`）で、`SHIOHAKU_REACH=0.1`（:64）以内の `state.shiohakuNodes` の最初の1つから吸う。
- 閾値: :52,:53,:55,:57,:59,:60,:62,:63,:64。
- 入力:
  - 本人の位置と `satiety`。
  - 霧の濃さは `processNativeMetabolism` から渡される `env.mistLevel`（世界一様の物理量。`feedSelf` は :309 で `computeEnvClocks(state).mistLevel` を再計算する）。
  - 吸うパッチの栄養塩、足元 0.1 内の結節（世界物体の物理的な届き）。
- 印: 霧の濃さは E-02 の判定どおり環境の物理量＝C（本人の足元の値ではなく世界一様の値を使う点は注記）。位置と身体＝C、足元のパッチ・結節＝C（物理的な届き）。全体 **C**。

#### P-05　故郷の帯での体力回復
- 誰: 山を登り終えた海・山の民。
- 場所: `models/AgentBehavior.ts:restOnHomeGround:50-64`。値は `HOME_REST_ENERGY=0.18`（:42）。
- 条件: `inNativeMetabolism(a) && naturalFoodAtHand(a)`（海の民は `y>=0.68`、山の民は `y<0.28`）。
- 結果: `energy = min(100, energy+0.18)`。伴侶の有無・cycleState・台本では分けない。
- 印: 条件は本人の種族・位置＝C。回復量は固定で、食べているかに依らない（注記）。全体 **C**。

#### P-06　生理の差し迫った引き（務め・職より生理が先）
- 誰: 海・山の民。
- 場所: `models/NativeSocialLife.ts:physiologyPulls:31-42`（`nativeBodyReason:48-55` は身体の理由だけの版）。
- 順序（最初に当たったものが true）:
  1. `!body.formed`（原型・人型・意識直後）または `partnerId!==null`。
  2. `energy < AWAY_MIN_ENERGY(40)`（:21）。
  3. `cycleState` が excursion または stranded。
  4. `age > maxAge × NATIVE_LATE_LIFE(0.88)`（`NativeProblems.ts:31`）。
  5. `satiety < HUNGRY_NATIVE(30)`（:23）。
  6. `body.shedsAmber`（海の民）なら `noise >= ABYSSAL_SHED_NOISE(50)+10`（`worldConstants.ts:113`）を返す。
  7. `weatherUrge >= WEATHER_PULL(0.5)`（:25）。
  8. `etherealness > 85` または `feltMist(agent, env) > 0.65`。
- 印: すべて本人の身体・状態。`feltMist` は E-02（環境の霧、C 扱い）。全体 **C**。

#### P-07　越境に出られない理由（生理の線）
- 誰: 海の民（`seaTideStage`、V-15 から呼ぶ）。
- 場所: `models/SeaHomeward.ts:excursionHeldBack:18-23`、`belowNativeLines:32-34`、`homewardRecovered:44-46`。
- 条件:
  - `satiety < 30` または `energy < 40` で見送る。
  - 帰還の記録（reason が「潮が引いた」でないもの）が `satiety >= 70`、`energyLine` なら `energy >= 40` まで戻っていなければ見送る。
- 印: 本人の身体と自分の帰還の記録。**C**。

#### P-08　越境の衝動の蓄積と発火
- 誰: 海・山の民。
- 場所: `models/NativeImpulses.ts:feelsExcursionUrge:18-27`。
- 式: 衝動 `+= (EXCURSION_URGE_BASE(0.48) + curiosity×EXCURSION_URGE_CURIOSITY(0.35)) × (1 + HUNGER_EXCURSION(2)×hunger) × weather`。
  - `hunger=(50−satiety)/50`（登り終えた個体のみ。`NativeImpulses.ts:13`）。
  - 山の民は `weather = 1 − 0.75×min(1, weatherUrge)`（:15）。
  - 衝動が 1 を超え、かつ `ready`（呼び側が P-07 で true）なら 1 を引いて出発。
- 呼び出し: 潮の相が変わった tick（V-11、V-15）だけ。
- 印: `curiosity`、`satiety`、`weatherUrge`＝C。発火の時機は感じた潮の相の変化（E-01）。全体 **C**。

#### P-09　人間の体力 35 未満の休息・食事
- 誰: human（`behaveHuman` 段）。
- 場所: `models/HumanBehavior.ts:99-125`。
- 順序:
  1. `energy < REST_MEAL_ENERGY(35)`（`engine/RestMeal.ts:11`）。
  2. `thriftyForMeal`（:16-18）が偽。
     - `isSavingForMission(a)`（`MissionSystem.ts:431`。自分の mission）または `isHoarding(a)`（`DesireWealth.ts:50`。自分の欲求）かつ `energy >= THRIFT_FLOOR_ENERGY(20)` なら控える。
  3. `own = 自分の larder の生+保存食 >= 0.25` または `wealth >= 1`。
  4. 満たせば `place = venueFor('tavern') ?? gatherPlace`（E-05）へ向かう。
     - `isAt` で着けば `takeFood(自分の larder, 0.25)`、足りなければ `buyFood`（P-03 と同じ他者の在庫の走査）。
     - `energy += 38 × body.energyRecovery × got/0.25`。
  5. 満たせなければ自宅で休む。`hypot(自分−home) < HOME_REST_NEAR(0.05)`（:57）なら `energy += 0.55 × energyRecovery`。
  6. 目的地は `stayIfTooYoung` を通る（V-33）。
- 印: `energy`、`larder`、`wealth`、自分の mission・欲求＝C。`venueFor`/`gatherPlace`＝**A**（E-05）。売り手の走査＝**A**。全体 **A**。

#### P-10　人間の夜の自宅休息
- 誰: human で `humanAutonomy >= 0.72`。
- 場所: `HumanBehavior.ts:206-211`。
- 条件:
  - `rhythmProgress < 0.22 || > 0.82`。
  - 自宅から `HOME_REST_NEAR(0.05)` 以内（`effectHere`、`PlaceEffect.ts:15`）にいる間だけ `energy += 0.35 × energyRecovery`。
- 印: 夜判定＝**A**（E-03）、位置・身体＝C。全体 **A**。
- 注記: `humanAutonomy < 0.72` の人間はこの夜の分岐を通らない（V-24）。

#### P-11　人間が自給に出るか（出立の判断）
- 誰: human。
- 場所: `HumanBehavior.ts:84-90`（夜の門）、`engine/SelfProvision.ts:needsProvision:84-89`。
- 夜の門: `night = humanAutonomy>=0.72 && (rhythmProgress<0.22 || >0.82)`。`!night || provision!==null || satiety<30` のときだけ `provisionStep` を呼ぶ。
- needsProvision の順序:
  1. 人間でない、`workCapacity<=0`、`energy<MIN_ENERGY(30)`（:77）、`trapped` なら false。
  2. 食料職（`FOOD_JOBS`、`food_preserver` 除く）なら false。
  3. `satiety >= PROVISION_SATIETY(65)`（:68）かつ `!childHungry` なら false。
  4. `foodHeld(a) < (personalDailyFoodNeed(a) + familyNeed) × HOLD_DAYS(1)` なら true。
- `familyNeed` と `childHungry` の出どころ: 世界の毎 tick 処理 `PopulationCarryingCapacity.processFoodConsumptionAndRegime:228-241`。
  - 全個体を走査し、親に `parent.familyNeed += 子の personalDailyFoodNeed`、子の `satiety < CHILD_HUNGRY_SATIETY(15)` なら `parent.childHungry = true` を書く。
  - 子が知覚されているか・近くにいるかは問わない。
- 印: 本人の体・larder＝C。`familyNeed`／`childHungry`＝**A**（他個体の `satiety`・年齢・職を世界の走査で親へ書く）。夜の門＝**A**。全体 **A**。

#### P-12　人間の自給の採り場の選択
- 誰: human。
- 場所: `SelfProvision.ts:pickSpot:91-133`。
- 順序:
  1. 自分の `foodSpots`（`score = ok − 2×fail − homeからの距離×20`、`ok>=fail` のもの）。
  2. `nearbyAgents` で deedSee(150m) 以内の**働いている人**（`o.job∈FOOD_JOBS` かつ `state.tick − o.atWorkTick <= 1`）または**採集中の人**（`o.provision` の地点の近く）の位置。
  3. 伴侶・母・父のうち `perceivesPerson` で知覚している者の `kin.foodSpots`（`ok>fail`）。
  4. 何もなければ探索点 `x = clamp(homeX + ((floor(tick/40)+id)%5 − 2) × r × 1.2, 0.04, 0.96)`、`y = clamp(homeY+0.06, 0.3, 0.8)`。
- 後段: `threatNear`（自分の `knownMemories.threat`）で近ければ見送る（:181-185）。
- 印:
  - 1＝C。
  - 2＝**A**（他者の `job`・`atWorkTick`・`provision` という内部状態を、距離だけで読む。`perceivesPerson` を通らない）。
  - 3＝**未分類**（他者の内部記憶を読むが、知覚ゲートはある）。
  - 4＝**A**（`state.tick` の日 `floor(tick/40)`）かつ **B**（式による探索点）。
  - 全体 **A**。

#### P-13　人間の自給の道中・採集・打切り
- 誰: human。
- 場所: `SelfProvision.ts:provisionStep:190-264`。
- 順序:
  1. `state.tick − t.start > TRIP_TICKS(FOOD_DAY_TICKS/2=20)`（:73）で「時間切れ」。
  2. `energy < MIN_ENERGY×0.7 = 21` で引き返す。
  3. 最近の傷（`state.tick − max(lastWoundTick, lastThreatHitTick) <= 2`）で引き返す。
  4. 目的地まで `max(ARRIVE_M(80m), TARGET_PUSH_STOP(0.015))` より遠ければ目的地へ向かう。
  5. 着いたら採集:
     - `effort = GATHER_EFFORT(0.09)×体×道具×技能×潮×霧×workCapacity`。
     - 潮の係数は感じた潮 `clamp(1.3−tideLevel, 0.3, 1.2)`、霧の係数は感じた霧 `clamp(1−0.6×mistLevel, 0.3, 1)`。
     - 世界の生態系から `harvestProduct`（結果）。
  6. 目標量を採る、`want<=0`、`GATHER_TICKS(10)` 到達で終わり。
- 印: 本人の体・位置・履歴・感じた潮と霧（E-01、E-02）。採れた量は世界の生態系の結果。全体 **C**。

#### P-14　人間の日々の食事（毎 tick）
- 誰: human（`isFedHuman`）。
- 場所: `PopulationCarryingCapacity.ts:processFoodConsumptionAndRegime:213-395`。
- 順序（`satiety < APPETITE_SATIETY(70)` で食事）:
  1. `want = min(need×0.5, need×(100−satiety)/60)`。
  2. 子を養う親は `keepForChildren = familyNeed×0.5`（`satiety >= PARENT_SELF_FIRST(30)` のとき）を残して、自分の larder から食べる。
  3. 伴侶→母→父の蓄え（`isAt` が 60m 以内の実座標。`kin.larder` から取る）。
  4. 大人は `buyFood(urgency=1−satiety/70)`。塩貨が足りなければ `barterForFood`。子を養う親は `buyToLarder`。
  5. 子（買わない者）は親が `buyFood`（親の `wealth>0`、`isAt`）、それでも足りなければ `receiveCharity`（売り手の施し）。
- 印:
  - 本人の `satiety`・larder・`wealth`＝C。
  - `familyNeed`（P-11 と同じ世界走査）＝**A**。
  - 家族の蓄え・親の塩貨＝**未分類（A 寄り。位置だけで他者の内部在庫を読む）**。
  - 売り手探索＝**A**（P-03）。
  - 全体 **A**。

#### P-15　曝露と衣の繕い（繕いの判断）
- 誰: 衣を作った経験のある社会個体（`clothingSpecies===species`）。
- 場所: `engine/Exposure.ts:processClothingCare:226-265`。
- 順序:
  1. `a.id % CARE_INTERVAL(40) !== state.tick % 40`（:228,:232）なら今 tick は考えない。`!isSocialBeing(a)`、`energy < 30` も除外。
  2. `a.clothing > 0 && a.clothing < MEND_BELOW(0.35)`（:195）なら `gatherClothingMaterial`。
     - 本人の位置から `reachableBands`。材の帯がなければ何も動かさない。
     - あれば `energy −= 2`、`got >= MEND_MIN(0.25)` なら衣 +0.5。
- 補足: 曝露そのもの（`processExposure:99-142`）は受動。`id%4` 周期、`rawExposure` は本人の足元の寒さ・霧・濁り、`TOLERANCE` は種族の耐え方（`Exposure.ts:62-66`）。
- 印: 周期ゲート＝**A**（E-04）、衣・体力・位置＝C。全体 **A**。

#### P-16　子の衣をつくってやる
- 誰: 衣を作った経験のある親（人間）。
- 場所: `Exposure.ts:processClothingCare:266-303`、`makeClothing:385-432`。
- 順序（P-15 と同じ周期ゲートの後）:
  1. 全個体から「寿命の20%未満の社会個体」を `motherId/fatherId` ごとに索引（:266-276）。
  2. 自分の子ごとに `perceivesPerson(a, c)`（知覚）。
  3. 知覚できて、子の衣が効いていない（`!(clothing>0.1 && clothingSpecies===species)`）かつ `c.exposureLevel >= 0.15`、`a.energy >= 30` なら `makeClothing`。
  4. 不在（`!isAt(c, a)`）だけが失敗理由なら次の子へ、それ以外の失敗なら止まる。
- 印: 周期ゲート＝**A**。知覚＝C。子の `exposureLevel`（他者の内部値）は知覚ゲート後に読む＝**未分類（C 寄り）**。全体 **A**（周期ゲート由来）。

#### P-17　住まい：伴侶の住まいに共に住む／自分で建てる
- 誰: 住まいのない大人（寿命の20%以上）。
- 場所: `Exposure.ts:processClothingCare:233-247`、`knowsParentHome:207-224`、`buildDwelling:475-478`、`buildDwellingAt:482-528`。
- 順序:
  1. P-15 の周期ゲート。
  2. 伴侶に住まいがあり、**伴侶を知覚しているか、伴侶の住まいを覚えている**（`remembersHomeOf`）なら `a.dwelling = partner.dwelling`（同居）。
  3. そうでなければ `exposureLevel >= 0.15`、親の住まいを知っている（知覚中の親に住まいがある、または親の住まいの記憶）、`buildDwelling` が真なら建てる。
     - `energy >= 35`。
     - 既存の住まいの `integrity > 0.6` なら建てない。
     - 建築地 `(homeX, homeY)` に本人が 60m 以内にいる（`isAt`）。
     - `reachableBands` に材の帯がある。
     - 採れた量 `>= DWELLING_MIN(2.5)`。
     - 体力 `−DWELLING_ENERGY(12)`。
- 範囲外: 異種の組の拠点づくり（BaseBuilding／Family。別担当）。
- 印: 周期ゲート＝**A**。それ以外（知覚・記憶・体力・位置）＝C。全体 **A**。

#### P-18　本人が衣・住まいを作ると決めること（学習の対策）
- 場所: `engine/LearningCountermeasures.ts:527,529` が `makeClothing(state, owner)` と `buildDwelling(state, owner)` を呼ぶ。
- 本体の gate は P-17 と `makeClothing:389`（`energy < 20` なら false）。
- 発火は LearningCycle のスコア（範囲外）。
- 印: **追えない**（作ると決める選び方は LearningCycle・LearningCountermeasures の担当で、この範囲では呼び口までしか見ていない）。

#### P-19　傷んだ道具・住まい・施設を直す
- 誰: 社会個体。
- 場所: `engine/space/Fatigue.ts:mendTarget:275-312`、`mendThing:338`、`mendPresent:363`。
- 候補:
  1. 本人の道具（`toolSign>0`）。
  2. 本人の住まい（`noticedSign>0` かつ `DWELLING_REACH(0.03)` 以内）。
  3. 400m（`MEND_REACH_M`）以内の建物で `noticedSign>0` かつ `isAt`（60m）。
  - 最も進んだ段を選ぶ。同じなら 道具→住まい→施設。
- 実行: `energy >= MEND_MIN_ENERGY(25)`（:54）、`reachableBands` に材の帯があること。
  - 材を採り、`energy −= MEND_ENERGY(8)`。
  - 疲労を `(MEND_SHARE(0.4)+MEND_SKILL(0.3)×builder)×limit` 戻す。
- 印: 道具・住まい＝C。建物の `noticedSign` は「その建物の中にいた誰かが気づいた」ときに建物へ書かれる値（`Fatigue.ts:211-212`）で、本人の知覚ではない＝**未分類（A 寄り）**。全体 **未分類**。

#### P-20　塩化した人が診療所・塩剥ぎ師へ向かう
- 誰: human で `saltLevel >= 25` かつ `job!=='salt_scraper'`。
- 場所: `HumanBehavior.ts:131-140`。
- 順序: `venueFor('clinic')`（E-05）があればそこ。なければ `nearestJob('salt_scraper')`（E-07。deedSee 内の他者の `job` を距離だけで選ぶ）。どちらもなければ自宅。
- 印: `saltLevel`＝C。`venueFor`＝**A**、`o.job` の読み＝**A**。全体 **A**。

#### P-21　濁りで神殿へ霧水を買いに行く
- 誰: human で `noise >= 85` かつ `wealth >= 8`。
- 場所: `HumanBehavior.ts:145-176`。
- 順序:
  1. `venueFor('shrine')`（E-05）があればそこへ向かう。
  2. 着いたら `kirimizuAt(place)`（その場所の霧水在庫）`>0` なら `spend(8)` して `noise −45`。
- コメント（:142-144）のとおり、在庫の有無は着いたときにだけ読む。出発・継続の判断には使わない。
- 印: `noise`、`wealth`＝C。`venueFor`＝**A**。全体 **A**。

#### P-22　治療（世界処理が患者と治療者を引き合わせる）
- 場所: `engine/Medicine.ts:processMedicine:252-423`。
- 構造:
  1. `state.tick % CARE_INTERVAL(5) !== 0` なら何もしない（:255、定数 :77）。
  2. **全社会個体**を走査し、`worstCondition`（:129）で重症度を出す。入力は患者の `energy`、`saltLevel`、`etherealness`、`lastWoundTick/lastThreatHitTick`。
     - 重症度は 25 刻みの帯域（`toxinBand`）。傷は直近 60tick（`WOUND_RECENT_TICKS`）かつ `s>=WOUND_MIN_SEVERITY(0.25)`。
  3. 重い順に `presentHealers`（:213）。
     - AT_VENUE_M(60m) 内、`isAbleHealer`（`energy>30`、`careSkillOf`≠null、`workCapacity>0`）。
     - **治療者と患者が互いを `perceivesPerson`**。
  4. `chooseHealer`（:176）: 患者の `learning.preferredHealerId`、`knowsStoryOf`（患者の記憶の評判）、その場の最寄りの順。
  5. 容量: `busy` と `venueAt('clinic')`（診療所があれば 2 人）、当番日（概念の実体）。
  6. 治る条件: `care.level >= p.severity && supplied`。供給は 治療者の薬草→蓄えた薬草→概念の薬草→治療者の食料→**患者の食料**→買う の順。
- 世界の走査で患者を決めるのは世界側。患者本人も治療者も「診てもらいに行く」「診に行く」行動は取らない。
- 印: 周期ゲート＝**A**。患者の内部値の全体走査＝**A**。治療者選び（患者の記憶・位置・互いの知覚）＝C。全体 **A**。

#### P-23　治療者の患者探し（診療所職の昼の行き先）
- 誰: 職の behavior が `clinic` の human。
- 場所: `HumanBehavior.ts:267-282`、`nearestPatient:508-510`。
- 順序: `venueFor('clinic')` と患者（deedSee 内で `o.saltLevel>=25` の最寄り）が両方あれば診療所へ。患者だけなら患者のもとへ。なければ市の行動（V-28）に落ちる。
- 印: 患者の `saltLevel` を距離だけで読む＝**A**（E-07）。全体 **A**。

#### P-24　風化欲求の蓄積と抜け
- 誰: highlander。
- 場所: `engine/WeatheringDesire.ts:gainWeatherUrge:22-28`（欲求が満たされたとき `+= WEATHER_GAIN(1)×amount`、上限 1.5）、`spendWeatherUrge:32-36`（霧を吸うたび `−= WEATHER_SPEND(0.15)×mistShare`、その `×WEATHER_TO_ETHEREAL(6)` を霧化へ）。
- 呼び出し元: `Desires.ts:128`（欲求充足）、`NativeMetabolism.ts:282`（霧の吸入）。
- 効く先: P-06 の `weatherUrge>=0.5` と P-08 の `weather` 係数。
- 印: 本人の欲求の充足と霧の吸入量。**C**。

#### P-25　薬・薬草の自己使用（参考。担当ファイルの外）
- 誰: 社会個体。
- 場所: `engine/Harvesting.ts:useRemedies:239-252`、`processHarvesting:470-477`。
- 条件: 苔（`moss`）と `saltLevel>0`、シダ（`fern`）と `severityOf(wound)>0`。呼び出しは `state.tick % ECOLOGY_MACRO_TICK(10) === HARVEST_PHASE(5)` の tick だけ。
- 印: 本人の持ち物・状態＝C。周期ゲート＝**A**。全体 **A**。

#### 受動の身体過程（判断ではない。参考）

| 項目 | 場所 | 読み | 印 |
|---|---|---|---|
| 年齢進行・体力 −0.10・塩貨の目減り | AgentBehavior.ts:87-103 | 固定値 | B |
| 食料値の目減り（海・山 30/日、人間 60/日×`satietyUse`） | NativeMetabolism.ts:323、PopulationCarryingCapacity.ts:248 | 固定値と身体 | B |
| 飢えの削れ・濁り（`satiety<15` 削れ、`<30` で `noise +0.4`） | NativeMetabolism.ts:329-332、PopulationCarryingCapacity.ts:367-371 | 本人の `satiety` | C |
| 曝露の削れ（`id%4===tick%4`） | Exposure.ts:99-142 | 周期ゲート。足元の寒さ・霧・濁り | A（周期ゲート） |
| `rawExposure` の夜の寒さ | Exposure.ts:73-83、`space/Climate.ts:18-23` | 通常は本人の足元の熱・風。`spatial.sensed` が偽（生まれたて）なら世界の `rhythmProgress` に落ちる | C（フォールバックのときだけ A） |
| `mistOf`（足元の霧） | Climate.ts:14 | `sensed` が偽なら `env.mistLevel` | C（同上） |
| 出産・新生児の生死 | Medicine.ts:437-、`WorldAgent.deathCause` | 行動ではない | 対象外 |
| `isInWater`（人間の塩化の溜まり） | AgentInteraction.ts:409 | 世界の `env.tideLevel`（物理）と本人の位置 | 環境の潮は C 扱い（E-01） |

---

### 2. 移動（V-xx）

#### V-01　夜の家族の拠点へ戻る（段1）
- 誰: 独り立ち前の子のいる親（全種族）。
- 場所: `engine/FamilyReturn.ts:familyNightTarget:68-132`、`yieldReason:42-62`、`kidsIndex:24-39`、`engine/Family.ts:parentReturnsForChild:157-161`、`isFamilyNight:154`。
- 順序:
  1. `isFamilyNight(env)`（`rhythmProgress >= NIGHT_FROM(0.85) || < NIGHT_TO(0.12)`、`Family.ts:39-40`）かつ `energy>0`。
  2. `kidsIndex`: 全個体を1度走査し、`independent===false`、`energy>0`、`dwelling` ありの子を親 id ごとに索引（子側の内部状態を世界走査で読む）。
  3. 子の `dwelling` が親の `dwelling` と同じものだけ。
  4. 親が `trapped` なら止まる。拠点から `AT_BASE(0.02)`（`Family.ts:36`）以内なら止まる。
  5. 子を id 順に見て `parentReturnsForChild` が最初に真になった子の拠点が目標:
     - `care = clamp(0.35 + 0.35×max(0,w4) + 0.3×relationTo(自分の接触記憶) + (satiety>40 ? 0.1 : −0.2), 0, 1)`。
     - `yes = spaceHash(p.id×17 + c.id, floor(state.tick/24)) < care`。
  6. `yieldReason`（身体・既に始まった往復が先）:
     - 人間: `provision!==null`、`satiety<30`、`saltLevel>=25`。
     - 海・山の民: 未成体、`nativeBodyReason`（P-06）、`homeward`、`forage`、`hasBaseTrip`、伴侶なしで潮の相の切り替わり、山の民で感じた霧 >0.38。
- 目標: `chosen.dwelling` の座標。実質は親自身の住まい（記憶）。
- 印:
  - 夜判定＝**A**（E-03）。
  - 子の `independent`／`energy` の走査＝**A**（他個体の内部状態。子の存在は系譜の id で引く）。
  - `parentReturnsForChild` の w4・関係・満腹＝C。
  - `spaceHash(…, floor(tick/24))` は世界 tick を種にした決定的な乱数で、個体の状態に依らない＝**B（乱数の代わり）**。ただし tick に依るので周期ゲートとも読める。
  - 全体 **A**。

#### V-02　海・山の民の務め・職（段2）
- 誰: 山を登り終えた海・山の民（`homeBandY!==null`）。
- 場所: `OneJudgment.ts:purposeStage:55-62`、`NativeSocialLife.ts:nativePurposeTarget:61-83`。
- 順序:
  1. `isRebel && task===null && job===null` なら null。
  2. `day = rhythmProgress ∈ [DAY_START(0.22), DAY_END(0.62)]`（:27,:28）。
  3. `physiologyPulls`（P-06）が真なら null（生理が先）。
  4. `agent.task` があればその座標（体力の下限なし。人間の `energy>=35` 条件はここにはない）。
  5. `job!==null && day` なら `behaveHuman` へ（V-23 以降の人間の行動の流れ）。
- 印: `day`＝**A**（E-03）。生理の引き＝C。`task` の座標は他モジュール（`SocietySystem.ts:62`、`Desires.ts:235`、`Construction.ts:144` ほか）が書く。座標の由来は追わない（V-22）。全体 **A**。

#### V-03　原型の漂い
- 誰: highlander で `genesis==='prototype'`。
- 場所: `models/NascentBody.ts:behaveNascentHighlander:38-49`。
- 動作: `genesisTimer++`、`PROTOTYPE_TICKS(30)`（:25）で `humanoid` へ。目標は `{x: agent.x, y: agent.y − 0.002}`。
- 印: 台本（固定の漂い量）。条件は自分のタイマー。全体 **B**。

#### V-04　人型の行き先（意識を得ようとする）
- 誰: highlander で `genesis==='humanoid'`。
- 場所: `NascentBody.ts:50-116`。
- 順序:
  1. `veinsInSight`（E-06）の最寄りの結節。
  2. `nearestPerceivedAbyssal`（`HumanoidSense.ts:17`。`clearReach` 内の候補を `perceivesPerson` で絞る）の最寄りで、結節より近ければそちら。
  3. 知覚できる海の民がいなければ、`heldSeekPlace`（最後に見た場所 `seekX/Y`。着いても見えなければ忘れる）。
  4. どれもなければ `{x: agent.x, y: 0.5}`（徘徊）。
- 意識: 触れている（`min(dNode, seen.d) <= AWARENESS_TOUCH(0.07)`）間 `awareness += AWARENESS_RATE(0.03)`（:27,:28）。1 で `conscious`。
- 測定専用: `nearForMeter`（世界最寄りの結節と海の民）は判断に戻していない（:88）。
- 印: 結節＝**未分類**（E-06）。海の民＝C。記憶＝C。徘徊の `y=0.5`＝**B**。全体 **B**（未分類を含む）。

#### V-05　意識直後で伴侶がいる（結ばれた場所に留まる）
- 誰: highlander `conscious` で `partnerId!==null`。
- 場所: `NascentBody.ts:119-143`。
- 順序: 伴侶が見える（`seenById`）なら `mateX/Y/Seen` を更新。拠点往復があればその行き先（`advanceBasePlan`。範囲外）、なければ `bondX/Y`、それもなければ最後に見た伴侶の場所か現在地。
- 印: 知覚した対象＋自分の記憶。**C**（拠点往復の中身は範囲外）。

#### V-06　意識直後の佇み
- 誰: highlander `conscious`、伴侶なし。
- 場所: `NascentBody.ts:145-189`。
- 順序: `genesisTimer < CONSCIOUS_LINGER(70)`（:32）かつ `awareOf` がある間。
  - 主が海の民: `seenById` で見えれば今の位置、見えなければ `awareX/Y`（最後に見た場所）。
  - 主が結節（場所）: 注意対象が見えていればそちら、なければ覚えた `awareX/Y`。
- 測定専用: `state.agents.find(aw.id)` で本当の距離を測るが判断に戻さない（:169-172）。
- 印: 自分の記憶と知覚。**C**。

#### V-07　山を登る
- 誰: 上記の続き（伴侶なし、佇み終了）。
- 場所: `NascentBody.ts:190-198`。
- 動作: `y <= CLIMBED_Y(0.28)`（:30）で `genesis='climbed'`、`cycleState='home'`。目標は `{x: agent.x, y: 0.15}`。
- 印: 条件は本人の `y`。目標の `y=0.15` は固定。全体 **B**。

#### V-08　終わりの身体（葬送）
- 誰: 山の民は `etherealness>85`、海の民は `noise>94`。どちらも `age > maxAge×0.88`（`AgeRest.ts:7-9` と同じ線）。
- 場所: `BandStages.ts:funeralStage:60-74`（線は `bodyTermsOf` の `funeral`）。
- 動作: 山の民は `etherealness += 0.45`、目標 `{x: agent.x, y: 0.04}`。海の民は目標 `{x: 0.5, y: 0.94}`。
- 印: 条件は本人の身体（C）。目標は固定座標（B）。全体 **B**。

#### V-09　反抗（山の民。伴侶より先）
- 誰: highlander で `isRebel`。
- 場所: `BandStages.ts:rebelOverBondStage:77-82`、`NativeWays.ts:bandAim:25-35`。
- 目標: 注意対象（V-44）があればその位置、なければ `{x: 本人の x, y: 0.52}`（`rebel.bandY`、`BodyTerms.ts:42-58`）。
- 印: 注意＝C。フォールバックの `y=0.52` は固定帯。全体 **B**。

#### V-10　伴侶を失った往復の片付け
- 誰: 海の民（`bondForage` の身体）。
- 場所: `BandStages.ts:bondLossStage:85-98`。
- 動作: `forage` 中に `partnerId===null` なら `forage=null`。`bondSet=false`。行き先は返さない（null）。
- 印: 本人の状態。**C**。

#### V-11　山の民の潮の変わり目（稜線へ歩いて帰る／越境）
- 誰: highlander、伴侶なし。
- 場所: `BandStages.ts:ridgeTideStage:101-115`、`NativeWays.ts:highlanderTideTurn:77-92`、`highlanderReached:95-102`。
- 順序:
  1. 感じた潮 `tide < 0.48`（`BodyTerms.ts:42-58` の `tide.line`、`lowAtLine:false`）なら low、そうでなければ high。
  2. `currentPhase !== lastCyclePhase` のとき `highlanderTideTurn`:
     - high_tide で `cycleState∈{excursion, stranded}` かつ `ridgeReturnStart<0` なら `ridgeReturnStart=tick`（帰り始め）。
     - low_tide で帰り途中なら `stranded`。`gainTransgression(rng 7-13)`。
  3. `currentPhase === 'low_tide'` かつ `cycleState==='home'` かつ `feelsExcursionUrge` なら `excursion` へ。
  4. 毎 tick `highlanderReached`（稜線の帯に入っていれば帰着）。
- 印: 感じた潮（E-01。環境の潮は C 扱い）、本人の状態・履歴。全体 **C**。

#### V-12　山の民の伴侶との暮らし
- 誰: highlander、伴侶あり。
- 場所: `BandStages.ts:bondStage:118-135`、`NativeWays.ts:partneredHighlanderAim:48-71`。
- 順序: 拠点往復（`advanceBasePlan`。範囲外）→ 伴侶が見えればそのそば → 結ばれた場所 `bondX/Y` → 最後に見た伴侶の場所 `mateX/Y` → その場。
- 印: 知覚した対象・記憶。**C**。

#### V-13　反抗（海の民。伴侶のない時）
- 誰: abyssal で `isRebel`、伴侶なし。
- 場所: `BandStages.ts:rebelStage:138-157`。
- 順序:
  1. `!homeward && belowNativeLines` なら `startHomeward`（P-07 と同じ線）。
  2. `homeward` なら 故郷の海の深み `homeAim`（`y=0.88`、`WorldAgent.ts:59`）。着いて `homewardRecovered`（`satiety>=70`、体力の線で出たなら `energy>=40`）まで留まり、戻れば反抗の帯 `{x: 本人の x, y: 0.44}` か注意対象へ。
- 印: 生理の線＝C。帯の高さ（0.88、0.44）＝固定値（B）。全体 **B**。

#### V-14　海の民の伴侶との暮らし・採食の往復
- 誰: abyssal、伴侶あり。
- 場所: `BandStages.ts:bondStage:121-127`、`bondForageAim:226-292`。
- 順序:
  1. `forage` がなく `belowNativeLines`（`satiety<30` か `energy<40`）なら採食の往復を始める。
  2. 往路: `homeAim`（本人の x のまま `y=0.88`）。`satiety>=70`（体力の線で出たなら `energy>=40` も）で終わり。
  3. 復路: `bondSet` なら `bondX/Y`（`TARGET_PUSH_STOP` より遠い間）。
  4. 拠点往復（`advanceBasePlan`。範囲外）。
  5. 伴侶が見えればそのそば、記憶の `bondX/Y`、最後に見た場所の順。
- 印: 生理の線・記憶・知覚＝C。故郷の帯の高さ 0.88＝**固定値（B）**。全体 **B**。

#### V-15　海の民の潮・生理の線での帰還と越境
- 誰: abyssal、段10。
- 場所: `BandStages.ts:seaTideStage:160-210`、`SeaHomeward.ts`。
- 順序:
  1. 感じた潮 `tide <= 0.52` なら low、そうでなければ high（`tide.line=0.52`、`lowAtLine:true`）。
  2. 相が変わった tick:
     - high_tide（出る相）: 帰還中で未着かつ越境中なら `stranded`、`strandedCycles++`、`state.strandedEvents++`、`gainTransgression(rng 7-13)`。`cycleState==='home'` なら `excursionHeldBack`（P-07）が null で `feelsExcursionUrge`（P-08）が満ちれば `departOnExcursion`。
     - low_tide: 越境中・残留中で帰還中でなければ `startHomeward('潮が引いた')`。
  3. 越境先で `belowNativeLines` なら潮を待たず `startHomeward`。
  4. 帰還中で食料帯（`y>=0.68`）に入ったら `arriveHomeward`。`homewardRecovered` なら `endHomeward`。
- 行き先は段12（V-17）が出す。
- 印: 感じた潮（E-01）、本人の生理の線・記録。全体 **C**。
- 注記: `startHomeward` が呼ぶ `canReturnHome`（旧判定、世界の `returnFailBoost` を読む）は測定にだけ使う（0.4 節）。

#### V-16　山の民が稜線へ歩いて帰る途中
- 誰: highlander で `ridgeReturnStart>=0`。
- 場所: `BandStages.ts:ridgeReturnStage:213-218`。
- 目標: `homeAim` ＝ `{x: 本人の x, y: 0.15}`（`NATIVE_HOME_Y.highlander`、`WorldAgent.ts:59`）。
- 印: 条件は本人の記録。目標の `y=0.15` は固定。全体 **B**。

#### V-17　越境中の行き先
- 誰: `cycleState∈{excursion, stranded}` の海・山の民（段12）。
- 場所: `BandStages.ts:awayStage:295-324`。
- 順序:
  - 山の民: `bandAim(0.46)`（`awayBandY`）。
  - 海の民: まず `shedAmber`（V-18）。
    - 帰還中なら `homeAim`（`y=0.88`）。
    - そうでなければ `excursionDestination`（V-44）の位置。
    - なければ `{x: 本人の x, y: 0.5}`。
- 印: 注意・記憶＝C。帯の高さ（0.46、0.5、0.88）＝固定値。全体 **B**。

#### V-18　海の民が濁りを潮珀として吐く（越境先の浅瀬）
- 誰: abyssal。
- 場所: `BandStages.ts:shedAmber:331-362`。
- 条件: `noise >= ABYSSAL_SHED_NOISE(50)`（`worldConstants.ts:113`）、`getZone()==='tidal'`（本人の `y`）、`nodeRoomAt(capacityPlaceOf(x, y))`（その粗区画の結節数 `< NODES_PER_PLACE(30)`、`PlaceCapacity.ts:41`）。
- 結果: 結節を `value=clamp(16+(noise−50)×0.5, 16, 26)` で本人の位置に生成、`noise −8`。
- 印: `noise`、`y`＝C。区画の結節数は本人の足元の場所にいまある世界物体の数（世界総数ではない）＝**未分類**。全体 **未分類**。

#### V-19　霧の身体（濃い霧の稜線）
- 誰: highlander で感じた霧 `> 0.38`。
- 場所: `BandStages.ts:mistStage:365-395`。
- 順序:
  1. 霧水を恵む: 本人のいる場所の在庫へ `giveKirimizuAt(0.1×rawMist)`（`rawMist=env.mistLevel`、世界一様の物理量）。
  2. 学習の対策（`learning.mistShelterUntil > state.tick`）かつ感じた霧 `<=0.65` なら `{x, y: 0.32}`（`MIST_SHELTER_Y`、:54）。
  3. そうでなければ `etherealness += 0.1×rawMist×markGuard`。感じた霧 `>0.65` なら `bandAim(0.44)`、それ以外は `{x, y: 0.24}`。
- 印: 感じた霧＝C（E-02）。学習の対策の期限は自分の記憶。帯の高さは固定。全体 **B**。
- 注: `rawMist` は体への作用に使う値で、行き先の判断には使っていない（:368 のコメント）。

#### V-20　故郷の帯（山の民の稜線・海の民の深み）
- 誰: 段13の後。
- 場所: `BandStages.ts:homeStage:398-424`。
- 動作:
  - 山の民: `etherealness −= 0.03`、`energy>=100` かつ `sandRoomAt` なら砂絵（`energy −25`）、`{x, y: 0.15}`。
  - 海の民: `noise += 0.14`、`{x, y: 0.88}`。
- 印: 位置・身体＝C。故郷の帯の高さは固定。全体 **B**。

#### V-21　鈴に導かれた人が霧の線の下へ歩いて戻る
- 誰: `guidedTo` を持つ人間（段15 の最初）。
- 場所: `engine/BellGuide.ts:guidedStep:41-`、`guideLost:26-`、`HumanBehavior.ts:72-73`。
- 動作: `lost.guidedTo = {x: lost.x, y: GUIDE_Y(0.36), by}` が置かれるのは、鈴守りがそばに着き、**迷子が鈴守りを知覚している**とき。以後 `a.y >= g.y` になるまで `{x: g.x, y: 0.36}` へ自分で歩く。
- 印: 条件は自分の記憶 `guidedTo`＝C。目標の高さは固定値 0.36（B）。全体 **B**。

#### V-22　人間の務め（`agent.task`）
- 誰: human。
- 場所: `HumanBehavior.ts:75-80`。
- 条件: `agent.task && energy >= 35`。
- 動作: `intent = task.intent`、目標は `task.x/y`。民兵は持ち場で `noteWatch`（`(tick+id)%4===0`、測定用）。
- `task` は SocietySystem、Carrying、Desires、Construction、SocialInstitutions、Gatherings、PlayerCharacters が書く（`SocietySystem.ts:62`、`Carrying.ts:438`、`Desires.ts:235`、`Construction.ts:144`、`SocialInstitutions.ts:155`、`Gatherings.ts:145`、`PlayerCharacters.ts:109`）。
- 印: `energy>=35` の条件は C。座標の由来は範囲外で追わない＝**追えない**（座標が本人の知覚・記憶か世界の一覧かは、この範囲では判定できない）。

#### V-23　人間の伴侶との暮らし
- 誰: human で `partnerId!==null`。
- 場所: `HumanBehavior.ts:92-97`、`engine/HumanWays.ts:partnerHomeAim:18-28`。
- 順序: 自分の `dwelling` があれば `(homeX, homeY)`。住まいがなく伴侶の住まいの記憶（`rememberedHomeOf`。見えたものの記憶）があればその場所。なければ `(homeX, homeY)`。
- 優先: 務め（V-22）と自給（P-11〜P-13）の後、体力 35 未満の休息（P-09）より**前**。
- 印: 自分の住まいと自分の見えたものの記憶。**C**。

#### V-24　人間の混血の周期（`humanAutonomy < 0.72`）
- 誰: human で `humanAutonomy < 0.72`。
- 場所: `HumanBehavior.ts:179-204`。
- 順序:
  - `heritage < −0.25` かつ感じた霧 `>0.32` なら `{x: 本人の x, y: 0.27}`。着けば W が動く。
  - `heritage > 0.25` かつ感じた潮 `>0.50` なら `{x: 本人の x, y: 0.67}`。
- どちらでもなければ 職（V-27〜V-32）へ落ちる。
- 注記: この `humanAutonomy < 0.72` の個体には夕べ（V-25）と夜（P-10）の分岐が無い。
- 印: `heritage`＝C。感じた霧・潮＝C（E-01、E-02）。目標の `y` は固定値（0.27、0.67）。全体 **B**。

#### V-25　人間の夕べ
- 誰: human で `humanAutonomy >= 0.72`、`rhythmProgress ∈ [0.62, 0.82]`。
- 場所: `HumanBehavior.ts:212-235`。
- 順序:
  1. `venueFor('tavern')`（E-05）があればそこが中心。
  2. なければ `seenGathering(gatherPlace, 1500)`（`SightChoices.ts:55`）。
     - 自分の `spatial.seen` の人の集まり（`crowd`、`CROWD_FRESH=12` tick 以内、`CROWD_NEARER_M=150m` 以上近く、住まいから 1500m 以内）があればそちら。
     - なければ `gatherPlace`（E-05）。
  3. 席は `seatFacing`: 中心から 30m の輪のうち本人の今いる方角。
- 席の近くで知覚した相手がいれば `noise −0.12`、`w[1] +0.005`（`sharedHere`）。
- 印: 時間帯＝**A**（E-03）。`venueFor`／`gatherPlace`＝**A**。見えた集まり・席＝C。全体 **A**。

#### V-26　鈴守りの昼
- 誰: 職の behavior が `bell` の human。
- 場所: `HumanBehavior.ts:238-265`。
- 順序:
  1. 感じた霧 `>0.25` なら `nearestSeen`（BELL_ROUTE。deedSee 内で `species==='human' && y < MIST_LINE_Y(0.26)` の最寄り）の迷子へ向かい、`<0.05` で `guideLost`。
  2. 迷子がいなければ `gatherPlace` の `y −40m` の見張り点（`isAt` なら `markWork`）。
- 印: 感じた霧＝C。迷子探し＝距離だけで他者の位置・`species` を読む＝**未分類（E-07）**。見張り点＝`gatherPlace`（A）＋固定オフセット 40m（B）。全体 **A**。

#### V-27　人間の掘る（市／診療の職の昼）
- 誰: behavior が `market` または `clinic` の human。
- 場所: `HumanBehavior.ts:283-349`。
- 順序（診療所職は P-23 の後）:
  1. `tideLimit = w[2] > 0.45 ? 0.72 : 0.55`（:283）。
  2. `canDig = 感じた潮 < tideLimit && !restsFromDigging && !trapped && !waitingForSupply`。
  3. `digRoom = digAllowance − (larder.rawShiohaku + spatial.amber)`（`digAllowance:552-557`）。
     - 自分で使う（鋳造師は `DIG_OWN_USE=6`）。
     - または `DIG_TRIAL_UNITS(4)×(1−miss) + DIG_PER_OUTLET(12)×outlets`。
     - outlets は自分の `freshOutlets` と `demandNotes`。`miss` は自分の `skills.miner.ret.miss`。
  4. `canDig && digRoom>0` で `startRound`。噂（`recalledVeinTarget`）があればその場所。
  5. なければ `veinsInSight` の最寄り（E-06、`shunsSpot` を除く）。
  6. それもなければ `prospectSpot:522-527`。
  7. 着いたら採る量は体・道具・技能・鉱脈の残りと背負える重さ（`fitLoad`）。
- `prospectSpot`:
  - `x = clamp(homeX + (((floor(state.tick/12) + id) % 5) − 2) × 3×deedSee×1.5, 0.15, 0.85)`。
  - `y = 0.735` 固定。
- 印:
  - 感じた潮、自分の記憶・技能＝C。
  - `veinsInSight`＝**未分類**。
  - `recalledVeinTarget`: 自分の噂＋世界の結節を 450m 以内で探して確認する（`InformationPropagation.ts:416-417`）＝C 寄りの未分類。
  - `prospectSpot` は世界 tick を使う＝**A**、かつ式で決まる固定帯＝**B**。
  - 全体 **A**。

#### V-28　人間の商い（市の職の昼の既定）
- 誰: behavior が `market`／`clinic`（掘らない時）の human。
- 場所: `HumanBehavior.ts:344-364`。
- 順序: 掘った潮珀を持っていて `workRound.kind==='rawShiohaku'` なら住まいへ持ち帰る。それ以外は `market = venueFor('market') ?? gatherPlace` へ。着いたら `lifestyleShared`、`markWork`、`(tick+id)%3===0` で `offerHeldRaw`。
- 印: `venueFor`／`gatherPlace`＝**A**。`(tick+id)%3`＝**A**（周期ゲート）。持ち物・記憶＝C。全体 **A**。

#### V-29　人間の工房の職
- 誰: behavior が `workshop` の human。
- 場所: `HumanBehavior.ts:366-395`、`engine/WorkBench.ts:benchFor:29-`。
- 順序: `benchFor`＝自分の見えたものの記憶（`remembersVenue`）にある工房のうち、住まいから VISIT_M(1500m) 以内の最寄り。なければ自分の住まい。着いている間だけ `markWork`。`artisan` は `atBench` かつ `!waitingForSupply` で `craftProgress` が進む。
  - 進み方は `CRAFT_PROGRESS_PER_TICK × demandPace`。`demandPace = clamp(priceSeen.gloves/FIRST_PRICES.gloves, 0.25, 1.5) × clamp(1.5 − 0.1×larder.wares, 0.2, 1)`。
- 印: 自分の記憶・持ち物・値段の覚え。`state.venues.venues` を走査するが、記憶にあるものだけを採る。**C**。

#### V-30　人間の野の仕事（漁・畑・養殖・牧畜・伐採）
- 誰: behavior が `field` の human。
- 場所: `HumanBehavior.ts:397-410`、`engine/WorkSettlement.ts:fieldSpot:42-`。
- 目標: 自分の `workSpot`（獲れた場所の記憶）があればそこ。なければ `{x: clamp(homeX, 0.02, 0.98), y: JOBS[job].workY}`（`data/ecologyAndIndustries.ts:178-182`。fisher 0.64、aquaculturist 0.66、farmer 0.40、herder 0.44、forester 0.54。未設定は 0.5）。
- 印: 記憶＝C。職の帯の高さは固定表＝**B**。全体 **B**。

#### V-31　人間の見回り（傭兵・衛兵）
- 誰: behavior が `patrol` の human。
- 場所: `HumanBehavior.ts:412-422`、`engine/Patrol.ts:patrolAim:41-`。
- 順序: 自分の `spatial.seen`（記憶）のうち、種類が集落・市・施設・住まい・人の集まりで、`remembers` かつ住まいから VISIT_M 以内のものを、最後に確かめた時（見た tick と自分が着いた `patrolled` の新しい方）が最も古い順に選ぶ。同じなら近い方。なければ住まい。
- 印: 自分の見えたものの記憶。**C**。

#### V-32　人間の昼の既定（酒場・語り・番頭、職なし、それ以外）
- 誰: 上のどの職分岐にも入らない human（`tavern` 職含む）。
- 場所: `HumanBehavior.ts:424-439`。
- 動作: `gatherPlace` の座標へ（`stayIfTooYoung` 経由）。`tavern` 職は `sharedHere` で知覚した人がいれば W が動く。
- 印: `gatherPlace`＝**A**（E-05）。全体 **A**。

#### V-33　年齢でまだ働けない子は今いる場所に留まる
- 誰: `tooYoungToWork`（独り立ち前かつ `age/maxAge < 8%`）の human。
- 場所: `engine/ChildWork.ts:stayIfTooYoung:55-64`、`shedWorkFromChild:23-40`。
- 動作: P-09 の食事・休息、P-20 の診療所、P-21 の神殿、V-24、V-25、V-32 の目標、および夜の自宅（P-10）を、**今いる座標**に置き換える。
  - 呼び出し箇所は `HumanBehavior.ts:118,124,135,139,175,192,203,210,234,439`。
  - 自給（P-11）、務め（V-22）、伴侶（V-23）の目標は置き換えない。
- 印: 本人の年齢と独り立ちの有無＝C。結果は固定（今の座標）。**C**。

#### V-34　W の引力・斥力による近づき・間合い
- 誰: 全種族。
- 場所: `models/AgentInteraction.ts:applyAgentInteractionsAndMovement:80-`（`wForce` は :150、`minSpace` は :178、接近の適用は :270-290）、`engine/WForces.ts:wForce:50-59`。
- 順序（近傍候補ごと）:
  1. `wForce(agent.w, other.w)` で引力 `pull`・斥力 `push` を計算。**相手の W（内部値）を直接読む**（:150）。
  2. `minSpace = (0.020 + (1−pull)×0.016 + push×0.032)×myRepel×k` より近ければ押し返す。相手を知覚しているかを問わない。
  3. 影響圏 `0.075×√scaleFactor×k` の内で `pull>0` かつ deedSee 以内の相手のうち、**`perceivesPerson` を通った**最強引力の1人（同点は id 小）か注意対象（V-44）を接近の候補にする。
  4. `wApproachHeldBy`（:59。`homeward`、`forage`、伴侶あり、生理の線以下）が null で `d > stop` のとき、`PARTNER_HOLD_PULL(0.0032)×pull` で速度へ足す。
- 印: 相手の W の直接読み（間合いの押し返しは知覚前）＝**A**。接近の候補は知覚ゲート済み＝C。抑える条件は本人の状態＝C。全体 **A**。

#### V-35　伴侶への接近維持
- 誰: 伴侶のいる個体。
- 場所: `AgentInteraction.ts:156-174`。
- 条件: 調べる箱の内にいる伴侶を `perceivesPerson`。知覚できれば `odist > PARTNER_HOLD_STOP(0.022)×k` のとき `PARTNER_HOLD_PULL` で寄る。知覚できなければ寄らない（最後に見た場所への帰りは段の側）。
- 印: 知覚。**C**。

#### V-36　目標へ押す力・足取り・疲れ
- 誰: 全種族。
- 場所: `AgentInteraction.ts:81-106`、`engine/ReactionMove.ts:bodySpeed:32`（`saltLevel>30 ? 0.0024 : 0.0045`、×`speedFactor`）、`engine/space/SpatialMovement.ts:bodyPace:83-98`、`dragOf:51-54`。
- 動作: `dist > TARGET_PUSH_STOP(0.015)` で `v += 向き×speed×mul`。`mul = 1/(流体×勾配×荷) × (1−0.2×max(0,mist−THICK_MIST)) × (1−0.15×向かい風)`。`dist>0.015` で `energy −= FATIGUE(0.12)×max(0, 1/mul −1)`。
- 印: 本人の身体・足元（地形・踏み跡・風・霧・荷）。**C**。

#### V-37　道選び・迷い・穴を避ける
- 誰: 全種族。
- 場所: `SpatialMovement.ts:spatialStep:100-188`。
- 順序:
  1. `trapped` なら動かない。
  2. `astrayUntil` の間は目標からずれた向きへ（`nearLandmark` で解ける）。
  3. `rescueWay`（埋まった人を助けに向かう）。
  4. `avoidOmens`／`avoidCaves`／`avoidDens`（穴・巣を避けると決めた人。CaveOmens／CaveIns／ThreatDens。範囲外で未精査）。
  5. `seesAim`（V-38）。
  6. 濃い霧（`THICK_MIST`）の遠出（`FAR_M=300m`）で山の民と深海の海の民以外は迷いが溜まる: `stray += STRAY_RATE(0.35)×depth×familiar×(1−0.7×踏み跡)×(wary?0.6:1)`。
     - 溜まりきると `ASTRAY_TICKS(8)+floor(h×8)` の間、60〜150度ずれる。`h = spaceHash(a.id, state.tick)`。
  7. `wary`（`dangerous`: 自分の `memories`（astray／unseen）か聞いた危ない升）なら左右の霧の薄い方へ回り道。
- 読み: 本人の `spatial.known/memories/stray`（C）、足元の霧、世界の場の霧の場 `field.mist`（物理）、`state.space.landmarks`（220m 以内の目印。物理）、`field.trodden`。
- 印: 迷いの発生は個体状態に依らない決定的ハッシュ（乱数の代わり）＝**未分類**（`spaceHash` は id と tick だけを種にする）。4. は範囲外で追わない。全体 **未分類**。

#### V-38　歩く先が見えているか
- 誰: 全種族。
- 場所: `engine/space/Sight.ts:seesAim:348-379`。
- 順序: 距離が `reachOf(facility)` の clear を超えれば不可視。`dist <= ear` か、よく通った升（`known>=FAMILIAR(4)`）、見通し（`shadeOf`）、`dist <= eye`、`MARK_SHARE(0.75)` 内かつ 220m（`MARK_M`）以内の道しるべ（`state.space.waymarks`）で見える。
- 印: 本人の目・耳・見晴らし・霧・記憶。道しるべは行き先の近くの物理的な目印＝C 寄り。**C**。

#### V-39　見回し（見えたものを覚える）の番
- 誰: 全個体。
- 場所: `Sight.ts:processSight:340-342`、`look:241-338`。
- 番: `(a.id + state.tick) % LOOK_INTERVAL(6) === 0`（:28）。
- 内容: 世界の見る対象（`state.space.sight.scene`、近くの人、道）のうち `sightReach` と遮蔽で気づけたものを、気づける数（`senses.attention`）まで `spatial.seen` に覚える。
- 印: 番の周期ゲート＝**A**（E-04）。気づく内容は知覚そのもの＝C。全体 **A**。

#### V-40　見えたものを判断の材料にする
- 誰: 買い出し・夕べ・売り手選び・衣や住まいの思いつきを持つ個体。
- 場所: `engine/space/SightChoices.ts`: `seenSource:27`、`sawSellerAt:45`、`seenGathering:55`、`sellerFeel:75`、`sawCover:79`。
- 読み: 自分の `spatial.seen`（記憶）と `remembers`、霧待ちの印 `waitClearUntil`、足元の霧。
- 印: 自分の見えたものの記憶。**C**。

#### V-41　脅威への反応（逃げる・戦う・狩りに向かう）
- 誰: 社会個体。
- 場所: `engine/ThreatReaction.ts:reactToThreats:63-98`、`reactToSeen:101-126`、`reactToRecalled:129-154`、`hunts:41`、`isDefender:46`、`engages:51`、`engine/ThreatPerception.ts:threatSense:61-`、`recalledThreat:130-`。
- 順序:
  1. `seenThreatsByAgent`: 脅威から見て近い個体だけを、目（`threatSee×見晴らし×(1−eyeFade×霧)`）、遮蔽（`shadeOf`）、耳で知覚判定。
  2. 見えている最寄りの脅威。退く脅威は追わないが、`chaser`（`hunts` か `isDefender`）は傷ついて退く獲物を追う。
  3. 見えていなければ `recalledThreat`（自分の `knownMemories.threat` で `actionable`）の場所へ。
  4. `engages`: `isDefender`（傭兵・武具・狩人）か `spatial.raidUntil > tick` か `hunts`（abyssal、`workCapacity>0`、`satiety<HUNT_SATIETY(70)`、`energy>30`）で、肉のある脅威。
  5. 向かう: 見えている脅威の位置または記憶の場所へ `setReaction(approach)`。`FLEE_RADIUS(0.08)`、`DEFEND_RADIUS(0.3)`、`HUNT_RADIUS(0.35)`、`threatWarn(300m)`。
  6. 逃げる: `nd < 0.08` または記憶の場所が `threatWarn` 以内で `flee`。
- 脅威の種類の肉量 `THREAT_DEFINITIONS[kind].meat` は固定表（見えている種類・記憶の種類に対する知識）。見えている脅威の `retreating`／`wounded` は、見えている対象の属性として読む。
- 印: 本人の知覚・記憶・身体・職。半径は固定の閾値。**C**。

#### V-42　通訳のそばへ寄る
- 誰: `spatial.interpreterId` と有効期限を持つ個体。
- 場所: `engine/InterpreterFollow.ts:followInterpreter:17-47`、`InterpreterSense.ts:personFix:30-`。
- 順序: 本人に見えている脅威か記憶の場所があるときだけ（V-41 の `aware`）。`personFix`（今知覚していればその位置、でなければ自分の記憶の最後に見た場所）で、`INTERPRETER_NEAR×0.5` 外かつ 0.2 以内なら `setReaction(approach)`。
- 印: 本人の知覚・記憶。**C**。

#### V-43　反応の押し
- 誰: 前 tick に `setReaction` された個体。
- 場所: `ReactionMove.ts:reactionPush:56-78`、`beginReactions`、`setReaction`。
- 動作: `g.tick === state.tick−1` の点だけ、flee は離れる向き、approach は `d > stop` の間だけ寄る向きに、`bodySpeed×bodyPace` を速度へ足す。目標は書き換えない。`trapped` なら押さない。
- 印: 本人の身体・足元＋自分で置いた点。**C**。

#### V-44　注意対象（接触の記憶に基づく行き先の基準）
- 誰: 伴侶のいない個体で `bondWith` か意識の主の記憶がある者。
- 場所: `engine/Attention.ts:attentionOf:62-71`、`decide:78-110`、`excursionDestination:135-139`、`seenById:47-57`、`nowOf:113`、`pullTo:121`。
- 順序:
  1. 意識の主を覚えた山の民なら主のみ。
  2. それ以外は `bondWith`（最大4件）のうち `nowOf`（`v×exp(−(tick−t)/BOND_FADE_TICKS)`）が最大の1人。同値なら `seen` が新しい方、さらに同じなら自分の `contacts` の引力 `pull`。
  3. `seenById`（`nearbyAgents` 内で `perceivesPerson`）で見えていれば今の位置、見えなければ `bondWith` の記憶の `x,y,seen`（最後に見た場所）。
- `excursionDestination`: 注意対象の `kind==='bond'` で `has` のときだけ。
- 使う側: `bandAim`（V-09、V-17）、`awayStage`（V-17）、`NascentBody`（V-06）、W 接近（V-34）。
- 印: 自分の接触記憶・知覚・最後に見た場所。**C**。

#### V-45　文化反抗の蓄積と発火（行動様式を変える状態）
- 誰: 海・山の民（`!isRebel`）。
- 場所: `AgentBehavior.ts:105-115`、`AgentInteraction.ts:250-253`、`WorldAgent.ts:triggerRebellion:736-762`。
- 蓄積:
  - 海の民: `noise > 52` で `rebellion += (1−conformity)×0.70`。
  - 山の民: `strandedCycles>0 || curiosity>0.70` で `rebellion += (1−conformity)×0.50`。
  - 影響圏内の他個体との `force.push` から `rebellion += push×0.35×(0.4+0.6×max(0,w4))`（`force` は相手の W を直接読む。V-34）。
  - 毎 tick `−0.015`（:90）。
- 発火: `rebellion >= 65` で `isRebel=true`、`cycleState='stranded'`、W を固定量動かす（山 w1・w2 +0.65、海 w1 −0.75・w0 +0.70）。
- 結果: 段5（V-09）・段9（V-13）の反抗の行き先に入る。
- 印: 本人の `noise`・`strandedCycles`・`curiosity`・`conformity`＝C。斥力の項は他個体の W＝**A**。W の固定変化量＝B。全体 **A**。

#### V-46　再分化（人間→海・山の民）の位置の書き換え
- 誰: human で `saltLevel >= 100 && heritage >= 0.4`（海へ）、`etherealness >= 100 && heritage <= −0.4`（山へ）、`energy>0`。
- 場所: `engine/FateAndMortalityProcessor.ts:processLifeCycleAndFates` の呼び出し（:158-166）、`redifferentiate:65-98`、`REDIFF_HERITAGE=0.4`（:63）。
- 動作: 種族を変え、`a.y = 0.86`（海）／`0.14`（山）、`cycleState='home'`。位置の移動ではなく書き換え。
- 印: 条件は本人の身体・血筋＝C。位置は固定値＝**B**。全体 **B**（行動ではなく状態転換。参考）。

#### 範囲の外・対象外（この監査で個体の選択を持たないもの）
- `WorldLifecycleProcesses.ts`: `processPlaceGeneration`、`processWorldDecayAndHealing`、`checkCultureAndFaithEmergence`。
  - 個体の湧き（山の民の原型は `exhalers` の位置、海の民は乱数の位置）は世界の処理で、個体の選択ではない。
  - 判断の入力は世界の集計（`seaFoodRatio`、種族の人数、`state.tick % interval`）。
- `FateAndMortalityProcessor.ts`: 死・再出現の位置（`0.24`、`0.9` ほか）は世界の処理。死は行動ではない。

---

### 3. 件数

#### 3.1 印別

| 区分 | 件数 | A | B | C | D | 未分類 | 追えない |
|---|---|---|---|---|---|---|---|
| P（生理）P-01〜P-25 | 25 | 15 | 0 | 8 | 0 | 1 | 1 |
| V（移動）V-01〜V-46 | 46 | 10 | 15 | 18 | 0 | 2 | 1 |
| 合計 | 71 | 25 | 15 | 26 | 0 | 3 | 2 |

内訳:
- P の A: P-01、P-03、P-09、P-10、P-11、P-12、P-14、P-15、P-16、P-17、P-20、P-21、P-22、P-23、P-25。
- P の C: P-02、P-04、P-05、P-06、P-07、P-08、P-13、P-24。
- P の未分類: P-19。追えない: P-18。
- V の A: V-01、V-02、V-25、V-26、V-27、V-28、V-32、V-34、V-39、V-45。
- V の B: V-03、V-04、V-07、V-08、V-09、V-13、V-14、V-16、V-17、V-19、V-20、V-21、V-24、V-30、V-46。
- V の C: V-05、V-06、V-10、V-11、V-12、V-15、V-23、V-29、V-31、V-33、V-35、V-36、V-38、V-40、V-41、V-42、V-43、V-44。
- V の未分類: V-18、V-37。追えない: V-22。

#### 3.2 読みの種類別（原因の集計。複数に重なる）
- 世界時計の周期ゲート（E-03、E-04）を含む: P-01、P-10、P-11、P-15、P-16、P-17、P-22、P-25、V-01、V-02、V-25、V-27、V-28、V-39。
- 世界の施設・領域の一覧と他者の住まい位置（E-05）を含む: P-09、P-20、P-21、V-25、V-26、V-28、V-32。
- 他個体の内部状態を知覚ゲートなしで読む: P-03、P-09、P-11、P-12、P-14、P-20、P-22、P-23、V-01、V-34、V-45。
- 固定の帯の高さ・座標（B）: V-03、V-04、V-07、V-08、V-09、V-13、V-14、V-16、V-17、V-19、V-20、V-21、V-24、V-30、V-46。
- 印 A のうち測定欄（`*Meter.ts`、`state.*counts`）を判断が読むもの: **0 件**。
- 印 D（入力が書かれていない）: **0 件**。
  - 近い例は 0.4 節の `returnFailBoost`（測定専用）と、`spatial.sensed` が偽のときの `Climate.ts` のフォールバック。
  - 確認した書き手: `waitClearUntil`、`raidUntil`、`interpreterId`、`preferredHealerId`、`mistShelterUntil`、`weatherUrge`（`Desires.ts:128`）はいずれも書き手がある。

---

# 第3節 仕事と生産

## 仕事・生産の判断基準の監査（work.md）

対象: リポジトリ（main, HEAD 35dcc9c）。読み取り専用。事実と印のみで、改善案は書かない。
パス表記は src/ 起点（例 engine/JobAssignment.ts）。行番号は HEAD のもの。

### 0. 前提・読み方

- エンジンの順序（engine/SimulationEngine.ts step():164-244）: 各個体 a.step（行動＝HumanBehavior 等）→ reviewJobs(193) → processEcologyAndSupply(194: 食料納品・塩蔵・一巡りの仕上げ) → processWorkRounds(199) → processHarvesting(215) → processWorldObjects(232) → processConstruction(243)。
- 印: A=本人が知覚・記憶できない読み（世界集計・世界時計 tick%N・他者の内部値/課題/欠乏）、B=固定表・固定値・保証された結果、C=本人の知覚・記憶・身体・履歴、D=入力が未定義/書かれない、未分類=理由を付す。混在は読みごとに印を付け、全体は D>A>B>C。
- 印の運用規則（この監査での統一）:
  1. 他個体のフィールド（satiety・saltLevel・job・wealth・larder・w・task 等）を数値/記録としてそのまま読む → A。距離や perceivesPerson で絞っていても A とし、「範囲のみ」「知覚ゲートあり」を併記する（距離だけで絞る読みと perceivesPerson を通す読みを区別するため）。
  2. `state.tick % N`（id を足さない）で全員が同じ ticks に動く → A（世界時計）。`(tick + id) % N` のように個体ごとにずらした周期 → B（固定周期。tick を読む旨を併記）。
  3. 世界の施設一覧・領域一覧・価格板を、本人の記憶/知覚の確認なしに読む → A。
  4. 他者の内部値を読む入力が混じるものは全体 A。上流の A を受けて比較・選択する下流の判断（argmax 等）も「上流 A を継承」として全体 A と書く（本人の読み自体は C と別記）。
  5. 決定論ハッシュ hash01(id,tick,salt) による抽選は 未分類（乱数。入力は id と tick のみ）。
- 値は特記なき限り 1 tick = ゲーム内 2 時間。FOOD_DAY_TICKS=40（data/ecologyAndIndustries.ts:75）、ECOLOGY_MACRO_TICK=10（:68）、JOB_REVIEW_INTERVAL=20（:211）。deedSee=150m（data/informationChannels.ts:187、infoDistance で正規化座標に換算）。
- 担当外で追えなかったもの: engine/MerchantExchange.ts、TertiaryService.ts、Patrol.ts、Trade.ts の offerHeldRaw / noteDeal、InformationPropagation の recalledVeinTarget、QuestBoard。これらを呼ぶ箇所は「追えない」と書く。
- *Meter.ts / state.*counts: 判断に戻される読みは見つからなかった（noteCausal / bumpFamily / noteOwnGoods / bumpIndividual は書き込みのみ）。meterOf(state).returns への書き込み（JobAssignment.ts:197-213）も測定のみ。印A（測定値の読み）に該当するものは 0 件。ただし world が個体へ書く値（familyNeed, childHungry）の読みは W-54 に記載。

---

### 1. 職の選択（JobAssignment.ts）

#### W-01 職の見直し対象・周期
- 誰の・どの行動か: 人間、および職に就いた/職を考える山・海の民。職を選ぶ・乗り換える対象の選定。
- 本人の入力: 種族、job、inEconomyScope(a)（経済の帰属）、isSocialBeing、partnerId、a.player、tooYoungToWork（身体年齢）、(tick+id)。
- 評価順序: workers = isWorkingHuman(a)（human、または job!==null かつ社会的存在、かつ経済の範囲内）(172-174)。considering = (tick+id)%20===0 かつ nativeConsidering（人間でない・job===null・社会的存在・範囲内・partnerId===null）(177, 82-84)。ループ内: player は除外(180) → holdsBackFromJobs（年齢で働けない子は除外）(182) → myDay=(tick+id)%20===0 で、myDay でなく job!==null なら見直さない(184)。
- 事実: job===null の人は myDay でなくても毎ティック見直す（184 は job!==null のときだけ continue）。ただし山・海の民の無職は considering 側（myDay のみ）に入る。
- 閾値: JOB_REVIEW_INTERVAL=20（data/ecologyAndIndustries.ts:211）。
- 位置: engine/JobAssignment.ts:reviewJobs:172-184, isWorkingHuman:39, nativeConsidering:82
- 印（全体）: B。読みごと: species/job/partnerId/tooYoung=C、(tick+id)%20=B（固定周期。tick を id でずらす）、inEconomyScope=B（世界が割り当てた経済の帰属）。根拠: 周期は固定で本人の状態に依らない。

#### W-02 見込みの取り分 shareOf の合成
- 誰の・どの行動か: 全職の候補それぞれの「取り分」を作る（職選択の入力）。
- 本人の入力: signals/rivals（W-12〜W-25 の seenJobSignals）、priceHope（W-05）、selfFeedHope（W-04）、shareFor（W-03）。
- 評価順序: shareOf(id) = shareFor(a,id, expectedShare(signals[id], rivals[id])) × priceHope(a,id) × selfFeedHope(a,id) (188-189)。expectedShare = signal<=0 ? 0 : signal/(rivals+1) (134-136)。
- 位置: engine/JobAssignment.ts:reviewJobs:188-189, expectedShare:134
- 印（全体）: A（W-12・W-13・W-15 等の他者読みを継承）。根拠: signal と rivals に他者の satiety/job が入る。取り分を rivals+1 で割る式自体は B。

#### W-03 種族×食料職の取り分（shareFor）
- 誰の・どの行動か: 山・海の民が食料を生む職を見る時の取り分。
- 本人の入力: species、職 id、satiety（海の民）。
- 評価順序: human、または FOOD_JOBS 外の職 → 市場の取り分そのまま(76)。海の民の fisher_hunter/aquaculturist → 0.6×max(0, 1−satiety/100)(77)。それ以外（山の民の食料職、海の民の農・牧・保存食）→ 0(78)。
- 閾値・値: OWN_FOOD_SHARE=0.6（JobAssignment.ts:67）、FOOD_JOBS（:63）、ABYSSAL_OWN_FOOD_JOBS（:65）。
- 位置: engine/JobAssignment.ts:shareFor:75-79
- 印（全体）: B。読みごと: 山の民の食料職=0（B。固定表で結果が決まる）、海の民の漁・養殖の取り分=C（自分の satiety）。

#### W-04 自分で食べる道の希望（selfFeedHope）
- 誰の・どの行動か: 人間の、腹が空いて近くで食料を買えなかった時の食料職の望み。
- 本人の入力: species、satiety、noSellerTick（本人が最後に売り手がいなかった時刻。Trade.ts:393 が書く）、tick。
- 評価順序: 人間でない／food_preserver／食料職でない → 1(128)。satiety>=40 または 3 生活日(120 tick)より前に売り手なし → 1(129)。それ以外 1+2×(1−satiety/40)(130)。
- 閾値: HUNGRY_SATIETY=40（JobAssignment.ts:36）、SELF_FEED_DAYS=3（:126）。
- 位置: engine/JobAssignment.ts:selfFeedHope:127-131
- 印（全体）: C。根拠: 自分の satiety と noSellerTick。

#### W-05 値段の覚えによる倍率（priceHope）
- 誰の・どの行動か: 職の取り分に掛かる、本人が覚えている値段の倍率。
- 本人の入力: ownGoods（本人が作った・売った品の履歴）、priceSeen（本人の値段の覚え）。
- 評価順序: ownKindsUnder(a,job) が空 → 1(101)。そうでなければ品ごとの ownPriceSignal=clamp(√(priceSeen/FIRST_PRICES),0.5,2) の平均(102, Trade.ts:551-553)。
- 位置: engine/JobAssignment.ts:priceHope:99-103
- 印（全体）: C。根拠: 本人の履歴と覚えのみ。

#### W-06 職の向き×条件（scoreJob / wayFit / jobConditionBonus）
- 誰の・どの行動か: 全職の候補の素点。
- 本人の入力: w（本人の W）、wealth、saltLevel、energy、職の idealW（固定表）。
- 評価順序: score = wayFit(a.w, job.idealW) × jobConditionBonus × share(163-165)。wayFit は wForce の pull/push から s=(0.5+0.5·pull)(1−0.5·push) の二乗(157-161)。jobConditionBonus(139-154): banker は wealth>=90 かつ w[2]>0.65 で 1.5、他は 0。storyteller は saltLevel>=25 で 1.4、そうでなく w[3]>0.55 で 0.6、他は 0。mercenary は w[0]>0.45 かつ energy>60 で 1.3、他は 0。salt_scraper は saltLevel===0 で 1、他は 0.3。miner は saltLevel<40 で 1、他は 0.4。他の職は 1。
- 閾値: 各数値は JobAssignment.ts:142-153 に直書き。idealW は data/ecologyAndIndustries.ts:177-199（固定表）。
- 位置: engine/JobAssignment.ts:scoreJob:163, wayFit:157, jobConditionBonus:139
- 印（全体）: C。読みごと: 本人の w・wealth・saltLevel・energy=C、idealW=B（固定表の参照値。本人の入力ではないが結果を左右する）。根拠: 他者や世界集計を読まない。

#### W-07 技能と実績の倍率（skillLevel / returnFactor）
- 誰の・どの行動か: 職の素点へ掛ける、習熟と本人の実績。
- 本人の入力: skills[job].level、skills[*].ret（tries/ok/food/coin/mat/ticks/harm/miss）。
- 評価順序: base = raw×(1+SKILL_WEIGHT×skillLevel)(201)。f = returnFactor(a,job) → mechanisms.returns が偽なら 1、tries<1 なら 1、他の技能の収穫率との比（単位ごと、clamp(比,0.25,4)）の平方根平均 × 品質（0.4+0.6ok）(1−0.5miss)(1−0.5harm) を w=min(1,tries/6) で 1 へ寄せ、clamp(0.6,1.5)(WorkReturns.ts:235-267)。sc = base×f(214)。
- 閾値: SKILL_WEIGHT=2（JobAssignment.ts:33）、FACTOR_MIN=0.6/FACTOR_MAX=1.5（WorkReturns.ts:129-130）、FULL_TRIES=6（:127）、NO_YIELD_RATIO=0.25（:226）、ALPHA=0.2（:125）。
- 位置: engine/JobAssignment.ts:reviewJobs:198-214, engine/WorkReturns.ts:returnFactor:235
- 印（全体）: C。根拠: 他人の実績は読まない（WorkReturns.ts:114 の記述どおり a.skills のみ）。mechanisms.returns は固定スイッチ（W-34）。

#### W-08 最良職の選択（argmax）
- 誰の・どの行動か: 全職から最も高い職を選ぶ。
- 評価順序: JOBS（20 職）を順に走り、sc>bestScore（初期 0）なら更新(215-218)。同点は先の職が残る。sc が全て 0 なら best=null。best===null は継続して無職（人間）(239)。
- 位置: engine/JobAssignment.ts:reviewJobs:190-224
- 印（全体）: A（上流 W-02 の A を継承）。本人の読みは C（W-06・W-07）。

#### W-09 種族の営みとの比較（山・海の民が職に就かない）
- 誰の・どの行動か: 山・海の民が職へ出るか、職を離れるか。
- 本人の入力: w、plain（技能を数えない最大素点）、learning.committedUntil。
- 評価順序: 人間以外のみ。way=nativeWayScore=wayFit(a.w, 種族の始まりの W)×0.45(52-55)。committed = learning!==null かつ committedUntil>tick(228)。(!best || plain<=way) かつ !committed なら、職を持っていれば離れ（job=null, role を種族名）、continue(229-237)。
- 閾値: NATIVE_WAY_WEIGHT=0.45（JobAssignment.ts:47）、SPECIES_ORIGIN_W（:48-51。highlander [0.675,-0.675,-0.675,0.275]、abyssal [-0.375,0.675,0.7,0.475]）。
- 位置: engine/JobAssignment.ts:reviewJobs:225-238, nativeWayScore:52
- 印（全体）: A（plain が W-02 の A を継承）。読みごと: way=B（種族ごとの固定ベクトルと固定重み）× 本人の w（C）、committedUntil=C。

#### W-10 転職の抑え（SWITCH_MARGIN と没入・留まる決め）
- 誰の・どの行動か: すでに職がある人が別の職へ移るか。
- 本人の入力: learning.committedUntil、activeDesire(a)==='immerse'、現職の素点・技能・実績。
- 評価順序: job!==null かつ best.id が違う場合のみ。committedUntil>tick → 移らない(242)。activeDesire==='immerse' → 移らない(244)。bestScore < scoreJob(現職)×1.15×(1+2·skill現職)×returnFactor現職 → 移らない(247)。移るなら job=best、noteDemandLink（測定）、親の元にいる子は noteKidJob（測定）(249-256)。
- 閾値: SWITCH_MARGIN=1.15（JobAssignment.ts:31）。
- 位置: engine/JobAssignment.ts:reviewJobs:240-257
- 印（全体）: A（上流 W-02 を継承）。読みごと: 留まる決め・没入欲=C。

#### W-11 countJobs（職ごとの就業人数）
- 誰の・どの行動か: 世界全体の職別人数の集計。
- 事実: engine/JobAssignment.ts:87-93 に定義があるが、src 内に呼び出しがない（grep で定義以外のヒットなし）。判断には使われていない。
- 印（全体）: 未分類（呼び出しなし。判断入力ではない）。

---

### 2. 職の需要の合図（JobDemand.ts seenJobSignals と記憶）

seenJobSignals(274-341) は見直しの日に呼ばれ、signals（職ごとの需要の合図）と rivals（同業者数）を返す。

#### W-12 見える人の収集と同業者数（rivals）
- 誰の・どの行動か: 職を見直す人が、見える範囲の同業者を数える。
- 本人の入力: 位置、見える範囲の他個体（nearbyAgents、距離 deedSee=150m）。
- 評価順序: nearbyAgents(a.x,a.y,r) → 自分を除外・社会的存在のみ・距離<=r（perceivesPerson は通さない）・最大 40 人(277-281)。pruneDemand(282)。見えた人の o.job を rivals[o.job]++(285)。
- 閾値: SEEN_CAP=40（JobDemand.ts:78）、r=infoDistance('deedSee')。
- 位置: engine/JobDemand.ts:seenJobSignals:274-285
- 印（全体）: A。読みごと: 見える範囲に入った他者の位置=C（距離のみで、遮蔽・霧の知覚判定 perceivesPerson は通していない）、他者の job=A（他者の内部状態を数えて競合とする。範囲のみゲート）。

#### W-13 食料職の合図（foodPressure）
- 誰の・どの行動か: fisher_hunter / farmer / aquaculturist / herder の需要の合図。
- 本人の入力: 見える人間の satiety、自分の satiety、需要の記憶。
- 評価順序: hungry = 見える人間のうち satiety<40 の割合（分母 n=見えた人数+1）+（自分が人間で satiety<40 なら 1/n）(292-294)。foodPressure=clamp(0.8+3·hungry, 0.8, 3)(295)。signals: fisher 1.0×fp+mem、farmer 1.0×fp+mem、aquaculturist 0.8×fp+mem、herder 0.4×fp+mem(317-320)。海・山の民の空腹は数えない(humansSeen は人間のみ)。
- 閾値: HUNGRY_SATIETY=40（JobDemand.ts:76）。係数 1.0/1.0/0.8/0.4・clamp 0.8〜3 は :295, 317-320 に直書き。
- 位置: engine/JobDemand.ts:seenJobSignals:292-295, 317-320
- 印（全体）: A。読みごと: 他者の satiety=A（内部値。範囲のみゲート）、自分の satiety=C、mem=C。

#### W-14 自分の蓄え・懐に由来する合図
- 誰の・どの行動か: food_preserver / forester / artisan / minter の合図。
- 本人の入力: larder（生食料・保存食・materials・tools・rawShiohaku）、wealth。
- 評価順序: preserveNeed=clamp(0.4+2·raw/(raw+preserved+1), 0.4, 2.4)(298)。materialsNeed=clamp(1.4−0.5·materials, 0.3, 1.4)(300)。toolsNeed=clamp(1.3−0.5·tools, 0.3, 2)(301)。currencyNeed=clamp(2.5−wealth/4, 0.3, 2.5)(306)。food_preserver 0.35×preserveNeed+mem(325)、forester 0.3×materialsNeed+mem(324)、artisan 0.25×toolsNeed+mem(327)、minter は rawShiohaku>1 のとき 0.4×currencyNeed+mem、そうでなければ mem×0.5(326)。
- 位置: engine/JobDemand.ts:seenJobSignals:297-306, 324-327
- 印（全体）: C。根拠: 本人の手元と懐のみ。

#### W-15 武具の合図（weaponsmith・mercenary）
- 誰の・どの行動か: weaponsmith と mercenary の合図。
- 本人の入力: 見える人間の isRebel、本人の knownMemories.threat。
- 評価順序: threatKnown = knownMemories.threat の有無(303)。weaponsNeed=clamp(0.5+4·(見える人間の isRebel 割合)+0.3·threatKnown, 0.5, 2)(304)。weaponsmith 0.12×weaponsNeed+mem(329)。mercenary 0.08+0.1·threatKnown+0.05·weaponsNeed+mem(336)。
- 位置: engine/JobDemand.ts:seenJobSignals:303-304, 329, 336
- 印（全体）: A。読みごと: 他者の isRebel=A（内部状態。範囲のみゲート）、knownMemories.threat=C。mercenary の定数 0.08 は B。

#### W-16 医療・鈴守り・塩剥ぎの合図
- 誰の・どの行動か: apothecary / salt_scraper / bell_warden の合図。
- 本人の入力: 見える人間の isMute・isRebel・saltLevel・etherealness・gestationTimer、近くの施設（W-18）。
- 評価順序: strainSeen=見える人間のうち isMute||isRebel の割合(308)。afflicted=saltLevel>=25 の人数、misted=etherealness>=25 の人数、careSeen=afflicted+misted+gestationTimer>0 の人数(309-311)。apothecary 0.15×clamp(0.3+4·strainSeen, 0.3, 2)+0.06×min(8,careSeen)+mem(328)。salt_scraper (clinic あり 1・なし 0.6)×min(afflicted,8)×0.08+mem(332)。bell_warden (bellpost あり 0.12・なし 0)+0.08×min(8,misted)+mem(333)。
- 閾値: 25（saltLevel, etherealness）は JobDemand.ts:309-310 に直書き。
- 位置: engine/JobDemand.ts:seenJobSignals:308-311, 328, 332-333
- 印（全体）: A。読みごと: 他者の isMute/isRebel/saltLevel/etherealness/gestationTimer=A（内部値。範囲のみゲート。コメント 307 は「毒・霧・身ごもりは体に出る」とするが、読みは数値そのまま）、venueFor=A（W-18）。

#### W-17 客の懐の合図（merchant・banker・innkeeper・storyteller）
- 誰の・どの行動か: 商い・金融・接客・語りの職の合図。
- 本人の入力: 見える人間の持ち物（hasTool/hasGloves/hasWeapon/hasArmor/hasShoes/dwelling.integrity）、近くの施設。
- 評価順序: looksWell(o)=hasTool 1+hasGloves 0.5+hasWeapon 1+hasArmor 1+hasShoes 0.5+dwelling.integrity(261-265)。spare=clamp(2×(looksWell>=2 の見える人間の割合), 0, 1.5)(313)。merchant 0.35×spare×(market があれば 1、なければ 0.4)+mem(330)。banker 0.08×spare+mem(331)。innkeeper は tavern があれば 0.15×spare+mem、なければ mem×0.5(334)。storyteller 0.12×spare²+mem(335)。
- 閾値: looksWell>=2（JobDemand.ts:313）、重みは :261-265 に直書き。
- 位置: engine/JobDemand.ts:looksWell:261, seenJobSignals:313, 330-335
- 印（全体）: A。読みごと: 他者の持ち物フィールド=A（他者の属性を数値で読む。「見える持ち物」と明記されているが perceivesPerson は通していない。範囲のみ）、venueFor=A（W-18）。

#### W-18 施設の有無（venueFor）
- 誰の・どの行動か: 市・診療所・鈴守りの詰所・酒場が「ある」かを、職の合図・建築・行動目標が読む。
- 本人の入力: 自分の住まい座標（homeX/homeY）、世界の施設一覧 state.venues.venues。
- 評価順序: 全施設を走り、kind 一致かつ住まいからの距離<=VISIT_M(1500m) のうち最も近いものを返す(103-116)。本人が見た・覚えているかの確認はない（WorkBench.benchFor は remembersVenue を通すが、venueFor は通さない）。
- 閾値: VISIT_M=1500（engine/Venues.ts:41）。
- 呼び出し元（本担当範囲）: JobDemand.ts:314（職の合図）、Construction.ts:323（wantsToBuild）、HumanBehavior.ts:105, 131, 143, 214, 270, 353（行動の目標）、WorkBench.ts:66（測定のみ）。
- 位置: engine/Venues.ts:venueFor:103
- 印（全体）: A。根拠: 世界の施設一覧を、記憶・知覚の確認なしに住まいからの距離だけで読む。

#### W-19 採掘の合図（miner）
- 誰の・どの行動か: miner 職の合図。
- 本人の入力: rawOutlets（知っている買い手）、skills.miner.ret.coin、larder.rawShiohaku、spatial.amber、需要の記憶。
- 評価順序: miner = 0.6×min(2, 0.5×freshOutlets(rawShiohaku)+(skills.miner.ret.coin/2))×clamp(1−(rawShiohaku+amber)/24, 0, 1)+mem(323)。freshOutlets は OUTLET_FRESH_TICKS=200（WorkRounds.ts:285）以内に確かめた売り先の数(288-292)。
- 閾値: 係数 0.6, 0.5, 24 は JobDemand.ts:323 に直書き。
- 位置: engine/JobDemand.ts:seenJobSignals:323, engine/WorkRounds.ts:freshOutlets:288
- 印（全体）: C。根拠: 本人の記憶（rawOutlets）・履歴・手元のみ。

#### W-20 builder・broker の合図
- 誰の・どの行動か: builder / broker の合図。
- 評価順序: builder: mem('builder')、broker: mem('broker')（337-338）。他の項はない。
- 事実: noteDemand の呼び出しは src 全体で 4 箇所のみ — Construction.ts:407（職 'builder'、すでに job==='builder' の個体のみ）、JobDemand.ts:194（tellWant。職は聞き手の ownGoods 履歴から決まる producerJob）、QuestBoard.ts:302（職は 'forester' / 'mercenary'）。'broker' を書く箇所はない。したがって job が builder でない個体の mem('builder')、および誰の mem('broker') も、この職選択の経路では 0 のまま（書き手が存在しない）。builder になる別経路は LearningCountermeasures.ts:443（take_up_healing の careJobsFor）と PlayerCharacters.ts:65, 149（職の直接代入）で、本ファイル群の外。
- 位置: engine/JobDemand.ts:seenJobSignals:337-338, engine/Construction.ts:407
- 印（全体）: D。根拠: 非 builder の mem('builder') と全員の mem('broker') は書かれない入力（常に 0 → expectedShare=0 → 素点 0）。

#### W-21 需要の記憶の読み（demandMemory）
- 誰の・どの行動か: 全職の合図に足される、本人の需要の記憶。
- 本人の入力: demandNotes（最大 8 件）。
- 評価順序: 同じ job の記憶の v×exp(−(tick−t)/600) を足し、上限 5(238-242)。
- 閾値: NOTE_FADE_TICKS=600（JobDemand.ts:68）。
- 位置: engine/JobDemand.ts:demandMemory:238
- 印（全体）: C。根拠: 本人の記憶。

#### W-22 需要の記憶を書く（noteDemand）
- 誰の・どの行動か: 受けた依頼・接触で聞いた不足を、記憶に積む。
- 本人の入力: 呼び出し側が渡す v・src・文脈、自分の demandNotes。
- 評価順序: v<=0 → 捨てる(85)。partner も x も無い → 積まない(87-90)。出どころの重み SRC_WEIGHT（受けた依頼 1、見た不足/接触 0.3。74）。同じ job・kind・（同相手 or 見える範囲内の同場所）があれば更新、DEDUPE_TICKS=12 以内かつ量が 25% 以上変わっていなければ重ねない(104-109)。なければ追加し、8 件を超えたら最も薄いものを押し出す(117-123)。
- 閾値: NOTE_CAP=8（:67）、DEDUPE_TICKS=12（:70）、SHORT_CHANGE=0.25（:72）、上限 v=5（:110, 117）。
- 位置: engine/JobDemand.ts:noteDemand:84
- 印（全体）: C（書き込みの関数。入力は呼び出し元で決まる）。SRC_WEIGHT=B（固定表）。

#### W-23 不足を相手へ伝える（tellWant / tellWantAround / noteShortage）
- 誰の・どの行動か: 買いに来て売り手がいなかった人が、居合わせた人へ欲しい品を伝え、聞き手の需要の記憶が書かれる。
- 本人の入力: asker の wealth・larder、近くの他個体、言葉の理解度（understanding）、聞き手の ownGoods。
- 評価順序: tellWantAround: asker が言葉を持たない子なら話さない(200)。reach=300m（TELL_REACH_M, :150）の nearbyAgents を最大 TELL_MAX=3 人(153, 204-211)。tellWant: 自分・非社会的存在は除外(182) → canOffer(asker)（wealth>=0.05、または larder の食料合計>1・tools/wares/materials/herbs/reeds/mistMoss/rawShiohaku のどれか>0.5。170-174）でなければ伝えない(183-186) → clarity（同じ言語なら 1、違えば understanding）<0.3 なら伝わらない(187-190) → producerJob（聞き手が自分でその品を作った/売った履歴の職。なければ伝わらない）(191-192) → noteDemand（量は short×clarity）(194)。
- 閾値: TELL_REACH_M=300（:150）、TELL_MAX=3（:153）、TELL_MIN_CLARITY=0.3（:155）、canOffer の 0.05/1/0.5（:170-174）。
- 位置: engine/JobDemand.ts:noteShortage:132, tellWant:181, tellWantAround:198, canOffer:170
- 印（全体）: A。読みごと: 聞き手が記憶を書くかを asker の wealth・larder（他者の内部値）で決めている=A、聞き手の履歴 producerJob=C、言語理解 understanding=C、聞き手の選定=範囲のみの距離(C)。

#### W-24 需要の記憶の失効（pruneDemand）
- 誰の・どの行動か: 見直しの日に、古い・遠い・相手の消えた記憶を捨てる。
- 本人の入力: demandNotes、homeX/homeY、世界の個体一覧（相手の存在・懐・蓄え）。
- 評価順序: 見直しごとに(282) demandNotes を走り、v×exp(...)<0.05 で「薄れた」、住まいから 6000m 超で「遠すぎる」、相手(partner)がいれば state.agents.find で探し、いない → 捨てる、wealth<0.05 かつ生食料+保存食<0.05 → 「支払いの見込みなし」で捨てる(222-233)。ownWants は 600 tick 超で捨てる(234)。
- 閾値: NOTE_EXPIRE_V=0.05（:216）、NOTE_FAR_M=6000（:217）、NOTE_FADE_TICKS=600（:68）。
- 位置: engine/JobDemand.ts:pruneDemand:220
- 印（全体）: A。読みごと: 薄れた・遠すぎる・ownWants=C、相手の存在・wealth・larder=A（他者の内部値を距離や知覚の確認なしに全個体から引く）。

#### W-25 原料を使う人を見た覚え（seenUsesRaw → noteOutlet）
- 誰の・どの行動か: 見直しの日に、見えた人が原料を仕事で使うかを読み、売り先の記憶（rawOutlets）に積む。
- 本人の入力: perceivesPerson(a, o)、o.ownGoods の used 履歴。
- 評価順序: 見えた各人 o・各 RAW_KIND について seenUsesRaw(state,a,o,k)(288)。perceivesPerson が偽 → false。真なら hasUsedRaw(o,kind)=o の ownGoods に out===kind かつ job===o.job かつ used>1e-9 があるか(OwnRawUse.ts:237, 254-262)。真なら noteOutlet（rawOutlets 最大 4 件、最古を押し出す。WorkRounds.ts:268-282）。
- 閾値: rawOutlets 上限 4（WorkRounds.ts:277）。
- 位置: engine/OwnRawUse.ts:seenUsesRaw:254, engine/WorkRounds.ts:noteOutlet:268, engine/JobDemand.ts:288
- 印（全体）: A。読みごと: perceivesPerson=C（知覚ゲート）、o の履歴（ownGoods.used）=A（他者の内部記録を、知覚した場合に数値のまま読む。知覚ゲートあり）、rawOutlets の記憶=C。

---

### 3. 本人の品・原料の履歴（OwnGoods.ts / OwnRawUse.ts）

#### W-26 何を作る人か（ownWorkFor / ownKindsUnder / hasOwnGood）
- 誰の・どの行動か: 品→働き方の対応を、本人が作った・売った履歴から決める（職名からの固定表は持たない）。
- 本人の入力: ownGoods（out, job, made, sold, soldKinds, 最後の場所と時刻）。
- 評価順序: ownWorkFor: 品の欄に一致する記録のうち（madeOnly/jobsOnly の絞り込み）、今の職の記録があれば今の職、なければ最も新しい記録の job(186-193)。ownKindsUnder: job が一致し made>0||sold>0 の記録の品の名を集める(210-217)。履歴がなければ null/空。
- 使われる箇所: priceHope（W-05）、producerJob（W-23）、noteSale（W-28）。
- 位置: engine/OwnGoods.ts:ownWorkFor:186, ownKindsUnder:210, hasOwnGood:180
- 印（全体）: C。根拠: 本人の履歴のみ。減衰なし（OwnGoods.ts 冒頭）。

#### W-27 原料を自分の仕事で使う人か（usesOwnRaw / hasUsedRaw）
- 誰の・どの行動か: 本人がその原料を使う人かの判定（原料を売る・買う場面の基準）。
- 本人の入力: ownGoods の used>1e-9 かつ job===a.job。
- 評価順序: hasUsedRaw=ownGoods.some(out===kind && job===a.job && used>1e-9)(237)。履歴がなければ「該当なし」(false)。ownRawReads は測定のみ(243-251)。
- 位置: engine/OwnRawUse.ts:hasUsedRaw:237, usesOwnRaw:246
- 印（全体）: C。根拠: 本人の履歴。他者を読む seenUsesRaw は W-25。

#### W-28 売上をどの技能の稼ぎに数えるか（noteSale）
- 誰の・どの行動か: 品が売れた時の売り手の技能への計上。
- 本人の入力: trip.kind==='carry' / task.kind==='caravan'、ownGoods。
- 評価順序: kind==='food' かつ（運び売りの旅 or 隊商の務め）→ 'carry'(94)。それ以外は ownWorkFor(s,kind,{madeOnly:true})(96)。結果があれば noteEarning（技能の earned/recentEarn と WorkReturns の pendingCoin に足す）(101)。
- 位置: engine/Skills.ts:noteSale:92
- 印（全体）: C。根拠: 本人の務めと履歴。

---

### 4. 一巡り・結算・実績（WorkRounds.ts / WorkSettlement.ts / WorkReturns.ts / OwnedStock.ts / Mechanisms.ts）

#### W-29 一巡りの開始・終了・諦め
- 誰の・どの行動か: 働く人の仕事の一巡り（startRound → addMade → finishProduction）と、何も作れなかった巡りの扱い。
- 本人の入力: workRound、made、tick。
- 評価順序: startRound: 同じ job・kind・route の巡りが開いていれば続ける、違えば前の巡りを finishProduction(110-114)。finishProduction: made<=EPS(1e-6) → closeEmpty（miss 付きで noteRound し、workWaitUntil=max(…, tick+GAVE_UP_PAUSE)）(137-139, 156-163)。made>0 → ownGoods に記録(142)、同じ job・kind・route で start の差が MERGE_TICKS 未満なら併合、他は新しい WorkLot(143-152)。LOT_CAP=6 を超えたら最古を 'unsold' で閉じる(152)。
- 閾値: LOT_CAP=6（WorkRounds.ts:73）、MERGE_TICKS=FOOD_DAY_TICKS=40（:75）、GAVE_UP_PAUSE=FOOD_DAY_TICKS/2=20（:82）。
- 位置: engine/WorkRounds.ts:startRound:110, finishProduction:133, closeEmpty:156
- 印（全体）: C。根拠: 本人の巡り・時刻のみ。

#### W-30 結末待ちの品の整理（processWorkRounds）
- 誰の・どの行動か: 世界が毎ティックすべての個体の一巡りを走査し、結末を確定する。
- 本人の入力: workRound.last、workLots、手元の量（heldOf）、tick、id。
- 評価順序: phase=tick%40(231)。各個体: 開いた巡りが IDLE_TICKS(20) を超えて働いていなければ finishProduction(234)。workLots が空、または a.id%40!==phase なら飛ばす(235)。品の種類ごとに（結末待ち合計−手元の量）の不足分を、古い lot から lost として閉じる(236-251)。作り終えてから UNSOLD_TICKS(120) 以上の lot を、残りがあれば 'unsold'、なければ最多の行き先で閉じる(252)。閉じ方は noteRound に流れ（W-31）、次の職選択の実績倍率に効く。
- 閾値: IDLE_TICKS=20（WorkRounds.ts:79）、UNSOLD_TICKS=120（:77）、EPS=1e-6（:80）。
- 位置: engine/WorkRounds.ts:processWorkRounds:230
- 印（全体）: B。読みごと: 手元の量・巡りの時刻=C、id%40===tick%40 の突き合わせ日=B（固定周期。tick を id でずらす）、UNSOLD/IDLE の閾値=B。根拠: 世界が走る固定周期で個体の判断ではない。

#### W-31 実績の記録と倍率（noteRound / noteIncome / noteUnpaid / noteMiss）
- 誰の・どの行動か: 閉じた巡りを本人の技能の実績（指数移動平均）にする。
- 本人の入力: skills[s].ret、lastWoundTick、lastThreatHitTick。
- 評価順序: mechanisms.returns が偽なら何もしない(157)。first=tries===0 のときは値を直接、そうでなければ ema(ALPHA=0.2)。hurt=timed かつ (tick−max(lastWoundTick,lastThreatHitTick))<=span(168)。coin に pendingCoin を足す(169)。tries++。returnFactor は W-07。
- 位置: engine/WorkReturns.ts:noteRound:156, noteIncome:200, noteUnpaid:206, noteMiss:212
- 印（全体）: C。根拠: 本人の巡りと傷の履歴。

#### W-32 一巡りが仕上がる条件（roundReady / countWorkTick / closeRound）
- 誰の・どの行動か: 仕事場で働いた時間がたまった本人だけが、その場で原料・品・サービスを仕上げる。
- 本人の入力: atWorkTick、workedTicks、workedJob、job。
- 評価順序: countWorkTick: workedJob!==job なら workedTicks=0・workedJob=job、その後 ++(22-28)。roundReady: atWorkTick===tick かつ workedTicks>=ROUND_WORK_TICKS かつ workedJob===job(31-33)。仕上げた後 closeRound: workedTicks −= ROUND_WORK_TICKS(36-39)。
- 閾値: ROUND_WORK_TICKS=ECOLOGY_MACRO_TICK×0.4=4（WorkSettlement.ts:19）。
- 位置: engine/WorkSettlement.ts:roundReady:31, countWorkTick:22, closeRound:36
- 印（全体）: C。根拠: 本人の働いた tick。IndustrySupplyChainEngine.ts:131 が全働き手を走査してこの関数で絞る。

#### W-33 野の仕事の職場（fieldSpot / noteFieldYield）
- 誰の・どの行動か: 漁・養殖・農・牧・伐採（field 職）の働く場所。
- 本人の入力: workSpot（獲れた場所の覚え）、homeX、職の workY（固定表）。
- 評価順序: fieldSpot: workSpot が今の job と同じならそこ(43-46)。なければ { x: homeX(0.02〜0.98 に clamp), y: JOBS[job].workY ?? 0.5 }(47-48, HumanBehavior.ts:399, 405)。noteFieldYield: 獲れた量>1e-9 なら今いる場所を覚える、獲れず workSpot があれば忘れる(52-60)。
- 閾値: workY は data/ecologyAndIndustries.ts:178-182（fisher_hunter 0.64、aquaculturist 0.66、farmer 0.40、herder 0.44、forester 0.54）。
- 位置: engine/WorkSettlement.ts:fieldSpot:42, noteFieldYield:52
- 印（全体）: B。読みごと: workSpot の覚え=C、workY=B（職ごとの固定の帯域）、homeX=C。根拠: 覚えがない間の仕事場は職の固定の y に決まる。

#### W-34 機構スイッチ（mechanisms）
- 誰の・どの行動か: returns（実収穫の学習）などの有効・無効。
- 評価順序: DEFAULTS={trust:true, returns:true, expectation:true, gridMinAgents:null, gridAudit:false}(179)。setMechanisms は測定スクリプトからのみ。W-07・W-31 の ifs が参照。
- 位置: engine/Mechanisms.ts:mechanisms:181
- 印（全体）: B（固定の構成値）。

#### W-35 手元の原料を使う・止める（useOwn / waitingForSupply / atWorkNow / workShare）
- 誰の・どの行動か: 作り手・建築の持ち主が手元の原料を使う。足りなければ仕事を止める。
- 本人の入力: larder[field]、workWaitUntil、atWorkTick、workedTicks。
- 評価順序: useOwn: use=min(手元, want)、手元から引く(294-296)。dispose と noteUsedGood（履歴）(299-301)。use<want−1e-6 → workWaitUntil=tick+WAIT_TICKS(80)、supplyWant が無ければ {kind, qty:(want−use)×4, since}(302-306)。waitingForSupply=tick<workWaitUntil(286-288)。atWorkNow=tick−atWorkTick<=1(314-316)。workShare=min(1, workedTicks/max(1, macroTicks×0.4))(319-321)。
- 閾値: WAIT_TICKS=FOOD_DAY_TICKS×2=80（OwnedStock.ts:283）、supplyWant の倍率 4（:305）。
- 位置: engine/OwnedStock.ts:useOwn:293, waitingForSupply:286, atWorkNow:314, workShare:319
- 印（全体）: C。根拠: 本人の手元・時刻。倍率 4 は B の定数。

---

### 5. 生産・加工（IndustrySupplyChainEngine.ts / LandPlots.ts）

#### W-36 食料職の納品の周期（deliverWorkerFood）
- 誰の・どの行動か: 漁師・猟師・牧畜・農耕・養殖・商人の、仕事の周期ごとの収穫。
- 本人の入力: job、workCapacity、atWorkTick、energy、hasTool、supplyProgress。
- 評価順序: 周期表 SUPPLY_CYCLE_TICKS（fisher_hunter 6, herder 6, farmer 12, aquaculturist 12, merchant 24。:87-93）にない職・capacity<=0 は飛ばす(207-209)。atWorkNow でなければ飛ばす(213)。人間かつ土地職なら tendPlot(215)。supplyProgress += workEffort×2.5/cycle(216)。<1 なら終わり。>=1 で −1 して days=(cycle/40)×capacity(217-220)。山・海の民の食料職は W-39。それ以外は職ごとの収穫（fisher は W-37、aquaculturist/farmer/herder は W-38、merchant は W-40）。その後一巡りを閉じ（startRound/addMade/finishProduction。265-270）、noteFieldYield(272)、自給分と余りを測定(274-280)。
- 閾値: SUPPLY_CYCLE_TICKS（IndustrySupplyChainEngine.ts:87-93）、TOOL_WORK_BONUS=1.15（data/worldConstants.ts:226）、workEffort=(0.55+0.6·clamp(energy/100,0,1))×(hasTool?1.15:1)(:150-152)、係数 2.5（:216）。
- 位置: engine/IndustrySupplyChainEngine.ts:deliverWorkerFood:205
- 印（全体）: B。読みごと: energy・hasTool・workCapacity・atWorkTick=C、周期表=B（職ごとの固定の tick 数）、納品は固定の周期で必ず起きる=B。

#### W-37 漁師・猟師の野生の獲得（huntWildForFisher）
- 誰の・どの行動か: fisher_hunter の収穫量。
- 本人の入力: 今の位置（y）、手の届く帯域。
- 評価順序: reachableBands(a)=bandAt(a.y)、bandAt(y−0.03)、bandAt(y+0.03)(Harvesting.ts:139-142)。rawFood を産む種のうち届く帯域のものだけを harvestWildFood へ渡す(166-187)。量=WILD_HARVEST_PER_WORKER(3.55)×days(239)。手の届く帯域に種がなければ何も獲れない(191-194)。
- 閾値: WILD_HARVEST_PER_WORKER=3.55（IndustrySupplyChainEngine.ts:64）。
- 位置: engine/IndustrySupplyChainEngine.ts:huntWildForFisher:162, engine/Harvesting.ts:reachableBands:139
- 印（全体）: C。読みごと: 本人の位置=C、生態系のパッチの残り=物理の制約（個体の判断でない。未分類。台帳の枯渇に従う）。

#### W-38 区画の開発度と取り分（LandPlots.workPlot / devHere / tendPlot）
- 誰の・どの行動か: 養殖・農耕・牧畜の取り分、養殖師の潮珀の副産物の量。
- 本人の入力: 今いる区画（bandAt(y)×patchAt(x)）、働いた人日。
- 評価順序: 取り分 take = 残り×(1−exp(−人日×3.25/cap))、cap=LAND_CAPACITY[job]×(0.3+0.7×開発度)(102-111)。残りは区画の時計で cap まで戻る(108-110)。開発度は人日×0.012 だけ上がり、放置で 1 生活日あたり 0.01 荒れる(82-85, 118)。devHere は runPrimaryIndustry の養殖師の潮珀 `perMacro(cap×0.15×devHere)` で使う(IndustrySupplyChainEngine.ts:341)。
- 閾値: DEVELOPMENT_GROWTH=0.012（LandPlots.ts:45）、DEVELOPMENT_DECAY=0.01（:46）、CULTIVATION_PER_WORKER=3.25（:48）、LAND_CAPACITY={aquaculturist:16, farmer:20, herder:8}（:50）。
- 位置: engine/LandPlots.ts:workPlot:102, readPlot:66, devHere:88, tendPlot:93
- 印（全体）: 未分類。理由: 区画の開発度と残りの実りは場所の物理状態で、同じ区画で先に働いた他者の分が反映される（個体が知覚・記憶する量ではないが、世界集計でもない。個体の選択ではなく収穫量の決まり方）。本人の入力（人日・位置）は C。

#### W-39 山・海の民の食料職（deliverWorkerFood 223-230）
- 誰の・どの行動か: 山・海の民が食料職に就いた場合の収穫。
- 本人の入力: species、job、satiety。
- 評価順序: 人間以外で FOOD_JOBS の職：海の民の fisher_hunter/aquaculturist は eatSeaBiomass(a, min(3.55×days×0.5, nativeDailyNeed×(100−satiety)/30)) で自分の satiety を満たす。noteRound（own_food）(224-227)。それ以外（山の民の全食料職、海の民の農・牧・保存食）は何も得ずに continue(229)。
- 位置: engine/IndustrySupplyChainEngine.ts:deliverWorkerFood:223-230
- 印（全体）: B。読みごと: 海の民の量は自分の satiety=C、山の民の食料職=0 の固定=B。eatSeaBiomass（NativeMetabolism）の内部は担当外で追えない。

#### W-40 商人の交換（merchantExchange）
- 誰の・どの行動か: merchant 職の周期ごとの食料の持ち帰り。
- 事実: IndustrySupplyChainEngine.ts:255 が merchantExchange(state, a, 0.65×days) を呼ぶ。MERCHANT_FOOD_PER_DAY=0.65（:77）。関数本体は engine/MerchantExchange.ts で担当外。
- 印（全体）: 追えない（MerchantExchange.ts は担当ファイル外）。

#### W-41 塩蔵（preserveFoodPerTick）
- 誰の・どの行動か: 家庭の塩漬け（全員）と、food_preserver が他人の生食料を塩蔵して手間賃を得る。
- 本人の入力: workCapacity、job、atWorkNow、larder、見える範囲の他個体の larder・priceSeen・wealth・w。
- 評価順序: 全働き手: 自分の生食料を 0.19×capacity/40 ずつ保存食へ(294)。food_preserver かつ atWorkNow のみ続く(295)。hands=capacity×6.4×2.5/40、まず自分の生食料に使う(296-297)。残りがあれば reach=min(1500m, deedSee) の nearbyAgents を走り、h が人間かつ生食料>0 のとき: pushOverPull(h.w, a.w)（持ち主が加工師を押しのけたい）なら断る(304-307)、h.wealth < ask×0.25 なら断る(308-311)、そうでなければ min(hands, h.wealth/(h.priceSeen.food×0.3)) だけ塩蔵し手間賃を取る(312-321)。ask=min(hands, 生食料)×h.priceSeen.food×0.3(303)。
- 閾値: HOUSEHOLD_PRESERVE=0.19（:73）、PRESERVE_PER_WORKER=6.4（:71）、PRESERVE_FEE_SHARE=0.3（:96）、PRESERVE_REACH_M=1500（:97）、wealth の 0.25（:308）。
- 位置: engine/IndustrySupplyChainEngine.ts:preserveFoodPerTick:289
- 印（全体）: A。読みごと: 加工師側が相手 h の rawFoodTotal(h.larder)・species を読む=A（他者の蓄え。範囲のみ）、持ち主 h の判断で a.w（加工師の W）を pushOverPull で読む=A（他者の内部値）、h.wealth・h.priceSeen=C（h 自身の判断）、家庭の塩漬け=B（固定率 0.19）。

#### W-42 一次産業の仕上げ（runPrimaryIndustry）
- 誰の・どの行動か: 一巡りが仕上がった aquaculturist / farmer / forester / fisher_hunter の原料の産出。
- 本人の入力: workCapacity、workShare、今の帯域、devHere。
- 評価順序: cap=workCapacity×workShare(334)。job ごとの固定配分: aquaculturist rawShiohaku += perMacro(cap×0.15×devHere)、farmer mistMoss +=perMacro(cap×0.2)・herbs 0.15・reeds 0.1、forester materials 1.2・reeds 0.5・herbs 0.2（届く帯域から harvestProduct）、fisher_hunter mistMoss 0.1・coral 0.1(339-364)。産出は producedLot で一巡りの品に(370)。
- 閾値: 各係数は IndustrySupplyChainEngine.ts:341-362 に直書き。perMacro=1 生活日量/4（:81）。
- 位置: engine/IndustrySupplyChainEngine.ts:runPrimaryIndustry:330
- 印（全体）: B。読みごと: cap・位置=C、職ごとの固定の産出率=B（farmer の苔・シダ・アシは場所や状態に依らず cap に比例）、forester/fisher は届く帯域の台帳（物理の制約）。

#### W-43 二次産業の仕上げ（runSecondaryIndustry）
- 誰の・どの行動か: minter / artisan / apothecary / weaponsmith の加工。
- 本人の入力: 手元の原料、priceSeen、手元の売れ残り（tools/wares/mistWater/weapons）、workShare。
- 評価順序: pace(kind, held)=clamp(priceSeen[kind]/FIRST_PRICES[kind], 0.25, 1)×clamp(1.5−0.1×held, 0.2, 1)(381-382)。cap=workCapacity×workShare、waitingForSupply なら飛ばす(385-386)。minter: rawShiohaku を useOwn し、wealth += mint×3（塩貨を 1:3 で鋳造。392）。artisan: materials→tools（pace）、wares=craft×pace(gloves)(402-408)。apothecary: mistMoss→mistWater×2(416-419)。weaponsmith: reeds 0.5と materials で weapons、使い切らなかったアシは戻す(425-437)。
- 閾値: MINT_PER_WORKER=1.2、CRAFT_PER_WORKER=0.6、BREW_PER_WORKER=0.8（:74-78）、塩貨の倍率 3（:392）、pace の 0.25/1/1.5/0.1/0.2。
- 位置: engine/IndustrySupplyChainEngine.ts:runSecondaryIndustry:379
- 印（全体）: B。読みごと: 手元の原料・priceSeen・売れ残り=C、固定の加工率と変換率（rawShiohaku→塩貨が必ず 1:3）=B。

---

### 6. 採取・薬・作り手の売買（Harvesting.ts）

#### W-44 採取の見直しの門（processHarvesting）
- 誰の・どの行動か: 全社会的個体が同じティックで、採取・薬・装備・売買を一斉に見直す。
- 本人の入力: energy、workCapacity、task、trip、id、tick。
- 評価順序: tick%10!==5 なら全員何もしない(470, HARVEST_PHASE=5)。個体ごと: isSocialBeing かつ energy>0(476) → useRemedies(477, W-48)・wearGear(478, W-53) → workCapacity<=0 なら以降なし(479) → away=task.kind==='caravan' または trip.phase!=='stay'(480) → !away かつ energy>=35 かつ hash01(id,tick,3)<tripUrge なら goHarvest(481)。(round+id)%4!==0 なら作る・買うを飛ばす(483)。isCrafter なら craftAsMaker、craftForSelf、wantedGood があれば buyGoodFromMaker(484-487)。最後に driftPrices(489)。
- 閾値: HARVEST_PHASE=5（Harvesting.ts:51）、TRIP_MIN_ENERGY=35（:56）、周期 ECOLOGY_MACRO_TICK=10、4 見直しに 1 回（:483）。
- 位置: engine/Harvesting.ts:processHarvesting:469
- 印（全体）: A。読みごと: tick%10===5=A（id を足さない世界時計。全個体が同時）、(round+id)%4=B（個体ごとにずらした固定周期。tick を読む）、energy・workCapacity・task・trip=C、hash01 抽選=未分類。

#### W-45 出かける強さ（tripUrge）
- 誰の・どの行動か: 採取に出かける確率。
- 本人の入力: species、saltLevel、pouch（moss・fern）、severityOf(wound)、job、grudgeUntil、hasArmor/hasWeapon、世界の素材の時価 state.harvest.prices。
- 評価順序: u=0.04。人間で saltLevel>=25 かつ moss<0.1 → +0.25。severityOf(wound)>0 かつ fern<0.3 → +0.25。isCrafter（weaponsmith/artisan）→ +0.25。job==='fisher_hunter' → +0.1。wantsProtection かつ（防具なし or 武具なし）→ +0.08。素材の時価の平均倍率−1 を clamp(0,2)×0.05 を足す(159-166)。clamp(u,0,0.6)(167)。
- 閾値: 0.04, 0.25, 0.1, 0.08, 0.05, 0.6 は Harvesting.ts:152-167 に直書き。MOSS_DOSE=0.1（:62）、FERN_DOSE=0.3（:64）。
- 位置: engine/Harvesting.ts:tripUrge:151
- 印（全体）: A。読みごと: 本人の体・手元・職=C、state.harvest.prices=A（世界で一枚の価格板。driftPrices が全個体の取引と蓄えの合計から更新。W-52）。

#### W-46 身を守りたい者・採り方の可否（wantsProtection / canUse）
- 誰の・どの行動か: 防具・武具を欲しがる者と、採取の仕方の可否。
- 評価順序: wantsProtection=job が mercenary/fisher_hunter、または grudgeUntil>tick、または species==='abyssal'(147-148)。canUse: dive=abyssal か fisher_hunter か aquaculturist、net=abyssal か fisher_hunter か y>0.6、hunt/deer_hunt=energy>=45、combat=false(171-184)。
- 閾値: energy>=45（:179）、y>0.6（:176）。
- 位置: engine/Harvesting.ts:wantsProtection:147, canUse:171
- 印（全体）: B。読みごと: 本人の energy・y・job・種族=C、職・種族ごとの可否の固定条件=B。

#### W-47 何を採りに行くか（goHarvest / targetScore）
- 誰の・どの行動か: 出かけた個体が採取対象と狩るかを選ぶ。
- 本人の入力: 位置の帯域、傷・塩化、職、種族、世界の素材の時価。
- 評価順序: 届く帯域に居る種を持つ HARVEST_DEFINITIONS を走り、canUse を通ったもの。score=targetScore×(0.8+0.4×hash01(id,tick,def.id.length+7))、最大の定義を選ぶ(206-216)。targetScore: 0.2、remedy==='wound' かつ傷あり +3、remedy==='salt' かつ人間で saltLevel>=25 +3、crafter が food/medicine 以外の用途の部品に +0.4、protect が armor/arrowhead/weapon 用途に +0.3、部品の素材ごとに 0.1×（時価/基準値）、edibleBy に自分の種族があれば +0.3(188-204)。狩りは energy −5、手は −2(220)。狩りの成功率=0.35+武具 0.3+fisher 0.15+highlander 0.1 を hash01(id,tick,31) と比べる(222-226)。
- 閾値: HAND_EFFORT=0.5、HUNT_EFFORT=0.8、HAND_ENERGY=2、HUNT_ENERGY=5（Harvesting.ts:53-58）。
- 位置: engine/Harvesting.ts:goHarvest:206, targetScore:188
- 印（全体）: A。読みごと: 本人の傷・位置・職=C、state.harvest.prices（0.1×時価/基準）=A、edibleBy・用途の表=B（固定表）、hash01 抽選=未分類。

#### W-48 薬の使用（useRemedies）
- 誰の・どの行動か: 持っている薬を使う。
- 本人の入力: species、saltLevel、pouch.moss/fern、severityOf(wound)。
- 評価順序: 人間で saltLevel>0 かつ moss>=0.1 → moss −0.1、saltLevel −3(242-246)。fern>=0.3 かつ severityOf(wound)>0 → fern −0.3、energy +15、lastWoundTick=−9999・lastThreatHitTick を −9999 以下へ（傷の記録を消す）(248-254)。
- 位置: engine/Harvesting.ts:useRemedies:239
- 印（全体）: C。根拠: 本人の薬と傷。効果は固定（B の保証された治癒）。

#### W-49 作り手が作る・買い足す（craftAsMaker / buyMaterial）
- 誰の・どの行動か: weaponsmith / artisan が品を作る。
- 本人の入力: job、手元の素材と品、wealth、近くの他個体の素材と職、素材の時価。
- 評価順序: 作り方（CRAFT_RECIPES）のうち maker===job かつ手元の品<STOCK_TARGET(2) を候補(360)。手元の素材で作れるものがあればそれを作る(363-366)。なければ mine[(floor(tick/10)+id)%len] の 1 つ(367)。各入力は手元の量が多く時価が安いマテリアルを選び(370)、不足を buyMaterial：reach=1500m 内の nearbyAgents のうち社会的存在かつ crafter でない人の spareOf（手元−自分用の苔 0.5・シダ 0.6）を、時価×量を自分の wealth で払える分だけ買う(275-304)。足りなければ断念し shortage を数える(298-302)。
- 閾値: STOCK_TARGET=2（:70）、MARKET_REACH_M=1500（:60）、KEEP_MOSS=0.5、KEEP_FERN=0.6（:67-68）。
- 位置: engine/Harvesting.ts:craftAsMaker:359, buyMaterial:275
- 印（全体）: A。読みごと: 手元・wealth=C、売り手の job（isCrafter(s)）・pouch（spareOf）=A（他者の内部。範囲のみ）、state.harvest.prices=A、床の選択 (floor(tick/10)+id)%len=B（世界時計を id でずらした固定の回転）。

#### W-50 自分用の武具を作る（craftForSelf）
- 誰の・どの行動か: 身を守りたい者が手元の素材で防具・武具を作る。
- 評価順序: wantsProtection でなければ何もしない(379)。armor→weapon の順に、持っていないものについて CRAFT_RECIPES のうち pickInputs（手元に素材がある）が成り立つ最初の作り方で作り、装備する(380-390)。
- 位置: engine/Harvesting.ts:craftForSelf:378
- 印（全体）: C。根拠: 本人の素材・装備のみ。

#### W-51 欲しい品を買う（wantedGood / buyGoodFromMaker）
- 誰の・どの行動か: 防具・防寒具・靴・装飾具を作り手から買う。
- 本人の入力: 装備の有無、位置の帯域、職、trip、wealth、近くの他個体の crafted。
- 評価順序: wantedGood: !hasArmor かつ wantsProtection → 'armor'、!hasColdwear かつ bandAt(y)<=2 → 'coldwear'、!hasShoes かつ（job が fisher_hunter/merchant/mercenary、または trip.phase!=='stay'）→ 'shoes'、ornaments<1 かつ wealth>=30 → 'ornament'(394-399)。buyGoodFromMaker: price=state.harvest.goodPrices[kind]、wealth<price なら買わない(403-404)。nearbyAgents を走り（距離<=reach）、crafted[kind]>=1 の最初の人から買う(405-417)。いなければ goodShort(418)。
- 位置: engine/Harvesting.ts:wantedGood:394, buyGoodFromMaker:402
- 印（全体）: A。読みごと: 装備・職・位置・wealth=C、state.harvest.goodPrices=A（世界の価格板）、売り手の crafted（他者の在庫）=A（範囲のみ）。

#### W-52 世界の時価の更新（driftPrices）
- 誰の・どの行動か: 素材・装備の世界価格を毎見直しで動かす。
- 本人の入力: （個体の判断でなく世界の処理）全社会的個体の pouch・crafted の合計、この見直しの取引集計 tally。
- 評価順序: 素材ごと: shortage>0 → ×1.04、売れた量が 0 かつ全体の手持ち>0 → ×0.98。装備ごとも同様。clamp(基準×0.25〜基準×4)(431-442)。結果は state.harvest.prices / goodPrices として W-45・W-47・W-49・W-51 から読まれる。
- 閾値: PRICE_STEP=0.04、PRICE_MIN=0.25、PRICE_MAX=4（Harvesting.ts:76-78）。
- 位置: engine/Harvesting.ts:driftPrices:422
- 印（全体）: A。根拠: 全個体の手持ちと全取引の世界集計で、世界で一枚の価格を動かす。

#### W-53 装備の摩耗（wearGear）
- 誰の・どの行動か: 防具・靴・防寒具が壊れる。
- 評価順序: hash01(id,tick,41/43/47) が ARMOR_WEAR=0.004 / SHOES_WEAR=0.006 / COLDWEAR_WEAR=0.003 未満なら失う(445-449)。
- 位置: engine/Harvesting.ts:wearGear:445
- 印（全体）: 未分類。理由: 決定論ハッシュの抽選（入力は id と tick。本人の知覚・記憶ではなく、世界集計でもない）。

---

### 7. 自給（SelfProvision.ts）

#### W-54 自給に出るか（needsProvision）
- 誰の・どの行動か: 人間が本人と養う家族の食料を自分で採りに出るか。
- 本人の入力: species、workCapacity、energy、spatial.trapped、job、satiety、childHungry、foodHeld、personalDailyFoodNeed、familyNeed。
- 評価順序: 人間でない／workCapacity<=0／energy<30／閉じ込められている → 出ない(85)。食料職（food_preserver 以外）→ 出ない(86)。satiety>=65 かつ !childHungry → 出ない(87)。foodHeld(a) < (personalDailyFoodNeed(a)+familyNeed)×1 なら出る(88)。
- 閾値: MIN_ENERGY=30（SelfProvision.ts:77）、PROVISION_SATIETY=65（:68）、HOLD_DAYS=1（:66）。
- 値の出どころ: familyNeed と childHungry は、PopulationCarryingCapacity.ts:228-240 が毎回全個体で 0/false に戻したうえで、全ての成人でない食べる人間の需要（personalDailyFoodNeed）と satiety<CHILD_HUNGRY_SATIETY を、その母・父の familyNeed・childHungry へ書き込む世界の処理。親は子を知覚している必要がなく、子の内部値（satiety）が世界を経由して親の判断に入る。
- 位置: engine/SelfProvision.ts:needsProvision:84, engine/PopulationCarryingCapacity.ts:228-240
- 印（全体）: A。読みごと: 本人の体・職・手元=C、familyNeed・childHungry=A（他個体＝子の satiety と需要を世界が親へ書き込んだ値。知覚の確認なし）。

#### W-55 どこへ採りに行くか（pickSpot）
- 誰の・どの行動か: 自給の行き先を決める。
- 本人の入力: foodSpots（本人の覚え）、見える範囲の他個体の食料の働き、母・父・伴侶の foodSpots、tick、id、homeX/homeY。
- 評価順序: (1) 自分の覚え: score=ok−2×fail−(住まいからの距離)×20 が最大のもの、ok>=fail ならそこ(95-102)。(2) deedSee 内の人間の最も近い人で、working（job が食料職（保存食以外）かつ tick−atWorkTick<=1）または gathering（provision!==null かつ自分の採り場の近く）のもの(107-117)。(3) 伴侶・母・父を state.agents.find で引き、perceivesPerson を通った人の foodSpots のうち ok>fail の最初(119-127)。(4) 覚えがなければ day=floor(tick/40)、step=((day+id)%5)−2、{x: clamp(homeX+step×r×1.2, 0.04, 0.96), y: clamp(homeY+0.06, 0.3, 0.8)}(130-132)。
- 閾値: 距離の重み 20（:96）、1.2・0.06・0.3/0.8（:132）、THREAT_AVOID、TARGET_PUSH_STOP=0.015（models/AgentInteraction.ts:46）。
- 位置: engine/SelfProvision.ts:pickSpot:91
- 印（全体）: A。読みごと: (1) 本人の記憶=C。(2) 他者の job・atWorkTick・provision・位置=A（他者の内部の務めと働き。範囲のみ。perceivesPerson は通さない）。(3) 家族の foodSpots=A（他者の記憶。perceivesPerson のゲートあり。noteKinRead は測定のみ）。(4) 探し歩きの地点=B（day=floor(tick/40) の世界時計と id による固定の回転。本人の記憶に依らない）。

#### W-56 覚えている脅威を避ける（threatNear）
- 誰の・どの行動か: 自給の行き先の近くに覚えている脅威があれば見送る。
- 本人の入力: knownMemories.threat。
- 評価順序: threat の記憶があり、その場所が行き先から deedSee×1.5 以内なら true → 「見送り」して null を返す(180-185, 195-198)。
- 閾値: THREAT_AVOID=1.5（SelfProvision.ts:79）。
- 位置: engine/SelfProvision.ts:threatNear:181
- 印（全体）: C。根拠: 本人の記憶のみ。

#### W-57 自給の途中の継続・中止
- 誰の・どの行動か: 出かけている途中で引き返すか。
- 評価順序: provision!==null なら needsProvision を再評価しない。tick−start>TRIP_TICKS(20) → 時間切れ(204)。energy<MIN_ENERGY×0.7=21 → 疲れて引き返す(208)。tick−max(lastWoundTick,lastThreatHitTick)<=2 → 傷を負って引き返す(212)。着くまで目標を返し、d<=max(80m, TARGET_PUSH_STOP) で着いたとみなす(219-225)。採集は最大 GATHER_TICKS=10(259)。
- 閾値: TRIP_TICKS=FOOD_DAY_TICKS/2=20（:73）、ARRIVE_M=80（:75）、GATHER_TICKS=10（:72）。
- 位置: engine/SelfProvision.ts:provisionStep:190-264
- 印（全体）: C。根拠: 本人の体力・傷・位置・時刻。

#### W-58 採集量（provisionStep の採集）
- 誰の・どの行動か: 自給で着いた場所で採れる量。
- 本人の入力: energy、hasTool、skills.fisher_hunter.level、workCapacity、tideLevel/mistLevel（行動に渡された感じ取った値）、持てる重さ。
- 評価順序: band=bandAt(t.y)。tide=帯域 4・5 で clamp(1.3−tideLevel, 0.3, 1.2)、mist=帯域<=2 で clamp(1−0.6×mistLevel, 0.3, 1)(229-231)。effort=0.09×(0.55+0.6·energy/100)×(tool?1.15:1)×(1+skill)×tide×mist×workCapacity(232)。free=carryCapKg−loadKg−foodHeld×FOOD_UNIT_KG.fish(234)。want=min(effort, target−got, free/…)(235)。harvestProduct(rawFood, want, …, [band])(239-242)。energy −0.25(250)。
- 閾値: GATHER_EFFORT=0.09（:70）、target=(personalDailyFoodNeed+familyNeed)×1×1.5（:199）。
- 備考: tideLevel/mistLevel は decideTarget の felt（感じ取った段。models/AgentBehavior.ts:88-90）を経由した値。
- 位置: engine/SelfProvision.ts:provisionStep:229-264
- 印（全体）: C。読みごと: 体・位置・感じた潮と霧・荷重=C、台帳の残り=物理の制約（未分類。判断でない）。

---

### 8. 子どもの仕事（ChildWork.ts）

#### W-59 働けない子を職選択から外す（holdsBackFromJobs）
- 誰の・どの行動か: 年齢で働けない独り立ち前の子。
- 本人の入力: tooYoungToWork（!independent かつ ageWorkCapacity<=0、つまり age/maxAge<0.08。models/WorldAgent.ts:623-633）。
- 評価順序: tooYoungToWork でなければ false。真なら測定を数えて true（reviewJobs が continue。JobAssignment.ts:182）。
- 閾値: 寿命の 8%（WorldAgent.ts:623）。
- 位置: engine/ChildWork.ts:holdsBackFromJobs:346
- 印（全体）: C。根拠: 本人の年齢・独り立ち。

#### W-60 働けない子の職・務めを外す（shedWorkFromChild）
- 誰の・どの行動か: 働けない子が、目標を決める前に職由来の状態を外される。
- 評価順序: tooYoungToWork でなければ何もしない(355)。job!==null → job=null（label なしなら role='見習い'）(356-360)。task.kind==='build' → task=null(361-364)。workRound があり made>1e-9 → finishProduction、そうでなければ null(365-369)。呼び出し: models/AgentBehavior.ts:80。
- 位置: engine/ChildWork.ts:shedWorkFromChild:354
- 印（全体）: C。根拠: 本人の年齢。出力（職を外す）は B の保証された結果だが、入力は本人の状態に依存。

#### W-61 働けない子の目標の置き換え（stayIfTooYoung）
- 誰の・どの行動か: 働けない子が、大人の周期（昼の集まり場・夕べ・夜の自宅・体力/塩化/濁り/混血周期の遠い目標）へ向かわない。
- 評価順序: tooYoungToWork でなければ dest をそのまま返す(387)。真なら今いる場所（a.x, a.y）を目標として返し、intent を「年齢でまだ働けない：今いる場所に留まる」にする(388-394)。呼び出し元は HumanBehavior.ts:118, 124, 135, 139, 175, 192, 203, 210, 234, 439。
- 位置: engine/ChildWork.ts:stayIfTooYoung:386
- 印（全体）: C（入力は本人の年齢）。出力は固定（今いる場所）。

---

### 9. 建築（Construction.ts。夫婦の住まいの建築は担当外）

#### W-62 建築の見直しの門（processConstruction / reviewConstruction）
- 誰の・どの行動か: 全社会的個体が同じティックに、施設の建築を決める・材を運ぶ・大工に頼む。
- 評価順序: tick%20===13 のときだけ reviewConstruction(340)。毎ティックの手間の積み上げは別(342-352)。
- 閾値: REVIEW_TICKS=20（Construction.ts:302）、13（:340）。
- 位置: engine/Construction.ts:processConstruction:339
- 印（全体）: A。根拠: id を足さない tick%20 の世界時計で全員が同じ ticks に見直す。

#### W-63 建てると決める（wantsToBuild）
- 誰の・どの行動か: 成人が結晶化した施設に建物を与えると決める。
- 本人の入力: age/maxAge、workCapacity、wealth、w[3]、job、carrier、purposeOf、knowsRecipe、saltLevel、cycleState、isMute、住まいから通える施設（venueFor）、世界の建築計画。
- 評価順序: isAdult（age/maxAge>=0.2 かつ workCapacity>0。308）かつ wealth>=BUILD_FEE×1.5=9(361)。wantsToBuild は、次の順で最初に成り立つもの: tavern（w[3]>0.3）、market（job が merchant/broker、または a.carrier、または purpose==='future_trade'）、workshop（knowsRecipe）、clinic（saltLevel>=25 または job==='salt_scraper' または purpose==='relieve_poison'）、bellpost（w[3]>0.3 かつ cycleState==='stranded'）、shrine（isMute または purpose==='future_mist'）(328-334)。各項は venueFor(kind) があり、!v.built の施設のみ(321-325)。同じ kind・座標の建築計画が既にあれば建てない(363)。建てる: wealth −=6、dayExemptLoss +=6、計画を追加(365-382)。
- 閾値: BUILD_FEE=6、MATERIALS_NEEDED=6、LABOR_NEEDED=60（Construction.ts:304-306）、w[3]>0.3、wealth>=9（直書き）。
- 位置: engine/Construction.ts:reviewConstruction:356, wantsToBuild:320
- 印（全体）: A。読みごと: 本人の w・wealth・年齢・職=C、venueFor=A（W-18。世界の施設一覧。本人が見た・覚えたかの確認なし）、!v.built・既存の buildProjects の走査=A（世界の状態）、purposeOf（CommunityPatterns.ts:89 以降。本人の grievance・satiety 等を読む=C）、knowsRecipe（InformationPropagation。担当外で追えない）。

#### W-64 材の調達と採取の依頼
- 誰の・どの行動か: 建築を決めた持ち主が材を集める。
- 本人の入力: 手元の materials、waitingForSupply、territoryId、世界の依頼板 state.quests。
- 評価順序: owner がいて材が足りず waitingForSupply でなければ useOwn(owner,'materials',不足分,'build')(387)。まだ足りず owner.territoryId!==null かつ同じ建築への 'gather' 依頼が state.quests に無ければ、postPersonalQuest（slots 2、期限 tick+80）(388-399)。
- 閾値: slots=2、expiresTick=tick+80（Construction.ts:394-396）。
- 位置: engine/Construction.ts:reviewConstruction:384-399
- 印（全体）: A。読みごと: 持ち主の手元・領域=C、state.quests の走査（既存の依頼の有無）=A（世界の依頼板）。

#### W-65 大工への割り当て
- 誰の・どの行動か: 材が揃った建築に、大工（job==='builder'）が現場へ向かう務めを受ける。
- 本人の入力: （判断する側は持ち主）owner.contacts、owner と大工の位置、大工の job・task。
- 評価順序: 材が揃い owner がいる建築ごとに、humans を全員走る(402-410)。a.job==='builder' かつ（task===null または task.kind==='build'）のみ(404)。known=owner.contacts に a.id がある、または owner と a の距離<=deedSee(405)。known なら、task が build でなければ noteDemand(a,'builder',1,'受けた依頼',{x,y,partner:owner.id})(407)、a.task={kind:'build', refId, x, y, until:tick+21}(408)。大工本人が建築を選ぶ処理はなく、世界が大工へ務めを書く。大工は HumanBehavior.ts:75 で energy>=35 なら task の場所へ向かう。
- 閾値: REVIEW_TICKS+1=21（until。Construction.ts:408）、deedSee。
- 位置: engine/Construction.ts:reviewConstruction:400-410, models/HumanBehavior.ts:75-80
- 印（全体）: A。読みごと: owner.contacts=C（持ち主の記憶）、距離<=deedSee=C（範囲のみ）、他個体（大工）の job・task を全員走査して読み、task を書き込む=A（他者の内部状態。大工に選択はない）。

#### W-66 手間の積み上げと完成（processConstruction / complete）
- 誰の・どの行動か: 現場の大工が手間を積み、建物が完成して手間賃が分かれる。
- 評価順序: 材が揃った計画ごとに、job==='builder' かつ task.kind==='build' かつ task.refId===p.id の人が現場（距離<=40m+0.03）にいれば labor += workCapacity、builderIds に追加(342-352)。labor>=laborNeeded で complete(353)。complete: 施設を built にし、手間賃 fee を builderIds で等分（大工がいなければ持ち主へ戻す）、建物を作り、完成の出来事を記す(413-445)。
- 閾値: near=metersToNorm(40)+0.03（:344）、LABOR_NEEDED=60。
- 位置: engine/Construction.ts:processConstruction:342-353, complete:413
- 印（全体）: B。読みごと: 大工の位置・workCapacity=C、手間賃は固定の BUILD_FEE=6 を等分=B（保証された分配）、必要な手間 60 は固定=B。

---

### 10. 技能（Skills.ts）

#### W-67 技能の習熟・呼び名（processSkills / relabel）
- 誰の・どの行動か: 働いた人の技能の上昇と、呼び名（role）の付け直し。
- 本人の入力: job、atWorkNow、workCapacity、skills の recentUse/recentEarn、id、tick。
- 評価順序: 毎ティック: job!==null かつ社会的存在かつ atWorkNow かつ workCapacity>0 なら level += (1−level)×capacity/50、uses を += capacity/12(111-120)。(tick+id)%40===0 の日だけ relabel と recent の減衰（×0.8）(121-131)。relabel: player・職なしの山海の民・非社会的存在は label=null(160-163)。standing（近ごろ使った割合+稼いだ割合の和）が最大の技能を best とし、label===null か、best!==label かつ score>of(label)+0.1 なら label=best(164-170)。
- 閾値: WORK_TAU=50、WORK_ROUND=12、RECENT_KEEP=0.8、LABEL_MARGIN=0.1（Skills.ts:33-42）。
- 位置: engine/Skills.ts:processSkills:107, relabel:159, standing:136
- 印（全体）: B。読みごと: 本人の技能・働いた tick=C、(tick+id)%40=B（固定周期）。

#### W-68 稼ぎの道を教わる（learnTrade）
- 誰の・どの行動か: 稼ぐ技がなくて飢える人が、近くの人から技を教わる。
- 本人の入力: 近くの知覚した人、spatial.seen の荷を運ぶ姿の覚え、langPeak。
- 評価順序: TEACH_M=300m 内の nearbyAgents のうち社会的存在かつ perceivesPerson を通った人を走り、spatial.seen にその人の person 記憶があり load が付き remembers なら sawWork、sawWork を先に、次に近い順（同距離は id が小さい人）で選ぶ(198-210)。いなければ false。選んだ師の skills を走り、recentEarn>0 かつ師の level>=本人の skillLevel+0.2（かつ interpret は langPeak>=1）の技のうち recentEarn が最大のもの(216-227)。なければ false。師が言葉を持たない子なら話さない(233)。learnFrom: 差の 0.35×(0.5+0.5×effectiveIntellect)×clarity を身につける(179-184)。
- 閾値: TEACH_M=300、TEACH_GAP=0.2、TEACH_SHARE=0.35（Skills.ts:44-46）。
- 位置: engine/Skills.ts:learnTrade:193, learnFrom:179
- 印（全体）: A。読みごと: 師の選定は本人の知覚（perceivesPerson）と見た記憶=C、師の recentEarn・level（師の内部値）を読んで技を選ぶ=A（他者の履歴。これは教える側の判断としての読みだが、実装は教わる側 a の関数内で師の skills を読む。教わる人の skillLevel(a,s) を師の側が比べる読みもあり、これも他者の内部値=A）。

---

### 11. 物・分解者（WorldObjects.ts / DecomposerEngine.ts）

#### W-69 落ちている物を拾う（pickUpObjects）
- 誰の・どの行動か: 世界が、落ちている物の近くの個体に物を持たせる（拾う個体に選択はない）。
- 本人の入力: 位置、heldObjectId、物語を知っているか（knowsStoryOf）。
- 評価順序: tick%10===3 の門(341)。物ごとに、objectPickup 距離（6m）内の社会的存在で heldObjectId===null の人のうち、先に見つかった人、ただし物語を知る人が知らない人より優先(257-264)。選ばれた人が持ち主になる(266-267)。語るか否かは renownOf>0 または本人が覚えているか(270-271)。
- 閾値: OBJECT_REVIEW_TICKS=10（WorldObjects.ts:71）、objectPickup=6m（data/informationChannels.ts:191）。
- 位置: engine/WorldObjects.ts:pickUpObjects:255
- 印（全体）: A。読みごと: tick%10===3=A（世界時計）、拾い手の選定=B（範囲内なら自動で拾う。保証された結果）、heldObjectId・knowsStoryOf=C、renownOf(物)=A（世界集計の名声）。

#### W-70 遺構を掘り当てる（digRuins）
- 誰の・どの行動か: 前の文明紀の遺構の近くで働く人が出土物を掘り当てる（世界が掘り手を選ぶ）。
- 評価順序: tick%20===3(345)。state.legacies の未掘削の遺構ごとに、state.agents の最初の個体 a で社会的存在かつ heldObjectId===null かつ job!==null かつ !restsFromDigging かつ settlementRadius 以内を digger とする(209-212)。site.digProgress++ し digAt、18 回で出土して物を作る(213-237)。
- 閾値: DIG_REVIEWS=18（WorldObjects.ts:75）。
- 位置: engine/WorldObjects.ts:digRuins:205
- 印（全体）: A。読みごと: tick%20===3=A（世界時計）、遺構の一覧 state.legacies・site.digProgress=A（世界の状態）、掘り手の選定=B（配列順の最初）、job!==null・heldObjectId・restsFromDigging=C。

#### W-71 物語に染まる（storyExposure）
- 誰の・どの行動か: 物の近くで物語を知る人の W が物語の傾きへ寄る。
- 評価順序: renownOf(物)>0 の物ごとに、objectNear（100m）内で knowsStoryOf(a,'object',o.id) の人の W を、物の storyW へ rate=0.002×10 だけ寄せる(325-336)。
- 閾値: STORY_PULL_RATE=0.002（WorldObjects.ts:73）。
- 位置: engine/WorldObjects.ts:storyExposure:325
- 印（全体）: A。読みごと: renownOf(物)>0 の門=A（世界集計の名声）、knowsStoryOf=C（本人の記憶）、W の寄り方=B（固定率）。

#### W-72 名工の作・異様な潮珀の結晶（masterpieceFrom / strangeCrystalFound）
- 誰の・どの行動か: 名工が作る物語の物、大鉱脈で見つかる結晶。
- 事実: masterpieceFrom（156）と strangeCrystalFound（181）は WorldObjects.ts 内に定義があるが、src 内に呼び出しがない（grep で定義以外のヒットなし）。MASTERPIECE_MASTERY=1、STRANGE_CRYSTAL_VALUE=25.5 も他で参照されない。コメント（WorldObjects.ts:155, 180、HumanBehavior から呼ぶ旨）と実装が食い違う。
- 位置: engine/WorldObjects.ts:masterpieceFrom:156, strangeCrystalFound:181
- 印（全体）: D。根拠: 到達する経路がなく、発生条件の入力が読まれない（結果が起きない）。

#### W-73 分解者層（DecomposerEngine）
- 誰の・どの行動か: 個体は選ばない。人間（および genesis==='climbed'）の排泄を毎 MacroTick にデトリタスへ、記憶の断片を拾うか。
- 評価順序: tick%10!==0 なら何もしない(106)。人間か genesis==='climbed' なら a.x,a.y に排泄を加える(109-114)。uptakeFragments: 個体ごとに hash01(id,tick,1)>=FRAGMENT_UPTAKE_CHANCE なら取り込まない、取り込めば断片の信頼度×FRAGMENT_UPTAKE_FIDELITY>=0.3 で記憶に、未満なら noise を加える(135-147)。
- 位置: engine/DecomposerEngine.ts:processDecomposers:104, uptakeFragments:130
- 印（全体）: A。読みごと: tick%10===0 の門=A（id を足さない世界時計。全個体が同時）、排泄=B（人間なら固定量を必ず）、断片の取り込み=未分類（ハッシュ抽選）。個体の選択ではなく環境過程。

---

### 12. 場所の容量・効果・鉱脈の視界（PlaceCapacity.ts / PlaceEffect.ts / VeinSight.ts）

#### W-74 場所の容量（sandRoomAt / nodeRoomAt）
- 誰の・どの行動か: 砂絵を描く・潮珀結節を生じさせる/浮かべる個体の、その区画に余地があるか。
- 本人の入力: 置く場所の粗い区画（coarseIndex）、世界の砂絵・結節の一覧。
- 評価順序: sandRoomAt=区画内の砂絵の数<5、nodeRoomAt=区画内の結節の数<30(244-249)。数は state.sandArts / state.shiohakuNodes を全走査して区画が一致する件数(230-241)。呼び出し元（担当外）: models/BandStages.ts:342, 406、engine/NativeProblems.ts:45、FateAndMortalityProcessor.ts:311、RecordedMedia.ts:233。
- 閾値: SAND_ARTS_PER_PLACE=5、NODES_PER_PLACE=30（PlaceCapacity.ts:222, 224。世界の総数の倍率は掛けない）。
- 位置: engine/PlaceCapacity.ts:sandRoomAt:244, nodeRoomAt:248
- 印（全体）: A。根拠: 区画内にある物の件数（他者や自然が置いたものを含む世界のリストの区画内集計）を、本人の知覚・記憶の確認なしに読む。世界全体の総数ではなく区画ローカルの集計。

#### W-75 夜・夕べの効果を受ける場所（effectHere）
- 誰の・どの行動か: 夜の体力回復・夕べの濁り低下を、実際にその場所にいる時だけ受ける。
- 本人の入力: 位置、場所の座標（自宅または席）、半径。
- 評価順序: d=本人と場所の距離、here=d<=radius を返す。測定のみで距離帯と体力を数える(264-273)。夜は自宅から HOME_REST_NEAR=0.05（HumanBehavior.ts:57）、夕べは席から AT_VENUE_M=60m（Venues.ts:45）。
- 位置: engine/PlaceEffect.ts:effectHere:264, models/HumanBehavior.ts:209, 221
- 印（全体）: C。根拠: 本人の位置と自分の住まい／席。

#### W-76 目に入る鉱脈（veinsInSight）
- 誰の・どの行動か: 採掘する人間、人型を成したばかりの山の民が、掘る・触れに行く鉱脈の候補。
- 本人の入力: 位置、世界の鉱脈一覧 state.shiohakuNodes。
- 評価順序: 距離<=deedSee×3(450m) の鉱脈を近い順に返す(148-153)。遮蔽・霧・地形の知覚判定はない（コメントの「干潟は見通しがよい」は実装に現れない）。
- 閾値: 3×deedSee（VeinSight.ts:149）。
- 呼び出し元: HumanBehavior.ts:300（採掘）、NascentBody.ts:59、MiningSkirmishSense.ts:38。
- 位置: engine/VeinSight.ts:veinsInSight:148
- 印（全体）: C。根拠: 世界の鉱脈の一覧のうち、本人の位置から距離で入る分だけを読む（範囲のみ。perceivesPerson 相当の遮蔽判定なし）。

---

### 13. 行動へつながる職の分岐（models/HumanBehavior.ts behaveHuman:62-440）

#### W-77 引き受けた務めの優先
- 誰の・どの行動か: task を持つ人間（建築・依頼・隊商・市・民兵）。
- 評価順序: guidedStep（鈴守りの導き）があれば先に返す(72-73)。task!==null かつ energy>=35 → task の場所を目標にして返す(75-80)。
- 閾値: energy>=35（HumanBehavior.ts:75 直書き）。
- 位置: models/HumanBehavior.ts:behaveHuman:72-80
- 印（全体）: C（この門自体は本人の task・energy）。task の書き込み元（大工は W-65、依頼は QuestBoard）は別。

#### W-78 自給の優先と夜の門
- 誰の・どの行動か: 人間が自給に出るか。
- 評価順序: species==='human' のとき night = humanAutonomy>=0.72 かつ（rhythmProgress<0.22 または >0.82）(85)。!night または provision!==null または satiety<30 なら provisionStep(87)。結果があれば返す(88)。
- 閾値: 0.72、0.22、0.82、30（HumanBehavior.ts:85-86 直書き）。
- 位置: models/HumanBehavior.ts:behaveHuman:84-90
- 印（全体）: A。読みごと: rhythmProgress=A（models/WorldState.ts:474 の社会のリズム。世界の時計）、humanAutonomy・provision・satiety=C。provisionStep は W-54〜W-58。

#### W-79 伴侶がいる人間の上書き
- 誰の・どの行動か: 伴侶のいる人間。
- 評価順序: partnerId!==null なら partnerHomeAim を返し、以降の職の行動（W-81〜W-93）に到達しない(92-97)。
- 事実: 伴侶がいる人間は昼でも職の分岐に入らず、markWork が呼ばれない（これに該当する個体の職の生産は仕上がらない）。住まいの目標は別の担当の範囲。
- 位置: models/HumanBehavior.ts:behaveHuman:92-97
- 印（全体）: C。根拠: 本人の partnerId。

#### W-80 仕事に先行する割り込み（休息・塩化・神殿）
- 誰の・どの行動か: 職の分岐の手前で、体力・塩化・濁りが仕事を押しのける。
- 評価順序: energy<REST_MEAL_ENERGY(35) → 食事か休息(99-125)。saltLevel>=25 かつ job!=='salt_scraper' → 診療所（venueFor）、なければ deedSee 内の塩剥ぎ師のもと（nearestJob）、なければ住まい(130-140)。noise>=85 かつ wealth>=8 → 神殿（venueFor）(142-175)。
- 閾値: REST_MEAL_ENERGY=35（engine/RestMeal.ts:11）、saltLevel 25、noise 85、wealth 8（直書き）。
- 位置: models/HumanBehavior.ts:behaveHuman:99-175
- 印（全体）: A。読みごと: energy・saltLevel・noise・wealth=C、venueFor=A（W-18）、nearestJob の他者の job=A（範囲のみ。W-12 と同じ扱い）。

#### W-81 職→行動の対応（behavior の振り分け）
- 誰の・どの行動か: job を持つ個体の昼の行動の種類。
- 評価順序: behavior=JOBS[job].behavior（job===null なら null）(127)。market: miner, merchant, broker。field: fisher_hunter, aquaculturist, farmer, herder, forester。workshop: food_preserver, minter, artisan, apothecary, weaponsmith, builder。tavern: banker, innkeeper, storyteller。clinic: salt_scraper。bell: bell_warden。patrol: mercenary（data/ecologyAndIndustries.ts:177-199）。
- 位置: models/HumanBehavior.ts:127, data/ecologyAndIndustries.ts:177-199
- 印（全体）: B。根拠: 職から行動への固定表。

#### W-82 鈴守り（behavior==='bell'）
- 誰の・どの行動か: bell_warden の昼の行動。
- 本人の入力: mistLevel（感じ取った）、deedSee 内の人間の位置、gatherPlace。
- 評価順序: mistLevel>0.25 のとき nearestSeen（deedSee 内で species==='human' かつ y<MIST_LINE_Y(0.26) の最も近い人）を探す(241-244)。いれば markWork し、距離<0.05 なら guideLost、その人へ向かう(245-254)。いなければ集まり場（gatherPlace）の 40m 外れで見張り、着けば markWork(255-264)。霧が薄ければ以降（昼の集まり場、W-93）へ。
- 閾値: mistLevel>0.25（直書き）、MIST_LINE_Y=0.26（engine/BellGuide.ts:21）、距離 0.05。
- 位置: models/HumanBehavior.ts:behaveHuman:238-265, nearestSeen:454
- 印（全体）: A。読みごと: 霧の感じ取り=C、deedSee 内の他者の位置と y・species=C（範囲のみ。位置は見える情報）、gatherPlace=A（W-83）。

#### W-83 集まり場（gatherPlace）
- 誰の・どの行動か: 施設がない時の集まり場。市・酒場・鈴守り・日常活動の行き先。
- 本人の入力: territoryId、homeX/homeY、世界の領域一覧、他個体の住まい座標。
- 評価順序: 自分の領域（territoryId）が生きていればその中心(65-68)。なければ住まいから 2km 以内の最も近い生きた領域の中心(77-85)。それもなければ 1km 以内の社会的存在の住まいの重心(86-97)。
- 閾値: 2km、1km、100m の区切り（Venues.ts:73-91）。
- 位置: engine/Venues.ts:gatherPlace:60
- 印（全体）: A。読みごと: 自分の領域=C、世界の領域一覧 state.territories（記憶・知覚の確認なし）=A、他個体の住まい座標の集計=A。

#### W-84 塩剥ぎ師（behavior==='clinic'）
- 誰の・どの行動か: salt_scraper の昼の行動。
- 評価順序: venueFor(clinic) と nearestPatient（deedSee 内で saltLevel>=25 の人）があれば診療所へ向かい、isAt なら markWork(270-276)。診療所がなく患者がいればその人のもとへ、isAt なら markWork(277-281)。どちらも無ければ market と同じ分岐（W-85〜W-87）へ続く(283 以降。market の条件に clinic が含まれる 267)。
- 位置: models/HumanBehavior.ts:behaveHuman:267-282, nearestPatient:508
- 印（全体）: A。読みごと: 他者の saltLevel=A（範囲のみ）、venueFor=A。

#### W-85 採掘に出るか（market・clinic 共通の掘る門、digAllowance）
- 誰の・どの行動か: miner、merchant、broker、および患者のいない salt_scraper が、干潟で潮珀を掘るか。
- 本人の入力: tideLevel（感じ取った）、w[2]、spatial、workWaitUntil、larder.rawShiohaku、spatial.amber、rawOutlets、demandNotes、skills.miner.ret.miss。
- 評価順序: tideLimit=w[2]>0.45 ? 0.72 : 0.55(283)。digRoom=digAllowance−(rawShiohaku+amber)(286)。digAllowance: job==='minter' なら 6、そうでなければ 4×(1−miss)+12×(freshOutlets+partner 付きの miner の需要記憶の数)(552-557)。canDig=tideLevel<tideLimit かつ !restsFromDigging かつ !trapped かつ !waitingForSupply(288)。canDig かつ digRoom>1e-6 → startRound('miner','dig','rawShiohaku') して掘りへ(290-291)。canDig で digRoom<=1e-6 は見送り(289)。
- 閾値: DIG_OWN_USE=6、DIG_TRIAL_UNITS=4、DIG_PER_OUTLET=12（HumanBehavior.ts:544-546）、0.45/0.72/0.55（:283）。
- 位置: models/HumanBehavior.ts:behaveHuman:283-291, digAllowance:552
- 印（全体）: C。読みごと: 本人の潮の感じ・w・手元・記憶・実績=C、DIG_* の定数=B（固定）。根拠: 世界の鉱脈数は見ない（コメント 287）。

#### W-86 どの鉱脈へ行くか（噂・視界・探し歩き）
- 誰の・どの行動か: 掘る人間が、掘る場所を決める。
- 本人の入力: 噂（recalledVeinTarget）、veinsInSight、shunsSpot、tick、id、homeX。
- 評価順序: 鉱脈の噂があり node が無ければ噂の場所へ向かう（欠けた噂ならずれる。checkMisledByRumor）(293-296)。node = 噂の node（避ける場所でなければ）、なければ veinsInSight から避ける場所を除いた最初(300-301)。node が無ければ prospectSpot へ向かう(302-307)。prospectSpot: day=floor(tick/12)、step=((day+id)%5)−2、{x: clamp(homeX+step×3×deedSee×1.5, 0.15, 0.85), y: 0.735}(522-527)。
- 閾値: 12、5、1.5、0.15/0.85、0.735（HumanBehavior.ts:523-526 直書き）。
- 位置: models/HumanBehavior.ts:behaveHuman:293-307, prospectSpot:522
- 印（全体）: B。読みごと: 噂の記憶（recalledVeinTarget は InformationPropagation で担当外。追えない）、veinsInSight=C（W-76）、探し歩きの地点=B（世界の日 floor(tick/12) と id による固定の回転。コード上も「残した経路」と記される 305）、shunsSpot は追えない。

#### W-87 掘る量（採掘の一歩）
- 誰の・どの行動か: 鉱脈に着いた人間が 1 ティックに掘る量。
- 本人の入力: energy、workCapacity、hasTool、skills.miner.level、荷の重さ、node.value、digRoom。
- 評価順序: node との距離<0.04 で掘る(309)。pace=1×(0.55+0.6·clamp(energy/100,0,1))×workCapacity×(tool?1.15:1)×(1+skill)(313)。take=fitLoad(amber, min(pace, node.value, digRoom))(314)。take>0: markWork、practise('miner')、addMade、amber += take、node.value −= take（<1 なら鉱脈を消す）、w[2] += 0.025×take/max(take,pace)、noise と gainTransgression が加算(315-335)。take<=0（背負いきれない）→ 住まいへ持ち帰る(336-340)。
- 閾値: DIG_PER_TICK=1（HumanBehavior.ts:542）、w[2] の +0.025、noise +10×take/value（直書き）。
- 位置: models/HumanBehavior.ts:behaveHuman:309-341
- 印（全体）: C。読みごと: 体・道具・技能・荷=C、node.value（鉱脈の残り）=物理の制約（未分類。判断でない）、w・noise への固定の加算=B。

#### W-88 商い（market 分岐の掘らない時、塩貨取引・持ち帰り）
- 誰の・どの行動か: miner・merchant・broker（および患者のいない salt_scraper）の掘らない昼の行動。
- 評価順序: 掘った潮珀を持ち workRound.kind==='rawShiohaku' なら住まいへ持ち帰る(345-348)。workRound があれば finishProduction(349)。noise += 0.12(351)。market=venueFor('market')（W-18）、なければ gatherPlace（W-83）を目標とする(353-355)。isAt なら lifestyleShared('commerce')、markWork、(tick+id)%3===0 なら offerHeldRaw(356-361)。
- 事実: merchant と broker の「働いた」は market/集まり場に居ること（markWork）だけで成立する。merchant の食料は W-36・W-40（周期 24 tick の merchantExchange）。broker の産出は src 内に見当たらない（job==='broker' を参照する職の産出処理がない。W-20 とあわせて参照）。offerHeldRaw（Trade.ts:645）の内容は担当外で追えない。
- 閾値: (tick+id)%3（HumanBehavior.ts:361）、AT_VENUE_M=60（Venues.ts:45）。
- 位置: models/HumanBehavior.ts:behaveHuman:344-363
- 印（全体）: A。読みごと: venueFor=A、gatherPlace=A、本人の手元・位置=C、(tick+id)%3=B。

#### W-89 作る場所（benchFor）
- 誰の・どの行動か: workshop 職の働く場所。
- 本人の入力: 記憶にある施設（remembersVenue）、homeX/homeY。
- 評価順序: 世界の施設一覧のうち kind==='workshop' で、本人が覚えている（remembersVenue。engine/space/Sight.ts）ものについて、住まいからの距離 d<=VISIT_M(1500m) のうち最も近い（同距離は id が小さい方）を選ぶ(35-45)。なければ住まい。
- 位置: engine/WorkBench.ts:benchFor:29
- 印（全体）: C。根拠: 記憶にある施設だけから選ぶ（remembersVenue）。noteBench（56-75）は測定のみで、以前の式を venueFor で計算して比べるが判断に戻さない。

#### W-90 工房の昼の仕事（behavior==='workshop'）
- 誰の・どの行動か: food_preserver・minter・artisan・apothecary・weaponsmith・builder の昼の行動。
- 本人の入力: bench、位置、job、priceSeen.gloves、larder.wares、hasTool、craftProgress。
- 評価順序: bench=benchFor(369)。isAt(bench) なら markWork(373)。artisan かつ atBench かつ !waitingForSupply のとき demandPace=clamp(priceSeen.gloves/FIRST_PRICES.gloves, 0.25, 1.5)×clamp(1.5−0.1×wares, 0.2, 1) を掛けて craftProgress += 0.05×(tool?1.15:1)×demandPace(376-380)。craftProgress>=1 で −1 し、useOwn('materials',0.5)、wares++、producedLot、noteActivity('workshop')、noise +2、w[1] +0.02(382-393)。他の職（minter/apothecary/weaponsmith/builder/food_preserver）はここでは markWork するだけで、産出は IndustrySupplyChainEngine（W-41, W-43）。builder は task があれば W-77 が先に作用する。
- 閾値: CRAFT_PROGRESS_PER_TICK=0.05（data/worldConstants.ts:128）、AT_VENUE_M=60。
- 位置: models/HumanBehavior.ts:behaveHuman:366-395
- 印（全体）: C。根拠: 本人の位置・価格の覚え・手元。w[1]・noise への加算は B（固定量）。

#### W-91 野の仕事（behavior==='field'）
- 誰の・どの行動か: fisher_hunter・aquaculturist・farmer・herder・forester の昼の行動。
- 本人の入力: job、homeX、workSpot、位置。
- 評価順序: spot=fieldSpot(…)（W-33）(405)。食料職（food_preserver 以外）なら startRound(food_work)(407)。isAt(spot)（60m）または距離<80m なら markWork(408)。spot を返す(409)。越境の蓄積 gainTransgression(boundaryTouch×FIELD_TRANSGRESSION=0.12)(402)。
- 閾値: 80m（HumanBehavior.ts:408）、FIELD_TRANSGRESSION=0.12（data/worldConstants.ts:121）。
- 位置: models/HumanBehavior.ts:behaveHuman:397-410
- 印（全体）: B。読みごと: 位置・workSpot=C、workY（職の固定の y）=B（W-33）。

#### W-92 見回り（behavior==='patrol'、mercenary）
- 誰の・どの行動か: mercenary の昼の行動。
- 評価順序: patrolAim（engine/Patrol.ts）で目標を得て(415)、markWork を無条件に呼び(418)、gainTransgression と notePatrol を行い、目標を返す(419-421)。
- 事実: markWork が到着の確認なしに毎ティック呼ばれる（他の分岐は isAt の確認を伴う）。patrolAim の中身（覚えている受け持ち）は Patrol.ts で担当外。
- 位置: models/HumanBehavior.ts:behaveHuman:412-422
- 印（全体）: 追えない（Patrol.ts が担当外）。markWork の無条件呼び出しは B（到着に依らず保証された「働いた」）。

#### W-93 酒場・語り・番頭と日常の集まり場（behavior==='tavern' / 職なし / bell の霧が薄い時）
- 誰の・どの行動か: banker・innkeeper・storyteller と、職の分岐に該当しない人間の昼の行動。
- 評価順序: tavern のみ: served=sharedHere(gatherPlace)（集まり場で誰かを知覚して相手をしたか）なら w[1] += 0.004(426-428)。gainTransgression(TAVERN_TRANSGRESSION)(429)。c=gatherPlace(433)、spotC=その座標。tavern かつ isAt なら markWork(438)。目標は stayIfTooYoung(spotC)(439)。
- 位置: models/HumanBehavior.ts:behaveHuman:424-439
- 印（全体）: A。読みごと: gatherPlace=A（W-83）、sharedHere（SharedActivity。担当外で追えない）、本人の位置=C、w[1] の加算=B。

---

### 14. 集計表

注: 印は各エントリの「印（全体）」。混在は D>A>B>C の規則。


| 印 | 件数 | エントリ |
|---|---|---|
| A（知覚できない読み・世界集計・世界時計・他者内部値） | 39 | W-02, 08, 09, 10, 12, 13, 15, 16, 17, 18, 23, 24, 25, 41, 44, 45, 47, 49, 51, 52, 54, 55, 62, 63, 64, 65, 68, 69, 70, 71, 73, 74, 78, 80, 82, 83, 84, 88, 93 |
| B（固定・保証） | 15 | W-01, 03, 30, 33, 34, 36, 39, 42, 43, 46, 66, 67, 81, 86, 91 |
| C（本人の知覚・記憶・身体・履歴） | 32 | W-04, 05, 06, 07, 14, 19, 21, 22, 26, 27, 28, 29, 31, 32, 35, 37, 48, 50, 56, 57, 58, 59, 60, 61, 75, 76, 77, 79, 85, 87, 89, 90 |
| D（入力が未定義・書かれない・到達しない） | 2 | W-20, W-72 |
| 未分類 | 3 | W-11（呼び出しなし）, W-38（区画の物理状態）, W-53（ハッシュ抽選） |
| 追えない | 2 | W-40（MerchantExchange.ts が担当外）, W-92（Patrol.ts が担当外） |
| 合計 | 93 | |

合計: 39+15+32+2+3+2=93。

#### 補足（印の付け方による揺れ）
- A の 39 件のうち、「上流の A を継承しただけ」のもの（W-02, 08, 09, 10, 82 の一部）は、本人の読み自体は C。他者読みの本体は W-12, 13, 15, 16, 17, 18, 23, 24, 25, 41, 54, 55, 65, 68, 84 など。
- 世界時計（id を足さない tick%N）で全員が同じ ticks に動くもの: W-44（tick%10===5）、W-62（tick%20===13）、W-69（tick%10===3）、W-70（tick%20===3）、W-73（tick%10===0）。id でずらした固定周期（B 扱い）: W-01、W-30、W-44 の 4 見直しに 1 回、W-67、W-88 の (tick+id)%3。
- 世界の施設一覧・領域一覧を記憶・知覚の確認なしに読む: venueFor（W-18）、gatherPlace（W-83）。WorkBench.benchFor（W-89）だけは remembersVenue を通す。

---

# 第4節 取引・手渡しと応答

## 監査: 取引・手渡し・欲求・施設・依頼・運搬・相続（trade）

対象: リポジトリ（main, HEAD 35dcc9c）。読み取りのみ。提案なし。事実と印のみ。
種族: highlander(山の民)・abyssal(海の民)・human(人間)。社会の担い手判定は `isSocialBeing(a)` = `species==='human' || genesis==='climbed'`（models/SpeciesSociety.ts:21）。
エンジン順（SimulationEngine.ts）: 食事 processFoodConsumptionAndRegime:195 → processUnsold:197 → processEstates:200 → processParentHandOff:207 → processChildVoices:209 → processDesires:220 → processCarrying:236 → processVenues:237 → processUpbringing:240 → processLedgers:241。

### 印の凡例と、この監査での読み分け
- A/B/C/D は依頼どおり。総合は D>A>B>C。
- 「在場判定」= `Venues.isAt`（Venues.ts:125）。相手の実座標との距離が AT_VENUE_M=60m 以内か（Venues.ts:45）。知覚判定（perceivesPerson）を通さない。手渡し・相続・遺物・家族の食事で使われる。判断の分類が割れるので、この監査では「未分類（在場判定）」と呼ぶ。
- 「接触前の他者の在庫・言い値の読み」: 近くの全員の larder・priceSeen・familyNeed を、知覚判定なしで読む → A。
- 「知覚済み相手の申し出（量・言い値）」: perceivesPerson を通した後に読む → 未分類（申し出として公開される量とみなせるかは設計判断）。
- 世界時計: `tick % N` を位相に使うものは、per-agent の `id` でずらしていても A（世界時計の合図）と記す。

### 横断で先に分かった事実（個別の項目に出てくる）
1. **親子の手渡しの参照量（以前の問題）**: 今は定義されている。塩貨の量 = `p.wealth − coinKeepOf(p)`（ChildVoiceHandOff.ts:231）。`coinKeepOf`（ParentHandOff.ts:58-63）の入力は FOOD_RESERVE_DAYS（MissionSystem.ts:99 = 3。Trade.ts:45 の同名定数 0.5 とは別物）、`personalDailyFoodNeed(p)`、`purchasedFoodShare(p)`、`p.familyNeed`、`p.priceSeen.food`、`p.mission.target`。全部フィールドは書かれている。ただし **`familyNeed` は人間の親・人間の子にだけ書かれる**（PopulationCarryingCapacity.ts:229-238, `isFedHuman`=species==='human'）。山の民・海の民（climbed で社会の担い手になった個体を含む）の親では常に 0 → D（H-03 参照）。また familyNeed は世界が全員の子を走査して親に足す集計値 → A。
2. **`handOffs` は書かれるだけで読む判断がない**（ParentHandOff.ts:80-81 の push のみ。`.handOffs` の参照は全コードでこの2行だけ）。
3. **Trade.TRADE_REACH_M = 2000m**（Trade.ts:43）。JobDemand.ts:149 のコメントは「Trade.TRADE_REACH_M と同じ 300m」だが、JobDemand の TELL_REACH_M は 300（JobDemand.ts:150）。値が食い違う。
4. **LocalEconomy は無効**: `syncLocalEconomies` が全領域の経済を手放し `hasLocalEconomies=false`（LocalEconomy.ts:196-201）。`inEconomyScope` は常に true、`economyOf` は常に state。判断はない（T-33）。
5. **取引測定を判断が読む箇所（印A）**: `state.commerce.routeOk`（Carrying.ts:619-624）、`state.commerce.ledger.pairs` の deals/obstructions（TradeLedger.ts:439-448 → `pactLearned` → 引き金の閾値 :352）、`state.societyStats.bazaarTrades`（Gatherings.ts:401 で仲介者の選択に使用）。
6. 取引が成る・施しが渡る際に、**売り手の同意がないもの**: receiveCharity（言語・知覚・交渉の門なし。Trade.ts:424-434）、buyFeast（Trade.ts:572-596）、MerchantExchange（言語門・領域締め出しを意図的に外している。MerchantExchange.ts:25-27）。

---
## T: 取引・市場・施設・依頼・運搬・相続

### Trade.ts

#### T-01 売り手の選び方 findSellers / reachableSeller / findSeller
- 誰が: 買う個体（人間・社会の担い手の山/海の民。食料・品・原料の買い手）。
- 本人の入力: 本人の座標・本人の見えたものの記憶（sellerFeel）。**相手側**: 全候補の座標・`spatial.trapped`・在庫（sellable）・言い値（askPrice）。
- 評価順: Trade.ts:165-183。reach(2000m, tradeReach:68) 内の nearbyAgents → `s===b`/非社会/skip/`s.spatial.trapped` を除外 → 座標の再確認（:170）→ `stock = sellable(s,kind)`（far なら sellableFar）が minQty 未満なら除外 → `ask = askPrice(s,kind,stock)` → `feel = ask×sellerFeel(b, s.id)` → feel 昇順・同値は id 昇順で上位 n 人。reachableSeller（:194-215）は 3人(SELLER_TRIES:66)まで当たり、最初に `negotiable` を通った者。
- 閾値: TRADE_REACH_M=2000 (Trade.ts:43)、SELLER_TRIES=3 (:66)、minQty は呼び元（食料 min(want,0.05)、品 1、原料 0.1）、SEEN_SELLER_EDGE=0.1 (space/SightChoices.ts:16)。
- 場所: Trade.ts:165-215。`sellerFeel` は space/SightChoices.ts:75。
- 印: **A**。根拠: 知覚判定（perceivesPerson）を通さず、近くの全員の larder（sellable）と priceSeen（askPrice）を読んで最安を選ぶ（:168-175）。sellerFeel は本人の記憶（remembers(b.spatial.seen)）→ C。個別: 候補の在庫・言い値 A、sellerFeel C、座標距離 未分類（知覚を通さない距離）。総合 A。

#### T-02 売りに出せる量 sellable / sellableFar
- 誰が: 売り手（全社会の担い手）。食料・品・原料。
- 入力: 本人の larder、本人の familyNeed・setAside。
- 順序: 食料 `max(0, foodHeld − 0.5×(dailyNeed + familyNeed) − setAside)`（Trade.ts:79-81）。品は `larder.wares/tools/weapons/mistWater`（:83-90）。原料は `usesRaw`（本人の職の履歴 OwnRawUse）なら 0、それ以外は `max(0, l[kind]−0.5)`（:93）。sellableFar は setAside を残さない（:141-143）。
- 値: FOOD_RESERVE_DAYS=0.5 (Trade.ts:45)、RAW_KEEP=0.5 (:98)。
- 印: larder・setAside・usesRaw は **C**（本人）。`familyNeed` は世界が子の側から計算して親へ書く（PopulationCarryingCapacity.ts:229-238）ので **A**、かつ人間の親にしか書かれない（山/海の民の売り手では常に 0 → **D**）。総合 **D**（familyNeed が非人間で未書き込み）/ A。

#### T-03 言い値 askPrice
- 本人の入力: 本人の priceSeen[kind]（本人の値段の覚え）、本人の在庫量、本人の生食割合。
- 式: 食料 `mem × clamp(1.2 − 0.2×stock/need, 0.7, 1.2) × (1 − 0.25×生割合)`（Trade.ts:146-153）。他 `mem × clamp(1.2 − 0.1×stock, 0.8, 1.2)`（:154）。
- 値: PERISH_DISCOUNT=0.25 (:62)。
- 印: **C**（式の係数は固定だが入力は本人の覚えと手持ち）。priceSeen の初期値は出生時に母（なければ父）の覚えのコピー（WorldAgent.ts:445 `createPriceMemory(parentA?.sex==='female'? parentA.priceSeen : parentB?.priceSeen)`）。出生時の親→子の覚えの複製 = B（独立の固定の経路）。

#### T-04 付け値 bidPrice と欲しさ urgency
- 入力: 本人の priceSeen、urgency（呼び元で異なる）。
- 式: `priceSeen × (0.8 + 1.2×clamp(urgency,0,1))`（Trade.ts:158）。
- 呼び元の urgency: 食事 `1 − satiety/APPETITE_SATIETY`（PopulationCarryingCapacity.ts:115）= C。一皿 0.5 固定（HumanBehavior.ts:111）= B。NativeMetabolism BUY_URGENCY=0.6 固定（NativeMetabolism.ts:94,145）= B。LearningCountermeasures 0.8/0.7 固定（:277,483,533）= B。見栄 DISPLAY_URGENCY=1 固定（DesireWealth.ts:38,92）= B。原料の買い付け 1 固定（Carrying.ts:280）= B。原料の売り込み `1 − b.larder[kind]/6`（Trade.ts:672）= **相手 b の在庫**を読む → A。商人 `1 − satiety/70`（MerchantExchange.ts:294）= C。
- 印: 式 C。呼び元により C / B / A（原料の売り込みの欲しさは相手の在庫）。

#### T-05 折り合い settlePrice
- 入力: 付け値（買い手の覚え×欲しさ）と言い値（売り手の覚え×在庫）。
- 順序: `bid≥ask` → ask（Trade.ts:222）。`bid ≥ 0.8×ask`（HAGGLE_SHARE:58）→ 中間値、売り手の覚えが 0.3 寄る（:223-228）。それ以外は不成立、買い手の覚えが言い値へ 0.15、売り手の覚えが付け値へ 0.1 寄る（:229-233）。
- 印: **C**（双方の提示額から決まる。0.8 は固定値だが結果は入力依存）。売り手の priceSeen を買い手側のコードが更新する（:226, :232）= 相手の覚えへの書き込み（接触の結果としての学習）。

#### T-06 交渉の入口 negotiable（言葉・領域）
- 順序: Trade.ts:244-258。`tradeUnderstood(b,s)`（Languages.ts:241-275）→ 失敗なら記録（1生活日に1度）→ `crossDealBlocked`（TradeLedger.ts:297）。
- tradeUnderstood: 未定着の子（言葉なし）は身ぶりで `hash01(b.id,s.id,tick) < TRADE_GESTURE=0.3`（Languages.ts:55,250）。同言語なら true。違えば `mutual = min(understanding(b,語s), understanding(s,語b))`、`mutual ≥ 0.8`（PRACTICAL_UNDERSTANDING, LanguageTypes.ts:27）または `hash < 0.3+0.7×mutual` で成立。それでも不成立なら 300m 内の両言語話者（`findMediator`）が取り持つ（Languages.ts:268-273）。
- 印: 相手の言葉の理解度 `understanding(s, …)` を読む（他者の言語習熟 = 他者の内部）→ **A**。仲介者探索は世界が全員から両言語の話者を探す → A。決定的ハッシュは疑似乱数 B。総合 **A**。findMediator 内部は追えていない（Languages.ts 範囲外）。

#### T-07 食料を買う buyFood（空腹時の購入と施し）
- 誰が: 食事で足りない社会の担い手の大人（purchasedFoodShare>0）、一皿の人間、山/海の民（自然食が手元にない時）。
- 順序: Trade.ts:388-421。T-01 で売り手 → 言い値 → settlePrice → `qty = min(want, stock)` → `coin = spend(min(wealth, qty×price))` → 払えない分 `(qty−paidQty)` の **CHARITY_SHARE=0.5**（Trade.ts:54）を売り手の在庫から施しとして取る（:412）。
- 印: 売り手の在庫・言い値 **A**（T-01）。施し 0.5 は固定割合 **B**（売り手の同意なし）。総合 **A**。

#### T-08 施しだけを受ける receiveCharity（子ども・買わない人）
- 誰が: 食べ物が足りない子（purchasedFoodShare=0）。呼び元 PopulationCarryingCapacity.ts:357。
- 順序: Trade.ts:424-434。`findSeller(b,'food',0.05)`（T-01）→ `gift = min(want, found.stock) × share`、share = CHILD_CHARITY_SHARE=1（Trade.ts:56, 呼び元 :357）。
- 事実: `negotiable`（言語・領域締め出し）を通らない。売り手の同意・知覚はない。2km 内に食料を 0.05 以上余らせた人が1人でもいれば、結果は確定（want まで渡る）。
- 印: **A**（候補選定 T-01）+ **B**（確定的な全額・同意なし）。総合 A。

#### T-09 品物を買う buyGood
- 順序: Trade.ts:440-462。T-01(minQty=1) → settlePrice → `b.wealth < price` なら −1 → 代金は売り手へ直接。
- 呼び元: 課題 MissionSystem.ts:207,213、見栄 DesireWealth.ts:92（urgency=1）、LearningCountermeasures.ts:277,533。
- 印: **A**（T-01）。

#### T-10 食料の持ち帰り買い buyToLarder
- 順序: Trade.ts:349-382。最大 4 人、`found = reachableSeller(…, far)`、`qty = min(want−got, stock, wealth/ask)`、`qty ≤ 0.01` で「払えない」。far=true（買い出し先）は売り置きも売り手の stock に含む（sellableFar）。
- 印: **A**（T-01、far では売り手の setAside も含む）。lastBuyFail は本人の直前の結果を読む（観測用、C）。

#### T-11 原料の買い付け buyRawNear
- 順序: Trade.ts:474-520。findSellers(minQty 0.1, reach 引数=120m) → `negotiable` → settlePrice → `qty = min(want−got, o.stock, wealth/price)`。
- 印: **A**（T-01）。

#### T-12 売れ残り・売り切れの言い値の覚え processUnsold
- 誰が: 全個体（本人の1生活日の区切りで）。
- 入力: 本人の `isOwnDayBoundary`（本人の年齢。OwnDay）、`lastSoldTick`、`sellable(a,k)`。
- 順序: Trade.ts:526-548。`soldToday = tick−lastSoldTick < 40`、`left = sellable ≥ (食料0.25 / 他1)`。`!soldToday && left` → priceSeen×0.95（UNSOLD_DROP:50）。`soldToday && !left` → ×1.03（SOLD_OUT_RISE:52）。
- 印: **C**。ただし食料の `left` は sellable（familyNeed を含む）経由で **A**（非人間では D）。総合 A（食料。非人間の D は T-02 に集約）/ C（他の品）。

#### T-13 取引後の覚えの書き込み noteDeal（食料の入手先・遠方の需要）
- 順序: Trade.ts:282-320。成立後 `sellable(s,'food') ≥ 0.5×dailyNeed(s)` なら買い手の `foodSource` = 売り手の位置（運び売り中なら売り手の住まい）（:314-317）。`|b.home − s.home| > 0.6×reach` なら **売り手の `demandAt` に買い手の住まい座標**を書く（:318）。
- 印: **A**。根拠: 売り手の取引後の在庫（相手の内部）を読んで買い手が出どころを覚える、買い手の住まい座標を通信なしに売り手の記憶へ書く。

#### T-14 売り置き noteHarvest・demandFresh
- 入力: 本人の `demandAt`（本人の覚え。ただし書き込みは T-13・Carrying tellProducers が他者から行う）、`carrySuccess`。
- 順序: Trade.ts:124-138。`demandFresh`: 覚えが 3日（DEMAND_MEMORY:116）、運んで売れた実績があれば 10日（PROVEN_ROUTE_MEMORY:117）。新しければ `add = min(0.3×delivered, 3×need − setAside)`。古ければ setAside=0。
- 印: **C**（書き込み元の他者のコードは T-13/T-85）。

#### T-15 食料と品の交換 barterForFood / accepts / barterRate
- 誰が: 塩貨で食料を買えない大人（PopulationCarryingCapacity.ts:306: `got<want && wealth < priceSeen.food×(want−got)`）。
- 順序: Trade.ts:715-743。goods = 本人の原料(sellable≥0.1)・道具(≥1)・手袋(≥1) → 売り手 findSellers(食料,0.05,3人) → 各品で `accepts(b,o,kind)` かつ `negotiable` → `rate = barterRate`（双方の priceSeen の食料比の平均 :602-605）→ 数量 `min(have, (want−got)/rate, sellable(o,食料)/rate)` → 品は 1 個単位、原料は 0.1 単位。
- accepts（Trade.ts:632-638）: 原料は `seenUsesRaw(b,o,…)`（知覚した相手の職の履歴 = 知覚済み）**または `freshOutlets(o,kind)>0`（相手 o の rawOutlets の覚え、WorkRounds.ts:288）**、道具 `!o.hasTool && o.larder.tools<1`、手袋 `!o.hasGloves && o.larder.wares<1`。
- 印: 売り手選び A（T-01）。accepts は **相手の持ち物・相手の覚えを知覚判定なしで読む = A**（原料の seenUsesRaw 部分だけは知覚済み = C）。barterRate は相手の priceSeen を読む A。総合 **A**。

#### T-16 原料の売り込み offerHeldRaw
- 誰が: 原料を持つ売り手。呼び出し: HumanBehavior.ts:361 で、本人がいる市/集まり場で `(tick + id) % 3 === 0`（世界時計の位相。A）。
- 順序: Trade.ts:645-709。`stock = sellable(s,kind) ≥ 0.5`。買い手候補 = 2km 内で `seenUsesRaw(s,o,…)`（知覚済み相手の職の履歴）→ 近い順に 3 人。`want = max(0, 6 − b.larder[kind])`（RAW_BUY_UPTO=6:599）→ **相手の在庫**。`negotiable`。`b.wealth > 0.05` なら塩貨で settlePrice → 成立。成らなければ、相手が食料を余らせ（`sellable(b,食料) > 0.05`）かつ売り手が足りない（`foodHeld(s) < 2×(need+familyNeed)`）時、物々交換。
- 印: 相手選び C（知覚済み）。相手の在庫・財布 A。位相 A。総合 **A**。

#### T-17 宴の食料の一括購入 buyFeast
- 順序: Trade.ts:572-596。(x,y) の 2km 内の社会の担い手のうち `sellable(food)>0.05` を id 昇順で、言い値で買い尽くす（売り手の同意なし）。
- 印: **A**（相手の在庫）+ **B**（id 順・強制購入）。総合 A。呼び元 Gatherings.ts:370。

#### T-18 品物の破壊 destroyHeld
- 順序: Trade.ts:556-566。id 順に n 個まで手元から取り去る。呼び元は本監査の範囲外。
- 印: 未分類（世界の出来事。個体の判断なし。id 順 B）。呼び元は追えない。

#### T-19 値段の覚えを仕事の見込みに使う ownPriceSignal
- 入力: 本人の priceSeen / FIRST_PRICES（Trade.ts:551-553）。`clamp(√(ratio), 0.5, 2)`。印 **C**。

### TradeLedger.ts / TradeTrace.ts

#### T-20 取引記録 recordTrade / entryOf / fadeEntry
- 本人の覚え（ledger）の更新: 相手ごと（領域または個人 key）に ok/lost/obstructed/commFail/loss/recentObs/stress（TradeLedger.ts:154-223）。LEDGER_CAP=8、あふれは最古を捨てる（:51,125-130）。薄れは覚え自身の経過日数（:93-110）。
- 印: **C**（本人の覚え）。ただし wire: `log`（世界の記録、上限 400:52）は書くだけ。

#### T-21 受け付けない・締め出し hostility / obstructs / crossDealBlocked
- 誰が: 違う領域の住人どうしの売り買いで、地元側（住まいに近い側）。
- 順序: TradeLedger.ts:297-307。`dB, dS` = 各自の現在位置と住まいの距離（相手の住まい座標を読む）→ 近い側が host → `obstructs`（:286-291）: `p = min(0.5, 1.5×hostility)`、協定があれば ×0.1、`hash01(host.id×31+outsider.id, tick, salt) < p` → 守護者 `guardedBy` なら免除 → 妨害を記録。
- hostility（:275-283）= `max(0, −asymmetricInfluence(host.w, outsider.w)) + max(0, −relationTo(host, outsider.id))` + 領域間の関係 `polityRelation` の負の値・戦争 0.5 + `host.grudgeUntil>tick` で 0.15。
- 値: OBSTRUCT_GAIN=1.5, OBSTRUCT_MAX=0.5, GRUDGE_HOSTILITY=0.15, PACT_DAMPING=0.1（:54-58）。
- 印: **A**。根拠: 相手（outsider）の本物の W（`outsider.w`）、領域間の関係 `state.relations` の値（世界の集計）、協定 `state.commerce.ledger.pacts`、相手の住まい座標。relationTo（本人の覚え）は C。疑似乱数ハッシュ B。

#### T-22 運び売りの先での締め出し carryExcluded
- 順序: TradeLedger.ts:310-319。着いた先で、売り手でよその領域のいちばん近い人を host にして `obstructs(salt=2)`。候補 `locals` は Carrying.ts:491（2km 内・社会の担い手・`sellable(o,'food') ≥ 0.25` = 相手の在庫）。
- 印: **A**（T-21 + 相手の在庫）。

#### T-23 通行妨害 noteIncidentObstruction
- 順序: TradeLedger.ts:322-336。違う領域の抗争等で、協定があれば `hash01(...,3) < 0.8`（PACT_SETTLE:77）で収束。そうでなければ、被害側の覚え `e.ok>0` の時 'harass' の妨害を記録。
- 印: **A**（協定の世界リスト、相手の領域 id）+ B（疑似乱数）。

#### T-24 交渉の引き金（個人）processLedgers 前半
- 誰が: 領域に住み塩貨 ≥1 の社会の担い手。
- 順序: TradeLedger.ts:339-383。`state.tick % 40 !== 17` で return（世界時計 A）→ 本人の ledger の各 e: `e.ok≥3, obstructed≥2, recentObs ≥ 0.5×trig, stress ≥ 0.4×trig, loss ≥ 1`（:60-68,357-364）、`trig = pactLearned ? 0.6 : 1` → 協定がなく（`pactBetween`）、領域の組のクールダウン 400 tick（`L.lastNegotiation`:373, NEGOTIATION_COOLDOWN:69）を過ぎていれば `negotiate`。
- 印: 本人の覚えの閾値 **C**。時計の位相 **A**（tick%40==17）。協定の世界リスト・組ごとのクールダウン **A**（世界の記録）。`pactLearned` は世界の協定前後の妨害率の比較（T-29）で立つ → **印A（state.commerce.ledger.pairs の集計値）**。総合 **A**。

#### T-25 交渉の引き金（領域）
- 順序: TradeLedger.ts:385-432。領域ごとに全住人の覚え（ok/obstructed/recentObs/loss）を合計 → `ok≥8, obs≥3, recent≥0.5, stress:true（定数）, loss≥1`（:66-68,408）→ 交渉者 = 長（`government.leaderId`、塩貨≥1）、なければ最も販売ストレスの高い住人（`g.top`）。
- 印: **A**（全住人の内部の覚えの合計・他者を代理に立てる）。`stress:true` は条件が常に真の定数 **B**。noteLeak が自ら「領域の合計は A-経済17」と記す（:411）。

#### T-26 交渉相手 counterpartIn
- 順序: TradeLedger.ts:453-470。相手領域の長（`energy>0`）、なければ相手領域の住人のうち、こちらの領域との成立数 `ok` が最大の者。
- 印: **A**（相手領域の全住人の覚えを読む）。

#### T-27 交渉 negotiate（協定の締結）
- 順序: TradeLedger.ts:472-564。交渉者が相手に塩貨1を払う（NEGOTIATION_COST=1:68。成否にかかわらず移る :480-481）→ 戦争中は拒否 → 言語 `mutual = min(understanding(a,langOf(c)), understanding(c,langOf(a)))`、<0.5 なら仲介者 `findMediator(a,c,2000)`、なければ拒否 → `benefit = 0.5×min(1,theirObs/2)+0.5×min(1,theirOk/10)`（相手領域の全住人の覚え）、`distrust = 0.15×theirViol` → `wRel = 0.5×(asymmetricInfluence(c.w,a.w) + relationTo(c,a.id))`、`score = benefit − distrust + 0.3×wRel + 0.3×rel.value` → `benefit<0.15` 拒否、`score<0.25`（ACCEPT_SCORE:71）拒否 → 協定成立。
- 印: **A**。根拠: 相手側の判断を世界が相手の内部（c.w、c の領域の全住人の覚え、領域間の関係値）から計算する。相手は交渉に応じるか自分で決めない。

#### T-28 台帳の継承 inheritLedger
- 順序: TradeLedger.ts:567-584。死者の覚えを、`understanding(h, langOf(dead))/heirs.length` の割合で各相続人へ足す。
- 印: **B**（自動の規則。呼び元 Inheritance.ts:111。人間のみ）。

#### T-29 協定の持ち直し・評価
- 順序: TradeLedger.ts:433-449。生きている協定の strength に毎 `tick%40==17`（:340）+0.03。10日後（PACT_EVAL:72）に `postRate < preRate` なら `learned=true`、交渉者の `pactLearned=true`（:442-447）。
- 印: **A**（世界時計 + 組ごとの世界集計 `L.pairs`）。これが T-24 の `trig` を変える。

#### T-30 TradeTrace
- traceDeal / traceTrigger（TradeTrace.ts:19,40）は測定のみ。`b.tradedWith`（本人の取引相手の集合）に書くが、`tradedWith` を判断が読む箇所はこのファイル群に無い。判断なし（件数に含めない）。

### FoodMarket.ts

#### T-31 食料を自分で買う人か purchasedFoodShare
- 入力: 本人の年齢/寿命。
- 順序: FoodMarket.ts:23-27。非社会なら 0 → `age/maxAge < FERTILE_START_RATIO(0.2, data/worldConstants.ts:91)` なら 0 → それ以外 1。
- 印: **C**（本人の年齢）。名は share だが 0/1 の二値。

#### T-32 貯蓄の釣り合い settleSavingsDay
- 入力: 本人の wealth・dayWealthStart・daySpend・dayExemptLoss。
- 順序: FoodMarket.ts:33-45。`flow = earned + spent ≥ 0.2`（MIN_DAILY_FLOW:20）なら `w[3] += 0.02×(earned−spent)/flow`（SAVINGS_W4_PER_DAY:18）。
- 印: **C**。

### LocalEconomy.ts

#### T-33 領域の経済
- LocalEconomy.ts:196-201: 全領域の経済を手放し `hasLocalEconomies=false`。`inEconomyScope` は `scope===null → true`。DesireWealth.ts:117 の `!inEconomyScope(o)` は常に偽。判断なし。
- 印: **B**（固定: 常に全員が同じ世界の倉庫・市場の範囲）。

### MerchantExchange.ts

#### T-34 商人の交換 merchantExchange
- 誰が: job==='merchant' の働く人（IndustrySupplyChainEngine.ts:253-255。一巡りの仕上げの時）。相手は非人間のみ（MerchantExchange.ts:269 `o.species==='human'` を除外）。
- 順序: MerchantExchange.ts:256-317。閉じ込められていれば終了 → deedSee 内の非人間で **`perceivesPerson(a,o)` を通った者**（:271）→ `stock = sellable(o,'food') ≥ 0.05` → `ask = askPrice(o,'food',stock)` → 最安（同値は id 小）→ `bid = bidPrice(a,'food',1−satiety/70)` → settlePrice → `qty = min(carry, stock, wealth/price)`、carry = `MERCHANT_FOOD_PER_DAY(0.65)×人日`（IndustrySupplyChainEngine.ts:77,255）→ 成立。
- 事実: `negotiable`（言語・領域締め出し）を通らない（:25-27 のコメントで意図的）。相手の同意なし。
- 印: 相手の選び（知覚済み）C。相手の在庫・言い値は知覚後の申し出 = 未分類（知覚済み相手の申し出）。carry の量 0.65 は固定値 **B**。言語・同意の門なし B。総合 **B**（未分類を含む）。

### CaravanCompany.ts

#### T-35 隊商への同行 followCaravan
- 誰が: 隊商の率いる者・護衛。順序: CaravanCompany.ts:360-378。`d ≤ sightReach(a,'person',c.x,c.y)` の時だけ task の行き先を隊商の位置に更新。見えなければ前のまま（追尾しない）。
- 印: **C**（本人の知覚）。測定の noteCaravanFollow は判断へ戻さない。

#### T-36 護衛の居合わせ presentAtCaravan
- CaravanCompany.ts:340-342。同じ知覚判定（sightReach）。報酬の支払い（SocietySystem.finishCaravan）は本監査の範囲外で、noteEscortPay（:348）は測定のみ。印 **C**。

### Desires.ts

#### T-37 欲求の強さ・満たされていない分
- desireStrength: `clamp(dir × a.w[axis], 0, 1)`（Desires.ts:282）。unmetOf: `強さ×(1−充足) + max(0,−充足)×0.5`（:291-294）。
- 印: **C**（本人の W と充足）。

#### T-38 欲求の見直し processDesires / reviewDesires
- 誰が: 大人（`isSocialBeing && age/maxAge ≥ 0.2`、:271）。
- 順序: Desires.ts:338-375。`tick % 20 === id % 20`（DESIRE_REVIEW_TICKS:233。世界時計の位相 A）→ 充足 ×0.95（ADAPTATION:235）→ 借りの清算 settleLoans（T-49）→ 目的が期限（160 tick, GOAL_TICKS:239）を過ぎれば消す → 目的なしなら unmet 最大で `>0.12`（GOAL_THRESHOLD:237）の欲求を目的に → pursue。
- 印: 内容 **C**（本人の W・充足）。位相 **A**（世界時計）。総合 **A**。

#### T-39 目的の実行 pursue（complete / immerse / order / remain）
- Desires.ts:378-415。complete: 課題がなければ startMissionByDesire。immerse: 職があり習熟が +0.03（IMMERSE_MASTERY_GAIN:241）増えるか ≥0.98 で満たす。order/remain: `recordUrge += 0.25/0.35 × strength`（:248-249）。
- 印: **C**。

#### T-40 体験欲 journey
- Desires.ts:418-438。目的地は `homeX + (h−0.5)×0.3`、y は海側/山側へ `±(0.12 + 0.1h)`、`h = hash01(id,tick)`（疑似乱数）。着いた判定 60m（ARRIVE_M:247）。
- 印: **B**（疑似乱数の目的地）+ C（本人の住まいの y）。総合 B。

#### T-41 自立欲 forageForSelf
- Desires.ts:441-494。energy<25 で何もしない。非人間: `feedSelf`（NativeMetabolism）。人間: `reachableBands(a)`（本人の位置の帯域）内の rawFood だけから `harvestProduct(... FORAGE_EFFORT 0.4)`、`satiety += 50×got`。
- 事実: 生態系のパッチは帯域内の個々の x 位置を持たない（Desires.ts:454 コメント・IndustrySupplyChainEngine.ts:159「未接続」）。採る場所は本人の見えている地点ではなく、帯域の集計から。
- 印: 帯域は本人の位置 **C**。採れる量は帯域の集計（本人が知覚できない）→ **A**（世界の帯域の集計から取る）。総合 **A**（印A ではなく「帯域内の位置がない」という D 寄りの面もあり、コード自身が未接続と書く）。

#### T-42 解放欲 release（持ち物を手放す）
- Desires.ts:497-523。`wealth > 2`、deedSee 内で **`perceivesPerson` を通った** 社会の担い手のうち `o.wealth` 最小（同値は id 小）→ `poorest.wealth < a.wealth` なら `gift = 0.3×wealth`（RELEASE_SHARE:252）。そうでなければ住まいを `±0.06`（疑似乱数）移す。
- 印: 相手選びは知覚済み（C）だが、**相手の所持塩貨を読んで選ぶ = A**（コード自身が bumpInfoLearn に「相手の内側」と記録 :509）。割合 0.3 固定 B。総合 **A**。

#### T-43 蓄財の最初の目標 initialHoardTarget
- Desires.ts:297-299。`6 + dailyFoodNeed×4`。印 **C**（本人の食事量）+ 定数。

### DesireWealth.ts

#### T-44 蓄財・見せる・貸す・雇う pursueWealth
- DesireWealth.ts:54-71。`wealth ≥ hoardTarget` で目標 ×1.25（上限 400）+ 充足 +0.4（上限 0.6）→ 見せる。`wealth ≥ 0.5×target` で貸す、`≥ 0.6×target` で雇う。
- 印: **C**（本人の塩貨・目標）。

#### T-45 溜めている最中か isHoarding
- DesireWealth.ts:50-52。本人の目的が wealth かつ `wealth < hoardTarget`。RestMeal の控えに使われる。印 **C**。

#### T-46 見栄 display
- DesireWealth.ts:83-108。`audienceOf`: deedSee 内の社会の担い手（**知覚判定なし**、距離のみ :73-80）が 3 人以上（AUDIENCE_MIN:36）→ `buyGood('gloves', urgency=1)` が成れば代金を払い「身に着けて見せた」、買えなければ `wealth×0.1`（FEAST_SHARE:39）を見る者に均等に配る（見る者の同意なし）。
- 印: **A**（見る者を知覚判定なしで数え、その手持ちを増やす）+ **B**（urgency 固定 1、10% 固定）。総合 A。

#### T-47 貸す lend
- DesireWealth.ts:111-134。貸し数 <2（MAX_LOANS:45）。deedSee 内の者（知覚判定なし）で、`o.mission.route==='buy' && o.wealth < m.target`（**相手の課題と手持ち**）、`need = m.target − o.wealth ≤ 0.3×a.wealth`（LEND_SHARE:41）、`desireStrength(o,'autonomy') ≥ 0.2` なら拒否（**相手の本物の W**）。成立: 利率 `0.15 + 0.2×clamp(a.w[2],0,1)`、期限 200 tick。借り手の同意の判断はなく、貸し手の側のコードが借り手の W で拒否を決める。
- 印: **A**（相手の課題・目標額・W・手持ち）。

#### T-48 貸しの清算 settleLoans
- DesireWealth.ts:137-164。貸し手の見直し（T-38 の位相）で、`b.wealth ≥ due+1` なら借り手の手持ちから強制回収。期限（dueTick）を過ぎれば `min(due, 0.5×b.wealth)` を強制回収し、残りは貸し倒れ → 債務不履行を記録（recordObstruction 'default'）。
- 印: **A**（相手の手持ちを読んで強制的に引く）+ B（固定割合）。

#### T-49 雇う hire
- DesireWealth.ts:167-185。領域あり、前の依頼が開いていなければ、`gather` の依頼を出す。座標は `x = clamp(homeX+0.06)`、**`y = 0.54` 固定**、slots 2、期限 80。
- 印: **B**（固定座標 y=0.54・固定人数・固定期限）。

#### T-50 雇われた人の持ち帰り onHireDelivered
- DesireWealth.ts:188-195。`hireProfit -= reward`、雇い主の充足 +0.3。印 **B**。

### TertiaryService.ts / RestMeal.ts

#### T-51 一皿を欲しがるか wantsRestMeal / thriftyForMeal
- 入力: 本人の energy、本人の課題のための貯め（isSavingForMission）、isHoarding。
- 順序: RestMeal.ts:16-23。`energy<35`（REST_MEAL_ENERGY:11）かつ `!((貯めている) && energy≥20（THRIFT_FLOOR_ENERGY:13）)`。
- 印: **C**。HumanBehavior.ts:98-118 の一皿の行動も同じ。行き先 `venueFor`/`gatherPlace`（T-56/57）、`buyFood(…, 0.5)`（urgency 固定 B）、回復 `38×energyRecovery×got/0.25`（固定式）。

#### T-52 三次産業の受け手 receiversOf
- 誰が: 酒場・語り・傭兵の配り手の近く（deedSee）にいる働く人間。
- 順序: TertiaryService.ts:63-80。`isWorkingHuman(o)` → `perceivesPerson(state, o, a)`（受け手が配り手を知覚）→ `wants(job, o)`: 酒場 wantsRestMeal(o)、語り `o.noise>0`、傭兵 `o.rebellion>20`（REBEL_SEEN:40）。
- 印: **C**（受け手本人の知覚・体・心。配り手の走査の中で受け手の値を読むが、本人の値）。受け手は「行く」のではなく世界が効果を付与する（受け手の選択・移動なし）。

#### T-53 酒場の亭主 innkeeper
- TertiaryService.ts:111-131。受けた人を `energy` の低い順（受け手の体力を配り手側が読んで並べる、同値 id）→ `meals = min(保存食, perMacro(workCapacity×3))` → 1人ごと energy +12、noise −6、亭主の保存食 −0.25（meals<0.25 で打ち切り）。
- 事実: **対価の塩貨の移動はない**（無償）。
- 印: 並べ替え **A**（受け手の体力）。効果量 +12/−6/0.25 固定・無償 **B**。総合 **A**。

#### T-54 語り部 storyteller
- TertiaryService.ts:133-143。聞き手全員の `noise −= perMacro(workCapacity×1.5)`。印 **B**（固定効果、全員に確定）。

#### T-55 傭兵 mercenary
- TertiaryService.ts:144-160。受け手のうち nearbyAgents 順に 3 人まで（MERCENARY_PATROLS:38）、`rebellion −= perMacro(8)`。印 **B**。

#### T-56 三次産業の配る一巡り runTertiaryIndustry の門
- TertiaryService.ts:94-105。`workCapacity>0`、`workedTicks>0`（本人が働いた）。呼び出しは本人の一巡りの仕上げ（IndustrySupplyChainEngine.ts:136-137、世界時計の門 :142 の手前）。印 **C**。

### Venues.ts / VenueOwnTime.ts

#### T-57 集まり場 gatherPlace
- Venues.ts:60-100。本人の領域（`state.territories` の生きた領域）の中心 → なければ住まいから 2km 以内で最も近い生きた領域の中心 → なければ住まいの 1km 内の **他の社会の担い手の住まいの重心**。
- 印: **A**（領域の世界リストと、他者の住まい座標の重心を、本人の知識・知覚を通さず読む）。同ティック・同区画のキャッシュあり（:52-53）。

#### T-58 通う施設 venueFor / 施設の利用 venueAt
- venueFor（Venues.ts:103-116）: 本人の住まいから VISIT_M=1500m 内で、その種類の最も近い世界の施設。venueAt（:119-123）: (x,y) から 300m 内の施設。
- 印: **A**（世界の施設リストを、本人が知っているかを問わず読む）。使用箇所: HumanBehavior.ts:105（酒場）・:353（市）、Venues.notePrayer:200。

#### T-59 営みの記録と結晶化 noteActivity / crystallizeBy
- Venues.ts:130-194。区画（250m）ごとの n・sx・sy・users に積む。結晶化の条件: `cell.n ≥ CRYSTAL_N[kind]`（workshop 12, tavern 20, clinic 10, market 20, shrine 10, bellpost 10。:34）かつ `users ≥ 3`（CRYSTAL_USERS:35）かつ、営んだ本人 a が近く（SPACING_M=800m）の同種の施設を知らない（`remembersVenueSeen` または現在見える）。
- 印: n・users は **全員の営みの合算（世界の集計）= A**。「知っているか」は本人の記憶 C。総合 **A**。

#### T-60 区画・施設の薄れ fadeCellsOwn / fadeVenuesOwn
- VenueOwnTime.ts:295-325。区画: 作られてから丸1日ごとに ×0.85、n<0.5 で消える、営んだ人は最後の営みから 200 tick で外れる。施設: 最後の利用から 400 tick（FADE_TICKS, Venues.ts:43）で消える。
- 印: **B**（固定定数の世界の更新）。noteVenueOwn の `tick%40==23` 比較（:291）は測定の欄分けだけ。

#### T-61 在場判定 isAt（共通）
- Venues.ts:125。`hypot(a − p) ≤ 60m`。
- 印: 未分類（在場判定）。相手の実座標を使い、霧・遮蔽の知覚判定を通さない。

### QuestBoard.ts / QuestWitness.ts

#### T-62 報酬の決め方 rewardOffer / postPersonalQuest
- QuestBoard.ts:54-84。`clamp(wealth×0.15×(0.5+max(0,w[2])), 1, 8)`（REWARD_SHARE:35, MIN:36, MAX:37）。払えなければ出さない。預けた分は本人の手持ちから引き、`dayExemptLoss` に加える。
- 印: **C**。

#### T-63 討伐の依頼の発出 postFromWitnesses
- QuestBoard.ts:171-222。世界が `state.threats` を走査し、退いていない脅威（`th.retreating` 世界の状態）ごとに `threatWitness`（QuestWitness.ts:345-366: 脅威の近くの大人で `threatSense` が通った最も近い者）を選ぶ。その目撃者が同じ脅威の依頼を知っていれば見送り（`knowsQuest`）。長で `org.treasury ≥ 4`（REWARD_MAX/2:184）なら組織から `clamp(treasury×0.15,1,8)`、それ以外は本人の懐から。slots 3、期限 80（QUEST_TTL:33）。
- 印: 脅威の一覧・退き **A**。目撃の知覚 **C**。目撃者として「頼む」ことは世界がその人に割り当てる（個体が頼むかを選ばない）**B**。総合 **A**。

#### T-64 依頼を知っているか knowsQuest
- QuestWitness.ts:378-388。自分が出した/受けた → own。掲示板が `boardId` にあり、掲示板の位置から deedSee 内 → board。依頼主が deedSee 内かつ `perceivesPerson` → poster。
- 印: **C**（本人の位置・知覚）。掲示板は位置との距離だけで、知覚判定を通さない（未分類の面）。

#### T-65 依頼を引き受ける acceptByChoice
- 誰が: 手空き(`task===null`)・大人（`age/maxAge≥0.2 && workCapacity>0`。FERTILE_START_RATIO を使わず 0.2 を直書 :51）・`energy≥45`。
- 順序: QuestBoard.ts:263-311。依頼ごとに knowsQuest → 討伐・護衛は `fighter`（傭兵・武器あり・energy≥70）のみ → `appeal = reward/(reward + 0.2×wealth + 1)` → `fits = 0.3`（目的 purposeOf が依頼の種類と合うとき）→ `score = appeal + fits + 0.1×max(0,w[2])` が最良かつ `> 0.45`（ACCEPT_THRESHOLD:39）。
- purposeOf（CommunityPatterns.ts:89-108）: grievance・satiety・saltLevel・etherealness・noise・lastThreatHitTick・wealth<8・W の突出。
- 印: **C**。

#### T-66 依頼の期限・払い・分配 reviewRequests / payQuest / rewardTakers
- QuestBoard.ts:144-165, 93-139。期限切れで依頼主 +5、受け手 +4 の不満、預かり返却。払い: 預けた分または組織の金庫、掲示板があれば `paid×feeRate` を仲介屋へ、残りを受け手に均等割り。
- 印: **B**（世界の自動の規則）。

#### T-67 掲示板の開閉 reviewBoards
- QuestBoard.ts:225-260。仲介屋（job==='broker'）で `wealth < 0.15` なら畳む。領域に掲示板がなく `wealth ≥ 3`（BOARD_OPEN_COST:46）の仲介屋が自動で構える。手数料率 `0.05+0.15×max(0,w[2])`。
- 印: **B**（条件を満たせば確定。個体の選択なし）。入力は本人の手持ち・W（C）。総合 B。

#### T-68 討伐の見回り noteHuntSight / huntWitnesses
- QuestWitness.ts:394-412。`q.targetLastTick = tick`（脅威が世界にいる限り、知覚と無関係に毎ティック更新 = 世界の状態）。引き受け手のうち `perceivesThreat` が通った者の `sawTarget[id] = tick`。結末を知るのは、脅威が退いていてかつ知覚している者、または脅威が消えていて `sawTarget[id] === targetLastTick` の者。
- 印: 知覚 C。`targetLastTick` は世界の脅威の存否の記録 **A**。総合 **A**。

### Carrying.ts

#### T-69 運搬の見直し processCarrying
- Carrying.ts:99-109。旅中は stepTrip。それ以外は `(id + tick) % 5 === 0`（REVIEW_TICKS:54。世界時計の位相 A）、`task===null`・社会の担い手・大人（0.2 直書 :96）で、tryFetch → trySupply → tryCarry → tryMarket の順（最初に成立したもので終わる）。
- 印: 位相 **A**。

#### T-70 買い出し先の決め方 sourceFor
- Carrying.ts:151-176。①本人の `foodSource`（3日以内）②本人の見えた記憶 `seenSource`（市 > 荷を運ぶ人 > 集落）③**`state.agents` 全員を走査し、距離 150m（HEAR_M）内で、相手の `foodSource`（相手が自分で買えた 1日以内の新しい場所）を読む**（知覚・言語の判定なし。距離のみ）。
- 印: ①② **C**。③ **A**（他者の記憶を距離だけで読む）。家族は noteKinRead で測定されるが判断は同じ。総合 **A**。

#### T-71 買い出し tryFetch
- Carrying.ts:178-195。`purchasedFoodShare>0`、`tick − noSellerTick < 40`（本人の「売り手がいなかった」の記憶）、`tick ≥ fetchRestUntil`、`foodHeld < need`、`wealth ≥ 0.5×priceSeen.food`、出どころがあり 0.6×reach より遠い、`energy ≥ 45 + cost`（MIN_ENERGY:72）。
- 印: **C**。

#### T-72 原料の買い付け trySupply / supplyStay
- Carrying.ts:217-313。`supplyWant`（本人の望み）が 4日（SUPPLY_GIVE_UP:202）以内、覚えた供給者（10日, :211）の最寄り、なければ `deedSee×3` 内で `spatial.seen` に荷を運ぶ姿の記憶があり `perceivesPerson` が通った最寄りの人 → 着いて `buyRawNear`（120m, SUPPLY_BUY_M:206）。`(tick+id)%2` の位相で当たる（:277）。
- 印: 行き先 **C**。着いた先の売り手選び **A**（T-11）。位相 **A**（本人の id でずらした世界時計）。

#### T-73 運び売り・担い手 tryCarry / carrierTarget
- Carrying.ts:322-372。行き先: 本人の `demandAt`（新しければ）、なければ担い手の本人の ledger で ok が最大の他領域の集まり場（`state.territories` の座標を key から引く）。`unsold = tick − lastSoldTick ≥ 40`、`stocked = setAside ≥ 1.5×need`、担い手か。担い手で住まいと行き先が別々の領域なら `dispatchCaravan(…, 0.5, …)`（SocietySystem。**範囲外・追えない**）。そうでなければ `want = sellableFar × (lightUntil>tick ? 0.6 : 1) ≥ 1.5×need` を荷の重さで切って出発、`energy ≥ 45 + cost`。
- 印: 本人の覚え・在庫・体 **C**。sellableFar は familyNeed 経由 **A**（非人間の D は T-02 に集約）。行き先の座標を世界の領域リストから引く点は 未分類。総合 **A**。

#### T-74 集まり場へ tryMarket
- Carrying.ts:376-408。`gatherPlace`（A: T-57）→ 売り手: `sellable ≥ 0.75×need` かつ 半日売れていない。買い手: 売り手でなく、`noSellerTick` が 1日以内、`foodHeld<need`、`wealth ≥ 0.5×priceSeen`。**買い手は `sawSellerAt`（本人の記憶）または `state.agents.some(o => o.trip?.kind==='market' && o.trip.carried>0 && …)`（他者の旅の内部）でなければ行かない**（:393-396）。
- 印: **A**（gatherPlace、他者の trip を世界の全個体から読む）。

#### T-75 道中の振る舞い stepTrip
- Carrying.ts:457-599。到着判定 80m（ARRIVE_M:69）。留まる時間: 運び売り 16、買い出し 18、集まり場 12、買い付け 6 tick。買い出しは 3 tick おき `(tick+id)%3`（:510,561）に `buyToLarder`。運び売りの成功 = `sold ≥ 0.4×carried && wealth > coinStart`（CARRY_OK_SHARE:76）。着いた先の locals の締め出し carryExcluded（T-22）。失敗は ledger に 'competition'/'demand' で記録。
- 印: 判断の入力は本人の財布・在庫 **C**。買い手の当たりと締め出し **A**。位相 **A**。

#### T-76 担い手になる noteRouteSuccess / noteCarrySuccess
- Carrying.ts:616-640。本人の成功回数 `carrySuccess ≥ 3`（CARRIER_SUCCESSES:78）→ `carrier=true`。**または同じ道の世界の成功回数 `state.commerce.routeOk[key] ≥ 3`**（:619-624）で、その道で売れた本人が担い手になる。
- 印: 本人の履歴 **C**。道の世界の累計 **A（印A: state.commerce.routeOk）**。総合 **A**。

#### T-77 買えずに帰った人が作り手に知らせる tellProducers
- Carrying.ts:602-610。2km 内の `FOOD_JOBS` の作り手（`o.job` を読む）で、住まいが 0.6×reach より離れた者に、`o.demandAt = 買った人の住まい` を書く。
- 印: **A**（相手の職・住まいを知覚判定なしで読み、相手の記憶へ直接書く）。

### Inheritance.ts

#### T-78 相続人 heirsOf
- Inheritance.ts:82-92。生きている子（`motherId`/`fatherId` が死者の id、`energy>0`）→ いなければ伴侶 → いなければ同種で住まいが 60m 以内の者（COHABIT_M:43）。
- 印: **B**（固定の順序。生前の意思なし）。

#### T-79 死の時の分け方 inheritOnDeath
- Inheritance.ts:95-195。死者の位置から 60m 内（isAt）の相続人だけを「在場者」とし、塩貨・蓄え・潮珀を在場者に **均等割り**。全員不在なら次の段へ進まず、死者の住まいの遺物（Estate）。人間のみ台帳を継承（T-28）、衣は `passOnClothing`（Exposure、追えない）。
- 印: **B**（固定の規則）+ 在場判定（未分類）。総合 B。

#### T-80 遺物の発見 processEstates
- Inheritance.ts:201-271。5 tick ごと（`tick % 5`、ESTATE_SCAN_TICKS:47。世界時計 A）に、各遺物の 60m 内（isAt）の社会の担い手で `energy>0` のうち最も近い者が、塩貨と蓄え全部を取る（本人の選択・知覚判定なし）。
- 印: **B**（確定的）+ **A**（時計の位相）。総合 A。

### Gatherings.ts（市と祭り）

#### T-81 開催の見直し runGatherings
- Gatherings.ts:268-280。`tick % 20 === 11`（世界時計 A）。領域ごとに、開催中でなく、前の開催から 120 tick（REST_TICKS:264）経っていれば、祭り → 市の順に試す。
- 印: **A**（世界時計）。

#### T-82 市 tryBazaar
- Gatherings.ts:287-313。買い手 = 住人のうち `task===null` かつ（`mission.route==='buy'`（他者の課題）または `tick − noSellerTick < 40`（他者の記憶））が 3 人以上（BAZAAR_MIN_BUYERS:255）。開く人 = 商人・仲介屋・運ぶ担い手・余り（`sellable ≥ 2×DAILY_FOOD_PER_CAPITA`）の者で `task===null` かつ `wealth ≥ 1`、**他者の `w[2]` 最大**。塩貨 1 を開く人から強制的に引く。comers（買い手・商人・担い手・余りの者・`w[2]>0.3`）の `a.task` に**強制的に市の務めを割り当てる**。
- 印: **A**（住人全員の課題・記憶・在庫・W を世界が読む）+ **B**（務めの強制割り当て）。

#### T-83 祭り tryFestival
- Gatherings.ts:315-347。共同体: 領域内の構成員 3 人以上で **不満の平均 ≥ 12**（FESTIVAL_GRIEVANCE:260）、`Σmin(1, 0.1×wealth) ≥ 1` → 全員から強制的に `min(1, 0.1×wealth)` を徴収、主催 = `w[2]` 最大、comers に `drawnBy(a.w, organizer.w)`（本物の W の比較）。組織: `treasury ≥ 8`（FESTIVAL_TREASURY:261）の長が `treasury×0.3` を使う。宴の食料は buyFeast（T-17）。
- 印: **A**（他者の不満・W・手持ち）+ **B**（強制徴収・割り当て）。

#### T-84 開催中の効果 tickGathering
- Gatherings.ts:377-404。`(tick − start) % 4 === 2`（世界時計の位相）。場にいる人（`t.radius×0.6 + 40m`）が `k = min(1, present/10)` で noise −2k、不満 −1.5k。商人・仲介屋がいれば、買う課題を持つ者は `target ×= 0.85`（BAZAAR_DISCOUNT:256、1 回だけ）+ 手数料 0.3（BAZAAR_FEE:257）を、`merchants[(a.id + state.societyStats.bazaarTrades) % n]` の者に払う。
- 印: 効果量 B。人数 `present.length` は他者の座標の集計 **A**。仲介者の選択に **世界の累計 `societyStats.bazaarTrades`（印A）** を使う。総合 **A**。

### Upbringing.ts / SharedActivity.ts

#### T-85 母語の定着 settleTongueAtAdultLine
- Upbringing.ts:123-138。人間のみ、未定着、`age/maxAge ≥ 0.2`、本人の習熟が最も高い言葉（`highestSkillLang`）で定着。習熟がすべて 0 なら定着しない。
- 印: **C**。

#### T-86 育ちの記録 processUpbringing の w4
- Upbringing.ts:141-169。w4 の蓄積の記録・形成の決まりの記録のみ（コメントどおり「判断・行動はこの記録を読まない」）。判断なし（件数に含めない）。noteW4Input・noteLangInput も測定。

#### T-87 活動を共にしたか sharedHere / lifestyleShared / conflictShared
- SharedActivity.ts:191-221。本人がその場所に在場し（isAt）、同じ場所にいる誰かを `perceivesPerson` している時だけ、その日の W・濁りの変化（applyLifestyleDay）が掛かる。
- 印: **C**（本人の位置と知覚。在場判定 未分類を含む）。

---
## H: 親子の手渡し・声への応え

#### H-01 親の見直しの位相 processParentHandOff
- 誰が: 社会の担い手の親（子がいる者）。
- 順序: ParentHandOff.ts:142-163。`tick % CARE_INTERVAL(40, Exposure.ts:194) === p.id % 40` かつ `isSocialBeing(p)`。子の一覧は、世界が全個体の `motherId`/`fatherId` から作る索引（:147-157）。子がいなければ何もしない。
- 印: 位相 **A**（世界時計）。親子関係の索引（id）は本人の知っている家族としては **C**（構造上の関係）。総合 **A**。

#### H-02 手袋の手渡し parentHandOff
- 誰が: 親 p（人間・climbed の山/海の民）。品目は手袋のみ（塩貨は渡さない。ParentHandOff.ts:18）。
- 本人の入力: 親の知覚（perceivesPerson）、親の手元（`p.larder.wares`）。**子の側**: `c.hasGloves`、`c.larder.wares`、子の座標。
- 順序: ParentHandOff.ts:85-139。親が社会の担い手 → 子ごと（state.agents 順）に: ①親子関係の再確認 ②子が社会の担い手 ③ `perceivesPerson(p,c)` ④ `glovesShortOf(c)`＝`!c.hasGloves && c.larder.wares < 1`（:66）⑤ `isAt(c,p)`（60m）⑥ `p.larder.wares ≥ 1` → `p.larder.wares −= 1`、`dispose(…'given')`、`c.hasGloves = true`、記録 `recordHandOff`。
- 閾値: 量は 1 固定。AT_VENUE_M=60 (Venues.ts:45)。
- 印: ③ **C**。④ 子の装着と手元の細工物 = 未分類（知覚判定の後に読むが、larder.wares は着けた物ではなく手元の在庫の数値）。⑤ 未分類（在場判定）。⑥ **C**。量 1 と成立の確定性 **B**。総合 **未分類（B を含む）**。
- 事実: 子は `c.hasGloves=true` になるが、`c.larder.wares` は増えない。親の `wares` が 1 減る。

#### H-03 親の塩貨の確保分 coinKeepOf（＝参照量の入力）
- ParentHandOff.ts:58-63。`food = FOOD_RESERVE_DAYS × (personalDailyFoodNeed(p)×purchasedFoodShare(p) + p.familyNeed) × p.priceSeen.food`、`own = mission.route==='buy' && kind≠'food_security' ? mission.target : 0`、戻り `food + own`。
- 各入力: FOOD_RESERVE_DAYS=3 (MissionSystem.ts:99) **B**。`personalDailyFoodNeed(p)`（PopulationCarryingCapacity.ts:95。本人の職・年齢）**C**。`purchasedFoodShare(p)`（T-31）**C**。`p.priceSeen.food`（本人の覚え。出生時に母の覚えのコピー）**C**。`mission.target`（本人の課題）**C**。**`p.familyNeed`**: 世界が全個体の子を走査して親へ足す（PopulationCarryingCapacity.ts:229-238）= **A**。書き込みは `a.species==='human'` の子と `parent.species==='human'` の親のみ（`isFedHuman`:80、:238）。山の民・海の民の親では常に 0 → **D**。
- 総合: **D**（非人間の親で familyNeed が未書き込み）/ A（人間の親で世界の集計）。

#### H-04 子の声に応えて塩貨を渡す answerChildVoice
- 誰が: 声を聞き取った（`heard`）親 p（社会の担い手）。子 c が社会の担い手であること。
- 本人の入力: 親の知覚、親の財布・coinKeepOf。子の側は座標のみ（子の課題・不足は読まない）。
- 順序: ChildVoiceHandOff.ts:201-255。`isParentOf(p,c)` → `perceivesPerson(p,c)` → `isAt(c,p)` → `spare = p.wealth − coinKeepOf(p) > 1e-9` → 親の手持ちから `spare` **全部**を子へ（`dayExemptLoss` を親に足し子から引く）。heard の全親について繰り返す（両親から渡る）。
- 量: 子の必要に依らず、親の余り全部。**参照量は定義されている**（以前の「参照量なし」は解消）。
- 印: 知覚 **C**、在場 未分類、`p.wealth` **C**、`coinKeepOf` は H-03（A / D）、量の規則（余り全部）**B**。総合 **D（非人間の親）/ A**。
- 起点の heard: `broadcastSos(state, c, detail)`（InformationSituations.ts:205 → `utter`。霧・水の減衰・世界の環境時計 `computeEnvClocks`）。聞き手の一覧は世界の伝播計算の結果。内部は追えていない（範囲外）。

#### H-05 子が飢えて声を上げる processChildVoices
- 誰が: 社会の担い手で `purchasedFoodShare==0`（`age/maxAge<0.2`）の子。
- 順序: ChildVoice.ts:284-306。`purchasedFoodShare>0` または `satiety ≥ STARVING_SATIETY(15, PopulationCarryingCapacity.ts:47)` なら `hungerVoiced=false` に戻す → すでに声を上げていれば何もしない → 声を上げ（`broadcastSos(c, '飢え')`）→ `answerChildVoice`。
- 入力: 本人の年齢・satiety・hungerVoiced。
- 印: **C**。声の内容 '飢え' は固定の符号 B。

#### H-06 助けを求める声への応え手 answerVoice
- 誰が: 声を聞き取った者 x（呼び手 a の課題 `callForHelp`、MissionSystem.ts:225-247 の中で `answerChildVoice` の直後に呼ばれる）。
- 順序: VoiceResponder.ts:340-382。`spare = x.wealth − coinKeepOf(x) > 1e-9` → `g = guessOf(x, a.id)`（x の接触の記憶にある a の W の推量）がなければ応えない → `wForce(x.w, g)` の `pull ≥ push` → pull 最大の者に、**x の余り全部**を渡す（`dayExemptLoss` を x に足す）。呼び手の課題・不足・本物の W は読まない（:340 コメント）。
- 印: 推量・x の W・x の財布 **C**。coinKeepOf は H-03（A / D）。量の規則 **B**。総合 **D（非人間の x）/ A**。
- 事実: answerChildVoice の後に answerVoice が同じ heard で走る。呼び手が子で親が先に余りを全部渡していれば、answerVoice では親の余りは 0 になる。

#### H-07 家族の食事（子・家族の蓄え）— 呼び元（PopulationCarryingCapacity.ts）
- 範囲外ファイルだが buyFood/receiveCharity の呼び元として確認。PopulationCarryingCapacity.ts:276-358。腹が減った（`satiety<70`）人間: 本人の蓄え（子を養う親は `familyNeed×0.5` を残す :253）→ 家族（伴侶・母・父）の larder を、`isAt(kin,a)` の者から直接食べる（:283-312）→ 大人は buyFood、子は在場する親（`wealth>0`）が buyFood、それでも足りなければ receiveCharity（share 1）。
- 印: `familyNeed` **A**（世界が計算）。親の財布 `parent.wealth<=0` を読む **A**。家族の larder を直接食べる（家族の同意なし）**B** + 在場（未分類）。自分の satiety に基づく urgency **C**。総合 **A**（人間のみ。非人間の食事は NativeMetabolism、本監査では追えていない部分）。

#### H-08 手渡しの記録 recordHandOff
- ParentHandOff.ts:77-82。両当事者の `handOffs` に追記。`goods==='coin' && !viaVoice` は測定（構造上 0）。**handOffs を読む判断はない**（事実 2）。判断なし（件数に含めない）。

---
## 件数表

1項目=1エントリー。複合は総合の印（D>A>B>C）で数えた。測定のみ（T-30, T-86, H-08）は除外。
familyNeed 経由の D（非人間で未書き込み）は根の項目（T-02, H-03）で D と数え、sellable('food') を通る他の項目は A として数えた（個別に注記）。

| 総合印 | T 項目（ID） | T 数 | H 項目（ID） | H 数 | 合計 |
|---|---|---|---|---|---|
| D | T-02 | 1 | H-03, H-04, H-06 | 3 | 4 |
| A | T-01, 06, 07, 08, 09, 10, 11, 12, 13, 15, 16, 17, 21, 22, 23, 24, 25, 26, 27, 29, 38, 41, 42, 46, 47, 48, 53, 57, 58, 59, 63, 68, 69, 70, 72, 73, 74, 75, 76, 77, 80, 81, 82, 83, 84 | 45 | H-01, H-07 | 2 | 47 |
| B | T-28, 33, 34, 40, 49, 50, 54, 55, 60, 66, 67, 78, 79 | 13 | — | 0 | 13 |
| C | T-03, 04, 05, 14, 19, 20, 31, 32, 35, 36, 37, 39, 43, 44, 45, 51, 52, 56, 62, 64, 65, 71, 85, 87 | 24 | H-05 | 1 | 25 |
| 未分類 | T-18（呼び元が範囲外）, T-61（在場判定） | 2 | H-02（子の手元の読み取り＋在場判定） | 1 | 3 |
| 判断の合計 | | 85 | | 7 | 92 |
| 測定のみ（除外） | T-30, T-86 | 2 | H-08 | 1 | 3 |

注記:
- T-04 は呼び元で C / B / A に分かれるため、式を C として数えた。
- T-06 の findMediator、T-73 の dispatchCaravan、T-79 の passOnClothing、H-04/H-06 の broadcastSos/utter、T-18 destroyHeld の呼び元は、本監査の範囲外ファイルで **追えない**。
- 「印A（測定値を判断が読む）」の該当: T-24/T-29（`state.commerce.ledger.pairs`）、T-76（`state.commerce.routeOk`）、T-84（`state.societyStats.bazaarTrades`）。`*Meter.ts` の内部は読んでいない。

---

# 第5節 脅威・対立・領域（ID に X を付けた）

## 脅威・対立・領域まわりの判断基準の監査（READ-ONLY）

対象: リポジトリ（main, HEAD 35dcc9c）。リポジトリは一切変更していない。
行番号は `src/` 以下の各ファイルの実際の行番号（2026-12-21 時点の HEAD）。修正案は書かない。事実と印のみ。

### 0. 読み方

#### 0.1 印の凡例（依頼どおり）
- A = 本人が知覚・記憶できないものを読む（世界の集計・全体の数・共有プール・他者の内部値〔w・task・飢え・所持量など〕・世界時計〔tick % N の全員共通の信号〕）
- B = 台本・固定（固定の表・値・結果が個体の状態に依らない）
- C = 本人の知覚・記憶・身体・履歴
- D = 入力が未定義・欠けている（既定値で代用して通る道が実際に到達しうるもの）
- 未分類 = 上のどれにも当てはめられない（理由を書く）
- 混在する時は読みごとに印を書き、全体は D > A > B > C の優先で決める。
- 「A（時計位相のみ）」: `tick % N` や `(a.id + tick) % N` が見直しの日をずらす位相としてだけ使われ、値の入力は本人のものである場合。集計では A に数えるが、別枠で数も出す。
- 測定器の出力を判断が読む経路: 範囲内の判断コードを grep で確認した。`*Meter.ts` と `state.*Stats` / `threatEncounters` / `space.stats` の値を読んで判断を変えている箇所は見つからなかった（読んでいるのはログ間隔の `lastLogTick` だけで、ログ出力の間引き。判断ではない）。よって「測定器の値を判断が読む」印Aは該当なし。測定のみの分岐（`meterScope.compare`、`noteXxx`、`bumpXxx`）は判断に含めていない。

#### 0.2 エンジンの順序（SimulationEngine.ts step()）
`beginSpace`(185。processOmens/processCaveIns を内包 SpaceSystem.ts:86-87) → 各個体 `a.step`(188-191) → … `processMissions`(210) → … `processGrievance`(218) → `processWildPredators`(221) → `processDens`(222) → `processThreats`(223。中で `reactToThreats`) → … `processConflictsAndCommunities`(233) → `processTerritories`(234) → … `processBelief`(245) → `processReproduction` → `processRebellionAndAttacks`(250) → … `endSpace`(257。processDrops を内包 SpaceSystem.ts:94)。

#### 0.3 環境の時計
`env.tideLevel` / `env.mistLevel` は `computeEnvClocks`（models/WorldState.ts:471-502）の値。`tideLevel` は `state.tick` だけから決まる（479-480）。`mistLevel` は `state.tick` の月齢から決まり、観察用の `mistBoost` が足される（482-489）。したがって潮位・霧位の閾値で分岐する判断は「世界時計」を読む = A とした。

#### 0.4 既知の2件（既知）
XK-02（火種の溜まり）と XK-05（鉱山の小競り合いの行為者選び）は既知。新規所見ではない。ただし読まれる場所と判断への効きを正確に書いた。

#### 0.5 範囲外だが経路上で触れたもの（追っていない）
`followInterpreter`（InterpreterFollow.ts）、`broadcastSos`/`answerVoice`/`answerChildVoice`、`encounterProblem` 以降の学習サイクルの対策選択（LearningCountermeasures.ts:163 が `spatialCandidates` を呼ぶ）、`reportDeed`、`processCommunities`（CommunityPatterns.ts）、`wearPits`（崩落の発生条件）は読んでいない。候補の点数（score）までが範囲で、その点数から対策を選ぶ側は追っていない。

---

### 1. 社会の者が脅威を知る・応じる（ThreatPerception / ThreatReaction / ThreatSense）

#### XT-01 脅威を知覚できるか（目・耳・遮蔽）
- 誰・何: 三種族の社会の者（`isSocialBeing`）全員が、毎ティック、見えている脅威の一覧を得る。
- 本人の入力: 知覚。目＝`threatSee`(80m) × `vantageAt`（本人の足場の見晴らし） ×（1 − `eyeFade` × `mistBetween`）。耳＝本人の `earM` ×（脅威の種類ごとの `THREAT_SENSE_SIZE[kind].ear`）×（1 − `earFade` × 霧）。遮蔽＝`shadeOf`（間の地面・建物が脅威のてっぺん `tall` を越えるか）。
- 評価順序: 脅威ごとに `nearbyAgents` の候補を取り、距離 d を今の位置で判定 → `eye`/`ear` の届きを計算 → `d <= eye` の時だけ遮蔽を調べる → `by = (d<=eye && 遮蔽なし) ? 'eye' : (d<=ear ? 'ear' : null)`。null は一覧に入れない。一覧は距離→脅威 id の順に並べる。
- 閾値・値: `threatSee`=80m（data/informationChannels.ts:181）、`VANTAGE_GAIN`=0.6（data/terrain.ts:65）、探索半径 `threatSightSearch`（ThreatPerception.ts:77-78）。種類ごとの `ear`・`tall` は data/threatSenses.ts（表）。
- 場所: ThreatPerception.ts:threatEyeReach:39-42 / threatEarReach:45-49 / threatSense:61-67 / seenThreatsByAgent:92-119
- 印（全体）: C
- 根拠: 読むのは本人の感覚（`sensesOf(a)`）・本人の足場の見晴らし・本人と脅威の間の霧と遮蔽。種類ごとの `ear`/`tall` の表参照は脅威側の固定値だが、本人の感覚と掛け合わせて使われるので全体は C。`noteSightPair` は測定のみ。

#### XT-02 本人の記憶に残る脅威の場所
- 誰・何: 見えている脅威がない社会の者が、記憶の脅威の場所を取り出す。
- 本人の入力: 記憶（`a.knownMemories.threat`）。
- 評価順序: 記憶がある → 古びていない（`state.tick - p.originTick <= memoryTicks`）→ 本人の確信（`confidence`、信頼の仕組みが無効なら `fidelity`）≥ 0.5。満たせば `packet.x,y` と `detail`（種類）を返す。`detail` が脅威の種類の表にない時は `kind: null`。
- 閾値・値: `ACTIONABLE_FIDELITY`=0.5（InformationPropagation.ts:67）。`memoryTicks` は `TOPIC_DEFINITIONS`（表）。
- 場所: ThreatPerception.ts:recalledThreat:130-136 → InformationPropagation.ts:recalledThreatMemory:386-389 / actionable:378-380 / isPacketCurrent:151-153 / SpeakerTrust.ts:actionLevel:78-80
- 印（全体）: C
- 根拠: 本人の記憶のスロットと、その記憶の古さ（世界の tick − 記憶の起点 tick = 記憶の年齢）。世界の脅威の今の位置は読まない。

#### XT-03 どの脅威に応じるか（見えている脅威の選び方）
- 誰・何: 三種族の社会の者。毎ティック、見えている脅威の中から1つを選ぶ。
- 本人の入力: 知覚（XT-01 の一覧）、本人の身体・状態（`chaser = hunts(a) || isDefender(a)`）。
- 評価順序: 一覧（近い順）を先頭から見る → `s.t.retreating && !(chaser && s.t.wounded)` なら飛ばす → 最初に通ったものを `vis` とする。`vis` があれば reactToSeen、なければ XT-02 の記憶（`rec`）で reactToRecalled。通訳を頼る者は `followInterpreter`（範囲外）を先に呼ぶ（84）。
- 閾値・値: 閾値なし（順序と真偽のみ）。
- 場所: ThreatReaction.ts:reactToThreats:63-98（70-84 が選別）
- 印（全体）: A
- 根拠: `s.t.retreating` と `s.t.wounded`（脅威の内部フラグ）を読む。見えている脅威が退いているか傷ついているかを「見て判る」とする判定はコードにない（知覚の判定は XT-01 の距離・遮蔽まで）。他の読み（一覧・`chaser`）は C。

#### XT-04 戦う側か・狩る側か（isDefender / hunts / engages）
- 誰・何: 脅威に向かうかどうかの本人の属性。
- 本人の入力: 本人の身体と状態: `workCapacity`・`job==='mercenary'`・`hasWeapon`・`isHunter`（`a.task?.kind==='quest' && a.intent.startsWith('依頼を受けて脅威')`）・`spatial.raidUntil`・`satiety`・`energy`・`species`。
- 評価順序: `defender = isDefender(a) || raidUntil > tick`。`hunting = hunts(a) && !isDefender(a) && meat > 0`。`engage = defender || hunting`、action は defender なら '防衛'、そうでなければ '狩り'。`hunts` は `species==='abyssal' && workCapacity>0 && satiety<70 && energy>30`。
- 閾値・値: `HUNT_SATIETY`=70、energy>30（ThreatReaction.ts:38, 42）。`meat` は種類の表（data/threats.ts）。
- 場所: ThreatReaction.ts:hunts:41-43 / isDefender:46-48 / engages:51-55 / SocietySystem.ts:isHunter:188-190
- 印（全体）: C
- 根拠: 読むのはすべて本人の属性。種族で分岐する（海の民だけが飢えて狩る）が、これは本人の種族。`meat` は表参照（B 相当）だが、見えている脅威の種類についての値で、本人の状態と組になる。

#### XT-05 見えている脅威への応じ方（reactToSeen）
- 誰・何: XT-03 で選ばれた脅威に対して、三種族の社会の者が 案内／向かう・戦う／逃げる のどれかを取る。
- 本人の入力: 知覚した脅威までの距離 nd と位置、本人の XT-04 の状態、本人の `combatPower`・`job`・`hasWeapon`・`workCapacity`。
- 評価順序: (1) `nd < GUIDE_RADIUS(0.06)` かつ `tryGuide`（XT-06）が成功したら終わり。 (2) `engages` なら、`nd > CONTACT(0.025)` で向かう点＝脅威のその Tick の位置に置く（止まる距離は CONTACT の半分）、`nd <= CONTACT` で打撃 `hp -= 0.6 × combatPower × (傭兵1.5) × (武具1.5)`。 (3) そうでなく `nd < FLEE_RADIUS(0.08)` なら逃げる点を置き、`nd < CONTACT && workCapacity>0` なら素手で `hp -= 0.15 × combatPower`。(4) いずれでもなければ何もしない。
- 閾値・値: `CONTACT`=0.025（ThreatReaction.ts:30）、`FLEE_RADIUS`=0.08（32）、`GUIDE_RADIUS`=0.06（BeastTalk.ts:27）、係数 0.6/1.5/0.15（ThreatReaction.ts:116, 124）。
- 場所: ThreatReaction.ts:reactToSeen:101-126
- 印（全体）: C
- 根拠: 距離は本人が知覚した脅威までの値。打撃量は本人の身体。`(a.id + tick) % 24` は狩りの件数の測定のみ（106）で判断ではない。逃げの条件は「その人が戦う側でない」ことで、年齢・体力・脅威の強さ（damage・size）は見ない。

#### XT-06 山の民などの語りかけ（tryGuide）
- 誰・何: 脅威が 0.06 以内に来た社会の者が、脅威を巣へ帰そうと語りかける。獣の言葉が通じる者（山の民は生来 0.3）か通訳を頼る者だけ。
- 本人の入力: 本人の `beastTongue`・`intellect`・`avoidBeastUntil`・`talkTick`、通訳（知覚していて近い者）。
- 評価順序: 脅威が退却中／二息ガニ／記憶クラゲ／本人が社会の者でない → false。`avoidBeastUntil > tick` か `tick - talkTick < 8` → false。通訳なし かつ `tongueOf(a) <= 0` → false。ここで `talkTick` を更新し試行を数える。成功率 `chance = clamp((0.1 + 0.6×skill + 0.4×intellect) × (1 − 0.6×hunger) × (特異点獣なら0.3), 0.02, 0.85)`、`spaceHash(a.id×7919 + t.id, tick) < chance` なら成功（脅威を退却・帰還状態にする）。
- 閾値・値: `TALK_INTERVAL`=8、`HIGHLANDER_TONGUE`=0.3、`INTERPRETER_NEAR`=0.05（BeastTalk.ts:28-31）、式の係数（78行）。
- 場所: BeastTalk.ts:tryGuide:64-92（範囲外ファイルだが reactToSeen:107 から呼ばれる）/ interpreterNear:41-58
- 印（全体）: A
- 根拠: 読み別 — `hunger = wildIndividual(state, t.id)?.hunger ?? 0.5`（76行）は脅威個体の内部の飢え = A（人が知覚できない）。`tongueOf(o) > tongueOf(a)`（通訳の条件、54行）は他者の内部値 `beastTongue` = A。`perceivesPerson`、本人の舌・知性・間隔は C。名簿に id がない時の `?? 0.5` は D 相当の既定だが、名簿の個体は外に出ている間も名簿に残る（ThreatSystem.ts:249 で `out=true`、削除は slainInVillage だけ）ので通常到達しない。成否の乱数は `spaceHash`（決定論のハッシュ）で状態に依らない確率の引き。

#### XT-07 記憶の脅威の場所への応じ方（reactToRecalled）
- 誰・何: 見えている脅威がなく、記憶に脅威の場所を持つ社会の者。
- 本人の入力: 記憶の場所 `rec.x,y` と種類 `rec.kind`、本人の位置、XT-04 の状態。
- 評価順序: `meat = rec.kind ? 表の meat : 0`（記憶クラゲは 0 として `engages` に渡す）。`d` = 本人と記憶の場所の距離。 (a) engage する場合: `d >= (hunts ? 0.35 : 0.3)` なら null → `d <= arrive(10m)` なら「着いたが何もない」として null（追尾しない） → それ以外は記憶の場所へ向かう点を置く（止まる距離は arrive の半分）。 (b) engage しない場合: `d >= warnDist(300m)` なら null → それ以外は記憶の場所から離れる点を置く。
- 閾値・値: `DEFEND_RADIUS`=0.3（ThreatReaction.ts:36）、`HUNT_RADIUS`=0.35（39）、`arrive`=10m（informationChannels.ts:201）、`threatWarn`=300m（197）。
- 場所: ThreatReaction.ts:reactToRecalled:129-154
- 印（全体）: D
- 根拠: 読みは本人の記憶と位置（C）。ただし記憶の `detail` が脅威の種類として読めない時（誤伝で中身が欠けた記憶）は `rec.kind = null` → `meat = 0`（130, 132）という既定で通る。欠けた入力を値0で代用して肉の有無の判断（狩りに向かうか）を決める道が実在する。

#### XT-08 beast_talk の対策候補の点数
- 誰・何: 獣との言葉のしくじりが学習の問題になった社会の者の、対策の候補ごとの点。
- 本人の入力: `intellect`、`interpreterUntil`、`talkLevel`、近くの話し手。
- 評価順序: `learn_beast_tongue` = 0.35 + 0.5×intellect。`ask_interpreter` = 実行中なら 0.1、そうでなければ `betterSpeakerNear` があれば 0.55、なければ 0.15。`avoid_beasts` = 実行中なら 0.1、そうでなければ 0.2 + 0.5×talkLevel。
- 場所: BeastTalk.ts:beastTalkCandidates:109-116 / betterSpeakerNear:94-107（範囲外ファイル、SpatialCountermeasures.ts:104-105 から呼ばれる）
- 印（全体）: A
- 根拠: `betterSpeakerNear` は近くの者のうち `tongueOf(o) > mine + 0.05`（100行）の者を探す。他者の内部値 `beastTongue` を読む = A。見つけるのは `perceivesPerson` を通った者だけ（C）。点数は固定の定数（0.1 / 0.15 / 0.55）が混じる（B）。

---

### 2. 脅威側（出現・移動・襲撃・退却）と野の個体群

脅威は獣の個体（名簿 `state.wild.roster` の個体、または二息ガニ・記憶クラゲの群れ）。ここでの「個体」は獣。

#### XB-01 出現の機会（ゲート）
- 誰・何: 世界で、種類ごとに出現を試みるか。
- 本人の入力: なし（世界の値）。
- 評価順序: `state.tick % 10 === 0` かつ `state.threats.length < scaleCount(MAX_THREATS=60)` なら、全種類（`THREAT_DEFINITIONS` の全キー）について XB-02〜XB-05 の判定へ進む。
- 閾値・値: `ECOLOGY_MACRO_TICK`=10（data/ecologyAndIndustries.ts:68）、`MAX_THREATS`=60（data/threats.ts:139）。
- 場所: ThreatSystem.ts:processThreats:316
- 印（全体）: A
- 根拠: 世界時計（tick % 10）と、世界の脅威の総数（`state.threats.length`）。出現は獣個体の決定ではなく世界のゲート。

#### XB-02 出現の動機: 塩食いウツボ・鋏鮫・霧狼
- 誰・何: 名簿の飢えた個体を先頭にした出現の可否（`rng.next() < spawnChance × m × localBrake`）。
- 本人の入力: 先頭の個体の飢え `leader.hunger`、その獣が居る所（巣、なければ出現の帯の中の乱数点）から `def.sense` の内にいる社会の者の位置（距離だけ）、世界の潮位・霧位。
- 評価順序: `planSpawn`（個体の選出と出現点）→ `sensedFrom`（`preyWithin` で `def.sense` 内の社会の者）→ `localMotive`。ウツボ `clamp(hunger × (0.8 + 0.4×(y>0.6 の割合)),0,1) × (tide>0.55 ? 1 : 0.2)`、鋏鮫は y>0.62・tide>0.6・外れ 0.15、霧狼は y<0.42・`mistLevel>0.45`・外れ 0.3。先頭の個体がいなければ 0。続いて `go = m>0 && rng.next() < spawnChance × m × localBrake(sensed)`。
- 閾値・値: 上の数値（ThreatMotive.ts:88, 91, 94）、`spawnChance` 0.12（data/threats.ts:61, 73, 77）、`localBrake`: 嗅いだ人が 5 人未満なら ×0.3（ThreatMotive.ts:122, data/threats.ts:141-142）。
- 場所: ThreatSystem.ts:processThreats:317-324 / ThreatMotive.ts:planSpawn:43-55 / sensedFrom:58-60 / localMotive:83-92 / localBrake:122
- 印（全体）: A
- 根拠: 読み別 — 獣の飢え（C）。獣の知覚範囲内の人の位置（C。ただし距離のみで霧・遮蔽は使わない）。`tideLevel`/`mistLevel`（世界時計。A）。出現点が名簿の巣のない個体では `rng.range`（B。固定の帯の中の乱数）。コメント（ThreatMotive.ts:156-165）が言うとおり、世界全体の人数・割合は読まない形に置き換え済み。

#### XB-03 出現の動機: 岩喰いの巨獣・深淵の海竜（特異点獣）
- 誰・何: 特異点獣の出現の可否。
- 本人の入力: 先頭個体の飢え、獣が居る所から `def.sense`(0.2) の内にいる人の数と所持食料。
- 評価順序: 先頭個体なし → 0。`n = sensed.length`。`n < 30` → `pros=0`、それ以外 `clamp((n−30)/60,0,1) × (0.4 + 0.6×smellOf(sensed))`。動機 = `pros × (0.5 + 0.5×hunger)`。`smellOf` = `clamp(嗅いだ人の食料総量 ÷ 嗅いだ人数 ÷ 3, 0, 1)`。
- 閾値・値: `APEX_LOCAL_MIN`=30（ThreatMotive.ts:26）、60、3（99, 69-71）。`spawnChance` 0.05（data/threats.ts:81, 85）。
- 場所: ThreatMotive.ts:localMotive:95-101 / smellOf:65-71
- 印（全体）: 未分類
- 根拠: 読みは獣自身の飢え（C）と獣の知覚範囲内の人の数（C）と、その人たちの所持食料 `heldFood(a)`（他者の所持量。嗅覚として扱う旨のコメントはあるが、嗅覚の定義はコードにない。距離だけで、知覚の判定を通らない）。所持量を読む点は A とも C とも決めきれないので未分類。

#### XB-04 出現の動機: 記憶クラゲ
- 誰・何: 記憶クラゲの群れの出現の可否。
- 本人の入力: 群れが現れる乱数点から `def.sense`(0.06) 内にいる社会の者（帯4・5=浜近く）の `w[3]` と `noise`、世界の潮位。
- 評価順序: `tideLevel <= 0.6` なら 0。浜近く（`bandAt(y)` が 3 か 4）の人について `max(0, w[3]−0.3) + noise/250` を平均 → `clamp((tide−0.6)/0.4,0,1) × clamp(0.3 + 1.4×平均, 0, 1)`。
- 閾値・値: 0.6, 0.4, 0.3, 1.4, 250（ThreatMotive.ts:104-113）。`spawnChance` 0.09（data/threats.ts:65）。
- 場所: ThreatMotive.ts:localMotive:102-114
- 印（全体）: A
- 根拠: 他者の内部値 `a.w[3]` と `a.noise` を読む（コメント 257行 が「人の内側を読むのは世界の設定として残した」と明記）。潮位は世界時計。出現点はクラゲの名簿がないので `rng.range` の点（B）。

#### XB-05 出現の動機: 二息ガニ
- 誰・何: 二息ガニの群れの出現の可否と群れの大きさ。
- 本人の入力: 出現点の周りの人の所持食料、坩堝の生態系の台帳、世界の潮位。
- 評価順序: 動機 = `smellOf(sensed) × clamp(speciesFullness(crab)/0.6, 0, 1) × (tide<0.4 ? 1 : 0.15)`。群れの大きさ `size = round(rng.range(6,12)) × clamp(speciesFullness(crab),0,1)`（最小1）。
- 閾値・値: 0.6, 0.4, 0.15（ThreatMotive.ts:117）。`spawnChance` 0.1（data/threats.ts:69）。
- 場所: ThreatMotive.ts:localMotive:115-117 / speciesFullness:72-77 / ThreatSystem.ts:spawnPack:236-238
- 印（全体）: A
- 根拠: `speciesFullness` は世界の生態系の台帳（二息ガニの全パッチの平均 b/K）= 世界の集計で、位置に依らない（A）。種が台帳にない時の既定 1 も定義されている（D 相当の防御だが、通常は種が存在する）。潮位は世界時計（A）。食料の匂いは XB-03 と同じく未分類の読み。

#### XB-06 出てくる個体の選び方と群れの大きさ
- 誰・何: 野の捕食者・特異点獣のどの個体が人里へ出るか。
- 本人の入力: 名簿の全個体の飢え・育ち・出ているか。
- 評価順序: `availableIndividuals`: `!out && (apex!==null || size >= 0.7)` かつ種類が一致する個体を、飢えの大きい順（同じなら id 昇順）に並べる。`leader = [0]`。`spawnPack`: 群れの大きさ `min(room, round(rng.range(pack)))`、個体は先頭から `size` 個。`room = scaleCount(60) − 脅威の総数`。
- 閾値・値: `VENTURE_SIZE`=0.7（WildPredators.ts:93）、`pack`（種類ごとの表）。
- 場所: WildPredators.ts:availableIndividuals:230-235 / ThreatSystem.ts:spawnPack:232-283
- 印（全体）: A
- 根拠: 名簿（世界の全個体）を飢えで並べ替え、他個体の飢え（内部値）で出る個体を決める。出る個体は「世界の最も飢えた個体」であって、本人（獣）が自分で決めるものではない。`room` は世界の脅威の総数（A）。

#### XB-07 出現点（巣・出現の帯）
- 誰・何: 出現点の決め方。
- 本人の入力: 先頭個体の巣（`denId`）、種類の出現の帯。
- 評価順序: `x = rng.range(0.15, 0.85)`、`y = rng.range(spawnY)`。先頭個体に巣があれば（巣の場所が現存すれば）巣の位置に置き換える（y は rangeY に収める）。
- 閾値・値: `spawnY`/`rangeY`（種類ごとの表）。
- 場所: ThreatMotive.ts:planSpawn:43-55
- 印（全体）: B
- 根拠: 巣のない個体・名簿を持たない種類（ガニ・クラゲ）は、固定の帯の中の乱数点。巣のある個体は C（本人の巣）だが、全体は固定表＋乱数なので B。

#### XB-08 脅威が帰り始める条件
- 誰・何: 出ている脅威が退却に入るか。
- 本人の入力: 本人（獣）の満腹 `fed`、現れてからの時間、記憶クラゲは世界の潮位。
- 評価順序: `retreating` でなければ、`fed >= def.satiety × sizeFactor(size)` または `tick − bornTick > 240` → 退却。記憶クラゲは `tideLevel < 0.45` でも退却。
- 閾値・値: `THREAT_MAX_STAY`=240（ThreatSystem.ts:102）、潮 0.45（335）、`satiety` 種類の表。
- 場所: ThreatSystem.ts:processThreats:331-336
- 印（全体）: A
- 根拠: 満腹・居座り時間は獣自身の身体と履歴（C）。クラゲの潮位は世界時計（A）。

#### XB-09 帰る先
- 誰・何: 退却中の脅威の行き先。
- 本人の入力: 保持している巣（`t.denId`）。
- 評価順序: 巣の場所が現存すればそこへ `speed × 1.2` で向かう。なければ種類の棲み家の縁（`homeEdge(def)`＝出現の帯の外側 0.04）の y へ x を変えずに向かう。人の位置は使わない。
- 閾値・値: 1.2、`homeEdge` の 0.04、0.01（ThreatSystem.ts:227-230, 341-344）。
- 場所: ThreatSystem.ts:processThreats:337-347
- 印（全体）: B
- 根拠: 巣があれば獣自身の巣（C）だが、なければ種類ごとの固定の縁へ一直線（B）。人・世界の集計は読まない。

#### XB-10 脅威の目的地（獲物・先頭・うろつき）
- 誰・何: 退却していない脅威の毎ティックの行き先。
- 本人の入力: 獣の知覚範囲 `def.sense` 内の社会の者、同じ群れの先頭、固定の棲み家の側。
- 評価順序: (1) `leaderSeen` = 先頭が自分から `def.sense` 内にいる。`anchor` = 先頭が見えていて先頭が退却中でなければ先頭、そうでなければ自分。 (2) `sensed = preyWithin(def.sense)`、`target = nearestWithin`（最寄りの1人。三種族を区別しない）。 (3) ガニだけ `richestAmong(sensed)`（`heldFood > 0.5` の中で最大）を狙う。 (4) `target` があればそこへ。なければ `anchor !== t` なら先頭のそば（`x + (id%5−2)×0.012`）。 (5) それもなければ「人里の方へうろつく」: `y = 山の生き物は rangeY[1]−0.05、海の生き物は rangeY[0]+0.05`、`x = t.x + sin(tick×0.05 + id)×0.05`。移動は `speed`。
- 閾値・値: `def.sense`（種類の表 data/threats.ts）、0.012、0.05、0.05（ThreatSystem.ts:361-367）。
- 場所: ThreatSystem.ts:processThreats:351-372 / ThreatSense.ts:preyWithin:13-21 / nearestWithin:24-35 / ThreatSystem.ts:richestAmong:142-149
- 印（全体）: A
- 根拠: 読み別 — 知覚範囲内の最寄りの人（C。距離のみ）。`leader.retreating`（他の脅威の内部フラグ。距離内なら読む。A）。ガニの狙いは他者の所持量 `heldFood`（未分類。XB-03 と同じ）。うろつきの y は種類の表の固定値（B）、x の `sin(tick×0.05 + id)` は世界時計（A）。

#### XB-11 接触した人を襲う
- 誰・何: 脅威が接触（CONTACT=0.025）した社会の者に傷を与える。
- 本人の入力: 獣の位置と、距離 0.025 内の社会の者。
- 評価順序: `preyWithin(CONTACT)` の先頭（空間の区切り／配列の順）の1人に、`damageOf(t) × shelterDamageFactor(a) × (防具あれば ARMOR_DAMAGE_FACTOR)` の傷。直後に `break`（1ティック1人）。クラゲは `noise +0.8`、`w[3] −0.004`。
- 閾値・値: `CONTACT`=0.025、`def.damage`（表）、`sizeFactor`（0.4 + 0.6×size）。
- 場所: ThreatSystem.ts:processThreats:383-398
- 印（全体）: B
- 根拠: 誰に当たるかは距離内の最初の1人（最寄りではなく列挙順）。与える傷・クラゲの効果は固定の表と固定の係数で、被害者の状態に依らない（`shelterDamageFactor`/防具は被害者側の軽減）。

#### XB-12 二息ガニの強奪
- 誰・何: 二息ガニが狙った蓄えの持ち主に着いて食料を抱える。
- 本人の入力: 獣の位置と XB-10 の `larder`（知覚範囲内で最も食料を持つ人）。
- 評価順序: `larder` との距離 < 0.05 なら `takeFood(larder.larder, 0.12)`。取れなければ（`stolen <= 0`）退却。
- 閾値・値: `CRAB_GRAB_PER_TICK`=0.12（data/threats.ts:144）、0.05。
- 場所: ThreatSystem.ts:processThreats:375-380
- 印（全体）: C
- 根拠: 獣の位置と XB-10 で選んだ対象との距離。取れる量は被害者の所持量（結果）。

#### XB-13 傷ついた脅威の退却
- 誰・何: 脅威が仕留められる前に退く。
- 本人の入力: 本人（獣）の `hp` と `maxHp`。
- 評価順序: 退却中でなく `hp > 0` で、`RETREAT_HP[kind] > 0` かつ `hp < maxHp × RETREAT_HP[kind]` なら `retreating`・`wounded` を立てる。
- 閾値・値: `RETREAT_HP`（種類の表 data/threats.ts:118）。
- 場所: ThreatSystem.ts:processThreats:404-415
- 印（全体）: B
- 根拠: 自分の体力と種類ごとの固定の割合の比較。表の値は個体の状態に依らない。

#### XB-14 脅威の消滅（仕留められる／帰りきる）
- 誰・何: 脅威の除去。
- 本人の入力: 獣の `hp`、退却中なら巣または縁までの距離。
- 評価順序: `hp <= 0` なら仕留められた（肉は `leaveCarcass`、部位は最後に傷を与えた人 `lastHitBy` が `gainThreatParts`、`reportDeed`）。退却中で巣の半径内（または縁に達した）なら `returnToWild` で野に戻る。
- 閾値・値: `max(den.radius, CONTACT)`。
- 場所: ThreatSystem.ts:processThreats:418-446
- 印（全体）: C
- 根拠: 獣自身の体力と位置。部位の取得者は `lastHitBy`（実際に傷を与えた人の id）で、全体の選別ではない。

#### XW-01 野の個体群の時計
- 誰・何: 名簿の全個体が同じティックにまとめて食べ・老い・産み・昇格する。
- 本人の入力: なし。
- 評価順序: `state.tick % 10 !== 0` なら何もしない。
- 場所: WildPredators.ts:processWildPredators:162
- 印（全体）: A（時計位相のみ）
- 根拠: 世界時計。値の入力は個体ごとだが、個体の生活の時間が世界の tick に揃う。

#### XW-02 野の個体の採食と飢え
- 誰・何: 出ていない（`!out`）個体の毎 MacroTick の採食。
- 本人の入力: 本人の育ち `size`、本人の飢え。獲物の台帳。
- 評価順序: `want = need × (0.5 + 0.5×size)`、`eaten = eatFrom(獲物の種類, want)`、`hunger += 0.1 × (1 − eaten/want − hunger)`、`grow(eaten/want)`。`eatFrom` は獲物の種の全パッチを走査し、枯渇していない各パッチから「パッチの量 × 取り分」の比で取る。
- 閾値・値: `APPETITE`（WildPredators.ts:80）、`HUNGER_ADAPT`=0.1（85）、`GROWTH`=0.016（91）、各パッチの下限 0.15×K（116）。
- 場所: WildPredators.ts:processWildPredators:178-186 / eatFrom:107-131
- 印（全体）: A
- 根拠: 採食は個体の位置に依らず、世界の生態系の台帳（獲物の種の全パッチ）から比例配分で取る = 世界の集計（A）。飢えの更新式は本人の履歴（C）。

#### XW-03 野の個体の死
- 誰・何: 老死と飢え死。
- 本人の入力: 本人の年齢・飢え。
- 評価順序: `!out` の時のみ、`age > LIFESPAN`（特異点獣 12000）または `hunger > 0.9 && rng.next() < 0.02` で死ぬ（死骸は分解者層へ）。
- 閾値・値: `LIFESPAN`（3000/4000/4000）、`APEX_LIFESPAN`=12000、`STARVE_CHANCE`=0.02。
- 場所: WildPredators.ts:processWildPredators:187-194
- 印（全体）: C
- 根拠: 本人の年齢・飢えと固定の寿命の表の比較。

#### XW-04 野の個体の出産
- 誰・何: 満ちた成体が子（幼体）を産む。
- 本人の入力: 本人の育ち・飢え、同じ種類の個体数。
- 評価順序: `!apex && !out && size >= 0.95 && hunger < 0.3 && rng.next() < 0.012` のとき、同じ種類の名簿の頭数（新生児含む）を数え、`< scaleCount(CAP)` なら子を産む（子は親の巣）。
- 閾値・値: `ADULT_SIZE`=0.95、`BIRTH_CHANCE`=0.012、`CAP`（WildPredators.ts:78）。
- 場所: WildPredators.ts:processWildPredators:196-207
- 印（全体）: A
- 根拠: 同じ種類の名簿の全頭数を数えて上限と比べる（世界の個体数の集計。A）。他の読み（育ち・飢え）は C。

#### XW-05 野の個体の昇格（特異点獣）
- 誰・何: 長く生きて人を襲った個体が特異点獣になる。
- 本人の入力: 本人の年齢・人への傷の累計・倒した人数、世界の特異点獣の数。
- 評価順序: `!apex && !out && age >= 2000 && (humanHarm >= 60 || humanKills >= 2) && apexRoom(種類)`。`apexRoom` は生き残りと未走査の名簿で同種の特異点獣の数 `< scaleCount(1)`。
- 閾値・値: `APEX_MIN_AGE`=2000、`APEX_MIN_HARM`=60、`APEX_MIN_KILLS`=2（WildPredators.ts:100-102）、`APEX_MAX_PER_KIND`=1。
- 場所: WildPredators.ts:processWildPredators:208-223
- 印（全体）: A
- 根拠: 年齢・傷の累計は本人の履歴（C）。`apexRoom` は世界に特異点獣が何体いるかの数（A。2026-12-20 に「語られているか」の数え上げは外されたが、世界の上限の数は残る）。

#### XW-06 〔参考〕ThreatSystem.motive() ほか旧形の関数
- 誰・何: 旧形の出現動機（世界全体の集計: `shareInWater`、`countPrey`、`foodSmell`、`prosperity`＝`lastFedHumans`、`cognitiveExcess`、`predatorHunger`）。
- 本人の入力: 世界の全員の位置・蓄え・w・名簿の飢えの平均。
- 評価順序: -
- 場所: ThreatSystem.ts:motive:196-224、補助 119-189
- 印（全体）: A（ただしシミュレーションからは呼ばれない）
- 根拠: `processThreats` は `ThreatMotive.localMotive` を使う（ThreatSystem.ts:320）。`motive`/`prosperity`/`predatorHunger` を import するのは scripts/biomeVerification.ts:18 と scripts/emergence/threatSpaceStructureCheck.ts:22 だけで、`src` の判断には使われていない。一覧の網羅のために記載。件数集計では A に数えず、別枠（「到達しない」）とした。

---

### 3. 巣と縄張り（space/ThreatDens）

#### XD-01 獣が巣を選ぶ（settle / denScore）
- 誰・何: 巣のない野の個体が MacroTick ごとに巣を探す。
- 本人の入力: 本人の種類・特異点か否か、世界の場所の一覧、獲物の台帳、各場所の周りの人の数。
- 評価順序: `denId===null` の個体ごとに、世界の全場所 `state.space.places` を走査して `denScore` を出し、閾値 0.45 を超える最大の場所を選ぶ。`denScore`: 洞窟・遺跡以外 −1 / `blocked >= 0.9` か `shunUntil > tick` か 出現範囲外 −1 / 生息帯（`HABITAT_BANDS`）外 −1 / 既に巣があれば、種類違い・特異点獣は −1、住人 4 以上 −1 / それ以外 `0.5×prey + 0.5×quiet + (巣あり?0.3:0) + 0.05×spaceHash`。`prey = max(0, 1 − |p.y − preyY|×5)`（`preyY` は獲物の台帳の満ち具合で重みをつけた帯の中心）、`quiet = 1/(1 + その場所の周り 450m の人数/2)`。選んだ後 `rng.next() >= 0.25` なら見送る。
- 閾値・値: `SETTLE_SCORE`=0.45、`SETTLE_CHANCE`=0.25、`MAX_RESIDENTS`=4、`QUIET_M`=450（ThreatDens.ts:44-46, 43, 40）。
- 場所: ThreatDens.ts:processDens:188-198 / settle:119-142 / denScore:103-117 / preyY:88-100
- 印（全体）: A
- 根拠: 世界の全場所を距離に関係なく走査（獣が知覚・記憶していない場所）。`preyY` は獲物の種の台帳の全パッチの集計（A）。`quiet` は各候補地の周りの人数を距離だけで数える（獣の知覚の定義なし）。機会は `tick % 10`（世界時計）。

#### XD-02 獣が巣を去る
- 誰・何: 巣のある個体が、縄張りに人が多いと巣を去る。
- 本人の入力: 巣の位置、巣の縄張りの内の人数。
- 評価順序: MacroTick で、`denPlace` が消えていれば `denId=null`。縄張り（巣の半径 + 350m）の内の人数 ≥ 6 かつ `rng.next() < 0.2` なら `denId=null`。そのあと `denId===null` なら XD-01 へ。
- 閾値・値: `NOISY`=6、`LEAVE_CHANCE`=0.2（ThreatDens.ts:48-49）、`TERRITORY_M`=350（39）。
- 場所: ThreatDens.ts:processDens:189-198
- 印（全体）: A（時計位相のみ）
- 根拠: 縄張りの人数は、獣の知覚（`def.sense`）ではなく縄張りの半径で距離だけで数える（`peopleNear`:83-85。知覚の判定なし。この読みは未分類）。実行の機会は世界時計（`tick % 10`）。

#### XD-03 縄張りの人へ巣から出る（獣の出撃）
- 誰・何: 巣にいる獣が、縄張りに入った人へ出ていくか。
- 本人の入力: 縄張りの中の人の距離、獣の飢え、巣の状態（荒らされた時刻・供え物の満腹期限）、人の「荒らす」意図。
- 評価順序: 巣ごとに、巣の半径 + max(220m, 縄張り) 内の人を距離だけで拾う。人ごとに: 距離 ≤ 半径+220m なら兆候を覚える（XD-04）、縄張りの外なら無視、縄張りの内なら `inTerritory`、半径+120m 内なら `close`。`a.spatial.raidUntil > tick` の人がいれば `noticeRaider`（巣の `raidedTick`/`raiderId` を更新）。縄張りに人がいれば、住人の獣ごとに: 出ている・`threats.length >= cap`・`!provoked`・`rng.next() >= 0.03` のどれかなら見送り、それ以外は `launchFromDen`。`provoked`: `tick − raidedTick <= 60`（荒らされた）なら true → `fedUntil > tick` なら false → `close || hunger > 0.35`。
- 閾値・値: `SORTIE_CHANCE`=0.03、`SORTIE_HUNGER`=0.35、`GUARD_M`=120、`PROVOKED`=60、`SIGN_M`=220（ThreatDens.ts:51-56, 40）。
- 場所: ThreatDens.ts:processDens:200-226 / provoked:178-183 / noticeRaider:286-293
- 印（全体）: A
- 根拠: 読み別 — 獣の飢え（C）、巣の `raidedTick`/`fedUntil`（巣に残る履歴。獣は巣にいるので C 相当）。人の位置は距離だけ（獣の知覚の定義なし。未分類）。`a.spatial.raidUntil`（人の「荒らすと決めた」という内部の意図）を獣側の判定が読む = 他者の内部値（A）。`threats.length >= cap` は世界の脅威の総数（A）。

#### XD-04 人が巣の兆候・痕跡に気づく（remember）
- 誰・何: 巣の近くにいる社会の者（実際は `peopleNear` が拾う社会の者）が、巣を覚える。
- 本人の入力: 本人の位置と巣の位置だけ。
- 評価順序: 巣の半径 + 220m 以内なら `remember`（`a.spatial.dens` に id→巣の `since` を記録。巣の中（半径内）なら痕跡、外なら兆候として数える）。覚える数は最大 8 で、超えると最古を忘れる。
- 閾値・値: `SIGN_M`=220、`KNOWN_DENS_MAX`=8（ThreatDens.ts:40, 61）。
- 場所: ThreatDens.ts:processDens:205-213 / remember:162-175
- 印（全体）: 未分類
- 根拠: 気づく条件は距離だけで、視界・霧・遮蔽の判定を通らない（`sightReach` 等を使わない）。本人の知覚ともいえず、世界の集計・他者の内部値でもない。

#### XD-05 知っている巣を参照する（nearestKnownDen）
- 誰・何: 巣に対する対策（荒らす・供える）の対象と、避ける巣の判定。
- 本人の入力: 本人の記憶 `a.spatial.dens`（巣の id → 覚えた時の巣の `since`）。
- 評価順序: 覚えた巣ごとに `denPlace(id)` を世界の場所から引き、`p.nest.since !== 覚えた since` なら（巣がなくなった・別の巣になった）捨てる。距離 − 半径が 1000m 未満で最も近い巣。
- 閾値・値: `REACH_M`=1000（ThreatDens.ts:63）。
- 場所: ThreatDens.ts:nearestKnownDen:243-256 / avoidDens:321-337
- 印（全体）: A
- 根拠: 記憶は id と since だけで座標・半径を持たない。座標・半径・巣が今もあるかは世界の場所オブジェクトから読んでいる（巣が潰されたことは、現地にいなくても世界の状態で判る形になる。場所の座標・半径は静的）。

#### XD-06 巣の対策の候補の点数（denCandidates）
- 誰・何: 巣に襲われた社会の者の、対策候補の点。
- 本人の入力: 本人の `avoidDenUntil`・`raidUntil`・戦う側か・所持食料。
- 評価順序: `avoid_den` = 実行中なら 0.1、そうでなければ 0.55（固定）。`clear_den` = 実行中なら 0.1、戦う側（`fighter`）なら 0.7、そうでなければ 0.25。`leave_offering` = 食料 ≥ 1 なら 0.4、なければ 0.1。
- 閾値・値: ThreatDens.ts:262-266 の定数。`OFFER_FOOD`=1。
- 場所: ThreatDens.ts:denCandidates:260-267
- 印（全体）: B
- 根拠: `avoid_den` の 0.55 は個体の状態に依らない固定値（B）。残りは本人の戦う側の属性・所持食料（C）。

#### XD-07 巣を荒らしに行く（raidDen）
- 誰・何: 「巣を潰す」と決めた社会の者。
- 本人の入力: 知っている最寄りの巣（XD-05）、本人の体力・働く力、本人の位置。
- 評価順序: `nearestKnownDen` が null なら false。`energy < 30` か `workCapacity <= 0` なら false。`raidUntil` を設定。いま縄張り内なら即 `noticeRaider`。
- 閾値・値: `RAID_ENERGY`=30。
- 場所: ThreatDens.ts:raidDen:274-283
- 印（全体）: A
- 根拠: 巣の選択が XD-05 の世界の場所の読みを通る（A）。体力・働く力は C。

#### XD-08 供え物を置く（leaveOffering）
- 誰・何: 蓄えのある社会の者が、巣の縄張りの中で食べ物を置く。
- 本人の入力: 本人の所持食料・位置、知っている最寄りの巣。
- 評価順序: 巣なし・食料 < 1 なら false。縄張りの外なら false。`takeFood(1)` が取れなければ false。巣にいる獣（出ていない個体）の飢えを 0.3 下げ、`fedUntil` を延ばす。
- 閾値・値: `OFFER_FOOD`=1、`OFFER_RELIEF`=0.3（ThreatDens.ts:65-66）。
- 場所: ThreatDens.ts:leaveOffering:299-318
- 印（全体）: A
- 根拠: XD-05 の世界の場所の読み。巣の住人の飢えを更新する（他者の内部値への作用）。

---

### 4. 崩落の予兆・崩落・救助（space/CaveOmens, CaveIns, SpatialCountermeasures, SpatialEvents）

#### XC-01 崩落の予兆に気づく（perceive）
- 誰・何: 穴・洞窟の近くにいる全個体（`state.agents`。社会の者に限らない）が、予兆を覚える。
- 本人の入力: 本人の位置と穴の位置だけ。
- 評価順序: 穴ごとに `stageOf`（崩れ具合 `integrity` が 0.45 / 0.25 / 0.1 を下回る段 1〜3）。段 > 0 なら、穴の縁から 350m の内の個体について、`d <= 半径 + reachM[段]`（ひび 60m・落石 150m・地鳴り 350m）なら `perceive`（`a.spatial.omens` に `omenRound×4 + omen` を覚える）。崩れる範囲（半径+60m）の内なら失敗の機会として学習に渡す。さらに `(a.id + tick) % 12 === 0` かつ 既に覚えていれば `noteChance(omen, 段>0 && 範囲内)`。
- 閾値・値: `STAGES`（CaveOmens.ts:34-38）、`DANGER_M`=60、`NEAR_M`=350、`CHANCE_INTERVAL`=12。
- 場所: CaveOmens.ts:processOmens:82-111 / perceive:66-79
- 印（全体）: 未分類
- 根拠: 気づく条件は距離だけ（視界・遮蔽・霧の判定なし）。段は世界の穴の状態（`integrity`）から決まる。本人の知覚の定義を通らない一方、世界の集計・他者の内部値ではない。機会の数え（12 ティックごと）は位相のみ。

#### XC-02 予兆のある所を避ける歩み（avoidOmens）
- 誰・何: 「予兆を避ける」と決めた個体の歩み。
- 本人の入力: 本人の `avoidOmenUntil` と覚えた予兆。
- 評価順序: `avoidOmenUntil <= tick` なら null。世界の `state.space.warned`（その Tick に予兆のある穴の一覧）を走査し、`knowsOmen`（覚えた予兆の符号 > `omenRound×4`）でない穴は飛ばす。範囲 `w.r` の内なら外へ向かう。範囲の手前 150m 以内で次の一歩が範囲に入るなら止まる。
- 閾値・値: 150m（CaveOmens.ts:116）。
- 場所: CaveOmens.ts:avoidOmens:114-132 / knowsOmen:64
- 印（全体）: A
- 根拠: 記憶は穴の id と符号だけで、座標・範囲は世界の `warned` から読む。予兆が消えた（`omenRound` が進んだ）ことは世界の穴の状態で判る形になる（現地にいなくても記憶が自動で無効になる）。

#### XC-03 最寄りの危ない穴・補強（nearestWarned / dugWarned / shoreUp）
- 誰・何: 予兆を覚えた個体が補強に向かう・掘った人としての考え。
- 本人の入力: 本人の記憶 `omens`、本人の位置・体力、本人が掘った記録。
- 評価順序: `nearestWarned`: 世界の全場所のうち `p.omen !== 0 && knowsOmen` の最寄り（350m 内）。`shoreUp`: `warned` がなければ（`caveinTick >= 0` の時だけ）`nearestDeepHole`。`!p || energy < 25` で false。縁から 60m を超えれば false。手の届く帯域（`reachableBands`）に材（帯4）がなければ false。材が採れれば、体力 −5、丈夫さ +0.4、`shoredUntil` を設定。`dugWarned` = `p.workers[a.id] > 0`。
- 閾値・値: `SHORE_EFFORT`=0.6、`SHORE_ENERGY`=5、`SHORE_GAIN`=0.4、`AT_VENUE_M`=60（Venues.ts:45）、体力 25。
- 場所: CaveOmens.ts:nearestWarned:135-147 / dugWarned:150 / shoreUp:173-229
- 印（全体）: A
- 根拠: 穴の `omen`・`depth`（世界の状態）を、本人が知覚・記憶していない段階で読む（`p.omen === 0` の判定、`nearestDeepHole` の `depth >= 2`）。体力・手の届く帯域は C。`workers[a.id]` は穴に残る本人の作業の記録。

#### XC-04 崩落の目撃（witness）
- 誰・何: 人が埋まる・閉じ込められたまま亡くなる場面を見た人が、記憶に残し、身内なら助けに向かう。
- 本人の入力: 本人の視界（`sightReach(person)`）、本人の身内・関係の記憶。
- 評価順序: 場面の周り 900m の候補のうち、閉じ込められている者・被害者・`workCapacity <= 0` を除き、場所までの距離が `sightReach(w, 'person', 場所)` 以内の者が目撃者。目撃者は `learnCaveIn`（`caveinTick` を記録、学習の問題へ）。埋まる場面で被害者のうち身内・親しい者（XC-05）がいれば `goRescue`。
- 閾値・値: `SEEN_FROM_M`=900（CaveIns.ts:58）。
- 場所: CaveIns.ts:witness:104-117 / learnCaveIn:120-124
- 印（全体）: C
- 根拠: 本人の視界の定義を通る。

#### XC-05 身内・親しい人か（isDear）
- 誰・何: 助けに向かうかの判断。
- 本人の入力: 本人の `partnerId`/`motherId`/`fatherId`、本人の関係の記憶 `relationTo`。
- 評価順序: 伴侶・母・父なら true。被害者の `motherId`/`fatherId` が本人なら true（`state.agents.find` で相手を引く）。それ以外は `relationTo(a, id) >= 0.1`。
- 閾値・値: `FRIEND`=0.1（CaveIns.ts:51）。
- 場所: CaveIns.ts:isDear:126-131 / Relations.ts:relationTo:153-157
- 印（全体）: C
- 根拠: 本人の血縁と関係の記憶。被害者側の親の欄を読むのは「自分の子かどうか」の確認で、本人が知っている事柄。

#### XC-06 助けに向かう（goRescue / rescueStep）
- 誰・何: 助けに向かう個体の開始と継続。
- 本人の入力: 本人の体力・状態、助ける場所、世界の閉じ込められた人の一覧。
- 評価順序: `goRescue`: 体力 < 35、閉じ込められている、既に救助中なら何もしない。そうでなければ 60 ティックの `rescue` を設定。`rescueStep`: 場所がなくなった・期限切れ・体力 < 17.5・`state.space.trapped` に同じ場所の人がもういない、のどれかなら救助をやめる。着いた（場所の半径+20m 内）ら体力 −0.8 で外から掘る。
- 閾値・値: `RESCUE_ENERGY`=35、`RESCUE_TICKS`=60、`FROM_OUTSIDE`={power 0.03, energy 0.8}（CaveIns.ts:39, 48-49）。
- 場所: CaveIns.ts:goRescue:133-137 / rescueStep:265-275 / clearRubble:278-293
- 印（全体）: A
- 根拠: `state.space.trapped.some(...)`（267行）は、世界の「閉じ込められている人の一覧」で、救助者が遠くにいても読める。人が既に出た・亡くなったことを現地に着く前に知る形になる。体力・期限は C。

#### XC-07 助けを呼ぶ（callHelp）
- 誰・何: 閉じ込められた人が呼ぶ声と、聞いた人が向かうか。
- 本人の入力: 呼び手の霧、聞き手の関係の記憶（接触記憶）。
- 評価順序: 半径 `300m × (1 − 0.6×呼び手の spatial.mist)` の内の `workCapacity > 0` の社会の者（呼び手の `nearbyAgents`）について、`isDear(o, 呼び手)` なら向かう。そうでなければ `relationTo(o, 呼び手) < 0` なら向かわない。それ以外は `drawnByMemory`（聞き手の接触記憶のうち最強のものが `pull > 0 && pull >= push`）が真なら向かう。記憶がなければ null で「向かわない」。
- 閾値・値: `CALL_M`=300、`CALL_INTERVAL`=4（CaveIns.ts:47, 45）。
- 場所: CaveIns.ts:callHelp:247-263 / drawnByMemory:234-241
- 印（全体）: D
- 根拠: 読み別 — 聞き手の関係の記憶（C）。届く距離は呼び手の霧で縮む半径で、聞き手の耳・霧は使わない（聞き手の知覚を通らない。未分類）。接触記憶がない時は `null` を返し、「向かわない」と同じに扱う（263行）。入力欠如を既定の結果で代用する経路が実在（D）。

#### XC-08 閉じ込められた人の振る舞い（escapeStep / chooseEscape）
- 誰・何: 閉じ込められた個体の毎ティックの掘り方。
- 本人の入力: 本人の体力・道具・採掘の技能、学習の対策の選択（掘る・呼ぶ・力を残す。選択は範囲外）。
- 評価順序: `mode`（選択が有効な間のみ）が dig なら `DIG`、rest なら `REST`、それ以外は `STRUGGLE`。体力を引き、`digPower = base × clamp(energy/40, 0.2, 1) × (道具1.3) × (0.8 + 0.8×miner技能)` で体にかぶさった土砂 → 塞いでいる土砂の順に除く。`mode==='call'` は 4 ティックごとに `callHelp`。通れる（塞ぎ ≤ 0.2・かぶさり 0）になったら脱出。12 ティックごとに問題を考え直す。
- 閾値・値: `STRUGGLE`/`DIG`/`REST`（CaveIns.ts:36-38）、`PASSABLE`=0.2、`THINK_INTERVAL`=12。
- 場所: CaveIns.ts:escapeStep:188-228 / digPower:61-63 / chooseEscape:352-359
- 印（全体）: B
- 根拠: 掘る力の式は本人の体（C）。ただし掘り方ごとの力・体力の係数は固定の表（B）。いずれも世界の集計は読まない。全体は B。

#### XC-09 深い穴を避ける歩み・掘る先の除外（avoidCaves / shunsSpot）
- 誰・何: 「深い穴に近づかない」と決めた個体の歩みと、掘る先の除外。
- 本人の入力: 本人の `avoidCaveUntil`、世界の深い穴の一覧。
- 評価順序: `avoidCaveUntil <= tick` なら何もしない。`state.space.deepHoles`（`depth >= 2` の穴・洞窟の全部。毎ティック作り直し）を走査し、範囲内なら外へ、手前 150m で次の一歩が範囲に入るなら止まる。`shunsSpot` は掘る候補地（鉱脈）が深い穴の範囲内なら除外。
- 閾値・値: `DEEP`=2、`DANGER_M`=60（CaveIns.ts:53-54）、150m。
- 場所: CaveIns.ts:processCaveIns:146-147 / avoidCaves:310-323 / shunsSpot:326-334（呼び出し: SpatialMovement.ts:126、models/HumanBehavior.ts:300-301）
- 印（全体）: A
- 根拠: 世界のすべての深い穴を、知覚・記憶の有無に関係なく読む。穴の深さ `depth` は本人の見えるものではない。

#### XC-10 崩落の機会の数え（processCaveIns）
- 誰・何: 一度でも崩落を見た・経験した個体（`caveinTick >= 0`）の「崩落の問題」の値の更新。
- 本人の入力: 本人の位置、世界の深い穴の一覧。
- 評価順序: `caveinTick < 0`・閉じ込められ中・`(a.id + tick) % 12 !== 0` なら何もしない。深い穴の範囲+(350−60)m の内にいれば機会を数え、範囲内なら失敗として `noteChance(cavein, inside)`（本人の `caveinLevel` を更新）。
- 閾値・値: `NEAR_M − DANGER_M`、`CHANCE_INTERVAL`=12（CaveIns.ts:55-56, 144）。
- 場所: CaveIns.ts:processCaveIns:142-172（155-167）
- 印（全体）: A
- 根拠: 本人の問題の値の更新に、世界の深い穴の一覧（XC-09 と同じ）を読む。機会の数えは位相（A 時計位相）も含む。

#### XS-01 崩落の予兆の対策候補の点数（omen）
- 誰・何: 予兆に気づいた個体の対策候補の点。
- 本人の入力: 本人の種族・職・掘った穴の記録・各 `*Until`。
- 評価順序: `dug = species==='human' && (job==='miner' || dugWarned)`。`avoid_omen` = 実行中 0.1 / それ以外 0.6（固定）。`shore_up` = dug なら 0.7、そうでなければ 0.45。`stop_digging`（人間のみ）= 実行中 0.1 / dug 0.65 / それ以外 0.25。
- 場所: SpatialCountermeasures.ts:spatialCandidates:75-82
- 印（全体）: A
- 根拠: `dugWarned` が XC-03 の `nearestWarned`（世界の穴の `omen` を読む）を通る（A）。0.6 などは固定の定数（B）。人間だけの候補という種族の固定分岐あり（B）。

#### XS-02 閉じ込められた時の対策候補の点数（trapped）
- 誰・何: 閉じ込められた個体の対策候補。
- 本人の入力: 本人の体力 `fit = clamp(energy/100,0,1)`、かぶさった土砂 `trapped.pinned`。
- 評価順序: `dig_out` = 0.35 + 0.4×fit、`call_help` = 0.35 + 0.4×pinned、`save_strength` = 0.2 + 0.5×(1−fit)。
- 場所: SpatialCountermeasures.ts:83-90
- 印（全体）: C
- 根拠: すべて本人の体と本人にかぶさった土砂の量。

#### XS-03 崩落の経験の対策候補の点数（cavein）
- 誰・何: 崩落を見た・経験した個体の対策候補。
- 本人の入力: 本人の種族と職、各 `*Until`。
- 評価順序: `digs = human && miner`。`avoid_caves` = 実行中 0.1 / それ以外 0.65（固定）。`shore_up` = digs なら 0.6、そうでなければ 0.4。`stop_digging`（人間のみ）= 実行中 0.1 / digs 0.6 / 0.3。
- 場所: SpatialCountermeasures.ts:91-97
- 印（全体）: B
- 根拠: `avoid_caves` の 0.65 と各定数は個体の状態に依らない固定値。職・種族は本人の属性（C）。

#### XS-04 倒した獣の肉を拾う（processDrops: carcass）
- 誰・何: 仕留められた獣の体（肉）を、三種族の社会の者が拾う。落ちた荷は人間が拾う。
- 本人の入力: 本人の位置、`goodsReach`（本人の視界）。
- 評価順序: 落ちて 60 ティック超で傷んで消える。落として 2 ティック未満は拾えない。拾える距離（60m）内の候補のうち、`goodsReach` の内の者だけが気づく。最も近い者（同じなら id が小さい者）が全量を拾う。
- 閾値・値: `PICK_M`=60、`DROP_LIFE`=60（SpatialEvents.ts:35-36 付近）。
- 場所: SpatialEvents.ts:processDrops:162-203 / leaveCarcass:150-155
- 印（全体）: B
- 根拠: 拾う者の選別は本人の視界と距離（C）。傷んで消える期限は固定の経過時間（B）。全体は B。

---

### 5. 抗争（ConflictAndCommunityEngine）

#### XK-01 抗争の判定の枠
- 誰・何: 世界で、抗争の判定を行うか、判定の対象になる人。
- 本人の入力: なし（世界の値）と、各個体の `job`・`species`。
- 評価順序: `humans = state.agents.filter(isWorkingHuman)`（人間、または職のある社会の者）、`members = isSocialBeing && inEconomyScope`。`members.length === 0` なら終了（組織の見直しだけ）。`tick % 20 === 0` の時だけ `forEachEconomy` で抗争を判定。`hasLocalEconomies` は常に false（LocalEconomy.ts:196-201 の `syncLocalEconomies` が毎回 false にする）ので、実際には経済の入れ替えは起きず、`local = humans`（全員）で1回だけ判定される。
- 閾値・値: `CONFLICT_CHECK_INTERVAL`=20（data/conflictsAndCommunities.ts:25）。
- 場所: ConflictAndCommunityEngine.ts:processConflictsAndCommunities:58-87 / processConflicts:91-101 / LocalEconomy.ts:forEachEconomy:151-160
- 印（全体）: A
- 根拠: 世界時計（tick % 20）と、世界の全員の一覧。抗争は世界のゲートで、個体の意思決定ではない。

#### XK-02 火種の溜まり【既知】
- 誰・何: 4種類の抗争（`mining_skirmish`・`faction_strife`・`salt_riot`・`tidepool_duel`）ごとに1つの数値（火種）。1 に達すると、相手・場所・潮がそろえば抗争が起きる。
- 本人の入力: なし。火種は個体の入力ではなく、世界の状態 `state.conflictFuse` に1つだけ。
- 評価順序・読み書きの場所（すべて）:
  - 定義: models/WorldState.ts:259（型）、:424（初期値 `{0,0,0,0}`）。
  - 溜める・判定: ConflictAndCommunityEngine.ts:fuseLit:104-111 — `conflictFuse[type] = min(1.5, 前 + CONFLICT_FUSE_RATE[type] × cause × 1)`（`peace = 1` は定数。`PEACE_FUSE_FACTOR`=0.3 は読まれていない）を行い、`>= 1` なら true を返す。
  - 溜める呼び出し（原因の強さ `cause`）: tryMiningSkirmish:167 `sight ? 0.2 + competition : 0`（XK-04）／ tryFactionStrife:211-215 `海派・山派が両方いれば 0.4 + 4・海・山/n²、いなければ 0` ／ trySaltRiot:270 `富める者が1人以上かつ貧困層 ≥ 4 なら 貧困層人数/2.5、でなければ 0` ／ tryTidepoolDuel:323 `min(3, 決闘に応じる者の人数/2)`。係数 `CONFLICT_FUSE_RATE` = 0.25/0.5/0.1/0.2（data/conflictsAndCommunities.ts:35-40）。
  - 0 に戻す: recordConflict:123（起きた種類だけ）。
  - 鎮める: OrganizationSystem.ts:513-516 — 調停教（`temple_mediation`）がある組織の見直しごとに、`economyOfTerritory(state, t).conflictFuse` の4つすべてに ×0.85。`t.economy` は常に null（LocalEconomy.ts:196-208）なので `state.conflictFuse` そのもの。
  - LocalEconomy.ts:39-40, 54 は `conflictFuse` を街ごとの経済の入れ替えの対象に含めているが、経済が常にないため街ごとには分かれない（XK-01）。コメント（ConflictAndCommunityEngine.ts:75）の「火種も街ごとに溜まる」は、現行では成り立たない。
  - MissionSystem.ts:15 の「火種」は、課題の破綻がもたらす反抗思想を指すコメントの比喩で、`conflictFuse` を読み書きしない。
- 判断への効き: 4種類それぞれについて「抗争が今回起きうるか（`lit`）」の門。`lit` と他の条件（干潮、行為者の有無、組の成立、4人以上の貧困層など）がそろわなければ起きない。起きなければ火種は溜まったまま（減衰なし。0 になるのは `recordConflict` と調停教だけ）。
- 閾値・値: 1（発火）、1.5（上限）、0.85（調停教）。
- 場所: 上記。
- 印（全体）: A
- 根拠: 世界で1つの共有プール（世界全体の4つの数値）。個体は火種を知覚も記憶もしていない。原因の強さは世界の人数・分布（XK-04, XK-07〜XK-09）から入る。XK-01 のとおり経済の分割は実質無効。

#### XK-03 鉱山の小競り合いに加わる者（miners）
- 誰・何: `humans` のうち鉱夫として候補に入る者。
- 本人の入力: 本人の `job`・`w[2]`（強欲）・鉱脈の噂の記憶。
- 評価順序: `a.job !== null && 職の behavior === 'market' && (a.w[2] > 0.3 || followsVeinRumor(a))`。`followsVeinRumor` = `recalledVeinTarget !== null`（本人の記憶 `knownMemories.vein` が使える状態）。鉱脈の噂は、本人の目に入る鉱脈（deedSee×3=450m）があれば node を引く。
- 閾値・値: `MINING_W3`=0.3（ConflictAndCommunityEngine.ts:51）。
- 場所: ConflictAndCommunityEngine.ts:tryMiningSkirmish:155-161 / InformationPropagation.ts:followsVeinRumor:424-426 / recalledVeinTarget:409-421
- 印（全体）: C
- 根拠: 本人の職・本人の `w[2]`・本人の記憶。職の `behavior` は職の表（固定）だが本人の職と組。

#### XK-04 奪い合いの場の見え方（skirmishSightOf）
- 誰・何: 鉱夫の1人 a から見た奪い合いの場（激しさと相手）。
- 本人の入力: 本人の目に入る鉱脈、本人が知覚している他の鉱夫。
- 評価順序: `veinsSeen = veinsInSight(a).length`（deedSee×3=450m 以内の鉱脈の数）が 0 なら null。`rivals = miners のうち a でなく perceivesPerson(a, o) の者`、強欲の強い順（`greedier`: 他者の `w[2]` の降順、同じなら id 昇順）。rivals が空なら null。`competition = min(2, (1 + rivals.length)/veinsSeen)`。
- 閾値・値: 上限 2（MiningSkirmishSense.ts:42）、`deedSee`=150m（informationChannels.ts:187）。
- 場所: MiningSkirmishSense.ts:skirmishSightOf:37-43 / greedier:34 / VeinSight.ts:veinsInSight:10-15
- 印（全体）: A
- 根拠: 読み別 — 目に入る鉱脈（C。距離だけの定義）、`perceivesPerson`（C）。並べ替えが他者の内部値 `w[2]`（A）。相手 `b = rivals[0]`（XK-07 で使われる）は「知覚した鉱夫のうち w[2] が最大の者」で、本人はその w3 を知覚できない（【既知2】の一部）。

#### XK-05 奪い合いの行為者選び（skirmishActor）【既知】
- 誰・何: 世界でこの判定ごとに1人だけ選ばれる「行為者」。
- 本人の入力: なし（世界の鉱夫の一覧と各人の w3 の順序）。
- 評価順序: `[...miners].sort(greedier)`（MiningSkirmishSense.ts:50）で世界の鉱夫を強欲の強い順（他者の `w[2]` 降順、同じなら id 昇順）に並べ、先頭から順に `skirmishSightOf`（XK-04）を呼び、最初に null でない者を行為者とする。誰も該当しなければ null（火種を溜めず、起きない）。
- 判断への効き: (1) 起きるか（`sight` が null なら `cause = 0` で火種が溜まらず、`!sight` で終了）。 (2) 激しさ（`competition`）が火種の足し分に入る（XK-02）。 (3) 行為者 a と相手 b（`rivals[0]`）の決定（XK-07）。強欲の大きい鉱夫が優先され、他の条件が同じなら id の小さい者が行為者になる。1回の判定で行為者は1人だけ。
- 読まれる場所: MiningSkirmishSense.ts:34（`greedier` の定義、`y.w[2] − x.w[2]`）、:40（相手の並べ替え）、:50（行為者の走査順）。呼び出し: ConflictAndCommunityEngine.ts:165。
- 閾値・値: なし（順序のみ）。
- 場所: MiningSkirmishSense.ts:skirmishActor:49-55
- 印（全体）: A
- 根拠: 「どの鉱夫が最初に見られるか」が、世界の全鉱夫の `w[2]`（他者の内部値）の相対順位で決まる。個体は自分の順位を知らない。

#### XK-06 小競り合いの発火の条件
- 誰・何: 鉱山の小競り合いが起きるか。
- 本人の入力: なし（火種・世界の潮位・行為者の有無）。
- 評価順序: `lit = fuseLit(..., sight ? 0.2 + competition : 0)`。`!lit || !lowTide || !sight` なら終了。`lowTide = tideLevel < 0.45`。
- 閾値・値: `LOW_TIDE`=0.45（ConflictAndCommunityEngine.ts:49）。
- 場所: ConflictAndCommunityEngine.ts:tryMiningSkirmish:164-169 / processConflicts:96
- 印（全体）: A
- 根拠: 世界の共有火種（XK-02）と世界時計の潮位（0.3 節）。行為者の知覚（XK-04/XK-05）が通っても、起きるかはこの2つで決まる。

#### XK-07 小競り合いの勝敗と結果
- 誰・何: 行為者 a と相手 b（知覚した鉱夫で w3 最大の者）の勝敗。
- 本人の入力: 両者の `energy`・`w[2]`・`wealth`。
- 評価順序: `power(x) = energy + w[2]×30 + min(20, wealth/5)`。`power(a) >= power(b)` なら a が勝ち（同点は a）。敗者の富の 30% が勝者へ。敗者は `saltLevel +20`、`sufferCombatAttrition(15)`、`holdGrudge`。
- 閾値・値: 30、20、/5、0.3、+20、15（ConflictAndCommunityEngine.ts:178-188）。
- 場所: ConflictAndCommunityEngine.ts:tryMiningSkirmish:170-196
- 印（全体）: A
- 根拠: 両者の内部値（w3・富・体力）を世界が比べて勝敗を決める。双方の知覚・記憶には依らない。

#### XK-08 拝海派 vs 仰山派（tryFactionStrife）
- 誰・何: 人間の抗争の1つ。組と被害の対象。
- 本人の入力: 各人の `w[1]`・`heritage`・位置・`job`。
- 評価順序: `sea = w[1] > 0.55 || heritage > 0.3`、`mountain = (sea でなく) w[1] < −0.55 || heritage < −0.3`。火種の原因 = 両派がいれば `0.4 + 4・海・山/n²`（n は人間の総数）。`!lit` か片方が空なら終了。`sea` の順に、`mountain` の中で「0.15 以内にいて、かつ（`pushOverPull(s.w, x.w)` または `s.heritage × x.heritage < 0`）」を満たす最初の者を探し、見つかった組を `pair` とする（`proxyWar` は常に false）。`participants` = 各側の `pair` から 0.2 以内の者を最大3人ずつ。`mercenaries` = 人間全体のうち傭兵か守りの契約を結んだ団員。`suppressed = mercenaries.length > 0`。`destroyHeld('gloves', 1または2)`・`('tool', …)`・`('weapon', 1)`（`state.agents` の配列の先頭から所持者を探して壊す）。参加者は体力 −6/−12（÷闘う力）、鎮圧なら反抗思想 −20、そうでなければ恨み。傭兵は最大3人が +3 の富。
- 閾値・値: `FACTION_HERITAGE`=0.3、`wGap`=0.55、0.15、0.2（ConflictAndCommunityEngine.ts:53, 199-202, 223, 233）。
- 場所: ConflictAndCommunityEngine.ts:tryFactionStrife:198-259 / Trade.ts:destroyHeld:556-566 / WForces.ts:pushOverPull:116-119
- 印（全体）: A
- 根拠: 火種の原因は世界の人数の分布（A）。組の選択は両者の実際の `w` を世界が比べる（他者の内部値。A）。鎮圧の有無は人間全体に傭兵が1人でもいるか（位置・知覚に依らない世界の存在判定。A）。壊される品は、組とは無関係に `state.agents` の配列順で最初の所持者から（A。誰の品かは被害者の位置・参加と無関係）。

#### XK-09 塩一揆（trySaltRiot）
- 誰・何: 貧困層が氷室銀行（富裕層）を襲う。
- 本人の入力: 各人の `wealth`・`noise`・`satiety`・`w[0]`・`rebellion`・組織の所属。
- 評価順序: `poor` = `wealth < 8 && noise >= (satiety < 30 ? 25 : 33) && w[0] > 0.22`。`rich` = `wealth >= max(26, 人間の平均富 × 1.8)`。`hasTargetWealth = rich.length >= 1`。火種の原因 = `hasTargetWealth && poor >= 4 ? poor.length/2.5 : 0`。`!lit || poor < 4 || !hasTargetWealth` で終了。`guards` = 傭兵と契約団員の数。`fury = Σ_poor ((rebellion + noise)/100 + (下層の採掘団に組織されていれば 0.5))`。`success = fury > guards×2 + 2`。成功なら富裕層の富の 30% ずつを集め、貧困層に均等配分、反抗思想 −25。失敗なら `rebellion + noise` が最大の者（首謀者）が `saltLevel=100`・`energy=0`、像が立つ、貧困層の反抗思想 −10。
- 閾値・値: 8, 25/33, 0.22, 26, 1.8, 4, 2.5, 2, 0.5, 0.3（ConflictAndCommunityEngine.ts:263-299）。
- 場所: ConflictAndCommunityEngine.ts:trySaltRiot:261-313 / OrganizationSystem.ts:isOrganizedPoor
- 印（全体）: A
- 根拠: 平均富・富裕層の存在・衛兵の数・貧困層の人数と怒りの総和（`rebellion`/`noise` は他者の内部値）という世界の集計で成否が決まる。貧困層の者が富裕層の存在や衛兵の数を知る経路はない。

#### XK-10 潮だまりの決闘（tryTidepoolDuel）
- 誰・何: 恨みを抱えた者どうしの決闘。
- 本人の入力: 各人の `grudgeUntil`・`w[3]`・`noise`・`energy`・`w[0]`・`scaleCharge`。
- 評価順序: `duelists = grudgeUntil >= tick || w[3] > 0.65`。火種の原因 = `min(3, duelists.length/2)`。`!lit || !lowTide || duelists < 2` で終了。`pickPair`: `noise` の大きい上位2人（同じなら id 昇順）。勝敗 `power = energy + w[0]×30 + scaleCharge×0.25`（`a` 優先）。勝者 `noise −30`、敗者 `noise −15` と体力 −30（÷闘う力）、両者の `grudgeUntil=-1`。
- 閾値・値: 0.65、3、2、30、0.25、−30/−15（ConflictAndCommunityEngine.ts:320-333）。
- 場所: ConflictAndCommunityEngine.ts:tryTidepoolDuel:315-342 / pickPair:142-148
- 印（全体）: A
- 根拠: 決闘の相手は世界の全員の `noise` の順位で決まり、2人の距離・互いの知覚を条件にしない。潮は世界時計。勝敗は両者の内部値を世界が比べる。

---

### 6. 反逆・襲撃・不満

#### XR-01 反逆者になる（processRebellionAndAttacks の前段・WorldAgent.triggerRebellion）
- 誰・何: 山の民・海の民の個体が反逆者になる。
- 本人の入力: 本人の `isRebel`・`rebellion`・種族。
- 評価順序: `species が highlander か abyssal && !isRebel && rebellion >= 60` → `triggerRebellion`（`gainTransgression(26)`、山の民は `w[1] +0.65`・`w[2] +0.65`、海の民は `w[1] −0.75`・`w[0] +0.70`、`cycleState='stranded'`）。反逆者になったら `rebellion = 45`。
- 閾値・値: 60（WorldProcesses.ts:264）、45（267）、WorldAgent.ts:736-760 の係数。
- 場所: WorldProcesses.ts:processRebellionAndAttacks:262-268 / WorldAgent.ts:triggerRebellion:736-760
- 印（全体）: B
- 根拠: 発火条件は本人の値（C）。発火後の W の変化は固定の値・固定の方向で、個体の状態に依らない結果（B）。

#### XR-02 反抗思想の溜まり（AgentBehavior、範囲外ファイル）
- 誰・何: 山の民・海の民の毎ティックの反抗思想の蓄積と、別の発火経路。
- 本人の入力: 本人の `noise`・`strandedCycles`・`curiosity`・`conformity`・`rebellion`。
- 評価順序: 海の民で `noise > 52` なら `rebellion += (1 − conformity)×0.70`、山の民で `strandedCycles > 0 || curiosity > 0.70` なら `+= (1 − conformity)×0.50`。`rebellion >= 65` なら `triggerRebellion`。
- 場所: models/AgentBehavior.ts:105-114
- 印（全体）: C
- 根拠: 本人の身体・性格の値のみ。XR-01（60）との二重の発火の閾値（65 と 60）があり、先に当たった側で発火する。

#### XR-03 反逆者が襲うか・誰を襲うか
- 誰・何: 反逆者の同族への襲撃。
- 本人の入力: 本人の `isRebel`・`rebellion`・`attackCooldown`、本人が知覚している同族。
- 評価順序: `isRebel && rebellion >= 40 && attackCooldown <= 0` の個体について `rebelTarget`: 0.06 以内の同種族のうち `perceivesPerson(a, v)` を通った者の最寄り（同じなら id 昇順）。いなければ何もしない。
- 閾値・値: `ATTACK_R`=0.06（WorldProcesses.ts:232）、40、40（クールダウン）。
- 場所: WorldProcesses.ts:processRebellionAndAttacks:271-275 / rebelTarget:236-256
- 印（全体）: C
- 根拠: 本人の知覚した同族の最寄り。世界の一覧の先頭は選ばない（コメント 273 行どおり）。

#### XR-04 襲撃の結果と目撃者
- 誰・何: 襲撃の効果と、目撃者の鎮まり。
- 本人の入力: 目撃者本人の知覚。
- 評価順序: 被害者 `energy −12`（最小1）。海・山の民には `lastWoundTick`、海の民は `noise +6`、山の民は `etherealness +6`。襲撃者 `rebellion −15`、`attackCooldown=40`。目撃者: 0.09 以内の山の民・海の民のうち、襲撃者か被害者を `perceivesPerson` で知覚している者は `rebellion −8`。
- 閾値・値: 12, 6, 15, 40, 8, `WITNESS_R`=0.09（WorldProcesses.ts:233, 277-296）。
- 場所: WorldProcesses.ts:processRebellionAndAttacks:277-296
- 印（全体）: B
- 根拠: 目撃者の鎮まりは本人の知覚（C）。襲撃が当たった時の被害量・反動は固定の値で、被害者の状態・種族に依らない定数（B）。当たるかは XR-03 で決まり、当たれば必ず通る。全体は B。

#### XR-05 不満の溜まりと W・反抗思想への作用（processGrievance）
- 誰・何: 不満のある社会の者の見直し。
- 本人の入力: 本人の `grievance`・`conformity`。
- 評価順序: `isSocialBeing && grievance > 0 && a.id % 10 === tick % 10` の個体について、`g = grievance/100`、`w[2] −= 0.006×g`、`rebellion += 3×g×(1 − conformity)`、`grievance = grievance×0.985 − 0.05`。
- 閾値・値: `REVIEW_TICKS`=10、`FADE_PER_REVIEW`=0.015、`W3_DRIFT`=0.006、`REBELLION_PER_REVIEW`=3（Grievance.ts:21-27）。
- 場所: Grievance.ts:processGrievance:38-46
- 印（全体）: A（時計位相のみ）
- 根拠: 入力は本人の値のみ（C）。見直しの日が `id % 10 === tick % 10`（世界時計の位相）。

---

### 7. 見回り（Patrol）

#### XP-01 見回りの行き先（patrolAim）
- 誰・何: `behavior==='patrol'` の職（傭兵・衛兵）の昼の行き先（HumanBehavior.ts:413-421）。
- 本人の入力: 本人が見て覚えた場所の記憶 `a.spatial.seen`、本人が確かめに着いた記録 `patrolled`、本人の住まい `homeX/homeY`・位置。
- 評価順序: 本人が覚えている場所のうち、種類が 集落・市・施設・住まい・集まり（`PATROL_KINDS`）で、`remembers`（記憶が古くない）かつ住まいから `VISIT_M` 以内（受け持ち）のものを候補にし、確かめた時（見た時と着いた時の新しいほう）が最も古いものを選ぶ。同じなら今の位置から近い方、それも同じなら鍵 `key` の小さい方。候補がなければ住まい。
- 閾値・値: `VISIT_M`=1500m（Venues.ts:41）、`PLACE_MEMORY`/`PERSON_MEMORY`（space/Sight.ts:29-30）。
- 場所: Patrol.ts:patrolAim:41-56 / inCharge:36-38 / checkedAt:33
- 印（全体）: C
- 根拠: 本人の見えたものの記憶・本人が着いた履歴・本人の住まい。行き先の位置は記憶の位置そのまま。測定（`notePatrol`）は世界の `sight.scene` と比べるが、判断には戻さない。職の `behavior` が `patrol` かどうかは職の表（固定）。

#### XP-02 見回りの完了（patrolArrive）
- 誰・何: 見回り先に着いたとして確かめた時刻を覚える。
- 本人の入力: 本人の位置、記憶。
- 評価順序: `isAt`（60m 内）なら、忘れた場所の覚えを捨て、`patrolled[key] = tick` とする。
- 場所: Patrol.ts:patrolArrive:59-65
- 印（全体）: C
- 根拠: 本人の位置と記憶だけ。

---

### 8. 課題（MissionSystem）

（脅威・対立・不満へつながる課題の判断。火種との関係: 課題の破綻→不満（Grievance）→反抗思想という経路で XR-05 に入る。`conflictFuse` は読み書きしない。）

#### XM-01 見直しの日と資格
- 誰・何: 課題の見直しを行う個体。
- 本人の入力: 本人の `id`・年齢。
- 評価順序: `a.id % 10 === tick % 10` の個体だけ。`isAdultCitizen`（社会の者で `age/maxAge >= 0.2`）でなければ課題を消す。見直しごとに武具 0.5%・装具 0.6% の確率で壊れる。
- 閾値・値: `MISSION_REVIEW_TICKS`=10（MissionSystem.ts:94）、`FERTILE_START_RATIO`=0.2（data/worldConstants.ts:91）、0.005/0.006（96-97）。
- 場所: MissionSystem.ts:processMissions:356-367 / reviewMission:370-405 / isAdultCitizen:118-123
- 印（全体）: A（時計位相のみ）
- 根拠: 見直しの日が世界時計の位相。他は本人の年齢（C）。壊れる確率は `rng`。

#### XM-02 課題の候補と差し迫り具合（perceiveMissions）
- 誰・何: 大人の社会の者が、いま差し迫った課題を知覚する。
- 本人の入力: 本人の `priceSeen`（覚えている値段）・`wealth`・`satiety`・`w`・`saltLevel`・`noise`・`etherealness`・所持品の有無・職・`grudgeUntil`・種族。
- 評価順序: 候補ごとに差し迫り具合を算出。 食費: `purchasedFoodShare`（大人の社会の者なら 1）> 0 なら `urgency = clamp(1 − wealth/目標,0,1) × (satiety<40 ? 1.5 : 1) × (0.6 + 0.6×w4)`、目標 = 1日の食費 × 3日分。 診療代 `saltLevel >= 25` → 0.9（固定）。 霧水 `noise >= 50` → `(noise/100)×(0.6 + 0.4×max(0, −w2+0.5))`。 手袋 `!hasGloves` → `0.3×(0.5+w3)`。 防護具 `!hasGear` かつ露出 > 0.05 → `0.25 + 0.7×露出`。 道具 `!hasTool` かつ職が field/workshop → `0.4×(0.5+w1)`。 武具 `!hasWeapon` かつ `threatened`（傭兵・恨みがある・海の民）→ `0.45×(0.5+w1)×(false ? 1.5 : 1)`。最大のものを選ぶ。
- 閾値・値: `MIN_URGENCY`=0.25、`FOOD_RESERVE_DAYS`=3、0.9、`SALT_CURE_FEE`=3（MissionSystem.ts:84, 99, 112, 147）。
- 場所: MissionSystem.ts:perceiveMissions:128-170
- 印（全体）: B
- 根拠: ほぼ本人の身体・所持・記憶した値段（C）。ただし (1) 診療代の差し迫りは 0.9 の固定値（B）、(2) 海の民は `threatened` が常に true（種族の固定。武具の課題が出るのは `species==='abyssal'` の固定規則、165行。B）、(3) `(false ? 1.5 : 1)`（167行）は常に 1（戦乱の倍率の分岐が定数 false。B）。

#### XM-03 課題の選択と乗り換え
- 誰・何: 課題を引き受けるか・乗り換えるか。
- 本人の入力: XM-02 の候補、本人の現在の課題。
- 評価順序: `top.urgency >= 0.25` かつ（課題なし、または `top.kind !== current.kind && top.urgency > current.urgency×1.5`）なら新しい課題を引き受け、期限は `clamp(240 − 160×urgency, 80, 240)` ティック後。同じ種類なら目標と差し迫りを更新。
- 閾値・値: 1.5、80/240（MissionSystem.ts:388, 396）。
- 場所: MissionSystem.ts:reviewMission:383-402 / startMissionByDesire:411-428 / isMissionObsolete:182-199
- 印（全体）: C
- 根拠: 本人の候補と本人の課題だけ。欲求からの課題 `startMissionByDesire` は期限が最大の固定（240）で `fromDesire`。

#### XM-04 課題の手段（chooseRoute）
- 誰・何: 道具・手袋の課題で、買うか作るか。
- 本人の入力: 本人の `w[3]`・`w[2]`、作り方の記憶、近くで作り方を知る者への問い。
- 評価順序: `kind` が tool か gloves で `w[3] > 0.5 && w[3] > w[2]` のとき、`knowsRecipe`（本人の記憶）か、`askForRecipe`（近くの者に尋ねる）に成功して `knowsRecipe` になれば 'make'。それ以外は 'buy'。
- 閾値・値: 0.5（MissionSystem.ts:174）。
- 場所: MissionSystem.ts:chooseRoute:173-179 / InformationSituations.ts:askForRecipe:217-（範囲外）
- 印（全体）: A
- 根拠: 本人の `w`・記憶は C。ただし `askForRecipe` が、教える者の候補を `o.w[1] <= -0.3` で除外する（InformationSituations.ts:224。他者の内部値 `w[1]`）。範囲外ファイルの読みだが、この判断の経路に入るので記載。

#### XM-05 課題の進行・助けを求める・期限切れ（advanceMission）
- 誰・何: 課題の1回の見直しでの進み方。
- 本人の入力: 本人の手元の材料・富・課題の経過。
- 評価順序: 'make': 進み +0.125、1 に達したら材料 1 を使い（手元になければ失敗）、`trialRecipe` が通れば道具/手袋を得る。'buy': 食費・診療代は富が目標以上なら達成。それ以外は `tryBuy`（`buyGood`）で成功なら達成。`tick − since >= 60` で一度だけ `callForHelp`（骨笛。応えた者がいれば塩貨を受け取る。応え手の判断は範囲外）。期限 `tick >= deadline` で失敗: `noise +10`、`missionFailRate` の移動平均を更新、`fromDesire` でなければ `addGrievance(18 × clamp(urgency, 0.3, 1.5))`。達成なら `easeGrievance(4)`。
- 閾値・値: `STUCK_TICKS`=60、`MAKE_TICKS`=80、`GRIEVANCE_PER_EXPIRED`=18、`GRIEVANCE_EASED_PER_SUCCESS`=4、`FAIL_RATE_SMOOTHING`=0.3（MissionSystem.ts:101-114）。
- 場所: MissionSystem.ts:advanceMission:287-353 / callForHelp:225-244
- 印（全体）: C
- 根拠: 本人の手元・富・経過時間。`buyGood`/`answerVoice` 側は範囲外（読んでいない）。

---

### 9. 信念型ミッション（BeliefMissions）

#### XBM-01 信念型ミッションの起こし方（熱量の溜まり）
- 誰・何: 組織に属する社会の者。
- 本人の入力: 本人の `zeal`・`zealCharge`・`orgId`、組織の信条、組織が特異点の最中か。
- 評価順序: `orgId !== null && isSocialBeing && a.id % 10 === tick % 10`。組織が見つからない・信条がなければ課題を消す。課題がなければ `zealCharge += 0.12 × zeal × (組織が特異点の最中 ? 2 : 1)`、1 に達すれば 0 に戻して `chooseKind`（XBM-02）で課題を起こす。
- 閾値・値: `BELIEF_REVIEW_TICKS`=10、`MISSION_CHARGE`=0.12（BeliefSystem.ts:49, 52）。
- 場所: BeliefMissions.ts:processBelief:48-78 / BeliefSystem.ts:singularityOfOrg:92-94
- 印（全体）: A
- 根拠: 世界の特異点の有無（`state.singularities` から組織 id で探す。本人は知らない）が熱量の溜まる速さを2倍にする（A）。見直しの日は世界時計の位相。他は本人の熱量（C）。

#### XBM-02 信念型の課題の種類（chooseKind）
- 誰・何: どの課題が出るか。
- 本人の入力: 組織の信条、世界の tick、本人の id。
- 評価順序: `(floor(tick/10) + a.id) % 2 === 0` なら 'preach'、そうでなければ信条ごとの固有課題（法典化型→codify、全買収型→buy、純化型→purge、加速型→vanguard）。
- 場所: BeliefMissions.ts:chooseKind:81-84
- 印（全体）: A
- 根拠: 世界時計と id の偶奇で 説く／固有 が交互に出る台本（B 相当）。本人の状態・知覚を読まない。世界時計の入力を含むので A。

#### XBM-03 説く（preach）
- 誰・何: 説く者が、いま知覚している非構成員を説き、聞く側の考えが寄る。
- 本人の入力: 説く者の知覚（`perceivesPerson`）、聞く側の推量 `guessOf(target, 説く者の id)` と聞く側の `w`。
- 評価順序: 続けて説く相手は、同じ組織でなく、距離 `deedSee×0.6`(90m) 内で、いま知覚している間だけ。そうでなければ `nearestNonMember`（知覚している最寄り）に替える。聞く側の推量があれば `wForce(target.w, g)`。`push > pull` なら拒否。そうでなければ `creedPressure += zeal × pull`、推量へ `w` が `0.03 × zeal × pull` ずつ寄る。`creedPressure >= 1` なら `joinOrg`。
- 閾値・値: `PREACH_PULL`=0.03（BeliefMissions.ts:43）、`near` = deedSee×0.6。
- 場所: BeliefMissions.ts:advance:91-128 / nearestNonMember:203-223
- 印（全体）: C
- 根拠: 説く側の知覚と、聞く側本人の推量（聞く側の記憶）で決まる。聞く側の `w` を寄せる作用は説法の効果（結果）。

#### XBM-04 掟を刻む（codify）
- 誰・何: 法典化型の構成員。
- 本人の入力: 本人の位置、組織の領域。
- 評価順序: 組織の領域（`org.territoryId` の生きた領域）の半径内に本人がいて、課題を受けてから 30 ティック経てば、`engraveStele`。
- 閾値・値: `CODIFY_TICKS`=30（BeliefSystem.ts:51）。
- 場所: BeliefMissions.ts:advance:129-137
- 印（全体）: A
- 根拠: 領域の中心・半径（`t.x,t.y,t.radius`）は世界が構成員から計算した集計（XTE-04）で、本人の記憶ではない。

#### XBM-05 塩貨で味方につける（buy）
- 誰・何: 全買収型の構成員。
- 本人の入力: 説く者の知覚、本人の富、相手の富。
- 評価順序: `nearestNonMember(poorest = true)`: 90m 内で知覚している非構成員のうち `wealth` が最小の者。相手がいない・本人の富 < 2 なら何もしない。本人の富 −1、相手 +1、`creedPressure +0.5`、1 に達すれば `joinOrg`。
- 閾値・値: `BUY_COST`=1（BeliefMissions.ts:45）。
- 場所: BeliefMissions.ts:advance:138-154 / nearestNonMember:217
- 印（全体）: A
- 根拠: 相手の選択が他者の富 `o.wealth`（内部値）の最小。知覚している者の中からだが、富は知覚できる値ではない。

#### XBM-06 記録を焼く・道具を壊す（purge）
- 誰・何: 純化型の構成員。
- 本人の入力: 本人の位置、世界の記録の一覧、本人の道具。
- 評価順序: `state.infoRecords` から、今の文明紀の記録（結晶・塩像でないもの）で、本人から 90m 以内のものの最初の1つを焼く。なければ、道具があれば道具を1つ壊す。
- 場所: BeliefMissions.ts:advance:155-170
- 印（全体）: 未分類
- 根拠: 記録の発見が距離だけ（知覚・記憶を通らない）。世界の記録の一覧の先頭を読む。

#### XBM-07 境の先を切り拓く（vanguard）・結末
- 誰・何: 加速型の構成員、および全課題の結末。
- 本人の入力: 本人の `discoveryPeak`、課題の期限、組織の長。
- 評価順序: vanguard は `discoveryPeak > startValue` で達成。達成で `zeal +0.06`、期限切れで `zeal −0.04`、`addGrievance(3)`、特異点の最中なら長にも `addGrievance(1.5)`。
- 閾値・値: `ZEAL_ON_SUCCESS`=0.06、`ZEAL_ON_FAILURE`=0.04、`FAILURE_GRIEVANCE`=3、`LEADER_FAILURE_GRIEVANCE`=1.5（BeliefSystem.ts:43-47）。
- 場所: BeliefMissions.ts:advance:171-193
- 印（全体）: C
- 根拠: 本人の到達深度と本人の期限。長への不満の付与は結果の書き込み（他者の状態の更新）。特異点の有無は結果の分岐（XBM-01 と同じ世界の状態を読む）。

---

### 10. 領域（TerritorySystem）

領域は世界が個体の住まいから計算して作り、結果（`territoryId`）を個体に書き込む。個体が領域を知覚・記憶する経路はなく、後続の判断（組織・信念・経済）が `a.territoryId` を読む。

#### XTE-01 見直しの時刻
- 誰・何: 世界で領域を見直す日。
- 本人の入力: なし。
- 評価順序: `tick % 50 === 25` の時だけ `reviewTerritories`。
- 閾値・値: `TERRITORY_REVIEW_INTERVAL`=50、`OFFSET`=25（data/territories.ts:11-12）。
- 場所: TerritorySystem.ts:processTerritories:72-75
- 印（全体）: A
- 根拠: 世界時計。

#### XTE-02 住民の所属
- 誰・何: 領域に住む社会の者（`isResident` = `isSocialBeing`）の所属。
- 本人の入力: 本人の住まい `homeX/homeY`。
- 評価順序: 全員の `territoryId` を一度 null にし、`id` 順に、生きた領域のうち住まいが領域の半径内で最も近い領域へ入れる。どこにも入らなければ未所属。領域の中心・半径は世界の計算値。
- 場所: TerritorySystem.ts:reviewTerritories:78-137（88-100）
- 印（全体）: A
- 根拠: 領域の中心・半径は世界が住民の重心・人数から更新する集計。個体が領域を覚えている・知覚しているわけではない。

#### XTE-03 集落が生まれる
- 誰・何: 未所属の住まいの集まりから集落ができる。
- 本人の入力: 各人の住まい、世界の共同体の所属（`state.communities` の `memberIds`）。
- 評価順序: 未所属が 6 人以上いる間、各人 s について、同じ共同体の構成員が 1 領域半径内に s を含め 2 人以上いて、その半径内の全員（`group`）が最大のものを核にする。`group.length >= 6` なら集落を作り、重心に置く。
- 閾値・値: `SETTLEMENT_FOUND_POP`=6（data/territories.ts:15）。
- 場所: TerritorySystem.ts:foundSettlements:139-207
- 印（全体）: A
- 根拠: 共同体の所属（他者の内部の所属）と全員の住まいの位置から世界が決める。

#### XTE-04 領域の成長・街・廃墟
- 誰・何: 領域の更新。
- 本人の入力: 領域の住民の住まい・人数。
- 評価順序: 人数 < 2 の見直しが 2 回続くと廃墟。そうでなければ中心が住まいの重心へ寄り、半径は人数の平方根で広がる。集落で人数 ≥ 60 なら街、街で人数 < 40 なら集落に戻る。
- 閾値・値: `RUIN_POP`=2、`TOWN_POP`=60、`TOWN_DEMOTE_POP`=40（data/territories.ts:17-20）。
- 場所: TerritorySystem.ts:updateTerritory:209-245
- 印（全体）: A
- 根拠: 人数の集計。

#### XTE-05 領域の合流
- 誰・何: 近づきすぎた領域が合わさる。
- 本人の入力: なし。
- 評価順序: 2領域の中心の距離 < `max(半径) × 0.6` なら人の多いほうへ合わさる。
- 閾値・値: `MERGE_RATIO`=0.6（TerritorySystem.ts:46）。
- 場所: TerritorySystem.ts:mergeTerritories:247-275
- 印（全体）: A
- 根拠: 領域の幾何と人数。

#### XTE-06 国の成立と解体
- 誰・何: 街が都になり国ができる。創立者の選出。
- 本人の入力: なし（領域の一覧、住民の評判）。
- 評価順序: 既存の国は都が街のままで、都のほかに領域が残る間続く。新しい国は人の多い街から、国の範囲内の他領域が 2 つ以上あれば成立。創立者は都の住民のうち `personRenown` が最も高い者。
- 閾値・値: `NATION_MIN_OTHER_TERRITORIES`=2（data/territories.ts:28）、`nationRange`。
- 場所: TerritorySystem.ts:reviewNations:277-349
- 印（全体）: A
- 根拠: 領域の数・幾何と、住民の評判の世界の順位。

---

### 11. 人型を成したばかりの山の民（HumanoidSense）

#### XH-01 向かう海の民の知覚（nearestPerceivedAbyssal）
- 誰・何: 人型を成したばかりの山の民が、触れに行く海の民を探す。
- 本人の入力: 本人の視界（`clearReach`、`perceivesPerson`）。
- 評価順序: `nearbyAgents` の候補のうち海の民で、距離 ≤ `clearReach(person)` かつ `perceivesPerson` を通った最寄りの者。
- 場所: HumanoidSense.ts:nearestPerceivedAbyssal:17-30
- 印（全体）: C
- 根拠: 本人の知覚。

#### XH-02 最後に見た場所の記憶（holdSeen / heldSeekPlace）
- 誰・何: 見た海の民の場所の記憶と、忘れる条件。
- 本人の入力: 本人の `seekX/seekY/seekSeen`。
- 評価順序: 知覚したら `seekX/Y` を相手の位置、`seekSeen = tick` に更新。`seekSeen < 0` なら null。知覚者がなく、記憶の場所の `touch` 内に着いたら忘れる（`seekSeen = -1`）。
- 場所: HumanoidSense.ts:holdSeen:33-37 / heldSeekPlace:40-47（呼び出し: models/NascentBody.ts:68-82、範囲外ファイルで結節・知覚した海の民・記憶の場所のうち近いものを選ぶ）
- 印（全体）: C
- 根拠: 本人の記憶と位置。結節は `veinsInSight`（目に入る結節）だけ（NascentBody.ts:57-59）。

---

### 12. 関係（Relations の敵対にかかわる部分）と WorldAgent の脅威・紛争の分岐

#### XRL-01 関係値（relationTo / relationToward）
- 誰・何: 本人から見た相手への関係値（正負。負が敵対）。
- 本人の入力: 本人の接触記憶 `a.contacts`（相手ごとの `influence`・`strength`・`refreshed`・`trust`）。
- 評価順序: 相手 id の記憶があれば `clamp(influence × 薄れた強さ × (0.5 + trust)/強さ上限 × 3, −1, 1)`、なければ 0。薄れた強さ = `strength × exp(−(tick − refreshed)/600)`。
- 閾値・値: `FADE_TICKS`=600、`CAPACITY`=8、`FADE_FLOOR`=0.05（Relations.ts:35-39）。
- 場所: Relations.ts:relationTo:153-157 / relationToward:160-164 / contactWeight:148-150
- 印（全体）: C
- 根拠: 本人の記憶のみ。

#### XRL-02 接触での記憶・W の寄り・離れ（noteContact）
- 誰・何: 会話・記録で相手を受け取った時の、相手についての記憶・引力斥力・W の動き。
- 本人の入力: 本人の推量 `guessW`（見聞きした手がかりだけで動く）、本人の `w`。
- 評価順序: 器（8人）に追加し、満杯なら最も薄れた記憶を押し出す。本人が知覚していた時だけ手がかり `cue` で推量を動かす。推量がなければ `s=0.5`、引力・斥力・重みは 0（W は寄らない）。あれば `wForce`・`calcAffinity`・`asymmetricInfluence` を本人の `w` と推量から計算し、`w` を推量へ `0.004 × influence × clarity` ずつ寄せる／離す。
- 閾値・値: `CONTACT_W_RATE`=0.004、`ASYMMETRIC_W`（重み行列）（Relations.ts:27-41）。
- 場所: Relations.ts:noteContact:62-145
- 印（全体）: C
- 根拠: 本人の推量と本人の `w`（相手の本物の `w` は読まない。コメント 58-61）。

#### XRL-03 領域どうしの関係の積み上げ（memoryDrift）
- 誰・何: 領域どうしの関係へ住民の記憶の集計を積む。
- 本人の入力: 両領域の住民の接触記憶。
- 評価順序: A の住民が B の住民について持つ `relationToward` の平均と、その逆の平均の平均を返す。
- 場所: Relations.ts:memoryDrift:183-191（呼び出し: OrganizationSystem.ts:831）
- 印（全体）: A
- 根拠: 2つの領域の全住民の記憶を世界が集計する（領域の住民名簿は XTE-02 の世界の計算）。個体の判断ではなく、領域間の関係値への入力。

#### XRL-04 薄れた記憶を捨てる（pruneContacts）
- 誰・何: 全員の薄れきった接触記憶の削除。
- 本人の入力: 本人の記憶の強さ。
- 評価順序: `tick % 20 === 9` の時、強さが 0.05 未満の記憶を捨てる。
- 場所: Relations.ts:pruneContacts:167-178
- 印（全体）: A（時計位相のみ）
- 根拠: 世界時計で全員が同じティックに整理する。値は本人の記憶の強さ（C）。

#### XWA-01 恨み（holdGrudge）
- 誰・何: 恨みの期限。
- 本人の入力: 本人の `conformity`。
- 評価順序: `grudgeUntil = tick + round(190 × (1.5 − conformity))`。
- 閾値・値: `GRUDGE_BASE_TICKS`=190（data/conflictsAndCommunities.ts）。
- 場所: models/WorldAgent.ts:holdGrudge:183-185
- 印（全体）: C
- 根拠: 本人の性格。

#### XWA-02 闘う力と紛争の消耗（combatPower / sufferCombatAttrition）
- 誰・何: 紛争・脅威の傷の軽減。
- 本人の入力: 本人の `survivalPower`・`vigor`・`hasWeapon`・種族。
- 評価順序: `combatPower = survivalPower × SPECIES_MIGHT[species] × (1 + VIGOR_COMBAT_BONUS×vigor) × (武具ありなら WEAPON_COMBAT_BONUS)`。傷 `energy −= amount / combatPower`、`lastWoundTick` を更新。
- 場所: models/WorldAgent.ts:combatPower:676-679 / sufferCombatAttrition:681-684
- 印（全体）: C
- 根拠: 本人の身体と種族の表（種族の固定値は本人の属性と掛け合わせ）。

---

### 13. 件数集計

（以下は entry の「印（全体）」行から機械的に数えた値。）

| 印 | 件数 | entry |
|---|---|---|
| A（時計位相のみを含まない） | 45 | XT-03, XT-06, XT-08, XB-01, XB-02, XB-04, XB-05, XB-06, XB-08, XB-10, XW-02, XW-04, XW-05, XD-01, XD-03, XD-05, XD-07, XD-08, XC-02, XC-03, XC-06, XC-09, XC-10, XS-01, XK-01, XK-02, XK-04, XK-05, XK-06, XK-07, XK-08, XK-09, XK-10, XM-04, XBM-01, XBM-02, XBM-04, XBM-05, XTE-01, XTE-02, XTE-03, XTE-04, XTE-05, XTE-06, XRL-03 |
| A（時計位相のみ。値の入力は本人のもの） | 5 | XW-01, XD-02, XR-05, XM-01, XRL-04 |
| A（シミュレーションから呼ばれない旧関数） | 1 | XW-06 |
| B | 11 | XB-07, XB-09, XB-11, XB-13, XD-06, XC-08, XS-03, XS-04, XR-01, XR-04, XM-02 |
| C | 25 | XT-01, XT-02, XT-04, XT-05, XB-12, XB-14, XW-03, XC-04, XC-05, XS-02, XK-03, XR-02, XR-03, XP-01, XP-02, XM-03, XM-05, XBM-03, XBM-07, XH-01, XH-02, XRL-01, XRL-02, XWA-01, XWA-02 |
| D | 2 | XT-07, XC-07 |
| 未分類 | 4 | XB-03, XD-04, XC-01, XBM-06 |
| 合計 | 93 | |

- 実際に判断を動かす A の合計（時計位相のみを含み、旧関数を除く）: 50
- 既知2件の位置づけ: XK-02（火種の溜まり）、XK-05（行為者選び。XK-04 の相手の選び `rivals[0]` を含む）はいずれも A。
- D の2件: XT-07（記憶の脅威の種類が読めない時 `kind=null → meat=0`）、XC-07（接触記憶がない時 `drawnByMemory = null` を「向かわない」で代用）。
- 未分類の4件: XB-03（他者の所持量を嗅覚として読む）、XD-04・XC-01（距離だけで気づく。知覚の判定を通らない）、XBM-06（距離だけで記録を見つける）。
- 範囲外の追えなかったところ: 学習サイクルが候補の点数から対策を選ぶ側、`answerVoice`・`broadcastSos`・`followInterpreter`、`wearPits`（崩落の発生条件）は読んでいない（0.5 節）。

---

# 第6節 学習・言語・情報

## 学習・言語・情報伝播・信頼・通訳・概念・獣語り・鈴守り・道教え・記録・W推量 の判断基準の棚卸し

対象: リポジトリ（main, HEAD 35dcc9c）。読み取りのみ、リポジトリは変更していない。
エンジン順序（SimulationEngine.step, 該当部のみ）: processMedicine(214) → processLearningCycle(216：評価の窓の見回り→飢え・発見→processNativeProblems) → processThreats(223) → processInformation(224：脅威目撃→鉱脈発見→会話→processRecordedMedia) → processTrustChecks(226) → processLearningExchange(229) → processConcepts(230：実体の効き→試しの終わり→見直し→概念の語り) → … → processLanguages(239)。

### 凡例と読み方の取り決め

- 印: A=本人が知覚・記憶できないものを読む（世界の集計・全体カウント・他者の内側〔w・知識・課題・不足〕・本人が知り得ない客観的真実・世界時計 tick%N）／B=台本・固定表・結果が個体状態と無関係に保証／C=自分の知覚・記憶・身体・履歴／D=入力が未定義・欠落（既定値で埋める）／未分類=理由を付す。
- 複数の読みがある時は「内訳」に読みごとの印を置き、「印(全体)」は D>A>B>C の優先で付けた。
- **自分の w の直読**（例: `a.w[1] <= -0.3` は話さない）は、他者の内側ではなく本人の内側なので C とし、内訳に「C(自己w)」と明記した。コード側も「他人のWは本人以外には見えない」（WInference.ts:3）としている。他者の w を直接読む箇所は下記では見つかっていない（SpeakerTrust・Relations の推量経路は guessW。ただし記録の authorW は L-114 参照）。
- **fidelity（客観的な正確さ）の直読**は A とした。SpeakerTrust.ts:6-8 が「客観的な fidelity は世界の側の劣化」と定義しており、本人が知覚できる量ではない（本人が感じるのは clarity／確信 confidence）。
- **isPacketCurrent（state.tick − packet.originTick ≦ memoryTicks）**は、世界時計と出来事の起きた時刻（originTick。聞いた時刻ではない）の差なので A 寄りの読みとして内訳に「A(世界時計−発生時刻)」と書いた。
- 乱数: hash01 / spaceHash（id と tick のハッシュ）は「未分類(擬似乱数)」。個体の知覚でも記憶でもなく、他者の内側でも集計でもない。
- 聞き取りの到達ゲート（聞き手の noise・種族・水中・言語習熟 × 話し手の様式）は、聞き手本人の身体が決める物理ゲートとして C とし「C*」と注記した。
- *Meter.ts・state.*counts 由来の値を判断が読む箇所（印A候補）: 担当ファイルを通読した範囲では**見つからなかった**。bumpInfoLearn / noteCausal / noteWI / bump / meterOf / noteVoice / noteSand / compareOn などは書き込み・比較の測定専用で、返り値が判断に戻っていない（someoneSpeaks・noteUnmediated・InterpreterMeter 経路・SpeakerTrust の actedOn も測定のみ）。`state.learning.stats`・`speciesSociety.*` も加算のみ。

---

### 1. LearningCycle（失敗と改善のサイクル）

#### L-01 問題に出くわした時の入口ゲート（encounterProblem）
- 誰の・何: 社会的存在3種族（owner）。失敗・飢え・生理の失敗に直面して「仮説を引き出すか立てるか」を決める入口。
- 入力: 本人の記憶（L.nextTrialTick[unit]）、世界の開いた評価台帳（lw.openEvals から ownerId/subjectId/unit が自分のものを探す＝自分の試行の記録）。
- 順序: ①lw.enabled && isSocialBeing(owner) 偽なら return（LearningCycle.ts:214）→ ②ベクトル作成と rememberProblem（217-219：先に記憶に積む）→ ③tick < nextTrialTick[unit] なら return（220）→ ④同じ (owner,subject,unit) の開いた評価があれば return（221）。
- 値: nextTrialTick は runHypothesis(283) で tick+max(10, round(window/4))、解決不能時(246) で tick+BASE_WINDOW[unit]（BASE_WINDOW は 55-85 行の固定表）。
- 位置: LearningCycle.ts:encounterProblem:205-221
- 印(全体): C。根拠: 自分の nextTrialTick と自分の開いた評価（世界台帳だが自分の試行記録）。

#### L-02 問題ベクトルの作成（subject＝自分の時）
- 誰の・何: 問題を抱える本人。問題の「見え方」ベクトル（31成分）を作る。
- 入力: 身体（energy, satiety, saltLevel, etherealness, exposureLevel, larder, spatial.*Level, getZone()）、本人の履歴（lastWoundTick/lastThreatHitTick から60tick内なら傷）、native なら nativeSurface。
- 順序: hurt→wound→salt/mist/hunger（native なら0）→ns→各 spatial 成分 → 単位成分を最低0.25に立てる(130) → zone(131-134) → provider(135) → 構造4成分(136-148)。
- 値: 傷の窓60tick(103)、band は25刻み上限0.75(72)、hunger=(40−satiety)/40(109)、構造: 0.6/0.4/0.5/ load÷3 +0.4/ conditions−1 ÷3 等(139-148)。LearningVectors.ts。
- 位置: LearningVectors.ts:problemVectorOf:95-150
- 印(全体): D。内訳: 身体・履歴 C／ctx.load の既定 `seen.load ?? 0`（LearningCycle.ts:217。飢え・生理・曝露・空間の失敗では呼び出し側が load を渡さず、競合型成分 v[STRUCT_CONTENTION] は常に 0＋untreated のみ）= D（入力欠落を既定0で埋める）／ctx.foodPerHead は subject.larder 由来(217) C／STRUCT_CHAIN 内の turbidityAt は L-04。

#### L-03 問題ベクトルの作成（subject≠owner＝治療者が患者を見る時）
- 誰の・何: 治療者（provider=true）が、治せなかった患者の問題ベクトルを自分の仮説の「問題」として記憶する。
- 入力: **患者の**身体（energy, satiety, salt/etherealness, exposureLevel, spatial.*, 患者の lastWoundTick, 患者の位置の zone）。
- 順序: Medicine.ts:404 encounterProblem(h, p.a, …, true, {noSupply, load}) → problemVectorOf(state, subject=患者,…)（LearningCycle.ts:217-218）。知覚判定はない。
- 位置: LearningCycle.ts:encounterProblem:217-218 / LearningVectors.ts:problemVectorOf:95-150 / 呼び出し Medicine.ts:404
- 印(全体): A。根拠: 治療者が患者の内部値（satiety・saltLevel・energy 等）を知覚の確認なしに直読している。noSupply は治療者自身の供給状態（C）、load は L-28 参照。

#### L-04 構造「連鎖型」成分の場所の濁り（turbidityAt）
- 誰の・何: 問題ベクトルの STRUCT_CHAIN 成分に足す、場所の濁り。
- 入力: 世界の分解者層 state.ecosystem.decomposer の (subject.x, subject.y) の濁り値。
- 順序: 148行: clamp((conditions−1)/3 + 2×turbidityAt(...), 0, 1)。
- 位置: LearningVectors.ts:problemVectorOf:148
- 印(全体): A。根拠: 生態系の分解者層の濁りの客観値を係数2で直読（本人が知覚した量ではない）。この成分は dominantStruct → 概念の動機の型(L-46)にも流れる。

#### L-05 似た問題の仮説の照合（matchHypotheses）
- 誰の・何: owner が、いまの問題ベクトルを自分の仮説の「問題」と照合する。
- 入力: 自分の仮説群(L.hypotheses)、自分の effectiveIntellect。
- 順序: provider 一致のもののみ(185)→ 単位が違えば構造照合（intellect ≧ STRUCT_MATCH_INTELLECT）の人だけ(187)→ S=(1+cos)/2 ≧ MATCH_THRESHOLD で採用(189)→ 信頼度降順・類似降順・id 昇順(191)。
- 値: MATCH_THRESHOLD=0.75、STRUCT_MATCH_INTELLECT=0.3（LearningVectors.ts:32,34）。重みは表層(1−0.5知性)/構造(0.5+1.5知性)(52-56)。
- 位置: LearningCycle.ts:matchHypotheses:176-192
- 印(全体): C。

#### L-06 引き出す仮説か立て直しか（信頼度の閾値）
- 誰の・何: owner が、一致した仮説を使うか外れとして次の要因へ替えるかを決める。
- 入力: 自分の仮説の信頼度 confidenceOf = (userOk+directOk+0.5×selfOnlyOk+prior)/(trials+1)(LearningCycle.ts:109-112)。
- 順序: matches があれば hit 計上→ matches[0] の信頼度 ≧ REVISE_CONFIDENCE で採用(235)、未満は「外れ」→ failed 要因集合(239)。
- 値: REVISE_CONFIDENCE=0.3(91)。
- 位置: LearningCycle.ts:encounterProblem:226-240
- 印(全体): C。

#### L-07 思いつける要因候補が尽きた時（解決不能の不満）
- 誰の・何: owner。候補 ranked を candidateCount で切り、外れていない最初の候補を選ぶ。無ければ不満を溜める。
- 入力: rankCandidates の結果（L-24〜L-30）、failed 集合。
- 順序: ranked.slice(0, candidateCount(intellect))(240)→ failed に無い最初(241)→ 無ければ unresolved++、addGrievance(owner,1)、nextTrialTick=tick+BASE_WINDOW(244-247)。
- 値: addGrievance 量1（固定）、BASE_WINDOW 表。
- 位置: LearningCycle.ts:encounterProblem:240-248
- 印(全体): C。

#### L-08 新しい仮説を立てる（窓の初期値と信頼度の事前値）
- 誰の・何: owner が仮説オブジェクトを作る。
- 入力: 自分の知性・自分の単位ごとの窓の履歴 L.windowByUnit。
- 順序: window = min(MAX_WINDOW, max(windowByUnit[unit], round(BASE_WINDOW×(1+intellect))))(114-116)、prior=0.5(264)。
- 値: MAX_WINDOW=960(86)、prior 0.5 は固定値。
- 位置: LearningCycle.ts:encounterProblem:249-270 / initialWindow:114
- 印(全体): C（prior=0.5 は固定の事前値だが個体状態に依存しないため内訳 B）。overall C。

#### L-09 仮説の実行と「前」の記録（runHypothesis）
- 誰の・何: owner が対策を実行し、評価の窓を開く。
- 入力: subject（治療者なら患者）の今のベクトル(rawVectorOf)、owner の対策実行結果。
- 順序: trials++ → nextTrialTick 更新(283) → before=rawVectorOf(subject)(286)→ executeCountermeasure(287)→ 'deferred' なら試行を取り消して持ち越す(288-292)→ 実行不能(false)なら unexecutable として即 settleHypothesis(…,false,'direct',1)(294-297)→ 成功なら OpenEvaluation を積む（watchSide = effectiveIntellect ≧ 0.35(313)、settleBy = tick+window×3(318)）。
- 値: WATCH_SIDE_INTELLECT=0.35(96)、SETTLE_WINDOWS=3(98)。
- 位置: LearningCycle.ts:runHypothesis:277-321
- 印(全体): A（provider の時）。内訳: subject=自分 C／subject=患者 A（患者の raw 身体値を知覚確認なしに読む。L-10）。

#### L-10 判定用ベクトル rawVectorOf / rawUnitValue
- 誰の・何: 前後比較に使う「いまの本当の値」。
- 入力: subject の satiety、salt/etherealness（band）、exposureLevel、spatial.*Level、native なら nativeUnitValue、傷は energy。
- 位置: LearningCycle.ts:rawVectorOf:324-333 / rawUnitValue:335-353
- 印(全体): C（subject=自分）／A（subject=患者。呼ぶ側が L-15 では知覚を確認してから呼ぶが、L-09(286) と L-15 の患者評価(521,540) では確認なし）。

#### L-11 前後比較の判定（judge）
- 入力: before/now ベクトル。
- 順序: 単位成分が IMPROVE_MARGIN 以上減れば improved(358)。watchSide なら指定成分(0-3,9,10,12-19)の増加が SIDE_EFFECT_MARGIN 超なら side(361-364)。
- 値: IMPROVE_MARGIN=0.1、SIDE_EFFECT_MARGIN=0.2(93-94)。
- 位置: LearningCycle.ts:judge:356-367
- 印(全体): C（引数は L-10 の値。呼び出し側の印に従う）。

#### L-12 評価の窓の見回り（reviewEvaluations）— 持ち主の見立て
- 誰の・何: 治療者・当人が窓の1/4経過・窓経過時に結果を見立てる。
- 入力: perceivesPerson(owner, subject)（本人の視界）、自分の仮説、経過 tick。
- 順序: 持ち主不在/仮説を忘れた→期限まで台帳に残す(498-503)→ physLost 計算(507)→ sees = self || perceivesPerson(509)→ 短期評価: age ≧ window/4 && sees で shortChecked(511-516)→ 窓経過で selfResult(529-559)。
- 値: 窓/4、settleBy。
- 位置: LearningCycle.ts:reviewEvaluations:491-559
- 印(全体): C。内訳: 知覚で待つ/見立てる C。physLost の `!subject`（byId=世界の名簿）は sees が真の時だけ結果に効く(531) C。

#### L-13 会えないまま期限が来た・患者が来なくなった時の「治ったと読む」
- 誰の・何: 治療者。
- 順序: lost（見失い or 期限まで会えず）なら ok = h.provider、ev.lostReadAsCured=h.provider（536-537）。
- 位置: LearningCycle.ts:reviewEvaluations:530-538（同様に短期 513: physLost なら shortOk=h.provider）
- 印(全体): B。根拠: 見失い時の読みは固定（治療者仮説は常に成功と読む）。個体状態に依存しない保証された結果。

#### L-14 患者が窓の終わりに利用者評価を作る（verdict）
- 誰の・何: 患者（subject）が、治療者の開いた評価に対して自分の評価を作る。
- 入力: 治療者側の開いた評価 ev・仮説 h.provider（世界台帳）、患者自身の身体(rawVectorOf)。
- 順序: h.provider && !self && !ev.verdictMade && age ≧ window && !physLost（518）→ P.verdicts に push、上限6超は shift(523-526)。患者が評価をするかは患者の知覚ではなく**治療者の台帳が開いているか**で決まる。
- 位置: LearningCycle.ts:reviewEvaluations:518-528
- 印(全体): A。根拠: 発動条件が治療者側の評価台帳(ev・h.provider)の状態。評価内容は患者自身の体で C。

#### L-15 自己評価のまま確定（期限切れ）・窓の延長
- 順序: 短期成功・長期失敗なら h.window×2（上限960）と windowByUnit を更新(544-551)。selfResult が出て settleBy を過ぎたら自己評価で確定(560-565)。
- 位置: LearningCycle.ts:reviewEvaluations:544-565
- 印(全体): C。

#### L-16 成功の帰属（creditFor）
- 入力: 対策の種類 h.counter、ev.ownerCuredTick（Medicine が治療の場で治療者の側に残す）、自分の lastCuredTick/lastCuredBy/preferredHealerId。
- 順序: DIRECT_COUNTERS（423-458 の固定集合）に入れば 1(465) → provider かつ ownerCuredTick ≧ startTick なら 1(466) → seek_skilled_healer 条件で 1(469) → exp(−2×経過/窓)(471)。
- 値: CREDIT_DECAY=2。
- 位置: LearningCycle.ts:creditFor:464-472
- 印(全体): B。内訳: DIRECT_COUNTERS の対策は帰属を常に1（結果に関係なく固定の保証）B／減衰式は経過時間のみ C。

#### L-17 利用者評価の本確定（deliverVerdict）
- 順序: 受け取った人が持ち主ならその評価を確定、同系譜の別人なら自分の仮説のみ修整(577-583)。ok なら credit=持ち主は creditFor、別人は 0.5（582）。
- 値: 別人の credit=0.5 固定。
- 位置: LearningCycle.ts:deliverVerdict:572-588
- 印(全体): B。根拠: 別人へ届いた良い評価の帰属が 0.5 固定。

#### L-18 語り手への信頼の更新（noteTrust）
- 入力: 自分の信頼表 L.trust（未登録なら0.5）。
- 順序: value += 0.3×((ok?1:0)−value)(417)。
- 値: 既定0.5、係数0.3。
- 位置: LearningCycle.ts:noteTrust:414-418
- 印(全体): D。内訳: 未登録の語り手の既定値0.5=D（欠落を既定値で埋める）／更新は C。

#### L-19 毎ティックの飢え・発見の見直し（processLearningCycle）
- 誰の・何: 社会的存在。10tickごとの自分の見直しで、発見ピークによる知性の伸びと、人間の飢えへの直面。
- 入力: **世界時計 state.tick と id の位相**、a.discoveryPeak・L.lastDiscoveryPeak（自分）、a.satiety・workCapacity（自分の身体）。
- 順序: openEvals があれば reviewEvaluations(598)→ phase = tick % 10、a.id % 10 ≠ phase は skip(599-601)→ discoveryPeak > last+5 で growIntellect(604-607)→ human && satiety < 15 && workCapacity > 0 で encounterProblem(…'hunger')(609)。
- 値: HUNGER_REVIEW=10、STARVING=15（592-593）、GROW_DISCOVERY=0.02。
- 位置: LearningCycle.ts:processLearningCycle:596-613
- 印(全体): A。内訳: 見直しの番を決める tick % 10（世界時計の全体信号。個体は自分の番を知覚しない）A／飢え・発見ピーク C。

---

### 2. LearningExchange（成功パターンと利用者評価の伝播）

#### L-20 会話の番と話すかどうかのゲート（processLearningExchange）
- 誰の・何: 社会的存在。評価を届け、成功パターンを語る番。
- 入力: 世界時計 tick % SPEAK_INTERVAL と id、自分の verdicts／語れる仮説、自分の w[1]（自己w）、isMute。
- 順序: enabled → phase=tick%4（376）→ 社会的存在・learning・a.id%4===phase(378)→ verdicts が空かつ語れる仮説なしなら skip(379)→ talkPartners が空なら skip(381)→ passVerdicts(382)→ `a.w[1] > -0.3 || a.isMute` で sharePattern(383)。
- 値: SPEAK_INTERVAL=4（InformationPropagation.ts:63）、w2 閾値 −0.3。
- 位置: LearningExchange.ts:processLearningExchange:374-385
- 印(全体): A。内訳: tick%4 と id の位相 A／w[1]・isMute は C(自己w)／partners は L-21。

#### L-21 会話相手の列挙（talkPartners）
- 入力: nearbyAgents の位置（他者）、距離のみ。
- 順序: 社会的存在・距離 ≦ ask 距離(infoDistance 'ask')。**知覚判定なし**。距離順・id 順。空なら呼び出し側で skip(381)。
- 位置: LearningExchange.ts:talkPartners:237-246
- 印(全体): A。根拠: 他者の存在を知覚確認なしに数えて、番を skip するかを決める（実際の配達先は L-22/L-24 で知覚フィルタ）。

#### L-22 利用者評価の配達（passVerdicts）
- 誰の・何: 患者（評価を持つ人）が、治療者や聞き手に評価を届ける。
- 入力: 自分の verdicts、perceivesPerson(a, p)、患者自身の今の体（rawVectorOf）、聞き手の hypotheses の系譜（聞き手本人の覚え）、hearingFidelity。
- 順序: seen = partners のうち知覚している人(259)→ 各 verdict: VERDICT_LIFETIME 超は破棄(262)→ 患者本人なら judge で再評価(267-270)→ 治療者本人が seen にいて聞き取れれば deliverVerdict(271-275)→ 他の聞き手が聞き取れ、かつ自分の仮説に同系譜があれば deliverVerdict(276-285)→ 悪い評価で hops<2 なら聞き手が預かる(286-294)。
- 値: VERDICT_LIFETIME=400、MAX_HOPS=2、預かり上限6（LearningExchange.ts:225-227,289）。
- 位置: LearningExchange.ts:passVerdicts:255-298
- 印(全体): C。内訳: 知覚・自分の体 C／聞き手の同系譜判定は聞き手自身の覚えで決まる C（コメント281）／聞き取りは L-23。

#### L-23 聞き取りの正確さ（hearingFidelity）と理解下限
- 入力: 聞き手の noise、crossSpeciesFidelity(speaker, listener)（種族の様式の受け取り割合）。
- 順序: 0.92×(1−min(100,noise)/250)×crossSpecies ≧ UNDERSTAND_FIDELITY(0.3) で成立。
- 位置: LearningExchange.ts:hearingFidelity:232-234 / UNDERSTAND_FIDELITY InformationPropagation.ts:65
- 印(全体): C*（聞き手の身体と種族の物理ゲート）。

#### L-24 成功パターンを語る（patternToShare / sharePattern）— 語り手側
- 誰の・何: 語り手が、信頼度の高い成功パターンを近くの1人に語る。
- 入力: 自分の仮説（userOk+directOk ≧1、信頼度 ≧0.6）、perceivesPerson(p, a)（聞き手が語り手を知覚）。
- 順序: patternToShare: userOk+directOk < 1 は除外(304)→ 信頼度 < 0.6 除外(306)→ 最高を選ぶ(307)。sharePattern: partners.find(聞き手が語り手を知覚)(319)→ 同系譜があれば取り込まず(321)→ fidelity < 0.3 は garbled(327-330)→ 語った時点で satisfyDesire('order',0.5)(334)。
- 値: SHARE_MIN_CONFIRMED=1、SHARE_MIN_CONFIDENCE=0.6（LearningExchange.ts:218-219）。
- 位置: LearningExchange.ts:patternToShare:301-310 / sharePattern:316-335
- 印(全体): C。内訳: 聞き手の「同系譜を持つか」を語り手の側のコードが読む(321) A に見えるが、聞き手自身の覚えで決まる判定として設計（コメント314）。他者の仮説の読みである点だけ注記（C/A 境界）。

#### L-25 聞き手が取り込む・信じるか（sharePattern 後半）
- 誰の・何: 聞き手が語られた仮説を取り込む。
- 入力: 聞き手の自分への信頼 L.trust.get(speaker)（既定0.5）、聞き手の effectiveIntellect、聞き手の問題記憶との照合、knowsStoryOf（聞き手の出来事記憶）。
- 順序: trust < DISTRUST(0.3) なら聞き流す(337)→ recognized = 自分の問題記憶と S≧0.75(339)→ byAuthority = !recognized && intellect < 0.4 && 語り手の長く残る出来事を覚えている(341-342)→ どちらもなければ取り込まない(343)。
- 値: DISTRUST=0.3、AUTHORITY_MAX_INTELLECT=0.4、prior = min(1, 信頼度×fidelity×(0.5+trust))(354)。
- 位置: LearningExchange.ts:sharePattern:335-371
- 印(全体): D。内訳: trust の既定0.5（未登録の語り手）D／照合・権威・知性 C。

---

### 3. LearningCountermeasures（要因と対策）

#### L-26 思いつける候補数と「巡り合わせ」の点
- 入力: 自分の effectiveIntellect。
- 値: candidateCount = 1 + floor(4×知性)（LearningCountermeasures.ts:137）、fate(祈り)の点 = 0.7×(1−知性)（158,202）。
- 位置: LearningCountermeasures.ts:candidateCount:137 / rankCandidates:158,202
- 印(全体): C。

#### L-27 要因ランキング: 曝露（衣・住まい）
- 入力: 自分の clothing・clothingSpecies・dwelling・hasGear・位置と住まいの距離、sawCover（本人の視界の記憶。SightChoices。範囲外）。
- 順序: bare=(clothing<0.3 || 種族違い)→ make_clothing 点 = bare ? 0.7(+0.12 衣を見て覚えていれば) : 0.2(170) → build_dwelling 点 = dwelling ? 0.15 : (故郷なら0.8 : 0.5)(+0.12)(173) → move_home 0.35 固定(175) → get_gear 0.3 固定(176)。
- 値: SEEN_IDEA=0.12、点は固定値（165-176）。
- 位置: LearningCountermeasures.ts:rankCandidates:164-177
- 印(全体): C。内訳: 身体・位置 C／sawCover は SightChoices（範囲外）で本人の視界記憶と注記のみ（中身は追っていない）／move_home・get_gear の点は無条件の固定値 B（順位への寄与のみ）。

#### L-28 要因ランキング: 治療者の失敗（provider）
- 入力: seen.noSupply（Medicine の `!supplied`＝治療者自身の物資状態）、vec[hunger]＝**患者の**飢え(L-03)。
- 順序: stock_herbs = noSupply?1:0.15 → learn_from_master = noSupply?0.3:0.62 → stay_in_craft = noSupply?0.25:0.55 → nourish_patient = 0.2+0.8×hunger(179-182)。
- 位置: LearningCountermeasures.ts:rankCandidates:178-182
- 印(全体): A。内訳: noSupply C／vec[hunger]=患者の飢え A。

#### L-29 要因ランキング: 飢え（自分）
- 入力: 自分の workCapacity、wealth。
- 順序: eat_from_store 0.8 固定 → move_home 0.3 固定 → learn_trade = wealth < 1.5 ? 0.6 : 0.2（働ける人のみ）(184-187)。
- 値: BROKE=1.5(140)。
- 位置: LearningCountermeasures.ts:rankCandidates:183-187
- 印(全体): C。

#### L-30 要因ランキング: 傷・塩・霧（患者としての自分）
- 入力: seen.untreated（Medicine：その場に治せる人がいない/みな手いっぱい）、vec[STRUCT_CONTENTION]（load÷3＋untreated 0.4）、自分の job・workCapacity・hasGear・zone・homeY。
- 順序: seek_skilled_healer = untreated ? 0.35 : 0.45+0.5×contention(191)→ take_up_healing(働けて医療職でない時)= untreated?0.6:0.2(193-195)→ unit≠wound なら move_home(外れ位置0.7/0.3)・get_gear 0.5(196-199)→ eat_from_store 0.1+0.8×hunger(200)。
- 位置: LearningCountermeasures.ts:rankCandidates:188-201
- 印(全体): A。内訳: untreated・load は Medicine が「その場の患者数÷(在場治療者+1)」（Medicine.ts:288-291。患者集合 patientSet＝他者の症状の内側を距離で数える）から作った値 A／自分の身体・位置・職 C。

#### L-31 海・山の民の要因候補（nativeCandidates）
- 入力: 自分の cycleState、wealth。
- 順序: 単位ごとの固定点（murk/shed/tide/weather/overmist/vow、LearningCountermeasures.ts:213-237）、wealth 閾値（8, 2）、home なら高点。
- 位置: LearningCountermeasures.ts:nativeCandidates:210-239
- 印(全体): C。

#### L-32 空間の要因候補 spatialCandidates・空間の対策実行 executeSpatialCountermeasure
- 位置: LearningCountermeasures.ts:rankCandidates:162-163 / executeCountermeasure:414
- 印(全体): 未分類。理由: 実体は space/SpatialCountermeasures.ts（担当外）。担当内の WayTelling・BeastTalk 呼び出しだけ L-108〜L-112・L-122〜L-125 で記録。

#### L-33 shed_at_tide（潮を待たず浅瀬へ）
- 入力: 自分の species・partnerId・cycleState、excursionHeldBack(owner)（自分の生理の線）。
- 順序: 海の民でない/伴侶あり/故郷にいない→false(252-255)→ 生理の線で見送り→'deferred'(258-262)→ departOnExcursion→true(263-268)。
- 位置: LearningCountermeasures.ts:executeNativeCountermeasure:249-269
- 印(全体): C。

#### L-34 drink_mist_water（霧水）
- 入力: 自分の wealth・noise、buyGood（近くの売り手。Trade＝範囲外）、venueAt/isAt（本人が神殿に着いているか）、kirimizuAt(place)（神殿の立つ場所の霧水在庫）。
- 順序: buyGood で買えれば成立(277)→ 買えなければ神殿に着いているか(286-298)→ wealth < 8 または在庫 < 1 で false(301-306)→ 支払い・在庫-1・noise−45(308-318)。
- 値: MIST_WATER_PRICE=8(242)、noise 低下 45(317)。
- 位置: LearningCountermeasures.ts:executeNativeCountermeasure:270-319
- 印(全体): C*。根拠: 在庫はその場に着いた時の物理的な結果としてのみ読む（コメント273-275「判断は全体在庫を読まない」）。buyGood の中身は Trade（範囲外）で追っていない。

#### L-35 sink_to_crystal / climb_home（故郷へ戻る）・leave_the_mist
- 順序: 種族違い→false、伴侶あり→false、それ以外は cycleState='home'・strandedCycles=0・energy−4 を**無条件に実行**(323-328)。leave_the_mist は highlander なら mistShelterUntil=tick+window×2(331)。
- 位置: LearningCountermeasures.ts:executeNativeCountermeasure:320-332
- 印(全体): B。根拠: 結果（帰還状態の書き換え・避難期間）が個体状態と無関係に固定で保証される。

#### L-36 give_away（持ち物を手放す）
- 入力: 自分の wealth、nearbyAgents の他者の位置、perceivesPerson(owner, o)、**相手の wealth**。
- 順序: wealth ≦ 2 なら false(335)→ 近くの社会的存在・知覚している者の中から相手の wealth が最小（同額は id 小）を選ぶ(338-343)→ 自分の wealth を全額渡す（相手がいなければ地に還す）(344-352)。
- 値: 閾値2、距離 deedSee。
- 位置: LearningCountermeasures.ts:executeNativeCountermeasure:333-353
- 印(全体): A。根拠: 他者の内部値 o.wealth を比較（コード自身が「相手の内側」と注記 340,349）。知覚フィルタ後も wealth 自体は見えない量。

#### L-37 教わる師の選択（bestMaster）
- 入力: perceivesPerson(a, h)、自分が覚えている rescue の行い（rememberedDeedBy）、**師の** spatial.trapped、**師の** skillLevel（治す技能の習熟）。
- 順序: 近く・社会的存在・trapped でない(370)→ 知覚(371)→ 自分が覚えている rescue の行いの最大(372-377)→ 師が持つ医療技能のうち習熟最大を選ぶ(382-388)。
- 位置: LearningCountermeasures.ts:bestMaster:366-390
- 印(全体): A。内訳: 師の選択（知覚・覚えている行い）C／h.spatial.trapped（他者の内側）A・skillLevel(best, s)（他者の習熟）A。

#### L-38 learn_from_master / stay_in_craft / take_up_healing
- 入力: 自分の careSkillOf・job・workCapacity、L-37。
- 順序: learn_from_master: 自分が使う治す技能が無ければ false(419-420)→ bestMaster が無ければ false(422-425)→ learnFrom で習得、師の energy−2(428-430)。stay_in_craft: 医療職でなければ false、committedUntil=tick+window×3(433-437)。take_up_healing: 条件(440)、職を careJobsFor(unit)[0] に設定(441-443)。
- 値: COMMIT_WINDOWS=3(394)。careJobsFor は固定表（Medicine。範囲外）。
- 位置: LearningCountermeasures.ts:executeCountermeasure:417-447
- 印(全体): A。内訳: 自分の職・技能 C／師の選択 L-37 A／careJobsFor(unit)[0] は単位→職の固定表 B。

#### L-39 stock_herbs（薬草を集める）
- 入力: 自分の位置から手の届く帯域 reachableBands(owner)（Harvesting）、harvestProduct の実結果。
- 順序: 試行→採れた量 ≦ 0 なら false(466-469)→ herbReserve += got、energy−6(471-472)。inReach・herbBiomass は測定専用（判断に戻らない）。
- 値: FORAGE_EFFORT=0.6、FORAGE_ENERGY=6(396-397)。
- 位置: LearningCountermeasures.ts:executeCountermeasure:448-478
- 印(全体): C。

#### L-40 nourish_patient / eat_from_store
- 入力: 自分の larder、buyFood（近くの余らせている人。Trade＝範囲外）。
- 順序: 自分の蓄えから0.6、足りなければ買う→ eaten ≦ 0 で false(484)→ subject.satiety += 50×eaten(485)。
- 位置: LearningCountermeasures.ts:executeCountermeasure:479-487
- 印(全体): C（buyFood の中身は Trade＝範囲外で追っていない）。

#### L-41 seek_skilled_healer（腕の立つ治療者を探して頼る）
- 入力: 自分が覚えている人の集合 rememberedPersonIds と rescue の行い（rememberedDeedBy）。コメント(489-491)で「相手の技能・習熟・生死の名簿は読まない」と明記。
- 順序: care 単位のみ(495)→ 覚えている rescue の行いの最大（同値は id 小）(496-505)→ 無ければ false(506-510)→ preferredHealerId=best(513)。
- 位置: LearningCountermeasures.ts:executeCountermeasure:488-516
- 印(全体): C。

#### L-42 move_home（住まいを移す）
- 順序: 霧なら +0.05、塩なら −0.05、他は false(519-520)。homeY を [0.34,0.6] に clamp(521)。
- 位置: LearningCountermeasures.ts:executeCountermeasure:517-523
- 印(全体): B。根拠: 移動量が単位だけで決まる固定値（個体状態・知覚と無関係）。

#### L-43 learn_trade / make_clothing / build_dwelling / get_gear
- 入力: 自分の workCapacity・hasGear、learnTrade/makeClothing/buildDwelling（Skills・Exposure）、buyGood(…'gear')（Trade）。
- 位置: LearningCountermeasures.ts:executeCountermeasure:524-539
- 印(全体): 追えない。理由: 実体の判断が Skills.learnTrade・Exposure.makeClothing/buildDwelling・Trade.buyGood（担当外）にあり、本ファイルでは自分の hasGear・workCapacity の読みだけを確認した。

#### L-44 pray（祈り）
- 順序: 常に true。人間は notePrayer（集まり場の祈り）(543)。世界には何も起きない。
- 位置: LearningCountermeasures.ts:executeCountermeasure:540-544
- 印(全体): B。根拠: 結果（成立）が状態に関係なく保証。

---

### 4. 概念の創発・評価・伝播（ConceptEmergence / ConceptViews / ConceptSpread / NativeConcepts / NecessityConcepts）

#### L-45 概念の見直しと発明の入口（reviewInventor）
- 誰の・何: 社会的存在。50tickごとの自分の見直しで、解消されない似た失敗が溜まっていれば概念を思いつく。
- 入力: **世界時計** tick%CONCEPT_REVIEW と id、自分の conceptCooldownUntil、effectiveIntellect、自分の問題記憶(L.problems)、instanceNear(…,'know')。
- 順序: processConcepts(544-549): phase=tick%50、a.id%50≠phase なら skip → fadeViews → reviewInventor: cooldown 中なら return(419)→ intellect < 0.3 なら return(421)→ unresolvedCluster なしなら return(423)→ 近く（自宅）に同じ部品の知っている実体があれば return(425)→ foundInstance(invent(...))(426)。
- 値: CONCEPT_REVIEW=50(56)、CONCEPT_INTELLECT=0.3(52)、CLUSTER_MIN=3(54)、COOLDOWN_TICKS=600(59)。
- 位置: ConceptEmergence.ts:processConcepts:544-549 / reviewInventor:417-427
- 印(全体): A。内訳: tick%50 の位相 A／他は C。

#### L-46 解消されない失敗のクラスタ（unresolvedCluster）
- 入力: 自分の L.problems（resolved=false）、知性重み付きの類似。
- 順序: 各 p に対し S≧0.75 の仲間数 ≧3 かつ最大(331-332)→ 平均ベクトルの dominantStruct を型に(334-335)。
- 位置: ConceptEmergence.ts:unresolvedCluster:327-338
- 印(全体): C。ただし問題ベクトルの STRUCT_CHAIN には L-04（分解者層の濁り）が混ざる。

#### L-47 概念の部品の選び方（invent）
- 入力: 失敗の構造の型 struct、知性、a.id と world tick のハッシュ。
- 順序: ps = MOTIVE_PRIMITIVES[struct]（固定表 89-94）(393)→ hash01(a.id, tick) < 0.6−intellect なら部品1つを入れ替え(394-397)。
- 値: 固定表（枯渇→溜め場+運び物、競合→当番+集いの日、閾値→印+溜め場、連鎖→書き付け+溜め場）。
- 位置: ConceptEmergence.ts:invent:391-415 / MOTIVE_PRIMITIVES:89-94
- 印(全体): B。内訳: 型→部品の固定表 B／入れ替えはハッシュ擬似乱数 未分類(擬似乱数。個体の知覚でも記憶でもない)／知性は C。

#### L-48 概念の名付け（conceptName / settleTrial 内の命名）
- 順序: 部品の組と動機の単位から固定表で名を決める（KNOWN_NAMES 95-100、conceptName 104-116）。c.named が偽なら定着を見届けた担い手が名を付ける(454-464)。
- 位置: ConceptEmergence.ts:conceptName:104-116 / settleTrial:454-464
- 印(全体): B。根拠: 名前は部品＋動機から固定表で決まる（個体が選ばない）。c.named は世界の登録簿のフラグ（初回のみ）。

#### L-49 実体を目にしているか・知っているか（seesInstance / knowsInstance / instanceNear）
- 入力: 自分の位置と実体の位置、sightReach(state, a,'facility', x,y)（既存の視界）、自分の conceptViews の basis==='direct'。
- 順序: see: 距離 ≦ sightReach(166 経由 134-136)。know: see || 直接評価あり(139-141)。instanceNear: 実体を距離・部品条件で絞り、see/know を通らないものは「ない」と見なす(155-165)。
- 値: conceptRadius=settlementRadius(125)。
- 位置: ConceptEmergence.ts:seesInstance:134 / knowsInstance:139 / instanceNear:148-168
- 印(全体): C。

#### L-50 実体の見回りの番（instancePhase）
- 入力: state.tick − inst.foundedTick。
- 順序: 10tickごと（効きの見回り・succeed）、CARE_DAY_INTERVAL(20)ごと（集いの日）(209,267,318,540)。
- 位置: ConceptEmergence.ts:instancePhase:209 / runEffects:267,318 / processConcepts:540
- 印(全体): A。根拠: 実体ごとの時計（世界時計と立てた時刻の差）で効きの発動日を決める。個体が知覚・記憶する信号ではない（コメントは世界の tick%10 ではないと言うが、実体の時計という全体信号）。

#### L-51 担い手が野から溜める（forageForCache）の発動
- 入力: keeper（byId.get）、inst.stock、keeper.energy。
- 順序: keeper && inst.stock < CACHE_CAP(5) && keeper.energy > 30 で forageForCache(280)。採集は reachableBands(keeper)（自分の位置から届く帯域）、結果で inst.stock に加算(249)。
- 位置: ConceptEmergence.ts:runEffects:280 / forageForCache:224-261
- 印(全体): A。内訳: inst.stock（実体の在庫量。担い手は実体の場所にいなくても読む／コメント221「担い手が実体 inst の場所自体に在場しているか未接続」）A／energy・帯域 C。

#### L-52 溜め場の食事（食べる人）
- 入力: 自分の satiety、自分と実体の距離、seesInstance。
- 順序: inst.stock < 0.3 で打ち切り(283)→ 社会的存在・satiety < 20・距離 ≦ r(286)→ 実体を目にしていなければ食べない(287-290)→ 食べる（stock−0.3、satiety+15）＋ experienceConcept(+1)(292-296)。
- 値: HUNGRY=20、CACHE_MEAL=0.3。
- 位置: ConceptEmergence.ts:runEffects:281-298
- 印(全体): C。内訳: 自分の身体・視界 C／inst.stock による打ち切りは在庫の物理的な結果 C*。評価 +1 は L-60。

#### L-53 印の守り（mark）
- 入力: 自分の conceptViews（値>0 か担い手）、seesInstance、自分の saltLevel・etherealness。
- 順序: 半径内の社会的存在(303)→ 自分の評価 value>0 か keeper(304-305)→ 目にしていなければ守られない(307-310)→ markGuardUntil=tick+12(312)→ 毒が低ければ experienceConcept(+0.5)(314)。
- 値: MARK_GUARD_TICKS=12、MARK_GUARD_FACTOR=0.6(75)、saltLevel/etherealness<25。
- 位置: ConceptEmergence.ts:runEffects:301-316 / markGuard:212-214
- 印(全体): C。

#### L-54 薬草の蓄え場から取る（drawConceptHerbs）
- 入力: 治療者の視界で見ている実体 instanceNear(…,'see')、inst.stock、実体の動機単位。
- 順序: 実体なし・在庫 < amount・動機が飢え/曝露/native/空間なら false(186)→ stock−=amount、評価 +1(188-189)。
- 位置: ConceptEmergence.ts:drawConceptHerbs:182-191
- 印(全体): C*（在庫は取ろうとした物理的結果）。評価 +1 の固定は L-60。

#### L-55 当番の治療日（careDayInstance / isGatherDay）
- 入力: 患者が目にしている実体、(tick − inst.foundedTick) % 20 < roundTicks。
- 位置: ConceptEmergence.ts:careDayInstance:197-201 / isGatherDay:204-206
- 印(全体): A。根拠: 治療日かどうかを実体の時計の位相で決める（患者は日程を知覚・記憶していない）。

#### L-56 試しの終わりの見届け（settleTrial）
- 誰の・何: 今の担い手が、試し300tick後に概念を定着させるか廃れさせるか決める。
- 入力: keeper の seenFailures（failuresSeen）、**実体に記録された** failuresBefore（立てた人が見た分）、**実体の使用回数 inst.uses（全利用者の累計）**。
- 順序: keeper が byId に無ければ待つ(442-445)→ failuresAfter=failuresSeen(keeper, 立てた時〜今)(446)→ nearChange=(after+1)/(before+1)(447)→ failuresBefore ≧3 && uses ≧3 && nearChange < 0.8 なら established＋命名(450-466)、そうでなければ abandon＋評価 −1(467-470)。
- 値: MIN_EVIDENCE=3、MIN_USES=3、ESTABLISH_RATIO=0.8、TRIAL_TICKS=300(58-69)。
- 位置: ConceptEmergence.ts:settleTrial:437-472
- 印(全体): A。内訳: keeper の見た失敗 C／inst.uses（担い手が見ていない利用者も含む世界側の累計カウンタ）A／failuresBefore（立てた人の覚えが実体に格納。担い手が替わると他者の記憶）A／byId.has(keeper)（名簿）A／試し期間の経過 C。

#### L-57 担い手の交代（succeed）
- 入力: 世界の名簿 byId.has(inst.keeperId)、候補者の workCapacity・home の距離・conceptViews・seesInstance、実体の lastUseTick。
- 順序: 実体の時計で10tickごと(540)→ 担い手が生きていれば何もしない(480)→ 近くに住み・良い評価を持ち・実体を目にしている者のうち実体に最も近い者が引き継ぐ(484-496)→ いなければ tick−lastUseTick > 600 で廃れる(497)。
- 値: ORPHAN_FADE_TICKS=600。
- 位置: ConceptEmergence.ts:succeed:479-498
- 印(全体): A。内訳: 担い手の生死（世界の名簿）A／実体の最終使用時刻と世界時計の差 A／各人の引き継ぎ資格（評価・視界・住まい）C／最近傍の選択は世界が行う（住人の判断ではない）。

#### L-58 失敗が起きて実体の評価を下げる（noteFailureNearConcepts）
- 入力: 自分の conceptViews、knowsInstance、実体の近さ、c.motiveStruct と失敗の型 struct。
- 順序: 評価を持つ概念のみ(519)→ 型が一致し半径内(521)→ 知っている実体のみ experienceConcept(−1)(522-527)。
- 位置: ConceptEmergence.ts:noteFailureNearConcepts:514-529
- 印(全体): C。

#### L-59 動機の失敗の件数（failuresSeen）
- 入力: 自分の seenFailures（自分の失敗＋その場で知覚した他人の失敗。rememberProblem 130-142）。
- 順序: unit・struct が一致し、実体から半径内・期間内の件数(344-351)。
- 位置: ConceptEmergence.ts:failuresSeen:344-351 / LearningCycle.ts:rememberProblem:123-148
- 印(全体): C。内訳: 目撃は `perceivesPerson` と `clearReach` の双方を満たす者のみ(139)。

#### L-60 概念への評価の更新（experienceConcept）と、呼び出し側の結果値
- 入力: 自分の w[2]（自己w）、既存の評価。
- 順序: target = clamp(outcome + 0.3×w3, −1, 1)(210)→ base 更新 EXPERIENCE_STEP=0.25(213)。
- 呼び出し側の outcome 値: 溜め場の食事 +1(296)、薬草の蓄え +1(189)、印 +0.5(314)、定着 +1(465)、廃れ −1(470)、失敗の近く −1(527)、濁りの溜め場 +1(NativeConcepts.ts:52,58)、集いの休息 +1(97)、衣の材 +1(NecessityConcepts.ts:197)。
- 位置: ConceptViews.ts:experienceConcept:206-215
- 印(全体): B。根拠: 使った・受け取った事実に対して固定の評価値(+1 等)が与えられ、実際に効いたか（病が治ったか等）には依存しない（薬草の蓄え +1 は薬が効いたかを見ない）。w3 傾きは C(自己w)。

#### L-61 伝聞の受け取り（hearConcept）
- 入力: 自分の信頼 L.trust（既定0.5）、fidelity、既存の評価（直接経験は上書きしない）。
- 順序: 直接経験あり→名だけ覚える(233-238)→ heard = value×fidelity×(0.5+trust)、fidelity < 0.6 なら ×1.3(241-242)→ 出所の数と平均(244-246)。
- 値: EXAGGERATE_BELOW=0.6。
- 位置: ConceptViews.ts:hearConcept:229-254
- 印(全体): D。内訳: trust 既定0.5（未登録の語り手）D／他 C。

#### L-62 評価の薄れ・器の枠・語りたい評価（fadeViews / evict / viewToTell）
- 順序: 見直しごとに伝聞×0.9・直接×0.98、|value|<0.05 で削除(261-262)。6つ超で伝聞の弱いものから忘れる(190-203)。語る: value ≦ −0.3 はいつでも、≧0.3 は本人が名で呼ぶ概念のみ(273)。
- 位置: ConceptViews.ts:fadeViews:257-264 / evict:190-203 / viewToTell:270-278
- 印(全体): C（見直しの番は L-45 の世界時計の位相）。

#### L-63 概念の語りの番と聞き手（processConceptTalk / nearestPartner）
- 入力: 世界時計 tick%4・id、自分の w[1]（自己w）・isMute、perceivesPerson(o, a)、聞き手の noise（聞き取り物理）。
- 順序: 概念も実体もなければ return(135)→ phase=tick%4(136)→ 意見箱 useBox(139)→ `w[1] <= -0.3 && !isMute` なら語らない(140)→ 語る評価なし skip(142)→ 語り手を知覚している最も近い人(143)→ fidelity ≧ 0.3(146)→ hearConcept(147)→ 聞き手が名で呼んでいれば considerAdoption(153-155)。
- 値: SPEAK_INTERVAL=4、fidelityOf=0.92×(1−noise/250)×cross(39)。
- 位置: ConceptSpread.ts:processConceptTalk:134-158 / nearestPartner:42-56 / fidelityOf:39
- 印(全体): A。内訳: tick%4・id の位相 A／w・isMute C(自己w)／知覚・聞き取り C*。

#### L-64 聞いた評価で真似るか（considerAdoption）
- 入力: 自分の cooldown・workCapacity・value、instanceNear(…,'know')、評価の出所の数、自分の問題クラスタ。
- 順序: cooldown 中 / workCapacity ≦0 / value ≦0 なら return(95)→ 自宅近くに知っている実体があれば return(96)→ byReputation = value ≧0.4 && sources ≧2(97)→ byNeed = クラスタの型が概念の動機の型と一致(98-100)→ どちらかで imitate(101)。
- 値: ADOPT_VALUE=0.4、ADOPT_SOURCES=2、CONCEPT_INTELLECT×0.5(99)。
- 位置: ConceptSpread.ts:considerAdoption:93-102
- 印(全体): C。

#### L-65 真似の変異（imitate）
- 入力: 聞き取りの正確さ fidelity、hash01(a.id, c.id)。
- 順序: fidelity < 0.85 かつ hash01 < (0.85−fidelity)×4 なら部品1つを入れ替えた別の概念を作る(62-85)。
- 位置: ConceptSpread.ts:imitate:59-90
- 印(全体): 未分類。理由: 擬似乱数（id のハッシュ）が個体の知覚でも他者の内側でもなく変異を決める。fidelity は聞き手の聞き取り C*。

#### L-66 意見箱（useBox）
- 入力: 目にしている実体、自分の verdicts、自分の仮説の系譜、v.healerId===a.id。
- 順序: 箱の実体を see で見つける(109)→ 自分の評価を入れる（上限20）(112-117)→ 宛先が自分か自分の仮説の系譜なら deliverVerdict(120-127)→ 箱の中の評価は800tick 経過で消える(128)。
- 値: BOX_CAP=20、保持800tick（固定）。
- 位置: ConceptSpread.ts:useBox:108-131
- 印(全体): C。

#### L-67 海・山の民の溜め場（runNativeStore）
- 入力: 溜め場を目にしている者の noise・種族・wealth、inst.stock、担い手の energy。**配る相手の wealth（他者）**。
- 順序: 半径内・目にしている(42-47)→ 海の民で noise ≧ ABYSSAL_SHED_NOISE なら濁りを置く(48-52)／山の民で wealth ≧2 なら塩貨を置く(53-59)→ 担い手が energy>30 で運ぶ(61-83)。置き場は、担い手が知覚している山の民以外のうち wealth 最小に配る(71-81)。
- 値: MURK_DEPOSIT=6、MURK_TO_STOCK=0.25、COIN_DEPOSIT_MIN=2、CARRY_PER_TRIP=1。
- 位置: NativeConcepts.ts:runNativeStore:35-83
- 印(全体): A。内訳: 置く側の判断（視界・自分の noise/wealth）C／配る相手を他者の wealth で選ぶ(75。コメント70「相手の内側」)A／inst.stock による打ち切り C*。

#### L-68 取り残された者の集い（runStrandedGathering）
- 入力: 自分の strandedCycles、実体への視界。
- 順序: 人間以外・strandedCycles>0・距離 ≦ 2r(88)→ 実体を目にしていなければ集わない(90)→ energy+15(95)＋評価 +1(97)。実体の起動は L-50 の位相。
- 値: GATHER_REST=15。
- 位置: NativeConcepts.ts:runStrandedGathering:85-99
- 印(全体): C。

#### L-69 衣の材の溜め場（runClothingStore）
- 入力: 担い手の energy・種族、受け取る者の exposureLevel・clothing・clothingSpecies・視界。
- 順序: 担い手が energy>30 && stock<5 で forageForStore(179)→ 同種族・曝露 ≧0.2・衣が足りない・半径内(182-184)→ 目にしていなければ受け取らない(186-189)→ stock−0.6、clothing=0.8(191-193)。
- 値: STORE_CAP=5、CLOTH_UNIT=0.6、EXPOSED=0.2。
- 位置: NecessityConcepts.ts:runClothingStore:177-199
- 印(全体): A。内訳: 受け取る者 C／inst.stock を担い手が実体の場所にいなくても読む A（L-51 と同型）／結果（clothing=0.8）は固定の保証 B。

#### L-70 海・山の民の生理の失敗の判定（nativeFailureOf / nativeSurface）
- 入力: 自分の noise・strandedCycles・cycleState・partnerId・shedBlockedTick・age・y・etherealness・wealth・isRebel・rebellion。
- 順序: 海の民: stranded>0→tide、noise ≧58→murk、noise ≧排出閾値かつ（故郷かつ伴侶なし or 60tick内に塞がれた）→shed(275-279)。山の民: stranded>0 または老いて山を離れている→weather、霧化≧30→overmist、wealth ≧4 または反発≧40→vow(281-286)。
- 値: MURK_FAILURE_NOISE=58、OVERMIST_FAILURE=30、VOW_WEALTH=4、VOW_REBELLION=40、NATIVE_LATE_LIFE=0.88、SHED_BLOCK_MEMORY=60（NativeProblems.ts:230-240）。
- 位置: NativeProblems.ts:nativeFailureOf:274-288 / nativeSurface:248-264
- 印(全体): C。

#### L-71 生理の問題の見直しの番（processNativeProblems）
- 入力: 世界時計 tick%10 と id。
- 順序: 人間は対象外・a.id%10≠phase なら skip・社会的存在(296)→ failure があれば encounterProblem(300)。
- 値: NATIVE_REVIEW=10。
- 位置: NativeProblems.ts:processNativeProblems:291-302
- 印(全体): A。内訳: tick%10 の位相 A／失敗の判定 C。

#### L-72 shedBlockedAt（鉱脈が満杯で吐けない）
- 位置: NativeProblems.ts:shedBlockedAt:243-245
- 印(全体): 追えない。理由: 定義のみで、src 全体の grep で呼び出し元が見つからなかった（shedBlockedTick の書き込み側は担当外）。

---

### 5. Languages / InformationPropagation / InformationSituations（言語・伝播・会話）

#### L-73 言葉を聞いて習熟が上がる（hearLanguage / gain / learnRate）
- 入力: 自分の effectiveIntellect・w[1]（自己w）、自分の langSkill・langHeard・tongueSettled。
- 順序: 母語が定着していて母語の言葉なら学ばない(110)→ langHeard=tick(111)→ gain = 0.01×learnRate×(1−skill)(112,94)。learnRate=(0.5+min(1,知性))×(1+clamp(w2,−0.5,0.5))(81)。
- 値: LEARN_PER_HEAR=0.01、LEARN_COHABIT=0.05、DECAY=0.97、PRACTICAL_UNDERSTANDING（LanguageTypes。範囲外）。
- 位置: Languages.ts:hearLanguage:108-113 / gain:84-105 / learnRate:80-82
- 印(全体): C（w は自己w）。

#### L-74 仲介者の選択（findMediator）
- 入力: 近くの人 m の age・spatial.trapped・**m の習熟（isPractical(m, la/lb)）**・perceivesPerson(m, a/b)、当人どうしの interpretTrust（当人の記憶）、**当人 a・b の母語 langOf(a), langOf(b)**。
- 順序: 近く（20m）・m≠a,b・age≧1・trapped でない(170)→ m が両方の母語で実用水準(173)→ m が a と b の両方を知覚している(174-177)→ 当人どうしの interpretTrust 合計の大きい順、同値は近さ・id(178-184)。
- 値: MEDIATE_M=20、TRADE_MEDIATE_M=300（45-47）。
- 位置: Languages.ts:findMediator:161-190
- 印(全体): A。内訳: 応じる側の知覚・自分の習熟 C／当人らの母語（特に聞き手 b の母語）を仲介者が読む A（聞き手の言語は発話からは分からない）／trapped は m 自身 C。

#### L-75 会話・交渉が言葉で通じるか（mediateTalk / tradeUnderstood）
- 入力: 両者の理解（understanding）、hash01(b.id, s.id, tick)、speaksNoWords。
- 順序: tradeUnderstood: どちらかが言葉を持たなければ身ぶりのみ 0.3 の確率(244-256)→ 同じ言葉なら通じる(259)→ 互いに聞く(260-261)→ mutual=min(両者の理解) ≧ 実用 または hash01 < 0.3+0.7×mutual で通じる(263-266)→ 仲介(269)→ 不成立(277)。mediateTalk: findMediator(226)。
- 値: TRADE_GESTURE=0.3。
- 位置: Languages.ts:tradeUnderstood:241-279 / mediateTalk:225-235
- 印(全体): 未分類。理由: 到達の可否を両当事者の習熟の最小値と tick ハッシュで決めるエンジン側のゲート。両者それぞれの自分の習熟 C* に擬似乱数が加わる。

#### L-76 仲介者が通訳・外交官になる（noteMediation）
- 入力: 仲介者自身の mediations・mediationsAcross・skillLevel('interpret')、**当人 a・b の territoryId**。
- 順序: mediations++ → 手間賃=fee×(0.5+0.5×技能)/2 を双方から受け取る(118-121)→ mediations ≧5 で interpreter=true(138)→ territoryId が別なら mediationsAcross++(135-136)→ interpreter かつ across≧5 で diplomat(146)。
- 値: INTERPRETER_AT=5、DIPLOMAT_AT=5、MEDIATION_FEE={talk 0.1, trade 0.4, pact 2}(52)。
- 位置: Languages.ts:noteMediation:116-153
- 印(全体): A。内訳: 仲介者の履歴・技能 C／across は当人らの territoryId（他者の所属）A／手間賃の固定表 B。

#### L-77 同居の言葉の学びと衰え（processLanguages）
- 入力: 自分の1生活日の境界（isOwnDayBoundary）、a.spatial.seen（その日に伴侶・親を見たか）、親の母語、自分の langHeard。
- 順序: 本人の生活日の境界でのみ(290)→ 伴侶・母・父それぞれ、1生活日以内に人として見ていれば学ぶ(294-313)→ 1生活日聞かなかった言葉は ×0.97、<0.005 で0(314-318)。
- 値: FOOD_DAY_TICKS（範囲外定数）。
- 位置: Languages.ts:processLanguages:287-320
- 印(全体): C。

#### L-78 発話の入口（speaksNoWords・声の弱まり・近寄る）
- 入力: 自分の言葉の有無(speaksNoWords)、tongueSettled、足元の霧・風(airDamping)、spatial.sensed・speakCloseUntil・hushUntil、**他の人の位置（someoneBeyond）**。
- 順序: 言葉のない子で言語様式なら話さず return(255-261)→ weakened = sensed && air<0.9(266)→ 急ぎでなく weakened で holdsTongue なら黙る(269)→ close かつ someoneBeyond(range, range/air) なら range/=air、energy−0.1(270-273)。
- 値: WEAKENED_AIR=0.9、APPROACH_ENERGY=0.1(59-61)。someoneBeyond は SpatialEvents.ts:94-101（晴れた日の距離の内で現在の届く距離の外に誰かがいるか）。
- 位置: InformationPropagation.ts:utter:255-273
- 印(全体): A。内訳: 自分の言葉・霧・決意 C／someoneBeyond（届かない所にいる他者の位置を知覚せずに読む）A。

#### L-79 声の届く距離（transmissionRange）
- 入力: 発話者の足元の霧・風、水中か、発話者の w[1]（自己w）。
- 順序: 基準距離 × 霧・風の減衰 × (水中なら倍率) × (骨笛以外は 0.7+0.3×max(0,w2))(233-239)。
- 位置: InformationPropagation.ts:transmissionRange:233-239
- 印(全体): C（w は自己w）。

#### L-80 聞き手が受け取れるか（utter の聞き手ループ）
- 入力: 聞き手の種族・水中・noise・言語理解（understanding）、発話者の言語、霧の途切れ、様式の maxFidelity。
- 順序: 距離で絞る(292-293)→ modality=translationRate(channel, 聞き手種族, 水中)(295)→ plain = fidelity×0.92×modality×(1−noise/250)×mistLoss(296)→ spoken なら clarity=understanding(l, lang)、<1 なら hearLanguage(299-302)→ got=min(maxFidelity, plain×clarity) < 0.3 なら言葉の隔たりで取れなかった時に仲介(304-320)→ 取れたら understood。
- 値: UNDERSTAND_FIDELITY=0.3、RELAY_DECAY=0.92。
- 位置: InformationPropagation.ts:utter:290-323
- 印(全体): C*。内訳: 聞き手の身体・言語が決める到達ゲート／仲介は L-74。話し手が渡す fidelity は L-91・L-81。

#### L-81 聞いた情報を記憶に入れるか（wouldRemember / remember / usableMemory）
- 入力: 聞き手の knownMemories、packet.rootId・originTick、fidelity、mechanisms.trust。
- 順序: sos は覚えない(163)→ event は常に積む(165)→ 記憶なし/使えない記憶なら入れる(166-167)→ 同じ出来事（rootId）なら fidelity が上回る時だけ(168)→ 別の出来事なら originTick が新しい時(169)。信頼機構が有効で脅威・鉱脈・作り方なら believe(186)。押し出された記憶は onMemoryDisplaced(191)。
- 値: 使える記憶 = fidelity ≧ minFidelity かつ isPacketCurrent（TOPIC_DEFINITIONS.memoryTicks。データ定義）。
- 位置: InformationPropagation.ts:wouldRemember:162-170 / usableMemory:156-159 / remember:176-193
- 印(全体): A。内訳: 自分の記憶 C／rootId の同一性（客観的な出来事ID）A／fidelity（客観的正確さ）A／isPacketCurrent（世界時計−発生時刻）A。

#### L-82 欠けて受け取る（corruptOnReceipt）
- 入力: 受け取りの正確さ got、packet.id・聞き手 id のハッシュ。
- 順序: got ≧ 0.9 または recipe・sos はそのまま(209)→ drift=(1−got)×maxDrift、方向 hash01(p.id, listenerId)(210-211)→ event は hash01 < 0.2 で scope+1 の誇張(214)→ got < 0.6 で文字も欠ける(221)。
- 値: INTACT_FIDELITY=0.9、TEXT_LOSS_FIDELITY=0.6、誇張確率0.2。
- 位置: InformationPropagation.ts:corruptOnReceipt:203-224
- 印(全体): 未分類。理由: 擬似乱数（id ハッシュ）が欠け方を決める（聞き手の知覚でも記憶でもない）。got は聞き手の聞き取り C*。

#### L-83 会話で伝わる附帯情報（tellHazards・guessW・cue・tellWant）
- 入力: 話し手の spatial.memories（近ごろ迷った升）、聞き手の guessOf(話し手)、speechCue(topic, channel)、話し手の ownWants（最新1件）。
- 順序: spoken なら tellHazards(326-329)→ from.guessW=guessOf(l, speaker.id)(339)→ cue=speechCue(346)→ noteContact(…perceivesPerson(l, speaker))(348)→ spoken && 話し手に ownWants があれば最新の不足を tellWant(351-355)。
- 値: HAZARD_MEMORY=480（SocialPackets.ts:127）。
- 位置: InformationPropagation.ts:utter:325-363
- 印(全体): C。内訳: 話し手の自分の記憶・自分の不足を語る C／聞き手の推量 C。

#### L-84 行動に使える記憶か（actionable / recalledThreatMemory / warnedOfThreatNear / knowsRecipe）
- 入力: 自分の knownMemories の confidence（信頼機構が有効なら）または fidelity、isPacketCurrent。
- 順序: !!m && isPacketCurrent(m.packet) && actionLevel(m) ≧ 0.5(378-380)→ 脅威は記憶の場所と自分の距離 < threatWarn なら警戒(395)。
- 値: ACTIONABLE_FIDELITY=0.5。
- 位置: InformationPropagation.ts:actionable:378-380 / recalledThreatMemory:386-389 / warnedOfThreatNear:392-398 / SpeakerTrust.ts:actionLevel:78-80
- 印(全体): A。内訳: 確信（本人が感じた確信）C／確信が無い記憶の fallback の fidelity A／isPacketCurrent A。

#### L-85 鉱脈の噂の行き先（recalledVeinTarget）
- 入力: 自分の鉱脈記憶、世界の鉱脈 state.shiohakuNodes、node.infoPacket.rootId。
- 順序: actionable でなければ null(414)→ noteActed(415)→ 自分から deedSee×3 以内にある、rootId が噂と同じ鉱脈 node を探す(417)→ なければ噂の場所(node=null)(418)→ あれば噂の場所との距離 < veinMatch で exact(419-420)。
- 値: sight = deedSee×3、veinMatch（infoDistance）。
- 位置: InformationPropagation.ts:recalledVeinTarget:409-421
- 印(全体): A。内訳: 視界の距離 C／node.infoPacket.rootId との一致（噂と実物の客観的な同一性）A。

#### L-86 噂の場所に着いた時の確かめ（checkMisledByRumor / confirmVeinRumor）
- 入力: 自分と噂の場所の距離（arrive）、dugTraceAt（L-127）。
- 順序: 着いていなければ false(430)→ 掘った跡があれば尽きた(信頼は動かさない)(433-437)→ なければ外れ：verifyBelief(…false)・dropBelief・misled++(440-442)。confirm: verifyBelief(…true)(454)。
- 位置: InformationPropagation.ts:checkMisledByRumor:429-449 / confirmVeinRumor:452-455
- 印(全体): A。内訳: 自分の位置 C／dugTraceAt の場所履歴 A（L-127）。呼び出し元（「何もなかった」の確認）は担当外で追っていない。

#### L-87 脅威の目撃と最初の警告（perceiveThreats）
- 入力: threat 側の状態 t.retreating・t.infoPacket（世界側が持つ目撃の共有パケット）、自分の知覚 threatSense(a,t,d).by（ThreatPerception＝範囲外）、threatSightSearch。
- 順序: 退却中の脅威は skip(128)→ 脅威を中心に近くの個体を走査(129-133)→ 知覚できない者は skip(133)→ パケットが無い／6tick超/動いた時は新しい目撃：目撃者が fidelity 1 で記憶し(138)、**必ず**その場で警告 utter(140)→ そうでなければ既存パケットを fidelity 1 で記憶(145)。
- 値: THREAT_RESIGHT_TICKS=6(45)、警告の fidelity=1（固定）。
- 位置: InformationSituations.ts:perceiveThreats:123-148
- 印(全体): A。内訳: 自分の知覚 C／t.retreating・t.infoPacket（脅威オブジェクトの内側・誰かが先に警告したか）A／最初の目撃者の警告と fidelity 1 は固定保証 B。

#### L-88 鉱脈の発見（perceiveVeins）
- 入力: 自分と node の距離（veinSee）、node.infoPacket（世界が持つ）、自分の鉱脈記憶の rootId、自分の w[1]・w[2]（自己w）。
- 順序: 見える範囲の最初の node(153-156)→ node.infoPacket を無ければ生成(157)→ 自分の記憶が同じ rootId なら skip(158)→ fidelity 1 で記憶(159)→ `w[1] > w[2] && w[1] > -0.3` なら即 utter(160)→ 一人1ティック1件で return(161)。
- 値: veinSee（infoDistance）、fidelity 1、w 閾値 −0.3。
- 位置: InformationSituations.ts:perceiveVeins:151-163
- 印(全体): A。内訳: 距離 C／node.infoPacket.rootId と記憶 rootId の一致（客観的な同一性）A／fidelity 1 は固定保証 B／広める判断 C(自己w)。

#### L-89 人の集まりの判定（isInGathering）
- 入力: 近くの他者の位置と数。自分が集まり場に着いているか（isAt(gatherPlace)）。
- 順序: 集まり場なら半径30m、そうでなければ gathering 距離(169)→ 半径内の他者が3人以上で true(171-174)。
- 値: GATHERING_SIZE=3、PLACE_CIRCLE_M=30。
- 位置: InformationSituations.ts:isInGathering:167-176
- 印(全体): A。根拠: 周りの他者を perceivesPerson を通さず距離だけで数える（見えない人も数える）。

#### L-90 ふだんの会話の番と話すか（processInformation）
- 入力: 世界時計 tick%4・tick%2 と id、自分の w[1]・isMute（自己w）、記憶。
- 順序: 脅威の目撃(180)→ regular = a.id%4===tick%4、gathering = !regular && a.id%2===tick%2 && isInGathering(187-189)→ どちらでもなければ skip(190)→ regular なら perceiveVeins(191)→ `w[1] <= -0.3 && !isMute` なら話さない(192)→ memoryToShare(194)→ utter・noteToldEvent・considerWritingRecord(196-199)。
- 値: SPEAK_INTERVAL=4。
- 位置: InformationSituations.ts:processInformation:179-202
- 印(全体): A。内訳: tick%4・tick%2 と id の位相 A／集まりの判定 L-89 A／w・isMute C(自己w)。

#### L-91 何を語るか（memoryToShare）
- 入力: 自分の knownMemories・eventToShare、様式の許可話題、fidelity、packet.originTick と世界時計。
- 順序: SHARE_TOPICS を threat→vein→event→recipe の順に走査(77)→ 様式が許さない話題は skip(78)→ event は 0.3×大きさ×fidelity(81)→ 他は usableMemory(m, 0.3) でなければ skip(89)→ vein は hoardsVeins なら skip(90)→ urgency（threat: 発生から12tick以内 1.5、それ以降 0.7／vein 1／recipe 0.6）×fidelity で最大を選ぶ(91-97)。
- 値: urgency の固定表(92)、EVENT_TALK_WEIGHT=0.3(52)、UNDERSTAND_FIDELITY=0.3。
- 位置: InformationSituations.ts:memoryToShare:73-100
- 印(全体): A。内訳: urgency の話題別固定重み B／fidelity（客観的）A／age=世界時計−originTick A／usableMemory L-81／hoardsVeins は L-92。

#### L-92 強欲な者は鉱脈を独り占めして話さない（hoardsVeins）【指示で印を付けて記録】
- 誰の・何: 強欲な者（w3>0.3 かつ w3>w2）が、記憶している鉱脈の情報を語らない。
- 入力: 自分の w[2]（社会・貨幣）と w[1]（言語）のみ。他者の w は読まない。
- 順序: memoryToShare 内で vein の項目に限り、usableMemory を通った後に `hoardsVeins(a)` なら continue(90)。定義は `a.w[2] > 0.3 && a.w[2] > a.w[1]`(65-67)。
- 値: 0.3（InformationSituations.ts:66。WInference.ts:40 HOARD_W3 に写し）。
- 位置: InformationSituations.ts:hoardsVeins:65-67 / memoryToShare:90
- 印(全体): C(自己w)。根拠: 本人の w だけを読む（他者の内側は読まない）。コード側は w→行動の固定規則（WInference.ts:13-14 が聞き手側でこの規則を逆に読む）として扱う。自己w直読を A とするなら A に再分類されるが、本ドキュメントの取り決めでは C。

#### L-93 作り方の世界定義と体で覚える（recipePacket / learnRecipeByPractice）
- 順序: 世界に一つの作り方パケット（文明紀ごとに更新）を実際に作った人が fidelity 1 で覚える(103-120)。
- 位置: InformationSituations.ts:recipePacket:103-109 / learnRecipeByPractice:117-120
- 印(全体): B。根拠: 作り方の中身は世界定義の固定値、覚える正確さは1で保証。

#### L-94 作り方を尋ねる（askForRecipe）
- 入力: 尋ねる人の位置・知覚される側の perceivesPerson(o, a)、応じる人 o の w[1]（自己w）、o の作り方記憶 usableMemory(…,0.3)、教える声の到達。
- 順序: 距離 ask 内・o.w[1] > −0.3(224)→ 応じる者の覚えが使える(229)→ 尋ねた人を知覚している(230-233)→ 最も近い者が教える(234-237)→ utter で聞き取れたか(245)。
- 位置: InformationSituations.ts:askForRecipe:217-252
- 印(全体): A。内訳: 応じる側の自己w・視界 C／記憶の fidelity（客観的）A。

#### L-95 助けを求める声（broadcastSos）
- 順序: fidelity 1 の sos パケットを緊急様式（人間は骨笛）で発する(205-209)。
- 位置: InformationSituations.ts:broadcastSos:205-209
- 印(全体): B。根拠: 正確さ1・様式固定。

---

### 6. SpeakerTrust（信頼と二説）

#### L-96 受け取った時の確信（initialConfidence）
- 入力: via、聞き手の信頼 trustOf(話し手)（既定0.5）、HeardFrom（clarity・guessW）、wForce(a.w, guessW)。
- 順序: 目撃は確信1(101)→ from がなければ 0.4×fidelity+0.3(102)→ 信頼・推量を取り、推量が無ければ W の項は 0(107)→ 0.4×clarity+0.4×trust+0.2×(0.5+0.5×pull)−0.1×push(108)→ [0.02, 0.95]。
- 値: CONF_MIN=0.02、CONF_HEARD_MAX=0.95。
- 位置: SpeakerTrust.ts:initialConfidence:100-109 / trustOf:83-86
- 印(全体): D。内訳: 目撃=1 B／trust の既定0.5・guessW 欠落時の既定0（初対面）D／from なしの経路で objective な fidelity を使う A／clarity・自己w・推量 C。

#### L-97 同じ説か（sameStory）
- 入力: packet.rootId、p.subject（脅威の個体 id）、場所の距離。
- 順序: rootId が違い、同じ脅威(subject>0 一致)でもなければ別説(94)→ 作り方 or 自分の目で見た同じ脅威なら同説(95)→ 距離 ≦ arrive(96)。
- 位置: SpeakerTrust.ts:sameStory:92-97
- 印(全体): A。根拠: rootId・subject という客観的な出来事／個体 ID の同一性で「同じ話か」を決める。

#### L-98 二説の持ち方（believe / reorder / keepScore / reinforce）
- 入力: 自分の knownMemories・altMemories、確信・古さ・目撃か。
- 順序: 期限切れ(live でない)は捨てる(228-237)→ 説が無ければ持つ(238)→ 同説なら reinforce（別の話し手なら独立した裏付け＋0.15×…、同じ話し手の反復は確信を上げない）(177-182)→ 食い違うなら二説目として持つ(258)→ 三説目は keepScore=確信+(目撃 0.2)−0.3×年齢比で残す二説を決める(192-196,268)。
- 値: SUPPORT_GAIN=0.15、BACKERS_CAP=4、CONF_DROP=0.12。
- 位置: SpeakerTrust.ts:believe:201-285 / reinforce:165-189 / keepScore:192-196
- 印(全体): A。内訳: 確信・裏付け・出所の数 C／live・年齢比（世界時計−発生時刻）A／同説判定 L-97 A。

#### L-99 検証の結果で確信と信頼を動かす（confirm / moveTrust / verifyBelief / dropBelief）
- 入力: 検証結果 ok、自分の接触記憶（trust）。
- 順序: ok なら確信 +0.3×(1−c)、外れなら ×0.4(322,326)→ 話し手の信頼を +0.1×(1−t) / −0.2×t、仲介者は半分(299,330)→ 外れで確信 <0.12 なら捨てる(345)。接触記憶に相手がいなければ信頼は動かない(292-297)。
- 値: CONFIRM_GAIN=0.3、REFUTE_KEEP=0.4、TRUST_UP=0.1、TRUST_DOWN=0.2、MEDIATOR_SHARE=0.5、TRUST_MIN/MAX=0.05/0.95。
- 位置: SpeakerTrust.ts:confirm:308-331 / moveTrust:288-305 / verifyBelief:337-353 / dropBelief:356-372
- 印(全体): C。

#### L-100 作り方を試す（trialRecipe）
- 入力: 自分の作り方記憶の fidelity と via、hash01(a.id, tick)。
- 順序: 信頼機構が無効なら必ず成る(379)→ 記憶なし/目撃なら必ず成る(381)→ 聞いた作り方は hash01 < m.fidelity で成否(385)→ 結果を verifyBelief に返す(387)。
- 位置: SpeakerTrust.ts:trialRecipe:378-389
- 印(全体): A。根拠: 成否を客観的な fidelity（世界側の劣化）と tick ハッシュで決める（本人が知覚できる量ではない）。目撃・自作は B（必ず成る）。

#### L-101 聞いた脅威の場所での確かめ（processTrustChecks）
- 入力: **世界時計 (tick+id)%4**、自分の脅威記憶、自分と噂の場所の距離、世界の脅威一覧から subject id で引いた th、threatSense(a, th, d)。
- 順序: 信頼機構有効・(tick+a.id)%4===0(399)→ 脅威記憶があり未確認・目撃でない・話し手あり・live(400-402)→ 噂の場所から threatSee 内(403)→ state.threats.find(id===m.packet.subject)(406)→ threatSense が知覚すれば裏付け、できなければ外れ(408-410)。
- 値: CHECK_INTERVAL=4、threatSee。
- 位置: SpeakerTrust.ts:processTrustChecks:395-412
- 印(全体): A。内訳: (tick+id)%4 の位相 A／subject id による脅威の客観的な同一性（噂と実際の脅威の対応）A／知覚 threatSense C／距離 C。

---

### 7. WInference・通訳の追尾・鈴守り・獣語り

#### L-102 語りからWを推し量る手がかり（speechCue）
- 入力: 聞こえた話題・様式。
- 順序: threat・sos は手がかりなし(49)→ 手話は vein のみ(51)→ 話した → w2 > −0.3、vein を語った → w3 ≦ max(0.3, w2)(54-58)。
- 値: SILENT_W2=−0.3、HOARD_W3=0.3（InformationSituations の規則の写し）。
- 位置: WInference.ts:speechCue:48-61
- 印(全体): B。根拠: 「W→言動」の固定規則を聞き手が逆向きに読む固定表（個体が持つ知識として全員同一・状態非依存）。

#### L-103 見た行いの手がかり（deedCue / seeDeed）
- 入力: 知覚した相手 o の job（banker/mercenary）。
- 順序: banker → w3 ≧ 0.65、mercenary → w1 ≧ 0.45 の方へ寄せる(65-66)。seeDeed は a の接触記憶に o がいる時だけ動かす(110-115)。
- 値: BANKER_W3=0.65、MERCENARY_W1=0.45。
- 位置: WInference.ts:deedCue:64-68 / seeDeed:107-116
- 印(全体): 未分類。理由: o.job（他者の内側）を読むが、「呼ぶ側（AgentInteraction。範囲外）が知覚を確認してから呼ぶ」と設計されている（WInference.ts:106）。呼び出し元を追っていないので A/C を確定できない。

#### L-104 推量の更新（moveGuess / guessOf）
- 入力: 聞き手の接触記憶の guessW、聞き手本人の w（初回の初期値＝自己w）、手がかり、感じた明瞭さ、perceived。
- 順序: perceived でなければ動かさない(85-88)→ guessW が無ければ observer.w の写しで始める(89-92)→ 手がかりの指す W へ clarity/CONTACT_STRENGTH_CAP(=3) だけ寄る(95-101)。
- 値: CONTACT_STRENGTH_CAP=3（models/RelationTypes。範囲外）。
- 位置: WInference.ts:moveGuess:84-104 / guessOf:76-78
- 印(全体): C（初期値は自己w）。

#### L-105 記録の語り口から書き手のWを読む（recordCue と authorW）
- 入力: 記録に刻まれた authorW（書いた時点の**書き手の実際の w の写し**）または packet.tone。
- 順序: 記録を読んだ聞き手が recordCue(tone) を手がかりに noteContact(…, 'record', …, true)(RecordedMedia.ts:369-375)。target は tone そのもの（`target: () => copy(tone)`、WInference.ts:71-73）。刻む側は inscribe で `authorW: [author.w[0..3]]` を保存(116)。
- 位置: RecordedMedia.ts:inscribe:116 / readRecords:369-375 / WInference.ts:recordCue:71-73
- 印(全体): A。根拠: 書き手の本物の w が記録の中身として読み手の推量の寄り先に完全にコピーされる（他者の内側を直接読む）。コードは「書かれた文面は目の前にある」として扱う（RecordedMedia.ts:374）。

#### L-106 通訳に頼られているか・通訳の位置（perceivesPerson / personFix）
- 入力: 自分の視界 sightReach(state, a, 'person', o.x, o.y)、自分の spatial.seen（人の見た記憶）。
- 順序: 見えていれば現在位置、そうでなければ記憶の最後に見た場所、どちらもなければ null(146-150)。
- 値: PERSON_MEMORY（Sight。範囲外）。
- 位置: InterpreterSense.ts:perceivesPerson:130-133 / personFix:146-151
- 印(全体): C。

#### L-107 通訳のそばへ寄る（followInterpreter）
- 入力: 自分の interpreterId・interpreterUntil、aware（呼び出し側 ThreatReaction.ts:84 が `vis !== null || recalledThreat(...)`＝本人に見えている脅威か記憶の脅威）、personFix。
- 順序: 関係が切れていれば return(170)→ aware でなければ寄らない(172-175)→ personFix なし→寄らない(178-181)→ 距離 ≦ 0.025 なら止まる(185-189)→ >0.2 なら寄らない(190-193)→ 近づく反応を設定(195-198)。
- 値: INTERPRETER_NEAR=0.05（止まる距離はその半分）、遠すぎる0.2。
- 位置: InterpreterFollow.ts:followInterpreter:168-199
- 印(全体): C。内訳: 通訳の実際の位置 actual は測定専用で判断に戻らない（184）。

#### L-108 通訳がそばにいるか（interpreterNear）
- 入力: 通訳 o の位置・energy・tongueOf(o)、自分の tongueOf、perceivesPerson(a,o)。
- 順序: 関係が切れていれば null(51)→ o が名簿に無ければ null(52-53)→ perceived && 距離 ≦ 0.05 && **o.energy>0 && tongueOf(o) > tongueOf(a)**(54-55)。
- 位置: BeastTalk.ts:interpreterNear:48-58
- 印(全体): A。内訳: 知覚・距離 C／通訳の energy・獣の言葉の通じ具合（他者の内側）A／名簿（世界の生死）A。

#### L-109 獣に語りかける（tryGuide）
- 入力: 自分の avoidBeastUntil・talkTick・intellect・tongueOf、通訳 interp、脅威 t.retreating・t.kind、**脅威の hunger（wildIndividual）**、spaceHash(a.id×7919+t.id, tick)。
- 順序: 脅威が退却中/種類除外/非社会的存在なら false(66)→ avoidBeastUntil・TALK_INTERVAL(8) 内なら false(67)→ 通訳があれば同伴(68)→ 自分の言葉が0で通訳もなければ false(70)→ skill=max(自分, 通訳の tongue)(75)→ chance=clamp((0.1+0.6×skill+0.4×知性)×(1−0.6×hunger)×(apex?0.3:1), 0.02, 0.85)(78)→ hash<chance で t.retreating=true、guided=true(79-83)→ 失敗は spatialFailure(90)。
- 値: TALK_INTERVAL=8、HIGHLANDER_TONGUE=0.3、apex は rock_devourer・abyss_wyrm、hunger 既定0.5。
- 位置: BeastTalk.ts:tryGuide:64-91
- 印(全体): D。内訳: 自分の言葉・知性・間隔 C／脅威の hunger（客観的な隠れた内側）A・欠落時の既定0.5 D／通訳の tongueOf（他者の内側）A／t.retreating・t.kind（脅威オブジェクト。知覚の確認は呼び出し側）A／apex 係数 0.3 は種類の固定表 B／ハッシュ乱数 未分類。

#### L-110 より通じる人を探す（betterSpeakerNear）
- 入力: 近くの人の tongueOf(o)、自分の tongueOf、perceivesPerson(a,o)。
- 順序: 400m 内の社会的存在(57)→ **tongueOf(o) > mine+0.05 でなければ skip**(58)→ perceivesPerson(a,o)(59)→ 知覚した者のうち tongueOf 最大(61)。
- 値: INTERPRETER_SEEK_M=400(34)。
- 位置: BeastTalk.ts:betterSpeakerNear:94-104
- 印(全体): A。根拠: 他者の獣の言葉の通じ具合（内側）で候補を比較する。知覚は後段。

#### L-111 獣語りの対策候補（beastTalkCandidates）
- 入力: 自分の intellect・interpreterUntil・avoidBeastUntil・talkLevel、betterSpeakerNear。
- 順序: learn_beast_tongue = 0.35+0.5×知性(109)→ ask_interpreter = 関係中なら0.1／近くに通じる人がいれば 0.55／いなければ 0.15(110)→ avoid_beasts = 回避中なら0.1／0.2+0.5×talkLevel(112)。
- 位置: BeastTalk.ts:beastTalkCandidates:106-113（呼び出し元 SpatialCountermeasures は範囲外）
- 印(全体): A。内訳: 自分の知性・履歴 C／ask_interpreter の点は他者の tongue を使う L-110 A。

#### L-112 獣の言葉を学ぶ・通訳を頼る（learnBeastTongue / askInterpreter）
- 順序: learnBeastTongue: energy<10 なら false(117)→ betterSpeakerNear があれば +0.12、なければ +0.04、energy−2(118-121)。askInterpreter: betterSpeakerNear がいなければ false、いれば interpreterId・interpreterUntil を置く(126-130)。
- 値: LEARN_ALONE=0.04、LEARN_TAUGHT=0.12。
- 位置: BeastTalk.ts:learnBeastTongue:116-122 / askInterpreter:125-131
- 印(全体): A。根拠: 教わる速さ・通訳の選択が他者の tongue（L-110）に依存。

#### L-113 鈴守りの導き（guideLost / guidedStep）
- 入力: 迷子が鈴守りを知覚しているか（perceivesPerson(lost, w)）、lost.guidedTo、a.y と導かれた先。
- 順序: 既に導いていれば付き添いのみ(226-229)→ 迷子が鈴守りを知覚していなければ導けない(230-233)→ 知覚していれば guidedTo={x: lost.x, y: 0.36, by: w.id}(234)→ guidedStep: a.y ≧ g.y で覚えを手放す・そうでなければ目的地へ歩く(241-250)。
- 値: GUIDE_Y=0.36（導く先の高さ。固定）、MIST_LINE_Y=0.26。
- 位置: BellGuide.ts:guideLost:225-237 / guidedStep:240-251
- 印(全体): B。内訳: 迷子の知覚 C／導かれる先の高さ 0.36 が固定値（個体の状況に依らない保証された行き先）B。
- 呼び出し元（鈴守りが誰を迷子として見つけるか）: HumanBehavior.ts:241-251。mistLevel>0.25（引数。出所は decideAgent 側。本ドキュメントでは追っていない）と nearestSeen（鈴守りの視界）。距離 <0.05 で guideLost。担当外のため追えない部分あり。

---

### 8. RecordedMedia（記録）

#### L-114 記録を書けるか（canWrite）
- 入力: 自分の w[1]（自己w）、isMute、age/maxAge、speaksNoWords。
- 順序: 社会的存在・非 isMute・w2>0.12・成人(FERTILE_START_RATIO 以上)・言葉あり(217)。
- 値: WRITER_MIN_W2=0.12(69)、FERTILE_START_RATIO（worldConstants。範囲外）。
- 位置: RecordedMedia.ts:canWrite:215-218
- 印(全体): C(自己w)。

#### L-115 書く衝動の蓄積と書く（considerWritingRecord / writeRecord）
- 入力: 自分の w[1]（自己w）・w[3]・w[2]、語った記憶の fidelity・話題の importance、larder.materials、位置 y、近くの記録（L-116）。
- 順序: canWrite でなければ return(184)→ recordUrge += w2×m.fidelity×importance×0.08(186)→ <1 なら return(187)→ recordUrge=0・writeRecord(188-189)→ 近くに同じ記録が見えれば書かない(199)→ 脅威以外で w4>0.3 && w4>w3 && 材≧1 なら石碑（材−1）(200-208)→ それ以外は y>0.5 なら塩華アシ紙、他は木札(209-212)。
- 値: RECORD_URGE_RATE=0.08、STELE_MIN_W4=0.3。
- 位置: RecordedMedia.ts:considerWritingRecord:182-195 / writeRecord:198-213
- 印(全体): A。内訳: 自己w・材・位置 C(自己w)／m.fidelity（客観的）A。

#### L-116 近くに同じ記録が見えるか（perceivedRecord / hasNearbyRecord）
- 入力: 世界の記録一覧 infoRecords、r.packet.rootId、距離、goodsReach（自分が置かれた物を見分ける視界）。
- 順序: rootId が同じ・条件を満たす記録(164)→ duplicateRecord 距離内(166)→ goodsReach 内なら「見た」＝書かない(167-170)、外なら見えず書く(171)。
- 位置: RecordedMedia.ts:perceivedRecord:160-175 / hasNearbyRecord:177-179
- 印(全体): A。内訳: 視界 C／rootId の一致（客観的な同一情報か）A。

#### L-117 押し出された記憶を書き残す（onMemoryDisplaced）
- 入力: 押し出された記憶 old（threat は除外）、自分の canWrite、山の民の energy、sandRoomAt(place)（粗い場の区画の砂絵の数）。
- 順序: threat・使えない記憶(usableMemory 0.5)なら return(225)→ canWrite なら writeRecord(226-229)→ 山の民で energy≧25 なら砂絵：区画の余地(231-235)→ 近くの記録が見えれば描かない(236)→ 描く(237-241)。
- 値: SAND_DRAW_ENERGY=25、usable の fidelity 下限 0.5。
- 位置: RecordedMedia.ts:onMemoryDisplaced:224-243
- 印(全体): A。内訳: 自分の体力・書く資格 C／old.fidelity（客観的）A／sandRoomAt（区画の砂絵数。本人は区画の容量を知覚しない）A。

#### L-118 残したい記憶の選び方（memoryWorthRecording）と砂絵・潮珀・塩像
- 入力: 自分の knownMemories・eventMemories の lasting、fidelity ≧0.5。
- 順序: 話題の優先順 recipe→event→vein→(長く残る媒体を除く)threat(141)→ usableMemory(…,0.5) の最初(143)。inscribeSandMandala(247-255)・inscribeShiohakuCrystal(258-268)・engraveSaltStatue(271-275)が使う。結晶は封じた場所で同じ情報の結晶が見えなければ封じる(262)。
- 値: 話題の優先順は固定。
- 位置: RecordedMedia.ts:memoryWorthRecording:140-146 / inscribeSandMandala:247 / inscribeShiohakuCrystal:258 / engraveSaltStatue:271
- 印(全体): A。内訳: 話題の優先順 B／fidelity ≧0.5（客観的）A／近くの結晶の判定 L-116 A。

#### L-119 訳して書き残す（considerTranslating）
- 入力: 自分の canWrite・tongueSettled・isPractical(a, 記録の言語)・母語、近くの母語の記録（perceivedRecord）。
- 順序: canWrite && 母語定着 && 実用水準 && 記録の言語≠自分の母語(322)→ 近くに自分の言葉の同じ記録が見えれば書かない(323)→ y>0.5 でアシ紙、他は木札(324-325)。
- 位置: RecordedMedia.ts:considerTranslating:320-328
- 印(全体): A（L-116 の rootId 一致）。他は C。

#### L-120 記録を読む（readRecords）
- 入力: **世界時計 (tick+2)%4** と id、記録との距離（read）、isPacketCurrent、読み手の理解 understanding・種族、記録の fidelity・legibility・様式、聞き手の記憶。
- 順序: phase=(tick+2)%4、a.id%4≠phase なら skip(335-337)→ 距離 ≦ read(339-340)→ 古びた出来事は読まない(342)→ clarity=骨笛なら1／understanding(344-346)→ got = fidelity×legibility×translationRate×clarity（石碑等は +0.3）(347-348)→ got < 0.3 なら読めない(351-357)→ 外国語なら hearLanguage・訳(358-362)→ wouldRemember(364)→ 欠けて記憶(365)→ 書き手の接触記憶を動かす L-105(375)。
- 値: UNDERSTAND_FIDELITY=0.3、ECHO_BONUS=0.3、read 距離（infoDistance）。
- 位置: RecordedMedia.ts:readRecords:331-390
- 印(全体): A。内訳: tick+2 の位相と id A／isPacketCurrent（世界時計−発生時刻）A／r.fidelity（客観的）A／書き手の w の取り込み A(L-105)／理解・距離・視界 C。

#### L-121 記録の物理的消失（decayRecords）
- 順序: 媒体ごとの寿命・気候・水没で legibility が下がり、0.25 を下回ると消える。個体の判断ではなく世界の物理。
- 位置: RecordedMedia.ts:decayRecords:278-314
- 印(全体): 未分類。理由: 個体の判断ではなく世界の物理過程（記録した者・読む者の選択に先立つ劣化）。

---

### 9. WayTelling（道・危ない升）

#### L-122 尋ねる相手の選び方（askable）
- 入力: 自分の位置・近くの人の位置、perceivesPerson(a, o)。
- 順序: 教わる距離（TEACH_M=300m。SpatialCountermeasures.ts:43）内(33)→ 知覚していなければ除外(34-37)→ 最も近い（同距離は id 小）(38-41)。
- 位置: WayTelling.ts:askable:25-45
- 印(全体): C。

#### L-123 迷った升を聞いて覚える（hearHazards / tellHazards）
- 入力: 話し手の spatial.memories（近ごろ迷った升＝話し手自身の覚え）、聞き手の heardHazards。
- 順序: astray かつ HAZARD_MEMORY(480) 以内の升を聞き手が覚える（話し手の id と tick）(50-59)→ 古い聞き覚えを薄れさせる(61-64)。
- 値: HAZARD_MEMORY=480、HAZARD_WITNESSES=2（SocialPackets.ts:126-127）。
- 位置: WayTelling.ts:hearHazards:48-66 / tellHazards:69-71（会話から InformationPropagation.ts:326-329）
- 印(全体): C。

#### L-124 道を教わる（askTheWay）
- 入力: 教え手 guide の speaksNoWords・spatial.known（升→踏んだ回数）、自分の spatial.known、understanding(a, langOf(guide))。
- 順序: askable がいなければ false(75-76)→ guide が言葉を持たない子なら話さず false(78-81)→ hearHazards(82)→ **guide.spatial.known.size < a.spatial.known.size + 2 なら教わるほどの道ではない**(85-88)→ clear=understanding(89)→ guide が知る**全升**を floor(n×clear) で自分の知る数へ書き写す(90-93)→ guide の知性が GROW_TEACH だけ伸びる(94)。
- 値: TEACH_M=300、TEACH_MORE=2、GROW_TEACH=0.05。
- 位置: WayTelling.ts:askTheWay:74-98（呼び出し SpatialCountermeasures.ts:242）
- 印(全体): A。内訳: 教え手の知る升の数 guide.spatial.known.size を直読して成否を決める（コメント84は「話した数を比べる」だが実装は他者の内側の直読）A／知る全升を一括で転写し、教え手が選んで話すのではない B／相手の選び方・言語 C。

#### L-125 人から聞いた危ない升（heardDanger）
- 入力: 自分の heardHazards（升→話し手→聞いた tick）。
- 順序: 別々の話し手が HAZARD_WITNESSES(2) 人以上、かつ HAZARD_MEMORY(480) 以内(102-106)。
- 位置: WayTelling.ts:heardDanger:101-107
- 印(全体): C。

---

### 10. SocialPackets / PlacePackets / InformationTranslation（担当ファイルの残り）

#### L-126 社会の区画の集計（processSocialPackets）
- 順序: 120tick ごと(155)に人間を家族→近隣→地域へ集計し、hazards（2人以上が迷った升）等を state.space.social に書く。
- 位置: SocialPackets.ts:processSocialPackets:154-242
- 印(全体): 未分類。理由: 個体の判断ではない世界側の集計（tick%120 の全体信号）。src 全体の grep（`space.social`・`.hazards`）で読み手が見つからず、判断には接続されていない（コメント221-222「人の道の選び方へは渡さない」と一致）。

#### L-127 掘った跡の判定（dugTraceAt）
- 入力: 世界の場所一覧 state.space.places の kind と history（掘った履歴）。
- 順序: pit/cave/ruin で、位置との距離 ≦ r+p.radius、かつ履歴に 'dug' があれば true(129-134)。
- 位置: PlacePackets.ts:dugTraceAt:128-135（呼び出し InformationPropagation.ts:433）
- 印(全体): A。根拠: 場所の履歴（誰かがそこを掘ったという世界の台帳）を直読して「尽きた」か「外れた」かを決める。コメントは「その場で見て分かる」とするが、見分ける知覚の判定は無い。

#### L-128 PlacePackets のその他（digAt / noteAtPlace / syncPlaces / relax / wearPits / updatePlaces）
- 位置: PlacePackets.ts:41-296
- 印(全体): 未分類。理由: 世界の物理・履歴の書き込みで、個体の話す・聞く・信じる・学ぶの判断ではない（knowsOmen は measurement 用 267）。

#### L-129 観測者向けの翻訳（translateForObserver / garbleText ほか）
- 位置: InformationTranslation.ts:288-343（garbleText は誤伝の文字欠け L-82 から呼ばれる:314-324）
- 印(全体): 未分類。理由: 将来のプレイヤー（観測者）向けの表示変換で、住民の判断ではない。garbleText のみ誤伝の乱数的欠けとして L-82 に含めた。

---

### 集計表

| 印(全体) | 件数 | 備考 |
|---|---|---|
| A | 52 | 世界時計の位相（tick%N・実体の時計）、他者の内側（wealth・skill・tongue・known 数・患者の身体）、客観的 fidelity・rootId・subject id、世界の名簿・台帳・集計 |
| B | 13 | 固定表・固定値・保証された結果（credit=1、0.5、+1 の評価、移動量、導く先 0.36、警告の fidelity 1 など） |
| C | 47 | うち純粋な C 41、C*（聞き取り・物理ゲートなど）4、C(自己w)＝自分の w を直読 2。 |
| D | 6 | 入力欠落の既定値（load=0、trust=0.5、guessW 欠落=0、脅威の hunger=0.5） |
| 未分類 | 9 | 擬似乱数（hash01/spaceHash）、世界の物理・集計で個体判断でないもの、呼び出し元未追跡 |
| 追えない | 2 | L-43（Skills・Exposure・Trade の中身は担当外）、L-72（呼び出し元なし） |
| 合計 | 129 | |

「C(自己w)」「C*」を C に合算した C=47。自己w直読を A とみなす場合の影響を受ける印付けは、L-20, L-63, L-79, L-88, L-90, L-92, L-94, L-114, L-115, L-73, L-60, L-104（自分の w を条件・係数に使う箇所。他者の w を読む箇所は L-105 のみ）。

### 担当外のため追えなかった点（事実のみ）
- space/SpatialCountermeasures（spatialCandidates・executeSpatialCountermeasure）、Medicine（presentHealers・chooseHealer・supplied）、Trade（buyGood・buyFood）、Skills（learnTrade・learnFrom・skillLevel）、Exposure（makeClothing・buildDwelling）、ThreatPerception（threatSense）、space/Sight（sightReach・goodsReach）、Relations.noteContact・InstitutionExpectation.interpretTrust、AgentInteraction（seeDeed の呼び出し）の内部。本書では呼び出し側の読みと、それらが返す値を C/A に分ける根拠だけを記した。
- *Meter 由来・state.*counts の値を判断が読む箇所（印A 候補）は、担当ファイルの範囲では見つからなかった。

---

# 第7節 社会・組織・信念・名声・方針ボット

## 社会・組織・信念・名声・共同体・方針ボット・海山の民の行き先 判断基準の監査

- 対象: リポジトリ（branch main, HEAD 35dcc9c）。読み取り専用。
- 手順: `src/engine/SimulationEngine.ts` step() の順（processRenown → processConflictsAndCommunities（processCommunities 毎ティック、reviewOrganizations 100tick 毎）→ processSociety → processUpbringing → processPlayers → processCivilization → processBelief → processPlaceGeneration → observeEra）に沿って読んだ。
- 印: A=本人が知覚・記憶できないもの（世界の集計・他者の内部値・世界時計 tick%N）／B=固定・台本／C=本人の知覚・記憶・身体・履歴／D=入力が未定義・欠落。複数なら D>A>B>C で総合印。
- 「他者の w」「他者の zeal/grievance/wealth/satiety/energy/task/expectations」の直接読みは、知覚判定を通していない限り A とした。
- 範囲外ファイルを呼んでいて中身を読んでいない箇所は「追えない」と明記した（末尾に一覧）。
- 注: BeliefMissions.ts は担当ファイル一覧に無いが、BeliefSystem.ts が `processBelief` を再エクスポートする信念の実体なので含めた。QuestBoard.ts / Gatherings.ts / CaravanCompany.ts / QuestWitness.ts は呼び出し先として必要な部分だけ読んだ。

---

### 1. SocietySystem.ts（依頼・隊商・務め）

#### S-01 社会処理の入口ゲートと務めの失効
- 誰の/何: 全居住者(isSocialBeing)の「務め(task)」の持続、依頼掲示板の見直しの発動。
- 入力: 世界時計 `state.tick`、本人の `a.task.until`。
- 順序: ①領域・依頼・隊商がすべて空なら return(L78) → ②`tick % 20 === 7` の時だけ依頼見直し(L82) → ③隊商移動・務め追従・集まり → ④`tick > a.task.until` で務めを解く(L87)。
- 閾値: QUEST_REVIEW_INTERVAL=20, OFFSET=7 (L38-39)。
- 場所: SocietySystem.ts:processSociety:77-88
- 印: **A**（根拠: `state.tick % QUEST_REVIEW_INTERVAL === QUEST_REVIEW_OFFSET` の世界時計ゲート。務めの失効は本人の task.until=C）

#### S-02 依頼の引き受け選択
- 誰の/何: 依頼掲示板の依頼を引き受けるか（reviewQuestBoard→QuestBoard.reviewRequests→acceptByChoice）。
- 入力/順序/閾値: QuestBoard.ts は担当外で、acceptByChoice の中身は読んでいない。
- 場所: SocietySystem.ts:reviewQuestBoard:92-107（assign コールバックのみ可視）
- 印: **追えない**（理由: 引き受け条件が QuestBoard.ts にあり担当ファイル外。QuestWitness.knowsQuest(掲示板の前 deedSee=150 以内/依頼主を知覚)の存在は確認）

#### S-03 討伐依頼の達成判定
- 誰の/何: 討伐依頼の引き受け手(takers)が「果たした」と扱われるか。
- 入力: 世界の脅威 `th`（存在・`th.retreating`）、引き受け手の脅威知覚(QuestWitness.perceivesThreat→threatSense)、`q.targetLastTick`/`q.sawTarget[a.id]`。
- 順序: ①`th` があれば noteHuntSight(各引き受け手が知覚した tick を記録) → ②`th && !th.retreating` なら継続(L144) → ③huntWitnesses で「退くのを知覚した者」または「消える直前まで知覚していた者」だけを `knew` に → ④knew が空なら期限まで継続(L146-152)、いれば completeQuest。
- 閾値: なし（知覚定義は既存）。
- 場所: SocietySystem.ts:followTasks:138-156; QuestWitness.ts:noteHuntSight:143, huntWitnesses:155
- 印: **A**（根拠: ゲートが世界側の脅威の内部フラグ `th.retreating` と脅威の存否を直接読む(L144)。結末の担い手は本人知覚=C）

#### S-04 採取依頼の達成
- 誰の/何: 採取依頼の引き受け手が材を持ち帰り報酬を得る。
- 入力: 本人位置と依頼地点の距離、`a.task.until`、積載(fitLoad)。
- 順序: ①依頼地点60m以内の引き受け手 → ②務めの終了を「今+6tick」に短縮(L159) → ③until 到達者がいれば全員が GATHER_AMOUNT 分を担げる量(fitLoad)だけ採取し完了。
- 閾値: GATHER_AMOUNT=2, GATHER_WORK_TICKS=6 (L40-41)、到着半径 m(60)。
- 場所: SocietySystem.ts:followTasks:157-178
- 印: **B**（根拠: 作業時間6tick・採取量2が固定で、到着すれば成功が保証される。到着距離・積載は本人位置/身体=C）

#### S-05 隊商に同行する者（率いる者・護衛）の行き先
- 誰の/何: 隊商の率い手と護衛が、隊商の位置を目指すか保持した場所を目指すか。
- 入力: 本人の視界(sightReach 'person')で見える隊商の位置、本人が保持している task の座標。
- 順序: 隊商が進むたび各隊員で followCaravan: 見えていれば task 座標を隊商位置へ、見えなければ前のまま(追尾しない)。
- 場所: SocietySystem.ts:moveCaravans:331-335; CaravanCompany.ts:followCaravan:43-60
- 印: **C**（根拠: `d <= sightReach(state,a,'person',c.x,c.y)` の本人視界と本人の保持座標のみ）

#### S-06 護衛依頼の報酬対象
- 誰の/何: 隊商が着いた時に護衛依頼の報酬を受ける引き受け手。
- 入力: `to`(行き先領域が生きているか=世界状態)、各引き受け手が隊商を知覚できているか(presentAtCaravan)。
- 順序: ①`to` が無ければ present=空 → 依頼失敗(L383-389) → ②`to` があれば presentAtCaravan の者だけ完了・支払い。
- 場所: SocietySystem.ts:finishCaravan:380-390; CaravanCompany.ts:presentAtCaravan:23
- 印: **A**（根拠: 行き先領域の廃墟状態 `liveTerritory(...)` の世界状態が可否を決める。居合わせ判定自体は本人視界=C）

#### S-07 隊商の率い手の選定
- 誰の/何: 領域間交易で隊商を率いる人。
- 入力: 送り手領域の住人全員の `task`・年齢・`workCapacity`・`energy`・`job`。
- 順序: ①freeResidents(task===null・大人・energy>=45)(L66-72) → ②`leaderPick`(Carrying 由来)があればそれ、なければ job==='merchant' の最小 id → ③なければ energy 最大(同値は id)(L215)。
- 閾値: energy>=45(L70)。
- 場所: SocietySystem.ts:dispatchCaravan:204-215, freeResidents:66-73
- 印: **A**（根拠: 他者の `a.task`/`a.energy`/`a.job` を世界が直接読んで選ぶ。最小 id 規則は B）

#### S-08 隊商の食料買い集め
- 誰の/何: 住人が余り食料を率い手に売る量と値。
- 入力: 住人の `sellable/sellableFar`(余り)、`askPrice`(その住人の言い値)、率い手の `wealth`、積載容量。
- 順序: 住人全員を巡り、`spare=avail*share`、`price=askPrice(...)`、`afford=min(spare, leader.wealth/price)`、容量まで買う。住人の同意判断はなく売却は強制。
- 閾値: share は呼び出し元(trade: TRADE_FOOD_SHARE=0.15 等)、spare<=0.01 で skip (L226)。
- 場所: SocietySystem.ts:dispatchCaravan:222-247
- 印: **A**（根拠: 他者の larder・言い値・setAside を世界が読み、売り手本人の判断を介さず移す）

#### S-09 隊商の護衛の割り当て（守りの契約）
- 誰の/何: 守りの契約を結んだ傭兵団員が護衛になる。
- 入力: `from.government.guardOrgId`、団員の `task===null`・大人。
- 順序: 団員を id 順…先頭2人(`slice(0,2)`)を強制割当。いなければ率い手が個人依頼で護衛を募る(L283-294)。
- 場所: SocietySystem.ts:dispatchCaravan:275-295
- 印: **A**（根拠: 他者の task・組織の契約状態を読み強制割当。人数2は固定=B）

#### S-10 道中の脅威と護衛の防御
- 誰の/何: 脅威が隊商に近づいた時、護衛が守るか／積荷が奪われるか。
- 入力: 脅威と隊商の座標(世界)、護衛の位置(200m以内)、護衛の脅威知覚(perceivesThreat)。
- 順序: ①120m以内の脅威 → ②隊商200m以内の護衛のうち脅威を知覚している者(escorts) → ③1人以上いれば脅威 hp を `0.8*combatPower*(武器1.5)` 削る → ④誰もいなければ積荷の5%/tick を脅威が奪う(L359)。
- 閾値: danger=m(120)、護衛距離 m(200)、CARAVAN_LOSS_PER_TICK=0.05(L46)。
- 場所: SocietySystem.ts:moveCaravans:336-367; QuestWitness.ts:perceivesThreat:86
- 印: **A**（根拠: 隊商・脅威の世界座標と、護衛の「隊商の近く(200m)」を知覚でなく世界距離で選別。護衛の防御可否の脅威知覚は C）

#### S-11 到着した積荷の売却先
- 誰の/何: 行き先領域の住人が積荷を買う量。
- 入力: 住人の `foodHeld`(蓄え)、`wealth`、率い手の `priceSeen.food*1.2`。
- 順序: 各住人 `want = 2 - foodHeld(r)`(蓄え2日分に満たない人)が買える分だけ強制購入。率い手がいなければ住人に均等分配。
- 閾値: 2(日分)固定 (L460)、1.2倍 (L458)。
- 場所: SocietySystem.ts:sellCargo:438-470
- 印: **A**（根拠: 他者の larder 量・wealth を直接読む。2日分・1.2倍は B）

#### S-12 討伐を受けた者が武具なしで立ち向かうか
- 誰の/何: 依頼で討伐に向かう者が戦闘員(fighter)として扱われるか(ThreatReaction.ts:47, space/ThreatDens.ts:258 が参照)。
- 入力: `a.task.kind==='quest'` と `a.intent.startsWith('依頼を受けて脅威')`。
- 順序: 両方真で isHunter=true。
- 場所: SocietySystem.ts:isHunter:188-190。依頼時に設定される意図文字列は `'依頼を引き受けて脅威の討伐へ'`(L103)。
- 印: **D**（根拠: 照合文字列 `'依頼を受けて脅威'` と、assign が書く `'依頼を引き受けて脅威の討伐へ'` は先頭が一致せず startsWith は偽。`'依頼を受けて脅威'` を intent に書く箇所は src 全体の grep で見つからない＝照合する入力が生成されない）

---

### 2. SocialInstitutions.ts（裁き・民兵・徒弟・免許）

呼び出し元: reviewGovernments(100tick 毎の world 時計 `tick % COMMUNITY_REVIEW_INTERVAL(100)===0`、統治のある領域のみ) / reviewRelations(戦時のみ draftMilitia) / pursuePurpose(ギルドのみ guildCrafts)。

#### S-13 裁き手の選定（W による候補）
- 誰の/何: 領域の裁き手(判事)を選ぶ。
- 入力: 領域住人全員の `w`、領域/国の住人 W の平均・標準偏差(unitStats)、各人の `grudgeUntil`・年齢・workCapacity。
- 順序: 大人かつ `grudgeUntil<=0` の者について `bias=max|z_i|(i=0..3)`、`score=z_w2 − 0.5*bias` の最大(L55-68)。予期による選定(S-23)が空の時だけ使う(L80)。
- 閾値: 0.5 係数(L61)、MIN_SPREAD=0.01(L37)。
- 場所: SocialInstitutions.ts:judgeOf:55-68
- 印: **A**（根拠: 全住人の w と unitStats(領域/国の W の平均・SD)＝世界集計、他者の grudgeUntil）

#### S-14 裁きの開催と当事者
- 誰の/何: 恨み(grudge)を持つ住人が裁きの場に出るか。
- 入力: 各住人の `grudgeUntil>tick`、予期による判事(S-23)、judgeOf(S-13)。
- 順序: ①`parties=grudgeUntil>tick` の住人全員(L72、知覚・自己判断なし) → ②予期で判事 → ③無ければ W で判事 → ④目撃者は trialWitnesses(S-22)。
- 閾値: ACCEPT_TRIAL=0.5(L39)ほか S-15/S-16。
- 場所: SocialInstitutions.ts:holdTrials:71-136
- 印: **A**（根拠: 世界が全住人の grudgeUntil を読み当事者・判事を決める。当事者は知覚して裁きを求めているわけではない）

#### S-15 裁きを受け入れるか
- 誰の/何: 当事者が判事の裁きを受け入れるか。
- 入力: `wForce(a.w, judge.w)`(判事の実 w)、`rel(a,2,st)`(unitStats 平均/SD に対する当人の w3 の z)。
- 順序: `jf.push>jf.pull` なら accept=0、そうでなければ `0.6*clamp(0.5+pull,0,1) + 0.4*unit(rel(a,2,st))`。`accept<0.5` なら拒否。
- 閾値: ACCEPT_TRIAL=0.5(L39)、0.6/0.4 係数(L104)、unit=clamp(0.5+z/6)(L50)、FORCE_SCALE=0.5(WForces.ts:29)。
- 場所: SocialInstitutions.ts:holdTrials:103-105
- 印: **A**（根拠: 判事の w を直接読む(`judge.w`)。さらに unitStats の領域/国 W 分布＝世界集計）

#### S-16 恨みの解消・科料・不満
- 誰の/何: 受け入れた当事者の恨みが解けるか、科料額。
- 入力: 当人の `wealth`、`accept`、`rel(a,3,st)`。
- 順序: 科料=min(wealth, min(2, wealth*0.1)) を強制徴収(L112) → `accept − 0.5*unit(rel(a,3,st)) >= 0.3` なら解消(grudgeUntil=tick, rebellion−3)、そうでなければ不満+5。
- 閾値: RESOLVE_GRUDGE=0.3(L40)、UNRESOLVED_GRIEVANCE=5(L41)、科料上限2・10%(L112)。
- 場所: SocialInstitutions.ts:holdTrials:111-130
- 印: **A**（根拠: unitStats の w4 の z(領域/国 W 分布)を使う。科料額の固定式は B）

#### S-17 民兵に応じるか（徴募）
- 誰の/何: 戦時、領域の住人が民兵として国境へ向かう。
- 入力: 住人の w2・w3 の z(unitStats 基準)、`zeal`、`satiety<30`、`task===null`、年齢、`energy>=50`、`job!=='mercenary'`。
- 順序: ①既存の民兵の務めを +110tick 延長(L142) → ②不足(MILITIA_SIZE=4 に対し)分だけ、`will=0.35*unit(z_w3)+0.35*unit(z_w4)+0.3*zeal−(satiety<30?0.3:0)−0.3` が `MILITIA_WILL−0.3=0` 以上の者を will 降順(同値 id)で採用(L146-151)。※コメントは「w3とw4」、コードは `rel(a,2)`=w3、`rel(a,3)`=w4。
- 閾値: MILITIA_SIZE=4(L35)、MILITIA_WILL=0.3(L42)、energy>=50(L149)、110tick(L142,155)。
- 場所: SocialInstitutions.ts:draftMilitia:139-160
- 印: **A**（根拠: unitStats(領域/国の W 集計)と他者の w/zeal/satiety/task を世界が直接読み、本人の同意・知覚を介さず募る）

#### S-18 親方になるか（徒弟）
- 誰の/何: ギルド構成員のうち弟子を取る親方。
- 入力: 構成員の `knowsRecipe`、`rel(a,3,st)+rel(a,1,st)`(unitStats 基準)。
- 順序: `knowsRecipe(a) && z_w4+z_w2>=MASTER_WILL(0)`。
- 閾値: MASTER_WILL=0(L43)。
- 場所: SocialInstitutions.ts:guildCrafts:177
- 印: **A**（根拠: 他者の知識状態 knowsRecipe と unitStats 基準の z）

#### S-19 弟子の選択と弟子入り
- 誰の/何: 若者が親方の弟子になる。
- 入力: 若者の年齢比(0.12〜0.35)、`!knowsRecipe`、`drawnBy(x.w, m.w)`(親方の実 w)、`rel(y,0,st)`。
- 順序: 親方ごとに、条件を満たす若者を w1 の z 降順(同値 id)の先頭1人 → learnRecipeByPractice で強制習得。
- 閾値: 年齢比 0.12/0.35 (L180)。
- 場所: SocialInstitutions.ts:guildCrafts:178-190
- 印: **A**（根拠: 親方の実 w(m.w)を読む drawnBy、若者の知識状態、unitStats 基準。若者本人の同意判断なし）

#### S-20 免許料の額と対象
- 誰の/何: ギルドが外の職人から免許料を取る。
- 入力: 構成員全員の w3 の z 平均(`guildW3`)、長の w3 の z、住人の `job`・`orgId`。
- 順序: 長がいて `guildW3>0` の時だけ施行 → fee=clamp(0.2+0.4*unit(rel(leader,2,st)),0.2,0.6) → 組織外の職人職(artisan/weaponsmith/apothecary/builder)の住人全員が対象(L204-206)。
- 閾値: 0.2〜0.6(L202)、guildW3>0(L198)。
- 場所: SocialInstitutions.ts:guildCrafts:191-206
- 印: **A**（根拠: 構成員全員の w の集計と unitStats。対象は世界が job/orgId を走査して決める）

#### S-21 免許を守るか（遵守）
- 誰の/何: 外の職人が免許料を払うか。
- 入力: `rel(a,2,st)`、本人の免許予期(`licenseLean`: 組織への正当性・制裁予期。C)、本人の wealth。
- 順序: `comply = rel(a,2,st) + licenseLean >= LICENSE_COMPLY(−1)`。comply なら `min(wealth, fee)` を強制徴収、否なら無免許で長の不満+1・本人に恨み(holdGrudge)・偉業報告。
- 閾値: LICENSE_COMPLY=−1(L44)。
- 場所: SocialInstitutions.ts:guildCrafts:207-234
- 印: **A**（根拠: `rel(a,2,st)` は unitStats の領域/国 W 平均・SD を使う世界集計。licenseLean は本人の予期=C）

---

### 3. InstitutionExpectation.ts（制度予期：記憶）

#### S-22 予期の書き込みと薄れ
- 誰の/何: 本人が担い手(裁き手・通訳・組織)について予期を形成・強化する。
- 入力: 本人の `expectations`、担い手を本人が知覚できたか(perceivesPerson)。
- 順序: noteExpectation: 同一担い手の予期があれば `min(1, liveStrength + (used 0.35|watched 0.15))`、無ければ新規(最大12件、超えたら最も薄れたものを押し出し)。薄れは読む時 `strength*exp(−(tick−seenTick)/900)`。利用者・当人・目撃者への積み込みは、その時に本人が担い手を知覚した者だけ(copresentWith)。
- 閾値: FADE_TICKS=900, USE_GAIN=0.35, WATCH_GAIN=0.15, WITNESS_CAP=4 (L28-33)、EXPECTATION_CAP=12(models/ExpectationTypes.ts:12)。
- 場所: InstitutionExpectation.ts:noteExpectation:82-142, copresentWith:325, trialWitnesses:269, noteTrialOutcome:252, noteInterpretation:160
- 印: **C**（根拠: 本人の予期配列、`perceivesPerson(state,w,h)` の本人視界、本人の履歴）

#### S-23 予期による裁き手の選定
- 誰の/何: 領域の裁き手を、住人たちの予期の合算票で決める。
- 入力: 領域の全住人の `expectations`(role==='trial')、候補の生存・資格。
- 順序: 全住人を走査し、当事者は重み1、第三者は0.5で `w*liveStrength*legitimacy` を票にする。合計票最大の候補が `>=0.05` なら採用、無ければ W による選定(S-13)へ。
- 閾値: THIRD_PARTY_WEIGHT=0.5, WEAK_VOTE=0.05(L187,189)。
- 場所: InstitutionExpectation.ts:judgeByExpectation:205-249
- 印: **A**（根拠: 領域の全住人の予期(他者の内部記憶)を世界が集計。mechanisms.expectation が偽なら常に null=B の分岐あり）

#### S-24 免許への予期の上乗せ
- 誰の/何: 免許遵守判断への本人の予期の足し込み値。
- 入力: 本人の `expectations`(role 'license')、長の交代。
- 順序: `s*(1.5*(legitimacy−0.5)+1.5*sanction)`、長が替わっていれば正当性を `0.5+(legit−0.5)*0.6`(L306-309)。
- 場所: InstitutionExpectation.ts:licenseLean:302-313
- 印: **C**（根拠: 本人の予期のみ）

#### S-25 通訳への当て込み
- 誰の/何: 本人が通訳担い手を当てにする度合い(interpretTrust)と、届かない担い手の計数。
- 入力: 本人の予期。
- 場所: InstitutionExpectation.ts:interpretTrust:150-154, noteInterpreterOutOfReach:170-182
- 印: **C**（根拠: `expectationOf(a,'interpret','person',m.id)` 本人の予期。noteInterpreterOutOfReach の `alive.has` は計数のみで判断に戻さない）

---

### 4. BeliefSystem.ts / BeliefMissions.ts（信念）

#### S-26 unitStats / distinctiveAxis（入力提供）
- 誰の/何: 領域(国に属せば国)の住人 W の平均・標準偏差、本人の W の突出軸と偏差。S-13,15,16,17,18,19,20,21,30(特異点の成立),44(信念型)の基準。
- 入力: 領域または国に属する全 isSocialBeing の `w`。属さなければ人間全体。
- 場所: BeliefSystem.ts:unitStats:135-144, distinctiveAxis:147-158
- 印: **A**（根拠: `state.agents.filter(...)` 全住人の w の集計。本人が知覚・記憶できない世界集計）

#### S-27 熱量(zeal)の宿り
- 誰の/何: 組織に加わる時の熱量。
- 入力: `groupForces(a, members)`(本人の接触記憶のある構成員の「現在の」w との wForce)、なければ引き入れた者 `via.w` との wForce。
- 順序: `zeal = max(zeal, 0.5*pull)`。
- 閾値: ZEAL_ON_JOIN=0.5(L42)。
- 場所: BeliefSystem.ts:kindleZeal:106-109
- 印: **A**（根拠: 構成員・引き入れ者の現在の実 w を読む(WForces.ts:groupForces:75, wForce(a.w,via.w))。接触の有無の選別だけが本人の記憶=C）

#### S-28 組織への加入
- 誰の/何: 組織に加わる(結成・勧誘・改宗)。
- 入力: 本人の `orgId`、組織の人数(`ORG_MAX_MEMBERS*3`)、長の地位。
- 順序: 既に所属なら false、組織人数が `40*3` なら false、旧組織の長なら false、それ以外は強制加入し kindleZeal(S-27)。
- 閾値: ORG_MAX_MEMBERS=40(data/organizations.ts:18)。
- 場所: BeliefSystem.ts:joinOrg:111-126
- 印: **A**（根拠: 組織の人数 `org.memberIds.length` の世界台帳を読む。加入に本人の判断はなく呼び出し側で決まる）

#### S-29 戦のなかでの熱量の冷めと離脱、生存の天秤
- 誰の/何: 組織の構成員が熱量を失い・腹が減って離れる。
- 入力: 組織本拠が戦中か(`state.relations` の war、世界の外交状態)、本人の `zeal`、`satiety`。
- 順序: ①本拠領域が戦中なら `zeal −= 0.08*(1−zeal)^2`、`<0.05` で離脱(L180-186) → ②`satiety<30 && zeal<0.3` で離脱(L188-191)。長は対象外(L179)。
- 閾値: WAR_COOL=0.08, 0.05(L66,182), SURVIVAL_SATIETY=30, SURVIVAL_ZEAL=0.3(L68-69)。
- 場所: BeliefSystem.ts:reviewBeliefs:163-192（reviewOrganizations 100tick 毎）
- 印: **A**（根拠: 「戦のさなか」の判定が世界の外交状態 `state.relations` と領域の戦関係 `atWar`。個々の本人が戦を知覚しているかは見ていない。本人の zeal/satiety は C）

#### S-30 信念の特異点の成立
- 誰の/何: 組織の長が特異点になる。
- 入力: 長の `w[org.creedAxis]` と unitStats の平均/SD、長の `grievance`、組織の構成員数(>=5)。
- 順序: 既に特異点なら upkeep(S-31)へ → 長・信念軸あり・構成員>=5・本拠領域が生存 → `z/4 + 0.4*grievance/100 >= 1` で成立(L200-205)。
- 閾値: W_CRIT=1, Z_SCALE=4, GRIEVANCE_WEIGHT=0.4, MIN_MEMBERS=5(L57-61)。
- 場所: BeliefSystem.ts:reviewBeliefs:194-206, rise:209-247
- 印: **A**（根拠: unitStats(領域/国の W 平均・SD)と組織の人数を読む。長本人の grievance は C）

#### S-31 特異点の継承と崩壊
- 誰の/何: 特異点の長の座の継承、組織の崩壊。
- 入力: 構成員全員の `zeal`、長の `zeal`・累積した不満・`w[3]`。
- 順序: ①長が死去/交代なら継承 or 担い手喪失で終わり → ②構成員のうち zeal 最大(同値 id)が長の zeal を上回れば長の座を継ぐ(L261-270) → ③累積不満 `acc >= 25+40*clamp((w4+1)/2,0,1)` で崩壊(L271-272)。崩壊すると全構成員が組織を失い不満+8、金庫は均等分配。
- 閾値: COLLAPSE_BASE=25, COLLAPSE_PATIENCE=40(L63-64)、崩壊後の不満+8(L295)。
- 場所: BeliefSystem.ts:upkeep:249-273, collapse:288-316
- 印: **A**（根拠: 継承は構成員全員の zeal(他者の内部値)を読む。崩壊判定は長本人の w4・累積不満=C。崩壊後の全員への不満+8 は B）

#### S-32 信念型ミッションの発動ゲートと溜め
- 誰の/何: 組織構成員が自分の見直しの日に課題を起こす。
- 入力: `state.tick % 10`(BELIEF_REVIEW_TICKS)と `a.id % 10`、本人の `zeal`、特異点の有無(`singularityOfOrg`)。
- 順序: `a.id%10 === tick%10` の日のみ → ミッション無しなら `zealCharge += 0.12*zeal*(特異点なら2)`、`<1` なら skip → ミッション種別を決める(S-33)。
- 閾値: MISSION_CHARGE=0.12, REVIEW_TICKS=10(BeliefSystem.ts:49,52)。
- 場所: BeliefMissions.ts:processBelief:48-78
- 印: **A**（根拠: `state.tick % BELIEF_REVIEW_TICKS` の世界時計ゲートと、世界の特異点有無で勢いが倍になる(L61-63)。zeal は本人=C）

#### S-33 ミッション種別の選択
- 誰の/何: 次の課題が説くか固有課題か。
- 入力: `Math.floor(state.tick/10)+a.id` の偶奇、組織の信念型。
- 順序: 偶なら 'preach'、奇なら信念型固有(codify/buy/purge/vanguard)。
- 場所: BeliefMissions.ts:chooseKind:81-84
- 印: **B**（根拠: 世界時計と id による固定の交互。本人の状態を読まない。時計項は A でもあるが選択は台本）

#### S-34 説法（preach）の相手選びと改宗の圧
- 誰の/何: 説く人が相手を選び、聞く側の改宗圧と W の寄りが決まる。
- 入力: 説く人の位置・視界(perceivesPerson)、相手の `orgId`、相手の説く人への推量 `guessOf(target,a.id)`(相手本人の推量=C)、説く人の `zeal`(他者の内部値)。
- 順序: ①前の相手が知覚圏内・非構成員ならそのまま、さもなくば nearestNonMember(近い順・知覚している者だけ。S-37) → ②`wForce(target.w, g)` の `push>pull` なら拒む(L104) → ③`creedPressure += a.zeal*pull`、W を推量へ `0.03*zeal*pull` だけ寄せる → ④`creedPressure>=1` で joinOrg。
- 閾値: PREACH_PULL=0.03(L43)、改宗圧 1 (L118)、near=deedSee(150)*0.6。
- 場所: BeliefMissions.ts:advance(preach):91-128
- 印: **A**（根拠: 聞く側の改宗圧が説く人の内部値 `a.zeal` で増える(L109,111)。聞く側は説く人の熱量を知覚できない。相手選びの知覚と引力判断の推量は C）

#### S-35 買収（buy）
- 誰の/何: 説く人が塩貨で近くの人を味方にする。
- 入力: 近くで知覚している非構成員のうち `wealth` 最小の者(`poorest`)、本人の wealth。
- 順序: `a.wealth < 2` なら不実行 → 1塩貨を渡し `creedPressure += 0.5`(固定) → `>=1` で相手は無条件に加入(相手の W・知覚判断なし)。
- 閾値: BUY_COST=1(L45)、0.5 固定(L143)。
- 場所: BeliefMissions.ts:advance(buy):138-154, nearestNonMember:203-224
- 印: **A**（根拠: 相手の `wealth` 最小を選ぶ(L217)＝他者の内部値。相手の受け入れ判断は無く、一定量の買収で加入が保証される=B）

#### S-36 掟を刻む(codify)・記録を焼く(purge)・境を越える(vanguard)
- 誰の/何: 信念型固有の課題の達成判定。
- 入力: codify=本人位置と領域半径、`tick−since>=30`。purge=`state.infoRecords` のうち本人から near 以内の記録（知覚判定なし）、なければ自分の `larder.tools`。vanguard=本人の `discoveryPeak`。
- 順序: 各種別の条件が成立で done。
- 閾値: CODIFY_TICKS=30(BeliefSystem.ts:51)。
- 場所: BeliefMissions.ts:advance:129-174
- 印: **A**（根拠: purge が `state.infoRecords` を距離だけで走査し、本人がその記録を知覚・記憶しているかを見ない(L156-158)。codify・vanguard は C）

#### S-37 説法の相手の知覚条件(nearestNonMember)
- 誰の/何: 説く人・買う人が、近くの誰を相手にするか。
- 入力: `nearbyAgents` の候補、`perceivesPerson(state,a,o)`、`o.orgId`、`o.wealth`(買収時)。
- 場所: BeliefMissions.ts:nearestNonMember:203-224
- 印: **C**（根拠: 知覚している者だけが候補(L213)。ただし買収時の選択キー `o.wealth` は A=S-35 に計上済み）

#### S-38 ミッションの結末
- 誰の/何: 達成で熱量+、期限切れで熱量−・不満+。
- 入力: 本人の `zeal`、期限、特異点の有無。
- 閾値: ZEAL_ON_SUCCESS=0.06, ZEAL_ON_FAILURE=0.04, FAILURE_GRIEVANCE=3, LEADER_FAILURE_GRIEVANCE=1.5, 期限 60tick(codify 60)。
- 場所: BeliefMissions.ts:advance:176-194
- 印: **C**（根拠: 本人の zeal・達成・期限。長への不満加算は固定=B だが本人の履歴が主）

---

### 5. OrganizationSystem.ts（組織・統治・外交）

reviewOrganizations は `state.tick % 100 === 0` の世界時計で全組織を一斉見直し(ConflictAndCommunityEngine.ts:86)。以下は全て100tick毎の世界処理。

#### S-39 共同体ラベルによる組織間の移籍
- 誰の/何: 別の類型の組織にいる者が、共同体の類型のほうが向いていれば移る。
- 入力: 共同体の類型 `c.type`(構成員の富・血筋・自律・職の平均から後付けしたラベル。S-52)、本人の `kindAptitude(type, a)`。
- 順序: 長でなく `aptitude(新) > aptitude(旧)+0.1` なら旧組織から外す(L243-246)。
- 閾値: ORG_SWITCH_MARGIN=0.1(data/organizations.ts:20)。kindAptitude は類型ごとの固定式(wealth/60, conformity, w2+saltLevel, noise, energy, rebellion, heritage, wealth/80, |w|)(L133-155)。
- 場所: OrganizationSystem.ts:absorbCommunities:240-247, kindAptitude:133-155
- 印: **A**（根拠: `c.type` は共同体構成員の平均 wealth/heritage/autonomy/職割合で決まる集計ラベル。aptitude 自体は本人の状態=C）

#### S-40 共同体から組織へ（結成・加入）
- 誰の/何: 共同体の構成員が組織に入る／新組織を結成する。
- 入力: 共同体の構成員の `orgId`、既存組織の構成員重なり、同領域・同類型の組織、自由人の人数。
- 順序: ①同類型で構成員を2人以上含む組織があれば、無所属の構成員全員をそこへ加入(kindleZeal)(L260-270) → ②無ければ同領域・同類型の組織の大きいほうに加入(L276-289) → ③それも無く無所属が4人以上なら結成(L290-291)。加入は本人の同意判断なし。
- 閾値: ORG_MATCH_OVERLAP=2(data/organizations.ts:14)、ORG_MAX_MEMBERS=40、COMMUNITY_MIN_MEMBERS=4(data/conflictsAndCommunities.ts:93)。
- 場所: OrganizationSystem.ts:absorbCommunities:249-291, foundOrganization:295-343
- 印: **A**（根拠: 他者の `orgId`、組織の人数・類型台帳、領域台帳を世界が読み、本人の判断なく所属を付ける）

#### S-41 組織の解散
- 誰の/何: 小さくなった組織が解散し、構成員が組織を失う。
- 入力: 組織の構成員数、`lowReviews`。
- 順序: 3人未満が2回続くと解散、金庫は残った構成員で均等分配。
- 閾値: ORG_MIN_MEMBERS=3、2回(L353)。
- 場所: OrganizationSystem.ts:dissolveSmallOrganizations:345-372
- 印: **A**（根拠: 組織の構成員数(世界台帳)で全員の所属が失われる。本人の判断なし）

#### S-42 初代の長の選出
- 誰の/何: 構成員のうち誰が長になるか。
- 入力: 構成員全員の `w`(平均・SD は構成員内)、`grievance`、`groupForces` の引力、年齢、類型の資質(wealth/conformity/noise/energy/rebellion/heritage)。
- 順序: `score = 0.3*clamp(z/3,0,1) + 0.3*clamp(grievance/50,0,1) + 0.1*pull + 0.15*prime + 0.15*kindAptitude`(L168)、最大(同値 id)。
- 閾値: 0.3/0.3/0.1/0.15/0.15 係数(L168)、prime=年齢比0.18未満で0、0.4を頂点(L163)。
- 場所: OrganizationSystem.ts:leaderScore:161-169, ensureLeader:376-442
- 印: **A**（根拠: 構成員全員の w・grievance・資質を世界が読んで比べる。構成員の平均/SD は組織内集計）

#### S-43 二代目以降の長の選出・跡継ぎ争い・分派
- 誰の/何: 長が欠けた組織で後継者を選ぶ。拮抗すれば争い、負けた側が分派する。
- 入力: 構成員の `zeal`・年齢・`effCharge`、争う2人の `energy`、構成員の `homeX/homeY`。
- 順序: ①代2以降は `0.7*zeal+0.15*prime+0.15*deeds` で順位 → ②構成員8人以上で上位2人の差が `(s1−s2)/s1<0.03` なら争い: `power=energy/100+score` が大きい方が勝ち、双方の体力を削り(8/16)、敗者に恨み(L395-401) → ③敗者の近くに住む者(`near(a,loser)<near(a,winner)*0.6`)が支持者、構成員12人以上かつ支持者が `max(3,ceil(0.3*n))` 以上かつ残りが3人以上なら分派(L405-421)。
- 閾値: SUCCESSION_CONTEST_GAP=0.03、SCHISM_MIN_FOLLOWERS=3(data/organizations.ts:22,24)、8人・12人・0.3・0.6(L393,406-408,404)。
- 場所: OrganizationSystem.ts:ensureLeader:376-442
- 印: **A**（根拠: 他者の zeal/energy/effCharge/homeX/homeY を世界が読み、全員の所属を強制的に割る）

#### S-44 組織の信念型の決定
- 誰の/何: 初代の長の W の突出軸が組織の信念型になる。
- 入力: 長の `w` と unitStats(領域/国)。
- 場所: OrganizationSystem.ts:setLeader:444-456
- 印: **A**（根拠: `distinctiveAxis(a, unitStats(...))`＝領域/国の W 集計）

#### S-45 会費・互助・傭兵賃金
- 誰の/何: 構成員の会費納付と、困窮者への援助、傭兵団の賃金。
- 入力: 本人の `wealth`、組織の金庫。
- 順序: 全構成員が `wealth*dues` を強制納付(ギルド0.03/他0.01)(L471) → wealth 昇順に、`wealth<5` かつ金庫>=4 の者へ4を渡す(L472-476) → 傭兵団は金庫の半分を団員均等に賃金(L485-489)。
- 閾値: GUILD_DUES=0.03, ORG_DUES=0.01, MUTUAL_AID_BELOW=5, MUTUAL_AID_AMOUNT=4(data/organizations.ts:27-30)、0.5(L486)。
- 場所: OrganizationSystem.ts:pursuePurpose:466-489
- 印: **A**（根拠: 困窮判定が他の構成員の `wealth` を世界が読む。納付・賃金は固定率=B）

#### S-46 信仰の組織の勧誘
- 誰の/何: 信仰組織(調停教・拝海結社・霧隠れ修道院)に未所属者が加わる。
- 入力: 未所属者(`orgId===null`)の所在(領域または本拠からsettlementRadius内)、`drawnTo`=groupForces(接触記憶のある構成員の現在の実 w)の `pull>0 && pull>=push`。
- 順序: 条件を満たす者を `humans` 配列順に先頭2人だけ加入(slice(0,2))。拝海結社は w2+0.02、霧隠れは noise−5 を付与。
- 閾値: CONVERT_PER_REVIEW=2(data/organizations.ts:34)、drawnTo(L960-963)。
- 場所: OrganizationSystem.ts:pursuePurpose:491-512, drawnTo:960-963
- 印: **A**（根拠: 構成員の現在の実 w を読む groupForces（WForces.ts:75）。加入は本人の知覚を通さず世界が付ける）

#### S-47 統治の成立と長老会の選出
- 誰の/何: 住人20人以上の領域に統治が生まれ、領主または長老会の長が選ばれる。
- 入力: 領域の住人数、閉鎖血統貴族の家(長のいる・構成員4人以上で最大)、住人の年齢・`conformity`・`w[1]`。
- 順序: 住人数>=20 → 貴族の家があれば領主(家の長)、無ければ長老会: 大人(年齢比>=0.2)を `age比 + 0.5*conformity + 0.3*w2` の降順上位5人、先頭が長。
- 閾値: GOVERNMENT_MIN_POP=20(data/organizations.ts:37)、5人・0.5・0.3(L606-611)、領域人数 10(`GOVERNMENT_MIN_POP/2`)未満で統治は終わる(L540)。
- 場所: OrganizationSystem.ts:reviewGovernments:536-566, establishGovernment:614-639, councilOf:606-612, nobleHouse:573-578
- 印: **A**（根拠: 領域の人数と、住人全員の conformity・w2・年齢を世界が走査して長を決める）

#### S-48 統治者の更新・長老会から領主への簒奪
- 誰の/何: 領主の継承、長老会が退けられ領主が立つ。
- 入力: 家(組織)の長・構成員数・金庫、統治の金庫、守りの契約。
- 順序: 領主: 家の長が替われば継ぐ。家が絶えれば長老会へ(L652-670)。長老会: 領域内の組織を構成員数降順に見て、①貴族の家6人以上 ②守りの傭兵団8人以上かつ契約中かつ統治の金庫<GUARD_FEE*2 ③ギルド8人以上かつ金庫>max(15, 統治金庫*2) のどれかで簒奪(L593-601)。
- 閾値: 6, 8, 8, GUARD_FEE=6, 15, 2倍(L595-600)。
- 場所: OrganizationSystem.ts:refreshRulers:641-695, seizingHouse:584-604
- 印: **A**（根拠: 組織・統治の人数と金庫の世界台帳のみで統治者が入れ替わる）

#### S-49 徴税
- 誰の/何: 住人が税を納める。
- 入力: 本人の `wealth`、`conformity`、`orgId`。
- 順序: 領主の家の構成員は免除、他は `wealth*rate`(長老会0.03/領主0.06)を強制納付(L701-702)。領主の下では `rebellion += 2*(1−conformity)`(L704)。
- 閾値: TAX_RATE={council:0.03,lord:0.06}(data/organizations.ts:39)。
- 場所: OrganizationSystem.ts:collectTaxes:697-709
- 印: **B**（根拠: 固定税率の強制徴収で結果は本人の判断に依らず保証される。反抗の加算は本人の conformity=C）

#### S-50 食料難の救済
- 誰の/何: 統治の金庫から空腹で富の少ない住人への施し。
- 入力: 住人全員の `satiety`・`wealth`、金庫。
- 順序: 金庫>=1 → `satiety<30` の住人を `wealth` 昇順で `ceil(住人数*0.2)` 人まで選び、金庫の40%を均等に配る。
- 閾値: satiety<30(L714)、20%(L716)、RELIEF_SHARE=0.4。
- 場所: OrganizationSystem.ts:payRelief:711-722
- 印: **A**（根拠: コメントは「目にしたとき」だが、コードは全住人の satiety/wealth を知覚判定なしに走査する）

#### S-51 守りの傭兵団との契約
- 誰の/何: 統治が傭兵団と契約し、団員が守り手として扱われる。
- 入力: 統治の金庫、傭兵団の構成員数・契約状態。
- 順序: 契約が無ければ契約無しの傭兵団のうち最大を選び、金庫>=GUARD_FEE なら契約。毎見直し GUARD_FEE を傭兵団金庫へ、払えなければ契約切れ。
- 閾値: GUARD_FEE=6(data/organizations.ts:43)。
- 場所: OrganizationSystem.ts:hireGuards:724-745
- 印: **A**（根拠: 世界台帳の金庫・構成員数で決まる）

#### S-52 共同体ラベルの類型(classifyCommunity)（組織の類型を決める）
- 誰の/何: 共有目的＋構成員の職・富・血筋・自律から後付けするラベル。組織結成時の `kind`(S-40)、移籍(S-39)に使われる。
- 入力: 構成員の平均 `wealth`・`heritage`・`humanAutonomy`、職の割合。
- 閾値: wealth>=65 → noble_bloodline、autonomy<0.72 → hybrid_nomads、職割合>=0.45 (L134-138)。
- 場所: CommunityPatterns.ts:classifyCommunity:113-142
- 印: **A**（根拠: 構成員の平均値という集計で決まるラベルが、後続の所属判断に入る）

#### S-53 領域間の関係値と外交状態（戦・同盟・講和）
- 誰の/何: 領域どうしが戦・交易・同盟・講和に移る。戦になると民兵徴募(S-17)・小競り合い(S-55)が個人に及ぶ。
- 入力: 領域間の揉め事数(`crossIncidents`)、隊商が運んだ食料、信念の越境説法、住人の接触記憶の集計(memoryDrift)、戦中の「戦に倦んだ住人」割合(`grievance>=30` の住人比率)。
- 順序: `rel.value = clamp(value*0.8 + drift, −1, 1)` → 状態遷移: 中立から `value<=−0.5` で戦、交易協定が途絶えれば中立、`value>=0.5` で同盟、戦は `value>=−0.15` かつ300tick経過で講和。
- 閾値: RELATION_DECAY=0.8(L83)、WAR_THRESHOLD=−0.5、CIVIL_WAR_THRESHOLD=−0.5、ALLIANCE_THRESHOLD=0.5、PEACE_THRESHOLD=−0.15(data/organizations.ts:47-52)、WEARY_GRIEVANCE=30(L783)、INCIDENT_DRIFT=0.04, TRADE_DRIFT=0.01, MEMORY_DRIFT=0.1, WEARY_DRIFT=0.08(L778-782)。
- 場所: OrganizationSystem.ts:reviewRelations:805-842, updateStatus:844-892, wearyShare:785
- 印: **A**（根拠: 領域単位の世界台帳(揉め事数・食料量)と全住人の `grievance>=30` 比率という集計で戦・講和が決まる）

#### S-54 交易の隊商を出すか
- 誰の/何: 交易協定の領域間で、余った側から足りない側へ隊商を出す。
- 入力: 住人全員の蓄え食料の1人あたり(`foodPerHead`)。
- 順序: 1人あたり食料の差が `gap<0.1` なら出さない → `share = 0.15*(同盟1.5)*min(1, gap/seller食料)` → dispatchCaravan(S-07〜09)。
- 閾値: 0.1(L901)、TRADE_FOOD_SHARE=0.15。
- 場所: OrganizationSystem.ts:trade:898-908
- 印: **A**（根拠: 領域全住人の larder 合計という世界集計）

#### S-55 戦争の小競り合い（戦い手と略奪）
- 誰の/何: 戦中の領域の住人が戦い手に選ばれ、傷つき、食料を奪われる。
- 入力: 住人の年齢・`energy`・武器の有無・`larder`、民兵・契約傭兵の区分。
- 順序: 区分(傭兵=契約守り2/民兵1/他0)→`energy` 降順(同値 id)で3*3人から先頭3人 → `power=Σ energy*(武器1.2)+min(10, 武器ストック)*5` の大きい側が勝ち(同値は A 側、乱数なし) → 勝者体力−8、敗者−16と恨み → 敗者の食料の10%を勝者が分ける。
- 閾値: RAID_FIGHTERS=3, RAID_LOOT_SHARE=0.1(data/organizations.ts:56-57)、年齢比0.2(L917)、1.2(L929)。
- 場所: OrganizationSystem.ts:raid:911-957
- 印: **A**（根拠: 他者の energy・larder・武器を世界が走査し、勝敗・略奪を個人の選択なく決める。勝敗は決定論で B でもある）

---

### 6. CommunityPatterns.ts（共同体の芽）

#### S-56 本人の目的の決定(purposeOf)
- 誰の/何: 共同体の芽の基準になる本人の目的。
- 入力: 本人の `grievance`・`satiety`・`saltLevel`・`etherealness`・`noise`(海の民)・`lastThreatHitTick`・`wealth`・`w`。
- 順序: ①`grievance>=15 || satiety<30` なら 不満の解消: satiety<35 かつ社会的存在 → 飢え / `saltLevel>=25||etherealness>=40` → 毒 / 海の民で `noise>=58` → 毒 / 脅威被害から120tick以内 → 脅威 / `wealth<8` → 貧しさ / それ以外 → 理不尽 → ②そうでなければ W の最大絶対値の軸で未来を決める(最大<0.25 は静けさ、w1+強さ・w2±海/霧・w3+商い/−理不尽・w4+土地/−力)。
- 閾値: GRIEVANCE_PURPOSE=15(L76)、30/35/25/40/58/120/8/0.25(L90-103)、MURK_FAILURE_NOISE=58(NativeProblems.ts:37)。
- 場所: CommunityPatterns.ts:purposeOf:89-108
- 印: **C**（根拠: 本人の身体・履歴・W のみ。軸→目的の対応表は固定だが入力は本人状態）

#### S-57 共同体の見直しの日(ゲート)
- 誰の/何: 本人が共同体の離脱・加入・誘いを見直す日。
- 入力: `state.tick % 20` と `a.id % 20`。
- 場所: CommunityPatterns.ts:processCommunities:184,195
- 印: **A**（根拠: `a.id % BUD_REVIEW_TICKS !== phase`＝世界時計 tick%20 の一斉合図。人ごとの位相は id による固定）

#### S-58 共同体からの離脱
- 誰の/何: 共同体の構成員が抜ける。
- 入力: 本人の目的(purposeOf)と共同体の登録目的 `mine.purpose`、本人の接触記憶(rememberedForces)、記憶が無い時は知覚している仲間の実 w(presentForces)、仲間の居場所(personFix: 知覚または最後に見た場所)。
- 順序: ①`drifted = purpose!==mine.purpose && f!==null && f.push>f.pull`(f=記憶が先、なければ近くで知覚した仲間の現在の w から) → ②`lost = 知っている仲間の最短距離 > near*4`(知る仲間がいなければ lost) → どちらかで離脱。
- 閾値: near = deedSee(150)*0.6 (L187)、4倍(L221)。
- 場所: CommunityPatterns.ts:processCommunities:198-244, rememberedForces:149-161
- 印: **A**（根拠: 記憶(c.pull/c.push)が無い時の代替 `presentForces(a, perceivedNear(a, ms))` が知覚している仲間の現在の実 w を読む(WForces.ts:85-96)。`mine.purpose` は世界台帳。残りは本人の記憶・知覚=C）

#### S-59 共同体への加入・芽の成立
- 誰の/何: 無所属の人が、近くで知覚している人の共同体に加わる、または2人で芽を立てる。
- 入力: 知覚している近くの人 `o`(perceivedAround)、`pushOverPull(a.w, o.w)`(相手の実 w)、`communityOf.get(o.id)`(他者の所属)、相手の共同体の登録目的・人数、本人の接触記憶/知覚した構成員の実 w、`purposeOf(state, o)`(相手の内部状態から導く目的)。
- 順序: 本人の目的が無ければ skip → 各 `o` で ①`pushOverPull(a.w,o.w)` なら skip → ②相手が共同体にいれば、目的一致かつ人数<24 かつ構成員への斥力が上回らなければ加入 → ③相手が無所属で `purposeOf(o)===purpose` なら2人で芽を立てる。
- 閾値: MAX_MEMBERS=24(L80)。
- 場所: CommunityPatterns.ts:processCommunities:245-266, perceivedAround:164-173
- 印: **A**（根拠: 相手の実 w を読む(L247)、相手の `purposeOf`(grievance・satiety 等の内部値)を読む(L259)、他者の所属と共同体台帳を読む。相手候補の知覚は C）

#### S-60 誘い
- 誰の/何: w3 の高い構成員が、近くの人を共同体に誘う。誘われた側が応じるか。
- 入力: 誘う人の `w[2]>=0.3`、共同体の人数<24、知覚中の `o`、`o` の所属、`pushOverPull(o.w, a.w)`(誘う人の実 w)、`perceivesPerson(o, a)`、`purposeOf(o)`。
- 順序: 所属済みか `pushOverPull(o.w,a.w)` なら skip → `o` が誘う人を知覚していなければ届かない(L302) → `purposeOf(o)` が無い or 一致 or 静けさなら加入(強制)。
- 閾値: INVITER_W3=0.3(L78)、24。
- 場所: CommunityPatterns.ts:invite:297-315, processCommunities:242
- 印: **A**（根拠: 誘う人の実 w(`a.w`)を `o` が評価する形で他者の w を読む、`purposeOf(o)` で相手の内部状態を読む、共同体の人数は台帳）

#### S-61 共同体で過ごす効果・塩貨の分け合い
- 誰の/何: 近くの仲間と過ごして不満が和らぐ、余裕のある者が乏しい仲間に塩貨を渡す。
- 入力: 構成員の位置(`hypot<=near`、知覚判定なし)、仲間の `wealth`、本人の `wealth`。
- 順序: 近くの仲間が0なら何もしない → 目的が relieve_* なら `easeGrievance(0.6*min(4,人数))`(固定) → 飢え/貧しさの共同体で、本人 `wealth>=30` かつ近くの最貧の仲間 `wealth<8` なら2渡す(L286-293)。
- 閾値: EASE_PER_COMPANION=0.6, SHARE_RICH=30, SHARE_AMOUNT=2(L82-85)、8(L288)。
- 場所: CommunityPatterns.ts:liveTogether:282-294
- 印: **A**（根拠: 仲間の位置・`wealth` を知覚判定なしに世界が読む(L283,287-288)。和らぎ量は固定=B）

---

### 7. Renown.ts（名声・出来事の記憶）

#### S-62 出来事の記憶(長期/短期)の決定
- 誰の/何: 受け取った出来事を長期記憶か短期記憶に残す、押し出し。
- 入力: 出来事の範囲 `scope`、語られている人・物の「情報の大きさ」`renownOf`(世界の `state.renown[key].value`＝その人について覚えている人の数＋記録数)、本人の既存記憶。
- 順序: `magnitude = scope + min(3, max log2(1+renown/4))` → `>=3` で長期、そうでなければ短期。上限(長期8/短期4)を超えたら `magnitude*fidelity` の最小から押し出す。
- 閾値: LONG_TERM_MAGNITUDE=3, MAX_LONG=8, MAX_SHORT=4, RENOWN_UNIT=4, MAX_AMPLIFICATION=3(L43-52)。
- 場所: Renown.ts:rememberEvent:121-152, perceivedMagnitude:105-109
- 印: **A**（根拠: 記憶の強さが `renownOf`＝世界が数えた「その人を覚えている人の数」(L96,107)に依存し、本人はこの集計を知覚できない）

#### S-63 記憶の忘却
- 誰の/何: 記憶が消える。
- 入力: 本人の記憶の `refreshedTick`・`magnitude`、短期は `packet.span`、語られている死者の死に場所(deathPlaceForgetFactor)。
- 順序: 短期=originTick から span(SPAN_BY_SCOPE: 24/72/160/320/640)を超えたら消える。長期=`tick−refreshed <= 600*(magnitude/3)*deathPlaceForgetFactor` の外で消える。判定は `tick % 20 === 7` の一斉見直しで走る(L239,248)。
- 閾値: FORGET_TICKS=600、RENOWN_REVIEW_TICKS=20、SPAN_BY_SCOPE(L47)。
- 場所: Renown.ts:stillRemembered:155-159, processRenown:238-248
- 印: **A**（根拠: 実行ゲートが `state.tick % 20 !== 7` の世界時計(L239)。長期の保持期間が `magnitude`(S-62 の世界集計由来)に比例。deathPlaceForgetFactor は DecomposerEngine（範囲外・読まず）で世界の死に場所を読む）

#### S-64 語りたい出来事の選択
- 誰の/何: 会話で語る出来事(InformationSituations が使う)。
- 入力: 本人の記憶の `fidelity>=0.3`、残存、`magnitude*fidelity` 最大。
- 場所: Renown.ts:eventToShare:162-169
- 印: **C**（根拠: 本人の記憶配列のみ。ただし格納済み magnitude の中身は S-62 の世界集計を含む）

#### S-65 行いの目撃
- 誰の/何: 行いをその場で見届けて覚える人。
- 入力: 行い手の位置周辺(deedSee)の人、`perceivesPerson(state, o, actor)`(行い手なしなら sightReach)。
- 順序: deedSee 内の人のうち、行い手を知覚している者だけ `rememberEvent(...,'witness')`。範囲 scope は呼び出し元が与える固定値。
- 閾値: deedSee=150(data/informationChannels.ts:187)。
- 場所: Renown.ts:reportDeed:192-233
- 印: **C**（根拠: 目撃者が知覚した者だけ。行い手本人は必ず覚える。scope の値は呼び出し元で固定=B 的だが選択ではない）

#### S-66 発見を語る
- 誰の/何: 越境の発見が一定に達した人が、それを出来事として出す。
- 入力: 本人の `unspokenDiscovery`、見直し日 `tick%20===7`。
- 順序: `>=5` で語る。範囲 `d>=40→4、>=20→3、>=10→2、他→1`。
- 閾値: DISCOVERY_MIN=5(L310)。
- 場所: Renown.ts:reportDiscoveries:311-319
- 印: **A**（根拠: 実行が `processRenown` の `tick%20===7` ゲート内(L239-240)。発見量は本人の値=C）

#### S-67 物語が本人を追い越す(不満の押し付け)
- 誰の/何: 情報の大きい人が行いをしないと不満が溜まる。
- 入力: 世界の `state.renown` の値、結晶閾値 `max(10, 全個体数*0.2)`、本人の `lastDeedTick`。
- 順序: `e.value >= threshold`(世界集計)かつ `tick − lastDeedTick >= 200` なら `grievance += 0.5*log2(1+value/threshold)`。
- 閾値: CRYSTAL_MIN=10, CRYSTAL_SHARE=0.2, EXPECTATION_IDLE_TICKS=200(L57-62)。
- 場所: Renown.ts:processRenown:300-306, crystalThreshold:100-102
- 印: **A**（根拠: 世界の全個体数 `state.agents.length*0.2` と、その人を覚える人の数の集計を入力に本人の不満を増やす）

#### S-68 目的の大きさ(ambition)
- 誰の/何: 本人の ambition(1〜5)。
- 入力: 本人の長期記憶の magnitude、`scaleCharge`。
- 順序: 記憶なしなら `1+min(1,scaleCharge/40)`、あれば `1+min(3, Σ(magnitude−2)/3)+min(1, scaleCharge/40)`。
- 場所: Renown.ts:processRenown:244-266
- 印: **A**（根拠: 本人の記憶配列を使うが、magnitude が S-62 の世界集計を含み、更新が `tick%20===7` の一斉ゲート。ambition を読む消費者は grep で見つからず）

#### S-69 名声の計数・偉人(結晶)の記録
- 誰の/何: 人・物の情報の大きさを数え、閾値を超え自ら伸び続けると年代記に記す。判断・行動へは戻らない（年代記と renown の値。renownOf を読む消費者: WorldObjects, TerritorySystem(founders 並び替え), FateAndMortality 等は別担当）。
- 入力: 全個体の長期記憶、読める記録、世界の個体数。
- 閾値: 3回連続増加(CRYSTAL_GROWTH_REVIEWS=3)、value>=max(10, 0.2*個体数)。
- 場所: Renown.ts:processRenown:267-298, LegendChronicle.ts:crystallizeLegend:119
- 印: **A**（根拠: 世界の全個体数と全員の記憶の集計。個体の選択ではなく世界の記録。TerritorySystem.ts:332 が founders を `personRenown` で並べ替える読み手になっている）

---

### 8. Relations.ts（非敵対の部分）/ Upbringing.ts / WForces.ts

#### S-70 接触の記憶と W の寄り
- 誰の/何: 会話・記録で受け取った相手の記憶を残し、本人の W が相手の推量へ寄る/離れる。
- 入力: 本人の接触記憶 `contacts`、手がかり cue(本人が見聞きした言動)、本人の推量 `guessW`、本人の `w`、`clarity`(言葉の理解度)。
- 順序: 記憶あれば強化(`min(8, liveStrength+clarity)`)、無ければ新規(器8人、超えたら最薄を押し出し) → cue があり本人が送り手を知覚していれば推量を更新 → 推量があれば `wForce`・`calcAffinity`・`asymmetricInfluence`(固定行列 ASYMMETRIC_W)で c.s/pull/push/influence を計算、無ければ中立(0.5, 0, 0, 0) → `k=0.004*influence*clarity` で本人の W を推量へ寄せる。
- 閾値: CAPACITY=8, CONTACT_W_RATE=0.004, ASYMMETRIC_W 行列(L27-32)。
- 場所: Relations.ts:noteContact:62-145
- 印: **C**（根拠: 送り手の実 w は受け取らず、本人の推量 `c.guessW` を使う(L97-111)。固定行列は法則であり状態に依存する）

#### S-71 関係値の読み出し
- 誰の/何: 本人から見た相手への関係値、住人が相手領域について持つ関係の総和。
- 入力: 本人の接触記憶(influence・強さ・信頼)。
- 場所: Relations.ts:relationTo:153-157, relationToward:160-164, contactWeight:148-150
- 印: **C**（根拠: 本人の `contacts` のみ）

#### S-72 接触記憶の薄れ(間引き)
- 誰の/何: 薄れきった接触記憶を捨てる。
- 入力: `liveStrength < 0.05`(本人の記憶強度と経過)、実行は `state.tick % 20 === 9`。
- 場所: Relations.ts:pruneContacts:167-178
- 印: **A**（根拠: `state.tick % 20 !== 9` の世界時計ゲート(L168)。判定自体は本人の記憶=C）

#### S-73 領域間の関係へ積む記憶の集計
- 誰の/何: 二領域の住人の関係記憶の平均が領域関係の drift になる(S-53 へ入力)。
- 入力: 両領域の全住人の接触記憶。
- 場所: Relations.ts:memoryDrift:183-192
- 印: **A**（根拠: 全住人の記憶の集計を世界が読む。個々の記憶は C）

#### S-74 母語の定着
- 誰の/何: 子が大人の線を過ぎて母語が定着する。
- 入力: 本人の年齢比、本人の言語習熟 `highestSkillLang`。
- 順序: 人間で `tongueSettled===false` かつ `age比>=FERTILE_START_RATIO(0.2)` → 習熟最大の言葉が母語。全て0なら未定着のまま毎ティック再判定。
- 閾値: FERTILE_START_RATIO=0.2(data/worldConstants.ts:91)。
- 場所: Upbringing.ts:settleTongueAtAdultLine:123-138, processUpbringing:141-169（w4 の形成記録は測定のみで判断に戻さないとコメントされている）
- 印: **C**（根拠: 本人の年齢・習熟のみ）

#### S-75 W の軸ごとの引力・斥力（関数群）
- 誰の/何: 受け手 a から見た相手 b への pull/push。呼び出し側が与える b.w が実 w か推量かで印が変わる。
- 入力: `wComponents(a,b)`: `q_k=a_k*b_k+λ*a_k*(M b)_k/2`(M は Relations.ASYMMETRIC_W、λ=1)、`wForce`: w1〜w3 の3成分、pull/push を FORCE_SCALE=0.5 で 0〜1 に。drawnBy: `pull>0&&pull>=push`。pushOverPull: `push>pull`。
- 呼び出しごとの印: Relations.noteContact=推量(C)／BeliefMissions 説法=聞く側の推量(C)／SocialInstitutions(S-15,S-19)・CommunityPatterns(S-58〜60)・OrganizationSystem(S-42,S-46)・BeliefSystem.kindleZeal(S-27)・PlayerCharacters(S-100,101,102,103,106)=相手の実 w(A)。
- 場所: WForces.ts:wComponents:32, wForce:50, groupForces:68, presentForces:85, pushOverPull:116, drawnBy:122（W_LAMBDA:24, FORCE_SCALE:29）
- 印: **A**（根拠: 実 w を渡す呼び出しが多数。groupForces/presentForces は `m.w` を直接読む(L75,L92)）

#### S-76 種族をまたぐ聞き取りの正確さ
- 誰の/何: 語り手の言葉が聞き手にどれだけ届くか(crossSpeciesFidelity)。
- 入力: 語り手の種族・口のきけなさ・言語(`speaksNoWords`, `speakerLang`)、聞き手の母語定着・言語・種族・理解度。
- 順序: 語り手が語らなければ0 → 同母語かつ同種族(または声)なら1 → `translationRate(channel, 聞き手種族, 水中)*understanding(聞き手, 語り手の言葉)`。
- 閾値: 表 NATIVE_CHANNEL(data/informationChannels.ts:85)、translationRate(表。読まず)。
- 場所: models/SpeciesSociety.ts:crossSpeciesFidelity:33-40
- 印: **A**（根拠: 語り手の内部値(言語習熟・口のきけなさ)を世界が読んで聞き手の理解度を決める。種族別の翻訳率は固定表=B。translationRate の表の中身は読んでいない）

#### S-77 社会の機構に参加しうる個体
- 誰の/何: isSocialBeing: 人間か、山を登り終えた山の民(genesis==='climbed')。`genesis` の既定は 'climbed'(models/WorldAgent.ts:362)なので、海の民は常に該当し、山の民は原型・人型・意識の間だけ除かれる。
- 場所: models/SpeciesSociety.ts:isSocialBeing:21-23
- 印: **C**（根拠: 本人の `species`・`genesis`。genesis の遷移は別担当）

---

### 9. 海・山の民の行き先と身体（OneJudgment / BandStages / NativeSocialLife / NativeWays / HumanWays）

#### S-78 行き先の判断の段の並び(decideOne)
- 誰の/何: 全個体の行き先を、固定の15段を上から通して最初に返した段で決める。
- 入力: 各段が読む本人の知覚・身体・記憶。
- 順序: 夜の家族の拠点 → 引き受けた務め・職 → 形を成していない身体 → 終わりの身体 → 反抗(伴侶より先) → 伴侶を失った往復の片付け → 潮の変わり目(稜線へ歩いて帰る) → 伴侶との暮らし → 反抗(伴侶なし) → 潮と生理の線(海) → 稜線へ歩いて帰る途中 → 越境中 → 霧 → 故郷の帯 → 人里の暮らし。どれも返さなければ本人位置(L112)。
- 場所: models/OneJudgment.ts:JUDGMENT_STAGES:70-, decideOne:97-112
- 印: **B**（根拠: 段の優先順位が固定の台本。各段の入力は本人状態だが、順序そのものは状態に依らない）

#### S-79 務め・職への行き先（海・山の民）
- 誰の/何: 帯に縛られた身体が務め・職へ向かうか、生理に従うか。
- 入力: 本人の `isRebel`・`task`・`job`、`body.formed`・`partnerId`・`energy`・`cycleState`・`age`・`satiety`・`noise`(海)・`weatherUrge`・`etherealness`・本人が感じた霧(feltMist)、世界のリズム `env.rhythmProgress`。
- 順序: ①`isRebel && task===null && job===null` なら null(生理の台本へ。関数冒頭) → ②昼(`rhythmProgress` が 0.22〜0.62)を確認 → ③physiologyPulls: 未成形/伴侶あり → true、`energy<40` → true、越境・残留中 → true、`age>maxAge*0.88` → true、`satiety<30` → true、潮珀を吐く身体(海)は `noise>=60`(ABYSSAL_SHED_NOISE50+10)の真偽がそのまま結果、それ以外(山)は `weatherUrge>=0.5` → true、さもなくば `etherealness>85 || feltMist>0.65` → ④引かれなければ task の座標、なければ昼かつ job があれば人間と同じ振る舞い(behaveHuman)。
- 閾値: AWAY_MIN_ENERGY=40(L21)、HUNGRY_NATIVE=30(L23)、WEATHER_PULL=0.5、DAY_START=0.22/DAY_END=0.62(L27-28)、NATIVE_LATE_LIFE=0.88(NativeProblems.ts:31)、ABYSSAL_SHED_NOISE=50(data/worldConstants.ts:113)、etherealness>85・feltMist>0.65。
- 場所: models/NativeSocialLife.ts:physiologyPulls:31-, nativePurposeTarget:61-; models/OneJudgment.ts:purposeStage:55
- 印: **A**（根拠: 職に出る「昼」が世界のリズム `env.rhythmProgress`(全個体共通の世界時計の位相)で決まる。生理の線は本人の身体=C。behaveHuman の中身は担当外で追えない）

#### S-80 形を成していない身体／人里の暮らし／夜の家族の拠点
- 誰の/何: formingStage→NascentBody.behaveNascentHighlander、settledStage→HumanBehavior.behaveHuman、familyNightStage→FamilyReturn.familyNightTarget。
- 場所: models/OneJudgment.ts:formingStage:46, settledStage:65, familyNightStage:39
- 印: **追えない**（理由: 呼び先 NascentBody.ts・HumanBehavior.ts・FamilyReturn.ts は担当ファイル外で読んでいない）

#### S-81 終わりの身体（霧散葬・沈殿葬）
- 誰の/何: 老い・霧化・濁りで還る先へ向かう。
- 入力: 本人の `age`・`maxAge`、`etherealness` または `noise`(body.funeral.dissolve)。
- 順序: `age>maxAge*0.88 || dissolve>f.line` で成立。山=(x 本人, y 0.04)で etherealness+0.45、海=(0.5, 0.94)。
- 閾値: 0.88(L65)、f.line は BodyTerms(読んでいない値)。座標 0.04/(0.5,0.94) 固定。
- 場所: models/BandStages.ts:funeralStage:60-74
- 印: **B**（根拠: 向かう先が固定座標(山頂 y=0.04、海 (0.5,0.94))で本人の知識によらない。発動は本人の身体=C）

#### S-82 反抗した身体の行き先
- 誰の/何: 反抗者の行き先(山の民は伴侶より先、海の民は伴侶なし時)。
- 入力: 本人の `isRebel`、注意対象(Attention.excursionDestination:見えていれば現位置、なければ最後に見た場所)、本人の位置。
- 順序: 注意対象があればそこ、なければ本人の x のまま反抗の帯 y(`body.rebel.bandY`)。海の民は生理の線を下回れば帰還(startHomeward)を先に。
- 場所: models/BandStages.ts:rebelOverBondStage:77-82, rebelStage:138-157; engine/NativeWays.ts:bandAim:25-35
- 印: **C**（根拠: 注意対象は本人の接触記憶・視界。帯の高さ bandY は BodyTerms の固定値(B)だが x は本人位置。Attention.ts は読んでいない）

#### S-83 潮の変わり目の行動（山の民の下山・帰還開始、海の民の越境・帰還）
- 誰の/何: 山の民が潮で稜線へ帰り始め／残留と記録される／越境に出る。海の民が越境に出る・帰ろうとする・残留と記録される。
- 入力: 本人が感じた潮(`feltTide`→c.tide)の位相、本人の `cycleState`・`lastCyclePhase`・`partnerId`・`excursionUrge`(本人の curiosity・satiety・weatherUrge から蓄積)・`homeward`・生理の線。
- 順序: 位相が変わった時: 山=満ち→稜線へ歩き始め(`ridgeReturnStart=tick`)、引き→まだ届いていなければ残留(`strandedCycles++`・越境蓄積+rng 7〜13)。海=越境開始位相で、帰ろうとしていて未達なら残留、`cycleState==='home'` なら `feelsExcursionUrge` で越境に出る(衝動が満ちた＆生理の線より上)、引き位相で越境中なら帰ろうとし始める。さらに線を下回れば潮を待たず帰還。
- 閾値: EXCURSION_URGE_BASE=0.48(data/worldConstants.ts:78)、HUNGER_EXCURSION/WEATHER_EXCURSION_DAMP(NativeImpulses.ts:読み出し部のみ)、AWAY_MIN_ENERGY=40、HUNGRY_NATIVE=30、APPETITE_SATIETY=70(PopulationCarryingCapacity.ts:43)。
- 場所: models/BandStages.ts:ridgeTideStage:101-115, seaTideStage:160-210; engine/NativeWays.ts:highlanderTideTurn:77-92, highlanderReached:95-102; models/NativeImpulses.ts:feelsExcursionUrge:18-29
- 印: **C**（根拠: 本人が感じた潮 `c.tide`(space/Perception.feltClimate 由来)・本人の衝動・身体・履歴。残留時の越境蓄積に乱数 `rng.range(7,13)` を使う）

#### S-84 伴侶との暮らしの行き先
- 誰の/何: 伴侶のいる山の民・海の民の行き先（伴侶系は伴侶形成の別担当と重複しうる）。
- 入力: 見えている伴侶(`seenById`)、結ばれた場所 `bondX/bondY`(`bondSet`)、最後に見た伴侶の場所 `mateX/mateY`(`mateSeen`)、拠点づくりの往復(`advanceBasePlan`)、海の民は生理の線で食べに下りる往復(`forage`)。
- 順序: 拠点づくりの往復 → (海の身体)線を下回れば採食の往復、食欲の線(70)まで戻れば結ばれた場所/拠点へ → 伴侶が見えればそのそば → `bondSet` なら結ばれた場所 → 最後に見た場所 → その場。
- 場所: models/BandStages.ts:bondStage:118-135, bondForageAim:226-292, bondLossStage:85-98; engine/NativeWays.ts:partneredHighlanderAim:48-71
- 印: **C**（根拠: 見えている伴侶(`seenById` の視界)・結ばれた場所の記憶・最後に見た場所。advanceBasePlan(BaseBuilding)は読んでいない）

#### S-85 稜線へ歩いて帰る途中・故郷の帯の行き先
- 誰の/何: 帰還途中、故郷の帯、越境中(帰還中でない)、反抗の帯の x を保った行き先。
- 入力: 本人の位置 x、`body.homeBandY`/`awayBandY`(種族の帯の高さ表)、`NATIVE_HOME_Y={highlander:0.15, abyssal:0.88}`(models/WorldAgent.ts:59)。
- 順序: x は本人の今いる所のまま、y を帯の高さへ。越境中で帰還中でなければ注意対象(S-82)、なければ本人の x と越境帯の y。
- 場所: engine/NativeWays.ts:homeBandAim:41-45; models/BandStages.ts:ridgeReturnStage:213-218, awayStage:295-324, homeStage:398-424
- 印: **B**（根拠: 帯の高さが種族の固定表・固定定数(0.15/0.88 等)で、個体の知識に依らずその y へ向かう。x は本人位置=C）

#### S-86 海の民の潮珀の吐き出し
- 誰の/何: 濁りの溜まった海の民が越境先の浅瀬で結節を作る。
- 入力: 本人の `noise`、本人の領域(`getZone()==='tidal'`)、その場所(粗い場の区画)にいまある結節数(`nodeRoomAt`)。
- 順序: `noise>=50` かつ潮間帯にいて、区画に余地があれば結節を生む(value=clamp(16+(noise−50)*0.5,16,26))、noise−8。余地が無ければ `shedBlockedTick` を記録。
- 閾値: ABYSSAL_SHED_NOISE=50、8(L360)、16〜26(L353)。
- 場所: models/BandStages.ts:shedAmber:331-362; engine/PlaceCapacity.ts:nodeRoomAt（読んでいない）
- 印: **A**（根拠: 吐けるかは本人の知覚でなく、区画ごとの結節の世界台帳 `nodeRoomAt` の余地(L342)で決まる。noise・ゾーンは C。PlaceCapacity の中身は読んでいない）

#### S-87 霧の身体：霧水を恵む・霧を避ける・濃霧に乗る
- 誰の/何: 山の民の霧の中の行動。
- 入力: 本人が感じた霧 `mist`(c.mist)、世界の生の霧 `env.mistLevel`、本人の学習(`mistShelterUntil`)、`markGuard`、位置。
- 順序: `mist>0.38` の時のみ → 本人の区画の在庫へ `0.1*env.mistLevel` を恵む(上限180) → 霧避け中かつ `mist<=0.65` なら y=0.32(MIST_SHELTER_Y)へ → 霧化進行 `etherealness += 0.1*env.mistLevel*markGuard` → `mist>0.65` なら濃霧に乗り帯 y=0.44 へ → それ以外は y=0.24 へ。
- 閾値: 0.38・0.65(L367,387)、HIGHLANDER_MIST_DRIFT=0.1、MIST_SHELTER_Y=0.32(L51,54)、0.1 係数(L373)。
- 場所: models/BandStages.ts:mistStage:365-395
- 印: **A**（根拠: 恵む量・霧化の進みが本人の感じた霧でなく世界の生の霧 `c.env.mistLevel`(L369,373,386)。ゲート・行き先判断は感じた霧=C、帯の y 値は固定=B）

#### S-88 故郷の帯：砂絵・深海大結晶との同期
- 誰の/何: 山の民が稜線で砂絵を描く、海の民が結晶と同期して濁りが増える。
- 入力: 本人の `energy`、その区画の砂絵の数(`sandRoomAt`)、身体の共鳴種別。
- 順序: 砂絵=`energy>=100` かつ区画に余地があれば描き(energy−25)。結晶=`noise += 0.14`(強制)。
- 場所: models/BandStages.ts:homeStage:398-424
- 印: **A**（根拠: 描けるかが区画の砂絵の世界台帳の余地(L404-406)。noise+0.14 は固定=B）

#### S-89 人間の伴侶との暮らしの場所・夕べの席
- 誰の/何: 伴侶のいる人の行き先、集まりの席。
- 入力: 本人の `dwelling`・`partnerId`・見た覚えのある伴侶の住まい(`rememberedHomeOf`)・`homeX/homeY`、本人の位置。
- 順序: 住まいが無く伴侶がいて、覚えがあればその場所、なければ `(homeX, homeY)`。席は集まりの中心から30mの輪の、本人のいる方角。
- 閾値: 30m(HumanWays.ts:32)。
- 場所: HumanWays.ts:partnerHomeAim:18-28, seatFacing:31-38
- 印: **C**（根拠: 本人の住まい・見た覚え・位置。`center` は呼び出し元が与える）

#### S-90 生活様式の効果（市場・酒場・霧浴・抗争の日）
- 誰の/何: その生活日に活動に参加した個体の W と濁りの変化。
- 入力: 本人の `age`(生活日=floor(age/40))、`lifestyleDays[activity]`、活動の種別(呼び出し元が「実際に誰かと共にした時」に呼ぶ。SharedActivity は読んでいない)。
- 順序: その日に未適用なら固定の差分を適用: 商業(w3+0.03,w2+0.02,w4−0.015)、酒場(w4+0.03, noise−18, w×0.94)、霧浴(w1+0.04,w2−0.05,w3−0.05,noise=0)、抗争(w1+0.06,w4+0.05,noise+15)。
- 閾値: 固定差分(L22-47)、FOOD_DAY_TICKS=40(data/ecologyAndIndustries.ts:75)。
- 場所: models/LifestyleFeedback.ts:applyLifestyleDay:53-, applyLifestyleEffect:19
- 印: **B**（根拠: 活動ごとの W・濁りの変化が固定表で、本人の状態に依らず保証される。生活日の判定は本人の age=C）

---

### 10. GreatCrystal.ts / KirimizuPlaces.ts / NativeOrigin.ts / processPlaceGeneration

#### S-91 深海大結晶との同期ゲート
- 誰の/何: 海の民が自分の番に大結晶へ預け・受け取る。
- 入力: `state.tick % 20` と `a.id % 20`、本人の `cycleState==='home'`・`y>=0.82`・`isRebel`、世界の `state.learning.enabled`。
- 順序: `learning.enabled` でなければ何もしない → 海の民で `id%20===tick%20` の者のうち、home・y>=0.82・反抗者でない者が deposit→receive。
- 閾値: SYNC_INTERVAL=20, SYNC_Y=0.82(L21,23)。
- 場所: GreatCrystal.ts:processGreatCrystal:104-113
- 印: **A**（根拠: 世界時計 `tick % 20` と id の位相合わせ(L106-107)、世界のスイッチ `state.learning.enabled`(L105)。cycleState・y・isRebel は本人=C）

#### S-92 結晶へ預ける知識の選択
- 誰の/何: 自分の仮説のうち結晶に刻むもの。
- 入力: 本人の `learning.hypotheses`(`provider` でなく `userOk+directOk>=1`、信頼度>=0.5 の最大)。
- 順序: 最も確かな仮説(同値は小さい id)。既存の同系統の記録があれば `deposits++` し、より確かなら上書き。24件を超えたら `confidence*log2(1+deposits)` の最小(同値は古い)を捨てる。
- 閾値: DEPOSIT_MIN_CONFIRMED=1, DEPOSIT_MIN_CONFIDENCE=0.5, CRYSTAL_CAPACITY=24(L25-28)。
- 場所: GreatCrystal.ts:bestToDeposit:36-45, deposit:47-70
- 印: **C**（根拠: 本人の仮説と信頼度。結晶の置き換え規則は世界側の共有記録だが、預ける選択の入力は本人の履歴）

#### S-93 結晶から受け取る知識の選択
- 誰の/何: 結晶の記録から本人が受け取る知識。
- 入力: 本人の未解決の問題の単位、本人の既持仮説の系統、結晶の `records`(他の個体が預けた仮説・預けた回数)。
- 順序: 本人の問題と同単位で、本人が未持の系統の記録のうち `confidence*log2(1+deposits)` 最大を1つ受け取る(prior=min(1, confidence*0.9))。照合は結晶の共鳴で、本人の知性は問わない(コメント)。
- 閾値: RECEIVE_FIDELITY=0.9(L30)。
- 場所: GreatCrystal.ts:receive:72-101
- 印: **A**（根拠: 世界の共有物 `state.greatCrystal.records`(他個体が預けた仮説と預けた回数の集計)から、本人が知覚・記憶していない内容を選び取る。高さ y>=0.82 の場所条件は C）

#### S-94 霧水の場所ごとの在庫
- 誰の/何: 区画ごとの霧水在庫の凝結・蒸発(世界の物理)、山の民の恵み(S-87)、神殿での消費。
- 入力: 区画の霧(placeClimate)、在庫、本人のいる区画。
- 閾値: KIRIMIZU_CONDENSE_MIST・KIRIMIZU_CONDENSE_CAP=160・KIRIMIZU_EVAPORATION・KIRIMIZU_GIFT_CAP=180(data/worldConstants.ts。値は読み直していない)。
- 場所: KirimizuPlaces.ts:condenseAndEvaporateByPlace:46-60, giveKirimizuAt:33-37, kirimizuAt:25, takeKirimizuAt:28
- 印: **追えない**（理由: 凝結・蒸発は個体の選択でない世界の物理。個体の消費判断(神殿で霧水を飲む)の呼び出し元は担当ファイル外で読んでいない。恵みの量は S-87 に計上）

#### S-95 現れた海・山の民の親の記録
- 誰の/何: 再出現・原型で現れた個体に、実在した元の個体を親の記録(motherId/fatherId)として書く。
- 入力: 元の個体(置き換えられた死者、または潮珀を吐いた海の民 src)の性別。
- 順序: 元が無い・自分自身なら書かない。女なら motherId、男なら fatherId の片側だけに書く。
- 場所: NativeOrigin.ts:recordOrigin:40-53
- 印: **B**（根拠: 現れ方に依らず、元の個体が1人に決まる経路で固定的に親の記録が付く。個体の知覚・記憶を介さない。記録が親子の経路(手渡し・独り立ち・相続)に入る帰結は別担当）

#### S-96 山の民の原型の発生と位置
- 誰の/何: 新しい山の民の原型が潮間帯に現れる。
- 入力: 世界の霧 `mistLevel`、潮間帯(0.4<y<0.72)にいる海の民の有無と位置、`rng`。
- 順序: 山の民の湧きの機会(S-98)ごとに、`mistLevel<0.35` なら生まれない、潮間帯に海の民がいなければ生まれない、いれば乱数で1人の海の民 src を選び、その近く(x±0.04, y−0.02〜0.08)に現れる。
- 閾値: HIGHLANDER_GENESIS_MIST=0.35(L20)。
- 場所: WorldLifecycleProcesses.ts:processPlaceGeneration:77-93
- 印: **A**（根拠: 世界の霧の濃さ `mistLevel`、他個体(海の民)の位置の走査(L80)。乱数 `rng.next()`/`rng.range` を使う）

#### S-97 海の民の場所の収容力による湧き
- 誰の/何: 海の民が新しく現れる。
- 入力: 海の生食料のバイオマス比(`seaFoodRatio`)、種族の個体数。
- 順序: `sea<0.55` なら湧かない → `foodScale=min(1.2, sea/0.75)` → `pop = 種族数/(規模係数*foodScale)` → 湧く間隔 pop<16:25、<24:50、<32:110、他:320 → 位置は乱数(x 0.12〜0.88, y 0.80〜0.92)。
- 閾値: ABYSSAL_GENESIS_SEA=0.55, SEA_REFERENCE=0.75, 間隔表(L60-67)。
- 場所: WorldLifecycleProcesses.ts:processPlaceGeneration:56-67, 95-99, seaFoodRatio:28-40
- 印: **A**（根拠: 世界の生態系バイオマス・種族の個体数・世界時計 `tick % interval`(L70-74)で現れる。位置は乱数）

#### S-98 山の民の湧きの頻度
- 誰の/何: 山の民が現れる機会の頻度。
- 入力: 山の民の個体数(規模補正)、世界時計。
- 順序: pop<16:25、<24:50、<32:110、他:320 の間隔。規模1では `tick % interval === 0` の時に1体、規模f では均して f 体。
- 場所: WorldLifecycleProcesses.ts:processPlaceGeneration:59-74
- 印: **A**（根拠: 世界の個体数集計と `state.tick % interval` の世界時計）

---

### 11. PlayerCharacters.ts（方針ボット）

方針ボットは `state.players.list.length>0` の時だけ動く(L132)。投入しなければ全て休止。

#### S-99 方針ボットの維持と日次ゲート
- 誰の/何: 投入された人の状態の固定、行動の発動日。
- 入力: 世界時計 `state.tick % 40`、方針の定義 POLICIES。
- 順序: 毎ティック `energy>=5` に保ち、`age>maxAge*0.5` なら `maxAge*0.3` に戻し、W を方針の W に固定、job を方針の職に固定。手動操作中は停止。`tick % 40 === 23` の日にだけ act。
- 閾値: DAY_PHASE=23, FOOD_DAY_TICKS=40(L35, ecologyAndIndustries.ts:75)。
- 場所: PlayerCharacters.ts:processPlayers:130-172, insertPlayer:53-88
- 印: **B**（根拠: 状態を方針表の固定値に書き戻す台本。発動日は世界時計 `tick%40===23`(A)）

#### S-100 伝道者
- 誰の/何: 最も人の多い集まり場へ行き、近くの人の W を自分へ寄せる。
- 入力: 世界の領域の構成人数(`busiestPlace`)、300m以内の全人間の実 w。
- 順序: 領域の人数最大の集まり場へ向かう → 300m 以内の人間(知覚判定なし)で `wForce(o.w, a.w)` の `pull>0 && push<=pull` の相手の W を `0.03*pull*(a.w−o.w)` だけ強制的に寄せる。
- 閾値: 300m、0.03(L185)。
- 場所: PlayerCharacters.ts:act(evangelist):177-189, busiestPlace:43-50
- 印: **A**（根拠: 領域の人数集計と、近くの全人間の実 w を知覚判定なしに読み書きする(near: L112-115)）

#### S-101 調停者
- 誰の/何: 妨害の多い領域の組を行き来し、近くの人の恨みを解く。
- 入力: `state.commerce.ledger.pairs` の妨害数(世界台帳)、`day = floor(tick/40)` の偶奇、300m 以内の人の `grudgeUntil`・実 w。
- 順序: 妨害最大の組の `day%2` 番目の領域(なければ領域リストを `day` で巡回)へ向かう → 300m 以内で `grudgeUntil>tick` かつ `drawnBy(o.w, a.w)` の人の恨みを解く。
- 閾値: 300m(L205)。
- 場所: PlayerCharacters.ts:act(mediator):190-212
- 印: **A**（根拠: 世界の交易台帳の妨害数、世界時計 `day` による巡回、他者の `grudgeUntil`・実 w）

#### S-102 守護者と守られる人
- 誰の/何: 守護者が集まり場に立ち、守護者を信頼する人が売り買いの締め出しから守られる(TradeLedger.crossDealBlocked が guardedBy を参照)。
- 入力: 守護者の所在、近い人(300m)の `drawnBy(a.w, p.w)`(守護者の実 w)。
- 順序: 守護者は自領域の集まり場(`gatherPlace`)、なければ最多の集まり場へ。守られるかは 300m 以内の守護者に対し `drawnBy`。
- 閾値: 300m(L93)。
- 場所: PlayerCharacters.ts:act(guardian):213-217, guardedBy:91-104
- 印: **A**（根拠: 守護者の実 w と位置を距離だけで読む(L96-97)。知覚判定なし）

#### S-103 開拓者
- 誰の/何: 人里から遠い土地に住まいを定め、領域に住まない近くの人を呼び寄せる。
- 入力: 固定の24候補点、領域の位置、2km 以内の人の `territoryId`・`homeX`・実 w。
- 順序: 最初の2生活日以内に、領域から1.5km 以上離れ最も遠い候補点を住まいにする → 毎日、2km 以内で領域に住まず `drawnBy(o.w,a.w)` の人のうち最小 id の `homeX/homeY` を自分のそばに書き換える。
- 閾値: 1.5km, 2km, 24 点(x=0.1+(i*0.37)%0.8, y=0.36+(i*0.23)%0.22)(L221-225)。
- 場所: PlayerCharacters.ts:act(pioneer):218-247
- 印: **A**（根拠: 世界の領域位置と他者の `territoryId`・実 w を読み、他者の住まいを書き換える。候補点は固定表=B）

#### S-104 商人
- 誰の/何: 食料の余る領域で買い、飢える領域へ運ぶ。
- 入力: 各領域の住人の蓄え食料の平均(世界集計)、本人の食料保有量。
- 順序: 領域を平均食料で並べ、最大=rich・最小=poor → 保有 `<2日分` なら rich へ買い付け(300m 以内で buyToLarder 4日分)、そうでなければ poor へ運ぶ。
- 閾値: 2日分、4日分、300m(L265-267)。
- 場所: PlayerCharacters.ts:act(merchant):248-273
- 印: **A**（根拠: 全領域の住人の larder 平均という世界集計で行き先を決める(L251-263)）

#### S-105 記録者
- 誰の/何: 領域を巡り、覚えている大事なことを書き残す。
- 入力: `day = floor(tick/40)`、領域リスト、本人の記憶(writeWhatIKnow)。
- 順序: `ts[day % ts.length]` の領域へ向かい、書き残す。
- 場所: PlayerCharacters.ts:act(recorder):274-281
- 印: **A**（根拠: 世界時計 `day` による領域の巡回と世界の領域リスト。書き残す内容は本人の記憶=C だが writeWhatIKnow は読んでいない）

#### S-106 隠者
- 誰の/何: 稜線のそばで暮らし、近くの人の濁りを鎮める。
- 入力: 本人の id、150m 以内の人の実 w・`noise`。
- 順序: 固定の場所 (0.08+(id%3)*0.02, 0.33) へ向かう → 150m 以内で `drawnBy(o.w,a.w)` かつ `o.noise>10` の人の noise を−10。
- 場所: PlayerCharacters.ts:act(hermit):282-291
- 印: **A**（根拠: 他者の実 w と noise を知覚判定なしに読み書きする。行き先は固定=B）

#### S-107 冒険者
- 誰の/何: 世界の端の8地点を決まった順に巡る。
- 入力: 本人の id・達成数 `rec.acts`、本人位置。
- 順序: `TOUR[(acts+id)%8]` へ向かい、300m 以内に入れば次へ。
- 場所: PlayerCharacters.ts:act(adventurer):292-301, TOUR:118-127
- 印: **B**（根拠: 固定の8地点表を決まった順に巡る台本。到着判定は本人位置=C）

---

### 12. 入力提供・全体構造に関する追加

#### S-108 再興した領域の組織の系譜
- 誰の/何: 再興した領域に生まれる同類型の組織が、前の文明紀の代を引き継ぎ、以後の長の選出方式(代>0 は熱量で選ぶ S-43)に影響する。
- 入力: 世界の遺構台帳 `state.legacies`、領域の `revival`。
- 順序: 領域が再興していて、遺構に同類型の組織があれば `org.generations = prev.generations` を継ぎ、遺構側から削除。
- 場所: CivilizationSystem.ts:inheritLineage:130-141, reviveLegacyName:100-116, recordLegacies:43-84
- 印: **A**（根拠: 世界の遺構台帳(前の文明紀の組織・最盛期の人数)を読んで新しい組織の代数を決める。名前の再興は読める石碑の存在＝世界の記録を距離で走査する(rememberedBy L87-95)）

---

### 13. 判断入力ではない・範囲外と判定したもの（件数に含めない）

- **EraObserver.ts**: `observeEra`(tick%50)は時代ラベルを付けるだけ。`state.eraObservation.current` を読むのは LegendChronicle.matchCatalog(年代記の称号照合)のみで、個体の判断には出ない(grep で確認)。ラベルの入力は世界の人間数・戦・抗争数(A)。
- **LegendChronicle.ts**: 偉人の結晶の記録・忘却。判断を変えない。`dominantFuel`・`matchCatalog` は年代記の記述用。
- **CultureLabels.ts / checkCultureAndFaithEmergence(WorldLifecycleProcesses.ts:133)**: `tick%20===17` で文化・信仰のラベルを登録するのみ(行いを変えない)。
- **IgnitionFunnel.ts**: 測定器のみ(コメントで「判断へ戻さない」)。判断を行う関数なし。
- **NamelessTravelers.ts**: 文明紀の終わりに最後の人間と元人間を『名もなき旅人』として記録し、`objectFromPerson`(WorldObjects: 範囲外)で持ち物を物にする。個体の選択ではない。
- **WorldProcesses.ts**: processReproduction・processRebellionAndAttacks は範囲外。残る `activateNewCivilizationFromBirth` は文明紀の起動で個体の選択ではない。
- **KirimizuPlaces の凝結・蒸発**: 世界の物理(S-94 参照)。
- **Upbringing.ts の w4 蓄積**(noteW4Input/processUpbringing の w4 部分): 測定のみ(コメント・コードとも判断を読まない)。

### 14. 追えなかった箇所（呼び先が担当ファイル外）

- QuestBoard.ts: reviewRequests→acceptByChoice(依頼を引き受ける判断。S-02)、postFromWitnesses/reviewBoards の中身。
- Gatherings.ts: runGatherings（市・祭りの開催と参加。SocietySystem から呼ばれる）。
- NascentBody.ts / HumanBehavior.ts / FamilyReturn.ts / Attention.ts(excursionDestination, seenById) / BaseBuilding.ts(advanceBasePlan) / NativeImpulses.ts(定数の値) / BodyTerms.ts(帯の高さ・線の値) / PlaceCapacity.ts / DecomposerEngine.ts(deathPlaceForgetFactor) / WInference.ts(guessOf, moveGuess) / ThreatPerception.ts(threatSense) / TerritorySystem.ts(領域メンバーシップの決定)。
- SeaHomeward.ts の startHomeward/arriveHomeward/endHomeward は線の定義(belowNativeLines=`satiety<30 || energy<40`)のみ確認。

### 15. 件数


| 総合印 | 件数 | 内訳（ID） |
|---|---|---|
| A | 76 | 他者の w・内部値、領域/国の W 集計(unitStats)、世界台帳の人数・金庫、世界時計(tick%N)、`env.rhythmProgress`・`env.mistLevel` の読み |
| B | 10 | S-04, S-33, S-49, S-78, S-81, S-85, S-90, S-95, S-99, S-107 |
| C | 18 | S-05, S-22, S-24, S-25, S-37, S-38, S-56, S-64, S-65, S-70, S-71, S-74, S-77, S-82, S-83, S-84, S-89, S-92 |
| D | 1 | S-12 |
| 追えない | 3 | S-02, S-80, S-94 |
| 合計 | 108 | |

注: 範囲外と判定したもの(EraObserver・LegendChronicle・CultureLabels・IgnitionFunnel・NamelessTravelers・WorldProcesses の残り・w4 測定)は件数に含めない（§13）。

---
