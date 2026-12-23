# 時間尺度の全面変換（件1）の実装と測定。早送り（件2）は適応的な刻みを未接続で停止

- 指示: 2026-12-24 Muse の追指示（停止報告 0c5d320 への回答）
- 基準コミット: 0c5d320（origin/main と一致を確認）
- 実装コミット: c53dc4b
- 作業ブランチ: main（開始時のチェックアウトは claude/happy-cerf-hzb0i8＝ccf2a6c、origin/main の祖先。main に切り替えた）
- 未コミット変更・競合: なし
- 変更ファイル: 52（新規は src/data/timeScale.ts、src/models/SkyClock.ts、src/models/AgentMotion.ts、scripts/timescale/ の5本）
- 型チェック（`tsc --noEmit -p .`）: 失敗。基準にもとからある3件だけ（scripts/emergence/socialRemainderStructureCheck.ts）
- ビルド（`vite build`）: 成功（dist/assets/index-XLXVKAsd.js 1,508.21 kB）
- 実行環境: CPU 4。指示の担当（Sonnet 本体＋Opus アドバイザ）の分担は行わず、1つのセッションで実装した

## 1. 先に知らせること

1. **件2の適応的な早送りは実装していない。** 静けさの条件 (a)〜(e) の本文は前指示 `claude-cloud-instruction-6c0549c.md` にあり、このセッションにもリポジトリにも無い（全ファイルと git 履歴を検索）。条件を推測で作らず止めた。固定の粗い刻みで進める土台までは入っている（5章）。
2. **前指示の変換表も読めていない。** (a) に入れたのは、追指示と停止報告に値が書かれている項目だけ。表にだけ値がある項目は (b) で扱っている可能性がある。
3. **毎 Tick 進むのは、移動・脅威の移動と命中・身体の連続の率の一部だけ。** 判断・相互作用・社会・環境は暦360秒ごとに1回進む（以下「拍」。`state.tick` は拍を数え、動作の Tick は `state.motionTick`）。全処理を毎 Tick の率に書き直してはいない。
4. **海の民は5日で 110 → 180人に増えた**（刻み60秒の参考測定）。湧く間隔は (b) で 320拍のまま、寿命は平均100年になり、寿命による死がこの期間に起きないため。補正はしていない。
5. 人間側（懐胎・新生児・人間の身体の率）は、式と定数だけの確認。**行動レベルでは未確認。**

## 2. 時計の置き方

| 時計 | 単位 | 進むもの |
| --- | --- | --- |
| 動作 | 1 Tick = 1秒。`engine.step()` 1回 | 個体と脅威の移動 |
| 暦 | 1日 = 86,400暦秒、1年 = 365日。1 Tick で「一日の早さ」だけ進む（既定 1、画面で ×1・×2・×6・×24） | 下のすべて |
| 拍 | 暦360秒（240拍 = 1日） | 判断・相互作用・社会・環境 |

候補：①全処理を毎 Tick の率に書き直す、②移動と連続の率だけ毎 Tick・他は360秒ごと。②を選んだ。社会のリズム 240 Tick を暦の1日と読むと旧 1 Tick がちょうど360秒で、その周期の値を変えずに実期間を保て、確率・回数の処理の意味も変わらないため。代償として、判断・知覚・死の判定は最大6分遅れる。

## 3. 適用した変換

### (a) 値が指示に書かれている項目

| 項目 | 場所 | 値 |
| --- | --- | --- |
| 寿命 | WorldAgent.lifespanOf、LIFESPAN_YEARS | 山 17.14〜22.86年、人間 49.41〜70.59年、海 85.71〜114.29年 |
| 懐胎／出産後の間隔 | HUMAN_GESTATION_TICKS／HUMAN_BIRTH_COOLDOWN | 0.75年／2年。異種も同じ値（旧 34・70） |
| 戦乱期の定数（未使用のまま） | *_WAR* | 懐胎 ×2.0、間隔 ×2.4 |
| 新生児の脆弱期 | Medicine.checkNewborns | 28日。等号をやめ「28日以上かつ未判定」で1回だけ判定 |
| 独り立ち | Family.independenceAge | 3年 × (線 ÷ 0.2)、1.8〜4.8年 |
| 比率 0.2／0.6／0.8／0.88 | 変更なし | 新寿命へそのまま |
| 身体の押し | BODY_PUSH、BODY_PUSH_SALTED | 0.0000328／0.0000175（× speedFactor）。減衰 0.84／Tick |
| 塩化 | AgentMotion.advanceBody | 0.85／拍 → 満塩 11.76時間の浸漬 |
| 伴侶の忘却 | BOND_FADE_TICKS | 1,000拍 = 4.17日 |
| 原型→人型 | PROTOTYPE_TICKS | 30拍 = 3時間 |
| 脅威の命中 | ThreatSystem.moveThreats | 毎 Tick 接触を見て、脅威ごとに360秒に1回まで |
| 遺物の耐久 | 変更なし | 1,400／1,000 |
| 太陽・季節・月齢 | SkyClock | 高度 = 70·cos(時角) − 10 + 25·cos(夏至からの通日)。月齢 29.53日 |

太陽の式は、描画にあった `70·cos−10` に季節の ±25° を足したもの。気温（粗い層の昼夜、曝露の夜）は高度 0°、月明かりの判定は −6° で分ける。

### (b) 実期間を保った項目と、読んだ周期

- **生活日 40（旧 1 Tick = 6拍）**：FOOD_DAY_TICKS（240拍）と、そこから導く全項目（食料値の減り、腐敗、台帳、商い、場所の薄れなど）。ECOLOGY_MACRO_TICK（60拍。成長・分解・捕食・脅威の出現の間隔）。JOB_REVIEW_INTERVAL、FEED_INTERVAL、CARE_INTERVAL（衣）、MissionSystem の見直し・行き詰まり・期限・制作・ログの間隔、GATHER_TICKS、滋養の増減、捕食獣の寿命と昇格の年齢、学習の窓 decay・den・beast_talk は ×6。FAMINE_ENERGY_DAMAGE、HUNGER_NOISE、GATHER_EFFORT、採集の体力、RAW_DECAY_PER_TICK、EXCRETA_PER_TICK は ÷6。
- **旧い暦 12（旧 1 Tick = 20拍）**：注釈が「1 tick = 2時間」で期間を書いている項目。SUPPLY_CYCLE_TICKS（漁・牧畜 12時間、農・養殖 1日、商い 2日）、学習の窓 wound・salt・mist・hunger（3日・5日・5日・4日）は ×20。砂絵と紙・木札の傷み、踏み跡の戻り（約29日で半減）は ÷20。
- **社会のリズム 240（旧 1 Tick = 1拍）**：上に無いもの。値は変えていない。主な定数は8章。注釈から周期が決められないものも、ここに入れた。

### 動作の時計で、値が指示に無いもの

- 脅威（def.speed）・隊商・伴侶の保持・間合い・W の接近は、身体との速さの比を保って同じ比（0.0000328 ÷ 0.0045）で直した。候補は「÷360 で期間を保つ」。そちらは身体に対して脅威と隊商が約2.6倍遅くなる。

### (c)・対応物なし

- 信号・採食の競合基準、身体の渇き：回答5のとおり作らない。
- 植生の被覆層、植生再生の全升再走査：正本に無い。代わりにプロファイルを7章に置く。

## 4. 判断事項

1. 塩化は浸漬の期間（11.8時間）で読んだ。
2. 異種の懐胎・間隔は人間の値へ一本化した。
3. 新生児の脆弱期は28日とした。
4. 速さの定常は押しの5.25倍で、0.0000328 × 5.25 × 6,100m = 1.050 m/秒（計算値）。見込みの 1.25 には寄せていない。
5. 移動は動作の時計、睡眠・夜の回復・故郷の休息・基本代謝は暦（社会のリズム）、食料値と飢えの削れは暦（生活日）に分けた。体力の減りと食料の減りは周期が違うので、両者の比は変換前と変わる。
6. 民の昼夜の行動は社会のリズムのまま。太陽高度への付け替えは残した。社会の昼（5.3〜14.9時）と日の出入りはずれている。
7. **霧律は月齢でなく社会のリズム（1日1回）に残した。** 変換前は月齢も霧律も同じ240 Tick で、霧は月齢の式から出ていた。月齢に付けると濃霧が約30日に1度になり、霧を食べる山の民の食料が半月ほど途切れる。候補は「月齢に付ける」。
8. 潮律（行動・水際）は半日のまま、振幅だけ29.53日の月齢で変わる。創世は1月1日0時・上弦（旧 Tick 0 の月齢と同じ）なので、初日の振幅は小さい。
9. 学習の窓の上限（旧960）は、窓を読んだ周期で同じ長さにした。

## 5. 件2（早送り）の状態

- 実装済み：`periodicDue`（番の数が刻み幅によらない）、`step(ticks)`（移動は力を一定とみなした閉じた式、連続の率は dt 倍）。粗い層（CoarseField）・社会・環境は拍で進むので、刻み幅の影響を受けない。
- 未接続：適応的な刻み幅（1→4→16→60秒）と静けさの条件。画面・ViewModel は通常の刻み（1）だけを使う。
- 「件2の変更前後でビット同一」は、件2が未完了なので判定対象が無い。通常モードの基準は6章のフィンガープリント。
- 粗い刻みで近似になるもの：移動の力（刻みの間は一定）、脅威の歩みと接触（刻みの終わりだけ判定するため、命中の間隔が伸びうる）、水・霧への曝露（刻みの初めの場所で判定）。
- 刻み幅の対象外（常に拍ごと）：判断、W の伝播、伴侶の蓄積、繁殖、食事、病と治療、生態系、脅威の出現と目標、組織・領域・商い・学習・記録、隊商、粗い層、年代記、履歴の標本。

## 6. 検証結果

**スモーク**（`tsx scripts/timescale/smoke.ts`）：38項目すべて目標の範囲内。

- 南中高度 85.00°／35.00°、昼の長さ 13.65／8.02時間、新月の間隔 29.53日、潮位振幅 上弦 0.4・満月 1・新月 1
- 季節 春 59〜、夏 151〜242、秋 243〜333
- 寿命 各20万回：山 20.00年（17.14〜22.86）、人間 60.02年（49.41〜70.59）、海 99.99年（85.71〜114.29）

**1日の行動**（seed 1000 × 86,400 Tick、全機能ON、刻み1）を2回：

| Tick | 山 | 海 | 人間 | フィンガープリント（2回とも同じ） |
| --- | --- | --- | --- | --- |
| 21,600 | 110 | 116 | 0 | 39b027304fa104b2 |
| 43,200 | 110 | 123 | 0 | 87949593a56e189f |
| 64,800 | 113 | 129 | 0 | 9a6951b9c3e9fba7 |
| 86,400 | 118 | 136 | 0 | 8b0ee0930f126d3a |

- エラー 0、暦はちょうど 86,400秒（1日・240拍）、死亡 0、新しく現れた 34。
- 変換前の最初の 240 Tick（同じ1日のリズム）の終わりも 118／136 だった。
- 傷 20件（すべて山の民）、同じ脅威の傷の間隔の最小 360秒。
- 体力／食料値の平均：山 69.1／70.9、海 91.8／71.4（変換前の 240 Tick 後は 山 38／74、海 63／73）。
- フィンガープリントは全個体と脅威の座標・身体・年齢・W の 64bit ハッシュ。世界の場・記録・組織は含まない。

移動の日内リズム（1人あたり。時は社会のリズムの位置）：

| | 変換前 m／Tick（1日目） | 変換後 m／秒 |
| --- | --- | --- |
| 山の民の多い時 | 9時 92、10時 112、11時 63、15〜17時 77〜80 | 9時 0.59、15時 0.69、16時 0.44 |
| 山の民の少ない時 | 3〜8時 6〜8 | 1〜8時 0.001 |
| 海の民の多い時 | 15〜16時 118〜119、21〜23時 76〜110 | 15時 0.55、21時 0.52 |
| 海の民の少ない時 | 1〜3時 13〜25 | 0.001〜0.013 |

動きの多い時刻の位置は変換前と同じ。変換後は歩きが1時間ほどで終わり、着いた後の動きがほぼ無い。

**固定の刻みとの比較（参考。適応的な早送りではない）**：1日窓、同じシード。

| 刻み | 人口（山／海） | 現れた／死亡 | 傷（海／山） | フィンガープリント |
| --- | --- | --- | --- | --- |
| 1 | 118／136 | 34／0 | 0／20 | 8b0ee0930f126d3a |
| 4 | 118／136 | 34／0 | 33／11 | 56702da614533c97 |
| 16 | 118／136 | 34／0 | 5／1 | d03f5ba98bc91654（2回とも同じ） |
| 60 | 118／136 | 34／0 | 32／3 | 2e5887a8c7340519 |

人口の差は 0%。死亡はどれも 0 なので、死亡の許容差はこの窓では確かめられていない。傷の数は刻みによって大きく違う。

**5日間（刻み60、参考）**：山 110→110、海 110→180、現れた 124、死亡 山47・海7。体力の平均 山 40.8・海 64.5。エラー 0。

**既存の構造確認**（scripts/emergence/*StructureCheck.ts 70本を変換前後で実行）：基準でも不成立のものを除き、新しい不成立が出た。中身を見たものの原因は次の3つ。

- 1回の相互作用の呼び出しで座標が動く前提：移動は `moveAgent`・`moveThreats` に分かれた（attention、childBodyStay、childStay、copresence、threatPerception、threatSide、wGuessForce）
- 旧い Tick の直書き（40、34、昇格の年齢など）：familyBirth、threatSpace、venueOwnTime
- `step()` 1回を旧 1 Tick とみなす準備：tertiaryReceiver、stage1Economy の P2（`step(360)` に替えると成立）

スクリプトは直していない。crystal の C8（別シードが「不成立」）は基準側が時間切れで比べられず、原因も未確認。scripts/ の測定スクリプトのうち `step()` の回数で期間を決めるものは、今は 1/360 の期間になる。`verify:sim` は実行していない。

**画面**：再生と「一日の早さ」の切り替えを確認。コンソールエラー 0。3D 表示は未確認。

## 7. スループットとプロファイル

| 条件（測定なし、21,600 Tick） | Tick／秒 |
| --- | --- |
| 変換後 刻み 1 | 1,346〜1,653 |
| 刻み 4／16／60 | 4,690／11,692／16,344 |

変換前は約 85〜88 Tick／秒（停止報告）。ただし変換前の 1 Tick は今の1拍に当たるので、直接の比較はできない。

CPU の自己時間（刻み1、起動込み）：moveAgent 62.0%、engine.move 6.2%、GeoGrid.nearestFrom 4.6%、GeoGrid.openSwell 2.3%、advanceBody 1.6%。ほかの個別の処理は1%未満（起動・GC を除く）。moveAgent の内訳は取っていない。

## 8. 社会のリズムで読み、値を変えていない主な定数

定数の宣言から機械的に拾った一覧。式の中の直書き（夜の回復 0.35 など）は含まない。MissionSystem の「見直しごと」の値は、見直しの間隔が生活日の側なので、実際の速さは生活日で決まる。

- data/conflictsAndCommunities.ts: CONFLICT_CHECK_INTERVAL 20、GRUDGE_BASE_TICKS 190、COMMUNITY_REVIEW_INTERVAL 100
- data/decomposerConstants.ts: TURBID_NOISE_PER_TICK 0.3、TURBID_SALT_PER_TICK 0.08、FRAGMENT_TICKS_PER_RETENTION 100、DEATH_ZONE_KEEP_TICKS 6000
- data/organizations.ts: ORGANIZATION_REVIEW_INTERVAL 100、CONVERT_PER_REVIEW 2
- data/territories.ts: TERRITORY_REVIEW_INTERVAL 50、RUIN_LIFETIME 3000、CENTER_DRIFT 0.25
- data/threats.ts: CRAB_GRAB_PER_TICK 0.12
- data/worldConstants.ts: REMNANT_ENDURANCE 1400、IMMORTAL_ENDURANCE 1000、REDIFF_PULL_BASE 0.004、FRONT_ENERGY_LOSS 0.21、FRONT_NOISE_GAIN 0.08、CRAFT_PROGRESS_PER_TICK 0.05、TIDAL_VEIN_RATE 0.08、MIST_CONDENSATION 0.14、VEIN_TIDAL_EROSION 0.08
- engine/BeastTalk.ts: TALK_INTERVAL 8、LEARN_TAUGHT 0.12
- engine/BeliefSystem.ts: MISSION_TICKS 60、CODIFY_TICKS 30、REVIEW_TICKS 10、INCURSION_DRIFT 0.03
- engine/Carrying.ts: REVIEW_TICKS 5、CARRY_STAY 16、MARKET_STAY 12、SUPPLY_STAY 6
- engine/CivilizationSystem.ts: CIV_REVIEW_INTERVAL 100
- engine/CommunityPatterns.ts: BUD_REVIEW_TICKS 20、LOG_INTERVAL 300
- engine/ConceptEmergence.ts: CONCEPT_REVIEW 50、TRIAL_TICKS 300、COOLDOWN_TICKS 600、CARE_DAY_INTERVAL 20、MARK_GUARD_TICKS 12、ORPHAN_FADE_TICKS 600
- engine/ConflictAndCommunityEngine.ts: CONFLICT_LOG_INTERVAL 120
- engine/Construction.ts: REVIEW_TICKS 20
- engine/DesireWealth.ts: LOAN_TICKS 200
- engine/Desires.ts: DESIRE_REVIEW_TICKS 20、ADAPTATION 0.05、GOAL_TICKS 160、IMMERSE_MASTERY_GAIN 0.03、JOURNEY_TICKS 60
- engine/EraObserver.ts: ERA_REVIEW_TICKS 50
- engine/Exposure.ts: EXPOSURE_INTERVAL 4、EXPOSURE_DAMAGE 0.25、STRAIN_FAILURE 8、CLOTHING_WEAR 0.0006
- engine/Family.ts: REVIEW_TICKS 40、SAMPLE_TICKS 50
- engine/Gatherings.ts: REVIEW_TICKS 20、REST_TICKS 120
- engine/GreatCrystal.ts: SYNC_INTERVAL 20
- engine/Grievance.ts: REVIEW_TICKS 10、FADE_PER_REVIEW 0.015、W3_DRIFT 0.006、REBELLION_PER_REVIEW 3
- engine/Harvesting.ts: ARMOR_WEAR 0.004、SHOES_WEAR 0.006、COLDWEAR_WEAR 0.003
- engine/InformationPropagation.ts: SPEAK_INTERVAL 4
- engine/InformationSituations.ts: THREAT_RESIGHT_TICKS 6
- engine/Inheritance.ts: ESTATE_SCAN_TICKS 5
- engine/InstitutionExpectation.ts: FADE_TICKS 900、USE_GAIN 0.35、WATCH_GAIN 0.15
- engine/JobDemand.ts: NOTE_FADE_TICKS 600、DEDUPE_TICKS 12、NOTE_EXPIRE_V 0.05
- engine/LearningCountermeasures.ts: SHELTER_WINDOWS 2、COMMIT_WINDOWS 3
- engine/LearningCycle.ts: SETTLE_WINDOWS 3、CURE_EPOCH_TICKS 1500、FAILURE_KEEP_TICKS 1500、HUNGER_REVIEW 10
- engine/LearningExchange.ts: VERDICT_LIFETIME 400
- engine/MateBonds.ts: BOND_FADE_TICKS 1000、STRAIN_RATE 0.004、STRAIN_LIMIT 1
- engine/Medicine.ts: CARE_INTERVAL 5、WOUND_RECENT_TICKS 60
- engine/NativeConcepts.ts: GATHER_REST 15
- engine/NativeProblems.ts: NATIVE_LATE_LIFE 0.88、SHED_BLOCK_MEMORY 60、NATIVE_REVIEW 10
- engine/OrganizationSystem.ts: INCIDENT_DRIFT 0.04、TRADE_DRIFT 0.01、MEMORY_DRIFT 0.1、WEARY_DRIFT 0.08
- engine/PopulationCarryingCapacity.ts: HUNGER_NOISE_SATIETY 30
- engine/QuestBoard.ts: EXPIRED_POSTER_GRIEVANCE 5
- engine/RecordedMedia.ts: RECORD_URGE_RATE 0.08、RECORD_LOG_INTERVAL 200
- engine/Relations.ts: FADE_TICKS 600、CONTACT_W_RATE 0.004
- engine/Renown.ts: FORGET_TICKS 600、RENOWN_REVIEW_TICKS 20、EXPECTATION_IDLE_TICKS 200
- engine/Skills.ts: WORK_TAU 50、WORK_ROUND 12
- engine/SocietySystem.ts: QUEST_REVIEW_INTERVAL 20、GATHER_WORK_TICKS 6、CARAVAN_LOSS_PER_TICK 0.05
- engine/SpeakerTrust.ts: SUPPORT_GAIN 0.15、CONFIRM_GAIN 0.3、CHECK_INTERVAL 4
- engine/ThreatSystem.ts: LOG_INTERVAL 200
- engine/WorkReturns.ts: DEFAULT_ROUND_TICKS 12
- engine/WorldObjects.ts: OBJECT_ENDURANCE 1400、OBJECT_REVIEW_TICKS 10、STORY_PULL_RATE 0.002
- engine/space/CaveIns.ts: CRAWL_USE 0.3、THINK_INTERVAL 12、CALL_INTERVAL 4、RESCUE_TICKS 60、CHANCE_INTERVAL 12
- engine/space/CaveOmens.ts: CHANCE_INTERVAL 12、SHORE_GAIN 0.4
- engine/space/Fatigue.ts: INTERVAL 10、CHANCE_INTERVAL 60、TOOL_USE 18
- engine/space/Ground.ts: TREAD 0.012
- engine/space/PlacePackets.ts: IDLE_INTERVAL 12、SYNC_INTERVAL 20、PIT_FILL 0.0012
- engine/space/Sight.ts: LOOK_INTERVAL 6
- engine/space/SightChoices.ts: CROWD_FRESH 12
- engine/space/SocialPackets.ts: INTERVAL 120、HAZARD_MEMORY 480
- engine/space/SpaceSystem.ts: REFRESH_INTERVAL 20、WAYMARK_LIFE 1500
- engine/space/SpatialCountermeasures.ts: KEEP_WINDOWS 3
- engine/space/SpatialEvents.ts: JOSTLE_WIND 0.12、DROP_LIFE 60
- engine/space/SpatialMovement.ts: STRAY_RATE 0.35、STRAY_RECOVERY 0.15、ASTRAY_TICKS 8、FATIGUE 0.12
- engine/space/ThreatDens.ts: SORTIE_CHANCE 0.03、SORTIE_HUNGER 0.35、RAID_MEMORY 360、SHUN_TICKS 2000、CHANCE_INTERVAL 12
- models/AgentBehavior.ts: HOME_REST_ENERGY 0.18
- models/AgentInteraction.ts: HUMAN_W_TRANSFER 0.0001
- models/BandStages.ts: HIGHLANDER_MIST_DRIFT 0.1、HIGHLANDER_MIST_RECOVERY 0.03
- models/HumanBehavior.ts: HOME_REST_NEAR 0.05、DIG_PER_TICK 1
- models/NascentBody.ts: PROTOTYPE_TICKS 30、AWARENESS_RATE 0.03、CONSCIOUS_LINGER 70

## 9. 決めてほしいこと

1. 静けさの条件 (a)〜(e) の本文。あわせて前指示の全文（変換表と注意点）。あれば件2を完成させ、(a) の漏れを照合できる。
2. 海・山の民の湧く間隔（320拍）を、延びた寿命に対してどう置くか。
3. 霧律を社会のリズムに残したままでよいか（4章の7）。

## 10. 未確認

- 人間の懐胎・出産・新生児・独り立ち・塩化・食事の、行動としての動き
- 5日を超える人口の推移、季節の変わり目、大潮の時の潮汐と行動
- 「一日の早さ」が 1 以外の時の長い実行（360 を超えると命中は1 Tick に1回までになる）
- 既存の構造確認と測定スクリプトの、新しい時計への付け替え
