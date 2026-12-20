# 第1段階の追加修正（2026-12-20 その10）：脅威・空間の塊の置き換えの記録と生の測定（54af193）

- 指示: Muse の指示（2026-12-20 ユーザー判断。リポジトリ内の指示書ファイルなし）。棚卸し（025bb89）の分類Aのうち「脅威・空間・生死」の塊（A-脅威・空間・生死 1〜22）。基本原則「社会は人物から、物理現象は空間から」
- 基準コミット: 46eda5071cdf1e89d9e2f5c54a123fca44dc3fc8（指示の値と、開始時に fetch した origin/main の HEAD が一致）
- 実装コミット（main）: 54af193f3a9d2ff444e785c07566acef362f0812（置き換え本体・測定の欄・構造確認・測定の節）
- 生の測定レポート（自動生成）: reports/2026-12-20-54af193-stage1-threat-space-main-base.md（reports/latest.md にも同じ内容）。自動生成レポートの「指示書:」の行はスクリプトの既定の文面で、今回の指示ファイルではない
- 測定の節のスクリプト（scripts/emergence/threatSpaceSection.mjs）は、54af193 の後に「実走0件」を表に出す欄の一覧（EXPECT）と「出現」の欄の説明だけを足して測定し直した（このレポートと同じコミットに入れる）。src は 54af193 のまま
- このファイルは、自動生成のレポートに入らない事実（開始時の確認・項目ごとの扱い・残した部分・構造確認・未検証・未分離）を書く。評価・合否・完了判定は書かない

## 開始時の確認

- セッション開始時のブランチは claude/happy-cerf-rc2hhc（ccf2a6c。origin/main の祖先）。指示どおり main で作業するため、origin/main（46eda50）から main を作り直して作業した
- 未コミット変更なし、競合なし。基準より後の origin/main のコミットなし（実装のコミット前にもう一度 fetch して確かめた）。リモートの他のブランチ（claude/happy-cerf-rc2hhc・claude/project-thread-1kml06・claude/cognigravity-* ほか）はどれも基準より古く、脅威・空間の塊の置き換えは見当たらない（PC側・AntiGravity との二重実装は見当たらない）
- 同じ内容の既存実装：脅威の側の行き先（知覚している人だけを狙う・先頭が見える時だけ寄り添う・退く先は巣か縁）と人の側の反応（ThreatReaction）は、以前のコミットで知覚に閉じ済み。今回は触っていない
- 指示どうしの矛盾：見当たらない
- pnpm install --frozen-lockfile を実行した（node_modules がなかったため。lockfile は変えていない）

## 実行条件

- main、シード1000 × 3,000 Tick、三機構すべて有効（trust・returns・expectation）、新機能はすべて ON（切り替えのスイッチは置いていない）
- 測定: node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 46eda50… --tag stage1-threat-space（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
- 加えて scripts/emergence/runOne.ts 1000 3000 all を 54af193 と基準の worktree で走らせ、@@RESULT@@ の JSON から下の人口・出生などの欄を読んだ
- 4シード×8,000 Tick は実行していない
- 実行環境: Node v22.23.5、CPU 4、並列度 2

## 変更ファイル（基準から）

- src/engine/ThreatMotive.ts（新規）：出てくる獣とその居る所（planSpawn）、その所から嗅げる人（sensedFrom）、局所の動機（localMotive）、局所の抑え（localBrake）、測定（noteMotive）
- src/engine/ThreatSpaceMeter.ts（新規）：測定の欄（接頭辞「脅威空間:」）
- src/engine/space/WayTelling.ts（新規）：道を教わる（askTheWay）・聞いた危ない升（heardDanger）
- src/engine/ThreatSystem.ts：出現の呼び出し・spawnPack の出てくる所、仕留めた体の扱い。以前の motive・prosperity・predatorHunger は残した（scripts/biomeVerification.ts が参照する。シミュレーションからは呼ばない）
- src/engine/WildPredators.ts：昇格の条件から toldSize（語っている人の数）を外した（APEX_MIN_TOLD を削除）
- src/engine/space/ThreatDens.ts：raidDen・noticeRaider（新）・leaveOffering・processDens の荒らす人の気づき
- src/engine/space/SpatialEvents.ts：leaveCarcass（新）・processDrops
- src/engine/space/Sight.ts：goodsReach（荷を見分けられる距離。既存の DETAIL を使う）
- src/engine/space/SocialPackets.ts：hazardsFor を削除、hazardsByHome を書かない（区画の hazards の記録は残す）。HAZARD_WITNESSES・HAZARD_MEMORY を export
- src/engine/space/SpatialMovement.ts：dangerous が heardDanger を通る
- src/engine/space/SpatialCountermeasures.ts：learnWay を WayTelling.askTheWay へ
- src/engine/space/CaveIns.ts：callHelp・drawnByMemory（新）
- src/engine/Exposure.ts：伴侶の住まいへの同居の知る条件
- src/engine/FateAndMortalityProcessor.ts：塩像の置き場所
- src/engine/WorldProcesses.ts：rebelTarget（新）・目撃者の知覚
- src/engine/Medicine.ts：presentHealers の互いの知覚、bestCarer を chooseHealer へ
- src/models/SpaceTypes.ts：DroppedGoods に carcass・hunterId（測定のみ）、AgentSpatial に heardHazards
- scripts/emergence/threatSpaceSection.mjs（新規）・threatSpaceStructureCheck.ts（新規）・emergenceReport.mjs（節の接続）

## 型チェック・ビルド（54af193）

- 型チェック（npx tsc --noEmit）: 失敗。出たのは基準でも出る3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any）。範囲外。作業の途中で新しい指摘（使わなくなった import・変数 5件）が出たので、直してからコミットした
- ビルド（npx vite build）: 成功（dist/assets/index-j2nPhBxI.js 1,428.69 kB │ gzip: 466.26 kB）

## 1. 項目ごとの扱い（棚卸し 025bb89 の A-脅威・空間・生死の順）

今回、1〜22 はすべてコードを開いて確かめた（行番号は基準 46eda50 で、棚卸しの e0171f3 とはずれている所がある）。
置き換えた項目の「世界側の決定で進んだ件数」「知覚していない事実・他人の内部を参照した件数」は、経路をコードから外したので0（構造確認 T0 のソースの確認と T1〜T20 の強制した状態で確かめた）。残した項目には測定の欄を置いていない（件数は数えていない）。

| # | 項目 | 世界の側が決めていること（コード事実。基準 46eda50） | 今回 | 残した部分と理由 |
| --- | --- | --- | --- | --- |
| 1 | 脅威の出現の動機 | ThreatSystem.motive：shareInWater・nearForest（世界の社会の者のうち水辺・森寄りにいる割合）、foodSmell（世界全員の蓄え÷lastFedHumans）、cognitiveExcess（浜近くの全員の w4 とノイズの平均）、prosperity（lastFedHumans≥30）、predatorHunger（獲物の台帳の減り・名簿の飢えの平均・最も飢えた個体の飢えの最大）、出現の抑え（世界の社会の者が5人未満なら×0.3）、出現の門（世界に社会の者が1人でもいれば） | **置き換えた**：動機は、出てくる獣（名簿の最も飢えた個体）が居る所（巣、なければ種類の既存の出現の帯の中の点）から既存の脅威の知覚の距離 def.sense の内に嗅げる人と、その獣自身の飢えから。式の形と値は以前のまま、入力だけ局所に。抑えも嗅いだ人の数。世界の門は外した | a 記憶クラゲは、嗅げる人の w4 とノイズ（人の内側）を読むまま：世界の設定（記憶クラゲは思考に引かれる）として残した。読む相手は嗅げる人だけになった。b 二息ガニの坩堝の台帳の満ち具合（帯域の生き物の量）：11 と同じ帯域の台帳（世界の物理）。c 世界の脅威の上限 MAX_THREATS：世界の上限そのもの（値の設計）。d 名簿の個体は巣のない時に位置を持たない：出現の帯の中の点（以前と同じ乱数の引き方）をその獣の居る所とした。巣のない獣の暮らす場所の設計は新しい設計が要る |
| 2 | 仕留めた報酬の帰属 | 肉の全量を最後の一撃者（lastHitBy）の蓄えへ、パーツ（gainThreatParts）と功績（reportDeed）も同じ人へ | **一部置き換えた**：肉は獣の体としてその場に残り（SpatialEvents.leaveCarcass。既存の落ちた荷の仕組み）、拾える距離（PICK_M 60m）と荷を見分けられる距離の内にいて気づいた社会の者のうち最も近い人が拾う。拾わなければ既存の DROP_LIFE で傷む。最後の一撃者がいなくなっても肉は残る | パーツ（毛皮・牙・鱗・骨）は最後の一撃者へ一括のまま：素材をその場に残す仕組みがない（落ちた荷は食料だけ）。新しい設計が要る。功績（reportDeed）は最後の一撃者の行いの記録で、語られ方は情報・学習の塊と一体。分ける・運ぶ判断は新しい設計が要る |
| 3 | 記憶クラゲの W 直接書き換え | 接触で a.w[3] −0.004 | 残した | W の更新の経路（接触から本人の内側がどう変わるか）は個体モデル・情報学習の塊と一体。ノイズの増加（体・知覚の側）はそのまま |
| 4 | 特異点獣への昇格 | 全個体の記憶を数えた「その獣を覚えている人数」≥5（toldSize）、種類ごとに世界で1体まで | **置き換えた**：昇格は獣自身の生きた長さ（APEX_MIN_AGE）と人を襲った履歴（APEX_MIN_HARM・APEX_MIN_KILLS）だけ。人数の条件と APEX_MIN_TOLD を外した | 種類ごとに世界で1体まで（APEX_MAX_PER_KIND）：世界の設定（特異点獣は種類ごとに一つ）として残した。外すかは方針の判断 |
| 5 | 巣への襲撃・供え物 | raidDen：決めた瞬間に、REACH_M（1000m）内の巣の獣を全て出撃させる。leaveOffering：1000m 内の巣へ、遠くから手元の食料を減らし、巣の全ての獣の飢えを −0.3 | **置き換えた**：荒らすと決めても獣はまだ知らない。荒らす人（raidUntil の内）が実際に縄張りに入った時に獣が気づき（noticeRaider：raidedTick・raiderId・場所の履歴）、既存の向かい方（provoked・SORTIE_CHANCE・満ち具合）で一頭ずつ出てくる。供え物は縄張りの中にいる人だけが置け、その時巣にいる（出ていない）獣だけが食べる | 荒らしに行く人が巣へ歩いて行く行き先：既存の配線にない（raidUntil は脅威に向かう側になるだけ）。新しい設計が要る。供え物1つで巣にいる獣それぞれの飢えが OFFER_RELIEF ずつ和らぐ値の形は以前のまま（量の分け方は新しい設計） |
| 6 | 近隣の危ない升の世界共有 | processSocialPackets（tick%120）：人間全員の迷った記憶を家族→近隣→地域で数え上げ、2人以上の升を hazardsByHome に書き、SpatialMovement.dangerous が住まいの近隣の升として読む | **置き換えた**：危ない升は、道を教わる時に尋ねた相手が近ごろ（HAZARD_MEMORY）迷った升を話し、聞き手が覚える（WayTelling）。別々の HAZARD_WITNESSES（2）人以上から聞いた升を危ないと見る（本人の迷った・見えなかった覚えは以前どおり）。hazardsByHome は書かない | 区画の集計（space.social の hazards・記憶・関係・記録・取引の数）は外から見た記録として残した（判断へは戻らない）。scripts/spaceReport.ts は hazardsByHome を数えるので、今後は0になる。道を教わる以外の会話で升が伝わる経路はない（情報・学習の塊と一体） |
| 7 | 救助への動員 | witness：埋まるのを見た人（sightReach）のうち身内・親しい人を goRescue。callHelp：声の届く全員について、身内・親しい人か、関係≥0 かつ drawnBy(聞き手の W, 声の主の今の W) | **一部置き換えた**：callHelp の「考え方の近さ」は、聞き手が声の主について持つ接触の記憶（最も強い ContactMemory の引力・斥力。drawnBy と同じ形）で決める。声の主の今の W は読まない。記憶がなければ向かわない | 見た人・聞いた人が向かうと決めること自体（goRescue が spatial.rescue を置く）は、本人の知覚と関係の覚えから決まる形で既にある。rescueStep は「その穴にまだ誰か閉じ込められているか」を世界の一覧（space.trapped）で見てやめる：着いた人が中を確かめる経路の新しい設計が要る |
| 8 | 落とした荷の拾得 | processDrops：60m 内の最寄りの人間（気づいたかを問わない） | **置き換えた**：拾える距離（PICK_M）の内で、荷を見分けられる距離（Sight.goodsReach：目で人に気づける距離×荷まで見分ける割合 DETAIL。霧で縮み、遮られれば0。見回りの既存の定義）の内にいる人だけが気づき、最も近い人が拾う | 拾う判断は「気づけば拾う」のまま（拾わない選択の設計はない）。落ちた荷を拾うのが人間だけなのは既存のまま（獣の体は三種族の社会の者が拾う） |
| 9 | 重い荷による住まいの移動 | noteHeavyHaul：同じ先への重い荷3回で homeX/Y を線の上で動かす | 残した | 移ると本人が決める経路の新しい設計が要る。住まい材・moveIn は今回入れない指示 |
| 10 | 伴侶の住まいへの同居 | 伴侶に住まいがあれば、知覚・距離を問わず a.dwelling=partner.dwelling | **一部置き換えた**：本人がいま伴侶を知覚していて伴侶に住まいがある時か、見えたものの記憶に伴侶の住まいが残っている時だけ共に住む（knowsParentHome と同じ形） | 移り住む歩み（住まいへ行く・homeX/Y を移す）は moveIn と一体で、今回入れない指示 |
| 11 | 帯域の資源プールからの採取 | harvestProduct：手の届く帯域の全パッチの合計 | 残した | 位置を持つ資源（パッチの x 位置）の新しい設計が要る。biome は今回入れない指示。世界の物理そのものに属する |
| 12 | 霧水の世界単一在庫 | kirimizuStock は世界で1つ。凝結・蒸発・補充・消費がすべてこれ | 残した | 場所ごとの在庫（どこに溜まり、誰の物か、凝結がどこで起きるか）と値の割り振りの新しい設計が要る |
| 13 | 富の閾値による塩像の死 | a.wealth>135 か saltLevel≥100 で死に、塩像を y=0.68 に固定で置く | **一部置き換えた**：塩像はその人が倒れた所（a.x, a.y）に立つ | 富から体への因果の経路（何が体を削るか）は新しい設計が要る。富の閾値の死は残した |
| 14 | 再分化に伴う一括処理と瞬間移動 | partner・job・orgId・task・mission・wealth・道具を一括で外し、y を 0.86／0.14 へ瞬間移動 | 残した | 歩いて還る過程と、着くまでの状態（cycleState・越境の扱い）の新しい設計が要る。種族の切り替えは体の変化（B） |
| 15 | プレイヤー保護 | 外から入れた個体の energy≥5・塩化・霧化・富を丸める | 残した | 介入者の仕様として意図されたもの。既存の仕様の範囲で閉じられる部分は見当たらなかった（保護をやめると仕様の変更になる）。方針の判断が要る |
| 16 | 次の文明紀の起動 | 異種の出生で cycleCount++・各種の値のリセット。cycleCount の変化で作り方のパケットの作り直し・古い街道の削除・遺構の再興の資格・記録の選別 | 残した | 起動そのものは時代の仕様。起動で消えるもの（maxHumanPop・cycleHybridsBorn 等）は世界の記録の欄で、街道の削除などの一括の消去を局所の忘却・劣化へ移すには、街道・記録・作り方それぞれの劣化の新しい設計が要る（情報・学習の塊とも重なる） |
| 17 | 反逆者化の固定 W ずらし | rebellion≥60 で種族ごとの固定量を W に足す | 残した | W の更新の経路は個体モデルの塊と一体 |
| 18 | 反逆者の同族襲撃と目撃者の鎮静 | 襲う相手は全個体から同族で 0.06 内の最初の者（state.agents.find）。0.09 内の全ての海・山の民の反逆 −8（見たかを問わない） | **置き換えた**：襲う相手は、反逆者本人がいま知覚している（既存の人の視界）同族のうち 0.06 の内で最も近い人。鎮まるのは 0.09 の内で、襲う者か襲われた者をいま知覚している海・山の民だけ | 被害の量・鎮まる量の値は以前のまま |
| 19 | 治療の割り当てと成否 | processMedicine（tick%5）：世界の全患者を重い順に並べ、その場（60m）の治せる人から患者が選ぶ。成否は習熟と物資 | **一部置き換えた**：候補は、その場にいて治せる人と患者が互いにいま知覚している時だけ（presentHealers） | 世界の見直しの時計と、全患者を重い順に並べる順（手のふさがり方に効く）は残した：治療者が自分で引き受ける判断の新しい設計が要る。患者が覚えている評判の治療者の習熟（相手の内側）を読む選び方は情報・学習の塊と一体。成否・回復量は体と技能（B） |
| 20 | お産の介助者の自動割り当て | bestCarer：その場の医療職のうち習熟が最も高い人 | **置き換えた**：その場にいて互いに知覚している治せる人のうち、産む母（新生児）本人が頼る人（chooseHealer：頼ると決めた人・評判を覚えている人・最も近い人の順。治療と同じ選び方） | 介助者が駆けつける移動は新しい設計が要る（その場にいない人は来ない） |
| 21 | 他人の内部を直接読むもの | learnTrade：相手の recentEarn・level。learnWay：相手の known.size で師を選ぶ。nearLandmark：見たかを問わず 220m 内の目印で迷いが解ける | **learnWay を置き換えた**：尋ねる相手は本人がいま知覚している人のうち TEACH_M の内で最も近い人。相手は知っている升と近ごろ迷った升を話し、聞き手は話された升の数が自分の知る数＋TEACH_MORE に足りなければ教わらない | learnTrade：見た稼ぎの記憶がない（取引の覚えは相手ごとの成否だけ）。技能の伝わりは情報・学習の塊と一体。nearLandmark：目印（道しるべ・塩像・洞窟の口など）の見える大きさ（高さ）の既存の定義がなく、遮蔽・視界の判定に新しい値が要る |
| 22 | stimulateTransgression | 乱数で非人間を最大10人越境させる | 残した | src 内に呼び出し元はなく、外部からの刺激（介入）の仕様。消すかは方針の判断 |

### 脅威・空間の塊で、今回の後に分類Aとして残る項目（事実の記録。完了判定ではない）

3、9、11、12、14、15、16、17、22 の全部と、1 の a〜d、2 のパーツ・功績・分ける判断、4 の世界で1体まで、5 の巣へ歩く行き先と供え物の量の分け方、6 の道を教わる以外の伝わり、7 の rescueStep の世界の一覧、8 の拾う判断、10 の移り住む歩み、13 の富の閾値の死、19 の時計・並べ順・評判の読み、20 の駆けつけ、21 の learnTrade・nearLandmark。理由は上の表のとおり。

## 2. 測定カウンタ（シード1000 × 3,000 Tick、54af193）

すべて FamilyMeter.bumpFamily の欄（result.family.counts）。接頭辞「脅威空間:」（src/engine/ThreatSpaceMeter.ts）。判断へは戻していない。自動生成レポートの節「脅威・空間の塊の置き換え（2026-12-20 その10）」の欄名と同じ（表は接頭辞を除いた名）。

| カウンタ（コードの欄） | 項目 | 増やす条件と場所 | 区別 | 54af193 |
| --- | --- | --- | --- | --- |
| 世界側の決定で進んだ件数（置き換えた経路） | 1・2・4・5・6・7・8・10・13・18・19・20・21 | 数える場所なし（経路を外した） | 構造確認 T | 0（経路なし） |
| 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 同上 | 数える場所なし（経路を外した） | 構造確認 T | 0（経路なし） |
| 出現:出てきた（獣が居る所で嗅いだ人 あり｜なし・巣から｜出現の帯から） | 1 | ThreatMotive.noteMotive（動機から出てきた群れごと） | 実走 | 4つとも実走0件（未検証） |
| 獲物の体:場に残った（体）・拾った・傷んだ | 2 | SpatialEvents.leaveCarcass・processDrops | 実走 | 実走0件（未検証。仕留められた脅威が0） |
| 落ちた荷:誰も拾わず傷んだ | 8 | processDrops | 実走 | 3 |
| 落ちた荷:気づいた人が拾った（…）／拾える距離の内に人がいたが気づかなかった | 8 | processDrops | 実走 | 実走0件（未検証） |
| 特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から） | 4 | WildPredators.processWildPredators | 実走 | 12 |
| 巣:荒らすと決めた（いま縄張りの中） | 5 | ThreatDens.raidDen | 実走 | 3 |
| 巣:荒らすと決めた（縄張りの外。獣はまだ気づかない） | 5 | 同上 | 実走 | 欄なし（実走0件） |
| 巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる） | 5 | noticeRaider（raidDen の中と processDens） | 実走 | 12 |
| 巣:荒らす人に気づいた獣が出てきた（頭） | 5 | processDens | 実走 | 28 |
| 巣:供え物を置いた（縄張りの中で。巣にいた獣 あり）／供え物を巣にいた獣が食べた（頭数の延べ） | 5 | leaveOffering | 実走 | 1／8 |
| 巣:供え物を置けなかった（縄張りの外にいる） | 5 | 同上 | 実走 | 欄なし（実走0件） |
| 道を教わる:知覚している人に尋ねて教わった｜尋ねたが教わるほどの道ではなかった｜尋ねられなかった | 21 | WayTelling.askTheWay | 実走 | 実走0件（未検証） |
| 危ない升:話して伝わった（迷った所を聞いた件数）／人から聞いた升を危ないと見た（延べ） | 6 | WayTelling.askTheWay・SpatialMovement.dangerous | 実走 | 実走0件（未検証） |
| 救助:声を聞いて向かった（…）／向かわなかった（…） | 7 | CaveIns.callHelp | 実走 | 実走0件（未検証） |
| 同居:伴侶の住まいを知って共に住んだ／知らず共に住まなかった | 10 | Exposure.processClothingCare | 実走 | 実走0件（未検証） |
| 塩像:倒れた場所に立った（塩化｜富の閾値） | 13 | FateAndMortalityProcessor | 実走 | 実走0件（未検証） |
| 反逆者の襲撃:知覚した同族を襲った | 18 | WorldProcesses.rebelTarget | 実走 | 290 |
| 反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった） | 18 | 同上 | 実走 | 101 |
| 反逆者の襲撃:目撃して鎮まった（延べ） | 18 | processRebellionAndAttacks | 実走 | 2,612 |
| 反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ） | 18 | 同上 | 実走 | 1,099 |
| 治療:その場の治せる人と患者が互いに知覚していない（候補にしない） | 19・20 | Medicine.presentHealers | 実走 | 欄なし（実走0件） |
| 介助:本人が頼った（childbirth｜newborn:…） | 20 | Medicine.bestCarer | 実走 | 実走0件（未検証。お産2件・新生児の見極め22件はどれも、その場に治せる人がいなかった） |

- 出現の欄が0件である理由（欄とデバッグの読みから分かる範囲）：名簿の獣の飢えは実走で 0.00〜0.40 程度で、局所の動機は 0.00〜0.09 程度だった（scratchpad の別の走らせ方で 1,500 Tick まで 300 Tick ごとに planSpawn・localMotive を読んだ。潮 0.7・霧 0.6 を与えた値。判断へは戻していない）。以前の predatorHunger は獲物の台帳の減り（×0.5）と名簿の飢えの平均を最大に取っていたので、満ちた獣でも動機が出ていた。現れた脅威 980 はすべて巣の縄張りに入った人への出撃（launchFromDen）から。二息ガニ・記憶クラゲ（巣を持たない種類）は 0 体。名簿の飢えを全て1に強制すると出現の欄が増えることは scratchpad で確かめた（構造確認には入れていない）
- 仕留められた脅威が0（基準では二息ガニの 39 だけが仕留められていた）ので、獲物の体の経路は実走で通っていない

## 3. 構造確認（強制した状態。実走の事例ではない）：scripts/emergence/threatSpaceStructureCheck.ts（54af193 で実行）

実際の関数を通した。世界の人は役ごとに新しく作り（人間は社会の者）、空間の区切りを外し（nearbyAgents は state.agents を返す）、空間の場を止めた（霧は本人の足元の値だけ）。位置・霧・獣の飢えと体・巣・荷・関係の記憶・住まい・職と習熟・tick（MacroTick・見直しの位相に合わせる）を強制した。

```
T0. ソース：1 出現：processThreats は motive・prosperity・foodSmell・shareInWater・cognitiveExcess・predatorHunger・lastFedHumans・humans.length を出現に使わず planSpawn・sensedFrom・localMotive を通る 成立
T0. ソース：1 出現：ThreatMotive は state.agents・lastFedHumans・meanHunger・wild.roster を読まない 成立
T0. ソース：2 獲物の体：仕留めた肉を slayer.larder へ addFood しない・leaveCarcass を通る 成立
T0. ソース：4 昇格：WildPredators は knownMemories（人々の記憶の数え上げ）を読まない 成立
T0. ソース：5 巣：raidDen は launchFromDen・denResidents を呼ばない（獣は縄張りに入った荒らす人に気づいて出る） 成立
T0. ソース：5 巣：leaveOffering は縄張りの内か（territoryOf）を見て、出ている獣（w.out）を除く 成立
T0. ソース：6 危ない升：SpatialMovement は hazardsFor・hazardsByHome を読まず heardDanger を通る 成立
T0. ソース：7 救助：callHelp は drawnBy(o.w, a.w)（声の主の今の W）を読まず drawnByMemory を通る 成立
T0. ソース：8 拾得：processDrops は goodsReach（荷を見分けられる距離）を通る 成立
T0. ソース：10 同居：伴侶の住まいは perceivesPerson か remembersHomeOf を通る 成立
T0. ソース：13 塩像：y=0.68 に固定しない 成立
T0. ソース：18 反逆者：state.agents.find で襲う相手を選ばず、rebelTarget・目撃者の perceivesPerson を通る 成立
T0. ソース：19 治療：presentHealers は互いの perceivesPerson を通る（ソースの確認だけ） 成立
T0. ソース：20 介助：bestCarer は careLevel の最大を選ばず chooseHealer を通る 成立
T0. ソース：21 道を教わる：WayTelling は known.size で相手を選ばず perceivesPerson を通る 成立
T1. 二息ガニ：蓄えの多い人がカニの知覚の内 → 嗅いだ人 1・動機 1.000、知覚の外（世界には同じ蓄え）→ 嗅いだ人 0・動機 0.000（以前の世界の集計の動機なら 1.000） 成立
T1b. 霧狼：自分の飢え 0.8・森の近くの人を嗅ぐ → 0.960、嗅げない → 0.640（飢えだけで来る）、飢え 0 → 0.000 成立
T2. 仕留めた（最後の一撃 #222）：最後の一撃者の肉 0.00→0.00（一括で入らない）、場に残った体 1（肉 3.00） 成立
T2b. 霧の海の民（体から 40m、荷を見分けられる 24m・拾える 60m の内）は気づかず拾わない（体は残る true・肉 0.00→0.00）。体から 10m の海の民（見分けられる 24m）が拾った：肉 3.00、体の残り 0 成立
T3. 長く生き人を襲った霧狼（語っている人 0 人）：昇格 rock_devourer（以前は語っている人が5人以上要った） 成立
T5. 巣を荒らすと決めた人が巣の縁から 700m（縄張りの外・対策の届く内）：決めた true、すぐ出た獣 0・獣が気づいた tick -1。縄張り（縁から 100m）に入ると獣が気づく：8（=8） 成立
T5b. 供え物：縄張りの外では置けない（false・手元の食料 5.0→5.0）。中では置ける（true）：巣にいる獣の飢え 0.60→0.30、出ている獣 0.60（変わらない） 成立
T6. 世界の区画に危ない升があっても聞いていない A は危ないと見ない（false）。いちばん近い知覚した B に尋ねる（true）→ 1人から聞いた（false）、B が去って C に尋ねる（false）→ 2人から聞いて危ないと見る（true、話した人 227・228） 成立（参考：霧の A は 290m の D を知覚 false）
T7. 閉じ込められた人の声：接触の記憶で引かれる P は向かう（true）、記憶のない Q は向かわない（false。以前なら今の W で引かれ true） 成立
T10. 伴侶が 5000m 先（知覚せず住まいの記憶もない）：共に住まない（true）。伴侶を知覚すると共に住む（true） 成立
T13. 富の閾値を超えた人（y=0.30）：塩像 0→1、立った所 y=0.30（以前は 0.68 に固定） 成立
T18. 霧の反逆者：0.06 の内（300m）でも知覚しない同族は襲わない（知覚 false・襲った false）。20m の同族は襲う（true）。0.09 の内で見ていない W は鎮まらない（反逆 30→30）、襲われて見た V は鎮まる（30→22） 成立
T20. 産む母が頼ると決めた H1（習熟 0.3）と、その場の H2（習熟 0.9）：介助したのは H1（体力 90→88）、H2 は介助していない（90→90。以前なら習熟の最も高い H2） 成立
不成立 0
```

- 「以前なら…」の記述は基準のコードの読みからの記述で、基準のコードをこの状態で走らせてはいない（T1 の「以前の世界の集計の動機」だけは、残した motive をこの状態で呼んだ値）
- T6 で、C に尋ねた時の返り値が false なのは、C が知っている升の数が A の知る数＋TEACH_MORE に足りなかったため（B に教わって A の知る升が増えた後）。迷った所は話されて覚えた
- 弱さ：19（治療の候補の互いの知覚）はソースの確認（T0）だけ。60m の内では霧でも人の目が届く（人の目の距離×霧の縮みが 60m を超える）ため、霧だけでは強制できず、遮蔽（建物・地面）を組む手間をかけていない。T6 の D は「霧の A から見えない」を参考として出しただけで、D に尋ねなかったことは「話した人に D がいない」で確かめた。T3 は種類ごとの上限（APEX_MAX_PER_KIND）の空きを作るため、名簿から既存の特異点獣を外した状態で確かめた
- 1 の出現は、動機（localMotive）を強制した状態で確かめた。出現の乱数の判定から群れが出るまで（spawnPack）は T では通していない（scratchpad で名簿の飢えを1に強制して出現の欄が増えることを見ただけ）

### 既存の配線の構造確認を走らせ直した結果

scripts/emergence/*StructureCheck.ts の 42 本（今回の threatSpace を含む）を 54af193 ですべて走らせた（並列2）。終了コードはすべて0。出力に「不成立」があったもの：

| スクリプト | 不成立の行 | 基準 |
| --- | --- | --- |
| socialRemainderStructureCheck | B1・B3 | 3b0a899〜c16af3f のレポートで基準でも同じ2行が不成立と記録済み |
| threatPerceptionStructureCheck | 「3. 飢えた海の民・記憶の場所は 1200m 先…動いた距離 11.0m」 | 同上（同じ値） |

- 経済・産業の一巡（stage1Economy・landShare・ownDayDecay・venueOwnTime・merchantExchange・workBench・patrol・tertiaryReceiver）、社会・組織（socialOrg）、人型・漏れ4経路、脅威側・社会側の知覚（threatSide・perceptionClosure）、通訳、居合わせ（copresence）、共同体・親族・記録・護衛、材運び、子の留まる目標（childStay・childBodyStay）、親の帰還（familyReturn）、母の位置での出生（familyBirth）ほかは不成立0
- 今回この2件を基準の worktree で走らせ直してはいない（前回までのレポートの記録による）

## 4. 人口・出生・伴侶・仕事など（シード1000 × 3,000 Tick。数字は合否にしない）

runOne.ts の結果（54af193 と基準 46eda50。基準 46eda50 の欄は前回 c16af3f の記録と同じ値だった）。

| 欄 | 基準 46eda50 | 54af193 |
| --- | --- | --- |
| 人間／山の民／海の民（終了時） | 2／30／84 | 0／31／82 |
| 人間の最多 | 2（Family の humanPeakRun は 4） | 7（humanPeakRun 7） |
| 文明紀の終わり（endings）／文明紀（cycle） | 2／3 | 2／2 |
| 出生（Family）／混血出生／人間同士の出生 | 13／12／1 | 22／20／2 |
| 懐胎（実行全体、うち混血） | 13（12） | 23（21） |
| 伴侶の組（終了時）／記録した組 | 3／11 | 2／17 |
| 脅威の数（終了時）／出現・討たれた・退けた | 25／1,211・39・112 | 13／980・0・4 |
| 脅威の種類別の出現（霧狼／鋏鮫／ウツボ／二息ガニ／記憶クラゲ／岩喰い／海竜） | 295／542／120／126／27／—／101 | 280／546／110／0／0／19／25 |
| 脅威による人間の死 | 0 | 1（ウツボ） |
| 亡くなった人間／人間の死因 | 11／age 9・other 2 | 22／age 20・wound 1・other 1 |
| 巣を荒らした（denRaids） | 3 | 12 |
| 狩りに向かった試み（海の民） | 472 | 382 |
| 施設（種類別、終了時）／住まい | bellpost 26・clinic 3／6 | bellpost 20・clinic 2／2 |
| 終了時の職 | salt_scraper 32・minter 15・miner 12 | salt_scraper 28・minter 19・miner 9・artisan 3・forester 1・fisher_hunter 1 |
| 技能の対価あり（職別） | minter 18・miner 1・farmer 9・salt_scraper 6・fisher_hunter 25 | minter 51・farmer 12・fisher_hunter 62・salt_scraper 18・carry 19 |
| 一巡り（WorkReturns） | 1,203 | 1,462 |
| 産業:一巡りを仕上げた（職別） | miner 139・salt_scraper 71・fisher_hunter 63・farmer 55・minter 18・forester 1 | miner 157・fisher_hunter 133・salt_scraper 97・minter 54・farmer 52・forester 6・mercenary 3・aquaculturist 1 |
| 商人が交換した／市の反復 | 0／126（前回の記録） | 0／313 |
| 治療（treated／cured）／未治療 | 869／1／20,668 | 1,019／4／19,981 |
| Tick 時間 busiest1000 中央値／95%／最大（ms、自動生成レポートの値） | 12.56／36.87／78.48 | 11.70／39.70／86.15 |

- 特異点獣（岩喰い・海竜）は基準でも海竜 101 が現れていた。今回、昇格 12 件（欄）、岩喰い 19・海竜 25 が現れた（巣からの出撃）

## 5. 未検証・未接続・未分離・失敗

- 実走0件（未検証）：動機からの出現（1）、獲物の体（2）、落ちた荷の気づいて拾う経路（8。傷んだ3件だけ実走）、道を教わる（21）と危ない升の伝わり（6）、救助の声（7）、伴侶の住まいへの同居（10）、塩像の置き場所（13）、介助（20）、治療の互いの知覚で候補から外す経路（19）。構造確認は強制した状態の確認で、実走の事例ではない。19 はソースの確認だけ
- 未分離：基準と今回で世界の歩みが早い時期から違う（出現の動機・獲物の体・巣・反逆者・治療の候補などが同時に変わった）。出生・懐胎・人間の最多・死・職・一巡りの差が、今回の置き換えのどれから来たかは分けて測っていない（未分離）。推測で割り振らない。脅威の種類別の出現の差（二息ガニ・記憶クラゲが0）は、上の 2 の読みのとおり動機の入力が局所になったことと対応するが、そのほかの欄への波及は分けていない
- 未接続（置き換えず残した）：1 節の「脅威・空間の塊で、今回の後に分類Aとして残る項目」のとおり
- 触っていない（指示で対象外）：情報・学習（Languages の tick%40==11 を含む）、個体モデルの塊、社会・組織で残した項目の再設計、「今回入れないこと」の各項目（新生児の初期満腹70、受胎距離、住まい材・疲労、moveIn、取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity の距離、biome、第2・第3段階、値調整、4シード×8,000 Tick、見た目・手動確認、Node/Chromium差の調査）。既存の値は変えていない（APEX_MIN_TOLD と learnWay の「知っている升の多い人を選ぶ」比較は経路ごと外した）
- 失敗：型チェックの既存3件（基準と同じ）。構造確認の既存の不成立3行（前回までの記録と同じ）。作業中の型チェックの新しい指摘5件（コミット前に直した）。構造確認の初回の実行で3件不成立（T2b・T3・T5。強制した状態の組み方の誤り：脅威の動ける高さの外に置いた・獣の寿命を超えた生まれ・対策の届く距離の外に置いた）が出たので、状態の組み方を直して走らせ直した（src は変えていない）。それ以外のコマンドの失敗はなし
