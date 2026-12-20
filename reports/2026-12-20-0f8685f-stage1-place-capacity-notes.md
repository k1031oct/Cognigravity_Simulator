# 第1段階の追加修正（2026-12-20）：砂絵と潮珀結節の場所ごとの容量（0f8685f）の記録と生の測定

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。残りの設計判断項目の5番目「砂絵と潮珀結節の世界の総数の上限を場所ごとの容量へ置き換える」（新しい設計を伴う作業として許可）。基本原則「物理現象は空間から、社会は人物から」
- 基準コミット: adc6f115319420433b107fc1d429e8555fdce3e8（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 0f8685f7632bee2a2dcf72506b5db5bd857dc3e2
- 生の測定レポート（自動生成）: reports/2026-12-20-0f8685f-stage1-place-capacity-main-base.md（reports/latest.md も同じ内容）。「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- このファイルには、自動生成のレポートに入らない事実（開始時の確認・設計・洗い出し・構造確認・未検証・未分離）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-3sm0y3（ccf2a6c。adc6f11 の祖先）。ルーチンと指示の指定に従い、origin/main（adc6f11）から main を作り直して作業した
- 未コミット変更なし、競合なし。コミット前にもう一度 fetch し、origin/main が adc6f11 のままであることを確かめた
- 同じ内容の既存実装：なし（adc6f11 では BandStages の「残した経路:7」の2経路と RecordedMedia の MAX_SAND_ARTS、FateAndMortalityProcessor の世界の総数の判定が残っていた）。origin の main 以外のブランチに基準より新しいコミットはなく、PC側・AntiGravity との二重実装は見当たらない
- 指示の行番号との食い違い（事実のみ）：指示の「src/models/AgentBehavior.ts:248 付近／372-376 付近」には該当の行がなく、同じ判定は src/models/BandStages.ts（homeStage の砂絵 400 行付近、shedAmber の潮珀 336〜342 行付近）にあった。内容は指示の記述と一致したので、実装を止める食い違いとは扱わなかった
- node_modules がなかったので pnpm install --frozen-lockfile を実行した（lockfile は変わっていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base adc6f11 --tag stage1-place-capacity（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 構造確認: npx tsx scripts/emergence/placeCapacityStructureCheck.ts（新規）。既存の構造確認4本（individual・infoLearn・kirimizuPlaces・oneJudgment）も走らせた（下の「5.」）
- 4シード×8,000 Tick は実行していない。値の調整・見た目の確認はしていない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/PlaceCapacity.ts（新規）：容量の単位（capacityPlaceOf＝coarseIndex）、場所ごとの数（sandArtsAt・nodesAt）、余地の判定（sandRoomAt・nodeRoomAt）、値 SAND_ARTS_PER_PLACE＝5・NODES_PER_PLACE＝30（scaleCount を通す）
- src/engine/PlaceCapacityMeter.ts（新規）：測定の欄（接頭辞「場所の容量:」。FamilyMeter.bumpFamily）
- src/models/BandStages.ts：homeStage（稜線の共鳴の砂絵）と shedAmber（潮珀の吐き出し）を本人のいる場所の容量で
- src/engine/RecordedMedia.ts：onMemoryDisplaced（押し出された記憶の砂絵）を本人のいる場所の容量で。MAX_SAND_ARTS を削除（値は PlaceCapacity へ写した）
- src/engine/FateAndMortalityProcessor.ts：深海結晶から浮かぶ結節を、浮かぶ場所の容量で
- src/engine/NativeProblems.ts：呼び手のない shedBlocked（世界の総数）を shedBlockedAt（場所ごと）へ
- scripts：placeCapacityTrack.ts（新規。場所ごとの数の分布）・placeCapacitySection.mjs（新規。節）・placeCapacityStructureCheck.ts（新規）・runOne.ts（result.placeCapacity）・emergenceReport.mjs（節の接続）・individualSection.mjs（「残した経路:7」の説明）

## 型チェック・ビルド（0f8685f）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外
- ビルド（npx vite build）: 成功（dist/assets/index-B4yY02sy.js 1,454.83 kB │ gzip: 474.15 kB）

## 1. 設計（選んだ形と理由）

### 1-1. 場所の単位：粗い場の区画（coarseIndex。16列×24行＝384区画。1区画は約381m×254m）

- 砂絵：コードでは砂絵の寿命（FateAndMortalityProcessor）が placeClimate(state, 砂絵の x, y) の霧・風で削られる。placeClimate が読む単位が coarseIndex の区画なので、「その場の砂に描かれ、その場の気候で消える」砂絵の容量も同じ区画にした。描く場所は本人の今の座標（従来どおり）
- 潮珀結節：吐いた結節は本人の座標（世界の端の 0.02〜0.98 の既存の制限つき）に、深海結晶から浮かぶ結節は乱数の座標（x 0.15〜0.85、y 0.69〜0.78。従来どおり）に置かれる。容量はその座標の区画で数える。結節そのものには気候の区画との結びつきはないが、置かれる地点の区画で数える点を砂絵と揃えた
- 霧水の在庫（1f74765）と揃えるか：揃えた（同じ coarseIndex）。理由は、霧水・砂絵の寿命がすでにこの区画の気候で動いており、場所の単位を一つにしておくと「その場所」が仕組みごとに食い違わないため。近傍半径（置く地点から何 m 以内）にする案は、新しい半径の値が要るので採らなかった
- 既存のパッチ／帯は使わなかった：帯（山・潮間帯・海）は3つしかなく、帯ごとの上限は「遠くの無関係な場所で描けない」効果を帯の幅（世界の横幅いっぱい）で残すため

### 1-2. 容量の値（既存の値との対応表）

| 対象 | 基準（adc6f11）の判定 | 今回の判定 | 値 |
| --- | --- | --- | --- |
| 砂絵（稜線の共鳴。BandStages.homeStage） | state.sandArts.length < scaleCount(5) | 本人のいる区画の砂絵の数 < scaleCount(5) | 28（5 × populationFactor 5.5 の四捨五入）。写し |
| 砂絵（押し出された記憶。RecordedMedia.onMemoryDisplaced） | state.sandArts.length < scaleCount(MAX_SAND_ARTS＝5) | 同上 | 28。写し |
| 潮珀（海の民が吐く。BandStages.shedAmber） | state.shiohakuNodes.length < scaleCount(30) | 吐く地点の区画の結節の数 < scaleCount(30) | 165。写し |
| 結節（深海結晶から浮かぶ。FateAndMortalityProcessor） | veinCredit を溜めるのを世界の総数 < scaleCount(30) の時だけに | 溜めるのは満潮の時だけ（世界の総数は見ない）。veinCredit が1に達した Tick に、浮かぶ地点の区画の結節の数 < scaleCount(30) なら浮かぶ | 165。写し |
| NativeProblems.shedBlocked（呼び手なし） | 世界の総数 ≥ scaleCount(30) | shedBlockedAt：その地点の区画で ≥ scaleCount(30) | 165。写し |

- 新しい値：なし。従来の世界の上限の式（scaleCount(5)・scaleCount(30)）をそのまま区画ごとの上限に写した
- 写しにあたっての事実（質問として残す。合否には使わない）：scaleCount は世界の収容力の倍率（populationFactor 5.5）を掛ける式で、世界の総数の上限のための式だった。区画ごとの容量にもこの倍率を掛けたまま写した（28・165）。倍率を外した基の値（5・30）にする選び方もあるが、それは値の変更になるので行っていない
- 深海結晶からの結節で、浮かぶ地点に余地がなかった時：結節を置かず、深海記憶（coreMemory）も減らさない。veinCredit は1減る（溜めたまま次の Tick に持ち越すと、余地のない間に溜まった分が後でまとめて浮かぶため）。これは今回選んだ形で、従来は世界がいっぱいの間は溜まり自体が止まっていた
- 乱数の引き方（値・x・y の順）は基準と同じ

### 1-3. 総数を読む経路の洗い出し（src。構造確認 P0 の出力と同じ）

基準（adc6f11）で sandArts／shiohakuNodes の総数を読んでいた所：

| 場所 | 中身 | 今回 |
| --- | --- | --- |
| src/models/BandStages.ts homeStage | 砂絵を描けるか（世界の総数 < scaleCount(5)）＋「残した経路:7 砂絵」の欄 | 場所ごとの容量へ置き換え。欄は「場所の容量:砂絵:…:稜線の共鳴:<場所>」 |
| src/models/BandStages.ts shedAmber | 潮珀を吐けるか（世界の総数 < scaleCount(30)）＋「残した経路:7 潮珀」の欄 | 場所ごとの容量へ置き換え。欄は「場所の容量:潮珀:…:<場所>」 |
| src/engine/RecordedMedia.ts onMemoryDisplaced | 砂絵を描けるか（世界の総数 < scaleCount(MAX_SAND_ARTS)） | 場所ごとの容量へ置き換え |
| src/engine/FateAndMortalityProcessor.ts processEnvironmentMaintenance | 深海結晶から結節が浮かぶか（世界の総数 < scaleCount(30) の時だけ veinCredit が溜まる） | 浮かぶ場所の容量へ置き換え |
| src/engine/NativeProblems.ts shedBlocked | 世界の総数 ≥ scaleCount(30)（呼び手なし） | shedBlockedAt（場所ごと）へ。呼び手は今もない |
| src/engine/ConflictAndCommunityEngine.ts:161・163 tryMiningSkirmish | 鉱脈の奪い合いの火種の強さ competition = 鉱夫の数 ÷ 世界の結節の総数、世界の結節が0なら奪い合わない | **変更していない（質問）**。容量の上限ではなく「鉱脈の希少さ」を世界の総数で読む社会側の判断。容量の置き換えでは形が決まらず（人物の知覚した鉱脈で読むなら設計が要る）、指示にない方針変更になるので触っていない |
| src/models/NascentBody.ts:62 | 測定の欄（「結節は世界にあったが目に入っていない」の分け方）だけ | 測定のみ。判断へ戻していない。そのまま |
| src/state/SimulatorUiState.ts:179 | 表示（sandArtCount） | 表示のみ。そのまま |
| src/engine/FateAndMortalityProcessor.ts:286 | 砂絵の寿命を1つずつ削るループの添字 | 総数による判断ではない。そのまま |
| src/models/HumanBehavior.ts:287 | コメント（採掘は世界の鉱脈数を見ない） | そのまま（採掘の置き換えは戻していない） |

- 世界の総数を上限（scaleCount）と比べる行：今回 0 件（構造確認 P0）。sandArts／shiohakuNodes を for で回す他の所（NativeMetabolism の吸う・InformationSituations の鉱脈の発見・VeinSight・HumanoidMeter・AwakeningMeter・InformationPropagation の近くの結節）は、距離で絞る知覚・身体の読みか測定で、総数による判断ではない

## 2. 既存の配線を戻していないこと

- 採掘が世界の鉱脈数を見ない形（HumanBehavior）、近くの同じ記録・結晶の重複判断（RecordedMedia の hasNearbyRecord・perceivedRecord）、霧水の場所ごとの在庫、decideTarget 統合、伴侶成立の相互同意、W の推量：いずれも触っていない。onMemoryDisplaced では、場所の容量の判定を hasNearbyRecord の前に置いた（従来も世界の総数の判定が先だった順を保った）
- 記録の世界の総数の上限と間引き（MAX_RECORDS）は触っていない（RecordedMedia.ts:125 のまま）

## 3. 測定（シード1000 × 3,000 Tick。生の数字。節「砂絵・潮珀結節の場所ごとの容量」より）

| 経路 | できた（件・区画の数） | その場所の容量でできなかった |
| --- | --- | --- |
| 砂絵:稜線の共鳴（homeStage） | 0（実走0件・未検証） | 0（実走0件・未検証） |
| 砂絵:押し出された記憶（onMemoryDisplaced） | 30（19区画） | 0（実走0件・未検証） |
| 潮珀（shedAmber） | 563（97区画） | 0（実走0件・未検証） |
| 結節（深海結晶から浮かぶ） | 114（34区画） | 0（実走0件・未検証） |
| 世界の総数で止められた | 経路なし（構造確認 P0） | 経路なし |

- 1区画あたりの最多（全 Tick）：砂絵 2、結節 15（容量 28・165 に届いた区画は実走でなかった）
- 世界の総数の最多（測定のみ）：砂絵 2、結節 293。結節の世界の総数が従来の世界の上限（165）以上だった Tick：687
- 終了時：砂絵 0区画／0、結節 53区画／103
- 基準（adc6f11、同じ環境）との並び（測定器の生の件数）：「残した経路:7 潮珀:世界の結節の数で吐き出せなかった」は基準 2,472（前回レポート 4885b51 の個体モデルの節。同じ src）→ 今回は欄の経路なし。amber:吐き出し:海の民 404 → 563、amber:深海結晶から浮かんだ 104 → 114
- 人口など（数字は合否にしない）：人間/山の民/海の民（終了時）基準 0/31/75 → 今回 0/33/78。人間の最多 0 → 0。出生（Family）0、混血出生 0、人間同士の出生 0、亡くなった人間 0、人間の死因 なし。伴侶の組（終了時）0、懐胎（gestationTimer>0、終了時）0、脅威の数（終了時）11、文明紀の終わり 0 → 0。施設 21 → 20、概念 試み/命名 453/5 → 441/5、裁き 5 → 19
- 仕事・売上・交換（今回）：職（終了時）salt_scraper 29、minter 15、artisan 4、miner 16。技能の対価あり 42、市の反復 136、商人が交換した 0、商人の交換相手なし 0、保存の同意 0、一巡り（WorkReturns）1,295
- 人間が0人の世界なので、人間の出生・死因・伴侶の経路はこの実走では通っていない

## 4. 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/placeCapacityStructureCheck.ts の出力

    容量（区画ごと）：砂絵 28（scaleCount(5)）、結節 165（scaleCount(30)）
    P0. src で sandArts.length／shiohakuNodes.length を読む行：6 件
        src/engine/ConflictAndCommunityEngine.ts:161: const competition = Math.min(2, miners.length / Math.max(1, state.shiohakuNodes.length));
        src/engine/ConflictAndCommunityEngine.ts:163: if (!lit || !lowTide || state.shiohakuNodes.length === 0 || miners.length < 2) return;
        src/engine/FateAndMortalityProcessor.ts:286: for (let i = state.sandArts.length - 1; i >= 0; i--) {
        src/models/HumanBehavior.ts:287: // 世界に鉱脈がいくつあるか（state.shiohakuNodes.length）は見ない。目に入る鉱脈か噂がなければ干潟を歩いて探す（2026-12-20 その12 A-個体 7）
        src/models/NascentBody.ts:62: bumpIndividual(state, nearNode ? '8 人型:目に入る結節があった（Tick）' : state.shiohakuNodes.length > 0 ? '8 人型:結節は世界にあったが目に入っていない（使わない。Tick）' : '8 人型:結節が
        src/state/SimulatorUiState.ts:179: sandArtCount: worldState.sandArts.length,
    P0. 世界の総数を上限（scaleCount）と比べる行：0 件 成立
    P1. 稜線の共鳴：容量いっぱい（28）の場所 36 で描こうとした：その場所の増分 0、世界の増分 0 成立
    P1. 稜線の共鳴：世界の総数 31（従来の世界の上限 28 以上）で、空きのある場所 43 で描いた：その場所の増分 1、世界の増分 1 成立
    P1. 同じ場所 43 で続けて 31 回描こうとした：描けた 27 回、その場所の数 28 成立
    P2. 押し出された記憶：容量いっぱいの場所 51：その場所の増分 0、世界の増分 0 成立
    P2. 押し出された記憶：世界の総数 31 で、空きのある場所 60：その場所の増分 1、世界の増分 1 成立
    P2. 同じ場所 60 で続けて 31 回：描けた 27 回、その場所の数 28 成立
    P3. 潮珀：容量いっぱい（165）の場所 229（領域 tidal）で吐こうとした：その場所の増分 0、世界の増分 0、吐けなかった印（shedBlockedTick=5／今 5） 成立
    P3. 潮珀：世界の総数 168（従来の世界の上限 165 以上）で、空きのある場所 234：その場所の増分 1、世界の増分 1 成立
    P3. 同じ場所 234 で続けて 168 回：吐けた 164 回、その場所の数 165 成立
    P4. 深海結晶：浮かぶ場所 290（x 0.180, y 0.753）が容量いっぱい：その場所の増分 0、世界の増分 0、深海記憶 400→400 成立
    P4. 深海結晶：世界の総数 168（従来の世界の上限以上。別の場所に）で、浮かぶ場所 290 は空き：その場所の増分 1、世界の増分 1、深海記憶 400→388.86 成立
    不成立: 0

## 5. 既存の構造確認（今回の変更の前後で走らせた「不成立」の行の数）

| スクリプト | 基準 adc6f11 | 今回 0f8685f |
| --- | --- | --- |
| individualStructureCheck.ts | 1（P12） | 1（P12。同じ行） |
| infoLearnStructureCheck.ts | 未実行 | 0 |
| kirimizuPlacesStructureCheck.ts | 未実行 | 0 |
| oneJudgmentStructureCheck.ts | 未実行 | 0 |

- individualStructureCheck の P12（「霧 0 で知覚=true→動いた=false」）は基準でも同じく不成立。今回の変更とは別の経路（W の伝播）で、触っていない
- individualStructureCheck の「弱さ」の行には、今も「7 の世界の砂絵・結節の数の欄はソースの確認だけ」とある（そのスクリプトの文面は変えていない。今回の強制した確認は placeCapacityStructureCheck の P1〜P4）

## 6. 未検証・未分離・未接続・質問

- 実走0件（未検証）：「その場所の容量で描けなかった／吐けなかった／浮かばなかった」は3経路とも実走0件。稜線の共鳴の砂絵は「描けた」も0件（homeStage の砂絵は体力100以上が条件で、実走で一度も条件に入らなかった）。これらは構造確認 P1〜P4 だけで確かめた
- 未分離：「砂絵:描けた:押し出された記憶」30件は、場所の容量を通った件数で、その後の近くの同じ記録（hasNearbyRecord）で描かなかった分を含む（その分を数える欄を置いていない）。世界の砂絵の最多が2であることとの差（描けた30件・寿命約12 Tick）は、この未分離と寿命の両方にかかり、割り振っていない
- 未分離：海の民の吐き出しの増加（404 → 563）は、基準で世界の総数に止められていた 2,472 Tick が止められなくなったことが起点と推測できるが、実走は世界の歩みが基準と分かれるので、他の変化（越境・人口）との寄与は分けていない。裁き 5 → 19・施設 21 → 20・概念の試み 453 → 441 の差も分けていない
- 質問（実装を止めていない・変更していない）：
  1. ConflictAndCommunityEngine.tryMiningSkirmish の「鉱夫の数 ÷ 世界の結節の総数」は容量の上限ではないので今回は触っていない。結節の世界の総数が基準より多くなる（最多 293）ので、この火種の強さの値は基準と違って動く。社会側（人物の知覚した鉱脈）へ置き換えるかは判断が要る
  2. 区画ごとの容量に populationFactor（5.5）を掛けた写し（28・165）のままでよいか（基の値 5・30 にするかどうか）
- 今回入れていないこと：職→品の履歴、親から子への手渡し、出生時の w4・母語、記録の総数の上限（MAX_RECORDS）、脅威・biome、第2・第3段階、値調整、4シード×8,000 Tick、見た目・手動確認
