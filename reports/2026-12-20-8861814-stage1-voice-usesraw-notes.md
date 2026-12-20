# 第1段階の追加修正（2026-12-21 判断8・10・14）：子の助けを求める声からの塩貨の手渡し（候補B）、usesRaw を本人は履歴・他人は知覚で。記録と生の測定

- 指示: Muse の指示（2026-12-21 ユーザー判断8・10・14。リポジトリ内の指示書ファイルなし）
- 基準コミット: b61121a468923061588a48ec5ac30a778f5a0edd（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 8861814fe8c8e9ed6c7546825752bfac6ed4c237
- 生の測定レポート（自動生成）: reports/2026-12-20-8861814-stage1-voice-usesraw-main-base.md（reports/latest.md も同じ内容）。ファイル名の日付はコンテナの日付（2026-12-20 UTC）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは事実の記録。評価・合否・完了判定は書かない

## 0. 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-h8l672（ccf2a6c）。指示に従い origin/main（b61121a）から main を作って作業した
- 未コミット変更なし、競合なし。同じ内容の既存実装：なし（b61121a の ParentHandOff は coinShortOf で子の c.mission を読み、Trade.usesRaw は職の固定表）。コミット前にもう一度 fetch し、origin/main が b61121a のままであることを確認（PC側・AntiGravity との二重実装は見当たらない）
- 指示どうしの矛盾：実装を止めるものはなかった。ただし判断10の「未成年の子にも実際に渡る」は、下の 1-4 のとおり実走では成り立たない事実がある（質問1）
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick のみ、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定1（自動生成レポート）: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base b61121a --tag stage1-voice-usesraw`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 測定2（runOne の生の JSON）: `npx tsx scripts/emergence/runOne.ts 1000 3000 all` を今回と基準の worktree で1本ずつ
- 測定3（抗争の種類別・売り買い・交換）: `npx tsx scripts/emergence/conflictTradeProbe.ts 1000 3000` を今回と基準の worktree で1本ずつ
- 構造確認: `npx tsx scripts/emergence/childVoiceRawStructureCheck.ts`（新規）、`handOffStructureCheck.ts`（新しい形へ書き換え）。ほかに scripts/emergence の *StructureCheck.ts をすべて（今回 55本・基準 54本）走らせた
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2（測定1は約84秒）

## 変更ファイル（基準から）

| ファイル | 変更 |
| --- | --- |
| src/engine/ChildVoiceHandOff.ts | 新規。answerChildVoice：声を聞き取った親→子を知覚→在場→余りを渡す。測定の欄（接頭辞「手渡し:声:」） |
| src/engine/MissionSystem.ts | callForHelp：broadcastSos の聞き手を変数に取り、その直後に answerChildVoice。既存の応え手の need は手渡しの後の手持ちで計算。測定の欄1つ |
| src/engine/ParentHandOff.ts | 見直しは手袋だけ。coinShortOf（子の c.mission を読む）を削除。record を recordHandOff として公開（声なしの塩貨を数える） |
| src/engine/OwnGoods.ts | OwnGood に used（本人の仕事で使った原料の量）、noteUsedGood |
| src/engine/OwnRawUse.ts | 新規。hasUsedRaw・usesOwnRaw（本人の履歴）・seenUsesRaw（知覚した相手だけ）・ownRawReads（測定） |
| src/engine/Trade.ts | usesRaw の職の固定表を削除し usesOwnRaw へ。accepts（交換の相手）・offerHeldRaw（売り込みの相手）を seenUsesRaw へ |
| src/engine/JobDemand.ts | seenJobSignals の売り先の覚えを seenUsesRaw へ |
| src/engine/OwnedStock.ts・Medicine.ts・IndustrySupplyChainEngine.ts | 原料を使った時に noteUsedGood（useOwn、治療の薬草、武具師が戻したアシは負で戻す） |
| scripts/emergence/childVoiceRawStructureCheck.ts・childVoiceRawSection.mjs | 新規。構造確認 V0〜V5・U0〜U3、測定の節 |
| scripts/emergence/handOffStructureCheck.ts・handOffSection.mjs | 見直しの塩貨の項目を新しい形へ（塩貨は見直しで渡らない） |
| scripts/emergence/runOne.ts・emergenceReport.mjs | ownRawReads の出力、節の接続 |

- 新しい値（閾値・確率・半径・倍率・保持の長さ）：なし
- 触っていないもの：火種の溜まり・行為者選びの強欲順（判断5の残り）、母語定着の 0.8、脅威・biome、既存の値、MissionSystem の既存の応え手（呼び手の need を読む経路。下の 1-5）

## 型チェック・ビルド（8861814）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any ×2）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-CjpaHg8S.js 1,466.26 kB │ gzip: 478.60 kB）
- 構造確認の全走：不成立のあったもの 5本（childBodyStay 1、individual 1、perceptionClosure 1、socialRemainder 2、threatPerception 1）。基準 b61121a の worktree で同じ5本の同じ行が同じく不成立（不成立の行の差分なし）。今回の新規・書き換えの2本は全項目成立

---

## 1. 判断8（候補B）・判断10：子が助けを求める声から、親が塩貨を手渡す

### 1-1. 置いた形

- 起点：子自身の行為＝助けを求める声（既存の MissionSystem.callForHelp → InformationSituations.broadcastSos。骨笛。霧と水で減衰し、意味が取れた聞き手の一覧が返る）
- callForHelp は声を発した直後に ChildVoiceHandOff.answerChildVoice(state, 声の主, 聞き手) を呼ぶ。聞き手のうち声の主の親（motherId・fatherId）について：
  1. 親が聞き手に入っている（声が届き、意味が取れた）
  2. 親が声の主をいま知覚している（InterpreterSense.perceivesPerson）
  3. 声の主が親から AT_VENUE_M 以内（Venues.isAt。従来の手渡しの条件のまま）
  4. 親の余り＝手持ち−ParentHandOff.coinKeepOf（本人と扶養分の食費の蓄え＋本人の買い課題の目標額。従来の式のまま）が0より大きい
  → 余りの全部を渡す。dayExemptLoss の扱い・保存の数え・両当事者の handOffs への記録（取引台帳に混ぜない）は従来の形のまま
- 子の内部状態（買い課題・目標額・不足量）は読まない。coinShortOf は削除した。親の見直し（processParentHandOff）は手袋だけになった（塩貨は声からだけ）
- 年齢の線：ChildVoiceHandOff の判断に年齢はない。年齢（FERTILE_START_RATIO）は測定の区分（成人した子／未成年の子）にだけ使う
- 声を上げない子には渡らない（answerChildVoice は声の時点でしか呼ばれない）。声が届かない親・知覚していない親は渡さない

### 1-2. 量の扱いと理由

- 量に使える知覚可能な手がかりを既存の仕組みで探した：声は1つの課題に1度だけ（Mission.askedHelp）、声の中身は課題の種類の符号（broadcastSos の detail＝m.kind。骨笛では FLUTE_CODE に置き換わる）で量を含まない。声の強さの欄はない（transmissionRange は届く距離で、聞き手側に強さは残らない）
- したがって量は「親の余り（手持ち−確保分）の全部」とした。不足ぴったりは狙わない（不足を読まないので狙えない）。新しい割合・倍率は置いていない
- 結果として：同じ親に2人の子が続けて声を上げると、先の子に余りの全部が渡り、後の子には確保分不足で渡らない（構造確認 V5 の2回目）。両親が聞き取れば両親それぞれの余りが渡る

### 1-3. 既存の応え手との関係（コードの事実）

- callForHelp には判断8の前から「聞き手のうち、余裕があり引力の勝る者が、呼び手の不足 need（課題の目標−手持ち）をちょうど分ける」経路がある。今回これは変えていない（指示の範囲外）。need は親の手渡しの後の手持ちで計算するよう順番だけ変えた（手渡しで不足が埋まれば、既存の応え手は分けない）
- この既存の応え手に呼び手の親が選ばれた件数を「手渡し:声:既存の応え手として親が need を分けた（件）」で数える（実走 0）。この経路は呼び手の内部の不足を読む（ParentHandOff ではない）。扱いは判断が要る（質問2）

### 1-4. 未成年の子に「実際に渡る」かの事実

- 声（callForHelp）を上げるのは、行き詰まった課題を持つ者だけ（MissionSystem.advanceMission の中）。課題は isAdultCitizen（age/maxAge ≥ FERTILE_START_RATIO）でない者には立たない（reviewMission が null にする、startMissionByDesire も同じ）。**現行コードには未成年の子が助けを求める声を上げる経路がない**
- 今回の経路自体に年齢の線はないので、未成年の子が声を上げれば渡る（構造確認 V1。強制で broadcastSos を発させた）。しかし実走では未成年の子の声は0件で、渡ることはない
- 未成年の子が声を上げる条件（何に困った時に、いつ）を作るのは、新しい行為の条件・指示にない方針の選択になるので置いていない（質問1）

### 1-5. 実走（測定1・2。シード1000×3,000 Tick。接頭辞「手渡し:声:」）

| 欄 | 今回 8861814 |
| --- | --- |
| 声を上げた（件）:成人した子 | 2,471（声を上げた社会の担い手すべて。親の有無を問わない） |
| 声を上げた（件）:未成年の子 | 0（実走0件・未検証） |
| 子が助けを求めた（生きている親あり。件）:成人した子／未成年の子 | 0／0 |
| 親に届かなかった（親ごと） | 0 |
| 親が聞き取った（親ごと） | 0 |
| 聞き取ったが親が子を知覚していない | 0 |
| 不在／確保分不足 | 0／0 |
| 成立（件）:成人した子／未成年の子 | 0／0 |
| 成立（量）・保存（親の減少／子の増加／合わない） | 0／0／0／0 |
| 既存の応え手として親が need を分けた（件） | 0 |
| （手渡し:）声なしで渡った塩貨（件） | 0 |

- 声を上げた 2,471 件はすべて、生きている親（社会の担い手）のいない者だった。人間の出生が0（下の 3）で、初めからいる者には親子の記録がない。声を手がかりにした受け渡しの経路は**実走0件＝未検証**（成人した子・未成年の子とも）。経路は構造確認だけで確かめた
- 「声があったが知覚されず渡らなかった」件数：届かなかった 0＋聞き取ったが知覚せず 0
- 「声なしで渡った件数」：0（構造上も、塩貨の記録は声の経路以外から作られない。下の V0・V2）
- 「内部の買い課題を読む経路の残り」：ParentHandOff・ChildVoiceHandOff に 0（構造確認 V0）。実走で数える場所はない（読む行がない）
- 塩貨の保存則：実走で手渡し0件。構造確認 V1 で 親＋子 40→40.000000
- 手袋の見直し（ParentHandOff）も実走で「見直し:子のいる親（延べ）」0（基準と同じ）

### 1-6. 構造確認（強制した状態。実走ではない。childVoiceRawStructureCheck.ts）

```
V0. ParentHandOff・ChildVoiceHandOff が子の課題（c.mission・coinShortOf）を読む箇所（coinKeepOf が読むのは親自身の課題）：0 件 成立
V0. 見直し（parentHandOff・processParentHandOff）に塩貨を渡す行：なし 成立
V0. ChildVoiceHandOff の年齢（FERTILE_START_RATIO）は測定の区分（ageLabel）だけ：使用 1 箇所、判断の if に年齢 なし 成立
V0. answerChildVoice を呼ぶのは MissionSystem.callForHelp の声（broadcastSos）の直後だけ：src/engine/MissionSystem.ts、直後 true 成立
V1. 前提：子は未成年 true（age/maxAge 0.098 < 0.2）、課題なし true、声を母が聞き取った true、母は子を知覚 true、在場 true、母の余り 38.5000 成立
V1. 渡した親 1、母の塩貨 40→1.5000（＝確保分 1.5000）、子 0→38.5000（＝余り） 成立
V1. 保存（母＋子）40→40.000000 成立
V1. 記録：母 [[true,true,"coin",38.5]]、子 1 件、取引台帳（ledger）母 0・子 0 件 成立
V1. 数えた：成立（件）:未成年の子 +1 成立
V2. 声なし（未成年・余りあり・在場・知覚）：見直しと1生活日分の processParentHandOff の後 [[40,0],[0,0]] → [[40,0],[0,0]] 成立
V2. 声なし（成人・買い課題の不足 30）：[[40,0],[0,0]] → [[40,0],[0,0]] 成立
V3. 6km の子の声：母が聞き取った false、渡した 0、[[40,0],[0,0]] → [[40,0],[0,0]]、届かなかった +1 成立
V4. 強制：母を聞き手に入れた（母は子を知覚 false）：渡した 0、[[40,0],[0,0]] → [[40,0],[0,0]]、知覚なし +1 成立
V4. 親でない人は声を聞いてもこの経路では渡さない：0、[[80,0],[0,0]] → [[80,0],[0,0]] 成立
V5. 成人した子（不足 4）：子 1→59.5000（1＋父の余り 58.5000。不足の 4 ではない）、成立（件）:成人した子 +1 成立
V5. 余りを渡した後にもう一度声：渡した 0（父の手持ち＝確保分） 成立
```

- V1 の声は broadcastSos を直接呼んで発させた（未成年の子が声を上げる経路は実走にない。1-4）
- handOffStructureCheck.ts（見直し＝手袋だけの形へ書き換え）：H0〜H7 全項目成立。H2「子に買い課題があっても見直しでは塩貨は動かない」、H7「位相の合う processParentHandOff で手袋が渡り、塩貨は動かない」

## 2. 判断14：usesRaw を、本人は履歴・他人は知覚で

### 2-1. 本人について

- 以前（b61121a）：Trade.usesRaw は本人の職の名だけを読む固定表（minter→rawShiohaku、artisan・weaponsmith・builder→materials、weaponsmith→reeds、apothecary→mistMoss、apothecary・salt_scraper・bell_warden→herbs）
- OwnGoods（項目6）は作った・売った品（産物の側）だけを持ち、原料を使った記録はなかった。作った品から「使う原料」を引くには品→原料の表が要り、それは固定表の付け替えになる。そこで、本人の仕事で原料を実際に使った時に、同じ本人の履歴（OwnGoods の同じ組＝品の欄×その時の本人の職）に used を足すようにした。書く場所は、原料が本人の仕事で消費される既存の箇所だけ：
  - OwnedStock.useOwn（鋳造 mint・職人 craft・調合 brew・武具 forge・課題の手作り make・建築 build・細工 wares）
  - Medicine の治療で手元の薬草を使った時
  - 武具師が使わなかったアシを手元へ戻す時は負で戻す
- 今は Trade.usesRaw(a, 原料) ＝ OwnRawUse.usesOwnRaw ＝「本人の履歴に、今の職でその原料を使った記録（used>0）がある」。履歴がなければ「該当なし」で、固定表で補わない
- 今の職に限った理由：もとの usesRaw の意味が「自分の仕事で使う原料（作り手・治療者は売らない）」で、職を替えた人の旧い職の原料まで売らなくなるのを避けた。今の職の名は本人の事実として読む（表は引かない）
- used は作った・売った品の読み手（hasOwnGood・ownWorkFor・ownKindsUnder）には入れていない（made・sold の条件はそのまま）
- 読み手：Trade.sellable の原料の欄だけ（ほかに本人の usesRaw を読む場所はない。構造確認 U0）

### 2-2. 他人について

- 事実確認（前回 5-2）で挙がった3か所を、OwnRawUse.seenUsesRaw（見る人が相手をいま知覚している時だけ、相手の働きの事実＝相手の used の履歴を読む。知覚していなければ false）へ置き換えた
  - Trade.accepts（barterForFood から）：持ちかける b が食料の売り手 o を知覚している時だけ。accepts に b を渡すようにした
  - Trade.offerHeldRaw：売り込む s が近くの o を知覚している時だけ
  - JobDemand.seenJobSignals：見直す a が deedSee の内の o を知覚している時だけ売り先に覚える
- 知覚した後に読むのは相手の職の名ではなく相手の使った履歴（本人側と同じ hasUsedRaw）。固定表の読み手は残っていない
- 範囲外の読み手の扱い：事実確認の範囲以外の usesRaw の読み手は見つからなかった（src の usesRaw/seenUsesRaw の呼び出しは上の4か所だけ。scripts にはない）。なお usesRaw ではないが、同じ範囲で他人の職・持ち物を知覚なしで読む行が残っている事実：JobDemand.seenJobSignals の rivals（deedSee の内の o.job を数える）、Trade.accepts の道具・手袋の条件（o.hasTool・o.larder.tools・o.hasGloves・o.larder.wares）。usesRaw の読み手ではないので触っていない
- 判断が要りうる点（事実）：他人について「知覚した相手の何を読むか」は、指示の文面は「相手の職」。今回は固定表をなくすため、知覚した相手の使った履歴（相手の内部の記録）を読む形にした。知覚で見えるものを「相手がその原料を使って働いている姿」とみなしている。別の持ち方（例えば、知覚した相手が仕事場で原料を使っている時だけ）にするかは判断が要る（質問3）

### 2-3. 実走（測定1・2。シード1000×3,000 Tick）

| 欄 | 今回 8861814 |
| --- | --- |
| 本人の履歴を読んだ:今の職で使った記録あり（result.ownRawReads） | 38 |
| 本人の履歴を読んだ:記録なし（該当なし） | 48,566 |
| 本人の品:記録:使った:rawShiohaku | 15（ほかの原料は0） |
| 他人:職の見直しで見た人:知覚した相手を読んだ:使う | 308 |
| 他人:職の見直しで見た人:知覚した相手を読んだ:使わない | 545,462 |
| 他人:職の見直しで見た人:知覚していない相手（読まない） | 6,495 |
| 他人:交換の相手・売り込みの相手 | 0（実走0件・未検証。売り込める原料の持ち手・交換の成立が0） |
| 固定表の読み手の残り・他人を知覚なしで読む経路の残り | 0（構造確認 U0。実走で数える場所はない） |

- 「知覚した相手について読んだ件数」＝ 308＋545,462（職の見直しの経路だけ。他の2か所は実走0件）

### 2-4. 構造確認（強制した状態。実走ではない）

```
U0. Trade.usesRaw・OwnRawUse に職の名の固定表（job === '<職>'）：0 件 成立
U0. 本人の usesRaw の呼び手：sellable の1か所（1）、他人を読む seenUsesRaw：交換の相手・売り込みの相手・職の見直しで見た人の3か所（3） 成立
U0. 他人を知覚なしで usesRaw に通す行：0 件 成立
U0. seenUsesRaw は perceivesPerson が偽なら読まずに false：成立
U1. 職 minter・使った履歴なし：使う false、売れる量 2.5000（手元 3−0.5） 成立
U1. 本人の仕事で 1 使った（OwnedStock.useOwn）後：使う true、売れる量 0、履歴 [["rawShiohaku","minter",1,0,0]] 成立
U1. 職を farmer に替えた：今の職で使った記録なし → 使う false、売れる量 1.5000 成立
U1. 職 apothecary・薬草を使った履歴なし：売れる量 1.5000（固定表なら 0） 成立
U2. 前提：v は 30m の minter を知覚 true、6km の minter を知覚 false、両者とも使った履歴 true 成立
U2. seenUsesRaw：知覚した相手 true、知覚していない相手 false、知覚したが職の名だけ（履歴なし）false 成立
U3. seenJobSignals 後の v の売り先（原石潮珀）：[235]（30m の使った人 #235 だけ。職の名だけの #236・知覚外の #237 は入らない） 成立
```

## 3. 人口・出生・死因・仕事・売上（シード1000×3,000 Tick。数字は合否にしない）

| 項目 | 基準 b61121a | 今回 8861814 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 0／34／75 | 0／32／76 |
| 人間の最多（実行全体） | 0 | 0 |
| 出生（Family）／混血／人間同士 | 0／0／0 | 0／0／0 |
| 人間の死因 | 0（人間なし） | 0（人間なし） |
| 死（種族別）海の民／山の民 | 538／296 | 518／295 |
| うち脅威による死 海の民／山の民 | 121／32 | 103／32 |
| 伴侶の組（終了時）／伴侶成立した組（実行全体、stage1.bonded.pairs） | 0／1 | 0／0 |
| 懐胎（実行全体）／懐胎中（終了時） | 0／0 | 0／0 |
| 脅威の数（終了時）／出現（実行全体） | 14／842 | 14／774 |
| 文明紀の終わり | 0 | 0 |
| 終了時の職 | minter 10、salt_scraper 28、miner 8 | minter 3、salt_scraper 26 |
| 技能の支払いあり／なし | minter 25・salt_scraper 8／salt_scraper 181 | minter 15・salt_scraper 6／salt_scraper 192 |
| 売り買いの成立（commerce.trades） | food 105 | food 63 |
| 市の反復／対価合計 | 105／7.21 | 63／5.50 |
| 交換の成立（barter） | 0 | 0 |
| 異種間の売り買い | 31 | 25 |
| 施設（終了時） | 22 | 21 |
| 抗争 mining_skirmish／faction_strife／salt_riot／tidepool_duel | 6／45／0／44 | 0／35／0／35 |
| 鉱山の小競り合い：判断した Tick／行為者あり／起きた | 148／52／6 | 148／0／0 |

- 原石潮珀の流れ（今回）：生産 91.53、消費 4.28、鋳た塩貨 12.83、売買 0、持ち手 10

### 3-1. 差の出どころについて、コードと件数から言えること（推測を含む部分は明記）

- 判断8の変更は実走で手渡しが0件なので、世界の歩みを動かしていない（声の後の既存の応え手の need の計算順を変えたが、親が手渡した件が0なので need は同じ値）
- 判断14の変更は実走の判断を動かしている：
  - 確かな事実：職の見直しで「原石潮珀を使う人」と読まれた件数は 308（知覚した相手のうち使った履歴のある者）。以前は minter の職に就いている知覚範囲の人すべてが読まれていた（基準ではこの数を数えていない）。鉱夫（miner）の職の合図は、本人の覚えている原石潮珀の売り先の数（WorkRounds.freshOutlets）を使う（JobDemand.ts:323）
  - 推測（因果の道筋の候補。分離はしていない）：鋳造師が実際に鋳るまで「使う人」と読まれない → 売り先の覚えが減る → 鉱夫の合図が弱まり鉱夫が減る（終了時 8→0）→ 鉱山の小競り合いの行為者がいない（52→0 Tick、6→0件）。並行して、鋳造師が原料を得られず鋳る記録が少ない（used の記録 15件）
  - 本人の側：鋳造師・調合師・薬草を使う職の人が、その原料を使った履歴を持つまで、手元の原料を「売れる量」に数えるようになった（U1）。実走の原料の売り買いは基準・今回とも 0
- 売り買い（食料）105→63、抗争 faction_strife・tidepool_duel の減少、海の民の死の差がどの出来事から広がったかは追っていない＝**未分離**。runOne は同じコミットで決定的（同じ値）

## 4. 未接続・未検証・失敗

- 声を手がかりにした受け渡し：実走0件（未検証）。成人した子・未成年の子とも。構造確認だけ
- 未成年の子が声を上げる経路が現行コードにない（1-4）。未成年の子に実際に渡ることは実走で起きない（質問1）
- 既存の応え手（呼び手の need を読む）は残している。親がそこに選ばれた件は実走0（質問2）
- usesRaw の「交換の相手」「売り込みの相手」の経路：実走0件（未検証）
- 他人の職・持ち物を知覚なしで読む usesRaw 以外の行（seenJobSignals の rivals、accepts の道具・手袋）は触っていない（2-2）
- 構造確認の不成立 5本は基準でも同じ。型チェックの3件は基準でも出るもの
- 4シード×8,000 Tick・見た目の確認はしていない（指示どおり）

## 5. 質問（判断が要る点。実装は止めていない）

1. 判断10：未成年の子は課題を持たないため、現行コードでは助けを求める声を上げない（声は行き詰まった課題からだけ）。未成年の子にも実際に渡るには、未成年の子が声を上げる条件が要る。どの状態（例：空腹・塩化・手袋のなさなど、子自身が知覚できる困りごと）で声を上げるとするか、または今回の形（声があれば年齢を問わず渡る、声の出どころは現行のまま）で止めるか
2. callForHelp の既存の応え手（聞き手のうち余裕のある者が、呼び手の課題の不足 need をちょうど分ける。判断8の前からの経路）は、呼び手の内部の不足を読む。呼び手の親もこの応え手に選ばれうる。今回は触っていない。この経路も候補Bの原則（内部は読まない）に寄せるか
3. 判断14の他人の側：知覚した相手について読むものを、今回は相手の使った履歴とした（固定表を残さないため）。指示の文面は「相手の職」。この持ち方でよいか、または「知覚した相手が原料を使って働いているところを見た」ことを見る人の記憶に残す形などにするか
