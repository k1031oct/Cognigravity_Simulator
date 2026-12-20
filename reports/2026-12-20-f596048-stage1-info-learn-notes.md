# 第1段階の追加修正（2026-12-20 その11）：情報・学習・概念・言語の塊の置き換えの記録と生の測定（f596048）

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。棚卸し（025bb89）の分類Aのうち「情報・学習・概念・言語」の塊（A-情報・学習・概念・言語 1〜21）と、前の塊から「情報・学習の塊と一体」として残された経路（learnTrade、功績 reportDeed の語られ方、道を教わる以外の会話で危ない升が伝わる経路、治療で患者が覚えている評判の治療者の習熟を読む選び方）。基本原則「社会は人物から、物理現象は空間から」
- 基準コミット: f23a79b614f267058b0c83abdab07c088e3d6358（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: f59604820c403009a9a90510889e90008bf16ae4（置き換え本体・測定の欄・測定の節）
- 生の測定レポート（自動生成）: reports/2026-12-20-f596048-stage1-info-learn-main-base.md（reports/latest.md にも同じ内容）。自動生成レポートの「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- 構造確認のスクリプト scripts/emergence/infoLearnStructureCheck.ts は、このレポートと同じコミットに入れる（f596048 の後に書いた。src は f596048 のまま）
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・項目ごとの扱い・残した部分・構造確認・未検証・未分離）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-k7pjbu（ccf2a6c。origin/main の祖先）。指示どおり main で作業するため、origin/main（f23a79b）から main を作り直して作業した
- 未コミット変更なし、競合なし。基準より後の origin/main のコミットなし（実装のコミット前にもう一度 fetch して確かめた）。リモートの他のブランチはどれも基準より古く（最新は 2026-12-18 の claude/cognigravity-threat-perception-8o4h0f）、情報・学習の塊の置き換えは見当たらない（PC側・AntiGravity との二重実装は見当たらない）
- 同じ内容の既存実装：記録を読む時に書き手の今の W ではなく書いた時点の W（authorW）を読む置き換え（RecordedMedia.readRecords）は既にあった。今回は触っていない
- 指示どうしの矛盾：見当たらない
- pnpm install --frozen-lockfile を実行した（node_modules がなかったため。lockfile は変えていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base f23a79b… --tag stage1-info-learn（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 加えて scripts/emergence/runOne.ts 1000 3000 all を f596048 と基準の worktree で走らせ、@@RESULT@@ の JSON から下の「4.」の欄を読んだ。基準側の値は前回レポート（54af193 の列）と同じ値だった（f23a79b の src は 54af193 と同じ）
- 未分離の手がかりとして、f596048 から1か所だけ戻した一時の worktree で runOne.ts を4本走らせた（「5.」。コミットしていない。測定後に削除）
- 4シード×8,000 Tick は実行していない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/InfoLearnMeter.ts（新規）：測定の欄（接頭辞「情報学習:」。FamilyMeter.bumpFamily）
- src/engine/InformationSituations.ts：記録の衝動の世界平均を削除、職に就いているだけで作り方を覚える経路（isCraftsman）を削除、learnRecipeByPractice に「どう作ったか」、askForRecipe の答える人
- src/engine/IndustrySupplyChainEngine.ts：職人が道具・手袋を実際に作った時に作り方を覚える
- src/engine/SocialInstitutions.ts：徒弟の手ほどきの欄の名前だけ
- src/engine/RecordedMedia.ts：considerWritingRecord の引数（平均を削除）、perceivedRecord（新）、hasNearbyRecord・considerTranslating・潮珀結晶の重複
- src/engine/InformationPropagation.ts：recalledVeinTarget・checkMisledByRumor・confirmVeinRumor、utter の危ない升
- src/engine/space/PlacePackets.ts：dugTraceAt（新。掘った跡があるか）
- src/engine/space/WayTelling.ts：tellHazards（新。既存の hearHazards を会話から呼ぶ口）
- src/engine/Languages.ts：findMediator、processLanguages
- src/engine/LearningCycle.ts：rememberProblem・keepSeenFailure（新）、creditFor・noteOwnerCured（新）、reviewEvaluations、deliverVerdict
- src/engine/Medicine.ts：noteOwnerCured の呼び出し、chooseHealer の「覚えている」候補の並べ方、careDayInstance の引数
- src/engine/ConceptEmergence.ts：seesInstance・knowsInstance・isGatherDay・instancePhase（新）、instanceNear（本人を引数に）、runEffects、failuresSeen（新。failuresNear・humansAll・humansNear を削除）、foundInstance、settleTrial、succeed、noteFailureNearConcepts、processConcepts
- src/engine/ConceptViews.ts：experienceConcept（名を保つ）、nameConcept（新）、hearConcept（話し手が名で呼ぶか）、viewToTell（本人の名）
- src/engine/ConceptSpread.ts：nearestPartner の知覚、considerAdoption・useBox の instanceNear、語る・真似る判断の名
- src/engine/NativeConcepts.ts・src/engine/NecessityConcepts.ts：実体を目にしている者だけ、配り先は担い手が知覚している者
- src/engine/LearningExchange.ts：passVerdicts、sharePattern（AUTHORITY_RENOWN を削除。下の 19）
- src/engine/LearningCountermeasures.ts：bestMaster、seek_skilled_healer、give_away の知覚
- src/engine/Desires.ts：release の知覚
- src/engine/Skills.ts：learnTrade
- src/engine/Renown.ts：reportDeed の目撃、rememberedDeedBy（新）
- src/models/LearningTypes.ts：OpenEvaluation.ownerCuredTick・verdictMade、PersonalView.named、AgentLearning.seenFailures（新しい項目。値ではない）
- scripts/informationVerification.ts：considerWritingRecord の引数の変更に合わせた1行
- scripts/emergence/infoLearnSection.mjs（新規）・emergenceReport.mjs（節の接続）・infoLearnStructureCheck.ts（新規。報告のコミット）

## 型チェック・ビルド（f596048）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外。作業の途中で出た新しい指摘（scripts/informationVerification.ts の引数の数、使わなくなった import・引数 3件）は直してからコミットした
- ビルド（npx vite build）: 成功（dist/assets/index-BTvPvPoL.js 1,436.99 kB │ gzip: 468.88 kB）

## 1. 項目ごとの扱い（棚卸し 025bb89 の A-情報・学習・概念・言語の順）

今回、1〜21 はすべてコードを開いて確かめた（行番号は基準 f23a79b。棚卸しの e0171f3 とはずれている所がある）。
置き換えた項目の「世界側の決定で進んだ件数」「知覚していない事実・他人の内部を参照した件数」は、経路をコードから外したので0（構造確認 I0 のソースの確認と I1〜の強制した状態で確かめた）。残した項目には、数えられるものだけ「残した経路:」の欄を置いた。

| # | 項目 | 世界の側が決めていること（コード事実。基準 f23a79b） | 今回 | 残した部分と理由 |
| --- | --- | --- | --- | --- |
| 1 | 記録を書くか | InformationSituations.processInformation:182-189 が社会的存在の全員の w[1] を合計して平均 avgHumanW2 を作り、RecordedMedia.considerWritingRecord:159 が本人の w2 が平均を下回れば衝動を溜めない | 置き換えた（世界の平均との比較を外した。衝動は本人の w2 が WRITER_MIN_W2＝0.12 を超える大人＝既存の canWrite だけで溜まる） | 「本人が接した相手から作る比較基準」は作っていない：接触の記憶（ContactMemory）は相手の W を持たず（s・pull・push・influence だけ）、比較基準を作るには新しい設計が要る |
| 2 | 作り方の情報 | InformationSituations:104-120：世界で一つの state.recipePacket（文明紀ごとに作り直す）。職人（artisan・weaponsmith と behavior 'workshop' の全職）は会話の番（id%4）ごとに正確さ1で覚える | 置き換えた：職に就いているだけで覚える経路（isCraftsman）を削除。覚えるのは実際に作った時（職人の工房で道具・手袋を作った＝IndustrySupplyChainEngine の artisan の仕上げで craft>0／自作の成功＝MissionSystem／徒弟の手ほどき＝SocialInstitutions） | 残した：作り方の中身が世界で一つ（「道具・亜鉛手袋」の1パケット、文明紀ごとに新しい）であること＝内容の定義で、個人の試行と発見から作り方の中身が生まれる形にするには内容生成の仕様変更が要る。パケットの出どころ（originId・場所）は、最初に実際に作った人になる。徒弟（SocialInstitutions:177-188）の親方と弟子の選び方は社会・組織の塊の範囲で触っていない |
| 3 | askForRecipe | InformationSituations:222-241：尋ねる人が近く（ask 20m）の人の覚え（knownMemories.recipe.fidelity＝相手の内側）を読み、いちばん正確に知る人を教え手にする | 置き換えた：答えるのは、ask の内で尋ねた人をいま知覚している（perceivesPerson）、自分の覚えで作り方を知る人。複数なら尋ねた人にいちばん近い人の声が先（同じなら id の小さい人）。相手の正確さで選ばない | — |
| 4 | recalledVeinTarget | InformationPropagation:372-387：本人の記憶の rootId を世界の全鉱脈 state.shiohakuNodes と照らし、なければ（掘り尽くされていれば）遠くにいても記憶を捨てる（信頼は動かさない）。行き先の鉱脈が本物かも世界が決める | 置き換えた：鉱脈は本人がいま目にしている（HumanBehavior.veinsInSight と同じ「目に入る」距離 deedSee×3）時だけ照らす。目にしていなければ噂の場所へ向かう。着いて何もなければ checkMisledByRumor が、その場の掘った跡（新 dugTraceAt：掘られた履歴のある穴・洞窟・遺構）を見て「尽きた」（信頼は動かさない）か「外れた」（話し手への信頼に返す）を決める | — |
| 5 | 話し手・書き手の W | InformationPropagation.utter:310, 315：聞き手は話し手の今の W（speaker.w）を HeardFrom.speakerW と noteContact で受け取る（SpeakerTrust.initialConfidence:98 の引力・斥力、関係記憶、聞き手の W の寄り）。記録の読み（RecordedMedia.readRecords）は既に書いた時点の W（authorW）だけを読む | 置き換えていない | 理由：言動を観察して W を推し量る仕組みは既存になく、新しい設計が要る。また受け取った W で聞き手の W が動く（Relations.noteContact の W の寄り）のは W の伝播で、個体モデルの塊（A-個体 12 W の伝播）と一体。記録の側の authorW の既存の置き換えは壊していない（構造確認ではなく、readRecords を変えていないことの確認だけ） |
| 6 | 仲介者の選定と手間賃 | Languages.findMediator:143-166：近く（会話 20m／売り買い 300m）の人のうち両方の言葉が実用水準の人から、取り持つ技（skillLevel＝相手の内側）＋予期で選ぶ。noteMediation:103-116：双方から手間賃を自動で払わせる | 置き換えた（選定）：応じるのは、当人どうしの両方をいま知覚している（perceivesPerson）、自分の覚えで両方の言葉がわかる人（応じる本人の判断）。当人どうしは、自分たちの覚えている担い手と予期（interpretTrust）の強い人を先に、なければいちばん近い人。技の高さで選ばない | 残した：手間賃の支払い（earnFrom で双方から自動で取る）。当人が払うかを決める仕組みは新しい設計が要る（支払いの判断の値がない）。手間賃の額が取り持つ人の技（skillLevel(m,'interpret')）で変わる所も残した（額の決まり方の仕様） |
| 7 | 同居学習 processLanguages | Languages:243-265：世界の tick%40==11 に全員一斉。伴侶・両親の住まい（homeX/homeY）が 300m の内なら、実際に一緒にいるかを見ずに学ぶ。聞かなかった言葉の衰え | 置き換えた：本人の日の区切り（OwnDay.isOwnDayBoundary）ごと。伴侶・親を、その日のうちに本人が見た（見えたものの記憶 spatial.seen に人として1生活日の内に残る）時だけ、その人の言葉を学ぶ。衰えも本人の日の区切りで（量は同じ）。COHABIT_M（300m）は使わなくなったので削除 | — |
| 8 | 母語の決定 | LanguageTypes.motherTongue（WorldAgent.ts:500-512 から）：生まれた場所から 1km の内の全員（知覚の判定なし）の言語の平均と、両親・血統 | 置き換えていない | 理由：「生まれた後に聞いた言葉の積み重ね」で母語が決まる形は、出生時に母語を一つ決める今の仕様（tongue を出生で固定）の変更が要る（内容の仕様変更・新しい設計）。出生時の個体の初期値の台本であり、個体モデルの塊（出生時の値）とも一体 |
| 9 | 記録・砂絵・結晶の上限と重複 | RecordedMedia.inscribe:120-130：世界の記録の総数 MAX_RECORDS を超えると、世界のどこかの最も悪い記録を消す。onMemoryDisplaced:203（AgentBehavior:248 も）：世界の砂絵の数 MAX_SAND_ARTS。inscribeShiohakuCrystal:229：同じ情報の潮珀結晶は世界に一つ。hasNearbyRecord:150-154・considerTranslating:289-291：全記録を走査して 100m の内の同じ記録 | 置き換えた（重複）：近く（duplicateRecord 100m の内）の同じ記録は、本人がいま見分けられる（Sight.goodsReach：置かれた物を見分ける既存の視界）ものだけで判断する（新 perceivedRecord）。潮珀結晶の「世界に一つ」は、吐く場所で同じ情報の結晶が見えれば重ねない、に置き換えた | 残した：記録の世界の総数の上限と間引き（MAX_RECORDS）、砂絵の世界の数の上限（MAX_SAND_ARTS）。場所ごとの容量など新しい値が要る（指示どおり発明しない）。砂絵の上限は A-個体 7 とも一体 |
| 10 | 評価の窓の一括判定 | LearningCycle.reviewEvaluations:448-516：毎ティック、治療者の評価について、患者の今の体（rawVectorOf）を治療者が見ていなくても読む（:468, 479）。見失い（亡くなった・種族が変わった）を byId と種族で遠くから判定 | 置き換えた：持ち主が当人の体を見立てる（短期・窓の終わり）のは、持ち主が当人をいま知覚している時だけ（自分の身体の問題は自分）。知覚していなければ待ち、期限（settleBy）まで一度も会えなければ「来なくなった」として以前の見失いと同じ読み（治療者は治ったと読む）で確定。見失いは会って見た時の体で分かる。患者自身の利用者評価は、窓の終わりに患者が自分の体で下す（治療者の知覚とは別に一度だけ。verdictMade） | 残した：開いている評価の台帳 state.learning.openEvals（持ち主ごとの評価の保管場所。判断には使わない。死んだ持ち主の評価が期限まで残る扱いも以前のまま） |
| 11 | 手柄の規則表・利用者評価の配送 | creditFor:433-441：治療者の仮説の成功の帰属に患者の内側（subject.learning.lastCuredBy）を読む。DIRECT_COUNTERS:396-431 の規則表。deliverVerdict:519-533：openEvals の全体検索、受け取った人が同じ系譜の別人でも持ち主の評価を閉じる | 置き換えた：治療者の帰属は、治療者が自分の手でこの当人を治した覚え（OpenEvaluation.ownerCuredTick。Medicine の治療の場で治療者の側の評価に残す。noteOwnerCured）で決める。自分の身体の仮説は本人の lastCuredBy（本人の覚え）。deliverVerdict は、受け取った人が持ち主の時だけその評価を閉じ、同じ系譜の別人は自分の仮説だけを修整する | 残した：DIRECT_COUNTERS（どの対策が当人の体に直接効くかの規則表）は内容の定義。openEvals の検索は保管場所の引き当て |
| 12 | 失敗を世界の記録に積む rememberProblem | LearningCycle.rememberProblem:120-130：失敗を世界の state.learning.failures に積み、概念の定着の判定（13）が使う | 置き換えた：失敗は本人の経験として、またその場で当人をいま知覚していた人の目撃として、各人の seenFailures に残る（FAILURE_KEEP_TICKS で薄れる。値は既存）。世界の記録には積まない（LearningWorld.failures は型の互換のために残し、書かない） | 残した：state.speciesSociety.problems（種族×単位の失敗の累計。測定の欄で判断に使わない） |
| 13 | 概念の定着・命名 | ConceptEmergence.settleTrial:391-421：近くの失敗（世界の記録）を半径内の人数（humansNear）で割り、世界全体の失敗と人数（humansAll）の変化と比べる。定着で c.named（世界の登録簿の印）、名は表（conceptName）から。reportDeed・satisfyDesire | 置き換えた：見届けるのは今の担い手で、担い手が自分で経験した・その場で見た動機の失敗（seenFailures）が、立てる前（立てた人が見た分）と比べて ESTABLISH_RATIO 未満に減り、使われた回数が足りれば定着（値は既存）。人数・世界全体との比較はしない。担い手がいなければ見届けを待つ。名で呼ぶのは定着を見届けた担い手（PersonalView.named）から、名で語る人を通して広がる（18） | 残した：名前の中身（conceptName の表と KNOWN_NAMES）は内容の生成の仕様。名が語りの中から生まれる形は内容生成の仕様変更が要る。c.named（世界の登録簿の印）は「初めての命名」の記録と測定のために残し、語る・真似る判断には使わない |
| 14 | 発明の部品表と世界の登録簿 | invent:351-375：失敗の構造の型から MOTIVE_PRIMITIVES の表で部品を引き、state.learning.concepts（世界の登録簿）に置く | 置き換えていない | 理由：誰の経験から生まれるかは、既に発明者本人の解消されない失敗のクラスタ（本人の problems）で閉じている。部品の表は内容の生成の仕様。登録簿は概念の中身の保管場所で、人が知るかは各人の評価（conceptViews）と、今回の instanceNear の知り方で決まる |
| 15 | 概念の効果の一括適用 | runEffects:228-274（世界の tick%10 に全実体）：溜め場は半径内の飢えた全員に食べさせる、印は半径内で良い評価を持つ全員を守る。careDayInstance:171-174（世界の tick%20 の日）。runNativeStore（半径内の海・山の民が濁り・塩貨を置く、担い手が半径×2の内のいちばん貧しい者へ配る）・runStrandedGathering（tick%20 に半径×2の内の取り残された者が休む）・runClothingStore（半径内の身をさらした者に衣） | 置き換えた：実体の見回りは実体を立てた時から10ティックごと（instancePhase）、集いの日・当番の治療日は実体を立てた時から CARE_DAY_INTERVAL ごと（医療の巡り5ティックの内の最初の巡りをその日とする isGatherDay。値は既存）。使う・置く・受け取る・守られる・休むのは、その実体をいま目にしている者（seesInstance：既存の視界 sightReach 'facility'）だけ。持たずの置き場の配り先は担い手がいま知覚している者だけ | 残した：持たずの置き場の配り先のうち「いちばん貧しい人」を相手の持ち塩貨（相手の内側）で選ぶ部分（見て分かる貧しさの手がかりが既存にない。新しい設計が要る。「残した経路:」の欄で数えた）。担い手が野から集める（forageForCache 等）の実体の場所への在場は以前の記録どおり未接続 |
| 16 | 後継者の選定 | succeed:427-444：半径内の住人の評価（直接の経験を優先）を世界が比べて担い手を選ぶ | 置き換えた：近くに住み、実体をいま目にしていて、自分で良い評価を持つ人が引き継ぐと決める。決めた人のうち実体にいちばん近い人が先に手をかける。住人どうしの評価を比べない | 残した：担い手が亡くなったこと（byId に担い手がいない）で引き継ぎが始まる所。死は世界の物理で、実体が手つかずになる事実として残した |
| 17 | instanceNear と自動の評価下げ | instanceNear:130-145：世界の実体の一覧から、本人が知らなくても半径内の実体を拾う。noteFailureNearConcepts:457-466：失敗した人が概念を知っていれば、半径内の実体に気づかなくても評価を下げる | 置き換えた：instanceNear に本人を渡し、使う時は本人がいま目にしている実体だけ、あるかを思い浮かべる時（発明・真似の前）は目にしているか自分で使った概念の実体だけ。評価を下げるのも本人が知っている実体だけ | 弱さ：「自分で使った概念の実体」は、その概念の直接の評価があることで判断していて、同じ概念の別の実体を使った場合も含む（実体ごとの場所の記憶は既存にない） |
| 18 | 名前付きフラグで語る・真似る | ConceptSpread.processConceptTalk:130, 146、ConceptViews.viewToTell:242：世界の登録簿の conceptOf(id).named で、良い評価を語るか・真似るかを決める。useBox:101-124：治療者が生きているか（byId）で宛先を決める | 置き換えた：語るかは語る本人の評価に残る名（PersonalView.named）で、真似るかは聞き手が名で聞いたかで決める。名は定着を見届けた担い手と、名で語る人から聞いた人が持つ（直接の経験がある人も名は覚える）。語る相手は語り手をいま知覚している人。意見箱は、本人が目にしている箱だけを使い、読む人は宛先が自分か自分の仮説の系譜か（本人の覚え）だけで決める | — |
| 19 | passVerdicts・sharePattern | LearningExchange.passVerdicts:263-266：治療者の生死（byId）、相手の仮説の系譜（相手の内側）で届け先を選ぶ。悪い評価の運び手は相手の評価の持ち物を読んで選ぶ。sharePattern:299, 316：聞き手を相手の仮説で選ぶ。名の知れた語り手（世界の renown ≥ AUTHORITY_RENOWN）なら照合なしで鵜呑みにする | 置き換えた：患者は、いま知覚している相手のうち自分を治した治療者本人に届ける。いなければいちばん近い聞き手に語り、聞き手が自分の仮説に同じ系譜を持っていれば聞き手が自分の仮説を修整、悪い評価は聞き手が預かる（もう預かっているかは預かる本人が見る）。成功パターンは語り手を知覚しているいちばん近い聞き手に語り、聞き手がもう同じ系譜を持っていれば取り込まない。鵜呑みは、聞き手自身がその語り手について長く残る（大きな）出来事を覚えているか（EventMemory.lasting。既存の LONG_TERM_MAGNITUDE＝3）で決める | AUTHORITY_RENOWN（＝3。世界の renown の閾値）は使わなくなったので削除した。代わりの判定は既存の lasting（同じく3の閾値で既に決まる印）で、新しい値は置いていない |
| 20 | bestMaster | LearningCountermeasures.bestMaster:347-359：同じ経済の全員から習熟（相手の内側）の高い人を距離を見ずに探し、離れたまま学ぶ（師の体力も減る） | 置き換えた：師は本人がいま知覚している人（会って学ぶ）のうち、本人が人を助けた・治した行い（rescue の出来事）を覚えている人で、覚えている行いのいちばん大きい人。教える技能は師が自分のいちばん身についた治す技能を選ぶ（師自身の判断）。教わる量は以前と同じ learnFrom（会って教える場で師の腕と比べて決まる） | 以前の「own＋0.1 より上手か」の選別は、教わる人が相手の習熟を読む所なので外した（learnFrom は師の腕が本人以下なら伸びない） |
| 21 | seek_skilled_healer・give_away・Desires.release・BeastTalk.betterSpeakerNear | seek_skilled_healer:461-471：覚えている人の中から、相手の治す技能・習熟（careSkillOf）と生死（aliveById）で選ぶ。give_away:326-336・Desires.release:302-305：deedSee の内の全員から持ち塩貨（相手の内側）でいちばん貧しい人へ。betterSpeakerNear:95-107：知覚している人のうち獣の言葉の力（tongueOf＝相手の内側）で選ぶ | 置き換えた（seek_skilled_healer）：本人が人を助けた・治した行い（rescue）の行い手として覚えている人のうち、覚えている行いのいちばん大きい人。相手の技能と生死は読まない。give_away・release：手放す相手を本人がいま知覚している者に閉じた | 残した：give_away・release の「いちばん貧しい人」を相手の持ち塩貨で選ぶ部分（見て分かる貧しさの手がかりが既存にない。「残した経路:」で数えた）。betterSpeakerNear は候補が既に知覚に閉じており、獣の言葉の力で選ぶ部分を残した（獣に語りかける姿を見た記憶が既存になく、新しい設計が要る） |
| 前の塊から | learnTrade | Skills.learnTrade:194-210：TEACH_M（300m）の内の全員の技能の近ごろの稼ぎ（recentEarn）と習熟（相手の内側）を読んで、いちばん稼いでいる人の技を教わる。見た稼ぎの記憶はない | 置き換えた：教わる相手は TEACH_M の内で本人がいま知覚している人のうち、「売る荷を運んでいる姿」を見た覚え（見えたものの記憶 spatial.seen の load。既存）のある人を先に、なければいちばん近い人。教える技能は教える人が自分の近ごろいちばん稼いだ技を選ぶ（教える本人の判断） | 残した：会って教える場で、教わる人の腕と比べて TEACH_GAP より差がなければ教えない判定（教える場の相互の確かめとして残した。教える人が教わる人の習熟を読む形のまま） |
| 前の塊から | 功績 reportDeed の語られ方 | Renown.reportDeed:213-218：deedSee（150m）の内の全員が、知覚の判定なしに目撃として正確さ1で覚える | 置き換えた：行い手がいれば行い手を、いなければその場所を、いま知覚している人（perceivesPerson／sightReach 'person'）だけが目撃として覚える | 残した：出来事の大きさ（perceivedMagnitude）が語られる人の世界の renown を読む所、renown の数え上げ（processRenown）は今回の項目に挙がっておらず、触っていない（事実として記す） |
| 前の塊から | 道を教わる以外の会話で危ない升が伝わる経路 | 基準では、危ない升は「道を教わる」（WayTelling.askTheWay）の時だけ伝わる | 置き換えた（経路を足した）：ふだんの会話（utter）で、話し手の近ごろ迷った升（話し手自身の覚え）が、言葉で通じた聞き手に伝わる（既存の hearHazards をそのまま呼ぶ） | — |
| 前の塊から | 治療で患者が覚えている評判の治療者の習熟を読む選び方 | Medicine.chooseHealer：その場の治療者のうち患者が出来事を覚えている人から、習熟（careLevel＝相手の内側）の高い人を選ぶ | 置き換えた：患者が覚えている出来事の大きさ（EventMemory.magnitude。患者の記憶）で並べる | — |

### 情報・学習の塊で、今回の後に分類Aとして残る項目（事実の記録。完了判定ではない）

- 5 話し手の W の直接の受け取り（新しい設計が要る・W の伝播と一体）
- 6 の手間賃の自動支払いと額の決まり方（支払いの判断の新しい設計が要る）
- 8 母語の決定（出生時の固定の仕様の変更が要る）
- 9 の記録の世界の総数の上限と間引き・砂絵の世界の数の上限（場所ごとの容量の新しい値が要る）
- 2 の作り方の中身が世界で一つであること、13 の名前の表、14 の部品の表（内容の生成の仕様）
- 15 の持たずの置き場の配り先・21 の give_away・release の「いちばん貧しい人」を相手の持ち塩貨で選ぶ部分、21 の betterSpeakerNear の獣の言葉の力で選ぶ部分（見た手がかりが既存になく新しい設計が要る）
- learnTrade の教える場の TEACH_GAP の判定（教える人が教わる人の腕を読む形）
- reportDeed で受け取る出来事の大きさに世界の renown が乗る所（Renown.perceivedMagnitude・processRenown。今回の項目外として触っていない）
- 次に残る分類Aは、棚卸し 025bb89 の塊としては個体モデルの塊（A-個体モデル 1〜16）だけである（事実として記す。上の残りの項目は情報・学習の塊の中の残り）

## 2. 測定カウンタ（シード1000 × 3,000 Tick、f596048）

欄の定義（対象経路・増やす条件と場所・実走／構造確認の区別）は自動生成レポートの「情報・学習・概念・言語の塊の置き換え（2026-12-20 その11）」の節にある（scripts/emergence/infoLearnSection.mjs。欄の名前はコードの bumpInfoLearn の文字列そのまま）。値（生の数）：

- 世界側の決定で進んだ件数（置き換えた経路）：0（経路なし。構造確認 I0〜）
- 知覚していない事実・他人の内部を参照した件数（置き換えた経路）：0（経路なし。構造確認 I0〜）
- 残した経路の他人の内部の参照（「残した経路:」の欄）：実走0件（3つの欄とも出ていない。未検証）
- その人物の知覚・記憶・経験から進んだ件数（実走あり）：
  - 1 記録：書く衝動を溜めた 45,924
  - 4 鉱脈の噂：着いて目にした鉱脈で裏付けた 63（掘った跡で尽きたと知った・外れたと知った は 0）
  - 7 同居の言葉：その日に一緒にいた身内の言葉を学んだ 150／その日に身内を見ていない（学ばない。身内ごとの延べ）198
  - 9 記録：近くの同じ記録を見て書かなかった 人間の書き付け 29・山の民の砂絵 8・海の民の潮珀結晶 68／近くに同じ記録があったが見えず書いた 人間 2・潮珀結晶 23／同じ情報の潮珀結晶が世界の別の所にあったが封じた 222
  - 10 評価の窓：持ち主が当人を知覚して見立てた（延べ）1,752／知覚しておらず待った（延べ）5,291／期限まで会えず来なくなったと読んだ 18
  - 12 失敗：本人の経験 39,589／その場で知覚した人の目撃（延べ人数）308,438
  - 13 概念の見届け：担い手が見た失敗の減りで定着した 1／立てる前に見た失敗が足りず廃れた 47／使われた回数が足りず廃れた 7／担い手がおらず見届けを待った（延べTick×実体）139,682。概念の命名：定着を見届けた担い手が名を付けた（初めて）1
  - 15 概念の効き目：印を目にして守られた 733／海・山の民の溜め場の近くにいたが目にしていない（延べ）68
  - 16 概念の担い手：実体を目にした住人が引き継いだ 16
  - 17 概念の実体：近くにあったが目にしていない 178・知らない 257／知っている実体の近くで失敗して下げた 1,186
  - 18 概念の名：名で語る人から聞いて覚えた 伝聞 6・直接の経験あり 2／本人が名で呼ぶようになった 2／名で語られた評価を聞いて真似るかを考えた 7
  - 19 成功パターン：聞き手が自分の問題と照合して取り込んだ 183／聞き手がもう同じ系譜を持っていた 43
  - 20 師に学ぶ：知覚している人に行いを覚えている人がいなかった 99（会って学んだ は 0）
  - 21 腕の立つ治療者を探す：助けた行いを覚えている人がいなかった 303（頼ると決めた は 0）
  - reportDeed：その場で見届けた人が目撃として覚えた（延べ）5,457／その場にいたが見届けていない（延べ）75
  - 危ない升：ふだんの会話で伝わった（迷った所を聞いた件数）3,327
- 実走0件（未検証。構造確認は下の「3.」）：2 作り方を実際に作って覚えた（3経路とも）、3 作り方を尋ねて答えた、4 掘った跡で尽きたと知った・外れたと知った、6 仲介（応じた・応じなかった）、9 訳して書く時の重複、15 溜め場を目にして食べた・衣の材・集い、18 意見箱、19 利用者評価の3経路・鵜呑み、20 会って学んだ、21 頼ると決めた、learnTrade の全経路、残した経路の3欄

## 3. 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/infoLearnStructureCheck.ts（f596048 の src で実行）

結果：不成立 0（I0 のソース確認 23 項目と、I1〜I-trade の強制した状態 16 項目）。主な強制した状態：

- I1（1）：w2=0.2 の大人と、w2=0.9 の他の全員：衝動 0.016 溜まる（以前なら平均を下回り溜めない）
- I2（2）：職人（artisan）を8ティック会話の番に通す：作り方の記憶なし
- I3（3）：正確さ 0.55 で知る 5m の人と正確さ 1 で知る 15m の人：受け取った正確さ 0.506（近い人の声）
- I4（4）：世界に鉱脈がないまま 2km 離れて：行き先は噂の場所（捨てない）。着いて掘った跡を見て手放した
- I6（6）：両方の言葉がわかる、技0の4mの人と技1の15mの人：応じたのは4mの人
- I7（7）：住まいが同じで2km先にいて見ていない母：学び 0。その日に見た記憶を置くと 0.041
- I9（9）：山の民の砂絵：霧で90m先の同じ砂絵が見えなければ描く、晴れて20m先に見えれば描かない
- I10（10）：窓の終わりを過ぎた治療者の評価：患者が3km先では見立てない、5mで見えると見立てる
- I12（12）：飢えの失敗：10mの人は目撃、3kmの人は覚えない、世界の記録 0件
- I13（13）：世界の失敗の記録に20件を積んでも、担い手が見た失敗0件なら定着して名で呼ぶ／担い手が試しの間に5件見ていれば廃れる
- I15（15・17）：溜め場：30mの飢えた人は食べ、霧で230m先（半径250mの内）の飢えた人は食べない
- I18（18）：名で呼んでいない良い評価は語らない、名で呼べば語る、聞き手は名を覚える
- I21（21）：技能1の治療者（行いを覚えていない）と、助けた行いを目撃した人：頼ると決めたのは後者
- I-deed（reportDeed）：20mの人は覚え、霧の140m（deedSee 150m の内）の人は覚えない
- I-hazard（危ない升）：ふだんの会話（指話）で聞き手が話し手の迷った升を聞いた
- I-trade（learnTrade）：教わったこと（伸び 0.195）だけを確かめた。**弱さ**：二人の候補の腕を同じにしたため、どちらから教わったかを状態からは確かめていない。相手の選び方はソースの確認（I0）だけ
- **ソース確認だけの項目（弱さ）**：11（creditFor の ownerCuredTick）、16（succeed）、19（passVerdicts・sharePattern）、20（bestMaster）、6 の売り買いの仲介（会話の仲介と同じ関数）、Medicine.chooseHealer の並べ方、15 の当番の治療日（isGatherDay）・海・山の民の溜め場・集い・衣の材の溜め場（溜め場の食事 I15 だけを強制した）

### 既存の配線の構造確認を走らせ直した結果（f596048 の src）

- threatSpace・socialOrg・tertiaryReceiver・patrol・workBench・merchantExchange・venueOwnTime・ownDayDecay・landShare・stage1Economy・perceptionClosure・copresence・threatSide・attention の各 StructureCheck：不成立の表示 0
- socialRemainderStructureCheck：不成立 2（B1・B3。霧の中の脅威への反応の点）。**基準 f23a79b の worktree でも同じ2件が不成立**（今回の変更より前からのもの。範囲外として触っていない）
- scripts/*Verification.ts（information・language・learning・concept・medicine・skill・desire・speciesSociety・relation）は関数を export するだけで、tsx で直接走らせても何も実行されない（基準でも同じ）。実行していない

## 4. 人口・出生・伴侶・仕事など（シード1000 × 3,000 Tick。数字は合否にしない）

runOne.ts の結果（f596048 と基準 f23a79b）。

| 欄 | 基準 f23a79b | f596048 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 0／31／82 | 0／30／84 |
| 人間の最多 | 7（Family の humanPeakRun 7） | 3（humanPeakRun 5） |
| 文明紀の終わり（endings）／文明紀（cycle） | 2／2 | 2／2 |
| 出生（Family）／混血出生／人間同士の出生 | 22／20／2 | 9／9／0 |
| 懐胎（実行全体、うち混血）／最初の懐胎の Tick | 23（21）／337 | 10（10）／1107 |
| 伴侶の組（終了時）／記録した組 | 2／17 | 3／6 |
| 亡くなった人間／人間の死因 | 22／age 20・wound 1・other 1 | 9／age 8・wound 1 |
| 脅威の数（終了時）／出現・討たれた・退けた | 13／980・0・4 | 11／1,132・0・7 |
| 脅威による人間の死 | 1（ウツボ） | 1（ウツボ） |
| 巣を荒らした（denRaids） | 12 | 10 |
| 施設（種類別、終了時）／住まい | bellpost 20・clinic 2／2 | bellpost 17・clinic 3／0 |
| 終了時の職 | salt_scraper 28・minter 19・miner 9・artisan 3・forester 1・fisher_hunter 1 | salt_scraper 31・minter 9・miner 8・artisan 2・forester 1 |
| 技能の対価あり（職別） | minter 51・farmer 12・fisher_hunter 62・salt_scraper 18・carry 19 | minter 23・miner 1・farmer 21・fisher_hunter 8・carry 5・salt_scraper 2 |
| 一巡り（WorkReturns） | 1,462 | 1,268 |
| 交換（barter：食料が要って品と交換した／成らなかった） | 1／114 | 1／5 |
| 売れた（flow:…:sold の量） | herbs 0.12 | rawShiohaku 0.56・herbs 0.19 |
| 治療（treated／cured）／未治療 | 1,019／4／19,981 | 945／0／20,272 |
| 概念 試み／命名（runOne の欄） | 468／13 | 551／1 |
| 概念の実体（終了時：試し／定着／廃れ／担い手なし） | 42／3／0／17（前回 54af193 の自動レポートの表） | 109／1／0／74 |
| 通訳／仲介 会話・売買 | 0／0・0 | 0／0・0 |
| Tick 時間 busiest1000 中央値／95%／最大（ms、自動生成レポートの値） | 12.76／37.42／92.90 | 11.77／39.01／81.72 |

- 言語：通訳・仲介はどちらも0件。バイリンガル・実用水準に達した人の数は runOne の結果に出ておらず取れていない（未取得）
- 概念の実体の「試し」の数が増えたのは、担い手がいない試しの実体が見届けを待って残るため（上の 13 の置き換えの直接の結果。「担い手がおらず見届けを待った」延べ 139,682）

## 5. 未検証・未接続・未分離・失敗

- 実走0件の経路（上の「2.」の最後）は未検証。構造確認は実走と別で、強制した状態とソースの確認
- 未分離（推測で割り振らない）：出生 22→9・最初の懐胎 337→1107・人間の最多 7→3 の違いは、今回の変更全体の結果で、経路ごとには分離していない。手がかりとして、f596048 から1か所だけ戻した一時の worktree で runOne.ts（シード1000 × 3,000 Tick）を走らせた生の数（コミットしていない）：
  - 会話で危ない升が伝わる経路を外す：出生 9・最初の懐胎 1107・人間の最多 3（f596048 と同じ）
  - reportDeed の目撃を知覚に閉じず deedSee の内の全員にする：出生 13・最初の懐胎 1051・人間の最多 5・概念の命名 3
  - 記録の重複（9）を以前の判定に戻す（近くの同じ記録は見えなくても数える・潮珀結晶は世界に一つ）：出生 25・最初の懐胎 624・人間の最多 7・概念の命名 2
  - 概念の実体を目にしているかの判定（seesInstance）を半径×2 の内なら真にする：出生 12・最初の懐胎 1107・人間の最多 2・概念の命名 2
  - どの経路を通って出生の時期が動いたか（例：潮珀結晶を封じる回数が増え、封じた海の民の「記したい・残したい欲」が満たされる回数が変わる等）は確かめていない。1か所ずつ戻した結果を足し合わせても全体の差にはならない（組み合わせの効果は未分離）
- 概念の命名 13→1 は、上の1か所ずつ戻した4本でも 1〜3 で、13 の置き換え（担い手の見届け）の後の値として出ている（戻した worktree は 13 を戻していない）
- 未接続：記録の世界の総数の上限と間引き・砂絵の上限（9）、手間賃の自動支払い（6）、母語（8）、話し手の W（5）は上の表のとおり置き換えていない
- 失敗：なし（型チェックの基準からの3件は範囲外）
