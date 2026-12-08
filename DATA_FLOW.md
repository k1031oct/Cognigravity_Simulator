# DATA_FLOW.md — CogniGravity Simulator データフロー定義書（Source of Truth）

本書は **CogniGravity（二元坩堝・プロシージャル歴史生成シミュレーター & ロアWiki）** における実装の唯一の情報源（Source of Truth）である。すべてのコードは本書のツリー構造および型契約に準拠しなければならない。

---

## 1. アーキテクチャ全体像（MVVM + Repository パターン）

| レイヤー / クラス・モジュール | 種別 | 責務とデータの流れ |
| :--- | :--- | :--- |
| `DesktopHost (electron/)` | Native Shell | Electron メインプロセス（ウィンドウ生成・`CSV/` ディレクトリへのワンクリック直接CSV保存IPC）と Preload ブリッジ |
| └─ `main.cjs` | Main Process | BrowserWindow 管理（ダークテーマ `#090d16`）、`dist/index.html` 読み込み、`dialog:save-csv` IPC 処理（ダイアログなしでプロジェクト直下 `CSV/` へ直接書き出し） |
| └─ `preload.cjs` | Preload Bridge | `contextBridge` により `window.desktopApi.saveCsv(filename, content)` を安全に公開（Web起動時は未定義で自動フォールバック） |
| `HeadlessDebugRunner (scripts/debugRun.ts)` | CLI / Console `.exe` | 画面描画を介さず `SimulationEngine` を直接駆動（デフォルト 12,000 Tick ＝ 1,000 ゲーム日。40シード実測で世界ループ3周が 7,055〜10,220 Tick に収まる）し、`CSV/` へ全32列CSVと全イベント・時代推移デバッグログ（`*_debug.log`）を高速一括出力（`release/CogniGravity-Debug-12000T.exe`） |
| `AppEntry (src/main.ts)` | Bootstrapper | DI（依存性注入）による Repository → Engine → ViewModel → View の結線と初期化 |
| └─ `Repositories` | Data Access | 静的定義・履歴蓄積・ロア記事の取得および変換を担うデータ層 |
| 　 ├─ `WorldConfigRepository` | Repository | 環境定数・6施設定義・種族別名前プール・全6フェーズ（15分岐）定義を提供 |
| 　 ├─ `SimulationHistoryRepository` | Repository | 時系列メトリクス（最大50,000件）の保持・集計・32列CSV文字列へのシリアライズ（v3.5 で生態系・食料・産業別就業・人間間抗争・共同体の9列を追加。`Food_Sufficiency_Ratio` は倉庫で食べる人間がいない時は空欄、`Active_Community_Types` は「 / 」区切り。人口列と平均値は生きた個体だけを数え、塩像・深海結晶として残る遺物は含めない（`Human_Pop` は生きている偉人を含む）） |
| 　 └─ `LoreArticleRepository` | Repository | ロアWiki全7カテゴリ・33記事（`loreArticlesCoreAndCrucible` / `loreArticlesHistoryAndCulture` / `loreArticlesLegends` / `loreArticlesItemsAndEco` / `loreArticlesEcologyAndSociety`）の検索・タイトル/エイリアス解決・逆リンク（Backlinks）算出 |
| └─ `Models & Engine` | Domain Model | 認知重力 `W` と二元坩堝の自律生態系・歴史創発を演算するドメイン層（DOM非依存） |
| 　 ├─ `SeededRandom` | Utility/Model | `worldSeed` に基づく決定的疑似乱数生成器（Mulberry32）。同一シードから同一の歴史を完全再現 |
| 　 ├─ `SimulationWorldState` | State Model | 世界全体の可変シミュレーション状態（Tick・個体群・3領域生態系・都市倉庫・共同体・抗争火種・年代記） |
| 　 ├─ `EcosystemGrid` | Domain Model | 海・山・汽水×4パッチ（主要11種）のロジスティック成長・枯渇・隣接パッチ再定着を管理 |
| 　 ├─ `InformationPropagation` / `RecordedMedia` | Domain Service | 情報の伝播（統合プロンプト Step 3-2）。知識・噂・レシピ・地形変化を `InformationPacket` に統一し、会話（瞬間・揮発性、種族別の伝達様式と翻訳率、霧・水で減衰）と記録（砂絵・塩華アシ紙/木札・潮珀結晶/塩像/石碑、媒体ごとの寿命）で伝える。定義は `data/informationChannels.ts`、型は `models/InformationTypes.ts` |
| 　 ├─ `InformationTranslation` | Domain Service | 将来のプレイヤー（観測者）向け翻訳パイプラインの入口。伝達様式ごとの習熟度 `TranslationProfile` から、幾何学アイコン → ノイズ混じり断片 → 完全翻訳テキストへ変わる見え方を返す（シミュレーターでは表示に使わず、データ構造だけを用意） |
| 　 ├─ `WorldAgent` | Entity Model | 個体の座標・認知重力ベクトル `W`・18職業・寿命・資産・反逆度・ペアリング状態を保持（行動は `AgentBehavior` / `HumanBehavior` / `NativeImpulses` / `LifestyleFeedback`、相互作用は `AgentInteraction` に分離） |
| 　 └─ `SimulationEngine` | Domain Service | 1 Tick 単位の状態遷移パイプライン（`PhaseGate` / `JobAssignment` / `IndustrySupplyChainEngine` / `PopulationCarryingCapacity` / `ConflictAndCommunityEngine` / `CommunityPatterns` / `NamelessTravelers` / `LegendForger` / `WorldProcesses` / `WorldLifecycleProcesses` / `FateAndMortalityProcessor`）を統合実行 |
| └─ `ViewModels` | ViewModel | View からのユーザー操作を受け取り、Engine / Repository を駆動して不変 `UiState` を発行 |
| 　 ├─ `SimulatorViewModel` | ViewModel | 再生/停止・速度切替・+300T早送り・シード指定再生成・個体選択・境界刺激を制御 → `SimulatorUiState` 発行 |
| 　 ├─ `ChronicleViewModel` | ViewModel | 長編編纂年代記モーダル開閉・Markdown形式コピーテキスト生成を制御 → `ChronicleUiState` 発行 |
| 　 └─ `LoreWikiViewModel` | ViewModel | 記事遷移・履歴戻る/進む・キーワード/タグ検索・カテゴリ開閉を制御 → `LoreWikiUiState` 発行 |
| └─ `Views` | View (UI/Canvas) | `UiState` を購読して DOM / Canvas 2D を描画し、DOMイベントを ViewModel のコマンドへ委譲 |
| 　 ├─ `SimulatorView` | View | ヘッダー・メトリクス・個体インスペクタ・偉人スロット・イベントログのDOM更新（Canvas描画器を内包） |
| 　 ├─ `ChronicleModalView` | View | 長編年代記モーダルのレンダリングとクリップボード操作の仲介 |
| 　 └─ `LoreWikiView` | View | サイドバー階層ツリー・パンくず・Wikiリンク変換済み本文・逆リンク一覧のレンダリング |

---

## 2. ドメインモデル＆状態データ構造ツリー

| データモデル | 型 / 構造 | 説明・不変条件 |
| :--- | :--- | :--- |
| `SimulationWorldState` | Object | 1つの世界線（サイクル進行含む）の全状態を保持するルートモデル |
| └─ `worldSeed` | `number` | 世界線シード値（指定可能、初期値 1000〜9999）。`SeededRandom` の初期状態 |
| └─ `tick` / `cycleCount` | `number` | 経過ティック数および文明紀カウント（ハードリセットは行わず、原初静寂期を経て新たな混血児が自然誕生した瞬間に次代文明紀へ遷移） |
| └─ `isDormantEra` / `dormantStartTick` | `boolean` / `number` | 第IX期完結後の「原初静寂・休眠期」フラグと開始Tick（余韻減衰と世代交代を経て再交配が自然解禁される） |
| └─ `eraName` / `currentPhaseIdx` | `string` / `number` | 現在の時代名称および未到達フェーズインデックス（`0..6`） |
| └─ `phaseStartTick` / `eraTension` / `phasePeakHumans` | `number` | 前フェーズ到達Tick、その時代に積み上がった越境チャージの総量（時代の張力）、その時代の人間の最盛期人数。固定の解錠Tickは持たない（v3.6） |
| └─ `activeBranchIds` | `Set<BranchId>` | 現在の文明紀で発火済みの時代分岐ID集合 |
| └─ `chronicleEntries` / `archivedChronicles` | `ChronicleEntry[]` | 現文明紀の特異点記録（6スロット対応）および過去文明紀を含む全通史アーカイブ |
| └─ `legendStatuses` | `Record<string, LegendStatus>` | 各偉人の状態（`'active' \| 'remnant' \| 'completed'`）および `'phase4_done'` フラグ |
| └─ `agents` | `WorldAgent[]` | 生存中（および永続遺物残留中）の全個体リスト |
| 　 ├─ `id` / `species` / `formerHuman` | `number` / `Species` / `boolean` | 個体識別子、種族（`'highlander' \| 'abyssal' \| 'human'`）、再分化前の人間履歴 |
| 　 ├─ `x`, `y`, `vx`, `vy`, `homeX`, `homeY` | `number` (`0.04..0.96`) | 正規化2D空間座標（山 `y < 0.28` / タイダル `0.28..0.68` / 海 `y > 0.68`） |
| 　 ├─ `w` | `[number, number, number, number]` | 思考偏差ベクトル `(w1:過程, w2:言語, w3:社会/貨幣, w4:時間執着)` 各 `[-1, 1]` |
| 　 ├─ `generation` / `heritage` / `humanAutonomy` | `number` | 世代数、出自バイアス（山 `-1` ⇄ 海 `+1`）、人間独自性（`0.0..1.0`） |
| 　 ├─ `scaleCharge` / `chargeBase` / `effCharge` | `number` | 累計特異点チャージ（`0..100`）、現フェーズ開始時基準値、実効チャージ（`scaleCharge - chargeBase`） |
| 　 ├─ `age` / `maxAge` / `energy` | `number` | 年齢・寿命・生命エネルギー（`0..100`） |
| 　 ├─ `wealth` / `hasGloves` / `saltLevel` | `number` / `boolean` / `number` | 保有塩貨（体温溶解あり）、亜鉛手袋有無、半塩化進行度（`>=100` または `wealth > 135` で塩像化） |
| 　 ├─ `noise` / `etherealness` / `isMute` | `number` / `number` / `boolean` | 思考の濁り（海/人間）、希薄化度（山）、白霧による失語状態 |
| 　 ├─ `knownMemories` / `recordUrge` | `Partial<Record<InfoTopic, KnownMemory>>` / `number` | 話題（`threat` 脅威の目撃・`vein` 潮珀鉱脈の浮上・`recipe` 道具と手袋の作り方）ごとに最新1件の記憶（情報・正確さ0〜1・知ったTick・経路）と、w2 の高い人間が溜める「記録に残したい」衝動 |
| 　 ├─ `conformity` / `rebellion` / `isRebel` | `number` / `number` / `boolean` | 文化同調性、反逆思想蓄積値（`0..100`）、文化反抗者フラグ |
| 　 ├─ `partnerId` / `bondTimer` / `gestationTimer` | `number \| null` / `number` | 伴侶ID、近接滞在蓄積タイマー、懐胎進行タイマー |
| 　 └─ `isImmortal` / `dissolveTicks` / `dissolveLimit` | `boolean` / `number` | 不死フラグと非伝説不死個体の融解/風化カウンタ（上限 `rand(1000, 1700)`） |
| └─ `environmentNodes` | Collections | 空間上のオブジェクト群（`shiohakuNodes`, `reefNodes`, `sandArts`, `statues`, `ripples`, `inheritedRelics`） |
| └─ `infoRecords` / `infoStats` / `recipePacket` | `RecordedMedium[]` / `InformationStats` / `InformationPacket \| null` | 空間に刻まれた記録（種類・素材・位置・情報・正確さ・判読度・刻んだ者の伝達様式・文明紀。砂絵は `sandArts` の要素を `anchor` に持つ。最大80件で、あふれたら古びた出来事 → 読みにくい → 古い順に埋もれる）、情報伝播の累計、今の文明紀の作り方（`recipeCycle` の文明紀に職人が編み出す）。脅威と鉱脈は `Threat.infoPacket` / `ShiohakuNode.infoPacket` に目撃の情報を持ち、目撃者で共有する |
| └─ `namelessTravelers` / `pendingRelics` / `inheritedRelics` | `NamelessTraveler[]` / `InheritedRelic[]` | 世界の終わりに残った『名もなき旅人』の記録、次の世界へ渡す遺物、前の世界から渡ってきた遺物（1サイクルだけ作用） |
| └─ `ecosystem` / `warehouse` | `EcosystemState` / `CityWarehouse` | 3領域×4パッチの野生11種バイオマス、および食料12品目（生食料6：鮮魚・獣肉・高級卵・生海藻・野草・ヤギ乳／保存食6：塩漬け魚・干し肉・塩卵・海藻ペースト・塩漬け野草・ヤギのチーズ、`data/foodItems.ts`）・黒木材・薬草・原石珊瑚等の都市倉庫在庫 |
| └─ `foodSufficiency` / `foodSufficiencyFelt` / `foodRegime` | `number` / `number` / `FoodRegime` | 食料充足率 `R_food`（CSVに出力）、人々が実感する食料事情（`R_food` をゲーム内1日＝12tickでならした値。食料局面はこちらで判定）と食料局面（`'abundance' \| 'balance' \| 'austerity' \| 'famine'`） |
| └─ `communities` / `conflictFuse` / `conflictCounts` | `CommunityCluster[]` / `Record<ConflictType, number>` | 近接高近似クラスタから創発した共同体（10類型）、4大抗争の火種ゲージと累計発生数（現文明紀分は `cycleConflictsCount`） |
| └─ `economyAndCounters` | Metrics | `coreMemory`, `kirimizuStock`, `foodStock`, `goodsStock`, 各種累計イベントカウンタ |
| └─ `facilityActive` / `cultures` / `faiths` | Records | 6施設の稼働フラグ、創発した「失敗の文化」辞書、成立した「信仰」辞書 |

---

## 3. UI State データフロー構造ツリー

| State 名称 | 発行元 ViewModel | 購読先 View | 保持フィールド構造 |
| :--- | :--- | :--- | :--- |
| `SimulatorUiState` | `SimulatorViewModel` | `SimulatorView` | シミュレーター画面全体の描画スナップショット |
| └─ `activeTab` | — | `AppHeader` | `'simulator' \| 'lore'`（統合アプリの画面モード） |
| └─ `controls` | — | `SimulatorHeader` | `worldSeed`, `tick`, `cycleCount`, `running`, `speed`, `eraName`, `chronicleCount` |
| └─ `envClocks` | — | `EnvBar` | ゲーム時間の `day`, `gameHour`, `physicalTide`, `physicalMist` と、社会のリズムの `rhythmProgress`, `tideLevel`, `mistLevel`（ヘッダーの Day 表示はゲーム時間、白霧・潮位の表示は社会のリズム） |
| └─ `latestMetrics` | — | `MetricsPanel` | 人口内訳・塩貨総量・深海記憶・霧水/砂絵/霧散・濁り・ペア数/斥力・塩像/死者・平均 `w1..w4` |
| └─ `selectedAgent` | — | `InspectorPanel` | 選択中個体の詳細ステータス（未選択時は `null`） |
| └─ `legendSlots` | — | `LegendCardsGrid` | 全6フェーズ分の昇格済み偉人情報または未確定スロット状態 |
| └─ `logs` | — | `EventLogPanel` | 最新90件のイベントログ配列（`id`, `day`, `tick`, `message`, `colorClass`） |
| `ChronicleUiState` | `ChronicleViewModel` | `ChronicleModalView` | 長編編纂年代記モーダルの描画状態 |
| └─ `isOpen` | — | `ModalContainer` | モーダル表示フラグ |
| └─ `worldSeed` / `eraName` / `tick` | — | `ModalHeader` | 対象世界線のメタ情報 |
| └─ `entries` | — | `ModalBody` | `ChronicleEntry[]`（5部構成本文・市井情景・ユニーク遺物・量産品・確定結末・派生記録） |
| `LoreWikiUiState` | `LoreWikiViewModel` | `LoreWikiView` | インタラクティブ・ロアWikiの描画状態 |
| └─ `currentArticle` | — | `ArticleViewer` | 現在選択中の記事データ・パンくずカテゴリ情報 |
| └─ `categoryTree` | — | `WikiSidebar` | 検索クエリでフィルタ済みの7カテゴリ×記事一覧・展開状態・総収録数（33項目） |
| └─ `backlinks` / `siblings` | — | `RelatedSection` | 現記事を参照する逆リンク記事一覧と同カテゴリ関連項目一覧 |
| └─ `navigation` | — | `WikiToolbar` | `canGoBack`, `canGoForward`, `searchQuery` |

---

## 4. 1 Tick シミュレーション実行パイプライン（`SimulationEngine.step`）

**プレイ時間の目安（v3.7 人口バランス調整後、8シード×20,000Tick 実測の平均）**：1 tick = ゲーム内2時間 = ゲーム統合時の現実5分。シミュレータの1倍速は1tick 80ミリ秒。

| 出来事 | tick | ゲーム内 | ゲーム統合時の現実時間 | シミュレータ1倍速 |
|---|---|---|---|---|
| 漁・乳搾りの1周期 | 6 | 半日 | 30分 | 0.5秒 |
| 身ごもってから出産まで（戦乱期は2倍） | 6 | 半日 | 30分 | 0.5秒 |
| 課題の見直し・相場の更新 | 10 | 20時間 | 50分 | 0.8秒 |
| 生活日（食事・貯蓄の締め） | 40 | 約3.3日 | 約3.3時間 | 3.2秒 |
| 子どもが大人になる（寿命の20%） | 約70 | 約6日 | 約6時間 | 5.6秒 |
| 女性が子を持てる期間（寿命の20〜60%） | 約135 | 約11日 | 約11時間 | 11秒 |
| 人間の一生 | 280〜400 | 23〜33日 | 23〜33時間 | 22〜32秒 |
| 第II期 黎明（人間は10〜20人） | 約260 | 約22日 | 約22時間 | 21秒 |
| 第III期 発展（人口ピーク中央120前後） | 約410 | 約34日 | 約34時間 | 33秒 |
| 第IV期 宗教・錬金術の分岐（100前後で頭打ち） | 約290 | 約24日 | 約24時間 | 23秒 |
| 第V期 戦乱（平均90前後を戦死と出生で保つ） | 約340 | 約28日 | 約28時間 | 27秒 |
| 第VI期 衰退（出生0、平均70から減っていく） | 約220 | 約18日 | 約18時間 | 18秒 |
| 第VII期 最後の人々（30人前後から消滅） | 約130 | 約11日 | 約11時間 | 10秒 |
| 静寂期（人間0、海・山の民だけ） | 約1,000 | 約85日 | 約3.5日 | 82秒 |
| 1文明紀（第II〜VII期） | 約1,650 | 約140日 | 約5.7日 | 2.2分 |
| 世界1周（静寂期を含む） | 約2,700 | 約225日 | 約9.4日 | 3.6分 |

一人の人間は一生のうちに時代の移り変わりを0〜2回見る。発展期から戦乱期までの人口は食料が上限を決め、男性の配給を削って女性と子どもの出産を守る緊縮期が大半（第III期74%・第IV期88%・第V期98%）を占める。


**時間の二つのクロック（ゲーム統合仕様：現実1時間 = ゲーム内1日）**：1 tick はゲーム内 2 時間（`TICKS_PER_GAME_DAY = 12`）。寿命・時代・社会の変化は tick（歴史クロック）で進み、比率は変えていないため、人間の寿命 280〜400 tick は 23〜33 ゲーム日、時代は中央値 約23日、世界1周は約225日で、寿命を全うした人が一生で見る時代の移り変わりは 0回20%／1回66%／2回13%（6シード×20,000Tick 実測）。越境の衝動・帰還・日中の行き先は歴史クロック側の「社会のリズム」（潮律120tick・霧律240tick）で刻み、ゲーム時間の潮汐・白霧（`GameTimeClock.ts`）とは独立させる。経済の生活日（`FOOD_DAY_TICKS = 40`）も社会の単位で、約3.3ゲーム日にあたる。


| 実行順序 / ステップ | 入力データ | 状態更新・出力副作用 |
| :--- | :--- | :--- |
| **Step 1: 環境クロック算出 (`computeEnvClocks`)** | `tick`, `mistBoost` | 社会のリズムとして 120tick周期（`SOCIAL_TIDE_TICKS`）の `tideLevel`、240tick周期（`SOCIAL_RHYTHM_TICKS`）の `mistLevel` と `rhythmProgress` を算出し、`mistBoost` を減衰。あわせて `GameTimeClock.computeGameTimeClock` でゲーム時間の日付・時刻・潮汐（12.42時間周期）・白霧（明け方5時に最も濃い）を算出する（行動判定には使わず、表示とゲーム側の境界条件用） |
| **Step 1b: 前線疲弊判定 (`updateWarExhaustion`)** | `currentPhaseIdx`, `activeBranchIds`, 非伝説の人間数 | 戦乱期（第IV期到達〜第V期偉人誕生前、および第V期で『不死兵総力戦ルート』が選択され第VI期へ到達するまでの間。聖女停戦時は終了）に人間が `8` 人未満になると `warExhausted = true`（戦闘被害・繁殖抑制を停止）。`24` 人まで回復すると戦火再燃。第V期・第VI期ゲートとの相互停止を防ぐ |
| **Step 2: 全個体の自律行動・相互作用 (`agent.step`)** | `env`, `agents`, `state` | 全エージェントの代謝・移動・CogniGravity相互作用を実行 |
| └─ 2a. 遺物残留磁場 (`legendState === 'remnant'`) | 周囲 `r < 0.09` の他個体 | 周囲個体の `W` を遺物の `W` へ微弱牽引（ネレイス結晶は人間の `noise` も増加） |
| └─ 2b. 代謝・塩貨溶解・文化反抗判定 | `age`, `energy`, `wealth`, `noise` | 塩貨の体温溶解（手袋で軽減）、高濁り/残留から `rebellion >= 65` で `triggerRebellion()` |
| └─ 2c. 時代環境効果（戦乱期 / 衰退期） | `currentPhaseIdx`, `activeBranchIds` | 戦乱期（第IV期〜第V期不死兵総力戦期）の消耗（前線＝潮間帯にいる者は前線の混み具合に比例して毎tick体力と濁りを削られ、徘徊する不死の結晶兵も近傍の生身個体を消耗させる。前線疲弊中は無効）。飢えの消耗は **生存力** `survivalPower = clamp(1 + 0.6·w1 + 0.4·w4 − 0.2·w2, 0.45, 1.9)` で、紛争の消耗（前線・異種近接・不死兵・採掘抗争・塩一揆・決闘）は **闘う力** `combatPower = survivalPower × (1 + 0.3·vigor)` で割って受ける（`vigor` は豊穣期に男性が多く食べて蓄える滋養 0〜1）。前線に立つ人間は生と死の境を渡った分だけ越境チャージ `0.03 × 前線の混み具合 × 生存力`/tick を得る（修羅場を生き延びた者から戦乱期の主人公が現れる）、第VI期大潮律での `w4` 低下（`-0.004/tick`）・老王の時代の `w2` 上昇。大潮律では `w4 < 0.1`、老王では `w2 > 0.55` になった者から絆が切れる（破局） |
| └─ 2d. 三種族別ターゲット決定 (`AgentBehavior` / `NativeImpulses`) | `species`, `tideLevel`, `mistLevel` | 山（濃霧 `>0.65` でタイダル深部侵入・霧散葬）、海（沈殿葬・潮珀排出）、人間（施設利用・採掘・救助）。**海・山の民の越境は乱数ではない**：家にいる者は潮の変わり目ごとに `0.48 + 0.35×好奇心` の越境の衝動を溜め、1 に達すると越境に出る。潮が変わった時、故郷までの距離 ÷ (体力/100) が `0.5` を超える者は帰り損ねて残留する。山の民は霧の濃さに比例して霧水を恵み、体力が満ちると砂絵を描き（体力 −25）、覚えていることを描き込む。砂絵は霧律に応じて毎tick `0.4 + 0.8×霧` 崩れ、濃霧（`> 0.65`）では さらに −35 で約3tick（6時間）で消える。海の民は濁りが `50` に達すると越境先の浅瀬に潮珀を吐き出し、覚えている作り方・鉱脈を潮珀結晶に封じる（Step 2i4）。市場の採掘者は、場所を聞いている鉱脈があればそこへ、なければ id で割り振られた鉱脈へ向かう。環境側でも、満潮の浅瀬には深海結晶の記憶（`coreMemory`）を結晶片として消費しながら潮珀鉱脈が浮かび（過剰な `coreMemory` も海流へ緩やかに自然還流する）、白霧は濃さに比例して霧水に結露する。掘られない鉱脈は満潮のたびに潮に溶けて痩せ（価値 −0.08/満潮tick）、貯えた霧水は霧の晴れた乾いた時間に蒸発する（`0.4%×(1−霧)`/tick）ため、在庫は需給と天候で上下する |
| └─ 2e. 対人斥力・W伝播・反逆蓄積・ボンディング | 近傍個体ペア (`calcAffinity`) | 斥力 `1 - 0.65*w4`、W伝播、低近似(`aff < 0.25`)×`w4` による反逆蓄積、滞在蓄積によるペア成立 |
| └─ 2f. 境界越境・環境被災判定 | ゾーン変化・深海満潮・高地濃霧 | 越境チャージ加算（人間は仕事場＝浜・畑・見回り・酒場で毎tick `基礎量×好奇心/0.725×(1 + effCharge/25)` を受ける。すでに越境を重ねた者ほど強く引き寄せる**認知重力**で特異点が生まれる。工房の量産は作業の進み `0.05/tick` が 1 に達するごと、亜鉛手袋は親から受け継ぐ）、人間の半塩化蓄積（`y > 0.70`）、白霧による失語化（`y < 0.26` → `w2 = -0.85`） |
| **Step 2g: 前文明紀の遺物の思考磁場 (`applyInheritedRelicFields`)** | `inheritedRelics` | 遺物の半径 `0.1` 内の非偉人個体の `W` を、遺物を残した旅人の `W` へ `0.002/tick` で引き寄せる |
| **Step 2g2: 18職業への就業・転職 (`reviewJobs`, `JobAssignment.ts`)** | 人間（非偉人・非不死）の `job` / `role` | 20tick ごと（無職・新生児は即時）に `JobScore = S(W, 職業の理想W)² × 就業条件 × 需要倍率` を全18職業で比べ、今の職業より15%以上高ければ転職。需要倍率は「望ましい就業人数 ÷ 今の就業人数」で、望ましい人数は食料充足率（低いほど一次産業の枠が広がる）・倉庫在庫・反逆者数・施設の有無から決まる。緊縮期・飢饉期は商人・番頭・語り部の枠が0。就業条件：番頭は富≥90かつw3>0.65、語り部は半塩化（塩化度≥25）かw4>0.55、傭兵はw1>0.45かつ生命力>60。職業の行動区分（market/workshop/tavern/clinic/bell/field/patrol）が日中の行き先を決める |
| **Step 2h: 生態系と18職業のサプライチェーン (`processEcologyAndSupply`, `IndustrySupplyChainEngine.ts`)** | `ecosystem`, `warehouse`（食料は毎tick、その他は10tick = 1 MacroTick ごと） | 海・山・汽水の各4パッチで主要11種がロジスティック成長（`ΔB = r·B·(1−B/K)·EnvMod`）。`B < 0.15K` は枯渇、隣接パッチが `B > 0.5K` なら再定着。倉庫の食料は品目ごとの速さで毎tick腐敗（生食料 15〜50%/生活日、平均約35%。保存食 1〜3%/生活日。大潮律の管理倉庫では保存食の傷みが半分）。**食料の納品**：漁師・猟師（潮1回＝6tick）、牧畜師（朝夕の乳搾り＝6tick）、農耕師・養殖師（1日の収穫＝12tick）、商人（交易の往復＝24tick）が、本人の体力で進む仕事の周期（`0.55 + 0.6×体力/100`）が一巡するたびに分け前を品目別に納める。周期の始まりは人ごとにずれる。**年齢による労働力**：生産・加工・サービスの量は、就業人数を働ける力 `workCapacity`（寿命の8%まで0、20%まで見習いとして0.3→1、70%まで1、以降は老いて1→0.4）で重み付けした労働力から決まる（人口に占める子ども・老人が多いほど生産人口が減る）。**一次**：漁師・猟師が野生から採取（一人前1人1生活日3.55。漁場の広さは一人前10人分で、それを超えて漁師が増えると互いに邪魔になり1人あたり `1/(1+漁師数/10)` に下がる。獲れた種で鮮魚・獣肉・卵・野草・乳・海藻に分かれる）、養殖師（生海藻）・農耕師（野草）・牧畜師（ヤギ乳）は土地の上限（16/20/8、開発度で0.3〜1倍）に向かって逓減する計画生産（一人前1人あたり最大3.25）（野生を減らさない）、伐採管理士が黒木・アシ・シダ、採掘師が潮珀鉱脈を掘る。**二次**：塩蔵加工（一人前1人6.4＋各家庭0.19、毎tick少しずつ。傷みやすい品目から対応する保存食へ）、塩貨鋳造（原石1→塩貨3、鋳造された塩貨は順次市民経済へ給与・売上として還流）、道具・武具、霧水と冷却薬（塩化度を下げる）。**三次**：商人の交易（富。食料は鮮魚と獣肉を半分ずつ納品）、番頭の利子（富裕層のみ）、酒場の食事、語り部の濁り解消、傭兵の反逆鎮圧 |
| **Step 2i: 食事と食料充足率 (`processFoodConsumptionAndRegime`, `PopulationCarryingCapacity.ts`)** | 人間（非偉人・非不死）, `warehouse` | 1生活日（40tick）の消費量を一人ひとりの状態から積み上げ（標準1ユニット。一次産業・傭兵以外の職は×0.9、寿命の15%までの子は×0.7、80%以降の老人は×0.85、身重は×1.1、大潮律の配給下は×0.85）。`R_food = (生食料 + 保存食×1.5 + 1生活日の納品見込み) / max(1, 1生活日の消費量)` はこの標準の消費量に対して測る（納品見込み `foodInflowDaily` は毎tickの納品量×40を1生活日でならした値。生食料は1日に15〜50%傷むため、作る量と食べる量が釣り合っていても在庫日数は0.8日に届かず、在庫だけで測ると常に緊縮期と判定されていた）。人々の実感 `foodSufficiencyFelt` は `R_food` を12tickでならした値で、これから 豊穣（`≥1.5`）/ 均衡 / 緊縮（`<0.8`）/ 飢饉（`<0.4`）を判定してログ出力（納品1回ごとの上下で局面が揺れない）。**男女の傾斜配給**：女性と子ども（寿命の20%まで）を優先し、男性の配給率 `menRationFactor` は豊穣期 `1.2`・均衡期 `1`・緊縮/飢饉期は女性と子どもの充足率 `maternalFoodSufficiency = felt × 標準消費 / (優先側の消費 + 男性配給率 × 男性の消費)` が `0.8`（懐胎が進む水準）に届くまで削る（下限 `0.4`）。毎tick 傾斜後の消費の1/40を傷みやすい品目から食べる。飢えのダメージ `1.2 ×（0.6 + 0.8×年齢/寿命）× 重さ`：女性と子どもは `maternalFoodSufficiency` が飢饉水準（`<0.4`）のとき重さ1、男性は全体が飢饉期なら `2 − 配給率`（1〜1.6）、緊縮期でも配給率0.6未満なら最大0.4。男性の滋養 `vigor` は配給率が1を超える間 `+1/120`/tick、それ以外は `−(1+4×(1−配給率))/240`/tick。食料難の暮らしの重さとして、緊縮期は毎tick 濁り +0.15、飢饉期は濁り +0.6。**食料の売買（`FoodMarket.ts`）**：市場値 `foodPrice`（基準0.5塩貨/ユニット）は **需給で動く（`MarketPrices.ts`）**：10tickごとに、その間に食べた量÷納められた量の対数と、在庫日数の目標1.5日との差を半々に合わせた偏り（−1〜1）で `×exp(0.12×偏り)`。物品（手袋・道具・武具・霧水）の値段は、その間に買いたいと課題を持った人数と市場の在庫の差 `(買いたい人数 − 在庫)/(買いたい人数 + 在庫 + 1)` で `×exp(0.05×偏り)`。どちらも基準値の0.25〜5倍。値段の比の平方根（0.5〜2倍）が作り手の職業枠に掛かり（食料→漁師・農耕・養殖・牧畜、道具と手袋→道具職人、武具→武具師、霧水→調合師）、手袋・武具の製作量と工房の出来高の手間賃も値段の比（0.25〜1/1.5倍）で増減する。子ども（寿命の20%まで）は共同体持ち、大潮律の時代は計画配給で買わない。漁師・猟師・養殖・農耕・牧畜は取り分の半分を自給し残りを買う（獲ったものは市場に売る）。それ以外の大人は毎tick 自分の取り分を買い、代金は市場の金庫 `foodMarketCoin` へ入る。払えない分は半分を施しで食べ、残りの割合だけ飢えのダメージ（重さ `(1−払えた割合)×0.5`）。食料を納めた働き手（漁師・養殖・農耕・牧畜・商人）は納めた量 × 市場値を、塩蔵・発酵加工師は加工量 × 市場値 × 0.3 を金庫にある分まで受け取る（塩貨は無から生まれも消えもしない）。**貯蓄と w4**：1生活日ごとに `貯蓄率 = (稼ぎ − 支出) / (稼ぎ + 支出)`（溶解・仕送り・略奪による目減りは数えない。合計0.2未満の日は測らない）を求め、`w4 += 0.02 × 貯蓄率` |
| **Step 2j: 人間間抗争と共同体 (`processConflictsAndCommunities`, `ConflictAndCommunityEngine.ts` / `CommunityPatterns.ts`)** | 人間（非偉人・非不死）, `conflictFuse`, `conflictCounts`, `communities` | **抗争**（20tick ごと。原因の強さに比例して溜まる「火種」`conflictFuse` が 1 に達し、相手・場所・潮がそろった時に起きて 0 に戻る）：①採掘権小競り合い（干潮、市場系の職で `w3 > 0.3` か鉱脈の噂を聞いて押しかけた（Step 2i4）2人。敗者は塩化度 +20）②拝海派 vs 仰山派（`w2 > +0.55` か海寄りの血 と `w2 < −0.55` か山寄りの血 が近くで出会い、`S < 0.30` か血筋が逆向き。螺旋抗争および不死兵総力戦の時代はわずかな偏りでも二派衝突。道具・量産品が壊れ、傭兵がいれば鎮圧）③塩一揆（富 < 8・濁り ≥ 33［食糧難時は ≥ 25］・`w1 > 0.22` の困窮層が4人以上かつ平均の1.8倍以上を持つ富裕層または銀行在庫が存在。成功で塩貨を再分配、失敗で首謀者が強制塩化刑）④潮だまりの決闘（干潮、恨みを抱えた者か `w4 > 0.65` の2人）。大潮律の時代は抗争が起きず、聖女の講和の時代は火種の溜まり方が3割に鈍る。**共同体**（100tick ごと）：**空間距離 `r ≤ 0.24` かつ近似率 `S ≥ 0.65`** の4人以上（1共同体最大14人の地区・ギルド単位）を貪欲法で複数クラスタ切り出し、各クラスタの職能・場所・富・濁り・血筋・平均 W および直近の時代分岐から10類型に判定（都市内に複数種類の共同体が並立しうる） |
| **Step 2k: 生活スタイルのフィードバック (`applyLifestyleDay`, `LifestyleFeedback.ts`)** | 人間の `w`, `noise` | 市場採掘・商業（`Δw3 +0.03, Δw2 +0.02, Δw4 −0.015`）、酒場で和音と食事（`Δw4 +0.03`、濁り −18、`W ← 0.94W`）、山麓の霧浴（`Δw1 +0.04, Δw2 −0.05, Δw3 −0.05`、濁り 0）、抗争（`Δw1 +0.06, Δw4 +0.05`、濁り +15）。同じ活動の効果は1生活日（40tick）に1回だけ |
| **Step 2i2: ミッションの創発と物品の購入 (`processMissions`, `MissionSystem.ts`)** | 大人の人間（非偉人・非不死）, `warehouse`, `goodsStock`, `kirimizuStock` | 10tick ごと（id でずらす）に各人が ①知覚 ②課題選択（食費の蓄え3日分・手袋・道具・武具・塩化の治療・濁りを晴らす。差し迫り具合は手持ちの塩貨・食料局面・戦乱・恨み・W で決まり、最大のものを引き受け、1.5倍以上差し迫った課題が現れたら乗り換える）③手段（`w4 > 0.5` かつ `w4 > w3` で作り方を知っている（Step 2i4、正確さ0.5以上）なら道具・手袋を80tickかけて自作し資材1を使う。自作に成功すると作り方を正確さ1で覚える。他は目標額まで酒場の一皿・霧水を控えて貯め、市場で買う）④60tick 解決できなければ骨笛で助けを求め（Step 2i4 の会話。晴れた空気で0.2、霧と水で縮む）、聞き取れた人間のうち近似率0.65以上で余裕のある者が不足分の塩貨を分ける。応える者がいなければ破綻し濁り+10、反抗思想 `+5×(1−同調性)`。最近の破綻率（移動平均、重み0.3）に応じて10tickごとに反抗思想 `+4×破綻率×(1−同調性)`。物品の基準値：手袋4・道具2・武具3・霧水2（需給で動く）、診療代3（固定）。代金は作り手（工房の職・道具職人・武具師・調合師）へ渡り、作り手がいなければ鋳造庫へ。道具は仕事の進み×1.15、武具は闘う力×1.2、1日に約3%・2%で壊れる（道具は扱いの粗さ `clamp(1.4 − 0.5·w1 − 0.5·w4, 0.4, 1.8)` 倍）。手袋・道具・武具の購入は投資として貯蓄の釣り合いの支出に数えない。買おうとしている人の割合が道具職人・武具師の需要に加わる。大潮律の時代は課題が生まれない |
| **Step 2i3: 自然の脅威 (`processThreats`, `ThreatSystem.ts`)** | `threats`, 人間（非偉人・非不死）, `warehouse`, 潮律 | 動機は W ではなく単純な仕組み。10tickごとに種ごとの動機×基準確率で群れが現れる（同時に最大30体）。**塩食いウツボ**（単独、HP30、傷4/tick）：餌の鏡ウロコイワシの減少（`1.3−充足`）×0.6＋浅瀬（y>0.6）にいる人の割合、満ち潮（潮律>0.55）。**記憶クラゲ**（4〜8体、HP5、傷0.6/tick、刺された者は濁り+0.8・w4−0.004）：満ち潮（>0.6）で漂着、潮が引くと沖へ。**二息ガニ**（6〜12体、HP7、傷0.4/tick）：1人あたりの倉庫食料の匂い×引き潮（<0.4）で上陸し、倉庫の食料をかすめ取る。近くの人間（感知距離内）を狙い、群れは先頭に寄り添う。満たされるか240tick居座ると帰る。傭兵・武具を持つ大人は半径0.3の脅威へ向かって戦い（`0.6×闘う力×傭兵1.5×武具1.5`/tick）、他の者は半径0.08（近くの脅威の噂を聞いていれば0.14、Step 2i4）で逃げ、捕まった大人は素手で抗う。仕留めた脅威は肉として倉庫へ（ウツボ3・カニ0.5）。脅威の傷は紛争の消耗として闘う力で割って受け、傷から20tick以内に倒れた人間を脅威の死者として数える |
| **Step 2i4: 情報の伝播と記録 (`processInformation`, `InformationPropagation.ts` / `RecordedMedia.ts`)** | 全個体（偉人・不死・遺物を除く）, `threats`, `shiohakuNodes`, `infoRecords`, 霧律・潮律 | **知覚**：脅威の 0.1 以内にいる者は目撃を正確さ1で覚える（同じ脅威は情報を共有し、6tick経つか 0.05 動くと新しい目撃）。4tickに1回（id でずらす）、鉱脈の 0.06 以内にいる者は鉱脈を覚え、道具職人・武具師・工房の職は作り方を仕事として覚える。**会話**：同じく4tickに1回、いちばん伝えたい記憶（新しい脅威1.5・古い脅威0.7・鉱脈1・作り方0.6 × 正確さ）を自分の伝達様式で発する。様式は人間＝タイダル音声（0.12、霧で −50%、水中×0.3）、山の民＝指折り手話（0.10、霧で −85%、水中×0.2）、海の民＝潮珀低周波共鳴（0.08、霧の影響なし、水中×2.5）、骨笛ピクトグラム（0.20、霧で −20%、水中×0.3、脅威と助けを求める声だけ。白霧で失語した人間はこれだけを使う）。届く距離は `基準 × (1 − 霧の減衰×mistLevel) × (1 − 風の減衰×windLevel) × 水中の倍率 × (0.7 + 0.3·max(0, w2))`（骨笛は w2 によらない。風の減衰は音声0.4・手話0.1・共鳴0・骨笛0.3）。**風の受け口**：風の仕組みはまだ無く `EnvClocks.windLevel` は常に 0。値が入ると、届く距離・砂絵（強風 `> 0.6` で濃霧と同じく −35/tick）・アシ紙/木札（`+0.01×風`/tick）に効く。水中＝`y > 0.84`、または `y > 0.68` かつ潮律 `> 0.6`。聞き手の正確さ＝`話し手の正確さ × 0.92 × 翻訳率 × (1 − 濁り/250)`、`0.3` 未満は意味が取れず捨てる。翻訳率は自種族の様式1、音声は海・山の民に0.35、手話は人間に `0.4 + 0.4·max(0, −heritage)`・海の民に0.1、共鳴は人間に `0.4 + 0.4·max(0, heritage)`・山の民に0.1、骨笛は人間0.9・海山0.5。w2 が −0.3 以下の者は話さない。情報の古び方は聞いた時ではなく起きた時から数える（脅威24tick、鉱脈240tick、作り方は古びない）ので、噂が回り続けて新しくなることはない。**記録を刻む**：w2 が 0.12 を超え人間の平均以上の大人は、話すたびに `w2 × 正確さ × 重み（作り方1・鉱脈0.8・脅威0.6）× 0.08` の衝動を溜め、1 で近く（0.1）に同じ情報の読める記録がなければ刻む（作り方・鉱脈は w4 > 0.3 かつ w4 > w3 で資材があれば資材1で石碑、それ以外は内陸 `y ≤ 0.5` は木札・浜は塩華アシ紙）。山の民は砂絵を描くとき、海の民は潮珀を吐き出すとき（作り方・鉱脈だけ。ひとつの情報につき世界にひとつ）、人間が塩像になるとき（作り方・鉱脈）に、覚えていることを刻む。**消失**：砂絵は `sandArts` の life（濃霧・強風で −35/tick）で判読度 = life/100、アシ紙・木札は毎tick `0.0015 + 0.003×霧 + 0.01×風 + 海の領域0.004 + 水没0.12` 減り、潮珀結晶・塩像・石碑は劣化しない。判読度 0.25 未満で失われる。**読む**：4tickに1回、記録の 0.04 以内にいる者は `刻まれた正確さ × 判読度 × 翻訳率`（潮珀結晶・塩像・石碑は記憶残響の字幕で翻訳率 +0.3）で知る。古びた出来事の記録は読めても使えない。前の文明紀の記録を読んだら記憶残響として数えてログに残す。**行動への効き方**：脅威の噂を聞いた者（正確さ0.5以上、記憶の場所が0.2以内）は 0.14 から逃げ始め、鉱脈の場所を知る市場の者はその鉱脈へ向かい、作り方を知る者だけが道具・手袋を自作でき、助けを求める声は骨笛で発する（Step 2i2）。乱数は使わない |
| **Step 3: 繁殖・資産分与・非遺伝 `w4` 初期化 (`processReproduction`)** | ペア個体群, `foodRegime`, `warehouse`, `isDormantEra` | 懐胎完了で人間（混血/次世代）誕生。**無からの塩貨発行は行わない**：山×海の混血児は初期塩貨 `0`（両親が境界の自然から摘んだ生の糧 `rawFood +2.0` を添える）、人間同士の子は両親の保有塩貨から各 `15%` を生前分与されて誕生する。懐胎は女性が担い、子を持てる年齢（寿命の20%から、女性60%・男性80%まで）の異性ペアだけが結ばれ身ごもる（出生時の性別は女性52.5%）。人間同士の懐胎とボンディングは傾斜配給後の `maternalFoodRegime` で決まり、豊穣 `1.3` 倍・均衡 `1` 倍で進み、緊縮・飢饉では停止。身ごもった後は伴侶が働きに出て離れていても胎は育つ（身ごもる瞬間だけ伴侶がそばにいる必要がある）。出産時に育児の糧 `BIRTH_FOOD_COST = 2` を倉庫からある分だけ取る（食事の直後で倉庫が空でも出産は待たせない。懐胎は均衡期以上でしか進まないため糧の流れはある）。人間同士のボンディングは双方の `w4 > 0` が条件（刹那・無関心の `w4 ≤ 0` では誰とも結ばれない）。**`w1..w3` は両親継承、`w4` は周囲 `r <= 0.18` の思想環境平均で初期化** |
| **Step 4: 特異点（偉人）創発判定 (`checkProceduralEmergence` / `PhaseGate.ts`)** | `eraTension`, `phasePeakHumans`, `effCharge` | **時代のゲートは状態で開く（固定の解錠Tickなし、v3.6）**：興隆期（第II〜V期）は時代の張力（その時代の越境チャージの総量 ÷ 生きている個体数）が `35` に達した時、衰退期（最新の分岐が大潮律・老王）は人間がその時代の最盛期の `3割`（最低4人）まで減った時、再分化期（殻の民・風の民）は人が絶え、死ねる元人間が最後の1人まで減った時。**主人公選出ファースト方式**：適格者の `effCharge` 上位群から `effCharge` 重み付きで主人公を選出し、その主人公の種族・偏差 `W` に合致する分岐を発火（第5節）。救済規則：主条件の候補がゼロの時のみ `fallbackEligibleCheck` で選出／第VI期後に人間が `0` になった場合は第VII期を自然通過し第VIII期へ接続 |
| **Step 5: 再分化進行 (`processRedifferentiation`)** | `rediffActive`, 各人の `rediffPull` | 第VII期以降、人間は一人ひとり海・山へ還る引力（毎tick `0.004 + 0.02×|heritage|`）を溜め、1 に達した者から所有していた塩貨と手袋を手放し（`wealth = 0`）、`heritage` に応じて殻の民（海）/ 風の民（山）へ変わる。不死の結晶兵は結晶兵の役割を保ったまま移る。最後の証人を残す |
| **Step 6: 反逆者襲撃と鎮静 (`processRebellionAndAttacks`)** | `isRebel`, `rebellion >= 40` | 同族襲撃で被害者にダメージ、加害者と周囲 `r < 0.09` の目撃者の反逆思想が低下 |
| **Step 7: 場所からの環境収容力呼吸 (`processPlaceGeneration`)** | `tick`, 種族別人口 | 海・山の民が環境収容力（各約30体前後）を軸に自然発生と寿命死を繰り返し、連続的な定常波を形成 |
| **Step 8: 不死個体・残留遺物・遺跡・倉庫の風化還流 (`processWorldDecayAndHealing`)** | 非伝説 `isImmortal`, `remnant`, `statues`, `warehouse`, 潮・霧 | 残留遺物は霧・潮の曝露で `1400`、非伝説不死個体は `1000` で自然へ還る。人間不在の黄昏・静寂期には塩像礎石・過剰な深海記憶・廃墟施設に加えて**無人の都市倉庫在庫（保存食・鋳造塩貨・道具・武具等）も風化**し、次代文明紀へ前文明の人工在庫を持ち越さない |
| **Step 9: 原初静寂からの新文明自然創発 (`processBiorhythmTransition`)** | `isDormantEra`, 新規混血誕生 | **ワイプ・リセットなし**：第IX期完結後も山・海の民はそのまま生き続ける。静寂期は、静寂の始まりに生きていた世代の半分が世を去り（世代交代による記憶の風化）、潮が引き潮の底（潮位 `≤ 0.15`）に達した時に明けて越境が再開し、`pendingRelics` を `inheritedRelics` として世界に据える（`carryRelicsIntoNewWorld`、w3 の塩貨壺は塩珀ノードも生む）。再び自然な異種交配で最初の人間が生まれた瞬間、第 `cycleCount + 1` 文明紀が始動する |
| **Step 10: 施設・文化・信仰創発 & 派生人物追記** | 各種累計イベント・偉人完結状態 | 条件到達で6施設・失敗文化・信仰を創発ログ出力。退場/遺物化済み偉人の章末に市井の継承者を追記 |
| **Step 11: 寿命・結末処理と履歴記録 (`recordHistory`)** | 全個体の寿命/塩化/炉心到達 | 偉人の運命確定（炉心溶解・塩像化・深海結晶化・風化・世界の完結。最後の観測者は寿命ではなく、稼働する施設と塩像がすべて自然へ還った時に目を閉じる）、モブの死と海山再出現（死んだ海・山の民は、人口が `30` を下回る分だけ霧・深海結晶から生まれ直す力を溜め、満ちていれば1体が生まれ直す）、履歴保存。世界の完結（`final_shore`）時は `concludeWithNamelessTravelers` が、その瞬間に残る偉人全員と人の系譜（人間・元人間・不死）を『名もなき旅人』として確定し、W の最大成分が `0.75` 以上かつ2番目より `0.3` 以上突出した旅人（最大4人）から遺物を選ぶ |

---

## 5. 全6フェーズ（第III期〜第IX期）創発ゲート・分岐ツリー

**分岐の決定方式（v3.5〜 主人公選出ファースト）**：解錠後、まず適格ゲート条件を満たす個体の `effCharge` 上位群（最大値の72%以上かつ差18以内、最大10名）から `effCharge` 比例の `SeededRandom` 抽選で主人公を1名選ぶ。次に、各フェーズ末尾の分岐を既定ルートとし、末尾以外で主人公が `match` を満たす分岐があればそれらの中から `weight`（省略時 `1`、現在は全分岐 `1`）比例で抽選する（1つだけなら乱数を消費しない）。どれにも合致しなければ末尾の既定ルートとなる。選ばれた分岐に正史種族があり主人公が別種族なら、上位群内で同じ分岐条件を満たす正史種族がいればその個体を昇格させる。実装は `src/engine/PhaseGate.ts`。

| フェーズ（時代ゲート） | 適格ゲート条件 (`eligibleCheck` / `fallbackEligibleCheck`) | ブランチ評価順と分岐条件 (`match`、コード上 `w[0..3]` = `w1..w4`) | 正史束縛名（種族優先） | 結末タイプ (`fateType`) |
| :--- | :--- | :--- | :--- | :--- |
| **Phase I (第III期)**<br>`eraTension/living >= 35` | `human` かつ (`autonomy >= 0.65` または `effCharge >= 36`) | 1. `lang_translator`: `w2 >= 0.06` かつ `w2 >= w3` | ユナ (`human`) | `fade_mountain` |
| 　 └─ | | 2. `silent_merchant`: `w3 >= 0.05` かつ `w3 > w2` | バルガス (`human`) | `salt_statue_remnant` |
| 　 └─ | | 3. `nomad_bridge`: 既定ルート (`true`) | — | `wind_dispersal` |
| **Phase II (第IV期)**<br>`eraTension/living >= 35` | (`human` なら `effCharge >= 22`、他は `>= 58`) かつ (`abyssal` / `isRebel` / `isMute` / `saltLevel >= 6` / `\|w2\| >= 0.12` / `w3 >= 0.14` / `w4 > 0.42`) | 1. `salt_theocracy`: (`human` かつ (`saltLevel >= 4` / `w3 >= 0.38` / (`w2 > 0.05` かつ `w3 > 0.08`))) または (`abyssal` かつ `w3 >= 0.28`) | — | `salt_statue_remnant` |
| 　 └─ | | 2. `nameless_hermit`: (`human` かつ (`isMute` または `w2 <= -0.10`)) または (`highlander` かつ `isRebel`) | 無名のカイン (`human`) | `wind_dispersal` |
| 　 └─ | | 3. `spiral_admiral`: 既定ルート (`true`) | ネレイス (`abyssal`) | `abyss_crystal_remnant` |
| **Phase III (第V期)**<br>`eraTension/living >= 35` | (`human` なら `effCharge >= 26`、他は `>= 68`) かつ (`humanCount >= 8` または (`ticksInPhase > 900` かつ `humanCount >= 2`)) | 1. `silent_saint`: `isMute` または (`human` かつ `w2 < -0.03`) または (`cycleConflicts >= 3` かつ `w1 < 0.35`) | リュシア (`human`) | `peaceful_end` |
| 　 └─ | | 2. `tidal_alchemist`: (`human` かつ (`w3 >= 0.08` または `saltLevel >= 5`) かつ `w1 < 0.32`) または (`abyssal` かつ `w3 >= 0.2` かつ `w1 < 0.4`) | — | `abyss_crystal_remnant` |
| 　 └─ | | 3. `immortal_swordsman`: 既定ルート (`true`) | ガレン (`highlander`) | `core_melt` |
| **Phase IV (第VI期)**<br>`eraTension/living >= 35` | `human` かつ `effCharge >= 32` かつ (`humanCount >= 20` / `cycleHybridsBorn >= 45` / `ticksInPhase > 900`) | 1. `utopia_architect`: (`w4 <= 0.38` または `w3 >= 0.14`) かつ `wealth < 22` | ソロン (`human`) | `lonely_control` |
| 　 └─ | | 2. `bloodline_tyrant`: 既定ルート (`true`) | — | `salt_statue_remnant` |
| **Phase V (第VII期)**<br>衰退ゲート `humanCount <= max(4, peak*0.3)` | `human` かつ `maxHumanPop >= 12` かつ `humanCount <= max(4, floor(maxHumanPop * 0.45))` | 1. `shell_people`: `avgHumanHeritage * 0.6 + heritage * 0.4 + w3 * 0.25 >= 0.02` | — | `abyss_crystal_remnant` |
| 　 └─ | | 2. `wind_people`: 既定ルート (`true`) | — | `wind_dispersal` |
| **Phase VI (第VIII〜IX期)**<br>再分化完了 `humanCount === 0` かつ死ねる元人間 `<= 1` | `humanCount === 0` かつ (`formerHuman` または `isImmortal`)<br>※救済: 候補0なら `humanCount === 0` の任意生存個体（人口が10人に届かず滅んだ文明でも先へ進む） | 1. `eternal_shell`: `role === '不死の結晶兵'` または (`isImmortal && !formerHuman`) または (`abyssal && noise >= 72`) | — | `final_shore` |
| 　 └─ | | 2. `last_witness`: 既定ルート (`true`) | — | `final_shore` |

---

## 6. 確定済みの設計不変条件（変更禁止事項）

1. **`w4`（時間執着）は遺伝しない**: 新生児の `w4` は出生地周辺の思想環境平均のみで決まり、以後は周囲個体からの `W` 伝播で後天形成される。
2. **時代と環境は創発式**: ユーザーが時代や天候を直接切り替えるのではなく、個体群の活動蓄積から自律的に遷移する。
3. **海・山の民は「場所」から自然発生する**: 場所が存続する限り、死滅・衰退しても海と山から再出現し続ける。
4. **世界はリセットではなく連続バイオリズムとして循環する (v3.5更新)**: 第IX期で人間社会が終焉を迎えても山・海の個体や世界状態を強制消去（ハードリセット）せず、遺物風化と世代交代の静寂期を経て、自然な異種交配による人間の再誕生から次の文明紀が創発する。
5. **不死個体および残留遺物には消滅・還流機会がある**: 非伝説の不死個体や前時代の残留遺物は、霧・潮から受けた風化の蓄積によって長期的に海へ融解または山へ風化して自然へ還る。
6. **出来事は状態から創発する (v3.6)**: 時代の進行・越境・残留・破局・抗争・資源の湧出・風化は、固定の確率や固定の時刻ではなく個体と世界の状態（好奇心・体力・距離・越境の積み重ね・霧と潮・人口）から決まる。シード乱数は個体差（生まれ持った W・好奇心・寿命など）、主人公と分岐の抽選、配置のばらつきにだけ使う。
7. **社会の変化は歴史クロックで進む（ゲーム統合）**: 1 tick = ゲーム内2時間。寿命・時代の長さを個別に延ばさず、tick とゲーム時間の換算（`TICKS_PER_GAME_DAY`）だけで引き延ばす。行動を刻む潮律・霧律は歴史クロック側に置き、ゲーム時間の潮汐・白霧とは分ける。
