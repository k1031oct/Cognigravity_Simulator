# 創発測定・制度予期・空間索引の修正 測定（5c40320）

- 指示書: docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md（前指示 docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md）
- 実行した条件: main
- 基準コード: e48e8980e428c2ced05a2c491bb2dc5099864e78
- 対象コミット: 5c40320a7c43736dc142f11be822995cf8a646cb（作業ツリーの src・scripts の変更 なし）
- 変更ファイル（基準から）: scripts/emergence/baseRun.ts、scripts/emergence/emergenceReport.mjs、scripts/emergence/gridCheck.ts、scripts/emergence/runOne.ts、src/data/jobProducts.ts、src/engine/Carrying.ts、src/engine/ConceptEmergence.ts、src/engine/ConceptSpread.ts、src/engine/EmergenceMeter.ts、src/engine/FateAndMortalityProcessor.ts、src/engine/IndustrySupplyChainEngine.ts、src/engine/InformationPropagation.ts、src/engine/InstitutionExpectation.ts、src/engine/JobAssignment.ts、src/engine/Languages.ts、src/engine/Mechanisms.ts、src/engine/Medicine.ts、src/engine/MissionSystem.ts、src/engine/NativeConcepts.ts、src/engine/OrganizationSystem.ts、src/engine/PlayerCharacters.ts、src/engine/RecordedMedia.ts、src/engine/SimulationEngine.ts、src/engine/Skills.ts、src/engine/SocialInstitutions.ts、src/engine/SpeakerTrust.ts、src/engine/Trade.ts、src/engine/TradeLedger.ts、src/engine/Venues.ts、src/engine/WorkReturns.ts、src/engine/WorldLifecycleProcesses.ts、src/engine/WorldProcesses.ts、src/engine/space/Sight.ts、src/models/AgentInteraction.ts、src/models/ExpectationTypes.ts、src/models/HumanBehavior.ts、src/models/InformationTypes.ts、src/models/RelationTypes.ts、src/models/SkillTypes.ts、src/models/WorldAgent.ts、src/models/WorldState.ts、src/utils/spatialGrid.ts
- 型チェック: 成功
- 実行環境: Node v22.23.5、CPU 4（Intel(R) Xeon(R) Processor @ 2.10GHz）、メモリ 15.7GB、並列度 2
- 所要時間（全体）: 1133秒

## 基準・前レポート・今回の主要数字（各シード × 8,000 Tick、三機構すべて有効）

- 基準: e48e8980e428c2ced05a2c491bb2dc5099864e78（同じ環境で測った値。reports/2026-12-14-a21c826-emergence-fix-grid-base.md の base 条件から写した）
- 前レポート: b8f31c3（reports/2026-12-14-0dc0c58-emergence.md。表から読んだ値。）
- 今回: 5c40320

| シード | 出所 | 人間 | 山の民 | 海の民 | 人間の最多 | 世界の終わり | 施設 | 住まい | 概念 試み/命名 | 協定 成立/破棄 | 通訳 | 仲介 会話/売買 | 裁き | 免許料 | 無免許 | 民兵 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 基準 e48e898 | 275 | 36 | 86 | 402 | 0 | 27 | 291 | 1822/50 | 14/9 | 0 | 0/0 | 309 | 0 | 0 | 196 |
| 1000 | 前 b8f31c3 | 374 | 38 | 91 | 437 | 0 | 25 | 384 | 1737/45 | 17/5 | 10 | 0/112 | 230 | 0 | 0 | 114 |
| 1000 | 今回 5c40320 | 404 | 38 | 84 | 404 | 0 | 23 | 408 | 1685/47 | 14/8 | 6 | 0/140 | 228 | 0 | 0 | 61 |
| 1148 | 基準 e48e898 | 142 | 31 | 89 | 194 | 0 | 22 | 156 | 1694/31 | 3/1 | 1 | 0/9 | 45 | 0 | 0 | 19 |
| 1148 | 前 b8f31c3 | 296 | 34 | 89 | 389 | 0 | 18 | 310 | 1817/51 | 8/7 | 11 | 3/184 | 319 | 0 | 1 | 104 |
| 1148 | 今回 5c40320 | 295 | 38 | 91 | 423 | 0 | 23 | 312 | 1812/44 | 10/9 | 17 | 7/399 | 412 | 0 | 1 | 95 |
| 1296 | 基準 e48e898 | 245 | 36 | 87 | 260 | 0 | 19 | 253 | 1694/46 | 3/3 | 3 | 0/42 | 90 | 0 | 0 | 61 |
| 1296 | 前 b8f31c3 | 430 | 39 | 93 | 442 | 1 | 22 | 444 | 1796/46 | 16/8 | 2 | 0/26 | 239 | 7.68 | 4 | 97 |
| 1296 | 今回 5c40320 | 232 | 39 | 89 | 283 | 1 | 20 | 239 | 1761/34 | 4/3 | 10 | 2/93 | 231 | 0 | 0 | 54 |
| 1333 | 基準 e48e898 | 4 | 32 | 78 | 14 | 2 | 15 | 13 | 1642/25 | 0/0 | 0 | 0/0 | 5 | 0 | 0 | 0 |
| 1333 | 前 b8f31c3 | 315 | 38 | 86 | 368 | 0 | 24 | 323 | 1781/55 | 17/7 | 10 | 4/253 | 362 | 0 | 0 | 153 |
| 1333 | 今回 5c40320 | 246 | 39 | 90 | 424 | 0 | 32 | 255 | 1786/52 | 14/10 | 8 | 3/103 | 372 | 0 | 0 | 178 |

### 成熟した世界の Tick 時間（基準と今回、同じ環境）

| シード | 出所 | 区間 | 中央値ms | 95%ms | 最大ms | 人口 最小/平均/最大 | 所要秒 | メモリMB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 基準 e48e898 | t6000_7000（6001〜7000） | 117.20 | 172.34 | 276.42 | 420/457/517 | 502 | 263 |
| 1000 | 基準 e48e898 | busiest1000（6831〜7830） | 140.56 | 212.86 | 396.96 | 463/489/529 | 502 | 263 |
| 1000 | 今回 5c40320 | t6000_7000（6001〜7000） | 43.77 | 74.58 | 107.06 | 243/314/404 | 329 | 267 |
| 1000 | 今回 5c40320 | busiest1000（7001〜8000） | 97.29 | 155.96 | 229.54 | 363/435/527 | 329 | 267 |
| 1148 | 基準 e48e898 | t6000_7000（6001〜7000） | 31.45 | 56.67 | 110.57 | 210/253/315 | 115 | 256 |
| 1148 | 基準 e48e898 | busiest1000（6713〜7712） | 35.84 | 54.87 | 79.60 | 227/269/300 | 115 | 256 |
| 1148 | 今回 5c40320 | t6000_7000（6001〜7000） | 137.22 | 193.91 | 302.12 | 438/485/554 | 602 | 250 |
| 1148 | 今回 5c40320 | busiest1000（5914〜6913） | 139.90 | 196.88 | 302.12 | 442/489/554 | 602 | 250 |
| 1296 | 基準 e48e898 | t6000_7000（6001〜7000） | 37.99 | 67.99 | 105.97 | 213/294/381 | 154 | 345 |
| 1296 | 基準 e48e898 | busiest1000（6422〜7421） | 51.28 | 81.64 | 157.88 | 282/330/383 | 154 | 345 |
| 1296 | 今回 5c40320 | t6000_7000（6001〜7000） | 57.26 | 75.70 | 110.90 | 319/344/386 | 294 | 252 |
| 1296 | 今回 5c40320 | busiest1000（5093〜6092） | 69.90 | 106.41 | 159.95 | 350/378/413 | 294 | 252 |
| 1333 | 基準 e48e898 | t6000_7000（6001〜7000） | 7.78 | 14.25 | 27.31 | 110/126/140 | 58 | 259 |
| 1333 | 基準 e48e898 | busiest1000（1〜1000） | 7.59 | 23.18 | 86.15 | 83/171/257 | 58 | 259 |
| 1333 | 今回 5c40320 | t6000_7000（6001〜7000） | 119.07 | 172.97 | 273.56 | 408/475/526 | 530 | 315 |
| 1333 | 今回 5c40320 | busiest1000（5943〜6942） | 120.26 | 172.97 | 273.56 | 446/477/526 | 530 | 315 |

- 基準と今回は世界の歩みが違うので、同じ区間でも人口が違う。人口の欄を並べて出す。

## 本測定（4シード × 8000 Tick、三機構すべて有効）

| シード | 条件 | Tick | 人間 | 山の民 | 海の民 | 人間の最多 | 世界の終わり | 施設 | 住まい | 概念 試み/命名 | 協定 成立/破棄 | 通訳 | 仲介 会話/売買 | 裁き | 科料 | 免許料 | 無免許 | 民兵 | 所要秒 | メモリMB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 三機構すべて有効 | 8000 | 404 | 38 | 84 | 404 | 0 | 23 | 408 | 1685/47 | 14/8 | 6 | 0/140 | 228 | 78.92 | 0 | 0 | 61 | 329 | 267 |
| 1148 | 三機構すべて有効 | 8000 | 295 | 38 | 91 | 423 | 0 | 23 | 312 | 1812/44 | 10/9 | 17 | 7/399 | 412 | 124.24 | 0 | 1 | 95 | 602 | 250 |
| 1296 | 三機構すべて有効 | 8000 | 232 | 39 | 89 | 283 | 1 | 20 | 239 | 1761/34 | 4/3 | 10 | 2/93 | 231 | 71.21 | 0 | 0 | 54 | 294 | 252 |
| 1333 | 三機構すべて有効 | 8000 | 246 | 39 | 90 | 424 | 0 | 32 | 255 | 1786/52 | 14/10 | 8 | 3/103 | 372 | 108.35 | 0 | 0 | 178 | 530 | 315 |

### 創発測定器（制度別）

| シード | 条件 | 制度 | 反復 | 反復率/1000Tick | 異なる利用者 | 異なる担い手 | 対価あり | 対価なし | 対価合計 | 最初 | 最後 | 持続 | 世代越えの反復 | ラベルのTick | ラベル前の反復 | 反作用 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | market | 29935 | 3741.88 | 4668 | 5757 | 29935 | 0 | 11215.20 | 139 | 8000 | 7861 | 28664 | 1463 | 1172 | 0 |
| 1000 | all | workshop | 1695 | 211.88 | 1578 | 858 | 1695 | 0 | 5917.07 | 613 | 8000 | 7387 | 1688 | 1583 | 13 | 0 |
| 1000 | all | interpret | 140 | 17.50 | 193 | 20 | 140 | 0 | 39.74 | 1806 | 7934 | 6128 | 135 | 2115 | 10 | unpaid 7 |
| 1000 | all | trial | 228 | 28.50 | 214 | 71 | 222 | 6 | 78.92 | 300 | 8000 | 7700 | 225 | n/a（名前の付く仕組みがない） | 228 | unresolved 14、refused 1 |
| 1000 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 1000 | all | concept | 3894 | 486.75 | 1940 | 413 | 0 | 0 | 0 | 295 | 8000 | 7705 | 2432 | 854 | 31 | 0 |
| 1000 | all | pact | 2451 | 306.38 | 1030 | 14 | 2451 | 0 | 839.37 | 1979 | 8000 | 6021 | 2212 | 1977 | 0 | violation 46、broken 8 |
| 1000 | all | militia | 61 | 7.63 | 60 | 0 | 0 | 0 | 0 | 3300 | 8000 | 4700 | 48 | n/a（名前の付く仕組みがない） | 61 | 0 |
| 1148 | all | market | 37086 | 4635.75 | 6196 | 7212 | 37086 | 0 | 18130.92 | 111 | 8000 | 7889 | 35755 | 2223 | 1991 | 0 |
| 1148 | all | workshop | 2448 | 306 | 2306 | 1241 | 2448 | 0 | 8979.95 | 653 | 7999 | 7346 | 2420 | 2263 | 36 | 0 |
| 1148 | all | interpret | 406 | 50.75 | 494 | 26 | 406 | 0 | 127.60 | 1935 | 7967 | 6032 | 405 | 2494 | 6 | unpaid 12 |
| 1148 | all | trial | 412 | 51.50 | 385 | 110 | 410 | 2 | 124.24 | 400 | 8000 | 7600 | 403 | n/a（名前の付く仕組みがない） | 412 | unresolved 10 |
| 1148 | all | license | 1 | 0.13 | 1 | 1 | 0 | 1 | 0 | 300 | 300 | 0 | 0 | n/a（名前の付く仕組みがない） | 1 | unlicensed 1 |
| 1148 | all | concept | 3285 | 410.63 | 1869 | 447 | 0 | 0 | 0 | 160 | 8000 | 7840 | 2181 | 736 | 35 | 0 |
| 1148 | all | pact | 2670 | 333.75 | 1220 | 10 | 2670 | 0 | 1223.73 | 2258 | 7838 | 5580 | 2416 | 2257 | 0 | violation 51、broken 9 |
| 1148 | all | militia | 95 | 11.88 | 95 | 0 | 0 | 0 | 0 | 3100 | 7200 | 4100 | 78 | n/a（名前の付く仕組みがない） | 95 | 0 |
| 1296 | all | market | 25674 | 3209.25 | 4303 | 5231 | 25674 | 0 | 12873.03 | 153 | 8000 | 7847 | 23815 | 3103 | 2370 | 0 |
| 1296 | all | workshop | 1494 | 186.75 | 1416 | 749 | 1494 | 0 | 5585.59 | 530 | 8000 | 7470 | 1474 | 3263 | 33 | 0 |
| 1296 | all | interpret | 95 | 11.88 | 134 | 15 | 95 | 0 | 23.68 | 3515 | 7666 | 4151 | 91 | 4331 | 10 | unpaid 5 |
| 1296 | all | trial | 231 | 28.88 | 223 | 70 | 219 | 12 | 71.21 | 400 | 8000 | 7600 | 228 | n/a（名前の付く仕組みがない） | 231 | unresolved 9 |
| 1296 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 1296 | all | concept | 2848 | 356 | 1563 | 396 | 0 | 0 | 0 | 370 | 8000 | 7630 | 1837 | 696 | 22 | 0 |
| 1296 | all | pact | 777 | 97.13 | 357 | 4 | 777 | 0 | 173.25 | 3018 | 4579 | 1561 | 568 | 3017 | 0 | violation 18、broken 3 |
| 1296 | all | militia | 54 | 6.75 | 54 | 0 | 0 | 0 | 0 | 4100 | 5400 | 1300 | 45 | n/a（名前の付く仕組みがない） | 54 | 0 |
| 1333 | all | market | 38698 | 4837.25 | 6272 | 7487 | 38698 | 0 | 19461.82 | 110 | 8000 | 7890 | 37855 | 703 | 599 | 0 |
| 1333 | all | workshop | 2592 | 324 | 2402 | 1328 | 2592 | 0 | 9700.31 | 500 | 8000 | 7500 | 2582 | 1183 | 59 | 0 |
| 1333 | all | interpret | 106 | 13.25 | 145 | 15 | 106 | 0 | 26.80 | 906 | 7503 | 6597 | 105 | 2326 | 7 | unpaid 12 |
| 1333 | all | trial | 372 | 46.50 | 338 | 112 | 360 | 12 | 108.35 | 300 | 8000 | 7700 | 366 | n/a（名前の付く仕組みがない） | 372 | unresolved 8、refused 1 |
| 1333 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 1333 | all | concept | 4615 | 576.88 | 2453 | 541 | 0 | 0 | 0 | 100 | 8000 | 7900 | 3374 | 1135 | 170 | 0 |
| 1333 | all | pact | 3489 | 436.13 | 1793 | 14 | 3489 | 0 | 1966.03 | 738 | 7999 | 7261 | 3254 | 737 | 0 | violation 76、broken 10 |
| 1333 | all | militia | 178 | 22.25 | 178 | 0 | 0 | 0 | 0 | 2600 | 8000 | 5400 | 162 | n/a（名前の付く仕組みがない） | 178 | 0 |

- 第三者予期は下の予期の表（標本）。協定のラベル前の行動は「最初の協定より前の、領域をまたぐ売り買い」の数:

  - シード1000 all: 738
  - シード1148 all: 267
  - シード1296 all: 254
  - シード1333 all: 157

### 話し手への信頼と二説

| シード | 条件 | 聞いた | 目撃 | 記録 | 独立の裏付け | 同じ話し手の反復 | 目撃の見直し | 裏付け（話題別） | 外れ（話題別） | 話し手の信頼 上/下 | 仲介者の信頼 上/下 | 接触記憶になし | 二説を持ち始め | 切替 | 三つ目で押し出し | 捨てた | 二説の平均保持Tick | 作り方 試行/失敗 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 9119 | 102610 | 14 | 311 | 641 | 91349 | threat 272、recipe 16 | threat 186、vein 3 | 280/183 | 0/0 | 14 | 3162 | 1398 | 5996 | 180 | 40.2 | 1/0 |
| 1148 | all | 11396 | 134967 | 4 | 495 | 365 | 121973 | threat 239、recipe 15 | threat 201、vein 1、recipe 1 | 247/200 | 0/0 | 10 | 4097 | 2106 | 5876 | 235 | 41.0 | 2/1 |
| 1296 | all | 10740 | 94647 | 4 | 205 | 509 | 83236 | threat 235、recipe 8 | threat 158 | 242/154 | 0/0 | 5 | 3808 | 2669 | 6796 | 165 | 43.1 | 0/0 |
| 1333 | all | 24815 | 145303 | 1 | 515 | 738 | 130591 | threat 385、recipe 22 | threat 342、vein 1 | 398/335 | 0/0 | 17 | 6713 | 6024 | 14772 | 233 | 33.3 | 0/0 |

| シード | 条件 | Tick | 今信じている説 | 二説を持つ | 聞いた説の確信の平均 | 同じ説の客観的な正確さの平均 | 差（確信−正確さ） | 信頼の動いた接触記憶 | 信頼の分布 0-.2/.2-.4/.4-.6/.6-.8/.8-1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 500 | 103 | 46 | 0.770 | 0.641 | 0.130 | 10 | 0/0/10/0/0 |
| 1000 | all | 1000 | 137 | 41 | 0.755 | 0.722 | 0.033 | 8 | 0/0/8/0/0 |
| 1000 | all | 1500 | 137 | 53 | 0.780 | 0.669 | 0.111 | 20 | 0/0/20/0/0 |
| 1000 | all | 2000 | 301 | 89 | 0.765 | 0.662 | 0.103 | 25 | 0/0/25/0/0 |
| 1000 | all | 2500 | 235 | 64 | 0.755 | 0.701 | 0.055 | 12 | 0/0/12/0/0 |
| 1000 | all | 3000 | 260 | 75 | 0.772 | 0.649 | 0.123 | 14 | 0/1/13/0/0 |
| 1000 | all | 3500 | 251 | 56 | 0.709 | 0.718 | -0.009 | 9 | 0/0/9/0/0 |
| 1000 | all | 4000 | 238 | 42 | 0.707 | 0.703 | 0.004 | 7 | 0/0/7/0/0 |
| 1000 | all | 4500 | 287 | 45 | 0.723 | 0.683 | 0.039 | 12 | 0/0/12/0/0 |
| 1000 | all | 5000 | 255 | 74 | 0.764 | 0.584 | 0.180 | 12 | 0/0/12/0/0 |
| 1000 | all | 5500 | 258 | 66 | 0.735 | 0.649 | 0.086 | 21 | 0/0/20/1/0 |
| 1000 | all | 6000 | 236 | 58 | 0.773 | 0.618 | 0.155 | 15 | 0/0/15/0/0 |
| 1000 | all | 6500 | 252 | 71 | 0.758 | 0.560 | 0.198 | 10 | 0/0/10/0/0 |
| 1000 | all | 7000 | 320 | 55 | 0.754 | 0.753 | 0.001 | 16 | 0/0/16/0/0 |
| 1000 | all | 7500 | 317 | 57 | 0.777 | 0.725 | 0.052 | 21 | 0/0/21/0/0 |
| 1000 | all | 8000 | 421 | 65 | 0.714 | 0.572 | 0.142 | 26 | 0/1/25/0/0 |
| 1148 | all | 500 | 100 | 29 | 0.795 | 0.788 | 0.007 | 3 | 0/0/3/0/0 |
| 1148 | all | 1000 | 122 | 29 | 0.722 | 0.766 | -0.044 | 9 | 0/0/9/0/0 |
| 1148 | all | 1500 | 133 | 42 | 0.752 | 0.633 | 0.119 | 10 | 0/0/10/0/0 |
| 1148 | all | 2000 | 132 | 46 | 0.793 | 0.694 | 0.100 | 4 | 0/0/4/0/0 |
| 1148 | all | 2500 | 352 | 160 | 0.786 | 0.597 | 0.189 | 51 | 0/1/50/0/0 |
| 1148 | all | 3000 | 380 | 155 | 0.792 | 0.588 | 0.204 | 11 | 0/0/11/0/0 |
| 1148 | all | 3500 | 381 | 98 | 0.737 | 0.576 | 0.161 | 31 | 0/0/31/0/0 |
| 1148 | all | 4000 | 324 | 70 | 0.745 | 0.635 | 0.110 | 21 | 0/0/21/0/0 |
| 1148 | all | 4500 | 331 | 54 | 0.747 | 0.653 | 0.093 | 24 | 0/0/24/0/0 |
| 1148 | all | 5000 | 436 | 146 | 0.782 | 0.616 | 0.166 | 15 | 0/0/15/0/0 |
| 1148 | all | 5500 | 363 | 79 | 0.764 | 0.577 | 0.188 | 13 | 0/0/13/0/0 |
| 1148 | all | 6000 | 420 | 55 | 0.693 | 0.632 | 0.061 | 11 | 0/0/11/0/0 |
| 1148 | all | 6500 | 340 | 60 | 0.723 | 0.675 | 0.049 | 5 | 0/0/5/0/0 |
| 1148 | all | 7000 | 363 | 62 | 0.733 | 0.619 | 0.114 | 8 | 0/0/8/0/0 |
| 1148 | all | 7500 | 374 | 86 | 0.750 | 0.672 | 0.078 | 11 | 0/0/11/0/0 |
| 1148 | all | 8000 | 347 | 81 | 0.748 | 0.622 | 0.126 | 15 | 0/0/15/0/0 |
| 1296 | all | 500 | 104 | 36 | 0.801 | 0.681 | 0.120 | 4 | 0/1/3/0/0 |
| 1296 | all | 1000 | 133 | 45 | 0.789 | 0.660 | 0.130 | 5 | 0/0/5/0/0 |
| 1296 | all | 1500 | 145 | 34 | 0.790 | 0.771 | 0.019 | 9 | 0/0/9/0/0 |
| 1296 | all | 2000 | 115 | 36 | 0.793 | 0.770 | 0.023 | 6 | 0/0/6/0/0 |
| 1296 | all | 2500 | 104 | 28 | 0.797 | 0.789 | 0.008 | 2 | 0/0/2/0/0 |
| 1296 | all | 3000 | 120 | 33 | 0.768 | 0.777 | -0.009 | 4 | 0/0/4/0/0 |
| 1296 | all | 3500 | 305 | 77 | 0.782 | 0.690 | 0.091 | 9 | 0/1/8/0/0 |
| 1296 | all | 4000 | 277 | 71 | 0.776 | 0.685 | 0.091 | 12 | 0/0/12/0/0 |
| 1296 | all | 4500 | 249 | 71 | 0.725 | 0.707 | 0.018 | 24 | 0/1/23/0/0 |
| 1296 | all | 5000 | 291 | 65 | 0.762 | 0.635 | 0.127 | 20 | 0/0/20/0/0 |
| 1296 | all | 5500 | 306 | 59 | 0.725 | 0.680 | 0.045 | 15 | 0/0/15/0/0 |
| 1296 | all | 6000 | 297 | 60 | 0.755 | 0.752 | 0.003 | 13 | 0/0/13/0/0 |
| 1296 | all | 6500 | 317 | 116 | 0.784 | 0.606 | 0.178 | 15 | 0/0/15/0/0 |
| 1296 | all | 7000 | 343 | 122 | 0.755 | 0.619 | 0.136 | 24 | 0/0/24/0/0 |
| 1296 | all | 7500 | 239 | 48 | 0.779 | 0.699 | 0.080 | 5 | 0/0/5/0/0 |
| 1296 | all | 8000 | 304 | 71 | 0.765 | 0.631 | 0.134 | 17 | 0/0/17/0/0 |
| 1333 | all | 500 | 117 | 51 | 0.773 | 0.631 | 0.143 | 7 | 0/0/7/0/0 |
| 1333 | all | 1000 | 219 | 74 | 0.748 | 0.672 | 0.076 | 13 | 0/0/13/0/0 |
| 1333 | all | 1500 | 193 | 58 | 0.767 | 0.643 | 0.124 | 16 | 0/0/16/0/0 |
| 1333 | all | 2000 | 243 | 80 | 0.761 | 0.621 | 0.140 | 16 | 0/0/16/0/0 |
| 1333 | all | 2500 | 255 | 69 | 0.752 | 0.579 | 0.173 | 16 | 0/0/16/0/0 |
| 1333 | all | 3000 | 298 | 120 | 0.765 | 0.525 | 0.240 | 21 | 0/0/21/0/0 |
| 1333 | all | 3500 | 359 | 123 | 0.750 | 0.597 | 0.153 | 30 | 0/2/28/0/0 |
| 1333 | all | 4000 | 379 | 98 | 0.775 | 0.604 | 0.171 | 26 | 0/0/26/0/0 |
| 1333 | all | 4500 | 499 | 173 | 0.781 | 0.585 | 0.196 | 35 | 0/1/34/0/0 |
| 1333 | all | 5000 | 449 | 122 | 0.764 | 0.593 | 0.171 | 17 | 0/1/16/0/0 |
| 1333 | all | 5500 | 507 | 167 | 0.777 | 0.587 | 0.190 | 12 | 0/0/12/0/0 |
| 1333 | all | 6000 | 474 | 177 | 0.773 | 0.614 | 0.159 | 20 | 0/1/19/0/0 |
| 1333 | all | 6500 | 367 | 96 | 0.778 | 0.614 | 0.165 | 18 | 0/0/18/0/0 |
| 1333 | all | 7000 | 426 | 134 | 0.783 | 0.602 | 0.181 | 23 | 0/1/22/0/0 |
| 1333 | all | 7500 | 449 | 112 | 0.764 | 0.610 | 0.154 | 19 | 0/0/19/0/0 |
| 1333 | all | 8000 | 334 | 79 | 0.770 | 0.714 | 0.056 | 13 | 0/0/13/0/0 |

### 実収穫（終了時に生きている人の技能ごとの要約）

| シード | 条件 | 技能 | 人 | 試行 | 成功率 | 食料/巡 | 塩貨/巡 | 素材/巡 | Tick/巡 | 被害 | 未払い・売れ残り・相手不在 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | aquaculturist | 74 | 616 | 1 | 0.365 | 0.010 | 0 | 12 | 0.015 | 0 |
| 1000 | all | artisan | 14 | 36 | 1 | 0 | 3.428 | 0 | 0 | 0 | 0.177 |
| 1000 | all | fisher_hunter | 44 | 947 | 1 | 0.269 | 0.009 | 0.087 | 6 | 0.002 | 0 |
| 1000 | all | salt_scraper | 21 | 130 | 0.232 | 0 | 0.212 | 0 | 0 | 0 | 0.288 |
| 1000 | all | farmer | 87 | 743 | 1 | 0.356 | 0.009 | 0 | 12 | 0.001 | 0 |
| 1000 | all | bell_warden | 18 | 92 | 0.477 | 0 | 0.561 | 0 | 0 | 0 | 0.132 |
| 1000 | all | herder | 32 | 599 | 1 | 0.148 | 0.004 | 0 | 6 | 0.001 | 0 |
| 1000 | all | weaponsmith | 1 | 1 | 1 | 0 | 3.034 | 0 | 0 | 0 | 0.200 |
| 1000 | all | apothecary | 17 | 163 | 0.652 | 0 | 0.981 | 0 | 0 | 0.018 | 0.156 |
| 1000 | all | miner | 9 | 30 | 1 | 0 | 9.067 | 0 | 0 | 0 | 0 |
| 1148 | all | aquaculturist | 71 | 509 | 1 | 0.374 | 0.006 | 0 | 12 | 0.008 | 0 |
| 1148 | all | fisher_hunter | 31 | 659 | 1 | 0.236 | 0.006 | 0.076 | 6 | 0 | 0 |
| 1148 | all | farmer | 62 | 532 | 1 | 0.346 | 0.014 | 0 | 12 | 0.001 | 0 |
| 1148 | all | herder | 23 | 508 | 1 | 0.182 | 0.001 | 0 | 6 | 0.000 | 0 |
| 1148 | all | salt_scraper | 19 | 100 | 0.394 | 0 | 0.230 | 0 | 0 | 0 | 0.518 |
| 1148 | all | bell_warden | 9 | 39 | 0.704 | 0 | 0.377 | 0 | 0 | 0 | 0.445 |
| 1148 | all | miner | 9 | 25 | 1 | 0 | 10.445 | 0 | 0 | 0 | 0 |
| 1148 | all | apothecary | 10 | 53 | 0.475 | 0 | 0.626 | 0 | 0 | 0 | 0.431 |
| 1148 | all | artisan | 10 | 14 | 1 | 0 | 4.267 | 0 | 0 | 0 | 0.049 |
| 1148 | all | food_preserver | 1 | 1 | 1 | 0 | 6.922 | 0 | 0 | 0 | 0 |
| 1296 | all | aquaculturist | 59 | 380 | 1 | 0.382 | 0.007 | 0 | 12 | 0.047 | 0 |
| 1296 | all | farmer | 47 | 444 | 1 | 0.352 | 0.008 | 0 | 12 | 0.005 | 0 |
| 1296 | all | herder | 22 | 522 | 1 | 0.197 | 0.001 | 0 | 6 | 0.004 | 0 |
| 1296 | all | apothecary | 20 | 110 | 0.450 | 0 | 0.652 | 0 | 0 | 0 | 0.396 |
| 1296 | all | fisher_hunter | 24 | 616 | 1 | 0.277 | 0.015 | 0.091 | 6 | 0.016 | 0 |
| 1296 | all | bell_warden | 13 | 133 | 0.503 | 0 | 0.445 | 0 | 0 | 0 | 0.194 |
| 1296 | all | miner | 10 | 16 | 1 | 0 | 11.844 | 0 | 0 | 0 | 0 |
| 1296 | all | salt_scraper | 12 | 34 | 0.117 | 0 | 0.043 | 0 | 0 | 0 | 0.325 |
| 1296 | all | artisan | 5 | 7 | 1 | 0 | 4.105 | 0 | 0 | 0 | 0.144 |
| 1333 | all | aquaculturist | 62 | 423 | 1 | 0.417 | 0.014 | 0 | 12 | 0.059 | 0 |
| 1333 | all | herder | 21 | 393 | 1 | 0.196 | 0.006 | 0 | 6 | 0.000 | 0 |
| 1333 | all | apothecary | 29 | 241 | 0.585 | 0 | 0.897 | 0 | 0 | 0.015 | 0.317 |
| 1333 | all | artisan | 12 | 31 | 1 | 0 | 4.603 | 0 | 0 | 0 | 0.122 |
| 1333 | all | farmer | 55 | 454 | 1 | 0.378 | 0.015 | 0 | 12 | 0 | 0 |
| 1333 | all | fisher_hunter | 30 | 496 | 1 | 0.297 | 0.016 | 0.096 | 6 | 0.000 | 0 |
| 1333 | all | salt_scraper | 18 | 138 | 0.437 | 0 | 0.193 | 0 | 0 | 0 | 0.291 |
| 1333 | all | bell_warden | 11 | 35 | 0.475 | 0 | 0.266 | 0 | 0 | 0.091 | 0.215 |
| 1333 | all | miner | 5 | 8 | 1 | 0 | 13.899 | 0 | 0 | 0 | 0 |

| シード | 条件 | 一巡りの記録 | 経路別 | 倍率が効いた | 下限 | 上限 | 倍率で選んだ職が変わった |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 89661 | care 16979、dig 650、own_food 5161、food_work 60640、unsold 1249、carry 12、goods_sale 1811、birth 4268、mediate 140 | 28445 | 10647 | 870 | 2195 |
| 1148 | all | 113400 | care 17228、dig 734、own_food 4709、food_work 81843、goods_sale 2761、unsold 1715、carry 11、birth 5708、mediate 406 | 32742 | 10976 | 1009 | 2496 |
| 1296 | all | 78989 | care 17991、dig 492、own_food 4881、food_work 49911、unsold 963、carry 12、goods_sale 2056、birth 3551、mediate 95 | 27711 | 10699 | 705 | 1999 |
| 1333 | all | 125268 | care 22723、dig 777、own_food 5004、food_work 87666、birth 6076、carry 8、unsold 1726、goods_sale 2908、mediate 106 | 38290 | 12855 | 1205 | 3230 |

| シード | 条件 | 海の民の食料内訳 | 海の民の武具/防具/人数 | 巣への襲撃（残る場所の履歴） | 狩りの試み（種族別） | 職の人数 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | meat 12.0、biomass 15334.4、stores 7167.4、kin 0、bought 234.9、cache 14.1、charity 0 | 0/0/84 | 10 | human 0、abyssal 6224、highlander 0 | aquaculturist 64、artisan 24、minter 23、fisher_hunter 43、farmer 83、bell_warden 22、miner 24、herder 32、food_preserver 24、weaponsmith 2、apothecary 31、forester 15、salt_scraper 18、broker 1 |
| 1148 | all | meat 10.0、biomass 15463.2、stores 7160.8、kin 0、bought 247.3、cache 5.7、charity 0 | 0/0/91 | 8 | human 0、abyssal 6817、highlander 0 | aquaculturist 54、fisher_hunter 31、miner 17、farmer 63、herder 22、food_preserver 15、minter 17、forester 12、builder 6、bell_warden 14、apothecary 22、artisan 17、salt_scraper 14、weaponsmith 2 |
| 1296 | all | meat 21.6、biomass 14936.1、stores 6985.0、kin 0、bought 341.5、cache 2.4、charity 0 | 0/0/89 | 4 | human 0、abyssal 6474、highlander 0 | aquaculturist 39、farmer 48、herder 20、apothecary 25、fisher_hunter 25、bell_warden 15、miner 13、forester 9、minter 13、artisan 12、food_preserver 12、weaponsmith 2、salt_scraper 9 |
| 1333 | all | meat 6.9、biomass 15881.9、stores 7188.7、kin 0、bought 124.8、cache 7.8、charity 0 | 0/0/90 | 16 | human 0、abyssal 7360、highlander 0 | aquaculturist 43、artisan 14、herder 20、farmer 50、miner 12、food_preserver 15、fisher_hunter 27、apothecary 25、minter 13、forester 8、bell_warden 14、builder 1、weaponsmith 2、salt_scraper 11 |

### 制度予期

| シード | 条件 | 作った | 強めた | 押し出し | 利用 | 目撃 | 正当性 上 | 正当性 下 | 制裁予期 上 | 担い手不在 | 届かない担い手 | 予期で選んだ | 予期なしで選んだ | 免許 予期で守った/守らなかった | 長の交代 | 組織の消滅 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 800 | 482 | 0 | trial 228、interpret 280 | trial 621、interpret 153 | trial 798、interpret 426 | trial 51、interpret 7 | trial 823 | trial 25、interpret 15 | 297 | trial 51、interpret 69 | trial 71、interpret 71 | 0/0 | 0 | 0 |
| 1148 | all | 1577 | 1211 | 0 | license 1、trial 412、interpret 812 | interpret 469、trial 1094 | trial 1468、interpret 1269 | license 1、interpret 12、trial 38 | license 1、trial 1496 | interpret 100、trial 44 | 1120 | interpret 216、trial 77 | trial 112、interpret 190 | 0/0 | 0 | 0 |
| 1296 | all | 672 | 415 | 0 | trial 231、interpret 190 | trial 626、interpret 40 | trial 828、interpret 225 | trial 29、interpret 5 | trial 810 | trial 21、interpret 13 | 170 | trial 40、interpret 42 | trial 71、interpret 54 | 0/0 | 0 | 0 |
| 1333 | all | 1038 | 673 | 0 | trial 372、interpret 212 | trial 1028、interpret 99 | trial 1367、interpret 299 | interpret 12、trial 33 | trial 1347 | trial 46、interpret 17 | 219 | trial 73、interpret 48 | trial 114、interpret 58 | 0/0 | 0 | 0 |

| シード | 条件 | Tick | 役割 | 予期の件数 | 持つ人 | 第三者予期を持つ人 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 2000 | trial | 13 | 13 | 9 |
| 1000 | all | 2500 | interpret | 39 | 37 | 5 |
| 1000 | all | 2500 | trial | 8 | 8 | 5 |
| 1000 | all | 3000 | trial | 4 | 4 | 2 |
| 1000 | all | 3500 | trial | 16 | 16 | 9 |
| 1000 | all | 3500 | interpret | 5 | 5 | 1 |
| 1000 | all | 4000 | trial | 20 | 20 | 10 |
| 1000 | all | 4000 | interpret | 35 | 35 | 9 |
| 1000 | all | 4500 | trial | 17 | 17 | 8 |
| 1000 | all | 5000 | trial | 18 | 18 | 13 |
| 1000 | all | 5500 | interpret | 1 | 1 | 0 |
| 1000 | all | 5500 | trial | 23 | 23 | 13 |
| 1000 | all | 6000 | trial | 17 | 16 | 10 |
| 1000 | all | 6500 | trial | 9 | 9 | 2 |
| 1000 | all | 6500 | interpret | 2 | 2 | 0 |
| 1000 | all | 7000 | trial | 14 | 14 | 10 |
| 1000 | all | 7500 | interpret | 4 | 4 | 1 |
| 1000 | all | 7500 | trial | 17 | 17 | 10 |
| 1000 | all | 8000 | interpret | 29 | 29 | 15 |
| 1000 | all | 8000 | trial | 38 | 38 | 24 |
| 1148 | all | 2000 | interpret | 2 | 2 | 0 |
| 1148 | all | 2500 | trial | 11 | 11 | 4 |
| 1148 | all | 2500 | interpret | 28 | 28 | 8 |
| 1148 | all | 3000 | interpret | 56 | 56 | 23 |
| 1148 | all | 3000 | trial | 23 | 22 | 13 |
| 1148 | all | 3500 | interpret | 93 | 82 | 29 |
| 1148 | all | 3500 | trial | 35 | 34 | 21 |
| 1148 | all | 4000 | interpret | 6 | 6 | 0 |
| 1148 | all | 4000 | trial | 30 | 29 | 16 |
| 1148 | all | 4500 | trial | 24 | 24 | 9 |
| 1148 | all | 4500 | interpret | 42 | 41 | 5 |
| 1148 | all | 5000 | trial | 26 | 26 | 14 |
| 1148 | all | 5000 | interpret | 100 | 100 | 26 |
| 1148 | all | 5500 | trial | 32 | 32 | 20 |
| 1148 | all | 6000 | trial | 39 | 39 | 26 |
| 1148 | all | 6500 | trial | 34 | 34 | 21 |
| 1148 | all | 6500 | interpret | 2 | 2 | 0 |
| 1148 | all | 7000 | interpret | 2 | 2 | 2 |
| 1148 | all | 7000 | trial | 29 | 29 | 22 |
| 1148 | all | 7500 | trial | 38 | 38 | 24 |
| 1148 | all | 8000 | trial | 28 | 28 | 15 |
| 1148 | all | 8000 | interpret | 5 | 5 | 1 |
| 1296 | all | 3500 | trial | 9 | 9 | 8 |
| 1296 | all | 4000 | trial | 14 | 14 | 9 |
| 1296 | all | 4500 | trial | 28 | 28 | 14 |
| 1296 | all | 5000 | trial | 28 | 28 | 17 |
| 1296 | all | 5500 | interpret | 29 | 26 | 6 |
| 1296 | all | 5500 | trial | 25 | 25 | 12 |
| 1296 | all | 6000 | trial | 22 | 22 | 14 |
| 1296 | all | 6000 | interpret | 5 | 5 | 1 |
| 1296 | all | 6500 | trial | 19 | 19 | 11 |
| 1296 | all | 6500 | interpret | 4 | 4 | 0 |
| 1296 | all | 7000 | trial | 10 | 10 | 6 |
| 1296 | all | 7000 | interpret | 7 | 7 | 1 |
| 1296 | all | 7500 | trial | 8 | 7 | 4 |
| 1296 | all | 7500 | interpret | 6 | 6 | 0 |
| 1296 | all | 8000 | trial | 18 | 18 | 13 |
| 1333 | all | 500 | trial | 1 | 1 | 0 |
| 1333 | all | 1000 | trial | 5 | 5 | 3 |
| 1333 | all | 1000 | interpret | 2 | 2 | 0 |
| 1333 | all | 1500 | trial | 8 | 8 | 4 |
| 1333 | all | 2000 | trial | 6 | 6 | 3 |
| 1333 | all | 2500 | interpret | 34 | 34 | 8 |
| 1333 | all | 2500 | trial | 2 | 2 | 1 |
| 1333 | all | 3000 | trial | 6 | 6 | 2 |
| 1333 | all | 3500 | trial | 24 | 24 | 17 |
| 1333 | all | 3500 | interpret | 2 | 2 | 1 |
| 1333 | all | 4000 | interpret | 16 | 16 | 3 |
| 1333 | all | 4000 | trial | 25 | 25 | 15 |
| 1333 | all | 4500 | trial | 24 | 24 | 13 |
| 1333 | all | 4500 | interpret | 3 | 3 | 0 |
| 1333 | all | 5000 | trial | 41 | 41 | 25 |
| 1333 | all | 5500 | trial | 43 | 41 | 22 |
| 1333 | all | 5500 | interpret | 7 | 7 | 0 |
| 1333 | all | 6000 | trial | 37 | 35 | 23 |
| 1333 | all | 6500 | trial | 33 | 32 | 24 |
| 1333 | all | 7000 | trial | 38 | 38 | 22 |
| 1333 | all | 7000 | interpret | 8 | 8 | 2 |
| 1333 | all | 7500 | trial | 23 | 23 | 15 |
| 1333 | all | 7500 | interpret | 3 | 3 | 1 |
| 1333 | all | 8000 | trial | 28 | 28 | 16 |

### 崩壊と継承（500 Tick ごとの標本と最後の標本）

| シード | 条件 | Tick | 人口 人/山/海 | 現れた 人/山/海 | 消えた 人/山/海 | 年齢中央 人/山/海 | 最大世代 | 技能保持者(0.3〜) | 母語別 | 橋渡し | 通訳予期 | 接触記憶 | 取引台帳 | 協定 生/破 | 記録 | 食料 生/保存 | 素材 | 潮 | 道 | 施設 | 住まい | 洞窟・穴 | 廃墟 | 廃れた領域 | 概念 試行/定着/廃れ/担い手なし |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 500 | 2/40/77 | 1/14/14 | 0/41/70 | 0.51/0.57/0.59 | 1 | salt_scraper 21、builder 2、minter 5、miner 7、artisan 1、apothecary 2、aquaculturist 30、forester 1、bell_warden 1、farmer 1 | 40/0/1/1/77 | 0 | 0 | 473 | 240 | 0/0 | 213 | 6.5/0.0 | 0.1 | 0.32 | 1 | 3 | 5 | 81 | 1 | 1 | 95/0/0/76 |
| 1000 | all | 1000 | 9/36/92 | 1/9/22 | 3/7/22 | 0.46/0.28/0.41 | 2 | bell_warden 2、minter 6、aquaculturist 12、salt_scraper 28、builder 5、farmer 1、forester 1、miner 4、apothecary 2、artisan 1、herder 1、food_preserver 1、fisher_hunter 1 | 36/3/2/4/92 | 0 | 0 | 561 | 350 | 0/0 | 73 | 7.5/5.9 | 0.4 | 0.73 | 6 | 6 | 20 | 106 | 9 | 9 | 51/1/0/29 |
| 1000 | all | 1500 | 26/36/88 | 13/5/22 | 4/3/15 | 0.29/0.34/0.42 | 5 | apothecary 2、salt_scraper 35、aquaculturist 9、forester 3、minter 6、artisan 2、miner 4、builder 3、bell_warden 4、food_preserver 2、fisher_hunter 2、farmer 4、herder 1 | 36/1/21/4/88 | 0 | 0 | 571 | 324 | 0/0 | 88 | 7.5/5.5 | 0.5 | 1 | 11 | 8 | 37 | 105 | 10 | 10 | 59/1/0/36 |
| 1000 | all | 2000 | 238/35/93 | 85/0/16 | 78/2/11 | 0.41/0.39/0.48 | 11 | salt_scraper 19、aquaculturist 48、miner 17、artisan 8、minter 14、herder 18、builder 6、apothecary 17、bell_warden 12、farmer 42、fisher_hunter 25、food_preserver 15、forester 8 | 35/2/227/9/93 | 0 | 0 | 2345 | 1238 | 1/0 | 249 | 6.3/7.0 | 0.8 | 0.73 | 44 | 13 | 248 | 111 | 10 | 10 | 66/2/0/29 |
| 1000 | all | 2500 | 128/36/85 | 42/0/20 | 47/4/25 | 0.45/0.38/0.43 | 16 | aquaculturist 27、fisher_hunter 17、salt_scraper 9、miner 9、broker 1、minter 5、apothecary 15、farmer 30、builder 3、herder 13、artisan 7、food_preserver 7、bell_warden 15、forester 4、weaponsmith 1 | 36/2/89/37/85 | 0 | 37 | 1217 | 709 | 0/1 | 349 | 7.1/2.5 | 0.5 | 0.33 | 67 | 13 | 137 | 118 | 11 | 11 | 70/4/0/37 |
| 1000 | all | 3000 | 159/35/87 | 58/0/19 | 48/3/20 | 0.41/0.44/0.44 | 21 | aquaculturist 39、miner 9、minter 9、salt_scraper 7、sew 2、bell_warden 14、farmer 28、forester 5、fisher_hunter 19、food_preserver 7、herder 11、apothecary 14、artisan 6、broker 1、builder 2 | 35/3/118/38/87 | 0 | 0 | 1248 | 961 | 2/1 | 436 | 14.7/2.9 | 0.6 | 0.30 | 82 | 15 | 174 | 129 | 12 | 12 | 61/8/0/31 |
| 1000 | all | 3500 | 174/34/90 | 54/1/21 | 55/2/21 | 0.45/0.48/0.42 | 26 | aquaculturist 43、minter 10、salt_scraper 11、miner 10、bell_warden 9、herder 11、apothecary 11、farmer 43、builder 5、forester 5、fisher_hunter 17、artisan 7、food_preserver 7、sew 1 | 34/2/128/44/90 | 0 | 5 | 1245 | 1065 | 1/2 | 397 | 17.8/2.0 | 0.2 | 0.32 | 102 | 17 | 187 | 126 | 16 | 15 | 60/10/0/32 |
| 1000 | all | 4000 | 188/41/89 | 64/6/21 | 47/1/22 | 0.40/0.52/0.45 | 32 | aquaculturist 55、miner 11、fisher_hunter 19、food_preserver 8、herder 13、farmer 36、bell_warden 10、apothecary 19、weaponsmith 2、artisan 5、minter 11、sew 1、forester 7、salt_scraper 9 | 41/2/131/55/89 | 0 | 35 | 1278 | 1048 | 0/3 | 377 | 12.5/2.3 | 0.2 | 0.73 | 135 | 17 | 199 | 119 | 17 | 7 | 64/11/0/34 |
| 1000 | all | 4500 | 217/36/85 | 72/10/21 | 43/12/24 | 0.44/0.47/0.45 | 37 | aquaculturist 54、miner 13、apothecary 22、minter 8、herder 15、forester 5、fisher_hunter 21、food_preserver 12、bell_warden 15、farmer 45、sew 1、artisan 10、salt_scraper 11、weaponsmith 1 | 36/18/161/38/85 | 0 | 0 | 1161 | 1184 | 0/3 | 297 | 11.3/4.0 | 1.0 | 1 | 171 | 15 | 223 | 120 | 19 | 7 | 64/7/0/38 |
| 1000 | all | 5000 | 170/36/85 | 57/14/16 | 40/11/21 | 0.44/0.51/0.53 | 42 | aquaculturist 52、minter 7、miner 10、apothecary 21、fisher_hunter 19、farmer 33、bell_warden 8、forester 6、artisan 9、food_preserver 9、salt_scraper 7、herder 14、sew 1、weaponsmith 1 | 36/41/115/14/85 | 0 | 0 | 1024 | 907 | 0/3 | 343 | 5.9/1.7 | 0.5 | 0.73 | 189 | 15 | 178 | 123 | 22 | 10 | 61/10/0/38 |
| 1000 | all | 5500 | 163/41/91 | 48/19/17 | 50/12/19 | 0.43/0.47/0.57 | 47 | aquaculturist 49、apothecary 18、farmer 31、herder 14、artisan 6、forester 5、miner 13、salt_scraper 13、fisher_hunter 16、minter 8、weaponsmith 1、bell_warden 10、food_preserver 10 | 41/36/124/3/91 | 0 | 1 | 1103 | 943 | 0/3 | 421 | 7.6/4.1 | 0.5 | 0.32 | 204 | 16 | 176 | 124 | 22 | 9 | 62/8/0/36 |
| 1000 | all | 6000 | 158/42/93 | 53/18/15 | 52/9/15 | 0.46/0.53/0.56 | 52 | aquaculturist 54、miner 12、builder 2、minter 7、food_preserver 8、fisher_hunter 16、artisan 5、farmer 29、forester 5、bell_warden 12、apothecary 14、herder 11、broker 1、salt_scraper 16、weaponsmith 1 | 42/16/139/3/93 | 0 | 0 | 1053 | 979 | 0/3 | 398 | 12.5/3.4 | 1.0 | 0.30 | 228 | 17 | 172 | 118 | 22 | 8 | 58/15/0/30 |
| 1000 | all | 6500 | 191/40/90 | 85/14/14 | 45/9/14 | 0.37/0.52/0.52 | 57 | aquaculturist 49、herder 15、food_preserver 7、artisan 7、miner 12、farmer 36、bell_warden 7、minter 9、fisher_hunter 18、salt_scraper 12、forester 3、apothecary 10、weaponsmith 1 | 40/46/127/18/90 | 1 | 2 | 992 | 1006 | 1/3 | 431 | 15.9/3.3 | 0.6 | 0.32 | 255 | 17 | 196 | 120 | 22 | 4 | 58/19/0/35 |
| 1000 | all | 7000 | 274/38/91 | 110/9/16 | 71/10/15 | 0.38/0.59/0.46 | 61 | aquaculturist 54、fisher_hunter 25、miner 16、minter 17、farmer 46、food_preserver 14、broker 2、salt_scraper 18、herder 15、apothecary 17、artisan 10、bell_warden 12、forester 9、weaponsmith 2、builder 4 | 38/153/104/17/91 | 0 | 0 | 1409 | 1276 | 4/4 | 440 | 14.9/3.9 | 1.8 | 0.73 | 304 | 18 | 276 | 123 | 23 | 5 | 46/21/0/34 |
| 1000 | all | 7500 | 252/37/88 | 64/5/16 | 143/8/12 | 0.50/0.34/0.45 | 67 | aquaculturist 62、fisher_hunter 32、miner 16、farmer 54、sew 3、artisan 13、minter 14、salt_scraper 21、bell_warden 14、herder 19、apothecary 17、builder 5、food_preserver 12、weaponsmith 2、broker 2、forester 7 | 37/147/105/0/88 | 0 | 4 | 1771 | 1545 | 5/5 | 440 | 11.9/3.7 | 0 | 1 | 326 | 21 | 258 | 132 | 25 | 6 | 62/18/0/45 |
| 1000 | all | 8000 | 404/38/84 | 138/0/19 | 107/5/24 | 0.43/0.64/0.41 | 72 | aquaculturist 67、miner 24、artisan 18、minter 18、sew 3、fisher_hunter 39、forester 15、farmer 75、bell_warden 20、salt_scraper 19、herder 29、food_preserver 18、apothecary 25、weaponsmith 3 | 38/249/155/0/84 | 0 | 29 | 2349 | 2077 | 6/8 | 440 | 7.0/5.5 | 0.8 | 0.73 | 358 | 23 | 408 | 138 | 27 | 5 | 69/16/0/47 |
| 1148 | all | 500 | 1/43/66 | 0/14/15 | 0/46/81 | 0.49/0.54/0.51 | 1 | salt_scraper 18、minter 7、bell_warden 1、forester 2、apothecary 2、miner 7、aquaculturist 22、farmer 1 | 43/0/1/0/66 | 0 | 0 | 378 | 156 | 0/0 | 282 | 4.5/0.0 | 0.8 | 0.32 | 1 | 4 | 2 | 85 | 0 | 0 | 115/0/0/90 |
| 1148 | all | 1000 | 5/35/91 | 0/9/22 | 5/5/17 | 0.45/0.29/0.40 | 1 | salt_scraper 24、aquaculturist 8、miner 3、forester 3、apothecary 1、artisan 4、builder 1、bell_warden 1、minter 1、food_preserver 1、fisher_hunter 1、farmer 1 | 35/2/2/1/91 | 0 | 0 | 567 | 241 | 0/0 | 67 | 9.1/2.3 | 0.3 | 0.73 | 7 | 7 | 9 | 108 | 8 | 8 | 57/2/0/30 |
| 1148 | all | 1500 | 11/32/86 | 3/5/22 | 2/7/21 | 0.48/0.30/0.37 | 2 | salt_scraper 35、builder 2、minter 4、aquaculturist 9、miner 3、bell_warden 1、artisan 1、forester 1、farmer 1、apothecary 1、fisher_hunter 1 | 32/3/4/4/86 | 0 | 0 | 520 | 276 | 0/0 | 96 | 5.7/0.3 | 1.1 | 1 | 15 | 9 | 17 | 102 | 9 | 9 | 57/5/0/43 |
| 1148 | all | 2000 | 12/30/89 | 3/0/22 | 2/7/19 | 0.60/0.39/0.39 | 2 | salt_scraper 36、aquaculturist 6、miner 5、forester 3、artisan 1、minter 4、fisher_hunter 2、farmer 2、herder 1、food_preserver 1、builder 1 | 30/10/1/1/89 | 0 | 2 | 566 | 329 | 0/0 | 105 | 4.5/5.9 | 0.2 | 0.73 | 22 | 10 | 16 | 95 | 11 | 11 | 60/4/0/38 |
| 1148 | all | 2500 | 161/31/91 | 65/0/22 | 13/8/20 | 0.38/0.39/0.40 | 8 | aquaculturist 33、miner 14、salt_scraper 24、minter 13、bell_warden 15、food_preserver 12、fisher_hunter 13、artisan 5、farmer 19、interpret 1、apothecary 12、herder 8、forester 10、builder 11、broker 1、weaponsmith 1 | 31/79/77/5/91 | 1 | 28 | 1512 | 682 | 0/1 | 244 | 10.2/6.1 | 1.8 | 0.33 | 42 | 18 | 169 | 103 | 13 | 13 | 72/7/0/40 |
| 1148 | all | 3000 | 229/35/87 | 85/0/22 | 76/5/20 | 0.40/0.43/0.39 | 13 | aquaculturist 46、miner 15、salt_scraper 12、apothecary 20、farmer 38、weaponsmith 1、sew 2、fisher_hunter 19、food_preserver 9、interpret 1、herder 12、forester 11、builder 17、bell_warden 14、artisan 7、minter 12 | 35/118/106/5/87 | 1 | 56 | 1756 | 1270 | 2/1 | 440 | 13.2/4.5 | 0.7 | 0.30 | 84 | 21 | 241 | 108 | 14 | 14 | 84/7/0/47 |
| 1148 | all | 3500 | 250/30/90 | 68/1/22 | 88/11/20 | 0.50/0.47/0.41 | 18 | aquaculturist 52、salt_scraper 15、fisher_hunter 27、interpret 1、builder 17、farmer 49、herder 19、apothecary 26、miner 14、bell_warden 8、forester 17、minter 13、food_preserver 13、artisan 5、broker 1、weaponsmith 1 | 30/90/159/1/90 | 1 | 82 | 1704 | 1517 | 2/2 | 440 | 14.4/7.1 | 0.8 | 0.32 | 130 | 25 | 266 | 117 | 15 | 15 | 72/13/0/51 |
| 1148 | all | 4000 | 281/39/85 | 121/6/22 | 50/6/22 | 0.35/0.49/0.43 | 24 | miner 17、aquaculturist 53、salt_scraper 13、herder 17、bell_warden 24、farmer 49、broker 1、food_preserver 14、forester 13、fisher_hunter 25、apothecary 19、builder 12、artisan 8、sew 2、minter 10 | 39/118/162/1/85 | 0 | 6 | 1417 | 1280 | 2/4 | 440 | 12.4/6.3 | 2.6 | 0.73 | 163 | 24 | 295 | 126 | 19 | 11 | 76/15/0/47 |
| 1148 | all | 4500 | 288/35/89 | 73/10/22 | 111/13/23 | 0.51/0.49/0.46 | 29 | aquaculturist 57、miner 14、fisher_hunter 34、apothecary 29、farmer 57、salt_scraper 13、herder 25、bell_warden 21、forester 14、minter 11、sew 1、food_preserver 13、interpret 1、artisan 8、broker 1、builder 10、weaponsmith 1 | 35/83/205/0/89 | 1 | 41 | 1909 | 1735 | 0/6 | 433 | 9.0/4.5 | 2.0 | 1 | 213 | 24 | 291 | 131 | 19 | 10 | 73/12/0/49 |
| 1148 | all | 5000 | 369/35/90 | 131/14/20 | 91/13/21 | 0.43/0.47/0.52 | 34 | aquaculturist 73、miner 21、apothecary 32、interpret 1、minter 17、farmer 76、forester 14、herder 26、food_preserver 15、bell_warden 23、fisher_hunter 38、weaponsmith 2、salt_scraper 19、artisan 12、sew 3 | 35/175/191/3/90 | 1 | 100 | 2239 | 1871 | 0/6 | 440 | 11.9/6.7 | 0.7 | 0.73 | 255 | 24 | 384 | 139 | 23 | 10 | 63/12/0/41 |
| 1148 | all | 5500 | 310/41/87 | 102/19/17 | 86/12/22 | 0.47/0.47/0.45 | 39 | aquaculturist 71、miner 16、herder 20、apothecary 25、farmer 62、bell_warden 16、food_preserver 18、fisher_hunter 32、builder 5、forester 10、salt_scraper 18、minter 19、weaponsmith 4、artisan 11、sew 2 | 41/106/203/1/87 | 0 | 0 | 1894 | 1667 | 0/6 | 440 | 11.9/5.7 | 0.2 | 0.32 | 275 | 25 | 319 | 137 | 24 | 9 | 62/12/0/33 |
| 1148 | all | 6000 | 381/38/90 | 137/18/17 | 103/16/17 | 0.41/0.47/0.52 | 45 | aquaculturist 87、forester 12、bell_warden 19、sew 1、apothecary 26、salt_scraper 21、herder 29、farmer 72、weaponsmith 3、miner 16、fisher_hunter 44、food_preserver 23、minter 19、artisan 14 | 38/205/176/0/90 | 0 | 0 | 2101 | 2056 | 3/6 | 440 | 11.6/6.5 | 0.3 | 0.30 | 319 | 23 | 388 | 136 | 24 | 8 | 58/11/0/36 |
| 1148 | all | 6500 | 321/37/88 | 114/14/18 | 130/8/19 | 0.43/0.25/0.55 | 50 | aquaculturist 78、fisher_hunter 34、minter 16、herder 30、farmer 67、miner 19、food_preserver 19、salt_scraper 27、sew 1、artisan 11、forester 11、bell_warden 17、apothecary 25、weaponsmith 1 | 37/214/106/1/88 | 0 | 2 | 2073 | 1827 | 2/8 | 440 | 10.4/5.0 | 0.8 | 0.32 | 346 | 23 | 335 | 136 | 26 | 9 | 63/12/0/42 |
| 1148 | all | 7000 | 312/38/90 | 89/9/19 | 132/8/18 | 0.48/0.56/0.52 | 55 | aquaculturist 75、salt_scraper 24、miner 14、minter 14、herder 23、bell_warden 20、fisher_hunter 35、farmer 63、apothecary 29、food_preserver 13、artisan 16、forester 8、weaponsmith 2 | 38/255/57/0/90 | 1 | 2 | 2058 | 1806 | 1/9 | 440 | 8.8/4.7 | 0.3 | 0.73 | 364 | 25 | 322 | 141 | 27 | 6 | 65/11/0/38 |
| 1148 | all | 7500 | 319/37/89 | 109/5/14 | 120/9/18 | 0.42/0.36/0.57 | 60 | aquaculturist 73、bell_warden 19、farmer 53、sew 1、salt_scraper 19、herder 26、fisher_hunter 36、miner 12、forester 13、minter 12、apothecary 25、food_preserver 14、artisan 12、weaponsmith 1 | 37/310/9/0/89 | 0 | 0 | 2176 | 1696 | 1/9 | 440 | 12.7/5.3 | 0.8 | 1 | 381 | 24 | 334 | 147 | 28 | 6 | 64/12/0/39 |
| 1148 | all | 8000 | 295/38/91 | 112/0/13 | 130/7/12 | 0.41/0.64/0.54 | 65 | aquaculturist 67、fisher_hunter 29、farmer 57、herder 20、food_preserver 14、minter 14、miner 10、salt_scraper 17、forester 10、builder 5、bell_warden 14、apothecary 16、artisan 16 | 38/288/7/0/91 | 0 | 5 | 1944 | 1552 | 1/9 | 440 | 7.1/4.8 | 0.3 | 0.73 | 405 | 23 | 312 | 149 | 30 | 6 | 69/9/0/38 |
| 1296 | all | 500 | 5/47/71 | 0/14/16 | 0/52/71 | 0.50/0.66/0.57 | 1 | salt_scraper 30、minter 8、forester 2、bell_warden 2、miner 7、apothecary 3、artisan 1、aquaculturist 30、fisher_hunter 2、farmer 2、food_preserver 1 | 47/1/4/0/71 | 0 | 0 | 430 | 265 | 0/0 | 276 | 4.5/5.8 | 0.4 | 0.32 | 0 | 3 | 11 | 92 | 0 | 0 | 119/0/0/88 |
| 1296 | all | 1000 | 4/37/98 | 0/9/21 | 0/6/15 | 0.46/0.31/0.43 | 1 | forester 2、aquaculturist 17、salt_scraper 28、minter 4、fisher_hunter 1、miner 4、artisan 1、bell_warden 1、apothecary 1、builder 1、farmer 2、food_preserver 1 | 37/0/3/1/98 | 0 | 0 | 591 | 347 | 0/0 | 63 | 6.5/0.9 | 0.2 | 0.73 | 3 | 5 | 11 | 117 | 4 | 4 | 37/1/0/14 |
| 1296 | all | 1500 | 3/37/93 | 0/5/20 | 2/1/22 | 0.55/0.32/0.48 | 1 | salt_scraper 29、apothecary 4、forester 2、aquaculturist 17、miner 5、minter 4、builder 1、bell_warden 2、artisan 2、fisher_hunter 1、farmer 1、food_preserver 1 | 37/0/1/2/93 | 0 | 0 | 581 | 325 | 0/0 | 84 | 6.9/3.9 | 0.7 | 1 | 7 | 5 | 13 | 107 | 4 | 4 | 62/3/0/30 |
| 1296 | all | 2000 | 3/34/76 | 0/0/22 | 1/6/29 | 0.55/0.36/0.31 | 1 | salt_scraper 32、aquaculturist 4、forester 2、miner 5、builder 1、minter 5、artisan 1、bell_warden 2、apothecary 2、food_preserver 1 | 34/1/0/2/76 | 0 | 0 | 476 | 160 | 0/0 | 106 | 4.9/1.3 | 0.6 | 0.73 | 7 | 7 | 10 | 102 | 5 | 5 | 57/4/0/37 |
| 1296 | all | 2500 | 3/32/78 | 1/0/22 | 1/8/33 | 0.73/0.43/0.37 | 1 | miner 5、salt_scraper 32、aquaculturist 8、forester 1、builder 2、artisan 3、bell_warden 2、minter 3、apothecary 1、food_preserver 1、farmer 1 | 32/1/2/0/78 | 0 | 0 | 478 | 189 | 0/0 | 143 | 9.7/0.0 | 0 | 0.33 | 8 | 5 | 9 | 105 | 7 | 7 | 63/3/0/42 |
| 1296 | all | 3000 | 21/30/77 | 8/0/22 | 3/10/24 | 0.36/0.43/0.34 | 4 | forester 3、salt_scraper 31、minter 8、aquaculturist 8、miner 6、food_preserver 2、farmer 3、bell_warden 2、builder 1、artisan 3、apothecary 4、fisher_hunter 2、herder 1 | 30/0/20/1/77 | 0 | 0 | 467 | 226 | 0/0 | 156 | 7.1/3.4 | 0.6 | 0.30 | 15 | 6 | 29 | 98 | 9 | 8 | 59/2/0/33 |
| 1296 | all | 3500 | 246/33/94 | 101/1/13 | 49/7/12 | 0.37/0.46/0.51 | 10 | aquaculturist 44、salt_scraper 24、minter 18、miner 14、artisan 8、bell_warden 14、builder 17、herder 13、fisher_hunter 19、food_preserver 11、farmer 35、forester 10、apothecary 14、weaponsmith 1、broker 2 | 33/9/233/4/94 | 1 | 0 | 1897 | 1072 | 1/1 | 438 | 15.7/4.2 | 0.2 | 0.32 | 43 | 11 | 270 | 112 | 12 | 10 | 73/3/0/28 |
| 1296 | all | 4000 | 197/34/93 | 76/6/13 | 71/8/11 | 0.40/0.45/0.49 | 15 | aquaculturist 51、minter 13、miner 10、fisher_hunter 20、farmer 38、apothecary 16、salt_scraper 11、herder 13、builder 4、bell_warden 13、artisan 7、food_preserver 6、sew 2、forester 9、weaponsmith 1 | 34/27/167/3/93 | 0 | 0 | 1407 | 1103 | 3/1 | 439 | 15.0/2.2 | 1.0 | 0.73 | 91 | 12 | 212 | 115 | 13 | 6 | 76/6/0/29 |
| 1296 | all | 4500 | 166/36/89 | 56/10/18 | 43/11/15 | 0.46/0.48/0.45 | 20 | aquaculturist 42、weaponsmith 2、herder 12、bell_warden 13、farmer 34、sew 2、fisher_hunter 11、salt_scraper 12、apothecary 17、miner 11、food_preserver 9、minter 10、artisan 8、forester 5 | 36/27/137/2/89 | 0 | 0 | 1227 | 969 | 2/2 | 348 | 12.9/3.1 | 0.0 | 1 | 118 | 18 | 176 | 112 | 15 | 8 | 75/7/0/39 |
| 1296 | all | 5000 | 214/41/87 | 75/14/18 | 52/9/18 | 0.40/0.53/0.41 | 25 | aquaculturist 48、miner 18、food_preserver 11、apothecary 17、farmer 38、salt_scraper 15、fisher_hunter 23、bell_warden 17、herder 14、artisan 8、forester 8、sew 2、minter 13、weaponsmith 1 | 41/25/184/5/87 | 0 | 0 | 1442 | 1141 | 1/3 | 408 | 9.4/2.3 | 0.7 | 0.73 | 138 | 17 | 224 | 117 | 15 | 7 | 64/9/0/33 |
| 1296 | all | 5500 | 274/42/86 | 90/19/18 | 80/12/20 | 0.43/0.53/0.52 | 30 | aquaculturist 55、sew 6、fisher_hunter 27、farmer 53、bell_warden 17、herder 20、apothecary 25、minter 14、builder 6、miner 18、forester 12、broker 1、salt_scraper 13、food_preserver 8、artisan 13、weaponsmith 1 | 42/64/209/1/86 | 1 | 26 | 1519 | 1569 | 1/3 | 385 | 10.5/2.8 | 0.2 | 0.32 | 162 | 20 | 279 | 118 | 16 | 7 | 63/13/0/32 |
| 1296 | all | 6000 | 257/40/89 | 100/18/19 | 80/12/19 | 0.39/0.53/0.51 | 35 | aquaculturist 53、builder 3、weaponsmith 2、fisher_hunter 29、herder 21、farmer 54、forester 8、minter 16、miner 15、apothecary 18、sew 5、salt_scraper 8、bell_warden 17、food_preserver 12、artisan 5 | 40/29/225/3/89 | 0 | 5 | 1537 | 1245 | 1/3 | 440 | 9.8/2.7 | 0.9 | 0.30 | 198 | 19 | 264 | 129 | 18 | 7 | 67/11/0/37 |
| 1296 | all | 6500 | 204/41/89 | 73/14/19 | 71/7/18 | 0.45/0.53/0.46 | 39 | aquaculturist 58、miner 17、apothecary 13、farmer 41、interpret 1、fisher_hunter 25、artisan 14、minter 10、herder 17、bell_warden 13、salt_scraper 11、food_preserver 12、builder 1、forester 6、weaponsmith 3 | 41/12/188/4/89 | 1 | 4 | 1427 | 1254 | 1/3 | 440 | 7.5/2.3 | 0.1 | 0.32 | 224 | 18 | 208 | 135 | 19 | 6 | 64/11/0/30 |
| 1296 | all | 7000 | 215/37/89 | 70/9/17 | 76/9/21 | 0.43/0.31/0.45 | 44 | aquaculturist 54、salt_scraper 9、food_preserver 10、miner 15、minter 12、fisher_hunter 17、interpret 1、farmer 42、artisan 11、bell_warden 11、apothecary 19、herder 19、forester 8、builder 5、weaponsmith 2、broker 1 | 37/18/196/1/89 | 1 | 7 | 1503 | 1218 | 1/3 | 440 | 8.1/2.3 | 0.3 | 0.73 | 239 | 19 | 222 | 133 | 22 | 8 | 66/10/0/29 |
| 1296 | all | 7500 | 198/37/92 | 72/5/19 | 70/6/18 | 0.42/0.37/0.43 | 50 | aquaculturist 52、miner 9、food_preserver 9、farmer 36、artisan 10、fisher_hunter 22、minter 8、bell_warden 13、salt_scraper 14、apothecary 18、herder 13、weaponsmith 2、forester 3 | 37/13/185/0/92 | 0 | 6 | 1513 | 1012 | 1/3 | 440 | 8.0/6.2 | 0.6 | 1 | 264 | 19 | 208 | 128 | 23 | 7 | 52/10/0/35 |
| 1296 | all | 8000 | 232/39/89 | 76/0/21 | 95/3/20 | 0.44/0.64/0.40 | 55 | aquaculturist 55、miner 14、farmer 39、herder 22、apothecary 17、fisher_hunter 23、bell_warden 14、sew 1、minter 14、salt_scraper 11、forester 7、builder 2、artisan 10、food_preserver 10、weaponsmith 2 | 39/31/201/0/89 | 0 | 0 | 1444 | 1335 | 1/3 | 440 | 10.2/5.6 | 0.7 | 0.73 | 295 | 20 | 239 | 131 | 24 | 8 | 62/9/0/35 |
| 1333 | all | 500 | 7/43/74 | 3/14/16 | 1/45/77 | 0.31/0.53/0.58 | 2 | bell_warden 2、apothecary 2、salt_scraper 28、minter 4、miner 5、aquaculturist 28、forester 1、artisan 1、farmer 2、fisher_hunter 1、food_preserver 1、herder 1 | 43/1/4/2/74 | 0 | 0 | 429 | 297 | 0/0 | 84 | 6.1/2.2 | 0.7 | 0.32 | 3 | 4 | 15 | 92 | 2 | 2 | 97/0/0/68 |
| 1333 | all | 1000 | 120/38/96 | 50/9/17 | 13/7/20 | 0.34/0.58/0.49 | 7 | aquaculturist 28、salt_scraper 23、apothecary 7、farmer 19、miner 13、minter 11、food_preserver 6、fisher_hunter 11、forester 6、artisan 4、bell_warden 7、herder 8、builder 2 | 38/2/116/2/96 | 0 | 2 | 1421 | 657 | 1/0 | 127 | 10.4/2.7 | 0.2 | 0.73 | 20 | 10 | 125 | 119 | 6 | 6 | 68/0/0/28 |
| 1333 | all | 1500 | 66/32/91 | 21/5/21 | 44/9/16 | 0.45/0.32/0.39 | 12 | aquaculturist 25、salt_scraper 15、minter 4、fisher_hunter 7、miner 6、builder 2、herder 4、farmer 14、apothecary 4、food_preserver 7、bell_warden 10、forester 2、artisan 1 | 32/2/62/2/91 | 0 | 0 | 994 | 437 | 1/0 | 268 | 6.2/0.5 | 0.4 | 1 | 38 | 13 | 75 | 118 | 9 | 9 | 63/1/0/36 |
| 1333 | all | 2000 | 138/37/88 | 58/0/16 | 30/3/20 | 0.35/0.36/0.47 | 17 | salt_scraper 28、aquaculturist 25、miner 10、artisan 5、farmer 22、food_preserver 5、fisher_hunter 13、apothecary 10、minter 9、bell_warden 8、builder 6、forester 6、herder 6、weaponsmith 2 | 37/27/105/6/88 | 0 | 0 | 1093 | 726 | 1/0 | 362 | 7.4/4.0 | 0.3 | 0.73 | 62 | 18 | 154 | 119 | 9 | 9 | 75/4/0/38 |
| 1333 | all | 2500 | 159/35/91 | 57/0/15 | 55/5/15 | 0.42/0.42/0.58 | 23 | aquaculturist 42、miner 13、builder 3、artisan 4、herder 11、apothecary 18、bell_warden 12、farmer 28、forester 5、minter 9、food_preserver 10、fisher_hunter 17、salt_scraper 16、weaponsmith 1 | 35/49/109/1/91 | 0 | 34 | 1268 | 843 | 3/1 | 283 | 14.7/6.3 | 0.2 | 0.33 | 98 | 20 | 179 | 111 | 13 | 13 | 70/8/0/32 |
| 1333 | all | 3000 | 158/34/90 | 50/0/17 | 54/5/18 | 0.50/0.42/0.53 | 27 | aquaculturist 40、salt_scraper 11、miner 11、minter 8、forester 8、fisher_hunter 16、farmer 33、herder 12、weaponsmith 2、sew 1、artisan 7、bell_warden 14、apothecary 16、builder 12、food_preserver 8、broker 1 | 34/93/62/3/90 | 0 | 0 | 1457 | 999 | 1/4 | 440 | 16.6/2.5 | 0.7 | 0.30 | 126 | 21 | 184 | 118 | 13 | 13 | 88/10/0/42 |
| 1333 | all | 3500 | 231/28/91 | 74/2/14 | 53/12/15 | 0.48/0.43/0.46 | 32 | aquaculturist 53、salt_scraper 29、miner 14、minter 13、herder 17、builder 12、fisher_hunter 21、forester 14、bell_warden 15、farmer 40、food_preserver 12、weaponsmith 2、apothecary 13、artisan 6 | 28/120/111/0/91 | 0 | 2 | 1505 | 1319 | 1/4 | 440 | 20.9/5.4 | 0.4 | 0.32 | 160 | 27 | 253 | 122 | 15 | 13 | 77/12/0/45 |
| 1333 | all | 4000 | 299/35/89 | 101/6/15 | 71/10/16 | 0.44/0.46/0.44 | 37 | aquaculturist 55、miner 20、minter 17、artisan 11、interpret 1、farmer 54、salt_scraper 21、forester 14、bell_warden 23、fisher_hunter 30、apothecary 21、food_preserver 19、herder 18、weaponsmith 2 | 35/157/141/1/89 | 1 | 16 | 1772 | 1602 | 3/4 | 440 | 19.4/7.7 | 0.7 | 0.73 | 212 | 28 | 310 | 131 | 17 | 11 | 57/17/0/36 |
| 1333 | all | 4500 | 305/37/87 | 95/10/18 | 127/10/16 | 0.48/0.49/0.45 | 42 | aquaculturist 59、miner 16、herder 21、food_preserver 13、farmer 69、apothecary 22、bell_warden 16、builder 1、salt_scraper 20、fisher_hunter 31、artisan 17、forester 10、minter 17、broker 2、sew 2、weaponsmith 1 | 37/171/132/2/87 | 0 | 3 | 2217 | 1742 | 6/4 | 439 | 12.5/7.0 | 0.1 | 1 | 246 | 27 | 312 | 142 | 17 | 8 | 76/13/0/36 |
| 1333 | all | 5000 | 335/37/88 | 109/14/16 | 73/13/19 | 0.46/0.49/0.48 | 48 | aquaculturist 57、miner 21、salt_scraper 19、food_preserver 19、herder 24、farmer 59、fisher_hunter 27、apothecary 27、artisan 16、minter 20、broker 3、bell_warden 13、builder 14、forester 15、sew 2、weaponsmith 1 | 37/220/114/1/88 | 0 | 0 | 2095 | 1796 | 7/5 | 439 | 12.7/6.5 | 0.2 | 0.73 | 283 | 28 | 341 | 152 | 19 | 9 | 63/14/0/41 |
| 1333 | all | 5500 | 412/41/88 | 128/19/18 | 97/15/17 | 0.43/0.46/0.48 | 52 | aquaculturist 85、bell_warden 20、apothecary 26、farmer 78、food_preserver 23、fisher_hunter 48、artisan 20、forester 15、sew 1、salt_scraper 21、miner 20、herder 31、weaponsmith 3、builder 4、broker 4、minter 16 | 41/244/168/0/88 | 0 | 7 | 2808 | 2052 | 6/6 | 440 | 10.1/8.7 | 0.6 | 0.32 | 311 | 28 | 414 | 153 | 20 | 6 | 63/19/0/37 |
| 1333 | all | 6000 | 343/38/90 | 103/18/19 | 87/13/17 | 0.44/0.48/0.52 | 57 | aquaculturist 79、miner 18、farmer 78、salt_scraper 18、builder 3、fisher_hunter 41、sew 5、artisan 13、forester 11、minter 14、bell_warden 20、food_preserver 22、herder 33、apothecary 27、weaponsmith 1 | 38/159/183/1/90 | 0 | 0 | 2144 | 1849 | 5/7 | 440 | 11.1/5.3 | 0.6 | 0.30 | 343 | 30 | 352 | 147 | 20 | 6 | 71/17/0/47 |
| 1333 | all | 6500 | 347/37/87 | 122/14/14 | 105/10/15 | 0.43/0.25/0.50 | 62 | aquaculturist 81、miner 18、farmer 78、artisan 18、herder 27、fisher_hunter 38、bell_warden 23、apothecary 24、food_preserver 22、sew 4、salt_scraper 21、minter 13、forester 7、weaponsmith 2 | 37/174/171/2/87 | 0 | 0 | 2267 | 1877 | 4/8 | 440 | 11.7/4.4 | 0.2 | 0.32 | 379 | 31 | 356 | 151 | 22 | 5 | 56/18/0/39 |
| 1333 | all | 7000 | 282/38/88 | 72/9/18 | 184/8/20 | 0.51/0.56/0.51 | 67 | aquaculturist 72、minter 15、miner 12、farmer 64、fisher_hunter 36、apothecary 26、bell_warden 16、artisan 10、herder 22、salt_scraper 21、food_preserver 13、sew 2、forester 12、weaponsmith 1 | 38/154/128/0/88 | 0 | 8 | 2050 | 1718 | 4/9 | 440 | 12.5/5.5 | 1.1 | 0.73 | 415 | 30 | 295 | 150 | 23 | 3 | 67/14/0/36 |
| 1333 | all | 7500 | 310/36/90 | 92/5/16 | 154/6/18 | 0.46/0.37/0.54 | 71 | aquaculturist 67、food_preserver 13、herder 26、forester 12、miner 14、minter 16、builder 7、farmer 64、salt_scraper 20、artisan 14、fisher_hunter 32、apothecary 27、weaponsmith 3、bell_warden 14、broker 3 | 36/153/156/1/90 | 1 | 3 | 2023 | 1825 | 5/9 | 440 | 16.3/4.7 | 0.9 | 1 | 457 | 29 | 326 | 148 | 24 | 4 | 71/15/0/40 |
| 1333 | all | 8000 | 246/39/90 | 90/0/17 | 109/1/18 | 0.44/0.69/0.49 | 77 | aquaculturist 52、miner 15、builder 7、artisan 17、herder 18、broker 1、farmer 50、food_preserver 12、fisher_hunter 26、apothecary 25、salt_scraper 18、minter 10、forester 4、bell_warden 13、weaponsmith 2 | 39/143/103/0/90 | 0 | 0 | 1664 | 1411 | 4/10 | 440 | 12.6/6.1 | 0 | 0.73 | 478 | 32 | 255 | 151 | 26 | 4 | 63/17/0/35 |

- 保持者が0になった技能（標本ごとの回数）:

  - シード1000 all: bell_warden 2、fisher_hunter 1、apothecary 2、artisan 2、food_preserver 1、herder 1、weaponsmith 11、sew 7、interpret 4、broker 5、builder 4、mercenary 5
  - シード1148 all: weaponsmith 7、artisan 2、fisher_hunter 2、bell_warden 4、apothecary 3、food_preserver 1、herder 1、interpret 8、broker 6、sew 7、builder 2、mercenary 1
  - シード1296 all: weaponsmith 3、fisher_hunter 4、food_preserver 5、farmer 3、builder 6、apothecary 2、bell_warden 2、artisan 1、broker 5、sew 7、interpret 3、mercenary 1
  - シード1333 all: weaponsmith 6、apothecary 1、herder 1、sew 10、mercenary 2、broker 6、interpret 4、builder 3

### Tick 時間（歴史計算のみ。描画は含まない）

| シード | 条件 | 区間 | 中央値ms | 95%ms | 最大ms | 人口 最小/平均/最大 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | t6000_7000（6001〜7000） | 43.77 | 74.58 | 107.06 | 243/314/404 |
| 1000 | all | busiest1000（7001〜8000） | 97.29 | 155.96 | 229.54 | 363/435/527 |
| 1000 | all | all（1〜8000） | 34.90 | 107.69 | 229.54 | 86/287/527 |
| 1148 | all | t6000_7000（6001〜7000） | 137.22 | 193.91 | 302.12 | 438/485/554 |
| 1148 | all | busiest1000（5914〜6913） | 139.90 | 196.88 | 302.12 | 442/489/554 |
| 1148 | all | all（1〜8000） | 76.74 | 159.46 | 321.17 | 87/342/554 |
| 1296 | all | t6000_7000（6001〜7000） | 57.26 | 75.70 | 110.90 | 319/344/386 |
| 1296 | all | busiest1000（5093〜6092） | 69.90 | 106.41 | 159.95 | 350/378/413 |
| 1296 | all | all（1〜8000） | 41.40 | 78.89 | 174.47 | 91/260/413 |
| 1333 | all | t6000_7000（6001〜7000） | 119.07 | 172.97 | 273.56 | 408/475/526 |
| 1333 | all | busiest1000（5943〜6942） | 120.26 | 172.97 | 273.56 | 446/477/526 |
| 1333 | all | all（1〜8000） | 61.09 | 141.67 | 273.56 | 101/358/552 |

### 上限の確認

| シード | 条件 | 標本数 | 接触記憶>8 | 説>2（標本） | 説>2（終了時） | 予期>12 | 技能要約>技能数 | 接触記憶の最大 | 予期の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 2 |
| 1148 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 2 |
| 1296 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 1 |
| 1333 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 1 |

### 仲介を経た信念と検証（修正指示 1章）

| シード | 条件 | 仲介を経て持った説（経路別） | 仲介者を接触記憶へ入れた | 検証まで進んだ仲介の説 | 検証時に仲介者の接触記憶 あり/なし | 話し手の信頼 上/下 | 仲介者の信頼 上/下 | 接触記憶になし 話し手/仲介者 | 会話の仲介 | 売買の仲介 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 0 | 0 | 0 | 0/0 | 280/183 | 0/0 | 14/0 | 0 | 140 |
| 1148 | all | 0 | 7 | 0 | 0/0 | 247/200 | 0/0 | 10/0 | 7 | 399 |
| 1296 | all | 0 | 2 | 0 | 0/0 | 242/154 | 0/0 | 5/0 | 2 | 93 |
| 1333 | all | 0 | 3 | 0 | 0/0 | 398/335 | 0/0 | 17/0 | 3 | 103 |

| シード | 条件 | 聞いて持った説（話題別） | 行動に使った | 検証した | 検証へ進まずに手放した（話題:理由[:行動後]） |
| --- | --- | --- | --- | --- | --- |
| 1000 | all | vein 725、threat 5697、recipe 188 | threat 1177、vein 12、recipe 1 | threat 458、vein 3、recipe 16 | vein:evicted 157、threat:evicted 2005、threat:evicted:acted 351、threat:expired 950、threat:expired:acted 331、vein:expired 88、vein:dropped 1、vein:exhausted 4、vein:expired:acted 3、vein:evicted:acted 1、vein:exhausted:acted 1 |
| 1148 | all | vein 673、threat 8784、recipe 251 | threat 1478、vein 21、recipe 2 | threat 440、recipe 16、vein 1 | vein:evicted 105、threat:evicted 3186、threat:expired:acted 509、threat:expired 1757、threat:evicted:acted 365、vein:expired 77、vein:exhausted:acted 5、vein:exhausted 2、vein:expired:acted 1、vein:evicted:acted 1 |
| 1296 | all | vein 629、threat 8285、recipe 120 | threat 1147、vein 15 | threat 393、recipe 8 | vein:evicted 179、threat:evicted 3332、threat:evicted:acted 299、threat:expired:acted 350、threat:expired 1572、vein:expired 91、vein:exhausted 3、vein:evicted:acted 1、vein:exhausted:acted 1 |
| 1333 | all | vein 773、threat 20360、recipe 268 | threat 2968、vein 16 | threat 727、recipe 22、vein 1 | vein:evicted 199、threat:evicted 8952、threat:evicted:acted 1056、threat:expired:acted 765、threat:expired 3850、vein:expired 89、vein:expired:acted 2、vein:exhausted 5、vein:exhausted:acted 5 |

### 裁きの目撃者と第三者予期（修正指示 2章）

| シード | 条件 | 裁き | 目撃者のいた裁き | 目撃者の延べ | 予期で選んだ | W で選んだ | W へ戻した理由 | 第三者予期を含む選定 | 同じ担い手の続投 | 担い手の交代 | 異なる裁き手 | 最多の回数 | 2回以上の裁き手 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 228 | 185 | 620 | trial 51、interpret 69 | trial 71、interpret 71 | no_expectation 20、holder_gone 44、weak 1、not_eligible 6 | 50 | 51 | 64 | 71 | 3 | 38 |
| 1148 | all | 412 | 325 | 1094 | interpret 216、trial 77 | trial 112、interpret 190 | no_expectation 21、holder_gone 75、not_eligible 14、weak 2 | 76 | 78 | 104 | 110 | 4 | 59 |
| 1296 | all | 231 | 186 | 626 | trial 40、interpret 42 | trial 71、interpret 54 | no_expectation 18、holder_gone 47、weak 3、not_eligible 3 | 40 | 40 | 67 | 70 | 4 | 31 |
| 1333 | all | 372 | 309 | 1027 | trial 73、interpret 48 | trial 114、interpret 58 | no_expectation 22、holder_gone 81、weak 2、not_eligible 9 | 71 | 74 | 106 | 112 | 4 | 55 |

### 免許の段階（修正指示 3章。組織の見直しごとの延べ）

| シード | 条件 | 見直し | 組織（種類別の延べ） | 長のいる組織 | 職人のいる組織 | 領域を持つ潮汐ギルド | guildCrafts | 長なし | w3 満たした/満たさず | 組織外の職人がいた | 組織外の職人の延べ | 払った | 無免許 | 持ち合わせなし | 予期を持っていた延べ | 予期で守った/守らなかった |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 80 | sea_zealots 87、tidal_guild 82、mist_monastery 4、mercenary_guard 20、hybrid_nomads 387、slum_miners 199、abyssal_coral_city 158 | 917 | 476 | 42 | 42 | 0 | 31/11 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 1148 | all | 80 | tidal_guild 77、sea_zealots 102、mercenary_guard 17、temple_mediation 5、abyssal_coral_city 225、hybrid_nomads 428、slum_miners 247 | 1084 | 591 | 32 | 31 | 0 | 17/14 | 1 | 1 | 0 | 1 | 0 | 0 | 0/0 |
| 1296 | all | 80 | tidal_guild 112、mist_monastery 14、sea_zealots 104、temple_mediation 17、mercenary_guard 7、hybrid_nomads 266、abyssal_coral_city 150、slum_miners 165 | 818 | 378 | 48 | 46 | 0 | 22/24 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 1333 | all | 80 | sea_zealots 77、temple_mediation 4、tidal_guild 81、mercenary_guard 26、mist_monastery 7、hybrid_nomads 460、abyssal_coral_city 251、mirror_sterile 5、slum_miners 306 | 1190 | 666 | 53 | 52 | 0 | 35/17 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |

| シード | 条件 | 見た組織 | 消えた組織 | 持続の中央値Tick | 潮汐ギルド 見た/持続の中央値 | 長の交代 | 閉じた在任 | 在任の中央値Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 121 | 98 | 400 | 16/400 | 326 | 407 | 200 |
| 1148 | all | 112 | 91 | 500 | 15/400 | 403 | 479 | 200 |
| 1296 | all | 97 | 80 | 400 | 18/400 | 301 | 367 | 200 |
| 1333 | all | 128 | 113 | 400 | 16/400 | 428 | 516 | 200 |

### 概念の利用者・担い手・世代越え（修正指示 4章）

| シード | 条件 | 使われた概念 | 反復 | 利用者のいた概念 | 担い手のいた概念 | 個体不明の反復 | ラベル前の反復 | 世代越えの反復 | 世代越えのあった概念 | 経路別の反復 | 未接続の経路 | 終了時に担い手のいる実体 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 319 | 3894 | 319 | 246 | 0 | 2275 | 1003 | 25 | herb_store 423、care_day 118、murk_store 572、mark 870、box_submit 828、vow_store 2、box_read 282、stranded_gathering 1、food_cache 798 | 0 | 36 |
| 1148 | all | 367 | 3285 | 367 | 284 | 0 | 2074 | 831 | 30 | vow_store 11、care_day 204、herb_store 566、murk_store 365、mark 623、stranded_gathering 1、box_submit 801、box_read 232、food_cache 482 | 0 | 40 |
| 1296 | all | 347 | 2848 | 347 | 259 | 0 | 1872 | 709 | 23 | murk_store 312、mark 537、care_day 151、vow_store 9、stranded_gathering 60、herb_store 579、box_submit 756、box_read 277、food_cache 167 | 0 | 36 |
| 1333 | all | 382 | 4615 | 382 | 304 | 0 | 2454 | 1828 | 43 | care_day 210、herb_store 747、stranded_gathering 57、murk_store 310、mark 779、vow_store 5、box_submit 1328、box_read 454、food_cache 725 | 0 | 45 |

| シード | 条件 | 概念id | 名 | 反復 | 異なる利用者 | 異なる担い手 | 個体不明 | ラベル前 | 持続Tick | 世代越え |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 11009 | なし | 276 | 197 | 4 | 0 | 276 | 231 | 0 |
| 1000 | all | 42133 | あり | 244 | 138 | 15 | 0 | 25 | 2370 | 194 |
| 1000 | all | 20723 | あり | 214 | 178 | 12 | 0 | 10 | 4737 | 201 |
| 1000 | all | 47273 | あり | 115 | 79 | 11 | 0 | 7 | 1380 | 110 |
| 1000 | all | 30596 | あり | 83 | 28 | 2 | 0 | 18 | 1420 | 0 |
| 1000 | all | 17928 | あり | 82 | 74 | 10 | 0 | 26 | 5158 | 50 |
| 1000 | all | 17128 | あり | 80 | 43 | 11 | 0 | 13 | 2325 | 69 |
| 1000 | all | 38826 | あり | 76 | 63 | 11 | 0 | 6 | 2730 | 69 |
| 1000 | all | 5259 | あり | 75 | 28 | 5 | 0 | 21 | 1650 | 0 |
| 1000 | all | 39696 | あり | 73 | 14 | 1 | 0 | 73 | 210 | 0 |
| 1000 | all | 26233 | あり | 70 | 60 | 10 | 0 | 3 | 4178 | 62 |
| 1000 | all | 21509 | あり | 69 | 29 | 3 | 0 | 6 | 2140 | 0 |
| 1148 | all | 13352 | あり | 191 | 122 | 31 | 0 | 19 | 5415 | 174 |
| 1148 | all | 23933 | あり | 188 | 118 | 24 | 0 | 27 | 4510 | 170 |
| 1148 | all | 17293 | あり | 136 | 122 | 14 | 0 | 48 | 5044 | 83 |
| 1148 | all | 20422 | あり | 115 | 109 | 7 | 0 | 16 | 4754 | 95 |
| 1148 | all | 37422 | あり | 74 | 67 | 11 | 0 | 18 | 2064 | 55 |
| 1148 | all | 16423 | あり | 64 | 41 | 6 | 0 | 33 | 670 | 27 |
| 1148 | all | 42873 | あり | 59 | 17 | 3 | 0 | 12 | 2230 | 0 |
| 1148 | all | 27705 | なし | 56 | 38 | 2 | 0 | 56 | 242 | 0 |
| 1148 | all | 49155 | あり | 55 | 37 | 11 | 0 | 4 | 1980 | 49 |
| 1148 | all | 9482 | あり | 54 | 18 | 2 | 0 | 5 | 1830 | 0 |
| 1148 | all | 16921 | あり | 50 | 16 | 3 | 0 | 3 | 2640 | 0 |
| 1148 | all | 4027 | あり | 49 | 19 | 2 | 0 | 12 | 1150 | 0 |
| 1296 | all | 17346 | あり | 183 | 157 | 20 | 0 | 66 | 4723 | 116 |
| 1296 | all | 21118 | あり | 167 | 141 | 23 | 0 | 41 | 4201 | 126 |
| 1296 | all | 23226 | あり | 126 | 112 | 8 | 0 | 25 | 3952 | 99 |
| 1296 | all | 35055 | あり | 105 | 61 | 11 | 0 | 10 | 1775 | 95 |
| 1296 | all | 19984 | なし | 74 | 57 | 3 | 0 | 74 | 116 | 0 |
| 1296 | all | 25099 | あり | 74 | 41 | 11 | 0 | 17 | 1350 | 53 |
| 1296 | all | 38839 | あり | 72 | 44 | 9 | 0 | 12 | 1560 | 62 |
| 1296 | all | 20543 | あり | 56 | 22 | 4 | 0 | 15 | 1230 | 0 |
| 1296 | all | 9698 | あり | 50 | 17 | 2 | 0 | 10 | 1170 | 0 |
| 1296 | all | 6809 | あり | 48 | 21 | 1 | 0 | 17 | 1580 | 0 |
| 1296 | all | 29173 | あり | 46 | 30 | 7 | 0 | 14 | 950 | 36 |
| 1296 | all | 47123 | あり | 46 | 18 | 1 | 0 | 13 | 1500 | 0 |
| 1333 | all | 24205 | あり | 478 | 371 | 51 | 0 | 3 | 4711 | 463 |
| 1333 | all | 36675 | あり | 277 | 224 | 19 | 0 | 131 | 3537 | 147 |
| 1333 | all | 12112 | あり | 264 | 220 | 26 | 0 | 32 | 6138 | 218 |
| 1333 | all | 6789 | なし | 178 | 127 | 3 | 0 | 178 | 192 | 0 |
| 1333 | all | 35099 | あり | 153 | 93 | 15 | 0 | 5 | 2300 | 145 |
| 1333 | all | 26174 | あり | 151 | 86 | 14 | 0 | 20 | 1570 | 132 |
| 1333 | all | 19424 | あり | 140 | 119 | 14 | 0 | 9 | 2798 | 123 |
| 1333 | all | 23030 | あり | 118 | 75 | 21 | 0 | 4 | 4885 | 111 |
| 1333 | all | 27579 | あり | 108 | 66 | 15 | 0 | 21 | 1220 | 69 |
| 1333 | all | 17448 | あり | 98 | 13 | 2 | 0 | 84 | 860 | 0 |
| 1333 | all | 54171 | あり | 67 | 12 | 0 | 0 | 19 | 1580 | 0 |
| 1333 | all | 25870 | あり | 64 | 55 | 0 | 0 | 8 | 1614 | 52 |

- 民兵：個体の担い手は置かない（招集した領域・組織は別欄）。招集は領域の戦の時だけで、組織による招集の経路はない。

| シード | 条件 | 招集された延べ | 招集した領域 | 招集した組織 |
| --- | --- | --- | --- | --- |
| 1000 | all | 61 | 5 | 0 |
| 1148 | all | 95 | 5 | 0 |
| 1296 | all | 54 | 3 | 0 |
| 1333 | all | 178 | 5 | 0 |

### 技能別の実収穫（修正指示 5章。実行全体のカウンタ。終了時の生存者の要約とは別）

- 倍率の分布は 0.6〜1.5 を 0.1 刻みの9区分（最後の区分は 1.5 を含む）。仕事選びで 1 から離れた倍率が読まれた回数。

| シード | 条件 | 技能 | 試行 | 成功率 | 食料計 | 塩貨計 | 素材計 | 時間の分かった巡/平均Tick | 被害 | 未払い等 | 倍率の延べ | 倍率の中央区分 | 分布 | 下限 | 上限 | 職を離れた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | salt_scraper | 8179 | 0.271 | 0 | 1457.0 | 0 | 0/n/a | 616 | 1844 | 7628 | 0.6〜0.7 | 4588/947/1417/315/101/122/50/39/49 | 4059 | 28 | 1290 |
| 1000 | all | miner | 650 | 1 | 0 | 5859.9 | 0 | 0/n/a | 9 | 0 | 1425 | 1.3〜1.4 | 0/2/0/13/0/686/3/415/306 | 0 | 297 | 191 |
| 1000 | all | apothecary | 8361 | 0.555 | 0 | 5451.0 | 0 | 0/n/a | 61 | 1341 | 5933 | 0.7〜0.8 | 2531/1078/1238/615/93/89/34/40/215 | 1983 | 172 | 673 |
| 1000 | all | bell_warden | 5721 | 0.428 | 0 | 1739.7 | 0 | 0/n/a | 34 | 1131 | 5047 | 0.7〜0.8 | 2493/743/1109/458/75/27/19/34/89 | 2036 | 70 | 628 |
| 1000 | all | aquaculturist | 17065 | 1 | 6377.2 | 227.9 | 0 | 17065/12 | 342 | 0 | 3170 | 0.8〜0.9 | 1005/195/424/1414/50/16/14/7/45 | 838 | 43 | 268 |
| 1000 | all | minter | 7 | 1 | 0 | 39.3 | 0 | 0/n/a | 0 | 0 | 6 | 1.1〜1.2 | 0/0/0/0/0/6/0/0/0 | 0 | 0 | 277 |
| 1000 | all | artisan | 766 | 1 | 0 | 2635.6 | 0 | 0/n/a | 4 | 0 | 1015 | 1.1〜1.2 | 0/8/66/419/7/273/53/99/90 | 0 | 72 | 293 |
| 1000 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 214 |
| 1000 | all | farmer | 16778 | 1 | 6207.4 | 293.5 | 0 | 16778/12 | 80 | 0 | 2596 | 0.6〜0.7 | 1397/178/204/546/39/29/16/22/165 | 1188 | 150 | 268 |
| 1000 | all | fisher_hunter | 19085 | 1 | 5061.1 | 320.7 | 1612.7 | 19085/6 | 107 | 0 | 932 | 0.9〜1.0 | 319/49/63/461/8/9/9/0/14 | 296 | 13 | 150 |
| 1000 | all | builder | 2 | 1 | 0 | 11.2 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 127 |
| 1000 | all | carry | 12 | 1 | 0 | 12.3 | 0 | 12/46.8 | 1 | 2 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1000 | all | food_preserver | 12 | 1 | 0 | 75.1 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 487 |
| 1000 | all | herder | 12873 | 1 | 2367.7 | 116.2 | 0 | 12873/6 | 46 | 0 | 668 | 0.8〜0.9 | 262/53/38/264/11/6/2/3/29 | 247 | 25 | 94 |
| 1000 | all | weaponsmith | 10 | 1 | 0 | 74.8 | 0 | 0/n/a | 0 | 0 | 25 | 1.1〜1.2 | 0/0/0/6/0/15/4/0/0 | 0 | 0 | 56 |
| 1000 | all | broker | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 20 |
| 1000 | all | interpret | 140 | 1 | 0 | 39.7 | 0 | 0/n/a | 2 | 7 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1000 | all | mercenary | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 4 |
| 1148 | all | salt_scraper | 10585 | 0.312 | 0 | 2344.5 | 0 | 0/n/a | 1150 | 2089 | 9264 | 0.6〜0.7 | 5540/981/1669/618/110/127/66/45/108 | 4965 | 72 | 1257 |
| 1148 | all | miner | 734 | 1 | 0 | 7105.7 | 0 | 0/n/a | 16 | 0 | 1513 | 1.1〜1.2 | 0/0/22/8/0/840/4/368/271 | 0 | 271 | 265 |
| 1148 | all | bell_warden | 5079 | 0.555 | 0 | 2117.3 | 0 | 0/n/a | 47 | 1003 | 5255 | 0.7〜0.8 | 1760/1016/1398/622/90/113/79/53/124 | 1357 | 101 | 785 |
| 1148 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 343 |
| 1148 | all | apothecary | 9017 | 0.710 | 0 | 9345.5 | 0 | 0/n/a | 52 | 1318 | 6394 | 0.8〜0.9 | 1928/1000/1538/1095/98/143/93/100/399 | 1321 | 325 | 942 |
| 1148 | all | aquaculturist | 21012 | 1 | 7721.6 | 264.4 | 0 | 21012/12 | 416 | 0 | 3623 | 0.9〜1.0 | 1140/193/386/1813/14/7/11/1/58 | 977 | 57 | 345 |
| 1148 | all | fisher_hunter | 24883 | 1 | 6591.8 | 388.4 | 2119.2 | 24883/6 | 102 | 0 | 1170 | 0.9〜1.0 | 381/130/54/542/9/16/2/2/34 | 330 | 32 | 218 |
| 1148 | all | minter | 10 | 1 | 0 | 58.9 | 0 | 0/n/a | 0 | 0 | 1 | 0.9〜1.0 | 0/0/0/1/0/0/0/0/0 | 0 | 0 | 385 |
| 1148 | all | farmer | 22979 | 1 | 8100.5 | 362.8 | 0 | 22979/12 | 115 | 0 | 3146 | 0.6〜0.7 | 1900/192/216/660/39/23/17/13/86 | 1621 | 76 | 355 |
| 1148 | all | herder | 17678 | 1 | 3139.2 | 150.4 | 0 | 17678/6 | 68 | 0 | 1026 | 0.7〜0.8 | 469/62/36/435/5/5/2/1/11 | 405 | 10 | 134 |
| 1148 | all | food_preserver | 18 | 1 | 0 | 120.7 | 0 | 0/n/a | 0 | 0 | 21 | 1.1〜1.2 | 0/0/0/0/0/21/0/0/0 | 0 | 0 | 665 |
| 1148 | all | carry | 11 | 1 | 0 | 11.5 | 0 | 11/55.9 | 1 | 7 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1148 | all | artisan | 978 | 1 | 0 | 3592.8 | 0 | 0/n/a | 5 | 0 | 1303 | 0.9〜1.0 | 0/3/101/584/4/339/66/108/98 | 0 | 65 | 516 |
| 1148 | all | builder | 1 | 1 | 0 | 5.1 | 0 | 0/n/a | 0 | 0 | 16 | 1.1〜1.2 | 0/0/0/0/0/16/0/0/0 | 0 | 0 | 166 |
| 1148 | all | interpret | 406 | 1 | 0 | 127.6 | 0 | 0/n/a | 0 | 12 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1148 | all | broker | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 15 |
| 1148 | all | weaponsmith | 9 | 1 | 0 | 51.8 | 0 | 0/n/a | 0 | 0 | 10 | 0.9〜1.0 | 0/0/0/5/0/5/0/0/0 | 0 | 0 | 81 |
| 1148 | all | mercenary | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 1 |
| 1296 | all | salt_scraper | 10058 | 0.208 | 0 | 1551.7 | 0 | 0/n/a | 1112 | 1792 | 8958 | 0.6〜0.7 | 5785/1105/1498/247/69/72/51/60/71 | 5303 | 50 | 1218 |
| 1296 | all | miner | 492 | 1 | 0 | 4582.5 | 0 | 0/n/a | 7 | 0 | 1065 | 1.1〜1.2 | 0/0/15/26/2/648/0/248/126 | 0 | 126 | 180 |
| 1296 | all | bell_warden | 4864 | 0.439 | 0 | 1548.3 | 0 | 0/n/a | 44 | 916 | 4178 | 0.7〜0.8 | 1986/567/1038/328/81/31/29/39/79 | 1592 | 72 | 507 |
| 1296 | all | apothecary | 8006 | 0.589 | 0 | 8010.6 | 0 | 0/n/a | 50 | 1216 | 5543 | 0.7〜0.8 | 2169/967/1330/498/84/98/58/65/274 | 1571 | 213 | 606 |
| 1296 | all | aquaculturist | 14745 | 1 | 5429.7 | 190.8 | 0 | 14745/12 | 385 | 0 | 3008 | 0.9〜1.0 | 717/158/377/1635/31/7/12/7/64 | 561 | 60 | 209 |
| 1296 | all | fisher_hunter | 15659 | 1 | 4200.3 | 251.1 | 1335.2 | 15659/6 | 112 | 0 | 831 | 0.9〜1.0 | 253/22/26/515/2/0/2/1/10 | 219 | 10 | 109 |
| 1296 | all | minter | 3 | 1 | 0 | 15.7 | 0 | 0/n/a | 0 | 0 | 1 | 1.1〜1.2 | 0/0/0/0/0/1/0/0/0 | 0 | 0 | 244 |
| 1296 | all | artisan | 633 | 1 | 0 | 2335.4 | 0 | 0/n/a | 5 | 0 | 1015 | 1.0〜1.1 | 0/3/62/438/5/243/56/102/106 | 0 | 68 | 374 |
| 1296 | all | farmer | 13815 | 1 | 4959.0 | 233.8 | 0 | 13815/12 | 98 | 0 | 2342 | 0.6〜0.7 | 1295/131/188/530/24/30/17/24/103 | 1103 | 88 | 253 |
| 1296 | all | food_preserver | 13 | 1 | 0 | 70.9 | 0 | 0/n/a | 0 | 0 | 18 | 1.1〜1.2 | 0/0/0/3/0/7/0/8/0 | 0 | 0 | 348 |
| 1296 | all | carry | 12 | 0.917 | 0 | 11.6 | 0 | 12/62.2 | 2 | 6 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1296 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 195 |
| 1296 | all | builder | 1 | 1 | 0 | 7.9 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 83 |
| 1296 | all | herder | 10573 | 1 | 1874.3 | 97.7 | 0 | 10573/6 | 59 | 0 | 715 | 0.6〜0.7 | 367/42/46/212/15/2/5/5/21 | 350 | 18 | 77 |
| 1296 | all | weaponsmith | 20 | 1 | 0 | 125.4 | 0 | 0/n/a | 0 | 0 | 37 | 1.1〜1.2 | 0/0/0/16/0/13/2/6/0 | 0 | 0 | 52 |
| 1296 | all | broker | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 12 |
| 1296 | all | interpret | 95 | 1 | 0 | 23.7 | 0 | 0/n/a | 1 | 5 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1333 | all | salt_scraper | 11410 | 0.367 | 0 | 2835.2 | 0 | 0/n/a | 880 | 2487 | 8994 | 0.6〜0.7 | 5529/1064/1391/501/112/125/94/70/108 | 4836 | 86 | 1268 |
| 1333 | all | miner | 777 | 1 | 0 | 7727.3 | 0 | 0/n/a | 46 | 0 | 2120 | 1.1〜1.2 | 11/23/62/137/28/1052/33/414/360 | 10 | 360 | 290 |
| 1333 | all | apothecary | 11610 | 0.571 | 0 | 9871.0 | 0 | 0/n/a | 78 | 1489 | 7815 | 0.7〜0.8 | 2930/1290/1702/953/128/211/96/123/382 | 2170 | 310 | 1051 |
| 1333 | all | bell_warden | 7547 | 0.442 | 0 | 2594.0 | 0 | 0/n/a | 59 | 1209 | 6020 | 0.7〜0.8 | 2534/1097/1253/664/105/94/73/52/148 | 2018 | 109 | 736 |
| 1333 | all | aquaculturist | 21980 | 1 | 8483.4 | 332.4 | 0 | 21980/12 | 639 | 0 | 5179 | 0.9〜1.0 | 1221/220/657/2954/24/18/12/9/64 | 1026 | 54 | 355 |
| 1333 | all | minter | 16 | 1 | 0 | 78.7 | 0 | 0/n/a | 0 | 0 | 16 | 1.1〜1.2 | 0/0/0/0/0/16/0/0/0 | 0 | 0 | 402 |
| 1333 | all | fisher_hunter | 27385 | 1 | 7504.7 | 452.2 | 2414.2 | 27385/6 | 200 | 0 | 1499 | 0.9〜1.0 | 343/69/56/991/4/9/4/1/22 | 304 | 21 | 176 |
| 1333 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 331 |
| 1333 | all | weaponsmith | 30 | 1 | 0 | 198.3 | 0 | 0/n/a | 0 | 0 | 41 | 0.9〜1.0 | 0/0/0/25/0/11/0/5/0 | 0 | 0 | 93 |
| 1333 | all | artisan | 1084 | 1 | 0 | 3984.6 | 0 | 0/n/a | 11 | 0 | 1495 | 1.1〜1.2 | 3/9/127/497/5/468/81/150/155 | 2 | 98 | 489 |
| 1333 | all | farmer | 24349 | 1 | 9114.4 | 380.0 | 0 | 24349/12 | 152 | 0 | 3858 | 0.6〜0.7 | 2259/289/305/740/48/35/17/21/144 | 1940 | 126 | 443 |
| 1333 | all | herder | 18956 | 1 | 3592.0 | 159.4 | 0 | 18956/6 | 82 | 0 | 1247 | 0.7〜0.8 | 610/151/32/382/6/11/7/5/43 | 549 | 41 | 150 |
| 1333 | all | carry | 8 | 1 | 0 | 7.3 | 0 | 8/46 | 1 | 5 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1333 | all | food_preserver | 7 | 1 | 0 | 63.0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 723 |
| 1333 | all | builder | 3 | 1 | 0 | 11.7 | 0 | 0/n/a | 0 | 0 | 6 | 1.3〜1.4 | 0/0/0/0/0/0/0/6/0 | 0 | 0 | 197 |
| 1333 | all | interpret | 106 | 1 | 0 | 26.8 | 0 | 0/n/a | 0 | 12 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 0 |
| 1333 | all | mercenary | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 5 |
| 1333 | all | broker | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 40 |

## 未接続・取れなかった値

- 実収穫：個人の採取（職でない採取の旅）、伐採・鋳造・保存（領域の合計で動く経路）、牧畜の素材、運搬の買い出し（自分の買い物）は一巡りに接続していない。
- 実収穫の被害：毒（塩化・霧化）と道具の破損は数えていない（傷を負ったティックだけ）。
- 制度予期：治療はつないでいない。民兵は測定器で数えるだけで、個体の担い手は置かない。
- 仲介を経た信念：情報を運ぶのは会話の仲介だけ。売買の仲介は信念を運ばないので、件数だけを別欄に出す。
- 裁き・免許・民兵：名前のラベルが付く仕組みがないため、ラベルの Tick は n/a。
- 概念：利用者は呼び出し側で確定している個体（経験した人・治療者と患者・意見箱を使った人）。担い手は実体の担い手が生きている時だけ。
