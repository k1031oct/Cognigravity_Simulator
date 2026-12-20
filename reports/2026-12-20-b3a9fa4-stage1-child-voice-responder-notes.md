# 第1段階の追加修正（2026-12-21 判断15・16）：未成年の子が自分の状態から助けを求める声を上げる、声への既存の応え手が呼び手の内部を読まない。記録と生の測定

- 指示: Muse の指示（2026-12-21 ユーザー判断15・16・17。リポジトリ内の指示書ファイルなし）
- 基準コミット: 5e80dda93e61f857ea2dbd57bd03ed455de40aa9（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: b3a9fa496fae69a6d25a9193d20fb577e75e8589
- 生の測定レポート（自動生成）: reports/2026-12-20-b3a9fa4-stage1-child-voice-responder-main-base.md（reports/latest.md も同じ内容）。ファイル名の日付はコンテナの日付（2026-12-20 UTC）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルは事実の記録。評価・合否・完了判定は書かない

## 0. 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-4bpzz3（ccf2a6c）。指示に従い origin/main（5e80dda）から main を作って作業した
- 未コミット変更なし、競合なし。同じ内容の既存実装：なし（5e80dda では未成年の子が声を上げる経路はなく、MissionSystem.callForHelp の応え手は呼び手の need を読んでいた）。origin の他ブランチの最終更新は 2026-12-06 で、PC側・AntiGravity との二重実装は見当たらない
- 指示どうしの矛盾：実装を止めるものはなかった（判断の境目と思われる点は 5 の質問に残した）
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick のみ、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定1（自動生成レポート）: `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 5e80dda93e61f857ea2dbd57bd03ed455de40aa9 --tag stage1-child-voice-responder`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 測定2（runOne の生の JSON）: `npx tsx scripts/emergence/runOne.ts 1000 3000 all` を今回と基準の worktree で1本ずつ
- 測定3（抗争の種類別・売り買い・交換）: `npx tsx scripts/emergence/conflictTradeProbe.ts 1000 3000` を今回と基準の worktree で1本ずつ
- 測定4（作業用の測定プローブ。リポジトリには入れていない）: シード1000×3,000 Tick を毎 Tick 見て、未成年の社会の担い手（age/maxAge < FERTILE_START_RATIO）の数・種族・食料値の最小・親の id の有無と、state.missionStats（sos・helped など）を数えた。今回と基準で1本ずつ。判断へは戻していない
- 構造確認: `npx tsx scripts/emergence/childVoiceResponderStructureCheck.ts`（新規）、`childVoiceRawStructureCheck.ts`（V0 の呼び手の確認を ChildVoice を含む形へ書き換え）。ほかに scripts/emergence の *StructureCheck.ts をすべて（今回 56本・基準 55本）走らせた
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2（測定1は34秒）

## 変更ファイル（基準から）

| ファイル | 変更 |
| --- | --- |
| src/engine/ChildVoice.ts | 新規。processChildVoices：自分で食料を買わない社会の担い手（未成年の子）が、食料値 < STARVING_SATIETY の間に1度だけ broadcastSos を発し、answerChildVoice へ渡す。測定（接頭辞「声:子:」） |
| src/engine/VoiceResponder.ts | 新規。answerVoice：声への既存の応え手を、呼び手の内部を読まない形で置き換え。測定（接頭辞「応え手:」） |
| src/engine/MissionSystem.ts | callForHelp の応え手の部分を answerVoice へ。食費・診療代の課題は、受け取った後に本人の手持ちが目標に届いた時だけ果たす。冒頭のコメント。未使用になった import（wForce・bumpFamily）を削除。旧い測定の欄「手渡し:声:既存の応え手として親が need を分けた（件）」を削除 |
| src/engine/SimulationEngine.ts | processParentHandOff の直後・processMissions の前に processChildVoices |
| src/models/WorldAgent.ts | hungerVoiced（この飢えの間に声を上げたか）を追加 |
| scripts/emergence/childVoiceResponderStructureCheck.ts・childVoiceResponderSection.mjs | 新規。構造確認 C0〜C4・R0〜R2、測定の節 |
| scripts/emergence/childVoiceRawStructureCheck.ts・childVoiceRawSection.mjs | V0 の呼び手の確認に ChildVoice を加えた。旧い欄の行を削除し、置き換え先を書いた |
| scripts/emergence/emergenceReport.mjs | 新しい節の接続 |

- 新しい値（閾値・確率・半径・倍率・保持の長さ）：なし。使った線は既存の STARVING_SATIETY（15）と既存の式 coinKeepOf・既存の推量 guessOf だけ
- 触っていないもの：親の受け渡し（ChildVoiceHandOff・ParentHandOff）の中身、声の届く範囲・意味の取れ方（broadcastSos・utter）、判断17の持ち方（OwnRawUse）、判断5の残り（火種の溜まり・強欲順）、母語定着の 0.8、脅威・biome、既存の値

## 型チェック・ビルド（b3a9fa4）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any ×2）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-DKFmIHOv.js 1,467.42 kB │ gzip: 479.03 kB）
- 構造確認の全走：終了コード1は2本（individual・perceptionClosure）。【不成立】の行は今回6行・基準6行で、同じ6行（childBodyStay 1、individual 1、perceptionClosure 1、socialRemainder 2、threatPerception 1。差分なし）。新規・書き換えの2本は全項目成立

---

## 1. 判断15：未成年の子が声を上げる条件

### 1-1. 既存の声の起点と、未成年の子に起点がないこと（コードの事実。5e80dda）

- 助けを求める声を発するのは MissionSystem.callForHelp（broadcastSos を呼ぶ唯一の場所）。callForHelp を呼ぶのは advanceMission の「課題が STUCK_TICKS（60）行き詰まり、askedHelp がまだ」の時だけ
- 課題（a.mission）は reviewMission と startMissionByDesire でしか立たず、どちらも先に isAdultCitizen（isSocialBeing かつ age/maxAge ≥ FERTILE_START_RATIO）を見る。未成年は reviewMission で a.mission = null にされる
- したがって未成年の子には声の起点が無かった（前回 1-4 と同じ事実）

### 1-2. 置いた条件（子自身の側の量だけ）

- 誰が：自分で食料を買わない社会の担い手（FoodMarket.purchasedFoodShare(state, c) が 0）。これは既存の「子どもは自分で買わない（親の蓄えと施しで食べる）」の判定そのもので、子の置かれた状況。中では既存の大人の線（FERTILE_START_RATIO）を見ている
- いつ：本人の食料値 c.satiety < STARVING_SATIETY（15）。既存の「これを下回ると体が削れ始める」線（人間は PopulationCarryingCapacity、海・山の民は NativeMetabolism で同じ定数を使う）。本人の体が飢えで削られている、という本人の状態
- 何度：この飢えの間に1度だけ（c.hungerVoiced）。食料値が線以上に戻れば下ろし、次に線を下回ればまた1度上げる。課題1つにつき1度の askedHelp と同じ持ち方
- 声そのもの：既存の broadcastSos(state, c, '飢え') をそのまま使う（人間は骨笛で FLUTE_CODE に置き換わる。海・山の民は既存の NATIVE_CHANNEL。霧・水の減衰、意味の取れ方、母語のない子の扱い（骨笛は止めない・言葉の様式は止める）は変えていない）
- 声の後：既存の候補Bの経路 answerChildVoice（声を聞き取った親→子を知覚→在場→親の余り）へ渡す
- 声を起こすのは子本人の行だけ（ChildVoice が読むのは c.satiety・c.hungerVoiced・isSocialBeing(c)・purchasedFoodShare(state, c)。親・他人の内部、子の課題は読まない。構造確認 C0）
- 呼ぶ位置：SimulationEngine で processParentHandOff の直後・processMissions の前（食料値が更新された processFoodConsumptionAndRegime・processNativeMetabolism の後）

### 1-3. 受け渡し側の条件の確認

- ChildVoiceHandOff.answerChildVoice の判断（if）に年齢の線・買い課題・食料を買うかの条件はない（構造確認 C0。年齢は測定の区分 ageLabel だけ）。外したものはない（基準の時点で残っていなかった）
- 親の確保分 coinKeepOf は親自身の食費の蓄え（p.familyNeed を含む）と親自身の買い課題の目標額。子の課題は読まない
- 事実（範囲外・触っていない）：p.familyNeed は PopulationCarryingCapacity で、親が子を知覚しているか・距離を問わず子の数から数えられる（既存。前々回までの未接続の一覧にある familyNeed／childHungry）

### 1-4. 判断の境目と思われる点（事実）

- 「どの既存の線で声を上げるか」は今回、既存の STARVING_SATIETY を選んだ。新しい値は置いていないが、選んだのは実装側。既存の量だけで組める他の候補：
  - 人間の食事の経路で、自分の蓄え・家族・親の買い・施しのどれからも何も得られなかった時（PopulationCarryingCapacity の got ≤ 0、cs.foodUnmet を数える所。線なし。ただし人間だけで、海・山の民の食事の経路には同じ箇所がない）
  - HUNGER_NOISE_SATIETY（30。空腹で思考が濁る線）、APPETITE_SATIETY（70。腹が減って食事を取りに行く線）
  - 塩化 saltLevel ≥ 25・濁り noise ≥ 50（大人の課題の知覚 perceiveMissions と同じ線。課題の種類の線で、子の体の状態としての意味づけは別）
- 子が受け取った塩貨の使い道：未成年は purchasedFoodShare が 0 なので、既存の食事の経路では自分の塩貨で食料を買わない（受け取った塩貨は子の手元に残る）。変えていない

### 1-5. 実走（測定1・2・4。シード1000×3,000 Tick）

| 欄 | 基準 5e80dda | 今回 b3a9fa4 |
| --- | --- | --- |
| 声:子:飢えで声を上げた（件） | （経路なし） | 0（実走0件・未検証） |
| 声:子:聞き取った人（人数の計）／誰にも聞き取られなかった（件） | （経路なし） | 0／0（実走0件・未検証） |
| 声:子:声から塩貨が渡った（件） | （経路なし） | 0（実走0件・未検証） |
| 手渡し:声:声を上げた（件）:未成年の子 | 0 | 0（実走0件・未検証） |
| 手渡し:声:声を上げた（件）:成人した子（大人の課題の声） | 2,471 | 2,505 |
| 手渡し:声:子が助けを求めた（生きている親あり）:成人／未成年 | 0／0 | 0／0 |
| 手渡し:声:成立（件）:成人した子／未成年の子 | 0／0 | 0／0（実走0件・未検証） |
| 声があったが渡らなかった：親に届かなかった／聞き取ったが知覚せず | 0／0 | 0／0 |
| 手渡し:声なしで渡った塩貨（件） | 0 | 0 |

- 実走で未成年の子の声が0件だった事実（測定4）：未成年の社会の担い手は毎 Tick いた（最多 229人、のべ 708人。海の民 60,620・山の民 11,662 人Tick。人間 0）。未成年の食料値の最小は 17.36（今回・基準とも）で、STARVING_SATIETY（15）を下回った未成年は 0 人Tick。未成年で親の id（motherId・fatherId）を持つ者は 0 人Tick（終了時に親の id を持つ者は全体で 0）
- したがって「未成年の子が声を上げ、親から渡る」経路は**実走0件＝未検証**。構造確認だけで確かめた（下の 1-6）
- 声があったが知覚されず渡らなかった件数：0（届かなかった 0＋聞き取ったが知覚せず 0）。声なしで渡った件数：0（構造上も塩貨の記録は声の経路以外から作られない。C3）

### 1-6. 構造確認（強制した状態。実走ではない。childVoiceResponderStructureCheck.ts）

```
C0. ChildVoice が親・他人・子の課題を読む行：0 件 成立
C0. ChildVoice が読む子本人の欄：c.hungerVoiced、c.satiety（＋ isSocialBeing(c)・purchasedFoodShare(state, c)） 成立
C0. ChildVoice の声は声の主本人の行為（broadcastSos(state, c, …)）だけ：broadcastSos(state, c 成立
C0. SimulationEngine の配線：processChildVoices(state) true 成立
C0. 受け渡し側（ChildVoiceHandOff）の判断に年齢の線・買い課題・食料を買うかの条件：なし 成立
C1. 前提：未成年 true、自分で食料を買う 0、課題 null、食料値 10 < 飢えの線 15、母は子を知覚 true、在場 true、母の余り 38.5000 成立
C1. 子が声を上げた 1（飢えで声を上げた +1）、母 40→1.5000、子 0→38.5000、成立（件）:未成年の子 +1 成立
C1. 保存（母＋子）40→40.000000、記録 母 1・子 1（coin） 成立
C2. 飢えが続く次の Tick：声 0、[[40,1],[38.5,1]] → [[40,1],[38.5,1]] 成立
C2. 食料値が線へ戻った Tick：声 0・下ろした、再び飢えた Tick：声 1 成立
C3. 声なし（未成年・食料値 80・余りあり・在場・知覚）：声 0、[[40,0],[0,0]] → [[40,0],[0,0]]、声なしで渡った塩貨（件）0 成立
C3. 6km の飢えた子：声 1、[[40,0],[0,0]] → [[40,0],[0,0]]、親に届かなかった +1、母は子を知覚 false 成立
C3. 親のいない飢えた子の声：声 1、聞いた親でない人からはこの経路で渡らない [[80,0],[0,0]] → [[80,0],[0,0]] 成立
C4. 飢えた大人（自分で食料を買う 1）：声 0、[[40,0],[0,0]] → [[40,0],[0,0]] 成立
```

- C1 は processChildVoices を実際に呼び、子の食料値だけを強制した（声は子の状態から起きた）。生きている母（state.agents にいる）が聞き取り・知覚して塩貨が実際に渡った
- 聞き取ったが親が子を知覚していない場合は、前回の childVoiceRawStructureCheck V4（母を聞き手に強制し、知覚 false で渡らない）が今回も成立
- C3 の3つ目のとおり、未成年の子の声には親以外の応え手（下の 2 の VoiceResponder）を繋いでいない（指示の範囲が候補Bの経路だったため）

## 2. 判断16：声への既存の応え手の、内部を読む経路の置き換え

### 2-1. 対象の経路（5e80dda の MissionSystem.callForHelp）

- 親の受け渡し（answerChildVoice）の後に、聞き手 heard のうちから応え手を選ぶ部分：
  - need = max(0, m.target − a.wealth)（呼び手の課題の目標額と手持ち＝呼び手の内部の不足）
  - 応える資格：x.wealth ≥ need × 2 + 3
  - 選び方：wForce(x.w, a.w)（呼び手の本物の W）の引力 ≥ 斥力で、引力の最大の者
  - 量：need ちょうど。渡れば true を返し、食費・診療代の課題はそのまま「果たした」になっていた
- 前回の欄「手渡し:声:既存の応え手として親が need を分けた（件）」はこの経路を数えていた（実走 0）

### 2-2. 置き換え後（VoiceResponder.answerVoice。callForHelp から呼ぶ）

- 呼び手について読むのは id（推量の引き当て）だけ。課題・目標額・不足・手持ち・本物の W は判断に使わない（wealth は受け取りの加算と保存の測定、motherId・fatherId は測定の区分だけ。構造確認 R0）
- 手がかり：
  - 声そのもの：broadcastSos が返した意味の取れた聞き手であること（従来のまま）
  - 応え手自身の蓄積：余り＝応え手の手持ち − coinKeepOf(応え手)（親の受け渡しと同じ既存の式）。余りが0以下なら応えない
  - 応え手自身の蓄積：呼び手についての応え手の推量 guessOf(応え手, 呼び手.id)。wForce(応え手の W, 推量) の引力 ≥ 斥力で、引力の最大の者。推量が無ければ引力 0 で応えない。これは説法（BeliefMissions）・伝播（AgentInteraction）が既に使っている既存の持ち方
- 量：応え手の余りの全部（不足を読まないので不足ぴったりは狙えない。新しい割合は置かない）
- 課題の結末：callForHelp が true でも、食費・診療代の課題は本人の手持ちが目標に届いた時だけ果たす（呼び手本人が自分の課題を見る。以前は need ちょうどが渡るので常に届いていた）。他の課題は従来どおり tryBuy
- 本物の W の読みを推量へ替えたのは、指示の「応え手が知覚できる手がかり…だけで決まる形」に合わせるため（指示の括弧は不足量・課題だけを挙げている。判断の境目の可能性があるので 5 の質問3に残した）
- 親の受け渡し（answerChildVoice）は触っていない。親が応え手としても選ばれうる（親が既に余りを渡していれば余りなしで応えない）

### 2-3. 実走（測定1・4。シード1000×3,000 Tick）

| 欄 | 基準 5e80dda | 今回 b3a9fa4 |
| --- | --- | --- |
| missionStats.sos（大人の課題の声） | 2,471 | 2,505 |
| missionStats.helped（応え手が渡した） | 0 | 3 |
| 応え手:聞き手（延べ） | （欄なし） | 3,494 |
| 応え手:聞き手:余りなし（応えない） | （欄なし） | 3,491 |
| 応え手:聞き手:呼び手の推量なし（引力0。応えない） | （欄なし） | 0（実走0件・未検証） |
| 応え手:聞き手:推量の斥力が勝る（応えない） | （欄なし） | 0（実走0件・未検証） |
| 応え手:応答（件）／応答（量） | （欄なし） | 3／0.6835 |
| 応え手:応答:応え手が呼び手の親（件） | （欄なし） | 0（実走0件・未検証） |
| 応え手:保存:合わない（件） | （欄なし） | 0 |
| 呼び手の内部を読む経路の残り | need を読む経路 1 | 0（構造確認 R0。実走で数える場所はない） |

- 応答 3 件は、余りのある聞き手 3 人がいずれも推量を持ち、引力 ≥ 斥力だった件（推量なし・斥力の欄は0）。「応え手:応答:応え手が呼び手の親」0 は、親子の記録を持つ者が実走にいないため（1-5）
- 基準の helped 0 は、旧い資格 x.wealth ≥ need×2+3 を満たす聞き手がいなかったことによる（基準では数える欄がないので、聞き手ごとの内訳は取っていない）

### 2-4. 構造確認（強制した状態。実走ではない）

```
R0. 応え手（VoiceResponder・callForHelp）が呼び手の課題・目標額・不足・本物の W・内部の状態を読む行：0 件 成立
R0. VoiceResponder が呼び手 a について触る欄：a.fatherId、a.id、a.motherId、a.wealth（id＝推量の引き当て、motherId・fatherId＝測定の区分、wealth＝受け取りの加算と保存の測定） 成立
R0. 呼び手の手持ちを判断（if）に使う行：なし 成立
R0. 引力は応え手の推量（guessOf(x, a.id)・wForce(x.w, g)） true 成立
R1. 前提：応え手 x は声を聞き取った true、x の余り 48.5000 成立
R1. 目標額 5（不足 4）：[量, 呼び手, 応え手] ["48.5000",49.5,1.5]、目標額 500：["48.5000",49.5,1.5] → 量は応え手の余りの全部で、目標額に依らない 成立
R1. 呼び手の本物の W を (−1,…) にした：["48.5000",49.5,1.5]、(1,…) にした：["48.5000",49.5,1.5]（推量は同じ）→ 同じ 成立
R2. 推量なし：[null,1,50]、推量なし +1 成立
R2. 余りなし（手持ち＝確保分）：応答 null 成立
```

- callForHelp に残る呼び手の課題の読み：broadcastSos の声の中身（m.kind。呼び手本人が自分の課題を声にする。骨笛では FLUTE_CODE に置き換わる）と logSos の世界のログの文面（観測用）。どちらも応え手の判断には入らない

## 3. 人口・出生・死因・仕事・売上（シード1000×3,000 Tick。数字は合否にしない）

| 項目 | 基準 5e80dda | 今回 b3a9fa4 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 0／32／76 | 0／36／75 |
| 人間の最多（実行全体） | 0 | 0 |
| 出生（Family）／混血／人間同士 | 0／0／0 | 0／0／0 |
| 人間の死因 | 0（人間なし） | 0（人間なし） |
| 死（種族別）海の民／山の民 | 518／295 | 514／294 |
| うち脅威による死 海の民／山の民 | 103／32 | 89／36 |
| 伴侶の組（終了時）／伴侶成立した組（実行全体、stage1.bonded.pairs） | 0／0 | 0／0 |
| 懐胎（実行全体）／懐胎中（終了時） | 0／0 | 0／0 |
| 脅威の数（終了時）／出現（実行全体） | 14／774 | 10／780 |
| 文明紀の終わり | 0 | 0 |
| 終了時の職 | minter 3、salt_scraper 26 | minter 6、salt_scraper 16 |
| 技能の支払いあり／なし | minter 15・salt_scraper 6／salt_scraper 192 | minter 10・salt_scraper 13／salt_scraper 207 |
| 売り買いの成立（commerce.trades） | food 63 | food 75 |
| 市の反復／対価合計 | 63／5.50 | 75／6.07 |
| 交換の成立（barter） | 0 | 0（「barter:rawShiohaku:売り込む相手なし」7） |
| 異種間の売り買い | 25 | 20 |
| 施設（終了時） | 21 | 26 |
| 抗争 mining_skirmish／faction_strife／salt_riot／tidepool_duel | 0／35／0／35 | 0／38／0／37 |
| 課題 started／completed／failed（missionStats） | 2,931／3／2,113 | 2,952／5／2,127 |

### 3-1. 差の出どころについて言えること（推測を含む部分は明記）

- 確かな事実：未成年の子の声は実走0件なので、判断15の経路は世界の歩みに値の変化を入れていない（processChildVoices は乱数を使わず、声が0件なら hungerVoiced の上げ下ろしだけ）
- 確かな事実：判断16の置き換えで、応え手の塩貨の移転が 0 件→3 件（計 0.6835）になり、その3回の名声（reportDeed 'rescue'）・世界のログが加わった。応え手の選び方の計算（coinKeepOf・guessOf・wForce）には副作用がない
- 推測（分離はしていない）：上の3件の移転と記録から世界の歩みが分かれ、人口・死・職・売り買い・抗争の差へ広がった。どの出来事からどの差が広がったかは追っていない＝**未分離**。runOne は同じコミットで決定的（今回の測定1の値と測定2・4の値は一致）

## 4. 未接続・未検証・失敗

- 未成年の子が声を上げる経路：実走0件（未検証）。実走の未成年はすべて海・山の民で、食料値の最小 17.36（飢えの線 15 を下回らない）、親の id を持つ者 0。構造確認（C1〜C4）だけ
- 未成年の子に親から塩貨が実際に渡ること：実走0件（未検証）。構造確認 C1 だけ
- 応え手が呼び手の親である件、推量なし・斥力で応えない件：実走0件（未検証）。構造確認 R2 だけ（推量なし）
- 未成年の子の声に、親以外の応え手（VoiceResponder）は繋いでいない
- 受け取った塩貨を未成年が食料に使う経路はない（purchasedFoodShare 0。既存のまま）
- 範囲外で触っていないもの：p.familyNeed・childHungry が距離・知覚を問わず数えられること、判断17の持ち方、判断5の残り、母語定着の 0.8、脅威・biome
- 構造確認の不成立 6 行は基準でも同じ。型チェックの3件は基準でも出るもの
- 4シード×8,000 Tick・見た目の確認はしていない（指示どおり）

## 5. 質問（判断が要る点。実装は止めていない）

1. 判断15の声の線：今回は既存の STARVING_SATIETY（15。体が削れ始める線）を、子の声の起こる線に使った（新しい値なし）。他の既存の線（1-4 の候補：何も食べられなかった時・30・70・塩化・濁り）にするか、複数の困りごとで声を上げるか。なお実走の未成年の食料値は最小 17.36 で、今回の線では声が起きなかった
2. 実走の未成年（海・山の民）は全員、親の id を持たない（人間の出生は0）。候補Bの経路（声→親）は、親子の記録がある子にしか届かない。海・山の民の子に親の記録が無いことはこのままでよいか（今回の範囲外として触っていない）
3. 判断16で、呼び手の本物の W（wForce(x.w, a.w)）も、応え手の推量（guessOf）に替えた。指示の括弧（不足量・課題）にない部分だが、「知覚できる手がかりだけ」に合わせた。この持ち方でよいか、本物の W の読みは判断5の残り（他人の w3 を読む強欲順）と一緒に別途扱うか
4. 判断16の量：応え手の余りの全部にした（不足を読まないため）。親の受け渡しと同じ量の決め方で、見知らぬ応え手も余りの全部を渡す。この持ち方でよいか
