<!-- 最新の測定：reports/2026-12-21-bf3ae64-stage1-relay-place-mate-8000-main.md と同じ内容 -->

# stage1-relay-place-mate-8000 測定（bf3ae64）

- 指示書: docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md（前々指示 docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md、前指示 docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md。表の定義の整理は docs/human-emergence-causal-repair-spec-2026-12-14.md 事前整理）
- 実行した条件: main
- 基準コード: e48e8980e428c2ced05a2c491bb2dc5099864e78
- 対象コミット: bf3ae64b80accf2ba1ed42f726caeb92fbcdbc1d（作業ツリーの src・scripts の変更 なし）
- 変更ファイル（基準から）: scripts/commerceReport.ts、scripts/emergence/attentionSection.mjs、scripts/emergence/attentionStructureCheck.ts、scripts/emergence/baseBuildSection.mjs、scripts/emergence/baseBuildStructureCheck.ts、scripts/emergence/baseDecideSelfStructureCheck.ts、scripts/emergence/baseEntryStructureCheck.ts、scripts/emergence/baseEntryTrack.ts、scripts/emergence/baseRun.ts、scripts/emergence/birthFoodStructureCheck.ts、scripts/emergence/cacheForageStructureCheck.ts、scripts/emergence/childBodyStayStructureCheck.ts、scripts/emergence/childStayStructureCheck.ts、scripts/emergence/childVoiceRawSection.mjs、scripts/emergence/childVoiceRawStructureCheck.ts、scripts/emergence/childVoiceResponderSection.mjs、scripts/emergence/childVoiceResponderStructureCheck.ts、scripts/emergence/childWorkStructureCheck.ts、scripts/emergence/clothAtStructureCheck.ts、scripts/emergence/clothInheritStructureCheck.ts、scripts/emergence/clothSkipStructureCheck.ts、scripts/emergence/conflictTradeProbe.ts、scripts/emergence/copresenceSection.mjs、scripts/emergence/copresenceStructureCheck.ts、scripts/emergence/dwellAtStructureCheck.ts、scripts/emergence/emergenceReport.mjs、scripts/emergence/estateAtStructureCheck.ts、scripts/emergence/familyBirthStructureCheck.ts、scripts/emergence/familyReturnStructureCheck.ts、scripts/emergence/familySection.mjs、scripts/emergence/fishWildStructureCheck.ts、scripts/emergence/forageStructureCheck.ts、scripts/emergence/gridCheck.ts、scripts/emergence/handOffSection.mjs、scripts/emergence/handOffStructureCheck.ts、scripts/emergence/handOffTrack.ts、scripts/emergence/individualSection.mjs、scripts/emergence/individualStructureCheck.ts、scripts/emergence/infoLearnSection.mjs、scripts/emergence/infoLearnStructureCheck.ts、scripts/emergence/inheritAtStructureCheck.ts、scripts/emergence/judgmentSection.mjs、scripts/emergence/kinAtHumanStructureCheck.ts、scripts/emergence/kinAtStructureCheck.ts、scripts/emergence/kinBuyHumanStructureCheck.ts、scripts/emergence/kirimizuPlacesStructureCheck.ts、scripts/emergence/kirimizuSection.mjs、scripts/emergence/landShareSection.mjs、scripts/emergence/landShareStructureCheck.ts、scripts/emergence/mateConsentSection.mjs、scripts/emergence/mateConsentStructureCheck.ts、scripts/emergence/mendAtStructureCheck.ts、scripts/emergence/mendStructureCheck.ts、scripts/emergence/merchantExchangeSection.mjs、scripts/emergence/merchantExchangeStructureCheck.ts、scripts/emergence/mineralStructureCheck.ts、scripts/emergence/miningSkirmishSection.mjs、scripts/emergence/nascentNodeAmountTrack.ts、scripts/emergence/nascentSupportStructureCheck.ts、scripts/emergence/nascentSupportTrack.ts、scripts/emergence/nascentSupportWireTrack.ts、scripts/emergence/nativeOriginSection.mjs、scripts/emergence/nativeOriginStructureCheck.ts、scripts/emergence/nearPerceivedStructureCheck.ts、scripts/emergence/oneJudgmentStructureCheck.ts、scripts/emergence/ownDayDecaySection.mjs、scripts/emergence/ownDayDecayStructureCheck.ts、scripts/emergence/ownGoodsSection.mjs、scripts/emergence/ownGoodsStructureCheck.ts、scripts/emergence/ownGoodsTrack.ts、scripts/emergence/patrolSection.mjs、scripts/emergence/patrolStructureCheck.ts、scripts/emergence/perceptionClosureSection.mjs、scripts/emergence/perceptionClosureStructureCheck.ts、scripts/emergence/placeCapacitySection.mjs、scripts/emergence/placeCapacityStructureCheck.ts、scripts/emergence/placeCapacityTrack.ts、scripts/emergence/relayPlaceMateTrack.ts、scripts/emergence/runOne.ts、scripts/emergence/seaEatStructureCheck.ts、scripts/emergence/shoreStructureCheck.ts、scripts/emergence/socialOrgSection.mjs、scripts/emergence/socialOrgStructureCheck.ts、scripts/emergence/socialRemainderSection.mjs、scripts/emergence/socialRemainderStructureCheck.ts、scripts/emergence/stage1EconomySection.mjs、scripts/emergence/stage1EconomyStructureCheck.ts、scripts/emergence/stage1RemainderStructureCheck.ts、scripts/emergence/storeForageStructureCheck.ts、scripts/emergence/tertiaryReceiverSection.mjs、scripts/emergence/tertiaryReceiverStructureCheck.ts、scripts/emergence/threatBase.ts、scripts/emergence/threatPerceptionStructureCheck.ts、scripts/emergence/threatSection.mjs、scripts/emergence/threatSideSection.mjs、scripts/emergence/threatSideStructureCheck.ts、scripts/emergence/threatSpaceSection.mjs、scripts/emergence/threatSpaceStructureCheck.ts、scripts/emergence/tongueInputProbe.ts、scripts/emergence/tongueSettleProbe.ts、scripts/emergence/tongueSettleStructureCheck.ts、scripts/emergence/upbringingSection.mjs、scripts/emergence/upbringingStructureCheck.ts、scripts/emergence/upbringingTrack.ts、scripts/emergence/venueOwnTimeSection.mjs、scripts/emergence/venueOwnTimeStructureCheck.ts、scripts/emergence/wGuessForceStructureCheck.ts、scripts/emergence/wInferenceSection.mjs、scripts/emergence/wInferenceStructureCheck.ts、scripts/emergence/waymarkAtStructureCheck.ts、scripts/emergence/workBenchSection.mjs、scripts/emergence/workBenchStructureCheck.ts、scripts/informationVerification.ts、scripts/ledgerReport.ts、scripts/loadReport.ts、scripts/relationVerification.ts、scripts/speciesSocietyVerification.ts、src/data/senses.ts、src/data/threatSenses.ts、src/data/worldConstants.ts、src/engine/Attention.ts、src/engine/AttentionMeter.ts、src/engine/AwakeningMeter.ts、src/engine/BaseBuildMeter.ts、src/engine/BaseBuilding.ts、src/engine/BeastTalk.ts、src/engine/BeliefMissions.ts、src/engine/BeliefSystem.ts、src/engine/BellGuide.ts、src/engine/CaravanCompany.ts、src/engine/Carrying.ts、src/engine/ChildMoveMeter.ts、src/engine/ChildVoice.ts、src/engine/ChildVoiceHandOff.ts、src/engine/ChildWork.ts、src/engine/CommunityMeter.ts、src/engine/CommunityPatterns.ts、src/engine/ConceptEmergence.ts、src/engine/ConceptSpread.ts、src/engine/ConceptViews.ts、src/engine/ConflictAndCommunityEngine.ts、src/engine/Construction.ts、src/engine/CopresenceMeter.ts、src/engine/DesireWealth.ts、src/engine/Desires.ts、src/engine/EmergenceMeter.ts、src/engine/Exposure.ts、src/engine/Family.ts、src/engine/FamilyMeter.ts、src/engine/FamilyReturn.ts、src/engine/FateAndMortalityProcessor.ts、src/engine/FoodMarket.ts、src/engine/Gatherings.ts、src/engine/Harvesting.ts、src/engine/HumanWays.ts、src/engine/HumanoidMeter.ts、src/engine/HumanoidSense.ts、src/engine/IgnitionFunnel.ts、src/engine/IndividualMeter.ts、src/engine/IndustrySupplyChainEngine.ts、src/engine/InfoLearnMeter.ts、src/engine/InformationPropagation.ts、src/engine/InformationSituations.ts、src/engine/Inheritance.ts、src/engine/InstitutionExpectation.ts、src/engine/InterpreterFollow.ts、src/engine/InterpreterMeter.ts、src/engine/InterpreterSense.ts、src/engine/JobAssignment.ts、src/engine/JobDemand.ts、src/engine/JudgmentMeter.ts、src/engine/KinReadMeter.ts、src/engine/KirimizuMeter.ts、src/engine/KirimizuPlaces.ts、src/engine/LandPlots.ts、src/engine/Languages.ts、src/engine/LeakMeter.ts、src/engine/LearningCountermeasures.ts、src/engine/LearningCycle.ts、src/engine/LearningExchange.ts、src/engine/MateBonds.ts、src/engine/MateConsent.ts、src/engine/MateConsentMeter.ts、src/engine/Mechanisms.ts、src/engine/Medicine.ts、src/engine/MerchantExchange.ts、src/engine/MeterScope.ts、src/engine/MiningSkirmishSense.ts、src/engine/MissionSystem.ts、src/engine/NativeConcepts.ts、src/engine/NativeMetabolism.ts、src/engine/NativeOrigin.ts、src/engine/NativeProblems.ts、src/engine/NativeWays.ts、src/engine/NecessityConcepts.ts、src/engine/OrganizationSystem.ts、src/engine/OwnDay.ts、src/engine/OwnGoods.ts、src/engine/OwnRawUse.ts、src/engine/OwnedStock.ts、src/engine/ParentHandOff.ts、src/engine/Patrol.ts、src/engine/PlaceCapacity.ts、src/engine/PlaceCapacityMeter.ts、src/engine/PlaceEffect.ts、src/engine/PlayerCharacters.ts、src/engine/PopulationCarryingCapacity.ts、src/engine/QuestBoard.ts、src/engine/QuestWitness.ts、src/engine/ReactionMove.ts、src/engine/ReactionMoveMeter.ts、src/engine/RecordedMedia.ts、src/engine/Relations.ts、src/engine/Renown.ts、src/engine/RestMeal.ts、src/engine/SelfProvision.ts、src/engine/SharedActivity.ts、src/engine/SimulationEngine.ts、src/engine/Skills.ts、src/engine/SocialInstitutions.ts、src/engine/SocietySystem.ts、src/engine/SpeakerTrust.ts、src/engine/TertiaryService.ts、src/engine/ThreatMotive.ts、src/engine/ThreatPerception.ts、src/engine/ThreatPerceptionMeter.ts、src/engine/ThreatReaction.ts、src/engine/ThreatSense.ts、src/engine/ThreatShiftMeter.ts、src/engine/ThreatSideMeter.ts、src/engine/ThreatSpaceMeter.ts、src/engine/ThreatSystem.ts、src/engine/Trade.ts、src/engine/TradeLedger.ts、src/engine/TradeTrace.ts、src/engine/Upbringing.ts、src/engine/VeinSight.ts、src/engine/VenueOwnTime.ts、src/engine/Venues.ts、src/engine/VoiceResponder.ts、src/engine/WForces.ts、src/engine/WInference.ts、src/engine/WInferenceMeter.ts、src/engine/WildPredators.ts、src/engine/WorkBench.ts、src/engine/WorkReturns.ts、src/engine/WorkRounds.ts、src/engine/WorkSettlement.ts、src/engine/WorldLifecycleProcesses.ts、src/engine/WorldObjects.ts、src/engine/WorldProcesses.ts、src/engine/space/CaveIns.ts、src/engine/space/CaveOmens.ts、src/engine/space/Fatigue.ts、src/engine/space/Load.ts、src/engine/space/PlacePackets.ts、src/engine/space/Sight.ts、src/engine/space/SocialPackets.ts、src/engine/space/SpaceSystem.ts、src/engine/space/SpatialCountermeasures.ts、src/engine/space/SpatialEvents.ts、src/engine/space/SpatialMovement.ts、src/engine/space/ThreatDens.ts、src/engine/space/WayTelling.ts、src/models/AgeRest.ts、src/models/AgentBehavior.ts、src/models/AgentInteraction.ts、src/models/BandStages.ts、src/models/BaseBuildTypes.ts、src/models/BodyTerms.ts、src/models/CommerceTypes.ts、src/models/EcosystemGrid.ts、src/models/ExpectationTypes.ts、src/models/FamilyMeterTypes.ts、src/models/HumanBehavior.ts、src/models/InformationTypes.ts、src/models/LanguageTypes.ts、src/models/LearningTypes.ts、src/models/LedgerTypes.ts、src/models/LifestyleFeedback.ts、src/models/LoadTypes.ts、src/models/NascentBody.ts、src/models/NativeImpulses.ts、src/models/NativeSocialLife.ts、src/models/OneJudgment.ts、src/models/RelationTypes.ts、src/models/SeaHomeward.ts、src/models/SkillTypes.ts、src/models/SocietyTypes.ts、src/models/SpaceTypes.ts、src/models/SpeciesSociety.ts、src/models/UpbringingTypes.ts、src/models/VenueTypes.ts、src/models/WorldAgent.ts、src/models/WorldState.ts、src/models/types.ts、src/repositories/SimulationHistoryRepository.ts、src/utils/spatialGrid.ts
- 型チェック: 失敗

```
scripts/emergence/socialRemainderStructureCheck.ts(12,30): error TS2307: Cannot find module 'node:fs' or its corresponding type declarations.
scripts/emergence/socialRemainderStructureCheck.ts(231,18): error TS7006: Parameter 'line' implicitly has an 'any' type.
scripts/emergence/socialRemainderStructureCheck.ts(231,24): error TS7006: Parameter 'i' implicitly has an 'any' type.

```
- ビルド: 成功（npx vite build：dist/index.html 29.14 kB │ gzip: 7.76 kB、dist/assets/index-BAPOLPCM.css 55.37 kB │ gzip: 10.60 kB、dist/assets/index-bRBF6Vu9.js 1,475.12 kB │ gzip: 481.34 kB）
- 実行環境: Node v22.23.5、CPU 4（Intel(R) Xeon(R) Processor @ 2.30GHz）、メモリ 15.7GB、並列度 2
- 所要時間（全体）: 167秒

## 基準・前レポート・今回の主要数字（各シード × 8000 Tick、三機構すべて有効）

- 基準: e48e8980e428c2ced05a2c491bb2dc5099864e78（このスクリプトの base 条件で同じ環境で測った値。測っていなければ n/a）
- 前レポート: b8f31c3（reports/2026-12-14-0dc0c58-emergence.md。表から読んだ値。）
- 今回: bf3ae64

| シード | 出所 | 人間 | 山の民 | 海の民 | 人間の最多 | 世界の終わり | 混血出生 | 人間同士の出生 | 「混血の誕生（累計）」の欄 | 施設 | 住まい | 概念 試み/命名 | 協定 成立/破棄 | 通訳 | 仲介 会話/売買 | 裁き | 免許料 | 無免許 | 民兵 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 基準 e48e898 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| 1000 | 前 b8f31c3 | 374 | 38 | 91 | 437 | 0 | n/a | n/a | n/a | 25 | 384 | 1737/45 | 17/5 | 10 | 0/112 | 230 | 0 | 0 | 114 |
| 1000 | 今回 bf3ae64 | 0 | 34 | 71 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 981/10 | 0/0 | 0 | 0/0 | 9 | 0 | 0 | 0 |
| 2000 | 基準 e48e898 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| 2000 | 今回 bf3ae64 | 0 | 34 | 70 | 0 | 0 | 0 | 0 | 0 | 19 | 0 | 1037/2 | 0/0 | 0 | 0/0 | 5 | 0 | 0 | 0 |
| 3000 | 基準 e48e898 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| 3000 | 今回 bf3ae64 | 0 | 33 | 74 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 978/8 | 0/0 | 0 | 0/0 | 22 | 0 | 0 | 0 |
| 4242 | 基準 e48e898 | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a | n/a |
| 4242 | 今回 bf3ae64 | 0 | 35 | 74 | 0 | 0 | 0 | 0 | 0 | 19 | 0 | 947/5 | 0/0 | 0 | 0/0 | 7 | 0 | 0 | 0 |

- 混血出生・人間同士の出生は Family の出生の内訳（birthsHybrid / birthsPure。お産で子が亡くなった分は入らない）。「混血の誕生（累計）」の欄（state.totalHybridsBorn）は人間同士の出生でも増える、これまでの欄。

### 成熟した世界の Tick 時間（基準と今回、同じ環境）

| シード | 出所 | 区間 | 中央値ms | 95%ms | 最大ms | 人口 最小/平均/最大 | 所要秒 | メモリMB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 今回 bf3ae64 | t6000_7000（6001〜7000） | 5.69 | 10.56 | 51.74 | 100/109/118 | 83 | 222 |
| 1000 | 今回 bf3ae64 | busiest1000（1〜1000） | 21.87 | 82.13 | 162.99 | 77/177/263 | 83 | 222 |
| 2000 | 今回 bf3ae64 | t6000_7000（6001〜7000） | 6.35 | 11.80 | 23.32 | 103/110/120 | 83 | 306 |
| 2000 | 今回 bf3ae64 | busiest1000（1〜1000） | 22.78 | 80.33 | 196.67 | 75/176/263 | 83 | 306 |
| 3000 | 今回 bf3ae64 | t6000_7000（6001〜7000） | 5.76 | 11.52 | 37.07 | 101/110/116 | 79 | 253 |
| 3000 | 今回 bf3ae64 | busiest1000（1〜1000） | 23.86 | 75.69 | 156.13 | 76/177/260 | 79 | 253 |
| 4242 | 今回 bf3ae64 | t6000_7000（6001〜7000） | 5.89 | 11.13 | 28.86 | 100/109/116 | 82 | 286 |
| 4242 | 今回 bf3ae64 | busiest1000（1〜1000） | 24.20 | 72.64 | 186.54 | 75/177/263 | 82 | 286 |

- 基準と今回は世界の歩みが違うので、同じ区間でも人口が違う。人口の欄を並べて出す。

## 本測定（4シード × 8000 Tick、三機構すべて有効）

| シード | 条件 | Tick | 人間 | 山の民 | 海の民 | 人間の最多 | 世界の終わり | 施設 | 住まい | 概念 試み/命名 | 協定 成立/破棄 | 通訳 | 仲介 会話/売買 | 裁き | 科料 | 免許料 | 無免許 | 民兵 | 所要秒 | メモリMB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 三機構すべて有効 | 8000 | 0 | 34 | 71 | 0 | 0 | 14 | 0 | 981/10 | 0/0 | 0 | 0/0 | 9 | 0.08 | 0 | 0 | 0 | 83 | 222 |
| 2000 | 三機構すべて有効 | 8000 | 0 | 34 | 70 | 0 | 0 | 19 | 0 | 1037/2 | 0/0 | 0 | 0/0 | 5 | 0 | 0 | 0 | 0 | 83 | 306 |
| 3000 | 三機構すべて有効 | 8000 | 0 | 33 | 74 | 0 | 0 | 11 | 0 | 978/8 | 0/0 | 0 | 0/0 | 22 | 0.37 | 0 | 0 | 0 | 79 | 253 |
| 4242 | 三機構すべて有効 | 8000 | 0 | 35 | 74 | 0 | 0 | 19 | 0 | 947/5 | 0/0 | 0 | 0/0 | 7 | 0 | 0 | 0 | 0 | 82 | 286 |

### 創発測定器（制度別）

| シード | 条件 | 制度 | 反復 | 反復率/1000Tick | 異なる利用者 | 異なる担い手 | 対価あり | 対価なし | 対価合計 | 最初 | 最後 | 持続 | 世代越えの反復 | ラベルのTick | ラベル前の反復 | 反作用 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | market | 568 | 71 | 295 | 313 | 568 | 0 | 53.40 | 646 | 7951 | 7305 | 0 | まだ | 568 | 0 |
| 1000 | all | workshop | 1 | 0.13 | 1 | 1 | 1 | 0 | 0.38 | 7828 | 7828 | 0 | 0 | まだ | 1 | 0 |
| 1000 | all | interpret | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 1000 | all | trial | 9 | 1.13 | 9 | 5 | 2 | 7 | 0.08 | 400 | 2900 | 2500 | 0 | n/a（名前の付く仕組みがない） | 9 | 0 |
| 1000 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 1000 | all | concept | 9054 | 1131.75 | 743 | 236 | 0 | 0 | 0 | 392 | 7963 | 7571 | 0 | 794 | 356 | 0 |
| 1000 | all | pact | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 1000 | all | militia | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 2000 | all | market | 237 | 29.63 | 144 | 160 | 237 | 0 | 21.05 | 750 | 7993 | 7243 | 0 | まだ | 237 | 0 |
| 2000 | all | workshop | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 2000 | all | interpret | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 2000 | all | trial | 5 | 0.63 | 5 | 4 | 0 | 5 | 0 | 500 | 1000 | 500 | 0 | n/a（名前の付く仕組みがない） | 5 | 0 |
| 2000 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 2000 | all | concept | 2291 | 286.38 | 415 | 122 | 0 | 0 | 0 | 371 | 7971 | 7600 | 0 | 1076 | 339 | 0 |
| 2000 | all | pact | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 2000 | all | militia | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 3000 | all | market | 663 | 82.88 | 320 | 368 | 663 | 0 | 59.15 | 649 | 8000 | 7351 | 0 | まだ | 663 | 0 |
| 3000 | all | workshop | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 3000 | all | interpret | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 3000 | all | trial | 22 | 2.75 | 16 | 7 | 3 | 19 | 0.37 | 500 | 8000 | 7500 | 0 | n/a（名前の付く仕組みがない） | 22 | 0 |
| 3000 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 3000 | all | concept | 3208 | 401 | 460 | 150 | 0 | 0 | 0 | 353 | 7989 | 7636 | 0 | 3609 | 1206 | 0 |
| 3000 | all | pact | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 3000 | all | militia | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 4242 | all | market | 435 | 54.38 | 246 | 263 | 435 | 0 | 38.63 | 886 | 7988 | 7102 | 0 | まだ | 435 | 0 |
| 4242 | all | workshop | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 4242 | all | interpret | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 4242 | all | trial | 7 | 0.88 | 7 | 5 | 0 | 7 | 0 | 300 | 1200 | 900 | 0 | n/a（名前の付く仕組みがない） | 7 | 0 |
| 4242 | all | license | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |
| 4242 | all | concept | 4253 | 531.63 | 552 | 144 | 0 | 0 | 0 | 383 | 8000 | 7617 | 0 | 932 | 363 | 0 |
| 4242 | all | pact | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | まだ | 0 | 0 |
| 4242 | all | militia | 0 | 0 | 0 | 0 | 0 | 0 | 0 | -1 | -1 | n/a | 0 | n/a（名前の付く仕組みがない） | 0 | 0 |

- 第三者予期は下の予期の表（標本）。協定のラベル前の行動は「最初の協定より前の、領域をまたぐ売り買い」の数:

  - シード1000 all: 153
  - シード2000 all: 41
  - シード3000 all: 134
  - シード4242 all: 113

### 話し手への信頼と二説

| シード | 条件 | 聞いた | 目撃 | 記録 | 独立の裏付け | 同じ話し手の反復 | 目撃の見直し | 裏付け（話題別） | 外れ（話題別） | 話し手の信頼 上/下 | 仲介者の信頼 上/下 | 接触記憶になし | 二説を持ち始め | 切替 | 三つ目で押し出し | 捨てた | 二説の平均保持Tick | 作り方 試行/失敗 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 36018 | 130055 | 2 | 2368 | 2209 | 96824 | threat 1230 | threat 34 | 871/21 | 0/0 | 372 | 6510 | 722 | 48396 | 0 | 21.6 | 0/0 |
| 2000 | all | 60953 | 156803 | 6 | 3307 | 2927 | 122130 | threat 1840 | threat 49 | 1212/26 | 0/0 | 651 | 7842 | 1035 | 69939 | 0 | 19.6 | 0/0 |
| 3000 | all | 38447 | 116864 | 4 | 2600 | 2471 | 89203 | threat 1375 | threat 44 | 978/33 | 0/0 | 408 | 6601 | 840 | 44378 | 1 | 23.8 | 0/0 |
| 4242 | all | 36492 | 112768 | 7 | 2316 | 2216 | 81752 | threat 1349 | threat 30 | 931/17 | 0/0 | 431 | 6209 | 673 | 46910 | 0 | 25.1 | 0/0 |

| シード | 条件 | Tick | 今信じている説 | 二説を持つ | 聞いた説の確信の平均 | 同じ説の客観的な正確さの平均 | 差（確信−正確さ） | 信頼の動いた接触記憶 | 信頼の分布 0-.2/.2-.4/.4-.6/.6-.8/.8-1 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 500 | 249 | 144 | 0.734 | 0.718 | 0.016 | 28 | 0/0/28/0/0 |
| 1000 | all | 1000 | 168 | 94 | 0.725 | 0.766 | -0.041 | 44 | 0/0/44/0/0 |
| 1000 | all | 1500 | 157 | 81 | 0.719 | 0.772 | -0.053 | 27 | 0/0/27/0/0 |
| 1000 | all | 2000 | 156 | 95 | 0.700 | 0.825 | -0.125 | 47 | 0/0/47/0/0 |
| 1000 | all | 2500 | 115 | 51 | 0.724 | 0.723 | 0.001 | 13 | 0/0/13/0/0 |
| 1000 | all | 3000 | 133 | 70 | 0.743 | 0.784 | -0.041 | 35 | 0/0/35/0/0 |
| 1000 | all | 3500 | 120 | 63 | 0.738 | 0.797 | -0.059 | 14 | 0/0/14/0/0 |
| 1000 | all | 4000 | 117 | 58 | 0.718 | 0.784 | -0.066 | 19 | 0/0/19/0/0 |
| 1000 | all | 4500 | 114 | 62 | 0.762 | 0.703 | 0.059 | 24 | 0/0/24/0/0 |
| 1000 | all | 5000 | 117 | 66 | 0.678 | 0.810 | -0.132 | 15 | 0/0/15/0/0 |
| 1000 | all | 5500 | 118 | 59 | 0.737 | 0.805 | -0.068 | 34 | 0/0/34/0/0 |
| 1000 | all | 6000 | 124 | 56 | 0.700 | 0.719 | -0.019 | 22 | 0/0/22/0/0 |
| 1000 | all | 6500 | 112 | 75 | 0.748 | 0.813 | -0.064 | 31 | 0/0/31/0/0 |
| 1000 | all | 7000 | 125 | 68 | 0.714 | 0.669 | 0.045 | 25 | 0/0/25/0/0 |
| 1000 | all | 7500 | 129 | 70 | 0.706 | 0.741 | -0.035 | 18 | 0/0/18/0/0 |
| 1000 | all | 8000 | 117 | 56 | 0.700 | 0.816 | -0.116 | 21 | 0/0/21/0/0 |
| 2000 | all | 500 | 223 | 161 | 0.737 | 0.693 | 0.044 | 48 | 0/0/47/1/0 |
| 2000 | all | 1000 | 172 | 105 | 0.780 | 0.759 | 0.022 | 56 | 0/0/56/0/0 |
| 2000 | all | 1500 | 161 | 89 | 0.732 | 0.773 | -0.042 | 44 | 0/0/43/1/0 |
| 2000 | all | 2000 | 142 | 83 | 0.738 | 0.719 | 0.019 | 55 | 0/0/55/0/0 |
| 2000 | all | 2500 | 143 | 84 | 0.726 | 0.753 | -0.028 | 49 | 0/0/49/0/0 |
| 2000 | all | 3000 | 130 | 70 | 0.736 | 0.748 | -0.012 | 39 | 0/0/39/0/0 |
| 2000 | all | 3500 | 126 | 71 | 0.700 | 0.613 | 0.087 | 36 | 0/0/36/0/0 |
| 2000 | all | 4000 | 106 | 43 | 0.732 | 0.741 | -0.010 | 25 | 0/0/25/0/0 |
| 2000 | all | 4500 | 128 | 69 | 0.713 | 0.774 | -0.061 | 45 | 0/0/45/0/0 |
| 2000 | all | 5000 | 123 | 58 | 0.700 | 0.723 | -0.023 | 36 | 0/0/36/0/0 |
| 2000 | all | 5500 | 121 | 58 | 0.709 | 0.692 | 0.017 | 28 | 0/0/28/0/0 |
| 2000 | all | 6000 | 119 | 55 | 0.743 | 0.753 | -0.009 | 14 | 0/0/14/0/0 |
| 2000 | all | 6500 | 115 | 66 | 0.700 | 0.728 | -0.028 | 28 | 0/0/28/0/0 |
| 2000 | all | 7000 | 111 | 64 | 0.737 | 0.762 | -0.025 | 28 | 0/0/27/1/0 |
| 2000 | all | 7500 | 109 | 61 | 0.740 | 0.784 | -0.044 | 33 | 0/0/33/0/0 |
| 2000 | all | 8000 | 124 | 60 | 0.724 | 0.813 | -0.089 | 31 | 0/0/31/0/0 |
| 3000 | all | 500 | 223 | 142 | 0.737 | 0.703 | 0.034 | 38 | 0/0/38/0/0 |
| 3000 | all | 1000 | 174 | 108 | 0.759 | 0.797 | -0.038 | 54 | 0/0/54/0/0 |
| 3000 | all | 1500 | 155 | 92 | 0.787 | 0.806 | -0.020 | 48 | 0/0/48/0/0 |
| 3000 | all | 2000 | 140 | 75 | 0.700 | 0.824 | -0.124 | 38 | 0/0/38/0/0 |
| 3000 | all | 2500 | 138 | 75 | 0.718 | 0.776 | -0.058 | 35 | 0/0/35/0/0 |
| 3000 | all | 3000 | 123 | 56 | 0.750 | 0.758 | -0.008 | 18 | 0/0/18/0/0 |
| 3000 | all | 3500 | 125 | 66 | 0.677 | 0.754 | -0.077 | 25 | 0/0/25/0/0 |
| 3000 | all | 4000 | 121 | 62 | 0.738 | 0.765 | -0.027 | 31 | 0/0/31/0/0 |
| 3000 | all | 4500 | 115 | 59 | 0.577 | 0.771 | -0.194 | 38 | 0/0/38/0/0 |
| 3000 | all | 5000 | 101 | 56 | 0.640 | 0.725 | -0.085 | 19 | 0/0/18/1/0 |
| 3000 | all | 5500 | 123 | 63 | 0.704 | 0.754 | -0.050 | 31 | 0/0/31/0/0 |
| 3000 | all | 6000 | 123 | 52 | 0.706 | 0.740 | -0.034 | 22 | 0/0/22/0/0 |
| 3000 | all | 6500 | 125 | 61 | 0.724 | 0.787 | -0.063 | 33 | 0/0/32/1/0 |
| 3000 | all | 7000 | 121 | 63 | 0.727 | 0.784 | -0.057 | 13 | 0/0/13/0/0 |
| 3000 | all | 7500 | 124 | 72 | 0.705 | 0.759 | -0.055 | 32 | 0/0/32/0/0 |
| 3000 | all | 8000 | 123 | 63 | 0.687 | 0.770 | -0.083 | 22 | 0/0/22/0/0 |
| 4242 | all | 500 | 235 | 156 | 0.735 | 0.717 | 0.018 | 38 | 0/0/38/0/0 |
| 4242 | all | 1000 | 180 | 99 | 0.700 | 0.822 | -0.122 | 41 | 0/0/40/1/0 |
| 4242 | all | 1500 | 154 | 97 | 0.800 | 0.819 | -0.019 | 48 | 0/0/45/3/0 |
| 4242 | all | 2000 | 130 | 79 | 0.700 | 0.801 | -0.101 | 27 | 0/0/26/1/0 |
| 4242 | all | 2500 | 125 | 68 | 0.736 | 0.719 | 0.017 | 26 | 0/0/26/0/0 |
| 4242 | all | 3000 | 127 | 65 | 0.700 | 0.741 | -0.041 | 14 | 0/0/14/0/0 |
| 4242 | all | 3500 | 128 | 84 | 0.767 | 0.696 | 0.071 | 39 | 0/0/39/0/0 |
| 4242 | all | 4000 | 127 | 73 | 0.726 | 0.728 | -0.002 | 27 | 0/0/27/0/0 |
| 4242 | all | 4500 | 119 | 50 | 0.647 | 0.725 | -0.078 | 17 | 0/0/17/0/0 |
| 4242 | all | 5000 | 109 | 56 | 0.740 | 0.758 | -0.018 | 17 | 0/0/17/0/0 |
| 4242 | all | 5500 | 138 | 80 | 0.743 | 0.762 | -0.019 | 35 | 0/0/35/0/0 |
| 4242 | all | 6000 | 128 | 58 | 0.739 | 0.743 | -0.004 | 18 | 0/0/18/0/0 |
| 4242 | all | 6500 | 123 | 61 | 0.733 | 0.740 | -0.007 | 35 | 0/0/35/0/0 |
| 4242 | all | 7000 | 117 | 64 | 0.722 | 0.797 | -0.074 | 35 | 0/0/35/0/0 |
| 4242 | all | 7500 | 118 | 55 | 0.700 | 0.755 | -0.055 | 33 | 0/0/33/0/0 |
| 4242 | all | 8000 | 129 | 71 | 0.753 | 0.773 | -0.020 | 30 | 0/0/30/0/0 |

### 実収穫（終了時に生きている人の技能ごとの要約）

| シード | 条件 | 技能 | 人 | 試行 | 成功率 | 食料/巡 | 塩貨/巡 | 素材/巡 | Tick/巡 | 被害 | 未払い・売れ残り・相手不在 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | salt_scraper | 7 | 10 | 0 | 0 | 0 | 0 | 0 | 0 | 0.171 |
| 1000 | all | miner | 1 | 1 | 0 | 0 | 0 | 0 | 21 | 0 | 1 |
| 2000 | all | salt_scraper | 11 | 20 | 0 | 0 | 0 | 0 | 0 | 0 | 0.273 |
| 2000 | all | miner | 5 | 5 | 0 | 0 | 0 | 0 | 53.4 | 0.400 | 1 |
| 2000 | all | minter | 1 | 4 | 1 | 0 | 1.800 | 0 | 4 | 0 | 0 |
| 3000 | all | salt_scraper | 6 | 15 | 0 | 0 | 0 | 0 | 0 | 0 | 0.350 |
| 3000 | all | miner | 2 | 2 | 0 | 0 | 0 | 0 | 21 | 0 | 1 |
| 4242 | all | salt_scraper | 10 | 18 | 0 | 0 | 0 | 0 | 0 | 0 | 0.180 |
| 4242 | all | miner | 6 | 6 | 0 | 0 | 0 | 0 | 46.7 | 0.333 | 1 |

| シード | 条件 | 一巡りの記録 | 経路別 | 倍率が効いた | 下限 | 上限 | 倍率で選んだ職が変わった |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 1651 | care 1342、dig:諦め 129、unsold 251、dig:売れ残り 69、mint 98、dig:失った 13 | 302 | 0 | 0 | 4 |
| 2000 | all | 2163 | care 1874、dig:諦め 151、unsold 257、dig:失った 13、dig:売れ残り 65、mint 60 | 133 | 0 | 0 | 4 |
| 3000 | all | 1787 | care 1477、dig:諦め 120、unsold 287、dig:失った 10、dig:売れ残り 77、mint 101、food_work:諦め 2 | 349 | 3 | 3 | 26 |
| 4242 | all | 1637 | care 1344、dig:諦め 134、unsold 287、dig:失った 17、dig:売れ残り 64、mint 78 | 166 | 0 | 0 | 3 |

| シード | 条件 | 海の民の食料内訳 | 海の民の武具/防具/人数 | 巣への襲撃（残る場所の履歴） | 狩りの試み（種族別） | 職の人数 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | meat 5.9、biomass 14506.7、stores 4703.3、kin 0、bought 66.7、cache 0、charity 0 | 0/0/71 | 4 | human 0、abyssal 2294、highlander 0 | minter 4、salt_scraper 16 |
| 2000 | all | meat 1.5、biomass 14701.5、stores 4705.0、kin 0、bought 29.0、cache 0、charity 0 | 0/0/70 | 18 | human 0、abyssal 2701、highlander 0 | salt_scraper 16、minter 8 |
| 3000 | all | meat 6.1、biomass 14513.2、stores 4787.4、kin 0、bought 72.0、cache 0、charity 0 | 0/0/74 | 20 | human 0、abyssal 2336、highlander 0 | salt_scraper 17、fisher_hunter 2、minter 5 |
| 4242 | all | meat 5.8、biomass 14523.3、stores 4817.0、kin 0、bought 48.7、cache 0、charity 0 | 0/0/74 | 22 | human 0、abyssal 1968、highlander 0 | fisher_hunter 1、salt_scraper 17、minter 7 |

### 制度予期

| シード | 条件 | 作った | 強めた | 押し出し | 利用 | 目撃 | 正当性 上 | 正当性 下 | 制裁予期 上 | 担い手不在 | 届かない担い手 | 予期で選んだ | 予期なしで選んだ | 免許 予期で守った/守らなかった | 予期の持ち主が気づいた長の交代 | 予期の持ち主が捨てた消えた組織への予期 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 20 | 9 | 0 | 0 | trial 29 | trial 29 | 0 | trial 8 | 0 | 0 | 0 | trial 6 | 0/0 | 0 | 0 |
| 2000 | all | 14 | 0 | 0 | 0 | trial 14 | trial 14 | 0 | 0 | 0 | 0 | 0 | trial 5 | 0/0 | 0 | 0 |
| 3000 | all | 31 | 17 | 0 | trial 4 | trial 44 | trial 48 | 0 | trial 6 | 0 | 0 | trial 3 | trial 9 | 0/0 | 0 | 0 |
| 4242 | all | 15 | 0 | 0 | 0 | trial 15 | trial 15 | 0 | 0 | 0 | 0 | 0 | trial 7 | 0/0 | 0 | 0 |

- 右の二列は組織の実数ではない。長の交代は「免許の判断で、予期を持つ人が前と違う長に気づいた回数」、組織の消滅は「予期を持つ人が触れた時に、担い手の組織が消えていて予期を捨てた回数」。組織と長の実数は下の「組織の持続」の表（組織の見直しごとに読んだ値）にある。

| シード | 条件 | Tick | 役割 | 予期の件数 | 持つ人 | 第三者予期を持つ人 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 500 | trial | 1 | 1 | 1 |
| 1000 | all | 1500 | trial | 5 | 5 | 5 |
| 1000 | all | 2000 | trial | 4 | 4 | 4 |
| 1000 | all | 3000 | trial | 4 | 4 | 4 |
| 2000 | all | 500 | trial | 8 | 8 | 8 |
| 2000 | all | 1000 | trial | 4 | 4 | 4 |
| 3000 | all | 500 | trial | 4 | 4 | 4 |
| 3000 | all | 1000 | trial | 5 | 5 | 4 |
| 3000 | all | 1500 | trial | 4 | 4 | 4 |
| 3000 | all | 7500 | trial | 4 | 4 | 4 |
| 3000 | all | 8000 | trial | 5 | 5 | 4 |
| 4242 | all | 500 | trial | 5 | 5 | 5 |
| 4242 | all | 1000 | trial | 2 | 2 | 2 |

### 崩壊と継承（500 Tick ごとの標本と最後の標本）

| シード | 条件 | Tick | 人口 人/山/海 | 現れた 人/山/海 | 消えた 人/山/海 | 年齢中央 人/山/海 | 最大世代 | 技能保持者(0.3〜) | 母語別 | 橋渡し | 通訳予期 | 接触記憶 | 取引台帳 | 協定 生/破 | 記録 | 食料 生/保存 | 素材 | 潮 | 道 | 施設 | 住まい | 洞窟・穴 | 廃墟 | 廃れた領域 | 概念 試行/定着/廃れ/担い手なし |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 500 | 0/68/122 | 0/7/7 | 0/55/29 | 0/0.93/0.87 | 0 |  | 68/0/0/0/122 | 0 | 0 | 934 | 0 | 0/0 | 291 | 13.7/0.0 | 0 | 0.32 | 3 | 17 | 0 | 56 | 0 | 0 | 107/0/0/32 |
| 1000 | all | 1000 | 0/45/88 | 0/9/19 | 0/6/11 | 0/0.62/0.43 | 0 | salt_scraper 1 | 45/0/0/0/88 | 0 | 0 | 623 | 15 | 0/0 | 232 | 17.3/0.0 | 0 | 0.73 | 5 | 21 | 0 | 54 | 5 | 5 | 80/1/0/59 |
| 1000 | all | 1500 | 0/36/83 | 0/5/16 | 0/11/17 | 0/0.34/0.49 | 0 | miner 3 | 36/0/0/0/83 | 0 | 0 | 593 | 47 | 0/0 | 260 | 5.4/0.0 | 0 | 1 | 5 | 21 | 0 | 57 | 8 | 8 | 77/1/0/55 |
| 1000 | all | 2000 | 0/39/80 | 0/0/16 | 0/3/19 | 0/0.63/0.42 | 0 |  | 39/0/0/0/80 | 0 | 0 | 528 | 38 | 0/0 | 302 | 8.7/0.0 | 0 | 0.73 | 7 | 21 | 0 | 54 | 9 | 9 | 81/5/0/57 |
| 1000 | all | 2500 | 0/34/78 | 0/0/19 | 0/4/18 | 0/0.37/0.42 | 0 | miner 1 | 34/0/0/0/78 | 0 | 0 | 501 | 39 | 0/0 | 330 | 4.9/0 | 0 | 0.33 | 7 | 21 | 0 | 54 | 9 | 9 | 78/10/0/62 |
| 1000 | all | 3000 | 0/36/72 | 0/0/17 | 0/4/19 | 0/0.49/0.41 | 0 | miner 2 | 36/0/0/0/72 | 0 | 0 | 467 | 30 | 0/0 | 390 | 7.3/0.0 | 0 | 0.30 | 9 | 17 | 0 | 57 | 9 | 9 | 58/9/0/41 |
| 1000 | all | 3500 | 0/36/73 | 0/1/15 | 0/3/12 | 0/0.54/0.42 | 0 | miner 1 | 36/0/0/0/73 | 0 | 0 | 473 | 30 | 0/0 | 397 | 9.2/0.0 | 0 | 0.32 | 11 | 11 | 0 | 55 | 10 | 10 | 56/9/0/34 |
| 1000 | all | 4000 | 0/37/76 | 0/6/13 | 0/6/10 | 0/0.50/0.44 | 0 | minter 3、miner 1 | 37/0/0/0/76 | 0 | 0 | 522 | 41 | 0/0 | 423 | 10.3/0.0 | 0 | 0.73 | 15 | 13 | 0 | 64 | 11 | 6 | 53/9/0/33 |
| 1000 | all | 4500 | 0/41/71 | 0/10/12 | 0/8/15 | 0/0.51/0.40 | 0 |  | 41/0/0/0/71 | 0 | 0 | 462 | 17 | 0/0 | 440 | 15.6/0.1 | 0 | 1 | 22 | 14 | 0 | 54 | 12 | 4 | 54/12/0/34 |
| 1000 | all | 5000 | 0/38/75 | 0/14/14 | 0/12/10 | 0/0.50/0.45 | 0 | salt_scraper 1、miner 1 | 38/0/0/0/75 | 0 | 0 | 431 | 55 | 0/0 | 438 | 9.8/0.0 | 0 | 0.73 | 22 | 14 | 0 | 57 | 12 | 3 | 74/14/0/57 |
| 1000 | all | 5500 | 0/44/73 | 0/19/15 | 0/13/13 | 0/0.49/0.44 | 0 | miner 1 | 44/0/0/0/73 | 0 | 0 | 439 | 18 | 0/0 | 435 | 11.6/0.0 | 0 | 0.32 | 24 | 13 | 0 | 54 | 12 | 3 | 71/14/0/58 |
| 1000 | all | 6000 | 0/39/74 | 0/18/11 | 0/9/9 | 0/0.52/0.42 | 0 |  | 39/0/0/0/74 | 0 | 0 | 415 | 40 | 0/0 | 438 | 11.7/0.0 | 0 | 0.30 | 25 | 15 | 0 | 53 | 12 | 3 | 68/8/0/56 |
| 1000 | all | 6500 | 0/36/72 | 0/14/19 | 0/12/16 | 0/0.53/0.35 | 0 |  | 36/0/0/0/72 | 0 | 0 | 486 | 23 | 0/0 | 440 | 7.1/0.0 | 0 | 0.32 | 27 | 16 | 0 | 55 | 13 | 3 | 70/3/0/52 |
| 1000 | all | 7000 | 0/39/73 | 0/9/14 | 0/11/11 | 0/0.58/0.50 | 0 |  | 39/0/0/0/73 | 0 | 0 | 501 | 33 | 0/0 | 438 | 7.9/0.0 | 0 | 0.73 | 29 | 17 | 0 | 54 | 13 | 2 | 72/0/0/47 |
| 1000 | all | 7500 | 0/36/73 | 0/5/12 | 0/11/11 | 0/0.38/0.50 | 0 | minter 1 | 36/0/0/0/73 | 0 | 0 | 504 | 18 | 0/0 | 440 | 8.6/0.0 | 0 | 1 | 31 | 11 | 0 | 53 | 14 | 2 | 65/0/0/43 |
| 1000 | all | 8000 | 0/34/71 | 0/0/22 | 0/7/21 | 0/0.70/0.36 | 0 |  | 34/0/0/0/71 | 0 | 0 | 450 | 15 | 0/0 | 440 | 3.9/0.0 | 0 | 0.73 | 32 | 14 | 0 | 53 | 15 | 3 | 56/0/0/41 |
| 2000 | all | 500 | 0/56/111 | 0/7/8 | 0/68/42 | 0/0.93/0.87 | 0 |  | 56/0/0/0/111 | 0 | 0 | 865 | 0 | 0/0 | 254 | 14.5/0.0 | 0 | 0.32 | 1 | 15 | 0 | 55 | 0 | 0 | 110/0/0/59 |
| 2000 | all | 1000 | 0/40/95 | 0/9/11 | 0/9/7 | 0/0.60/0.50 | 0 | minter 1 | 40/0/0/0/95 | 0 | 0 | 702 | 16 | 0/0 | 244 | 14.9/0.0 | 0 | 0.73 | 2 | 17 | 0 | 53 | 4 | 4 | 83/0/0/60 |
| 2000 | all | 1500 | 0/36/85 | 0/5/20 | 0/6/17 | 0/0.32/0.38 | 0 |  | 36/0/0/0/85 | 0 | 0 | 587 | 12 | 0/0 | 274 | 10.1/0.0 | 0 | 1 | 3 | 26 | 0 | 53 | 6 | 6 | 82/1/0/57 |
| 2000 | all | 2000 | 0/37/82 | 0/0/22 | 0/7/19 | 0/0.41/0.42 | 0 |  | 37/0/0/0/82 | 0 | 0 | 562 | 12 | 0/0 | 305 | 9.0/0.0 | 0 | 0.73 | 6 | 25 | 0 | 53 | 6 | 6 | 76/1/0/55 |
| 2000 | all | 2500 | 0/33/79 | 0/0/18 | 0/6/19 | 0/0.40/0.42 | 0 |  | 33/0/0/0/79 | 0 | 0 | 562 | 0 | 0/0 | 332 | 8.9/0.0 | 0 | 0.33 | 8 | 28 | 0 | 53 | 6 | 6 | 59/0/0/41 |
| 2000 | all | 3000 | 0/33/78 | 0/0/15 | 0/5/8 | 0/0.43/0.41 | 0 |  | 33/0/0/0/78 | 0 | 0 | 558 | 0 | 0/0 | 374 | 9.1/0.0 | 0 | 0.30 | 9 | 26 | 0 | 54 | 8 | 8 | 66/0/0/41 |
| 2000 | all | 3500 | 0/29/73 | 0/1/17 | 0/3/17 | 0/0.44/0.38 | 0 |  | 29/0/0/0/73 | 0 | 0 | 492 | 6 | 0/0 | 399 | 10.3/0.0 | 0 | 0.32 | 11 | 25 | 0 | 54 | 10 | 10 | 57/0/0/39 |
| 2000 | all | 4000 | 0/35/74 | 0/6/18 | 0/8/17 | 0/0.48/0.39 | 0 |  | 35/0/0/0/74 | 0 | 0 | 504 | 11 | 0/0 | 415 | 10.8/0.0 | 0 | 0.73 | 12 | 21 | 0 | 57 | 11 | 7 | 66/0/0/46 |
| 2000 | all | 4500 | 0/39/72 | 0/10/20 | 0/6/22 | 0/0.49/0.36 | 0 |  | 39/0/0/0/72 | 0 | 0 | 476 | 3 | 0/0 | 434 | 14.2/0.1 | 0 | 1 | 12 | 20 | 0 | 56 | 12 | 6 | 87/0/0/63 |
| 2000 | all | 5000 | 0/39/71 | 0/14/12 | 0/10/15 | 0/0.51/0.44 | 0 |  | 39/0/0/0/71 | 0 | 0 | 466 | 30 | 0/0 | 440 | 12.6/0.1 | 0 | 0.73 | 15 | 21 | 0 | 57 | 13 | 7 | 85/0/0/56 |
| 2000 | all | 5500 | 0/44/71 | 0/18/11 | 0/12/13 | 0/0.50/0.44 | 0 | minter 1 | 44/0/0/0/71 | 0 | 0 | 476 | 26 | 0/0 | 440 | 10.7/0.0 | 0 | 0.32 | 16 | 19 | 0 | 54 | 13 | 7 | 87/0/0/65 |
| 2000 | all | 6000 | 0/38/73 | 0/18/16 | 0/13/14 | 0/0.51/0.40 | 0 | salt_scraper 1 | 38/0/0/0/73 | 0 | 0 | 461 | 46 | 0/0 | 437 | 4.5/0.0 | 0 | 0.30 | 17 | 19 | 0 | 54 | 16 | 8 | 76/1/0/53 |
| 2000 | all | 6500 | 0/39/70 | 0/14/15 | 0/14/16 | 0/0.27/0.41 | 0 |  | 39/0/0/0/70 | 0 | 0 | 482 | 26 | 0/0 | 439 | 8.1/0.0 | 0 | 0.32 | 18 | 18 | 0 | 53 | 16 | 6 | 82/0/0/63 |
| 2000 | all | 7000 | 0/40/71 | 0/9/22 | 0/9/21 | 0/0.59/0.32 | 0 |  | 40/0/0/0/71 | 0 | 0 | 445 | 29 | 0/0 | 440 | 5.4/0.0 | 0 | 0.73 | 19 | 18 | 0 | 53 | 18 | 7 | 73/0/0/57 |
| 2000 | all | 7500 | 0/35/72 | 0/5/22 | 0/6/21 | 0/0.33/0.34 | 0 |  | 35/0/0/0/72 | 0 | 0 | 430 | 28 | 0/0 | 440 | 3.1/0.0 | 0 | 1 | 20 | 19 | 0 | 53 | 19 | 7 | 61/0/0/41 |
| 2000 | all | 8000 | 0/34/70 | 0/0/21 | 0/7/17 | 0/0.37/0.31 | 0 | minter 1 | 34/0/0/0/70 | 0 | 0 | 426 | 23 | 0/0 | 440 | 5.3/0.0 | 0 | 0.73 | 22 | 19 | 0 | 54 | 19 | 6 | 51/0/0/31 |
| 3000 | all | 500 | 0/56/113 | 0/7/7 | 0/65/38 | 0/0.93/0.86 | 0 |  | 56/0/0/0/113 | 0 | 0 | 866 | 0 | 0/0 | 277 | 12.5/0.0 | 0 | 0.32 | 3 | 20 | 0 | 57 | 0 | 0 | 116/0/0/51 |
| 3000 | all | 1000 | 0/43/92 | 0/9/11 | 0/5/10 | 0/0.62/0.48 | 0 | minter 1 | 43/0/0/0/92 | 0 | 0 | 703 | 57 | 0/0 | 230 | 18.9/0.0 | 0 | 0.73 | 7 | 20 | 0 | 54 | 6 | 6 | 79/0/0/61 |
| 3000 | all | 1500 | 0/38/82 | 0/5/18 | 0/7/18 | 0/0.59/0.40 | 0 |  | 38/0/0/0/82 | 0 | 0 | 569 | 49 | 0/0 | 282 | 8.7/0.0 | 0 | 1 | 9 | 21 | 0 | 53 | 8 | 8 | 61/0/0/49 |
| 3000 | all | 2000 | 0/37/79 | 0/0/20 | 0/6/17 | 0/0.41/0.39 | 0 | minter 1 | 37/0/0/0/79 | 0 | 0 | 459 | 31 | 0/0 | 306 | 6.2/0.0 | 0 | 0.73 | 10 | 19 | 0 | 53 | 9 | 9 | 70/0/0/46 |
| 3000 | all | 2500 | 0/37/78 | 0/0/17 | 0/2/17 | 0/0.44/0.39 | 0 | miner 3 | 37/0/0/0/78 | 0 | 0 | 509 | 64 | 0/0 | 347 | 7.8/0.0 | 0 | 0.33 | 16 | 19 | 0 | 57 | 9 | 9 | 56/0/0/39 |
| 3000 | all | 3000 | 0/34/71 | 0/0/16 | 0/6/17 | 0/0.46/0.43 | 0 | minter 1 | 34/0/0/0/71 | 0 | 0 | 404 | 30 | 0/0 | 380 | 6.8/0.0 | 0 | 0.30 | 19 | 16 | 0 | 56 | 10 | 10 | 55/0/0/37 |
| 3000 | all | 3500 | 0/36/72 | 0/1/17 | 0/0/20 | 0/0.52/0.52 | 0 |  | 36/0/0/0/72 | 0 | 0 | 441 | 61 | 0/0 | 415 | 13.9/0.0 | 0 | 0.32 | 20 | 17 | 0 | 57 | 13 | 13 | 63/0/0/39 |
| 3000 | all | 4000 | 0/37/74 | 0/6/17 | 0/7/16 | 0/0.48/0.46 | 0 | minter 1 | 37/0/0/0/74 | 0 | 0 | 468 | 27 | 0/0 | 423 | 17.7/0.1 | 0 | 0.73 | 22 | 18 | 0 | 57 | 14 | 8 | 65/1/0/45 |
| 3000 | all | 4500 | 0/37/73 | 0/10/14 | 0/11/13 | 0/0.51/0.47 | 0 | minter 1 | 37/0/0/0/73 | 0 | 0 | 484 | 37 | 0/0 | 437 | 12.7/0.1 | 0 | 1 | 23 | 15 | 0 | 58 | 15 | 7 | 72/1/0/49 |
| 3000 | all | 5000 | 0/37/74 | 0/14/15 | 0/12/15 | 0/0.48/0.47 | 0 |  | 37/0/0/0/74 | 0 | 0 | 481 | 70 | 0/0 | 439 | 13.0/0.1 | 0 | 0.73 | 24 | 11 | 0 | 57 | 16 | 7 | 79/1/0/55 |
| 3000 | all | 5500 | 0/44/75 | 0/19/14 | 0/11/11 | 0/0.52/0.46 | 0 | minter 1 | 44/0/0/0/75 | 0 | 0 | 514 | 78 | 0/0 | 437 | 11.5/0.1 | 0 | 0.32 | 29 | 12 | 0 | 59 | 16 | 7 | 79/0/0/49 |
| 3000 | all | 6000 | 0/38/74 | 0/18/13 | 0/12/10 | 0/0.50/0.48 | 0 |  | 38/0/0/0/74 | 0 | 0 | 481 | 57 | 0/0 | 438 | 2.9/0.0 | 0 | 0.30 | 30 | 13 | 0 | 55 | 16 | 6 | 67/2/0/50 |
| 3000 | all | 6500 | 0/40/73 | 0/14/15 | 0/11/15 | 0/0.60/0.50 | 0 | miner 1 | 40/0/0/0/73 | 0 | 0 | 504 | 20 | 0/0 | 440 | 8.3/0.0 | 0 | 0.32 | 32 | 14 | 0 | 57 | 17 | 4 | 78/2/0/55 |
| 3000 | all | 7000 | 0/39/73 | 0/9/14 | 0/11/15 | 0/0.61/0.51 | 0 |  | 39/0/0/0/73 | 0 | 0 | 467 | 20 | 0/0 | 439 | 9.4/0.0 | 0 | 0.73 | 34 | 13 | 0 | 53 | 21 | 7 | 71/0/0/51 |
| 3000 | all | 7500 | 0/37/71 | 0/5/16 | 0/3/16 | 0/0.34/0.47 | 0 |  | 37/0/0/0/71 | 0 | 0 | 480 | 9 | 0/0 | 440 | 3.2/0.0 | 0 | 1 | 35 | 11 | 0 | 54 | 23 | 8 | 58/0/0/40 |
| 3000 | all | 8000 | 0/33/74 | 0/0/14 | 0/4/11 | 0/0.37/0.49 | 0 |  | 33/0/0/0/74 | 0 | 0 | 476 | 37 | 0/0 | 440 | 3.7/0.0 | 0 | 0.73 | 36 | 11 | 0 | 53 | 24 | 8 | 54/3/0/37 |
| 4242 | all | 500 | 0/50/116 | 0/8/7 | 0/74/37 | 0/0.92/0.87 | 0 |  | 50/0/0/0/116 | 0 | 0 | 898 | 0 | 0/0 | 314 | 19.6/0.0 | 0 | 0.32 | 1 | 12 | 0 | 58 | 0 | 0 | 109/0/0/56 |
| 4242 | all | 1000 | 0/45/94 | 0/9/11 | 0/7/7 | 0/0.65/0.51 | 0 |  | 45/0/0/0/94 | 0 | 0 | 686 | 12 | 0/0 | 252 | 15.2/0.0 | 0 | 0.73 | 2 | 18 | 0 | 53 | 4 | 4 | 78/1/0/55 |
| 4242 | all | 1500 | 0/37/84 | 0/5/21 | 0/10/18 | 0/0.37/0.36 | 0 |  | 37/0/0/0/84 | 0 | 0 | 607 | 32 | 0/0 | 284 | 13.5/0.0 | 0 | 1 | 3 | 18 | 0 | 54 | 7 | 7 | 72/1/0/55 |
| 4242 | all | 2000 | 0/37/79 | 0/0/22 | 0/8/17 | 0/0.40/0.34 | 0 | minter 1 | 37/0/0/0/79 | 0 | 0 | 491 | 39 | 0/0 | 336 | 7.8/0.0 | 0 | 0.73 | 4 | 20 | 0 | 53 | 9 | 9 | 55/1/0/40 |
| 4242 | all | 2500 | 0/34/73 | 0/0/19 | 0/6/23 | 0/0.42/0.43 | 0 |  | 34/0/0/0/73 | 0 | 0 | 509 | 12 | 0/0 | 405 | 7.2/0.0 | 0 | 0.33 | 5 | 16 | 0 | 53 | 10 | 10 | 52/1/0/38 |
| 4242 | all | 3000 | 0/34/71 | 0/0/16 | 0/6/20 | 0/0.44/0.45 | 0 | minter 1、miner 1、salt_scraper 1 | 34/0/0/0/71 | 0 | 0 | 428 | 12 | 0/0 | 435 | 9.2/0.0 | 0 | 0.30 | 7 | 16 | 0 | 55 | 10 | 10 | 54/2/0/39 |
| 4242 | all | 3500 | 0/27/75 | 0/1/12 | 0/9/9 | 0/0.41/0.56 | 0 |  | 27/0/0/0/75 | 0 | 0 | 521 | 21 | 0/0 | 437 | 7.0/0.0 | 0 | 0.32 | 7 | 15 | 0 | 57 | 10 | 10 | 49/2/0/38 |
| 4242 | all | 4000 | 0/38/78 | 0/6/17 | 0/3/10 | 0/0.51/0.45 | 0 |  | 38/0/0/0/78 | 0 | 0 | 563 | 21 | 0/0 | 439 | 17.1/0.0 | 0 | 0.73 | 10 | 15 | 0 | 58 | 10 | 6 | 54/0/0/34 |
| 4242 | all | 4500 | 0/38/73 | 0/10/14 | 0/10/14 | 0/0.49/0.44 | 0 |  | 38/0/0/0/73 | 0 | 0 | 461 | 21 | 0/0 | 440 | 10.6/0.1 | 0 | 1 | 12 | 14 | 0 | 58 | 10 | 3 | 62/0/0/42 |
| 4242 | all | 5000 | 0/36/72 | 0/14/13 | 0/11/15 | 0/0.47/0.46 | 0 | minter 1 | 36/0/0/0/72 | 0 | 0 | 454 | 30 | 0/0 | 440 | 9.3/0.1 | 0 | 0.73 | 13 | 15 | 0 | 54 | 11 | 2 | 84/0/0/63 |
| 4242 | all | 5500 | 0/44/76 | 0/19/14 | 0/12/7 | 0/0.52/0.47 | 0 |  | 44/0/0/0/76 | 0 | 0 | 482 | 31 | 0/0 | 440 | 10.5/0.0 | 0 | 0.32 | 14 | 17 | 0 | 55 | 11 | 1 | 76/1/0/53 |
| 4242 | all | 6000 | 0/43/73 | 0/18/13 | 0/10/11 | 0/0.52/0.48 | 0 |  | 43/0/0/0/73 | 0 | 0 | 493 | 13 | 0/0 | 437 | 7.5/0.0 | 0 | 0.30 | 14 | 17 | 0 | 53 | 12 | 2 | 81/1/0/55 |
| 4242 | all | 6500 | 0/40/70 | 0/14/13 | 0/12/16 | 0/0.53/0.50 | 0 |  | 40/0/0/0/70 | 0 | 0 | 429 | 18 | 0/0 | 438 | 8.6/0.0 | 0 | 0.32 | 15 | 19 | 0 | 55 | 13 | 3 | 72/2/0/47 |
| 4242 | all | 7000 | 0/35/73 | 0/9/16 | 0/11/16 | 0/0.29/0.44 | 0 | salt_scraper 1 | 35/0/0/0/73 | 0 | 0 | 447 | 42 | 0/0 | 437 | 9.5/0.0 | 0 | 0.73 | 16 | 17 | 0 | 54 | 15 | 5 | 76/3/0/55 |
| 4242 | all | 7500 | 0/38/72 | 0/5/13 | 0/4/15 | 0/0.64/0.43 | 0 | minter 1 | 38/0/0/0/72 | 0 | 0 | 412 | 25 | 0/0 | 440 | 4.5/0.0 | 0 | 1 | 16 | 19 | 0 | 54 | 16 | 6 | 66/3/0/48 |
| 4242 | all | 8000 | 0/35/74 | 0/0/12 | 0/10/9 | 0/0.39/0.51 | 0 |  | 35/0/0/0/74 | 0 | 0 | 442 | 21 | 0/0 | 440 | 8.2/0.0 | 0 | 0.73 | 19 | 19 | 0 | 53 | 17 | 6 | 53/3/0/39 |

- 保持者が0になった技能（標本ごとの回数）:

  - シード1000 all: salt_scraper 4、miner 5、minter 5
  - シード2000 all: minter 3、salt_scraper 6、miner 3
  - シード3000 all: minter 8、miner 3
  - シード4242 all: minter 5、miner 1、salt_scraper 4

### Tick 時間（歴史計算のみ。描画は含まない）

| シード | 条件 | 区間 | 中央値ms | 95%ms | 最大ms | 人口 最小/平均/最大 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | t6000_7000（6001〜7000） | 5.69 | 10.56 | 51.74 | 100/109/118 |
| 1000 | all | busiest1000（1〜1000） | 21.87 | 82.13 | 162.99 | 77/177/263 |
| 1000 | all | all（1〜8000） | 6.70 | 30.31 | 162.99 | 77/120/263 |
| 2000 | all | t6000_7000（6001〜7000） | 6.35 | 11.80 | 23.32 | 103/110/120 |
| 2000 | all | busiest1000（1〜1000） | 22.78 | 80.33 | 196.67 | 75/176/263 |
| 2000 | all | all（1〜8000） | 6.71 | 31.08 | 196.67 | 75/119/263 |
| 3000 | all | t6000_7000（6001〜7000） | 5.76 | 11.52 | 37.07 | 101/110/116 |
| 3000 | all | busiest1000（1〜1000） | 23.86 | 75.69 | 156.13 | 76/177/260 |
| 3000 | all | all（1〜8000） | 6.10 | 30.07 | 156.13 | 76/120/260 |
| 4242 | all | t6000_7000（6001〜7000） | 5.89 | 11.13 | 28.86 | 100/109/116 |
| 4242 | all | busiest1000（1〜1000） | 24.20 | 72.64 | 186.54 | 75/177/263 |
| 4242 | all | all（1〜8000） | 6.44 | 31.97 | 186.54 | 75/120/263 |

### 上限の確認

| シード | 条件 | 標本数 | 接触記憶>8 | 説>2（標本） | 説>2（終了時） | 予期>12 | 技能要約>技能数 | 接触記憶の最大 | 予期の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 0 |
| 2000 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 0 |
| 3000 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 1 |
| 4242 | all | 80 | 0 | 0 | 0 | 0 | 0 | 8 | 0 |

### 仲介を経た信念と検証（修正指示 1章）

| シード | 条件 | 仲介を経て持った説（経路別） | 仲介者を接触記憶へ入れた | 検証まで進んだ仲介の説 | 検証時に仲介者の接触記憶 あり/なし | 話し手の信頼 上/下 | 仲介者の信頼 上/下 | 接触記憶になし 話し手/仲介者 | 会話の仲介 | 売買の仲介 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 0 | 0 | 0 | 0/0 | 871/21 | 0/0 | 372/0 | 0 | 0 |
| 2000 | all | 0 | 0 | 0 | 0/0 | 1212/26 | 0/0 | 651/0 | 0 | 0 |
| 3000 | all | 0 | 0 | 0 | 0/0 | 978/33 | 0/0 | 408/0 | 0 | 0 |
| 4242 | all | 0 | 0 | 0 | 0/0 | 931/17 | 0/0 | 431/0 | 0 | 0 |

- 仲介で届いた情報の行き先（話題:結末）。held＝新しい説として持った、known＝既に持つ説の裏付け、evicted＝三つ目の説として比べられ残らなかった、out_of_scope＝信念の対象外の話題（記憶だけに入る）、already＝同じかより正確に既に知っていた（信念の対象外の話題）、garbled＝仲介しても聞き取れなかった。

| シード | 条件 | 仲介で届いた情報の行き先 |
| --- | --- | --- |
| 1000 | all | 0 |
| 2000 | all | 0 |
| 3000 | all | 0 |
| 4242 | all | 0 |

| シード | 条件 | 聞いて持った説（話題別） | 行動に使った | 検証した | 検証へ進まずに手放した（話題:理由[:行動後]） |
| --- | --- | --- | --- | --- | --- |
| 1000 | all | vein 217、threat 9447 | threat 877、vein 1 | threat 1264 | vein:evicted 64、threat:evicted 5039、threat:expired 1917、threat:expired:acted 407、threat:evicted:acted 194、vein:expired 53 |
| 2000 | all | vein 244、threat 12085 | threat 991、vein 2 | threat 1889 | vein:evicted 77、threat:evicted 6867、threat:expired 1976、threat:expired:acted 443、threat:evicted:acted 235、vein:expired 63 |
| 3000 | all | vein 304、threat 9992 | threat 1042、vein 4 | threat 1419 | vein:evicted 105、threat:evicted 5289、threat:evicted:acted 276、threat:expired 1845、threat:expired:acted 465、vein:expired 59、vein:evicted:acted 1、vein:expired:acted 1 |
| 4242 | all | vein 288、threat 9294 | threat 1016 | threat 1379 | vein:evicted 74、threat:evicted 4730、threat:evicted:acted 224、threat:expired 1826、threat:expired:acted 465、vein:expired 100 |

### 裁きの目撃者と第三者予期（修正指示 2章）

- 裁き手の選定は領域ごとの見直し1回につき1回（その見直しで裁かれる当事者が何人いても1人の裁き手）。「裁き」は当事者ごとの件数、「予期で選んだ」「W で選んだ」「続投」「交代」は見直し単位の件数なので、両者は一致しない。

| シード | 条件 | 裁き | 目撃者のいた裁き | 目撃者の延べ | 予期で選んだ | W で選んだ | W へ戻した理由 | 第三者予期を含む選定 | 同じ担い手の続投 | 担い手の交代 | 異なる裁き手 | 最多の回数 | 2回以上の裁き手 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 9 | 9 | 29 | 0 | trial 6 | no_expectation 6 | 0 | 1 | 2 | 5 | 2 | 1 |
| 2000 | all | 5 | 4 | 14 | 0 | trial 5 | no_expectation 3、not_eligible 1、holder_gone 1 | 0 | 1 | 1 | 4 | 2 | 1 |
| 3000 | all | 22 | 20 | 44 | trial 3 | trial 9 | no_expectation 9 | 3 | 5 | 4 | 7 | 3 | 3 |
| 4242 | all | 7 | 6 | 15 | 0 | trial 7 | no_expectation 5、weak 1、holder_gone 1 | 0 | 2 | 1 | 5 | 2 | 2 |

### 免許の段階（修正指示 3章。組織の見直しごとの延べ）

| シード | 条件 | 見直し | 組織（種類別の延べ） | 長のいる組織 | 職人のいる組織 | 領域を持つ潮汐ギルド | guildCrafts | 長なし | w3 満たした/満たさず | 組織外の職人がいた | 組織外の職人の延べ | 払った | 無免許 | 持ち合わせなし | 予期を持っていた延べ | 予期で守った/守らなかった |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 80 | temple_mediation 20、sea_zealots 180、mist_monastery 11、tidal_guild 221、mercenary_guard 22、abyssal_coral_city 33 | 465 | 0 | 221 | 218 | 0 | 182/36 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 2000 | all | 80 | sea_zealots 257、tidal_guild 201、mercenary_guard 45、mist_monastery 5、temple_mediation 18、abyssal_coral_city 43 | 546 | 0 | 192 | 190 | 0 | 166/24 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 3000 | all | 80 | temple_mediation 14、tidal_guild 215、mist_monastery 9、sea_zealots 232、mercenary_guard 39、abyssal_coral_city 51 | 535 | 0 | 195 | 194 | 0 | 164/30 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 4242 | all | 80 | sea_zealots 222、tidal_guild 235、mist_monastery 10、temple_mediation 28、mercenary_guard 24、abyssal_coral_city 34、slum_miners 9 | 551 | 0 | 230 | 229 | 0 | 199/30 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |

| シード | 条件 | 見た組織 | 消えた組織 | 持続の中央値Tick | 潮汐ギルド 見た/持続の中央値 | 長の交代 | 閉じた在任 | 在任の中央値Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 72 | 69 | 400 | 29/500 | 141 | 188 | 200 |
| 2000 | all | 73 | 69 | 500 | 25/500 | 162 | 209 | 200 |
| 3000 | all | 77 | 72 | 400 | 22/700 | 169 | 218 | 200 |
| 4242 | all | 76 | 72 | 400 | 28/500 | 160 | 221 | 200 |

### 概念の利用者・担い手・世代越え（修正指示 4章）

- この節は概念ごとの定義。「概念ごとのラベル前」は、その概念自身が名を得る前の反復。「概念ごとの世代越え」は、その概念が最初に使われてから基準の窓のうちに見た最大の世代より後の世代による反復。
- 上の「創発測定器（制度別）」の concept の行は制度全体の定義で、ラベル前は「どれか一つの概念が最初に名を得たTickより前」、世代越えは「概念の制度全体の最初の窓の世代より後」。反復の合計は一致するが、ラベル前と世代越えは別の値になる。

| シード | 条件 | 使われた概念 | 反復 | 利用者のいた概念 | 担い手のいた概念 | 個体不明の反復 | 概念ごとのラベル前の反復 | 概念ごとの世代越えの反復 | 概念ごとの世代越えのあった概念 | 経路別の反復 | 未接続の経路 | 終了時に担い手のいる実体 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 85 | 9054 | 85 | 84 | 0 | 2265 | 0 | 0 | murk_store 1811、mark 7243 | 0 | 15 |
| 2000 | all | 101 | 2291 | 101 | 98 | 0 | 2246 | 0 | 0 | murk_store 874、mark 1417 | 0 | 19 |
| 3000 | all | 111 | 3208 | 111 | 110 | 0 | 3127 | 0 | 0 | mark 2062、murk_store 1143、herb_store 3 | 0 | 19 |
| 4242 | all | 92 | 4253 | 92 | 86 | 0 | 2688 | 0 | 0 | murk_store 1253、mark 2999、herb_store 1 | 0 | 17 |

| シード | 条件 | 概念id | 名 | 反復 | 異なる利用者 | 異なる担い手 | 個体不明 | 概念ごとのラベル前 | 持続Tick | 概念ごとの世代越え |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 2463 | あり | 6561 | 502 | 132 | 0 | 8 | 5268 | 0 |
| 1000 | all | 12823 | あり | 92 | 47 | 9 | 0 | 6 | 2160 | 0 |
| 1000 | all | 15861 | なし | 82 | 10 | 1 | 0 | 82 | 350 | 0 |
| 1000 | all | 6910 | あり | 77 | 16 | 2 | 0 | 71 | 410 | 0 |
| 1000 | all | 16442 | なし | 74 | 10 | 1 | 0 | 74 | 200 | 0 |
| 1000 | all | 15252 | あり | 73 | 11 | 4 | 0 | 44 | 590 | 0 |
| 1000 | all | 7009 | なし | 70 | 17 | 2 | 0 | 70 | 270 | 0 |
| 1000 | all | 20968 | なし | 67 | 11 | 2 | 0 | 67 | 240 | 0 |
| 1000 | all | 21013 | なし | 66 | 7 | 1 | 0 | 66 | 280 | 0 |
| 1000 | all | 4887 | あり | 64 | 31 | 4 | 0 | 13 | 760 | 0 |
| 1000 | all | 13085 | なし | 63 | 7 | 1 | 0 | 63 | 130 | 0 |
| 1000 | all | 1393 | なし | 62 | 15 | 1 | 0 | 62 | 140 | 0 |
| 2000 | all | 4756 | なし | 69 | 8 | 2 | 0 | 69 | 120 | 0 |
| 2000 | all | 23781 | なし | 69 | 10 | 2 | 0 | 69 | 210 | 0 |
| 2000 | all | 23947 | なし | 68 | 11 | 2 | 0 | 68 | 180 | 0 |
| 2000 | all | 2674 | あり | 65 | 13 | 3 | 0 | 23 | 1200 | 0 |
| 2000 | all | 25718 | なし | 63 | 9 | 2 | 0 | 63 | 270 | 0 |
| 2000 | all | 5152 | なし | 61 | 6 | 2 | 0 | 61 | 150 | 0 |
| 2000 | all | 19392 | なし | 59 | 9 | 2 | 0 | 59 | 230 | 0 |
| 2000 | all | 17194 | なし | 58 | 8 | 1 | 0 | 58 | 170 | 0 |
| 2000 | all | 24428 | なし | 57 | 7 | 2 | 0 | 57 | 200 | 0 |
| 2000 | all | 4722 | なし | 56 | 11 | 1 | 0 | 56 | 300 | 0 |
| 2000 | all | 10539 | なし | 56 | 9 | 1 | 0 | 56 | 190 | 0 |
| 2000 | all | 18845 | あり | 56 | 9 | 2 | 0 | 53 | 420 | 0 |
| 3000 | all | 12476 | あり | 83 | 10 | 3 | 0 | 83 | 260 | 0 |
| 3000 | all | 7086 | なし | 77 | 8 | 1 | 0 | 77 | 190 | 0 |
| 3000 | all | 6021 | なし | 73 | 10 | 1 | 0 | 73 | 490 | 0 |
| 3000 | all | 25335 | なし | 69 | 6 | 2 | 0 | 69 | 150 | 0 |
| 3000 | all | 14375 | なし | 66 | 8 | 2 | 0 | 66 | 420 | 0 |
| 3000 | all | 12555 | なし | 65 | 7 | 3 | 0 | 65 | 210 | 0 |
| 3000 | all | 21534 | なし | 64 | 10 | 1 | 0 | 64 | 130 | 0 |
| 3000 | all | 8836 | なし | 62 | 9 | 2 | 0 | 62 | 210 | 0 |
| 3000 | all | 13015 | なし | 61 | 8 | 2 | 0 | 61 | 290 | 0 |
| 3000 | all | 9116 | なし | 60 | 8 | 1 | 0 | 60 | 160 | 0 |
| 3000 | all | 14024 | なし | 60 | 12 | 1 | 0 | 60 | 80 | 0 |
| 3000 | all | 1613 | なし | 59 | 6 | 1 | 0 | 59 | 120 | 0 |
| 4242 | all | 18546 | あり | 1126 | 140 | 24 | 0 | 42 | 2142 | 0 |
| 4242 | all | 15121 | あり | 431 | 52 | 12 | 0 | 66 | 2020 | 0 |
| 4242 | all | 17245 | なし | 99 | 11 | 3 | 0 | 99 | 250 | 0 |
| 4242 | all | 16036 | なし | 79 | 9 | 1 | 0 | 79 | 150 | 0 |
| 4242 | all | 14259 | なし | 78 | 9 | 0 | 0 | 78 | 310 | 0 |
| 4242 | all | 1476 | なし | 76 | 9 | 1 | 0 | 76 | 120 | 0 |
| 4242 | all | 17427 | なし | 75 | 12 | 1 | 0 | 75 | 120 | 0 |
| 4242 | all | 4402 | あり | 72 | 19 | 3 | 0 | 4 | 2130 | 0 |
| 4242 | all | 15171 | なし | 72 | 6 | 1 | 0 | 72 | 210 | 0 |
| 4242 | all | 20009 | なし | 70 | 10 | 2 | 0 | 70 | 320 | 0 |
| 4242 | all | 8665 | なし | 68 | 12 | 2 | 0 | 68 | 290 | 0 |
| 4242 | all | 3774 | なし | 67 | 10 | 3 | 0 | 67 | 170 | 0 |

- 民兵：個体の担い手は置かない（招集した領域・組織は別欄）。招集は領域の戦の時だけで、組織による招集の経路はない。

| シード | 条件 | 招集された延べ | 招集した領域 | 招集した組織 |
| --- | --- | --- | --- | --- |
| 1000 | all | 0 | 0 | 0 |
| 2000 | all | 0 | 0 | 0 |
| 3000 | all | 0 | 0 | 0 |
| 4242 | all | 0 | 0 | 0 |

### 技能別の実収穫（修正指示 5章。実行全体のカウンタ。終了時の生存者の要約とは別）

- 倍率の分布は 0.6〜1.5 を 0.1 刻みの9区分（最後の区分は 1.5 を含む）。仕事選びで 1 から離れた倍率が読まれた回数。

| シード | 条件 | 技能 | 試行 | 成功率 | 食料計 | 塩貨計 | 素材計 | 時間の分かった巡/平均Tick | 被害 | 未払い等 | 倍率の延べ | 倍率の中央区分 | 分布 | 下限 | 上限 | 職を離れた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | salt_scraper | 1342 | 0 | 0 | 5.3 | 0 | 0/n/a | 0 | 146 | 1 | 0.7〜0.8 | 0/1/0/0/0/0/0/0/0 | 0 | 0 | 167 |
| 1000 | all | miner | 211 | 0 | 0 | 0 | 0 | 211/74.8 | 83 | 211 | 300 | 0.8〜0.9 | 18/15/267/0/0/0/0/0/0 | 0 | 0 | 3 |
| 1000 | all | minter | 98 | 1 | 0 | 163.9 | 0 | 98/4 | 2 | 0 | 1 | 0.9〜1.0 | 0/0/0/1/0/0/0/0/0 | 0 | 0 | 3 |
| 1000 | all | fisher_hunter | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 1 |
| 2000 | all | salt_scraper | 1874 | 0 | 0 | 2.1 | 0 | 0/n/a | 0 | 216 | 1 | 0.6〜0.7 | 1/0/0/0/0/0/0/0/0 | 0 | 0 | 163 |
| 2000 | all | miner | 229 | 0 | 0 | 0 | 0 | 229/69.8 | 121 | 229 | 129 | 0.8〜0.9 | 0/0/129/0/0/0/0/0/0 | 0 | 0 | 1 |
| 2000 | all | minter | 60 | 1 | 0 | 101.0 | 0 | 60/4 | 1 | 0 | 3 | 0.9〜1.0 | 0/0/0/3/0/0/0/0/0 | 0 | 0 | 2 |
| 2000 | all | aquaculturist | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 1 |
| 2000 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 1 |
| 3000 | all | salt_scraper | 1477 | 0 | 0 | 10.0 | 0 | 0/n/a | 0 | 198 | 11 | 0.8〜0.9 | 3/0/7/1/0/0/0/0/0 | 3 | 0 | 146 |
| 3000 | all | miner | 207 | 0 | 0 | 0 | 0.3 | 207/81.3 | 99 | 207 | 287 | 0.8〜0.9 | 2/0/285/0/0/0/0/0/0 | 0 | 0 | 4 |
| 3000 | all | minter | 101 | 1 | 0 | 165.8 | 0 | 101/4 | 1 | 0 | 24 | 0.9〜1.0 | 0/0/0/18/0/0/0/3/3 | 0 | 3 | 4 |
| 3000 | all | fisher_hunter | 2 | 0 | 0 | 0 | 0 | 2/21 | 1 | 2 | 27 | 0.8〜0.9 | 0/0/27/0/0/0/0/0/0 | 0 | 0 | 1 |
| 4242 | all | salt_scraper | 1344 | 0.001 | 0 | 3.5 | 0 | 0/n/a | 0 | 166 | 1 | 0.8〜0.9 | 0/0/1/0/0/0/0/0/0 | 0 | 0 | 150 |
| 4242 | all | miner | 215 | 0 | 0 | 0 | 0 | 215/71.6 | 112 | 215 | 164 | 0.8〜0.9 | 0/0/164/0/0/0/0/0/0 | 0 | 0 | 8 |
| 4242 | all | minter | 78 | 1 | 0 | 125.4 | 0 | 78/4 | 1 | 0 | 1 | 0.9〜1.0 | 0/0/0/1/0/0/0/0/0 | 0 | 0 | 6 |
| 4242 | all | fisher_hunter | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 3 |
| 4242 | all | forester | 0 | n/a | 0 | 0 | 0 | 0/n/a | 0 | 0 | 0 | n/a | 0/0/0/0/0/0/0/0/0 | 0 | 0 | 1 |

### 第1段階：所有と仕事の因果（測定器の件数。実行全体）

- stock：持ち主のいる在庫どうしの売り買いと、持ち主なく失われた量・受け手のない支払い・利子なしの件数。work：仕事の結末（原料不足で停止・払えず・客なし・交換相手なしなど）。demand：需要の記憶の出どころ。mate：伴侶の蓄積の押し出しと摩擦による解消。

| シード | 条件 | stock | work | demand | mate | 倉庫に残った欄 | 手元の在庫の合計 | 需要の記憶 持つ人/件数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | 持ち主なく失われた:依頼の預かり 5、持ち主なく失われた:組織の金庫 18、持ち主なく失われた:統治の金庫 2 | 0 | 伝達:会話:支払いの見込みなし 293、伝達:市で居合わせた:そばに誰もいない 277、伝達:市で居合わせた:支払いの見込みなし 10、伝達:市で居合わせた:言葉で欠けた 239、伝達:買い付け:支払いの見込みなし 8、受けた依頼 13、失効:支払いの見込みなし 7、失効:相手がいない 12、接触:会話 10、接触:市で居合わせた 6、自分の不足を更新（需要に数えない） 1638、自分の不足を覚えた（需要に数えない） 214、記憶が職につながった 1、記憶が職につながった:接触:市で居合わせた 1、重複を抑えた 12、重複更新 4 | 蓄積の押し出し 589 | 0 | coral 0、herbs 0、materials 0、mistMoss 0、mistWater 0、rawShiohaku 410.50、reeds 0、tools 0、wares 0、weapons 0 | 0/0 |
| 2000 | all | 持ち主なく失われた:依頼の預かり 6、持ち主なく失われた:組織の金庫 15 | 0 | 伝達:会話:支払いの見込みなし 219、伝達:市で居合わせた:そばに誰もいない 143、伝達:市で居合わせた:支払いの見込みなし 37、伝達:市で居合わせた:言葉で欠けた 59、伝達:買い付け:支払いの見込みなし 27、伝達:買い付け:言葉で欠けた 1、受けた依頼 2、失効:相手がいない 8、接触:会話 8、接触:市で居合わせた 5、自分の不足を更新（需要に数えない） 904、自分の不足を覚えた（需要に数えない） 129、記憶が職につながった 2、記憶が職につながった:接触:会話 2、重複を抑えた 3、重複更新 5 | 蓄積の押し出し 187 | 0 | coral 0、herbs 0、materials 0、mistMoss 0、mistWater 0、rawShiohaku 276.62、reeds 0、tools 0、wares 0、weapons 0 | 0/0 |
| 3000 | all | 持ち主なく失われた:依頼の預かり 2、持ち主なく失われた:組織の金庫 12、持ち主なく失われた:統治の金庫 1 | mint:原料不足で停止 1 | 伝達:会話:支払いの見込みなし 115、伝達:市で居合わせた:そばに誰もいない 323、伝達:市で居合わせた:支払いの見込みなし 53、伝達:市で居合わせた:言葉で欠けた 156、伝達:買い付け:支払いの見込みなし 10、受けた依頼 1、失効:支払いの見込みなし 22、失効:相手がいない 6、接触:会話 20、接触:市で居合わせた 26、自分の不足を更新（需要に数えない） 1728、自分の不足を覚えた（需要に数えない） 234、記憶が仕事につながった 1、記憶が仕事の開始につながった:接触:市で居合わせた 1、記憶が売上につながった 1、記憶が売上につながった:接触:市で居合わせた 1、記憶が職につながった 2、記憶が職につながった:接触:市で居合わせた 2、記憶の相手と売上が一致 1、記憶の相手と売上が一致:接触:市で居合わせた 1、重複を抑えた 29、重複更新 8 | 蓄積の押し出し 106 | 0 | coral 0、herbs 0、materials 0、mistMoss 0、mistWater 0、rawShiohaku 320.98、reeds 0、tools 0、wares 0、weapons 0 | 0/0 |
| 4242 | all | 持ち主なく失われた:依頼の預かり 4、持ち主なく失われた:組織の金庫 10、持ち主なく失われた:統治の金庫 1 | 0 | 伝達:会話:支払いの見込みなし 778、伝達:市で居合わせた:そばに誰もいない 235、伝達:市で居合わせた:支払いの見込みなし 70、伝達:市で居合わせた:言葉で欠けた 96、伝達:買い付け:支払いの見込みなし 23、受けた依頼 8、失効:支払いの見込みなし 3、失効:相手がいない 7、接触:会話 1、接触:市で居合わせた 5、自分の不足を更新（需要に数えない） 1270、自分の不足を覚えた（需要に数えない） 165 | 蓄積の押し出し 547 | 0 | coral 0、herbs 0、materials 0、mistMoss 0、mistWater 0、rawShiohaku 247.23、reeds 0、tools 0、wares 0、weapons 0 | 0/0 |

### 第1段階：W の分布・伴侶・引力と斥力（終了時）

| シード | 条件 | 人間の W 平均（w1/w2/w3/w4） | W の標準偏差 | 負/正の人数（軸ごと） | 伴侶の組 | 伴侶の軸ごとの差（w1/w2/w3/w4） | 伴侶の旧近似率S | 伴侶の引力/斥力 | 伴侶の|W4| | 接触記憶の組 | 引力も斥力も0.3以上 | 引力だけ0.3以上 | 斥力だけ0.3以上 | 接触記憶の旧近似率S |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | all | n/a/n/a/n/a/n/a | n/a/n/a/n/a/n/a | 0/0、0/0、0/0、0/0 | 0 | n/a/n/a/n/a/n/a | n/a | n/a/n/a | n/a | 308 | 10 | 294 | 4 | 0.965 |
| 2000 | all | n/a/n/a/n/a/n/a | n/a/n/a/n/a/n/a | 0/0、0/0、0/0、0/0 | 0 | n/a/n/a/n/a/n/a | n/a | n/a/n/a | n/a | 295 | 13 | 282 | 0 | 0.970 |
| 3000 | all | n/a/n/a/n/a/n/a | n/a/n/a/n/a/n/a | 0/0、0/0、0/0、0/0 | 0 | n/a/n/a/n/a/n/a | n/a | n/a/n/a | n/a | 344 | 5 | 339 | 0 | 0.974 |
| 4242 | all | n/a/n/a/n/a/n/a | n/a/n/a/n/a/n/a | 0/0、0/0、0/0、0/0 | 0 | n/a/n/a/n/a/n/a | n/a | n/a/n/a | n/a | 304 | 8 | 294 | 2 | 0.967 |

- 本人が知り得ない全体状態を判断へ使う経路（第1段階で外したもの）：職の需要の世界の空腹率・平均富・平均濁り・同職者数・世界倉庫・施設の有無、鉱脈の一覧からの採掘先、近似率 S（行動の約25か所）、集団平均 W（共同体・組織の加入と熱量・改宗）、建築の大工の全員招集、三次産業（酒場・語り・傭兵）の全員への効果、静寂期の門6か所。

- 残っている経路（第2・3段階の対象。件数は数えていない）：組織の類型・長の適性（集団の W の平均と広がり）、領域の関係値・火種、統治と税、裁きの受け入れの領域統計（rel）、市と祭りの参加者の選び方、免許、方針ボット、概念・信念の世界の比較、商人の交換で得る食料（相手の手元ではなく自然から）。

### 第1段階の追加指示：原料の流れと保存則（実行全体）

- 持ち手の在庫＝全員の手元（larder）＋掘って運んでいる潮珀。説明のつかない増減＝終わり−始め−生産＋消費＋亡くなった人の手元。正なら流れに数えていない入り（依頼の採取・獲物の素材など）、負なら数えていない出。

- 自給と仕事の一巡りの修正（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 4章）以降：亡くなった人の物は相続・住まいへの残留で追う。「住まいに残った（終わり）」は終了時に場所に残っている量、「残った物の劣化」は場所で朽ちた量。説明のつかない増減＝終わり（手元）＋住まいに残った（終わり）−始め−生産＋消費＋亡くなった人の手元＋残った物の劣化。売買の量には物々交換で渡った量を含む。

| シード | 原料 | 始め | 生産 | 消費 | 売買の量 | 売買の塩貨 | 鋳た塩貨 | 亡くなった人の手元 | 終わり（手元） | 住まいに残った（終わり） | 残った物の劣化 | 説明のつかない増減 | 持ち手の数 | 最多の持ち手の割合 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | materials | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 1000 | rawShiohaku | 0 | 427.34 | 27.32 | 0.46 | 0.38 | 81.97 | 0 | 410.50 | 28.52 | 0 | 39.00 | 13 | 0.378 |
| 1000 | mistMoss | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 1000 | herbs | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 1000 | reeds | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 2000 | materials | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 2000 | rawShiohaku | 0 | 327.67 | 16.83 | 0 | 0 | 50.49 | 0 | 276.62 | 39.22 | 0 | 5.00 | 12 | 0.286 |
| 2000 | mistMoss | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 2000 | herbs | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 2000 | reeds | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 3000 | materials | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 3000 | rawShiohaku | 0 | 388.05 | 27.63 | 0 | 0 | 82.89 | 0 | 320.98 | 39.44 | 0 | 0.00 | 14 | 0.260 |
| 3000 | mistMoss | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 3000 | herbs | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 3000 | reeds | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 4242 | materials | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 4242 | rawShiohaku | 0 | 331.43 | 20.91 | 0 | 0 | 62.72 | 0 | 250.53 | 64 | 0 | 4.00 | 11 | 0.285 |
| 4242 | mistMoss | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 4242 | herbs | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |
| 4242 | reeds | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a |

### 第1段階の追加指示：原料の買い付け・仕事・保存・商人・需要の記憶（測定器の件数）

| シード | 買い付け（原料:結末） | 仕事の結末 | 保存の同意・断り・手間賃・未払い | 需要の記憶（出どころ・重複・押し出し・つながり） | 器いっぱいの人 | 買い付けを望む人 | 原料待ちで止まった人 | 終了時の人間の職 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | herbs:不在 2、herbs:不在（知る持ち主なし） 3217、herbs:出発:見えた作り手 15、herbs:売り切れ 8、herbs:接触 8、herbs:諦めた 291 | 0 | 0 | 伝達:会話:支払いの見込みなし 293、伝達:市で居合わせた:そばに誰もいない 277、伝達:市で居合わせた:支払いの見込みなし 10、伝達:市で居合わせた:言葉で欠けた 239、伝達:買い付け:支払いの見込みなし 8、受けた依頼 13、失効:支払いの見込みなし 7、失効:相手がいない 12、接触:会話 10、接触:市で居合わせた 6、自分の不足を更新（需要に数えない） 1638、自分の不足を覚えた（需要に数えない） 214、記憶が職につながった 1、記憶が職につながった:接触:市で居合わせた 1、重複を抑えた 12、重複更新 4 | 0 | 6 | 0 | 0 |
| 2000 | herbs:不在 7、herbs:不在（知る持ち主なし） 3906、herbs:出発:見えた作り手 38、herbs:売り切れ 21、herbs:接触 21、herbs:諦めた 343 | 0 | 0 | 伝達:会話:支払いの見込みなし 219、伝達:市で居合わせた:そばに誰もいない 143、伝達:市で居合わせた:支払いの見込みなし 37、伝達:市で居合わせた:言葉で欠けた 59、伝達:買い付け:支払いの見込みなし 27、伝達:買い付け:言葉で欠けた 1、受けた依頼 2、失効:相手がいない 8、接触:会話 8、接触:市で居合わせた 5、自分の不足を更新（需要に数えない） 904、自分の不足を覚えた（需要に数えない） 129、記憶が職につながった 2、記憶が職につながった:接触:会話 2、重複を抑えた 3、重複更新 5 | 0 | 8 | 0 | 0 |
| 3000 | herbs:不在 8、herbs:不在（知る持ち主なし） 3568、herbs:出発:見えた作り手 27、herbs:売り切れ 10、herbs:接触 10、herbs:諦めた 332、rawShiohaku:不在（知る持ち主なし） 5、rawShiohaku:諦めた 1 | mint:原料不足で停止 1 | 0 | 伝達:会話:支払いの見込みなし 115、伝達:市で居合わせた:そばに誰もいない 323、伝達:市で居合わせた:支払いの見込みなし 53、伝達:市で居合わせた:言葉で欠けた 156、伝達:買い付け:支払いの見込みなし 10、受けた依頼 1、失効:支払いの見込みなし 22、失効:相手がいない 6、接触:会話 20、接触:市で居合わせた 26、自分の不足を更新（需要に数えない） 1728、自分の不足を覚えた（需要に数えない） 234、記憶が仕事につながった 1、記憶が仕事の開始につながった:接触:市で居合わせた 1、記憶が売上につながった 1、記憶が売上につながった:接触:市で居合わせた 1、記憶が職につながった 2、記憶が職につながった:接触:市で居合わせた 2、記憶の相手と売上が一致 1、記憶の相手と売上が一致:接触:市で居合わせた 1、重複を抑えた 29、重複更新 8 | 0 | 5 | 0 | 0 |
| 4242 | herbs:不在 9、herbs:不在（知る持ち主なし） 3024、herbs:出発:見えた作り手 40、herbs:売り切れ 23、herbs:接触 23、herbs:諦めた 264 | 0 | 0 | 伝達:会話:支払いの見込みなし 778、伝達:市で居合わせた:そばに誰もいない 235、伝達:市で居合わせた:支払いの見込みなし 70、伝達:市で居合わせた:言葉で欠けた 96、伝達:買い付け:支払いの見込みなし 23、受けた依頼 8、失効:支払いの見込みなし 3、失効:相手がいない 7、接触:会話 1、接触:市で居合わせた 5、自分の不足を更新（需要に数えない） 1270、自分の不足を覚えた（需要に数えない） 165 | 0 | 9 | 0 | 0 |

### 第1段階の追加指示：W の動き・生まれと死・言葉と領域ごと

| シード | 接触で寄った/離れた（回） | 寄った量/離れた量 | 生まれた人間（人数、w1〜w4 平均±SD） | 亡くなった人間（人数、w1〜w4 平均±SD） |
| --- | --- | --- | --- | --- |
| 1000 | 46629/117806 | 0.276/0.217 | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a |
| 2000 | 51991/109532 | 0.279/0.208 | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a |
| 3000 | 45255/103311 | 0.294/0.242 | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a |
| 4242 | 53088/115770 | 0.353/0.238 | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a | 0：n/a±n/a / n/a±n/a / n/a±n/a / n/a±n/a |

| シード | 分け方 | 組 | 人数 | W 平均（w1/w2/w3/w4） |
| --- | --- | --- | --- | --- |

- 近似率 S が残っている経路（判断には使わない）：接触記憶の s（観測）、方針ボットの観測（PlayerCharacters の信頼の様子・S 平均）、測定（runOne の伴侶・接触記憶の旧近似率）。関係値 relationTo・relationToward は 重み×強さ×話し手への信頼 に変えた。

- 仕事場の記録を持たない人間以外の働き手（海・山の民）は、これまでどおり仕事場にいるものとして数えた（atWorkNow）。

## 関係記憶と注意（今回の追加修正。実行全体の測定器の生の件数）

- 測定のみ：AttentionMeter・AwakeningMeter（判断・移動・主の選定へ戻していない）。件数は EmergenceMeter.causal の attn: / rel: / awk:。

### 意識成立までの接触（人型の山の民。意識接触距離 0.07＝約427m 以内で触れていたTick）

| シード | 意識を得た人数 | 記憶対象（主＝海の民／場所＝結節） | 人型の延べTick：結節のみ | 海の民のみ | 両方 | どちらにも触れていない | 意識を得た人だけの延べTick：結節のみ/海の民のみ/両方/どちらでもない |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 604 | master 45、node 559 | 11830 | 1263 | 7674 | 1640 | 11830/1229/7674/1270 |
| 2000 | 598 | master 41、node 557 | 13107 | 960 | 6365 | 2016 | 13107/960/6365/2016 |
| 3000 | 606 | master 57、node 549 | 11954 | 1524 | 7426 | 2202 | 11954/1524/7426/2202 |
| 4242 | 606 | master 45、node 561 | 11370 | 941 | 8443 | 1558 | 11370/909/8443/1483 |

- 人型の延べTickは、意識を得る前に亡くなった・得られなかった人型のTickも含む（人型になった全員）。「意識を得た人だけ」は意識が満ちた個体の、それまでの延べTick。

| シード | 記憶対象別の、意識を得るまでの接触Tick（人数・10%/中央/90%/最大） |
| --- | --- |
| 1000 | 主を覚えた（45人）：結節のみ 45人 10%/中央/90%/最大 = 0/0/3/29／海の民のみ 45人 10%/中央/90%/最大 = 0/17/39/69／どちらでもない 45人 10%/中央/90%/最大 = 0/1/62/84 |
| 1000 | 場所を覚えた（559人）：結節のみ 559人 10%/中央/90%/最大 = 0/23/34/34／海の民のみ 559人 10%/中央/90%/最大 = 0/0/0/28／どちらでもない 559人 10%/中央/90%/最大 = 0/0/2/58 |
| 2000 | 主を覚えた（41人）：結節のみ 41人 10%/中央/90%/最大 = 0/0/21/30／海の民のみ 41人 10%/中央/90%/最大 = 0/8/34/36／どちらでもない 41人 10%/中央/90%/最大 = 0/0/70/316 |
| 2000 | 場所を覚えた（557人）：結節のみ 557人 10%/中央/90%/最大 = 3/27/34/34／海の民のみ 557人 10%/中央/90%/最大 = 0/0/0/31／どちらでもない 557人 10%/中央/90%/最大 = 0/0/3/315 |
| 3000 | 主を覚えた（57人）：結節のみ 57人 10%/中央/90%/最大 = 0/0/9/22／海の民のみ 57人 10%/中央/90%/最大 = 0/9/35/60／どちらでもない 57人 10%/中央/90%/最大 = 0/0/70/290 |
| 3000 | 場所を覚えた（549人）：結節のみ 549人 10%/中央/90%/最大 = 1/25/34/34／海の民のみ 549人 10%/中央/90%/最大 = 0/0/3/46／どちらでもない 549人 10%/中央/90%/最大 = 0/0/3/58 |
| 4242 | 主を覚えた（45人）：結節のみ 45人 10%/中央/90%/最大 = 0/0/22/31／海の民のみ 45人 10%/中央/90%/最大 = 0/2/34/42／どちらでもない 45人 10%/中央/90%/最大 = 0/0/67/109 |
| 4242 | 場所を覚えた（561人）：結節のみ 561人 10%/中央/90%/最大 = 0/23/34/34／海の民のみ 561人 10%/中央/90%/最大 = 0/0/1/32／どちらでもない 561人 10%/中央/90%/最大 = 0/0/2/81 |

| シード | 意識が満ちたTickに結節と海の民の両方へ触れていた（記憶対象の内訳） | 同時接触の時の距離差（結節−海の民の絶対値 m） | 最寄りの結節までの距離 m | 最寄りの海の民までの距離 m | 距離差（結節−海の民 m。負は結節が近い／絶対値） | 対象結節の由来（場所を覚えた人の） | 対象結節に吐き手がいた時：吐き手の生死 | 生きている吐き手との距離 m | 最も長く触れた相手と記憶対象 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 216（master 24、node 192） | 216人 10%/中央/90%/最大 = 34/172/316/411 | 604人 10%/中央/90%/最大 = 14/51/90/1510 | 604人 10%/中央/90%/最大 = 120/577/1966/2852 | 604人 10%/中央/90%/最大 = -1905/-545/-35/1273／604人 10%/中央/90%/最大 = 106/572/1905/2828 | crystal 18、shed 541 | なし 18、亡くなった 345、生きている 196 | 196人 10%/中央/90%/最大 = 760/2294/2838/4162 | 主・最長の相手=abyssal（記憶対象と同じ） 24、主・最長の相手=abyssal（記憶対象と違う） 11、主・最長の相手=node（記憶対象と違う） 10、場所・最長の相手=abyssal（記憶対象と違う） 40、場所・最長の相手=node（記憶対象と同じ） 480、場所・最長の相手=node（記憶対象と違う） 39 |
| 2000 | 176（master 24、node 152） | 176人 10%/中央/90%/最大 = 21/193/342/413 | 598人 10%/中央/90%/最大 = 13/52/89/1494 | 598人 10%/中央/90%/最大 = 118/736/2044/2727 | 598人 10%/中央/90%/最大 = -1983/-703/-41/1379／598人 10%/中央/90%/最大 = 125/716/1983/2694 | crystal 14、shed 543 | なし 14、亡くなった 349、生きている 194 | 194人 10%/中央/90%/最大 = 1142/2289/3017/3595 | 主・最長の相手=abyssal（記憶対象と同じ） 17、主・最長の相手=abyssal（記憶対象と違う） 10、主・最長の相手=node（記憶対象と違う） 14、場所・最長の相手=abyssal（記憶対象と違う） 32、場所・最長の相手=node（記憶対象と同じ） 497、場所・最長の相手=node（記憶対象と違う） 28 |
| 3000 | 209（master 36、node 173） | 209人 10%/中央/90%/最大 = 25/156/313/396 | 606人 10%/中央/90%/最大 = 16/49/91/1252 | 606人 10%/中央/90%/最大 = 101/652/2050/2739 | 606人 10%/中央/90%/最大 = -1998/-602/-15/1023／606人 10%/中央/90%/最大 = 91/655/1998/2712 | crystal 25、initial 2、shed 522 | なし 27、亡くなった 327、生きている 195 | 195人 10%/中央/90%/最大 = 1047/2281/2976/4222 | 主・最長の相手=abyssal（記憶対象と同じ） 21、主・最長の相手=abyssal（記憶対象と違う） 17、主・最長の相手=node（記憶対象と違う） 19、場所・最長の相手=abyssal（記憶対象と違う） 48、場所・最長の相手=node（記憶対象と同じ） 464、場所・最長の相手=node（記憶対象と違う） 37 |
| 4242 | 241（master 27、node 214） | 241人 10%/中央/90%/最大 = 25/163/317/406 | 606人 10%/中央/90%/最大 = 14/49/90/1353 | 606人 10%/中央/90%/最大 = 118/554/1817/2468 | 606人 10%/中央/90%/最大 = -1790/-505/-30/1291／606人 10%/中央/90%/最大 = 72/551/1790/2446 | crystal 9、shed 552 | なし 9、亡くなった 325、生きている 227 | 227人 10%/中央/90%/最大 = 806/2294/2794/3794 | 主・最長の相手=abyssal（記憶対象と同じ） 12、主・最長の相手=abyssal（記憶対象と違う） 9、主・最長の相手=node（記憶対象と違う） 24、場所・最長の相手=abyssal（記憶対象と違う） 46、場所・最長の相手=node（記憶対象と同じ） 477、場所・最長の相手=node（記憶対象と違う） 38 |

- 吐き手の生死は意識が満ちた時点の世界の記録（測定のみ）。吐き手が亡くなっていれば距離は出さない。「由来なし」の結節は無い（initial＝創世の時から、crystal＝深海結晶から浮かんだ、shed＝海の民が吐いた）。

| シード | 終了時に残る結節（由来別） | 吐き出した（累計） | 深海結晶から浮かんだ（累計） |
| --- | --- | --- | --- |
| 1000 | crystal 29、shed 81 | 1089 | 316 |
| 2000 | crystal 29、shed 52 | 924 | 312 |
| 3000 | crystal 34、shed 65 | 999 | 314 |
| 4242 | crystal 30、shed 72 | 1092 | 312 |

### 関係の蓄積（方向別。本人→相手の bondWith への更新）

| シード | 方向 | 蓄積の更新回数 | 増分の合計 | 押し出し | 組（本人→相手） | 組ごとの蓄積Tickの分布 | 蓄積Tickの最大 | 接触の一続き | 再接触した組 | 再接触の回数 | 蓄積の最大の分布 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民→海の民 | 9794 | 2056.7 | 574 | 742 | <2: 85、2〜5: 262、6〜20: 199、21〜100: 196、101〜500: 0、≥501: 0 | 68 | 1283 | 368 | 541 | <1: 338、1〜4: 245、5〜9: 145、10〜14: 14、15〜19: 0、≥20: 0 |
| 1000 | 海の民→山の民 | 9937 | 2086.8 | 15 | 744 | <2: 80、2〜5: 263、6〜20: 207、21〜100: 194、101〜500: 0、≥501: 0 | 65 | 1236 | 350 | 492 | <1: 302、1〜4: 284、5〜9: 141、10〜14: 17、15〜19: 0、≥20: 0 |
| 2000 | 山の民→海の民 | 8389 | 1761.7 | 132 | 591 | <2: 58、2〜5: 196、6〜20: 166、21〜100: 171、101〜500: 0、≥501: 0 | 68 | 1017 | 313 | 426 | <1: 237、1〜4: 211、5〜9: 135、10〜14: 8、15〜19: 0、≥20: 0 |
| 2000 | 海の民→山の民 | 8560 | 1797.6 | 55 | 597 | <2: 45、2〜5: 210、6〜20: 170、21〜100: 172、101〜500: 0、≥501: 0 | 67 | 971 | 283 | 374 | <1: 233、1〜4: 221、5〜9: 132、10〜14: 11、15〜19: 0、≥20: 0 |
| 3000 | 海の民→山の民 | 8766 | 1840.9 | 4 | 611 | <2: 61、2〜5: 209、6〜20: 164、21〜100: 177、101〜500: 0、≥501: 0 | 60 | 1000 | 282 | 389 | <1: 241、1〜4: 234、5〜9: 123、10〜14: 13、15〜19: 0、≥20: 0 |
| 3000 | 山の民→海の民 | 8520 | 1789.2 | 102 | 604 | <2: 63、2〜5: 203、6〜20: 169、21〜100: 169、101〜500: 0、≥501: 0 | 61 | 1043 | 305 | 439 | <1: 237、1〜4: 227、5〜9: 131、10〜14: 9、15〜19: 0、≥20: 0 |
| 4242 | 海の民→山の民 | 10391 | 2182.1 | 29 | 808 | <2: 60、2〜5: 294、6〜20: 265、21〜100: 189、101〜500: 0、≥501: 0 | 68 | 1335 | 385 | 527 | <1: 314、1〜4: 333、5〜9: 149、10〜14: 12、15〜19: 0、≥20: 0 |
| 4242 | 山の民→海の民 | 10157 | 2133.0 | 518 | 815 | <2: 68、2〜5: 303、6〜20: 257、21〜100: 187、101〜500: 0、≥501: 0 | 69 | 1378 | 401 | 563 | <1: 357、1〜4: 314、5〜9: 135、10〜14: 9、15〜19: 0、≥20: 0 |

- 接触の一続き＝連続したTickで蓄積した区間（1Tickでも途切れたら別の一続き）。再接触＝同じ本人→相手の組の次の一続き。蓄積の最大の分布は組ごとの最大値（山の民→海の民の伴侶成立は蓄積20）。組の数は本人→相手の向きごとに数える（山の民→海の民と海の民→山の民は別の組）。

| シード | 再接触までの空き（Tick。<2/2〜5/6〜20/21〜100/101〜500/≥501） | 同じTickに蓄積した候補の数（本人の種族別。1人/2人/3人/4人以上の本人×Tick） | 開いたままの一続き（実行終了時） |
| --- | --- | --- | --- |
| 1000 | 82/366/485/100/0/0 | 山の民 4963/1364/419/176、海の民 7882/868/85/16 | 9 |
| 2000 | 73/284/393/50/0/0 | 山の民 3864/1191/463/180、海の民 6468/878/68/33 | 11 |
| 3000 | 58/290/412/68/0/0 | 海の民 6901/824/71/1、山の民 5227/929/351/90 | 16 |
| 4242 | 86/321/560/123/0/0 | 海の民 7961/953/152/17、山の民 4942/1572/458/160 | 10 |

| シード | 再接触（方向別。「直前の注意」は再接触の1Tick前の本人の注意対象がその相手だったか） |
| --- | --- |
| 1000 | 山の民→海の民 541、山の民→海の民:直前の注意がその相手だった 215、山の民→海の民:直前の注意がその相手ではなかった 326、海の民→山の民 492、海の民→山の民:直前の注意がその相手だった 385、海の民→山の民:直前の注意がその相手ではなかった 107 |
| 2000 | 山の民→海の民 426、山の民→海の民:直前の注意がその相手だった 186、山の民→海の民:直前の注意がその相手ではなかった 240、海の民→山の民 374、海の民→山の民:直前の注意がその相手だった 291、海の民→山の民:直前の注意がその相手ではなかった 83 |
| 3000 | 山の民→海の民 439、山の民→海の民:直前の注意がその相手だった 220、山の民→海の民:直前の注意がその相手ではなかった 219、海の民→山の民 389、海の民→山の民:直前の注意がその相手だった 318、海の民→山の民:直前の注意がその相手ではなかった 71 |
| 4242 | 山の民→海の民 563、山の民→海の民:直前の注意がその相手だった 242、山の民→海の民:直前の注意がその相手ではなかった 321、海の民→山の民 527、海の民→山の民:直前の注意がその相手だった 398、海の民→山の民:直前の注意がその相手ではなかった 129 |

### 接触の終わり（その Tick に観測できる状態で分けた理由）

- 順に見て最初に当てはまったもの：死 → 資格喪失（伴侶・冷却・元人間・体の余裕）→ 佇み終了・登り → 潮・帰還／生理・帰還（海の民）→ 生理・採食の往復 → 潮・越境が終わり故郷の周期へ → 範囲外へ移動したその他 → 不明。当てはまらないものは推測で断定せず「不明」。「注意が残った」は、一続きが終わった時点で本人の注意対象がその相手だった数。「その後再接触」は、その後に同じ相手へまた蓄積した数。

| シード | 方向／終了理由 | 一続きの数 | 注意が残った | その後再接触 |
| --- | --- | --- | --- | --- |
| 1000 | 山の民→海の民／不明（観測できる状態では理由が分からない） | 143 | 114 | 123 |
| 1000 | 山の民→海の民／佇み終了・登り | 401 | 188 | 27 |
| 1000 | 山の民→海の民／潮・帰還（潮が引いて帰ろうとしている） | 170 | 113 | 21 |
| 1000 | 山の民→海の民／潮・越境が終わり故郷の周期へ | 4 | 3 | 1 |
| 1000 | 山の民→海の民／生理・帰還（生理の線で帰ろうとしている） | 89 | 61 | 4 |
| 1000 | 山の民→海の民／範囲外へ移動したその他 | 472 | 219 | 365 |
| 1000 | 海の民→山の民／不明（観測できる状態では理由が分からない） | 24 | 21 | 24 |
| 1000 | 海の民→山の民／佇み終了・登り | 405 | 325 | 22 |
| 1000 | 海の民→山の民／潮・帰還（潮が引いて帰ろうとしている） | 160 | 130 | 19 |
| 1000 | 海の民→山の民／潮・越境が終わり故郷の周期へ | 6 | 4 | 0 |
| 1000 | 海の民→山の民／生理・帰還（生理の線で帰ろうとしている） | 93 | 78 | 4 |
| 1000 | 海の民→山の民／範囲外へ移動したその他 | 543 | 435 | 423 |
| 2000 | 山の民→海の民／不明（観測できる状態では理由が分からない） | 110 | 83 | 100 |
| 2000 | 山の民→海の民／佇み終了・登り | 290 | 165 | 19 |
| 2000 | 山の民→海の民／潮・帰還（潮が引いて帰ろうとしている） | 150 | 104 | 15 |
| 2000 | 山の民→海の民／潮・越境が終わり故郷の周期へ | 5 | 5 | 0 |
| 2000 | 山の民→海の民／生理・帰還（生理の線で帰ろうとしている） | 78 | 52 | 5 |
| 2000 | 山の民→海の民／範囲外へ移動したその他 | 378 | 200 | 287 |
| 2000 | 海の民→山の民／不明（観測できる状態では理由が分からない） | 22 | 16 | 22 |
| 2000 | 海の民→山の民／佇み終了・登り | 292 | 238 | 13 |
| 2000 | 海の民→山の民／潮・帰還（潮が引いて帰ろうとしている） | 130 | 117 | 10 |
| 2000 | 海の民→山の民／潮・越境が終わり故郷の周期へ | 6 | 6 | 1 |
| 2000 | 海の民→山の民／生理・帰還（生理の線で帰ろうとしている） | 82 | 60 | 3 |
| 2000 | 海の民→山の民／範囲外へ移動したその他 | 434 | 363 | 325 |
| 3000 | 山の民→海の民／不明（観測できる状態では理由が分からない） | 134 | 115 | 110 |
| 3000 | 山の民→海の民／佇み終了・登り | 275 | 167 | 15 |
| 3000 | 山の民→海の民／潮・帰還（潮が引いて帰ろうとしている） | 167 | 110 | 20 |
| 3000 | 山の民→海の民／潮・越境が終わり故郷の周期へ | 7 | 6 | 2 |
| 3000 | 山の民→海の民／生理・帰還（生理の線で帰ろうとしている） | 82 | 65 | 2 |
| 3000 | 山の民→海の民／範囲外へ移動したその他 | 371 | 222 | 290 |
| 3000 | 海の民→山の民／不明（観測できる状態では理由が分からない） | 18 | 16 | 18 |
| 3000 | 海の民→山の民／佇み終了・登り | 286 | 226 | 20 |
| 3000 | 海の民→山の民／潮・帰還（潮が引いて帰ろうとしている） | 165 | 133 | 19 |
| 3000 | 海の民→山の民／潮・越境が終わり故郷の周期へ | 1 | 1 | 0 |
| 3000 | 海の民→山の民／生理・帰還（生理の線で帰ろうとしている） | 88 | 66 | 1 |
| 3000 | 海の民→山の民／範囲外へ移動したその他 | 433 | 374 | 331 |
| 4242 | 山の民→海の民／不明（観測できる状態では理由が分からない） | 167 | 139 | 135 |
| 4242 | 山の民→海の民／佇み終了・登り | 399 | 210 | 25 |
| 4242 | 山の民→海の民／死（本人か相手が世界にいない） | 2 | 2 | 0 |
| 4242 | 山の民→海の民／潮・帰還（潮が引いて帰ろうとしている） | 208 | 127 | 27 |
| 4242 | 山の民→海の民／潮・越境が終わり故郷の周期へ | 3 | 2 | 1 |
| 4242 | 山の民→海の民／生理・帰還（生理の線で帰ろうとしている） | 91 | 61 | 6 |
| 4242 | 山の民→海の民／範囲外へ移動したその他 | 503 | 237 | 369 |
| 4242 | 海の民→山の民／不明（観測できる状態では理由が分からない） | 32 | 29 | 32 |
| 4242 | 海の民→山の民／佇み終了・登り | 397 | 312 | 25 |
| 4242 | 海の民→山の民／死（本人か相手が世界にいない） | 2 | 2 | 0 |
| 4242 | 海の民→山の民／潮・帰還（潮が引いて帰ろうとしている） | 197 | 156 | 28 |
| 4242 | 海の民→山の民／潮・越境が終わり故郷の周期へ | 2 | 2 | 0 |
| 4242 | 海の民→山の民／生理・帰還（生理の線で帰ろうとしている） | 101 | 74 | 10 |
| 4242 | 海の民→山の民／範囲外へ移動したその他 | 599 | 461 | 432 |

### 注意が実際に行動を変えたか（測定器の件数。Tick は本人ごと）

| シード | 注意対象がいたTick（本人の種族：注意の種類：見えているか） | 滞留（山の民が佇む間） | 接近の相手の分類（本人の種族） | 注意が一般の最強引力の相手を変えたTick | 注意対象が見えているが引力が0で接近の候補にならなかったTick |
| --- | --- | --- | --- | --- | --- |
| 1000 | 山の民:主:見えていない（最後に見た場所あり） 3314、山の民:主:見えている 717、山の民:蓄積中の相手:見えていない（最後に見た場所あり） 112111、山の民:蓄積中の相手:見えている 7358、海の民:蓄積中の相手:見えていない（最後に見た場所あり） 133464、海の民:蓄積中の相手:見えている 10444 | 主を覚えた山の民が、見えている主へ 653、場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま） 6315、場所を覚えた山の民が、見えている注意対象へ 5278 | 山の民:無関係な相手 20、海の民:無関係な相手 109424 | 0 | 18427 |
| 2000 | 山の民:主:見えていない（最後に見た場所あり） 3237、山の民:主:見えている 429、山の民:蓄積中の相手:見えていない（最後に見た場所あり） 93140、山の民:蓄積中の相手:見えている 5930、海の民:蓄積中の相手:見えていない（最後に見た場所あり） 112847、海の民:蓄積中の相手:見えている 8305 | 主を覚えた山の民が、見えている主へ 389、場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま） 4939、場所を覚えた山の民が、見えている注意対象へ 4403 | 山の民:無関係な相手 1、海の民:無関係な相手 111025 | 0 | 14562 |
| 3000 | 山の民:主:見えていない（最後に見た場所あり） 4485、山の民:主:見えている 654、山の民:蓄積中の相手:見えていない（最後に見た場所あり） 108774、山の民:蓄積中の相手:見えている 6435、海の民:蓄積中の相手:見えていない（最後に見た場所あり） 111640、海の民:蓄積中の相手:見えている 8392 | 主を覚えた山の民が、見えている主へ 575、場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま） 5606、場所を覚えた山の民が、見えている注意対象へ 5170 | 山の民:無関係な相手 9、海の民:無関係な相手 110203 | 0 | 15389 |
| 4242 | 山の民:主:見えていない（最後に見た場所あり） 3377、山の民:主:見えている 556、山の民:蓄積中の相手:見えていない（最後に見た場所あり） 122278、山の民:蓄積中の相手:見えている 7591、海の民:蓄積中の相手:見えていない（最後に見た場所あり） 136840、海の民:蓄積中の相手:見えている 10418 | 主を覚えた山の民が、見えている主へ 512、場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま） 6705、場所を覚えた山の民が、見えている注意対象へ 5557 | 山の民:無関係な相手 24、海の民:無関係な相手 111962 | 0 | 18461 |

| シード | 海の民の越境中の行き先（Tick。関係記憶なし＝固定式（基準）・本人の今いる所から帯へ（2026-12-20 その12 以降）／見えている注意対象／最後に見た場所） | 行き先の基準になった蓄積の今の値 | 帰還・生理で注意を抑えた（越境先：潮／生理の線） | 帰還・生理で注意を抑えた（W接近：理由別） | 見えていない相手の現在位置を行動に使った | 見えていない時：最後に見た場所と相手の実際の現在位置 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 最後に見た場所 21861、本人の今いる所から帯へ 93068、見えている注意対象 8843 | 0.1〜1 11094、1〜5 13196、5以上 6414 | 潮 5659、生理の線（体力低下） 3044、生理の線（空腹） 57 | 0 | 0 | 最後に見た場所と相手の実際の現在位置は同じだった（区別できない） 38、最後に見た場所と相手の実際の現在位置は比べられない（相手が世界にいない） 151、最後に見た場所と相手の実際の現在位置は違った（区別できた） 21672 |
| 2000 | 最後に見た場所 15575、本人の今いる所から帯へ 94627、見えている注意対象 7084 | 0.1〜1 9062、1〜5 9167、5以上 4430 | 潮 4409、生理の線（体力低下） 2784 | 0 | 0 | 最後に見た場所と相手の実際の現在位置は同じだった（区別できない） 6、最後に見た場所と相手の実際の現在位置は比べられない（相手が世界にいない） 187、最後に見た場所と相手の実際の現在位置は違った（区別できた） 15382 |
| 3000 | 最後に見た場所 15772、本人の今いる所から帯へ 100970、見えている注意対象 7163 | 0.1〜1 7659、1〜5 9993、5以上 5283 | 潮 4129、生理の線（体力低下） 2856、生理の線（空腹） 25 | 0 | 0 | 最後に見た場所と相手の実際の現在位置は同じだった（区別できない） 28、最後に見た場所と相手の実際の現在位置は比べられない（相手が世界にいない） 87、最後に見た場所と相手の実際の現在位置は違った（区別できた） 15657 |
| 4242 | 最後に見た場所 21858、本人の今いる所から帯へ 96354、見えている注意対象 8878 | 0.1〜1 11280、1〜5 13962、5以上 5494 | 潮 6050、生理の線（体力低下） 3284、生理の線（空腹） 77 | 0 | 0 | 最後に見た場所と相手の実際の現在位置は同じだった（区別できない） 40、最後に見た場所と相手の実際の現在位置は比べられない（相手が世界にいない） 124、最後に見た場所と相手の実際の現在位置は違った（区別できた） 21694 |

- 注意対象がいたTickは、本人ごとに1Tick1回（注意対象の候補＝bondWith に相手がいる、または主を覚えた山の民）。海の民の越境先は、帰還中でなく越境中・残留中のTickだけ数える（帰還中は「帰還・生理で注意を抑えた」へ）。W接近の「抑えた」は、注意対象が接近の候補だったのに既存の抑え（帰還中・採食の往復中・伴侶あり・生理の線以下）で動かなかった Tick。

### 構造確認（強制した状態。実走の事例ではない）

```
1. 最後に見た場所の更新：130m で蓄積した時は相手の位置とTickを覚えた＝成立／200m で蓄積した時は更新しない（前の場所・前のTickのまま）＝成立
2. 注意対象の選び方：蓄積3対7→蓄積の大きい#113＝成立／古い9（3000Tick前）対新しい2→今の値の大きい#113＝成立／同値5・最後に見たTick新しい#113＝成立／同値・同Tick→引力の大きい方（引力 #112=1.000 #113=0.700、期待 112、結果 #112）＝成立
   80mで見えている時は相手の今の位置を使い（visible=true・今の位置と一致=true）、その場所を最後に見た場所として覚え直す＝成立／その後400m 先へ離れて見えない時は、400m 先の今の位置ではなく80mで見た最後の場所（visible=false・x=0.2131、今の位置 x=0.2656）＝成立
3. W接近（A は #112・#113 について各々の W と同じ推量を持つ）：推量での引力 #112(左)=1.000 > #113(右)=0.700。注意対象＝#113（蓄積6・90mで見えている）：注意あり vx=0.00188（右へ＝注意対象へ。成立、分類=注意対象）／注意なし vx=-0.00269（左へ＝一般の最強引力。成立）
4. 越境先：相手が1500m先で見えない→最後に見た場所 (0.30, 0.52) へ（得た目的地 (0.300, 0.520)。相手の今の位置 (0.746, 0.5) は使わない）＝成立／80mで見えている→相手の今の位置（得た (0.513, 0.500)）＝成立／関係記憶なし→本人の今いる所から帯へ（2026-12-20 その12。以前は固定式）（得た (0.500, 0.500)・式 (0.500, 0.500)）＝成立
   見えていない相手の現在位置を使った件数（測定器）＝0
5. 帰還・生理が先：帰還中の越境先＝故郷の海の深み（得た (0.500, 0.880)）で、注意対象のいる所ではない＝成立／生理の線以下（食料値10）では帰還に入り、行き先は故郷の海の深み＝成立／帰還中のW接近は抑えられ（接近を抑えた:帰還中 +1・注意を抑えた:接近 +1）、速度は注意対象へ向かわない（vx=0.00000、右の注意対象 #113 へなら正）＝成立
6. 主を覚えた山の民：蓄積50の別の海の民 #112（60mで見えている）がいても、注意対象は覚えた主 #111（kind=master）＝成立／主が見えない時の行き先は主の最後に見た場所 (0.62, 0.5) で #112 の位置ではない（得た (0.620, 0.500)）＝成立／主が70mで見えれば主の今の位置（得た (0.511, 0.500)、visible=true）＝成立
   場所を覚えた山の民：注意対象 #112（蓄積最大）が60mで見えていればその今の位置（得た (0.510, 0.500)・#112 は (0.510, 0.5)）＝成立／見えない時は覚えた場所 (0.40, 0.5)（得た (0.400, 0.500)）＝成立
```

- 構造確認 scripts/emergence/attentionStructureCheck.ts は、シード1000 の Tick5 の個体を借り、位置・W・関係の記録を強制して直接呼ぶ。実走の事例ではない。実走で通った経路は上の表の件数（0 の欄は実走で通っていない＝未検証）。

### 未接続・未検証（今回の追加修正）

- 経路を通らなかった：人間（このシード・この Tick では人間が0人）の注意・W接近は実走で通っていない。構造確認でも人間は使っていない（海の民を借りて同じ接近の経路を確認）。人間の蓄積（HUMAN_BOND_THRESHOLD）への注意の効きは未検証。
- 注意は bondWith に残っている間だけ続く。蓄積は約1000 Tickで1/eに薄れるだけで0にはならず、押し出されるまで記録は残るので、越境先の基準になった蓄積の今の値が小さい場合も数える（上の「行き先の基準になった蓄積の今の値」）。相手のいる所に着いて相手がいなくても、記録は捨てない（新しい閾値・台本の段階を置かないため。選択肢：着いて見えなければ記録を弱める等は、ユーザー判断）。
- 見えていない相手の死は本人に分からないので、亡くなった相手の最後に見た場所へも向かう（全知で死を知らない）。実走の件数は上の「見えていない時：…相手が世界にいない」。
- 山の民の越境・残留先、務め・仕事・故郷・反抗者の行き先、人間の行き先は注意に使っていない（指示どおり）。W接近は引力が0以下の相手を候補にしない既存のままなので、注意対象が見えていても引力が0なら接近は動かない（上の件数）。
- 注意対象が接近の候補になるのは、既存の影響圏（約120m×√scaleFactor）の内で見える距離の内にいる時だけ。影響圏の外 150m までは、山の民の佇む行き先（場所を覚えた者）と海の民の越境先でだけ見える相手へ向く。
- 今回入れていない（未接続）：成立後の拠点候補への移動、拠点候補や建てる者の決め方、懐胎時の近接距離の換算、moveIn、子の出生位置。取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、生態系パッチのx位置、上限で切れた分の行き先、第2段階・第3段階の経路。
- 意識の主の決め方（意識が満ちたティックに最も近い結節か海の民）は変えていない。原型が海の民を覚えるか、不在の吐き手を主にするか、同時接触で人を優先するか、最も長く触れた相手を主にするかは、上の測定を見たユーザー判断（今回どれも実装していない）。
- 接触の一続きは1Tickの途切れでも別とする（再接触の空きの分布は上の表。1〜5 Tick の空きは範囲の境目の出入りを含む）。終了理由は終了のTickに観測できる状態の順の判定で、複数当てはまっても最初の一つだけに数える。

## 異種の組（山の民と海の民）の拠点づくり：現地の既存建材（黒木材）を、歩いて採り、運び、置き、建てる（今回の追加修正）

- 測定のみ：BaseBuilding・BaseBuildMeter（件数は state.baseBuild.counts。判断・移動・建築へ戻していない）。材は既存の住まいの建材 materials（Exposure.DWELLING_MATERIAL.human＝黒木材 blackwood_tree。帯域4）。通常の住まい（normal）・衣・人間同士の拠点（buildDwellingAt の family 経路）の材の決め方は変えていない。

### 段ごとの件数（決める → 歩く → 採る → 運ぶ → 置く → 建てる）

| シード | 決めた組（拠点づくりの記憶） | 往復を始めた | 材の帯に着いた | 採取の試み | 採れた件数（量>0） | 置けた件数 | 建築の試み（材が揃い建築地に在場） | 完成した拠点 | 実行終了時：往復の途中の人（往路/復路） | 実行終了時：記憶を持つ人 | 実行終了時：背負っている材（単位） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 | 0 | 0 |

- 往復を始めた＝担い手が材を採りに出ると決めた回数。材の帯に着いた＝本人の今いる位置から手の届く帯域（Harvesting.reachableBands）に材の帯域（4）が含まれた回数。採取の試み＝その Tick に生態系の台帳（harvestProduct）から採ろうとした回数。置けた件数＝建築地から AT_VENUE_M（60m）以内で材を置いた回数。往復の途中は終了時に開いたままのものを数える。

### 拠点づくりを決めた組と建築地（組ごと）

| シード | 建築地 | 組（小さい id・大きい id と種族） | 建築地の x | 建築地の y | 建築地の帯域 | 決めたTick | 往復の数 | 置けた回数 | 置いた材（単位） | 建築で使った材 | 建築地に残った材 | 運び手を失い落ちた材 | 運び手の交代 | 建ったTick | 終わりの理由 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

| シード | 建築地の帯域別の決めた数 | 建築地の y の分布 |
| --- | --- | --- |
| 1000 | 0 | 0件 |
| 2000 | 0 | 0件 |
| 3000 | 0 | 0件 |
| 4242 | 0 | 0件 |

- 建築地は既存の式のまま（二人のあいだを子の領域 y=0.34〜0.60 の内 0.35〜0.59 へ寄せる。既存の住まいがあれば少し寄せる）。drive・BUILD_ENERGY も既存のまま。

### 担い手（種族・交代）

| シード | 往復を始めた：山の民/海の民 | 建築を完成させた人：山の民/海の民 | 第一候補（体力の高い側）が担った | 第一候補に任せて待った延べTick | 第一候補が動けず他方が担った（山の民/海の民） | 荷を持たない運び手が動けず他方が引き取った | 担い手の交代（山の民へ/海の民へ） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0/0 | 0 | 0 | 0/0 | 0 | 0/0 |
| 2000 | 0/0 | 0/0 | 0 | 0 | 0/0 | 0 | 0/0 |
| 3000 | 0/0 | 0/0 | 0 | 0 | 0/0 | 0 | 0/0 |
| 4242 | 0/0 | 0/0 | 0 | 0 | 0/0 | 0 | 0/0 |

- 交代＝同じ建築地で、前の往復の運び手と違う人が次の往復を始めた回数（荷を背負っている往復の途中の交代は起こさない。交代は往復が終わった後、または荷を持たないまま運び手が動けない時の引き取り）。

### 採る（本人の帯域・建築地の帯域との関係）

| シード | 材種と採取地の帯域（定義） | 採取の試み：山の民/海の民 | 採った時の本人の帯域別の件数 | 建築地の帯域→本人の帯域（試み） | 往復を始めた時に既に手の届く帯域に材の帯があった（余分な旅なし） | 始めた時は手の届く帯域の外だった（歩いた） | 手間の延べ（DWELLING_EFFORT 割合） | 生態系の材の減った量 | 採れた量（計） | 採った量の分布（単位） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | materials（黒木材 blackwood_tree）：帯域4（y 0.50〜0.68） | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0件 |
| 2000 | materials（黒木材 blackwood_tree）：帯域4（y 0.50〜0.68） | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0件 |
| 3000 | materials（黒木材 blackwood_tree）：帯域4（y 0.50〜0.68） | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0件 |
| 4242 | materials（黒木材 blackwood_tree）：帯域4（y 0.50〜0.68） | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0件 |

- 採ったのは本人が実際に手の届く帯域に材の帯が含まれた Tick の1回の試みだけ（帯域の中の個々のパッチのx位置は未接続のまま）。採る手間は、持てる分 × DWELLING_EFFORT/DWELLING_MIN（＝1.2）を上限に持てる量で切る。体力の費えは DWELLING_ENERGY（12）× 手間/DWELLING_EFFORT で、採った手間に比例して払う（総量は従来の 12 を越えない）。

### 携行（重量・上限）

| シード | 携行した量（単位）の分布 | 携行kgの分布 | 持てる上限に対する割合の分布 | 上限の6割以上の荷/上限いっぱいの荷 | 持ちきれず持てる分だけにした/持てなくて採らなかった | 上限（kg）山の民（中央）/海の民（中央） | 1単位の重さ kg | 必要量 DWELLING_MIN の重さ kg | space/Load の base の集計：荷を持って出た/運んだ kg/置いていった kg |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0件 | 0件 | 0件 | 0/0 | 0/0 | n/a/n/a | 11.6 | 29 | 0/0/0 |
| 2000 | 0件 | 0件 | 0件 | 0/0 | 0/0 | n/a/n/a | 11.6 | 29 | 0/0/0 |
| 3000 | 0件 | 0件 | 0件 | 0/0 | 0/0 | n/a/n/a | 11.6 | 29 | 0/0/0 |
| 4242 | 0件 | 0件 | 0件 | 0/0 | 0/0 | n/a/n/a | 11.6 | 29 | 0/0/0 |

- 荷は space/Load の loadKg（背負い荷）に入り、歩みの重さ（loadDrag）・出る時の体力の費えと同じ既存の経路で重く歩く。1単位の重さ・必要量の重さは MATERIAL_UNIT_KG（約11.6kg）× DWELLING_MIN（2.5）。

### 往復の回数と Tick

| シード | 往復を始めてから材の帯に着くまで（Tick） | 往復を始めてから材を置くまで（Tick。中断の待ちを含む） | 往復中のTick：往路/復路 | 往復をしていない間の記憶を持つ人のTick（記憶を持つ人の延べ Tick の内訳は下） | 記憶を持つ人の延べTick |
| --- | --- | --- | --- | --- | --- |
| 1000 | 0件 | 0件 | 0/0 | 0 | 0 |
| 2000 | 0件 | 0件 | 0/0 | 0 | 0 |
| 3000 | 0件 | 0件 | 0/0 | 0 | 0 |
| 4242 | 0件 | 0件 | 0/0 | 0 | 0 |

### 中断・失敗の理由（そのTickに観測できる本人の状態で分ける。観測できない理由は推測で断定せず「不明」）

| シード | 往復の途中で、拠点づくりの行動に届かなかったTick（理由別） | 往復をしていない間に届かなかったTick（理由別） | 採れなかった（量0）：理由別 | 最低量不足（手間に対して採れた量が少なかった） | 持てなくて採らなかった | 往復が終えられず記憶が終わった（往路/復路・理由別） | 背負ったまま落ちた材（理由別・単位） | 死んだ時に拠点づくりの記憶を持っていた/材を背負っていた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0 |

- 理由の順（先に当てはまったもの）：老い（沈殿葬・霧散葬へ）→生理・採食（採食の往復中）→生理（空腹か体力の線以下）→潮・帰還（越境・帰還）→その他（反抗者・原型・閉じ込め）→不明。死・伴侶の喪失は記憶が終わった時の理由（往復中だった分を「終えられず」に数える）。「届かなかった」は往路が材の帯に着く前に記憶が終わった数（上の「往路」）と、終了時に往路の途中だった人。

### 禁止事項が0であることの確認（実走の計数）

| シード | 遠隔採取（手の届かない所での採取） | 上限を越えた携行 | 建築地にいない置き | 建築地にいない建築 | 無から生成：生態系の減った量 − 採れた量 | 全知の資源選択（目標の決定に生態系を読んだ回数） |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0（構造：目標の y は本人の今の y と data/biomes の帯域の定義だけから決める。コードは目標の決定で state.ecosystem を読まない。構造確認の 1b） |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0（構造：目標の y は本人の今の y と data/biomes の帯域の定義だけから決める。コードは目標の決定で state.ecosystem を読まない。構造確認の 1b） |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0（構造：目標の y は本人の今の y と data/biomes の帯域の定義だけから決める。コードは目標の決定で state.ecosystem を読まない。構造確認の 1b） |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0（構造：目標の y は本人の今の y と data/biomes の帯域の定義だけから決める。コードは目標の決定で state.ecosystem を読まない。構造確認の 1b） |

| シード | 採れた量（計） | 置いた量（計） | 背負ったまま落ちた量（計） | 終了時に背負っている量 | 採れた − 置いた − 落ちた − 背負っている | 建築で使った（完成×2.5） | 建築地に残った材（終了時） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 物は消えも増えもしない：採れた量は、置いた量・背負ったまま落ちた量・終了時に背負っている量のどれかに入る（差が0）。差が0でない時は、亡くなる経路のうち Inheritance.inheritOnDeath を通らない除去がある（その場合は差の分が除去で失われた）。組が解けた・二人が死んだ後に建築地に残った材は、新しい保管制度を作らず、上の「建築地に残った材」「運び手を失い落ちた材」として測定に残している（その建築地の建築にだけ使い、別の場所の建築へ流用しない）。

### 結果（伴侶の組・拠点・懐胎・出生・人間数）

| シード | 伴侶成立（延べTick） | 意識直後：そばにいる延べTick | 拠点不足で懐胎が延びた（延べ） | 拠点が整った（延べ） | 懐胎（延べTick） | 混血出生 | 完成した拠点（建てた/伴侶の拠点へ移った/既存の住まいから移した/しくじった） | 人間数 | 人間の最多 | 山の民 | 海の民 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0/0/0 | 0 | 0 | 34 | 71 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0/0/0 | 0 | 0 | 34 | 70 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0/0/0 | 0 | 0 | 33 | 74 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0/0/0 | 0 | 0 | 35 | 74 |

- 基準（2fe8da1）：シード1000×3000 Tick で、双方が子を持てる年齢でそばにいた 1,417 Tick のすべてが拠点不足で延び、懐胎0・人間0人・建築場所に在場した44件のすべてで材が手の届く帯域になかった。上の数との差はこの変更（と、その後の世界の歩みの違い）から来る。差の良し悪しはここでは評価しない。

### 構造確認（強制した状態。実走の事例ではない）

```
1. 帯域3（y=0.40）の建築地から：材の帯に手が届く前に採った試み＝0（0なら成立）・最初に採ったのは本人の y=0.472（本人の帯域3。採る時に手の届く帯域に材の帯が含まれていた＝true）・採る前の往路 17 Tick の目標 x は本人の今の x のまま＝true＝成立／始めた往復 3・要した Tick 104・生態系の材の減少 2.587（採れた量 2.587 と一致＝成立）
2. 持ちきれない量：必要 2.5 単位（29.0kg）に対し山の民の持てる上限 20.6kg → 往復 3 回に分かれ（2以上なら成立）、最大の携行は上限の 100.0%（100%を越えない）＝成立／持ちきれず分けた件数 2・置かれた材 2.587 単位のうち建築で使った 2.5 ・完成 した＝成立
   上限を越えた携行 0・手の届かない所での採取 0・建築地にいない置き 0・建築地にいない建築 0（すべて0なら成立）
1b. 往路の目標 y：材の量があるとき 0.5000／材のパッチをすべて0にしたとき 0.5000（同じなら残量を見ていない）＝成立
6. 枯渇：採取の試み +2・採れた件数 +0・背負った材 0・置かれた材 0・本人の larder.materials の増減 0（採れず、どこにも材が生まれなければ成立）＝成立
7. 持てない（空き -0.76kg）：持てなくて採らなかった +1・生態系の材の減少 0.0000（空きが0なら「持てない」を数え、生態系は減らさない）＝成立
3. 生理の線以下（食料値10）：行き先 y=0.880（海の食料帯）・採食の往復に入った（forage あり）＝成立／荷は持ったまま（1）＝成立／その Tick に往復は進まない（advanced 126・今 130）＝成立／食べ終えて戻れば往復は続く（往復の記憶 あり・advanced 130）
4. 材が揃っていても建築地から300m離れていれば建たない（目標は建築地 (0.500, 0.520)・300m の時に建った いいえ）＝成立／30m（在場）なら建つ（建った はい・伴侶も同じ住まいへ はい・使った材 2.5・在場 true）＝成立
5. 第一候補（体力の高い海の民）が動ける時：第一候補が往復を始める（始めた）・山の民は待つ＝成立／第一候補が動けない（食料値10）時：山の民が担う＝成立／荷を背負った運び手が動けなくても、その往復は交代させない（山の民は始めない・荷 1）＝成立
```

- 構造確認 scripts/emergence/baseBuildStructureCheck.ts は、シード1000 の Tick5 の山の民・海の民1人ずつを借り、位置・体力・食料値・組の記憶を強制して、AgentBehavior の実際の経路（decideAgentTarget）を通す。歩みは1 Tick に最大 0.004 の手動の歩みで、実走の移動（相互作用・斥力・霧・荷の重さ）そのものではない。実走の事例ではない。実走で通った経路は上の表の件数（0 の欄は実走で通っていない＝未検証）。

### 既存の Dwelling の形で表せない点・コード上の事実（値は黙って変えていない）

- 完成した拠点の Dwelling.species は建てた本人の種族（山の民 highlander または海の民 abyssal。buildDwellingAt と同じ newDwelling）。材は黒木材（materials）だが、species は人間の住まいにしていない。コード上の事実：space/Fatigue の疲労・崩れ方（DWELLING[d.species]。限界・傷み方の材）は species ごとの Matter（Exposure の DWELLING_MATTER：海の民は塩晶珊瑚・貝、山の民は霧吸い苔・石）で決まり、実際に建てた材（黒木材）では決まらない。つまり黒木材で建てた山の民・海の民の住まいは、疲労の上では種族の材の住まいとして傷む（既存の Dwelling の形に「建てた材」の欄がないため）。値は黙って変えていない。守り（Exposure.shelterOf）は species を見ず DWELLING_GUARD × integrity。住まいの species・守り・疲労を、材の変更を理由に新しい世界設定として広げていない（選択肢：Dwelling に建てた材の欄を足して疲労の材を引く、は世界設定の広がりなのでユーザー判断）。
- Exposure.processClothingCare の「伴侶の住まいに共に住む」は partner.dwelling.species === a.species の時だけで、異種の組には効かない（今回の経路は、完成時に moveIn で二人とも同じ Dwelling を持つ）。今回変えていない。
- 海の民・山の民の buildDwelling（normal 経路）は、種族固定の材（霧吸い苔・塩晶珊瑚）のまま。今回変えていない。Family の人間同士の拠点（buildDwellingAt の family 経路）は従来のまま（材は人間 materials）。
- 材の運搬は space/Load の loadKg に basePlan.carry を足した（荷の重さ・歩みの重さ loadDrag の経路）。他の荷（潮珀・食料・隊商）の重さの計算は変えていない。HaulKind に base を足した（既存の kind の件数は動かない）。
- 荷を持ったまま採食の往復・生理の線以下・潮・帰還に入った時は、荷を持ち続ける（plan.carry は本人の記憶のまま。消えも置かれもしない）。伴侶を失った・亡くなった時は、背負っていた材をその場に落ちた分として建築地の記録（BaseSite.stray）に残す（潮珀の荷の扱い＝亡くなると手元の物に数える、に合わせて、物は消えも増えもしない）。

### 未接続・今回入れていないこと

- 拠点要件自体の変更（C）、故郷材（霧吸い苔・塩晶珊瑚）の運搬の必須化（B）、意識の主の決め方、原型が海の民を覚えるか、不在の吐き手を主にするかは入れていない。
- moveIn（住まい・home座標の書き換え。完成時に既存の moveIn を二人に呼ぶだけ）、懐胎時の近接距離 dist < 0.085 の換算、子の出生位置、取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、生態系パッチのx位置（帯域の中の個々のパッチの x は未接続のまま。同じ帯域に入っていれば帯域の中のどこにいても採れる）、上限で切れた分の行き先、固定された職場（漁師 workY=0.64 等）、第2段階・第3段階の経路は広げていない。
- 仕事・務め・故郷・反抗者の行き先は書き換えていない（伴侶のいる山の民・海の民は physiologyPulls が常に true で、仕事・務めの経路へは入らない。反抗者の山の民は既存の反抗者の行き先が先のまま＝往復が進まないTick。反抗者の海の民は伴侶があれば既存どおり partneredAbyssal へ入るので往復に参加する）。
- 材の場所への行き方は本人の今の y と帯域の定義だけ。聞き伝え・地図・在庫の知識・新しい探索は置いていない。材が枯渇していれば採れず、その往復は空手で終わる（無から補わない）。
- 建築地へ着いたかの判定は AT_VENUE_M（60m）。目的地へ押す力が止まる距離（TARGET_PUSH_STOP=0.015＝約92m）が着いたとみなす距離より広いため、止まる距離の内で在場の外にいる時だけ、建築地の少し先を目指して押す力を保つ（aimAt。新しい値は置いていない）。

## 家族の因果：出生位置・出生時の食料・出産後の関係と周期（今回の追加修正）

- 測定のみ：FamilyMeter（state.familyMeter。判断・移動・出生へ戻していない）。「異種の出産」＝混血（mother＝女の側）、「人間同士」＝pure。距離は世界座標（1.0＝約6.1km）と m（×6100）の両方で示す。

### 出生の位置（出産した Tick の母の実際の位置）

| シード | 出生（混血/人間同士） | 母の種族（山の民/海の民/人間） | 母と子の距離：最大（0であるべき定義） | 子が母と同じ位置でなかった件数 | 父と母の距離の分布（m） | 母の y の分布 | 母が拠点を持っていた | 母と拠点の距離の分布（m） | 拠点で生まれた（母と拠点の距離≦AT_BASE） | 拠点の外で生まれた | 拠点なしで生まれた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0 | — | 0 | 0件 | 0件 | 0 | 0件 | 0 | 0 | 0 |
| 2000 | 0/0 | 0 | — | 0 | 0件 | 0件 | 0 | 0件 | 0 | 0 | 0 |
| 3000 | 0/0 | 0 | — | 0 | 0件 | 0件 | 0 | 0件 | 0 | 0 | 0 |
| 4242 | 0/0 | 0 | — | 0 | 0件 | 0件 | 0 | 0件 | 0 | 0 | 0 |

- 「拠点で生まれた」の定義：出産 Tick の母の実際の位置と、その組の拠点（Family.baseOf）の距離が既存の AT_BASE（0.02＝約122m）以内。新しい半径は置いていない。子の住まいの記録（home＝拠点。moveIn）は物理座標とは別に残る。
- 出産時に母が拠点の外にいても、その Tick に母も子も動かしていない。出産後の動きは既存の帰る・採食・家族・仕事の挙動のまま（下の「出産後」）。

### 出生の拠点との位置：出生ごとの内訳（母と拠点の距離 m・父と母の距離 m）

| シード | 出生Tick | 種別 | 母 | 母と拠点の距離（m） | 拠点で生まれたか | 父と母の距離（m） | 母の y |
| --- | --- | --- | --- | --- | --- | --- | --- |

### 出生時の食料（出生処理の前後）

| シード | 出生の件数 | 出生処理の前後で両親の蓄えが増えた件数（混血は0であるべき定義） | 両親の蓄えの変化の分布（出生後−出生前。人間同士は難産・子への分与で動く） | 新生児の最初の満腹値の分布：混血 | 新生児の最初の満腹値の分布：人間同士 | 母の満腹値の変化（出生後−出生前）の分布 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 混血 0／人間同士 0 | 混血 0件／人間同士 0件 | 0件 | 0件 | 0件 |
| 2000 | 0 | 混血 0／人間同士 0 | 混血 0件／人間同士 0件 | 0件 | 0件 | 0件 |
| 3000 | 0 | 混血 0／人間同士 0 | 混血 0件／人間同士 0件 | 0件 | 0件 | 0件 |
| 4242 | 0 | 混血 0／人間同士 0 | 混血 0件／人間同士 0件 | 0件 | 0件 | 0件 |

- コードの事実：新生児の初期満腹値は WorldAgent の既定（satiety=70）。人間同士の出産は母の満腹値から NEWBORN_SATIETY（40）を上限に分け与え（難産は半分）、子の満腹値をその量にする（母の満腹値も同量減る）。混血の出産は子の満腹値を上書きしない（既定の70のまま。母の満腹値も動かない）。出生で larder に足す処理は削除した（以前は混血の出産で母の larder に greens 2.2 を足していた）。

### 子が実際に食べた経路（出生から300Tickまで追跡。満腹値が増えたTickと蓄えの変化の同じTickの共起。因果の断定はしない）

| シード | 追跡した子のTick（延べ） | 満腹値が増えたTick | 自分の蓄えが減った（自分で食べた） | 同じTickに親の蓄えが減った（親が食べさせた／買った可能性） | 蓄えの減りが見えない（海・山の民の自然の糧・難産以外の経路・不明） |
| --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 |

- 経路の件数が0・追跡Tickが0のものは「未検証」（この実行では通らなかった）。親が買う・子が食べる経路そのものは既存のまま（Trade／Family の存在条件は変えていない）。

### 出産後の伴侶関係と周期（出産した組ごとの追跡）

| シード | 出産した組 | 種別（混血/人間同士） | 組の出産数（分布） | 出産後に関係が続いたTick（延べ） | うち cycleState=stranded を含んだTick | 終わりの理由 | 同じ組の次の懐胎（件） | 出産から次の懐胎までのTick | 冷却で新しい懐胎が延びたTick（延べ） | 実行終了時も続いていた組 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0/0 | 0件 | 0 | 0 | 0 | 0 | 0件 | 0 | 0 |
| 2000 | 0 | 0/0 | 0件 | 0 | 0 | 0 | 0 | 0件 | 0 | 0 |
| 3000 | 0 | 0/0 | 0件 | 0 | 0 | 0 | 0 | 0件 | 0 | 0 |
| 4242 | 0 | 0/0 | 0件 | 0 | 0 | 0 | 0 | 0件 | 0 | 0 |

| シード | 出生した Tick の組の状態：伴侶のまま/伴侶でなくなった | 母の cycleState（出産前→出産後）の件数 | 父の cycleState（出産前→出産後）の件数 | cycleState が出産で変わった件数 |
| --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0 | 0 | 0 |
| 2000 | 0/0 | 0 | 0 | 0 |
| 3000 | 0/0 | 0 | 0 | 0 |
| 4242 | 0/0 | 0 | 0 | 0 |

- 出産の台本としての伴侶関係の解消・cycleState=stranded・を削除した。残る終わりは既存の死・乖離・帰還の失敗などの結果（上の「終わりの理由」に出たものだけ）。冷却（cooldown）の値（異種70・人間 HUMAN_BIRTH_COOLDOWN）は変えていない。

### 冷却（cooldown）の意味の接続：母の出産後の冷却が終わるまで、新しい懐胎は始まらない

| シード | 冷却で新しい懐胎が始まらなかった延べTick | うち組の出産に紐づく追跡あり/なし |
| --- | --- | --- |
| 1000 | 0 | 0/0 |
| 2000 | 0 | 0/0 |
| 3000 | 0 | 0/0 |
| 4242 | 0 | 0/0 |

- 母のみを条件にした理由（コードの事実）：cooldown の既存の消費者（AgentInteraction の新しい絆の形成・AttentionMeter・AgentBehavior の意識時の「結ばれうる」判定）は、伴侶のいない個体どうしの新しい絆の成立にだけ両者の cooldown=0 を要求している。懐胎は胎を担う母の身体の過程であり、既に伴侶の組では父の cooldown を見る既存の読み手がない。始まっている懐胎（gestationTimer>0）は止めない。新しい出産間隔・子の数の上限・家族の人数の上限は置いていない。

### 懐胎が成立した距離（実際に成立した懐胎の、成立時の母と父の距離）

| シード | 懐胎（混血/人間同士） | 成立時の母と父の距離（m）の分布 | 成立時の母と拠点の距離（m）の分布 |
| --- | --- | --- | --- |
| 1000 | 0/0 | 0件 | 0件 |
| 2000 | 0/0 | 0件 | 0件 |
| 3000 | 0/0 | 0件 | 0件 |
| 4242 | 0/0 | 0件 | 0件 |

- 懐胎の近接条件（dist < 0.085）は変えていない。分布は実行の観測のみ。

### 漏斗：拠点 → 懐胎 → 母の位置での出生 → 関係の継続と自然な終わり → 次の子

| シード | 伴侶成立（異種・延べTick） | 拠点不足で懐胎が延びた（異種/人間・延べTick） | 拠点が整った（異種/人間） | 懐胎 | 出生（混血/人間同士） | 拠点で生まれた/拠点の外で生まれた | 出産後に続いた組/終わった組 | 同じ組の次の懐胎 | 人間数（終了時） | 人間の最多：この時代（state.maxHumanPop） | 人間の最多：実行全体（測定側） | 山の民/海の民（終了時） | 時代の終わり（cycleEndings） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0/0 | 0/0 | 0 | 0/0 | 0/0 | 0/0 | 0 | 0 | 0 | 0（Tick -1） | 34/71 | 0 |
| 2000 | 0 | 0/0 | 0/0 | 0 | 0/0 | 0/0 | 0/0 | 0 | 0 | 0 | 0（Tick -1） | 34/70 | 0 |
| 3000 | 0 | 0/0 | 0/0 | 0 | 0/0 | 0/0 | 0/0 | 0 | 0 | 0 | 0（Tick -1） | 33/74 | 0 |
| 4242 | 0 | 0/0 | 0/0 | 0 | 0/0 | 0/0 | 0/0 | 0 | 0 | 0 | 0（Tick -1） | 35/74 | 0 |

- 人間の最多は2つ示す：state.maxHumanPop は時代の開始で1に戻る（EraObserver・FateAndMortalityProcessor・phaseDefinitionsPhase4To6・LegendChronicle が読むので意味は変えていない）。実行全体の最多は測定側（familyMeter.humanPeak）が毎 Tick 数えた値。

| シード | 人間の死因（実行全体） |
| --- | --- |
| 1000 | 0 |
| 2000 | 0 |
| 3000 | 0 |
| 4242 | 0 |

### 家族処理（Family.processFamilies）が座標を動かしたか

| シード | 家族処理の呼び出し（Tick） | 処理の前後で座標が変わった個体（延べ。0であるべき定義） | 子への直接座標ステップ（Tick・m） | 親への直接座標ステップ（Tick・m） |
| --- | --- | --- | --- | --- |
| 1000 | 8000 | 0 | 0・0（コードから削除。processFamilies に座標への代入なし） | 0・0（同上） |
| 2000 | 8000 | 0 | 0・0（コードから削除。processFamilies に座標への代入なし） | 0・0（同上） |
| 3000 | 8000 | 0 | 0・0（コードから削除。processFamilies に座標への代入なし） | 0・0（同上） |
| 4242 | 8000 | 0 | 0・0（コードから削除。processFamilies に座標への代入なし） | 0・0（同上） |

- 以前（bfe3699）は子の直接ステップが 370 Tick・延べ 8,334m、夜の親の直接ステップが 330 Tick・延べ 16,104m だった（同じシード・同じ Tick 数。世界の歩みが違うので数の比較は因果の分離ではない）。

### 夜の親の帰還（家族の拠点が通常の目標に選ばれる。種族別：山の民/海の民/人間）

| シード | 対象になった親の実人数 | 対象の親の延べTick（夜・独り立ち前の子と同じ拠点） | 子が複数いる親のTick | 閉じ込めで見送り | 既に拠点（AT_BASE 以内）にいたTick | care 不成立のTick | care 成立のTick | care は成立したが身体・往復が先だったTick | 家族の拠点が目標に選ばれたTick | 往路の始まり |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| 2000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| 3000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |
| 4242 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 |

| シード | care は成立したが先に譲った理由（件数：種族） |
| --- | --- |
| 1000 | 0 |
| 2000 | 0 |
| 3000 | 0 |
| 4242 | 0 |

| シード | 通常移動で実際に近づいた距離（m・正味） | 近づいたTick | 近づけなかった（同じか遠ざかった）Tick | 遠ざかった距離（m） | AT_BASE 以内へ着いた往路 | 着かずに終わった往路 | 往路の終わりの内訳 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| 2000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| 3000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| 4242 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0/0 | 0 |

- 往路＝家族の拠点が連続したTickで目標に選ばれた一続き。「着いた」は通常移動の後の実際の距離が AT_BASE 以内になったTick（目標に選ばれただけでは数えない）。「近づいた距離」は同じTickの判断時の距離と移動後の距離の差。

| シード | 1 Tick に目標が複数回上書きされた回数（0であるべき定義） | 複数の子で care が成立したTick（目標は1つ） | 拠点の異なる子がいる親のTick | 見えていない子の現在位置を目標に使った件数 |
| --- | --- | --- | --- | --- |
| 1000 | 0 | 0/0/0 | 0/0/0 | 0（目標は親本人の住まい＝拠点の座標。子の位置は読まない：コードの事実） |
| 2000 | 0 | 0/0/0 | 0/0/0 | 0（目標は親本人の住まい＝拠点の座標。子の位置は読まない：コードの事実） |
| 3000 | 0 | 0/0/0 | 0/0/0 | 0（目標は親本人の住まい＝拠点の座標。子の位置は読まない：コードの事実） |
| 4242 | 0 | 0/0/0 | 0/0/0 | 0（目標は親本人の住まい＝拠点の座標。子の位置は読まない：コードの事実） |

| シード | 往路 | 種族 | 始まりTick | 選ばれたTick数 | 最初の距離（m） | 終わりの距離（m） | 終わり |
| --- | --- | --- | --- | --- | --- | --- | --- |

- 実行終了時に開いたままの往路 0/0/0/0。

### 幼い子（独り立ち前・拠点あり）の職と既存の通常行動：年齢由来で働けない子（寿命の8%まで）／働ける力ありの子

| シード | 延べTick（働けない/働ける力あり） | 職を持ったTick（0であるべき定義） | 職由来の務め（建築）を持ったTick（0） | 仕事の一巡りを持ったTick（0） | 職由来の目標のTick（intent に「として働く」等。0） | 仕事を実際に進めたTick（workedTicks が増えた。0） | 務めを持つTick（全体） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0 |
| 2000 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0 |
| 3000 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0 |
| 4242 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0/0 | 0 |

| シード | 働けない子を職選択の対象から身体（年齢）で外したTick | 外した職由来状態（職/建築の務め/一巡り） | 独り立ち前の子が既存の経路で職に就いた件数 |
| --- | --- | --- | --- |
| 1000 | 0 | 0/0/0 | 0 |
| 2000 | 0 | 0/0/0 | 0 |
| 3000 | 0 | 0/0/0 | 0 |
| 4242 | 0 | 0/0/0 | 0 |

| シード | 職に就いた子 | 就いたTick | 就いた時の年齢の割合 | 就いた時の workCapacity | 職 |
| --- | --- | --- | --- | --- | --- |

- 就いた経路は既存の JobAssignment.reviewJobs の見直し（無職はすぐ就く。見える範囲・覚えている需要の合図と本人の W から）で、年齢の線・職選択の値は変えていない。誕生日で職を配る処理も全体需要・全知の職場選択も足していない。

| シード | 拠点からの距離の延べTick（AT_BASE 以内／〜CHILD_STRAY／〜1km／〜2km／2km超）：働けない子 | 同：働ける力ありの子 | 親が150m（既存の見える範囲）以内にいたTick（働けない/働ける力あり） |
| --- | --- | --- | --- |
| 1000 | 0/0/0/0/0 | 0/0/0/0/0 | 0(60m:0)/0(60m:0) |
| 2000 | 0/0/0/0/0 | 0/0/0/0/0 | 0(60m:0)/0(60m:0) |
| 3000 | 0/0/0/0/0 | 0/0/0/0/0 | 0(60m:0)/0(60m:0) |
| 4242 | 0/0/0/0/0 | 0/0/0/0/0 | 0(60m:0)/0(60m:0) |

| シード | 通常行動で選ばれた目標の種類：年齢由来で働けない子（本人の intent の文言。延べTick） |
| --- | --- |
| 1000 | 0 |
| 2000 | 0 |
| 3000 | 0 |
| 4242 | 0 |

| シード | 通常行動で選ばれた目標の種類：働ける力ありの子（本人の intent の文言。延べTick） |
| --- | --- |
| 1000 | 0 |
| 2000 | 0 |
| 3000 | 0 |
| 4242 | 0 |

### 年齢由来で働けない子の留まり（大人の通常周期の受け皿へ自力で向かわない）

| シード | 置き換えた大人の周期の目標（昼の集まり場/夕べの集まり場/夜の自宅） | うち置き換えた目標が150mより遠かった | 置き換えた目標までの距離（m・計） | 留まる目標のTick：拠点/拠点の外 | 拠点にいた/拠点の外にいたTick | 動いたTick | 実際に動いた距離（m・計） | 目標の種類ごとの実際の移動距離（m） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0 | 0/0 | 0 | 0 | 0 |
| 2000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0 | 0/0 | 0 | 0 | 0 |
| 3000 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0 | 0/0 | 0 | 0 | 0 |
| 4242 | 0/0/0 | 0/0/0 | 0/0/0 | 0/0 | 0/0 | 0 | 0 | 0 |

- 留まる目標＝そのTickの本人の実際の位置（座標を固定・代入しない。目標が位置と同じなので「押す力」は止まる）。実際の移動は次の節で力・経路ごとに分けた。

### 働けない子の座標の動き：力・経路ごと（留まる目標のTickは、目標が今の位置なので「押す力」は止まる）

| シード | 区分 | 延べTick | 実際に動いたTick | 実際に動いた距離（m・計・通常移動の中） | 力ごと：効いたTick／大きさ（m・計。逆向きの力は実際の移動より大きくなり得る） | 最も大きかった力（Tick） | 合成と実際の移動の差（未分離・m・計） | 歩みの向きが避ける・救助に置き換わったTick | Wの接近の相手（分類別）と平均距離（m） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 留まる目標 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 1000 | 留まる目標以外 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 2000 | 留まる目標 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 2000 | 留まる目標以外 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 3000 | 留まる目標 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 3000 | 留まる目標以外 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 4242 | 留まる目標 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |
| 4242 | 留まる目標以外 | 0 | 0 | 0 | 慣性 0／0、目標へ押す力 0／0、間合いの押し返し 0／0、Wの接近 0／0 | 0 | 0 | 0 | 0（平均 —） |

| シード | 通常移動の外で座標を直接動かした経路（働けない子） | 通常移動の外で座標が動いたTick／距離（m・計） | 時間帯別の延べTick（昼/夕べ/夜） | humanAutonomy 別の延べTick |
| --- | --- | --- | --- | --- |
| 1000 | 0 | 0／0 | 0/0/0 | 0 |
| 2000 | 0 | 0／0 | 0/0/0 | 0 |
| 3000 | 0 | 0／0 | 0/0/0 | 0 |
| 4242 | 0 | 0／0 | 0/0/0 | 0 |

- 力の分け方：AgentInteraction.applyAgentInteractionsAndMovement の速度の組み立て（慣性＝前の速度、目標へ押す力、間合いの押し返し＋伴侶保持（子に伴侶はいない）、W の接近）を、子のTickだけ呼び出しの前後の差で分けた。風・霧・流体は座標を押さず、歩みの速さ（mul）を変えるだけ。慣性のもとになった力は分けていない（推測で割り振らない）。通常移動の外の直接移動は、社会側の脅威反応・通訳からは外した（反応は点を置き、通常移動の力 `脅威への反応の力` として数える）ので、この欄に脅威反応の直接移動は出ない。

### 働けない子の身体・環境経路：置き換えた遠い行き先と実移動（経路ごと）

| シード | 経路 | 延べTick（置き換え件数） | 置き換えた行き先までの距離（m・計） | うち150mより遠かった | 実際に動いたTick／距離（m・計） | 拠点／拠点の外のTick |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 昼の集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 夕べの集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 夜の自宅 | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 体力35未満:集まり場・酒場へ食事に | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 体力35未満:自宅へ休息に | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 塩化25以上:診療所へ | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 塩化25以上:塩剥ぎ師のもと・自宅へ | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 濁り85以上:神殿へ | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 山寄り混血周期:山麓へ | 0 | — | 0 | 0／0 | 0/0 |
| 1000 | 海寄り混血周期:水辺へ | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 昼の集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 夕べの集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 夜の自宅 | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 体力35未満:集まり場・酒場へ食事に | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 体力35未満:自宅へ休息に | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 塩化25以上:診療所へ | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 塩化25以上:塩剥ぎ師のもと・自宅へ | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 濁り85以上:神殿へ | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 山寄り混血周期:山麓へ | 0 | — | 0 | 0／0 | 0/0 |
| 2000 | 海寄り混血周期:水辺へ | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 昼の集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 夕べの集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 夜の自宅 | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 体力35未満:集まり場・酒場へ食事に | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 体力35未満:自宅へ休息に | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 塩化25以上:診療所へ | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 塩化25以上:塩剥ぎ師のもと・自宅へ | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 濁り85以上:神殿へ | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 山寄り混血周期:山麓へ | 0 | — | 0 | 0／0 | 0/0 |
| 3000 | 海寄り混血周期:水辺へ | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 昼の集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 夕べの集まり場 | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 夜の自宅 | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 体力35未満:集まり場・酒場へ食事に | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 体力35未満:自宅へ休息に | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 塩化25以上:診療所へ | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 塩化25以上:塩剥ぎ師のもと・自宅へ | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 濁り85以上:神殿へ | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 山寄り混血周期:山麓へ | 0 | — | 0 | 0／0 | 0/0 |
| 4242 | 海寄り混血周期:水辺へ | 0 | — | 0 | 0／0 | 0/0 |

| シード | 近くの人から治療を受けた件数（働けない子・既存の在場処理 Medicine。傷/塩化/霧化） | 働けない子の目標の延べ（intent 別） |
| --- | --- | --- |
| 1000 | 0 | 0 |
| 2000 | 0 | 0 |
| 3000 | 0 | 0 |
| 4242 | 0 | 0 |

- 実走で延べ 0 の経路は、その経路の置き換えが実走では起きていない（未検証。構造確認 childBodyStayStructureCheck だけで確認）。身体の状態（体力・塩化・濁り）の変化・その場に着いた時だけ起きる処理（食事・休息の回復・神殿・診療）・近くの人からの治療は残している。

### 夕べ・夜の効果（本人が実際にその場所にいる時だけ受ける。夜は自宅から HOME_REST_NEAR=0.05、夕べは席から AT_VENUE_M 60m）

| シード | 効果 | 対象 | 受けた／受けなかった | 場所までの距離（60m以内/〜150m/〜1km/1km超） | 受けた時の体力（35未満/35以上） |
| --- | --- | --- | --- | --- | --- |
| 1000 | 夜の体力回復 | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夜の体力回復 | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夜の体力回復 | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夜の体力回復 | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夜の体力回復 | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夕べの濁り・W | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夕べの濁り・W | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夕べの濁り・W | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夕べの濁り・W | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 1000 | 夕べの濁り・W | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夜の体力回復 | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夜の体力回復 | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夜の体力回復 | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夜の体力回復 | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夜の体力回復 | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夕べの濁り・W | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夕べの濁り・W | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夕べの濁り・W | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夕べの濁り・W | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 2000 | 夕べの濁り・W | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夜の体力回復 | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夜の体力回復 | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夜の体力回復 | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夜の体力回復 | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夜の体力回復 | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夕べの濁り・W | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夕べの濁り・W | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夕べの濁り・W | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夕べの濁り・W | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 3000 | 夕べの濁り・W | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夜の体力回復 | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夜の体力回復 | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夜の体力回復 | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夜の体力回復 | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夜の体力回復 | 海の民 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夕べの濁り・W | 人間・独り立ちした大人 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夕べの濁り・W | 人間・働ける力ありの独り立ち前の子 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夕べの濁り・W | 人間・働けない子 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夕べの濁り・W | 山の民 | 0（実走では通っていない＝未検証） | — | — |
| 4242 | 夕べの濁り・W | 海の民 | 0（実走では通っていない＝未検証） | — | — |

| シード | 対象 | 行動（behaveHuman）に入ったTick：時間帯別（昼/夕べ/夜）× humanAutonomy 0.72未満/以上 | 夕べ・夜の分岐の手前まで進んだTick：同 |
| --- | --- | --- | --- |
| 1000 | 人間・独り立ちした大人 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 1000 | 人間・働ける力ありの独り立ち前の子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 1000 | 人間・働けない子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 1000 | 山の民 | 昼 3200/0、夕べ 0/0、夜 0/0 | 昼 3200/0、夕べ 0/0、夜 0/0 |
| 1000 | 海の民 | 昼 6955/0、夕べ 0/0、夜 0/0 | 昼 6955/0、夕べ 0/0、夜 0/0 |
| 2000 | 人間・独り立ちした大人 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 2000 | 人間・働ける力ありの独り立ち前の子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 2000 | 人間・働けない子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 2000 | 山の民 | 昼 3558/0、夕べ 0/0、夜 0/0 | 昼 3558/0、夕べ 0/0、夜 0/0 |
| 2000 | 海の民 | 昼 5823/0、夕べ 0/0、夜 0/0 | 昼 5823/0、夕べ 0/0、夜 0/0 |
| 3000 | 人間・独り立ちした大人 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 3000 | 人間・働ける力ありの独り立ち前の子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 3000 | 人間・働けない子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 3000 | 山の民 | 昼 2997/0、夕べ 0/0、夜 0/0 | 昼 2997/0、夕べ 0/0、夜 0/0 |
| 3000 | 海の民 | 昼 6401/0、夕べ 0/0、夜 0/0 | 昼 6401/0、夕べ 0/0、夜 0/0 |
| 4242 | 人間・独り立ちした大人 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 4242 | 人間・働ける力ありの独り立ち前の子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 4242 | 人間・働けない子 | 昼 0/0、夕べ 0/0、夜 0/0 | 昼 0/0、夕べ 0/0、夜 0/0 |
| 4242 | 山の民 | 昼 3570/0、夕べ 0/0、夜 0/0 | 昼 3570/0、夕べ 0/0、夜 0/0 |
| 4242 | 海の民 | 昼 5644/0、夕べ 0/0、夜 0/0 | 昼 5644/0、夕べ 0/0、夜 0/0 |

- 夕べ・夜の分岐は humanAutonomy が 0.72 以上の人だけが通る（それ未満は混血の環境周期か昼の既定の分岐）。上の表で 0.72 以上が 0 の対象は、実走では夕べ・夜の効果の経路に入っていない（未検証。構造確認 childBodyStayStructureCheck だけ）。「受けなかった」は、目標へ向かっていても実際にはその場所にいなかったTick。

### 脅威への反応（通常移動の中の反応の力）：対象別

| シード | 対象 | 点の根拠 | 向き | 効いたTick | 実際の変位 平均／最大（m） | 旧歩幅を越えたTick（参考） |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 見えている脅威 | 離れる | 721 | 63.5／161.3 | 569 |
| 1000 | 山の民 | 記録の場所 | 離れる | 1240 | 71.9／200.8 | 966 |
| 1000 | 山の民 | 記録の場所 | 向かう | 21 | 18.6／53.0 | 2 |
| 1000 | 山の民 | 通訳（見えている） | 向かう | 11 | 92.1／133.5 | 10 |
| 1000 | 山の民 | 通訳（最後に見た場所） | 向かう | 9 | 59.5／94.6 | 8 |
| 1000 | 海の民 | 見えている脅威 | 離れる | 52143 | 66.6／260.2 | 40036 |
| 1000 | 海の民 | 見えている脅威 | 向かう | 18054 | 67.0／234.0 | 9163 |
| 1000 | 海の民 | 記録の場所 | 離れる | 10480 | 48.7／218.5 | 6602 |
| 1000 | 海の民 | 記録の場所 | 向かう | 35542 | 54.5／234.4 | 13518 |
| 2000 | 山の民 | 見えている脅威 | 離れる | 951 | 63.3／172.2 | 771 |
| 2000 | 山の民 | 記録の場所 | 離れる | 1692 | 72.6／195.9 | 1322 |
| 2000 | 山の民 | 記録の場所 | 向かう | 25 | 38.5／112.4 | 10 |
| 2000 | 山の民 | 通訳（見えている） | 向かう | 36 | 90.5／212.0 | 34 |
| 2000 | 山の民 | 通訳（最後に見た場所） | 向かう | 98 | 60.0／149.8 | 83 |
| 2000 | 海の民 | 見えている脅威 | 離れる | 74012 | 63.2／271.0 | 54889 |
| 2000 | 海の民 | 見えている脅威 | 向かう | 19945 | 64.6／233.0 | 9396 |
| 2000 | 海の民 | 記録の場所 | 離れる | 13993 | 45.1／237.9 | 8066 |
| 2000 | 海の民 | 記録の場所 | 向かう | 40606 | 54.2／224.4 | 15006 |
| 3000 | 山の民 | 見えている脅威 | 離れる | 810 | 59.4／167.7 | 645 |
| 3000 | 山の民 | 記録の場所 | 離れる | 1549 | 72.1／197.0 | 1217 |
| 3000 | 山の民 | 記録の場所 | 向かう | 63 | 47.7／107.2 | 43 |
| 3000 | 山の民 | 通訳（見えている） | 向かう | 3 | 43.2／49.4 | 3 |
| 3000 | 山の民 | 通訳（最後に見た場所） | 向かう | 40 | 38.6／69.7 | 31 |
| 3000 | 海の民 | 見えている脅威 | 離れる | 49661 | 70.4／259.8 | 39413 |
| 3000 | 海の民 | 見えている脅威 | 向かう | 18954 | 67.3／247.7 | 9528 |
| 3000 | 海の民 | 記録の場所 | 離れる | 9414 | 53.8／249.0 | 6565 |
| 3000 | 海の民 | 記録の場所 | 向かう | 36944 | 56.2／248.4 | 14618 |
| 4242 | 山の民 | 見えている脅威 | 離れる | 614 | 62.6／169.8 | 485 |
| 4242 | 山の民 | 記録の場所 | 離れる | 1229 | 69.9／198.4 | 931 |
| 4242 | 山の民 | 記録の場所 | 向かう | 27 | 43.7／89.4 | 15 |
| 4242 | 海の民 | 見えている脅威 | 離れる | 45429 | 69.0／282.8 | 34729 |
| 4242 | 海の民 | 見えている脅威 | 向かう | 15515 | 68.0／260.5 | 7796 |
| 4242 | 海の民 | 記録の場所 | 離れる | 10555 | 47.5／226.3 | 6404 |
| 4242 | 海の民 | 記録の場所 | 向かう | 33321 | 56.4／255.5 | 13160 |

- 座標を直接動かす一歩は社会側の脅威反応から外した。反応の力の詳しい内訳（点との距離・物理境界・閉じ込め・置かれた点の数）と定義は「社会側の残り」の節。

### 子だった頃の関係記憶（本人の既存の記憶 contacts／bondWith だけを読む。親子・きょうだい／それ以外）

| シード | 追跡した子 | 働けなかった間に記憶へ入った相手（延べ・分類別） | 働けるようになった時に残っていた | 独り立ちした時に残っていた | 働けるようになった後に、その相手の記憶が更新された（再接触・分類別） | 独り立ちした後に更新された（再接触・分類別） | 働けるようになった後に新しく記憶へ入った相手（分類別） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 子 | 生まれたTick | 働けるようになったTick | 独り立ちしたTick | 働けなかった間の記憶の相手 | 働けるようになった後の再接触 | 独り立ち後の再接触 | 終わり |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |

- 観測できるのは、本人の記憶に残る範囲だけ：contacts＝会話・記録で受けた送り手の記憶（8人の器。押し出されれば消える）、bondWith＝実際に接触して蓄積した相手（最大4件。海・山の民の絆が中心）。同じ場所に居合わせただけで会話も蓄積も起きなかった相手は、人間の記憶には残らないため観測できない（居合わせた Tick の全個体対の表は持たない）。再接触＝子の頃に記憶へ入った相手の記憶が、働けるようになった後・独り立ち後に更新されたこと（更新のTick＝contacts の refreshed／bondWith の seen）。相手が既にいなければ親族の分類は「不明」になる。旧友などの型・ラベル・関係補正・再会台本は置いていない。関係値・信頼の値は変えていない。

| シード | 拠点の外で生まれた子 | 出生時の拠点との距離（m） | 拠点（AT_BASE 以内）に着いたTick | 終わり |
| --- | --- | --- | --- | --- |

- 子は直接ステップで寄せられない。年齢由来で働けない子は、拠点外で生まれても大人の周期の受け皿（集まり場・遠い自宅）へ向かわず、今いる場所が目標になる（上の「留まり」の表）。拠点に着いた Tick は、その後の既存の通常移動（慣性・間合い・W の接近・風）や、働ける力が出てからの既存の目標の結果で、どれによるかはこの測定では分けていない（断定しない）。

### 未接続のまま残したもの・コードの事実（今回の家族の移動）

- 子の留まり：年齢由来で働けない独り立ち前の子は、昼の集まり場・夕べの集まり場・夜の遠い自宅に加えて、身体・環境が先に決める遠い行き先（体力35未満の食事・自宅休息、塩化25以上の診療所・塩剥ぎ師・自宅、濁り85以上の神殿、山寄り・海寄りの混血周期）でも、目標を本人の今の位置にする（ChildWork.stayIfTooYoung、HumanBehavior の各 return）。身体の状態の変化（体力・塩化・濁り）、その場に着いた時だけ起きる処理（食事・自宅の近くでの休息・神殿・診療）、近くの人からの治療（Medicine。治療者が AT_VENUE_M 60m の内にいる時）は残している。
- 夕べ・夜の効果：夜の体力回復（+0.35）は本人が自宅から HOME_REST_NEAR=0.05（既存の自宅休息と同じ近さ）の内にいる時だけ、夕べの濁りの低下・W[1] の動きは集まり場の席から AT_VENUE_M 60m の内にいる時だけ、人間の大人・子とも受ける（PlaceEffect.effectHere）。目標が自宅・席でも着くまでは受けない。効果の量・時間帯・humanAutonomy 0.72 は変えていない。夕べ・夜に場所無関係で効く効果は HumanBehavior のこの2か所だけ（rhythmProgress を読む他の箇所は環境の寒さ・日照で、本人の実際の場所の値を使う）。
- 座標の動き（コード上の力）：通常移動の中は、慣性（前の速度×0.84）・目標へ押す力（目標が今の位置なら止まる。避ける・救助の向きは歩みの向き自体が置き換わる）・間合いの押し返し（minSpace の内の相手。見えるかどうかに関わらず近さで効く）・W の接近（影響圏かつ見える範囲 deedSee 150m の内の相手のうち引力の最も強い一人。見えない相手へは効かない）。風・霧・流体は座標を押さず歩みの速さだけを変える。脅威から逃げる・向かう・通訳のそばへ寄る反応は、通常移動の中の力（反応の力。見えている脅威、記憶に残る場所、見えている通訳か最後に見た場所）。通常移動の外は閉じ込め（CaveIns。位置を固定）などの社会側の脅威反応の外の処理。
- 配線の不具合として直したもの：脅威から逃げる y を人間は帯 0.3〜0.7 に切る処理（帯の外にいる人の座標を帯の中へ飛ばし、帯の中の人は帯端を越えて逃げられなかった）を外した。今回、逃げる動きは通常移動へ通し、切れるのは通常移動の世界の物理境界 0.04〜0.96 だけ。
- 直していないもの：W の接近（見える範囲の内の相手へ。親・それ以外の内訳を出した）と間合いの押し返しは、本人の知覚と実際の近さに結びついているため配線は変えていない。慣性はこれらの力の持ち越しで、もとの力は分けていない。
- 今回も広げていないもの（未接続）：抱っこ・同行・護送・託児・遊び・学校、居合わせそのものの関係記憶、新生児の初期満腹70・母の身体からの分け方、懐胎近接距離0.085、黒木材の住まいの建てた材の記録、moveIn 全体、台帳の継承、familyNeed／childHungry、gestationRate、buyFood／receiveCharity の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜の産業集計、霧のパッチ量、生態系のパッチ x 位置、あふれの行き先、固定の仕事場（漁師 workY=0.64）、バイオーム、第2・第3段階の経路。
## 脅威の知覚：社会の者が実際に見た脅威と、記憶に残る場所からだけ行動する（今回の追加修正）

- 測定のみ：state.familyMeter.counts の「知覚:」欄（ThreatPerceptionMeter。判断・移動へ戻していない）。1 Tick に反応した人を1件と数える（延べ）。「実際の現在位置との比較」は数えるためだけに脅威の実際の位置を読み、判断には使っていない。種族・対象は ThreatShiftMeter.threatGroup と同じ分け方。

### 反応の根拠：見えている脅威／記憶に残る場所／使える場所がなく反応しなかった（種族・対象別、行動別）

| シード | 対象 | 行動 | 見えている脅威への反応（Tick） | うち同時に記憶の場所もあった | 記憶・噂・記録の場所による反応（Tick） | 使える場所がなく反応しなかった（これまでの全知の判定なら反応していた Tick） | うち記録なし・使えない | うち記録はあるが行動条件の外 | うち獣を避けると決めていたが場所の記録なし | 見えていない脅威の現在位置を使った | 反応先が記録の座標と一致しなかった |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 逃走 | 887 | 567 | 1258 | 14772 | 13029 | 1743 | 130 | 0 | 0 |
| 1000 | 山の民 | 防衛 | 4 | 3 | 21 | 45 | 45 | 0 | 0 | 0 | 0 |
| 1000 | 海の民 | 逃走 | 54287 | 51571 | 10501 | 8055 | 1257 | 6798 | 0 | 0 | 0 |
| 1000 | 海の民 | 防衛 | 9 | 8 | 11 | 84 | 84 | 0 | 0 | 0 | 0 |
| 1000 | 海の民 | 狩り | 24878 | 23478 | 35577 | 104296 | 103197 | 1099 | 0 | 0 | 0 |
| 2000 | 山の民 | 逃走 | 1208 | 819 | 1744 | 19654 | 17260 | 2394 | 88 | 0 | 0 |
| 2000 | 山の民 | 防衛 | 16 | 14 | 26 | 222 | 222 | 0 | 0 | 0 | 0 |
| 2000 | 海の民 | 逃走 | 76588 | 73068 | 14047 | 14280 | 1750 | 12530 | 0 | 0 | 0 |
| 2000 | 海の民 | 狩り | 30031 | 28389 | 40640 | 91857 | 90063 | 1794 | 0 | 0 | 0 |
| 3000 | 山の民 | 逃走 | 1004 | 639 | 1586 | 19036 | 16938 | 2098 | 74 | 0 | 0 |
| 3000 | 山の民 | 防衛 | 26 | 22 | 63 | 307 | 307 | 0 | 0 | 0 | 0 |
| 3000 | 海の民 | 逃走 | 51176 | 48399 | 9450 | 9602 | 1890 | 7712 | 0 | 0 | 0 |
| 3000 | 海の民 | 狩り | 26020 | 24501 | 36991 | 110212 | 108838 | 1374 | 0 | 0 | 0 |
| 4242 | 山の民 | 逃走 | 752 | 488 | 1238 | 17242 | 15787 | 1455 | 82 | 0 | 0 |
| 4242 | 山の民 | 防衛 | 35 | 31 | 27 | 167 | 167 | 0 | 0 | 0 | 0 |
| 4242 | 海の民 | 逃走 | 47067 | 44288 | 10619 | 9233 | 1470 | 7763 | 0 | 0 | 0 |
| 4242 | 海の民 | 狩り | 20996 | 19638 | 33355 | 123611 | 122560 | 1051 | 0 | 0 | 0 |

- 「見えていない脅威の現在位置を使った」は、構造上 0（反応先は、見えている脅威の座標か、記憶に残る場所の座標のどちらかだけ。コード上、見えていない脅威の座標を反応先へ渡す経路はない）。実走で確かめた値は、右端の「反応先が記録の座標と一致しなかった」（記録の座標以外へ向かった反応の検知）。
- 表に出ない対象・行動は、その実行で0件（未検証）。狩りの「見えている」は、海の民の狩りが見える距離 80m の内で起きたもの。

### 見えている脅威への反応時の、脅威までの実際の距離

| シード | 対象 | 行動 | 件 | 平均（m） | 最大（m） | 20m以下/40m以下/60m以下/80m以下 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 逃走 | 887 | 41.3 | 125.4 | 273/195/155/143 |
| 1000 | 山の民 | 防衛 | 4 | 48.0 | 63.9 | 0/2/0/2 |
| 1000 | 海の民 | 逃走 | 54287 | 293.1 | 488.0 | 2773/886/1063/1179 |
| 1000 | 海の民 | 防衛 | 9 | 276.4 | 414.8 | 0/0/1/0 |
| 1000 | 海の民 | 狩り | 24878 | 276.6 | 799.8 | 1813/580/714/782 |
| 2000 | 山の民 | 逃走 | 1208 | 37.3 | 120.2 | 439/251/216/153 |
| 2000 | 山の民 | 防衛 | 16 | 22.7 | 91.3 | 10/2/1/2 |
| 2000 | 海の民 | 逃走 | 76588 | 304.8 | 488.0 | 3250/989/1215/1455 |
| 2000 | 海の民 | 狩り | 30031 | 239.2 | 799.0 | 2839/994/1077/1083 |
| 3000 | 山の民 | 逃走 | 1004 | 36.3 | 123.3 | 366/233/175/122 |
| 3000 | 山の民 | 防衛 | 26 | 35.9 | 111.1 | 10/4/7/4 |
| 3000 | 海の民 | 逃走 | 51176 | 306.1 | 487.8 | 2021/679/851/1024 |
| 3000 | 海の民 | 狩り | 26020 | 260.2 | 799.8 | 1720/634/730/769 |
| 4242 | 山の民 | 逃走 | 752 | 36.7 | 123.2 | 248/198/141/100 |
| 4242 | 山の民 | 防衛 | 35 | 31.3 | 92.3 | 12/10/9/3 |
| 4242 | 海の民 | 逃走 | 47067 | 305.7 | 488.0 | 2097/669/824/917 |
| 4242 | 海の民 | 狩り | 20996 | 265.6 | 797.1 | 1393/480/546/606 |

### 記憶・噂・記録の場所による反応：本人から記録の場所までの距離と、記録の中身（時刻・出どころ）

| シード | 対象 | 行動 | 件（Tick） | 記録の場所までの距離 平均／最大（m） | 距離の分布（80m以下/300m以下/1000m以下/2000m以下/2000m超） | どう知ったか | 話し手・作者 あり/なし（目撃・分解者層） | 記録の時刻（originTick）あり | 記録の経過Tick（6以下/12以下/24以下） | 記録の種類 読めた/読めない |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 逃走 | 1258 | 192／300 | 107/1151/0/0/0 | witness 1239、finger_sign 19 | 21/1237 | 1258 | 827/149/282 | 1258/0 |
| 1000 | 山の民 | 防衛 | 21 | 43／80 | 21/0/0/0/0 | witness 21 | 0/21 | 21 | 4/5/12 | 21/0 |
| 1000 | 海の民 | 逃走 | 10501 | 196／300 | 1073/9428/0/0/0 | witness 10091、resonance 410 | 1628/8873 | 10501 | 3341/2843/4317 | 10482/19 |
| 1000 | 海の民 | 防衛 | 11 | 893／1067 | 0/0/7/4/0 | witness 11 | 0/11 | 11 | 3/4/4 | 11/0 |
| 1000 | 海の民 | 狩り | 35577 | 557／2135 | 4305/7298/18886/4782/306 | resonance 3966、witness 31611 | 7443/28134 | 35577 | 9139/9954/16484 | 35577/0 |
| 2000 | 山の民 | 逃走 | 1744 | 194／300 | 142/1602/0/0/0 | witness 1732、finger_sign 12 | 33/1711 | 1744 | 1133/243/368 | 1744/0 |
| 2000 | 山の民 | 防衛 | 26 | 126／330 | 10/12/4/0/0 | witness 18、finger_sign 8 | 8/18 | 26 | 8/7/11 | 26/0 |
| 2000 | 海の民 | 逃走 | 14047 | 206／300 | 1089/12958/0/0/0 | witness 13514、resonance 533 | 2351/11696 | 14047 | 4354/4050/5643 | 14024/23 |
| 2000 | 海の民 | 狩り | 40640 | 543／2134 | 6133/8081/20526/5614/286 | witness 36170、resonance 4470 | 8015/32625 | 40640 | 10181/11631/18828 | 40640/0 |
| 3000 | 山の民 | 逃走 | 1586 | 191／300 | 114/1472/0/0/0 | witness 1585、finger_sign 1 | 7/1579 | 1586 | 1069/201/316 | 1586/0 |
| 3000 | 山の民 | 防衛 | 63 | 87／270 | 33/30/0/0/0 | witness 63 | 0/63 | 63 | 13/17/33 | 63/0 |
| 3000 | 海の民 | 逃走 | 9450 | 206／300 | 813/8637/0/0/0 | resonance 487、witness 8963 | 1737/7713 | 9450 | 3058/2648/3744 | 9414/36 |
| 3000 | 海の民 | 狩り | 36991 | 605／2135 | 3296/6558/21291/5521/325 | resonance 4937、witness 32054 | 8131/28860 | 36991 | 9023/10405/17563 | 36991/0 |
| 4242 | 山の民 | 逃走 | 1238 | 199／300 | 68/1170/0/0/0 | witness 1237、finger_sign 1 | 4/1234 | 1238 | 756/173/309 | 1238/0 |
| 4242 | 山の民 | 防衛 | 27 | 130／283 | 8/19/0/0/0 | witness 27 | 0/27 | 27 | 9/6/12 | 27/0 |
| 4242 | 海の民 | 逃走 | 10619 | 203／300 | 944/9675/0/0/0 | resonance 488、witness 10131 | 2412/8207 | 10619 | 2923/2864/4832 | 10596/23 |
| 4242 | 海の民 | 狩り | 33355 | 639／2135 | 2979/5910/17697/6480/289 | witness 28703、resonance 4651、REED_PAPER_OR_WOOD 1 | 7786/25569 | 33355 | 7914/9290/16151 | 33355/0 |

- 記録の中身：脅威の記憶 KnownMemory.packet に実際に残る x,y（場所）・originTick（最初に知覚した時刻）・detail（種類）、KnownMemory.via（どう知ったか）・src（話し手・記録の作者。目撃・分解者層なら付かない）。時刻は全件に残る。出どころは via が全件に残り、話し手は聞いた説にだけ付く。記録の種類が読めない＝欠けた伝聞で種類の文字が壊れたもの（その場合、狩りは向かわず、逃走・防衛の向きだけ記録の座標を使う）。

### 記憶の場所と、その記憶の脅威の実際の現在位置との比較（測定だけ。判断には戻していない）

| シード | 対象 | 行動 | 件（Tick） | その脅威はもういない | 記録の場所に今もいる（arrive 10m 以内） | 場所が違った | 違った距離 平均／最大（m） | 違った距離の分布（80m以下/300m以下/1000m以下/2000m以下/2000m超） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 逃走 | 1258 | 220 | 15 | 1023 | 159／1153 | 556/305/154/8/0 |
| 1000 | 山の民 | 防衛 | 21 | 14 | 0 | 7 | 193／366 | 2/3/2/0/0 |
| 1000 | 海の民 | 逃走 | 10501 | 5581 | 2 | 4918 | 355／1318 | 745/1771/2294/108/0 |
| 1000 | 海の民 | 防衛 | 11 | 8 | 0 | 3 | 124／179 | 1/2/0/0/0 |
| 1000 | 海の民 | 狩り | 35577 | 18897 | 195 | 16485 | 284／1318 | 2929/7326/6085/145/0 |
| 2000 | 山の民 | 逃走 | 1744 | 374 | 8 | 1362 | 146／1230 | 751/439/161/11/0 |
| 2000 | 山の民 | 防衛 | 26 | 20 | 1 | 5 | 90／176 | 2/3/0/0/0 |
| 2000 | 海の民 | 逃走 | 14047 | 7363 | 5 | 6679 | 370／1318 | 915/2362/3143/259/0 |
| 2000 | 海の民 | 狩り | 40640 | 21101 | 248 | 19291 | 288／1318 | 3303/8466/7347/175/0 |
| 3000 | 山の民 | 逃走 | 1586 | 340 | 12 | 1234 | 123／838 | 680/434/120/0/0 |
| 3000 | 山の民 | 防衛 | 63 | 48 | 0 | 15 | 136／311 | 5/9/1/0/0 |
| 3000 | 海の民 | 逃走 | 9450 | 4228 | 0 | 5222 | 370／1318 | 666/1963/2383/210/0 |
| 3000 | 海の民 | 狩り | 36991 | 17928 | 278 | 18785 | 294／1318 | 3248/8186/7144/207/0 |
| 4242 | 山の民 | 逃走 | 1238 | 280 | 10 | 948 | 138／1054 | 546/285/115/2/0 |
| 4242 | 山の民 | 防衛 | 27 | 17 | 0 | 10 | 117／256 | 5/5/0/0/0 |
| 4242 | 海の民 | 逃走 | 10619 | 4857 | 0 | 5762 | 379／1318 | 619/1950/3045/148/0 |
| 4242 | 海の民 | 狩り | 33355 | 14104 | 214 | 19037 | 309／1318 | 2816/7829/8248/144/0 |

| シード | 対象 | 行動 | 記憶の場所へ着いて見えている脅威がなかった（延べTick） | 同（記憶ごと・初回） |
| --- | --- | --- | --- | --- |
| 1000 | 海の民 | 狩り | 350 | 166 |
| 2000 | 海の民 | 狩り | 677 | 267 |
| 3000 | 海の民 | 狩り | 281 | 140 |
| 4242 | 海の民 | 狩り | 336 | 132 |

- 「着いて見えなかった」＝記憶の場所から arrive（既存の「噂の場所に着いたとみなす距離」10m）の内に着き、見えている脅威がなかった Tick。着いた後は動かず、脅威の今の位置へは追尾しない。逃走は記録の場所から離れる向きなので、着くことは構造上ない（0 は未検証ではなく、該当しない）。
- 記憶の場所へ向かう反応の件数が表に出ていない対象・行動は、その実行で0件（未検証）。

### 逃走・防衛・狩りの動き（通常移動の中の反応の力）

- 逃走・向かう動きは座標を直接動かさなくなった（旧「逃げる一歩・向かう一歩」のカウンタ `脅威:<対象>:<逃げる一歩|向かう一歩>:` は今回なくなった）。反応は向かう点・離れる点を置き、次の Tick の通常移動が力として足す。実際の変位・旧歩幅との比較（参考）・点との距離の変化・世界の物理境界（0.04〜0.96）で切れた Tick・閉じ込めは、下の「社会側の残り」の節の表（`反応移動:`）。
- 防衛・狩りで脅威が CONTACT（0.025＝約152m）の内なら、動かずその場で打ち合う（既存）。見える距離（80m）は CONTACT より小さいので、見えている脅威へは動かず打ち合い、点を置いて向かうのは記憶の場所へ向かう時だけ。

### 脅威による被害・傷・死・狩りの成立（既存の累計の生の数字）

| シード | 現れた脅威 | 仕留められた | 撃退された（傷ついて退いた） | 脅威による人間の死 | 種類別（現れた/仕留め/撃退/人間の死） | 傷を負わされた回数（人間/山の民/海の民） | 狩りに向かった試み（人間/山の民/海の民） | 仕留めた者（人間/山の民/海の民） | 撃退した者 | 種族別の死（人間/山の民/海の民） | うち脅威の傷で（人間/山の民/海の民） | 山の民の語りかけ 試み/失敗/脅威が帰った（全体） | 討伐依頼 掲示/失敗/果たした |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 1898 | 5 | 85 | 0 | mist_wolf 436/0/1/0、scissor_shark 881/2/76/0、salt_eel 356/0/3/0、memory_jelly 18/0/0/0、abyss_wyrm 168/0/0/0、twobreath_crab 8/3/5/0、rock_devourer 31/0/0/0 | 0/3419/14437 | 0/0/2294 | 0/0/5 | 0/0/85 | 0/690/1319 | 0/61/237 | 562/318/244 | 28/23/4 |
| 2000 | 2463 | 5 | 222 | 0 | mist_wolf 654/0/3/0、scissor_shark 1274/0/208/0、salt_eel 416/0/1/0、abyss_wyrm 65/0/0/0、rock_devourer 30/0/0/0、memory_jelly 14/0/0/0、twobreath_crab 10/5/10/0 | 0/5266/17893 | 0/0/2701 | 0/0/5 | 0/0/222 | 0/681/1311 | 0/95/176 | 732/396/336 | 16/16/0 |
| 3000 | 1879 | 2 | 110 | 0 | mist_wolf 537/0/6/0、scissor_shark 831/2/101/0、salt_eel 404/0/3/0、abyss_wyrm 53/0/0/0、rock_devourer 28/0/0/0、memory_jelly 26/0/0/0 | 0/4289/13048 | 0/0/2336 | 0/0/2 | 0/1/109 | 0/690/1261 | 0/59/97 | 688/380/308 | 8/7/1 |
| 4242 | 1756 | 2 | 69 | 0 | mist_wolf 480/0/1/0、scissor_shark 827/2/66/0、salt_eel 354/0/2/0、abyss_wyrm 51/0/0/0、memory_jelly 20/0/0/0、rock_devourer 24/0/0/0 | 0/4106/12769 | 0/0/1968 | 0/0/2 | 0/0/69 | 0/690/1257 | 0/59/109 | 470/264/206 | 16/12/4 |

- 人間の死因は下の「自給と仕事の一巡り」の「人口・出生・死因・施設」。
- 獲物が既存の欄にあるもの：仕留めた脅威の肉（meat）は仕留めた人の蓄えへ入る既存の処理で、肉の量の欄はこの測定にはない。狩りの成立は「仕留められた」と「仕留めた者」の生の数字。人間・脅威・人口の件数は合否にしていない。

### 未接続のまま残したもの・コードの事実（今回の脅威の知覚）

- 脅威を見る既存の定義：INFO_DISTANCES.threatSee＝80m（InformationSituations.perceiveThreats が脅威の目撃を記憶へ入れる距離。QuestBoard の討伐依頼を出す目撃者・SpeakerTrust の噂の検証も同じ距離）。deedSee＝150m は「人の行い・出来事を目撃する距離」で、脅威の目撃には使われていない（指示の「見える範囲 150m」は deedSee を指していたが、脅威そのものを見る既存の定義は threatSee）。そのため見えている脅威＝threatSee の内。Sight（space/Sight.ts）が見るのは場所・人・集まりで、脅威は SeenKind にない。見晴らし・霧は今回、脅威の目撃（perceiveThreats）と直接反応へ接続した（下の「社会側の残り」の節）。遮蔽・高さは脅威の高さの定義がなく未接続。
- 全知参照の洗い出し（社会の者の逃走・防衛・狩りの範囲）：(1) ThreatSystem.processThreats の人の応じ方＝実際の最寄りの脅威（防衛・狩りの半径 0.3＝1830m／0.35＝2135m、逃走 0.08＝488m、噂を聞いた人・獣を避ける人は 0.14＝854m）へ向かう・離れる（外した）。(2) 同じ場所の BeastTalk.tryGuide（最寄りの脅威へ語りかける。GUIDE_RADIUS 0.06＝366m。外した：見えている脅威だけ）。(3) SocietySystem.followTasks の討伐依頼＝引き受け手の行き先と依頼の場所を毎 Tick 脅威の今の位置へ書き換えていた（外した：依頼の場所・引き受け手の行き先は依頼に記された場所のまま）。(4) processThreats の早期 return（脅威が世界に1体もいなければ人は何にも応じない）＝記憶の場所への応じ方まで止めていた（外した：脅威がいなくても人は記憶に残る場所に応じる）。
- 残したもの（未接続）：通訳の全体の門（旧 followInterpreters）は今回外した（下の「社会側の残り」の節）。SocietySystem の討伐依頼の達成判定（脅威が退いた・いなくなった時に、引き受け手が依頼の場所の近くにいれば達成とする）は世界側の判定で、依頼の場所は記された場所のまま。道中の隊商の被害（SocietySystem の danger 120m）は反応でなく世界の被害の判定。脅威の側の全知参照は前回までの脅威側の節で扱った。
- 値は変えていない：見える距離 threatSee 80m・deedSee 150m・threatWarn 300m・arrive 10m・逃げる半径 0.08・防衛 0.3・狩り 0.35・CONTACT 0.025・歩幅（逃げる 0.005、向かう 0.006／海の民 0.01）・脅威の強さと被害・噂の記憶の寿命（脅威 24 Tick）と確信（ACTIONABLE_FIDELITY 0.5）。0.14（噂を聞いた人・獣を避ける人の逃げる半径）は、遠い脅威を知る手段になるため使わなくなった（定数としては測定の比較にだけ残る）。
- 逃げる動き：帯の切り詰め（人間 y 0.3〜0.7）は外した。切れるのは通常移動の世界の物理境界（0.04〜0.96）だけ。帯を越えた後は既存の生理・環境因果に任せ、安全な帯へ戻す台本・吸着・座標の直接代入は置いていない。
- 社会側の脅威反応・通訳の座標への直接の書き込みは 0（構造確認 socialRemainderStructureCheck.ts D1）。残る直接の書き込みは社会側の脅威反応の外（下の「社会側の残り」の節の未接続）。
- 今回入れないもの（広げていない）：居合わせそのものの関係記憶・旧友・幼なじみ・遊び相手・同世代集団の型・ラベル・関係補正・再会台本、抱っこ・同行・護送・親が子を運ぶ仕組み・子守り・遊び・学校、新生児の初期満腹70・母の身体からの分け方・受胎距離・住まい材・疲労・moveIn 全体、取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity の TRADE_REACH_M=2000m、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜の産業集計、霧のパッチごとの量、生態系パッチの x 位置、上限で切れた分の行き先、固定された職場（漁師 workY=0.64 等）、biome、第2段階・第3段階の経路、夕べ・夜の値。
## 脅威の側の知覚：脅威が実際に知覚している人と、保持している巣だけから動く（今回の追加修正）

- 測定のみ：state.familyMeter.counts の「脅威知覚:」欄（ThreatSideMeter。判断・移動へ戻していない）。1 Tick に動いた脅威1体を1件と数える（延べ）。知覚＝その脅威の種類の既存の定義 THREAT_DEFINITIONS[kind].sense（社会の者の見える距離 threatSee とは別）。空間の区切り（agentGrid）で候補を絞り、距離の判定は現在位置で行う。

### 脅威の種類・行動（情報の根拠）別の件数（Tick）と、1 Tick の移動

| シード | 脅威 | 行動（根拠） | 件（Tick） | 実際の変位 平均／最大（m） | 歩幅以下／2倍まで／2倍超 | 歩幅を越えたTick／超過距離の計（m） | 通常移動の外の直接座標ステップ（Tick） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 霧狼 | 知覚中の人へ接近 | 11603 | 23.2／36.6 | 11603／0／0 | 0／0 | 11603 |
| 1000 | 霧狼 | 徘徊（人里の方へ。知覚している獲物なし） | 1677 | 36.3／36.6 | 1677／0／0 | 0／0 | 1677 |
| 1000 | 霧狼 | 帰巣（保持している巣へ） | 3618 | 43.9／43.9 | 3618／0／0 | 0／0 | 3618 |
| 1000 | 鋏鮫 | 知覚中の人へ接近 | 19433 | 37.3／45.8 | 19433／0／0 | 0／0 | 19433 |
| 1000 | 鋏鮫 | 徘徊（人里の方へ。知覚している獲物なし） | 1850 | 43.7／45.8 | 1850／0／0 | 0／0 | 1850 |
| 1000 | 鋏鮫 | 帰巣（保持している巣へ） | 5322 | 54.8／54.9 | 5322／0／0 | 0／0 | 5322 |
| 1000 | 塩食いウツボ | 知覚中の人へ接近 | 17711 | 29.6／42.7 | 17711／0／0 | 0／0 | 17711 |
| 1000 | 塩食いウツボ | 徘徊（人里の方へ。知覚している獲物なし） | 1594 | 41.5／42.7 | 1594／0／0 | 0／0 | 1594 |
| 1000 | 塩食いウツボ | 帰巣（保持している巣へ） | 3599 | 51.2／51.2 | 3599／0／0 | 0／0 | 3599 |
| 1000 | 記憶クラゲ | 知覚中の人へ接近 | 186 | 18.3／18.3 | 186／0／0 | 0／0 | 186 |
| 1000 | 記憶クラゲ | 群れの先頭へ追従 | 145 | 18.3／18.3 | 145／0／0 | 0／0 | 145 |
| 1000 | 記憶クラゲ | 徘徊（人里の方へ。知覚している獲物なし） | 23 | 18.3／18.3 | 23／0／0 | 0／0 | 23 |
| 1000 | 記憶クラゲ | 帰る（棲み家の側の縁へ） | 546 | 22.0／22.0 | 546／0／0 | 0／0 | 546 |
| 1000 | 深淵の海竜 | 知覚中の人へ接近 | 2256 | 32.5／36.6 | 2256／0／0 | 0／0 | 2256 |
| 1000 | 深淵の海竜 | 帰巣（保持している巣へ） | 503 | 43.4／43.9 | 503／0／0 | 0／0 | 503 |
| 1000 | 二息ガニ | 知覚中の人へ接近 | 551 | 27.3／27.5 | 551／0／0 | 0／0 | 551 |
| 1000 | 二息ガニ | 群れの先頭へ追従 | 61 | 27.0／27.5 | 61／0／0 | 0／0 | 61 |
| 1000 | 二息ガニ | 徘徊（人里の方へ。知覚している獲物なし） | 210 | 27.3／27.5 | 210／0／0 | 0／0 | 210 |
| 1000 | 二息ガニ | 帰る（棲み家の側の縁へ） | 227 | 32.9／32.9 | 227／0／0 | 0／0 | 227 |
| 1000 | 岩喰いの巨獣 | 知覚中の人へ接近 | 902 | 30.5／30.5 | 902／0／0 | 0／0 | 902 |
| 1000 | 岩喰いの巨獣 | 徘徊（人里の方へ。知覚している獲物なし） | 50 | 30.5／30.5 | 50／0／0 | 0／0 | 50 |
| 1000 | 岩喰いの巨獣 | 帰巣（保持している巣へ） | 443 | 36.6／36.6 | 443／0／0 | 0／0 | 443 |
| 2000 | 霧狼 | 知覚中の人へ接近 | 12077 | 34.4／36.6 | 12077／0／0 | 0／0 | 12077 |
| 2000 | 霧狼 | 徘徊（人里の方へ。知覚している獲物なし） | 699 | 36.3／36.6 | 699／0／0 | 0／0 | 699 |
| 2000 | 霧狼 | 帰巣（保持している巣へ） | 4307 | 43.9／43.9 | 4307／0／0 | 0／0 | 4307 |
| 2000 | 鋏鮫 | 知覚中の人へ接近 | 23931 | 38.7／45.8 | 23931／0／0 | 0／0 | 23931 |
| 2000 | 鋏鮫 | 徘徊（人里の方へ。知覚している獲物なし） | 667 | 44.7／45.8 | 667／0／0 | 0／0 | 667 |
| 2000 | 鋏鮫 | 帰巣（保持している巣へ） | 6729 | 54.8／54.9 | 6729／0／0 | 0／0 | 6729 |
| 2000 | 塩食いウツボ | 知覚中の人へ接近 | 20154 | 27.3／42.7 | 20154／0／0 | 0／0 | 20154 |
| 2000 | 塩食いウツボ | 徘徊（人里の方へ。知覚している獲物なし） | 1750 | 41.5／42.7 | 1750／0／0 | 0／0 | 1750 |
| 2000 | 塩食いウツボ | 帰巣（保持している巣へ） | 3416 | 51.2／51.2 | 3416／0／0 | 0／0 | 3416 |
| 2000 | 深淵の海竜 | 知覚中の人へ接近 | 962 | 32.9／36.6 | 962／0／0 | 0／0 | 962 |
| 2000 | 深淵の海竜 | 帰巣（保持している巣へ） | 248 | 43.6／43.9 | 248／0／0 | 0／0 | 248 |
| 2000 | 深淵の海竜 | 帰る（棲み家の側の縁へ） | 15 | 43.9／43.9 | 15／0／0 | 0／0 | 15 |
| 2000 | 岩喰いの巨獣 | 知覚中の人へ接近 | 727 | 30.3／30.5 | 727／0／0 | 0／0 | 727 |
| 2000 | 岩喰いの巨獣 | 徘徊（人里の方へ。知覚している獲物なし） | 30 | 30.5／30.5 | 30／0／0 | 0／0 | 30 |
| 2000 | 岩喰いの巨獣 | 帰巣（保持している巣へ） | 285 | 36.6／36.6 | 285／0／0 | 0／0 | 285 |
| 2000 | 記憶クラゲ | 知覚中の人へ接近 | 81 | 18.3／18.3 | 81／0／0 | 0／0 | 81 |
| 2000 | 記憶クラゲ | 群れの先頭へ追従 | 208 | 18.3／18.3 | 208／0／0 | 0／0 | 208 |
| 2000 | 記憶クラゲ | 徘徊（人里の方へ。知覚している獲物なし） | 33 | 18.3／18.3 | 33／0／0 | 0／0 | 33 |
| 2000 | 記憶クラゲ | 帰る（棲み家の側の縁へ） | 441 | 22.0／22.0 | 441／0／0 | 0／0 | 441 |
| 2000 | 二息ガニ | 知覚中の人へ接近 | 744 | 26.4／27.5 | 744／0／0 | 0／0 | 744 |
| 2000 | 二息ガニ | 群れの先頭へ追従 | 7 | 27.5／27.5 | 7／0／0 | 0／0 | 7 |
| 2000 | 二息ガニ | 帰る（棲み家の側の縁へ） | 281 | 32.9／32.9 | 281／0／0 | 0／0 | 281 |
| 3000 | 霧狼 | 知覚中の人へ接近 | 10325 | 35.1／36.6 | 10325／0／0 | 0／0 | 10325 |
| 3000 | 霧狼 | 徘徊（人里の方へ。知覚している獲物なし） | 792 | 36.4／36.6 | 792／0／0 | 0／0 | 792 |
| 3000 | 霧狼 | 帰巣（保持している巣へ） | 4395 | 43.9／43.9 | 4395／0／0 | 0／0 | 4395 |
| 3000 | 鋏鮫 | 知覚中の人へ接近 | 17279 | 40.6／45.8 | 17279／0／0 | 0／0 | 17279 |
| 3000 | 鋏鮫 | 徘徊（人里の方へ。知覚している獲物なし） | 330 | 44.1／45.8 | 330／0／0 | 0／0 | 330 |
| 3000 | 鋏鮫 | 帰巣（保持している巣へ） | 5008 | 54.8／54.9 | 5008／0／0 | 0／0 | 5008 |
| 3000 | 塩食いウツボ | 知覚中の人へ接近 | 17989 | 30.0／42.7 | 17989／0／0 | 0／0 | 17989 |
| 3000 | 塩食いウツボ | 徘徊（人里の方へ。知覚している獲物なし） | 1957 | 41.6／42.7 | 1957／0／0 | 0／0 | 1957 |
| 3000 | 塩食いウツボ | 帰巣（保持している巣へ） | 3842 | 51.2／51.2 | 3842／0／0 | 0／0 | 3842 |
| 3000 | 深淵の海竜 | 知覚中の人へ接近 | 783 | 34.9／36.6 | 783／0／0 | 0／0 | 783 |
| 3000 | 深淵の海竜 | 帰巣（保持している巣へ） | 231 | 43.8／43.9 | 231／0／0 | 0／0 | 231 |
| 3000 | 岩喰いの巨獣 | 知覚中の人へ接近 | 732 | 30.4／30.5 | 732／0／0 | 0／0 | 732 |
| 3000 | 岩喰いの巨獣 | 徘徊（人里の方へ。知覚している獲物なし） | 3 | 30.5／30.5 | 3／0／0 | 0／0 | 3 |
| 3000 | 岩喰いの巨獣 | 帰巣（保持している巣へ） | 281 | 36.6／36.6 | 281／0／0 | 0／0 | 281 |
| 3000 | 記憶クラゲ | 知覚中の人へ接近 | 118 | 14.7／18.3 | 118／0／0 | 0／0 | 118 |
| 3000 | 記憶クラゲ | 群れの先頭へ追従 | 549 | 18.3／18.3 | 549／0／0 | 0／0 | 549 |
| 3000 | 記憶クラゲ | 徘徊（人里の方へ。知覚している獲物なし） | 109 | 18.3／18.3 | 109／0／0 | 0／0 | 109 |
| 3000 | 記憶クラゲ | 帰る（棲み家の側の縁へ） | 742 | 22.0／22.0 | 742／0／0 | 0／0 | 742 |
| 4242 | 霧狼 | 知覚中の人へ接近 | 12910 | 23.9／36.6 | 12910／0／0 | 0／0 | 12910 |
| 4242 | 霧狼 | 徘徊（人里の方へ。知覚している獲物なし） | 847 | 36.1／36.6 | 847／0／0 | 0／0 | 847 |
| 4242 | 霧狼 | 帰巣（保持している巣へ） | 3182 | 43.9／43.9 | 3182／0／0 | 0／0 | 3182 |
| 4242 | 鋏鮫 | 知覚中の人へ接近 | 19562 | 39.9／45.8 | 19562／0／0 | 0／0 | 19562 |
| 4242 | 鋏鮫 | 徘徊（人里の方へ。知覚している獲物なし） | 751 | 43.8／45.8 | 751／0／0 | 0／0 | 751 |
| 4242 | 鋏鮫 | 帰巣（保持している巣へ） | 5884 | 54.8／54.9 | 5884／0／0 | 0／0 | 5884 |
| 4242 | 塩食いウツボ | 知覚中の人へ接近 | 17708 | 29.6／42.7 | 17708／0／0 | 0／0 | 17708 |
| 4242 | 塩食いウツボ | 徘徊（人里の方へ。知覚している獲物なし） | 1461 | 41.4／42.7 | 1461／0／0 | 0／0 | 1461 |
| 4242 | 塩食いウツボ | 帰巣（保持している巣へ） | 3758 | 51.2／51.2 | 3758／0／0 | 0／0 | 3758 |
| 4242 | 深淵の海竜 | 知覚中の人へ接近 | 717 | 33.6／36.6 | 717／0／0 | 0／0 | 717 |
| 4242 | 深淵の海竜 | 帰巣（保持している巣へ） | 208 | 43.9／43.9 | 208／0／0 | 0／0 | 208 |
| 4242 | 記憶クラゲ | 知覚中の人へ接近 | 202 | 18.3／18.3 | 202／0／0 | 0／0 | 202 |
| 4242 | 記憶クラゲ | 群れの先頭へ追従 | 345 | 18.3／18.3 | 345／0／0 | 0／0 | 345 |
| 4242 | 記憶クラゲ | 徘徊（人里の方へ。知覚している獲物なし） | 62 | 18.3／18.3 | 62／0／0 | 0／0 | 62 |
| 4242 | 記憶クラゲ | 帰る（棲み家の側の縁へ） | 707 | 22.0／22.0 | 707／0／0 | 0／0 | 707 |
| 4242 | 岩喰いの巨獣 | 知覚中の人へ接近 | 512 | 30.4／30.5 | 512／0／0 | 0／0 | 512 |
| 4242 | 岩喰いの巨獣 | 徘徊（人里の方へ。知覚している獲物なし） | 6 | 30.5／30.5 | 6／0／0 | 0／0 | 6 |
| 4242 | 岩喰いの巨獣 | 帰巣（保持している巣へ） | 247 | 36.6／36.6 | 247／0／0 | 0／0 | 247 |

- 脅威の移動はすべて座標を直接動かす1歩（moveToward。通常の経路移動はない）。「歩幅」は既存の def.speed（帰る時は ×1.2）。

### 知覚している人へ向かった時の、その人までの実際の距離（知覚＝sense の内であることの確認）

| シード | 脅威 | 対象種別（人） | 件（Tick） | 平均／最大（m） | 分布（100m以下/300m以下/600m以下/900m以下） | 知覚外の現在位置を使った |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 霧狼 | 人（社会の者） | 11603 | 308／732 | 1020/5286/3945/1352 | 0 |
| 1000 | 鋏鮫 | 人（社会の者） | 19433 | 242／852 | 5785/7312/5119/1217 | 0 |
| 1000 | 塩食いウツボ | 人（社会の者） | 17711 | 344／854 | 1322/6188/8632/0 | 0 |
| 1000 | 記憶クラゲ | 人（社会の者） | 186 | 234／365 | 20/109/57/0 | 0 |
| 1000 | 深淵の海竜 | 人（社会の者） | 2256 | 162／680 | 991/846/404/15 | 0 |
| 1000 | 二息ガニ | 人（社会の者） | 551 | 260／487 | 59/291/201/0 | 0 |
| 1000 | 岩喰いの巨獣 | 人（社会の者） | 902 | 388／1219 | 84/342/289/128 | 0 |
| 2000 | 霧狼 | 人（社会の者） | 12077 | 256／732 | 1704/6306/3680/387 | 0 |
| 2000 | 鋏鮫 | 人（社会の者） | 23931 | 218／854 | 8386/8493/6018/1034 | 0 |
| 2000 | 塩食いウツボ | 人（社会の者） | 20154 | 337／854 | 1565/6700/10281/1608 | 0 |
| 2000 | 深淵の海竜 | 人（社会の者） | 962 | 181／659 | 371/395/190/6 | 0 |
| 2000 | 岩喰いの巨獣 | 人（社会の者） | 727 | 301／1165 | 74/356/236/49 | 0 |
| 2000 | 記憶クラゲ | 人（社会の者） | 81 | 293／365 | 0/39/42/0 | 0 |
| 2000 | 二息ガニ | 人（社会の者） | 744 | 205／480 | 201/338/205/0 | 0 |
| 3000 | 霧狼 | 人（社会の者） | 10325 | 276／732 | 1407/4890/3431/597 | 0 |
| 3000 | 鋏鮫 | 人（社会の者） | 17279 | 235／853 | 5120/6588/4688/883 | 0 |
| 3000 | 塩食いウツボ | 人（社会の者） | 17989 | 337／854 | 1589/6380/8439/1581 | 0 |
| 3000 | 深淵の海竜 | 人（社会の者） | 783 | 194／675 | 280/317/176/10 | 0 |
| 3000 | 岩喰いの巨獣 | 人（社会の者） | 732 | 353／1180 | 52/334/227/78 | 0 |
| 3000 | 記憶クラゲ | 人（社会の者） | 118 | 245／366 | 12/74/32/0 | 0 |
| 4242 | 霧狼 | 人（社会の者） | 12910 | 286／732 | 1193/7034/3060/1623 | 0 |
| 4242 | 鋏鮫 | 人（社会の者） | 19562 | 260／853 | 5141/6995/6157/1269 | 0 |
| 4242 | 塩食いウツボ | 人（社会の者） | 17708 | 337／854 | 1347/6338/8660/1363 | 0 |
| 4242 | 深淵の海竜 | 人（社会の者） | 717 | 171／561 | 250/339/128/0 | 0 |
| 4242 | 記憶クラゲ | 人（社会の者） | 202 | 206／364 | 16/157/29/0 | 0 |
| 4242 | 岩喰いの巨獣 | 人（社会の者） | 512 | 341／1115 | 66/204/154/76 | 0 |

### 知覚している獲物がなかった時（群れの先頭へ追従／徘徊）と、これまでの全知の判定なら向かっていた先

| シード | 脅威 | 群れの先頭へ追従（Tick） | うち先頭が知覚の外だった（検知） | 先頭までの距離 最大／分布（100m以下/300m以下/600m以下/900m以下） | 徘徊（Tick） | うち先頭はいるが知覚の外で追従せず徘徊（Tick）／先頭までの距離 最大（m）／分布（300m以下/600m以下/900m以下/1500m以下/1500m超） | これまでなら向かっていた先（情報がなく対象へ向かわなかった Tick） | その対象までの実際の距離 最大（m） | 距離の分布（300m以下/1000m以下/2000m以下/3000m以下/3000m超） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 霧狼 | 0 | 0 | 0／0/0/0/0 | 1677 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1677 | 4767 | 0/179/349/286/863 |
| 1000 | 鋏鮫 | 0 | 0 | 0／0/0/0/0 | 1850 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1850 | 6319 | 0/1/768/499/582 |
| 1000 | 塩食いウツボ | 0 | 0 | 0／0/0/0/0 | 1594 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1548 | 6651 | 0/74/465/539/470 |
| 1000 | 記憶クラゲ | 145 | 0 | 323／42/101/2/0 | 23 | 0／0／0/0/0/0/0 | 0 | 0 | 0/0/0/0/0 |
| 1000 | 二息ガニ | 61 | 0 | 137／50/11/0/0 | 210 | 168／1564／0/4/70/81/13 | 世界でいちばん蓄えの多い人 271 | 3719 | 0/0/25/126/120 |
| 1000 | 岩喰いの巨獣 | 0 | 0 | 0／0/0/0/0 | 50 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 50 | 3365 | 0/0/5/31/14 |
| 2000 | 霧狼 | 0 | 0 | 0／0/0/0/0 | 699 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 699 | 4077 | 0/80/425/124/70 |
| 2000 | 鋏鮫 | 0 | 0 | 0／0/0/0/0 | 667 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 667 | 5434 | 0/4/417/149/97 |
| 2000 | 塩食いウツボ | 0 | 0 | 0／0/0/0/0 | 1750 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1616 | 6785 | 0/91/504/518/503 |
| 2000 | 岩喰いの巨獣 | 0 | 0 | 0／0/0/0/0 | 30 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 30 | 4170 | 0/0/15/1/14 |
| 2000 | 記憶クラゲ | 208 | 0 | 342／25/176/7/0 | 33 | 0／0／0/0/0/0/0 | 0 | 0 | 0/0/0/0/0 |
| 2000 | 二息ガニ | 7 | 0 | 175／0/7/0/0 | 0 | 0／0／0/0/0/0/0 | 世界でいちばん蓄えの多い人 7 | 3043 | 0/0/0/2/5 |
| 3000 | 霧狼 | 0 | 0 | 0／0/0/0/0 | 792 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 792 | 4919 | 0/94/430/150/118 |
| 3000 | 鋏鮫 | 0 | 0 | 0／0/0/0/0 | 330 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 330 | 3431 | 0/0/231/89/10 |
| 3000 | 塩食いウツボ | 0 | 0 | 0／0/0/0/0 | 1957 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1881 | 7107 | 0/100/826/441/514 |
| 3000 | 岩喰いの巨獣 | 0 | 0 | 0／0/0/0/0 | 3 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 3 | 3503 | 0/0/0/0/3 |
| 3000 | 記憶クラゲ | 549 | 0 | 346／167/375/7/0 | 109 | 0／0／0/0/0/0/0 | 0 | 0 | 0/0/0/0/0 |
| 4242 | 霧狼 | 0 | 0 | 0／0/0/0/0 | 847 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 847 | 4350 | 0/36/412/355/44 |
| 4242 | 鋏鮫 | 0 | 0 | 0／0/0/0/0 | 751 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 751 | 0 | 0/3/435/202/111 |
| 4242 | 塩食いウツボ | 0 | 0 | 0／0/0/0/0 | 1461 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 1418 | 5426 | 0/71/599/513/235 |
| 4242 | 記憶クラゲ | 345 | 0 | 287／148/197/0/0 | 62 | 0／0／0/0/0/0/0 | 0 | 0 | 0/0/0/0/0 |
| 4242 | 岩喰いの巨獣 | 0 | 0 | 0／0/0/0/0 | 6 | 0／0／0/0/0/0/0 | 世界全体の社会の者の集まり 6 | 2761 | 0/0/0/6/0 |

- 「これまでなら向かっていた先」は、これまでの全知の判定（世界全体の社会の者の集まり・蓄えのいちばん多い人・倉庫の固定座標）をその Tick の状態から数え直したもの。数えるためだけに読み、判断には使っていない。いま、知覚している獲物がない脅威は、群れの先頭がその個体自身の知覚（sense）の内にいて退いていなければその先頭へ（既存の寄り添い位置）、そうでなければ既存の徘徊をする。知覚の外の先頭の位置・退却の状態は使わない。
- 対象種別の内訳：人（社会の者）／群れの先頭／なし（既存の徘徊）。集まり場・倉庫・住まい・店・蓄えの場所を向かう先として使う配線は、いま 0（コード上ない。蓄えは知覚している人の蓄えとしてだけ使う）。

### 帰る：保持している巣へ／棲み家の側の縁へ、と、直前の知覚の場所を覚える仕組み

| シード | 脅威 | 帰巣（巣あり）Tick | 帰る（縁）Tick |
| --- | --- | --- | --- |
| 1000 | 霧狼 | 3618 | 0 |
| 1000 | 鋏鮫 | 5322 | 0 |
| 1000 | 塩食いウツボ | 3599 | 0 |
| 1000 | 記憶クラゲ | 0 | 546 |
| 1000 | 深淵の海竜 | 503 | 0 |
| 1000 | 二息ガニ | 0 | 227 |
| 1000 | 岩喰いの巨獣 | 443 | 0 |
| 2000 | 霧狼 | 4307 | 0 |
| 2000 | 鋏鮫 | 6729 | 0 |
| 2000 | 塩食いウツボ | 3416 | 0 |
| 2000 | 深淵の海竜 | 248 | 15 |
| 2000 | 岩喰いの巨獣 | 285 | 0 |
| 2000 | 記憶クラゲ | 0 | 441 |
| 2000 | 二息ガニ | 0 | 281 |
| 3000 | 霧狼 | 4395 | 0 |
| 3000 | 鋏鮫 | 5008 | 0 |
| 3000 | 塩食いウツボ | 3842 | 0 |
| 3000 | 深淵の海竜 | 231 | 0 |
| 3000 | 岩喰いの巨獣 | 281 | 0 |
| 3000 | 記憶クラゲ | 0 | 742 |
| 4242 | 霧狼 | 3182 | 0 |
| 4242 | 鋏鮫 | 5884 | 0 |
| 4242 | 塩食いウツボ | 3758 | 0 |
| 4242 | 深淵の海竜 | 208 | 0 |
| 4242 | 記憶クラゲ | 0 | 707 |
| 4242 | 岩喰いの巨獣 | 247 | 0 |

- 「直前に知覚した場所」を覚える記憶は、今回は作らない（未接続）。知覚が途切れた脅威は、群れの先頭へ追従するか、既存の徘徊をする。着いて対象がいなかった件数・記憶の場所と現在位置の食い違い・記憶の出どころ／時刻は、記憶がないので 0（未検証ではなく、経路が存在しない）。

### 脅威による被害・傷・死（既存の累計。測定のみ）

| シード | 出現 | 仕留められた | 撃退された | 人の死 | ガニが取った食料 | 傷を受けた回数（人/山の民/海の民） | 狩られた回数（人/山の民/海の民） | 死んだ数（人/山の民/海の民） | うち脅威による死（人/山の民/海の民） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 1898 | 5 | 85 | 0 | 2.5 | 0/3419/14437 | 0/0/2294 | 0/690/1319 | 0/61/237 |
| 2000 | 2463 | 5 | 222 | 0 | 0.8 | 0/5266/17893 | 0/0/2701 | 0/681/1311 | 0/95/176 |
| 3000 | 1879 | 2 | 110 | 0 | 0 | 0/4289/13048 | 0/0/2336 | 0/690/1261 | 0/59/97 |
| 4242 | 1756 | 2 | 69 | 0 | 0 | 0/4106/12769 | 0/0/1968 | 0/690/1257 | 0/59/109 |

| シード | 脅威 | 出現 | 仕留められた | 撃退された | 人の死 |
| --- | --- | --- | --- | --- | --- |
| 1000 | mist_wolf | 436 | 0 | 1 | 0 |
| 1000 | scissor_shark | 881 | 2 | 76 | 0 |
| 1000 | salt_eel | 356 | 0 | 3 | 0 |
| 1000 | memory_jelly | 18 | 0 | 0 | 0 |
| 1000 | abyss_wyrm | 168 | 0 | 0 | 0 |
| 1000 | twobreath_crab | 8 | 3 | 5 | 0 |
| 1000 | rock_devourer | 31 | 0 | 0 | 0 |
| 2000 | mist_wolf | 654 | 0 | 3 | 0 |
| 2000 | scissor_shark | 1274 | 0 | 208 | 0 |
| 2000 | salt_eel | 416 | 0 | 1 | 0 |
| 2000 | abyss_wyrm | 65 | 0 | 0 | 0 |
| 2000 | rock_devourer | 30 | 0 | 0 | 0 |
| 2000 | memory_jelly | 14 | 0 | 0 | 0 |
| 2000 | twobreath_crab | 10 | 5 | 10 | 0 |
| 3000 | mist_wolf | 537 | 0 | 6 | 0 |
| 3000 | scissor_shark | 831 | 2 | 101 | 0 |
| 3000 | salt_eel | 404 | 0 | 3 | 0 |
| 3000 | abyss_wyrm | 53 | 0 | 0 | 0 |
| 3000 | rock_devourer | 28 | 0 | 0 | 0 |
| 3000 | memory_jelly | 26 | 0 | 0 | 0 |
| 4242 | mist_wolf | 480 | 0 | 1 | 0 |
| 4242 | scissor_shark | 827 | 2 | 66 | 0 |
| 4242 | salt_eel | 354 | 0 | 2 | 0 |
| 4242 | abyss_wyrm | 51 | 0 | 0 | 0 |
| 4242 | memory_jelly | 20 | 0 | 0 | 0 |
| 4242 | rock_devourer | 24 | 0 | 0 | 0 |

### 未接続（今回は扱わない。コード上の事実）

- 社会側の残り（B）：通訳の全体の関門・現在位置の参照、霧・見晴らしの接続、社会側の直接移動の通常移動化、測定専用の走査の分離は今回の追加修正で扱った（下の「社会側の残り」の節）。遮蔽・高さ・音は脅威の定義がなく未接続。
- 脅威側：直前に知覚した場所を覚える仕組み（新しい個体ごとの記憶が要り、保持期間・消える条件の新しい値が要る）。群れの先頭が知覚の外へ出た後の行き先（最後に知覚した場所の記憶は作らない。知覚の外の先頭へは追従しない）。MacroTick 内の巣の選び方（settle・denScore。巣の生成）。巣の縄張りに入った人への出撃（processDens の peopleNear。既存の縄張りの定義）。出現の動機（motive・prosperity・foodSmell・shareInWater・cognitiveExcess：人口・蓄えの集計値を使う。出現は範囲外）。徘徊の向き（人里の帯域の向き。人の位置ではない）。
- 家族・子ども・その他（今回の範囲外）：家族の同居の関係記憶・古い友人・運搬／付き添い／子守／遊び／学校、新生児の満腹70・受胎の距離・住まいの資材と疲労・moveIn 全体・交易台帳の相続・familyNeed/childHungry・gestationRate・buyFood/receiveCharity の届く距離・実体への在席・MacroTick の産業の集計・固定の職場・生物群系・段階2/3。
- 脅威の生態系・攻撃の強さ・巣の生成・出現数・群れの編成・繁殖・強さの再設計や値の調整は行わない。

## 社会側の残り：通訳の全知参照・脅威の視界の接続・反応の通常移動化・測定専用の走査の分離（今回の追加修正）

### カウンタの定義（増やす場所）。表の列はここに書いたとおりのコードの配線

- 反応の点の置き場：ThreatReaction.reactToThreats（見えている脅威・記録の場所）と InterpreterFollow.followInterpreter（通訳）が、processThreats の中で `setReaction` を呼び、state.reactionGoals に「向かう点・離れる点」を置く（座標は書かない）。置く点は、見えている脅威のその Tick の位置／本人の記憶に残る場所／通訳の見えている位置か最後に見た場所だけ。
- 「反応移動:…:通常移動の中で反応の力が効いたTick」：AgentInteraction.applyAgentInteractionsAndMovement の中で、前の Tick に置かれた点があり、`reactionPush` が速度へ力を足した個体を、座標を更新した直後に1件（`noteReactionMove`）。同じ Tick に点が複数あっても1件（置かれた点の数を別に数える）。個体ごとに反応した Tick だけが数えられ、全個体の走査はない。
- 「実際の変位」：その Tick の座標の変化（慣性・目標へ押す力・間合いを含む）。「反応の力の大きさ」：反応が速度へ足した分に減衰 0.84 を掛けたもの（実際の変位との差が、慣性や他の力の分）。「旧直接一歩の歩幅との比較（参考）」：これまで座標を直接動かしていた一歩の歩幅（逃げる 0.005、向かう 0.006／海の民 0.01、通訳 0.004）との比で、通常移動の既存の定義ではなく、判断へ使っていない。
- 「点との距離が開いた／開かなかった」（離れる）「縮まった／縮まらなかった（行き過ぎ・押し戻し）」（向かう）：その Tick の更新の前後の、個体と置かれた点の距離。縮まらなかった＝目標へ押す力・慣性・間合い・近づきすぎ（止まる距離の内では反応の力は押さない）などが勝った Tick（どれによるかは分けていない＝未分離）。
- 「世界の物理境界（0.04〜0.96）で切れたTick」：通常移動の既存の clamp で座標が変わった Tick。「閉じ込められていて押せなかった点」：崩れた穴に閉じ込められている個体の点（押さない。通常移動のとおり動かない）。
- 通訳：「通訳:追随:<種族>:…」は followInterpreter の分岐ごとに1回（通訳を頼る関係が続いている個体の Tick）。「保持している場所と今の位置の比較」は、保持している場所で寄る時だけ、測定のために通訳の実際の位置を読んで差を数える（判断には使わない）。「これまでの全体の門なら寄っていた Tick」＝旧 followInterpreters（世界に脅威が1体でもいる間は通訳のそばへ寄る）なら寄ったはずの Tick（本人に脅威の情報がなく今は寄らない件）。「通訳:案内:…」は interpreterNear（語りかけの判断）、「通訳:選択:…」は betterSpeakerNear（通訳を頼む・言葉を教わる候補）。
- 視界：「知覚:<対象>:視界:…」は seenThreatsByAgent が、空間の区切り（nearbyAgents）で絞った候補ごとに1回数える（候補になった組）。threatSee の内か外か、見晴らし・霧が既存の視界の定義（threatSightReach＝threatSee × vantageAt × (1−目のぼやけ×霧)）で見える距離をどう変えたかを数える。「人の高さを仮に当てると遮られる」は測定専用（比較を ON にした実行だけ）で判断に使わない。
- 測定専用の走査：全脅威・全人口を走査する比較（旧い全知の判定との比較・遮蔽の参考・脅威側の「全体の集まり／最も富んだ蓄え」の再計算）は MeterScope.meterScope.compare が ON の時だけ走る（runOne.ts は既定で ON。環境変数 METER_COMPARE=0 で OFF）。判断はこの値を読まない。

### 社会側の脅威反応：通常移動の中で効いた反応の力（反応の根拠・向き別）

| シード | 対象 | 点の根拠 | 向き | 効いたTick | 実際の変位 平均／最大（m） | 反応の力の大きさ 平均（m） | 旧歩幅との比（参考）以下/2倍まで/5倍まで/5倍超 | 旧歩幅を越えたTick／超過距離の計（m・参考） | 点との距離（開いた・縮まった／そうでない） | 止まる距離の内へ入った | 物理境界で切れた | 閉じ込めで押せなかった点 | 置かれた点の数 | 働けない子のTick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 見えている脅威 | 離れる | 721 | 63.5／161.3 | 23.0 | 152/224/342/3 | 569／25499 | 675／46 | 0 | 79 | 0 | 1 721 | 0 |
| 1000 | 山の民 | 記録の場所 | 離れる | 1240 | 71.9／200.8 | 22.9 | 274/306/596/64 | 966／55588 | 1051／189 | 0 | 184 | 0 | 1 1240 | 0 |
| 1000 | 山の民 | 記録の場所 | 向かう | 21 | 18.6／53.0 | 23.3 | 19/2/0/0 | 2／17 | 11／10 | 0 | 0 | 0 | 1 21 | 0 |
| 1000 | 山の民 | 通訳（見えている） | 向かう | 11 | 92.1／133.5 | 28.0 | 1/1/7/2 | 10／745 | 7／4 | 1 | 0 | 0 | 2 5、1 6 | 0 |
| 1000 | 山の民 | 通訳（最後に見た場所） | 向かう | 9 | 59.5／94.6 | 25.9 | 1/2/6/0 | 8／322 | 6／3 | 2 | 0 | 0 | 1 9 | 0 |
| 1000 | 海の民 | 見えている脅威 | 離れる | 52143 | 66.6／260.2 | 24.5 | 12107/15310/21815/2911 | 40036／2045124 | 42479／9664 | 0 | 7004 | 0 | 1 52143 | 0 |
| 1000 | 海の民 | 見えている脅威 | 向かう | 18054 | 67.0／234.0 | 24.0 | 8891/7272/1891/0 | 9163／348207 | 13769／4285 | 212 | 325 | 0 | 1 18054 | 0 |
| 1000 | 海の民 | 記録の場所 | 離れる | 10480 | 48.7／218.5 | 24.5 | 3878/3220/3265/117 | 6602／252010 | 7660／2820 | 0 | 3224 | 0 | 1 10480 | 0 |
| 1000 | 海の民 | 記録の場所 | 向かう | 35542 | 54.5／234.4 | 24.0 | 22024/11893/1625/0 | 13518／421345 | 24268／11274 | 89 | 671 | 0 | 1 35542 | 0 |
| 2000 | 山の民 | 見えている脅威 | 離れる | 951 | 63.3／172.2 | 22.7 | 180/322/442/7 | 771／33287 | 892／59 | 0 | 45 | 0 | 1 951 | 0 |
| 2000 | 山の民 | 記録の場所 | 離れる | 1692 | 72.6／195.9 | 22.2 | 370/443/787/92 | 1322／75782 | 1465／227 | 0 | 104 | 0 | 1 1692 | 0 |
| 2000 | 山の民 | 記録の場所 | 向かう | 25 | 38.5／112.4 | 25.1 | 15/6/4/0 | 10／327 | 13／12 | 0 | 0 | 0 | 1 25 | 0 |
| 2000 | 山の民 | 通訳（見えている） | 向かう | 36 | 90.5／212.0 | 27.8 | 2/3/27/4 | 34／2385 | 20／16 | 12 | 0 | 0 | 2 16、1 20 | 0 |
| 2000 | 山の民 | 通訳（最後に見た場所） | 向かう | 98 | 60.0／149.8 | 23.5 | 15/33/46/4 | 83／3630 | 39／59 | 11 | 0 | 0 | 2 32、1 66 | 0 |
| 2000 | 海の民 | 見えている脅威 | 離れる | 74012 | 63.2／271.0 | 24.0 | 19123/22543/28674/3672 | 54889／2673223 | 59948／14064 | 0 | 10326 | 0 | 1 74012 | 0 |
| 2000 | 海の民 | 見えている脅威 | 向かう | 19945 | 64.6／233.0 | 23.6 | 10549/7416/1980/0 | 9396／354202 | 14962／4983 | 228 | 476 | 0 | 1 19945 | 0 |
| 2000 | 海の民 | 記録の場所 | 離れる | 13993 | 45.1／237.9 | 24.2 | 5927/4095/3854/117 | 8066／300995 | 10005／3988 | 0 | 4658 | 0 | 1 13993 | 0 |
| 2000 | 海の民 | 記録の場所 | 向かう | 40606 | 54.2／224.4 | 23.6 | 25600/13313/1693/0 | 15006／459554 | 27921／12685 | 191 | 789 | 0 | 1 40606 | 0 |
| 3000 | 山の民 | 見えている脅威 | 離れる | 810 | 59.4／167.7 | 22.8 | 165/299/340/6 | 645／25239 | 779／31 | 0 | 51 | 0 | 1 810 | 0 |
| 3000 | 山の民 | 記録の場所 | 離れる | 1549 | 72.1／197.0 | 22.3 | 332/394/756/67 | 1217／68758 | 1356／193 | 0 | 170 | 0 | 1 1549 | 0 |
| 3000 | 山の民 | 記録の場所 | 向かう | 63 | 47.7／107.2 | 24.5 | 20/37/6/0 | 43／871 | 31／32 | 0 | 0 | 0 | 1 63 | 0 |
| 3000 | 山の民 | 通訳（見えている） | 向かう | 3 | 43.2／49.4 | 26.2 | 0/2/1/0 | 3／56 | 1／2 | 0 | 0 | 0 | 2 3 | 0 |
| 3000 | 山の民 | 通訳（最後に見た場所） | 向かう | 40 | 38.6／69.7 | 14.2 | 9/20/11/0 | 31／652 | 16／24 | 1 | 0 | 0 | 2 25、1 15 | 0 |
| 3000 | 海の民 | 見えている脅威 | 離れる | 49661 | 70.4／259.8 | 24.0 | 10248/14613/21501/3299 | 39413／2102306 | 40754／8907 | 0 | 4064 | 0 | 1 49661 | 0 |
| 3000 | 海の民 | 見えている脅威 | 向かう | 18954 | 67.3／247.7 | 23.5 | 9426/7471/2057/0 | 9528／366017 | 13882／5072 | 237 | 313 | 0 | 1 18954 | 0 |
| 3000 | 海の民 | 記録の場所 | 離れる | 9414 | 53.8／249.0 | 24.1 | 2849/3142/3304/119 | 6565／257547 | 7082／2332 | 0 | 1613 | 0 | 1 9414 | 0 |
| 3000 | 海の民 | 記録の場所 | 向かう | 36944 | 56.2／248.4 | 23.5 | 22326/12768/1850/0 | 14618／464867 | 25306／11638 | 87 | 674 | 0 | 1 36944 | 0 |
| 4242 | 山の民 | 見えている脅威 | 離れる | 614 | 62.6／169.8 | 22.9 | 129/189/287/9 | 485／21063 | 586／28 | 0 | 47 | 0 | 1 614 | 0 |
| 4242 | 山の民 | 記録の場所 | 離れる | 1229 | 69.9／198.4 | 22.2 | 298/318/557/56 | 931／52338 | 1025／204 | 0 | 93 | 0 | 1 1229 | 0 |
| 4242 | 山の民 | 記録の場所 | 向かう | 27 | 43.7／89.4 | 25.7 | 12/10/5/0 | 15／353 | 12／15 | 0 | 0 | 0 | 1 27 | 0 |
| 4242 | 海の民 | 見えている脅威 | 離れる | 45429 | 69.0／282.8 | 24.3 | 10700/12800/18771/3158 | 34729／1883018 | 37153／8276 | 0 | 4802 | 0 | 1 45429 | 0 |
| 4242 | 海の民 | 見えている脅威 | 向かう | 15515 | 68.0／260.5 | 23.8 | 7719/5828/1968/0 | 7796／314807 | 11721／3794 | 199 | 211 | 0 | 1 15515 | 0 |
| 4242 | 海の民 | 記録の場所 | 離れる | 10555 | 47.5／226.3 | 24.5 | 4151/3157/3124/123 | 6404／245152 | 7728／2827 | 0 | 3124 | 0 | 1 10555 | 0 |
| 4242 | 海の民 | 記録の場所 | 向かう | 33321 | 56.4／255.5 | 23.7 | 20161/11483/1677/0 | 13160／420495 | 23450／9871 | 102 | 469 | 0 | 1 33321 | 0 |

- 表に出ない対象・根拠・向きは、その実行で0件（未検証）。
- 社会側の脅威反応・通訳の座標への直接の書き込み（コード上の箇所）：0（構造確認 socialRemainderStructureCheck.ts D1 がソースを検査）。実際の座標の動きの確認は、既存の FamilyMeter「通常移動の外で座標が動いたTick」（位置の前後差。反応の経路の数え方とは独立）で、働けない子はその値を上の「子の移動」の表で読む。
- 実際の変位が旧直接一歩の歩幅を超える Tick が多いのは、通常移動の既存の力学（前の速度の慣性×0.84・目標へ押す力・間合いの力）が反応の力に重なるため。向かう反応で「縮まらなかった」Tick も同じ（目標へ押す力が反応の点と別の向きなら、本人の目標が勝つ。目標は書き換えていない）。因果の割り振りは未分離で、値は調整していない。

### 通訳（追随・案内・選択）：情報の根拠別

| シード | 種族 | 通訳を頼る関係が続いたTick | 本人の脅威の情報 あり／なし | 旧・全体の門なら寄っていた（今は寄らない） | 知覚中の通訳へ | 保持している場所（最後に見た場所）へ | 情報なし非反応 | 止まる距離の内 | 到着時不在（追尾しない） | 保持している場所と今の位置が違った 件／平均／最大（m） | 違った距離の分布 80m以下以外：300/1000/2000/2000超 | 案内 通訳を頼っていた／知覚していない | 選択 知覚中／知覚外 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | highlander | 286 | 55／231 | 231 | 11 | 9 | 30 | 5 | 4 | 13／642／836 | 1/12/0/0 | 0／0 | 2／2 |
| 2000 | highlander | 1401 | 218／1183 | 1183 | 36 | 98 | 33 | 45 | 24 | 55／201／753 | 35/10/0/0 | 4／2 | 14／0 |
| 3000 | highlander | 571 | 49／522 | 522 | 3 | 40 | 0 | 6 | 3 | 43／537／621 | 2/41/0/0 | 1／1 | 4／0 |

- 「知覚外の現在位置を使った」件は、コード上 0（寄る先は followInterpreter の `personFix` が返す、知覚中の通訳の位置か本人の見えたものの記憶の最後に見た場所だけ。知覚外の通訳の座標を読むのは、保持している場所との差を数える測定のためだけ）。
- 全体の門（世界に脅威が1体でもいる間は寄る）は外した：旧 followInterpreters は呼び出しごと削除済み（構造確認 D1）。本人に見えている脅威も記録の場所もなければ寄らない。
- 通訳の「そばにいる」判定（interpreterNear）と通訳を頼む候補（betterSpeakerNear）も、いま知覚している者だけ（既存の視界 sightReach の「人」）。通訳の実際の生死・位置は、知覚しているときだけ。
- 0 件の列は、その実行で通らなかった経路（未検証）。構造確認 socialRemainderStructureCheck.ts A1〜A7 は強制した状態での確認で、実走の事例ではない。

### 社会側の脅威知覚：既存の視界の定義（見晴らし・霧）への接続（threatSee の内で見えた／見えなかった）

| シード | 対象 | 候補になった組（延べTick） | threatSee の内で見えた | threatSee の内だが見えなかった（霧のみ／見晴らし（窪地）のみ／霧と見晴らし） | threatSee の外だが見晴らしで見えた／その最大距離（m） | 見えなかった脅威がいた人（延べTick） | その Tick の反応 | 音・振動で知る種族の注記（見えなかった Tick） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 山の民 | 70875 | 0 | 0 | 249／125 | 312 | 反応なし（見えず、記録もない） 199、記録の場所へ（逃走） 91、記録はあるが行動条件の外・着いて見えなかった 19、記録の場所へ（防衛） 3 | 0 |
| 1000 | 海の民 | 429211 | 0 | 0 | 4／81 | 0 | 0 | 0 |
| 2000 | 山の民 | 95931 | 0 | 0 | 291／124 | 593 | 反応なし（見えず、記録もない） 419、記録の場所へ（逃走） 127、記録はあるが行動条件の外・着いて見えなかった 47 | 0 |
| 2000 | 海の民 | 573736 | 0 | 0 | 3／82 | 0 | 0 | 0 |
| 3000 | 山の民 | 86096 | 0 | 0 | 203／127 | 697 | 反応なし（見えず、記録もない） 491、記録の場所へ（逃走） 149、記録はあるが行動条件の外・着いて見えなかった 52、記録の場所へ（防衛） 5 | 0 |
| 3000 | 海の民 | 442503 | 0 | 0 | 1／80 | 0 | 0 | 0 |
| 4242 | 山の民 | 92793 | 0 | 0 | 107／123 | 496 | 反応なし（見えず、記録もない） 375、記録の場所へ（逃走） 88、記録はあるが行動条件の外・着いて見えなかった 30、記録の場所へ（防衛） 3 | 0 |
| 4242 | 海の民 | 453902 | 0 | 0 | 3／81 | 0 | 0 | 0 |

- 接続したもの：見晴らし（vantageAt。窪地で縮み、高所で伸びる）と霧（本人の目のぼやけ eyeFade × 本人と相手の間の霧 mistBetween）。どちらも既存の定義で、新しい半径・確率・値は置いていない。見える距離の土台は threatSee 80m のまま。目撃の記憶を作る側（InformationSituations.perceiveThreats）も同じ定義。
- 見えなかった脅威には、その現在位置へ向かう反応・逃げる反応をしない。本人の記録の場所・目撃の記憶・噂の反応は別に残り、上の表の「その Tick の反応」に出る（記録の場所へ／反応なし）。
- 「threatSee の外だが見晴らしで見えた」は、高い見晴らしで見える距離が threatSee を越えた分（既存の見晴らしの定義の結果）。
- 未接続（コード上の事実）：遮蔽（Occlusion.shadeOf）は相手の高さ（SEEN_SIZE の tall）が要るが、脅威にはその定義がない。測定専用の参考として、人の高さを当てた場合に遮られた組を数える（比較 ON の実行だけ。判断に不使用。上の「見えた組のうち…遮られる」の欄）。音・振動（耳 ear）は脅威の音の大きさの定義がないため脅威の知覚には接続していない（海の民は音・振動で知る種族だが、目の定義だけで見える。上の注記欄）。脅威に新しい高さ・音の値を作ることはしていない。

### 未接続・残したもの（コード上の事実）

- 社会側の脅威反応・通訳以外の、座標への直接の書き込み（今回は触っていない。社会側の脅威反応ではない）：FateAndMortalityProcessor（a.y=0.86／0.14）、CaveIns（閉じ込めの位置固定）、WorldProcesses（誕生時の子の位置＝母の実際の位置）、PlayerCharacters（手動操作）、SocietySystem の依頼の物（エージェントではない）。
- 反応は目標を書き換えず力として足すだけなので、本人の目標が反応の点と別の向きなら、目標が勝つ Tick がある（上の「縮まらなかった」）。本人の身体・生理・環境の優先は通常移動のまま効く。反応と目標を調停する新しい仕組みは作っていない。
- 通常移動の慣性（前の速度×0.84）により、反応の点を越えて行き過ぎる Tick がある（構造確認 4 の事例で、記録の場所へ向かって通り過ぎる距離を測った）。これは通常移動の既存の力学で、値は調整していない。
- 通訳の位置を探す・通訳の側から寄る・通訳の仕組みの新設はしていない。通訳を頼む関係の保持（interpreterId・interpreterUntil）は本人が持つもので、相手の現在位置を意味しない。
- 脅威の側（巣・縄張り・出撃・出現の動機）、「最後に知覚した場所」の記憶の新設、居合わせの関係記憶・旧友・抱っこ・同行・護送・子守・遊び・学校、新生児の満腹70・受胎距離・住まい材と疲労・moveIn 全体、取引台帳の継承、familyNeed・childHungry、gestationRate、buyFood・receiveCharity の届く距離、実体への在席、MacroTick の産業集計、固定の職場、biome、第2段階・第3段階：今回の範囲外で触っていない。
- 測定専用の走査の残り：ThreatPerceptionMeter.omniscientAction（反応しなかった個体ごとに全脅威を見る旧い判定の比較）、ThreatSideMeter の全体の集まり／最も富んだ蓄えの再計算、視界の遮蔽の参考。すべて比較 ON の時だけ（METER_COMPARE=0 の実行では走らない）。判断に使う走査ではなく、判断の側は空間の区切り（nearbyAgents）で候補を絞る。processThreats 内の `state.agents.filter(isPrey)`（人間の一覧を作る）と、通訳の id から本人を引く `state.agents.find` は、判断の側に残る一覧・id の検索（相手の位置の全体走査ではない。通訳の位置は知覚の判定の後でしか使わない）。

## 居合わせの関係記憶と、抱っこ・同行・護送・子守り（今回の追加修正）

### カウンタの定義（増やす場所）。表の列名はカウンタの名前（src/engine/CopresenceMeter.ts）と同じ

- 知覚：既存の視界の定義 InterpreterSense.perceivesPerson（space/Sight.sightReach の「人」：見晴らし・霧・間の地面と建物の遮蔽・種族の目と耳）。新しい半径・確率・閾値は置いていない。
- 「居合わせ:蓄積:<経路>:…」：AgentInteraction.applyAgentInteractionsAndMovement の個体対のループ（既存の空間索引 agentGrid.candidates の候補）で、既存の距離条件（伴侶形成の距離 0.085k・影響圏）と既存の条件を満たした組ごとに1回。知覚できた時だけ蓄積（addBondProgress・partnerStrainStep）を呼ぶ。【実走】
- 「居合わせ:接触:<経路>」：Relations.noteContact の呼び出し箇所ごと（InformationPropagation.utter の話し手・仲介者、RecordedMedia.readRecords の書き手）。会話は既存の声の届く範囲（様式ごとの距離・霧・風・水）で聞き取れた時だけ（今回は変えていない）。【実走】
- 「居合わせ:期待:<制度>:<誰>:…」：InstitutionExpectation.noteInterpretation（通訳の利用者）・noteTrialOutcome（裁きの当人）・trialWitnesses（裁きの目撃者）・Languages.witnessesOf（通訳の目撃者）で、担い手（通訳・裁き手）を知覚できたか。【実走】
- 「居合わせ:信頼:噂の脅威の確かめ:…」：SpeakerTrust.processTrustChecks。噂の場所の threatSee の内に来た人が、噂の脅威を既存の脅威の視界（ThreatPerception.threatSightReach）で知覚できたか。「旧（距離だけ）なら裏付けていたが…」は比較のための件数。【実走】
- 「居合わせ:最後に見た場所の更新:…」：MateBonds.addBondProgress。「居合わせ:見えているか（seenById）:…」：Attention.seenById（注意対象・伴侶・意識の主の再会の判断に使う）。「旧（距離だけ）なら現在位置を使っていた」は、見える距離の内だが知覚できなかった件。【実走】
- 「居合わせ:接近:…」：AgentInteraction の W の引力・注意対象への接近の候補で、注意対象か、いまの最強の候補を置き換える相手にだけ知覚を確かめた件数（全候補の件数ではない）。【実走】
- 「同行:伴侶の接近維持:…」：AgentInteraction で伴侶が調べる箱の内にいた Tick ごと。【実走】
- 「同行:隊商:<役>:…」：CaravanCompany.followCaravan（SocietySystem.moveCaravans が隊商を進めた後、隊の者1人1回）。「保持している場所と隊商の今の位置の差」は測定のためだけに隊商の位置を読む。「率いる者と隊商の距離」は隊商（自分の速さで進む）と率いる者の距離。【実走】
- 「居合わせ:未変更:…」：今回変えていない経路の事実（人型の山の民の全個体走査・免許の予期）を数えるだけ。【実走】
- 構造確認（強制した状態）は scripts/emergence/copresenceStructureCheck.ts（E〜I）。実走の件数とは別。

### 関係・接触の蓄積（情報源別。居合わせ:蓄積:／居合わせ:接触:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 伴侶形成の蓄積（意識直後の異種）:知覚できた相手と積んだ | 19731 |
| 2000 | 伴侶形成の蓄積（意識直後の異種）:知覚できた相手と積んだ | 16949 |
| 3000 | 伴侶形成の蓄積（意識直後の異種）:知覚できた相手と積んだ | 17286 |
| 4242 | 伴侶形成の蓄積（意識直後の異種）:知覚できた相手と積んだ | 20548 |
| 3000 | 伴侶形成の蓄積（意識直後の異種）:距離内だが知覚できず積まなかった | 1 |
| 4242 | 伴侶形成の蓄積（意識直後の異種）:距離内だが知覚できず積まなかった | 1 |

### 接触記憶へ入った経路（居合わせ:接触:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 会話で聞き取れた話し手（声の届く範囲） | 164271 |
| 2000 | 会話で聞き取れた話し手（声の届く範囲） | 161305 |
| 3000 | 会話で聞き取れた話し手（声の届く範囲） | 148403 |
| 4242 | 会話で聞き取れた話し手（声の届く範囲） | 168726 |
| 1000 | 記録の書き手（記録を読んだ） | 589 |
| 2000 | 記録の書き手（記録を読んだ） | 538 |
| 3000 | 記録の書き手（記録を読んだ） | 561 |
| 4242 | 記録の書き手（記録を読んだ） | 540 |

### 期待（制度予期）の蓄積（居合わせ:期待:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 裁き:当人:担い手を知覚できず積まなかった | 9 |
| 2000 | 裁き:当人:担い手を知覚できず積まなかった | 5 |
| 3000 | 裁き:当人:担い手を知覚できず積まなかった | 18 |
| 4242 | 裁き:当人:担い手を知覚できず積まなかった | 7 |
| 3000 | 裁き:当人:担い手を知覚できて積んだ | 4 |
| 1000 | 裁き:目撃者:担い手を知覚できて積んだ | 50 |
| 2000 | 裁き:目撃者:担い手を知覚できて積んだ | 65 |
| 3000 | 裁き:目撃者:担い手を知覚できて積んだ | 72 |
| 4242 | 裁き:目撃者:担い手を知覚できて積んだ | 17 |

### 信頼（居合わせ:信頼:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 噂の脅威の確かめ:脅威を知覚できた（裏付け） | 1 |
| 2000 | 噂の脅威の確かめ:脅威を知覚できた（裏付け） | 5 |
| 1000 | 噂の脅威の確かめ:脅威を知覚できなかった（外れ） | 34 |
| 2000 | 噂の脅威の確かめ:脅威を知覚できなかった（外れ） | 49 |
| 3000 | 噂の脅威の確かめ:脅威を知覚できなかった（外れ） | 44 |
| 4242 | 噂の脅威の確かめ:脅威を知覚できなかった（外れ） | 30 |

### 再会・最後に見た場所（居合わせ:見えているか／最後に見た場所の更新／接近）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | （seenById）:山の民:旧（距離だけ）なら現在位置を使っていた | 72 |
| 2000 | （seenById）:山の民:旧（距離だけ）なら現在位置を使っていた | 51 |
| 3000 | （seenById）:山の民:旧（距離だけ）なら現在位置を使っていた | 55 |
| 4242 | （seenById）:山の民:旧（距離だけ）なら現在位置を使っていた | 76 |
| 1000 | （seenById）:山の民:知覚できた（今の位置を使う） | 8728 |
| 2000 | （seenById）:山の民:知覚できた（今の位置を使う） | 6748 |
| 3000 | （seenById）:山の民:知覚できた（今の位置を使う） | 7664 |
| 4242 | （seenById）:山の民:知覚できた（今の位置を使う） | 8659 |
| 1000 | （seenById）:山の民:見える距離の内だが知覚できず（最後に見た場所を使う） | 72 |
| 2000 | （seenById）:山の民:見える距離の内だが知覚できず（最後に見た場所を使う） | 51 |
| 3000 | （seenById）:山の民:見える距離の内だが知覚できず（最後に見た場所を使う） | 55 |
| 4242 | （seenById）:山の民:見える距離の内だが知覚できず（最後に見た場所を使う） | 76 |
| 1000 | （seenById）:山の民:見える距離の内にいない（最後に見た場所を使う） | 117805 |
| 2000 | （seenById）:山の民:見える距離の内にいない（最後に見た場所を使う） | 98766 |
| 3000 | （seenById）:山の民:見える距離の内にいない（最後に見た場所を使う） | 116562 |
| 4242 | （seenById）:山の民:見える距離の内にいない（最後に見た場所を使う） | 128104 |
| 1000 | （seenById）:海の民:知覚できた（今の位置を使う） | 10444 |
| 2000 | （seenById）:海の民:知覚できた（今の位置を使う） | 8305 |
| 3000 | （seenById）:海の民:知覚できた（今の位置を使う） | 8392 |
| 4242 | （seenById）:海の民:知覚できた（今の位置を使う） | 10418 |
| 1000 | （seenById）:海の民:見える距離の内にいない（最後に見た場所を使う） | 133464 |
| 2000 | （seenById）:海の民:見える距離の内にいない（最後に見た場所を使う） | 112847 |
| 3000 | （seenById）:海の民:見える距離の内にいない（最後に見た場所を使う） | 111640 |
| 4242 | （seenById）:海の民:見える距離の内にいない（最後に見た場所を使う） | 136840 |

### 最後に見た場所の更新

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 知覚できて更新した | 19731 |
| 2000 | 知覚できて更新した | 16949 |
| 3000 | 知覚できて更新した | 17286 |
| 4242 | 知覚できて更新した | 20548 |

### 接近の候補の知覚

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 山の民:一般の引力:知覚できた候補 | 86 |
| 2000 | 山の民:一般の引力:知覚できた候補 | 12 |
| 3000 | 山の民:一般の引力:知覚できた候補 | 47 |
| 4242 | 山の民:一般の引力:知覚できた候補 | 612 |
| 4242 | 山の民:一般の引力:見える距離の内だが知覚できず候補にしなかった | 1 |
| 1000 | 海の民:一般の引力:知覚できた候補 | 284771 |
| 2000 | 海の民:一般の引力:知覚できた候補 | 287308 |
| 3000 | 海の民:一般の引力:知覚できた候補 | 292849 |
| 4242 | 海の民:一般の引力:知覚できた候補 | 303473 |

### 同行：伴侶の接近維持

- 実走0件（未検証）

### 同行・護送：隊商

- 実走0件（未検証）

### 今回変えていない経路の事実（居合わせ:未変更:）

- 実走0件（未検証）

### 抱っこ・同行・護送・子守り・遊び・学校：経路の有無（コード上の事実）

| 項目 | コード上の経路 | 知覚中の件数 | 最後に見た場所までの件数 | 直接座標書き込み | 通常移動の制約を越えた件数 |
| --- | --- | --- | --- | --- | --- |
| 抱っこ | 経路なし（子を抱える・運ぶ処理はない。働けない子は留まる目標と通常移動で動く） | 経路なし | 経路なし | 経路なし | 経路なし |
| 同行（伴侶の接近維持） | AgentInteraction の伴侶の接近維持 | 0 | 0（最後に見た場所へは引かない。伴侶の最後に見た場所への帰りは既存の目標の側：山の民・海の民の mateX/mateY・bondX/bondY） | 0（構造確認 I1） | 0（速度へ力を足すだけ。歩みは通常移動） |
| 同行（隊商を率いる者） | SocietySystem.moveCaravans → CaravanCompany.followCaravan | 0 | 0 | 0（構造確認 I1。務めの行き先だけを書く） | 0（歩みは通常移動） |
| 護送（隊商の護衛：守りの契約・依頼） | 同上 | 0 | 0 | 0（構造確認 I1） | 0（歩みは通常移動） |
| 子守り | 経路なし（親以外が子を見守る・預かる処理はない。親の夜の帰還は FamilyReturn の通常目標で、今回は触っていない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 遊び | 経路なし | 経路なし | 経路なし | 経路なし | 経路なし |
| 学校 | 経路なし（data の伝承文に「遊び・育児」の記事はあるが、シミュレーションの処理はない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 抱っこ | 経路なし（子を抱える・運ぶ処理はない。働けない子は留まる目標と通常移動で動く） | 経路なし | 経路なし | 経路なし | 経路なし |
| 同行（伴侶の接近維持） | AgentInteraction の伴侶の接近維持 | 0 | 0（最後に見た場所へは引かない。伴侶の最後に見た場所への帰りは既存の目標の側：山の民・海の民の mateX/mateY・bondX/bondY） | 0（構造確認 I1） | 0（速度へ力を足すだけ。歩みは通常移動） |
| 同行（隊商を率いる者） | SocietySystem.moveCaravans → CaravanCompany.followCaravan | 0 | 0 | 0（構造確認 I1。務めの行き先だけを書く） | 0（歩みは通常移動） |
| 護送（隊商の護衛：守りの契約・依頼） | 同上 | 0 | 0 | 0（構造確認 I1） | 0（歩みは通常移動） |
| 子守り | 経路なし（親以外が子を見守る・預かる処理はない。親の夜の帰還は FamilyReturn の通常目標で、今回は触っていない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 遊び | 経路なし | 経路なし | 経路なし | 経路なし | 経路なし |
| 学校 | 経路なし（data の伝承文に「遊び・育児」の記事はあるが、シミュレーションの処理はない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 抱っこ | 経路なし（子を抱える・運ぶ処理はない。働けない子は留まる目標と通常移動で動く） | 経路なし | 経路なし | 経路なし | 経路なし |
| 同行（伴侶の接近維持） | AgentInteraction の伴侶の接近維持 | 0 | 0（最後に見た場所へは引かない。伴侶の最後に見た場所への帰りは既存の目標の側：山の民・海の民の mateX/mateY・bondX/bondY） | 0（構造確認 I1） | 0（速度へ力を足すだけ。歩みは通常移動） |
| 同行（隊商を率いる者） | SocietySystem.moveCaravans → CaravanCompany.followCaravan | 0 | 0 | 0（構造確認 I1。務めの行き先だけを書く） | 0（歩みは通常移動） |
| 護送（隊商の護衛：守りの契約・依頼） | 同上 | 0 | 0 | 0（構造確認 I1） | 0（歩みは通常移動） |
| 子守り | 経路なし（親以外が子を見守る・預かる処理はない。親の夜の帰還は FamilyReturn の通常目標で、今回は触っていない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 遊び | 経路なし | 経路なし | 経路なし | 経路なし | 経路なし |
| 学校 | 経路なし（data の伝承文に「遊び・育児」の記事はあるが、シミュレーションの処理はない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 抱っこ | 経路なし（子を抱える・運ぶ処理はない。働けない子は留まる目標と通常移動で動く） | 経路なし | 経路なし | 経路なし | 経路なし |
| 同行（伴侶の接近維持） | AgentInteraction の伴侶の接近維持 | 0 | 0（最後に見た場所へは引かない。伴侶の最後に見た場所への帰りは既存の目標の側：山の民・海の民の mateX/mateY・bondX/bondY） | 0（構造確認 I1） | 0（速度へ力を足すだけ。歩みは通常移動） |
| 同行（隊商を率いる者） | SocietySystem.moveCaravans → CaravanCompany.followCaravan | 0 | 0 | 0（構造確認 I1。務めの行き先だけを書く） | 0（歩みは通常移動） |
| 護送（隊商の護衛：守りの契約・依頼） | 同上 | 0 | 0 | 0（構造確認 I1） | 0（歩みは通常移動） |
| 子守り | 経路なし（親以外が子を見守る・預かる処理はない。親の夜の帰還は FamilyReturn の通常目標で、今回は触っていない） | 経路なし | 経路なし | 経路なし | 経路なし |
| 遊び | 経路なし | 経路なし | 経路なし | 経路なし | 経路なし |
| 学校 | 経路なし（data の伝承文に「遊び・育児」の記事はあるが、シミュレーションの処理はない） | 経路なし | 経路なし | 経路なし | 経路なし |

- 「通常移動の制約を越えた件数」は、該当の経路が個体の座標・速度の上限・生理を書き換えるコードを持たないことによる0（構造確認 I1 のソース検査）。実際の変位を通常移動の上限と突き合わせる測定は置いていない（未測定）。

### 人口・出生・伴侶・懐胎・脅威（終了時と実行全体。数字は合否にしない）

| シード | 人間/山/海（終了時） | 人間の最多 | 出生（Family） | 混血出生 | 人間同士の出生 | 伴侶の組（終了時） | gestationTimer>0 の個体（終了時・種族別） | 脅威の数（終了時） | 文明紀の終わり |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/34/71 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 |
| 2000 | 0/34/70 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 |
| 3000 | 0/33/74 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 |
| 4242 | 0/35/74 | 0 | 0 | 0 | 0 | 0 | 0 | 18 | 0 |

- 死因は上の「人口・出生・死因・施設」の表。

## 知覚・記憶に閉じる追加修正（2026-12-19：脅威の高さ・音／共同体／親族情報／記録の W／護衛の報酬）

### カウンタの定義（増やす場所）。表のカウンタ名はコードの欄の名前そのまま

- 「知覚:<対象>:視界:…」：ThreatPerception.seenThreatsByAgent（社会の者の直接反応の前段。脅威ごとに nearbyAgents の候補×脅威の組、延べTick）で ThreatPerceptionMeter.noteSightPair が数える。目で見えた／音・振動で知った（種族別）／threatSee の内だが知覚できなかった（原因：遮蔽:地面・遮蔽:建物・霧のみ・見晴らし（窪地）のみ・霧と見晴らし）。【実走】
- 「知覚:<対象>:反応先:…」：ThreatReaction.reactToSeen が反応の点を置くたび（向かう・逃げる）。知覚した脅威（目／音）の位置か。「知覚外の現在位置（使用）」はコード上の経路がない。【実走】
- 「知覚:<対象>:視界:見えなかった脅威（threatSee の内）がいた人:…」：ThreatReaction.reactToThreats で、知覚した脅威がない人のその Tick の反応（記録の場所へ／反応なし）。【実走】
- 「共同体:…」：CommunityPatterns.processCommunities（本人の見直しの日）。加入・誘い（相手の出どころ＝知覚した相手が接触の記憶にいたか）、加入の候補（既存の距離 deedSee×0.6 の内で知覚できたか）、離脱（根拠別）、離脱の判定（仲間の居場所の知り方の延べ人数）、比較（測定のみ。旧の判定＝構成員の現在位置の平均と食い違った件数。比較の測定 on の時だけ）。【実走】
- 「親族:<経路>:<読み方>」：KinReadMeter.noteKinRead を各経路の関数で呼ぶ（Carrying.sourceFor・SelfProvision.pickSpot・Exposure.processClothingCare（親の住まい・子の衣）・BaseBuilding（担い手・計画の終わり）・Family.readyToLeave・Languages.processLanguages）。【実走】
- 「記録:書き手のW:…」：RecordedMedia.readRecords で noteContact を呼ぶたび。書き手の今の W を id で引く経路はコードにない。【実走】
- 「護衛:報酬:…」：SocietySystem.finishCaravan で護衛の依頼（taken）があった隊商ごと（CaravanCompany.noteEscortPay）。【実走】
- 構造確認（強制した状態）は scripts/emergence/perceptionClosureStructureCheck.ts（J〜N）。実走の件数とは別。

### 脅威知覚：目・音・振動・遮蔽・霧と見晴らし（知覚:<対象>:視界:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:見晴らし（窪地）のみ | 105 |
| 2000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:見晴らし（窪地）のみ | 214 |
| 3000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:見晴らし（窪地）のみ | 182 |
| 4242 | 山の民:視界:threatSee の内だが知覚できなかった:原因:見晴らし（窪地）のみ | 263 |
| 1000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧と見晴らし | 78 |
| 2000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧と見晴らし | 148 |
| 3000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧と見晴らし | 145 |
| 4242 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧と見晴らし | 141 |
| 1000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧のみ | 232 |
| 2000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧のみ | 431 |
| 3000 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧のみ | 466 |
| 4242 | 山の民:視界:threatSee の内だが知覚できなかった:原因:霧のみ | 271 |
| 1000 | 山の民:視界:threatSee の内だが知覚できなかった:種族:山の民 | 415 |
| 2000 | 山の民:視界:threatSee の内だが知覚できなかった:種族:山の民 | 793 |
| 3000 | 山の民:視界:threatSee の内だが知覚できなかった:種族:山の民 | 793 |
| 4242 | 山の民:視界:threatSee の内だが知覚できなかった:種族:山の民 | 675 |
| 1000 | 山の民:視界:threatSee の内だが知覚できなかった（延べTick） | 415 |
| 2000 | 山の民:視界:threatSee の内だが知覚できなかった（延べTick） | 793 |
| 3000 | 山の民:視界:threatSee の内だが知覚できなかった（延べTick） | 793 |
| 4242 | 山の民:視界:threatSee の内だが知覚できなかった（延べTick） | 675 |
| 1000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:山の民（延べTick） | 8 |
| 2000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:山の民（延べTick） | 11 |
| 3000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:山の民（延べTick） | 7 |
| 4242 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:山の民（延べTick） | 8 |
| 1000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:山の民（延べTick） | 20 |
| 2000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:山の民（延べTick） | 2 |
| 3000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:山の民（延べTick） | 3 |
| 4242 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:山の民（延べTick） | 1 |
| 1000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:山の民（延べTick） | 115 |
| 2000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:山の民（延べTick） | 169 |
| 3000 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:山の民（延べTick） | 145 |
| 4242 | 山の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:山の民（延べTick） | 105 |
| 1000 | 山の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 249 |
| 2000 | 山の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 291 |
| 3000 | 山の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 203 |
| 4242 | 山の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 107 |
| 1000 | 山の民:視界:threatSee の外で見えた距離の最大（m） | 125.4 |
| 2000 | 山の民:視界:threatSee の外で見えた距離の最大（m） | 124.4 |
| 3000 | 山の民:視界:threatSee の外で見えた距離の最大（m） | 127.3 |
| 4242 | 山の民:視界:threatSee の外で見えた距離の最大（m） | 123.2 |
| 1000 | 山の民:視界:候補になった組（延べTick） | 70875 |
| 2000 | 山の民:視界:候補になった組（延べTick） | 95931 |
| 3000 | 山の民:視界:候補になった組（延べTick） | 86096 |
| 4242 | 山の民:視界:候補になった組（延べTick） | 92793 |
| 1000 | 山の民:視界:目で見えた（延べTick） | 1427 |
| 2000 | 山の民:視界:目で見えた（延べTick） | 1993 |
| 3000 | 山の民:視界:目で見えた（延べTick） | 1645 |
| 4242 | 山の民:視界:目で見えた（延べTick） | 1230 |
| 1000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:反応なし（見えず、記録もない） | 199 |
| 2000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:反応なし（見えず、記録もない） | 419 |
| 3000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:反応なし（見えず、記録もない） | 491 |
| 4242 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:反応なし（見えず、記録もない） | 375 |
| 1000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（逃走） | 91 |
| 2000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（逃走） | 127 |
| 3000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（逃走） | 149 |
| 4242 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（逃走） | 88 |
| 1000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（防衛） | 3 |
| 3000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（防衛） | 5 |
| 4242 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録の場所へ（防衛） | 3 |
| 1000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録はあるが行動条件の外・着いて見えなかった | 19 |
| 2000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録はあるが行動条件の外・着いて見えなかった | 47 |
| 3000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録はあるが行動条件の外・着いて見えなかった | 52 |
| 4242 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:その Tick の反応:記録はあるが行動条件の外・着いて見えなかった | 30 |
| 1000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:延べTick | 312 |
| 2000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:延べTick | 593 |
| 3000 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:延べTick | 697 |
| 4242 | 山の民:視界:見えなかった脅威（threatSee の内）がいた人:延べTick | 496 |
| 1000 | 山の民:視界:音・振動で知った:山の民（延べTick） | 152 |
| 2000 | 山の民:視界:音・振動で知った:山の民（延べTick） | 186 |
| 3000 | 山の民:視界:音・振動で知った:山の民（延べTick） | 163 |
| 4242 | 山の民:視界:音・振動で知った:山の民（延べTick） | 123 |
| 1000 | 山の民:視界:音・振動で知った距離の最大（m）:山の民 | 86.4 |
| 2000 | 山の民:視界:音・振動で知った距離の最大（m）:山の民 | 84.5 |
| 3000 | 山の民:視界:音・振動で知った距離の最大（m）:山の民 | 84.8 |
| 4242 | 山の民:視界:音・振動で知った距離の最大（m）:山の民 | 86.8 |
| 1000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:海の民（延べTick） | 2 |
| 2000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:海の民（延べTick） | 7 |
| 3000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:海の民（延べTick） | 6 |
| 4242 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:見晴らし（窪地）のみ:海の民（延べTick） | 3 |
| 1000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:海の民（延べTick） | 5 |
| 2000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:海の民（延べTick） | 4 |
| 3000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:海の民（延べTick） | 3 |
| 4242 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧と見晴らし:海の民（延べTick） | 1 |
| 1000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:海の民（延べTick） | 656 |
| 2000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:海の民（延べTick） | 834 |
| 3000 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:海の民（延べTick） | 668 |
| 4242 | 海の民:視界:threatSee の内で目では見えず音・振動で知った:目で見えなかった原因:霧のみ:海の民（延べTick） | 591 |
| 1000 | 海の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 4 |
| 2000 | 海の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 3 |
| 3000 | 海の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 1 |
| 4242 | 海の民:視界:threatSee の外だが見晴らしで見えた（延べTick） | 3 |
| 1000 | 海の民:視界:threatSee の外で見えた距離の最大（m） | 80.6 |
| 2000 | 海の民:視界:threatSee の外で見えた距離の最大（m） | 82.2 |
| 3000 | 海の民:視界:threatSee の外で見えた距離の最大（m） | 80.3 |
| 4242 | 海の民:視界:threatSee の外で見えた距離の最大（m） | 80.8 |
| 1000 | 海の民:視界:候補になった組（延べTick） | 429211 |
| 2000 | 海の民:視界:候補になった組（延べTick） | 573736 |
| 3000 | 海の民:視界:候補になった組（延べTick） | 442503 |
| 4242 | 海の民:視界:候補になった組（延べTick） | 453902 |
| 1000 | 海の民:視界:目で見えた（延べTick） | 12754 |
| 2000 | 海の民:視界:目で見えた（延べTick） | 16916 |
| 3000 | 海の民:視界:目で見えた（延べTick） | 11149 |
| 4242 | 海の民:視界:目で見えた（延べTick） | 10179 |
| 1000 | 海の民:視界:音・振動で知った:海の民（延べTick） | 142600 |
| 2000 | 海の民:視界:音・振動で知った:海の民（延べTick） | 170814 |
| 3000 | 海の民:視界:音・振動で知った:海の民（延べTick） | 130163 |
| 4242 | 海の民:視界:音・振動で知った:海の民（延べTick） | 125649 |
| 1000 | 海の民:視界:音・振動で知った距離の最大（m）:海の民 | 800.0 |
| 2000 | 海の民:視界:音・振動で知った距離の最大（m）:海の民 | 799.8 |
| 3000 | 海の民:視界:音・振動で知った距離の最大（m）:海の民 | 799.8 |
| 4242 | 海の民:視界:音・振動で知った距離の最大（m）:海の民 | 800.0 |

### 脅威知覚：反応先（知覚:<対象>:反応先:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 山の民:反応先:目で見えている脅威の位置 | 789 |
| 2000 | 山の民:反応先:目で見えている脅威の位置 | 1104 |
| 3000 | 山の民:反応先:目で見えている脅威の位置 | 908 |
| 4242 | 山の民:反応先:目で見えている脅威の位置 | 684 |
| 1000 | 山の民:反応先:音・振動で知った脅威の位置 | 98 |
| 2000 | 山の民:反応先:音・振動で知った脅威の位置 | 104 |
| 3000 | 山の民:反応先:音・振動で知った脅威の位置 | 96 |
| 4242 | 山の民:反応先:音・振動で知った脅威の位置 | 68 |
| 1000 | 海の民:反応先:目で見えている脅威の位置 | 5635 |
| 2000 | 海の民:反応先:目で見えている脅威の位置 | 6581 |
| 3000 | 海の民:反応先:目で見えている脅威の位置 | 4346 |
| 4242 | 海の民:反応先:目で見えている脅威の位置 | 4300 |
| 1000 | 海の民:反応先:音・振動で知った脅威の位置 | 66725 |
| 2000 | 海の民:反応先:音・振動で知った脅威の位置 | 89968 |
| 3000 | 海の民:反応先:音・振動で知った脅威の位置 | 65796 |
| 4242 | 海の民:反応先:音・振動で知った脅威の位置 | 58298 |

### 共同体：加入・誘い・離脱（共同体:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶あり） | 279 |
| 2000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶あり） | 276 |
| 3000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶あり） | 244 |
| 4242 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶あり） | 254 |
| 1000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶なし） | 612 |
| 2000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶なし） | 631 |
| 3000 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶なし） | 607 |
| 4242 | 加入:既存の共同体に加わった:知覚した相手（接触の記憶なし） | 667 |
| 1000 | 加入:芽を立てた:知覚した相手（接触の記憶あり） | 464 |
| 2000 | 加入:芽を立てた:知覚した相手（接触の記憶あり） | 429 |
| 3000 | 加入:芽を立てた:知覚した相手（接触の記憶あり） | 477 |
| 4242 | 加入:芽を立てた:知覚した相手（接触の記憶あり） | 428 |
| 1000 | 加入:芽を立てた:知覚した相手（接触の記憶なし） | 1114 |
| 2000 | 加入:芽を立てた:知覚した相手（接触の記憶なし） | 986 |
| 3000 | 加入:芽を立てた:知覚した相手（接触の記憶なし） | 1016 |
| 4242 | 加入:芽を立てた:知覚した相手（接触の記憶なし） | 1017 |
| 1000 | 加入の候補:知覚できた | 57183 |
| 2000 | 加入の候補:知覚できた | 58482 |
| 3000 | 加入の候補:知覚できた | 53678 |
| 4242 | 加入の候補:知覚できた | 57951 |
| 1000 | 加入の候補:距離内だが知覚できず候補にしなかった | 49 |
| 2000 | 加入の候補:距離内だが知覚できず候補にしなかった | 26 |
| 3000 | 加入の候補:距離内だが知覚できず候補にしなかった | 36 |
| 4242 | 加入の候補:距離内だが知覚できず候補にしなかった | 19 |
| 1000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら留まっていたが今は離れた | 837 |
| 2000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら留まっていたが今は離れた | 793 |
| 3000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら留まっていたが今は離れた | 772 |
| 4242 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら留まっていたが今は離れた | 788 |
| 1000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら離れていたが今は留まった | 2384 |
| 2000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら離れていたが今は留まった | 3083 |
| 3000 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら離れていたが今は留まった | 2481 |
| 4242 | 比較（測定のみ）:旧（構成員の現在位置の平均）なら離れていたが今は留まった | 2794 |
| 1000 | 誘い:知覚した相手（接触の記憶あり） | 234 |
| 2000 | 誘い:知覚した相手（接触の記憶あり） | 246 |
| 3000 | 誘い:知覚した相手（接触の記憶あり） | 270 |
| 4242 | 誘い:知覚した相手（接触の記憶あり） | 280 |
| 1000 | 誘い:知覚した相手（接触の記憶なし） | 656 |
| 2000 | 誘い:知覚した相手（接触の記憶なし） | 802 |
| 3000 | 誘い:知覚した相手（接触の記憶なし） | 668 |
| 4242 | 誘い:知覚した相手（接触の記憶なし） | 759 |
| 1000 | 離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない） | 376 |
| 2000 | 離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない） | 377 |
| 3000 | 離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない） | 340 |
| 4242 | 離脱:仲間の居場所を一人も知らない（知覚も最後に見た場所もない） | 358 |
| 1000 | 離脱:目的が変わり斥力が上回った（そばで知覚した仲間） | 1 |
| 2000 | 離脱:目的が変わり斥力が上回った（そばで知覚した仲間） | 5 |
| 3000 | 離脱:目的が変わり斥力が上回った（そばで知覚した仲間） | 2 |
| 4242 | 離脱:目的が変わり斥力が上回った（そばで知覚した仲間） | 3 |
| 1000 | 離脱:知っている仲間の居場所がすべて遠い（知覚・最後に見た場所） | 2206 |
| 2000 | 離脱:知っている仲間の居場所がすべて遠い（知覚・最後に見た場所） | 2153 |
| 3000 | 離脱:知っている仲間の居場所がすべて遠い（知覚・最後に見た場所） | 2103 |
| 4242 | 離脱:知っている仲間の居場所がすべて遠い（知覚・最後に見た場所） | 2145 |
| 1000 | 離脱の判定:仲間の居場所:最後に見た場所（延べ人） | 7973 |
| 2000 | 離脱の判定:仲間の居場所:最後に見た場所（延べ人） | 10052 |
| 3000 | 離脱の判定:仲間の居場所:最後に見た場所（延べ人） | 9017 |
| 4242 | 離脱の判定:仲間の居場所:最後に見た場所（延べ人） | 8830 |
| 1000 | 離脱の判定:仲間の居場所:知らない（延べ人） | 8529 |
| 2000 | 離脱の判定:仲間の居場所:知らない（延べ人） | 20464 |
| 3000 | 離脱の判定:仲間の居場所:知らない（延べ人） | 11693 |
| 4242 | 離脱の判定:仲間の居場所:知らない（延べ人） | 11180 |
| 1000 | 離脱の判定:仲間の居場所:知覚（延べ人） | 24552 |
| 2000 | 離脱の判定:仲間の居場所:知覚（延べ人） | 31899 |
| 3000 | 離脱の判定:仲間の居場所:知覚（延べ人） | 27452 |
| 4242 | 離脱の判定:仲間の居場所:知覚（延べ人） | 28491 |
| 1000 | 離脱の判定:見直し | 16684 |
| 2000 | 離脱の判定:見直し | 17861 |
| 3000 | 離脱の判定:見直し | 16757 |
| 4242 | 離脱の判定:見直し | 17894 |

### 親族情報の読み取り（親族:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | Exposure:親の住まいがあるか（自分の住まいを建てる）:読まなかった | 3821 |
| 2000 | Exposure:親の住まいがあるか（自分の住まいを建てる）:読まなかった | 3609 |
| 3000 | Exposure:親の住まいがあるか（自分の住まいを建てる）:読まなかった | 3753 |
| 4242 | Exposure:親の住まいがあるか（自分の住まいを建てる）:読まなかった | 3962 |
| 1000 | Languages:同居の言葉の学び:保持 | 592 |
| 2000 | Languages:同居の言葉の学び:保持 | 563 |
| 3000 | Languages:同居の言葉の学び:保持 | 578 |
| 4242 | Languages:同居の言葉の学び:保持 | 625 |
| 1000 | Languages:同居の言葉の学び:読まなかった | 6178 |
| 2000 | Languages:同居の言葉の学び:読まなかった | 5979 |
| 3000 | Languages:同居の言葉の学び:読まなかった | 6163 |
| 4242 | Languages:同居の言葉の学び:読まなかった | 6126 |

### 記録の書き手の W（記録:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 書き手のW:記録に残る書いた時点のW | 589 |
| 2000 | 書き手のW:記録に残る書いた時点のW | 538 |
| 3000 | 書き手のW:記録に残る書いた時点のW | 561 |
| 4242 | 書き手のW:記録に残る書いた時点のW | 540 |

### 護衛の報酬（護衛:）

- 実走0件（未検証）

### 隊商の同行・護送（同行:隊商:）

- 実走0件（未検証）

### 人口・出生・死因・伴侶・懐胎・脅威（終了時と実行全体。数字は合否にしない）

| シード | 人間/山/海（終了時） | 人間の最多 | 出生（Family） | 混血出生 | 人間同士の出生 | 伴侶の組（終了時） | gestationTimer>0 の個体（終了時・種族別） | 脅威の数（終了時） | 文明紀の終わり | 人間の死因 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/34/71 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 |
| 2000 | 0/34/70 | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 |
| 3000 | 0/33/74 | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 |
| 4242 | 0/35/74 | 0 | 0 | 0 | 0 | 0 | 0 | 18 | 0 | 0 |

## 第1段階の追加修正（2026-12-20：人型の知覚／測定の漏れ／経済・産業の一巡りと職場）

### カウンタの定義（増やす場所）。表のカウンタ名はコードの欄の名前そのまま

- 「人型:行き先:…」：AgentBehavior.behaveNascentHighlander（人型の分岐）が毎 Tick、行き先を決めた後に HumanoidMeter.noteHumanoidGoal で1つ数える（知覚できた海の民／最後に見た場所／潮珀の結節／徘徊）。「知覚外の現在位置を使った」は、目標にした海の民を perceivesPerson で確かめ直して知覚していなかった時だけ増える（経路上は0になる）。【実走】
- 「人型:主:…」：意識が満ちて awareOf を覚えた時に HumanoidMeter.noteHumanoidMaster が数える（海の民なら、その時に知覚していたか）。【実走】
- 「漏れ:交渉の引き金:…」：TradeLedger.processLedgers が本人（個人）・住人の覚えの合計（領域）から引き金を引くと決めた時（LeakMeter.noteLeak）。traceTrigger は数えるだけで戻り値はない。【実走】
- 「漏れ:拠点づくり:老い:…」：BaseBuilding.advanceBasePlan で本人の体（AgeRest.headingToRest）が老いの線を越えていた時。【実走】
- 「漏れ:拾った物の物語:…」：WorldObjects.pickUpObjects で拾った時、何から物語のある物として語ったか。年代記の chronicleId は判断に読まず、chronicleId があるのに語らなかった件を測定でだけ数える。【実走】
- 「漏れ:自立欲の食事:…」：Desires.forageForSelf（海・山の民）で feedSelf の戻り値（本人が食べた量）で分岐した時。【実走】
- 「産業:一巡りを仕上げた（本人の働いたティックから）:<職>」：IndustrySupplyChainEngine.processEcologyAndSupply の毎 Tick の部分で、本人がその Tick に仕事場で働き workedTicks が一巡り分（4）に達した時（WorkSettlement.closeRound）。【実走】
- 「産業:一巡り:読んだ情報:…」：同じ時に、その職の仕上げが読む入力を職ごとに数える（WorkSettlement.noteSettleInputs。コードの入力の分類）。【実走】
- 「産業:世界側:…」：03f97be で置き換えていなかった世界側の処理（土地の開発度の更新・土地ごとの労働力の合算）の実行回数。2026-12-20 その2 で両方の経路を外したので、この欄は出ない（下の「土地の開発度と労働力の合算・分け前」の節）。
- 「職場:…」：HumanBehavior の昼の職場の決め方（野の仕事は WorkSettlement.fieldSpot、集まり場・工房・見回りは HumanBehavior で数える）と、野の仕事の場所の覚え（WorkSettlement.noteFieldYield）。延べ Tick。【実走】
- 構造確認（強制した状態）は scripts/emergence/stage1EconomyStructureCheck.ts（P・Q・R）。実走の件数とは別。

### 人型の山の民：行き先と主（人型:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 主:海の民:知覚した相手 | 45 |
| 2000 | 主:海の民:知覚した相手 | 41 |
| 3000 | 主:海の民:知覚した相手 | 57 |
| 4242 | 主:海の民:知覚した相手 | 45 |
| 1000 | 主:海の民:知覚していない相手 | 実走0件（未検証） |
| 2000 | 主:海の民:知覚していない相手 | 実走0件（未検証） |
| 3000 | 主:海の民:知覚していない相手 | 実走0件（未検証） |
| 4242 | 主:海の民:知覚していない相手 | 実走0件（未検証） |
| 1000 | 主:潮珀の結節（場所） | 559 |
| 2000 | 主:潮珀の結節（場所） | 557 |
| 3000 | 主:潮珀の結節（場所） | 549 |
| 4242 | 主:潮珀の結節（場所） | 561 |
| 1000 | 行き先:徘徊に落ちた（既存の行き先） | 1750 |
| 2000 | 行き先:徘徊に落ちた（既存の行き先） | 1992 |
| 3000 | 行き先:徘徊に落ちた（既存の行き先） | 2357 |
| 4242 | 行き先:徘徊に落ちた（既存の行き先） | 1523 |
| 1000 | 行き先:最後に見た場所へ向かった | 6 |
| 2000 | 行き先:最後に見た場所へ向かった | 3 |
| 3000 | 行き先:最後に見た場所へ向かった | 1 |
| 4242 | 行き先:最後に見た場所へ向かった | 5 |
| 1000 | 行き先:潮珀の結節（場所。今回は変更なし）を目標にした | 18158 |
| 2000 | 行き先:潮珀の結節（場所。今回は変更なし）を目標にした | 18084 |
| 3000 | 行き先:潮珀の結節（場所。今回は変更なし）を目標にした | 17493 |
| 4242 | 行き先:潮珀の結節（場所。今回は変更なし）を目標にした | 17925 |
| 1000 | 行き先:知覚できた海の民を目標にした | 2493 |
| 2000 | 行き先:知覚できた海の民を目標にした | 2369 |
| 3000 | 行き先:知覚できた海の民を目標にした | 3255 |
| 4242 | 行き先:知覚できた海の民を目標にした | 2859 |
| 1000 | 行き先:知覚外の現在位置を使った | 実走0件（未検証） |
| 2000 | 行き先:知覚外の現在位置を使った | 実走0件（未検証） |
| 3000 | 行き先:知覚外の現在位置を使った | 実走0件（未検証） |
| 4242 | 行き先:知覚外の現在位置を使った | 実走0件（未検証） |

### 測定の漏れ4経路：判断が何から決めたか（漏れ:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 交渉の引き金:個人:本人の覚えから引いた | 実走0件（未検証） |
| 2000 | 交渉の引き金:個人:本人の覚えから引いた | 実走0件（未検証） |
| 3000 | 交渉の引き金:個人:本人の覚えから引いた | 実走0件（未検証） |
| 4242 | 交渉の引き金:個人:本人の覚えから引いた | 実走0件（未検証） |
| 1000 | 交渉の引き金:領域:住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない） | 実走0件（未検証） |
| 2000 | 交渉の引き金:領域:住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない） | 実走0件（未検証） |
| 3000 | 交渉の引き金:領域:住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない） | 実走0件（未検証） |
| 4242 | 交渉の引き金:領域:住人の覚えの合計から引いた（領域の合計は A-経済17。今回は置き換えていない） | 実走0件（未検証） |
| 1000 | 拠点づくり:老い:本人の体（AgeRest.headingToRest）から動けないとした | 実走0件（未検証） |
| 2000 | 拠点づくり:老い:本人の体（AgeRest.headingToRest）から動けないとした | 実走0件（未検証） |
| 3000 | 拠点づくり:老い:本人の体（AgeRest.headingToRest）から動けないとした | 実走0件（未検証） |
| 4242 | 拠点づくり:老い:本人の体（AgeRest.headingToRest）から動けないとした | 実走0件（未検証） |
| 1000 | 拾った物の物語:名声（renownOf）だけ | 実走0件（未検証） |
| 2000 | 拾った物の物語:名声（renownOf）だけ | 実走0件（未検証） |
| 3000 | 拾った物の物語:名声（renownOf）だけ | 実走0件（未検証） |
| 4242 | 拾った物の物語:名声（renownOf）だけ | 実走0件（未検証） |
| 1000 | 拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした | 実走0件（未検証） |
| 2000 | 拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした | 実走0件（未検証） |
| 3000 | 拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした | 実走0件（未検証） |
| 4242 | 拾った物の物語:年代記に記された物だが、本人が覚えておらず名声もなく、物語なしとした | 実走0件（未検証） |
| 1000 | 拾った物の物語:拾った本人が物語を覚えていた | 実走0件（未検証） |
| 2000 | 拾った物の物語:拾った本人が物語を覚えていた | 実走0件（未検証） |
| 3000 | 拾った物の物語:拾った本人が物語を覚えていた | 実走0件（未検証） |
| 4242 | 拾った物の物語:拾った本人が物語を覚えていた | 実走0件（未検証） |
| 1000 | 拾った物の物語:物語のない物として語った | 実走0件（未検証） |
| 2000 | 拾った物の物語:物語のない物として語った | 実走0件（未検証） |
| 3000 | 拾った物の物語:物語のない物として語った | 実走0件（未検証） |
| 4242 | 拾った物の物語:物語のない物として語った | 実走0件（未検証） |
| 1000 | 自立欲の食事:本人が食べた量で分岐:食べた | 274 |
| 2000 | 自立欲の食事:本人が食べた量で分岐:食べた | 294 |
| 3000 | 自立欲の食事:本人が食べた量で分岐:食べた | 287 |
| 4242 | 自立欲の食事:本人が食べた量で分岐:食べた | 288 |
| 1000 | 自立欲の食事:本人が食べた量で分岐:食べなかった | 57 |
| 2000 | 自立欲の食事:本人が食べた量で分岐:食べなかった | 53 |
| 3000 | 自立欲の食事:本人が食べた量で分岐:食べなかった | 59 |
| 4242 | 自立欲の食事:本人が食べた量で分岐:食べなかった | 50 |

### 経済・産業：本人の一巡りと、置き換えていない世界側の処理（産業:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 一巡り:読んだ情報:その職の一巡りの仕上げはない（数えるだけ） | 114 |
| 2000 | 一巡り:読んだ情報:その職の一巡りの仕上げはない（数えるだけ） | 88 |
| 3000 | 一巡り:読んだ情報:その職の一巡りの仕上げはない（数えるだけ） | 98 |
| 4242 | 一巡り:読んだ情報:その職の一巡りの仕上げはない（数えるだけ） | 86 |
| 1000 | 一巡り:読んだ情報:手元の原料（本人の持ち物） | 107 |
| 2000 | 一巡り:読んだ情報:手元の原料（本人の持ち物） | 64 |
| 3000 | 一巡り:読んだ情報:手元の原料（本人の持ち物） | 118 |
| 4242 | 一巡り:読んだ情報:手元の原料（本人の持ち物） | 92 |
| 1000 | 一巡り:読んだ情報:本人の働いたティック（本人の状態） | 221 |
| 2000 | 一巡り:読んだ情報:本人の働いたティック（本人の状態） | 152 |
| 3000 | 一巡り:読んだ情報:本人の働いたティック（本人の状態） | 216 |
| 4242 | 一巡り:読んだ情報:本人の働いたティック（本人の状態） | 178 |
| 1000 | 一巡りを仕上げた（本人の働いたティックから）:miner | 40 |
| 2000 | 一巡りを仕上げた（本人の働いたティックから）:miner | 7 |
| 3000 | 一巡りを仕上げた（本人の働いたティックから）:miner | 23 |
| 4242 | 一巡りを仕上げた（本人の働いたティックから）:miner | 3 |
| 1000 | 一巡りを仕上げた（本人の働いたティックから）:minter | 107 |
| 2000 | 一巡りを仕上げた（本人の働いたティックから）:minter | 64 |
| 3000 | 一巡りを仕上げた（本人の働いたティックから）:minter | 118 |
| 4242 | 一巡りを仕上げた（本人の働いたティックから）:minter | 92 |
| 1000 | 一巡りを仕上げた（本人の働いたティックから）:salt_scraper | 74 |
| 2000 | 一巡りを仕上げた（本人の働いたティックから）:salt_scraper | 81 |
| 3000 | 一巡りを仕上げた（本人の働いたティックから）:salt_scraper | 75 |
| 4242 | 一巡りを仕上げた（本人の働いたティックから）:salt_scraper | 83 |

### 職場の決め方と野の仕事の場所の覚え（職場:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 工房:住まい | 3874 |
| 2000 | 工房:住まい | 2593 |
| 3000 | 工房:住まい | 3516 |
| 4242 | 工房:住まい | 3102 |
| 1000 | 工房:本人が覚えている工房 | 実走0件（未検証） |
| 2000 | 工房:本人が覚えている工房 | 実走0件（未検証） |
| 3000 | 工房:本人が覚えている工房 | 実走0件（未検証） |
| 4242 | 工房:本人が覚えている工房 | 実走0件（未検証） |
| 1000 | 昼の集まり場（職場でない日常）:集まり場 | 実走0件（未検証） |
| 2000 | 昼の集まり場（職場でない日常）:集まり場 | 実走0件（未検証） |
| 3000 | 昼の集まり場（職場でない日常）:集まり場 | 実走0件（未検証） |
| 4242 | 昼の集まり場（職場でない日常）:集まり場 | 実走0件（未検証） |
| 1000 | 見回り:住まい | 実走0件（未検証） |
| 2000 | 見回り:住まい | 実走0件（未検証） |
| 3000 | 見回り:住まい | 実走0件（未検証） |
| 4242 | 見回り:住まい | 実走0件（未検証） |
| 1000 | 見回り:本人が覚えている場所 | 実走0件（未検証） |
| 2000 | 見回り:本人が覚えている場所 | 実走0件（未検証） |
| 3000 | 見回り:本人が覚えている場所 | 実走0件（未検証） |
| 4242 | 見回り:本人が覚えている場所 | 実走0件（未検証） |
| 1000 | 酒場・語り・番頭:集まり場 | 実走0件（未検証） |
| 2000 | 酒場・語り・番頭:集まり場 | 実走0件（未検証） |
| 3000 | 酒場・語り・番頭:集まり場 | 実走0件（未検証） |
| 4242 | 酒場・語り・番頭:集まり場 | 実走0件（未検証） |
| 1000 | 野の仕事:基点（住まいのx・職の帯域） | 実走0件（未検証） |
| 2000 | 野の仕事:基点（住まいのx・職の帯域） | 実走0件（未検証） |
| 3000 | 野の仕事:基点（住まいのx・職の帯域） | 4 |
| 4242 | 野の仕事:基点（住まいのx・職の帯域） | 実走0件（未検証） |
| 1000 | 野の仕事:本人が獲れた場所の覚え | 実走0件（未検証） |
| 2000 | 野の仕事:本人が獲れた場所の覚え | 実走0件（未検証） |
| 3000 | 野の仕事:本人が獲れた場所の覚え | 実走0件（未検証） |
| 4242 | 野の仕事:本人が獲れた場所の覚え | 実走0件（未検証） |
| 1000 | 野の仕事:獲れず場所を忘れた | 実走0件（未検証） |
| 2000 | 野の仕事:獲れず場所を忘れた | 実走0件（未検証） |
| 3000 | 野の仕事:獲れず場所を忘れた | 実走0件（未検証） |
| 4242 | 野の仕事:獲れず場所を忘れた | 実走0件（未検証） |
| 1000 | 野の仕事:獲れて場所を覚えた | 実走0件（未検証） |
| 2000 | 野の仕事:獲れて場所を覚えた | 実走0件（未検証） |
| 3000 | 野の仕事:獲れて場所を覚えた | 実走0件（未検証） |
| 4242 | 野の仕事:獲れて場所を覚えた | 実走0件（未検証） |

### 仕事・売上・交換（終了時と実行全体。数字は合否にしない）

| シード | 職（終了時の人数） | 技能の対価あり（計） | 市の反復 | 商人が交換した | 商人の交換相手なし | 保存の同意 | 一巡り（WorkReturns） |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | minter 4、salt_scraper 16 | 119 | 568 | 0 | 0 | 0 | 1651 |
| 2000 | salt_scraper 16、minter 8 | 72 | 237 | 0 | 0 | 0 | 2163 |
| 3000 | salt_scraper 17、fisher_hunter 2、minter 5 | 140 | 663 | 0 | 0 | 0 | 1787 |
| 4242 | fisher_hunter 1、salt_scraper 17、minter 7 | 94 | 435 | 0 | 0 | 0 | 1637 |

## 土地の開発度と労働力の合算・分け前（2026-12-20 その2）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「世界が労働力を合算した」「世界が式で分け前を配った」：数える場所はない。以前の経路（JobAssignment.countJobLabor、IndustrySupplyChainEngine.updateDevelopment・deliverWorkerFood の landLabor／perLand／cultivated÷合計・漁の 1/(1+土地の漁師/10)）をコードから外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/landShareStructureCheck.ts の L1・L2。ソース）。【構造確認】
- 「土地:本人の働いた分と区画の残りから取り分が決まった:<職>」：LandPlots.workPlot。IndustrySupplyChainEngine.deliverWorkerFood で、人間の養殖・畑・牧畜の本人が仕事場で働き、supplyProgress が一巡した時に1つ。取り分＝本人のいる区画の残りの実り×(1−exp(−本人の人日×3.25／区画の上限'))。【実走】
- 「土地:取り分0（区画の残りが尽きていた・働いた分0）:<職>」「土地:取り分の量（計）:<職>」：同じ時に、取り分が0だった件数と取り分の合計量。【実走】
- 「土地:本人の働きが区画の開発度に積み上がった:<aqua|farm>」：同じ時に、本人の人日×0.012 が本人のいる区画の開発度に足されて増えた件数（満ちていて増えなければ「積み上がらなかった」）。【実走】
- 「土地:放置の間に区画の開発度が荒れた（区画の時計で読んだ時）」：LandPlots.readPlot。区画を読んだ時に、最後に働かれた後の放置の分（0.01／1生活日）で開発度が下がった件数。世界が全区画を回す処理はない。【実走】
- 「土地:漁:本人の人日で野生から獲った（土地の漁師の合算なし）」：deliverWorkerFood の fisher_hunter の一巡り。漁の量は本人の人日×3.55 を harvestWildFood へ渡し、野生の群れの減りだけで決まる。【実走】
- 「産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots）」：養殖の本人が一巡りを仕上げた時（潮珀）。WorkSettlement.noteSettleInputs。【実走】
- 取り分を「相手との接触・取引・記録」から決める経路は、今回置いていない（取り分は本人の人日と区画の残りだけ。取った後の売り買い・渡しは既存の経路）。
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/landShareStructureCheck.ts（L）。

### 土地の取り分と開発度（土地:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界が労働力を合算した | 0（経路なし。構造確認 L1） |
| 1000 | 世界が式で分け前を配った | 0（経路なし。構造確認 L2） |
| 1000 | 放置の間に区画の開発度が荒れた（区画の時計で読んだ時） | 実走0件（未検証） |
| 1000 | 本人の働いた分と区画の残りから取り分が決まった:aquaculturist | 実走0件（未検証） |
| 1000 | 本人の働いた分と区画の残りから取り分が決まった:farmer | 実走0件（未検証） |
| 1000 | 本人の働いた分と区画の残りから取り分が決まった:herder | 実走0件（未検証） |
| 1000 | 本人の働きが区画の開発度に積み上がった:aqua | 実走0件（未検証） |
| 1000 | 本人の働きが区画の開発度に積み上がった:farm | 実走0件（未検証） |
| 1000 | 漁:本人の人日で野生から獲った（土地の漁師の合算なし） | 実走0件（未検証） |
| 1000 | 産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots） | 実走0件（未検証） |
| 2000 | 世界が労働力を合算した | 0（経路なし。構造確認 L1） |
| 2000 | 世界が式で分け前を配った | 0（経路なし。構造確認 L2） |
| 2000 | 放置の間に区画の開発度が荒れた（区画の時計で読んだ時） | 実走0件（未検証） |
| 2000 | 本人の働いた分と区画の残りから取り分が決まった:aquaculturist | 実走0件（未検証） |
| 2000 | 本人の働いた分と区画の残りから取り分が決まった:farmer | 実走0件（未検証） |
| 2000 | 本人の働いた分と区画の残りから取り分が決まった:herder | 実走0件（未検証） |
| 2000 | 本人の働きが区画の開発度に積み上がった:aqua | 実走0件（未検証） |
| 2000 | 本人の働きが区画の開発度に積み上がった:farm | 実走0件（未検証） |
| 2000 | 漁:本人の人日で野生から獲った（土地の漁師の合算なし） | 実走0件（未検証） |
| 2000 | 産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots） | 実走0件（未検証） |
| 3000 | 世界が労働力を合算した | 0（経路なし。構造確認 L1） |
| 3000 | 世界が式で分け前を配った | 0（経路なし。構造確認 L2） |
| 3000 | 放置の間に区画の開発度が荒れた（区画の時計で読んだ時） | 実走0件（未検証） |
| 3000 | 本人の働いた分と区画の残りから取り分が決まった:aquaculturist | 実走0件（未検証） |
| 3000 | 本人の働いた分と区画の残りから取り分が決まった:farmer | 実走0件（未検証） |
| 3000 | 本人の働いた分と区画の残りから取り分が決まった:herder | 実走0件（未検証） |
| 3000 | 本人の働きが区画の開発度に積み上がった:aqua | 実走0件（未検証） |
| 3000 | 本人の働きが区画の開発度に積み上がった:farm | 実走0件（未検証） |
| 3000 | 漁:本人の人日で野生から獲った（土地の漁師の合算なし） | 実走0件（未検証） |
| 3000 | 産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots） | 実走0件（未検証） |
| 4242 | 世界が労働力を合算した | 0（経路なし。構造確認 L1） |
| 4242 | 世界が式で分け前を配った | 0（経路なし。構造確認 L2） |
| 4242 | 放置の間に区画の開発度が荒れた（区画の時計で読んだ時） | 実走0件（未検証） |
| 4242 | 本人の働いた分と区画の残りから取り分が決まった:aquaculturist | 実走0件（未検証） |
| 4242 | 本人の働いた分と区画の残りから取り分が決まった:farmer | 実走0件（未検証） |
| 4242 | 本人の働いた分と区画の残りから取り分が決まった:herder | 実走0件（未検証） |
| 4242 | 本人の働きが区画の開発度に積み上がった:aqua | 実走0件（未検証） |
| 4242 | 本人の働きが区画の開発度に積み上がった:farm | 実走0件（未検証） |
| 4242 | 漁:本人の人日で野生から獲った（土地の漁師の合算なし） | 実走0件（未検証） |
| 4242 | 産業:一巡り:読んだ情報:本人のいる区画の開発度（区画の土地の状態。LandPlots） | 実走0件（未検証） |

### 終了時の区画の状態（LandPlots.summarizePlots。最後の文明紀の生態系の区画）

| シード | 種類 | 働かれたことのある区画 | 開発度の最大 | 開発度の平均 |
| --- | --- | --- | --- | --- |
| 1000 | なし | 0 | n/a | n/a |
| 2000 | なし | 0 | n/a | n/a |
| 3000 | なし | 0 | n/a | n/a |
| 4242 | なし | 0 | n/a | n/a |

## tick%40 の一斉減衰の置き換え（2026-12-20 その3）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「世界の合図（tick%40）で進んだ」：数える場所はない。以前の経路（FoodMarket.isSavingsDayBoundary＝tick%40==0 の settleSavingsDay、Trade.processUnsold の tick%40==0、TradeLedger.processLedgers の tick%40==17 の recentObs×0.9・stress×0.95）をコードから外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/ownDayDecayStructureCheck.ts の D1・D2・D4・D6）。【構造確認】
- 「減衰:貯蓄の日の締め:本人の日の区切りで締めた」：PopulationCarryingCapacity.processFoodConsumptionAndRegime の人間の食卓の繰り返しの中で、OwnDay.isOwnDayBoundary（本人の age が 40 の倍数）の時に settleSavingsDay を呼んだ件数。【実走】
- 「減衰:言い値の覚え:本人の日の区切りで下げた（売れ残り）」「…上げた（売り切れ）」：Trade.processUnsold で、本人の日の区切りに品ごとに priceSeen を ×0.95／×1.03 した件数（品ごとに1）。【実走】
- 「減衰:取引の覚え:覚え自身の経過で薄れた（読む・書く時）」「減衰:取引の覚え:薄れた1生活日の数（計）」：TradeLedger.fadeEntry。覚えを読む・書く時に、置かれてから（fadedTick 起点）丸1生活日以上経っていて recentObs か stress が0でなかった件数と、進めた日数の計。【実走】
- 「…（世界の tick%40 の境目と同じティックだった）」：上の各件のうち、そのティックが以前の世界の合図の位相（貯蓄・言い値は tick%40==0、取引の覚えは tick%40==17）と同じだった件数。創始の世代は tick 0 に生まれていて本人の age と世界の tick が一致するため、本人の日の区切りが世界の境目と重なる。取引の覚えは processLedgers（tick%40==17 の交渉の引き金の見直し。今回の範囲外で残る）が読む時に薄れが進むことがある。どちらも進む量は本人・覚え自身の経過で決まる。【実走】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/ownDayDecayStructureCheck.ts（D）。

### 減衰の項目ごとの件数（減衰:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界の合図（tick%40）で進んだ | 0（経路なし。構造確認 D1・D2・D4・D6） |
| 1000 | 取引の覚え:薄れた1生活日の数（計） | 731 |
| 1000 | 取引の覚え:薄れた1生活日の数（計）（世界の tick%40 の境目と同じティックだった） | 718 |
| 1000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時） | 728 |
| 1000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時）（世界の tick%40 の境目と同じティックだった） | 715 |
| 1000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ） | 4101 |
| 1000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ）（世界の tick%40 の境目と同じティックだった） | 76 |
| 1000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り） | 2956 |
| 1000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り）（世界の tick%40 の境目と同じティックだった） | 345 |
| 1000 | 貯蓄の日の締め:本人の日の区切りで締めた | 実走0件（未検証） |
| 2000 | 世界の合図（tick%40）で進んだ | 0（経路なし。構造確認 D1・D2・D4・D6） |
| 2000 | 取引の覚え:薄れた1生活日の数（計） | 242 |
| 2000 | 取引の覚え:薄れた1生活日の数（計）（世界の tick%40 の境目と同じティックだった） | 238 |
| 2000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時） | 242 |
| 2000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時）（世界の tick%40 の境目と同じティックだった） | 238 |
| 2000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ） | 1851 |
| 2000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ）（世界の tick%40 の境目と同じティックだった） | 28 |
| 2000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り） | 2852 |
| 2000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り）（世界の tick%40 の境目と同じティックだった） | 310 |
| 2000 | 貯蓄の日の締め:本人の日の区切りで締めた | 実走0件（未検証） |
| 3000 | 世界の合図（tick%40）で進んだ | 0（経路なし。構造確認 D1・D2・D4・D6） |
| 3000 | 取引の覚え:薄れた1生活日の数（計） | 419 |
| 3000 | 取引の覚え:薄れた1生活日の数（計）（世界の tick%40 の境目と同じティックだった） | 395 |
| 3000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時） | 414 |
| 3000 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時）（世界の tick%40 の境目と同じティックだった） | 395 |
| 3000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ） | 4863 |
| 3000 | 言い値の覚え:本人の日の区切りで上げた（売り切れ）（世界の tick%40 の境目と同じティックだった） | 120 |
| 3000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り） | 3059 |
| 3000 | 言い値の覚え:本人の日の区切りで下げた（売れ残り）（世界の tick%40 の境目と同じティックだった） | 293 |
| 3000 | 貯蓄の日の締め:本人の日の区切りで締めた | 実走0件（未検証） |
| 4242 | 世界の合図（tick%40）で進んだ | 0（経路なし。構造確認 D1・D2・D4・D6） |
| 4242 | 取引の覚え:薄れた1生活日の数（計） | 401 |
| 4242 | 取引の覚え:薄れた1生活日の数（計）（世界の tick%40 の境目と同じティックだった） | 384 |
| 4242 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時） | 388 |
| 4242 | 取引の覚え:覚え自身の経過で薄れた（読む・書く時）（世界の tick%40 の境目と同じティックだった） | 374 |
| 4242 | 言い値の覚え:本人の日の区切りで上げた（売り切れ） | 3294 |
| 4242 | 言い値の覚え:本人の日の区切りで上げた（売り切れ）（世界の tick%40 の境目と同じティックだった） | 59 |
| 4242 | 言い値の覚え:本人の日の区切りで下げた（売れ残り） | 2740 |
| 4242 | 言い値の覚え:本人の日の区切りで下げた（売れ残り）（世界の tick%40 の境目と同じティックだった） | 339 |
| 4242 | 貯蓄の日の締め:本人の日の区切りで締めた | 実走0件（未検証） |

## Venues の tick%40==23 の置き換え（2026-12-20 その4）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅）」：数える場所はない。以前の経路（Venues.processVenues の先頭の tick%40!==23 で戻る判定の後の一括処理）から、この4つを外したので、件数は経路なしの0。確かめは構造確認（scripts/emergence/venueOwnTimeStructureCheck.ts の V1・V2・V4b・V5・V6）。【構造確認】
- 「場所:区画:区画自身の1生活日で薄れた（×0.85）」：VenueOwnTime.fadeCellsOwn（processVenues から毎 Tick）。区画が作られた tick を起点に丸1生活日経つごとに n・sx・sy を ×0.85 した日数の計。【実走】
- 「場所:区画:薄れて消えた（区画の量が0.5未満）」：同じ fadeCellsOwn で、薄れた直後に量が 0.5 未満になって消えた区画の数。【実走】
- 「場所:営んだ人:最後に営んでから自身の経過で外れた」：同じ fadeCellsOwn で、営んだ人の覚え（最後にそこで営んだ tick）から 200 Tick（USER_MEMORY）経って外れた件数。【実走】
- 「場所:施設:最後に使われてから自身の経過で消えた」：VenueOwnTime.fadeVenuesOwn（processVenues から毎 Tick）。最後に使われてから 400 Tick（FADE_TICKS）経って消えた施設の数。【実走】
- 「場所:残した:結晶化（世界の tick%40==23 の見直しのまま）」：2026-12-20 その9 で結晶化を営んだ本人の営みの時（Venues.crystallizeBy）へ移したので、この欄を増やす場所はない（経路なし）。結晶化の件数は「社会・組織の塊の置き換え」の節の「結晶化:」の欄。【構造確認】
- 「…（世界の tick%40==23 と同じティックだった）」：上の各件のうち、そのティックが以前の世界の合図の位相 tick%40==23 と同じだった件数（VenueOwnTime.noteVenueOwn）。結晶化は必ずこの位相。【実走】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/venueOwnTimeStructureCheck.ts（V）。

### 項目ごとの件数（場所:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅） | 0（経路なし。構造確認 V1・V2・V4b・V5・V6） |
| 1000 | 区画:区画自身の1生活日で薄れた（×0.85） | 32426 |
| 1000 | 区画:区画自身の1生活日で薄れた（×0.85）（世界の tick%40==23 と同じティックだった） | 929 |
| 1000 | 区画:薄れて消えた（区画の量が0.5未満） | 2305 |
| 1000 | 区画:薄れて消えた（区画の量が0.5未満）（世界の tick%40==23 と同じティックだった） | 57 |
| 1000 | 営んだ人:最後に営んでから自身の経過で外れた | 5663 |
| 1000 | 営んだ人:最後に営んでから自身の経過で外れた（世界の tick%40==23 と同じティックだった） | 140 |
| 1000 | 施設:最後に使われてから自身の経過で消えた | 44 |
| 2000 | 世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅） | 0（経路なし。構造確認 V1・V2・V4b・V5・V6） |
| 2000 | 区画:区画自身の1生活日で薄れた（×0.85） | 32985 |
| 2000 | 区画:区画自身の1生活日で薄れた（×0.85）（世界の tick%40==23 と同じティックだった） | 550 |
| 2000 | 区画:薄れて消えた（区画の量が0.5未満） | 2092 |
| 2000 | 区画:薄れて消えた（区画の量が0.5未満）（世界の tick%40==23 と同じティックだった） | 40 |
| 2000 | 営んだ人:最後に営んでから自身の経過で外れた | 6086 |
| 2000 | 営んだ人:最後に営んでから自身の経過で外れた（世界の tick%40==23 と同じティックだった） | 124 |
| 2000 | 施設:最後に使われてから自身の経過で消えた | 34 |
| 2000 | 施設:最後に使われてから自身の経過で消えた（世界の tick%40==23 と同じティックだった） | 1 |
| 3000 | 世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅） | 0（経路なし。構造確認 V1・V2・V4b・V5・V6） |
| 3000 | 区画:区画自身の1生活日で薄れた（×0.85） | 36442 |
| 3000 | 区画:区画自身の1生活日で薄れた（×0.85）（世界の tick%40==23 と同じティックだった） | 855 |
| 3000 | 区画:薄れて消えた（区画の量が0.5未満） | 2496 |
| 3000 | 区画:薄れて消えた（区画の量が0.5未満）（世界の tick%40==23 と同じティックだった） | 52 |
| 3000 | 営んだ人:最後に営んでから自身の経過で外れた | 6447 |
| 3000 | 営んだ人:最後に営んでから自身の経過で外れた（世界の tick%40==23 と同じティックだった） | 132 |
| 3000 | 施設:最後に使われてから自身の経過で消えた | 45 |
| 3000 | 施設:最後に使われてから自身の経過で消えた（世界の tick%40==23 と同じティックだった） | 4 |
| 4242 | 世界の合図（tick%40==23）で進んだ（区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅） | 0（経路なし。構造確認 V1・V2・V4b・V5・V6） |
| 4242 | 区画:区画自身の1生活日で薄れた（×0.85） | 29524 |
| 4242 | 区画:区画自身の1生活日で薄れた（×0.85）（世界の tick%40==23 と同じティックだった） | 633 |
| 4242 | 区画:薄れて消えた（区画の量が0.5未満） | 1913 |
| 4242 | 区画:薄れて消えた（区画の量が0.5未満）（世界の tick%40==23 と同じティックだった） | 43 |
| 4242 | 営んだ人:最後に営んでから自身の経過で外れた | 5191 |
| 4242 | 営んだ人:最後に営んでから自身の経過で外れた（世界の tick%40==23 と同じティックだった） | 137 |
| 4242 | 施設:最後に使われてから自身の経過で消えた | 29 |
| 4242 | 施設:最後に使われてから自身の経過で消えた（世界の tick%40==23 と同じティックだった） | 1 |

## 商人の交換の置き換え（2026-12-20 その5）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分）」：数える場所はない。以前の経路（IndustrySupplyChainEngine.deliverWorkerFood の merchant の分岐）を外し、MerchantExchange.merchantExchange だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/merchantExchangeStructureCheck.ts の M1〜M4・M9）。【構造確認】
- 「商人:交換を試みた（一巡り）」：merchantExchange の入口（商人の仕事の一巡りが満ちた時、deliverWorkerFood から）。【実走】
- 「商人:閉じ込められていて相手に会えなかった」：商人本人が spatial.trapped。【実走】
- 「商人:見える距離（deedSee）の内だが知覚していない非人間を相手にしなかった（延べ）」：deedSee の内の非人間のうち perceivesPerson が偽だった延べ人数（基準ではこの相手も選ばれえた）。【実走】
- 「商人:知覚している相手がいなかった」：知覚した非人間が0人。【実走】
- 「商人:知覚した相手が売りに出す食料を持たなかった」：知覚した相手の sellable(food) がすべて 0.05 未満。【実走】
- 「商人:値が折り合わなかった（双方の言い値の覚えが寄った）」：Trade.settlePrice が null。【実走】
- 「商人:手持ちの塩貨で払えなかった」：払える量が0。【実走】
- 「商人:交換が成立した（本人の知覚・相手の申し出・本人の覚えから）」と、その量・塩貨：noteSeenFoodDeal まで進んだ件数。【実走】
- 「商人:監査:知覚していない相手と成立した」「商人:監査:相手が売りに出した量を超えて移した」：成立の直後に数える監査（構造上0）。欄が無ければ0。【実走の監査】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/merchantExchangeStructureCheck.ts（M）。

### 項目ごとの件数（商人:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分） | 0（経路なし。構造確認 M1〜M4・M9） |
| 1000 | 交換が成立した（本人の知覚・相手の申し出・本人の覚えから） | 実走0件（未検証） |
| 1000 | 交換を試みた（一巡り） | 実走0件（未検証） |
| 1000 | 値が折り合わなかった（双方の言い値の覚えが寄った） | 実走0件（未検証） |
| 1000 | 監査:相手が売りに出した量を超えて移した | 0 |
| 1000 | 監査:知覚していない相手と成立した | 0 |
| 1000 | 知覚した相手が売りに出す食料を持たなかった | 実走0件（未検証） |
| 1000 | 知覚している相手がいなかった | 実走0件（未検証） |
| 2000 | 世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分） | 0（経路なし。構造確認 M1〜M4・M9） |
| 2000 | 交換が成立した（本人の知覚・相手の申し出・本人の覚えから） | 実走0件（未検証） |
| 2000 | 交換を試みた（一巡り） | 実走0件（未検証） |
| 2000 | 値が折り合わなかった（双方の言い値の覚えが寄った） | 実走0件（未検証） |
| 2000 | 監査:相手が売りに出した量を超えて移した | 0 |
| 2000 | 監査:知覚していない相手と成立した | 0 |
| 2000 | 知覚した相手が売りに出す食料を持たなかった | 実走0件（未検証） |
| 2000 | 知覚している相手がいなかった | 実走0件（未検証） |
| 3000 | 世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分） | 0（経路なし。構造確認 M1〜M4・M9） |
| 3000 | 交換が成立した（本人の知覚・相手の申し出・本人の覚えから） | 実走0件（未検証） |
| 3000 | 交換を試みた（一巡り） | 実走0件（未検証） |
| 3000 | 値が折り合わなかった（双方の言い値の覚えが寄った） | 実走0件（未検証） |
| 3000 | 監査:相手が売りに出した量を超えて移した | 0 |
| 3000 | 監査:知覚していない相手と成立した | 0 |
| 3000 | 知覚した相手が売りに出す食料を持たなかった | 実走0件（未検証） |
| 3000 | 知覚している相手がいなかった | 実走0件（未検証） |
| 4242 | 世界側の決定で成立した交換（世界の全個体の走査・固定の値段 0.5・相手の蓄えの半分） | 0（経路なし。構造確認 M1〜M4・M9） |
| 4242 | 交換が成立した（本人の知覚・相手の申し出・本人の覚えから） | 実走0件（未検証） |
| 4242 | 交換を試みた（一巡り） | 実走0件（未検証） |
| 4242 | 値が折り合わなかった（双方の言い値の覚えが寄った） | 実走0件（未検証） |
| 4242 | 監査:相手が売りに出した量を超えて移した | 0 |
| 4242 | 監査:知覚していない相手と成立した | 0 |
| 4242 | 知覚した相手が売りに出す食料を持たなかった | 実走0件（未検証） |
| 4242 | 知覚している相手がいなかった | 実走0件（未検証） |

## 工房の職場の置き換え（2026-12-20 その6）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに）」：数える場所はない。HumanBehavior の workshop の分岐から venueFor と集まり場+50m を外し、WorkBench.benchFor だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/workBenchStructureCheck.ts の W1〜W3）。【構造確認】
- 「工房:仕事場を決めた:<本人が覚えている工房|住まい>（延べTick）」：workshop の分岐に入った Tick ごと（WorkBench.noteBench）。【実走】
- 「工房:仕事場に着いていた:<…>（延べTick）」：その Tick に本人が仕事場から AT_VENUE_M（60m）以内にいた。【実走】
- 「工房:仕事場に着いて働いた:<…>（延べTick）」：着いていて、材の待ち（waitingForSupply）でなく markWork が働いたことにした Tick。【実走】
- 「工房:品を作り終えた:<…>」：道具職人が品を作り終え、Venues.noteActivity（工房の営み）を記した時（WorkBench.noteBenchMade）。【実走】
- 「工房:監査:覚えていない工房を仕事場にした」「工房:監査:住まいから通える距離の外の工房を仕事場にした」：noteBench の監査（構造上0）。欄が無ければ0。【実走の監査】
- 「工房:（測定のみ）以前の式なら:<住まいから通える工房（知覚を問わない）|集まり場+50m|住まい>／今:<…>（延べTick）」：比べるためだけに以前の式（venueFor ?? 集まり場+50m ?? 住まい）を計算し、今の仕事場の種類と組にして数える。集まり場は gatherPlace を呼ばず（呼ぶと gatherPlace の毎ティックの使い回しの順が変わるため）、住む生きた領域の中心を直接読む。住む領域が廃れていた時は位置を求めない。判断へは戻さない。【実走・測定のみ】
- 「工房:（測定のみ）働いたが、以前の式の仕事場の位置を測定で求めなかった（未分離）:<…>（延べTick）」：上の廃れた領域の場合に働いた Tick。以前の式の内か外かを分けていない。【実走・測定のみ】
- 「工房:（測定のみ）通える距離に工房があるが本人は覚えていない（延べTick）」：以前の式なら工房を使えたが、本人は見て覚えていない Tick。【実走・測定のみ】
- 「工房:（測定のみ）以前の式の仕事場の外で、本人の営みで働いた:<…>（延べTick）」：働いた Tick のうち、以前の式の仕事場から 60m の外だった Tick（式の範囲外だが本人の営みで使えた）。【実走・測定のみ】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/workBenchStructureCheck.ts（W）。

### 項目ごとの件数（工房:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに） | 0（経路なし。構造確認 W1〜W3） |
| 1000 | 仕事場に着いていた:住まい（延べTick） | 552 |
| 1000 | 仕事場に着いて働いた:住まい（延べTick） | 552 |
| 1000 | 仕事場に着いて働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 1000 | 仕事場を決めた:住まい（延べTick） | 3874 |
| 1000 | 仕事場を決めた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 1000 | 品を作り終えた:住まい | 実走0件（未検証） |
| 1000 | 品を作り終えた:本人が覚えている工房 | 実走0件（未検証） |
| 1000 | 監査:住まいから通える距離の外の工房を仕事場にした | 0 |
| 1000 | 監査:覚えていない工房を仕事場にした | 0 |
| 1000 | （測定のみ）以前の式なら:住まい／今:住まい（延べTick） | 402 |
| 1000 | （測定のみ）以前の式なら:集まり場+50m／今:住まい（延べTick） | 3472 |
| 1000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:住まい（延べTick） | 387 |
| 1000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 2000 | 式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに） | 0（経路なし。構造確認 W1〜W3） |
| 2000 | 仕事場に着いていた:住まい（延べTick） | 329 |
| 2000 | 仕事場に着いて働いた:住まい（延べTick） | 329 |
| 2000 | 仕事場に着いて働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 2000 | 仕事場を決めた:住まい（延べTick） | 2593 |
| 2000 | 仕事場を決めた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 2000 | 品を作り終えた:住まい | 実走0件（未検証） |
| 2000 | 品を作り終えた:本人が覚えている工房 | 実走0件（未検証） |
| 2000 | 監査:住まいから通える距離の外の工房を仕事場にした | 0 |
| 2000 | 監査:覚えていない工房を仕事場にした | 0 |
| 2000 | （測定のみ）以前の式なら:住まい／今:住まい（延べTick） | 78 |
| 2000 | （測定のみ）以前の式なら:集まり場+50m／今:住まい（延べTick） | 2515 |
| 2000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:住まい（延べTick） | 215 |
| 2000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 3000 | 式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに） | 0（経路なし。構造確認 W1〜W3） |
| 3000 | 仕事場に着いていた:住まい（延べTick） | 584 |
| 3000 | 仕事場に着いて働いた:住まい（延べTick） | 583 |
| 3000 | 仕事場に着いて働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 3000 | 仕事場を決めた:住まい（延べTick） | 3516 |
| 3000 | 仕事場を決めた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 3000 | 品を作り終えた:住まい | 実走0件（未検証） |
| 3000 | 品を作り終えた:本人が覚えている工房 | 実走0件（未検証） |
| 3000 | 監査:住まいから通える距離の外の工房を仕事場にした | 0 |
| 3000 | 監査:覚えていない工房を仕事場にした | 0 |
| 3000 | （測定のみ）以前の式なら:住まい／今:住まい（延べTick） | 62 |
| 3000 | （測定のみ）以前の式なら:集まり場+50m／今:住まい（延べTick） | 3454 |
| 3000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:住まい（延べTick） | 466 |
| 3000 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 4242 | 式で範囲・使用が決まった（集まり場+50m／住まいから通える工房を知覚なしに） | 0（経路なし。構造確認 W1〜W3） |
| 4242 | 仕事場に着いていた:住まい（延べTick） | 469 |
| 4242 | 仕事場に着いて働いた:住まい（延べTick） | 469 |
| 4242 | 仕事場に着いて働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 4242 | 仕事場を決めた:住まい（延べTick） | 3102 |
| 4242 | 仕事場を決めた:本人が覚えている工房（延べTick） | 実走0件（未検証） |
| 4242 | 品を作り終えた:住まい | 実走0件（未検証） |
| 4242 | 品を作り終えた:本人が覚えている工房 | 実走0件（未検証） |
| 4242 | 監査:住まいから通える距離の外の工房を仕事場にした | 0 |
| 4242 | 監査:覚えていない工房を仕事場にした | 0 |
| 4242 | （測定のみ）以前の式なら:住まい／今:住まい（延べTick） | 184 |
| 4242 | （測定のみ）以前の式なら:集まり場+50m／今:住まい（延べTick） | 2918 |
| 4242 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:住まい（延べTick） | 265 |
| 4242 | （測定のみ）以前の式の仕事場の外で、本人の営みで働いた:本人が覚えている工房（延べTick） | 実走0件（未検証） |

## 見回りの置き換え（2026-12-20 その7）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「式で行き先・順序が決まった（集まり場±sin(tick)×400m）」：数える場所はない。HumanBehavior の patrol の分岐から gatherPlace と sin(tick) の式を外し、Patrol.patrolAim だけを呼ぶので、件数は経路なしの0。確かめは構造確認（scripts/emergence/patrolStructureCheck.ts の P1・P2）。【構造確認】
- 「見回り:行き先を決めた:<本人が覚えている場所|住まい（受け持ちに覚えている場所なし）>（延べTick）」：patrol の分岐に入った Tick ごと（Patrol.notePatrol）。【実走】
- 「見回り:行き先の種類（本人の覚え）:<kind>（延べTick）」：行き先にした覚えの種類（本人がそうだと思っている種類）。【実走】
- 「見回り:行き先を決めた理由:<見てからいちばん長い|着いて確かめてからいちばん長い>（延べTick）」：選んだ場所の「確かめた時」が、見た時（記憶の tick）か、着いた時（patrolled）か。【実走】
- 「見回り:着いて確かめた（件）」：行き先から AT_VENUE_M（60m）以内にいて、本人の patrolled に記した Tick（Patrol.patrolArrive）。【実走】
- 「見回り:監査:覚えていない場所を行き先にした」「見回り:監査:受け持ち（住まいから通える距離）の外を行き先にした」「見回り:監査:行き先が本人の記憶の位置と違う」：notePatrol の監査（構造上0。最後の欄は、知覚していない場所の今の状態を参照した件数にあたる）。欄が無ければ0。【実走の監査】
- 「見回り:（測定のみ）行き先の今の実物:<記憶どおり|位置が記憶と違う|今は一覧に無い|見誤った種類のまま|集まり（比べない）>（延べTick）」：測定のためだけに Sight の見る対象の一覧（scene）を鍵で引いて比べる。判断へは戻さない。【実走・測定のみ】
- 「職場:見回り:<本人が覚えている場所|住まい>」：HumanBehavior の同じ分岐の bumpFamily（これまでの「職場:」の欄の続き）。【実走】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/patrolStructureCheck.ts（P）。

### 項目ごとの件数（見回り:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 式で行き先・順序が決まった（集まり場±sin(tick)×400m） | 0（経路なし。構造確認 P1・P2） |
| 1000 | 監査:受け持ち（住まいから通える距離）の外を行き先にした | 0（経路を通っていない） |
| 1000 | 監査:行き先が本人の記憶の位置と違う | 0（経路を通っていない） |
| 1000 | 監査:覚えていない場所を行き先にした | 0（経路を通っていない） |
| 1000 | 着いて確かめた（件） | 実走0件（未検証） |
| 1000 | 行き先を決めた:住まい（受け持ちに覚えている場所なし）（延べTick） | 実走0件（未検証） |
| 1000 | 行き先を決めた:本人が覚えている場所（延べTick） | 実走0件（未検証） |
| 2000 | 式で行き先・順序が決まった（集まり場±sin(tick)×400m） | 0（経路なし。構造確認 P1・P2） |
| 2000 | 監査:受け持ち（住まいから通える距離）の外を行き先にした | 0（経路を通っていない） |
| 2000 | 監査:行き先が本人の記憶の位置と違う | 0（経路を通っていない） |
| 2000 | 監査:覚えていない場所を行き先にした | 0（経路を通っていない） |
| 2000 | 着いて確かめた（件） | 実走0件（未検証） |
| 2000 | 行き先を決めた:住まい（受け持ちに覚えている場所なし）（延べTick） | 実走0件（未検証） |
| 2000 | 行き先を決めた:本人が覚えている場所（延べTick） | 実走0件（未検証） |
| 3000 | 式で行き先・順序が決まった（集まり場±sin(tick)×400m） | 0（経路なし。構造確認 P1・P2） |
| 3000 | 監査:受け持ち（住まいから通える距離）の外を行き先にした | 0（経路を通っていない） |
| 3000 | 監査:行き先が本人の記憶の位置と違う | 0（経路を通っていない） |
| 3000 | 監査:覚えていない場所を行き先にした | 0（経路を通っていない） |
| 3000 | 着いて確かめた（件） | 実走0件（未検証） |
| 3000 | 行き先を決めた:住まい（受け持ちに覚えている場所なし）（延べTick） | 実走0件（未検証） |
| 3000 | 行き先を決めた:本人が覚えている場所（延べTick） | 実走0件（未検証） |
| 4242 | 式で行き先・順序が決まった（集まり場±sin(tick)×400m） | 0（経路なし。構造確認 P1・P2） |
| 4242 | 監査:受け持ち（住まいから通える距離）の外を行き先にした | 0（経路を通っていない） |
| 4242 | 監査:行き先が本人の記憶の位置と違う | 0（経路を通っていない） |
| 4242 | 監査:覚えていない場所を行き先にした | 0（経路を通っていない） |
| 4242 | 着いて確かめた（件） | 実走0件（未検証） |
| 4242 | 行き先を決めた:住まい（受け持ちに覚えている場所なし）（延べTick） | 実走0件（未検証） |
| 4242 | 行き先を決めた:本人が覚えている場所（延べTick） | 実走0件（未検証） |

## 三次産業の受け手の知覚判定の置き換え（2026-12-20 その8）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま

- 「知覚を介さず判定した（配り手から見える距離の内の働く人間を、受け手の知覚を問わず受け手にした）」：数える場所はない。基準の runTertiaryIndustry の around()（deedSee の内の働く人間全員）を外し、受け手は TertiaryService.receiversOf だけで決まるので、件数は経路なしの0。確かめは構造確認（scripts/emergence/tertiaryReceiverStructureCheck.ts の T1〜T5）。【構造確認】
- 「三次受け手:配る一巡り:<job>」：一巡り分働いた配り手が配りに入った回（runTertiaryIndustry。tert:働いたティックあり と同じ所）。【実走】
- 「三次受け手:候補（deedSee 内の働く人間＝基準の受け手の範囲）:<job>」：receiversOf が拾った候補ごと（延べ）。【実走】
- 「三次受け手:受けなかった:配り手を知覚していない:<job>」：候補のうち、受け手が配り手を perceivesPerson で知覚していない（延べ）。基準ではこの人も受け手だった。【実走】
- 「三次受け手:受けなかった:本人に兆しなし（…）:<job>」：知覚していたが本人の状態に兆しがない（酒場：RestMeal.wantsRestMeal が偽、語り：濁り0、傭兵：反逆20以下）。【実走】
- 「三次受け手:受けなかった:亭主の振る舞える保存食が尽きた:innkeeper」「三次受け手:受けなかった:見張りの一巡りの人数（3人）を超えた:mercenary」：受けに来たが配り手の側の量（基準の値）が尽きた。【実走】
- 「三次受け手:受けた（本人の知覚と本人の兆しから）:<job>」：効果が届いた受け手ごと（noteReceived）。本人の知覚・本人の状態から判定した件数。【実走】
- 「三次受け手:監査:配り手を知覚せずに受けた:<job>」：noteReceived の監査（構造上0）。知覚していない相手を参照した件数にあたる。欄が無ければ0。【実走の監査】
- 構造確認（強制した状態。実走の事例ではない）は scripts/emergence/tertiaryReceiverStructureCheck.ts（T）。
- 既存の「tert:」の欄（三次産業（tert:。実行全体。職ごと）の表）は数える場所・条件を変えていない。tert:受け手 は「三次受け手:受けた…」と同じ数になる。

### 項目ごとの件数（三次受け手:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 知覚を介さず判定した（基準の around()） | 0（経路なし。構造確認 T1） |
| 1000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:innkeeper | 実走0件（未検証） |
| 1000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:mercenary | 実走0件（未検証） |
| 1000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:storyteller | 実走0件（未検証） |
| 1000 | 受けた（本人の知覚と本人の兆しから）:innkeeper | 実走0件（未検証） |
| 1000 | 受けた（本人の知覚と本人の兆しから）:mercenary | 実走0件（未検証） |
| 1000 | 受けた（本人の知覚と本人の兆しから）:storyteller | 実走0件（未検証） |
| 1000 | 監査:配り手を知覚せずに受けた:innkeeper | 0（経路を通っていない） |
| 1000 | 監査:配り手を知覚せずに受けた:mercenary | 0（経路を通っていない） |
| 1000 | 監査:配り手を知覚せずに受けた:storyteller | 0（経路を通っていない） |
| 1000 | 配る一巡り:innkeeper | 実走0件（未検証） |
| 1000 | 配る一巡り:mercenary | 実走0件（未検証） |
| 1000 | 配る一巡り:storyteller | 実走0件（未検証） |
| 2000 | 知覚を介さず判定した（基準の around()） | 0（経路なし。構造確認 T1） |
| 2000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:innkeeper | 実走0件（未検証） |
| 2000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:mercenary | 実走0件（未検証） |
| 2000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:storyteller | 実走0件（未検証） |
| 2000 | 受けた（本人の知覚と本人の兆しから）:innkeeper | 実走0件（未検証） |
| 2000 | 受けた（本人の知覚と本人の兆しから）:mercenary | 実走0件（未検証） |
| 2000 | 受けた（本人の知覚と本人の兆しから）:storyteller | 実走0件（未検証） |
| 2000 | 監査:配り手を知覚せずに受けた:innkeeper | 0（経路を通っていない） |
| 2000 | 監査:配り手を知覚せずに受けた:mercenary | 0（経路を通っていない） |
| 2000 | 監査:配り手を知覚せずに受けた:storyteller | 0（経路を通っていない） |
| 2000 | 配る一巡り:innkeeper | 実走0件（未検証） |
| 2000 | 配る一巡り:mercenary | 実走0件（未検証） |
| 2000 | 配る一巡り:storyteller | 実走0件（未検証） |
| 3000 | 知覚を介さず判定した（基準の around()） | 0（経路なし。構造確認 T1） |
| 3000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:innkeeper | 実走0件（未検証） |
| 3000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:mercenary | 実走0件（未検証） |
| 3000 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:storyteller | 実走0件（未検証） |
| 3000 | 受けた（本人の知覚と本人の兆しから）:innkeeper | 実走0件（未検証） |
| 3000 | 受けた（本人の知覚と本人の兆しから）:mercenary | 実走0件（未検証） |
| 3000 | 受けた（本人の知覚と本人の兆しから）:storyteller | 実走0件（未検証） |
| 3000 | 監査:配り手を知覚せずに受けた:innkeeper | 0（経路を通っていない） |
| 3000 | 監査:配り手を知覚せずに受けた:mercenary | 0（経路を通っていない） |
| 3000 | 監査:配り手を知覚せずに受けた:storyteller | 0（経路を通っていない） |
| 3000 | 配る一巡り:innkeeper | 実走0件（未検証） |
| 3000 | 配る一巡り:mercenary | 実走0件（未検証） |
| 3000 | 配る一巡り:storyteller | 実走0件（未検証） |
| 4242 | 知覚を介さず判定した（基準の around()） | 0（経路なし。構造確認 T1） |
| 4242 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:innkeeper | 実走0件（未検証） |
| 4242 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:mercenary | 実走0件（未検証） |
| 4242 | 候補（deedSee 内の働く人間＝基準の受け手の範囲）:storyteller | 実走0件（未検証） |
| 4242 | 受けた（本人の知覚と本人の兆しから）:innkeeper | 実走0件（未検証） |
| 4242 | 受けた（本人の知覚と本人の兆しから）:mercenary | 実走0件（未検証） |
| 4242 | 受けた（本人の知覚と本人の兆しから）:storyteller | 実走0件（未検証） |
| 4242 | 監査:配り手を知覚せずに受けた:innkeeper | 0（経路を通っていない） |
| 4242 | 監査:配り手を知覚せずに受けた:mercenary | 0（経路を通っていない） |
| 4242 | 監査:配り手を知覚せずに受けた:storyteller | 0（経路を通っていない） |
| 4242 | 配る一巡り:innkeeper | 実走0件（未検証） |
| 4242 | 配る一巡り:mercenary | 実走0件（未検証） |
| 4242 | 配る一巡り:storyteller | 実走0件（未検証） |

## 社会・組織の塊の置き換え（2026-12-20 その9）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「社会組織:」を除く）

- 「討伐発出:頼んだ（脅威を知覚した目撃者から）」「討伐発出:頼んだ（同じ脅威の依頼があるが目撃者は知らない）」「討伐発出:頼めなかった（目撃者が報酬を預けられない）」「討伐発出:見送った（目撃者が同じ脅威の依頼を知っている）」：QuestBoard.postFromWitnesses。目撃者は QuestWitness.threatWitness（脅威を既存の知覚 threatSense で知覚している大人のうち最も近い人）。【実走】
- 「討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た）」：threatWitness の中。【実走】
- 「引き受け:引き受けた（掲示板の前で読んだ｜依頼主から聞いた｜自分の依頼）」：QuestBoard.acceptByChoice。依頼を知る経路は QuestWitness.knowsQuest。【実走】
- 「引き受け:知らなかった（基準なら掲示板の領域の住人として知っていた）」：acceptByChoice で、掲示板のある依頼の領域の住人だが掲示板の前にいない・依頼主を知覚していない（延べ。人×依頼×見直し）。【実走】
- 「討伐達成:果たした（引き受け手が退くのを知覚した｜消える直前まで知覚していた）」：SocietySystem.followTasks の討伐。QuestWitness.huntWitnesses。【実走】
- 「討伐達成:結末を知る引き受け手がいない（…。期限まで務めが続く）」：同じ所。依頼ごとに1回。【実走】
- 「隊商被害:護衛が獣を知覚して守った」「隊商被害:そばの護衛が獣を知覚していない（延べ。基準なら守っていた）」「隊商被害:奪われた（隊の者が知覚していた｜隊の者は誰も知覚していない）」：SocietySystem.moveCaravans の道中の脅威。【実走】
- 「結晶化:結晶化した（…名:本人の領域の名｜一般名）」「結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている）」「結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた）」：Venues.crystallizeBy（noteActivity の中、営んだ本人の営みの時）。【実走】
- 「注意の決め手:接触の記憶の引力｜記憶なし（-1）」：Attention.pullTo（関係記憶の注意で、蓄積と最後に見たティックが同じだった時の決め手）。【実走】
- 「誘い:応じた（…）」「誘い:届かなかった（誘われる側が誘う人を知覚していない）」：CommunityPatterns.invite。【実走】
- 「説法の相手:見送った（距離の内だが説く本人が知覚していない）」：BeliefMissions.nearestNonMember（延べ）。【実走】
- 世界側の決定で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/socialOrgStructureCheck.ts（S）。【構造確認】
- 知覚していない事実を参照した件数：同上（経路なし）。構造確認の S で、知覚していない人・依頼・施設を強制した状態で確かめる。【構造確認】

### 項目ごとの件数（社会組織:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 1000 | 知覚していない事実を参照した件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 1000 | 引き受け:引き受けた（依頼主から聞いた） | 13 |
| 1000 | 引き受け:引き受けた（掲示板の前で読んだ） | 実走0件（未検証） |
| 1000 | 注意の決め手:接触の記憶の引力 | 実走0件（未検証） |
| 1000 | 注意の決め手:記憶なし（-1） | 3992 |
| 1000 | 結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた） | 31 |
| 1000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:一般名） | 50 |
| 1000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:本人の領域の名） | 8 |
| 1000 | 結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている） | 1719 |
| 1000 | 討伐発出:見送った（目撃者が同じ脅威の依頼を知っている） | 1 |
| 1000 | 討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た） | 3 |
| 1000 | 討伐発出:頼めなかった（目撃者が報酬を預けられない） | 1515 |
| 1000 | 討伐発出:頼んだ（脅威を知覚した目撃者から） | 28 |
| 1000 | 討伐達成:果たした（引き受け手が消える直前まで知覚していた） | 実走0件（未検証） |
| 1000 | 討伐達成:果たした（引き受け手が退くのを知覚した） | 4 |
| 1000 | 討伐達成:結末を知る引き受け手がいない（姿が消えたが直前まで知覚していない。期限まで務めが続く） | 6 |
| 1000 | 討伐達成:結末を知る引き受け手がいない（退いたが知覚していない。期限まで務めが続く） | 2 |
| 1000 | 誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で） | 7214 |
| 1000 | 隊商被害:護衛が獣を知覚して守った | 実走0件（未検証） |
| 2000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 2000 | 知覚していない事実を参照した件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 2000 | 引き受け:引き受けた（依頼主から聞いた） | 2 |
| 2000 | 引き受け:引き受けた（掲示板の前で読んだ） | 実走0件（未検証） |
| 2000 | 注意の決め手:接触の記憶の引力 | 実走0件（未検証） |
| 2000 | 注意の決め手:記憶なし（-1） | 3860 |
| 2000 | 結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた） | 29 |
| 2000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:一般名） | 50 |
| 2000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:本人の領域の名） | 3 |
| 2000 | 結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている） | 1430 |
| 2000 | 討伐発出:見送った（目撃者が同じ脅威の依頼を知っている） | 3 |
| 2000 | 討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た） | 13 |
| 2000 | 討伐発出:頼めなかった（目撃者が報酬を預けられない） | 1794 |
| 2000 | 討伐発出:頼んだ（脅威を知覚した目撃者から） | 16 |
| 2000 | 討伐達成:果たした（引き受け手が消える直前まで知覚していた） | 実走0件（未検証） |
| 2000 | 討伐達成:果たした（引き受け手が退くのを知覚した） | 実走0件（未検証） |
| 2000 | 討伐達成:結末を知る引き受け手がいない（姿が消えたが直前まで知覚していない。期限まで務めが続く） | 2 |
| 2000 | 誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で） | 7596 |
| 2000 | 隊商被害:護衛が獣を知覚して守った | 実走0件（未検証） |
| 3000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 3000 | 知覚していない事実を参照した件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 3000 | 引き受け:引き受けた（依頼主から聞いた） | 1 |
| 3000 | 引き受け:引き受けた（掲示板の前で読んだ） | 実走0件（未検証） |
| 3000 | 注意の決め手:接触の記憶の引力 | 実走0件（未検証） |
| 3000 | 注意の決め手:記憶なし（-1） | 3486 |
| 3000 | 結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた） | 30 |
| 3000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:一般名） | 48 |
| 3000 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:本人の領域の名） | 8 |
| 3000 | 結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている） | 1232 |
| 3000 | 討伐発出:見送った（目撃者が同じ脅威の依頼を知っている） | 2 |
| 3000 | 討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た） | 16 |
| 3000 | 討伐発出:頼めなかった（目撃者が報酬を預けられない） | 1395 |
| 3000 | 討伐発出:頼んだ（脅威を知覚した目撃者から） | 8 |
| 3000 | 討伐達成:果たした（引き受け手が消える直前まで知覚していた） | 実走0件（未検証） |
| 3000 | 討伐達成:果たした（引き受け手が退くのを知覚した） | 1 |
| 3000 | 誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で） | 6771 |
| 3000 | 隊商被害:護衛が獣を知覚して守った | 実走0件（未検証） |
| 4242 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 4242 | 知覚していない事実を参照した件数（置き換えた経路） | 0（経路なし。構造確認 S） |
| 4242 | 引き受け:引き受けた（依頼主から聞いた） | 8 |
| 4242 | 引き受け:引き受けた（掲示板の前で読んだ） | 実走0件（未検証） |
| 4242 | 注意の決め手:接触の記憶の引力 | 実走0件（未検証） |
| 4242 | 注意の決め手:記憶なし（-1） | 1992 |
| 4242 | 結晶化:参考:近くに同じ種類の施設があるが営んだ本人は知らない（基準なら見送っていた） | 29 |
| 4242 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:一般名） | 41 |
| 4242 | 結晶化:結晶化した（区画で営んだ人たちの積み重ねと、営んだ本人の知覚・記憶から。名:本人の領域の名） | 7 |
| 4242 | 結晶化:見送った（営んだ本人が近くの同じ種類の施設を知っている） | 902 |
| 4242 | 討伐発出:見送った（目撃者が同じ脅威の依頼を知っている） | 2 |
| 4242 | 討伐発出:距離は threatSee の内だが知覚していない人（延べ。基準では目撃者になり得た） | 11 |
| 4242 | 討伐発出:頼めなかった（目撃者が報酬を預けられない） | 1423 |
| 4242 | 討伐発出:頼んだ（脅威を知覚した目撃者から） | 16 |
| 4242 | 討伐達成:果たした（引き受け手が消える直前まで知覚していた） | 実走0件（未検証） |
| 4242 | 討伐達成:果たした（引き受け手が退くのを知覚した） | 4 |
| 4242 | 討伐達成:結末を知る引き受け手がいない（姿が消えたが直前まで知覚していない。期限まで務めが続く） | 1 |
| 4242 | 討伐達成:結末を知る引き受け手がいない（退いたが知覚していない。期限まで務めが続く） | 2 |
| 4242 | 誘い:応じた（誘われる側が誘う人を知覚し、自分の目的・引力で） | 7437 |
| 4242 | 隊商被害:護衛が獣を知覚して守った | 実走0件（未検証） |

## 脅威・空間の塊の置き換え（2026-12-20 その10）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「脅威空間:」を除く）

- 「出現:出てきた（獣が居る所で嗅いだ人 あり｜なし・巣から｜出現の帯から）」：1。ThreatSystem.processThreats の出現（MacroTick）→ ThreatMotive.noteMotive。動機から出てきた群れごとに1。巣の縄張りに入った人へ巣から出る経路（ThreatDens.processDens → launchFromDen）はこの欄に入らない（既存の「現れた脅威」の累計には両方が入る）。【実走】
- 「獲物の体:場に残った（体）」「獲物の体:場に残った肉の量」：2。ThreatSystem の仕留めた処理 → SpatialEvents.leaveCarcass。【実走】
- 「獲物の体:気づいた人が拾った（種族・最後に傷を負わせた人｜他の人）」「獲物の体:拾われた肉の量」「獲物の体:誰も拾わず傷んだ」：2・8。SpatialEvents.processDrops。【実走】
- 「落ちた荷:気づいた人が拾った（human・落とした本人｜他の人）」「落ちた荷:誰も拾わず傷んだ」：8。同上。【実走】
- 「獲物の体｜落ちた荷:拾える距離の内に人がいたが気づかなかった（延べ。以前なら拾われていた）」：8。同上（荷ごと・Tickごと）。【実走】
- 「特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から）」：4。WildPredators.processWildPredators。【実走】
- 「巣:荒らすと決めた（いま縄張りの中｜縄張りの外。獣はまだ気づかない）」「巣:獣が荒らす人に気づいた（…）」「巣:荒らす人に気づいた獣が出てきた（頭）」：5。ThreatDens.raidDen・noticeRaider・processDens。【実走】
- 「巣:供え物を置けなかった（縄張りの外にいる）」「巣:供え物を置いた（縄張りの中で。巣にいた獣 あり｜なし）」「巣:供え物を巣にいた獣が食べた（頭数の延べ）」：5。ThreatDens.leaveOffering。【実走】
- 「道を教わる:知覚している人に尋ねて教わった」「道を教わる:尋ねたが教わるほどの道ではなかった」「道を教わる:尋ねられなかった（…知覚していない）」：21（learnWay）。space/WayTelling.askTheWay。【実走】
- 「危ない升:話して伝わった（迷った所を聞いた件数）」：6。WayTelling.askTheWay。「危ない升:人から聞いた升を危ないと見た（延べ）」：6。SpatialMovement.dangerous。【実走】
- 「救助:声を聞いて向かった（身内・親しい人｜声の主についての接触の記憶で引かれる）」「救助:声を聞いたが向かわなかった（…）」：7。space/CaveIns.callHelp。【実走】
- 「同居:伴侶の住まいを知って共に住んだ」「同居:伴侶の住まいを知らず共に住まなかった（…以前なら共に住んだ）」：10。Exposure.processClothingCare。【実走】
- 「塩像:倒れた場所に立った（塩化｜富の閾値）」：13。FateAndMortalityProcessor。【実走】
- 「反逆者の襲撃:知覚した同族を襲った」「…:0.06の内に同族がいたが知覚していない（襲わなかった）」「…:目撃して鎮まった（延べ）」「…:0.09の内にいたが見ていない（鎮まらない。延べ）」：18。WorldProcesses.rebelTarget・processRebellionAndAttacks。【実走】
- 「治療:その場の治せる人と患者が互いに知覚していない（候補にしない。単位。延べ）」：19・20。Medicine.presentHealers。【実走】
- 「介助:本人が頼った（childbirth｜newborn:preferred｜known｜nearest）」：20。Medicine.bestCarer。【実走】
- 世界側の決定で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/threatSpaceStructureCheck.ts（T）。【構造確認】
- 知覚していない事実・他人の内部を参照した件数（置き換えた経路）：同上（経路なし）。【構造確認】

### 項目ごとの件数（脅威空間:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 1000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 1000 | 介助:本人が頼った（childbirth:nearest） | 実走0件（未検証） |
| 1000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・出現の帯から） | 3 |
| 1000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・巣から） | 1 |
| 1000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・出現の帯から） | 1 |
| 1000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・巣から） | 実走0件（未検証） |
| 1000 | 危ない升:人から聞いた升を危ないと見た（延べ） | 12 |
| 1000 | 危ない升:話して伝わった（迷った所を聞いた件数） | 実走0件（未検証） |
| 1000 | 反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった） | 328 |
| 1000 | 反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ） | 1551 |
| 1000 | 反逆者の襲撃:目撃して鎮まった（延べ） | 3069 |
| 1000 | 反逆者の襲撃:知覚した同族を襲った | 445 |
| 1000 | 同居:伴侶の住まいを知って共に住んだ | 実走0件（未検証） |
| 1000 | 塩像:倒れた場所に立った（塩化） | 実走0件（未検証） |
| 1000 | 塩像:倒れた場所に立った（富の閾値） | 実走0件（未検証） |
| 1000 | 巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる） | 4 |
| 1000 | 巣:荒らすと決めた（いま縄張りの中） | 1 |
| 1000 | 巣:荒らす人に気づいた獣が出てきた（頭） | 15 |
| 1000 | 救助:声を聞いて向かった（声の主についての接触の記憶で引かれる） | 実走0件（未検証） |
| 1000 | 救助:声を聞いて向かった（身内・親しい人） | 実走0件（未検証） |
| 1000 | 特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から） | 12 |
| 1000 | 獲物の体:場に残った肉の量 | 9.50 |
| 1000 | 獲物の体:場に残った（体） | 5 |
| 1000 | 獲物の体:拾われた肉の量 | 8.50 |
| 1000 | 獲物の体:気づいた人が拾った（abyssal・他の人） | 2 |
| 1000 | 獲物の体:気づいた人が拾った（abyssal・最後に傷を負わせた人） | 1 |
| 1000 | 獲物の体:誰も拾わず傷んだ | 2 |
| 1000 | 落ちた荷:気づいた人が拾った（human・他の人） | 実走0件（未検証） |
| 1000 | 落ちた荷:気づいた人が拾った（human・落とした本人） | 実走0件（未検証） |
| 1000 | 落ちた荷:誰も拾わず傷んだ | 1 |
| 1000 | 道を教わる:知覚している人に尋ねて教わった | 実走0件（未検証） |
| 2000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 2000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 2000 | 介助:本人が頼った（childbirth:nearest） | 実走0件（未検証） |
| 2000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・出現の帯から） | 3 |
| 2000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・巣から） | 1 |
| 2000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・出現の帯から） | 1 |
| 2000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・巣から） | 実走0件（未検証） |
| 2000 | 危ない升:人から聞いた升を危ないと見た（延べ） | 実走0件（未検証） |
| 2000 | 危ない升:話して伝わった（迷った所を聞いた件数） | 実走0件（未検証） |
| 2000 | 反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった） | 272 |
| 2000 | 反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ） | 1497 |
| 2000 | 反逆者の襲撃:目撃して鎮まった（延べ） | 3463 |
| 2000 | 反逆者の襲撃:知覚した同族を襲った | 461 |
| 2000 | 同居:伴侶の住まいを知って共に住んだ | 実走0件（未検証） |
| 2000 | 塩像:倒れた場所に立った（塩化） | 実走0件（未検証） |
| 2000 | 塩像:倒れた場所に立った（富の閾値） | 実走0件（未検証） |
| 2000 | 巣:供え物を巣にいた獣が食べた（頭数の延べ） | 8 |
| 2000 | 巣:供え物を置いた（縄張りの中で。巣にいた獣 あり） | 1 |
| 2000 | 巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる） | 18 |
| 2000 | 巣:荒らすと決めた（いま縄張りの中） | 5 |
| 2000 | 巣:荒らす人に気づいた獣が出てきた（頭） | 77 |
| 2000 | 救助:声を聞いて向かった（声の主についての接触の記憶で引かれる） | 実走0件（未検証） |
| 2000 | 救助:声を聞いて向かった（身内・親しい人） | 実走0件（未検証） |
| 2000 | 治療:その場の治せる人と患者が互いに知覚していない（候補にしない。wound。延べ） | 2 |
| 2000 | 特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から） | 12 |
| 2000 | 獲物の体:場に残った肉の量 | 2.50 |
| 2000 | 獲物の体:場に残った（体） | 5 |
| 2000 | 獲物の体:拾われた肉の量 | 1.50 |
| 2000 | 獲物の体:気づいた人が拾った（abyssal・他の人） | 2 |
| 2000 | 獲物の体:気づいた人が拾った（abyssal・最後に傷を負わせた人） | 1 |
| 2000 | 獲物の体:誰も拾わず傷んだ | 2 |
| 2000 | 落ちた荷:気づいた人が拾った（human・他の人） | 実走0件（未検証） |
| 2000 | 落ちた荷:気づいた人が拾った（human・落とした本人） | 実走0件（未検証） |
| 2000 | 道を教わる:知覚している人に尋ねて教わった | 実走0件（未検証） |
| 3000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 3000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 3000 | 介助:本人が頼った（childbirth:nearest） | 実走0件（未検証） |
| 3000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・出現の帯から） | 1 |
| 3000 | 出現:出てきた（獣が居る所で嗅いだ人 あり・巣から） | 1 |
| 3000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・出現の帯から） | 3 |
| 3000 | 出現:出てきた（獣が居る所で嗅いだ人 なし・巣から） | 実走0件（未検証） |
| 3000 | 危ない升:人から聞いた升を危ないと見た（延べ） | 12 |
| 3000 | 危ない升:話して伝わった（迷った所を聞いた件数） | 実走0件（未検証） |
| 3000 | 反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった） | 308 |
| 3000 | 反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ） | 1414 |
| 3000 | 反逆者の襲撃:目撃して鎮まった（延べ） | 3349 |
| 3000 | 反逆者の襲撃:知覚した同族を襲った | 486 |
| 3000 | 同居:伴侶の住まいを知って共に住んだ | 実走0件（未検証） |
| 3000 | 塩像:倒れた場所に立った（塩化） | 実走0件（未検証） |
| 3000 | 塩像:倒れた場所に立った（富の閾値） | 実走0件（未検証） |
| 3000 | 巣:供え物を巣にいた獣が食べた（頭数の延べ） | 6 |
| 3000 | 巣:供え物を置いた（縄張りの中で。巣にいた獣 あり） | 1 |
| 3000 | 巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる） | 20 |
| 3000 | 巣:荒らすと決めた（いま縄張りの中） | 4 |
| 3000 | 巣:荒らす人に気づいた獣が出てきた（頭） | 28 |
| 3000 | 救助:声を聞いて向かった（声の主についての接触の記憶で引かれる） | 実走0件（未検証） |
| 3000 | 救助:声を聞いて向かった（身内・親しい人） | 実走0件（未検証） |
| 3000 | 特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から） | 12 |
| 3000 | 獲物の体:場に残った肉の量 | 8 |
| 3000 | 獲物の体:場に残った（体） | 2 |
| 3000 | 獲物の体:拾われた肉の量 | 8 |
| 3000 | 獲物の体:気づいた人が拾った（abyssal・他の人） | 2 |
| 3000 | 落ちた荷:気づいた人が拾った（human・他の人） | 実走0件（未検証） |
| 3000 | 落ちた荷:気づいた人が拾った（human・落とした本人） | 実走0件（未検証） |
| 3000 | 落ちた荷:誰も拾わず傷んだ | 2 |
| 3000 | 道を教わる:知覚している人に尋ねて教わった | 実走0件（未検証） |
| 4242 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 4242 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 T） |
| 4242 | 介助:本人が頼った（childbirth:nearest） | 実走0件（未検証） |
| 4242 | 出現:出てきた（獣が居る所で嗅いだ人 あり・出現の帯から） | 2 |
| 4242 | 出現:出てきた（獣が居る所で嗅いだ人 あり・巣から） | 1 |
| 4242 | 出現:出てきた（獣が居る所で嗅いだ人 なし・出現の帯から） | 1 |
| 4242 | 出現:出てきた（獣が居る所で嗅いだ人 なし・巣から） | 実走0件（未検証） |
| 4242 | 危ない升:人から聞いた升を危ないと見た（延べ） | 実走0件（未検証） |
| 4242 | 危ない升:話して伝わった（迷った所を聞いた件数） | 実走0件（未検証） |
| 4242 | 反逆者の襲撃:0.06の内に同族がいたが知覚していない（襲わなかった） | 200 |
| 4242 | 反逆者の襲撃:0.09の内にいたが見ていない（鎮まらない。延べ） | 1537 |
| 4242 | 反逆者の襲撃:目撃して鎮まった（延べ） | 3497 |
| 4242 | 反逆者の襲撃:知覚した同族を襲った | 478 |
| 4242 | 同居:伴侶の住まいを知って共に住んだ | 実走0件（未検証） |
| 4242 | 塩像:倒れた場所に立った（塩化） | 実走0件（未検証） |
| 4242 | 塩像:倒れた場所に立った（富の閾値） | 実走0件（未検証） |
| 4242 | 巣:獣が荒らす人に気づいた（荒らす人が縄張りの中にいる） | 22 |
| 4242 | 巣:荒らすと決めた（いま縄張りの中） | 7 |
| 4242 | 巣:荒らす人に気づいた獣が出てきた（頭） | 79 |
| 4242 | 救助:声を聞いて向かった（声の主についての接触の記憶で引かれる） | 実走0件（未検証） |
| 4242 | 救助:声を聞いて向かった（身内・親しい人） | 実走0件（未検証） |
| 4242 | 治療:その場の治せる人と患者が互いに知覚していない（候補にしない。wound。延べ） | 1 |
| 4242 | 特異点獣:昇格した（獣自身の生きた長さと人を襲った履歴から） | 12 |
| 4242 | 獲物の体:場に残った肉の量 | 8 |
| 4242 | 獲物の体:場に残った（体） | 2 |
| 4242 | 獲物の体:拾われた肉の量 | 8 |
| 4242 | 獲物の体:気づいた人が拾った（abyssal・他の人） | 2 |
| 4242 | 落ちた荷:気づいた人が拾った（human・他の人） | 実走0件（未検証） |
| 4242 | 落ちた荷:気づいた人が拾った（human・落とした本人） | 実走0件（未検証） |
| 4242 | 落ちた荷:誰も拾わず傷んだ | 1 |
| 4242 | 道を教わる:知覚している人に尋ねて教わった | 実走0件（未検証） |

## 情報・学習・概念・言語の塊の置き換え（2026-12-20 その11）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「情報学習:」を除く）。番号は棚卸し 025bb89 の A-情報・学習・概念・言語

- 「記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない）」：1。RecordedMedia.considerWritingRecord（話すたび、canWrite を通った時）。【実走】
- 「作り方:実際に作って覚えた（職人の工房で道具・手袋を作った｜自作の成功｜徒弟として親方の手ほどき）」：2。InformationSituations.learnRecipeByPractice（呼び出し元：IndustrySupplyChainEngine の職人の仕上げ・MissionSystem の自作・SocialInstitutions の徒弟）。【実走】
- 「作り方を尋ねる:尋ねた人を知覚した知る人が答えた｜答えたが聞き取れなかった｜知る人はいたが尋ねた人を知覚していなかった（答えなかった）｜答える人がいなかった」：3。InformationSituations.askForRecipe。【実走】
- 「鉱脈の噂:着いて目にした鉱脈で裏付けた｜着いて掘った跡を見て尽きたと知った｜着いて何もなく外れたと知った」：4。InformationPropagation.confirmVeinRumor・checkMisledByRumor。【実走】
- 「仲介:当人どうしを知覚した人が応じた（覚えている担い手を頼った｜近い人を頼った）」「仲介:両方の言葉がわかる人がそばにいたが当人どうしを知覚していなかった（応じなかった）」：6。Languages.findMediator（会話・売り買いの両方）。【実走】
- 「同居の言葉:その日に一緒にいた身内の言葉を学んだ」「同居の言葉:その日に身内を見ていない（学ばない）」：7。Languages.processLanguages（本人の日の区切り。後者は言葉が同じ身内・亡くなった身内も含む身内ごとの延べ）。【実走】
- 「記録:近くの同じ記録を見て書かなかった（…）」「記録:近くに同じ記録があったが見えず書いた（…。以前なら書かなかった）」「記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった）」：9。RecordedMedia.perceivedRecord・inscribeShiohakuCrystal。【実走】
- 「評価の窓:持ち主が当人を知覚して見立てた（延べ）」「評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ）」「評価の窓:期限まで当人に会えず来なくなったと読んだ」：10。LearningCycle.reviewEvaluations（当人≠持ち主の評価だけ。延べは毎ティック・評価ごと）。【実走】
- 「失敗:本人の経験として覚えた」「失敗:その場で知覚した人が目撃として覚えた（延べ人数）」：12。LearningCycle.rememberProblem。【実走】
- 「概念の見届け:担い手が見た失敗の減りで定着した｜立てる前に見た失敗が足りず廃れた｜使われた回数が足りず廃れた｜担い手が見た失敗が減らず廃れた」「概念の見届け:担い手がおらず見届けを待った（延べ）」：13。ConceptEmergence.settleTrial。【実走】
- 「概念の命名:定着を見届けた担い手が名を付けた（初めて）」「概念の名:本人が名で呼ぶようになった（延べ人）」「概念の名:名で語る人から聞いて名を覚えた（伝聞｜直接の経験あり）」：13・18。ConceptEmergence.settleTrial・ConceptViews.nameConcept・hearConcept。【実走】
- 「概念の効き目:…」：15。ConceptEmergence.runEffects（溜め場・印）・NativeConcepts（溜め場・集い）・NecessityConcepts（衣の材）。実体の見回りは実体を立てた時からの10ティックごと。【実走】
- 「概念の担い手:実体を目にした住人が引き継いだ」：16。ConceptEmergence.succeed。【実走】
- 「概念の実体:近くにあったが本人が目にしていない｜知らない（使わない・ないと思う）」「概念の評価:知っている実体の近くで失敗して下げた｜失敗の近くの実体を本人が知らない（下げない）」：17。ConceptEmergence.instanceNear・noteFailureNearConcepts。【実走】
- 「概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた」：18。ConceptSpread.processConceptTalk。「意見箱:宛先の治療者本人が読んだ｜同じ系譜の仮説を持つ人が読んだ」：18。ConceptSpread.useBox。【実走】
- 「利用者評価:知覚した治療者本人に届けた｜聞き手が自分の仮説の系譜と分かって受け取った｜悪い評価を聞き手が預かった」「成功パターン:聞き手が自分の問題と照合して取り込んだ｜聞き手が覚えている語り手の大きな出来事から鵜呑みにした｜聞き手がもう同じ系譜を持っていた（取り込まない）」：19。LearningExchange。【実走】
- 「師に学ぶ:知覚している、行いを覚えている人に会って学んだ｜知覚している人に行いを覚えている人がいなかった（成立しなかった）」：20。LearningCountermeasures.learn_from_master。【実走】
- 「腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた｜助けた行いを覚えている人がいなかった」：21（seek_skilled_healer）。LearningCountermeasures。【実走】
- 「残した経路:…（相手の内側）」：21（give_away・Desires.release）・15（持たずの置き場の配り先）。候補は知覚に閉じたが、いちばん貧しい人を相手の持ち塩貨で選ぶ部分は残した。この欄は「他人の内部を参照した件数」（残した経路）そのもの。【実走】
- 「稼ぎの道を教わる:…」：前の塊からの learnTrade。Skills.learnTrade。【実走】
- 「行いの語られ方:その場で見届けた人が目撃として覚えた（延べ）｜その場にいたが見届けていない（目撃にならない。延べ）」：前の塊からの reportDeed。Renown.reportDeed。【実走】
- 「危ない升:ふだんの会話で伝わった（迷った所を聞いた件数）」：前の塊からの「道を教わる以外の会話」。InformationPropagation.utter → WayTelling.tellHazards。【実走】
- 世界側の決定で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/infoLearnStructureCheck.ts（I）。【構造確認】
- 知覚していない事実・他人の内部を参照した件数（置き換えた経路）：同上（経路なし）。残した経路の参照は上の「残した経路:」の欄。【構造確認】

### 項目ごとの件数（情報学習:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 1000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 1000 | 仲介:当人どうしを知覚した人が応じた（覚えている担い手を頼った） | 実走0件（未検証） |
| 1000 | 仲介:当人どうしを知覚した人が応じた（近い人を頼った） | 実走0件（未検証） |
| 1000 | 作り方:実際に作って覚えた（徒弟として親方の手ほどき） | 実走0件（未検証） |
| 1000 | 作り方:実際に作って覚えた（職人の工房で道具・手袋を作った） | 実走0件（未検証） |
| 1000 | 作り方:実際に作って覚えた（自作の成功） | 実走0件（未検証） |
| 1000 | 作り方を尋ねる:尋ねた人を知覚した知る人が答えた | 実走0件（未検証） |
| 1000 | 作り方を尋ねる:答える人がいなかった | 7 |
| 1000 | 利用者評価:知覚した治療者本人に届けた | 実走0件（未検証） |
| 1000 | 利用者評価:聞き手が自分の仮説の系譜と分かって受け取った | 実走0件（未検証） |
| 1000 | 危ない升:ふだんの会話で伝わった（迷った所を聞いた件数） | 4246 |
| 1000 | 同居の言葉:その日に一緒にいた身内の言葉を学んだ | 592 |
| 1000 | 同居の言葉:その日に身内を見ていない（学ばない） | 6178 |
| 1000 | 失敗:その場で知覚した人が目撃として覚えた（延べ人数） | 451795 |
| 1000 | 失敗:本人の経験として覚えた | 66749 |
| 1000 | 師に学ぶ:知覚している、行いを覚えている人に会って学んだ | 実走0件（未検証） |
| 1000 | 師に学ぶ:知覚している人に行いを覚えている人がいなかった（成立しなかった） | 84 |
| 1000 | 意見箱:宛先の治療者本人が読んだ | 実走0件（未検証） |
| 1000 | 成功パターン:聞き手がもう同じ系譜を持っていた（取り込まない） | 173 |
| 1000 | 成功パターン:聞き手が自分の問題と照合して取り込んだ | 706 |
| 1000 | 成功パターン:聞き手が覚えている語り手の大きな出来事から鵜呑みにした | 19 |
| 1000 | 概念の効き目:印を目にして守られた | 7243 |
| 1000 | 概念の効き目:海・山の民の溜め場の近くにいたが目にしていない（置かない。延べ） | 886 |
| 1000 | 概念の効き目:溜め場を目にした飢えた者が食べた | 実走0件（未検証） |
| 1000 | 概念の効き目:衣の材の溜め場を目にした者が衣を仕立てた | 実走0件（未検証） |
| 1000 | 概念の効き目:集いの場を目にした取り残された者が休んだ | 実走0件（未検証） |
| 1000 | 概念の名:名で語る人から聞いて名を覚えた（伝聞） | 875 |
| 1000 | 概念の名:名で語る人から聞いて名を覚えた（直接の経験あり） | 3260 |
| 1000 | 概念の名:本人が名で呼ぶようになった（延べ人） | 44 |
| 1000 | 概念の命名:定着を見届けた担い手が名を付けた（初めて） | 10 |
| 1000 | 概念の実体:近くにあったが本人が目にしていない（使わない・ないと思う） | 369 |
| 1000 | 概念の実体:近くにあったが本人が知らない（使わない・ないと思う） | 1180 |
| 1000 | 概念の担い手:実体を目にした住人が引き継いだ | 180 |
| 1000 | 概念の見届け:使われた回数が足りず廃れた | 10 |
| 1000 | 概念の見届け:担い手がおらず見届けを待った（延べ） | 256341 |
| 1000 | 概念の見届け:担い手が見た失敗が減らず廃れた | 8 |
| 1000 | 概念の見届け:担い手が見た失敗の減りで定着した | 22 |
| 1000 | 概念の見届け:立てる前に見た失敗が足りず廃れた | 116 |
| 1000 | 概念の評価:知っている実体の近くで失敗して下げた | 7302 |
| 1000 | 概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた | 2780 |
| 1000 | 稼ぎの道を教わる:知覚しているいちばん近い人に会って教わった | 実走0件（未検証） |
| 1000 | 稼ぎの道を教わる:荷を運ぶ姿を見た覚えのある人に会って教わった | 実走0件（未検証） |
| 1000 | 腕の立つ治療者を探す:助けた行いを覚えている人がいなかった | 462 |
| 1000 | 腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた | 実走0件（未検証） |
| 1000 | 行いの語られ方:その場で見届けた人が目撃として覚えた（延べ） | 12844 |
| 1000 | 行いの語られ方:その場にいたが見届けていない（目撃にならない。延べ） | 496 |
| 1000 | 記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった） | 500 |
| 1000 | 記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない） | 117992 |
| 1000 | 記録:近くに同じ記録があったが見えず書いた（人間の書き付け。以前なら書かなかった） | 54 |
| 1000 | 記録:近くに同じ記録があったが見えず書いた（海の民の潮珀結晶。以前なら書かなかった） | 39 |
| 1000 | 記録:近くの同じ記録を見て書かなかった（人間の書き付け） | 262 |
| 1000 | 記録:近くの同じ記録を見て書かなかった（山の民の砂絵） | 6 |
| 1000 | 記録:近くの同じ記録を見て書かなかった（海の民の潮珀結晶） | 229 |
| 1000 | 記録:近くの同じ記録を見て書かなかった（訳して書く） | 実走0件（未検証） |
| 1000 | 評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ） | 5066 |
| 1000 | 評価の窓:持ち主が当人を知覚して見立てた（延べ） | 2368 |
| 1000 | 評価の窓:期限まで当人に会えず来なくなったと読んだ | 14 |
| 1000 | 鉱脈の噂:着いて何もなく外れたと知った | 実走0件（未検証） |
| 1000 | 鉱脈の噂:着いて掘った跡を見て尽きたと知った | 実走0件（未検証） |
| 1000 | 鉱脈の噂:着いて目にした鉱脈で裏付けた | 138 |
| 2000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 2000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 2000 | 仲介:当人どうしを知覚した人が応じた（覚えている担い手を頼った） | 実走0件（未検証） |
| 2000 | 仲介:当人どうしを知覚した人が応じた（近い人を頼った） | 実走0件（未検証） |
| 2000 | 作り方:実際に作って覚えた（徒弟として親方の手ほどき） | 実走0件（未検証） |
| 2000 | 作り方:実際に作って覚えた（職人の工房で道具・手袋を作った） | 実走0件（未検証） |
| 2000 | 作り方:実際に作って覚えた（自作の成功） | 実走0件（未検証） |
| 2000 | 作り方を尋ねる:尋ねた人を知覚した知る人が答えた | 実走0件（未検証） |
| 2000 | 作り方を尋ねる:答える人がいなかった | 3 |
| 2000 | 利用者評価:知覚した治療者本人に届けた | 実走0件（未検証） |
| 2000 | 利用者評価:聞き手が自分の仮説の系譜と分かって受け取った | 実走0件（未検証） |
| 2000 | 危ない升:ふだんの会話で伝わった（迷った所を聞いた件数） | 4541 |
| 2000 | 同居の言葉:その日に一緒にいた身内の言葉を学んだ | 563 |
| 2000 | 同居の言葉:その日に身内を見ていない（学ばない） | 5979 |
| 2000 | 失敗:その場で知覚した人が目撃として覚えた（延べ人数） | 570322 |
| 2000 | 失敗:本人の経験として覚えた | 80423 |
| 2000 | 師に学ぶ:知覚している、行いを覚えている人に会って学んだ | 実走0件（未検証） |
| 2000 | 師に学ぶ:知覚している人に行いを覚えている人がいなかった（成立しなかった） | 116 |
| 2000 | 意見箱:宛先の治療者本人が読んだ | 実走0件（未検証） |
| 2000 | 成功パターン:聞き手がもう同じ系譜を持っていた（取り込まない） | 279 |
| 2000 | 成功パターン:聞き手が自分の問題と照合して取り込んだ | 885 |
| 2000 | 成功パターン:聞き手が覚えている語り手の大きな出来事から鵜呑みにした | 8 |
| 2000 | 概念の効き目:印を目にして守られた | 1417 |
| 2000 | 概念の効き目:印を知っているが目にしていない（守られない） | 9 |
| 2000 | 概念の効き目:海・山の民の溜め場の近くにいたが目にしていない（置かない。延べ） | 739 |
| 2000 | 概念の効き目:溜め場を目にした飢えた者が食べた | 実走0件（未検証） |
| 2000 | 概念の効き目:衣の材の溜め場を目にした者が衣を仕立てた | 実走0件（未検証） |
| 2000 | 概念の効き目:集いの場を目にした取り残された者が休んだ | 実走0件（未検証） |
| 2000 | 概念の名:名で語る人から聞いて名を覚えた（伝聞） | 34 |
| 2000 | 概念の名:名で語る人から聞いて名を覚えた（直接の経験あり） | 5 |
| 2000 | 概念の名:本人が名で呼ぶようになった（延べ人） | 2 |
| 2000 | 概念の命名:定着を見届けた担い手が名を付けた（初めて） | 2 |
| 2000 | 概念の実体:近くにあったが本人が目にしていない（使わない・ないと思う） | 831 |
| 2000 | 概念の実体:近くにあったが本人が知らない（使わない・ないと思う） | 708 |
| 2000 | 概念の担い手:実体を目にした住人が引き継いだ | 37 |
| 2000 | 概念の見届け:使われた回数が足りず廃れた | 19 |
| 2000 | 概念の見届け:担い手がおらず見届けを待った（延べ） | 284442 |
| 2000 | 概念の見届け:担い手が見た失敗が減らず廃れた | 5 |
| 2000 | 概念の見届け:担い手が見た失敗の減りで定着した | 2 |
| 2000 | 概念の見届け:立てる前に見た失敗が足りず廃れた | 75 |
| 2000 | 概念の評価:知っている実体の近くで失敗して下げた | 2848 |
| 2000 | 概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた | 39 |
| 2000 | 稼ぎの道を教わる:知覚しているいちばん近い人に会って教わった | 実走0件（未検証） |
| 2000 | 稼ぎの道を教わる:荷を運ぶ姿を見た覚えのある人に会って教わった | 実走0件（未検証） |
| 2000 | 腕の立つ治療者を探す:助けた行いを覚えている人がいなかった | 554 |
| 2000 | 腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた | 実走0件（未検証） |
| 2000 | 行いの語られ方:その場で見届けた人が目撃として覚えた（延べ） | 11573 |
| 2000 | 行いの語られ方:その場にいたが見届けていない（目撃にならない。延べ） | 565 |
| 2000 | 記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった） | 505 |
| 2000 | 記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない） | 119606 |
| 2000 | 記録:近くに同じ記録があったが見えず書いた（人間の書き付け。以前なら書かなかった） | 38 |
| 2000 | 記録:近くに同じ記録があったが見えず書いた（海の民の潮珀結晶。以前なら書かなかった） | 35 |
| 2000 | 記録:近くの同じ記録を見て書かなかった（人間の書き付け） | 253 |
| 2000 | 記録:近くの同じ記録を見て書かなかった（山の民の砂絵） | 2 |
| 2000 | 記録:近くの同じ記録を見て書かなかった（海の民の潮珀結晶） | 167 |
| 2000 | 記録:近くの同じ記録を見て書かなかった（訳して書く） | 実走0件（未検証） |
| 2000 | 評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ） | 7231 |
| 2000 | 評価の窓:持ち主が当人を知覚して見立てた（延べ） | 3868 |
| 2000 | 評価の窓:期限まで当人に会えず来なくなったと読んだ | 22 |
| 2000 | 鉱脈の噂:着いて何もなく外れたと知った | 実走0件（未検証） |
| 2000 | 鉱脈の噂:着いて掘った跡を見て尽きたと知った | 実走0件（未検証） |
| 2000 | 鉱脈の噂:着いて目にした鉱脈で裏付けた | 79 |
| 3000 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 3000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 3000 | 仲介:当人どうしを知覚した人が応じた（覚えている担い手を頼った） | 実走0件（未検証） |
| 3000 | 仲介:当人どうしを知覚した人が応じた（近い人を頼った） | 実走0件（未検証） |
| 3000 | 作り方:実際に作って覚えた（徒弟として親方の手ほどき） | 実走0件（未検証） |
| 3000 | 作り方:実際に作って覚えた（職人の工房で道具・手袋を作った） | 実走0件（未検証） |
| 3000 | 作り方:実際に作って覚えた（自作の成功） | 実走0件（未検証） |
| 3000 | 作り方を尋ねる:尋ねた人を知覚した知る人が答えた | 実走0件（未検証） |
| 3000 | 作り方を尋ねる:答える人がいなかった | 5 |
| 3000 | 利用者評価:知覚した治療者本人に届けた | 実走0件（未検証） |
| 3000 | 利用者評価:聞き手が自分の仮説の系譜と分かって受け取った | 実走0件（未検証） |
| 3000 | 危ない升:ふだんの会話で伝わった（迷った所を聞いた件数） | 6305 |
| 3000 | 同居の言葉:その日に一緒にいた身内の言葉を学んだ | 578 |
| 3000 | 同居の言葉:その日に身内を見ていない（学ばない） | 6163 |
| 3000 | 失敗:その場で知覚した人が目撃として覚えた（延べ人数） | 466690 |
| 3000 | 失敗:本人の経験として覚えた | 71717 |
| 3000 | 師に学ぶ:知覚している、行いを覚えている人に会って学んだ | 実走0件（未検証） |
| 3000 | 師に学ぶ:知覚している人に行いを覚えている人がいなかった（成立しなかった） | 126 |
| 3000 | 意見箱:宛先の治療者本人が読んだ | 実走0件（未検証） |
| 3000 | 成功パターン:聞き手がもう同じ系譜を持っていた（取り込まない） | 164 |
| 3000 | 成功パターン:聞き手が自分の問題と照合して取り込んだ | 586 |
| 3000 | 成功パターン:聞き手が覚えている語り手の大きな出来事から鵜呑みにした | 13 |
| 3000 | 概念の効き目:印を目にして守られた | 2062 |
| 3000 | 概念の効き目:印を知っているが目にしていない（守られない） | 6 |
| 3000 | 概念の効き目:海・山の民の溜め場の近くにいたが目にしていない（置かない。延べ） | 250 |
| 3000 | 概念の効き目:溜め場を目にした飢えた者が食べた | 実走0件（未検証） |
| 3000 | 概念の効き目:衣の材の溜め場を目にした者が衣を仕立てた | 実走0件（未検証） |
| 3000 | 概念の効き目:集いの場を目にした取り残された者が休んだ | 実走0件（未検証） |
| 3000 | 概念の名:名で語る人から聞いて名を覚えた（伝聞） | 2 |
| 3000 | 概念の名:本人が名で呼ぶようになった（延べ人） | 8 |
| 3000 | 概念の命名:定着を見届けた担い手が名を付けた（初めて） | 8 |
| 3000 | 概念の実体:近くにあったが本人が目にしていない（使わない・ないと思う） | 236 |
| 3000 | 概念の実体:近くにあったが本人が知らない（使わない・ないと思う） | 672 |
| 3000 | 概念の担い手:実体を目にした住人が引き継いだ | 58 |
| 3000 | 概念の見届け:使われた回数が足りず廃れた | 13 |
| 3000 | 概念の見届け:担い手がおらず見届けを待った（延べ） | 265196 |
| 3000 | 概念の見届け:担い手が見た失敗が減らず廃れた | 2 |
| 3000 | 概念の見届け:担い手が見た失敗の減りで定着した | 8 |
| 3000 | 概念の見届け:立てる前に見た失敗が足りず廃れた | 95 |
| 3000 | 概念の評価:知っている実体の近くで失敗して下げた | 2299 |
| 3000 | 概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた | 2 |
| 3000 | 稼ぎの道を教わる:知覚しているいちばん近い人に会って教わった | 実走0件（未検証） |
| 3000 | 稼ぎの道を教わる:荷を運ぶ姿を見た覚えのある人に会って教わった | 実走0件（未検証） |
| 3000 | 腕の立つ治療者を探す:助けた行いを覚えている人がいなかった | 505 |
| 3000 | 腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた | 1 |
| 3000 | 行いの語られ方:その場で見届けた人が目撃として覚えた（延べ） | 11910 |
| 3000 | 行いの語られ方:その場にいたが見届けていない（目撃にならない。延べ） | 353 |
| 3000 | 記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった） | 546 |
| 3000 | 記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない） | 120315 |
| 3000 | 記録:近くに同じ記録があったが見えず書いた（人間の書き付け。以前なら書かなかった） | 41 |
| 3000 | 記録:近くに同じ記録があったが見えず書いた（海の民の潮珀結晶。以前なら書かなかった） | 57 |
| 3000 | 記録:近くの同じ記録を見て書かなかった（人間の書き付け） | 241 |
| 3000 | 記録:近くの同じ記録を見て書かなかった（山の民の砂絵） | 12 |
| 3000 | 記録:近くの同じ記録を見て書かなかった（海の民の潮珀結晶） | 182 |
| 3000 | 記録:近くの同じ記録を見て書かなかった（訳して書く） | 実走0件（未検証） |
| 3000 | 評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ） | 6495 |
| 3000 | 評価の窓:持ち主が当人を知覚して見立てた（延べ） | 2853 |
| 3000 | 評価の窓:期限まで当人に会えず来なくなったと読んだ | 22 |
| 3000 | 鉱脈の噂:着いて何もなく外れたと知った | 実走0件（未検証） |
| 3000 | 鉱脈の噂:着いて掘った跡を見て尽きたと知った | 1 |
| 3000 | 鉱脈の噂:着いて目にした鉱脈で裏付けた | 101 |
| 4242 | 世界側の決定で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 4242 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 I） |
| 4242 | 仲介:当人どうしを知覚した人が応じた（覚えている担い手を頼った） | 実走0件（未検証） |
| 4242 | 仲介:当人どうしを知覚した人が応じた（近い人を頼った） | 実走0件（未検証） |
| 4242 | 作り方:実際に作って覚えた（徒弟として親方の手ほどき） | 実走0件（未検証） |
| 4242 | 作り方:実際に作って覚えた（職人の工房で道具・手袋を作った） | 実走0件（未検証） |
| 4242 | 作り方:実際に作って覚えた（自作の成功） | 実走0件（未検証） |
| 4242 | 作り方を尋ねる:尋ねた人を知覚した知る人が答えた | 実走0件（未検証） |
| 4242 | 作り方を尋ねる:答える人がいなかった | 5 |
| 4242 | 利用者評価:知覚した治療者本人に届けた | 実走0件（未検証） |
| 4242 | 利用者評価:聞き手が自分の仮説の系譜と分かって受け取った | 実走0件（未検証） |
| 4242 | 危ない升:ふだんの会話で伝わった（迷った所を聞いた件数） | 7390 |
| 4242 | 同居の言葉:その日に一緒にいた身内の言葉を学んだ | 625 |
| 4242 | 同居の言葉:その日に身内を見ていない（学ばない） | 6126 |
| 4242 | 失敗:その場で知覚した人が目撃として覚えた（延べ人数） | 460875 |
| 4242 | 失敗:本人の経験として覚えた | 66769 |
| 4242 | 師に学ぶ:知覚している、行いを覚えている人に会って学んだ | 実走0件（未検証） |
| 4242 | 師に学ぶ:知覚している人に行いを覚えている人がいなかった（成立しなかった） | 87 |
| 4242 | 意見箱:宛先の治療者本人が読んだ | 実走0件（未検証） |
| 4242 | 成功パターン:聞き手がもう同じ系譜を持っていた（取り込まない） | 357 |
| 4242 | 成功パターン:聞き手が自分の問題と照合して取り込んだ | 835 |
| 4242 | 成功パターン:聞き手が覚えている語り手の大きな出来事から鵜呑みにした | 7 |
| 4242 | 概念の効き目:印を目にして守られた | 2999 |
| 4242 | 概念の効き目:印を知っているが目にしていない（守られない） | 1 |
| 4242 | 概念の効き目:海・山の民の溜め場の近くにいたが目にしていない（置かない。延べ） | 464 |
| 4242 | 概念の効き目:溜め場を目にした飢えた者が食べた | 実走0件（未検証） |
| 4242 | 概念の効き目:衣の材の溜め場を目にした者が衣を仕立てた | 実走0件（未検証） |
| 4242 | 概念の効き目:集いの場を目にした取り残された者が休んだ | 実走0件（未検証） |
| 4242 | 概念の名:名で語る人から聞いて名を覚えた（伝聞） | 270 |
| 4242 | 概念の名:名で語る人から聞いて名を覚えた（直接の経験あり） | 621 |
| 4242 | 概念の名:本人が名で呼ぶようになった（延べ人） | 20 |
| 4242 | 概念の命名:定着を見届けた担い手が名を付けた（初めて） | 5 |
| 4242 | 概念の実体:近くにあったが本人が目にしていない（使わない・ないと思う） | 250 |
| 4242 | 概念の実体:近くにあったが本人が知らない（使わない・ないと思う） | 726 |
| 4242 | 概念の担い手:実体を目にした住人が引き継いだ | 70 |
| 4242 | 概念の見届け:使われた回数が足りず廃れた | 20 |
| 4242 | 概念の見届け:担い手がおらず見届けを待った（延べ） | 254199 |
| 4242 | 概念の見届け:担い手が見た失敗が減らず廃れた | 12 |
| 4242 | 概念の見届け:担い手が見た失敗の減りで定着した | 8 |
| 4242 | 概念の見届け:立てる前に見た失敗が足りず廃れた | 91 |
| 4242 | 概念の評価:知っている実体の近くで失敗して下げた | 2942 |
| 4242 | 概念の語り:名で語られた良い評価・悪い評価を聞いて真似るかを考えた | 546 |
| 4242 | 稼ぎの道を教わる:知覚しているいちばん近い人に会って教わった | 実走0件（未検証） |
| 4242 | 稼ぎの道を教わる:荷を運ぶ姿を見た覚えのある人に会って教わった | 実走0件（未検証） |
| 4242 | 腕の立つ治療者を探す:助けた行いを覚えている人がいなかった | 433 |
| 4242 | 腕の立つ治療者を探す:助けた行いを覚えている人に頼ると決めた | 実走0件（未検証） |
| 4242 | 行いの語られ方:その場で見届けた人が目撃として覚えた（延べ） | 13751 |
| 4242 | 行いの語られ方:その場にいたが見届けていない（目撃にならない。延べ） | 244 |
| 4242 | 記録:同じ情報の潮珀結晶が世界の別の所にあったが封じた（以前なら封じなかった） | 610 |
| 4242 | 記録:書く衝動を溜めた（本人の w2 で。世界の平均は見ない） | 120837 |
| 4242 | 記録:近くに同じ記録があったが見えず書いた（人間の書き付け。以前なら書かなかった） | 61 |
| 4242 | 記録:近くに同じ記録があったが見えず書いた（海の民の潮珀結晶。以前なら書かなかった） | 62 |
| 4242 | 記録:近くの同じ記録を見て書かなかった（人間の書き付け） | 271 |
| 4242 | 記録:近くの同じ記録を見て書かなかった（山の民の砂絵） | 11 |
| 4242 | 記録:近くの同じ記録を見て書かなかった（海の民の潮珀結晶） | 255 |
| 4242 | 記録:近くの同じ記録を見て書かなかった（訳して書く） | 実走0件（未検証） |
| 4242 | 評価の窓:持ち主が当人を知覚しておらず見立てを待った（延べ） | 5036 |
| 4242 | 評価の窓:持ち主が当人を知覚して見立てた（延べ） | 3089 |
| 4242 | 評価の窓:期限まで当人に会えず来なくなったと読んだ | 16 |
| 4242 | 鉱脈の噂:着いて何もなく外れたと知った | 実走0件（未検証） |
| 4242 | 鉱脈の噂:着いて掘った跡を見て尽きたと知った | 実走0件（未検証） |
| 4242 | 鉱脈の噂:着いて目にした鉱脈で裏付けた | 137 |

## 個体モデルの塊の置き換え（2026-12-20 その12）

### カウンタの定義（対象経路・増やす条件と場所）。表のカウンタ名はコードの欄の名前そのまま（接頭辞「個体:」を除く）。番号は棚卸し 025bb89 の A-個体モデル（「情報」は A-情報・学習・概念・言語）

- 「1 出生のw4:…」：2026-12-20 設計判断項目8で出生時の w4 の式を外したので、この欄はもう増えない（出生した子は w4 中立 0。節「出生後の育ち」の「8 出生:…」と「育ち:」の欄）
- 「情報8 母語:生まれた場所で知覚した人の言葉から｜知覚した人がいなかった（親・血統だけ）」「情報8 母語:1kmの内にいたが知覚していない人（数えない。人数）」：情報・学習 8。2026-12-20 設計判断項目8から、生まれずに現れた人間（第一世代）の constructor だけで増える（出生した子の母語は出生後の蓄積で決まる。節「出生後の育ち」）。【実走】
- 「8 出生:w4は中立0・母語は未定着で生まれた（人間の子）」：設計判断項目8。WorldAgent の constructor（両親のある人間の出生ごと）。【実走】
- 「3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子）」：3。WorldAgent の constructor（両親のある人間の出生ごと）。【実走】
- 「5 行き先:<経路>:<何から>」：5。engine/NativeWays の bandAim（注意対象の今の位置／最後に見た場所／本人の今いる所から帯へ）・homeBandAim（本人の今いる所から故郷の帯へ）・partneredHighlanderAim（見えている伴侶／結ばれた場所・拠点／最後に見た伴侶の場所／手がかりなし）、AgentBehavior の霧の避け場・霧水を恵む所。山の民・海の民の行き先が決まったTickごと。【実走】
- 「6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた｜次の潮の変わり目までに稜線に届かず残留と記録した｜潮の変わり目までに稜線に歩いて着いた｜残留と記録された後に稜線に歩いて着いた」「6 山の民の帰還:帰り始めてから着くまでのTick（計）」：6。NativeWays.highlanderTideTurn・highlanderReached。【実走】
- 「8 人型:目に入る結節があった（Tick）｜結節は世界にあったが目に入っていない（使わない。Tick）｜結節が世界になかった（Tick）」：8。AgentBehavior.behaveNascentHighlander（人型の Tick ごと。後の二つの区別は測定のためだけに世界の数を見る）。【実走】
- 「9 伴侶との暮らし:本人の住まいへ｜自分の住まいがなく、見た覚えのある伴侶の住まいへ｜本人の住まいの場所へ（住まいの建物なし・伴侶の住まいの覚えなし）」：9。HumanWays.partnerHomeAim（伴侶のいる人間の行き先の Tick ごと）。【実走】
- 「9 血の周期:山寄り｜海寄り:…に浸りWが動いた（Tick）｜…へ向かう途中（Wは動かない。Tick）」：9。HumanBehavior の混血の周期。【実走】
- 「10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた｜そばに着いたが迷子が鈴守りを知覚していない（導けない。Tick）｜既に導いた迷子に付き添った（Tick）｜導かれた迷子は失語のまま（指折り語）｜導かれた人が自分で歩いている（Tick）｜導かれた人が自分で歩いて霧の線の下の導かれた先に着いた」：10。engine/BellGuide.guideLost・guidedStep。【実走】
- 「12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組）｜影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組）」：12。AgentInteraction（影響圏の内の組ごと、伝播の率が0でない時）。【実走】
- 「13 失語:霧の線の向こうで言葉を失った（Wは書き換えない）」：13。AgentInteraction の失語の分岐。【実走】
- 「14 活動のWと濁り:<活動>:その場で知覚した人と共にした日に掛けた｜その場で共にした人を知覚していない（掛けない。延べ）」「14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた｜関わった相手を知覚していない（掛けない）」「14 夕べの濁り・W:…」「14 酒場・語りの職のW:…」：14。engine/SharedActivity.lifestyleShared・conflictShared、HumanBehavior の夕べの席・酒場の職。【実走】
- 「15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ｜…がいない」：15。Carrying の原料の買い付け（覚えている供給者がいない時の、目で探す段）。【実走】
- 「残した経路:…」：置き換えずに残した経路（1 の知覚した人の今の w の直接読み（2026-12-20 設計判断項目8で外したので、この欄はもう増えない）、7 の世界の砂絵・結節の数（2026-12-20 に場所ごとの容量へ置き換えたので、この欄はもう増えない。節「砂絵・潮珀結節の場所ごとの容量」）、9 の鉱脈を探す地点の式、11 の世界の霧水の在庫（2026-12-20 に場所ごとの在庫へ置き換えたので、この欄はもう増えない）、12 の送り手の今の W の直接読み、情報 5 の話し手の今の W）。この欄は「世界側の決定・他人の内部の参照」（残した経路）の件数そのもの。【実走】
- 世界側の決定・台本・固定式で進んだ件数（置き換えた経路）：数える場所はない（コードから経路を外した）。確かめは構造確認 scripts/emergence/individualStructureCheck.ts（P）。【構造確認】
- 知覚していない事実・他人の内部を参照した件数（置き換えた経路）：同上（経路なし）。【構造確認】

### 項目ごとの件数（個体:）

| シード | カウンタ | 件数 |
| --- | --- | --- |
| 1000 | 世界側の決定・台本・固定式で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 1000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 1000 | 10 鈴守り:導かれた人が自分で歩いて霧の線の下の導かれた先に着いた | 実走0件（未検証） |
| 1000 | 10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた | 実走0件（未検証） |
| 1000 | 12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組） | 650209 |
| 1000 | 12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組） | 59435 |
| 1000 | 13 失語:霧の線の向こうで言葉を失った（Wは書き換えない） | 実走0件（未検証） |
| 1000 | 14 活動のWと濁り:commerce:その場で共にした人を知覚していない（掛けない。延べ） | 46 |
| 1000 | 14 活動のWと濁り:commerce:その場で知覚した人と共にした日に掛けた | 24 |
| 1000 | 14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた | 235 |
| 1000 | 14 活動のWと濁り:conflict:関わった相手を知覚していない（掛けない） | 389 |
| 1000 | 14 活動のWと濁り:tavern:その場で知覚した人と共にした日に掛けた | 実走0件（未検証） |
| 1000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人がいない | 3217 |
| 1000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ | 187 |
| 1000 | 3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子） | 実走0件（未検証） |
| 1000 | 5 行き先:反抗した山の民:本人の今いる所から帯へ | 20224 |
| 1000 | 5 行き先:反抗した山の民:注意対象の今の位置（見えている） | 480 |
| 1000 | 5 行き先:反抗した山の民:注意対象の最後に見た場所 | 12472 |
| 1000 | 5 行き先:帰ろうとしている反抗した海の民:本人の今いる所から故郷の帯へ | 4813 |
| 1000 | 5 行き先:帰ろうとしている山の民:本人の今いる所から故郷の帯へ | 6566 |
| 1000 | 5 行き先:帰ろうとしている海の民:本人の今いる所から故郷の帯へ | 28079 |
| 1000 | 5 行き先:故郷の海の民:本人の今いる所から故郷の帯へ | 400372 |
| 1000 | 5 行き先:濃霧に乗る山の民:本人の今いる所から帯へ | 20145 |
| 1000 | 5 行き先:濃霧に乗る山の民:注意対象の今の位置（見えている） | 533 |
| 1000 | 5 行き先:濃霧に乗る山の民:注意対象の最後に見た場所 | 11364 |
| 1000 | 5 行き先:稜線の山の民:本人の今いる所から故郷の帯へ | 73662 |
| 1000 | 5 行き先:越境した山の民:本人の今いる所から帯へ | 21981 |
| 1000 | 5 行き先:越境した山の民:注意対象の今の位置（見えている） | 200 |
| 1000 | 5 行き先:越境した山の民:注意対象の最後に見た場所 | 11861 |
| 1000 | 5 行き先:越境した海の民:本人の今いる所から帯へ | 93068 |
| 1000 | 5 行き先:霧水を恵む山の民:本人の今いる所から境界の高さへ | 12497 |
| 1000 | 6 山の民の帰還:帰り始めてから着くまでのTick（計） | 6172 |
| 1000 | 6 山の民の帰還:次の潮の変わり目までに稜線に届かず残留と記録した | 実走0件（未検証） |
| 1000 | 6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた | 495 |
| 1000 | 6 山の民の帰還:潮の変わり目までに稜線に歩いて着いた | 452 |
| 1000 | 8 人型:目に入る結節があった（Tick） | 19599 |
| 1000 | 8 人型:結節は世界にあったが目に入っていない（使わない。Tick） | 2808 |
| 1000 | 8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 実走0件（未検証） |
| 1000 | 9 伴侶との暮らし:本人の住まいへ（Tick） | 実走0件（未検証） |
| 1000 | 9 伴侶との暮らし:自分の住まいがなく、見た覚えのある伴侶の住まいへ（Tick） | 実走0件（未検証） |
| 1000 | 9 血の周期:山寄り:山麓の霧に浸りWが動いた（Tick） | 259 |
| 1000 | 9 血の周期:山寄り:山麓へ向かう途中（Wは動かない。Tick） | 502 |
| 1000 | 9 血の周期:海寄り:水辺へ向かう途中（Wは動かない。Tick） | 417 |
| 1000 | 9 血の周期:海寄り:満潮の水辺に浸りWが動いた（Tick） | 534 |
| 1000 | 情報8 母語:生まれた場所で知覚した人の言葉から | 実走0件（未検証） |
| 1000 | 残した経路:9 鉱脈を探す地点:世界の日と id の式（Tick） | 1030 |
| 2000 | 世界側の決定・台本・固定式で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 2000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 2000 | 10 鈴守り:導かれた人が自分で歩いて霧の線の下の導かれた先に着いた | 実走0件（未検証） |
| 2000 | 10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた | 実走0件（未検証） |
| 2000 | 12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組） | 642425 |
| 2000 | 12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組） | 40945 |
| 2000 | 13 失語:霧の線の向こうで言葉を失った（Wは書き換えない） | 実走0件（未検証） |
| 2000 | 14 活動のWと濁り:commerce:その場で共にした人を知覚していない（掛けない。延べ） | 41 |
| 2000 | 14 活動のWと濁り:commerce:その場で知覚した人と共にした日に掛けた | 8 |
| 2000 | 14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた | 166 |
| 2000 | 14 活動のWと濁り:conflict:関わった相手を知覚していない（掛けない） | 409 |
| 2000 | 14 活動のWと濁り:tavern:その場で知覚した人と共にした日に掛けた | 実走0件（未検証） |
| 2000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人がいない | 3906 |
| 2000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ | 171 |
| 2000 | 3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子） | 実走0件（未検証） |
| 2000 | 5 行き先:反抗した山の民:本人の今いる所から帯へ | 18802 |
| 2000 | 5 行き先:反抗した山の民:注意対象の今の位置（見えている） | 311 |
| 2000 | 5 行き先:反抗した山の民:注意対象の最後に見た場所 | 11777 |
| 2000 | 5 行き先:反抗した海の民:注意対象の最後に見た場所 | 62 |
| 2000 | 5 行き先:帰ろうとしている反抗した海の民:本人の今いる所から故郷の帯へ | 5278 |
| 2000 | 5 行き先:帰ろうとしている山の民:本人の今いる所から故郷の帯へ | 6381 |
| 2000 | 5 行き先:帰ろうとしている海の民:本人の今いる所から故郷の帯へ | 27704 |
| 2000 | 5 行き先:故郷の海の民:本人の今いる所から故郷の帯へ | 412048 |
| 2000 | 5 行き先:濃霧に乗る山の民:本人の今いる所から帯へ | 22778 |
| 2000 | 5 行き先:濃霧に乗る山の民:注意対象の今の位置（見えている） | 389 |
| 2000 | 5 行き先:濃霧に乗る山の民:注意対象の最後に見た場所 | 10620 |
| 2000 | 5 行き先:稜線の山の民:本人の今いる所から故郷の帯へ | 69395 |
| 2000 | 5 行き先:越境した山の民:本人の今いる所から帯へ | 23246 |
| 2000 | 5 行き先:越境した山の民:注意対象の今の位置（見えている） | 65 |
| 2000 | 5 行き先:越境した山の民:注意対象の最後に見た場所 | 9582 |
| 2000 | 5 行き先:越境した海の民:本人の今いる所から帯へ | 94627 |
| 2000 | 5 行き先:霧水を恵む山の民:本人の今いる所から境界の高さへ | 12744 |
| 2000 | 6 山の民の帰還:帰り始めてから着くまでのTick（計） | 6015 |
| 2000 | 6 山の民の帰還:次の潮の変わり目までに稜線に届かず残留と記録した | 1 |
| 2000 | 6 山の民の帰還:残留と記録された後に稜線に歩いて着いた | 1 |
| 2000 | 6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた | 484 |
| 2000 | 6 山の民の帰還:潮の変わり目までに稜線に歩いて着いた | 451 |
| 2000 | 8 人型:目に入る結節があった（Tick） | 19548 |
| 2000 | 8 人型:結節は世界にあったが目に入っていない（使わない。Tick） | 2900 |
| 2000 | 8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 実走0件（未検証） |
| 2000 | 9 伴侶との暮らし:本人の住まいへ（Tick） | 実走0件（未検証） |
| 2000 | 9 伴侶との暮らし:自分の住まいがなく、見た覚えのある伴侶の住まいへ（Tick） | 実走0件（未検証） |
| 2000 | 9 血の周期:山寄り:山麓の霧に浸りWが動いた（Tick） | 274 |
| 2000 | 9 血の周期:山寄り:山麓へ向かう途中（Wは動かない。Tick） | 620 |
| 2000 | 9 血の周期:海寄り:水辺へ向かう途中（Wは動かない。Tick） | 465 |
| 2000 | 9 血の周期:海寄り:満潮の水辺に浸りWが動いた（Tick） | 559 |
| 2000 | 情報8 母語:生まれた場所で知覚した人の言葉から | 実走0件（未検証） |
| 2000 | 残した経路:9 鉱脈を探す地点:世界の日と id の式（Tick） | 1160 |
| 3000 | 世界側の決定・台本・固定式で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 3000 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 3000 | 10 鈴守り:導かれた人が自分で歩いて霧の線の下の導かれた先に着いた | 実走0件（未検証） |
| 3000 | 10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた | 実走0件（未検証） |
| 3000 | 12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組） | 642738 |
| 3000 | 12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組） | 37488 |
| 3000 | 13 失語:霧の線の向こうで言葉を失った（Wは書き換えない） | 実走0件（未検証） |
| 3000 | 14 活動のWと濁り:commerce:その場で共にした人を知覚していない（掛けない。延べ） | 52 |
| 3000 | 14 活動のWと濁り:commerce:その場で知覚した人と共にした日に掛けた | 7 |
| 3000 | 14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた | 211 |
| 3000 | 14 活動のWと濁り:conflict:関わった相手を知覚していない（掛けない） | 402 |
| 3000 | 14 活動のWと濁り:tavern:その場で知覚した人と共にした日に掛けた | 実走0件（未検証） |
| 3000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人がいない | 3573 |
| 3000 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ | 245 |
| 3000 | 3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子） | 実走0件（未検証） |
| 3000 | 5 行き先:反抗した山の民:本人の今いる所から帯へ | 19053 |
| 3000 | 5 行き先:反抗した山の民:注意対象の今の位置（見えている） | 217 |
| 3000 | 5 行き先:反抗した山の民:注意対象の最後に見た場所 | 15690 |
| 3000 | 5 行き先:反抗した海の民:本人の今いる所から帯へ | 117 |
| 3000 | 5 行き先:帰ろうとしている反抗した海の民:本人の今いる所から故郷の帯へ | 5136 |
| 3000 | 5 行き先:帰ろうとしている山の民:本人の今いる所から故郷の帯へ | 6407 |
| 3000 | 5 行き先:帰ろうとしている海の民:本人の今いる所から故郷の帯へ | 29252 |
| 3000 | 5 行き先:故郷の海の民:本人の今いる所から故郷の帯へ | 400046 |
| 3000 | 5 行き先:濃霧に乗る山の民:本人の今いる所から帯へ | 19293 |
| 3000 | 5 行き先:濃霧に乗る山の民:注意対象の今の位置（見えている） | 256 |
| 3000 | 5 行き先:濃霧に乗る山の民:注意対象の最後に見た場所 | 9984 |
| 3000 | 5 行き先:稜線の山の民:本人の今いる所から故郷の帯へ | 72191 |
| 3000 | 5 行き先:越境した山の民:本人の今いる所から帯へ | 21548 |
| 3000 | 5 行き先:越境した山の民:注意対象の今の位置（見えている） | 14 |
| 3000 | 5 行き先:越境した山の民:注意対象の最後に見た場所 | 11525 |
| 3000 | 5 行き先:越境した海の民:本人の今いる所から帯へ | 100970 |
| 3000 | 5 行き先:霧水を恵む山の民:本人の今いる所から境界の高さへ | 13018 |
| 3000 | 6 山の民の帰還:帰り始めてから着くまでのTick（計） | 5654 |
| 3000 | 6 山の民の帰還:次の潮の変わり目までに稜線に届かず残留と記録した | 6 |
| 3000 | 6 山の民の帰還:残留と記録された後に稜線に歩いて着いた | 2 |
| 3000 | 6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた | 477 |
| 3000 | 6 山の民の帰還:潮の変わり目までに稜線に歩いて着いた | 434 |
| 3000 | 8 人型:目に入る結節があった（Tick） | 19529 |
| 3000 | 8 人型:結節は世界にあったが目に入っていない（使わない。Tick） | 3577 |
| 3000 | 8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 実走0件（未検証） |
| 3000 | 9 伴侶との暮らし:本人の住まいへ（Tick） | 実走0件（未検証） |
| 3000 | 9 伴侶との暮らし:自分の住まいがなく、見た覚えのある伴侶の住まいへ（Tick） | 実走0件（未検証） |
| 3000 | 9 血の周期:山寄り:山麓の霧に浸りWが動いた（Tick） | 328 |
| 3000 | 9 血の周期:山寄り:山麓へ向かう途中（Wは動かない。Tick） | 387 |
| 3000 | 9 血の周期:海寄り:水辺へ向かう途中（Wは動かない。Tick） | 476 |
| 3000 | 9 血の周期:海寄り:満潮の水辺に浸りWが動いた（Tick） | 513 |
| 3000 | 情報8 母語:生まれた場所で知覚した人の言葉から | 実走0件（未検証） |
| 3000 | 残した経路:9 鉱脈を探す地点:世界の日と id の式（Tick） | 906 |
| 4242 | 世界側の決定・台本・固定式で進んだ件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 4242 | 知覚していない事実・他人の内部を参照した件数（置き換えた経路） | 0（経路なし。構造確認 P） |
| 4242 | 10 鈴守り:導かれた人が自分で歩いて霧の線の下の導かれた先に着いた | 実走0件（未検証） |
| 4242 | 10 鈴守り:迷子が鈴守りを知覚し、導かれた先を覚えた | 実走0件（未検証） |
| 4242 | 12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組） | 661609 |
| 4242 | 12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組） | 36064 |
| 4242 | 13 失語:霧の線の向こうで言葉を失った（Wは書き換えない） | 実走0件（未検証） |
| 4242 | 14 活動のWと濁り:commerce:その場で共にした人を知覚していない（掛けない。延べ） | 24 |
| 4242 | 14 活動のWと濁り:commerce:その場で知覚した人と共にした日に掛けた | 19 |
| 4242 | 14 活動のWと濁り:conflict:知覚した相手と共にした日に掛けた | 164 |
| 4242 | 14 活動のWと濁り:conflict:関わった相手を知覚していない（掛けない） | 435 |
| 4242 | 14 活動のWと濁り:tavern:その場で知覚した人と共にした日に掛けた | 実走0件（未検証） |
| 4242 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人がいない | 3024 |
| 4242 | 15 原料の買い先:知覚している、荷を運ぶ姿を見た人のもとへ | 212 |
| 4242 | 3 出生:親の塩貨・手袋が自動で移らずに生まれた（人間の子） | 実走0件（未検証） |
| 4242 | 5 行き先:反抗した山の民:本人の今いる所から帯へ | 17517 |
| 4242 | 5 行き先:反抗した山の民:注意対象の今の位置（見えている） | 410 |
| 4242 | 5 行き先:反抗した山の民:注意対象の最後に見た場所 | 15313 |
| 4242 | 5 行き先:反抗した海の民:注意対象の最後に見た場所 | 32 |
| 4242 | 5 行き先:帰ろうとしている反抗した海の民:本人の今いる所から故郷の帯へ | 5477 |
| 4242 | 5 行き先:帰ろうとしている山の民:本人の今いる所から故郷の帯へ | 6071 |
| 4242 | 5 行き先:帰ろうとしている海の民:本人の今いる所から故郷の帯へ | 29486 |
| 4242 | 5 行き先:故郷の海の民:本人の今いる所から故郷の帯へ | 395470 |
| 4242 | 5 行き先:濃霧に乗る山の民:本人の今いる所から帯へ | 17890 |
| 4242 | 5 行き先:濃霧に乗る山の民:注意対象の今の位置（見えている） | 599 |
| 4242 | 5 行き先:濃霧に乗る山の民:注意対象の最後に見た場所 | 12257 |
| 4242 | 5 行き先:稜線の山の民:本人の今いる所から故郷の帯へ | 72801 |
| 4242 | 5 行き先:越境した山の民:本人の今いる所から帯へ | 19995 |
| 4242 | 5 行き先:越境した山の民:注意対象の今の位置（見えている） | 30 |
| 4242 | 5 行き先:越境した山の民:注意対象の最後に見た場所 | 12295 |
| 4242 | 5 行き先:越境した海の民:本人の今いる所から帯へ | 96354 |
| 4242 | 5 行き先:霧水を恵む山の民:本人の今いる所から境界の高さへ | 13817 |
| 4242 | 6 山の民の帰還:帰り始めてから着くまでのTick（計） | 5685 |
| 4242 | 6 山の民の帰還:次の潮の変わり目までに稜線に届かず残留と記録した | 実走0件（未検証） |
| 4242 | 6 山の民の帰還:潮が満ちて稜線へ歩いて帰り始めた | 472 |
| 4242 | 6 山の民の帰還:潮の変わり目までに稜線に歩いて着いた | 428 |
| 4242 | 8 人型:目に入る結節があった（Tick） | 19939 |
| 4242 | 8 人型:結節は世界にあったが目に入っていない（���わない。Tick） | 2373 |
| 4242 | 8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 実走0件（未検証） |
| 4242 | 9 伴侶との暮らし:本人の住まいへ（Tick） | 実走0件（未検証） |
| 4242 | 9 伴侶との暮らし:自分の住まいがなく、見た覚えのある伴侶の住まいへ（Tick） | 実走0件（未検証） |
| 4242 | 9 血の周期:山寄り:山麓の霧に浸りWが動いた（Tick） | 269 |
| 4242 | 9 血の周期:山寄り:山麓へ向かう途中（Wは動かない。Tick） | 517 |
| 4242 | 9 血の周期:海寄り:水辺へ向かう途中（Wは動かない。Tick） | 398 |
| 4242 | 9 血の周期:海寄り:満潮の水辺に浸りWが動いた（Tick） | 467 |
| 4242 | 情報8 母語:生まれた場所で知覚した人の言葉から | 実走0件（未検証） |
| 4242 | 残した経路:9 鉱脈を探す地点:世界の日と id の式（Tick） | 1131 |

## 行き先の一つの判断（decideTarget の種族切替の統合。2026-12-20）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「判断:」を除く）

- 「一つの判断で行き先が決まった:<種族>」：src/models/OneJudgment.ts の decideOne が、段の並び（JUDGMENT_STAGES）を上から通り、最初に行き先を返した段で決まった時に1回（engine/JudgmentMeter.noteDecided）。個体の行き先の判断（AgentBehavior.decideTarget → decideOne）ごと。種族は測定のためだけに読む。【実走】
- 「段:<種族>:<段の名前>」：同じ場所。行き先を返した段。【実走】
- 「材料:<種族>:<判断材料>」「段と材料:<種族>:<段>:<判断材料>」：同じ場所。判断材料は、行き先を返す場所で groundFrom が付けた印（知覚した対象／最後に見た場所／本人の今いる位置＋帯／記憶／身体の状態）。印を付けていない返りは「未分離」（人里の暮らしの段の中＝HumanBehavior は今回印を付けていない）。【実走】
- 種族で関数が切り替わった件数：数える場所はない（decideTarget から種族で nativePurposeTarget／behaveHighlander／behaveAbyssal／behaveHuman を切り替える経路を外した）。確かめは構造確認 scripts/emergence/oneJudgmentStructureCheck.ts（J0）。【構造確認】
- 同じ知覚・欲求・記憶・身体の条件なら種族が違っても同じ判断の流れを通ること、種族差が身体の条件の違いだけから出ること：同じ構造確認（J1・J2。身体の条件を強制した状態）。【構造確認】

### シード1000：種族ごとの件数

| 種族 | 種族で関数が切り替わった件数 | 一つの判断で行き先が決まった | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 0（経路なし。構造確認 J0） | 337350 | 27795 | 38155 | 167748 | 49628 | 54024 | 0 |
| abyssal | 0（経路なし。構造確認 J0） | 622567 | 8843 | 21861 | 526332 | 7793 | 57738 | 0 |
| human | 0（経路なし。構造確認 J0） | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード1000：段ごと・判断材料ごとの件数（身体の条件から行き先を返しうる段。0件は「実走0件（未検証）」）

| 種族 | 段 | 件数 | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 引き受けた務め・職 | 16467 | 0 | 0 | 0 | 16467 | 0 | 0 |
| highlander | 形を成していない身体 | 93024 | 26582 | 2458 | 12673 | 33161 | 18150 | 0 |
| highlander | 終わりの身体 | 35874 | 0 | 0 | 0 | 0 | 35874 | 0 |
| highlander | 反抗（伴侶との暮らしより先の身体） | 33176 | 480 | 12472 | 20224 | 0 | 0 | 0 |
| highlander | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 稜線へ歩いて帰る途中 | 6566 | 0 | 0 | 6566 | 0 | 0 | 0 |
| highlander | 越境中 | 34042 | 200 | 11861 | 21981 | 0 | 0 | 0 |
| highlander | 霧 | 44539 | 533 | 11364 | 32642 | 0 | 0 | 0 |
| highlander | 故郷の帯 | 73662 | 0 | 0 | 73662 | 0 | 0 | 0 |
| abyssal | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 引き受けた務め・職 | 7793 | 0 | 0 | 0 | 7793 | 0 | 0 |
| abyssal | 終わりの身体 | 57738 | 0 | 0 | 0 | 0 | 57738 | 0 |
| abyssal | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 反抗（伴侶のない時） | 4813 | 0 | 0 | 4813 | 0 | 0 | 0 |
| abyssal | 越境中 | 151851 | 8843 | 21861 | 121147 | 0 | 0 | 0 |
| abyssal | 故郷の帯 | 400372 | 0 | 0 | 400372 | 0 | 0 | 0 |
| human | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| human | 人里の暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード2000：種族ごとの件数

| 種族 | 種族で関数が切り替わった件数 | 一つの判断で行き先が決まった | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 0（経路なし。構造確認 J0） | 327742 | 26010 | 34422 | 166043 | 50454 | 50813 | 0 |
| abyssal | 0（経路なし。構造確認 J0） | 627816 | 7084 | 15637 | 539657 | 5976 | 59462 | 0 |
| human | 0（経路なし。構造確認 J0） | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード2000：段ごと・判断材料ごとの件数（身体の条件から行き先を返しうる段。0件は「実走0件（未検証）」）

| 種族 | 段 | 件数 | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 引き受けた務め・職 | 16561 | 0 | 0 | 0 | 16561 | 0 | 0 |
| highlander | 形を成していない身体 | 92218 | 25245 | 2443 | 12697 | 33893 | 17940 | 0 |
| highlander | 終わりの身体 | 32873 | 0 | 0 | 0 | 0 | 32873 | 0 |
| highlander | 反抗（伴侶との暮らしより先の身体） | 30890 | 311 | 11777 | 18802 | 0 | 0 | 0 |
| highlander | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 稜線へ歩いて帰る途中 | 6381 | 0 | 0 | 6381 | 0 | 0 | 0 |
| highlander | 越境中 | 32893 | 65 | 9582 | 23246 | 0 | 0 | 0 |
| highlander | 霧 | 46531 | 389 | 10620 | 35522 | 0 | 0 | 0 |
| highlander | 故郷の帯 | 69395 | 0 | 0 | 69395 | 0 | 0 | 0 |
| abyssal | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 引き受けた務め・職 | 5976 | 0 | 0 | 0 | 5976 | 0 | 0 |
| abyssal | 終わりの身体 | 59462 | 0 | 0 | 0 | 0 | 59462 | 0 |
| abyssal | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 反抗（伴侶のない時） | 5340 | 0 | 62 | 5278 | 0 | 0 | 0 |
| abyssal | 越境中 | 144990 | 7084 | 15575 | 122331 | 0 | 0 | 0 |
| abyssal | 故郷の帯 | 412048 | 0 | 0 | 412048 | 0 | 0 | 0 |
| human | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| human | 人里の暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード3000：種族ごとの件数

| 種族 | 種族で関数が切り替わった件数 | 一つの判断で行き先が決まった | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 0（経路なし。構造確認 J0） | 334972 | 26980 | 40558 | 165061 | 48952 | 53421 | 0 |
| abyssal | 0（経路なし。構造確認 J0） | 627400 | 7163 | 15772 | 535521 | 7193 | 61751 | 0 |
| human | 0（経路なし。構造確認 J0） | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード3000：段ごと・判断材料ごとの件数（身体の条件から行き先を返しうる段。0件は「実走0件（未検証）」）

| 種族 | 段 | 件数 | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 引き受けた務め・職 | 16376 | 0 | 0 | 0 | 16376 | 0 | 0 |
| highlander | 形を成していない身体 | 94159 | 26493 | 3359 | 13551 | 32576 | 18180 | 0 |
| highlander | 終わりの身体 | 35241 | 0 | 0 | 0 | 0 | 35241 | 0 |
| highlander | 反抗（伴侶との暮らしより先の身体） | 34960 | 217 | 15690 | 19053 | 0 | 0 | 0 |
| highlander | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 稜線へ歩いて帰る途中 | 6407 | 0 | 0 | 6407 | 0 | 0 | 0 |
| highlander | 越境中 | 33087 | 14 | 11525 | 21548 | 0 | 0 | 0 |
| highlander | 霧 | 42551 | 256 | 9984 | 32311 | 0 | 0 | 0 |
| highlander | 故郷の帯 | 72191 | 0 | 0 | 72191 | 0 | 0 | 0 |
| abyssal | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 引き受けた務め・職 | 7193 | 0 | 0 | 0 | 7193 | 0 | 0 |
| abyssal | 終わりの身体 | 61751 | 0 | 0 | 0 | 0 | 61751 | 0 |
| abyssal | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 反抗（伴侶のない時） | 5253 | 0 | 0 | 5253 | 0 | 0 | 0 |
| abyssal | 越境中 | 153157 | 7163 | 15772 | 130222 | 0 | 0 | 0 |
| abyssal | 故郷の帯 | 400046 | 0 | 0 | 400046 | 0 | 0 | 0 |
| human | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| human | 人里の暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード4242：種族ごとの件数

| 種族 | 種族で関数が切り替わった件数 | 一つの判断で行き先が決まった | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 0（経路なし。構造確認 J0） | 335137 | 27892 | 42395 | 160279 | 50900 | 53671 | 0 |
| abyssal | 0（経路なし。構造確認 J0） | 626331 | 8878 | 21890 | 526787 | 6166 | 62610 | 0 |
| human | 0（経路なし。構造確認 J0） | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

### シード4242：段ごと・判断材料ごとの件数（身体の条件から行き先を返しうる段。0件は「実走0件（未検証）」）

| 種族 | 段 | 件数 | 知覚した対象 | 最後に見た場所 | 本人の今いる位置＋帯 | 記憶 | 身体の状態 | 未分離 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| highlander | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 引き受けた務め・職 | 17915 | 0 | 0 | 0 | 17915 | 0 | 0 |
| highlander | 形を成していない身体 | 92766 | 26853 | 2530 | 12188 | 32985 | 18210 | 0 |
| highlander | 終わりの身体 | 35461 | 0 | 0 | 0 | 0 | 35461 | 0 |
| highlander | 反抗（伴侶との暮らしより先の身体） | 33240 | 410 | 15313 | 17517 | 0 | 0 | 0 |
| highlander | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| highlander | 稜線へ歩いて帰る途中 | 6071 | 0 | 0 | 6071 | 0 | 0 | 0 |
| highlander | 越境中 | 32320 | 30 | 12295 | 19995 | 0 | 0 | 0 |
| highlander | 霧 | 44563 | 599 | 12257 | 31707 | 0 | 0 | 0 |
| highlander | 故郷の帯 | 72801 | 0 | 0 | 72801 | 0 | 0 | 0 |
| abyssal | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 引き受けた務め・職 | 6166 | 0 | 0 | 0 | 6166 | 0 | 0 |
| abyssal | 終わりの身体 | 62610 | 0 | 0 | 0 | 0 | 62610 | 0 |
| abyssal | 伴侶との暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| abyssal | 反抗（伴侶のない時） | 5509 | 0 | 32 | 5477 | 0 | 0 | 0 |
| abyssal | 越境中 | 156576 | 8878 | 21858 | 125840 | 0 | 0 | 0 |
| abyssal | 故郷の帯 | 395470 | 0 | 0 | 395470 | 0 | 0 | 0 |
| human | 夜の家族の拠点 | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |
| human | 人里の暮らし | 実走0件（未検証） | 0 | 0 | 0 | 0 | 0 | 0 |

## 霧水の場所ごとの在庫（世界で一つの kirimizuStock の置き換え。2026-12-20）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「霧水在庫:」を除く）

- 場所：粗い場の区画（src/models/SpaceTypes.coarseIndex。16列×24行＝384区画。placeClimate が霧を読む区画と同じ）。番号は 行×16＋列。
- 「凝結:量:<場所>」「凝結:件:<場所>」：src/engine/KirimizuPlaces.condenseAndEvaporateByPlace（FateAndMortalityProcessor.processEnvironmentMaintenance から毎Tick）。その場所の霧（placeClimate）が 0.40 を超え、その場所の在庫が 160 未満の時、MIST_CONDENSATION × その場所の霧 を足した量と回数。【実走】
- 「蒸発:量:<場所>」：同じ場所。その場所の在庫 × KIRIMIZU_EVAPORATION × (1 − その場所の霧) を引いた量。【実走】
- 「山の民が恵んだ:量:<場所>」「山の民が恵んだ:件:<場所>」：src/models/BandStages.mistStage（霧の身体の段。本人の感じた霧 > 0.38）。本人のいる場所（kirimizuPlaceOf(本人の x, y)）の在庫へ 0.1 × 世界の霧の時計（従来の rawMist）を足した量（上限180で切れた後の実際の増分）と回数。【実走】
- 「神殿で消費された:<経路>:<場所>」：本人が着いた神殿の立つ場所の在庫を1減らした回数。経路は 神殿（HumanBehavior。濁り85以上・塩貨8以上で向かい、Venues.isAt で着いた時）／神殿の代替（LearningCountermeasures の drink_mist_water。売り手から買えず、Venues.venueAt＋isAt で神殿に着いている時）。【実走】
- 「着いた場所の在庫がなかった:<経路>:<場所>」：着いたが、その神殿の場所の在庫が足りなかった回数（神殿の代替は塩貨が足りた時だけ）。【実走】
- 「比べた:<経路>」「着いていない場所の在庫が動いた:<経路>」：src/engine/KirimizuMeter.noteOthersMoved。各経路の前後で384区画すべての在庫を比べ、本人の場所（恵みは本人のいる場所、消費は着いた神殿の場所。着いていない時は場所なし）以外で値が変わった場所の数。経路：山の民の恵み／神殿（HumanBehavior）／神殿へ向かう途中（HumanBehavior）／神殿の代替（LearningCountermeasures）／神殿の代替に着いていない（LearningCountermeasures）。【実走】
- 世界の在庫を読んだ・減らした件数：数える場所はない（state.kirimizuStock を消した。読み手・書き手なし）。確かめは構造確認 scripts/emergence/kirimizuPlacesStructureCheck.ts（K0）。【構造確認】
- 霧の濃い場所と薄い場所で在庫の付き方が違うこと、遠くの神殿の在庫が本人の消費で減らないこと、山の民の恵みが本人のいる場所にだけ付くこと：同じ構造確認（K1〜K4。強制した状態）。【構造確認】

### シード1000：経路ごとの合計

| 経路 | 量（計） | 件数（計） | 起きた場所の数 |
| --- | --- | --- | --- |
| 凝結 | 66126.01 | 659884 | 269 |
| 蒸発 | 86295.99 | n/a（毎Tick全区画） | 384 |
| 山の民が恵んだ | 3787.22 | 44539 | 207 |
| 神殿で消費された:神殿（HumanBehavior） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿（HumanBehavior） | n/a | 0 | 0 |
| 神殿で消費された:神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿の代替（LearningCountermeasures） | n/a | 0 | 0 |
| 世界の在庫を読んだ・減らした | 0（経路なし。構造確認 K0） | 0（経路なし。構造確認 K0） | n/a |

### シード1000：着いていない場所の在庫が動いた件数（経路ごと）

| 経路 | 比べた回数 | 着いていない場所の在庫が動いた（場所の数の計） |
| --- | --- | --- |
| 山の民の恵み | 44539 | 0 |
| 神殿（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿へ向かう途中（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替に着いていない（LearningCountermeasures） | 3 | 0 |

### シード1000：場所ごと（凝結・恵み・消費・在庫切れのどれかが起きた場所。269区画）

| 場所 | 凝結 量 | 凝結 件 | 蒸発 量 | 山の民が恵んだ 量 | 山の民が恵んだ 件 | 消費:神殿（HumanBehavior） | 消費:神殿の代替（LearningCountermeasures） | 在庫がなかった:神殿（HumanBehavior） | 在庫がなかった:神殿の代替（LearningCountermeasures） | 終了時の在庫 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0（x 0.000〜0.063、y 0.000〜0.042） | 237.49 | 2520 | 278.41 | 0 | 0 | 0 | 0 | 0 | 0 | 9.07 |
| 1（x 0.063〜0.125、y 0.000〜0.042） | 280.75 | 2685 | 319.49 | 0 | 0 | 0 | 0 | 0 | 0 | 11.27 |
| 2（x 0.125〜0.188、y 0.000〜0.042） | 291.21 | 2712 | 329.40 | 0 | 0 | 0 | 0 | 0 | 0 | 11.81 |
| 3（x 0.188〜0.250、y 0.000〜0.042） | 281.78 | 2682 | 320.46 | 0 | 0 | 0 | 0 | 0 | 0 | 11.32 |
| 4（x 0.250〜0.313、y 0.000〜0.042） | 278.34 | 2675 | 317.17 | 0 | 0 | 0 | 0 | 0 | 0 | 11.17 |
| 5（x 0.313〜0.375、y 0.000〜0.042） | 219.07 | 2440 | 260.82 | 0 | 0 | 0 | 0 | 0 | 0 | 8.26 |
| 6（x 0.375〜0.438、y 0.000〜0.042） | 210.31 | 2396 | 252.40 | 0 | 0 | 0 | 0 | 0 | 0 | 7.91 |
| 7（x 0.438〜0.500、y 0.000〜0.042） | 293.60 | 2720 | 331.49 | 0 | 0 | 0 | 0 | 0 | 0 | 12.11 |
| 8（x 0.500〜0.563、y 0.000〜0.042） | 282.16 | 2680 | 320.78 | 0.15 | 2 | 0 | 0 | 0 | 0 | 11.53 |
| 9（x 0.563〜0.625、y 0.000〜0.042） | 190.43 | 2285 | 233.69 | 0.36 | 5 | 0 | 0 | 0 | 0 | 7.10 |
| 10（x 0.625〜0.688、y 0.000〜0.042） | 208.09 | 2375 | 250.71 | 0.60 | 7 | 0 | 0 | 0 | 0 | 7.97 |
| 11（x 0.688〜0.750、y 0.000〜0.042） | 260.30 | 2599 | 299.95 | 0 | 0 | 0 | 0 | 0 | 0 | 10.36 |
| 12（x 0.750〜0.813、y 0.000〜0.042） | 276.31 | 2660 | 321.57 | 9.76 | 110 | 0 | 0 | 0 | 0 | 14.50 |
| 13（x 0.813〜0.875、y 0.000〜0.042） | 252.07 | 2568 | 292.15 | 0 | 0 | 0 | 0 | 0 | 0 | 9.92 |
| 14（x 0.875〜0.938、y 0.000〜0.042） | 244.19 | 2536 | 284.66 | 0 | 0 | 0 | 0 | 0 | 0 | 9.53 |
| 15（x 0.938〜1.000、y 0.000〜0.042） | 279.31 | 2669 | 318.04 | 0.07 | 1 | 0 | 0 | 0 | 0 | 11.33 |
| 16（x 0.000〜0.063、y 0.042〜0.083） | 295.03 | 2730 | 332.97 | 0 | 0 | 0 | 0 | 0 | 0 | 12.06 |
| 17（x 0.063〜0.125、y 0.042〜0.083） | 320.90 | 2818 | 357.41 | 0 | 0 | 0 | 0 | 0 | 0 | 13.49 |
| 18（x 0.125〜0.188、y 0.042〜0.083） | 308.97 | 2767 | 346.16 | 0 | 0 | 0 | 0 | 0 | 0 | 12.80 |
| 19（x 0.188〜0.250、y 0.042〜0.083） | 314.17 | 2785 | 351.06 | 0 | 0 | 0 | 0 | 0 | 0 | 13.11 |
| 20（x 0.250〜0.313、y 0.042〜0.083） | 317.01 | 2798 | 354.09 | 0.35 | 4 | 0 | 0 | 0 | 0 | 13.26 |
| 21（x 0.313〜0.375、y 0.042〜0.083） | 287.89 | 2706 | 326.09 | 0 | 0 | 0 | 0 | 0 | 0 | 11.80 |
| 22（x 0.375〜0.438、y 0.042〜0.083） | 264.75 | 2623 | 304.63 | 0.54 | 7 | 0 | 0 | 0 | 0 | 10.66 |
| 23（x 0.438〜0.500、y 0.042〜0.083） | 299.92 | 2737 | 337.49 | 0.05 | 1 | 0 | 0 | 0 | 0 | 12.48 |
| 24（x 0.500〜0.563、y 0.042〜0.083） | 264.55 | 2620 | 306.22 | 2.77 | 33 | 0 | 0 | 0 | 0 | 11.10 |
| 25（x 0.563〜0.625、y 0.042〜0.083） | 214.17 | 2415 | 261.19 | 5.52 | 65 | 0 | 0 | 0 | 0 | 8.50 |
| 26（x 0.625〜0.688、y 0.042〜0.083） | 239.11 | 2518 | 301.20 | 27.52 | 310 | 0 | 0 | 0 | 0 | 15.42 |
| 27（x 0.688〜0.750、y 0.042〜0.083） | 276.86 | 2658 | 316.05 | 0.59 | 7 | 0 | 0 | 0 | 0 | 11.39 |
| 28（x 0.750〜0.813、y 0.042〜0.083） | 266.72 | 2626 | 305.99 | 0 | 0 | 0 | 0 | 0 | 0 | 10.73 |
| 29（x 0.813〜0.875、y 0.042〜0.083） | 228.03 | 2472 | 269.48 | 0.22 | 3 | 0 | 0 | 0 | 0 | 8.77 |
| 30（x 0.875〜0.938、y 0.042〜0.083） | 212.23 | 2394 | 254.33 | 0.18 | 2 | 0 | 0 | 0 | 0 | 8.09 |
| 31（x 0.938〜1.000、y 0.042〜0.083） | 237.56 | 2510 | 282.03 | 4.44 | 53 | 0 | 0 | 0 | 0 | 9.96 |
| 32（x 0.000〜0.063、y 0.083〜0.125） | 326.51 | 2835 | 362.74 | 0.08 | 1 | 0 | 0 | 0 | 0 | 13.86 |
| 33（x 0.063〜0.125、y 0.083〜0.125） | 317.93 | 2804 | 355.12 | 0.59 | 10 | 0 | 0 | 0 | 0 | 13.40 |
| 34（x 0.125〜0.188、y 0.083〜0.125） | 242.00 | 2529 | 285.80 | 3.15 | 35 | 0 | 0 | 0 | 0 | 9.35 |
| 35（x 0.188〜0.250、y 0.083〜0.125） | 272.15 | 2646 | 319.44 | 8.29 | 113 | 0 | 0 | 0 | 0 | 11.00 |
| 36（x 0.250〜0.313、y 0.083〜0.125） | 263.57 | 2613 | 308.94 | 5.88 | 73 | 0 | 0 | 0 | 0 | 10.51 |
| 37（x 0.313〜0.375、y 0.083〜0.125） | 259.32 | 2599 | 300.73 | 1.81 | 25 | 0 | 0 | 0 | 0 | 10.39 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 216.62 | 2416 | 260.86 | 2.57 | 33 | 0 | 0 | 0 | 0 | 8.34 |
| 39（x 0.438〜0.500、y 0.083〜0.125） | 222.09 | 2436 | 276.32 | 12.98 | 154 | 0 | 0 | 0 | 0 | 8.75 |
| 40（x 0.500〜0.563、y 0.083〜0.125） | 260.47 | 2604 | 309.18 | 9.48 | 112 | 0 | 0 | 0 | 0 | 10.78 |
| 41（x 0.563〜0.625、y 0.083〜0.125） | 250.38 | 2572 | 291.84 | 1.71 | 21 | 0 | 0 | 0 | 0 | 10.24 |
| 42（x 0.625〜0.688、y 0.083〜0.125） | 234.05 | 2494 | 276.35 | 1.82 | 22 | 0 | 0 | 0 | 0 | 9.52 |
| 43（x 0.688〜0.750、y 0.083〜0.125） | 224.16 | 2444 | 266.34 | 1.03 | 13 | 0 | 0 | 0 | 0 | 8.86 |
| 44（x 0.750〜0.813、y 0.083〜0.125） | 273.73 | 2646 | 312.96 | 0.41 | 6 | 0 | 0 | 0 | 0 | 11.18 |
| 45（x 0.813〜0.875、y 0.083〜0.125） | 266.78 | 2624 | 308.82 | 2.89 | 36 | 0 | 0 | 0 | 0 | 10.85 |
| 46（x 0.875〜0.938、y 0.083〜0.125） | 253.66 | 2581 | 307.04 | 13.53 | 154 | 0 | 0 | 0 | 0 | 10.14 |
| 47（x 0.938〜1.000、y 0.083〜0.125） | 249.27 | 2561 | 326.45 | 39.50 | 446 | 0 | 0 | 0 | 0 | 12.32 |
| 48（x 0.000〜0.063、y 0.125〜0.167） | 354.07 | 2954 | 389.66 | 1.51 | 27 | 0 | 0 | 0 | 0 | 15.92 |
| 49（x 0.063〜0.125、y 0.125〜0.167） | 321.22 | 2815 | 361.24 | 3.81 | 61 | 0 | 0 | 0 | 0 | 13.80 |
| 50（x 0.125〜0.188、y 0.125〜0.167） | 273.28 | 2650 | 317.39 | 5.13 | 68 | 0 | 0 | 0 | 0 | 11.02 |
| 51（x 0.188〜0.250、y 0.125〜0.167） | 308.75 | 2778 | 399.63 | 54.31 | 617 | 0 | 0 | 0 | 0 | 13.44 |
| 52（x 0.250〜0.313、y 0.125〜0.167） | 302.75 | 2758 | 347.14 | 7.50 | 113 | 0 | 0 | 0 | 0 | 13.11 |
| 53（x 0.313〜0.375、y 0.125〜0.167） | 294.14 | 2730 | 347.26 | 16.06 | 232 | 0 | 0 | 0 | 0 | 12.94 |
| 54（x 0.375〜0.438、y 0.125〜0.167） | 246.91 | 2557 | 305.42 | 18.60 | 250 | 0 | 0 | 0 | 0 | 10.09 |
| 55（x 0.438〜0.500、y 0.125〜0.167） | 234.07 | 2497 | 304.67 | 30.34 | 357 | 0 | 0 | 0 | 0 | 9.73 |
| 56（x 0.500〜0.563、y 0.125〜0.167） | 295.69 | 2726 | 419.88 | 89.98 | 1031 | 0 | 0 | 0 | 0 | 15.79 |
| 57（x 0.563〜0.625、y 0.125〜0.167） | 313.95 | 2803 | 358.12 | 7.65 | 98 | 0 | 0 | 0 | 0 | 13.48 |
| 58（x 0.625〜0.688、y 0.125〜0.167） | 243.69 | 2541 | 285.38 | 1.37 | 20 | 0 | 0 | 0 | 0 | 9.67 |
| 59（x 0.688〜0.750、y 0.125〜0.167） | 233.64 | 2503 | 276.18 | 1.73 | 25 | 0 | 0 | 0 | 0 | 9.19 |
| 60（x 0.750〜0.813、y 0.125〜0.167） | 282.08 | 2680 | 322.81 | 2.68 | 41 | 0 | 0 | 0 | 0 | 11.95 |
| 61（x 0.813〜0.875、y 0.125〜0.167） | 277.18 | 2660 | 325.79 | 10.34 | 123 | 0 | 0 | 0 | 0 | 11.72 |
| 62（x 0.875〜0.938、y 0.125〜0.167） | 264.65 | 2612 | 316.25 | 12.37 | 135 | 0 | 0 | 0 | 0 | 10.77 |
| 63（x 0.938〜1.000、y 0.125〜0.167） | 263.49 | 2612 | 302.84 | 0.17 | 2 | 0 | 0 | 0 | 0 | 10.82 |
| 64（x 0.000〜0.063、y 0.167〜0.208） | 335.93 | 2894 | 372.28 | 1.48 | 26 | 0 | 0 | 0 | 0 | 15.13 |
| 65（x 0.063〜0.125、y 0.167〜0.208） | 312.88 | 2796 | 354.40 | 5.17 | 77 | 0 | 0 | 0 | 0 | 13.65 |
| 66（x 0.125〜0.188、y 0.167〜0.208） | 287.38 | 2722 | 333.18 | 7.81 | 97 | 0 | 0 | 0 | 0 | 12.02 |
| 67（x 0.188〜0.250、y 0.167〜0.208） | 350.60 | 2983 | 390.68 | 6.52 | 95 | 0 | 0 | 0 | 0 | 16.43 |
| 68（x 0.250〜0.313、y 0.167〜0.208） | 352.67 | 2984 | 392.34 | 6.00 | 86 | 0 | 0 | 0 | 0 | 16.32 |
| 69（x 0.313〜0.375、y 0.167〜0.208） | 349.19 | 2973 | 399.98 | 17.15 | 237 | 0 | 0 | 0 | 0 | 16.36 |
| 70（x 0.375〜0.438、y 0.167〜0.208） | 305.87 | 2789 | 366.53 | 23.96 | 305 | 0 | 0 | 0 | 0 | 13.30 |
| 71（x 0.438〜0.500、y 0.167〜0.208） | 262.91 | 2634 | 313.94 | 12.25 | 151 | 0 | 0 | 0 | 0 | 11.22 |
| 72（x 0.500〜0.563、y 0.167〜0.208） | 312.96 | 2810 | 362.41 | 13.17 | 149 | 0 | 0 | 0 | 0 | 13.71 |
| 73（x 0.563〜0.625、y 0.167〜0.208） | 339.27 | 2922 | 382.14 | 8.16 | 105 | 0 | 0 | 0 | 0 | 15.29 |
| 74（x 0.625〜0.688、y 0.167〜0.208） | 306.70 | 2786 | 346.11 | 2.61 | 36 | 0 | 0 | 0 | 0 | 13.21 |
| 75（x 0.688〜0.750、y 0.167〜0.208） | 319.78 | 2851 | 358.77 | 2.92 | 42 | 0 | 0 | 0 | 0 | 13.93 |
| 76（x 0.750〜0.813、y 0.167〜0.208） | 319.50 | 2835 | 364.79 | 9.59 | 127 | 0 | 0 | 0 | 0 | 14.30 |
| 77（x 0.813〜0.875、y 0.167〜0.208） | 293.01 | 2732 | 337.73 | 7.47 | 99 | 0 | 0 | 0 | 0 | 12.75 |
| 78（x 0.875〜0.938、y 0.167〜0.208） | 254.42 | 2593 | 294.52 | 0.56 | 7 | 0 | 0 | 0 | 0 | 10.46 |
| 79（x 0.938〜1.000、y 0.167〜0.208） | 272.04 | 2659 | 310.72 | 0 | 0 | 0 | 0 | 0 | 0 | 11.31 |
| 80（x 0.000〜0.063、y 0.208〜0.250） | 289.46 | 2725 | 334.81 | 8.23 | 104 | 0 | 0 | 0 | 0 | 12.87 |
| 81（x 0.063〜0.125、y 0.208〜0.250） | 261.11 | 2626 | 321.51 | 21.56 | 278 | 0 | 0 | 0 | 0 | 11.16 |
| 82（x 0.125〜0.188、y 0.208〜0.250） | 273.86 | 2680 | 331.66 | 19.17 | 226 | 0 | 0 | 0 | 0 | 11.37 |
| 83（x 0.188〜0.250、y 0.208〜0.250） | 334.29 | 2912 | 378.72 | 10.26 | 150 | 0 | 0 | 0 | 0 | 15.83 |
| 84（x 0.250〜0.313、y 0.208〜0.250） | 359.26 | 3020 | 401.17 | 8.72 | 126 | 0 | 0 | 0 | 0 | 16.81 |
| 85（x 0.313〜0.375、y 0.208〜0.250） | 345.42 | 2947 | 404.87 | 25.77 | 348 | 0 | 0 | 0 | 0 | 16.32 |
| 86（x 0.375〜0.438、y 0.208〜0.250） | 323.60 | 2857 | 390.96 | 31.82 | 458 | 0 | 0 | 0 | 0 | 14.47 |
| 87（x 0.438〜0.500、y 0.208〜0.250） | 314.92 | 2826 | 366.28 | 15.72 | 251 | 0 | 0 | 0 | 0 | 14.36 |
| 88（x 0.500〜0.563、y 0.208〜0.250） | 332.34 | 2888 | 371.93 | 4.43 | 62 | 0 | 0 | 0 | 0 | 14.84 |
| 89（x 0.563〜0.625、y 0.208〜0.250） | 347.78 | 2959 | 394.24 | 12.51 | 189 | 0 | 0 | 0 | 0 | 16.05 |
| 90（x 0.625〜0.688、y 0.208〜0.250） | 332.46 | 2893 | 377.32 | 9.66 | 143 | 0 | 0 | 0 | 0 | 14.80 |
| 91（x 0.688〜0.750、y 0.208〜0.250） | 348.38 | 2967 | 387.96 | 5.32 | 92 | 0 | 0 | 0 | 0 | 15.74 |
| 92（x 0.750〜0.813、y 0.208〜0.250） | 336.43 | 2908 | 385.33 | 14.35 | 172 | 0 | 0 | 0 | 0 | 15.45 |
| 93（x 0.813〜0.875、y 0.208〜0.250） | 333.43 | 2901 | 374.89 | 6.85 | 88 | 0 | 0 | 0 | 0 | 15.39 |
| 94（x 0.875〜0.938、y 0.208〜0.250） | 313.84 | 2827 | 353.05 | 3.16 | 43 | 0 | 0 | 0 | 0 | 13.95 |
| 95（x 0.938〜1.000、y 0.208〜0.250） | 319.09 | 2840 | 358.45 | 3.87 | 50 | 0 | 0 | 0 | 0 | 14.50 |
| 96（x 0.000〜0.063、y 0.250〜0.292） | 235.70 | 2524 | 284.89 | 9.40 | 107 | 0 | 0 | 0 | 0 | 10.21 |
| 97（x 0.063〜0.125、y 0.250〜0.292） | 239.20 | 2550 | 303.06 | 24.04 | 280 | 0 | 0 | 0 | 0 | 10.18 |
| 98（x 0.125〜0.188、y 0.250〜0.292） | 250.10 | 2602 | 316.57 | 26.42 | 294 | 0 | 0 | 0 | 0 | 9.95 |
| 99（x 0.188〜0.250、y 0.250〜0.292） | 317.20 | 2833 | 368.44 | 16.09 | 197 | 0 | 0 | 0 | 0 | 14.85 |
| 100（x 0.250〜0.313、y 0.250〜0.292） | 340.53 | 2923 | 390.12 | 15.02 | 178 | 0 | 0 | 0 | 0 | 15.43 |
| 101（x 0.313〜0.375、y 0.250〜0.292） | 300.05 | 2766 | 392.69 | 57.39 | 677 | 0 | 0 | 0 | 0 | 14.74 |
| 102（x 0.375〜0.438、y 0.250〜0.292） | 279.10 | 2687 | 384.34 | 68.04 | 787 | 0 | 0 | 0 | 0 | 12.79 |
| 103（x 0.438〜0.500、y 0.250〜0.292） | 299.60 | 2755 | 365.41 | 29.43 | 354 | 0 | 0 | 0 | 0 | 13.61 |
| 104（x 0.500〜0.563、y 0.250〜0.292） | 327.21 | 2861 | 370.99 | 8.22 | 105 | 0 | 0 | 0 | 0 | 14.44 |
| 105（x 0.563〜0.625、y 0.250〜0.292） | 348.11 | 2945 | 397.48 | 15.54 | 206 | 0 | 0 | 0 | 0 | 16.17 |
| 106（x 0.625〜0.688、y 0.250〜0.292） | 342.12 | 2924 | 391.96 | 15.16 | 190 | 0 | 0 | 0 | 0 | 15.32 |
| 107（x 0.688〜0.750、y 0.250〜0.292） | 348.73 | 2949 | 399.64 | 16.58 | 201 | 0 | 0 | 0 | 0 | 15.67 |
| 108（x 0.750〜0.813、y 0.250〜0.292） | 311.16 | 2803 | 368.88 | 21.69 | 248 | 0 | 0 | 0 | 0 | 13.97 |
| 109（x 0.813〜0.875、y 0.250〜0.292） | 328.25 | 2859 | 371.65 | 7.90 | 92 | 0 | 0 | 0 | 0 | 14.50 |
| 110（x 0.875〜0.938、y 0.250〜0.292） | 324.23 | 2847 | 364.15 | 4.22 | 51 | 0 | 0 | 0 | 0 | 14.30 |
| 111（x 0.938〜1.000、y 0.250〜0.292） | 332.92 | 2881 | 371.90 | 3.96 | 49 | 0 | 0 | 0 | 0 | 14.98 |
| 112（x 0.000〜0.063、y 0.292〜0.333） | 238.39 | 2540 | 281.71 | 2.54 | 28 | 0 | 0 | 0 | 0 | 9.22 |
| 113（x 0.063〜0.125、y 0.292〜0.333） | 282.81 | 2701 | 331.42 | 10.64 | 129 | 0 | 0 | 0 | 0 | 12.04 |
| 114（x 0.125〜0.188、y 0.292〜0.333） | 311.24 | 2798 | 359.07 | 10.94 | 126 | 0 | 0 | 0 | 0 | 13.11 |
| 115（x 0.188〜0.250、y 0.292〜0.333） | 325.21 | 2839 | 369.99 | 9.24 | 112 | 0 | 0 | 0 | 0 | 14.46 |
| 116（x 0.250〜0.313、y 0.292〜0.333） | 304.47 | 2768 | 353.32 | 12.18 | 142 | 0 | 0 | 0 | 0 | 13.34 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 254.46 | 2595 | 327.76 | 36.04 | 400 | 0 | 0 | 0 | 0 | 12.74 |
| 118（x 0.375〜0.438、y 0.292〜0.333） | 228.49 | 2480 | 346.10 | 77.46 | 824 | 0 | 0 | 0 | 0 | 9.85 |
| 119（x 0.438〜0.500、y 0.292〜0.333） | 220.00 | 2442 | 304.14 | 43.78 | 486 | 0 | 0 | 0 | 0 | 9.64 |
| 120（x 0.500〜0.563、y 0.292〜0.333） | 254.43 | 2601 | 300.65 | 6.53 | 86 | 0 | 0 | 0 | 0 | 10.30 |
| 121（x 0.563〜0.625、y 0.292〜0.333） | 289.70 | 2736 | 336.77 | 9.20 | 111 | 0 | 0 | 0 | 0 | 12.12 |
| 122（x 0.625〜0.688、y 0.292〜0.333） | 312.79 | 2796 | 359.21 | 9.87 | 124 | 0 | 0 | 0 | 0 | 13.45 |
| 123（x 0.688〜0.750、y 0.292〜0.333） | 310.94 | 2788 | 358.13 | 10.70 | 123 | 0 | 0 | 0 | 0 | 13.51 |
| 124（x 0.750〜0.813、y 0.292〜0.333） | 268.91 | 2650 | 319.15 | 11.53 | 129 | 0 | 0 | 0 | 0 | 11.29 |
| 125（x 0.813〜0.875、y 0.292〜0.333） | 310.48 | 2784 | 350.18 | 2.84 | 35 | 0 | 0 | 0 | 0 | 13.14 |
| 126（x 0.875〜0.938、y 0.292〜0.333） | 315.05 | 2799 | 353.88 | 2.37 | 30 | 0 | 0 | 0 | 0 | 13.54 |
| 127（x 0.938〜1.000、y 0.292〜0.333） | 324.01 | 2834 | 362.57 | 2.83 | 35 | 0 | 0 | 0 | 0 | 14.27 |
| 128（x 0.000〜0.063、y 0.333〜0.375） | 303.84 | 2764 | 343.65 | 2.38 | 28 | 0 | 0 | 0 | 0 | 12.57 |
| 129（x 0.063〜0.125、y 0.333〜0.375） | 309.35 | 2776 | 356.95 | 11.04 | 136 | 0 | 0 | 0 | 0 | 13.44 |
| 130（x 0.125〜0.188、y 0.333〜0.375） | 325.71 | 2836 | 371.40 | 9.59 | 111 | 0 | 0 | 0 | 0 | 13.90 |
| 131（x 0.188〜0.250、y 0.333〜0.375） | 315.86 | 2798 | 362.65 | 10.68 | 140 | 0 | 0 | 0 | 0 | 13.90 |
| 132（x 0.250〜0.313、y 0.333〜0.375） | 274.57 | 2663 | 325.53 | 12.85 | 144 | 0 | 0 | 0 | 0 | 11.89 |
| 133（x 0.313〜0.375、y 0.333〜0.375） | 240.39 | 2546 | 306.67 | 30.36 | 323 | 0 | 0 | 0 | 0 | 14.09 |
| 134（x 0.375〜0.438、y 0.333〜0.375） | 231.15 | 2502 | 313.92 | 42.47 | 442 | 0 | 0 | 0 | 0 | 9.70 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 215.45 | 2426 | 282.67 | 26.53 | 291 | 0 | 0 | 0 | 0 | 9.31 |
| 136（x 0.500〜0.563、y 0.333〜0.375） | 271.69 | 2658 | 320.53 | 9.98 | 124 | 0 | 0 | 0 | 0 | 11.14 |
| 137（x 0.563〜0.625、y 0.333〜0.375） | 334.27 | 2886 | 378.79 | 9.17 | 126 | 0 | 0 | 0 | 0 | 14.65 |
| 138（x 0.625〜0.688、y 0.333〜0.375） | 323.52 | 2829 | 371.21 | 11.69 | 145 | 0 | 0 | 0 | 0 | 14.00 |
| 139（x 0.688〜0.750、y 0.333〜0.375） | 301.85 | 2753 | 349.14 | 10.10 | 121 | 0 | 0 | 0 | 0 | 12.82 |
| 140（x 0.750〜0.813、y 0.333〜0.375） | 277.16 | 2681 | 323.59 | 7.87 | 84 | 0 | 0 | 0 | 0 | 11.44 |
| 141（x 0.813〜0.875、y 0.333〜0.375） | 318.71 | 2813 | 358.34 | 3.20 | 45 | 0 | 0 | 0 | 0 | 13.56 |
| 142（x 0.875〜0.938、y 0.333〜0.375） | 339.98 | 2894 | 378.16 | 3.05 | 40 | 0 | 0 | 0 | 0 | 14.88 |
| 143（x 0.938〜1.000、y 0.333〜0.375） | 331.41 | 2851 | 369.90 | 3.03 | 37 | 0 | 0 | 0 | 0 | 14.54 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 308.71 | 2771 | 348.17 | 2.28 | 27 | 0 | 0 | 0 | 0 | 12.82 |
| 145（x 0.063〜0.125、y 0.375〜0.417） | 287.02 | 2699 | 336.37 | 11.56 | 141 | 0 | 0 | 0 | 0 | 12.21 |
| 146（x 0.125〜0.188、y 0.375〜0.417） | 295.91 | 2732 | 344.47 | 10.71 | 124 | 0 | 0 | 0 | 0 | 12.16 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 313.43 | 2790 | 364.06 | 15.58 | 202 | 0 | 0 | 0 | 0 | 14.95 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 291.06 | 2725 | 342.65 | 14.18 | 170 | 0 | 0 | 0 | 0 | 12.59 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 318.21 | 2824 | 377.89 | 27.98 | 336 | 0 | 0 | 0 | 0 | 18.30 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 297.13 | 2742 | 377.88 | 44.07 | 530 | 0 | 0 | 0 | 0 | 13.32 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 252.51 | 2584 | 317.59 | 25.64 | 295 | 0 | 0 | 0 | 0 | 10.56 |
| 152（x 0.500〜0.563、y 0.375〜0.417） | 265.93 | 2635 | 321.30 | 16.00 | 188 | 0 | 0 | 0 | 0 | 10.63 |
| 153（x 0.563〜0.625、y 0.375〜0.417） | 320.25 | 2817 | 368.29 | 11.73 | 150 | 0 | 0 | 0 | 0 | 13.69 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 310.06 | 2777 | 357.80 | 10.85 | 137 | 0 | 0 | 0 | 0 | 13.10 |
| 155（x 0.688〜0.750、y 0.375〜0.417） | 319.31 | 2809 | 364.94 | 9.39 | 119 | 0 | 0 | 0 | 0 | 13.76 |
| 156（x 0.750〜0.813、y 0.375〜0.417） | 332.35 | 2870 | 375.99 | 8.16 | 105 | 0 | 0 | 0 | 0 | 14.52 |
| 157（x 0.813〜0.875、y 0.375〜0.417） | 339.91 | 2894 | 378.87 | 3.77 | 54 | 0 | 0 | 0 | 0 | 14.80 |
| 158（x 0.875〜0.938、y 0.375〜0.417） | 315.37 | 2794 | 355.76 | 3.74 | 46 | 0 | 0 | 0 | 0 | 13.35 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 320.22 | 2813 | 360.15 | 3.94 | 53 | 0 | 0 | 0 | 0 | 14.01 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 264.09 | 2618 | 316.53 | 13.21 | 156 | 0 | 0 | 0 | 0 | 10.76 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 257.45 | 2595 | 359.77 | 65.68 | 757 | 0 | 0 | 0 | 0 | 13.37 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 302.90 | 2757 | 404.08 | 63.95 | 747 | 0 | 0 | 0 | 0 | 12.77 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 326.40 | 2841 | 434.41 | 75.91 | 916 | 0 | 0 | 0 | 0 | 17.90 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 338.85 | 2898 | 468.15 | 101.15 | 1196 | 0 | 0 | 0 | 0 | 21.85 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 338.18 | 2886 | 499.44 | 131.52 | 1575 | 0 | 0 | 0 | 0 | 20.26 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 311.13 | 2782 | 514.09 | 170.60 | 2032 | 0 | 0 | 0 | 0 | 17.64 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 273.82 | 2654 | 379.57 | 67.95 | 800 | 0 | 0 | 0 | 0 | 12.20 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 275.39 | 2660 | 374.07 | 60.13 | 687 | 0 | 0 | 0 | 0 | 11.45 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 318.80 | 2814 | 423.58 | 70.01 | 815 | 0 | 0 | 0 | 0 | 15.24 |
| 170（x 0.625〜0.688、y 0.417〜0.458） | 291.65 | 2719 | 394.93 | 65.29 | 760 | 0 | 0 | 0 | 0 | 12.02 |
| 171（x 0.688〜0.750、y 0.417〜0.458） | 323.06 | 2826 | 456.38 | 99.00 | 1150 | 0 | 0 | 0 | 0 | 15.67 |
| 172（x 0.750〜0.813、y 0.417〜0.458） | 337.30 | 2881 | 444.16 | 71.71 | 844 | 0 | 0 | 0 | 0 | 14.85 |
| 173（x 0.813〜0.875、y 0.417〜0.458） | 303.30 | 2763 | 359.97 | 20.40 | 252 | 0 | 0 | 0 | 0 | 13.73 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 285.25 | 2696 | 338.43 | 16.64 | 188 | 0 | 0 | 0 | 0 | 13.46 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 294.46 | 2731 | 355.47 | 25.21 | 297 | 0 | 0 | 0 | 0 | 14.20 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 265.26 | 2617 | 309.83 | 4.96 | 55 | 0 | 0 | 0 | 0 | 10.39 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 255.94 | 2583 | 322.32 | 27.93 | 302 | 0 | 0 | 0 | 0 | 11.54 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 262.56 | 2606 | 338.00 | 38.45 | 426 | 0 | 0 | 0 | 0 | 13.01 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 272.23 | 2645 | 347.26 | 38.61 | 424 | 0 | 0 | 0 | 0 | 13.58 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 312.98 | 2794 | 390.22 | 42.26 | 477 | 0 | 0 | 0 | 0 | 15.03 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 325.70 | 2848 | 416.16 | 56.52 | 648 | 0 | 0 | 0 | 0 | 16.05 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 273.25 | 2652 | 393.63 | 83.18 | 948 | 0 | 0 | 0 | 0 | 12.80 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 230.99 | 2472 | 327.13 | 55.79 | 618 | 0 | 0 | 0 | 0 | 9.65 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 206.81 | 2357 | 274.12 | 25.16 | 272 | 0 | 0 | 0 | 0 | 7.85 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 272.77 | 2642 | 361.38 | 49.87 | 550 | 0 | 0 | 0 | 0 | 11.26 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 266.83 | 2624 | 344.60 | 38.93 | 432 | 0 | 0 | 0 | 0 | 11.15 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 294.91 | 2721 | 359.83 | 28.06 | 294 | 0 | 0 | 0 | 0 | 13.14 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 317.94 | 2807 | 374.95 | 20.85 | 227 | 0 | 0 | 0 | 0 | 13.85 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 299.08 | 2735 | 348.91 | 13.41 | 158 | 0 | 0 | 0 | 0 | 13.59 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 278.62 | 2670 | 325.99 | 8.53 | 95 | 0 | 0 | 0 | 0 | 11.16 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 321.98 | 2836 | 367.42 | 9.29 | 102 | 0 | 0 | 0 | 0 | 13.85 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 164.66 | 2109 | 210.98 | 2.08 | 24 | 0 | 0 | 0 | 0 | 5.76 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 156.18 | 2048 | 207.82 | 8.07 | 87 | 0 | 0 | 0 | 0 | 6.43 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 162.61 | 2096 | 211.95 | 5.98 | 68 | 0 | 0 | 0 | 0 | 6.63 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 154.75 | 2042 | 214.43 | 15.24 | 170 | 0 | 0 | 0 | 0 | 5.55 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 201.19 | 2332 | 276.59 | 33.93 | 368 | 0 | 0 | 0 | 0 | 8.53 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 221.82 | 2445 | 299.41 | 38.16 | 437 | 0 | 0 | 0 | 0 | 10.58 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 211.31 | 2384 | 313.67 | 60.55 | 679 | 0 | 0 | 0 | 0 | 8.20 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 153.70 | 2033 | 228.34 | 30.60 | 330 | 0 | 0 | 0 | 0 | 5.96 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 127.94 | 1820 | 182.37 | 8.90 | 93 | 0 | 0 | 0 | 0 | 4.47 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 163.91 | 2106 | 230.67 | 22.65 | 244 | 0 | 0 | 0 | 0 | 5.89 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 159.26 | 2072 | 221.08 | 17.75 | 197 | 0 | 0 | 0 | 0 | 5.94 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 162.95 | 2095 | 211.34 | 4.19 | 46 | 0 | 0 | 0 | 0 | 5.79 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 218.42 | 2424 | 265.23 | 4.90 | 54 | 0 | 0 | 0 | 0 | 8.08 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 228.06 | 2472 | 280.99 | 13.63 | 156 | 0 | 0 | 0 | 0 | 10.71 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 205.70 | 2358 | 252.54 | 4.47 | 50 | 0 | 0 | 0 | 0 | 7.62 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 213.60 | 2399 | 259.63 | 4.00 | 46 | 0 | 0 | 0 | 0 | 7.96 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 113.70 | 1678 | 159.95 | 0 | 0 | 0 | 0 | 0 | 0 | 3.75 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 121.22 | 1755 | 167.41 | 0.20 | 2 | 0 | 0 | 0 | 0 | 4.01 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 147.17 | 1990 | 192.13 | 0 | 0 | 0 | 0 | 0 | 0 | 5.04 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 143.89 | 1965 | 190.22 | 1.29 | 13 | 0 | 0 | 0 | 0 | 4.95 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 156.29 | 2061 | 212.35 | 11.82 | 121 | 0 | 0 | 0 | 0 | 5.76 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 169.60 | 2150 | 231.20 | 18.87 | 199 | 0 | 0 | 0 | 0 | 7.26 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 144.48 | 1962 | 221.83 | 32.51 | 342 | 0 | 0 | 0 | 0 | 5.16 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 105.49 | 1591 | 154.02 | 2.14 | 22 | 0 | 0 | 0 | 0 | 3.61 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 121.11 | 1757 | 166.98 | 0 | 0 | 0 | 0 | 0 | 0 | 4.13 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 178.79 | 2217 | 222.61 | 0.20 | 2 | 0 | 0 | 0 | 0 | 6.38 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 150.03 | 2010 | 195.71 | 0.99 | 10 | 0 | 0 | 0 | 0 | 5.32 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 135.43 | 1889 | 181.19 | 0.39 | 4 | 0 | 0 | 0 | 0 | 4.64 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 179.89 | 2216 | 225.47 | 1.98 | 21 | 0 | 0 | 0 | 0 | 6.41 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 204.83 | 2355 | 252.27 | 5.36 | 56 | 0 | 0 | 0 | 0 | 7.92 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 153.70 | 2036 | 199.00 | 0.74 | 8 | 0 | 0 | 0 | 0 | 5.43 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 149.21 | 2002 | 195.14 | 1.14 | 12 | 0 | 0 | 0 | 0 | 5.21 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 170.67 | 2170 | 214.66 | 0 | 0 | 0 | 0 | 0 | 0 | 6.01 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 177.33 | 2208 | 221.05 | 0 | 0 | 0 | 0 | 0 | 0 | 6.28 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 185.70 | 2257 | 229.03 | 0 | 0 | 0 | 0 | 0 | 0 | 6.68 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 159.13 | 2084 | 204.27 | 0.70 | 7 | 0 | 0 | 0 | 0 | 5.55 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 162.94 | 2111 | 207.24 | 0 | 0 | 0 | 0 | 0 | 0 | 5.70 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 139.37 | 1923 | 185.24 | 0.70 | 7 | 0 | 0 | 0 | 0 | 4.83 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 100.08 | 1530 | 147.61 | 0.84 | 9 | 0 | 0 | 0 | 0 | 3.31 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 78.48 | 1262 | 125.92 | 0 | 0 | 0 | 0 | 0 | 0 | 2.56 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 142.42 | 1953 | 187.46 | 0 | 0 | 0 | 0 | 0 | 0 | 4.95 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 189.58 | 2278 | 232.71 | 0 | 0 | 0 | 0 | 0 | 0 | 6.87 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 161.09 | 2095 | 205.39 | 0 | 0 | 0 | 0 | 0 | 0 | 5.70 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 128.13 | 1823 | 173.71 | 0 | 0 | 0 | 0 | 0 | 0 | 4.42 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 159.50 | 2077 | 203.91 | 0 | 0 | 0 | 0 | 0 | 0 | 5.59 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 173.70 | 2180 | 219.64 | 2.13 | 22 | 0 | 0 | 0 | 0 | 6.19 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 138.91 | 1915 | 184.08 | 0 | 0 | 0 | 0 | 0 | 0 | 4.82 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 116.57 | 1707 | 162.61 | 0 | 0 | 0 | 0 | 0 | 0 | 3.96 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 177.33 | 2206 | 221.02 | 0 | 0 | 0 | 0 | 0 | 0 | 6.31 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 166.28 | 2130 | 210.43 | 0 | 0 | 0 | 0 | 0 | 0 | 5.86 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 161.72 | 2097 | 206.02 | 0 | 0 | 0 | 0 | 0 | 0 | 5.70 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 149.79 | 2010 | 194.57 | 0 | 0 | 0 | 0 | 0 | 0 | 5.21 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 179.45 | 2216 | 223.01 | 0 | 0 | 0 | 0 | 0 | 0 | 6.44 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 166.43 | 2132 | 210.51 | 0 | 0 | 0 | 0 | 0 | 0 | 5.93 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 80.45 | 1286 | 127.73 | 0 | 0 | 0 | 0 | 0 | 0 | 2.73 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 61.05 | 1011 | 109.00 | 0 | 0 | 0 | 0 | 0 | 0 | 2.05 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 120.85 | 1752 | 166.77 | 0 | 0 | 0 | 0 | 0 | 0 | 4.08 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 161.01 | 2091 | 205.32 | 0 | 0 | 0 | 0 | 0 | 0 | 5.69 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 131.81 | 1854 | 177.27 | 0 | 0 | 0 | 0 | 0 | 0 | 4.54 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 102.41 | 1554 | 149.01 | 0 | 0 | 0 | 0 | 0 | 0 | 3.40 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 119.38 | 1737 | 165.35 | 0 | 0 | 0 | 0 | 0 | 0 | 4.03 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 150.05 | 2005 | 194.83 | 0 | 0 | 0 | 0 | 0 | 0 | 5.21 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 154.84 | 2046 | 199.39 | 0 | 0 | 0 | 0 | 0 | 0 | 5.45 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 151.92 | 2024 | 196.59 | 0 | 0 | 0 | 0 | 0 | 0 | 5.32 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 106.05 | 1596 | 152.44 | 0 | 0 | 0 | 0 | 0 | 0 | 3.61 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 93.37 | 1452 | 140.25 | 0 | 0 | 0 | 0 | 0 | 0 | 3.12 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 65.50 | 1084 | 113.38 | 0 | 0 | 0 | 0 | 0 | 0 | 2.12 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 57.64 | 968 | 105.82 | 0 | 0 | 0 | 0 | 0 | 0 | 1.82 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 70.45 | 1153 | 118.14 | 0 | 0 | 0 | 0 | 0 | 0 | 2.31 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 40.52 | 696 | 89.18 | 0 | 0 | 0 | 0 | 0 | 0 | 1.34 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 5.61 | 99 | 55.59 | 0 | 0 | 0 | 0 | 0 | 0 | 0.02 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 54.26 | 916 | 102.52 | 0 | 0 | 0 | 0 | 0 | 0 | 1.74 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 59.32 | 993 | 107.44 | 0 | 0 | 0 | 0 | 0 | 0 | 1.87 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 11.13 | 197 | 61.07 | 0 | 0 | 0 | 0 | 0 | 0 | 0.06 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 33.27 | 575 | 82.84 | 0 | 0 | 0 | 0 | 0 | 0 | 0.43 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 25.96 | 452 | 75.66 | 0 | 0 | 0 | 0 | 0 | 0 | 0.30 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 9.61 | 170 | 59.58 | 0 | 0 | 0 | 0 | 0 | 0 | 0.03 |

- 上の表にない 115 区画（凝結・恵み・消費のどれも起きなかった場所）：蒸発の量の計 5750.00、終了時の在庫 最小 0／中央 0／最大 0（初期値はどの場所も50）

| 行（y の帯） | 終了時の在庫の合計（16区画） | 凝結 量の計 | 山の民が恵んだ 量の計 |
| --- | --- | --- | --- |
| 0（y 0.000〜0.042） | 165.16 | 4085.41 | 10.93 |
| 1（y 0.042〜0.083） | 183.65 | 4347.87 | 42.18 |
| 2（y 0.083〜0.125） | 169.47 | 4132.69 | 105.72 |
| 3（y 0.125〜0.167） | 193.43 | 4509.56 | 263.52 |
| 4（y 0.167〜0.208） | 219.41 | 4975.12 | 124.83 |
| 5（y 0.208〜0.250） | 233.92 | 5165.66 | 201.40 |
| 6（y 0.250〜0.292） | 221.13 | 4924.20 | 339.12 |
| 7（y 0.292〜0.333） | 196.03 | 4551.38 | 258.70 |
| 8（y 0.333〜0.375） | 205.83 | 4714.92 | 203.99 |
| 9（y 0.375〜0.417） | 214.77 | 4887.37 | 219.58 |
| 10（y 0.417〜0.458） | 237.35 | 4842.03 | 1118.36 |
| 11（y 0.458〜0.500） | 197.89 | 4457.85 | 541.79 |
| 12（y 0.500〜0.542） | 114.10 | 2906.06 | 275.10 |
| 13（y 0.542〜0.583） | 84.97 | 2374.83 | 77.63 |
| 14（y 0.583〜0.625） | 83.42 | 2383.60 | 4.36 |
| 15（y 0.625〜0.667） | 77.93 | 2234.78 | 0 |
| 16（y 0.667〜0.708） | 18.77 | 632.68 | 0 |
| 17（y 0.708〜0.750） | 0 | 0 | 0 |
| 18（y 0.750〜0.792） | 0 | 0 | 0 |
| 19（y 0.792〜0.833） | 0 | 0 | 0 |
| 20（y 0.833〜0.875） | 0 | 0 | 0 |
| 21（y 0.875〜0.917） | 0 | 0 | 0 |
| 22（y 0.917〜0.958） | 0 | 0 | 0 |
| 23（y 0.958〜1.000） | 0 | 0 | 0 |

### シード2000：経路ごとの合計

| 経路 | 量（計） | 件数（計） | 起きた場所の数 |
| --- | --- | --- | --- |
| 凝結 | 64985.10 | 646596 | 267 |
| 蒸発 | 85326.40 | n/a（毎Tick全区画） | 384 |
| 山の民が恵んだ | 3898.86 | 46531 | 199 |
| 神殿で消費された:神殿（HumanBehavior） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿（HumanBehavior） | n/a | 0 | 0 |
| 神殿で消費された:神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿の代替（LearningCountermeasures） | n/a | 0 | 0 |
| 世界の在庫を読んだ・減らした | 0（経路なし。構造確認 K0） | 0（経路なし。構造確認 K0） | n/a |

### シード2000：着いていない場所の在庫が動いた件数（経路ごと）

| 経路 | 比べた回数 | 着いていない場所の在庫が動いた（場所の数の計） |
| --- | --- | --- |
| 山の民の恵み | 46531 | 0 |
| 神殿（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿へ向かう途中（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替に着いていない（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |

### シード2000：場所ごと（凝結・恵み・消費・在庫切れのどれかが起きた場所。267区画）

| 場所 | 凝結 量 | 凝結 件 | 蒸発 量 | 山の民が恵んだ 量 | 山の民が恵んだ 件 | 消費:神殿（HumanBehavior） | 消費:神殿の代替（LearningCountermeasures） | 在庫がなかった:神殿（HumanBehavior） | 在庫がなかった:神殿の代替（LearningCountermeasures） | 終了時の在庫 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0（x 0.000〜0.063、y 0.000〜0.042） | 286.74 | 2692 | 325.58 | 0 | 0 | 0 | 0 | 0 | 0 | 11.16 |
| 1（x 0.063〜0.125、y 0.000〜0.042） | 268.72 | 2632 | 308.61 | 0 | 0 | 0 | 0 | 0 | 0 | 10.10 |
| 2（x 0.125〜0.188、y 0.000〜0.042） | 197.05 | 2323 | 240.43 | 0 | 0 | 0 | 0 | 0 | 0 | 6.62 |
| 3（x 0.188〜0.250、y 0.000〜0.042） | 186.79 | 2261 | 230.77 | 0.15 | 2 | 0 | 0 | 0 | 0 | 6.17 |
| 4（x 0.250〜0.313、y 0.000〜0.042） | 208.90 | 2381 | 251.85 | 0.08 | 1 | 0 | 0 | 0 | 0 | 7.13 |
| 5（x 0.313〜0.375、y 0.000〜0.042） | 216.52 | 2418 | 259.22 | 0.23 | 3 | 0 | 0 | 0 | 0 | 7.53 |
| 6（x 0.375〜0.438、y 0.000〜0.042） | 204.96 | 2366 | 249.17 | 1.31 | 18 | 0 | 0 | 0 | 0 | 7.10 |
| 7（x 0.438〜0.500、y 0.000〜0.042） | 215.58 | 2416 | 258.73 | 0.83 | 11 | 0 | 0 | 0 | 0 | 7.68 |
| 8（x 0.500〜0.563、y 0.000〜0.042） | 221.40 | 2446 | 263.55 | 0.17 | 2 | 0 | 0 | 0 | 0 | 8.02 |
| 9（x 0.563〜0.625、y 0.000〜0.042） | 215.51 | 2419 | 257.69 | 0 | 0 | 0 | 0 | 0 | 0 | 7.82 |
| 10（x 0.625〜0.688、y 0.000〜0.042） | 269.73 | 2642 | 309.29 | 0 | 0 | 0 | 0 | 0 | 0 | 10.44 |
| 11（x 0.688〜0.750、y 0.000〜0.042） | 262.86 | 2613 | 302.72 | 0 | 0 | 0 | 0 | 0 | 0 | 10.15 |
| 12（x 0.750〜0.813、y 0.000〜0.042） | 242.25 | 2532 | 283.16 | 0 | 0 | 0 | 0 | 0 | 0 | 9.10 |
| 13（x 0.813〜0.875、y 0.000〜0.042） | 208.86 | 2378 | 251.39 | 0.07 | 1 | 0 | 0 | 0 | 0 | 7.53 |
| 14（x 0.875〜0.938、y 0.000〜0.042） | 214.72 | 2414 | 256.98 | 0 | 0 | 0 | 0 | 0 | 0 | 7.74 |
| 15（x 0.938〜1.000、y 0.000〜0.042） | 245.23 | 2549 | 286.04 | 0 | 0 | 0 | 0 | 0 | 0 | 9.19 |
| 16（x 0.000〜0.063、y 0.042〜0.083） | 250.81 | 2561 | 291.44 | 0 | 0 | 0 | 0 | 0 | 0 | 9.37 |
| 17（x 0.063〜0.125、y 0.042〜0.083） | 274.03 | 2654 | 313.57 | 0 | 0 | 0 | 0 | 0 | 0 | 10.47 |
| 18（x 0.125〜0.188、y 0.042〜0.083） | 254.70 | 2584 | 295.35 | 0 | 0 | 0 | 0 | 0 | 0 | 9.36 |
| 19（x 0.188〜0.250、y 0.042〜0.083） | 211.18 | 2396 | 254.36 | 0.47 | 7 | 0 | 0 | 0 | 0 | 7.30 |
| 20（x 0.250〜0.313、y 0.042〜0.083） | 224.63 | 2458 | 267.66 | 0.97 | 13 | 0 | 0 | 0 | 0 | 7.95 |
| 21（x 0.313〜0.375、y 0.042〜0.083） | 246.57 | 2555 | 287.50 | 0 | 0 | 0 | 0 | 0 | 0 | 9.07 |
| 22（x 0.375〜0.438、y 0.042〜0.083） | 252.23 | 2578 | 294.89 | 2.26 | 27 | 0 | 0 | 0 | 0 | 9.59 |
| 23（x 0.438〜0.500、y 0.042〜0.083） | 271.61 | 2645 | 315.42 | 4.81 | 59 | 0 | 0 | 0 | 0 | 11.00 |
| 24（x 0.500〜0.563、y 0.042〜0.083） | 274.06 | 2652 | 315.19 | 1.87 | 27 | 0 | 0 | 0 | 0 | 10.73 |
| 25（x 0.563〜0.625、y 0.042〜0.083） | 271.95 | 2648 | 311.25 | 0 | 0 | 0 | 0 | 0 | 0 | 10.70 |
| 26（x 0.625〜0.688、y 0.042〜0.083） | 305.89 | 2761 | 343.39 | 0 | 0 | 0 | 0 | 0 | 0 | 12.51 |
| 27（x 0.688〜0.750、y 0.042〜0.083） | 296.70 | 2731 | 334.68 | 0 | 0 | 0 | 0 | 0 | 0 | 12.02 |
| 28（x 0.750〜0.813、y 0.042〜0.083） | 278.19 | 2669 | 317.39 | 0.29 | 4 | 0 | 0 | 0 | 0 | 11.09 |
| 29（x 0.813〜0.875、y 0.042〜0.083） | 214.46 | 2411 | 260.55 | 3.99 | 48 | 0 | 0 | 0 | 0 | 7.90 |
| 30（x 0.875〜0.938、y 0.042〜0.083） | 254.24 | 2583 | 294.46 | 0 | 0 | 0 | 0 | 0 | 0 | 9.79 |
| 31（x 0.938〜1.000、y 0.042〜0.083） | 285.92 | 2701 | 324.56 | 0 | 0 | 0 | 0 | 0 | 0 | 11.36 |
| 32（x 0.000〜0.063、y 0.083〜0.125） | 206.51 | 2367 | 249.21 | 0.06 | 1 | 0 | 0 | 0 | 0 | 7.36 |
| 33（x 0.063〜0.125、y 0.083〜0.125） | 289.82 | 2715 | 328.82 | 0.43 | 7 | 0 | 0 | 0 | 0 | 11.44 |
| 34（x 0.125〜0.188、y 0.083〜0.125） | 259.79 | 2613 | 300.04 | 0 | 0 | 0 | 0 | 0 | 0 | 9.75 |
| 35（x 0.188〜0.250、y 0.083〜0.125） | 219.78 | 2438 | 263.56 | 1.61 | 22 | 0 | 0 | 0 | 0 | 7.82 |
| 36（x 0.250〜0.313、y 0.083〜0.125） | 219.84 | 2435 | 263.08 | 1.16 | 15 | 0 | 0 | 0 | 0 | 7.92 |
| 37（x 0.313〜0.375、y 0.083〜0.125） | 290.97 | 2716 | 329.79 | 0.41 | 6 | 0 | 0 | 0 | 0 | 11.60 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 294.81 | 2724 | 336.02 | 3.08 | 39 | 0 | 0 | 0 | 0 | 11.87 |
| 39（x 0.438〜0.500、y 0.083〜0.125） | 270.97 | 2637 | 439.30 | 137.49 | 1593 | 0 | 0 | 0 | 0 | 19.16 |
| 40（x 0.500〜0.563、y 0.083〜0.125） | 243.69 | 2539 | 316.56 | 32.97 | 378 | 0 | 0 | 0 | 0 | 10.10 |
| 41（x 0.563〜0.625、y 0.083〜0.125） | 250.25 | 2564 | 295.95 | 5.35 | 64 | 0 | 0 | 0 | 0 | 9.65 |
| 42（x 0.625〜0.688、y 0.083〜0.125） | 273.42 | 2647 | 313.60 | 1.02 | 13 | 0 | 0 | 0 | 0 | 10.85 |
| 43（x 0.688〜0.750、y 0.083〜0.125） | 271.38 | 2640 | 311.99 | 1.40 | 19 | 0 | 0 | 0 | 0 | 10.79 |
| 44（x 0.750〜0.813、y 0.083〜0.125） | 268.93 | 2635 | 311.75 | 3.49 | 41 | 0 | 0 | 0 | 0 | 10.67 |
| 45（x 0.813〜0.875、y 0.083〜0.125） | 246.64 | 2559 | 291.34 | 4.25 | 48 | 0 | 0 | 0 | 0 | 9.54 |
| 46（x 0.875〜0.938、y 0.083〜0.125） | 270.82 | 2650 | 310.16 | 0.07 | 1 | 0 | 0 | 0 | 0 | 10.73 |
| 47（x 0.938〜1.000、y 0.083〜0.125） | 320.04 | 2813 | 356.89 | 0.21 | 3 | 0 | 0 | 0 | 0 | 13.35 |
| 48（x 0.000〜0.063、y 0.125〜0.167） | 277.25 | 2678 | 319.76 | 3.46 | 56 | 0 | 0 | 0 | 0 | 10.96 |
| 49（x 0.063〜0.125、y 0.125〜0.167） | 342.29 | 2915 | 380.92 | 3.48 | 59 | 0 | 0 | 0 | 0 | 14.85 |
| 50（x 0.125〜0.188、y 0.125〜0.167） | 332.70 | 2880 | 370.43 | 1.99 | 36 | 0 | 0 | 0 | 0 | 14.26 |
| 51（x 0.188〜0.250、y 0.125〜0.167） | 262.81 | 2637 | 305.19 | 2.55 | 39 | 0 | 0 | 0 | 0 | 10.18 |
| 52（x 0.250〜0.313、y 0.125〜0.167） | 260.33 | 2608 | 308.86 | 9.03 | 135 | 0 | 0 | 0 | 0 | 10.50 |
| 53（x 0.313〜0.375、y 0.125〜0.167） | 294.44 | 2721 | 341.77 | 9.71 | 150 | 0 | 0 | 0 | 0 | 12.37 |
| 54（x 0.375〜0.438、y 0.125〜0.167） | 317.54 | 2799 | 358.60 | 4.49 | 61 | 0 | 0 | 0 | 0 | 13.43 |
| 55（x 0.438〜0.500、y 0.125〜0.167） | 287.74 | 2700 | 363.80 | 39.40 | 449 | 0 | 0 | 0 | 0 | 13.34 |
| 56（x 0.500〜0.563、y 0.125〜0.167） | 292.07 | 2714 | 354.89 | 26.39 | 313 | 0 | 0 | 0 | 0 | 13.57 |
| 57（x 0.563〜0.625、y 0.125〜0.167） | 287.39 | 2700 | 365.22 | 40.02 | 492 | 0 | 0 | 0 | 0 | 12.19 |
| 58（x 0.625〜0.688、y 0.125〜0.167） | 262.84 | 2614 | 364.72 | 62.93 | 750 | 0 | 0 | 0 | 0 | 11.05 |
| 59（x 0.688〜0.750、y 0.125〜0.167） | 278.73 | 2675 | 391.13 | 74.16 | 906 | 0 | 0 | 0 | 0 | 11.76 |
| 60（x 0.750〜0.813、y 0.125〜0.167） | 307.62 | 2778 | 360.45 | 15.81 | 203 | 0 | 0 | 0 | 0 | 12.98 |
| 61（x 0.813〜0.875、y 0.125〜0.167） | 317.74 | 2816 | 357.11 | 2.83 | 48 | 0 | 0 | 0 | 0 | 13.47 |
| 62（x 0.875〜0.938、y 0.125〜0.167） | 317.27 | 2809 | 355.31 | 1.65 | 27 | 0 | 0 | 0 | 0 | 13.61 |
| 63（x 0.938〜1.000、y 0.125〜0.167） | 322.59 | 2819 | 359.97 | 1.34 | 22 | 0 | 0 | 0 | 0 | 13.96 |
| 64（x 0.000〜0.063、y 0.167〜0.208） | 327.92 | 2872 | 368.14 | 4.42 | 66 | 0 | 0 | 0 | 0 | 14.20 |
| 65（x 0.063〜0.125、y 0.167〜0.208） | 350.93 | 2969 | 391.05 | 6.14 | 91 | 0 | 0 | 0 | 0 | 16.02 |
| 66（x 0.125〜0.188、y 0.167〜0.208） | 353.19 | 2984 | 392.50 | 5.29 | 71 | 0 | 0 | 0 | 0 | 15.98 |
| 67（x 0.188〜0.250、y 0.167〜0.208） | 340.28 | 2939 | 377.68 | 2.41 | 40 | 0 | 0 | 0 | 0 | 15.01 |
| 68（x 0.250〜0.313、y 0.167〜0.208） | 320.77 | 2845 | 370.26 | 13.56 | 186 | 0 | 0 | 0 | 0 | 14.07 |
| 69（x 0.313〜0.375、y 0.167〜0.208） | 319.23 | 2826 | 382.55 | 27.68 | 342 | 0 | 0 | 0 | 0 | 14.36 |
| 70（x 0.375〜0.438、y 0.167〜0.208） | 324.69 | 2844 | 371.49 | 10.91 | 130 | 0 | 0 | 0 | 0 | 14.10 |
| 71（x 0.438〜0.500、y 0.167〜0.208） | 326.34 | 2861 | 367.20 | 5.23 | 63 | 0 | 0 | 0 | 0 | 14.37 |
| 72（x 0.500〜0.563、y 0.167〜0.208） | 329.59 | 2878 | 377.51 | 13.36 | 167 | 0 | 0 | 0 | 0 | 15.44 |
| 73（x 0.563〜0.625、y 0.167〜0.208） | 335.38 | 2903 | 402.97 | 33.42 | 404 | 0 | 0 | 0 | 0 | 15.83 |
| 74（x 0.625〜0.688、y 0.167〜0.208） | 328.25 | 2876 | 411.18 | 47.90 | 556 | 0 | 0 | 0 | 0 | 14.98 |
| 75（x 0.688〜0.750、y 0.167〜0.208） | 346.16 | 2960 | 454.28 | 74.16 | 848 | 0 | 0 | 0 | 0 | 16.04 |
| 76（x 0.750〜0.813、y 0.167〜0.208） | 360.93 | 3025 | 408.15 | 13.83 | 171 | 0 | 0 | 0 | 0 | 16.62 |
| 77（x 0.813〜0.875、y 0.167〜0.208） | 358.96 | 3012 | 395.35 | 2.81 | 52 | 0 | 0 | 0 | 0 | 16.43 |
| 78（x 0.875〜0.938、y 0.167〜0.208） | 355.86 | 2991 | 393.22 | 3.82 | 63 | 0 | 0 | 0 | 0 | 16.46 |
| 79（x 0.938〜1.000、y 0.167〜0.208） | 354.11 | 2980 | 389.98 | 2.26 | 40 | 0 | 0 | 0 | 0 | 16.38 |
| 80（x 0.000〜0.063、y 0.208〜0.250） | 350.06 | 2974 | 390.14 | 5.83 | 132 | 0 | 0 | 0 | 0 | 15.75 |
| 81（x 0.063〜0.125、y 0.208〜0.250） | 340.50 | 2926 | 379.81 | 4.85 | 80 | 0 | 0 | 0 | 0 | 15.54 |
| 82（x 0.125〜0.188、y 0.208〜0.250） | 339.80 | 2925 | 379.35 | 4.69 | 74 | 0 | 0 | 0 | 0 | 15.14 |
| 83（x 0.188〜0.250、y 0.208〜0.250） | 347.31 | 2957 | 391.51 | 9.90 | 205 | 0 | 0 | 0 | 0 | 15.70 |
| 84（x 0.250〜0.313、y 0.208〜0.250） | 355.16 | 3000 | 416.37 | 28.42 | 469 | 0 | 0 | 0 | 0 | 17.22 |
| 85（x 0.313〜0.375、y 0.208〜0.250） | 324.29 | 2861 | 389.04 | 29.46 | 412 | 0 | 0 | 0 | 0 | 14.71 |
| 86（x 0.375〜0.438、y 0.208〜0.250） | 343.95 | 2940 | 391.01 | 12.43 | 149 | 0 | 0 | 0 | 0 | 15.36 |
| 87（x 0.438〜0.500、y 0.208〜0.250） | 353.61 | 2985 | 393.15 | 5.66 | 82 | 0 | 0 | 0 | 0 | 16.12 |
| 88（x 0.500〜0.563、y 0.208〜0.250） | 362.28 | 3032 | 428.02 | 38.14 | 455 | 0 | 0 | 0 | 0 | 22.40 |
| 89（x 0.563〜0.625、y 0.208〜0.250） | 349.62 | 2970 | 397.52 | 14.39 | 202 | 0 | 0 | 0 | 0 | 16.49 |
| 90（x 0.625〜0.688、y 0.208〜0.250） | 340.72 | 2929 | 386.59 | 11.66 | 159 | 0 | 0 | 0 | 0 | 15.79 |
| 91（x 0.688〜0.750、y 0.208〜0.250） | 353.47 | 2986 | 398.80 | 11.53 | 184 | 0 | 0 | 0 | 0 | 16.20 |
| 92（x 0.750〜0.813、y 0.208〜0.250） | 353.80 | 2990 | 397.20 | 9.56 | 143 | 0 | 0 | 0 | 0 | 16.16 |
| 93（x 0.813〜0.875、y 0.208〜0.250） | 358.06 | 3005 | 399.18 | 7.61 | 122 | 0 | 0 | 0 | 0 | 16.49 |
| 94（x 0.875〜0.938、y 0.208〜0.250） | 360.38 | 3014 | 400.48 | 7.03 | 128 | 0 | 0 | 0 | 0 | 16.93 |
| 95（x 0.938〜1.000、y 0.208〜0.250） | 367.41 | 3046 | 403.27 | 3.18 | 65 | 0 | 0 | 0 | 0 | 17.32 |
| 96（x 0.000〜0.063、y 0.250〜0.292） | 362.29 | 3008 | 406.15 | 10.29 | 147 | 0 | 0 | 0 | 0 | 16.44 |
| 97（x 0.063〜0.125、y 0.250〜0.292） | 339.11 | 2908 | 385.11 | 11.28 | 146 | 0 | 0 | 0 | 0 | 15.28 |
| 98（x 0.125〜0.188、y 0.250〜0.292） | 330.11 | 2861 | 376.23 | 10.78 | 136 | 0 | 0 | 0 | 0 | 14.66 |
| 99（x 0.188〜0.250、y 0.250〜0.292） | 322.52 | 2843 | 379.20 | 20.61 | 272 | 0 | 0 | 0 | 0 | 13.93 |
| 100（x 0.250〜0.313、y 0.250〜0.292） | 340.53 | 2919 | 414.81 | 40.77 | 503 | 0 | 0 | 0 | 0 | 16.49 |
| 101（x 0.313〜0.375、y 0.250〜0.292） | 336.70 | 2898 | 393.80 | 22.40 | 281 | 0 | 0 | 0 | 0 | 15.30 |
| 102（x 0.375〜0.438、y 0.250〜0.292） | 359.40 | 3001 | 401.36 | 8.15 | 100 | 0 | 0 | 0 | 0 | 16.19 |
| 103（x 0.438〜0.500、y 0.250〜0.292） | 364.14 | 3012 | 408.21 | 11.35 | 159 | 0 | 0 | 0 | 0 | 17.28 |
| 104（x 0.500〜0.563、y 0.250〜0.292） | 361.09 | 3004 | 424.89 | 31.80 | 389 | 0 | 0 | 0 | 0 | 17.99 |
| 105（x 0.563〜0.625、y 0.250〜0.292） | 334.49 | 2891 | 386.29 | 16.75 | 224 | 0 | 0 | 0 | 0 | 14.95 |
| 106（x 0.625〜0.688、y 0.250〜0.292） | 340.55 | 2915 | 389.97 | 15.28 | 215 | 0 | 0 | 0 | 0 | 15.86 |
| 107（x 0.688〜0.750、y 0.250〜0.292） | 349.16 | 2943 | 395.59 | 12.15 | 179 | 0 | 0 | 0 | 0 | 15.71 |
| 108（x 0.750〜0.813、y 0.250〜0.292） | 346.75 | 2935 | 397.96 | 17.10 | 215 | 0 | 0 | 0 | 0 | 15.88 |
| 109（x 0.813〜0.875、y 0.250〜0.292） | 356.28 | 2985 | 405.94 | 16.06 | 198 | 0 | 0 | 0 | 0 | 16.40 |
| 110（x 0.875〜0.938、y 0.250〜0.292） | 346.81 | 2939 | 390.99 | 10.15 | 133 | 0 | 0 | 0 | 0 | 15.98 |
| 111（x 0.938〜1.000、y 0.250〜0.292） | 349.01 | 2952 | 386.61 | 3.42 | 51 | 0 | 0 | 0 | 0 | 15.82 |
| 112（x 0.000〜0.063、y 0.292〜0.333） | 336.92 | 2880 | 380.09 | 7.80 | 109 | 0 | 0 | 0 | 0 | 14.62 |
| 113（x 0.063〜0.125、y 0.292〜0.333） | 329.12 | 2850 | 371.67 | 6.88 | 88 | 0 | 0 | 0 | 0 | 14.33 |
| 114（x 0.125〜0.188、y 0.292〜0.333） | 311.40 | 2792 | 354.70 | 6.56 | 85 | 0 | 0 | 0 | 0 | 13.26 |
| 115（x 0.188〜0.250、y 0.292〜0.333） | 270.97 | 2655 | 324.60 | 14.55 | 188 | 0 | 0 | 0 | 0 | 10.92 |
| 116（x 0.250〜0.313、y 0.292〜0.333） | 277.57 | 2678 | 348.45 | 33.07 | 400 | 0 | 0 | 0 | 0 | 12.19 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 295.93 | 2738 | 350.21 | 16.96 | 217 | 0 | 0 | 0 | 0 | 12.68 |
| 118（x 0.375〜0.438、y 0.292〜0.333） | 327.78 | 2849 | 369.33 | 5.65 | 84 | 0 | 0 | 0 | 0 | 14.10 |
| 119（x 0.438〜0.500、y 0.292〜0.333） | 340.87 | 2904 | 384.21 | 8.61 | 135 | 0 | 0 | 0 | 0 | 15.28 |
| 120（x 0.500〜0.563、y 0.292〜0.333） | 310.78 | 2799 | 366.55 | 20.28 | 236 | 0 | 0 | 0 | 0 | 14.50 |
| 121（x 0.563〜0.625、y 0.292〜0.333） | 297.77 | 2743 | 347.96 | 12.89 | 166 | 0 | 0 | 0 | 0 | 12.70 |
| 122（x 0.625〜0.688、y 0.292〜0.333） | 311.30 | 2783 | 358.63 | 11.05 | 149 | 0 | 0 | 0 | 0 | 13.73 |
| 123（x 0.688〜0.750、y 0.292〜0.333） | 328.72 | 2852 | 373.97 | 9.65 | 127 | 0 | 0 | 0 | 0 | 14.40 |
| 124（x 0.750〜0.813、y 0.292〜0.333） | 312.36 | 2793 | 360.24 | 11.58 | 147 | 0 | 0 | 0 | 0 | 13.69 |
| 125（x 0.813〜0.875、y 0.292〜0.333） | 320.70 | 2830 | 367.59 | 11.11 | 132 | 0 | 0 | 0 | 0 | 14.22 |
| 126（x 0.875〜0.938、y 0.292〜0.333） | 275.31 | 2679 | 324.99 | 11.58 | 141 | 0 | 0 | 0 | 0 | 11.89 |
| 127（x 0.938〜1.000、y 0.292〜0.333） | 279.81 | 2697 | 323.92 | 6.02 | 79 | 0 | 0 | 0 | 0 | 11.91 |
| 128（x 0.000〜0.063、y 0.333〜0.375） | 311.10 | 2776 | 361.30 | 13.34 | 183 | 0 | 0 | 0 | 0 | 13.14 |
| 129（x 0.063〜0.125、y 0.333〜0.375） | 325.88 | 2833 | 367.77 | 5.93 | 74 | 0 | 0 | 0 | 0 | 14.04 |
| 130（x 0.125〜0.188、y 0.333〜0.375） | 323.73 | 2829 | 365.99 | 6.28 | 85 | 0 | 0 | 0 | 0 | 14.01 |
| 131（x 0.188〜0.250、y 0.333〜0.375） | 269.75 | 2655 | 323.77 | 14.76 | 186 | 0 | 0 | 0 | 0 | 10.75 |
| 132（x 0.250〜0.313、y 0.333〜0.375） | 246.12 | 2558 | 326.01 | 40.50 | 468 | 0 | 0 | 0 | 0 | 10.61 |
| 133（x 0.313〜0.375、y 0.333〜0.375） | 233.27 | 2505 | 309.06 | 35.43 | 401 | 0 | 0 | 0 | 0 | 9.64 |
| 134（x 0.375〜0.438、y 0.333〜0.375） | 305.18 | 2765 | 348.59 | 6.30 | 83 | 0 | 0 | 0 | 0 | 12.89 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 319.91 | 2816 | 367.67 | 12.44 | 169 | 0 | 0 | 0 | 0 | 14.68 |
| 136（x 0.500〜0.563、y 0.333〜0.375） | 313.14 | 2794 | 367.32 | 18.32 | 212 | 0 | 0 | 0 | 0 | 14.14 |
| 137（x 0.563〜0.625、y 0.333〜0.375） | 253.35 | 2588 | 309.13 | 16.19 | 194 | 0 | 0 | 0 | 0 | 10.41 |
| 138（x 0.625〜0.688、y 0.333〜0.375） | 271.38 | 2643 | 323.96 | 13.95 | 168 | 0 | 0 | 0 | 0 | 11.36 |
| 139（x 0.688〜0.750、y 0.333〜0.375） | 294.48 | 2727 | 342.18 | 10.23 | 129 | 0 | 0 | 0 | 0 | 12.53 |
| 140（x 0.750〜0.813、y 0.333〜0.375） | 314.75 | 2791 | 361.13 | 9.89 | 131 | 0 | 0 | 0 | 0 | 13.51 |
| 141（x 0.813〜0.875、y 0.333〜0.375） | 335.09 | 2877 | 380.44 | 10.10 | 130 | 0 | 0 | 0 | 0 | 14.74 |
| 142（x 0.875〜0.938、y 0.333〜0.375） | 288.86 | 2718 | 334.09 | 7.58 | 95 | 0 | 0 | 0 | 0 | 12.34 |
| 143（x 0.938〜1.000、y 0.333〜0.375） | 303.04 | 2760 | 343.15 | 3.17 | 43 | 0 | 0 | 0 | 0 | 13.06 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 241.34 | 2522 | 326.02 | 44.09 | 497 | 0 | 0 | 0 | 0 | 9.41 |
| 145（x 0.063〜0.125、y 0.375〜0.417） | 311.97 | 2782 | 356.95 | 8.31 | 108 | 0 | 0 | 0 | 0 | 13.33 |
| 146（x 0.125〜0.188、y 0.375〜0.417） | 313.81 | 2784 | 363.03 | 12.86 | 182 | 0 | 0 | 0 | 0 | 13.64 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 313.59 | 2792 | 368.13 | 17.81 | 224 | 0 | 0 | 0 | 0 | 13.27 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 301.87 | 2752 | 371.54 | 35.46 | 420 | 0 | 0 | 0 | 0 | 15.79 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 277.61 | 2674 | 335.60 | 19.66 | 226 | 0 | 0 | 0 | 0 | 11.67 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 323.30 | 2829 | 369.09 | 9.74 | 124 | 0 | 0 | 0 | 0 | 13.95 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 345.32 | 2916 | 390.94 | 11.28 | 159 | 0 | 0 | 0 | 0 | 15.66 |
| 152（x 0.500〜0.563、y 0.375〜0.417） | 330.94 | 2855 | 388.38 | 22.51 | 274 | 0 | 0 | 0 | 0 | 15.06 |
| 153（x 0.563〜0.625、y 0.375〜0.417） | 298.85 | 2745 | 349.56 | 13.44 | 166 | 0 | 0 | 0 | 0 | 12.73 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 227.17 | 2471 | 290.31 | 22.28 | 251 | 0 | 0 | 0 | 0 | 9.13 |
| 155（x 0.688〜0.750、y 0.375〜0.417） | 266.09 | 2626 | 315.72 | 10.60 | 129 | 0 | 0 | 0 | 0 | 10.97 |
| 156（x 0.750〜0.813、y 0.375〜0.417） | 310.58 | 2778 | 357.17 | 9.84 | 129 | 0 | 0 | 0 | 0 | 13.24 |
| 157（x 0.813〜0.875、y 0.375〜0.417） | 337.64 | 2883 | 383.41 | 10.63 | 137 | 0 | 0 | 0 | 0 | 14.86 |
| 158（x 0.875〜0.938、y 0.375〜0.417） | 307.08 | 2770 | 350.70 | 7.01 | 87 | 0 | 0 | 0 | 0 | 13.39 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 297.24 | 2729 | 337.65 | 3.19 | 42 | 0 | 0 | 0 | 0 | 12.78 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 201.35 | 2334 | 295.92 | 52.11 | 558 | 0 | 0 | 0 | 0 | 7.55 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 246.94 | 2541 | 354.01 | 68.82 | 759 | 0 | 0 | 0 | 0 | 11.75 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 237.00 | 2499 | 340.53 | 65.14 | 724 | 0 | 0 | 0 | 0 | 11.62 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 283.59 | 2682 | 434.11 | 112.86 | 1301 | 0 | 0 | 0 | 0 | 12.34 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 284.87 | 2690 | 462.30 | 146.07 | 1673 | 0 | 0 | 0 | 0 | 18.64 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 267.11 | 2627 | 408.67 | 107.10 | 1199 | 0 | 0 | 0 | 0 | 15.53 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 314.28 | 2792 | 401.47 | 50.56 | 585 | 0 | 0 | 0 | 0 | 13.37 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 328.77 | 2846 | 428.13 | 67.12 | 822 | 0 | 0 | 0 | 0 | 17.76 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 331.37 | 2864 | 492.23 | 128.69 | 1503 | 0 | 0 | 0 | 0 | 17.83 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 296.27 | 2731 | 426.44 | 96.54 | 1118 | 0 | 0 | 0 | 0 | 16.37 |
| 170（x 0.625〜0.688、y 0.417〜0.458） | 233.43 | 2495 | 329.39 | 56.53 | 623 | 0 | 0 | 0 | 0 | 10.57 |
| 171（x 0.688〜0.750、y 0.417〜0.458） | 251.06 | 2570 | 374.88 | 85.57 | 950 | 0 | 0 | 0 | 0 | 11.75 |
| 172（x 0.750〜0.813、y 0.417〜0.458） | 296.75 | 2733 | 424.26 | 91.04 | 1047 | 0 | 0 | 0 | 0 | 13.53 |
| 173（x 0.813〜0.875、y 0.417〜0.458） | 320.78 | 2813 | 455.98 | 103.05 | 1184 | 0 | 0 | 0 | 0 | 17.85 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 296.08 | 2726 | 378.79 | 48.03 | 550 | 0 | 0 | 0 | 0 | 15.32 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 282.29 | 2681 | 346.68 | 29.52 | 335 | 0 | 0 | 0 | 0 | 15.13 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 173.20 | 2171 | 228.24 | 11.26 | 116 | 0 | 0 | 0 | 0 | 6.22 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 189.91 | 2261 | 247.04 | 14.90 | 157 | 0 | 0 | 0 | 0 | 7.77 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 195.93 | 2301 | 261.24 | 22.87 | 241 | 0 | 0 | 0 | 0 | 7.56 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 243.51 | 2529 | 332.92 | 49.06 | 527 | 0 | 0 | 0 | 0 | 9.66 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 261.29 | 2598 | 358.11 | 59.00 | 632 | 0 | 0 | 0 | 0 | 12.18 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 231.99 | 2475 | 304.21 | 31.70 | 332 | 0 | 0 | 0 | 0 | 9.48 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 291.21 | 2708 | 363.95 | 35.43 | 404 | 0 | 0 | 0 | 0 | 12.69 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 268.75 | 2626 | 345.43 | 40.26 | 455 | 0 | 0 | 0 | 0 | 13.58 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 240.49 | 2513 | 347.68 | 67.75 | 744 | 0 | 0 | 0 | 0 | 10.56 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 199.65 | 2313 | 276.60 | 36.58 | 391 | 0 | 0 | 0 | 0 | 9.64 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 199.04 | 2321 | 260.91 | 20.27 | 210 | 0 | 0 | 0 | 0 | 8.40 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 261.19 | 2597 | 336.57 | 36.36 | 404 | 0 | 0 | 0 | 0 | 10.98 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 302.93 | 2755 | 374.40 | 34.31 | 382 | 0 | 0 | 0 | 0 | 12.84 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 281.03 | 2676 | 341.35 | 22.20 | 244 | 0 | 0 | 0 | 0 | 11.87 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 230.71 | 2474 | 290.89 | 20.72 | 221 | 0 | 0 | 0 | 0 | 10.55 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 231.74 | 2481 | 280.08 | 7.66 | 81 | 0 | 0 | 0 | 0 | 9.31 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 103.90 | 1571 | 150.35 | 0 | 0 | 0 | 0 | 0 | 0 | 3.55 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 108.68 | 1625 | 156.56 | 1.63 | 17 | 0 | 0 | 0 | 0 | 3.75 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 123.37 | 1775 | 173.03 | 3.96 | 41 | 0 | 0 | 0 | 0 | 4.30 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 161.93 | 2090 | 218.74 | 12.57 | 135 | 0 | 0 | 0 | 0 | 5.76 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 150.04 | 2001 | 211.28 | 17.06 | 183 | 0 | 0 | 0 | 0 | 5.82 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 136.72 | 1893 | 189.69 | 7.84 | 82 | 0 | 0 | 0 | 0 | 4.88 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 155.85 | 2039 | 211.46 | 11.62 | 129 | 0 | 0 | 0 | 0 | 6.00 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 160.51 | 2079 | 222.44 | 18.85 | 210 | 0 | 0 | 0 | 0 | 6.92 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 133.70 | 1869 | 197.69 | 18.80 | 203 | 0 | 0 | 0 | 0 | 4.81 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 118.71 | 1728 | 171.94 | 7.99 | 82 | 0 | 0 | 0 | 0 | 4.76 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 130.22 | 1837 | 182.72 | 7.85 | 81 | 0 | 0 | 0 | 0 | 5.36 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 159.86 | 2076 | 217.41 | 13.34 | 147 | 0 | 0 | 0 | 0 | 5.79 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 204.57 | 2343 | 257.28 | 10.33 | 114 | 0 | 0 | 0 | 0 | 7.62 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 204.30 | 2345 | 253.93 | 7.20 | 80 | 0 | 0 | 0 | 0 | 7.56 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 183.30 | 2240 | 235.05 | 9.19 | 97 | 0 | 0 | 0 | 0 | 7.44 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 195.49 | 2307 | 239.18 | 0.87 | 9 | 0 | 0 | 0 | 0 | 7.18 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 122.62 | 1768 | 168.48 | 0 | 0 | 0 | 0 | 0 | 0 | 4.14 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 107.99 | 1619 | 154.40 | 0 | 0 | 0 | 0 | 0 | 0 | 3.59 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 148.89 | 2003 | 193.75 | 0 | 0 | 0 | 0 | 0 | 0 | 5.14 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 142.75 | 1954 | 189.23 | 1.38 | 14 | 0 | 0 | 0 | 0 | 4.91 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 112.43 | 1665 | 158.68 | 0 | 0 | 0 | 0 | 0 | 0 | 3.74 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 80.74 | 1291 | 128.49 | 0.39 | 4 | 0 | 0 | 0 | 0 | 2.63 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 100.87 | 1538 | 147.45 | 0 | 0 | 0 | 0 | 0 | 0 | 3.42 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 122.51 | 1767 | 168.44 | 0.17 | 2 | 0 | 0 | 0 | 0 | 4.24 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 134.48 | 1880 | 180.19 | 0.40 | 4 | 0 | 0 | 0 | 0 | 4.70 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 141.69 | 1944 | 186.68 | 0 | 0 | 0 | 0 | 0 | 0 | 5.01 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 134.02 | 1875 | 179.83 | 0.50 | 5 | 0 | 0 | 0 | 0 | 4.69 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 92.79 | 1445 | 141.19 | 1.56 | 16 | 0 | 0 | 0 | 0 | 3.16 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 121.12 | 1752 | 169.95 | 3.01 | 32 | 0 | 0 | 0 | 0 | 4.17 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 134.30 | 1874 | 183.51 | 3.88 | 40 | 0 | 0 | 0 | 0 | 4.67 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 164.43 | 2116 | 209.54 | 1.05 | 11 | 0 | 0 | 0 | 0 | 5.94 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 187.16 | 2263 | 230.39 | 0 | 0 | 0 | 0 | 0 | 0 | 6.77 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 121.21 | 1755 | 167.17 | 0 | 0 | 0 | 0 | 0 | 0 | 4.03 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 106.69 | 1603 | 153.18 | 0 | 0 | 0 | 0 | 0 | 0 | 3.50 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 152.19 | 2028 | 196.99 | 0 | 0 | 0 | 0 | 0 | 0 | 5.20 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 158.81 | 2079 | 203.36 | 0 | 0 | 0 | 0 | 0 | 0 | 5.45 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 125.88 | 1800 | 171.71 | 0 | 0 | 0 | 0 | 0 | 0 | 4.17 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 87.30 | 1372 | 134.53 | 0 | 0 | 0 | 0 | 0 | 0 | 2.77 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 106.02 | 1595 | 152.52 | 0 | 0 | 0 | 0 | 0 | 0 | 3.50 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 106.20 | 1597 | 152.60 | 0 | 0 | 0 | 0 | 0 | 0 | 3.59 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 145.97 | 1980 | 190.85 | 0 | 0 | 0 | 0 | 0 | 0 | 5.12 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 160.92 | 2095 | 205.24 | 0 | 0 | 0 | 0 | 0 | 0 | 5.68 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 155.39 | 2053 | 200.41 | 0.60 | 6 | 0 | 0 | 0 | 0 | 5.57 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 96.47 | 1485 | 143.21 | 0 | 0 | 0 | 0 | 0 | 0 | 3.25 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 101.87 | 1550 | 148.48 | 0 | 0 | 0 | 0 | 0 | 0 | 3.39 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 121.85 | 1761 | 167.67 | 0 | 0 | 0 | 0 | 0 | 0 | 4.19 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 163.96 | 2118 | 208.14 | 0 | 0 | 0 | 0 | 0 | 0 | 5.82 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 193.28 | 2302 | 236.22 | 0 | 0 | 0 | 0 | 0 | 0 | 7.06 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 97.11 | 1491 | 144.05 | 0 | 0 | 0 | 0 | 0 | 0 | 3.06 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 80.98 | 1292 | 128.54 | 0 | 0 | 0 | 0 | 0 | 0 | 2.45 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 90.09 | 1409 | 137.26 | 0 | 0 | 0 | 0 | 0 | 0 | 2.83 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 93.87 | 1454 | 140.90 | 0 | 0 | 0 | 0 | 0 | 0 | 2.96 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 80.60 | 1287 | 128.10 | 0 | 0 | 0 | 0 | 0 | 0 | 2.50 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 77.11 | 1240 | 124.71 | 0 | 0 | 0 | 0 | 0 | 0 | 2.40 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 108.05 | 1616 | 154.52 | 0 | 0 | 0 | 0 | 0 | 0 | 3.53 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 107.65 | 1612 | 154.10 | 0 | 0 | 0 | 0 | 0 | 0 | 3.56 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 121.51 | 1758 | 167.42 | 0 | 0 | 0 | 0 | 0 | 0 | 4.10 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 124.62 | 1784 | 170.40 | 0 | 0 | 0 | 0 | 0 | 0 | 4.22 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 120.62 | 1745 | 167.17 | 0.77 | 8 | 0 | 0 | 0 | 0 | 4.21 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 121.23 | 1755 | 167.11 | 0 | 0 | 0 | 0 | 0 | 0 | 4.12 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 140.39 | 1933 | 185.51 | 0 | 0 | 0 | 0 | 0 | 0 | 4.88 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 130.68 | 1845 | 176.19 | 0 | 0 | 0 | 0 | 0 | 0 | 4.50 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 171.73 | 2165 | 215.60 | 0 | 0 | 0 | 0 | 0 | 0 | 6.13 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 194.63 | 2302 | 237.53 | 0 | 0 | 0 | 0 | 0 | 0 | 7.10 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 34.44 | 596 | 83.90 | 0 | 0 | 0 | 0 | 0 | 0 | 0.54 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 47.10 | 804 | 95.93 | 0 | 0 | 0 | 0 | 0 | 0 | 1.17 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 23.47 | 410 | 73.14 | 0 | 0 | 0 | 0 | 0 | 0 | 0.33 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 31.44 | 546 | 81.06 | 0 | 0 | 0 | 0 | 0 | 0 | 0.38 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 57.61 | 968 | 105.82 | 0 | 0 | 0 | 0 | 0 | 0 | 1.79 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 12.25 | 216 | 62.14 | 0 | 0 | 0 | 0 | 0 | 0 | 0.11 |
| 267（x 0.688〜0.750、y 0.667〜0.708） | 61.45 | 1025 | 109.42 | 0 | 0 | 0 | 0 | 0 | 0 | 2.03 |
| 268（x 0.750〜0.813、y 0.667〜0.708） | 85.51 | 1354 | 132.68 | 0 | 0 | 0 | 0 | 0 | 0 | 2.83 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 2.36 | 42 | 52.35 | 0 | 0 | 0 | 0 | 0 | 0 | 0.01 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 39.34 | 679 | 88.24 | 0 | 0 | 0 | 0 | 0 | 0 | 1.10 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 66.13 | 1092 | 113.99 | 0 | 0 | 0 | 0 | 0 | 0 | 2.13 |

- 上の表にない 117 区画（凝結・恵み・消費のどれも起きなかった場所）：蒸発の量の計 5850.00、終了時の在庫 最小 0／中央 0／最大 0（初期値はどの場所も50）

| 行（y の帯） | 終了時の在庫の合計（16区画） | 凝結 量の計 | 山の民が恵んだ 量の計 |
| --- | --- | --- | --- |
| 0（y 0.000〜0.042） | 133.49 | 3665.82 | 2.85 |
| 1（y 0.042〜0.083） | 160.19 | 4167.18 | 14.65 |
| 2（y 0.083〜0.125） | 172.61 | 4197.66 | 193.01 |
| 3（y 0.125〜0.167） | 202.45 | 4761.35 | 299.23 |
| 4（y 0.167〜0.208） | 246.29 | 5432.59 | 267.21 |
| 5（y 0.208〜0.250） | 263.32 | 5600.43 | 204.34 |
| 6（y 0.250〜0.292） | 254.15 | 5538.93 | 258.32 |
| 7（y 0.292〜0.333） | 214.42 | 4927.29 | 194.24 |
| 8（y 0.333〜0.375） | 201.84 | 4709.00 | 224.40 |
| 9（y 0.375〜0.417） | 208.92 | 4804.40 | 258.73 |
| 10（y 0.417〜0.458） | 226.90 | 4471.95 | 1308.74 |
| 11（y 0.458〜0.500） | 163.28 | 3802.58 | 510.34 |
| 12（y 0.500〜0.542） | 91.51 | 2431.15 | 149.10 |
| 13（y 0.542〜0.583） | 70.92 | 2048.79 | 12.34 |
| 14（y 0.583〜0.625） | 72.30 | 2103.99 | 0.60 |
| 15（y 0.625〜0.667） | 62.55 | 1860.90 | 0.77 |
| 16（y 0.667〜0.708） | 12.43 | 461.09 | 0 |
| 17（y 0.708〜0.750） | 0 | 0 | 0 |
| 18（y 0.750〜0.792） | 0 | 0 | 0 |
| 19（y 0.792〜0.833） | 0 | 0 | 0 |
| 20（y 0.833〜0.875） | 0 | 0 | 0 |
| 21（y 0.875〜0.917） | 0 | 0 | 0 |
| 22（y 0.917〜0.958） | 0 | 0 | 0 |
| 23（y 0.958〜1.000） | 0 | 0 | 0 |

### シード3000：経路ごとの合計

| 経路 | 量（計） | 件数（計） | 起きた場所の数 |
| --- | --- | --- | --- |
| 凝結 | 61799.14 | 640096 | 266 |
| 蒸発 | 82157.74 | n/a（毎Tick全区画） | 384 |
| 山の民が恵んだ | 3618.78 | 42551 | 203 |
| 神殿で消費された:神殿（HumanBehavior） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿（HumanBehavior） | n/a | 0 | 0 |
| 神殿で消費された:神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿の代替（LearningCountermeasures） | n/a | 0 | 0 |
| 世界の在庫を読んだ・減らした | 0（経路なし。構造確認 K0） | 0（経路なし。構造確認 K0） | n/a |

### シード3000：着いていない場所の在庫が動いた件数（経路ごと）

| 経路 | 比べた回数 | 着いていない場所の在庫が動いた（場所の数の計） |
| --- | --- | --- |
| 山の民の恵み | 42551 | 0 |
| 神殿（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿へ向かう途中（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替に着いていない（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |

### シード3000：場所ごと（凝結・恵み・消費・在庫切れのどれかが起きた場所。266区画）

| 場所 | 凝結 量 | 凝結 件 | 蒸発 量 | 山の民が恵んだ 量 | 山の民が恵んだ 件 | 消費:神殿（HumanBehavior） | 消費:神殿の代替（LearningCountermeasures） | 在庫がなかった:神殿（HumanBehavior） | 在庫がなかった:神殿の代替（LearningCountermeasures） | 終了時の在庫 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0（x 0.000〜0.063、y 0.000〜0.042） | 274.46 | 2660 | 313.76 | 0 | 0 | 0 | 0 | 0 | 0 | 10.70 |
| 1（x 0.063〜0.125、y 0.000〜0.042） | 236.60 | 2514 | 277.78 | 0 | 0 | 0 | 0 | 0 | 0 | 8.81 |
| 2（x 0.125〜0.188、y 0.000〜0.042） | 209.73 | 2383 | 252.21 | 0 | 0 | 0 | 0 | 0 | 0 | 7.52 |
| 3（x 0.188〜0.250、y 0.000〜0.042） | 220.72 | 2432 | 262.73 | 0 | 0 | 0 | 0 | 0 | 0 | 7.99 |
| 4（x 0.250〜0.313、y 0.000〜0.042） | 238.20 | 2519 | 279.44 | 0 | 0 | 0 | 0 | 0 | 0 | 8.75 |
| 5（x 0.313〜0.375、y 0.000〜0.042） | 259.73 | 2600 | 300.51 | 0.57 | 7 | 0 | 0 | 0 | 0 | 9.78 |
| 6（x 0.375〜0.438、y 0.000〜0.042） | 230.71 | 2482 | 272.45 | 0.14 | 2 | 0 | 0 | 0 | 0 | 8.40 |
| 7（x 0.438〜0.500、y 0.000〜0.042） | 198.00 | 2325 | 241.04 | 0 | 0 | 0 | 0 | 0 | 0 | 6.96 |
| 8（x 0.500〜0.563、y 0.000〜0.042） | 191.68 | 2291 | 235.04 | 0 | 0 | 0 | 0 | 0 | 0 | 6.64 |
| 9（x 0.563〜0.625、y 0.000〜0.042） | 151.34 | 2025 | 197.41 | 1.10 | 12 | 0 | 0 | 0 | 0 | 5.02 |
| 10（x 0.625〜0.688、y 0.000〜0.042） | 199.66 | 2331 | 242.93 | 0.21 | 3 | 0 | 0 | 0 | 0 | 6.95 |
| 11（x 0.688〜0.750、y 0.000〜0.042） | 219.03 | 2425 | 261.52 | 0.26 | 3 | 0 | 0 | 0 | 0 | 7.76 |
| 12（x 0.750〜0.813、y 0.000〜0.042） | 184.04 | 2247 | 227.79 | 0 | 0 | 0 | 0 | 0 | 0 | 6.25 |
| 13（x 0.813〜0.875、y 0.000〜0.042） | 152.17 | 2029 | 197.21 | 0 | 0 | 0 | 0 | 0 | 0 | 4.95 |
| 14（x 0.875〜0.938、y 0.000〜0.042） | 171.90 | 2159 | 216.27 | 0 | 0 | 0 | 0 | 0 | 0 | 5.63 |
| 15（x 0.938〜1.000、y 0.000〜0.042） | 207.90 | 2365 | 250.76 | 0 | 0 | 0 | 0 | 0 | 0 | 7.14 |
| 16（x 0.000〜0.063、y 0.042〜0.083） | 317.93 | 2805 | 354.83 | 0 | 0 | 0 | 0 | 0 | 0 | 13.10 |
| 17（x 0.063〜0.125、y 0.042〜0.083） | 255.23 | 2590 | 295.47 | 0 | 0 | 0 | 0 | 0 | 0 | 9.75 |
| 18（x 0.125〜0.188、y 0.042〜0.083） | 202.70 | 2340 | 245.47 | 0 | 0 | 0 | 0 | 0 | 0 | 7.23 |
| 19（x 0.188〜0.250、y 0.042〜0.083） | 180.91 | 2222 | 224.70 | 0 | 0 | 0 | 0 | 0 | 0 | 6.21 |
| 20（x 0.250〜0.313、y 0.042〜0.083） | 265.42 | 2619 | 307.62 | 2.31 | 24 | 0 | 0 | 0 | 0 | 10.10 |
| 21（x 0.313〜0.375、y 0.042〜0.083） | 258.54 | 2592 | 300.31 | 1.53 | 20 | 0 | 0 | 0 | 0 | 9.76 |
| 22（x 0.375〜0.438、y 0.042〜0.083） | 245.49 | 2542 | 288.31 | 1.96 | 22 | 0 | 0 | 0 | 0 | 9.14 |
| 23（x 0.438〜0.500、y 0.042〜0.083） | 223.21 | 2450 | 265.32 | 0.19 | 2 | 0 | 0 | 0 | 0 | 8.08 |
| 24（x 0.500〜0.563、y 0.042〜0.083） | 199.40 | 2328 | 242.42 | 0 | 0 | 0 | 0 | 0 | 0 | 6.99 |
| 25（x 0.563〜0.625、y 0.042〜0.083） | 163.52 | 2119 | 214.08 | 6.03 | 65 | 0 | 0 | 0 | 0 | 5.47 |
| 26（x 0.625〜0.688、y 0.042〜0.083） | 230.03 | 2485 | 272.27 | 0.54 | 7 | 0 | 0 | 0 | 0 | 8.30 |
| 27（x 0.688〜0.750、y 0.042〜0.083） | 210.24 | 2392 | 253.93 | 1.06 | 13 | 0 | 0 | 0 | 0 | 7.38 |
| 28（x 0.750〜0.813、y 0.042〜0.083） | 198.40 | 2328 | 241.61 | 0 | 0 | 0 | 0 | 0 | 0 | 6.79 |
| 29（x 0.813〜0.875、y 0.042〜0.083） | 149.65 | 2009 | 194.78 | 0 | 0 | 0 | 0 | 0 | 0 | 4.87 |
| 30（x 0.875〜0.938、y 0.042〜0.083） | 146.90 | 1985 | 192.26 | 0 | 0 | 0 | 0 | 0 | 0 | 4.64 |
| 31（x 0.938〜1.000、y 0.042〜0.083） | 159.15 | 2077 | 204.06 | 0 | 0 | 0 | 0 | 0 | 0 | 5.09 |
| 32（x 0.000〜0.063、y 0.083〜0.125） | 323.77 | 2821 | 360.61 | 0.35 | 6 | 0 | 0 | 0 | 0 | 13.51 |
| 33（x 0.063〜0.125、y 0.083〜0.125） | 275.39 | 2657 | 314.71 | 0.12 | 2 | 0 | 0 | 0 | 0 | 10.80 |
| 34（x 0.125〜0.188、y 0.083〜0.125） | 175.76 | 2192 | 219.58 | 0 | 0 | 0 | 0 | 0 | 0 | 6.17 |
| 35（x 0.188〜0.250、y 0.083〜0.125） | 171.91 | 2169 | 216.38 | 0.35 | 5 | 0 | 0 | 0 | 0 | 5.88 |
| 36（x 0.250〜0.313、y 0.083〜0.125） | 208.35 | 2367 | 252.22 | 1.27 | 13 | 0 | 0 | 0 | 0 | 7.39 |
| 37（x 0.313〜0.375、y 0.083〜0.125） | 202.77 | 2341 | 248.43 | 2.83 | 31 | 0 | 0 | 0 | 0 | 7.17 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 186.65 | 2255 | 233.29 | 3.16 | 39 | 0 | 0 | 0 | 0 | 6.53 |
| 39（x 0.438〜0.500、y 0.083〜0.125） | 206.73 | 2370 | 252.03 | 2.65 | 32 | 0 | 0 | 0 | 0 | 7.36 |
| 40（x 0.500〜0.563、y 0.083〜0.125） | 186.58 | 2266 | 236.34 | 6.44 | 74 | 0 | 0 | 0 | 0 | 6.67 |
| 41（x 0.563〜0.625、y 0.083〜0.125） | 189.99 | 2297 | 233.76 | 0.31 | 4 | 0 | 0 | 0 | 0 | 6.55 |
| 42（x 0.625〜0.688、y 0.083〜0.125） | 254.39 | 2597 | 295.30 | 0.42 | 6 | 0 | 0 | 0 | 0 | 9.51 |
| 43（x 0.688〜0.750、y 0.083〜0.125） | 246.35 | 2560 | 288.75 | 1.52 | 17 | 0 | 0 | 0 | 0 | 9.12 |
| 44（x 0.750〜0.813、y 0.083〜0.125） | 224.41 | 2473 | 267.17 | 0.79 | 11 | 0 | 0 | 0 | 0 | 8.03 |
| 45（x 0.813〜0.875、y 0.083〜0.125） | 215.42 | 2438 | 257.88 | 0 | 0 | 0 | 0 | 0 | 0 | 7.54 |
| 46（x 0.875〜0.938、y 0.083〜0.125） | 180.94 | 2243 | 224.94 | 0 | 0 | 0 | 0 | 0 | 0 | 6.00 |
| 47（x 0.938〜1.000、y 0.083〜0.125） | 151.04 | 2024 | 196.31 | 0.07 | 1 | 0 | 0 | 0 | 0 | 4.79 |
| 48（x 0.000〜0.063、y 0.125〜0.167） | 334.66 | 2865 | 371.76 | 1.39 | 24 | 0 | 0 | 0 | 0 | 14.29 |
| 49（x 0.063〜0.125、y 0.125〜0.167） | 289.09 | 2709 | 329.25 | 1.82 | 29 | 0 | 0 | 0 | 0 | 11.66 |
| 50（x 0.125〜0.188、y 0.125〜0.167） | 217.10 | 2435 | 264.25 | 5.33 | 72 | 0 | 0 | 0 | 0 | 8.17 |
| 51（x 0.188〜0.250、y 0.125〜0.167） | 201.45 | 2350 | 252.18 | 8.59 | 112 | 0 | 0 | 0 | 0 | 7.86 |
| 52（x 0.250〜0.313、y 0.125〜0.167） | 224.68 | 2454 | 279.16 | 13.11 | 165 | 0 | 0 | 0 | 0 | 8.63 |
| 53（x 0.313〜0.375、y 0.125〜0.167） | 222.84 | 2446 | 268.82 | 4.25 | 53 | 0 | 0 | 0 | 0 | 8.28 |
| 54（x 0.375〜0.438、y 0.125〜0.167） | 229.25 | 2482 | 364.67 | 97.72 | 1138 | 0 | 0 | 0 | 0 | 12.29 |
| 55（x 0.438〜0.500、y 0.125〜0.167） | 267.66 | 2637 | 438.92 | 138.45 | 1608 | 0 | 0 | 0 | 0 | 17.19 |
| 56（x 0.500〜0.563、y 0.125〜0.167） | 277.83 | 2682 | 337.27 | 21.31 | 267 | 0 | 0 | 0 | 0 | 11.87 |
| 57（x 0.563〜0.625、y 0.125〜0.167） | 294.63 | 2744 | 344.87 | 12.31 | 178 | 0 | 0 | 0 | 0 | 12.07 |
| 58（x 0.625〜0.688、y 0.125〜0.167） | 344.14 | 2932 | 384.36 | 5.17 | 88 | 0 | 0 | 0 | 0 | 14.95 |
| 59（x 0.688〜0.750、y 0.125〜0.167） | 322.61 | 2833 | 363.15 | 4.34 | 73 | 0 | 0 | 0 | 0 | 13.80 |
| 60（x 0.750〜0.813、y 0.125〜0.167） | 333.52 | 2884 | 375.56 | 6.25 | 88 | 0 | 0 | 0 | 0 | 14.21 |
| 61（x 0.813〜0.875、y 0.125〜0.167） | 338.47 | 2911 | 385.60 | 11.57 | 162 | 0 | 0 | 0 | 0 | 14.45 |
| 62（x 0.875〜0.938、y 0.125〜0.167） | 304.82 | 2782 | 347.31 | 5.08 | 83 | 0 | 0 | 0 | 0 | 12.59 |
| 63（x 0.938〜1.000、y 0.125〜0.167） | 251.06 | 2585 | 295.30 | 3.80 | 57 | 0 | 0 | 0 | 0 | 9.55 |
| 64（x 0.000〜0.063、y 0.167〜0.208） | 343.47 | 2929 | 381.12 | 2.91 | 46 | 0 | 0 | 0 | 0 | 15.26 |
| 65（x 0.063〜0.125、y 0.167〜0.208） | 325.11 | 2858 | 363.83 | 2.80 | 40 | 0 | 0 | 0 | 0 | 14.08 |
| 66（x 0.125〜0.188、y 0.167〜0.208） | 309.26 | 2818 | 353.59 | 7.47 | 93 | 0 | 0 | 0 | 0 | 13.13 |
| 67（x 0.188〜0.250、y 0.167〜0.208） | 241.83 | 2549 | 307.92 | 26.21 | 309 | 0 | 0 | 0 | 0 | 10.12 |
| 68（x 0.250〜0.313、y 0.167〜0.208） | 246.60 | 2560 | 340.32 | 53.97 | 626 | 0 | 0 | 0 | 0 | 10.25 |
| 69（x 0.313〜0.375、y 0.167〜0.208） | 275.36 | 2668 | 322.47 | 8.26 | 96 | 0 | 0 | 0 | 0 | 11.15 |
| 70（x 0.375〜0.438、y 0.167〜0.208） | 261.59 | 2622 | 320.53 | 19.99 | 226 | 0 | 0 | 0 | 0 | 11.05 |
| 71（x 0.438〜0.500、y 0.167〜0.208） | 316.96 | 2830 | 394.82 | 42.99 | 488 | 0 | 0 | 0 | 0 | 15.13 |
| 72（x 0.500〜0.563、y 0.167〜0.208） | 344.59 | 2958 | 389.48 | 10.26 | 145 | 0 | 0 | 0 | 0 | 15.38 |
| 73（x 0.563〜0.625、y 0.167〜0.208） | 359.06 | 3025 | 418.14 | 25.62 | 355 | 0 | 0 | 0 | 0 | 16.53 |
| 74（x 0.625〜0.688、y 0.167〜0.208） | 355.20 | 2989 | 396.80 | 7.69 | 108 | 0 | 0 | 0 | 0 | 16.09 |
| 75（x 0.688〜0.750、y 0.167〜0.208） | 331.30 | 2877 | 379.78 | 13.26 | 167 | 0 | 0 | 0 | 0 | 14.78 |
| 76（x 0.750〜0.813、y 0.167〜0.208） | 330.73 | 2870 | 379.91 | 13.63 | 159 | 0 | 0 | 0 | 0 | 14.45 |
| 77（x 0.813〜0.875、y 0.167〜0.208） | 351.09 | 2967 | 398.24 | 12.90 | 167 | 0 | 0 | 0 | 0 | 15.74 |
| 78（x 0.875〜0.938、y 0.167〜0.208） | 336.25 | 2906 | 387.94 | 16.93 | 216 | 0 | 0 | 0 | 0 | 15.24 |
| 79（x 0.938〜1.000、y 0.167〜0.208） | 326.22 | 2877 | 368.83 | 6.87 | 87 | 0 | 0 | 0 | 0 | 14.26 |
| 80（x 0.000〜0.063、y 0.208〜0.250） | 346.71 | 2954 | 386.71 | 5.62 | 83 | 0 | 0 | 0 | 0 | 15.62 |
| 81（x 0.063〜0.125、y 0.208〜0.250） | 350.12 | 2978 | 393.17 | 8.83 | 124 | 0 | 0 | 0 | 0 | 15.78 |
| 82（x 0.125〜0.188、y 0.208〜0.250） | 348.84 | 2985 | 394.95 | 11.84 | 151 | 0 | 0 | 0 | 0 | 15.73 |
| 83（x 0.188〜0.250、y 0.208〜0.250） | 280.87 | 2713 | 355.38 | 36.81 | 415 | 0 | 0 | 0 | 0 | 12.31 |
| 84（x 0.250〜0.313、y 0.208〜0.250） | 281.08 | 2695 | 405.65 | 87.11 | 1003 | 0 | 0 | 0 | 0 | 12.55 |
| 85（x 0.313〜0.375、y 0.208〜0.250） | 297.95 | 2752 | 348.98 | 13.65 | 158 | 0 | 0 | 0 | 0 | 12.62 |
| 86（x 0.375〜0.438、y 0.208〜0.250） | 282.56 | 2706 | 334.60 | 14.06 | 163 | 0 | 0 | 0 | 0 | 12.02 |
| 87（x 0.438〜0.500、y 0.208〜0.250） | 320.29 | 2850 | 365.70 | 9.53 | 118 | 0 | 0 | 0 | 0 | 14.13 |
| 88（x 0.500〜0.563、y 0.208〜0.250） | 357.00 | 3017 | 398.47 | 7.74 | 134 | 0 | 0 | 0 | 0 | 16.27 |
| 89（x 0.563〜0.625、y 0.208〜0.250） | 350.69 | 2983 | 415.44 | 31.18 | 479 | 0 | 0 | 0 | 0 | 16.42 |
| 90（x 0.625〜0.688、y 0.208〜0.250） | 331.68 | 2894 | 375.80 | 9.09 | 142 | 0 | 0 | 0 | 0 | 14.96 |
| 91（x 0.688〜0.750、y 0.208〜0.250） | 295.95 | 2762 | 369.34 | 36.83 | 422 | 0 | 0 | 0 | 0 | 13.44 |
| 92（x 0.750〜0.813、y 0.208〜0.250） | 321.36 | 2847 | 366.52 | 9.51 | 117 | 0 | 0 | 0 | 0 | 14.34 |
| 93（x 0.813〜0.875、y 0.208〜0.250） | 356.89 | 3010 | 395.48 | 4.81 | 72 | 0 | 0 | 0 | 0 | 16.22 |
| 94（x 0.875〜0.938、y 0.208〜0.250） | 337.18 | 2916 | 384.90 | 12.99 | 189 | 0 | 0 | 0 | 0 | 15.27 |
| 95（x 0.938〜1.000、y 0.208〜0.250） | 362.93 | 3034 | 409.77 | 13.75 | 199 | 0 | 0 | 0 | 0 | 16.91 |
| 96（x 0.000〜0.063、y 0.250〜0.292） | 283.89 | 2715 | 333.33 | 11.39 | 139 | 0 | 0 | 0 | 0 | 11.95 |
| 97（x 0.063〜0.125、y 0.250〜0.292） | 288.42 | 2733 | 345.72 | 19.22 | 221 | 0 | 0 | 0 | 0 | 11.93 |
| 98（x 0.125〜0.188、y 0.250〜0.292） | 315.59 | 2826 | 371.46 | 19.44 | 220 | 0 | 0 | 0 | 0 | 13.57 |
| 99（x 0.188〜0.250、y 0.250〜0.292） | 279.38 | 2690 | 335.64 | 18.41 | 209 | 0 | 0 | 0 | 0 | 12.14 |
| 100（x 0.250〜0.313、y 0.250〜0.292） | 251.70 | 2581 | 335.98 | 45.69 | 500 | 0 | 0 | 0 | 0 | 11.41 |
| 101（x 0.313〜0.375、y 0.250〜0.292） | 239.96 | 2530 | 296.46 | 15.92 | 173 | 0 | 0 | 0 | 0 | 9.42 |
| 102（x 0.375〜0.438、y 0.250〜0.292） | 237.45 | 2527 | 301.18 | 23.80 | 260 | 0 | 0 | 0 | 0 | 10.06 |
| 103（x 0.438〜0.500、y 0.250〜0.292） | 267.14 | 2651 | 321.49 | 15.83 | 182 | 0 | 0 | 0 | 0 | 11.47 |
| 104（x 0.500〜0.563、y 0.250〜0.292） | 314.29 | 2816 | 372.22 | 21.66 | 274 | 0 | 0 | 0 | 0 | 13.72 |
| 105（x 0.563〜0.625、y 0.250〜0.292） | 308.91 | 2798 | 394.67 | 49.76 | 627 | 0 | 0 | 0 | 0 | 14.01 |
| 106（x 0.625〜0.688、y 0.250〜0.292） | 287.98 | 2728 | 341.56 | 16.17 | 211 | 0 | 0 | 0 | 0 | 12.60 |
| 107（x 0.688〜0.750、y 0.250〜0.292） | 295.36 | 2743 | 366.96 | 36.08 | 406 | 0 | 0 | 0 | 0 | 14.47 |
| 108（x 0.750〜0.813、y 0.250〜0.292） | 285.04 | 2707 | 334.37 | 11.53 | 138 | 0 | 0 | 0 | 0 | 12.20 |
| 109（x 0.813〜0.875、y 0.250〜0.292） | 327.57 | 2863 | 369.63 | 6.28 | 95 | 0 | 0 | 0 | 0 | 14.22 |
| 110（x 0.875〜0.938、y 0.250〜0.292） | 322.98 | 2846 | 368.59 | 9.79 | 139 | 0 | 0 | 0 | 0 | 14.18 |
| 111（x 0.938〜1.000、y 0.250〜0.292） | 357.07 | 2994 | 407.95 | 17.12 | 218 | 0 | 0 | 0 | 0 | 16.24 |
| 112（x 0.000〜0.063、y 0.292〜0.333） | 253.07 | 2599 | 297.05 | 4.06 | 44 | 0 | 0 | 0 | 0 | 10.07 |
| 113（x 0.063〜0.125、y 0.292〜0.333） | 239.72 | 2544 | 292.70 | 12.32 | 132 | 0 | 0 | 0 | 0 | 9.33 |
| 114（x 0.125〜0.188、y 0.292〜0.333） | 225.54 | 2476 | 291.66 | 24.89 | 268 | 0 | 0 | 0 | 0 | 8.77 |
| 115（x 0.188〜0.250、y 0.292〜0.333） | 227.53 | 2482 | 286.88 | 19.07 | 205 | 0 | 0 | 0 | 0 | 9.73 |
| 116（x 0.250〜0.313、y 0.292〜0.333） | 202.49 | 2356 | 289.53 | 45.99 | 496 | 0 | 0 | 0 | 0 | 8.95 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 199.33 | 2344 | 264.52 | 22.66 | 254 | 0 | 0 | 0 | 0 | 7.46 |
| 118（x 0.375〜0.438、y 0.292〜0.333） | 211.81 | 2407 | 281.73 | 29.28 | 314 | 0 | 0 | 0 | 0 | 9.37 |
| 119（x 0.438〜0.500、y 0.292〜0.333） | 234.25 | 2511 | 284.88 | 10.36 | 112 | 0 | 0 | 0 | 0 | 9.72 |
| 120（x 0.500〜0.563、y 0.292〜0.333） | 299.10 | 2751 | 351.32 | 14.94 | 185 | 0 | 0 | 0 | 0 | 12.72 |
| 121（x 0.563〜0.625、y 0.292〜0.333） | 280.20 | 2689 | 347.48 | 29.36 | 348 | 0 | 0 | 0 | 0 | 12.08 |
| 122（x 0.625〜0.688、y 0.292〜0.333） | 282.44 | 2695 | 327.27 | 6.64 | 88 | 0 | 0 | 0 | 0 | 11.80 |
| 123（x 0.688〜0.750、y 0.292〜0.333） | 278.36 | 2685 | 329.74 | 13.31 | 142 | 0 | 0 | 0 | 0 | 11.93 |
| 124（x 0.750〜0.813、y 0.292〜0.333） | 246.22 | 2563 | 294.24 | 7.60 | 90 | 0 | 0 | 0 | 0 | 9.59 |
| 125（x 0.813〜0.875、y 0.292〜0.333） | 277.48 | 2681 | 319.75 | 3.45 | 45 | 0 | 0 | 0 | 0 | 11.19 |
| 126（x 0.875〜0.938、y 0.292〜0.333） | 282.43 | 2697 | 328.67 | 7.97 | 106 | 0 | 0 | 0 | 0 | 11.72 |
| 127（x 0.938〜1.000、y 0.292〜0.333） | 341.39 | 2911 | 388.43 | 12.10 | 151 | 0 | 0 | 0 | 0 | 15.05 |
| 128（x 0.000〜0.063、y 0.333〜0.375） | 317.02 | 2814 | 357.54 | 4.04 | 50 | 0 | 0 | 0 | 0 | 13.51 |
| 129（x 0.063〜0.125、y 0.333〜0.375） | 295.71 | 2745 | 341.31 | 7.88 | 86 | 0 | 0 | 0 | 0 | 12.28 |
| 130（x 0.125〜0.188、y 0.333〜0.375） | 276.53 | 2683 | 328.67 | 13.60 | 145 | 0 | 0 | 0 | 0 | 11.46 |
| 131（x 0.188〜0.250、y 0.333〜0.375） | 269.00 | 2652 | 322.79 | 15.33 | 173 | 0 | 0 | 0 | 0 | 11.54 |
| 132（x 0.250〜0.313、y 0.333〜0.375） | 204.61 | 2368 | 273.79 | 27.32 | 285 | 0 | 0 | 0 | 0 | 8.14 |
| 133（x 0.313〜0.375、y 0.333〜0.375） | 194.45 | 2315 | 253.90 | 16.91 | 183 | 0 | 0 | 0 | 0 | 7.46 |
| 134（x 0.375〜0.438、y 0.333〜0.375） | 206.11 | 2380 | 262.00 | 14.18 | 144 | 0 | 0 | 0 | 0 | 8.29 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 227.17 | 2480 | 277.88 | 9.88 | 103 | 0 | 0 | 0 | 0 | 9.17 |
| 136（x 0.500〜0.563、y 0.333〜0.375） | 289.12 | 2709 | 343.85 | 17.05 | 206 | 0 | 0 | 0 | 0 | 12.31 |
| 137（x 0.563〜0.625、y 0.333〜0.375） | 299.72 | 2742 | 360.54 | 23.71 | 293 | 0 | 0 | 0 | 0 | 12.90 |
| 138（x 0.625〜0.688、y 0.333〜0.375） | 275.35 | 2663 | 320.47 | 6.46 | 83 | 0 | 0 | 0 | 0 | 11.34 |
| 139（x 0.688〜0.750、y 0.333〜0.375） | 298.87 | 2748 | 349.65 | 13.87 | 163 | 0 | 0 | 0 | 0 | 13.09 |
| 140（x 0.750〜0.813、y 0.333〜0.375） | 251.26 | 2589 | 299.07 | 7.61 | 85 | 0 | 0 | 0 | 0 | 9.80 |
| 141（x 0.813〜0.875、y 0.333〜0.375） | 236.68 | 2521 | 281.83 | 4.27 | 52 | 0 | 0 | 0 | 0 | 9.11 |
| 142（x 0.875〜0.938、y 0.333〜0.375） | 269.68 | 2651 | 316.42 | 7.65 | 97 | 0 | 0 | 0 | 0 | 10.91 |
| 143（x 0.938〜1.000、y 0.333〜0.375） | 325.02 | 2839 | 371.54 | 10.66 | 142 | 0 | 0 | 0 | 0 | 14.15 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 337.24 | 2882 | 379.88 | 7.37 | 93 | 0 | 0 | 0 | 0 | 14.74 |
| 145（x 0.063〜0.125、y 0.375〜0.417） | 341.94 | 2906 | 385.78 | 8.80 | 113 | 0 | 0 | 0 | 0 | 14.96 |
| 146（x 0.125〜0.188、y 0.375〜0.417） | 334.13 | 2877 | 381.83 | 12.43 | 143 | 0 | 0 | 0 | 0 | 14.74 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 311.62 | 2796 | 363.06 | 15.19 | 185 | 0 | 0 | 0 | 0 | 13.75 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 223.06 | 2470 | 274.97 | 10.72 | 119 | 0 | 0 | 0 | 0 | 8.80 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 215.61 | 2436 | 266.44 | 10.67 | 113 | 0 | 0 | 0 | 0 | 9.84 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 240.91 | 2552 | 290.71 | 9.34 | 95 | 0 | 0 | 0 | 0 | 9.53 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 257.65 | 2612 | 307.80 | 10.75 | 125 | 0 | 0 | 0 | 0 | 10.60 |
| 152（x 0.500〜0.563、y 0.375〜0.417） | 286.27 | 2705 | 344.87 | 20.78 | 257 | 0 | 0 | 0 | 0 | 12.18 |
| 153（x 0.563〜0.625、y 0.375〜0.417） | 287.74 | 2706 | 349.08 | 23.72 | 293 | 0 | 0 | 0 | 0 | 12.39 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 269.15 | 2642 | 321.15 | 13.12 | 163 | 0 | 0 | 0 | 0 | 11.12 |
| 155（x 0.688〜0.750、y 0.375〜0.417） | 310.37 | 2781 | 360.70 | 14.18 | 180 | 0 | 0 | 0 | 0 | 13.84 |
| 156（x 0.750〜0.813、y 0.375〜0.417） | 309.45 | 2782 | 352.12 | 5.61 | 72 | 0 | 0 | 0 | 0 | 12.94 |
| 157（x 0.813〜0.875、y 0.375〜0.417） | 280.77 | 2682 | 323.29 | 3.90 | 48 | 0 | 0 | 0 | 0 | 11.38 |
| 158（x 0.875〜0.938、y 0.375〜0.417） | 296.91 | 2737 | 343.50 | 9.10 | 109 | 0 | 0 | 0 | 0 | 12.51 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 334.12 | 2877 | 386.00 | 16.72 | 246 | 0 | 0 | 0 | 0 | 14.85 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 337.74 | 2881 | 399.94 | 27.77 | 320 | 0 | 0 | 0 | 0 | 15.57 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 327.33 | 2841 | 425.29 | 62.16 | 748 | 0 | 0 | 0 | 0 | 14.20 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 329.97 | 2853 | 445.63 | 82.47 | 965 | 0 | 0 | 0 | 0 | 16.80 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 306.47 | 2764 | 404.81 | 65.30 | 779 | 0 | 0 | 0 | 0 | 16.96 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 288.55 | 2714 | 364.67 | 39.06 | 469 | 0 | 0 | 0 | 0 | 12.95 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 304.09 | 2771 | 362.39 | 22.78 | 279 | 0 | 0 | 0 | 0 | 14.48 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 329.04 | 2868 | 415.98 | 51.90 | 640 | 0 | 0 | 0 | 0 | 14.97 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 318.32 | 2816 | 410.56 | 59.02 | 698 | 0 | 0 | 0 | 0 | 16.78 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 311.23 | 2785 | 426.28 | 79.76 | 952 | 0 | 0 | 0 | 0 | 14.71 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 297.09 | 2731 | 486.43 | 156.50 | 1806 | 0 | 0 | 0 | 0 | 17.16 |
| 170（x 0.625〜0.688、y 0.417〜0.458） | 276.09 | 2665 | 355.94 | 43.26 | 504 | 0 | 0 | 0 | 0 | 13.41 |
| 171（x 0.688〜0.750、y 0.417〜0.458） | 320.95 | 2819 | 464.41 | 113.53 | 1346 | 0 | 0 | 0 | 0 | 20.08 |
| 172（x 0.750〜0.813、y 0.417〜0.458） | 305.71 | 2762 | 381.38 | 38.81 | 454 | 0 | 0 | 0 | 0 | 13.14 |
| 173（x 0.813〜0.875、y 0.417〜0.458） | 273.55 | 2654 | 334.30 | 21.92 | 251 | 0 | 0 | 0 | 0 | 11.17 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 273.90 | 2655 | 366.00 | 55.65 | 624 | 0 | 0 | 0 | 0 | 13.55 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 257.67 | 2594 | 361.80 | 67.86 | 781 | 0 | 0 | 0 | 0 | 13.73 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 300.28 | 2743 | 351.44 | 14.00 | 156 | 0 | 0 | 0 | 0 | 12.84 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 251.13 | 2563 | 311.69 | 20.56 | 220 | 0 | 0 | 0 | 0 | 10.00 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 257.56 | 2591 | 320.23 | 23.51 | 252 | 0 | 0 | 0 | 0 | 10.85 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 265.27 | 2616 | 328.64 | 25.18 | 277 | 0 | 0 | 0 | 0 | 11.81 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 286.01 | 2692 | 342.03 | 18.04 | 207 | 0 | 0 | 0 | 0 | 12.02 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 302.39 | 2751 | 358.21 | 18.75 | 218 | 0 | 0 | 0 | 0 | 12.93 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 311.41 | 2785 | 371.28 | 23.16 | 261 | 0 | 0 | 0 | 0 | 13.28 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 283.35 | 2683 | 356.30 | 36.15 | 401 | 0 | 0 | 0 | 0 | 13.19 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 262.23 | 2602 | 348.77 | 47.89 | 520 | 0 | 0 | 0 | 0 | 11.35 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 269.75 | 2634 | 377.79 | 72.34 | 778 | 0 | 0 | 0 | 0 | 14.30 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 255.81 | 2580 | 314.84 | 19.79 | 223 | 0 | 0 | 0 | 0 | 10.76 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 282.64 | 2681 | 350.17 | 31.24 | 326 | 0 | 0 | 0 | 0 | 13.71 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 258.60 | 2591 | 312.74 | 14.51 | 159 | 0 | 0 | 0 | 0 | 10.36 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 247.98 | 2547 | 302.82 | 14.78 | 164 | 0 | 0 | 0 | 0 | 9.94 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 244.84 | 2531 | 325.70 | 40.96 | 445 | 0 | 0 | 0 | 0 | 10.11 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 240.54 | 2515 | 316.83 | 37.99 | 408 | 0 | 0 | 0 | 0 | 11.71 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 198.73 | 2318 | 244.25 | 3.00 | 34 | 0 | 0 | 0 | 0 | 7.48 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 193.99 | 2299 | 241.00 | 4.28 | 48 | 0 | 0 | 0 | 0 | 7.27 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 202.81 | 2344 | 252.26 | 7.14 | 80 | 0 | 0 | 0 | 0 | 7.69 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 226.53 | 2460 | 282.46 | 14.91 | 167 | 0 | 0 | 0 | 0 | 8.99 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 222.13 | 2436 | 272.77 | 9.31 | 105 | 0 | 0 | 0 | 0 | 8.67 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 195.04 | 2293 | 244.98 | 7.26 | 85 | 0 | 0 | 0 | 0 | 7.32 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 217.35 | 2409 | 271.55 | 12.89 | 147 | 0 | 0 | 0 | 0 | 8.68 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 164.27 | 2105 | 220.13 | 11.92 | 135 | 0 | 0 | 0 | 0 | 6.06 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 159.58 | 2071 | 215.12 | 11.48 | 125 | 0 | 0 | 0 | 0 | 5.94 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 178.65 | 2198 | 245.67 | 23.89 | 263 | 0 | 0 | 0 | 0 | 6.87 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 194.66 | 2296 | 247.51 | 10.25 | 118 | 0 | 0 | 0 | 0 | 7.40 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 229.20 | 2470 | 277.58 | 9.09 | 100 | 0 | 0 | 0 | 0 | 10.71 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 188.33 | 2257 | 237.75 | 6.46 | 72 | 0 | 0 | 0 | 0 | 7.04 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 174.62 | 2178 | 225.18 | 7.00 | 77 | 0 | 0 | 0 | 0 | 6.44 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 163.41 | 2100 | 224.40 | 17.09 | 187 | 0 | 0 | 0 | 0 | 6.11 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 141.55 | 1935 | 202.96 | 17.98 | 189 | 0 | 0 | 0 | 0 | 6.57 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 166.30 | 2133 | 211.05 | 0.83 | 9 | 0 | 0 | 0 | 0 | 6.08 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 170.98 | 2162 | 216.34 | 1.67 | 17 | 0 | 0 | 0 | 0 | 6.31 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 174.71 | 2187 | 223.83 | 5.55 | 58 | 0 | 0 | 0 | 0 | 6.43 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 162.56 | 2100 | 213.99 | 7.47 | 79 | 0 | 0 | 0 | 0 | 6.04 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 146.93 | 1980 | 196.91 | 5.30 | 57 | 0 | 0 | 0 | 0 | 5.33 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 124.24 | 1781 | 174.24 | 4.34 | 46 | 0 | 0 | 0 | 0 | 4.35 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 148.83 | 1993 | 197.55 | 4.07 | 43 | 0 | 0 | 0 | 0 | 5.34 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 114.12 | 1681 | 161.70 | 1.61 | 17 | 0 | 0 | 0 | 0 | 4.02 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 104.12 | 1573 | 150.83 | 0.40 | 4 | 0 | 0 | 0 | 0 | 3.69 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 112.21 | 1660 | 158.97 | 0.80 | 8 | 0 | 0 | 0 | 0 | 4.04 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 153.99 | 2039 | 201.38 | 3.01 | 32 | 0 | 0 | 0 | 0 | 5.61 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 169.22 | 2138 | 215.76 | 3.04 | 32 | 0 | 0 | 0 | 0 | 6.50 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 163.97 | 2111 | 208.50 | 0.50 | 5 | 0 | 0 | 0 | 0 | 5.97 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 145.00 | 1965 | 190.12 | 0.30 | 3 | 0 | 0 | 0 | 0 | 5.18 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 128.50 | 1818 | 174.31 | 0.39 | 4 | 0 | 0 | 0 | 0 | 4.57 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 99.74 | 1522 | 147.10 | 0.89 | 9 | 0 | 0 | 0 | 0 | 3.53 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 187.07 | 2268 | 230.14 | 0 | 0 | 0 | 0 | 0 | 0 | 6.92 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 200.76 | 2341 | 243.19 | 0 | 0 | 0 | 0 | 0 | 0 | 7.57 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 158.35 | 2075 | 202.99 | 0.40 | 4 | 0 | 0 | 0 | 0 | 5.76 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 139.93 | 1924 | 185.95 | 0.98 | 10 | 0 | 0 | 0 | 0 | 4.97 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 101.66 | 1546 | 148.16 | 0 | 0 | 0 | 0 | 0 | 0 | 3.50 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 90.72 | 1417 | 137.60 | 0 | 0 | 0 | 0 | 0 | 0 | 3.13 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 119.85 | 1738 | 165.68 | 0 | 0 | 0 | 0 | 0 | 0 | 4.17 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 131.03 | 1846 | 176.44 | 0 | 0 | 0 | 0 | 0 | 0 | 4.59 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 126.63 | 1806 | 172.19 | 0 | 0 | 0 | 0 | 0 | 0 | 4.44 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 122.17 | 1761 | 167.83 | 0 | 0 | 0 | 0 | 0 | 0 | 4.34 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 136.32 | 1892 | 181.48 | 0 | 0 | 0 | 0 | 0 | 0 | 4.84 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 123.70 | 1774 | 169.34 | 0 | 0 | 0 | 0 | 0 | 0 | 4.36 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 155.15 | 2047 | 199.62 | 0 | 0 | 0 | 0 | 0 | 0 | 5.53 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 158.65 | 2078 | 203.01 | 0 | 0 | 0 | 0 | 0 | 0 | 5.64 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 140.32 | 1931 | 185.39 | 0 | 0 | 0 | 0 | 0 | 0 | 4.93 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 189.65 | 2273 | 232.64 | 0 | 0 | 0 | 0 | 0 | 0 | 7.02 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 177.06 | 2197 | 220.58 | 0 | 0 | 0 | 0 | 0 | 0 | 6.48 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 170.05 | 2153 | 213.86 | 0 | 0 | 0 | 0 | 0 | 0 | 6.20 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 153.90 | 2041 | 198.40 | 0 | 0 | 0 | 0 | 0 | 0 | 5.50 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 122.12 | 1762 | 167.89 | 0 | 0 | 0 | 0 | 0 | 0 | 4.23 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 65.99 | 1087 | 113.73 | 0 | 0 | 0 | 0 | 0 | 0 | 2.27 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 93.66 | 1452 | 140.46 | 0 | 0 | 0 | 0 | 0 | 0 | 3.19 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 140.39 | 1929 | 185.49 | 0 | 0 | 0 | 0 | 0 | 0 | 4.90 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 161.90 | 2099 | 206.12 | 0 | 0 | 0 | 0 | 0 | 0 | 5.78 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 107.42 | 1606 | 153.69 | 0 | 0 | 0 | 0 | 0 | 0 | 3.73 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 99.47 | 1517 | 146.03 | 0 | 0 | 0 | 0 | 0 | 0 | 3.44 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 90.07 | 1405 | 136.99 | 0 | 0 | 0 | 0 | 0 | 0 | 3.08 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 90.88 | 1418 | 137.78 | 0 | 0 | 0 | 0 | 0 | 0 | 3.10 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 144.59 | 1962 | 189.53 | 0 | 0 | 0 | 0 | 0 | 0 | 5.06 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 172.51 | 2166 | 216.34 | 0 | 0 | 0 | 0 | 0 | 0 | 6.17 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 154.85 | 2044 | 199.45 | 0 | 0 | 0 | 0 | 0 | 0 | 5.40 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 62.05 | 1033 | 109.93 | 0 | 0 | 0 | 0 | 0 | 0 | 2.11 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 53.81 | 910 | 101.96 | 0 | 0 | 0 | 0 | 0 | 0 | 1.85 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 44.42 | 764 | 92.86 | 0 | 0 | 0 | 0 | 0 | 0 | 1.56 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 85.90 | 1361 | 133.01 | 0 | 0 | 0 | 0 | 0 | 0 | 2.89 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 48.58 | 829 | 96.85 | 0 | 0 | 0 | 0 | 0 | 0 | 1.73 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 44.39 | 762 | 92.82 | 0 | 0 | 0 | 0 | 0 | 0 | 1.57 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 82.49 | 1316 | 129.73 | 0 | 0 | 0 | 0 | 0 | 0 | 2.76 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 29.59 | 514 | 78.33 | 0 | 0 | 0 | 0 | 0 | 0 | 1.25 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 53.57 | 905 | 101.72 | 0 | 0 | 0 | 0 | 0 | 0 | 1.86 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 37.46 | 648 | 86.09 | 0 | 0 | 0 | 0 | 0 | 0 | 1.37 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 15.43 | 272 | 64.69 | 0 | 0 | 0 | 0 | 0 | 0 | 0.74 |

- 上の表にない 118 区画（凝結・恵み・消費のどれも起きなかった場所）：蒸発の量の計 6001.74、終了時の在庫 最小 0／中央 0／最大 3.690（初期値はどの場所も50）

| 行（y の帯） | 終了時の在庫の合計（16区画） | 凝結 量の計 | 山の民が恵んだ 量の計 |
| --- | --- | --- | --- |
| 0（y 0.000〜0.042） | 119.26 | 3345.86 | 2.27 |
| 1（y 0.042〜0.083） | 122.90 | 3406.72 | 13.62 |
| 2（y 0.083〜0.125） | 123.01 | 3400.43 | 20.28 |
| 3（y 0.125〜0.167） | 191.86 | 4453.82 | 340.49 |
| 4（y 0.167〜0.208） | 222.65 | 5054.61 | 271.77 |
| 5（y 0.208〜0.250） | 234.58 | 5222.11 | 313.35 |
| 6（y 0.250〜0.292） | 203.59 | 4662.72 | 338.09 |
| 7（y 0.292〜0.333） | 169.49 | 4081.36 | 263.98 |
| 8（y 0.333〜0.375） | 175.47 | 4236.30 | 200.41 |
| 9（y 0.375〜0.417） | 198.15 | 4636.93 | 192.41 |
| 10（y 0.417〜0.458） | 239.65 | 4857.69 | 987.78 |
| 11（y 0.458〜0.500） | 189.16 | 4319.78 | 458.85 |
| 12（y 0.500〜0.542） | 119.22 | 3050.84 | 173.94 |
| 13（y 0.542〜0.583） | 82.99 | 2285.41 | 40.17 |
| 14（y 0.583〜0.625） | 78.38 | 2092.33 | 1.38 |
| 15（y 0.625〜0.667） | 75.54 | 2134.52 | 0 |
| 16（y 0.667〜0.708） | 19.70 | 557.69 | 0 |
| 17（y 0.708〜0.750） | 0 | 0 | 0 |
| 18（y 0.750〜0.792） | 0 | 0 | 0 |
| 19（y 0.792〜0.833） | 0 | 0 | 0 |
| 20（y 0.833〜0.875） | 0 | 0 | 0 |
| 21（y 0.875〜0.917） | 0 | 0 | 0 |
| 22（y 0.917〜0.958） | 0 | 0 | 0 |
| 23（y 0.958〜1.000） | 0 | 0 | 0 |

### シード4242：経路ごとの合計

| 経路 | 量（計） | 件数（計） | 起きた場所の数 |
| --- | --- | --- | --- |
| 凝結 | 63875.73 | 651341 | 267 |
| 蒸発 | 83813.85 | n/a（毎Tick全区画） | 383 |
| 山の民が恵んだ | 3769.28 | 44563 | 207 |
| 神殿で消費された:神殿（HumanBehavior） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿（HumanBehavior） | n/a | 0 | 0 |
| 神殿で消費された:神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 0 | 0 |
| 着いた場所の在庫がなかった:神殿の代替（LearningCountermeasures） | n/a | 0 | 0 |
| 世界の在庫を読んだ・減らした | 0（経路なし。構造確認 K0） | 0（経路なし。構造確認 K0） | n/a |

### シード4242：着いていない場所の在庫が動いた件数（経路ごと）

| 経路 | 比べた回数 | 着いていない場所の在庫が動いた（場所の数の計） |
| --- | --- | --- |
| 山の民の恵み | 44563 | 0 |
| 神殿（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿へ向かう途中（HumanBehavior） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替（LearningCountermeasures） | 実走0件（未検証） | 実走0件（未検証） |
| 神殿の代替に着いていない（LearningCountermeasures） | 1 | 0 |

### シード4242：場所ごと（凝結・恵み・消費・在庫切れのどれかが起きた場所。267区画）

| 場所 | 凝結 量 | 凝結 件 | 蒸発 量 | 山の民が恵んだ 量 | 山の民が恵んだ 件 | 消費:神殿（HumanBehavior） | 消費:神殿の代替（LearningCountermeasures） | 在庫がなかった:神殿（HumanBehavior） | 在庫がなかった:神殿の代替（LearningCountermeasures） | 終了時の在庫 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0（x 0.000〜0.063、y 0.000〜0.042） | 268.32 | 2638 | 384.18 | 81.74 | 950 | 0 | 0 | 0 | 0 | 15.88 |
| 1（x 0.063〜0.125、y 0.000〜0.042） | 289.90 | 2710 | 328.24 | 0 | 0 | 0 | 0 | 0 | 0 | 11.65 |
| 2（x 0.125〜0.188、y 0.000〜0.042） | 287.26 | 2702 | 325.74 | 0 | 0 | 0 | 0 | 0 | 0 | 11.52 |
| 3（x 0.188〜0.250、y 0.000〜0.042） | 205.97 | 2375 | 248.37 | 0 | 0 | 0 | 0 | 0 | 0 | 7.60 |
| 4（x 0.250〜0.313、y 0.000〜0.042） | 162.04 | 2113 | 206.32 | 0 | 0 | 0 | 0 | 0 | 0 | 5.72 |
| 5（x 0.313〜0.375、y 0.000〜0.042） | 262.23 | 2612 | 302.15 | 0 | 0 | 0 | 0 | 0 | 0 | 10.08 |
| 6（x 0.375〜0.438、y 0.000〜0.042） | 245.45 | 2542 | 286.17 | 0 | 0 | 0 | 0 | 0 | 0 | 9.28 |
| 7（x 0.438〜0.500、y 0.000〜0.042） | 261.74 | 2603 | 302.62 | 0.91 | 12 | 0 | 0 | 0 | 0 | 10.04 |
| 8（x 0.500〜0.563、y 0.000〜0.042） | 272.55 | 2651 | 312.74 | 0.77 | 10 | 0 | 0 | 0 | 0 | 10.58 |
| 9（x 0.563〜0.625、y 0.000〜0.042） | 276.54 | 2660 | 316.04 | 0.33 | 5 | 0 | 0 | 0 | 0 | 10.82 |
| 10（x 0.625〜0.688、y 0.000〜0.042） | 196.62 | 2314 | 239.60 | 0 | 0 | 0 | 0 | 0 | 0 | 7.02 |
| 11（x 0.688〜0.750、y 0.000〜0.042） | 182.81 | 2232 | 226.40 | 0 | 0 | 0 | 0 | 0 | 0 | 6.42 |
| 12（x 0.750〜0.813、y 0.000〜0.042） | 251.80 | 2579 | 292.20 | 0 | 0 | 0 | 0 | 0 | 0 | 9.60 |
| 13（x 0.813〜0.875、y 0.000〜0.042） | 191.64 | 2296 | 234.70 | 0 | 0 | 0 | 0 | 0 | 0 | 6.94 |
| 14（x 0.875〜0.938、y 0.000〜0.042） | 190.12 | 2279 | 233.29 | 0.06 | 1 | 0 | 0 | 0 | 0 | 6.90 |
| 15（x 0.938〜1.000、y 0.000〜0.042） | 229.24 | 2468 | 270.60 | 0 | 0 | 0 | 0 | 0 | 0 | 8.64 |
| 16（x 0.000〜0.063、y 0.042〜0.083） | 270.59 | 2639 | 310.01 | 0.15 | 2 | 0 | 0 | 0 | 0 | 10.73 |
| 17（x 0.063〜0.125、y 0.042〜0.083） | 299.62 | 2744 | 337.61 | 0.31 | 4 | 0 | 0 | 0 | 0 | 12.32 |
| 18（x 0.125〜0.188、y 0.042〜0.083） | 311.89 | 2788 | 349.50 | 0.63 | 7 | 0 | 0 | 0 | 0 | 13.01 |
| 19（x 0.188〜0.250、y 0.042〜0.083） | 262.31 | 2621 | 302.12 | 0.09 | 1 | 0 | 0 | 0 | 0 | 10.28 |
| 20（x 0.250〜0.313、y 0.042〜0.083） | 184.85 | 2260 | 228.17 | 0 | 0 | 0 | 0 | 0 | 0 | 6.68 |
| 21（x 0.313〜0.375、y 0.042〜0.083） | 219.80 | 2429 | 261.61 | 0 | 0 | 0 | 0 | 0 | 0 | 8.19 |
| 22（x 0.375〜0.438、y 0.042〜0.083） | 204.42 | 2350 | 247.08 | 0.14 | 2 | 0 | 0 | 0 | 0 | 7.48 |
| 23（x 0.438〜0.500、y 0.042〜0.083） | 207.11 | 2369 | 253.25 | 3.75 | 43 | 0 | 0 | 0 | 0 | 7.60 |
| 24（x 0.500〜0.563、y 0.042〜0.083） | 247.67 | 2554 | 290.11 | 1.86 | 23 | 0 | 0 | 0 | 0 | 9.41 |
| 25（x 0.563〜0.625、y 0.042〜0.083） | 221.86 | 2440 | 278.11 | 14.55 | 169 | 0 | 0 | 0 | 0 | 8.30 |
| 26（x 0.625〜0.688、y 0.042〜0.083） | 194.80 | 2304 | 238.96 | 1.11 | 14 | 0 | 0 | 0 | 0 | 6.95 |
| 27（x 0.688〜0.750、y 0.042〜0.083） | 209.14 | 2390 | 251.89 | 0.36 | 5 | 0 | 0 | 0 | 0 | 7.60 |
| 28（x 0.750〜0.813、y 0.042〜0.083） | 281.89 | 2689 | 320.68 | 0 | 0 | 0 | 0 | 0 | 0 | 11.21 |
| 29（x 0.813〜0.875、y 0.042〜0.083） | 236.13 | 2515 | 277.15 | 0 | 0 | 0 | 0 | 0 | 0 | 8.98 |
| 30（x 0.875〜0.938、y 0.042〜0.083） | 184.52 | 2252 | 228.66 | 0.91 | 12 | 0 | 0 | 0 | 0 | 6.77 |
| 31（x 0.938〜1.000、y 0.042〜0.083） | 200.29 | 2331 | 242.87 | 0 | 0 | 0 | 0 | 0 | 0 | 7.42 |
| 32（x 0.000〜0.063、y 0.083〜0.125） | 235.23 | 2503 | 279.48 | 3.53 | 38 | 0 | 0 | 0 | 0 | 9.28 |
| 33（x 0.063〜0.125、y 0.083〜0.125） | 243.27 | 2538 | 287.12 | 3.35 | 39 | 0 | 0 | 0 | 0 | 9.51 |
| 34（x 0.125〜0.188、y 0.083〜0.125） | 255.64 | 2595 | 297.08 | 1.50 | 18 | 0 | 0 | 0 | 0 | 10.06 |
| 35（x 0.188〜0.250、y 0.083〜0.125） | 282.69 | 2693 | 324.63 | 3.99 | 47 | 0 | 0 | 0 | 0 | 12.04 |
| 36（x 0.250〜0.313、y 0.083〜0.125） | 228.16 | 2489 | 270.90 | 1.70 | 22 | 0 | 0 | 0 | 0 | 8.96 |
| 37（x 0.313〜0.375、y 0.083〜0.125） | 235.15 | 2510 | 276.31 | 0.12 | 2 | 0 | 0 | 0 | 0 | 8.97 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 206.82 | 2374 | 250.24 | 1.04 | 13 | 0 | 0 | 0 | 0 | 7.62 |
| 39（x 0.438〜0.500、y 0.083〜0.125） | 250.23 | 2580 | 292.66 | 2.20 | 29 | 0 | 0 | 0 | 0 | 9.77 |
| 40（x 0.500〜0.563、y 0.083〜0.125） | 253.81 | 2594 | 306.31 | 12.83 | 152 | 0 | 0 | 0 | 0 | 10.34 |
| 41（x 0.563〜0.625、y 0.083〜0.125） | 228.74 | 2485 | 445.49 | 179.07 | 2015 | 0 | 0 | 0 | 0 | 12.32 |
| 42（x 0.625〜0.688、y 0.083〜0.125） | 201.96 | 2355 | 254.93 | 10.29 | 123 | 0 | 0 | 0 | 0 | 7.33 |
| 43（x 0.688〜0.750、y 0.083〜0.125） | 240.13 | 2534 | 285.76 | 4.77 | 57 | 0 | 0 | 0 | 0 | 9.14 |
| 44（x 0.750〜0.813、y 0.083〜0.125） | 296.79 | 2730 | 335.01 | 0.36 | 5 | 0 | 0 | 0 | 0 | 12.15 |
| 45（x 0.813〜0.875、y 0.083〜0.125） | 265.54 | 2620 | 305.04 | 0 | 0 | 0 | 0 | 0 | 0 | 10.50 |
| 46（x 0.875〜0.938、y 0.083〜0.125） | 227.76 | 2468 | 269.12 | 0.07 | 1 | 0 | 0 | 0 | 0 | 8.70 |
| 47（x 0.938〜1.000、y 0.083〜0.125） | 204.98 | 2358 | 247.30 | 0 | 0 | 0 | 0 | 0 | 0 | 7.68 |
| 48（x 0.000〜0.063、y 0.125〜0.167） | 278.26 | 2666 | 324.73 | 8.10 | 98 | 0 | 0 | 0 | 0 | 11.63 |
| 49（x 0.063〜0.125、y 0.125〜0.167） | 286.47 | 2700 | 327.86 | 3.36 | 39 | 0 | 0 | 0 | 0 | 11.96 |
| 50（x 0.125〜0.188、y 0.125〜0.167） | 322.79 | 2837 | 392.71 | 35.10 | 411 | 0 | 0 | 0 | 0 | 15.18 |
| 51（x 0.188〜0.250、y 0.125〜0.167） | 342.61 | 2916 | 382.80 | 5.51 | 73 | 0 | 0 | 0 | 0 | 15.33 |
| 52（x 0.250〜0.313、y 0.125〜0.167） | 324.77 | 2849 | 366.80 | 6.17 | 93 | 0 | 0 | 0 | 0 | 14.14 |
| 53（x 0.313〜0.375、y 0.125〜0.167） | 308.79 | 2783 | 360.18 | 14.45 | 225 | 0 | 0 | 0 | 0 | 13.06 |
| 54（x 0.375〜0.438、y 0.125〜0.167） | 280.70 | 2685 | 334.33 | 15.32 | 235 | 0 | 0 | 0 | 0 | 11.70 |
| 55（x 0.438〜0.500、y 0.125〜0.167） | 320.49 | 2828 | 372.84 | 16.33 | 232 | 0 | 0 | 0 | 0 | 13.99 |
| 56（x 0.500〜0.563、y 0.125〜0.167） | 342.28 | 2924 | 381.85 | 4.33 | 60 | 0 | 0 | 0 | 0 | 14.77 |
| 57（x 0.563〜0.625、y 0.125〜0.167） | 309.57 | 2790 | 383.84 | 38.93 | 474 | 0 | 0 | 0 | 0 | 14.66 |
| 58（x 0.625〜0.688、y 0.125〜0.167） | 308.54 | 2784 | 350.36 | 4.78 | 64 | 0 | 0 | 0 | 0 | 12.96 |
| 59（x 0.688〜0.750、y 0.125〜0.167） | 302.46 | 2759 | 408.61 | 75.72 | 878 | 0 | 0 | 0 | 0 | 19.57 |
| 60（x 0.750〜0.813、y 0.125〜0.167） | 275.37 | 2652 | 319.23 | 5.33 | 68 | 0 | 0 | 0 | 0 | 11.47 |
| 61（x 0.813〜0.875、y 0.125〜0.167） | 245.85 | 2538 | 288.50 | 2.40 | 35 | 0 | 0 | 0 | 0 | 9.74 |
| 62（x 0.875〜0.938、y 0.125〜0.167） | 231.29 | 2479 | 275.50 | 3.28 | 47 | 0 | 0 | 0 | 0 | 9.07 |
| 63（x 0.938〜1.000、y 0.125〜0.167） | 243.78 | 2536 | 285.20 | 1.00 | 14 | 0 | 0 | 0 | 0 | 9.59 |
| 64（x 0.000〜0.063、y 0.167〜0.208） | 273.00 | 2660 | 313.58 | 1.95 | 27 | 0 | 0 | 0 | 0 | 11.36 |
| 65（x 0.063〜0.125、y 0.167〜0.208） | 312.79 | 2806 | 349.90 | 0.77 | 11 | 0 | 0 | 0 | 0 | 13.66 |
| 66（x 0.125〜0.188、y 0.167〜0.208） | 336.14 | 2898 | 372.91 | 1.68 | 23 | 0 | 0 | 0 | 0 | 14.92 |
| 67（x 0.188〜0.250、y 0.167〜0.208） | 353.18 | 2975 | 389.86 | 2.75 | 43 | 0 | 0 | 0 | 0 | 16.07 |
| 68（x 0.250〜0.313、y 0.167〜0.208） | 348.76 | 2960 | 389.69 | 6.82 | 108 | 0 | 0 | 0 | 0 | 15.88 |
| 69（x 0.313〜0.375、y 0.167〜0.208） | 329.64 | 2871 | 382.28 | 17.35 | 271 | 0 | 0 | 0 | 0 | 14.71 |
| 70（x 0.375〜0.438、y 0.167〜0.208） | 315.52 | 2814 | 376.79 | 25.84 | 371 | 0 | 0 | 0 | 0 | 14.57 |
| 71（x 0.438〜0.500、y 0.167〜0.208） | 334.79 | 2896 | 389.71 | 20.50 | 276 | 0 | 0 | 0 | 0 | 15.57 |
| 72（x 0.500〜0.563、y 0.167〜0.208） | 346.27 | 2947 | 383.92 | 3.04 | 48 | 0 | 0 | 0 | 0 | 15.39 |
| 73（x 0.563〜0.625、y 0.167〜0.208） | 337.81 | 2915 | 375.24 | 2.56 | 39 | 0 | 0 | 0 | 0 | 15.13 |
| 74（x 0.625〜0.688、y 0.167〜0.208） | 331.29 | 2879 | 372.63 | 5.95 | 75 | 0 | 0 | 0 | 0 | 14.61 |
| 75（x 0.688〜0.750、y 0.167〜0.208） | 339.51 | 2926 | 388.38 | 14.99 | 176 | 0 | 0 | 0 | 0 | 16.12 |
| 76（x 0.750〜0.813、y 0.167〜0.208） | 293.06 | 2734 | 335.10 | 4.46 | 61 | 0 | 0 | 0 | 0 | 12.42 |
| 77（x 0.813〜0.875、y 0.167〜0.208） | 250.22 | 2569 | 293.55 | 3.45 | 45 | 0 | 0 | 0 | 0 | 10.12 |
| 78（x 0.875〜0.938、y 0.167〜0.208） | 243.96 | 2545 | 287.20 | 3.16 | 42 | 0 | 0 | 0 | 0 | 9.92 |
| 79（x 0.938〜1.000、y 0.167〜0.208） | 254.68 | 2593 | 296.26 | 1.92 | 25 | 0 | 0 | 0 | 0 | 10.34 |
| 80（x 0.000〜0.063、y 0.208〜0.250） | 296.27 | 2746 | 336.18 | 2.60 | 34 | 0 | 0 | 0 | 0 | 12.69 |
| 81（x 0.063〜0.125、y 0.208〜0.250） | 290.89 | 2739 | 330.86 | 2.80 | 34 | 0 | 0 | 0 | 0 | 12.83 |
| 82（x 0.125〜0.188、y 0.208〜0.250） | 312.09 | 2807 | 350.17 | 1.73 | 28 | 0 | 0 | 0 | 0 | 13.64 |
| 83（x 0.188〜0.250、y 0.208〜0.250） | 315.80 | 2830 | 356.03 | 4.08 | 71 | 0 | 0 | 0 | 0 | 13.85 |
| 84（x 0.250〜0.313、y 0.208〜0.250） | 348.94 | 2968 | 394.48 | 11.82 | 231 | 0 | 0 | 0 | 0 | 16.28 |
| 85（x 0.313〜0.375、y 0.208〜0.250） | 331.81 | 2894 | 395.83 | 29.91 | 481 | 0 | 0 | 0 | 0 | 15.89 |
| 86（x 0.375〜0.438、y 0.208〜0.250） | 291.35 | 2748 | 364.25 | 36.38 | 535 | 0 | 0 | 0 | 0 | 13.48 |
| 87（x 0.438〜0.500、y 0.208〜0.250） | 305.85 | 2787 | 362.36 | 20.22 | 306 | 0 | 0 | 0 | 0 | 13.71 |
| 88（x 0.500〜0.563、y 0.208〜0.250） | 299.12 | 2774 | 347.55 | 11.29 | 182 | 0 | 0 | 0 | 0 | 12.86 |
| 89（x 0.563〜0.625、y 0.208〜0.250） | 279.29 | 2693 | 335.76 | 19.41 | 276 | 0 | 0 | 0 | 0 | 12.94 |
| 90（x 0.625〜0.688、y 0.208〜0.250） | 314.11 | 2818 | 367.17 | 17.07 | 267 | 0 | 0 | 0 | 0 | 14.01 |
| 91（x 0.688〜0.750、y 0.208〜0.250） | 345.28 | 2957 | 386.12 | 6.97 | 123 | 0 | 0 | 0 | 0 | 16.13 |
| 92（x 0.750〜0.813、y 0.208〜0.250） | 308.04 | 2795 | 352.24 | 7.89 | 120 | 0 | 0 | 0 | 0 | 13.70 |
| 93（x 0.813〜0.875、y 0.208〜0.250） | 283.61 | 2708 | 330.63 | 8.95 | 108 | 0 | 0 | 0 | 0 | 11.93 |
| 94（x 0.875〜0.938、y 0.208〜0.250） | 259.03 | 2627 | 302.68 | 4.34 | 52 | 0 | 0 | 0 | 0 | 10.69 |
| 95（x 0.938〜1.000、y 0.208〜0.250） | 287.99 | 2725 | 327.92 | 2.13 | 25 | 0 | 0 | 0 | 0 | 12.19 |
| 96（x 0.000〜0.063、y 0.250〜0.292） | 292.06 | 2732 | 335.95 | 6.78 | 78 | 0 | 0 | 0 | 0 | 12.88 |
| 97（x 0.063〜0.125、y 0.250〜0.292） | 320.80 | 2842 | 361.01 | 4.64 | 52 | 0 | 0 | 0 | 0 | 14.43 |
| 98（x 0.125〜0.188、y 0.250〜0.292） | 311.29 | 2798 | 354.60 | 6.73 | 80 | 0 | 0 | 0 | 0 | 13.41 |
| 99（x 0.188〜0.250、y 0.250〜0.292） | 305.53 | 2779 | 354.81 | 12.50 | 148 | 0 | 0 | 0 | 0 | 13.22 |
| 100（x 0.250〜0.313、y 0.250〜0.292） | 330.70 | 2874 | 388.91 | 23.30 | 299 | 0 | 0 | 0 | 0 | 15.09 |
| 101（x 0.313〜0.375、y 0.250〜0.292） | 302.78 | 2771 | 405.30 | 67.63 | 841 | 0 | 0 | 0 | 0 | 15.11 |
| 102（x 0.375〜0.438、y 0.250〜0.292） | 314.40 | 2813 | 412.96 | 63.74 | 795 | 0 | 0 | 0 | 0 | 15.18 |
| 103（x 0.438〜0.500、y 0.250〜0.292） | 318.59 | 2824 | 381.16 | 26.77 | 345 | 0 | 0 | 0 | 0 | 14.19 |
| 104（x 0.500〜0.563、y 0.250〜0.292） | 308.59 | 2792 | 372.08 | 27.15 | 339 | 0 | 0 | 0 | 0 | 13.66 |
| 105（x 0.563〜0.625、y 0.250〜0.292） | 253.51 | 2602 | 319.06 | 27.61 | 333 | 0 | 0 | 0 | 0 | 12.07 |
| 106（x 0.625〜0.688、y 0.250〜0.292） | 286.18 | 2710 | 347.38 | 24.21 | 290 | 0 | 0 | 0 | 0 | 13.01 |
| 107（x 0.688〜0.750、y 0.250〜0.292） | 331.69 | 2882 | 378.20 | 11.62 | 156 | 0 | 0 | 0 | 0 | 15.11 |
| 108（x 0.750〜0.813、y 0.250〜0.292） | 306.65 | 2782 | 355.15 | 11.93 | 150 | 0 | 0 | 0 | 0 | 13.43 |
| 109（x 0.813〜0.875、y 0.250〜0.292） | 294.13 | 2744 | 343.79 | 12.19 | 144 | 0 | 0 | 0 | 0 | 12.53 |
| 110（x 0.875〜0.938、y 0.250〜0.292） | 313.84 | 2815 | 356.40 | 6.63 | 76 | 0 | 0 | 0 | 0 | 14.07 |
| 111（x 0.938〜1.000、y 0.250〜0.292） | 323.11 | 2846 | 363.08 | 4.03 | 46 | 0 | 0 | 0 | 0 | 14.06 |
| 112（x 0.000〜0.063、y 0.292〜0.333） | 270.57 | 2659 | 312.85 | 3.55 | 39 | 0 | 0 | 0 | 0 | 11.26 |
| 113（x 0.063〜0.125、y 0.292〜0.333） | 329.00 | 2859 | 366.98 | 2.49 | 29 | 0 | 0 | 0 | 0 | 14.51 |
| 114（x 0.125〜0.188、y 0.292〜0.333） | 321.97 | 2829 | 361.00 | 2.89 | 37 | 0 | 0 | 0 | 0 | 13.87 |
| 115（x 0.188〜0.250、y 0.292〜0.333） | 291.57 | 2724 | 334.82 | 5.50 | 65 | 0 | 0 | 0 | 0 | 12.25 |
| 116（x 0.250〜0.313、y 0.292〜0.333） | 286.02 | 2709 | 338.57 | 15.07 | 191 | 0 | 0 | 0 | 0 | 12.51 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 254.47 | 2595 | 339.31 | 46.59 | 538 | 0 | 0 | 0 | 0 | 11.75 |
| 118（x 0.375〜0.438、y 0.292〜0.333） | 299.97 | 2751 | 386.60 | 50.50 | 615 | 0 | 0 | 0 | 0 | 13.87 |
| 119（x 0.438〜0.500、y 0.292〜0.333） | 331.17 | 2870 | 383.42 | 16.70 | 239 | 0 | 0 | 0 | 0 | 14.44 |
| 120（x 0.500〜0.563、y 0.292〜0.333） | 286.76 | 2711 | 340.60 | 15.72 | 199 | 0 | 0 | 0 | 0 | 11.88 |
| 121（x 0.563〜0.625、y 0.292〜0.333） | 234.40 | 2513 | 290.98 | 16.56 | 199 | 0 | 0 | 0 | 0 | 9.99 |
| 122（x 0.625〜0.688、y 0.292〜0.333） | 235.55 | 2514 | 289.57 | 13.60 | 153 | 0 | 0 | 0 | 0 | 9.58 |
| 123（x 0.688〜0.750、y 0.292〜0.333） | 296.31 | 2741 | 340.66 | 7.17 | 93 | 0 | 0 | 0 | 0 | 12.81 |
| 124（x 0.750〜0.813、y 0.292〜0.333） | 293.90 | 2735 | 338.07 | 6.64 | 85 | 0 | 0 | 0 | 0 | 12.47 |
| 125（x 0.813〜0.875、y 0.292〜0.333） | 307.70 | 2772 | 352.79 | 8.26 | 98 | 0 | 0 | 0 | 0 | 13.17 |
| 126（x 0.875〜0.938、y 0.292〜0.333） | 287.42 | 2710 | 329.99 | 4.82 | 54 | 0 | 0 | 0 | 0 | 12.25 |
| 127（x 0.938〜1.000、y 0.292〜0.333） | 300.02 | 2747 | 339.50 | 2.12 | 23 | 0 | 0 | 0 | 0 | 12.63 |
| 128（x 0.000〜0.063、y 0.333〜0.375） | 271.54 | 2663 | 317.44 | 7.11 | 78 | 0 | 0 | 0 | 0 | 11.20 |
| 129（x 0.063〜0.125、y 0.333〜0.375） | 327.75 | 2849 | 365.52 | 2.19 | 28 | 0 | 0 | 0 | 0 | 14.42 |
| 130（x 0.125〜0.188、y 0.333〜0.375） | 294.30 | 2726 | 334.38 | 2.54 | 32 | 0 | 0 | 0 | 0 | 12.46 |
| 131（x 0.188〜0.250、y 0.333〜0.375） | 286.71 | 2703 | 330.07 | 5.25 | 60 | 0 | 0 | 0 | 0 | 11.89 |
| 132（x 0.250〜0.313、y 0.333〜0.375） | 304.17 | 2762 | 354.93 | 13.94 | 174 | 0 | 0 | 0 | 0 | 13.18 |
| 133（x 0.313〜0.375、y 0.333〜0.375） | 260.07 | 2610 | 331.86 | 33.58 | 398 | 0 | 0 | 0 | 0 | 11.79 |
| 134（x 0.375〜0.438、y 0.333〜0.375） | 299.45 | 2743 | 377.37 | 41.65 | 501 | 0 | 0 | 0 | 0 | 13.74 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 282.90 | 2691 | 339.12 | 17.86 | 231 | 0 | 0 | 0 | 0 | 11.64 |
| 136（x 0.500〜0.563、y 0.333〜0.375） | 302.47 | 2753 | 356.91 | 17.13 | 211 | 0 | 0 | 0 | 0 | 12.69 |
| 137（x 0.563〜0.625、y 0.333〜0.375） | 258.95 | 2602 | 315.10 | 17.09 | 197 | 0 | 0 | 0 | 0 | 10.94 |
| 138（x 0.625〜0.688、y 0.333〜0.375） | 259.67 | 2602 | 311.49 | 12.55 | 141 | 0 | 0 | 0 | 0 | 10.73 |
| 139（x 0.688〜0.750、y 0.333〜0.375） | 307.25 | 2770 | 350.68 | 6.78 | 86 | 0 | 0 | 0 | 0 | 13.34 |
| 140（x 0.750〜0.813、y 0.333〜0.375） | 323.32 | 2832 | 366.65 | 7.20 | 89 | 0 | 0 | 0 | 0 | 13.87 |
| 141（x 0.813〜0.875、y 0.333〜0.375） | 307.52 | 2765 | 351.91 | 7.59 | 90 | 0 | 0 | 0 | 0 | 13.19 |
| 142（x 0.875〜0.938、y 0.333〜0.375） | 304.87 | 2760 | 347.62 | 5.89 | 68 | 0 | 0 | 0 | 0 | 13.14 |
| 143（x 0.938〜1.000、y 0.333〜0.375） | 302.57 | 2758 | 341.70 | 1.79 | 21 | 0 | 0 | 0 | 0 | 12.66 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 318.23 | 2813 | 358.11 | 3.57 | 41 | 0 | 0 | 0 | 0 | 13.69 |
| 145（x 0.063〜0.125、y 0.375〜0.417） | 318.01 | 2805 | 356.19 | 2.01 | 26 | 0 | 0 | 0 | 0 | 13.83 |
| 146（x 0.125〜0.188、y 0.375〜0.417） | 299.79 | 2740 | 340.56 | 3.42 | 42 | 0 | 0 | 0 | 0 | 12.65 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 294.26 | 2722 | 337.37 | 5.33 | 62 | 0 | 0 | 0 | 0 | 12.22 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 308.63 | 2771 | 361.17 | 15.84 | 191 | 0 | 0 | 0 | 0 | 13.30 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 275.85 | 2665 | 353.24 | 39.83 | 472 | 0 | 0 | 0 | 0 | 12.44 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 241.93 | 2534 | 326.16 | 44.87 | 519 | 0 | 0 | 0 | 0 | 10.64 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 251.71 | 2568 | 311.54 | 19.77 | 239 | 0 | 0 | 0 | 0 | 9.95 |
| 152（x 0.500〜0.563、y 0.375〜0.417） | 266.87 | 2624 | 338.12 | 32.09 | 389 | 0 | 0 | 0 | 0 | 10.85 |
| 153（x 0.563〜0.625、y 0.375〜0.417） | 267.13 | 2626 | 333.87 | 29.01 | 350 | 0 | 0 | 0 | 0 | 12.28 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 222.32 | 2441 | 278.23 | 14.73 | 165 | 0 | 0 | 0 | 0 | 8.81 |
| 155（x 0.688〜0.750、y 0.375〜0.417） | 258.76 | 2600 | 305.21 | 7.27 | 89 | 0 | 0 | 0 | 0 | 10.82 |
| 156（x 0.750〜0.813、y 0.375〜0.417） | 250.94 | 2569 | 297.90 | 6.90 | 84 | 0 | 0 | 0 | 0 | 9.94 |
| 157（x 0.813〜0.875、y 0.375〜0.417） | 281.97 | 2681 | 326.94 | 6.75 | 80 | 0 | 0 | 0 | 0 | 11.78 |
| 158（x 0.875〜0.938、y 0.375〜0.417） | 299.97 | 2752 | 342.99 | 5.89 | 74 | 0 | 0 | 0 | 0 | 12.86 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 331.71 | 2859 | 369.49 | 2.11 | 25 | 0 | 0 | 0 | 0 | 14.33 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 316.43 | 2795 | 364.47 | 11.90 | 136 | 0 | 0 | 0 | 0 | 13.87 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 315.93 | 2796 | 370.92 | 19.63 | 229 | 0 | 0 | 0 | 0 | 14.64 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 282.99 | 2680 | 347.91 | 29.11 | 335 | 0 | 0 | 0 | 0 | 14.19 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 259.98 | 2596 | 334.54 | 34.96 | 398 | 0 | 0 | 0 | 0 | 10.40 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 274.33 | 2651 | 401.02 | 90.65 | 1043 | 0 | 0 | 0 | 0 | 13.95 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 288.77 | 2706 | 524.05 | 207.53 | 2366 | 0 | 0 | 0 | 0 | 22.25 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 266.73 | 2633 | 477.24 | 178.72 | 2020 | 0 | 0 | 0 | 0 | 18.22 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 232.95 | 2494 | 345.64 | 71.79 | 797 | 0 | 0 | 0 | 0 | 9.10 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 209.44 | 2379 | 313.07 | 61.68 | 681 | 0 | 0 | 0 | 0 | 8.04 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 210.34 | 2384 | 298.92 | 47.82 | 530 | 0 | 0 | 0 | 0 | 9.24 |
| 170（x 0.625〜0.688、y 0.417〜0.458） | 225.26 | 2462 | 316.93 | 51.46 | 563 | 0 | 0 | 0 | 0 | 9.79 |
| 171（x 0.688〜0.750、y 0.417〜0.458） | 263.78 | 2617 | 344.50 | 43.03 | 485 | 0 | 0 | 0 | 0 | 12.30 |
| 172（x 0.750〜0.813、y 0.417〜0.458） | 279.06 | 2671 | 364.70 | 47.37 | 545 | 0 | 0 | 0 | 0 | 11.73 |
| 173（x 0.813〜0.875、y 0.417〜0.458） | 298.91 | 2744 | 396.06 | 59.99 | 679 | 0 | 0 | 0 | 0 | 12.84 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 334.61 | 2884 | 420.29 | 51.76 | 600 | 0 | 0 | 0 | 0 | 16.08 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 333.42 | 2861 | 384.99 | 15.94 | 182 | 0 | 0 | 0 | 0 | 14.37 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 299.90 | 2739 | 347.84 | 11.55 | 136 | 0 | 0 | 0 | 0 | 13.61 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 244.34 | 2531 | 294.03 | 10.49 | 115 | 0 | 0 | 0 | 0 | 10.80 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 237.57 | 2504 | 285.70 | 7.90 | 83 | 0 | 0 | 0 | 0 | 9.76 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 203.58 | 2346 | 258.92 | 12.97 | 132 | 0 | 0 | 0 | 0 | 7.63 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 217.71 | 2414 | 298.61 | 40.45 | 433 | 0 | 0 | 0 | 0 | 9.55 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 287.76 | 2699 | 438.16 | 115.57 | 1267 | 0 | 0 | 0 | 0 | 15.17 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 297.84 | 2741 | 455.66 | 126.61 | 1434 | 0 | 0 | 0 | 0 | 18.79 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 266.70 | 2625 | 359.59 | 53.68 | 613 | 0 | 0 | 0 | 0 | 10.79 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 223.66 | 2448 | 298.81 | 33.66 | 361 | 0 | 0 | 0 | 0 | 8.50 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 207.23 | 2375 | 271.55 | 23.99 | 251 | 0 | 0 | 0 | 0 | 9.66 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 236.52 | 2507 | 300.51 | 23.75 | 247 | 0 | 0 | 0 | 0 | 9.77 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 261.21 | 2605 | 320.60 | 20.81 | 230 | 0 | 0 | 0 | 0 | 11.41 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 266.57 | 2622 | 322.05 | 16.21 | 174 | 0 | 0 | 0 | 0 | 10.73 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 288.76 | 2697 | 0 | 21.33 | 231 | 0 | 0 | 0 | 0 | 13.57 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 273.78 | 2647 | 332.56 | 21.04 | 229 | 0 | 0 | 0 | 0 | 12.26 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 303.94 | 2751 | 345.95 | 4.59 | 49 | 0 | 0 | 0 | 0 | 12.59 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 198.06 | 2314 | 248.11 | 9.00 | 101 | 0 | 0 | 0 | 0 | 8.95 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 171.64 | 2160 | 219.20 | 4.16 | 44 | 0 | 0 | 0 | 0 | 6.60 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 171.27 | 2160 | 216.68 | 1.48 | 16 | 0 | 0 | 0 | 0 | 6.07 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 173.35 | 2182 | 217.94 | 0.79 | 8 | 0 | 0 | 0 | 0 | 6.20 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 172.92 | 2176 | 229.69 | 13.46 | 140 | 0 | 0 | 0 | 0 | 6.70 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 195.01 | 2299 | 269.77 | 32.17 | 344 | 0 | 0 | 0 | 0 | 7.42 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 196.16 | 2305 | 306.31 | 69.42 | 756 | 0 | 0 | 0 | 0 | 9.27 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 207.61 | 2365 | 305.90 | 56.50 | 611 | 0 | 0 | 0 | 0 | 8.21 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 184.04 | 2237 | 245.71 | 18.28 | 195 | 0 | 0 | 0 | 0 | 6.61 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 212.49 | 2396 | 270.17 | 17.96 | 192 | 0 | 0 | 0 | 0 | 10.28 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 223.61 | 2450 | 274.85 | 10.25 | 114 | 0 | 0 | 0 | 0 | 9.02 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 204.74 | 2352 | 258.81 | 12.80 | 142 | 0 | 0 | 0 | 0 | 8.73 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 205.08 | 2352 | 251.49 | 3.97 | 43 | 0 | 0 | 0 | 0 | 7.56 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 177.33 | 2191 | 223.70 | 3.35 | 36 | 0 | 0 | 0 | 0 | 6.97 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 164.36 | 2107 | 212.89 | 4.92 | 54 | 0 | 0 | 0 | 0 | 6.38 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 201.28 | 2327 | 246.63 | 2.73 | 29 | 0 | 0 | 0 | 0 | 7.38 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 158.17 | 2073 | 205.14 | 3.67 | 38 | 0 | 0 | 0 | 0 | 6.70 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 141.51 | 1943 | 186.99 | 0.29 | 3 | 0 | 0 | 0 | 0 | 4.82 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 166.11 | 2134 | 210.58 | 0.30 | 3 | 0 | 0 | 0 | 0 | 5.83 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 197.01 | 2326 | 239.84 | 0 | 0 | 0 | 0 | 0 | 0 | 7.17 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 181.30 | 2235 | 225.14 | 0.30 | 3 | 0 | 0 | 0 | 0 | 6.46 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 161.37 | 2100 | 211.50 | 5.92 | 60 | 0 | 0 | 0 | 0 | 5.79 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 145.53 | 1975 | 202.14 | 11.79 | 122 | 0 | 0 | 0 | 0 | 5.18 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 137.88 | 1908 | 203.13 | 20.03 | 209 | 0 | 0 | 0 | 0 | 4.77 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 121.42 | 1759 | 171.04 | 3.66 | 38 | 0 | 0 | 0 | 0 | 4.04 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 152.34 | 2026 | 204.29 | 8.19 | 86 | 0 | 0 | 0 | 0 | 6.24 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 190.99 | 2275 | 239.87 | 5.86 | 61 | 0 | 0 | 0 | 0 | 6.98 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 158.54 | 2075 | 207.18 | 4.65 | 48 | 0 | 0 | 0 | 0 | 6.01 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 163.28 | 2103 | 208.05 | 0.50 | 5 | 0 | 0 | 0 | 0 | 5.72 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 116.13 | 1707 | 162.41 | 0 | 0 | 0 | 0 | 0 | 0 | 3.72 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 106.71 | 1608 | 153.25 | 0 | 0 | 0 | 0 | 0 | 0 | 3.46 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 144.68 | 1964 | 190.62 | 0.79 | 8 | 0 | 0 | 0 | 0 | 4.85 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 161.87 | 2106 | 206.27 | 0 | 0 | 0 | 0 | 0 | 0 | 5.60 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 131.94 | 1860 | 177.51 | 0 | 0 | 0 | 0 | 0 | 0 | 4.43 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 175.48 | 2198 | 219.28 | 0 | 0 | 0 | 0 | 0 | 0 | 6.20 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 196.60 | 2323 | 239.44 | 0 | 0 | 0 | 0 | 0 | 0 | 7.16 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 205.76 | 2368 | 248.87 | 0.64 | 7 | 0 | 0 | 0 | 0 | 7.53 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 195.61 | 2314 | 238.53 | 0 | 0 | 0 | 0 | 0 | 0 | 7.08 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 183.92 | 2249 | 227.39 | 0 | 0 | 0 | 0 | 0 | 0 | 6.53 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 166.70 | 2137 | 210.95 | 0 | 0 | 0 | 0 | 0 | 0 | 5.75 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 92.02 | 1434 | 139.50 | 0.40 | 4 | 0 | 0 | 0 | 0 | 2.92 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 102.38 | 1560 | 149.54 | 0.40 | 4 | 0 | 0 | 0 | 0 | 3.23 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 116.90 | 1715 | 163.39 | 0.20 | 2 | 0 | 0 | 0 | 0 | 3.71 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 118.35 | 1730 | 164.61 | 0 | 0 | 0 | 0 | 0 | 0 | 3.74 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 137.85 | 1911 | 183.40 | 0 | 0 | 0 | 0 | 0 | 0 | 4.46 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 93.84 | 1458 | 140.96 | 0 | 0 | 0 | 0 | 0 | 0 | 2.88 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 79.03 | 1269 | 126.60 | 0 | 0 | 0 | 0 | 0 | 0 | 2.44 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 77.44 | 1250 | 125.03 | 0 | 0 | 0 | 0 | 0 | 0 | 2.42 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 158.10 | 2075 | 202.65 | 0 | 0 | 0 | 0 | 0 | 0 | 5.45 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 146.77 | 1986 | 191.79 | 0 | 0 | 0 | 0 | 0 | 0 | 4.98 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 163.74 | 2112 | 208.01 | 0 | 0 | 0 | 0 | 0 | 0 | 5.73 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 186.88 | 2259 | 230.16 | 0 | 0 | 0 | 0 | 0 | 0 | 6.71 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 179.40 | 2211 | 223.01 | 0 | 0 | 0 | 0 | 0 | 0 | 6.39 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 189.73 | 2274 | 232.89 | 0 | 0 | 0 | 0 | 0 | 0 | 6.84 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 180.45 | 2220 | 224.04 | 0 | 0 | 0 | 0 | 0 | 0 | 6.40 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 183.94 | 2244 | 227.46 | 0 | 0 | 0 | 0 | 0 | 0 | 6.48 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 122.08 | 1764 | 168.10 | 0 | 0 | 0 | 0 | 0 | 0 | 3.98 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 121.29 | 1759 | 167.43 | 0 | 0 | 0 | 0 | 0 | 0 | 3.86 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 127.95 | 1821 | 173.85 | 0 | 0 | 0 | 0 | 0 | 0 | 4.10 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 108.92 | 1630 | 155.52 | 0 | 0 | 0 | 0 | 0 | 0 | 3.40 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 128.51 | 1827 | 174.46 | 0 | 0 | 0 | 0 | 0 | 0 | 4.05 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 82.44 | 1311 | 129.92 | 0 | 0 | 0 | 0 | 0 | 0 | 2.53 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 81.86 | 1304 | 129.40 | 0 | 0 | 0 | 0 | 0 | 0 | 2.46 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 54.58 | 913 | 102.82 | 0 | 0 | 0 | 0 | 0 | 0 | 1.76 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 85.96 | 1364 | 133.23 | 0 | 0 | 0 | 0 | 0 | 0 | 2.72 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 54.31 | 920 | 102.59 | 0 | 0 | 0 | 0 | 0 | 0 | 1.73 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 68.33 | 1127 | 116.15 | 0 | 0 | 0 | 0 | 0 | 0 | 2.18 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 67.86 | 1119 | 115.68 | 0 | 0 | 0 | 0 | 0 | 0 | 2.18 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 65.95 | 1093 | 113.81 | 0 | 0 | 0 | 0 | 0 | 0 | 2.14 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 73.55 | 1199 | 121.15 | 0 | 0 | 0 | 0 | 0 | 0 | 2.40 |
| 262（x 0.375〜0.438、y 0.667〜0.708） | 73.78 | 1202 | 121.38 | 0 | 0 | 0 | 0 | 0 | 0 | 2.40 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 87.25 | 1378 | 134.50 | 0 | 0 | 0 | 0 | 0 | 0 | 2.75 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 56.64 | 954 | 104.82 | 0 | 0 | 0 | 0 | 0 | 0 | 1.82 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 51.20 | 870 | 99.57 | 0 | 0 | 0 | 0 | 0 | 0 | 1.63 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 42.32 | 726 | 90.91 | 0 | 0 | 0 | 0 | 0 | 0 | 1.41 |

- 上の表にない 117 区画（凝結・恵み・消費のどれも起きなかった場所）：蒸発の量の計 5850.00、終了時の在庫 最小 0／中央 0／最大 0（初期値はどの場所も50）

| 行（y の帯） | 終了時の在庫の合計（16区画） | 凝結 量の計 | 山の民が恵んだ 量の計 |
| --- | --- | --- | --- |
| 0（y 0.000〜0.042） | 148.69 | 3774.23 | 83.81 |
| 1（y 0.042〜0.083） | 142.92 | 3736.87 | 23.85 |
| 2（y 0.083〜0.125） | 154.37 | 3856.91 | 224.82 |
| 3（y 0.125〜0.167） | 208.81 | 4724.03 | 240.11 |
| 4（y 0.167〜0.208） | 220.81 | 5000.61 | 117.20 |
| 5（y 0.208〜0.250） | 216.82 | 4869.50 | 187.57 |
| 6（y 0.250〜0.292） | 221.44 | 4913.83 | 337.45 |
| 7（y 0.292〜0.333） | 199.24 | 4626.77 | 218.18 |
| 8（y 0.333〜0.375） | 200.90 | 4693.52 | 200.12 |
| 9（y 0.375〜0.417） | 190.37 | 4488.06 | 239.40 |
| 10（y 0.417〜0.458） | 211.02 | 4392.94 | 1023.32 |
| 11（y 0.458〜0.500） | 184.59 | 4117.07 | 544.59 |
| 12（y 0.500〜0.542） | 122.37 | 3058.95 | 261.26 |
| 13（y 0.542〜0.583） | 87.74 | 2442.97 | 65.95 |
| 14（y 0.583〜0.625） | 76.07 | 2235.70 | 1.64 |
| 15（y 0.625〜0.667） | 75.13 | 2216.64 | 0 |
| 16（y 0.667〜0.708） | 23.35 | 727.15 | 0 |
| 17（y 0.708〜0.750） | 0 | 0 | 0 |
| 18（y 0.750〜0.792） | 0 | 0 | 0 |
| 19（y 0.792〜0.833） | 0 | 0 | 0 |
| 20（y 0.833〜0.875） | 0 | 0 | 0 |
| 21（y 0.875〜0.917） | 0 | 0 | 0 |
| 22（y 0.917〜0.958） | 0 | 0 | 0 |
| 23（y 0.958〜1.000） | 0 | 0 | 0 |

## 伴侶成立の一方ずつの相互同意（閾値到達の瞬間の双方同時の成立の置き換え。2026-12-20）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「相互同意:」を除く）

- 対象経路：src/models/AgentInteraction.applyAgentInteractionsAndMovement の伴侶形成（人間同士／意識直後の異種）→ src/engine/MateConsent.mateIntent。本人（agent）の番に、既存の組の条件と copresent（本人が相手を知覚）を満たして本人の相手への蓄積を足した後に呼ばれる。閾値は 人間同士 HUMAN_BOND_THRESHOLD（14）／意識直後の異種 20（従来の値の写し）。
- 申し出の知り方（2026-12-21 判断23）：申し出は申し出る側の行為として表れ（MateConsent.expressOffer）、相手は既存の目撃の経路（見える距離 deedSee 150m の内で、相手が申し出る側をいま知覚している：InterpreterSense.perceivesPerson）で知覚した時だけ、相手自身の記録（bondWith の offerSeen）に覚える。成立の判定は本人の蓄積と本人の覚えた申し出だけを読む（相手の bondWith・蓄積値・partnerId は読まない）。
- 「申し出:<種類>」：本人の蓄積が閾値以上で、本人が相手の申し出を覚えていない時、本人の相手ごとの蓄積の記録（bondWith の offer）に申し出のティックを書いた回数（同じ記録への2度目以降は数えない）。partnerId は書かない。【実走】
- 「申し出の表れ（Tick×組）:<種類>」：申し出る側の番で mateIntent が offered になるたびの申し出の行為（2度目以降も表れる）。内訳「見える距離の外」「距離の内だが相手が知覚していない」「知覚されたが相手の記録に枠がない（覚えない）」「知覚されて相手が覚えた」。「知覚されて相手が覚えた（異なる組）」は申し出た側→相手の組の異なり数。【実走】
- 「同意で成立:<種類>」：本人の蓄積が閾値以上で、本人が相手の申し出の表れを覚えている（本人の記録の offerSeen）時、本人が同意して、本人の処理の中で双方の partnerId を書いた回数。【実走】
- 「知覚した申し出の表れなしに成立（測定の帳面と照合）」：成立時に、測定の帳面（申し出の表れが知覚されて相手が覚えた組）にその組がない回数。「成立時に本人の記録に覚えた申し出がない」：成立時に本人の記録に offerSeen がない回数。【実走】
- 「成立時（測定）:申し出た側の記録に申し出がない／今の蓄積が閾値未満／伴侶がいる」：成立の時点の申し出た側の内部を、測定の側だけが外から見た回数（判断には使っていない）。【実走】
- 「申し出から同意までのTick:<種類>」：成立した申し出の、申し出のティックから同意のティックまでの和（平均＝和÷同意で成立）。【実走】
- 「知覚していない相手への申し出:<種類>」「知覚していない相手への同意:<種類>」：申し出・同意の時に、本人が相手を知覚していなかった（InterpreterSense.perceivesPerson が偽）回数。呼ぶ側の copresent を通った後なので構造上は0。【実走】
- 閾値到達の瞬間に双方同時で成立した件数：数える場所はない（双方の partnerId を書くのは mateIntent が consented を返した時だけで、consented は相手の生きている申し出がある時だけ）。確かめは構造確認 scripts/emergence/mateConsentStructureCheck.ts（M0・M1）。【構造確認】
- 「申し出を受けている側の番:<止まった条件>（Tick×組）:<種類>」：本人（agent）が相手（other）の申し出の表れを覚えている組（判断23 以前は「相手の申し出が生きている組」で、相手の内部から数えていた）が伴侶形成の距離内にいる、本人の番の1回ごとに、既存の組の条件のどれで止まったか（条件の順の最初。AgentInteraction.humanGateOf／crossGateOf。測定のみで、知覚は perceivesPerson で見る）。「条件はそろった（蓄積へ進む）」はその後の蓄積・同意へ進んだ回数。【実走】
- 「申し出を受けている側の番:蓄積が閾値未満（Tick×組）:<種類>」：本人が申し出を覚えていて、条件がそろって本人の蓄積を足したが、本人の蓄積が閾値未満で同意しなかった回数（mateIntent）。【実走】
- 「成立時に申し出た側が伴侶の場所を覚えた元:<perceived|held|none>」：異種の成立時、申し出た側（other）の伴侶の居場所の覚え（mateX/mateY）を、いま知覚している位置（perceived）／本人の最後に見た場所（held。InterpreterSense.personFix）から書いたか、どちらもなく書き換えなかったか（none）。【実走】
- 終了時の分類（result.mateConsent。MateConsentMeter.mateConsentSummary）：申し出の帳面（申し出1件ごと）を、成立／同じ組へ再び申し出（前の記録が消えた後）／終了時の状態（死亡・別の相手と成立・記録の押し出し・申し出が薄れた・相手の蓄積不足・相手が申し出の表れを覚えていない・相手が知覚していない・体の条件・冷却中・未分離）に、この順の最初で分けた。終了時の状態は終了時点の値で、途中の理由ではない。【実走】

### シード1000：申し出・同意

| 欄 | 人間同士 | 意識直後の異種 |
| --- | --- | --- |
| 申し出 | 実走0件（未検証） | 実走0件（未検証） |
| 同意で成立 | 実走0件（未検証） | 実走0件（未検証） |
| 申し出から同意までのTick（平均） | n/a | n/a |
| 同意したが帳面に申し出がない | 0 | 0 |
| 申し出の表れ（Tick×組） | 0 | 0 |
| 申し出の表れ:見える距離の外（Tick×組） | 0 | 0 |
| 申し出の表れ:距離の内だが相手が知覚していない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されたが相手の記録に枠がない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（異なる組） | 0 | 0 |
| 知覚した申し出の表れなしに成立（測定の帳面と照合） | 0 | 0 |
| 成立時に本人の記録に覚えた申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の記録に申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の今の蓄積が閾値未満 | 0 | 0 |
| 成立時（測定）:申し出た側に伴侶がいる | 0 | 0 |
| 知覚していない相手への申し出 | 0 | 0 |
| 知覚していない相手への同意 | 0 | 0 |
| 閾値到達の瞬間に双方同時で成立 | 0（経路なし。構造確認 M0・M1） | 0（経路なし。構造確認 M0・M1） |

### シード1000：申し出を受けている側の番（Tick×組）

- 実走0件（未検証）

### シード1000：異種の成立時に申し出た側が伴侶の場所を覚えた元

| 元 | 件数 |
| --- | --- |
| perceived | 0 |
| held | 0 |
| none | 0 |

### シード1000：申し出ごとの終了時の分類（帳面の申し出 0 件）

- 実走0件（未検証）

### シード2000：申し出・同意

| 欄 | 人間同士 | 意識直後の異種 |
| --- | --- | --- |
| 申し出 | 実走0件（未検証） | 実走0件（未検証） |
| 同意で成立 | 実走0件（未検証） | 実走0件（未検証） |
| 申し出から同意までのTick（平均） | n/a | n/a |
| 同意したが帳面に申し出がない | 0 | 0 |
| 申し出の表れ（Tick×組） | 0 | 0 |
| 申し出の表れ:見える距離の外（Tick×組） | 0 | 0 |
| 申し出の表れ:距離の内だが相手が知覚していない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されたが相手の記録に枠がない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（異なる組） | 0 | 0 |
| 知覚した申し出の表れなしに成立（測定の帳面と照合） | 0 | 0 |
| 成立時に本人の記録に覚えた申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の記録に申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の今の蓄積が閾値未満 | 0 | 0 |
| 成立時（測定）:申し出た側に伴侶がいる | 0 | 0 |
| 知覚していない相手への申し出 | 0 | 0 |
| 知覚していない相手への同意 | 0 | 0 |
| 閾値到達の瞬間に双方同時で成立 | 0（経路なし。構造確認 M0・M1） | 0（経路なし。構造確認 M0・M1） |

### シード2000：申し出を受けている側の番（Tick×組）

- 実走0件（未検証）

### シード2000：異種の成立時に申し出た側が伴侶の場所を覚えた元

| 元 | 件数 |
| --- | --- |
| perceived | 0 |
| held | 0 |
| none | 0 |

### シード2000：申し出ごとの終了時の分類（帳面の申し出 0 件）

- 実走0件（未検証）

### シード3000：申し出・同意

| 欄 | 人間同士 | 意識直後の異種 |
| --- | --- | --- |
| 申し出 | 実走0件（未検証） | 実走0件（未検証） |
| 同意で成立 | 実走0件（未検証） | 実走0件（未検証） |
| 申し出から同意までのTick（平均） | n/a | n/a |
| 同意したが帳面に申し出がない | 0 | 0 |
| 申し出の表れ（Tick×組） | 0 | 0 |
| 申し出の表れ:見える距離の外（Tick×組） | 0 | 0 |
| 申し出の表れ:距離の内だが相手が知覚していない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されたが相手の記録に枠がない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（異なる組） | 0 | 0 |
| 知覚した申し出の表れなしに成立（測定の帳面と照合） | 0 | 0 |
| 成立時に本人の記録に覚えた申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の記録に申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の今の蓄積が閾値未満 | 0 | 0 |
| 成立時（測定）:申し出た側に伴侶がいる | 0 | 0 |
| 知覚していない相手への申し出 | 0 | 0 |
| 知覚していない相手への同意 | 0 | 0 |
| 閾値到達の瞬間に双方同時で成立 | 0（経路なし。構造確認 M0・M1） | 0（経路なし。構造確認 M0・M1） |

### シード3000：申し出を受けている側の番（Tick×組）

- 実走0件（未検証）

### シード3000：異種の成立時に申し出た側が伴侶の場所を覚えた元

| 元 | 件数 |
| --- | --- |
| perceived | 0 |
| held | 0 |
| none | 0 |

### シード3000：申し出ごとの終了時の分類（帳面の申し出 0 件）

- 実走0件（未検証）

### シード4242：申し出・同意

| 欄 | 人間同士 | 意識直後の異種 |
| --- | --- | --- |
| 申し出 | 実走0件（未検証） | 実走0件（未検証） |
| 同意で成立 | 実走0件（未検証） | 実走0件（未検証） |
| 申し出から同意までのTick（平均） | n/a | n/a |
| 同意したが帳面に申し出がない | 0 | 0 |
| 申し出の表れ（Tick×組） | 0 | 0 |
| 申し出の表れ:見える距離の外（Tick×組） | 0 | 0 |
| 申し出の表れ:距離の内だが相手が知覚していない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されたが相手の記録に枠がない（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（Tick×組） | 0 | 0 |
| 申し出の表れ:知覚されて相手が覚えた（異なる組） | 0 | 0 |
| 知覚した申し出の表れなしに成立（測定の帳面と照合） | 0 | 0 |
| 成立時に本人の記録に覚えた申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の記録に申し出がない | 0 | 0 |
| 成立時（測定）:申し出た側の今の蓄積が閾値未満 | 0 | 0 |
| 成立時（測定）:申し出た側に伴侶がいる | 0 | 0 |
| 知覚していない相手への申し出 | 0 | 0 |
| 知覚していない相手への同意 | 0 | 0 |
| 閾値到達の瞬間に双方同時で成立 | 0（経路なし。構造確認 M0・M1） | 0（経路なし。構造確認 M0・M1） |

### シード4242：申し出を受けている側の番（Tick×組）

- 実走0件（未検証）

### シード4242：異種の成立時に申し出た側が伴侶の場所を覚えた元

| 元 | 件数 |
| --- | --- |
| perceived | 0 |
| held | 0 |
| none | 0 |

### シード4242：申し出ごとの終了時の分類（帳面の申し出 0 件）

- 実走0件（未検証）

## 言動から W を推し量る仕組み（会話・接触・伝播の本物の W の直接の受け取りの置き換え。2026-12-20）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「W推量:」を除く）。すべて実走の数

- 「推量が更新された:語り」：InformationPropagation.utter → Relations.noteContact → WInference.moveGuess。言葉で聞き取れ（garbled でない）・記憶に入る（fresh）語りで、話題・様式に W の手がかり（speechCue）があり、聞き手が話し手を知覚していた（perceivesPerson）時。【実走】
- 「推量が更新された:見た行い」：AgentInteraction（影響圏の内）→ WInference.seeDeed → moveGuess。受け手が送り手を知覚し、送り手の職に手がかり（banker・mercenary）があり、受け手の接触の記憶に送り手がいる時（Tick×組）。【実走】
- 「推量が更新された:記録」：RecordedMedia.readRecords → noteContact → moveGuess。記録が読めて記憶に入り、記録に語り口（authorW、古い記録は tone）がある時。【実走】
- 「推量が更新された:<経路>:既に範囲の内（動きは0）」：WInference.moveGuess。上の更新のうち、推量が既に手がかりの範囲の内で動かなかった回数（上の件数に含まれる）。【実走】
- 「推量を持ち始めた（本人のWから）:<経路>」：WInference.moveGuess。その相手について初めて手がかりを得て、推量を本人自身の W から始めた回数。【実走】
- 「語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない）」：InformationPropagation.utter。話題 threat・sos、または手話の vein 以外の話題（推量は動かない）。【実走】
- 「語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない）」：Relations.noteContact。聞き取れた語りに手がかりがあるが、聞き手が話し手を知覚していなかった（推量は動かない）。【実走】
- 「見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組）」：WInference.seeDeed。知覚した相手の職に手がかりがあるが、受け手の接触の記憶にその相手がいない。【実走】
- 「知覚していない・聞き取れなかったのに推量が動きかけた（止めた）」：WInference.moveGuess。moveGuess へ perceived=偽で来た回数（呼ぶ側が止めるので構造上は0。来ても動かさない）。【実走】
- 「確信:推量を使った」：SpeakerTrust.initialConfidence。会話で聞いた説の確信を作る時、聞き手の話し手への推量があった（W の項を推量で計算）。【実走】
- 「確信:推量なしで既定（Wの項0）」：SpeakerTrust.initialConfidence。会話で聞いた説の確信を作る時、推量がなく W の項（引力・斥力）を 0 にした。【実走】
- 「接触:推量を使った:talk」：Relations.noteContact。会話の接触で S・引力斥力・非対称の重み・W の寄りを推量から計算した（仲介者を含む）。【実走】
- 「接触:推量を使った:record」：Relations.noteContact。記録の接触で同上。【実走】
- 「接触:推量なしで既定（重み0・Wは寄らない）:talk」：Relations.noteContact。会話の接触で推量がなく、重み・引力斥力 0、S 0.5、W は寄らない既定にした。【実走】
- 「接触:推量なしで既定（重み0・Wは寄らない）:record」：Relations.noteContact。記録の接触で同上。【実走】
- 「伝播:推量を寄せる先にした（Tick×組）」：AgentInteraction。受け手が送り手を知覚し、推量があり、寄せる率が0でなく、受け手の W を推量へ寄せた。【実走】
- 「伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組）」：AgentInteraction。受け手が送り手を知覚したが推量がなく、寄せなかった。【実走】
- 「説法:聞く側の推量を使った」：BeliefMissions.advance（preach）。説く相手（target）がいて、聞く側の説く人への推量があり、引力・斥力・W の寄る先を推量から計算した。【実走】
- 「説法:聞く側に推量なしで既定（引力0）」：BeliefMissions.advance（preach）。聞く側に推量がなく、引力・斥力 0（改宗の圧も W の寄りもない）にした。【実走】
- 「引力斥力:推量を使った（Tick×組）」：AgentInteraction（相互作用の届く距離 reach の内の相手ごと。判断24・M-09）。本人の接触の記憶に相手への推量があり、W の引力・斥力（間合い・接近・反逆思想の蓄積・伴侶の蓄積と摩擦に使う force）を推量から計算した。【実走】
- 「引力斥力:推量なしで既定（引力斥力0。Tick×組）」：AgentInteraction（同上）。推量がなく、引力・斥力を 0 にした。【実走】
- 「蓄積:推量を使った:意識直後の異種（Tick×組）」：AgentInteraction（意識直後の異種の蓄積。判断24・M-12）。蓄積の資格を通った番で、mateDrive・mateFriction の相手の W4 を推量で読んだ。【実走】
- 「蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組）」：AgentInteraction（同上）。推量がなく、mateDrive・mateFriction を 0 にした。【実走】
- 「蓄積:推量を使った:人間同士（Tick×組）」：AgentInteraction（人間同士の蓄積。判断24・M-19）。同上（人間同士）。【実走】
- 「蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組）」：AgentInteraction（同上）。同上（人間同士）。【実走】
- 「摩擦:推量を使った（人間同士の伴侶。Tick×組）」：MateBonds.partnerStrainStep（判断24・M-21）。伴侶のそばで知覚できた番に、mateFriction・mateAversion・mateDrive の相手の W4 を推量で読んだ。【実走】
- 「摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組）」：MateBonds.partnerStrainStep（同上）。推量がなく、W4 の項を 0 にした。【実走】
- 本物の W を判断（確信・接触・伝播）が直接読んだ件数：数える場所はない（経路を外した）。確かめは構造確認 scripts/emergence/wInferenceStructureCheck.ts（W0〜W2）。【構造確認】
- 本物の W を判断（引力斥力・蓄積・摩擦。判断24）が直接読んだ件数：数える場所はない（経路を外した）。確かめは構造確認 scripts/emergence/wGuessForceStructureCheck.ts（G0〜G6）。【構造確認】
- 終了時の推量と本物の W の差（result.wInference。WInferenceMeter.wInferenceSummary）：終了時に生きている全員の接触の記憶のうち推量を持つもの（相手が生きている分）について、4軸の絶対差の平均。比較のため同じ組の「本人自身の W と相手の本物の W の差」も並べる。測定のみ（判断へ戻さない）。【実走・終了時点】

### シード1000：W推量の欄

| 欄 | 件数 |
| --- | --- |
| 伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組） | 1979280 |
| 伝播:推量を寄せる先にした（Tick×組） | 650209 |
| 引力斥力:推量なしで既定（引力斥力0。Tick×組） | 2062400 |
| 引力斥力:推量を使った（Tick×組） | 626524 |
| 接触:推量なしで既定（重み0・Wは寄らない）:talk | 11586 |
| 接触:推量を使った:record | 164 |
| 接触:推量を使った:talk | 152685 |
| 推量が更新された:記録 | 164 |
| 推量が更新された:語り | 147706 |
| 推量が更新された:語り:既に範囲の内（動きは0） | 147391 |
| 推量を持ち始めた（本人のWから）:記録 | 131 |
| 推量を持ち始めた（本人のWから）:語り | 81237 |
| 確信:推量なしで既定（Wの項0） | 25786 |
| 確信:推量を使った | 10232 |
| 蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組） | 19731 |
| 語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない） | 16565 |
| 説法:聞く側に推量なしで既定（引力0） | 470 |
| 説法:聞く側の推量を使った | 249 |
| 推量が更新された:見た行い | 実走0件（未検証） |
| 語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない） | 実走0件（未検証） |
| 見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組） | 実走0件（未検証） |
| 知覚していない・聞き取れなかったのに推量が動きかけた（止めた） | 実走0件（未検証） |
| 接触:推量なしで既定（重み0・Wは寄らない）:record | 実走0件（未検証） |
| 蓄積:推量を使った:意識直後の異種（Tick×組） | 実走0件（未検証） |
| 蓄積:推量を使った:人間同士（Tick×組） | 実走0件（未検証） |
| 蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組） | 実走0件（未検証） |
| 摩擦:推量を使った（人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 本物のWを判断が直接読んだ | 0（経路なし。構造確認 W0〜W2） |
| 本物のWを判断（引力斥力・蓄積・摩擦）が直接読んだ | 0（経路なし。構造確認 G0〜G6） |

### シード1000：終了時の推量と本物の W の差（測定のみ）

| 欄 | 値 |
| --- | --- |
| 推量を持つ接触の記憶（相手が生きている） | 300 |
| 推量を持つ接触の記憶（相手が世界にいない） | 132 |
| 推量なしの接触の記憶 | 18 |
| 推量と本物のWがすべての軸で一致 | 0 |
| 軸ごとの絶対差の平均 w1/w2/w3/w4 | 0.163/0.163/0.149/0.144 |

| 差（4軸の絶対差の平均） | 推量と相手の本物のW | 本人自身のWと相手の本物のW（同じ組） |
| --- | --- | --- |
| 0-0.05 | 4 | 4 |
| 0.05-0.1 | 59 | 55 |
| 0.1-0.2 | 183 | 182 |
| 0.2-0.4 | 47 | 47 |
| 0.4-0.8 | 7 | 12 |

### シード2000：W推量の欄

| 欄 | 件数 |
| --- | --- |
| 伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組） | 1993772 |
| 伝播:推量を寄せる先にした（Tick×組） | 642425 |
| 引力斥力:推量なしで既定（引力斥力0。Tick×組） | 2059548 |
| 引力斥力:推量を使った（Tick×組） | 617594 |
| 接触:推量なしで既定（重み0・Wは寄らない）:talk | 18981 |
| 接触:推量を使った:record | 218 |
| 接触:推量を使った:talk | 142324 |
| 推量が更新された:記録 | 218 |
| 推量が更新された:語り | 134471 |
| 推量が更新された:語り:既に範囲の内（動きは0） | 134173 |
| 推量を持ち始めた（本人のWから）:記録 | 175 |
| 推量を持ち始めた（本人のWから）:語り | 74521 |
| 確信:推量なしで既定（Wの項0） | 43753 |
| 確信:推量を使った | 17200 |
| 蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組） | 16949 |
| 語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない） | 26834 |
| 説法:聞く側に推量なしで既定（引力0） | 630 |
| 説法:聞く側の推量を使った | 413 |
| 推量が更新された:見た行い | 実走0件（未検証） |
| 語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない） | 実走0件（未検証） |
| 見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組） | 実走0件（未検証） |
| 知覚していない・聞き取れなかったのに推量が動きかけた（止めた） | 実走0件（未検証） |
| 接触:推量なしで既定（重み0・Wは寄らない）:record | 実走0件（未検証） |
| 蓄積:推量を使った:意識直後の異種（Tick×組） | 実走0件（未検証） |
| 蓄積:推量を使った:人間同士（Tick×組） | 実走0件（未検証） |
| 蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組） | 実走0件（未検証） |
| 摩擦:推量を使った（人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 本物のWを判断が直接読んだ | 0（経路なし。構造確認 W0〜W2） |
| 本物のWを判断（引力斥力・蓄積・摩擦）が直接読んだ | 0（経路なし。構造確認 G0〜G6） |

### シード2000：終了時の推量と本物の W の差（測定のみ）

| 欄 | 値 |
| --- | --- |
| 推量を持つ接触の記憶（相手が生きている） | 245 |
| 推量を持つ接触の記憶（相手が世界にいない） | 108 |
| 推量なしの接触の記憶 | 73 |
| 推量と本物のWがすべての軸で一致 | 0 |
| 軸ごとの絶対差の平均 w1/w2/w3/w4 | 0.168/0.181/0.131/0.143 |

| 差（4軸の絶対差の平均） | 推量と相手の本物のW | 本人自身のWと相手の本物のW（同じ組） |
| --- | --- | --- |
| 0-0.05 | 3 | 4 |
| 0.05-0.1 | 51 | 50 |
| 0.1-0.2 | 145 | 144 |
| 0.2-0.4 | 37 | 36 |
| 0.4-0.8 | 9 | 11 |

### シード3000：W推量の欄

| 欄 | 件数 |
| --- | --- |
| 伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組） | 1802168 |
| 伝播:推量を寄せる先にした（Tick×組） | 642738 |
| 引力斥力:推量なしで既定（引力斥力0。Tick×組） | 1859785 |
| 引力斥力:推量を使った（Tick×組） | 622609 |
| 接触:推量なしで既定（重み0・Wは寄らない）:talk | 11028 |
| 接触:推量を使った:record | 163 |
| 接触:推量を使った:talk | 137375 |
| 推量が更新された:記録 | 163 |
| 推量が更新された:語り | 132124 |
| 推量が更新された:語り:既に範囲の内（動きは0） | 131706 |
| 推量を持ち始めた（本人のWから）:記録 | 136 |
| 推量を持ち始めた（本人のWから）:語り | 68342 |
| 確信:推量なしで既定（Wの項0） | 26448 |
| 確信:推量を使った | 11999 |
| 蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組） | 17286 |
| 語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない） | 16279 |
| 説法:聞く側に推量なしで既定（引力0） | 545 |
| 説法:聞く側の推量を使った | 367 |
| 推量が更新された:見た行い | 実走0件（未検証） |
| 語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない） | 実走0件（未検証） |
| 見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組） | 実走0件（未検証） |
| 知覚していない・聞き取れなかったのに推量が動きかけた（止めた） | 実走0件（未検証） |
| 接触:推量なしで既定（重み0・Wは寄らない）:record | 実走0件（未検証） |
| 蓄積:推量を使った:意識直後の異種（Tick×組） | 実走0件（未検証） |
| 蓄積:推量を使った:人間同士（Tick×組） | 実走0件（未検証） |
| 蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組） | 実走0件（未検証） |
| 摩擦:推量を使った（人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 本物のWを判断が直接読んだ | 0（経路なし。構造確認 W0〜W2） |
| 本物のWを判断（引力斥力・蓄積・摩擦）が直接読んだ | 0（経路なし。構造確認 G0〜G6） |

### シード3000：終了時の推量と本物の W の差（測定のみ）

| 欄 | 値 |
| --- | --- |
| 推量を持つ接触の記憶（相手が生きている） | 313 |
| 推量を持つ接触の記憶（相手が世界にいない） | 124 |
| 推量なしの接触の記憶 | 39 |
| 推量と本物のWがすべての軸で一致 | 0 |
| 軸ごとの絶対差の平均 w1/w2/w3/w4 | 0.175/0.165/0.140/0.157 |

| 差（4軸の絶対差の平均） | 推量と相手の本物のW | 本人自身のWと相手の本物のW（同じ組） |
| --- | --- | --- |
| 0-0.05 | 3 | 5 |
| 0.05-0.1 | 38 | 38 |
| 0.1-0.2 | 211 | 208 |
| 0.2-0.4 | 54 | 55 |
| 0.4-0.8 | 7 | 7 |

### シード4242：W推量の欄

| 欄 | 件数 |
| --- | --- |
| 伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組） | 2042408 |
| 伝播:推量を寄せる先にした（Tick×組） | 661609 |
| 引力斥力:推量なしで既定（引力斥力0。Tick×組） | 2102150 |
| 引力斥力:推量を使った（Tick×組） | 637931 |
| 接触:推量なしで既定（重み0・Wは寄らない）:talk | 11425 |
| 接触:推量を使った:record | 132 |
| 接触:推量を使った:talk | 157301 |
| 推量が更新された:記録 | 132 |
| 推量が更新された:語り | 151548 |
| 推量が更新された:語り:既に範囲の内（動きは0） | 151317 |
| 推量を持ち始めた（本人のWから）:記録 | 104 |
| 推量を持ち始めた（本人のWから）:語り | 82847 |
| 確信:推量なしで既定（Wの項0） | 25516 |
| 確信:推量を使った | 10976 |
| 蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組） | 20548 |
| 語り:聞き取れたが話題・様式にWの手がかりがない（推量は動かない） | 17178 |
| 説法:聞く側に推量なしで既定（引力0） | 610 |
| 説法:聞く側の推量を使った | 409 |
| 推量が更新された:見た行い | 実走0件（未検証） |
| 語り:手がかりはあるが本人が送り手を知覚していない（推量は動かない） | 実走0件（未検証） |
| 見た行い:手がかりはあるが接触の記憶にいない相手（推量の器がなく動かない。Tick×組） | 実走0件（未検証） |
| 知覚していない・聞き取れなかったのに推量が動きかけた（止めた） | 実走0件（未検証） |
| 接触:推量なしで既定（重み0・Wは寄らない）:record | 実走0件（未検証） |
| 蓄積:推量を使った:意識直後の異種（Tick×組） | 実走0件（未検証） |
| 蓄積:推量を使った:人間同士（Tick×組） | 実走0件（未検証） |
| 蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組） | 実走0件（未検証） |
| 摩擦:推量を使った（人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 摩擦:推量なしで既定（Wの項0。人間同士の伴侶。Tick×組） | 実走0件（未検証） |
| 本物のWを判断が直接読んだ | 0（経路なし。構造確認 W0〜W2） |
| 本物のWを判断（引力斥力・蓄積・摩擦）が直接読んだ | 0（経路なし。構造確認 G0〜G6） |

### シード4242：終了時の推量と本物の W の差（測定のみ）

| 欄 | 値 |
| --- | --- |
| 推量を持つ接触の記憶（相手が生きている） | 246 |
| 推量を持つ接触の記憶（相手が世界にいない） | 128 |
| 推量なしの接触の記憶 | 68 |
| 推量と本物のWがすべての軸で一致 | 0 |
| 軸ごとの絶対差の平均 w1/w2/w3/w4 | 0.198/0.200/0.133/0.127 |

| 差（4軸の絶対差の平均） | 推量と相手の本物のW | 本人自身のWと相手の本物のW（同じ組） |
| --- | --- | --- |
| 0-0.05 | 1 | 1 |
| 0.05-0.1 | 43 | 40 |
| 0.1-0.2 | 152 | 155 |
| 0.2-0.4 | 45 | 40 |
| 0.4-0.8 | 5 | 10 |

## 砂絵・潮珀結節の場所ごとの容量（世界の総数の上限の置き換え。2026-12-20 設計判断項目5）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「場所の容量:」を除く）

- 場所：粗い場の区画（src/models/SpaceTypes.coarseIndex。16列×24行＝384区画。placeClimate が霧・風を読む区画、霧水の在庫の区画と同じ）。番号は 行×16＋列。容量は区画ごとに 砂絵 5、結節 30（src/engine/PlaceCapacity。2026-12-20 判断6から素の基本値で、populationFactor を掛けない。以前は scaleCount(5)＝28、scaleCount(30)＝165）。
- 「砂絵:描けた:稜線の共鳴:<場所>」「砂絵:その場所の容量で描けなかった:稜線の共鳴:<場所>」：src/models/BandStages.homeStage（故郷の帯の段・本人の身体の共鳴が sand）。本人の体力が100以上の Tick に、本人のいる場所の区画にいまある砂絵の数が容量未満なら「描けた」（砂絵を1つ置く）、容量以上なら「描けなかった」。【実走】
- 「砂絵:描けた:押し出された記憶:<場所>」「砂絵:その場所の容量で描けなかった:押し出された記憶:<場所>」：src/engine/RecordedMedia.onMemoryDisplaced（記憶が押し出された山の民。記録を書く人でない・体力25以上）。本人のいる場所の区画で同じ判定。「描けた」はその場所の容量の判定を通った件数で、その後の「近くの同じ記録」（hasNearbyRecord）で描かなかった分を含む（その分は別に数えていない＝未分離）。【実走】
- 「潮珀:吐けた:<場所>」「潮珀:その場所の容量で吐けなかった:<場所>」：src/models/BandStages.shedAmber（awayStage から。海の身体・濁り ABYSSAL_SHED_NOISE 以上・本人が潮間帯にいる Tick）。本人のいる座標（世界の端 0.02〜0.98 の既存の制限つき）の区画にいまある結節の数で判定。吐けなかった時は従来どおり shedBlockedTick を立てる（排出の滞り。NativeProblems）。【実走】
- 「結節:深海結晶から浮かんだ:<場所>」「結節:浮かぶ場所の容量で浮かばなかった:<場所>」：src/engine/FateAndMortalityProcessor.processEnvironmentMaintenance。満潮（潮 > 0.72）で溜まる veinCredit が1に達した Tick に、浮かぶ座標（従来どおりの乱数 x 0.15〜0.85、y 0.69〜0.78）の区画で判定。浮かばなかった時は結節を置かず、深海記憶（coreMemory）も減らさない（veinCredit は1減る）。【実走】
- 世界の総数で止められた件数：数える場所はない（世界の総数を上限と比べる行がない。経路なし）。確かめは構造確認 scripts/emergence/placeCapacityStructureCheck.ts（P0）。【構造確認】
- 場所ごとの砂絵・結節の数の分布：scripts/emergence/placeCapacityTrack.ts が毎 Tick の終わりに state.sandArts／state.shiohakuNodes を区画ごとに数える（測定のみ）。区画あたりの最多（全 Tick）、世界の総数の最多、世界の総数が従来の世界の上限（scaleCount(5)＝28／scaleCount(30)＝165）以上だった Tick 数、100 Tick ごとの「区画あたりの数 → 区画の数」、終了時の区画ごとの数。【実走・測定のみ】

### シード1000：経路ごとの件数（実行全体）

| 経路 | できた（件・起きた区画の数） | その場所の容量でできなかった（件・区画の数） |
| --- | --- | --- |
| 砂絵:稜線の共鳴 | 0（実走0件・未検証） | 0（実走0件・未検証） |
| 砂絵:押し出された記憶 | 45（24区画） | 0（実走0件・未検証） |
| 潮珀（海の民が吐く） | 1089（107区画） | 0（実走0件・未検証） |
| 結節（深海結晶から浮かぶ） | 316（36区画） | 0（実走0件・未検証） |
| 世界の総数で止められた | 経路なし（構造確認 P0） | 経路なし（構造確認 P0） |

### シード1000：場所ごとの砂絵・結節の数（測定のみ）

| 項目 | 砂絵 | 潮珀結節 |
| --- | --- | --- |
| 1区画あたりの最多（全 Tick） | 2 | 17 |
| 世界の総数の最多（全 Tick。表示・測定のみ） | 2 | 310 |
| 世界の総数が従来の世界の上限以上だった Tick 数 | 0 | 648 |
| 終了時：ある区画の数／総数 | 0／0 | 64／110 |

### シード1000：100 Tick ごとの「区画あたりの数 → 区画の数」（500 Tick ごとと最後を表示）

| Tick | 砂絵 総数 | 砂絵の分布 | 結節 総数 | 結節の分布 |
| --- | --- | --- | --- | --- |
| 500 | 0 | なし | 302 | 1個:30区画、2個:16区画、3個:15区画、4個:14区画、5個:9区画、6個:6区画、7個:1区画、8個:4区画、9個:1区画、10個:1区画 |
| 1000 | 0 | なし | 162 | 1個:40区画、2個:11区画、3個:10区画、4個:10区画、5個:3区画、7個:1区画、8個:1区画 |
| 1500 | 0 | なし | 97 | 1個:28区画、2個:12区画、3個:7区画、4個:1区画、5個:4区画 |
| 2000 | 0 | なし | 122 | 1個:18区画、2個:15区画、3個:4区画、4個:2区画、5個:4区画、8個:1区画、10個:1区画、16個:1区画 |
| 2500 | 0 | なし | 113 | 1個:29区画、2個:8区画、3個:7区画、4個:5区画、5個:1区画、6個:1区画、7個:1区画、9個:1区画 |
| 3000 | 0 | なし | 150 | 1個:24区画、2個:12区画、3個:9区画、4個:4区画、5個:3区画、6個:1区画、7個:1区画、8個:1区画、11個:1区画、12個:1区画 |
| 3500 | 0 | なし | 92 | 1個:26区画、2個:9区画、3個:6区画、4個:5区画、5個:2区画 |
| 4000 | 0 | なし | 100 | 1個:23区画、2個:11区画、3個:7区画、4個:3区画、6個:1区画、8個:2区画 |
| 4500 | 0 | なし | 89 | 1個:22区画、2個:14区画、3個:4区画、4個:1区画、5個:2区画、6個:1区画、7個:1区画 |
| 5000 | 0 | なし | 118 | 1個:33区画、2個:12区画、3個:9区画、4個:3区画、5個:1区画、7個:1区画、10個:1区画 |
| 5500 | 0 | なし | 109 | 1個:30区画、2個:16区画、3個:7区画、4個:5区画、6個:1区画 |
| 6000 | 0 | なし | 98 | 1個:33区画、2個:9区画、3個:6区画、4個:2区画、8個:1区画、13個:1区画 |
| 6500 | 0 | なし | 78 | 1個:29区画、2個:8区画、3個:6区画、4個:1区画、5個:1区画、6個:1区画 |
| 7000 | 0 | なし | 69 | 1個:23区画、2個:15区画、3個:4区画、4個:1区画 |
| 7500 | 0 | なし | 98 | 1個:30区画、2個:20区画、3個:8区画、4個:1区画 |
| 8000 | 0 | なし | 110 | 1個:36区画、2個:17区画、3個:6区画、4個:3区画、5個:2区画 |

- 全標本（80回）の延べ：砂絵 1個:2区画
- 全標本の延べ：結節 1個:2094区画、2個:1074区画、3個:545区画、4個:262区画、5個:164区画、6個:76区画、7個:47区画、8個:42区画、9個:15区画、10個:15区画、11個:4区画、12個:6区画、13個:3区画、14個:1区画、15個:1区画、16個:4区画

### シード1000：区画ごと（件数があるか終了時に砂絵・結節がある区画。132区画）

| 場所 | 砂絵 描けた:稜線の共鳴 | 砂絵 描けた:押し出された記憶 | 砂絵 容量で描けなかった:稜線の共鳴 | 砂絵 容量で描けなかった:押し出された記憶 | 潮珀 吐けた | 潮珀 容量で吐けなかった | 結節 浮かんだ | 結節 容量で浮かばなかった | 終了時 砂絵 | 終了時 結節 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 0 | 2 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 153（x 0.563〜0.625、y 0.375〜0.417） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 1 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 0 | 1 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 172（x 0.750〜0.813、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 1 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 2 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 0 | 2 | 0 | 0 | 27 | 0 | 0 | 0 | 0 | 3 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 1 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 0 | 4 | 0 | 0 | 19 | 0 | 0 | 0 | 0 | 0 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 2 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 1 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 1 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 1 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 1 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 1 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 16 | 0 | 0 | 0 | 0 | 2 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 0 | 5 | 0 | 0 | 36 | 0 | 0 | 0 | 0 | 1 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 0 | 3 | 0 | 0 | 28 | 0 | 0 | 0 | 0 | 1 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 0 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 2 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 19 | 0 | 0 | 0 | 0 | 1 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 0 | 4 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 4 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 21 | 0 | 0 | 0 | 0 | 3 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 0 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 2 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 0 | 1 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 1 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 2 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 4 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 26 | 0 | 0 | 0 | 0 | 1 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 3 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 4 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 0 | 2 | 0 | 0 | 65 | 0 | 0 | 0 | 0 | 0 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 48 | 0 | 0 | 0 | 0 | 0 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 26 | 0 | 0 | 0 | 0 | 1 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 0 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 2 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 2 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 3 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 1 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 16 | 0 | 7 | 0 | 0 | 5 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 18 | 0 | 2 | 0 | 0 | 0 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 9 | 0 | 6 | 0 | 0 | 2 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 35 | 0 | 4 | 0 | 0 | 1 |
| 262（x 0.375〜0.438、y 0.667〜0.708） | 0 | 4 | 0 | 0 | 64 | 0 | 5 | 0 | 0 | 1 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 40 | 0 | 5 | 0 | 0 | 5 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 30 | 0 | 5 | 0 | 0 | 2 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 0 | 2 | 0 | 0 | 19 | 0 | 7 | 0 | 0 | 1 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 0 | 2 | 0 | 0 | 14 | 0 | 7 | 0 | 0 | 1 |
| 267（x 0.688〜0.750、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 3 | 0 | 5 | 0 | 0 | 2 |
| 268（x 0.750〜0.813、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 5 | 0 | 0 | 1 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 11 | 0 | 3 | 0 | 0 | 2 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 1 |
| 274（x 0.125〜0.188、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 1 |
| 275（x 0.188〜0.250、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 |
| 276（x 0.250〜0.313、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 1 |
| 277（x 0.313〜0.375、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 278（x 0.375〜0.438、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 |
| 279（x 0.438〜0.500、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 2 |
| 280（x 0.500〜0.563、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 3 |
| 281（x 0.563〜0.625、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 282（x 0.625〜0.688、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 |
| 283（x 0.688〜0.750、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 3 |
| 284（x 0.750〜0.813、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 2 |
| 285（x 0.813〜0.875、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| 290（x 0.125〜0.188、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 2 |
| 291（x 0.188〜0.250、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 1 |
| 292（x 0.250〜0.313、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 1 |
| 293（x 0.313〜0.375、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 |
| 294（x 0.375〜0.438、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 |
| 295（x 0.438〜0.500、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 |
| 296（x 0.500〜0.563、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| 297（x 0.563〜0.625、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 1 |
| 298（x 0.625〜0.688、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 299（x 0.688〜0.750、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 1 |
| 300（x 0.750〜0.813、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 2 |
| 301（x 0.813〜0.875、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 2 |

### シード2000：経路ごとの件数（実行全体）

| 経路 | できた（件・起きた区画の数） | その場所の容量でできなかった（件・区画の数） |
| --- | --- | --- |
| 砂絵:稜線の共鳴 | 0（実走0件・未検証） | 0（実走0件・未検証） |
| 砂絵:押し出された記憶 | 18（14区画） | 0（実走0件・未検証） |
| 潮珀（海の民が吐く） | 924（104区画） | 0（実走0件・未検証） |
| 結節（深海結晶から浮かぶ） | 312（36区画） | 0（実走0件・未検証） |
| 世界の総数で止められた | 経路なし（構造確認 P0） | 経路なし（構造確認 P0） |

### シード2000：場所ごとの砂絵・結節の数（測定のみ）

| 項目 | 砂絵 | 潮珀結節 |
| --- | --- | --- |
| 1区画あたりの最多（全 Tick） | 1 | 15 |
| 世界の総数の最多（全 Tick。表示・測定のみ） | 2 | 310 |
| 世界の総数が従来の世界の上限以上だった Tick 数 | 0 | 714 |
| 終了時：ある区画の数／総数 | 0／0 | 43／81 |

### シード2000：100 Tick ごとの「区画あたりの数 → 区画の数」（500 Tick ごとと最後を表示）

| Tick | 砂絵 総数 | 砂絵の分布 | 結節 総数 | 結節の分布 |
| --- | --- | --- | --- | --- |
| 500 | 0 | なし | 298 | 1個:24区画、2個:20区画、3個:11区画、4個:17区画、5個:9区画、6個:2区画、7個:4区画、10個:2区画、13個:1区画、15個:1区画 |
| 1000 | 0 | なし | 197 | 1個:32区画、2個:18区画、3個:14区画、4個:4区画、5個:6区画、6個:3区画、7個:1区画、8個:2区画 |
| 1500 | 0 | なし | 121 | 1個:38区画、2個:15区画、3個:7区画、4個:2区画、5個:2区画、6個:1区画、8個:1区画 |
| 2000 | 0 | なし | 121 | 1個:30区画、2個:11区画、3個:3区画、4個:3区画、5個:2区画、9個:2区画、10個:2区画 |
| 2500 | 0 | なし | 86 | 1個:19区画、2個:13区画、3個:5区画、4個:4区画、5個:2区画 |
| 3000 | 0 | なし | 89 | 1個:29区画、2個:14区画、3個:5区画、5個:1区画、6個:2区画 |
| 3500 | 0 | なし | 77 | 1個:25区画、2個:13区画、3個:2区画、4個:2区画、6個:2区画 |
| 4000 | 0 | なし | 85 | 1個:32区画、2個:10区画、3個:4区画、4個:2区画、6個:1区画、7個:1区画 |
| 4500 | 0 | なし | 91 | 1個:34区画、2個:14区画、3個:7区画、4個:2区画 |
| 5000 | 0 | なし | 70 | 1個:33区画、2個:14区画、4個:1区画、5個:1区画 |
| 5500 | 0 | なし | 84 | 1個:30区画、2個:12区画、3個:7区画、4個:1区画、5個:1区画 |
| 6000 | 0 | なし | 80 | 1個:20区画、2個:14区画、3個:4区画、4個:1区画、5個:2区画、6個:1区画 |
| 6500 | 0 | なし | 81 | 1個:25区画、2個:14区画、3個:8区画、4個:1区画 |
| 7000 | 0 | なし | 69 | 1個:27区画、2個:10区画、3個:6区画、4個:1区画 |
| 7500 | 0 | なし | 75 | 1個:34区画、2個:10区画、3個:4区画、4個:1区画、5個:1区画 |
| 8000 | 0 | なし | 81 | 1個:25区画、2個:7区画、3個:6区画、4個:3区画、5個:1区画、7個:1区画 |

- 全標本（80回）の延べ：砂絵 1個:1区画
- 全標本の延べ：結節 1個:2287区画、2個:1032区画、3個:455区画、4個:214区画、5個:128区画、6個:51区画、7個:47区画、8個:18区画、9個:7区画、10個:14区画、11個:6区画、12個:1区画、13個:4区画、15個:3区画

### シード2000：区画ごと（件数があるか終了時に砂絵・結節がある区画。131区画）

| 場所 | 砂絵 描けた:稜線の共鳴 | 砂絵 描けた:押し出された記憶 | 砂絵 容量で描けなかった:稜線の共鳴 | 砂絵 容量で描けなかった:押し出された記憶 | 潮珀 吐けた | 潮珀 容量で吐けなかった | 結節 浮かんだ | 結節 容量で浮かばなかった | 終了時 砂絵 | 終了時 結節 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 55（x 0.438〜0.500、y 0.125〜0.167） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 73（x 0.563〜0.625、y 0.167〜0.208） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 155（x 0.688〜0.750、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 163（x 0.188〜0.250、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 | 0 | 1 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 21 | 0 | 0 | 0 | 0 | 2 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 | 0 | 2 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 1 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 4 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 1 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 3 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 1 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 1 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 1 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 1 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 7 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 1 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 1 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 1 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 25 | 0 | 0 | 0 | 0 | 0 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 1 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 | 0 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 0 | 0 | 0 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 1 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 42 | 0 | 0 | 0 | 0 | 4 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 39 | 0 | 0 | 0 | 0 | 3 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 0 | 0 | 3 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 1 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 0 | 0 | 0 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 28 | 0 | 0 | 0 | 0 | 0 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 0 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 17 | 0 | 2 | 0 | 0 | 1 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 27 | 0 | 4 | 0 | 0 | 1 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 21 | 0 | 3 | 0 | 0 | 1 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 14 | 0 | 7 | 0 | 0 | 1 |
| 262（x 0.375〜0.438、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 21 | 0 | 5 | 0 | 0 | 0 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 0 | 1 | 0 | 0 | 37 | 0 | 9 | 0 | 0 | 5 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 0 | 2 | 0 | 0 | 41 | 0 | 5 | 0 | 0 | 1 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 20 | 0 | 4 | 0 | 0 | 0 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 14 | 0 | 7 | 0 | 0 | 2 |
| 267（x 0.688〜0.750、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 21 | 0 | 6 | 0 | 0 | 0 |
| 268（x 0.750〜0.813、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 14 | 0 | 10 | 0 | 0 | 0 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 2 | 0 | 0 | 3 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 274（x 0.125〜0.188、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 |
| 275（x 0.188〜0.250、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 3 |
| 276（x 0.250〜0.313、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 |
| 277（x 0.313〜0.375、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 3 |
| 278（x 0.375〜0.438、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 279（x 0.438〜0.500、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 280（x 0.500〜0.563、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 1 |
| 281（x 0.563〜0.625、y 0.708〜0.750） | 0 | 1 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 2 |
| 282（x 0.625〜0.688、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 1 |
| 283（x 0.688〜0.750、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 2 |
| 284（x 0.750〜0.813、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 4 |
| 285（x 0.813〜0.875、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 |
| 290（x 0.125〜0.188、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 1 |
| 291（x 0.188〜0.250、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 |
| 292（x 0.250〜0.313、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 2 |
| 293（x 0.313〜0.375、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 |
| 294（x 0.375〜0.438、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 1 |
| 295（x 0.438〜0.500、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| 296（x 0.500〜0.563、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 |
| 297（x 0.563〜0.625、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 2 |
| 298（x 0.625〜0.688、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 299（x 0.688〜0.750、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 300（x 0.750〜0.813、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 1 |
| 301（x 0.813〜0.875、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 |

### シード3000：経路ごとの件数（実行全体）

| 経路 | できた（件・起きた区画の数） | その場所の容量でできなかった（件・区画の数） |
| --- | --- | --- |
| 砂絵:稜線の共鳴 | 0（実走0件・未検証） | 0（実走0件・未検証） |
| 砂絵:押し出された記憶 | 44（29区画） | 0（実走0件・未検証） |
| 潮珀（海の民が吐く） | 999（109区画） | 0（実走0件・未検証） |
| 結節（深海結晶から浮かぶ） | 314（36区画） | 0（実走0件・未検証） |
| 世界の総数で止められた | 経路なし（構造確認 P0） | 経路なし（構造確認 P0） |

### シード3000：場所ごとの砂絵・結節の数（測定のみ）

| 項目 | 砂絵 | 潮珀結節 |
| --- | --- | --- |
| 1区画あたりの最多（全 Tick） | 2 | 13 |
| 世界の総数の最多（全 Tick。表示・測定のみ） | 5 | 296 |
| 世界の総数が従来の世界の上限以上だった Tick 数 | 0 | 712 |
| 終了時：ある区画の数／総数 | 0／0 | 54／99 |

### シード3000：100 Tick ごとの「区画あたりの数 → 区画の数」（500 Tick ごとと最後を表示）

| Tick | 砂絵 総数 | 砂絵の分布 | 結節 総数 | 結節の分布 |
| --- | --- | --- | --- | --- |
| 500 | 0 | なし | 279 | 1個:24区画、2個:18区画、3個:15区画、4個:8区画、5個:10区画、6個:5区画、7個:1区画、8個:4区画、10個:1区画、13個:1区画 |
| 1000 | 0 | なし | 178 | 1個:33区画、2個:18区画、3個:12区画、4個:5区画、5個:2区画、6個:2区画、7個:2区画、8個:1区画、9個:1区画 |
| 1500 | 0 | なし | 126 | 1個:28区画、2個:18区画、3個:4区画、4個:4区画、6個:3区画、8個:2区画 |
| 2000 | 0 | なし | 113 | 1個:32区画、2個:15区画、3個:5区画、4個:1区画、5個:2区画、7個:2区画、8個:1区画 |
| 2500 | 0 | なし | 121 | 1個:32区画、2個:11区画、3個:6区画、4個:2区画、5個:2区画、6個:1区画、7個:1区画、9個:2区画 |
| 3000 | 0 | なし | 115 | 1個:27区画、2個:18区画、3個:4区画、4個:3区画、7個:4区画 |
| 3500 | 0 | なし | 91 | 1個:36区画、2個:15区画、3個:5区画、4個:1区画、6個:1区画 |
| 4000 | 0 | なし | 70 | 1個:32区画、2個:8区画、3個:6区画、4個:1区画 |
| 4500 | 0 | なし | 66 | 1個:23区画、2個:10区画、3個:6区画、5個:1区画 |
| 5000 | 0 | なし | 78 | 1個:24区画、2個:17区画、3個:3区画、5個:1区画、6個:1区画 |
| 5500 | 0 | なし | 105 | 1個:23区画、2個:19区画、3個:4区画、4個:3区画、5個:4区画 |
| 6000 | 0 | なし | 94 | 1個:32区画、2個:12区画、3個:4区画、4個:1区画、5個:2区画、6個:2区画 |
| 6500 | 0 | なし | 92 | 1個:26区画、2個:13区画、3個:5区画、4個:1区画、6個:1区画、7個:1区画、8個:1区画 |
| 7000 | 0 | なし | 96 | 1個:29区画、2個:16区画、3個:4区画、6個:1区画、7個:1区画、10個:1区画 |
| 7500 | 0 | なし | 90 | 1個:34区画、2個:7区画、3個:6区画、4個:3区画、5個:1区画、7個:1区画 |
| 8000 | 0 | なし | 99 | 1個:28区画、2個:16区画、3個:6区画、4個:1区画、5個:2区画、7個:1区画 |

- 全標本（80回）の延べ：砂絵 1個:3区画
- 全標本の延べ：結節 1個:2348区画、2個:1083区画、3個:479区画、4個:200区画、5個:126区画、6個:74区画、7個:45区画、8個:31区画、9個:23区画、10個:13区画、11個:3区画、12個:2区画、13個:3区画

### シード3000：区画ごと（件数があるか終了時に砂絵・結節がある区画。144区画）

| 場所 | 砂絵 描けた:稜線の共鳴 | 砂絵 描けた:押し出された記憶 | 砂絵 容量で描けなかった:稜線の共鳴 | 砂絵 容量で描けなかった:押し出された記憶 | 潮珀 吐けた | 潮珀 容量で吐けなかった | 結節 浮かんだ | 結節 容量で浮かばなかった | 終了時 砂絵 | 終了時 結節 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 36（x 0.250〜0.313、y 0.083〜0.125） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 54（x 0.375〜0.438、y 0.125〜0.167） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 70（x 0.375〜0.438、y 0.167〜0.208） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 71（x 0.438〜0.500、y 0.167〜0.208） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 116（x 0.250〜0.313、y 0.292〜0.333） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 117（x 0.313〜0.375、y 0.292〜0.333） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 121（x 0.563〜0.625、y 0.292〜0.333） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 135（x 0.438〜0.500、y 0.333〜0.375） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 139（x 0.688〜0.750、y 0.333〜0.375） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 147（x 0.188〜0.250、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 0 | 4 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 150（x 0.375〜0.438、y 0.375〜0.417） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 151（x 0.438〜0.500、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 152（x 0.500〜0.563、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 154（x 0.625〜0.688、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 162（x 0.125〜0.188、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 0 | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 168（x 0.500〜0.563、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 0 | 5 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 1 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 1 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 0 | 2 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 3 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 1 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 1 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 1 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 22 | 0 | 0 | 0 | 0 | 0 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 1 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 7 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 2 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 3 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 1 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 18 | 0 | 0 | 0 | 0 | 0 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 0 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 210（x 0.125〜0.188、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 211（x 0.188〜0.250、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 226（x 0.125〜0.188、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 227（x 0.188〜0.250、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 1 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 236（x 0.750〜0.813、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 237（x 0.813〜0.875、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 238（x 0.875〜0.938、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 2 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 0 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 0 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 0 | 0 | 0 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 25 | 0 | 0 | 0 | 0 | 0 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 39 | 0 | 0 | 0 | 0 | 5 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 24 | 0 | 0 | 0 | 0 | 2 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 2 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 37 | 0 | 0 | 0 | 0 | 1 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 35 | 0 | 0 | 0 | 0 | 1 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 25 | 0 | 0 | 0 | 0 | 1 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 0 | 0 | 2 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 24 | 0 | 0 | 0 | 0 | 1 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 0 | 1 | 0 | 0 | 18 | 0 | 0 | 0 | 0 | 0 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 1 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 20 | 0 | 1 | 0 | 0 | 1 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 18 | 0 | 4 | 0 | 0 | 0 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 0 | 1 | 0 | 0 | 40 | 0 | 2 | 0 | 0 | 5 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 21 | 0 | 5 | 0 | 0 | 2 |
| 262（x 0.375〜0.438、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 12 | 0 | 4 | 0 | 0 | 2 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 32 | 0 | 3 | 0 | 0 | 3 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 0 | 2 | 0 | 0 | 34 | 0 | 7 | 0 | 0 | 2 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 22 | 0 | 4 | 0 | 0 | 2 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 6 | 0 | 6 | 0 | 0 | 1 |
| 267（x 0.688〜0.750、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 14 | 0 | 2 | 0 | 0 | 1 |
| 268（x 0.750〜0.813、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 6 | 0 | 9 | 0 | 0 | 4 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 9 | 0 | 4 | 0 | 0 | 0 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 0 |
| 274（x 0.125〜0.188、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 1 |
| 275（x 0.188〜0.250、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 2 |
| 276（x 0.250〜0.313、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 17 | 0 | 0 | 0 |
| 277（x 0.313〜0.375、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 2 |
| 278（x 0.375〜0.438、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 2 |
| 279（x 0.438〜0.500、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 3 |
| 280（x 0.500〜0.563、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 |
| 281（x 0.563〜0.625、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 2 |
| 282（x 0.625〜0.688、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 1 |
| 283（x 0.688〜0.750、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| 284（x 0.750〜0.813、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 |
| 285（x 0.813〜0.875、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 |
| 290（x 0.125〜0.188、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 3 |
| 291（x 0.188〜0.250、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| 292（x 0.250〜0.313、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 3 |
| 293（x 0.313〜0.375、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 294（x 0.375〜0.438、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 2 |
| 295（x 0.438〜0.500、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 296（x 0.500〜0.563、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 |
| 297（x 0.563〜0.625、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 1 |
| 298（x 0.625〜0.688、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 1 |
| 299（x 0.688〜0.750、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 2 |
| 300（x 0.750〜0.813、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 2 |
| 301（x 0.813〜0.875、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 |

### シード4242：経路ごとの件数（実行全体）

| 経路 | できた（件・起きた区画の数） | その場所の容量でできなかった（件・区画の数） |
| --- | --- | --- |
| 砂絵:稜線の共鳴 | 0（実走0件・未検証） | 0（実走0件・未検証） |
| 砂絵:押し出された記憶 | 51（24区画） | 15（1区画） |
| 潮珀（海の民が吐く） | 1092（105区画） | 0（実走0件・未検証） |
| 結節（深海結晶から浮かぶ） | 312（36区画） | 0（実走0件・未検証） |
| 世界の総数で止められた | 経路なし（構造確認 P0） | 経路なし（構造確認 P0） |

### シード4242：場所ごとの砂絵・結節の数（測定のみ）

| 項目 | 砂絵 | 潮珀結節 |
| --- | --- | --- |
| 1区画あたりの最多（全 Tick） | 5 | 17 |
| 世界の総数の最多（全 Tick。表示・測定のみ） | 5 | 309 |
| 世界の総数が従来の世界の上限以上だった Tick 数 | 0 | 717 |
| 終了時：ある区画の数／総数 | 0／0 | 47／102 |

### シード4242：100 Tick ごとの「区画あたりの数 → 区画の数」（500 Tick ごとと最後を表示）

| Tick | 砂絵 総数 | 砂絵の分布 | 結節 総数 | 結節の分布 |
| --- | --- | --- | --- | --- |
| 500 | 0 | なし | 291 | 1個:30区画、2個:23区画、3個:13区画、4個:7区画、5個:9区画、6個:5区画、7個:2区画、8個:2区画、9個:2区画、10個:1区画、15個:1区画 |
| 1000 | 0 | なし | 197 | 1個:33区画、2個:22区画、3個:10区画、4個:8区画、5個:2区画、6個:1区画、7個:1区画、11個:2区画、13個:1区画 |
| 1500 | 0 | なし | 137 | 1個:32区画、2個:19区画、3個:7区画、4個:2区画、5個:5区画、6個:1区画、7個:1区画 |
| 2000 | 0 | なし | 124 | 1個:22区画、2個:19区画、3個:6区画、4個:2区画、5個:3区画、6個:1区画、7個:1区画、10個:1区画 |
| 2500 | 0 | なし | 108 | 1個:32区画、2個:11区画、3個:4区画、4個:2区画、5個:2区画、7個:1区画、8個:1区画、9個:1区画 |
| 3000 | 0 | なし | 120 | 1個:35区画、2個:13区画、3個:7区画、4個:3区画、5個:1区画、6個:1区画、7個:1区画、8個:1区画 |
| 3500 | 0 | なし | 92 | 1個:31区画、2個:9区画、3個:6区画、4個:2区画、5個:2区画、7個:1区画 |
| 4000 | 0 | なし | 88 | 1個:23区画、2個:14区画、3個:5区画、4個:4区画、6個:1区画 |
| 4500 | 0 | なし | 97 | 1個:26区画、2個:8区画、3個:2区画、4個:1区画、5個:1区画、7個:3区画、9個:1区画、10個:1区画 |
| 5000 | 0 | なし | 108 | 1個:20区画、2個:16区画、3個:8区画、4個:4区画、5個:2区画、6個:1区画 |
| 5500 | 0 | なし | 117 | 1個:27区画、2個:17区画、3個:5区画、4個:2区画、5個:2区画、6個:2区画、11個:1区画 |
| 6000 | 0 | なし | 95 | 1個:36区画、2個:9区画、3個:3区画、4個:2区画、5個:2区画、7個:2区画 |
| 6500 | 0 | なし | 92 | 1個:24区画、2個:17区画、3個:5区画、4個:2区画、5個:1区画、6個:1区画 |
| 7000 | 0 | なし | 72 | 1個:27区画、2個:10区画、3個:4区画、4個:2区画、5個:1区画 |
| 7500 | 0 | なし | 90 | 1個:23区画、2個:15区画、3個:5区画、4個:3区画、10個:1区画 |
| 8000 | 0 | なし | 102 | 1個:22区画、2個:16区画、3個:1区画、4個:2区画、5個:3区画、6個:1区画、7個:1区画、9個:1区画 |

- 全標本（80回）の延べ：砂絵 なし
- 全標本の延べ：結節 1個:2137区画、2個:1132区画、3個:479区画、4個:237区画、5個:159区画、6個:87区画、7個:58区画、8個:33区画、9個:26区画、10個:16区画、11個:8区画、12個:2区画、13個:4区画、14個:3区画、15個:2区画、16個:3区画

### シード4242：区画ごと（件数があるか終了時に砂絵・結節がある区画。131区画）

| 場所 | 砂絵 描けた:稜線の共鳴 | 砂絵 描けた:押し出された記憶 | 砂絵 容量で描けなかった:稜線の共鳴 | 砂絵 容量で描けなかった:押し出された記憶 | 潮珀 吐けた | 潮珀 容量で吐けなかった | 結節 浮かんだ | 結節 容量で浮かばなかった | 終了時 砂絵 | 終了時 結節 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0（x 0.000〜0.063、y 0.000〜0.042） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 38（x 0.375〜0.438、y 0.083〜0.125） | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 102（x 0.375〜0.438、y 0.250〜0.292） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 104（x 0.500〜0.563、y 0.250〜0.292） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 134（x 0.375〜0.438、y 0.333〜0.375） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 144（x 0.000〜0.063、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 148（x 0.250〜0.313、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 149（x 0.313〜0.375、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 159（x 0.938〜1.000、y 0.375〜0.417） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 160（x 0.000〜0.063、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 161（x 0.063〜0.125、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 164（x 0.250〜0.313、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 165（x 0.313〜0.375、y 0.417〜0.458） | 0 | 1 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 166（x 0.375〜0.438、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 167（x 0.438〜0.500、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 169（x 0.563〜0.625、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 174（x 0.875〜0.938、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 175（x 0.938〜1.000、y 0.417〜0.458） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 176（x 0.000〜0.063、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 11 | 0 | 0 | 0 | 0 | 2 |
| 177（x 0.063〜0.125、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 178（x 0.125〜0.188、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 179（x 0.188〜0.250、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 180（x 0.250〜0.313、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 10 | 0 | 0 | 0 | 0 | 0 |
| 181（x 0.313〜0.375、y 0.458〜0.500） | 0 | 1 | 0 | 0 | 27 | 0 | 0 | 0 | 0 | 1 |
| 182（x 0.375〜0.438、y 0.458〜0.500） | 0 | 8 | 0 | 15 | 12 | 0 | 0 | 0 | 0 | 0 |
| 183（x 0.438〜0.500、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 2 |
| 184（x 0.500〜0.563、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 185（x 0.563〜0.625、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 0 |
| 186（x 0.625〜0.688、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 187（x 0.688〜0.750、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 188（x 0.750〜0.813、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 189（x 0.813〜0.875、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 190（x 0.875〜0.938、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 191（x 0.938〜1.000、y 0.458〜0.500） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 192（x 0.000〜0.063、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 193（x 0.063〜0.125、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 194（x 0.125〜0.188、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 195（x 0.188〜0.250、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 196（x 0.250〜0.313、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 197（x 0.313〜0.375、y 0.500〜0.542） | 0 | 1 | 0 | 0 | 17 | 0 | 0 | 0 | 0 | 0 |
| 198（x 0.375〜0.438、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 2 |
| 199（x 0.438〜0.500、y 0.500〜0.542） | 0 | 5 | 0 | 0 | 27 | 0 | 0 | 0 | 0 | 0 |
| 200（x 0.500〜0.563、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 20 | 0 | 0 | 0 | 0 | 3 |
| 201（x 0.563〜0.625、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 24 | 0 | 0 | 0 | 0 | 5 |
| 202（x 0.625〜0.688、y 0.500〜0.542） | 0 | 2 | 0 | 0 | 12 | 0 | 0 | 0 | 0 | 0 |
| 203（x 0.688〜0.750、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 1 |
| 204（x 0.750〜0.813、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 205（x 0.813〜0.875、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 206（x 0.875〜0.938、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 207（x 0.938〜1.000、y 0.500〜0.542） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 208（x 0.000〜0.063、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 209（x 0.063〜0.125、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 212（x 0.250〜0.313、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 213（x 0.313〜0.375、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 214（x 0.375〜0.438、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 0 | 0 | 0 |
| 215（x 0.438〜0.500、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 216（x 0.500〜0.563、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 217（x 0.563〜0.625、y 0.542〜0.583） | 0 | 1 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 2 |
| 218（x 0.625〜0.688、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 219（x 0.688〜0.750、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 220（x 0.750〜0.813、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 221（x 0.813〜0.875、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 222（x 0.875〜0.938、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 223（x 0.938〜1.000、y 0.542〜0.583） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 224（x 0.000〜0.063、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 1 |
| 225（x 0.063〜0.125、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 228（x 0.250〜0.313、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 229（x 0.313〜0.375、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 230（x 0.375〜0.438、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 231（x 0.438〜0.500、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 232（x 0.500〜0.563、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 7 | 0 | 0 | 0 | 0 | 0 |
| 233（x 0.563〜0.625、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 234（x 0.625〜0.688、y 0.583〜0.625） | 0 | 1 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 235（x 0.688〜0.750、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 0 |
| 239（x 0.938〜1.000、y 0.583〜0.625） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 240（x 0.000〜0.063、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 21 | 0 | 0 | 0 | 0 | 2 |
| 241（x 0.063〜0.125、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 0 |
| 242（x 0.125〜0.188、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 2 | 0 | 0 | 0 | 0 | 0 |
| 243（x 0.188〜0.250、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 244（x 0.250〜0.313、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 0 | 0 | 2 |
| 245（x 0.313〜0.375、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 52 | 0 | 0 | 0 | 0 | 1 |
| 246（x 0.375〜0.438、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 49 | 0 | 0 | 0 | 0 | 1 |
| 247（x 0.438〜0.500、y 0.625〜0.667） | 0 | 1 | 0 | 0 | 40 | 0 | 0 | 0 | 0 | 2 |
| 248（x 0.500〜0.563、y 0.625〜0.667） | 0 | 7 | 0 | 0 | 44 | 0 | 0 | 0 | 0 | 4 |
| 249（x 0.563〜0.625、y 0.625〜0.667） | 0 | 3 | 0 | 0 | 44 | 0 | 0 | 0 | 0 | 6 |
| 250（x 0.625〜0.688、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 18 | 0 | 0 | 0 | 0 | 2 |
| 251（x 0.688〜0.750、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 | 0 | 2 |
| 252（x 0.750〜0.813、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 | 0 | 0 |
| 253（x 0.813〜0.875、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 | 0 | 1 |
| 254（x 0.875〜0.938、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 255（x 0.938〜1.000、y 0.625〜0.667） | 0 | 0 | 0 | 0 | 8 | 0 | 0 | 0 | 0 | 0 |
| 256（x 0.000〜0.063、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 | 0 | 1 |
| 257（x 0.063〜0.125、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 1 |
| 258（x 0.125〜0.188、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 3 | 0 | 2 | 0 | 0 | 0 |
| 259（x 0.188〜0.250、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 8 | 0 | 4 | 0 | 0 | 1 |
| 260（x 0.250〜0.313、y 0.667〜0.708） | 0 | 1 | 0 | 0 | 25 | 0 | 7 | 0 | 0 | 1 |
| 261（x 0.313〜0.375、y 0.667〜0.708） | 0 | 2 | 0 | 0 | 50 | 0 | 8 | 0 | 0 | 2 |
| 262（x 0.375〜0.438、y 0.667〜0.708） | 0 | 3 | 0 | 0 | 55 | 0 | 7 | 0 | 0 | 1 |
| 263（x 0.438〜0.500、y 0.667〜0.708） | 0 | 1 | 0 | 0 | 41 | 0 | 2 | 0 | 0 | 2 |
| 264（x 0.500〜0.563、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 38 | 0 | 4 | 0 | 0 | 5 |
| 265（x 0.563〜0.625、y 0.667〜0.708） | 0 | 4 | 0 | 0 | 42 | 0 | 7 | 0 | 0 | 7 |
| 266（x 0.625〜0.688、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 23 | 0 | 10 | 0 | 0 | 9 |
| 267（x 0.688〜0.750、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 8 | 0 | 0 | 0 |
| 268（x 0.750〜0.813、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 8 | 0 | 3 | 0 | 0 | 0 |
| 269（x 0.813〜0.875、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 2 | 0 | 5 | 0 | 0 | 1 |
| 270（x 0.875〜0.938、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 | 0 | 0 |
| 271（x 0.938〜1.000、y 0.667〜0.708） | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 | 0 | 0 |
| 274（x 0.125〜0.188、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 | 0 |
| 275（x 0.188〜0.250、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 15 | 0 | 0 | 4 |
| 276（x 0.250〜0.313、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| 277（x 0.313〜0.375、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 2 |
| 278（x 0.375〜0.438、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 |
| 279（x 0.438〜0.500、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 16 | 0 | 0 | 1 |
| 280（x 0.500〜0.563、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 1 |
| 281（x 0.563〜0.625、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 19 | 0 | 0 | 5 |
| 282（x 0.625〜0.688、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 2 |
| 283（x 0.688〜0.750、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 1 |
| 284（x 0.750〜0.813、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 |
| 285（x 0.813〜0.875、y 0.708〜0.750） | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 0 |
| 290（x 0.125〜0.188、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 0 |
| 291（x 0.188〜0.250、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 14 | 0 | 0 | 2 |
| 292（x 0.250〜0.313、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 13 | 0 | 0 | 0 |
| 293（x 0.313〜0.375、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 294（x 0.375〜0.438、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 2 |
| 295（x 0.438〜0.500、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 1 |
| 296（x 0.500〜0.563、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 0 |
| 297（x 0.563〜0.625、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 12 | 0 | 0 | 2 |
| 298（x 0.625〜0.688、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 6 | 0 | 0 | 1 |
| 299（x 0.688〜0.750、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 9 | 0 | 0 | 0 |
| 300（x 0.750〜0.813、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 10 | 0 | 0 | 1 |
| 301（x 0.813〜0.875、y 0.750〜0.792） | 0 | 0 | 0 | 0 | 0 | 0 | 4 | 0 | 0 | 1 |

## 本人の作った・売った品の履歴（職→品の固定表の置き換え。2026-12-20 設計判断項目6）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「本人の品:」を除く）

- 「記録:作った:<品の欄>」：src/engine/WorkRounds.finishProduction（作った量が0より多い一巡りを作り終えた時）と WorkRounds.producedLot（一度に作り終えた品）から src/engine/OwnGoods.noteMadeGood。本人の ownGoods に（品の欄×巡りの技能）の1件を書く・足す。【実走】
- 「記録:売った:<品>」：src/engine/Trade.noteDeal（売り買いが成った時）と Trade.noteBarter（交換が成った時。2026-12-20 判断7から）から OwnGoods.noteSoldGood。売り手・交換で品を渡した側の ownGoods に（品の欄×その時の本人の職）の1件を書く・足す。対価の有無で区別しない。【実走】
- 「記録:交換で渡した:<品>」：上の「記録:売った」のうち Trade.noteBarter から数えた分（品を渡した側は <品>、食料を渡した側は food）。「記録:交換で食料が0（食料の側は数えない）」：noteBarter で移った食料が0だった件。測定のみ。【実走】
- 「見直し:履歴の品で見込みが決まった（人）」「見直し:履歴なし（どの働き方にも品を仮定しない）」「見直し:履歴の品で見込みが決まった働き方（件）」「見直し:うち今の職でない働き方（件）」：src/engine/JobAssignment.reviewJobs の見直しのたび（見直した人1人につき1回、noteReviewGoods）。priceHope と同じ OwnGoods.ownKindsUnder で、全職のうち本人がその働き方で作った・売った品のある職を数える。測定のみ。【実走】
- 「尋ねられた品:聞き手の履歴で作り手と決まった」「…（今の職と違う働き方）」「尋ねられた品:聞き手に履歴なし（作り手としない）」：src/engine/JobDemand.producerJob（tellWant から。尋ねた人に支払いの見込みがあり、言葉が通じた時）。聞き手本人の履歴（OwnGoods.ownWorkFor、職の働き方だけ）で決める。【実走】
- 「売れ残り:履歴の働き方の実績へ返した」「…（今の職と違う働き方）」「売れ残り:履歴なし（どの働き方の実績へも返さない）」：src/engine/Trade.processUnsold（本人の日の区切りで、今日売れず、売れる量が残っている品ごと）。【実走】
- 「売上:作った履歴の技能へ数えた」「…（今の職と違う働き方）」「売上:作った履歴なし（技能へ数えない）」：src/engine/Skills.noteSale（noteDeal から。運び売りの食料は従来どおり carry で、この欄には入らない）。売り手本人の作った記録（OwnGoods.ownWorkFor、作った記録だけ）。【実走】
- 固定表を読む経路が残っていないこと：構造確認 scripts/emergence/ownGoodsStructureCheck.ts（G0）。【構造確認】
- 終了時の要約（scripts/emergence/ownGoodsTrack.ts）：生きている社会の担い手（isSocialBeing）ごとの履歴の有無、品の欄ごとの件数・作った量・売れた回数、職の名と履歴の品の食い違い（基準 5357348 の JOB_PRODUCT の写しと比べる。写しは測定の比べる先だけで、src は読まない）。【実走・測定のみ】

### シード1000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 記録:作った:rawShiohaku | 83 |
| 記録:使った:rawShiohaku | 98 |
| 記録:売った:food | 567 |
| 記録:売った:rawShiohaku | 1 |
| 記録:作った（合計） | 83 |
| 記録:売った（合計） | 568 |
| 見直し:履歴の品で見込みが決まった（人） | 2331 |
| 見直し:履歴なし（どの働き方にも品を仮定しない） | 41047 |
| 見直し:履歴の品で見込みが決まった働き方（件） | 2416 |
| 見直し:うち今の職でない働き方（件） | 1700 |
| 尋ねられた品:聞き手の履歴で作り手と決まった | 17 |
| 尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方） | 11 |
| 尋ねられた品:聞き手に履歴なし（作り手としない） | 9748 |
| 売れ残り:履歴の働き方の実績へ返した | 25 |
| 売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方） | 226 |
| 売れ残り:履歴なし（どの働き方の実績へも返さない） | 2705 |
| 売上:作った履歴の技能へ数えた | 0（実走0件・未検証） |
| 売上:作った履歴の技能へ数えた（今の職と違う働き方） | 0（実走0件・未検証） |
| 売上:作った履歴なし（技能へ数えない） | 568 |
| 固定表を読む経路 | 経路なし（構造確認 G0） |

### シード1000：終了時の履歴（生きている社会の担い手）

| 種族 | 人数 | 履歴あり | 履歴なし（品なし） | 職あり | 職ありで履歴なし |
| --- | --- | --- | --- | --- | --- |
| abyssal | 71 | 0 | 71 | 18 | 18 |
| highlander | 23 | 7 | 16 | 2 | 2 |

| 項目 | 値 |
| --- | --- |
| 記録の件数（品の欄×働き方） | 7 |
| 作っただけ／売っただけ／両方 | 0／7／0 |
| 記録の働き方が今の職と違う件数 | 0 |
| 品の欄ごとの件数 | food:7 |
| 品の欄ごとの作った量 | food:0 |
| 品の欄ごとの売れた回数 | food:14 |

### シード1000：職の名と履歴の品の食い違い（終了時。基準の固定表の写しと比べる。測定のみ）

| 項目 | 人数 |
| --- | --- |
| 表に品のある職に就いている人 | 0 |
| うち表の品を一つも作った・売ったことがない（品なし扱い） | 0 |
| うち表にない品を作った・売ったことがある | 0 |
| 表に品のない職に就いていて履歴のある人 | 0 |
| 表にない品の内訳（職→品の欄：人数） | なし |

### シード2000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 記録:作った:rawShiohaku | 78 |
| 記録:使った:rawShiohaku | 60 |
| 記録:売った:food | 237 |
| 記録:作った（合計） | 78 |
| 記録:売った（合計） | 237 |
| 見直し:履歴の品で見込みが決まった（人） | 1625 |
| 見直し:履歴なし（どの働き方にも品を仮定しない） | 41561 |
| 見直し:履歴の品で見込みが決まった働き方（件） | 1656 |
| 見直し:うち今の職でない働き方（件） | 1238 |
| 尋ねられた品:聞き手の履歴で作り手と決まった | 9 |
| 尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方） | 7 |
| 尋ねられた品:聞き手に履歴なし（作り手としない） | 5947 |
| 売れ残り:履歴の働き方の実績へ返した | 9 |
| 売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方） | 248 |
| 売れ残り:履歴なし（どの働き方の実績へも返さない） | 2595 |
| 売上:作った履歴の技能へ数えた | 0（実走0件・未検証） |
| 売上:作った履歴の技能へ数えた（今の職と違う働き方） | 0（実走0件・未検証） |
| 売上:作った履歴なし（技能へ数えない） | 237 |
| 固定表を読む経路 | 経路なし（構造確認 G0） |

### シード2000：終了時の履歴（生きている社会の担い手）

| 種族 | 人数 | 履歴あり | 履歴なし（品なし） | 職あり | 職ありで履歴なし |
| --- | --- | --- | --- | --- | --- |
| abyssal | 70 | 2 | 68 | 20 | 18 |
| highlander | 23 | 8 | 15 | 4 | 3 |

| 項目 | 値 |
| --- | --- |
| 記録の件数（品の欄×働き方） | 10 |
| 作っただけ／売っただけ／両方 | 1／9／0 |
| 記録の働き方が今の職と違う件数 | 6 |
| 品の欄ごとの件数 | rawShiohaku:2、food:8 |
| 品の欄ごとの作った量 | rawShiohaku:4、food:0 |
| 品の欄ごとの売れた回数 | rawShiohaku:0、food:14 |

### シード2000：職の名と履歴の品の食い違い（終了時。基準の固定表の写しと比べる。測定のみ）

| 項目 | 人数 |
| --- | --- |
| 表に品のある職に就いている人 | 0 |
| うち表の品を一つも作った・売ったことがない（品なし扱い） | 0 |
| うち表にない品を作った・売ったことがある | 0 |
| 表に品のない職に就いていて履歴のある人 | 3 |
| 表にない品の内訳（職→品の欄：人数） | なし |

### シード3000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 記録:作った:rawShiohaku | 87 |
| 記録:使った:rawShiohaku | 101 |
| 記録:売った:food | 663 |
| 記録:作った（合計） | 87 |
| 記録:売った（合計） | 663 |
| 見直し:履歴の品で見込みが決まった（人） | 3099 |
| 見直し:履歴なし（どの働き方にも品を仮定しない） | 40324 |
| 見直し:履歴の品で見込みが決まった働き方（件） | 3199 |
| 見直し:うち今の職でない働き方（件） | 2099 |
| 尋ねられた品:聞き手の履歴で作り手と決まった | 50 |
| 尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方） | 25 |
| 尋ねられた品:聞き手に履歴なし（作り手としない） | 8806 |
| 売れ残り:履歴の働き方の実績へ返した | 31 |
| 売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方） | 256 |
| 売れ残り:履歴なし（どの働き方の実績へも返さない） | 2772 |
| 売上:作った履歴の技能へ数えた | 0（実走0件・未検証） |
| 売上:作った履歴の技能へ数えた（今の職と違う働き方） | 0（実走0件・未検証） |
| 売上:作った履歴なし（技能へ数えない） | 663 |
| 固定表を読む経路 | 経路なし（構造確認 G0） |

### シード3000：終了時の履歴（生きている社会の担い手）

| 種族 | 人数 | 履歴あり | 履歴なし（品なし） | 職あり | 職ありで履歴なし |
| --- | --- | --- | --- | --- | --- |
| abyssal | 74 | 3 | 71 | 20 | 20 |
| highlander | 22 | 7 | 15 | 4 | 3 |

| 項目 | 値 |
| --- | --- |
| 記録の件数（品の欄×働き方） | 10 |
| 作っただけ／売っただけ／両方 | 0／10／0 |
| 記録の働き方が今の職と違う件数 | 3 |
| 品の欄ごとの件数 | food:10 |
| 品の欄ごとの作った量 | food:0 |
| 品の欄ごとの売れた回数 | food:13 |

### シード3000：職の名と履歴の品の食い違い（終了時。基準の固定表の写しと比べる。測定のみ）

| 項目 | 人数 |
| --- | --- |
| 表に品のある職に就いている人 | 2 |
| うち表の品を一つも作った・売ったことがない（品なし扱い） | 2 |
| うち表にない品を作った・売ったことがある | 0 |
| 表に品のない職に就いていて履歴のある人 | 1 |
| 表にない品の内訳（職→品の欄：人数） | なし |

### シード4242：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 記録:作った:rawShiohaku | 84 |
| 記録:使った:rawShiohaku | 78 |
| 記録:売った:food | 435 |
| 記録:作った（合計） | 84 |
| 記録:売った（合計） | 435 |
| 見直し:履歴の品で見込みが決まった（人） | 1867 |
| 見直し:履歴なし（どの働き方にも品を仮定しない） | 41614 |
| 見直し:履歴の品で見込みが決まった働き方（件） | 1959 |
| 見直し:うち今の職でない働き方（件） | 1417 |
| 尋ねられた品:聞き手の履歴で作り手と決まった | 4 |
| 尋ねられた品:聞き手の履歴で作り手と決まった（今の職と違う働き方） | 2 |
| 尋ねられた品:聞き手に履歴なし（作り手としない） | 7197 |
| 売れ残り:履歴の働き方の実績へ返した | 20 |
| 売れ残り:履歴の働き方の実績へ返した（今の職と違う働き方） | 267 |
| 売れ残り:履歴なし（どの働き方の実績へも返さない） | 2453 |
| 売上:作った履歴の技能へ数えた | 0（実走0件・未検証） |
| 売上:作った履歴の技能へ数えた（今の職と違う働き方） | 0（実走0件・未検証） |
| 売上:作った履歴なし（技能へ数えない） | 435 |
| 固定表を読む経路 | 経路なし（構造確認 G0） |

### シード4242：終了時の履歴（生きている社会の担い手）

| 種族 | 人数 | 履歴あり | 履歴なし（品なし） | 職あり | 職ありで履歴なし |
| --- | --- | --- | --- | --- | --- |
| abyssal | 74 | 2 | 72 | 18 | 16 |
| highlander | 23 | 5 | 18 | 7 | 5 |

| 項目 | 値 |
| --- | --- |
| 記録の件数（品の欄×働き方） | 7 |
| 作っただけ／売っただけ／両方 | 1／6／0 |
| 記録の働き方が今の職と違う件数 | 3 |
| 品の欄ごとの件数 | food:6、rawShiohaku:1 |
| 品の欄ごとの作った量 | food:0、rawShiohaku:3.29 |
| 品の欄ごとの売れた回数 | food:8、rawShiohaku:0 |

### シード4242：職の名と履歴の品の食い違い（終了時。基準の固定表の写しと比べる。測定のみ）

| 項目 | 人数 |
| --- | --- |
| 表に品のある職に就いている人 | 1 |
| うち表の品を一つも作った・売ったことがない（品なし扱い） | 1 |
| うち表にない品を作った・売ったことがある | 0 |
| 表に品のない職に就いていて履歴のある人 | 4 |
| 表にない品の内訳（職→品の欄：人数） | なし |

## 親から子への手渡し（2026-12-20 設計判断項目7）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「手渡し:」を除く）

- すべて src/engine/ParentHandOff.ts。processParentHandOff（SimulationEngine の毎ティック、processClothingCare の直後・processMissions の前）が、衣の世話と同じ位相（id % CARE_INTERVAL）の社会の担い手の親ごとに parentHandOff を呼ぶ。【実走】
- 「見直し:子のいる親（延べ）」：位相の合う親のうち、子（子の motherId・fatherId が親の id）が1人以上いる親。「見直し:子を見た（延べ）」：その子1人ごと（社会の担い手の子だけ）
- 「知覚外:…」：親が子を知覚していない（InterpreterSense.perceivesPerson が偽）。子の不足は読まない
- 「不足なし:…」：知覚した子に手袋の不足（手袋を着けておらず手元の細工物が1未満）がない。2026-12-21 判断8から、見直しでは塩貨を扱わない（塩貨は子の声から。下の節）
- 「試み:<品>」：知覚した子にその品の不足があった（品ごと）。試み＝不在＋確保分不足＋成立
- 「不在:<品>」：子が親から AT_VENUE_M（Venues.isAt）の外。「確保分不足:手袋」：親の手元の細工物（larder.wares）が1未満
- 「声なしで渡った塩貨（件）」：ParentHandOff.recordHandOff が塩貨の記録を、子の声の経路（ChildVoiceHandOff が viaVoice=true で呼ぶ）以外から受けた件数。【実走】
- 「成立:<品>（件）」「成立:塩貨（量）」：渡した。「保存:<品>:親の減少（計）」「…子の増加（計）」：移転の直前・直後の親と子の持ち分の差（塩貨は wealth、手袋は手元の細工物＋着けた手袋の数）。「…合わない（件）」：差が1e-9を超えた件数
- 「親子でない相手（渡さない）」：parentHandOff に渡された一覧に本人の子でない人がいた（実走の processParentHandOff は本人の子だけを渡すので、構造確認でだけ増える）
- 出生時に自動で何も移らないこと：構造確認 scripts/emergence/handOffStructureCheck.ts（H0・H1）。【構造確認】
- 終了時の記録（scripts/emergence/handOffTrack.ts）：終了時に生きている人の handOffs。亡くなった人の記録はその人と共に消える。【実走・測定のみ】

### シード1000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 見直し:子のいる親（延べ） | 2773 |
| 見直し:子を見た（延べ） | 1705 |
| 知覚外:親が子を知覚していない（不足は読まない。渡らない） | 1692 |
| 不足なし:知覚した子に手袋の不足がない | 0（実走0件・未検証） |
| 試み:手袋 | 13 |
| 不在:手袋（子が AT_VENUE_M の外。渡らない） | 13 |
| 確保分不足:手袋（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない） | 0（実走0件・未検証） |
| 成立:手袋（件） | 0（実走0件・未検証） |
| 保存:手袋:親の減少（計） | 0（実走0件・未検証） |
| 保存:手袋:子の増加（計） | 0（実走0件・未検証） |
| 保存:手袋:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| 親子でない相手（渡さない） | 0（実走0件・未検証） |
| 声なしで渡った塩貨（件） | 0（実走0件・未検証） |
| 声:声を上げた（件）:成人した子 | 5813 |
| 声:親に届かなかった（親ごと。渡らない） | 512 |
| 声:子が助けを求めた（生きている親あり。件）:成人した子 | 512 |
| 声:声を上げた（件）:未成年の子 | 1 |

### シード1000：終了時に生きている人の手渡しの記録

| 項目 | 値 |
| --- | --- |
| 渡した記録のある人 | 0 |
| 受けた記録のある人 | 0 |
| 記録 | なし |

### シード2000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 見直し:子のいる親（延べ） | 2892 |
| 見直し:子を見た（延べ） | 1798 |
| 知覚外:親が子を知覚していない（不足は読まない。渡らない） | 1796 |
| 不足なし:知覚した子に手袋の不足がない | 0（実走0件・未検証） |
| 試み:手袋 | 2 |
| 不在:手袋（子が AT_VENUE_M の外。渡らない） | 2 |
| 確保分不足:手袋（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない） | 0（実走0件・未検証） |
| 成立:手袋（件） | 0（実走0件・未検証） |
| 保存:手袋:親の減少（計） | 0（実走0件・未検証） |
| 保存:手袋:子の増加（計） | 0（実走0件・未検証） |
| 保存:手袋:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| 親子でない相手（渡さない） | 0（実走0件・未検証） |
| 声なしで渡った塩貨（件） | 0（実走0件・未検証） |
| 声:声を上げた（件）:成人した子 | 5821 |
| 声:親に届かなかった（親ごと。渡らない） | 536 |
| 声:子が助けを求めた（生きている親あり。件）:成人した子 | 536 |
| 声:声を上げた（件）:未成年の子 | 5 |

### シード2000：終了時に生きている人の手渡しの記録

| 項目 | 値 |
| --- | --- |
| 渡した記録のある人 | 0 |
| 受けた記録のある人 | 0 |
| 記録 | なし |

### シード3000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 見直し:子のいる親（延べ） | 3044 |
| 見直し:子を見た（延べ） | 1925 |
| 知覚外:親が子を知覚していない（不足は読まない。渡らない） | 1919 |
| 不足なし:知覚した子に手袋の不足がない | 0（実走0件・未検証） |
| 試み:手袋 | 6 |
| 不在:手袋（子が AT_VENUE_M の外。渡らない） | 6 |
| 確保分不足:手袋（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない） | 0（実走0件・未検証） |
| 成立:手袋（件） | 0（実走0件・未検証） |
| 保存:手袋:親の減少（計） | 0（実走0件・未検証） |
| 保存:手袋:子の増加（計） | 0（実走0件・未検証） |
| 保存:手袋:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| 親子でない相手（渡さない） | 0（実走0件・未検証） |
| 声なしで渡った塩貨（件） | 0（実走0件・未検証） |
| 声:声を上げた（件）:成人した子 | 5908 |
| 声:親に届かなかった（親ごと。渡らない） | 585 |
| 声:子が助けを求めた（生きている親あり。件）:成人した子 | 585 |
| 声:声を上げた（件）:未成年の子 | 10 |

### シード3000：終了時に生きている人の手渡しの記録

| 項目 | 値 |
| --- | --- |
| 渡した記録のある人 | 0 |
| 受けた記録のある人 | 0 |
| 記録 | なし |

### シード4242：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 見直し:子のいる親（延べ） | 2964 |
| 見直し:子を見た（延べ） | 1796 |
| 知覚外:親が子を知覚していない（不足は読まない。渡らない） | 1790 |
| 不足なし:知覚した子に手袋の不足がない | 0（実走0件・未検証） |
| 試み:手袋 | 6 |
| 不在:手袋（子が AT_VENUE_M の外。渡らない） | 6 |
| 確保分不足:手袋（手元に余りの細工物がない。身に着けた手袋は手放さない。渡らない） | 0（実走0件・未検証） |
| 成立:手袋（件） | 0（実走0件・未検証） |
| 保存:手袋:親の減少（計） | 0（実走0件・未検証） |
| 保存:手袋:子の増加（計） | 0（実走0件・未検証） |
| 保存:手袋:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| 親子でない相手（渡さない） | 0（実走0件・未検証） |
| 声なしで渡った塩貨（件） | 0（実走0件・未検証） |
| 声:声を上げた（件）:成人した子 | 5894 |
| 声:親に届かなかった（親ごと。渡らない） | 542 |
| 声:子が助けを求めた（生きている親あり。件）:成人した子 | 542 |
| 声:声を上げた（件）:未成年の子 | 3 |

### シード4242：終了時に生きている人の手渡しの記録

| 項目 | 値 |
| --- | --- |
| 渡した記録のある人 | 0 |
| 受けた記録のある人 | 0 |
| 記録 | なし |

## 子の声からの塩貨の手渡し（判断8 候補B・判断10）と usesRaw（判断14）（2026-12-21）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま

- 「手渡し:声:声を上げた（件）:<区分>」：src/engine/MissionSystem.callForHelp が broadcastSos（骨笛の助けを求める声）を発した直後、および ChildVoice.processChildVoices（2026-12-21 判断15：未成年の子が飢えで上げる声）が broadcastSos の後に呼ぶ ChildVoiceHandOff.answerChildVoice の入口（声を上げた社会の担い手1人につき1回。親の有無を問わない）。「…子が助けを求めた（生きている親あり。件）:<区分>」：そのうち、生きている社会の担い手の親（motherId・fatherId）が1人以上いた件。区分は age/maxAge と FERTILE_START_RATIO の比較（測定の区分だけ。判断に使わない）。callForHelp は MissionSystem の課題が行き詰まった大人だけが通る（既存）。processChildVoices は自分で食料を買わない社会の担い手（未成年の子）だけが通る。【実走】
- 「…親に届かなかった（親ごと。渡らない）」：声を上げた子の親（motherId・fatherId）で、broadcastSos の聞き手（意味が取れた者）に入っていない親ごと。「…親が聞き取った（親ごと）」：聞き手に入った親ごと。【実走】
- 「…聞き取ったが親が子を知覚していない（渡らない）」：聞き取った親で InterpreterSense.perceivesPerson(親, 子) が偽。「…不在」：Venues.isAt が偽。「…確保分不足」：親の手持ち−ParentHandOff.coinKeepOf が0以下。【実走】
- 「…成立（件）:<区分>」「…成立（量）」：親の余りの全部を子へ移した。「…保存:…」：移転の直前・直後の親と子の wealth の差。【実走】
- （2026-12-21 判断16）以前の欄「…既存の応え手として親が need を分けた（件）」は、応え手を VoiceResponder へ置き換えたので無くした。応え手に親が選ばれた件は「応え手:応答:応え手が呼び手の親（件）」（下の節）。
- 「手渡し:声なしで渡った塩貨（件）」：ParentHandOff.recordHandOff が塩貨の記録を viaVoice=false で受けた件（構造上 0）。【実走】
- 内部の買い課題を読む経路の残り：ParentHandOff・ChildVoiceHandOff に c.mission・coinShortOf を読む行がないこと（scripts/emergence/childVoiceRawStructureCheck.ts V0）。【構造確認】
- 「本人の品:記録:使った:<原料>」：OwnGoods.noteUsedGood（OwnedStock.useOwn で本人の仕事に原料を使った時、Medicine の治療で薬草を使った時）。「…使い残して戻した:reeds」：武具師が使わなかったアシを手元へ戻した時の差し引き。【実走】
- 本人の履歴を読んだ回数（result.ownRawReads）：OwnRawUse.usesOwnRaw（Trade.sellable の原料の欄から。今の職で使った記録があれば「記録あり」、なければ「記録なし（該当なし）」）の呼び出しごと。sellable は世界の状態を受け取らないので、モジュールの集計に数え runOne が終了時に読む。【実走】
- 「本人の品:原料を使う:他人:<場所>:知覚した相手を読んだ:<使う|使わない>」「…:知覚していない相手（読まない）」：OwnRawUse.seenUsesRaw の呼び出しごと（原料の種類ごと）。場所は「交換の相手」（Trade.accepts、barterForFood から）・「売り込みの相手」（Trade.offerHeldRaw）・「職の見直しで見た人」（JobDemand.seenJobSignals）。【実走】
- 固定表の読み手の残り・他人を知覚なしで読む経路の残り：childVoiceRawStructureCheck.ts U0。【構造確認】

### シード1000：子の声からの塩貨の手渡し（実行全体）

| 欄（接頭辞「手渡し:声:」） | 件数・量 |
| --- | --- |
| 声を上げた（件）:成人した子 | 5813 |
| 声を上げた（件）:未成年の子 | 1 |
| 子が助けを求めた（生きている親あり。件）:成人した子 | 512 |
| 子が助けを求めた（生きている親あり。件）:未成年の子 | 0（実走0件・未検証） |
| 親に届かなかった（親ごと。渡らない） | 512 |
| 親が聞き取った（親ごと） | 0（実走0件・未検証） |
| 聞き取ったが親が子を知覚していない（渡らない） | 0（実走0件・未検証） |
| 不在（子が AT_VENUE_M の外。渡らない） | 0（実走0件・未検証） |
| 確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない） | 0（実走0件・未検証） |
| 成立（件）:成人した子 | 0（実走0件・未検証） |
| 成立（件）:未成年の子 | 0（実走0件・未検証） |
| 成立（量） | 0（実走0件・未検証） |
| 保存:親の減少（計） | 0（実走0件・未検証） |
| 保存:子の増加（計） | 0（実走0件・未検証） |
| 保存:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| （手渡し:）声なしで渡った塩貨（件） | 0 |

### シード1000：usesRaw（実行全体）

| 欄 | 件数 |
| --- | --- |
| 本人の履歴を読んだ:今の職で使った記録あり | 243 |
| 本人の履歴を読んだ:記録なし（該当なし） | 114639 |
| 記録:使った:rawShiohaku | 98 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使う | 3 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使わない | 189 |
| 原料を使う:他人:売り込みの相手:知覚していない相手（読まない） | 1043 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使う | 1265 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使わない | 564350 |
| 原料を使う:他人:職の見直しで見た人:知覚していない相手（読まない） | 7930 |
| 固定表の読み手・他人を知覚なしで読む経路 | 経路なし（構造確認 U0） |

### シード2000：子の声からの塩貨の手渡し（実行全体）

| 欄（接頭辞「手渡し:声:」） | 件数・量 |
| --- | --- |
| 声を上げた（件）:成人した子 | 5821 |
| 声を上げた（件）:未成年の子 | 5 |
| 子が助けを求めた（生きている親あり。件）:成人した子 | 536 |
| 子が助けを求めた（生きている親あり。件）:未成年の子 | 0（実走0件・未検証） |
| 親に届かなかった（親ごと。渡らない） | 536 |
| 親が聞き取った（親ごと） | 0（実走0件・未検証） |
| 聞き取ったが親が子を知覚していない（渡らない） | 0（実走0件・未検証） |
| 不在（子が AT_VENUE_M の外。渡らない） | 0（実走0件・未検証） |
| 確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない） | 0（実走0件・未検証） |
| 成立（件）:成人した子 | 0（実走0件・未検証） |
| 成立（件）:未成年の子 | 0（実走0件・未検証） |
| 成立（量） | 0（実走0件・未検証） |
| 保存:親の減少（計） | 0（実走0件・未検証） |
| 保存:子の増加（計） | 0（実走0件・未検証） |
| 保存:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| （手渡し:）声なしで渡った塩貨（件） | 0 |

### シード2000：usesRaw（実行全体）

| 欄 | 件数 |
| --- | --- |
| 本人の履歴を読んだ:今の職で使った記録あり | 135 |
| 本人の履歴を読んだ:記録なし（該当なし） | 114247 |
| 記録:使った:rawShiohaku | 60 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使う | 1 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使わない | 259 |
| 原料を使う:他人:売り込みの相手:知覚していない相手（読まない） | 783 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使う | 710 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使わない | 584590 |
| 原料を使う:他人:職の見直しで見た人:知覚していない相手（読まない） | 6285 |
| 固定表の読み手・他人を知覚なしで読む経路 | 経路なし（構造確認 U0） |

### シード3000：子の声からの塩貨の手渡し（実行全体）

| 欄（接頭辞「手渡し:声:」） | 件数・量 |
| --- | --- |
| 声を上げた（件）:成人した子 | 5908 |
| 声を上げた（件）:未成年の子 | 10 |
| 子が助けを求めた（生きている親あり。件）:成人した子 | 585 |
| 子が助けを求めた（生きている親あり。件）:未成年の子 | 0（実走0件・未検証） |
| 親に届かなかった（親ごと。渡らない） | 585 |
| 親が聞き取った（親ごと） | 0（実走0件・未検証） |
| 聞き取ったが親が子を知覚していない（渡らない） | 0（実走0件・未検証） |
| 不在（子が AT_VENUE_M の外。渡らない） | 0（実走0件・未検証） |
| 確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない） | 0（実走0件・未検証） |
| 成立（件）:成人した子 | 0（実走0件・未検証） |
| 成立（件）:未成年の子 | 0（実走0件・未検証） |
| 成立（量） | 0（実走0件・未検証） |
| 保存:親の減少（計） | 0（実走0件・未検証） |
| 保存:子の増加（計） | 0（実走0件・未検証） |
| 保存:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| （手渡し:）声なしで渡った塩貨（件） | 0 |

### シード3000：usesRaw（実行全体）

| 欄 | 件数 |
| --- | --- |
| 本人の履歴を読んだ:今の職で使った記録あり | 231 |
| 本人の履歴を読んだ:記録なし（該当なし） | 115114 |
| 記録:使った:rawShiohaku | 101 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使わない | 76 |
| 原料を使う:他人:売り込みの相手:知覚していない相手（読まない） | 256 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使う | 1079 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使わない | 532631 |
| 原料を使う:他人:職の見直しで見た人:知覚していない相手（読まない） | 5040 |
| 固定表の読み手・他人を知覚なしで読む経路 | 経路なし（構造確認 U0） |

### シード4242：子の声からの塩貨の手渡し（実行全体）

| 欄（接頭辞「手渡し:声:」） | 件数・量 |
| --- | --- |
| 声を上げた（件）:成人した子 | 5894 |
| 声を上げた（件）:未成年の子 | 3 |
| 子が助けを求めた（生きている親あり。件）:成人した子 | 542 |
| 子が助けを求めた（生きている親あり。件）:未成年の子 | 0（実走0件・未検証） |
| 親に届かなかった（親ごと。渡らない） | 542 |
| 親が聞き取った（親ごと） | 0（実走0件・未検証） |
| 聞き取ったが親が子を知覚していない（渡らない） | 0（実走0件・未検証） |
| 不在（子が AT_VENUE_M の外。渡らない） | 0（実走0件・未検証） |
| 確保分不足（親の手持ちが本人と扶養分の確保に届かない。渡らない） | 0（実走0件・未検証） |
| 成立（件）:成人した子 | 0（実走0件・未検証） |
| 成立（件）:未成年の子 | 0（実走0件・未検証） |
| 成立（量） | 0（実走0件・未検証） |
| 保存:親の減少（計） | 0（実走0件・未検証） |
| 保存:子の増加（計） | 0（実走0件・未検証） |
| 保存:親の減少と子の増加が合わない（件） | 0（実走0件・未検証） |
| （手渡し:）声なしで渡った塩貨（件） | 0 |

### シード4242：usesRaw（実行全体）

| 欄 | 件数 |
| --- | --- |
| 本人の履歴を読んだ:今の職で使った記録あり | 183 |
| 本人の履歴を読んだ:記録なし（該当なし） | 115034 |
| 記録:使った:rawShiohaku | 78 |
| 原料を使う:他人:売り込みの相手:知覚した相手を読んだ:使わない | 74 |
| 原料を使う:他人:売り込みの相手:知覚していない相手（読まない） | 347 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使う | 833 |
| 原料を使う:他人:職の見直しで見た人:知覚した相手を読んだ:使わない | 577877 |
| 原料を使う:他人:職の見直しで見た人:知覚していない相手（読まない） | 3620 |
| 固定表の読み手・他人を知覚なしで読む経路 | 経路なし（構造確認 U0） |

## 未成年の子の声（判断15）と声への応え手の置き換え（判断16）（2026-12-21）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま

- 「声:子:飢えで声を上げた（件）」：src/engine/ChildVoice.processChildVoices（SimulationEngine で processParentHandOff の直後・processMissions の前に毎ティック）。自分で食料を買わない社会の担い手（FoodMarket.purchasedFoodShare＝0）が、食料値 < STARVING_SATIETY で、この飢えの間にまだ声を上げていない時に broadcastSos を発した件。【実走】
- 「声:子:聞き取った人（人数の計）」「…誰にも聞き取られなかった（件）」：その broadcastSos の戻り（意味の取れた聞き手）の人数の計と、0人だった件。【実走】
- 「声:子:声から塩貨が渡った（件。親の数ではなく声の数）」：その声の後の ChildVoiceHandOff.answerChildVoice が1人以上の親から渡した件。親ごとの内訳・未成年／成人の区分は「手渡し:声:」の表。【実走】
- 「応え手:聞き手（延べ）」：MissionSystem.callForHelp（大人の課題の声）から呼ぶ VoiceResponder.answerVoice で、声を聞き取った社会の担い手1人ごと。「…余りなし」：手持ち−ParentHandOff.coinKeepOf ≤ 0。「…呼び手の推量なし」：WInference.guessOf(応え手, 呼び手) が無い。「…推量の斥力が勝る」：wForce(応え手の W, 推量) の push > pull。【実走】
- 「応え手:応答（件）」「…応答（量）」：応え手が選ばれ、余りの全部を呼び手へ移した件と量。「…応答:応え手が呼び手の親（件）」：そのうち応え手が呼び手の motherId・fatherId。「…保存:…合わない」：移転前後の差の不一致（構造上0）。【実走】
- 呼び手の内部を読む経路の残り：VoiceResponder と callForHelp の応え手の部分に、呼び手の課題・目標額・不足（need）・本物の W・内部の状態を読む行がないこと（scripts/emergence/childVoiceResponderStructureCheck.ts R0）。実走で数える場所はない（読む行がない）。【構造確認】

### シード1000：未成年の子の声（実行全体）

| 欄（接頭辞「声:子:」） | 件数 |
| --- | --- |
| 飢えで声を上げた（件） | 1 |
| 聞き取った人（人数の計） | 0（実走0件・未検証） |
| 誰にも聞き取られなかった（件） | 1 |
| 声から塩貨が渡った（件。親の数ではなく声の数） | 0（実走0件・未検証） |

### シード1000：声への応え手（実行全体）

| 欄（接頭辞「応え手:」） | 件数・量 |
| --- | --- |
| 聞き手（延べ） | 4175 |
| 聞き手:余りなし（応えない） | 4164 |
| 聞き手:呼び手の推量なし（引力0。応えない） | 5 |
| 聞き手:推量の斥力が勝る（応えない） | 0（実走0件・未検証） |
| 応答（件） | 6 |
| 応答（量） | 3.4577 |
| 応答:応え手が呼び手の親（件） | 0（実走0件・未検証） |
| 保存:応え手の減少と呼び手の増加が合わない（件） | 0（実走0件・未検証） |
| 呼び手の内部を読む経路の残り | 0（構造確認 R0。実走で数える場所はない） |

### シード2000：未成年の子の声（実行全体）

| 欄（接頭辞「声:子:」） | 件数 |
| --- | --- |
| 飢えで声を上げた（件） | 5 |
| 聞き取った人（人数の計） | 1 |
| 誰にも聞き取られなかった（件） | 4 |
| 声から塩貨が渡った（件。親の数ではなく声の数） | 0（実走0件・未検証） |

### シード2000：声への応え手（実行全体）

| 欄（接頭辞「応え手:」） | 件数・量 |
| --- | --- |
| 聞き手（延べ） | 4202 |
| 聞き手:余りなし（応えない） | 4184 |
| 聞き手:呼び手の推量なし（引力0。応えない） | 9 |
| 聞き手:推量の斥力が勝る（応えない） | 0（実走0件・未検証） |
| 応答（件） | 9 |
| 応答（量） | 3.8620 |
| 応答:応え手が呼び手の親（件） | 0（実走0件・未検証） |
| 保存:応え手の減少と呼び手の増加が合わない（件） | 0（実走0件・未検証） |
| 呼び手の内部を読む経路の残り | 0（構造確認 R0。実走で数える場所はない） |

### シード3000：未成年の子の声（実行全体）

| 欄（接頭辞「声:子:」） | 件数 |
| --- | --- |
| 飢えで声を上げた（件） | 10 |
| 聞き取った人（人数の計） | 9 |
| 誰にも聞き取られなかった（件） | 4 |
| 声から塩貨が渡った（件。親の数ではなく声の数） | 0（実走0件・未検証） |

### シード3000：声への応え手（実行全体）

| 欄（接頭辞「応え手:」） | 件数・量 |
| --- | --- |
| 聞き手（延べ） | 3842 |
| 聞き手:余りなし（応えない） | 3827 |
| 聞き手:呼び手の推量なし（引力0。応えない） | 6 |
| 聞き手:推量の斥力が勝る（応えない） | 0（実走0件・未検証） |
| 応答（件） | 9 |
| 応答（量） | 4.7935 |
| 応答:応え手が呼び手の親（件） | 0（実走0件・未検証） |
| 保存:応え手の減少と呼び手の増加が合わない（件） | 0（実走0件・未検証） |
| 呼び手の内部を読む経路の残り | 0（構造確認 R0。実走で数える場所はない） |

### シード4242：未成年の子の声（実行全体）

| 欄（接頭辞「声:子:」） | 件数 |
| --- | --- |
| 飢えで声を上げた（件） | 3 |
| 聞き取った人（人数の計） | 4 |
| 誰にも聞き取られなかった（件） | 0（実走0件・未検証） |
| 声から塩貨が渡った（件。親の数ではなく声の数） | 0（実走0件・未検証） |

### シード4242：声への応え手（実行全体）

| 欄（接頭辞「応え手:」） | 件数・量 |
| --- | --- |
| 聞き手（延べ） | 4319 |
| 聞き手:余りなし（応えない） | 4300 |
| 聞き手:呼び手の推量なし（引力0。応えない） | 8 |
| 聞き手:推量の斥力が勝る（応えない） | 0（実走0件・未検証） |
| 応答（件） | 11 |
| 応答（量） | 6.9499 |
| 応答:応え手が呼び手の親（件） | 0（実走0件・未検証） |
| 保存:応え手の減少と呼び手の増加が合わない（件） | 0（実走0件・未検証） |
| 呼び手の内部を読む経路の残り | 0（構造確認 R0。実走で数える場所はない） |

## 海・山の民の現れ方の元を親の記録に（判断19 (b)、2026-12-21）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「元の記録:」を除く）

- 「現れた（件）:経路:種族」：src/engine/NativeOrigin.recordOrigin が呼ばれた件。呼ぶ場所：創世＝SimulationEngine.initSimulation の第一世代、再出現＝FateAndMortalityProcessor.processLifeCycleAndFates（accumulateRebirth が立ち、死んだ個体の枠を置き換えた時）、原型＝WorldLifecycleProcesses.processPlaceGeneration の山の民、湧き＝同じ関数の海の民。【実走】
- 「記録あり（件）:経路:種族:母|父:元の種族 X」：元の個体が渡され、その性別の側（motherId か fatherId の片方だけ）に元の id を書いた件。「記録あり・未成年で現れた（件）」：そのうち書いた時点で age/maxAge < FERTILE_START_RATIO。【実走】
- 「記録なし（件）:経路:種族:理由」：元の個体が渡されなかった件（創世・湧き）。【実走】
- 「親子経路:<経路名>:<内容>:<現れ方>:<種族>」：元の記録を得た個体（NativeOrigin の測定専用の索引に入った個体）が、既存の親子の経路の判定に届いた件。場所：手渡し（見直し）＝ParentHandOff.parentHandOff、声の手渡し＝ChildVoiceHandOff.answerChildVoice、身内の言葉＝Languages.processLanguages（母・父の id のとき）、家族の蓄え＝NativeMetabolism.feedFromSociety（母・父）、子の衣＝Exposure.processClothingCare、独り立ちの見直し＝Family.processFamilies（REVIEW_TICKS の見直しの時）、相続＝Inheritance.inheritOnDeath（子の段の相続人）。【実走】
- 「生存:…」「生存・未成年:…」「親が生きている|親は生きていない:…」「社会の担い手でない（原型・登りの途中）:…」：終了時（最後の Tick の後）の state.agents を1度なぞって数えた値（result.nativeOrigin）。【実走・終了時点の値】

### シード1000：現れ方と元の記録（実行全体）

| 欄 | 件数 |
| --- | --- |
| 現れた（件）:再出現:highlander | 9 |
| 現れた（件）:創世:abyssal | 110 |
| 現れた（件）:創世:highlander | 110 |
| 現れた（件）:原型:highlander | 605 |
| 現れた（件）:湧き:abyssal | 1280 |
| 記録あり・未成年で現れた（件）:再出現:highlander | 9 |
| 記録あり・未成年で現れた（件）:原型:highlander | 605 |
| 記録あり（件）:再出現:highlander:母:元の種族 highlander | 5 |
| 記録あり（件）:再出現:highlander:父:元の種族 highlander | 4 |
| 記録あり（件）:原型:highlander:母:元の種族 abyssal | 312 |
| 記録あり（件）:原型:highlander:父:元の種族 abyssal | 293 |
| 記録なし（件）:創世:abyssal:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:創世:highlander:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:湧き:abyssal:元にあたる個体がコードにない（位置は乱数・条件は集計） | 1280 |
| 現れた（件）:再出現:abyssal | 0（実走0件・未検証） |
| 現れた（件）:原型:abyssal | 0（実走0件・未検証） |
| 現れた（件）:湧き:highlander | 0（実走0件・未検証） |

### シード1000：元の記録を持つ個体が親子の経路に届いた件（実行全体）

| 欄 | 件数 |
| --- | --- |
| 親子経路:声の手渡し:声が親に届かなかった（親ごと）:原型:highlander | 512 |
| 親子経路:家族の蓄え:親が不在（食べない）:原型:highlander | 3758 |
| 親子経路:家族の蓄え:親が在場（食べる判定へ）:原型:highlander | 3 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:再出現:highlander | 395 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:原型:highlander | 9235 |
| 親子経路:手渡し（見直し）:子が社会の担い手でない（入らない）:原型:highlander | 2209 |
| 親子経路:手渡し（見直し）:知覚したが不在で渡らなかった:原型:highlander | 13 |
| 親子経路:手渡し（見直し）:親が子を知覚せず渡らなかった:原型:highlander | 1692 |
| 親子経路:手渡し（見直し）:親の見直しに入った（延べ）:原型:highlander | 1705 |
| 親子経路:相続:子の段の相続人・不在（受け取らない）:原型:highlander | 489 |
| 親子経路:身内の言葉:その日に親を見ていた（学びへ）:原型:highlander | 594 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:再出現:highlander | 97 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:原型:highlander | 6081 |
| 親子経路:身内の言葉:親の言葉を学んだ:原型:highlander | 592 |

### シード1000：終了時に生きている、元の記録を持つ海・山の民

| 欄 | 人数 |
| --- | --- |
| 生存:原型:highlander | 34 |
| 社会の担い手でない（原型・登りの途中）:原型:highlander | 11 |
| 親が生きている:原型:highlander | 14 |
| 親は生きていない:原型:highlander | 20 |

### シード2000：現れ方と元の記録（実行全体）

| 欄 | 件数 |
| --- | --- |
| 現れた（件）:再出現:highlander | 7 |
| 現れた（件）:創世:abyssal | 110 |
| 現れた（件）:創世:highlander | 110 |
| 現れた（件）:原型:highlander | 598 |
| 現れた（件）:湧き:abyssal | 1271 |
| 記録あり・未成年で現れた（件）:再出現:highlander | 7 |
| 記録あり・未成年で現れた（件）:原型:highlander | 598 |
| 記録あり（件）:再出現:highlander:母:元の種族 highlander | 6 |
| 記録あり（件）:再出現:highlander:父:元の種族 highlander | 1 |
| 記録あり（件）:原型:highlander:母:元の種族 abyssal | 331 |
| 記録あり（件）:原型:highlander:父:元の種族 abyssal | 267 |
| 記録なし（件）:創世:abyssal:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:創世:highlander:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:湧き:abyssal:元にあたる個体がコードにない（位置は乱数・条件は集計） | 1271 |
| ���子経路:手渡し（見直し）:子が社会の担い手でない（入らない）:原型:highlander | 2122 |
| 現れた（件）:再出現:abyssal | 0（実走0件・未検証） |
| 現れた（件）:原型:abyssal | 0（実走0件・未検証） |
| 現れた（件）:湧き:highlander | 0（実走0件・未検証） |

### シード2000：元の記録を持つ個体が親子の経路に届いた件（実行全体）

| 欄 | 件数 |
| --- | --- |
| 親子経路:声の手渡し:声が親に届かなかった（親ごと）:原型:highlander | 536 |
| 親子経路:家族の蓄え:親が不在（食べない）:原型:highlander | 3704 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:再出現:highlander | 328 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:原型:highlander | 9214 |
| 親子経路:手渡し（見直し）:知覚したが不在で渡らなかった:原型:highlander | 2 |
| 親子経路:手渡し（見直し）:親が子を知覚せず渡らなかった:原型:highlander | 1796 |
| 親子経路:手渡し（見直し）:親の見直しに入った（延べ）:原型:highlander | 1798 |
| 親子経路:相続:子の段の相続人・不在（受け取らない）:原型:highlander | 459 |
| 親子経路:身内の言葉:その日に親を見ていた（学びへ）:原型:highlander | 572 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:再出現:highlander | 77 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:原型:highlander | 5902 |
| 親子経路:身内の言葉:親の言葉を学んだ:原型:highlander | 563 |

### シード2000：終了時に生きている、元の記録を持つ海・山の民

| 欄 | 人数 |
| --- | --- |
| 生存:原型:highlander | 34 |
| 生存・未成年:原型:highlander | 1 |
| 社会の担い手でない（原型・登りの途中）:原型:highlander | 11 |
| 親が生きている:原型:highlander | 16 |
| 親は生きていない:原型:highlander | 18 |

### シード3000：現れ方と元の記録（実行全体）

| 欄 | 件数 |
| --- | --- |
| 現れた（件）:再出現:highlander | 7 |
| 現れた（件）:創世:abyssal | 110 |
| 現れた（件）:創世:highlander | 110 |
| 現れた（件）:原型:highlander | 606 |
| 現れた（件）:湧き:abyssal | 1225 |
| 記録あり・未成年で現れた（件）:再出現:highlander | 7 |
| 記録あり・未成年で現れた（件）:原型:highlander | 606 |
| 記録あり（件）:再出現:highlander:母:元の種族 highlander | 4 |
| 記録あり（件）:再出現:highlander:父:元の種族 highlander | 3 |
| 記録あり（件）:原型:highlander:母:元の種族 abyssal | 316 |
| 記録あり（件）:原型:highlander:父:元の種族 abyssal | 290 |
| 記録なし（件）:創世:abyssal:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:創世:highlander:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:湧き:abyssal:元にあたる個体がコードにない（位置は乱数・条件は集計） | 1225 |
| 現れた（件）:再出現:abyssal | 0（実走0件・未検証） |
| 現れた（件）:原型:abyssal | 0（実走0件・未検証） |
| 現れた（件）:湧き:highlander | 0（実走0件・未検証） |

### シード3000：元の記録を持つ個体が親子の経路に届いた件（実行全体）

| 欄 | 件数 |
| --- | --- |
| 親子経路:声の手渡し:声が親に届かなかった（親ごと）:原型:highlander | 585 |
| 親子経路:家族の蓄え:親が不在（食べない）:原型:highlander | 4346 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:再出現:highlander | 289 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:原型:highlander | 8955 |
| 親子経路:手渡し（見直し）:子が社会の担い手でない（入らない）:原型:highlander | 2248 |
| 親子経路:手渡し（見直し）:知覚したが不在で渡らなかった:原型:highlander | 6 |
| 親子経路:手渡し（見直し）:親が子を知覚せず渡らなかった:原型:highlander | 1919 |
| 親子経路:手渡し（見直し）:親の見直しに入った（延べ）:原型:highlander | 1925 |
| 親子経路:相続:子の段の相続人・不在（受け取らない）:原型:highlander | 499 |
| 親子経路:身内の言葉:その日に親を見ていた（学びへ）:原型:highlander | 581 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:再出現:highlander | 79 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:原型:highlander | 6084 |
| 親子経路:身内の言葉:親の言葉を学んだ:原型:highlander | 578 |

### シード3000：終了時に生きている、元の記録を持つ海・山の民

| 欄 | 人数 |
| --- | --- |
| 生存:原型:highlander | 33 |
| 生存・未成年:原型:highlander | 1 |
| 社会の担い手でない（原型・登りの途中）:原型:highlander | 11 |
| 親が生きている:原型:highlander | 22 |
| 親は生きていない:原型:highlander | 11 |

### シード4242：現れ方と元の記録（実行全体）

| 欄 | 件数 |
| --- | --- |
| 現れた（件）:再出現:highlander | 8 |
| 現れた（件）:創世:abyssal | 110 |
| 現れた（件）:創世:highlander | 110 |
| 現れた（件）:原型:highlander | 607 |
| 現れた（件）:湧き:abyssal | 1221 |
| 記録あり・未成年で現れた（件）:再出現:highlander | 8 |
| 記録あり・未成年で現れた（件）:原型:highlander | 607 |
| 記録あり（件）:再出現:highlander:母:元の種族 highlander | 4 |
| 記録あり（件）:再出現:highlander:父:元の種族 highlander | 4 |
| 記録あり（件）:原型:highlander:母:元の種族 abyssal | 286 |
| 記録あり（件）:原型:highlander:父:元の種族 abyssal | 321 |
| 記録なし（件）:創世:abyssal:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:創世:highlander:創世の第一世代（元の個体が実在しない） | 110 |
| 記録なし（件）:湧き:abyssal:元にあたる個体がコードにない（位置は乱数・条件は集計） | 1221 |
| 現れた（件）:再出現:abyssal | 0（実走0件・未検証） |
| 現れた（件）:原型:abyssal | 0（実走0件・未検証） |
| 現れた（件）:湧き:highlander | 0（実走0件・未検証） |

### シード4242：元の記録を持つ個体が親子の経路に届いた件（実行全体）

| 欄 | 件数 |
| --- | --- |
| 親子経路:声の手渡し:声が親に届かなかった（親ごと）:原型:highlander | 542 |
| 親子経路:家族の蓄え:親が不在（食べない）:原型:highlander | 3842 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:再出現:highlander | 373 |
| 親子経路:家族の蓄え:親の記録はあるが親が生きていない:原型:highlander | 9035 |
| 親子経路:手渡し（見直し）:子が社会の担い手でない（入らない）:原型:highlander | 2200 |
| 親子経路:手渡し（見直し）:知覚したが不在で渡らなかった:原型:highlander | 6 |
| 親子経路:手渡し（見直し）:親が子を知覚せず渡らなかった:原型:highlander | 1790 |
| 親子経路:手渡し（見直し）:親の見直しに入った（延べ）:原型:highlander | 1796 |
| 親子経路:相続:子の段の相続人・不在（受け取らない）:原型:highlander | 492 |
| 親子経路:身内の言葉:その日に親を見ていた（学びへ）:原型:highlander | 628 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:再出現:highlander | 97 |
| 親子経路:身内の言葉:その日に親を見ていない（学ばない）:原型:highlander | 6029 |
| 親子経路:身内の言葉:親の言葉を学んだ:原型:highlander | 625 |

### シード4242：終了時に生きている、元の記録を持つ海・山の民

| 欄 | 人数 |
| --- | --- |
| 生存:原型:highlander | 35 |
| 社会の担い手でない（原型・登りの途中）:原型:highlander | 12 |
| 親が生きている:原型:highlander | 18 |
| 親は生きていない:原型:highlander | 17 |

## 鉱山の小競り合いの激しさ（本人の知覚による。2026-12-20 判断5）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「鉱山の小競り合い:」を除く）

- 対象経路：src/engine/ConflictAndCommunityEngine.tryMiningSkirmish（processConflicts から。抗争の見直しの Tick に、経済の範囲ごとの働く人間の一覧で呼ばれる）。激しさは src/engine/MiningSkirmishSense（行為者の目に入る鉱脈＝VeinSight.veinsInSight、行為者が知覚している他の鉱夫＝InterpreterSense.perceivesPerson）。
- 「判断:見た（Tick）」：tryMiningSkirmish が呼ばれるたび。【実走】
- 「判断:奪い合いの場にいる行為者あり（Tick）」「判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick）」：skirmishActor の結果（鉱夫を強欲の順に見て、目に入る鉱脈が1以上かつ知覚している他の鉱夫が1以上の最初の者）。【実走】
- 「火種は満ちたが干潮でない（Tick）」：火種が1に達し、行為者がいるが干潮でない Tick。【実走】
- 「起きた（件）」：小競り合いが起きた（勝敗・奪い・半塩化）。「起きた:行為者の目に入る鉱脈（計）」「起きた:行為者が知覚した鉱夫・本人を含む（計）」「起きた:激しさ（計）」：起きた時の行為者の量の合計。【実走】
- 「監査:相手を行為者が知覚していなかった（件）」：起きた時に相手を知覚していなかった件（構造上0）。【実走・監査】
- 世界の鉱夫の数・世界の結節の総数・populationFactor を読んだ回数：読む行がない（数える場所がない）。確かめは構造確認 scripts/emergence/stage1RemainderStructureCheck.ts（K5a）。【構造確認】

### シード1000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 判断:見た（Tick） | 396 |
| 判断:奪い合いの場にいる行為者あり（Tick） | 18 |
| 判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick） | 378 |
| 火種は満ちたが干潮でない（Tick） | 0（実走0件・未検証） |
| 起きた（件） | 1 |
| 起きた:行為者の目に入る鉱脈（計） | 11 |
| 起きた:行為者が知覚した鉱夫・本人を含む（計） | 2 |
| 起きた:激しさ（計） | 0.182 |
| 監査:相手を行為者が知覚していなかった（件） | 0（実走0件・未検証） |

### シード2000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 判断:見た（Tick） | 396 |
| 判断:奪い合いの場にいる行為者あり（Tick） | 0（実走0件・未検証） |
| 判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick） | 396 |
| 火種は満ちたが干潮でない（Tick） | 0（実走0件・未検証） |
| 起きた（件） | 0（実走0件・未検証） |
| 起きた:行為者の目に入る鉱脈（計） | 0（実走0件・未検証） |
| 起きた:行為者が知覚した鉱夫・本人を含む（計） | 0（実走0件・未検証） |
| 起きた:激しさ（計） | 0（実走0件・未検証） |
| 監査:相手を行為者が知覚していなかった（件） | 0（実走0件・未検証） |

### シード3000：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 判断:見た（Tick） | 396 |
| 判断:奪い合いの場にいる行為者あり（Tick） | 6 |
| 判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick） | 390 |
| 火種は満ちたが干潮でない（Tick） | 0（実走0件・未検証） |
| 起きた（件） | 0（実走0件・未検証） |
| 起きた:行為者の目に入る鉱脈（計） | 0（実走0件・未検証） |
| 起きた:行為者が知覚した鉱夫・本人を含む（計） | 0（実走0件・未検証） |
| 起きた:激しさ（計） | 0（実走0件・未検証） |
| 監査:相手を行為者が知覚していなかった（件） | 0（実走0件・未検証） |

### シード4242：経路ごとの件数（実行全体）

| 欄 | 件数 |
| --- | --- |
| 判断:見た（Tick） | 396 |
| 判断:奪い合いの場にいる行為者あり（Tick） | 4 |
| 判断:奪い合いの場にいる行為者なし（火種を溜めない。Tick） | 392 |
| 火種は満ちたが干潮でない（Tick） | 0（実走0件・未検証） |
| 起きた（件） | 1 |
| 起きた:行為者の目に入る鉱脈（計） | 1 |
| 起きた:行為者が知覚した鉱夫・本人を含む（計） | 2 |
| 起きた:激しさ（計） | 2 |
| 監査:相手を行為者が知覚していなかった（件） | 0（実走0件・未検証） |

## 出生後の育ち：w4・母語（2026-12-20 設計判断項目8）

### カウンタの定義（対象経路・増やす条件と場所）。表の名前はコードの欄の名前そのまま（接頭辞「育ち:」を除く）

- 「個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子）」：src/models/WorldAgent.ts の constructor（両親のある人間の出生ごと）。【実走】
- 「母語:蓄積:<経路>:<言語>」：src/engine/Languages.ts の gain（母語が未定着の子の習熟が伸びた時、src/engine/Upbringing.ts の noteLangInput）。経路は「会話を聞いた」（InformationPropagation.utter → hearLanguage）・「記録を読んだ」（RecordedMedia → hearLanguage）・「その日に一緒にいた身内:母｜父｜伴侶」（Languages.processLanguages：本人の1生活日の区切りに、その日に本人が見た身内）。【実走】
- 「母語:定着した:<言語>」「母語:定着までのTick（計）」：Upbringing.settleTongue（呼ぶ所は二つ。processUpbringing の settleTongueAtAdultLine：未定着の子が大人の線 FERTILE_START_RATIO を過ぎていて習熟のある言葉がある時、いちばん高い言葉で。Languages.gain：大人の線の前に習熟が PRACTICAL_UNDERSTANDING に達した時）。【実走】
- 「母語:定着した道:<大人の線｜大人の線の後（習熟が付いた時）｜実用水準（大人の線の前）>:<言語>」「…:定着した言葉の理解（直前・計）」「…（直後・計）」「…:定着までのTick（計）」：同じ settleTongue。道は呼んだ所で決まる（大人の線＝線に初めて達したティックに習熟あり、線の後＝線の時点で習熟すべて0だった子が後で習熟を得た時）。直前＝定着前の understanding（未定着の子は習熟そのもの）、直後＝定着後の understanding。2026-12-20 判断1・案1。【実走】
- 「母語:大人の線で習熟すべて0（その時は定着しない）」：Upbringing.settleTongueAtAdultLine（未定着の子が大人の線に初めて達したティックに highestSkillLang が null）。1人1度。【実走】
- 「発話:習熟のある言葉がない未定着の子が話す番になった（話さなかった。発話に数えない）」：InformationPropagation.utter の入口（言葉の様式で speaksNoWords の話し手。infoStats.utterances を増やさずに戻る）。「発話:習熟のある言葉がない未定着の子の骨笛（言葉ではない。止めていない）」：同じ所で様式が骨笛の時。2026-12-20 判断2。【実走】
- 「発話:習熟0の子が話した」「発話:既定値の言葉で話した」：utter の stats.utterances++ の直後（言葉の様式、未定着の人間の話し手で highestSkillLang が null）。入口の止めが漏れた時だけ増える。「発話:習熟のある未定着の子が話した:<言語>」：同じ所で習熟がある時（話した言葉＝いちばん高い言葉）。【実走】
- 「発話:習熟のある言葉がない未定着の子が不足を尋ねる番になった（話さなかった）:<経路>」（JobDemand.tellWantAround）・「…道を尋ねられた（話さなかった）」（space/WayTelling.askTheWay）・「…稼ぎの道を尋ねられた（話さなかった）」（Skills.learnTrade）・「…交渉（言葉では話さない。身ぶりだけ）」（Languages.tradeUnderstood）：話し手になる他の経路の止め。記録を書く（RecordedMedia.canWrite）・概念と学びの語り（SpeciesSociety.crossSpeciesFidelity が0を返す）・第一世代の母語の場の言葉（WorldAgent の constructor で数えない）は欄なし（構造確認で見る）。【実走】
- 「母語:定着した言葉が生きている親の話す言葉と同じ｜どれとも違う」「母語:定着した時に親が世界にいない（比べない）」：同じ所。測定のみ（判断は親の言葉を読まない）。【実走】
- 「w4:蓄積:<経路>:<母｜父｜伴侶｜その他の人>」「w4:蓄積量（絶対値の計）:<経路>」：Upbringing.noteW4Input。経路は「そばで知覚した人の言動（W の伝播）」（AgentInteraction：受け手が送り手を知覚した後）・「聞き取れた会話（接触記憶）」「読んだ記録（接触記憶）」（Relations.noteContact）・「説法」（BeliefMissions）。形成途中（大人の線の前）の子の w4 が動いた時だけ。【実走】
- 「w4:蓄積:<経路>:出どころの人を今は知覚していない（寄せる先は以前に知覚して得た本人の推量）」：会話・説法で、その時に子が話し手を perceivesPerson で知覚していなかった件（W を寄せる先は本人の推量で、推量は知覚した言動からしか動かない）。【実走】
- 「w4:蓄積:本人の暮らし・物など（経路を数えていない変化。未分離）（日）」「w4:蓄積量（絶対値の計）:本人の暮らし・物など（未分離）」：Upbringing.processUpbringing（本人の1生活日の区切りと大人の線で、その間の w4 の変化から上の経路で数えた分を引いた残りが0でない）。活動の日・貯蓄・物の物語・脅威などを分けていない。【実走】
- 「w4:形成が決まった（大人の線で蓄積1件以上）」「w4:形成が決まった時の w4（計）」「…|w4|（計）」「w4:大人の線で蓄積0（中立0のまま。未形成）」：Upbringing.processUpbringing（age/maxAge が FERTILE_START_RATIO に達した時に1度）。【実走】
- 知覚していない人・世界の集計・種族の一覧表から w4・母語が決まった件数：数える場所はない（出生時の式を外し、蓄積の入口は上の経路だけ）。親の言語・w4 が出生時に自動複製された件数：同じく経路なし。確かめは構造確認 scripts/emergence/upbringingStructureCheck.ts（U0〜U5）。【構造確認】
- 終了時（scripts/emergence/upbringingTrack.ts）：終了時に生きている、出生した人間の子（upbringing を持つ人）。【実走・測定のみ】

### シード1000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 0（実走0件・未検証） |
| 「育ち:」の欄 | 0件（実走0件・未検証。どの欄も一度も増えていない） |

### シード1000：終了時に生きている出生した子

| 項目 | 値 |
| --- | --- |
| 出生した子（生存） | 0 |
| 母語が定着した／未定着 | 0／0 |
| 定着した母語の内訳 | なし |
| w4 の形成：決まった／未形成（蓄積0）／形成途中 | 0／0／0 |
| w4 がちょうど0の子 | 0 |
| 母語の蓄積の件数（言語別・生存者の記録） | なし |

### シード2000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 0（実走0件・未検証） |
| 「育ち:」の欄 | 0件（実走0件・未検証。どの欄も一度も増えていない） |

### シード2000：終了時に生きている出生した子

| 項目 | 値 |
| --- | --- |
| 出生した子（生存） | 0 |
| 母語が定着した／未定着 | 0／0 |
| 定着した母語の内訳 | なし |
| w4 の形成：決まった／未形成（蓄積0）／形成途中 | 0／0／0 |
| w4 がちょうど0の子 | 0 |
| 母語の蓄積の件数（言語別・生存者の記録） | なし |

### シード3000：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 0（実走0件・未検証） |
| 「育ち:」の欄 | 0件（実走0件・未検証。どの欄も一度も増えていない） |

### シード3000：終了時に生きている出生した子

| 項目 | 値 |
| --- | --- |
| 出生した子（生存） | 0 |
| 母語が定着した／未定着 | 0／0 |
| 定着した母語の内訳 | なし |
| w4 の形成：決まった／未形成（蓄積0）／形成途中 | 0／0／0 |
| w4 がちょうど0の子 | 0 |
| 母語の蓄積の件数（言語別・生存者の記録） | なし |

### シード4242：経路ごとの件数（実行全体）

| 欄 | 件数・量 |
| --- | --- |
| 個体:8 出生:w4は中立0・母語は未定着で生まれた（人間の子） | 0（実走0件・未検証） |
| 「育ち:」の欄 | 0件（実走0件・未検証。どの欄も一度も増えていない） |

### シード4242：終了時に生きている出生した子

| 項目 | 値 |
| --- | --- |
| 出生した子（生存） | 0 |
| 母語が定着した／未定着 | 0／0 |
| 定着した母語の内訳 | なし |
| w4 の形成：決まった／未形成（蓄積0）／形成途中 | 0／0／0 |
| w4 がちょうど0の子 | 0 |
| 母語の蓄積の件数（言語別・生存者の記録） | なし |

## 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md。実行全体の測定器の値と終了時の状態）

### 人口・出生・死因・施設（終了時と実行全体）

| シード | 人間/山/海 | 人間の最多 | 世界の終わり | 混血の誕生（累計） | 生まれた人間 | 亡くなった人間 | 人間の死因 | 食べられなかった食事 | 施設（種類別） | 住まい | 概念 試み/命名 | 通訳 | 協定 成立/破棄 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/34/71 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | bellpost 13、clinic 1 | 0 | 981/10 | 0 | 0/0 |
| 2000 | 0/34/70 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | bellpost 18、clinic 1 | 0 | 1037/2 | 0 | 0/0 |
| 3000 | 0/33/74 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | bellpost 11 | 0 | 978/8 | 0 | 0/0 |
| 4242 | 0/35/74 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | bellpost 19 | 0 | 947/5 | 0 | 0/0 |

- 人間の死因：本人の記録の死因（お産・新生児）、毒（塩化・霧化）、塩の像（富）、傷（20 Tick 以内の傷・脅威）、寿命、飢え（亡くなった時の食料値15未満）、その他。測定スクリプトが亡くなった人の最後の状態から分けた値。

### 自給（職とは別の、本人と家族の食料を得る営み）

| シード | 試行 | 成功 | 失敗 | 結末 | 採れた食料 | 時間（Tick計） | 場所の出どころ | 見送り | 家族の分も採りに出た | 家族への扶養（手元を分けた） | 家族への扶養（親が買って食べさせた） | 交換で得て食べた | 食料職の自給分 | 食料職の余り（売りに出せる分） | 終了時：出かけている人/食べ物の場所を覚えた人・件数/手元の食料が1日分未満の働ける人間/人間の食料値の平均 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0・0/0/n/a |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0・0/0/n/a |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0・0/0/n/a |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0/0・0/0/n/a |

### 仕事の一巡り（職ごと。開始から結末まで）

- 結末：自己消費・売却・交換・渡した（家族・施し）は品の行き先のうち最も多かったもの。売れ残り＝作り終えてから3生活日（120 Tick）売れも使われもしない残りがあった、または結末待ちの器（6件）からあふれた。諦め＝何も得ずにやめた（鉱脈が見つからない・獲れない）。失った＝傷み・壊された・盗られた・持ち主の死。時間＝始めから結末までのTickの合計。在庫を抱えた期間＝作り終えから結末までのTickの合計。量の単位は品の単位（食料はユニット）。

| シード | 職 | 開始 | 結末（件） | 時間計 | 在庫を抱えた期間計 | 収入（売れた代金） | 売却量 | 交換量 | 自己消費量 | 渡した量 | 売れ残り量 | 失った量（うち持ち主の死） | 終了時 開いている巡り/結末待ちの残り |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | miner | 212 | 売れ残り 69、失った 13、諦め 129 | 15793 | 10435 | 0 | 0 | 0 | 0 | 0 | 386.40 | 40.94（40.94） | 0/0 |
| 2000 | miner | 229 | 売れ残り 65、失った 13、諦め 151 | 15973 | 10455 | 0 | 0 | 0 | 0 | 0 | 275.17 | 52.50（52.50） | 0/0 |
| 3000 | fisher_hunter | 2 | 諦め 2 | 42 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0（0） | 0/0 |
| 3000 | miner | 207 | 売れ残り 77、失った 10、諦め 120 | 16833 | 11453 | 0 | 0 | 0 | 0.30 | 0 | 360.15 | 27.61（27.61） | 0/0 |
| 4242 | miner | 218 | 売れ残り 64、失った 17、諦め 134 | 15402 | 10022 | 0 | 0 | 0 | 0 | 0 | 266.28 | 65.15（65.15） | 0/0 |

| シード | 職の人数（全種族、終了時） | 人間の職（終了時） | 採掘を見送ったTick（売り先の見込みを超える在庫） | 原料の売り込み・交換（件） | 交換の量 | 原料の売り先を覚えた人/件数 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | minter 4、salt_scraper 16 | 0 | 1068 | rawShiohaku:売り込む相手なし 25、rawShiohaku:売り込んで売れた 1、rawShiohaku:折り合わなかった 1、rawShiohaku:相手が足りている 1 | 0 | 6/8 |
| 2000 | minter 8、salt_scraper 16 | 0 | 1163 | rawShiohaku:売り込む相手なし 20、rawShiohaku:相手が足りている 1 | 0 | 10/11 |
| 3000 | fisher_hunter 2、minter 5、salt_scraper 17 | 0 | 809 | rawShiohaku:売り込む相手なし 7 | 0 | 5/5 |
| 4242 | fisher_hunter 1、minter 7、salt_scraper 17 | 0 | 820 | rawShiohaku:売り込む相手なし 8 | 0 | 2/2 |

### 潮珀の行き先

| シード | 採掘 | 売却（塩貨） | 売却の塩貨 | 交換（物々） | 鋳造で使った | 鋳た塩貨 | 採掘の一巡り 売れ残り量 | 相続 | 住まいに残った | 残った物から見つかった | 終了時 住まいに残っている | 劣化 | 終了時 手元（全員/人間） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 427.34 | 0.46 | 0.38 | 0 | 27.32 | 81.97 | 386.40 | 27.07 | 7047.96 | 7019.44 | 28.52 | 0（潮珀は朽ちない） | 410.50/0 |
| 2000 | 327.67 | 0 | 0 | 0 | 16.83 | 50.49 | 275.17 | 45.79 | 3414.82 | 3375.59 | 39.22 | 0（潮珀は朽ちない） | 276.62/0 |
| 3000 | 388.05 | 0 | 0 | 0 | 27.63 | 82.89 | 360.15 | 149.72 | 4304.39 | 4264.94 | 39.44 | 0（潮珀は朽ちない） | 320.98/0 |
| 4242 | 331.43 | 0 | 0 | 0 | 20.91 | 62.72 | 266.28 | 82.12 | 2912.62 | 2848.62 | 64 | 0（潮珀は朽ちない） | 250.53/0 |

### 亡くなった人の物（相続・住まいへの残留・発見・劣化）

| シード | 相続（件、受け手別） | 相続した量 | 住まいに残った（件） | 住まいに残った量 | 見つかった（件） | 見つかった量 | 見つかるまでのTick（平均） | 劣化 | 終了時に場所に残っている | 持ち主なく失われた（第2段階対象。件） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 同居者 52 | coin 0.22、food 2.31、rawShiohaku 27.07 | 600 | coin 101.21、food 40.89、rawShiohaku 7047.96 | 569 | coin 98.97、food 15.65、rawShiohaku 7019.44 | 125.2 | food 25.07 | 14件：coin 2.24、food 0.17、rawShiohaku 28.52 | 依頼の預かり 5、組織の金庫 18、統治の金庫 2 |
| 2000 | 同居者 47 | coin 0.45、food 0.58、rawShiohaku 45.79 | 500 | coin 54.29、food 43.60、rawShiohaku 3414.82 | 466 | coin 53.25、food 16.71、rawShiohaku 3375.59 | 92.9 | food 26.89 | 15件：coin 1.04、food 0、rawShiohaku 39.22 | 依頼の預かり 6、組織の金庫 15 |
| 3000 | 同居者 55 | coin 1.02、food 2.88、rawShiohaku 149.72 | 588 | coin 96.66、food 38.91、rawShiohaku 4304.39 | 565 | coin 94.17、food 20.91、rawShiohaku 4264.94 | 142.8 | food 18.01 | 15件：coin 2.49、food 0、rawShiohaku 39.44 | 依頼の預かり 2、組織の金庫 12、統治の金庫 1 |
| 4242 | 同居者 61 | coin 1.12、food 1.94、rawShiohaku 82.12 | 535 | coin 69.33、food 37.80、rawShiohaku 2912.62 | 510 | coin 67.59、food 19.53、rawShiohaku 2848.62 | 132.3 | food 18.22 | 16件：coin 1.75、food 0.04、rawShiohaku 64 | 依頼の預かり 4、組織の金庫 10、統治の金庫 1 |

### 遺物（住まいに残った物）の発見の在場（estateAt:。実行全体。Inheritance の processEstates。遺物の場所から AT_VENUE_M=60m 以内にいる時だけ持ち帰れる。deedSee（150m）は見えていることの測定として残す）

| シード | 見回しに届いた遺物の延べ | deedSee 以内に社会の一員がいた延べ | deedSee 以内に誰もいなかった延べ | deedSee 以内にいたが60m以内に誰もいなかった延べ（見えただけ） | 60m以内に在場する人がいた延べ | 持ち帰れた件数 | 持ち帰れた塩貨 | 持ち帰れた蓄え | 見えただけで塩貨・蓄え・遺物が動いた件数 | 劣化で減った量（estate:劣化:） | 中身が尽きて消えた件数 | 終了時に残った遺物（件：量） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 18211 | 3042 | 15169 | 2473 | 569 | 569 | 塩貨 98.97 | 7035.086027626618 | 0 | food 25.07 | 17 | 14件：coin 2.24、food 0.17、rawShiohaku 28.52 |
| 2000 | 11330 | 2294 | 9036 | 1828 | 466 | 466 | 塩貨 53.25 | 3392.3002112362747 | 0 | food 26.89 | 19 | 15件：coin 1.04、food 0、rawShiohaku 39.22 |
| 3000 | 18576 | 3578 | 14998 | 3013 | 565 | 565 | 塩貨 94.17 | 4285.8505355136085 | 0 | food 18.01 | 8 | 15件：coin 2.49、food 0、rawShiohaku 39.44 |
| 4242 | 16640 | 3162 | 13478 | 2652 | 510 | 510 | 塩貨 67.59 | 2868.148892578 | 0 | food 18.22 | 9 | 16件：coin 1.75、food 0.04、rawShiohaku 64 |

- 遺物の発見（processEstates が ESTATE_SCAN_TICKS=5 Tick ごとに行う）は、isSocialBeing と energy > 0 の条件・在場する人が複数いる時の選び方（最も近い人、同距離なら id の小さい人）・ESTATE_SCAN_TICKS・劣化（食料・materials・mistMoss・herbs・reeds とその率）・中身の尽きた遺物を消す既存の扱い・移す塩貨と蓄えの量・発見の既存測定（estate:発見:）を従来のままにして、遺物を持ち帰れるのは、本人が遺物の場所（e.x/e.y）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。deedSee（150m）以内に見えただけでは、塩貨・蓄え・遺物の存続・発見の測定のどれも動かさず、遺物はその場所に残り続け、劣化し続ける。新しい半径・閾値・優先順位・同意や交渉・移動や旅・接近・配達・記憶・持ち帰りの上限・所要時間は置いていない。

- 延べは、見回しのたびに1遺物ごとに数える（遺物の数×見回しの回数）。「見えただけ」は、deedSee 以内に社会の一員がいたが、60m以内には誰もいなかった見回し。「見えただけで…動いた件数」は、その見回しで遺物の塩貨・蓄えの合計や発見が動いた件数（構造上0。経路を通らなければ未検証）。誰も60m以内に来なければ、遺物は残り続け、劣化の欄と終了時に残った遺物の欄に生の数字で出る。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証。件数を出すために距離や値は動かしていない。

- 未接続：取引台帳の継承（inheritLedger の相続人の一覧）、familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 塩貨・蓄え・潮珀の相続の相続人の在場（inhAt:。実行全体。Inheritance の inheritOnDeath。heirsOf が選んだ段の中で、亡くなった人から AT_VENUE_M=60m 以内にいる人だけが受け取る。その段の全員が不在なら住まいの遺物）

| シード | 死の延べ（inheritOnDeath に届いた） | 物のある死 | 物が何もない死 | 選ばれた相続人の延べ（物のある死） | 在場者の延べ | 不在者の延べ | 全員在場（件） | 一部在場（件） | 全員不在（件） | 在場者へ移った塩貨 | 在場者へ移った蓄え | 不在者へ移った（件/塩貨/蓄え） | 全員不在で住まいの遺物になった（件/塩貨/蓄え） | もともと相続人がいなくて遺物になった（件/塩貨/蓄え） | 物はあったが量が小さく遺物にならなかった死 | 終了時に残った遺物（件：量） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 2009 | 613 | 1396 | 911 | 14 | 897 | 5 | 8 | 470 | 0.22 | 29.38 | 0/0/0 | 470/84.29/6326.36 | 130/16.92/762.49 | 0 | 14件：coin 2.24、food 0.17、rawShiohaku 28.52 |
| 2000 | 1992 | 507 | 1485 | 786 | 7 | 779 | 1 | 6 | 387 | 0.45 | 46.37 | 0/0/0 | 387/42.79/2888.37 | 113/11.50/570.04 | 0 | 15件：coin 1.04、food 0、rawShiohaku 39.22 |
| 3000 | 1951 | 608 | 1343 | 868 | 20 | 848 | 6 | 14 | 447 | 1.02 | 152.60 | 0/0/0 | 447/74.54/3672.25 | 141/22.12/671.05 | 0 | 15件：coin 2.49、food 0、rawShiohaku 39.44 |
| 4242 | 1947 | 550 | 1397 | 819 | 15 | 804 | 3 | 12 | 413 | 1.12 | 84.06 | 0/0/0 | 413/56.99/2470.63 | 122/12.34/479.79 | 0 | 16件：coin 1.75、food 0.04、rawShiohaku 64 |

段別（子・伴侶・同居者・相続人なし）：

| シード | 段 | 物のある死 | 物が何もない死 | 選ばれた相続人の延べ | 在場者の延べ | 不在者の延べ | 全員在場（件） | 一部在場（件） | 全員不在（件） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 子 | 122 | 221 | 174 | 0 | 174 | 0 | 0 | 122 |
| 1000 | 伴侶 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1000 | 同居者 | 361 | 850 | 737 | 14 | 723 | 5 | 8 | 348 |
| 1000 | 相続人なし | 130 | 325 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 子 | 87 | 249 | 118 | 0 | 118 | 0 | 0 | 87 |
| 2000 | 伴侶 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 同居者 | 307 | 899 | 668 | 7 | 661 | 1 | 6 | 300 |
| 2000 | 相続人なし | 113 | 337 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 子 | 125 | 236 | 184 | 0 | 184 | 0 | 0 | 125 |
| 3000 | 伴侶 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 同居者 | 342 | 818 | 684 | 20 | 664 | 6 | 14 | 322 |
| 3000 | 相続人なし | 141 | 289 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 子 | 100 | 261 | 132 | 0 | 132 | 0 | 0 | 100 |
| 4242 | 伴侶 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 同居者 | 328 | 838 | 687 | 15 | 672 | 3 | 12 | 313 |
| 4242 | 相続人なし | 122 | 298 | 0 | 0 | 0 | 0 | 0 | 0 |

蓄えの内訳（潮珀は rawShiohaku）：

| シード | 在場者へ移った蓄え | 全員不在で住まいの遺物になった蓄え | もともと相続人がいなくて遺物になった蓄え |
| --- | --- | --- | --- |
| 1000 | food 2.31、rawShiohaku 27.07 | food 26.98、rawShiohaku 6299.38 | food 13.91、rawShiohaku 748.58 |
| 2000 | food 0.58、rawShiohaku 45.79 | food 29.01、rawShiohaku 2859.36 | food 14.58、rawShiohaku 555.45 |
| 3000 | food 2.88、rawShiohaku 149.72 | food 30.64、rawShiohaku 3641.62 | food 8.28、rawShiohaku 662.77 |
| 4242 | food 1.94、rawShiohaku 82.12 | food 28.52、rawShiohaku 2442.11 | food 9.28、rawShiohaku 470.51 |

- 塩貨・蓄え・掘って運んでいた潮珀の相続は、heirsOf が選んだ既存の段（生きている子、いなければ伴侶、いなければ同居者。isSocialBeing と energy > 0、COHABIT_M=60m の同居者の定義は従来のまま）の中で、亡くなった人の実際の位置（a.x/a.y）から既存の AT_VENUE_M（60m。Venues.isAt）以内にいる人だけが受け手。在場者がいれば、従来の均等分けを在場者だけの人数で行い、不在者の取り分は取り置かない。その段の全員が不在なら、次の段へは進まず、相続人のいない時と同じく塩貨と蓄えの全量が亡くなった人の住まいの場所の遺物（Estate）になる。新しい半径・閾値・優先順位・同意や交渉・移動や旅・接近・配達・記憶・保管者・権利・取り置き・持ち帰りの上限・所要時間は置いていない。測定のための値は判断には戻していない。

- 件数・延べは、物のある死（塩貨か手元の蓄えが何かある死）と物が何もない死を分けて数える。選ばれた相続人・在場者・不在者の延べ、全員在場・一部在場・全員不在の件数は物のある死だけ（相続人のいない死は含まない）。「不在者へ移った」は、不在者の塩貨・蓄えが相続の前後で増えた件数（構造上0。経路を通らなければ未検証）。「相続」の既存欄（estate:相続:）は、在場者へ届いた死だけを数える（全員不在の死は estate:住まいに残った: に入る）。取引台帳の継承（inheritLedger）と亡くなった人の衣（passOnClothing）へ渡す相続人の一覧は今回広げず、従来の heirsOf の全員のまま（未接続。passOnClothing は前の修正で受け手の在場を見ている）。

### 需要の記憶

| シード | 持つ人/件数（終了時） | 相手のある記憶（終了時） | 出どころ（終了時） | 器（8件）いっぱいの人 | 押し出し | 重複更新 | 重複を抑えた | 失効（理由別） | 相手も場所もない不足を積まなかった | 自分の不足（覚えた/更新。需要に数えない） | 自分の不足 持つ人/件数（終了時） | 記憶が職につながった | 記憶が仕事につながった | 記憶が売上につながった（うち記憶の相手に売れた） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0 | 0 | 0 | 0 | 4 | 12 | 支払いの見込みなし 7、相手がいない 12 | 0 | 214/1638 | 2/2 | 1 | 0 | 0（0） |
| 2000 | 0/0 | 0 | 0 | 0 | 0 | 5 | 3 | 相手がいない 8 | 0 | 129/904 | 4/5 | 2 | 0 | 0（0） |
| 3000 | 0/0 | 0 | 0 | 0 | 0 | 8 | 29 | 支払いの見込みなし 22、相手がいない 6 | 0 | 234/1728 | 5/7 | 2 | 1 | 1（1） |
| 4242 | 0/0 | 0 | 0 | 0 | 0 | 0 | 0 | 支払いの見込みなし 3、相手がいない 7 | 0 | 165/1270 | 6/6 | 0 | 0 | 0（0） |

### 所有者・場所・時間の欠け

| シード | 倉庫（持ち主のない置き場）に残った欄 | 結末待ちの量が手元より多い人（終了時） | 持ち主なく失われた（件） | 時間を経路が渡さず、前の巡りからの間で読んだ一巡り（経路別） | 最初の巡りで既定の長さ（12 Tick）を使った一巡り（経路別） | 時間の付いていない一巡り |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 依頼の預かり 5、組織の金庫 18、統治の金庫 2 | 0 | 0 | care 1342 |
| 2000 | 0 | 0 | 依頼の預かり 6、組織の金庫 15 | 0 | 0 | care 1874 |
| 3000 | 0 | 0 | 依頼の預かり 2、組織の金庫 12、統治の金庫 1 | 0 | 0 | care 1477 |
| 4242 | 0 | 0 | 依頼の預かり 4、組織の金庫 10、統治の金庫 1 | 0 | 0 | care 1344 |

- 今回から、経路が長さを渡さない一巡りは既定の長さや前の巡りとの差で埋めず「時間の付いていない一巡り（未接続）」として経路別に数える（長さ・被害の窓は記録しない）。

### 無接触効果（経路別。今回は直さず数えるだけ）

| シード | 経路別の件数 |
| --- | --- |
| 1000 | 治療（そばで） 1342 |
| 2000 | 治療（そばで） 1874 |
| 3000 | 治療（そばで） 1477 |
| 4242 | 治療（そばで） 1344 |

- 治療・出産介助：見える範囲（deedSee）より離れたまま効果が届いた件数と、そばで届いた件数。治療者・介助者は患者・母・新生児から着いたとみなす距離（Venues.AT_VENUE_M 60m）の内にいる治せる人から選ばれる（Medicine.presentHealers）。三次産業：その MacroTick に仕事場で働いたティックが0のまま、酒場・語り・傭兵の効果を配った件数（効果はそばの人へ届く）。

### 三次産業（tert:。実行全体。職ごと）

| シード | 職 | 働いたティックあり（延べ） | 効果を配った | 受け手（延べ） | 客・聞き手・対象なし | workedTicks 0 で見送った | 働かずに配った | 保存食の消費 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | innkeeper | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1000 | storyteller | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1000 | mercenary | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | innkeeper | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | storyteller | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | mercenary | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | innkeeper | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | storyteller | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | mercenary | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | innkeeper | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | storyteller | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | mercenary | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- その MacroTick に仕事場で働いたティック（workedTicks、MacroTick の終わりに数え直す）が0の酒場・語り・傭兵は、効果も保存食の消費も置かず見送る。受け手は見える範囲（deedSee）の人のまま。

### 患者・治療者を探す経路（sight:。実行全体。経路ごと）

| シード | 経路 | 探した延べ | 探した延べ（種族別） | 見える範囲の相手を選んだ | 距離の帯 | 見える範囲に相手がいなかった | （測定のみ）見える範囲の外に候補がいた（選ばず） | 見える範囲の外の相手を選んだ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 治療者が患者を探す | 4002 | abyssal 1563、highlander 2439 | 0 | 0 | 4002 | 0 | 0 |
| 1000 | 塩化した人がsalt_scraperを探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 1000 | 鈴守りが迷子を探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 治療者が患者を探す | 4781 | abyssal 2117、highlander 2664 | 0 | 0 | 4781 | 0 | 0 |
| 2000 | 塩化した人がsalt_scraperを探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 鈴守りが迷子を探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 治療者が患者を探す | 3979 | abyssal 1697、highlander 2282 | 0 | 0 | 3979 | 0 | 0 |
| 3000 | 塩化した人がsalt_scraperを探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 鈴守りが迷子を探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 治療者が患者を探す | 4391 | abyssal 1607、highlander 2784 | 0 | 0 | 4391 | 0 | 0 |
| 4242 | 塩化した人がsalt_scraperを探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 鈴守りが迷子を探す | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 探す相手は見える範囲（deedSee）にいる人だけ。見える範囲の外の候補の数は測定のみで、行き先・意図・仕事の判断へ戻さない。探した延べが0の経路は、人間が0人などでその経路を通らなかったため未検証。

### 鈴守り（bell）の迷子の経路（sight:鈴守りが迷子を探す。実行全体）

| シード | 霧の線で探した延べ（種族別） | 見える範囲の相手を選んだ | 距離の帯 | 見える範囲に相手がいなかった | （測定のみ）見える範囲の外に候補がいた（選ばず） | 　うち2km以内 | 　うち2kmの外 | 見える範囲の外の相手を選んだ | 見張りに進んだ延べ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 救助効果が起きた | 遭遇時の距離m（計） | yの移動量（絶対値の計） | isMute解除とWの置き直し |
| --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 |

- 鈴守りは霧の線（mistLevel > 0.25）の間だけ迷子（人間で y < 0.26 または isMute）を探す。従来は世界の全員から距離を問わず最初の1人を知っていたので、見える範囲の外の候補は2kmで切らず「2km以内／2kmの外」に分ける（測定のみ。判断へ戻さない）。救助の効果（距離 0.05 未満で y を 0.36、isMute 解除と W の置き直し）は値を変えていない。見える範囲（deedSee 150m）は 0.05（約305m）より小さいので、見えた時点で効果が起きる。探した延べが0なら人間が0人などでこの経路を通らなかったので未検証。

### 霧水（shrine:。実行全体。経路ごと）

#### drink_mist_water（学習の対策。LearningCountermeasures）

| シード | 試みた延べ（種族別） | 近くの売り手から買えた | 買えなかった | 神殿に着いて湧き霧水を使った（種族別） | 神殿に着いておらず使わなかった（理由別） | 神殿に着いておらず使わなかった（種族別） | 着いた | 着いたが塩貨が足りなかった | 着いたが在庫がなかった | 場所なしに支払い・在庫減少・濁り低下が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal 3 | 0 | 3 | 0 | 神殿が世界にない 3 | abyssal 3 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | abyssal 1 | 0 | 1 | 0 | 神殿が世界にない 1 | abyssal 1 | 0 | 0 | 0 | 0 |

- 売り手から買えなかった後の湧き霧水は、本人が実在する神殿（Venues.venueAt で本人の位置の近くの shrine を特定し、Venues.isAt の60m 内）に着いている時だけ。着いていなければ支払い・在庫減少・濁り低下・取引の記録を起こさず、対策は成立しなかった（false）。着いた時にだけ塩貨（8）と在庫（>=1）を確かめる。「神殿に着いておらず使わなかった」の理由：神殿が世界にない／神殿が近くにない／神殿の近くだが着いていない。「場所なし…」は支払い・在庫・濁りの前後を比べた値（構造上0。経路を通らなければ未検証）。試みた延べが0なら経路を通らなかったので未検証。

#### 神殿へ向かう判断（HumanBehavior。人間）

| シード | 神殿へ向かった延べ | 着いて使った | 着いたが在庫がなかった | 到着前に効果が起きた |
| --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 |

- 向かう条件は本人の濁り（85以上）・塩貨（8以上）・通える神殿（住まいから1.5km 内）だけ。霧水の在庫（2026-12-20 から場所ごと：state.kirimizuPlaces）は出発・継続の判断に使わず、着いた時に、着いた神殿の立つ場所の在庫だけを確かめる。向かった延べはティックごとの数（着いてからも待つ間は数える）。向かった延べが0ならこの経路を通らなかったので未検証。

- 2026-12-20：世界で一つの在庫（state.kirimizuStock）は場所ごとの在庫（state.kirimizuPlaces。粗い場の区画ごと）へ置き換えた。場所ごとの凝結・蒸発・山の民の恵み・消費は節「霧水の場所ごとの在庫」。所有者・保管者は持たない（場所に溜まる）。価格（8）・効果量は変えていない。

### 薬草を集める（forage:薬草:。実行全体。stock_herbs の経路）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に薬草の帯が含まれていた | 手の届く帯域に薬草の帯が含まれていなかった | 集められた件数（種族別） | 集められた件数（本人の帯域別） | 集められた量（計） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 範囲外で蓄え・生態系減少・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal 386、highlander 37 | 1 12、2 14、3 9、4 20、5 10、6 358 | 19 | 404 | highlander 19 | 1 5、2 14 | 11.400 | 404 | 0 | 0 |
| 2000 | abyssal 508、highlander 45 | 1 17、2 18、3 13、4 15、5 6、6 484 | 30 | 523 | highlander 30 | 1 11、2 18、3 1 | 18 | 523 | 0 | 0 |
| 3000 | abyssal 427、highlander 57 | 1 6、2 30、3 26、4 12、5 6、6 404 | 37 | 447 | highlander 37 | 1 4、2 30、3 3 | 22.200 | 447 | 0 | 0 |
| 4242 | abyssal 390、highlander 56 | 1 24、2 19、3 12、4 13、5 3、6 375 | 29 | 417 | highlander 29 | 1 10、2 19 | 17.400 | 417 | 0 | 0 |

- stock_herbs（学習の対策。LearningCountermeasures）は、本人の今いる位置から手の届く帯域（Harvesting.reachableBands。goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値は置いていない）の薬草だけを harvestProduct へ渡して集める。薬草の種は shadowless_fern（無影シダ、帯2）だけ。手の届く帯域に薬草がなければ蓄え・パーツ・生態系の減少・体力消費のどれも起こさず、対策は成立しなかった（false）。「手の届く範囲になく集めなかった」と「手の届く範囲だったが量0だった」は集められなかった時の内訳（後者は枯渇など）。「範囲外で…起きた」は、手の届く帯域に薬草がないのに蓄え・生態系の減少・体力消費のどれかが起きた件数（構造上0。経路を通らなければ未検証）。試みた延べが0なら経路を通らなかったので未検証。FORAGE_EFFORT（0.6）・FORAGE_ENERGY（6）は変えていない。

- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（パッチ番号はあるが本人のxとは結びつかない）。同じ帯域に入っていれば、帯域の中のどこにいても集められる。新しい場所の仕組みは作っていない。(2) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、SpatialCountermeasures など）は今回広げていない。

### 衣の材を採る（cloth:<経路>:。実行全体。processClothingCare の繕い／makeClothing の自分の衣・子の衣）

#### 繕い（processClothingCare）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 衣が動いた件数 | 手の届く範囲になく採らなかった | 手の届く範囲だったが最低量に足りなかった | 範囲外で生態系減少・衣の変化・技能・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 自分の衣（makeClothing。本人が着る）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 衣が動いた件数 | 手の届く範囲になく採らなかった | 手の届く範囲だったが最低量に足りなかった | 範囲外で生態系減少・衣の変化・技能・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal 37、highlander 4 | 1 3、3 38 | 3 | 38 | highlander 3 | 1 3 | 3.600 | 3 | 38 | 0 | 0 |
| 2000 | abyssal 14、highlander 5 | 1 5、3 14 | 5 | 14 | highlander 5 | 1 5 | 6.000 | 5 | 14 | 0 | 0 |
| 3000 | abyssal 30、highlander 1 | 3 30、6 1 | 0 | 31 | 0 | 0 | 0 | 0 | 31 | 0 | 0 |
| 4242 | abyssal 36、highlander 4 | 1 3、3 36、6 1 | 3 | 37 | highlander 3 | 1 3 | 3.600 | 3 | 37 | 0 | 0 |

#### 子の衣（makeClothing。親が採って子に作る）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 衣が動いた件数 | 手の届く範囲になく採らなかった | 手の届く範囲だったが最低量に足りなかった | 範囲外で生態系減少・衣の変化・技能・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 衣の繕い（processClothingCare）と衣作り（makeClothing）は、採る本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。goHarvest・SelfProvision・stock_herbs と同じ既存の判定。新しい半径・閾値は置いていない）の材だけを harvestProduct へ渡して採る。材は人間 reeds（帯4）・海の民 coral（帯5）・山の民 mistMoss（帯1・2）。手の届く帯域にその種族の材の帯がなければ、生態系の減少・衣の変化・sew技能・体力消費のどれも起こさず、その試みは成立しなかった。MEND_EFFORT・MEND_MIN・CLOTHING_EFFORT・CLOTHING_MIN・体力消費（繕い2・作る4）・衣の回復量は変えていない。

- 試みた延べは、材を採る手前（繕う・作ると決めた時点）に届いた試みの数。「範囲外」は手の届く帯域に材の帯がなかった件数。「範囲外で…起きた」は、範囲外の試みのあと生態系・衣・sew技能・体力のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0なら、その経路を通らなかったので未検証。state.necessities.cloth の既存の欄のうち tries は、範囲外の試みも含めた「繕う・作ると決めた数」のまま（範囲外では noMaterial・materialShort を増やさない。このレポートには出していない）。

- 未接続：(1) 子に作る場合、子が本人のそばにいるかは今回接続した（直後の clothAt。cloth:child: の延べは子が在場していた試みだけになった。繕い・自分の衣は従来どおり）。(2) 住まい（buildDwellingAt の harvestProduct）はこの欄では扱わず、直後の「住まいの材を採る」で別に測る。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue・CaveOmens など）は今回広げていない。

### 子の衣を作る時の子の在場（clothAt:child:。実行全体。Exposure の makeClothing の子の衣。子が親から AT_VENUE_M=60m 以内にいる時だけ材の採取と衣作りへ進む）

| シード | 体力条件を満たして子が在場していた延べ（種族別） | 体力条件を満たして子が在場していなかった延べ（種族別） | 在場していないのに生態系・子の衣・親の体力・技能・回数が動いた | 不在の子を見送って残りの子へ進んだ延べ（種族別） | 見送りの後、在場する子へ作れた延べ（種族別） | 見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ（種族別） | 見送りなしに、不在でない失敗で従来どおり止まった延べ（種族別） | state.necessities.cloth の tries child（作ると決めた数。在場を問わず従来の意味） |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a（下の cloth:child: の試みた延べは在場していた分だけ） |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a（下の cloth:child: の試みた延べは在場していた分だけ） |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a（下の cloth:child: の試みた延べは在場していた分だけ） |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | n/a（下の cloth:child: の試みた延べは在場していた分だけ） |

- 子の衣（makeClothing の wearer が本人でない場合。processClothingCare から）は、呼び出し条件・子の選び方（衣のない／身をさらす子・親の体力30以上）・体力20未満で作れない扱い・reachableBands・CLOTHING_EFFORT・CLOTHING_MIN・体力消費4・最低量に足りない時の扱い（体力4を使い noMaterial と materialShort を増やして false）・衣の回復量を従来のままにして、子が親 a から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ、既存の材の採取と衣作りへ進む。子が在場していなければ、生態系・子の衣と clothingSpecies・親の体力・sew技能・made・clothingMade・materialShort・noMaterial のどれも動かさず、作れなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。自分の衣は従来どおり。

- 延べは、makeClothing が体力20以上で子の在場の判定に届いた1回ごとの数（体力20未満で先に false になる分は含まない）。「在場していないのに動いた」は、在場していなかった試みのあとに材の生態系・親の体力・sew技能・子の衣と clothingSpecies・made・clothingMade・materialShort・noMaterial のどれかが動いた件数（構造上0。経路を通らなければ未検証）。上の cloth:child: の試みた延べ以下は、在場の判定が材を採る手前に入ったため、子が在場していた試みだけを数える（前回までの延べは在場の判定なしの数で意味が違う）。state.necessities.cloth の tries は従来どおり「作ると決めた数」で、在場していない試みも数える（tired も従来どおり）。呼び出し側（processClothingCare）は、子の衣が false で、理由が「子が親から AT_VENUE_M の外にいる（不在）」だけの時（失敗のあと親の体力が20以上で、子が不在）は、その子には何も動かさずに残りの子を既存の順と条件のまま続けて見る（見送り）。不在でない失敗（体力20未満・材の帯が手の届く帯域外・最低量に足りない等）は従来どおり break のまま。見送りの延べ・見送りの後に在場する子へ作れた延べ・見送りの後／見送りなしで不在でない失敗で止まった延べは測定のためだけで、判断には戻さない（経路を通らなければ未検証）。

- 未接続：拠点が整った後の moveIn や既存拠点への移り、実体への在場、家族の蓄えへの在場、亡くなった人の衣の受け渡し（passOnClothing）、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 住まいの材を採る（dwell:<経路>:。実行全体。buildDwellingAt）

#### 通常の住まい（buildDwelling。学習の対策から。建てる場所は本人の故郷 homeX/homeY）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 住まいが建った件数（種族別） | 住まいが建った件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが最低量に足りなかった | 範囲外で生態系減少・住まいの変化・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### Family の拠点づくり（ensureBase。建てる場所は二人のあいだ）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 住まいが建った件数（種族別） | 住まいが建った件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが最低量に足りなかった | 範囲外で生態系減少・住まいの変化・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 住まいの材（buildDwellingAt）は、建てる本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。衣・薬草・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。材は人間 materials（帯4）・海の民 coral（帯5）・山の民 mistMoss（帯1・2）。手の届く帯域にその種族の住まいの材の帯がなければ、生態系の減少・住まいの変化・体力消費（12）・materialShort のどれも起こさず、建てられなかった（null）。手の届く範囲だったが量が DWELLING_MIN に足りない時の扱い（体力12を使い materialShort を増やして null）と、DWELLING_EFFORT（3）・DWELLING_MIN（2.5）・体力消費12は変えていない。

- 試みた延べは、材を採る手前（buildDwellingAt に届いた試みの数）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・体力・住まい（差し替えや耐久）・dwellingsBuilt・materialShort のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。Family 側は、null が返ると baseBuildFailed と conceptionDeferred を数える既存の扱いのまま（範囲外の試みもこの失敗に数えられる。このレポートの「拠点」欄はその既存の欄）。

- 未接続：(1) 建てる場所（homeX/homeY や Family が決めた x/y）への在場は今回接続した（直後の dwellAt。dwell: の延べは在場していた本人の試みだけになった）。(2) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(3) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue（修繕の材）・CaveOmens など）は今回広げていない。(4) 子に衣を作る場合の子の在場は今回接続した（clothAt）。

### 住まいを建てる場所への在場（dwellAt:<経路>:。実行全体。Exposure の buildDwellingAt。建てる場所（x,y）から AT_VENUE_M=60m 以内に本人がいる時だけ材の採取と建築へ進む）

| シード | 経路 | 在場していた延べ（種族別） | 在場していなかった延べ（種族別） | 在場していないのに生態系・住まい・体力・回数が動いた |
| --- | --- | --- | --- | --- |
| 1000 | 通常（buildDwelling。建てる場所は故郷 homeX/homeY） | 0 | 0 | 0 |
| 1000 | Family の拠点づくり（二人のあいだ） | 0 | 0 | 0 |
| 2000 | 通常（buildDwelling。建てる場所は故郷 homeX/homeY） | 0 | 0 | 0 |
| 2000 | Family の拠点づくり（二人のあいだ） | 0 | 0 | 0 |
| 3000 | 通常（buildDwelling。建てる場所は故郷 homeX/homeY） | 0 | 0 | 0 |
| 3000 | Family の拠点づくり（二人のあいだ） | 0 | 0 | 0 |
| 4242 | 通常（buildDwelling。建てる場所は故郷 homeX/homeY） | 0 | 0 | 0 |
| 4242 | Family の拠点づくり（二人のあいだ） | 0 | 0 | 0 |

- 住まい（buildDwellingAt）は、通常の呼び出し条件（体力35以上・既存の住まいの耐久0.6以下）・Family の呼び出し条件・場所の選び方・reachableBands・DWELLING_MATERIAL・DWELLING_EFFORT・DWELLING_MIN・体力12・最低量に足りない時の扱いを従来のままにして、建てる場所（x,y）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内に本人がいる時だけ、既存の材の採取と建築へ進む。在場していなければ、生態系・住まい（差し替えや耐久）・体力・dwellingsBuilt・materialShort のどれも動かさず、建てられなかった（null）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。

- 延べは buildDwellingAt に届いた1回ごとの数。「在場していないのに動いた」は、在場していなかった試みのあとに材の種の生態系・体力・住まい・dwellingsBuilt・materialShort のどれかが動いた件数（構造上0。経路を通らなければ未検証）。上の「住まいの材を採る（dwell:）」の試みた延べ以下は、在場の判定が材を採る手前に入ったため、在場していた本人の試みだけを数える（前回までの延べは在場の判定なしの数で意味が違う）。Family 側は、null が返ると baseBuildFailed と conceptionDeferred を数える既存の扱いのまま（在場していなかった試みもこの失敗に数えられる。「拠点」欄はその既存の欄）。通常側は、null のあとの呼び出し側（学習の対策）の既存の扱いのまま。

- 未接続：拠点が整った後の moveIn や既存拠点への移り、子・実体への在場、家族の蓄えへの在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 道しるべの設置・手入れへの在場（waymarkAt:<新規|手入れ>:。実行全体。SpatialCountermeasures の setWaymark。対象（手入れは既存の道しるべ、新規は at）から AT_VENUE_M=60m 以内にいる時だけ材の採取と設置・手入れへ進む）

| シード | 対象 | 体力条件を満たして在場していた延べ（種族別） | 体力条件を満たして在場していなかった延べ（種族別） | 在場していないのに生態系・道しるべ・体力・回数が動いた |
| --- | --- | --- | --- | --- |
| 1000 | 新規 | highlander 5 | 0 | 0 |
| 1000 | 手入れ | 0 | 0 | 0 |
| 2000 | 新規 | highlander 2 | 0 | 0 |
| 2000 | 手入れ | 0 | 0 | 0 |
| 3000 | 新規 | 0 | 0 | 0 |
| 3000 | 手入れ | 0 | 0 | 0 |
| 4242 | 新規 | 0 | 0 | 0 |
| 4242 | 手入れ | 0 | 0 | 0 |

- 道しるべ（setWaymark）は、最後に迷った・見えなかった記憶の場所 at（なければ本人）を選び、at から既存 MARK_APART_M（150m）未満に既存の道しるべがあればそれを手入れ（wear を0）、なければ at に新規の道しるべ・landmark・waymarksSet を足す。この選び方と体力25以上は従来のまま。そのうえで、実際に手を入れる対象（手入れは既存の道しるべ、新規は at）から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内に本人がいる時だけ、既存の材の採取（reachableBands・MARK_EFFORT）と設置・手入れ（MARK_ENERGY）へ進む。在場していなければ、生態系・道しるべ／landmark・wear・waymarksSet・体力のどれも動かさず、成立しなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない。荷縛り bind_load は本人の荷なので対象外。

- 延べは、setWaymark が体力25以上で在場の判定に届いた1回ごとの数（体力不足で最初に false になる分は含まない）。「在場していないのに動いた」は、在場していなかった試みのあとに材の生態系・体力・既存の道しるべの wear・道しるべ／landmark の数・waymarksSet のどれかが動いた件数（構造上0。経路を通らなければ未検証）。以下の spatialMat の waymark_new／waymark_tend の延べは、在場していた本人の試みだけを数える（在場の判定が材を採る手前に入ったため。前回までの延べは在場の判定なしの数で意味が違う）。bind_load は従来どおり。

### 道しるべ・荷縛りの材を採る（spatialMat:<経路>:。実行全体。SpatialCountermeasures の setWaymark・bind_load）

#### 道しるべを新しく立てる（set_waymark。近くに既存の道しるべがない場合。材は materials＝黒木マングローブ・帯4）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・変化・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | highlander 5 | 3 5 | 0 | highlander 5 | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 5 | 0 | 0 |
| 2000 | highlander 2 | 1 1、3 1 | 0 | highlander 2 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 2 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 道しるべを手入れする（set_waymark。近くに既存の道しるべがある場合。材は materials・帯4）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・変化・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 荷を縛る（bind_load。材は reeds＝塩華アシ・帯4）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・変化・体力消費が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | highlander 1 | 1 1 | 0 | highlander 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | highlander 1 | 1 1 | 0 | highlander 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |
| 4242 | highlander 1 | 1 1 | 0 | highlander 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 |

- 道しるべ（setWaymark）と荷縛り（bind_load）の材は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。道しるべは materials（黒木マングローブ・帯4だけ）、荷縛りは reeds（塩華アシ・帯4だけ）。手の届く帯域に帯4がなければ、生態系の減少・道しるべや荷縛りの変化・体力消費のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり false（体力は使わない）。MARK_EFFORT・MARK_ENERGY・MARK_APART_M・BIND_EFFORT・荷縛りの体力1は変えていない。

- 試みた延べは、材を採る手前に届いた数（道しるべは体力25未満で材を採る前に false になる分を含まない。従来から同じ順序）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・体力・道しるべ（既存の摩耗・数・landmarks・waymarksSet）・荷縛り（bindUntil・loadsBound）のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 道しるべを立てる場所（at）・手入れする道しるべへの在場は今回接続した（上の waymarkAt）。(2) 建てる場所（住まいの homeX/homeY・Family の x/y）への在場は今回接続した（上の dwellAt）。(3) 子に衣を作る場合の子の在場は今回接続した（clothAt）。(4) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(5) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業、Fatigue（修繕の材）・CaveOmens など）は今回広げていない。

### 修繕の住まい・施設への在場（mendAt:<対象>:。実行全体。Fatigue の mendThing。住まいは DWELLING_REACH の内、施設は400m内のうち AT_VENUE_M=60m の内にいる時だけ候補）

| シード | 対象 | 気づいている兆しがあって在場していた候補の延べ（種族別） | 在場していなかったため候補にならなかった延べ（種族別） |
| --- | --- | --- | --- |
| 1000 | 住まい | 0 | 0 |
| 1000 | 施設 | 0 | 0 |
| 2000 | 住まい | 0 | 0 |
| 2000 | 施設 | 0 | 0 |
| 3000 | 住まい | 0 | 0 |
| 3000 | 施設 | 0 | 0 |
| 4242 | 住まい | 0 | 0 |
| 4242 | 施設 | 0 | 0 |

- 在場していないのに生態系・対象・体力・回数が動いた件数（住まい・施設の候補のうち在場していなかったものの状態、または直す物が選ばれなかった時の生態系・体力・mended・mendNoMaterial が、呼び出しの前後で動いた件数。構造上0。経路を通らなければ未検証。キーごと）:
  - シード1000: 0
  - シード2000: 0
  - シード3000: 0
  - シード4242: 0
- 修繕（mendThing）の直す候補：道具は本人の持ち物として従来どおり。住まいは本人が Fatigue 既存の DWELLING_REACH（0.03。wearDwellings・Exposure と同じ「住まいの中とみなす距離」）の内にいる時だけ、施設は既存の400m（MEND_REACH_M）で探した上で、既存の Venues.AT_VENUE_M（60m。Venues.isAt）の内にいる時だけ候補にする。候補の中での優先（兆しの段、同じなら道具→住まい→施設）は従来のまま。在場していない住まい・施設は候補にならず、兆しの段の比べにも入らない。生態系・疲労・丈夫さ／wear・兆し・履歴・体力・mended・mendNoMaterial のどれも動かさない。新しい半径・閾値・移動や旅・記憶・在庫・修繕の所要時間は置いていない。MEND_MIN_ENERGY・MEND_ENERGY・MEND_EFFORT・MEND_SHARE・MEND_SKILL・MEND_REACH_M・DWELLING_REACH・reachableBands・兆しの段・量0の扱いは変えていない。

- 候補の延べは、mendThing が呼ばれた1回ごとに、気づいている兆し（noticedSign>0）のある本人の住まい／400m内の施設を、在場していた／していなかったに分けて数えた（体力不足などで材を採る前に false になる呼び出しも含む。直す物の選び方の比べとは別に数える）。以下の mendMat の「試みた延べ」などは、候補に残った対象（道具・在場していた住まい・施設）だけを数える（在場の判定が選び方に入ったため。前回までの mendMat の延べは在場の判定なしの数で、住まい・施設は意味が違う。道具は従来どおり）。

### 修繕の材を採る（mendMat:<対象>:。実行全体。Fatigue の mendThing。対策 mend）

#### 道具（材は materials＝帯4。本人の持つ道具 a.hasTool）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 試みた延べ（材別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた件数（材別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 成立した件数（材別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・対象の変化・体力消費・mendNoMaterial が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 住まい（材は人間 materials＝帯4・海の民 coral＝帯5・山の民 mistMoss＝帯1・2。本人の住まい a.dwelling）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 試みた延べ（材別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた件数（材別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 成立した件数（材別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・対象の変化・体力消費・mendNoMaterial が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 施設（材は materials＝帯4。本人から400m 内の建物 state.buildings。400m は従来のまま）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 試みた延べ（材別） | 手の届く帯域に材の帯が含まれていた（種族別） | 手の届く帯域に材の帯が含まれていなかった（種族別） | 手の届く帯域に材の帯が含まれていた | 手の届く帯域に材の帯が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた件数（材別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 成立した件数（材別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・対象の変化・体力消費・mendNoMaterial が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 修繕（mendThing）の材は、直す本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。手の届く帯域にその材の帯がなければ、生態系の減少・道具／住まい／施設の変化・体力消費（8）・mendNoMaterial のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり mendNoMaterial を増やして false。MEND_MIN_ENERGY・MEND_ENERGY・MEND_EFFORT・MEND_SHARE・MEND_SKILL・MEND_REACH_M は変えていない。

- 試みた延べは、材を採る手前（直す対象があり、体力が MEND_MIN_ENERGY 以上）に届いた数。対象がない・体力不足で材を採る前に false になる分は含まない（従来から同じ順序）。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・本人の体力・直す対象（疲労・兆し・耐久）・mended・mendNoMaterial のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその対象の経路を通らなかったので未検証。洞窟の補強（CaveOmens の shoreUp）はこの欄に含まれない。

- 未接続：(1) 本人が直す住まい・施設に在場しているかは今回接続した（上の mendAt）。(2) 子に衣を作る場合の子の在場は今回接続した（clothAt）。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（CaveOmens の shoreUp、Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。

### 洞窟の補強の穴への在場（shoreAt:<対象>:。実行全体。CaveOmens の shoreUp。穴の縁から AT_VENUE_M=60m 以内にいる時だけ材の採取と補強へ進む）

| シード | 対象 | 穴が選ばれ体力条件を満たした延べ（種族別） | 着いていた（縁から60m以内）件数（種族別） | 着いていなかった（縁から60m超）件数（種族別） | 着いていないのに生態系・穴・体力・回数が動いた |
| --- | --- | --- | --- | --- | --- |
| 1000 | 予兆 | 0 | 0 | 0 | 0 |
| 1000 | 深い穴 | 0 | 0 | 0 | 0 |
| 2000 | 予兆 | 0 | 0 | 0 | 0 |
| 2000 | 深い穴 | 0 | 0 | 0 | 0 |
| 3000 | 予兆 | 0 | 0 | 0 | 0 |
| 3000 | 深い穴 | 0 | 0 | 0 | 0 |
| 4242 | 予兆 | 0 | 0 | 0 | 0 |
| 4242 | 深い穴 | 0 | 0 | 0 | 0 |

- 洞窟の補強（shoreUp）は、気づいた予兆のある穴（nearestWarned）または落盤を経験した本人の近くの深い穴（nearestDeepHole）を既存の350m（NEAR_M。穴の縁から）で探して選んだあと、本人が選ばれた穴の縁から既存の「着いたとみなす距離」Venues.AT_VENUE_M（60m）以内にいる時だけ、既存の材の採取（下の shoreMat）と補強へ進む。350m以内でも60m超なら、生態系・穴の丈夫さ・shoredUntil・履歴・体力・shored・mended.cave のどれも動かさず、成立しなかった（false）。新しい半径・閾値・移動や旅・記憶・在庫・補強の所要時間は置いていない。体力25以上・reachableBands・SHORE_EFFORT・SHORE_ENERGY・SHORE_GAIN・NEAR_M・予兆の段と距離・量0の扱いは変えていない。

- 「穴が選ばれ体力条件を満たした延べ」は、穴が見つかり体力が25以上で、在場の判定の手前に届いた数。「着いていないのに…動いた」は、着いていなかった試みのあとに材の種の生態系・本人の体力・穴の丈夫さ・shoredUntil・履歴・shored・mended.cave のどれかが動いた件数（構造上0。測定のためだけで判断には戻さない）。延べが0ならこの経路を通らなかったので未検証。

- 以下の shoreMat の「試みた延べ」などは、今回から「穴に着いていた本人の試み」だけを数える（在場の判定より後ろで数えるため。前回までのレポートの shoreMat の延べは在場の判定なしの数で、意味が違う）。

### 洞窟の補強の材を採る（shoreMat:<対象>:。実行全体。CaveOmens の shoreUp。対策 shore_up）

#### 気づいた予兆のある穴（nearestWarned。材は materials＝黒木マングローブ・帯4）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に帯4が含まれていた（種族別） | 手の届く帯域に帯4が含まれていなかった（種族別） | 手の届く帯域に帯4が含まれていた | 手の届く帯域に帯4が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・穴の変化・体力消費・回数の増加が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

#### 近くの深い穴（落盤を経験した本人が nearestDeepHole で探した穴。材は同じく帯4）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に帯4が含まれていた（種族別） | 手の届く帯域に帯4が含まれていなかった（種族別） | 手の届く帯域に帯4が含まれていた | 手の届く帯域に帯4が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 成立した件数（種族別） | 成立した件数（本人の帯域別） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・穴の変化・体力消費・回数の増加が起きた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 洞窟の補強（shoreUp）の材は、補強する本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけを harvestProduct へ渡して採る。materials は黒木マングローブ（帯4）だけ。手の届く帯域に帯4がなければ、生態系の減少・穴の丈夫さ・shoredUntil・履歴・体力消費（SHORE_ENERGY）・shored・mended.cave のどれも起こさず、成立しなかった（false）。手の届く範囲だったが量0の時は従来どおり何も変えず false。体力25以上・SHORE_EFFORT・SHORE_ENERGY・SHORE_GAIN・NEAR_M は変えていない。

- 試みた延べは、材を採る手前（補強する穴が見つかり、体力が25以上）に届いた数。穴がない・体力不足で材を採る前に false になる分は含まない（従来から同じ順序）。「予兆」は気づいた予兆のある穴が選ばれた分、「深い穴」は気づいた予兆がなく、落盤を経験した本人が近くの深い穴を選んだ分。「範囲外で…起きた」は、範囲外の試みのあと材の種の生態系・本人の体力・穴の丈夫さ・shoredUntil・履歴・shored・mended.cave のどれかが動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 補強する穴そのものへの在場は今回接続した（上の shoreAt）。(2) 住まい自体・施設自体への在場、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(3) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(4) 他の harvestProduct の呼び出し先（Desires の rawFood（人間の自立欲の採取は接続済み）、IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。

### 人間の自立欲の採取（forageMat:。実行全体。Desires の forageForSelf の人間の経路。rawFood は帯1〜6に種がある）

| シード | 試みた延べ（本人の帯域別） | 手の届く帯域に rawFood の種が含まれていた | 手の届く帯域に rawFood の種が含まれていなかった | 採れた件数（本人の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（本人の帯域:種の帯域。量） | 手の届く範囲になく採らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系減少・パーツの付与・満腹・体力・forages が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 人間の自立欲の採取（forageForSelf）の食料は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の rawFood だけを harvestProduct へ渡して採る。手の届く帯域に rawFood の種がなければ、生態系の減少・パーツの付与・満腹・体力消費（4）・forages・自立欲の充足のどれも起こさず戻る（量0の時と同じ既存の扱い）。体力25以上・FORAGE_EFFORT・FORAGE_SATIETY・体力消費4は変えていない。海・山の民の feedSelf の経路は今回の対象でなく、変えていない（この表の欄にも含まれない）。

- 試みた延べは、体力25以上の人間が自立欲で採取に届いた数（体力不足で最初に戻る分は含まない。従来から同じ順序）。「範囲外で…起きた」は、試みのあと手の届く帯域の外の rawFood の生態系・その種の personalTaken（パーツの付与の台帳）が動いた件数、または何も採れなかったのに満腹・体力・forages が動いた件数（構造上0）。試みた延べが0ならその経路を通らなかったので未検証。rawFood は帯1〜6のすべてに種があるので、どの位置の本人にも rawFood の帯が1つ以上は手の届く帯域に含まれる（含まれなかった件数は構造上0に近い）。

- 未接続：(1) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(2) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(3) 他の harvestProduct の呼び出し先（ConceptEmergence の蓄え場・NecessityConcepts の衣の材の溜め場の担い手は接続済み。残りは IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。

### 蓄え場の担い手の採取（cacheForage:rawFood:。実行全体。ConceptEmergence の溜め場×運び物。飢えが動機）

| シード | 試みた延べ（担い手の種族別） | 試みた延べ（担い手の帯域別） | 手の届く帯域に rawFood の種が含まれていた | 手の届く帯域に rawFood の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（担い手の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（担い手の帯域:種の帯域。量） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 上限で切れて蓄えに入らなかった量（計） | 範囲外で生態系減少・蓄え・体力が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 蓄え場の担い手の採取（cacheForage:herbs:。実行全体。ConceptEmergence の溜め場×運び物。傷・毒が動機）

| シード | 試みた延べ（担い手の種族別） | 試みた延べ（担い手の帯域別） | 手の届く帯域に herbs の種が含まれていた | 手の届く帯域に herbs の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（担い手の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（担い手の帯域:種の帯域。量） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 上限で切れて蓄えに入らなかった量（計） | 範囲外で生態系減少・蓄え・体力が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal 234、highlander 328 | 1 140、2 80、3 79、4 38、5 12、6 213 | 134 | 428 | highlander 134 | 1 44、2 80、3 10 | 53.600 | 1:2 17.600、2:2 32.000、3:2 4.000 | 428 | 0 | 0.800 | 0 |
| 2000 | abyssal 165、highlander 244 | 1 60、2 85、3 70、4 29、6 165 | 131 | 278 | highlander 131 | 1 33、2 85、3 13 | 52.400 | 1:2 13.200、2:2 34.000、3:2 5.200 | 278 | 0 | 0.600 | 0 |
| 3000 | abyssal 113、highlander 249 | 1 38、2 89、3 78、4 44、6 113 | 109 | 253 | highlander 109 | 1 11、2 89、3 9 | 43.600 | 1:2 4.400、2:2 35.600、3:2 3.600 | 253 | 0 | 0.200 | 0 |
| 4242 | abyssal 114、highlander 293 | 1 127、2 69、3 64、4 33、5 2、6 112 | 117 | 290 | highlander 117 | 1 39、2 69、3 9 | 46.800 | 1:2 15.600、2:2 27.600、3:2 3.600 | 290 | 0 | 0.400 | 0 |

- 蓄え場の担い手の採取（ConceptEmergence.runEffects の溜め場×運び物のうち、海・山の民の生理が動機のもの（NativeConcepts）と曝露が動機のもの（NecessityConcepts）を除く経路）は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の産出物（rawFood／herbs）だけを harvestProduct へ渡して集める。手の届く帯域にその産出物の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。手の届く帯域だった場合は従来どおり（量0でも体力を1使う・inst.stock を CACHE_CAP=5 で切る）で、keeper.energy>30・CACHE_EFFORT・体力消費1の値は変えていない。飢えた近くの人が溜め場から食べる経路・治療者が薬草を取る drawConceptHerbs・印・当番などの他の効き目は変えていない。

- 試みた延べは、担い手がいて inst.stock < CACHE_CAP かつ体力30超の時に集める手前まで届いた数（これらを満たさない分は含まない。従来から同じ条件）。herbs は無影シダの帯2だけに種がある（rawFood は帯1〜6）。「範囲外で…起きた」は、試みのあと手の届く帯域の外のその産出物の生態系が減った件数、または手の届く帯域になかったのに蓄え・体力が動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(2) 担い手が実体 inst の場所自体に在場しているかは広げていない（担い手の位置と inst.x/y の距離は問わない）。(3) CACHE_CAP で切れて蓄えに入らなかった分は、生態系から減ったまま行き先がない（従来から同じ。上の「上限で切れて蓄えに入らなかった量」に生の量を出すだけ）。(4) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(5) 他の harvestProduct の呼び出し先（IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。概念の発明・存続・後継者など第3段階の仕組み自体も広げていない。

### 衣の材の溜め場の担い手の採取（storeForage:reeds:。実行全体。NecessityConcepts の溜め場×運び物×曝露。担い手が人間の材）

| シード | 試みた延べ（担い手の種族別） | 試みた延べ（担い手の帯域別） | 手の届く帯域に reeds の種が含まれていた | 手の届く帯域に reeds の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（担い手の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（担い手の帯域:種の帯域。量） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 上限で切れて蓄えに入らなかった量（計） | 範囲外で生態系減少・蓄え・体力が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 衣の材の溜め場の担い手の採取（storeForage:coral:。実行全体。NecessityConcepts の溜め場×運び物×曝露。担い手が海の民の材）

| シード | 試みた延べ（担い手の種族別） | 試みた延べ（担い手の帯域別） | 手の届く帯域に coral の種が含まれていた | 手の届く帯域に coral の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（担い手の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（担い手の帯域:種の帯域。量） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 上限で切れて蓄えに入らなかった量（計） | 範囲外で生態系減少・蓄え・体力が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 衣の材の溜め場の担い手の採取（storeForage:mistMoss:。実行全体。NecessityConcepts の溜め場×運び物×曝露。担い手が山の民の材）

| シード | 試みた延べ（担い手の種族別） | 試みた延べ（担い手の帯域別） | 手の届く帯域に mistMoss の種が含まれていた | 手の届く帯域に mistMoss の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（担い手の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（担い手の帯域:種の帯域。量） | 手の届く範囲になく集めなかった | 手の届く範囲だったが量0だった | 上限で切れて蓄えに入らなかった量（計） | 範囲外で生態系減少・蓄え・体力が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 衣の材の溜め場の担い手の採取（NecessityConcepts.runClothingStore。曝露が動機の溜め場×運び物）は、担い手 keeper の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の、担い手の種族の衣の材（人間 reeds＝帯4、海の民 coral＝帯5、山の民 mistMoss＝帯1・2）だけを harvestProduct へ渡して集める。手の届く帯域にその材の種がなければ、生態系の減少・inst.stock の変化・担い手の体力消費のどれも起こさない。手の届く帯域だった場合は従来どおり（量0でも体力を1使う・inst.stock を STORE_CAP=5 で切る）で、keeper.energy>30・STORE_EFFORT=0.4・体力消費1・CLOTH_UNIT=0.6・EXPOSED=0.2 の値は変えていない。溜め場の近くの同じ種族の者が材を受け取って衣を仕立てる経路と、その距離・曝露・衣の条件は変えていない。

- 試みた延べは、担い手がいて inst.stock < STORE_CAP かつ体力30超の時に集める手前まで届いた数（これらを満たさない分は含まない。従来から同じ条件）。「範囲外で…起きた」は、試みのあと手の届く帯域の外のその材の生態系が減った件数、または手の届く帯域になかったのに蓄え・体力が動いた件数（構造上0。経路を通らなければ未検証）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても採れる）。(2) 担い手が実体 inst の場所自体に在場しているかは広げていない（担い手の位置と inst.x/y の距離は問わない）。(3) STORE_CAP で切れて蓄えに入らなかった分は、生態系から減ったまま行き先がない（従来から同じ。上の「上限で切れて蓄えに入らなかった量」に生の量を出すだけ）。(4) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場は今回接続した（clothAt）。(5) 他の harvestProduct の呼び出し先（IndustrySupplyChainEngine のマクロ産業など）は今回広げていない。概念の発明・存続・後継者など第3段階の仕組み自体も広げていない。

### 漁師・猟師の野生の食料の採取（fishWild:。実行全体。IndustrySupplyChainEngine の deliverWorkerFood の fisher_hunter。人間）

| シード | 試みた延べ（種族別） | 試みた延べ（本人の帯域別） | 手の届く帯域に rawFood の種が含まれていた | 手の届く帯域に rawFood の種が含まれていなかった | 採れた件数（種族別） | 採れた件数（本人の帯域別） | 採れた量（計） | 採れた種の帯域別内訳（本人の帯域:種の帯域。量） | 手の届く範囲になく獲らなかった | 手の届く範囲だったが量0だった | 範囲外で生態系の減少・パーツの台帳が動いた | 範囲外なのに蓄えの品目・パーツが動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 漁師・猟師の野生の食料の採取（deliverWorkerFood の fisher_hunter。周期6 Tick。atWorkNow の間だけ supplyProgress が進み、一巡した時に harvestWildFood を呼ぶ。海・山の民の食料職は手前で分かれるのでこの分岐へ届くのは人間）は、一巡した時の本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）の rawFood だけを harvestWildFood → harvestProduct へ渡して獲る。手の届く帯域に rawFood の種がなければ、生態系の減少・a.larder の品目・partsTaker のパーツのどれも動かない。手の届く帯域だった場合の既存の扱いと値（周期6 Tick・WILD_HARVEST_PER_WORKER=3.55・FISHING_GROUNDS=10・土地ごとの混み合い・days と workCapacity・品目の割り当て・partsTaker・仕事の一巡り・自給分と余りの測定・量0の扱い）は変えていない。

- 試みた延べは、漁師・猟師が仕事の周期を一巡して野生の食料を獲る手前まで届いた数。「範囲外で…動いた」は、試みのあと手の届く帯域の外の rawFood の生態系・その種の personalTaken（パーツの台帳）が動いた件数。「範囲外なのに蓄えの品目・パーツが動いた」は、手の届く帯域に rawFood の種がなかったのに a.larder の生食料合計・手元の素材が動いた件数（構造上0）。rawFood は帯1〜6のすべてに種があるので、どの位置の本人にも手の届く帯域に rawFood の帯が1つ以上は含まれる（含まれなかった件数は構造上0に近い）。試みた延べが0ならその経路を通らなかったので未検証（人間が0人・仕事場に着いた漁師・猟師がいない場合を含む）。人口・着火数を出すためにこの経路へ寄せてはいない。

- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても獲れる）。(2) 周期の途中で仕事場や職が変わった分を帯域別に配ることはしていない（一巡した時の現在位置だけで決める）。(3) MacroTick で workedTicks を集計する runPrimaryIndustry の林業・漁師副産物の harvestProduct（materials・reeds・herbs・mistMoss・coral）は、集計時点の位置が働いた場所とは限らないので今回は現在位置で切っていない。(4) 養殖・農耕・牧畜の栽培生産、海の民の eatSeaBiomass の SEA_BANDS は広げていない。(5) 本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(6) 上限（CACHE_CAP・STORE_CAP など）で切れて蓄えに入らなかった分の行き先は広げていない。

### 海のバイオマスを食べる（seaEat:meal:。実行全体。NativeMetabolism の eatSeaBiomass。通常の食事（feedAbyssal））

| シード | 試みた延べ（本人の帯域別） | 手の届く海の帯域があった | 手の届く海の帯域がなかった | 食べられた件数（本人の帯域別） | 食べられた量（計） | 採れた種の帯域別内訳（本人の帯域:種の帯域。量） | 手の届く範囲になく食べなかった | 手の届く範囲だったが量0だった | 範囲外で生態系の減少・パーツの台帳が動いた | 共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 5 5388、6 65269 | 70657 | 0 | 5 5388、6 34323 | 14506.705 | 5:5 2742.474、5:6 6.767、6:5 5571.444、6:6 6186.020 | 0 | 30946 | 0 | 0 |
| 2000 | 5 5176、6 65123 | 70299 | 0 | 5 5176、6 34396 | 14701.535 | 5:5 2619.853、5:6 7.274、6:5 5684.877、6:6 6389.530 | 0 | 30727 | 0 | 0 |
| 3000 | 5 5270、6 65281 | 70551 | 0 | 5 5270、6 34325 | 14513.177 | 5:5 2658.742、5:6 6.283、6:5 5611.115、6:6 6237.037 | 0 | 30956 | 0 | 0 |
| 4242 | 5 5453、6 64490 | 69943 | 0 | 5 5453、6 34039 | 14523.329 | 5:5 2782.124、5:6 7.501、6:5 5619.232、6:6 6114.472 | 0 | 30451 | 0 | 0 |

### 海のバイオマスを食べる（seaEat:autonomy:。実行全体。NativeMetabolism の eatSeaBiomass。自立欲（feedSelf））

| シード | 試みた延べ（本人の帯域別） | 手の届く海の帯域があった | 手の届く海の帯域がなかった | 食べられた件数（本人の帯域別） | 食べられた量（計） | 採れた種の帯域別内訳（本人の帯域:種の帯域。量） | 手の届く範囲になく食べなかった | 手の届く範囲だったが量0だった | 範囲外で生態系の減少・パーツの台帳が動いた | 共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

### 海のバイオマスを食べる（seaEat:work:。実行全体。NativeMetabolism の eatSeaBiomass。自給食料職（IndustrySupplyChainEngine の fisher_hunter・aquaculturist））

| シード | 試みた延べ（本人の帯域別） | 手の届く海の帯域があった | 手の届く海の帯域がなかった | 食べられた件数（本人の帯域別） | 食べられた量（計） | 採れた種の帯域別内訳（本人の帯域:種の帯域。量） | 手の届く範囲になく食べなかった | 手の届く範囲だったが量0だった | 範囲外で生態系の減少・パーツの台帳が動いた | 共通部分が空なのに生態系・食料値・seaEaten・パーツが動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 海のバイオマスを食べる経路（NativeMetabolism.eatSeaBiomass）は、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・道しるべ・修繕・補強・自立欲の採取・蓄え場・漁師・猟師の野生食料・goHarvest・SelfProvision と同じ既存の判定。新しい半径・閾値・移動や旅・記憶・在庫・働いた帯域の台帳は置いていない）と既存の SEA_BANDS=[5,6] の共通部分だけを harvestProduct へ渡す。共通部分が空なら0を返し、生態系の減少・食料値・seaEaten・パーツ・食事の記録（eaten・noteFood）のどれも起こさない。共通部分があった場合の既存の扱いと値（量0でも seaEaten に0を足す）と呼び出し側の条件（feedAbyssal／feedSelf の SEA_FEED_Y=0.68、食事の番と量、仕事の周期・atWorkNow・WILD_HARVEST_PER_WORKER・days・nativeDailyNeed・noteRound・ownFoodByJob、partsTaker）は変えていない。仕事場の workY（fisher_hunter 0.64・aquaculturist 0.66）も動かしていない。

- 試みた延べは、eatSeaBiomass が呼ばれた数（呼び出し側の既存条件を満たした分だけ。経路名 meal／autonomy／work は測定専用で判断には使わない）。「範囲外で…動いた」は、試みのあと手の届く帯域の外の SEA_BANDS の rawFood の生態系・その種の personalTaken（パーツの台帳）が動いた件数。「共通部分が空なのに…動いた」は、共通部分が空だった時に生態系・食料値・seaEaten・eaten・パーツが動いた件数（構造上0）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 生態系のパッチは帯域の中の個々のx位置を持たない（同じ帯域に入っていれば帯域の中のどこにいても食べられる）。(2) 周期の途中で仕事場や職が変わった分を帯域別に配ることはしていない（呼ばれた時の現在位置だけで決める）。(3) MacroTick で workedTicks を集計する runPrimaryIndustry の harvestProduct、養殖・農耕・牧畜の栽培生産は広げていない。(4) 山の民の霧・鉱物・潮珀は広げていない。(5) 家族の蓄え（feedFromSociety の kin）への在場、本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所（at）への在場、建てる場所への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(6) 上限で切れて入らなかった分の行き先は広げていない。

### 山の民が鉱物（帯1の分解者層の栄養塩）を吸う（mineral:。実行全体。NativeMetabolism の feedHighlander の y<PEAK_Y の経路）

| シード | 試みた延べ（本人のパッチ別） | 吸えた件数（本人のパッチ別） | 吸えた量（栄養塩の計） | 足元のセルが量0だった | 足元以外のパッチの栄養塩が動いた |
| --- | --- | --- | --- | --- | --- |
| 1000 | 0 128、1 182、10 411、11 586、12 484、13 288、14 460、15 305、16 534、17 430、18 187、19 175、2 387、20 52、21 493、3 406、4 528、5 560、6 333、7 900、8 1489、9 879 | 0 128、1 182、10 411、11 586、12 484、13 288、14 460、15 305、16 534、17 430、18 187、19 175、2 387、20 52、21 493、3 406、4 528、5 560、6 333、7 900、8 1488、9 879 | 606.4645 | 1 | 0 |
| 2000 | 0 355、1 177、10 1034、11 715、12 417、13 537、14 523、15 714、16 368、17 337、18 436、19 266、2 240、20 142、21 152、3 282、4 275、5 753、6 972、7 394、8 297、9 490 | 0 355、1 177、10 1034、11 715、12 417、13 537、14 523、15 714、16 368、17 337、18 436、19 266、2 240、20 142、21 152、3 282、4 275、5 753、6 948、7 394、8 297、9 490 | 584.9572 | 24 | 0 |
| 3000 | 0 274、1 201、10 634、11 437、12 940、13 878、14 245、15 502、16 485、17 236、18 148、19 90、2 232、20 294、21 394、3 219、4 490、5 678、6 422、7 242、8 654、9 755 | 0 274、1 201、10 634、11 437、12 940、13 878、14 245、15 502、16 485、17 236、18 148、19 90、2 232、20 294、21 394、3 219、4 490、5 678、6 422、7 242、8 629、9 755 | 559.3534 | 25 | 0 |
| 4242 | 0 679、1 60、10 423、11 444、12 940、13 1125、14 340、15 709、16 311、17 177、18 226、19 268、2 174、20 106、21 38、3 275、4 182、5 309、6 603、7 1129、8 1174、9 671 | 0 679、1 60、10 423、11 444、12 940、13 1125、14 340、15 709、16 311、17 177、18 226、19 268、2 174、20 106、21 38、3 275、4 182、5 309、6 603、7 1129、8 1173、9 671 | 615.0384 | 1 | 0 |

- 山の民の鉱物の経路（feedHighlander の y<PEAK_Y=0.16 で霧を吸った後も want が残る時）は、帯1の行のうち本人のx位置にあるパッチ（DecomposerLayer.patchAt(a.x, row.length)。濁りなど分解者層の他の読みと同じ既存の位置の引き方）のセルだけから吸う。従来の個体IDでセルを選ぶ引き方（row[a.id % row.length]）はやめた。足元のセルの栄養塩が0なら他のパッチに残っていても何も吸わず、食料値・mineralsTaken も動かない（量0の既存の扱い）。新しい半径・閾値・移動や旅・記憶・在庫は置いていない。RIDGE_Y=0.28・PEAK_Y・霧の条件と量・MINERAL_TAKE・MINERAL_NUTRITION・want・mineralsTaken・eat・潮珀の経路は変えていない。

- 試みた延べは、山の民が霧を吸ってもなお want が残り、かつ y<PEAK_Y で鉱物を吸う手前まで届いた数。「足元以外のパッチの栄養塩が動いた」は、吸った前後で本人のパッチ以外の帯1の栄養塩の合計が動いた件数（構造上0。他の処理は同じ呼び出しの中では動かさない）。試みた延べが0ならその経路を通らなかったので未検証。

- 未接続：(1) 霧そのものはパッチごとの量を持たない（濃さは世界で1つ）。(2) 潮珀ノードの既存の距離判定（SHIOHAKU_REACH）は今回変えていない。(3) MacroTick の runPrimaryIndustry、養殖・農耕・牧畜の栽培生産は広げていない。(4) 家族の蓄えへの在場、本人が補強する穴自体・住まい自体・施設自体に在場しているか、道しるべを立てる場所への在場、建てる場所への在場、子に衣を作る場合の子の在場、担い手が実体の場所自体に在場しているかは広げていない。(5) 生態系のパッチの帯域内のx位置は広げていない。(6) 上限で切れて入らなかった分の行き先は広げていない。

### 家族の蓄えを食べる時の持ち主の在場（kinAt:。実行全体。NativeMetabolism の feedFromSociety。持ち主の家族が本人から AT_VENUE_M=60m 以内にいる時だけ eatFromLarder で食べる）

| シード | 自分の蓄えのあとも want が残って家族の列へ入った延べ（種族） | 同・判定に届く家族が1人もいなかった延べ（種族） | 不足があって家族の判定に届いた延べ（種族） | 同（種族・関係） | 在場していた延べ（種族・関係） | 在場していなかった延べ（種族・関係） | 在場する家族から食べられた件数（種族・関係） | 在場する家族から食べられた量（種族・関係） | 不在の家族を見送って残りの家族へ進んだ延べ（種族） | 見送りの後、在場する家族から食べられた延べ（種族） | 不在なのに家族の蓄え・食料源泉が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal 89026、highlander 18916 | abyssal 89026、highlander 15155 | highlander 3761 | highlander:母 1896、highlander:父 1865 | highlander:母 3 | highlander:母 1893、highlander:父 1865 | 0 | 0 | highlander 3758 | 0 | 0 |
| 2000 | abyssal 87242、highlander 18703 | abyssal 87242、highlander 14999 | highlander 3704 | highlander:母 2049、highlander:父 1655 | 0 | highlander:母 2049、highlander:父 1655 | 0 | 0 | highlander 3704 | 0 | 0 |
| 3000 | abyssal 88920、highlander 18871 | abyssal 88920、highlander 14525 | highlander 4346 | highlander:母 2150、highlander:父 2196 | 0 | highlander:母 2150、highlander:父 2196 | 0 | 0 | highlander 4346 | 0 | 0 |
| 4242 | abyssal 89289、highlander 18635 | abyssal 89289、highlander 14793 | highlander 3842 | highlander:母 1824、highlander:父 2018 | 0 | highlander:母 1824、highlander:父 2018 | 0 | 0 | highlander 3842 | 0 | 0 |

- 家族の蓄え（feedFromSociety の kin。自分の蓄え（海の民は肉から先）で足りない時だけ、伴侶・母・父の順）は、条件・順・eatFromLarder の扱いを従来のままにして、持ち主の家族が本人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ食べられる。不在の家族は、その家族の larder・食料源泉・本人の食料値のどれも動かさずに見送り、残りの家族を既存の順で続けて見る。自分の蓄え・want の計算・買う条件と順・自然の食料源・食料値への換算と値は変えていない。新しい半径・閾値・優先順位・同意や交渉・移動や旅・記憶・在庫・食事の所要時間は置いていない。

- 「家族の列へ入った延べ」は、自分の蓄えで足りず、家族の列を見る処理へ入った回数（byId がある場合）。その内「判定に届く家族が1人もいなかった」は、伴侶・母・父の id がいずれも実在しなかった回数。延べは、自分の蓄えのあとも want が残り、伴侶・母・父のそれぞれの id が実在する個体を指していて、その家族の判定に届いた1回ごとの数（その前の家族で足りて止まった分、id が無い・世界にいない家族は含まない）。「不在なのに…動いた」は、不在の家族を見送る間に家族の蓄えの品目の合計・食料源泉の合計が動いた件数（構造上0。経路を通らなければ未検証）。量は eatFromLarder が返した取れた量の合計。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（海の民の kin は実走で0）。人口・食料・着火の件数を出すために距離や値は動かしていない。

- 未接続：人間の食事や扶養の別経路、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 人間の家族の蓄えを食べる時の持ち主の在場（kinAtH:。実行全体。PopulationCarryingCapacity の processFoodConsumptionAndRegime。持ち主の家族が本人から AT_VENUE_M=60m 以内にいる時だけ eatFromLarder で食べる）

| シード | 自分の蓄えのあとも不足があって家族の列へ入った延べ | 同・判定に届く家族が1人もいなかった延べ | 不足があって家族の判定に届いた延べ | 同（関係） | 在場していた延べ（関係） | 在場していなかった延べ（関係） | 在場する家族から食べられた件数（関係） | 在場する家族から食べられた量（関係） | 不在の家族を見送って残りの家族へ進んだ延べ | 見送りの後、在場する家族から食べられた延べ | 不在なのに家族の蓄え・食料源泉・foodFromParent・given・扶養の測定が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 人間の家族の蓄え（人間が自分の蓄え（子を養う親は子の分 keepForChildren を残して）で足りない時だけ、伴侶・母・父の順で、人間の家族だけ）は、条件・順・eatFromLarder・cs.foodFromParent・dispose の given・扶養の測定（self:家族への扶養（手元の食料を分けた））の扱いを従来のままにして、持ち主の家族が本人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ食べられる。不在の家族は、その家族の larder・食料源泉・cs.foodFromParent・仕事の一巡りの given・扶養の測定・本人の食料値のどれも動かさずに見送り、残りの家族を既存の順で続けて見る。keepForChildren・want の計算・familyNeed と childHungry の数え方・その後の買う・交換・子の分を持ち帰る・親が子の分を買う・施しの条件と順・食料値への換算と値は変えていない。新しい半径・閾値・優先順位・同意や交渉・移動や旅・記憶・在庫・食事の所要時間は置いていない。

- 延べは、自分の蓄えのあとも want が残り、伴侶・母・父のそれぞれの id が実在する人間を指していて、その家族の判定に届いた1回ごとの数（その前の家族で足りて止まった分、id が無い・世界にいない・人間でない家族は含まない）。「不在なのに…動いた」は、不在の家族を見送る間に家族の蓄えの品目の合計・人間の食料源泉の合計・cs.foodFromParent・家族の仕事の一巡りの left と given・扶養の測定が動いた件数（構造上0。経路を通らなければ未検証）。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・食料・着火の件数を出すために距離や値は動かしていない。

- 未接続：親が子の分を買って食べさせる経路（buyFood の親子の在場）、familyNeed・childHungry が距離を問わず数えられること、後段の買う・交換・施し（施しは TRADE_REACH_M=2000m 内の余らせている人から取るので、家族の蓄えとは別の経路として、家族が遠くにいても施しの売り手として選ばれることがある。今回変えていない）、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 親が子の分を買って食べさせる時の親の在場（kinBuyH:。実行全体。PopulationCarryingCapacity の processFoodConsumptionAndRegime の子どもの経路。親が子から AT_VENUE_M=60m 以内にいる時だけ buyFood を呼ぶ）

| シード | 不足があって親の列へ入った延べ | 同・判定に届く親が1人もいなかった延べ | 不足があって親の判定に届いた延べ | 同（関係） | 在場していた延べ（関係） | 在場していなかった延べ（関係） | 在場する親が買って食べさせた件数（関係） | 在場する親が買って食べさせた量（関係） | 不在の親を見送って残りの親へ進んだ延べ | 見送りの後、在場する親から買えた延べ | 不在なのに親の塩貨・食料源泉 bought・childBought・扶養の測定が動いた |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 親が子の分を買う経路（子ども＝purchasedFoodShare が0の人間が、自分の蓄えと家族の蓄えで足りない時、母・父の順に、人間の親で塩貨のある親について buyFood を呼ぶ）は、条件・順・buyFood の内部・noteFood の bought・cs.carry.childBought・扶養の測定（self:家族への扶養（親が買って食べさせた））・その後の子の施し（receiveCharity）の条件と順を従来のままにして、親が子から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ買って食べさせられる。不在の親は、buyFood 自体を呼ばず、親の塩貨・売り手の蓄えと塩貨・価格の覚え・売り手不在や不足の記録・食料源泉 bought・cs.carry.childBought・扶養の測定・子の食料値のどれも動かさずに見送り、残りの親を既存の順で続けて見る。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・在庫・食事の所要時間は置いていない。

- 延べは、子どもが自分の蓄えと家族の蓄えのあとも want が残って親の列へ入った回数（入った延べ）と、その中で母・父のどちらも人間で塩貨のある親として実在しなかった回数、母・父それぞれの判定に届いた1回ごとの数（その前の親で足りて止まった分、塩貨のない・人間でない・実在しない親は含まない）。「不在なのに…動いた」は、不在の親を見送る間に親の塩貨・価格の覚え・売り手不在の記録・cs.foodBought・cs.foodCharity・食料源泉 bought・childBought・扶養の測定が動いた件数（構造上0。経路を通らなければ未検証）。見送りの延べ・見送りの後の延べ・不在の件数は測定のためだけで、判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・食料・着火の件数を出すために距離や値は動かしていない。

- 未接続：familyNeed・childHungry が距離を問わず数えられること、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m（売り手の選び方・値段・施し分を含む。親が不在でも、その後の子の施しは近くの余らせている人から従来どおり取る）、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 亡くなった人の衣の受け渡し（clothInh:。実行全体。Exposure の passOnClothing。受け手が亡くなった人から AT_VENUE_M=60m 以内にいる時だけ衣が移る）

| シード | passOnClothing に届いた延べ | bare な相続人の判定に届いた延べ | 相続人が在場していた延べ | 相続人が在場していなかった延べ | 不在の相続人を見送った延べ | 見送りの後に在場する相続人へ渡せた件数 | 伴侶の後段に入った延べ | 伴侶の後段に届いた延べ（伴侶が bare） | 伴侶が在場していた延べ | 伴侶が在場していなかった延べ | 相続人へ渡せた件数 | 伴侶へ渡せた件数 | 見送りの後に在場する伴侶へ渡せた件数 | 受け手がおらず false だった延べ | 不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 亡くなった人の衣の受け渡し（Inheritance.inheritOnDeath が人間の亡くなった人の clothing > 0.1 の時に passOnClothing を呼ぶ）は、dead.clothing > 0.1 の条件・bare 条件・heirsOf の選び方と順・移す衣と clothingSpecies の値・dead.clothing を0にすること・clothingInherited・受け手がいない時の false と呼び出し側の clothingLostAtDeath の既存の扱いを従来のままにして、衣を受け取れるのは、受け手が亡くなった人から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。heirs の列は既存の順のまま見て、bare 条件に合っても不在の人は何も動かさずに見送り、残りの人を続けて見る。在場する bare な相続人がいなければ、既存の伴侶への後段も、伴侶が bare で在場している時だけ。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・遺物としての衣の保管・所要時間は置いていない。

- 延べは、passOnClothing に届いた1回ごとの数（dead.clothing が0.1以下で返った分も届いた延べには入る）。bare な相続人の判定に届いた延べは heirs の中で bare 条件に合った人を見た回数（最初の在場する人で止まる）。伴侶が相続人の列にもいる時は、相続人として不在と見た後、伴侶の後段でも見るので、同じ人が両方に数えられる。「不在なのに…動いた件数」は、不在の人を見送る間に亡くなった人の衣・clothingSpecies・clothingInherited や見送った受け手の衣・clothingSpecies が動いた件数（構造上0。経路を通らなければ未検証）。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証（人間が0人の実走では通らない）。人口・衣・着火の件数を出すために距離や値は動かしていない。

- 未接続：塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 出産時の食料支払い（birthF:。実行全体。PopulationCarryingCapacity の payBirthFood。母の蓄えで足りない残りは、父が母から AT_VENUE_M=60m 以内にいる時だけ父の蓄えから取る）

| シード | payBirthFood に届いた延べ | 同（種族） | 母の蓄えだけで足りた延べ | 母の蓄えで足りず父の判定に届いた延べ | 同（種族） | 父がいなかった延べ | 父が在場していた延べ | 父が在場していなかった延べ | 同（種族） | 在場する父の蓄えから取れた件数 | 在場する父の蓄えから取れた量 | 母の蓄えから取れた量 | 合計が BIRTH_FOOD_COST に足りなかった延べ | 不在なのに父の蓄えが動いた件数 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

- 出産時の食料支払い（同種の組で胎が reqTime に達した時に payBirthFood が呼ばれる。異種の組はこの支払いを通らない）は、BIRTH_FOOD_COST・母の蓄えを先に取る順・takeFood の品目の選び方・ある分だけ取り足りなくても出産が進む既存の扱い（戻り値 true）・出産・お産・新生児のその後の処理と値を従来のままにして、母の蓄えで足りない残りを父の蓄えから取れるのは、父が母から既存の Venues.AT_VENUE_M（60m。Venues.isAt）以内にいる時だけ。父が不在の時は父の蓄えのどの品目も動かさず、母の蓄えにある分だけで出産は進む。新しい半径・閾値・優先順位・同意や交渉・移動や旅・配達・記憶・在庫・出産の所要時間は置いていない。

- 延べは、payBirthFood に届いた1回ごとの数（母の蓄えだけで足りて止まった分は「母の蓄えで足りず父の判定に届いた延べ」に入らない）。「不在なのに父の蓄えが動いた件数」は、父が不在と判定された呼び出しで、関数の入りから出までに父の蓄えの品目の合計が動いた件数（構造上0。経路を通らなければ未検証）。測定のための値は判断には戻していない。延べが0ならその経路を通らなかったので未検証。人口・出生数・着火の件数を出すために距離や値は動かしていない。

- 未接続：familyNeed・childHungry が距離を問わず数えられること、gestationRate が伴侶の蓄え・塩貨・childHungry を読むこと、子の出生位置、buyFood・receiveCharity 自体の TRADE_REACH_M=2000m、拠点が整った後の moveIn や既存拠点への移り、実体への在場、塩貨・蓄え・潮珀の相続そのもの、取引台帳の継承、MacroTick の runPrimaryIndustry、養殖・農耕・牧畜、霧のパッチごとの量、潮珀ノードの距離判定、生態系パッチのx位置、上限で切れた分の行き先、第2・第3段階の経路は広げていない。

### 治療・出産介助・新生児ケアの在場（med:。実行全体）

| シード | 件数 |
| --- | --- |
| 1000 | 在場の治せる人がいた 1412、在場の治せる人がいなかった 34088、患者の見直し 35500、未治療:その場に治せる人がいない 34088、未治療:在場の治せる人がみな手いっぱい 70、未治療の問題遭遇（患者） 34158、治療日の追加が効いた 10、診療所の追加が効いた 40、距離:0-10m 56、距離:10-30m 320、距離:30-60m 966、選び方:known 166、選び方:nearest 1176 |
| 2000 | 在場の治せる人がいた 1988、在場の治せる人がいなかった 41525、患者の見直し 43513、未治療:その場に治せる人がいない 41525、未治療:在場の治せる人がみな手いっぱい 114、未治療の問題遭遇（患者） 41639、治療日の追加が効いた 21、診療所の追加が効いた 47、距離:0-10m 78、距離:10-30m 440、距離:30-60m 1356、選び方:known 169、選び方:nearest 1705 |
| 3000 | 在場の治せる人がいた 1527、在場の治せる人がいなかった 36285、患者の見直し 37812、未治療:その場に治せる人がいない 36285、未治療:在場の治せる人がみな手いっぱい 50、未治療の問題遭遇（患者） 36335、治療日の追加が効いた 6、診療所の追加が効いた 11、距離:0-10m 49、距離:10-30m 309、距離:30-60m 1119、選び方:known 147、選び方:nearest 1330 |
| 4242 | 在場の治せる人がいた 1402、在場の治せる人がいなかった 32909、患者の見直し 34311、未治療:その場に治せる人がいない 32909、未治療:在場の治せる人がみな手いっぱい 58、未治療の問題遭遇（患者） 32967、治療日の追加が効いた 6、診療所の追加が効いた 16、距離:0-10m 81、距離:10-30m 329、距離:30-60m 934、選び方:known 187、選び方:nearest 1157 |

| シード | 頼る治療者を決める対策（seek:） | 学習へ渡した混み具合（load:） |
| --- | --- | --- |
| 1000 | 覚えている候補がいなかった（成立しなかった） 462、試み 462 | その場の患者数:1 31503、その場の患者数:2 3336、その場の患者数:3-5 642、その場の患者数:6-10 19、その場の患者数（最大） 8、在場の治せる人数:0 34088、在場の治せる人数:1 1310、在場の治せる人数:2 85、在場の治せる人数:3-5 17、在場の治せる人数（最大） 5、学習へ渡した:失敗（患者） 1342、学習へ渡した:失敗（治療者） 1342、学習へ渡した:未治療 34158 |
| 2000 | 覚えている候補がいなかった（成立しなかった） 554、試み 554 | その場の患者数:1 37399、その場の患者数:2 4956、その場の患者数:3-5 1137、その場の患者数:6-10 21、その場の患者数（最大） 8、在場の治せる人数:0 41525、在場の治せる人数:1 1835、在場の治せる人数:2 143、在場の治せる人数:3-5 10、在場の治せる人数（最大） 4、学習へ渡した:失敗（患者） 1874、学習へ渡した:失敗（治療者） 1874、学習へ渡した:未治療 41639 |
| 3000 | preferredHealerId を置いた 1、覚えている候補がいた 1、覚えている候補がいなかった（成立しなかった） 505、試み 506 | その場の患者数:1 33552、その場の患者数:2 3666、その場の患者数:3-5 591、その場の患者数:6-10 3、その場の患者数（最大） 7、在場の治せる人数:0 36285、在場の治せる人数:1 1444、在場の治せる人数:2 80、在場の治せる人数:3-5 3、在場の治せる人数（最大） 3、学習へ渡した:失敗（患者） 1477、学習へ渡した:失敗（治療者） 1477、学習へ渡した:未治療 36335 |
| 4242 | 覚えている候補がいなかった（成立しなかった） 433、試み 433 | その場の患者数:1 30527、その場の患者数:2 3185、その場の患者数:3-5 593、その場の患者数:6-10 6、その場の患者数（最大） 6、在場の治せる人数:0 32909、在場の治せる人数:1 1333、在場の治せる人数:2 63、在場の治せる人数:3-5 6、在場の治せる人数（最大） 5、学習へ渡した:失敗（患者） 1342、学習へ渡した:失敗（治療者） 1342、学習へ渡した:未治療 32967 |

- seek:：学習の対策 seek_skilled_healer。候補は本人が覚えている出来事（fidelity 0.3 以上）に出てくる人だけ。load:：患者本人から60m 内の患者数（本人を含む）と在場の治せる人数の帯と最大。careDemand は観測用（判断の読み手なし）。

| シード | 治療 計 | 回復 | 失敗 | 物資なしの失敗 | 物資なしでなければ治った | 未治療 | 物資の出どころ | 出産 介助者あり/なし | 新生児 ケアあり/なし |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 1342 | 0 | 1342 | 1175 | 1 | 34158 | bought 8、concept 0、healerFood 98、herbs 0、none 1175、patientFood 50、reserve 11 | 0/0 | 0/0 |
| 2000 | 1874 | 0 | 1874 | 1646 | 7 | 41639 | bought 6、concept 0、healerFood 136、herbs 0、none 1646、patientFood 73、reserve 13 | 0/0 | 0/0 |
| 3000 | 1477 | 0 | 1477 | 1240 | 0 | 36335 | bought 12、concept 3、healerFood 136、herbs 0、none 1240、patientFood 64、reserve 22 | 0/0 | 0/0 |
| 4242 | 1344 | 2 | 1342 | 1162 | 3 | 32967 | bought 8、concept 1、healerFood 109、herbs 0、none 1162、patientFood 54、reserve 10 | 0/0 | 0/0 |

## 着火漏斗と人間同士の漏斗（測定器。実行全体）

- 延べTick：その段の条件を満たした組の延べティック（異種は山の民の側から、人間同士は id の小さい側から1回）。組：その段に一度でも入った異なる組。段の条件は既存の伴侶形成・懐胎の条件の順（距離内＝伴侶形成の距離 0.085k の内で影響圏の内）。

| シード | 個体の段（原型〜登り終え） |
| --- | --- |
| 1000 | 人型:潮珀か海の民に触れたTick 20536、人型:触れていないTick 1871、人型になった 605、原型:潮間帯に海の民がおらず生まれなかった 9、原型:霧が立たず生まれなかった 1094、原型が生まれた 605、意識:伴侶なく佇み終えた 596、意識:伴侶なく佇み終えた理由:主が亡くなった 3、意識:伴侶なく佇み終えた理由:主が同性 18、意識:伴侶なく佇み終えた理由:主が見える範囲にいなかった 21、意識:伴侶なく佇み終えた理由:主と結ばれうるが蓄積が届かなかった 3、意識:伴侶なく佇み終えた理由:場所を覚えた（その場で結ばれなかった） 551、意識:伴侶なく登り終えた 593、意識:佇むTick 41544、意識:佇むTick:主が故郷の帯にいる 1778、意識:佇むTick:主が故郷へ帰る途中 469、意識:佇むTick:主が見えず最後に見た場所にいた 2260、意識:佇むTick:主が見えず最後に見た場所へ向かっていた 192、意識:佇むTick:主が見えた 653、意識:佇むTick:本人が子を持てる年齢 22586、意識:佇むTick:覚えた場所にいた 32007、意識:佇むTick:覚えた場所へ向かっていた 1154、意識を得た 604、意識を得た時:主（海の民）を覚えた 45、意識を得た時:主が同性 20、意識を得た時:主が子を持てる年齢 40、意識を得た時:主が子を持てる年齢の後 5、意識を得た時:主が異性 25、意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない） 25、意識を得た時:主の年齢比の和 19.84、意識を得た時:主の濁りの和 1560.21、意識を得た時:場所（潮珀の結節）を覚えた 559、意識を得た時:子を持てる年齢 15、意識を得た時:子を持てる年齢の前 589、意識を得た時の年齢比の和 82.53、意識直後:元人間でない:延べTick 9794、意識直後:冷却なし:延べTick 9794、意識直後:双方子を持てる年齢:延べTick 6523、意識直後:双方無伴侶:延べTick 14334、意識直後:異性:延べTick 9794、意識直後:蓄積:年齢前:延べTick 3271、意識直後:蓄積:延べTick 9794、意識直後:蓄積中に年齢前:双方 426、意識直後:蓄積中に年齢前:山の民 1805、意識直後:蓄積中に年齢前:海の民 1040、意識直後:覚えた主:延べTick 674、意識直後:覚えた主でない海の民と距離内Tick 674、意識直後:覚えた場所で触れた海の民:延べTick 13660、意識直後:距離内:延べTick 15008、意識直後:距離内だが影響圏外Tick 320 |
| 2000 | 人型:潮珀か海の民に触れたTick 20332、人型:触れていないTick 2116、人型になった 598、原型:潮間帯に海の民がおらず生まれなかった 16、原型:霧が立たず生まれなかった 1095、原型が生まれた 598、意識:伴侶なく佇み終えた 590、意識:伴侶なく佇み終えた理由:主が亡くなった 2、意識:伴侶なく佇み終えた理由:主が同性 19、意識:伴侶なく佇み終えた理由:主が見える範囲にいなかった 20、意識:伴侶なく佇み終えた理由:場所を覚えた（その場で結ばれなかった） 549、意識:伴侶なく登り終えた 587、意識:佇むTick 41125、意識:佇むTick:主が故郷の帯にいる 1728、意識:佇むTick:主が故郷へ帰る途中 442、意識:佇むTick:主が見えず最後に見た場所にいた 2293、意識:佇むTick:主が見えず最後に見た場所へ向かっていた 147、意識:佇むTick:主が見えた 389、意識:佇むTick:本人が子を持てる年齢 22311、意識:佇むTick:覚えた場所にいた 32951、意識:佇むTick:覚えた場所へ向かっていた 942、意識を得た 598、意識を得た時:主（海の民）を覚えた 41、意識を得た時:主が同性 21、意識を得た時:主が子を持てる年齢 39、意識を得た時:主が子を持てる年齢の前 1、意識を得た時:主が子を持てる年齢の後 1、意識を得た時:主が異性 20、意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない） 20、意識を得た時:主の年齢比の和 15.30、意識を得た時:主の濁りの和 1271.07、意識を得た時:場所（潮珀の結節）を覚えた 557、意識を得た時:子を持てる年齢 18、意識を得た時:子を持てる年齢の前 578、意識を得た時:子を持てる年齢の後 2、意識を得た時の年齢比の和 83.21、意識直後:元人間でない:延べTick 8389、意識直後:冷却なし:延べTick 8389、意識直後:双方子を持てる年齢:延べTick 5896、意識直後:双方無伴侶:延べTick 12340、意識直後:異性:延べTick 8389、意識直後:蓄積:年齢前:延べTick 2493、意識直後:蓄積:延べTick 8389、意識直後:蓄積中に年齢前:双方 285、意識直後:蓄積中に年齢前:山の民 1570、意識直後:蓄積中に年齢前:海の民 638、意識直後:覚えた主:延べTick 393、意識直後:覚えた主でない海の民と距離内Tick 454、意識直後:覚えた場所で触れた海の民:延べTick 11947、意識直後:距離内:延べTick 12794、意識直後:距離内だが影響圏外Tick 289 |
| 3000 | 人型:潮珀か海の民に触れたTick 20604、人型:触れていないTick 2502、人型になった 606、原型:潮間帯に海の民がおらず生まれなかった 8、原型:霧が立たず生まれなかった 1094、原型が生まれた 606、意識:伴侶なく佇み終えた 598、意識:伴侶なく佇み終えた理由:主が同性 22、意識:伴侶なく佇み終えた理由:主が見える範囲にいなかった 33、意識:伴侶なく佇み終えた理由:主と結ばれうるが蓄積が届かなかった 2、意識:伴侶なく佇み終えた理由:場所を覚えた（その場で結ばれなかった） 541、意識:伴侶なく登り終えた 595、意識:佇むTick 41679、意識:佇むTick:主が故郷の帯にいる 2736、意識:佇むTick:主が故郷へ帰る途中 556、意識:佇むTick:主が見えず最後に見た場所にいた 3153、意識:佇むTick:主が見えず最後に見た場所へ向かっていた 205、意識:佇むTick:主が見えた 575、意識:佇むTick:本人が子を持てる年齢 22852、意識:佇むTick:覚えた場所にいた 31415、意識:佇むTick:覚えた場所へ向かっていた 1161、意識を得た 606、意識を得た時:主（海の民）を覚えた 57、意識を得た時:主が同性 22、意識を得た時:主が子を持てる年齢 49、意識を得た時:主が子を持てる年齢の前 3、意識を得た時:主が子を持てる年齢の後 5、意識を得た時:主が異性 35、意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない） 35、意識を得た時:主の年齢比の和 24.59、意識を得た時:主の濁りの和 2089.27、意識を得た時:場所（潮珀の結節）を覚えた 549、意識を得た時:子を持てる年齢 27、意識を得た時:子を持てる年齢の前 578、意識を得た時:子を持てる年齢の後 1、意識を得た時の年齢比の和 84.70、意識直後:元人間でない:延べTick 8521、意識直後:冷却なし:延べTick 8521、意識直後:双方子を持てる年齢:延べTick 5661、意識直後:双方無伴侶:延べTick 12002、意識直後:異性:延べTick 8521、意識直後:蓄積:年齢前:延べTick 2860、意識直後:蓄積:延べTick 8521、意識直後:蓄積中に年齢前:双方 347、意識直後:蓄積中に年齢前:山の民 1837、意識直後:蓄積中に年齢前:海の民 676、意識直後:覚えた主:延べTick 610、意識直後:覚えた主でない海の民と距離内Tick 914、意識直後:覚えた場所で触れた海の民:延べTick 11392、意識直後:距離内:延べTick 12916、意識直後:距離内だが影響圏外Tick 268 |
| 4242 | 人型:潮珀か海の民に触れたTick 20634、人型:触れていないTick 1678、人型になった 607、原型:潮間帯に海の民がおらず生まれなかった 8、原型:霧が立たず生まれなかった 1095、原型が生まれた 607、意識:伴侶なく佇み終えた 598、意識:伴侶なく佇み終えた理由:主が亡くなった 1、意識:伴侶なく佇み終えた理由:主が同性 27、意識:伴侶なく佇み終えた理由:主が見える範囲にいなかった 12、意識:伴侶なく佇み終えた理由:主と結ばれうるが蓄積が届かなかった 4、意識:伴侶なく佇み終えた理由:場所を覚えた（その場で結ばれなかった） 554、意識:伴侶なく登り終えた 595、意識:佇むTick 41579、意識:佇むTick:主が故郷の帯にいる 1762、意識:佇むTick:主が故郷へ帰る途中 421、意識:佇むTick:主が見えず最後に見た場所にいた 2329、意識:佇むTick:主が見えず最後に見た場所へ向かっていた 196、意識:佇むTick:主が見えた 512、意識:佇むTick:本人が子を持てる年齢 22441、意識:佇むTick:覚えた場所にいた 31714、意識:佇むTick:覚えた場所へ向かっていた 1271、意識を得た 606、意識を得た時:主（海の民）を覚えた 45、意識を得た時:主が同性 28、意識を得た時:主が子を持てる年齢 42、意識を得た時:主が子を持てる年齢の後 3、意識を得た時:主が異性 17、意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない） 17、意識を得た時:主の年齢比の和 20.02、意識を得た時:主の濁りの和 1626.99、意識を得た時:場所（潮珀の結節）を覚えた 561、意識を得た時:子を持てる年齢 18、意識を得た時:子を持てる年齢の前 588、意識を得た時の年齢比の和 83.11、意識直後:元人間でない:延べTick 10158、意識直後:冷却なし:延べTick 10158、意識直後:双方子を持てる年齢:延べTick 6752、意識直後:双方無伴侶:延べTick 15344、意識直後:異性:延べTick 10158、意識直後:蓄積:年齢前:延べTick 3406、意識直後:蓄積:延べTick 10158、意識直後:蓄積中に年齢前:双方 367、意識直後:蓄積中に年齢前:山の民 2053、意識直後:蓄積中に年齢前:海の民 986、意識直後:覚えた主:延べTick 517、意識直後:覚えた主でない海の民と距離内Tick 1274、意識直後:覚えた場所で触れた海の民:延べTick 14827、意識直後:距離内:延べTick 16618、意識直後:距離内だが影響圏外Tick 334 |

| シード | 経路 | 距離内 延べTick/組 | 覚えた主 延べTick/組 | 覚えた場所で触れた海の民 延べTick/組 | 双方無伴侶 延べTick/組 | 異性 延べTick/組 | 双方子を持てる年齢 延べTick/組 | 冷却なし 延べTick/組 | 元人間でない 延べTick/組 | 体の余裕（食料値） 延べTick/組 | 蓄積 延べTick/組 | 蓄積:年齢前 延べTick/組 | 伴侶成立 延べTick/組 | 伴侶成立:年齢前 延べTick/組 | 伴侶の組 延べTick/組 | 伴侶:そばにいる 延べTick/組 | 伴侶:母が子を持てる年齢 延べTick/組 | 伴侶:双方子を持てる年齢 延べTick/組 | 伴侶:拠点 延べTick/組 | 懐胎 延べTick/組 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 異種：意識直後 | 15008/1600 | 674/39 | 13660/1465 | 14334/1504 | 9794/742 | 6523/562 | 9794/742 | 9794/742 | - | 9794/742 | 3271/381 | - | - | - | - | - | - | - | - |
| 1000 | 異種：越境・残留 | 6685/799 | - | - | 6685/799 | 3706/407 | 1695/206 | 1695/206 | 1695/206 | - | - | - | - | - | - | - | - | - | - | - |
| 1000 | 異種：その他（越境中でも意識直後でもない） | 16430/2726 | - | - | 16430/2726 | 8915/1364 | 4385/659 | 4385/659 | 4385/659 | - | - | - | - | - | - | - | - | - | - | - |
| 1000 | 人間同士 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - |
| 2000 | 異種：意識直後 | 12794/1311 | 393/37 | 11947/1181 | 12340/1218 | 8389/591 | 5896/454 | 8389/591 | 8389/591 | - | 8389/591 | 2493/303 | - | - | - | - | - | - | - | - |
| 2000 | 異種：越境・残留 | 4874/603 | - | - | 4874/603 | 2550/308 | 1227/167 | 1227/167 | 1227/167 | - | - | - | - | - | - | - | - | - | - | - |
| 2000 | 異種：その他（越境中でも意識直後でもない） | 11773/2100 | - | - | 11773/2100 | 6411/1117 | 2872/495 | 2872/495 | 2872/495 | - | - | - | - | - | - | - | - | - | - | - |
| 2000 | 人間同士 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - |
| 3000 | 異種：意識直後 | 12916/1326 | 610/50 | 11392/1132 | 12002/1182 | 8521/604 | 5661/458 | 8521/604 | 8521/604 | - | 8521/604 | 2860/319 | - | - | - | - | - | - | - | - |
| 3000 | 異種：越境・残留 | 5094/640 | - | - | 5094/640 | 2839/333 | 1390/184 | 1390/184 | 1390/184 | - | - | - | - | - | - | - | - | - | - | - |
| 3000 | 異種：その他（越境中でも意識直後でもない） | 13363/2333 | - | - | 13363/2333 | 7037/1174 | 3285/533 | 3285/533 | 3285/533 | - | - | - | - | - | - | - | - | - | - | - |
| 3000 | 人間同士 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - |
| 4242 | 異種：意識直後 | 16618/1735 | 517/37 | 14827/1563 | 15344/1600 | 10158/815 | 6752/620 | 10158/815 | 10158/815 | - | 10158/815 | 3406/406 | - | - | - | - | - | - | - | - |
| 4242 | 異種：越境・残留 | 6795/871 | - | - | 6795/871 | 3795/446 | 1682/236 | 1682/236 | 1682/236 | - | - | - | - | - | - | - | - | - | - | - |
| 4242 | 異種：その他（越境中でも意識直後でもない） | 18182/3152 | - | - | 18182/3152 | 9631/1584 | 4735/774 | 4735/774 | 4735/774 | - | - | - | - | - | - | - | - | - | - | - |
| 4242 | 人間同士 | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - | - |

- 意識直後の経路の段（4f239f0 から定義を変えた）：距離内 → 覚えた主（主を覚えた山の民は主との組だけが先へ進む。主でない海の民との距離内は「覚えた主でない海の民と距離内Tick」）／覚えた場所で触れた海の民 → 双方無伴侶 → 異性 → 冷却なし → 元人間でない → 蓄積。年齢は蓄積の条件から外したので、「双方子を持てる年齢」は蓄積した組のうち双方が子を持てる年齢だったもの、「蓄積:年齢前」はそうでなかったもの。4f239f0 の意識直後の行の「双方子を持てる年齢」「冷却なし」「元人間でない」「蓄積」とは比べられない（4f239f0 では年齢が冷却より前の条件）。越境・残留・その他の行と人間同士の行の定義は変えていない。


- 異種の伴侶形成の蓄積は、既存の条件で「意識を得たばかりで登る前の山の民」との組だけに進む（越境・残留の組は越境の値だけが動く。d0b0f1e の性質定義による設計）。「その他」は影響圏内の異種の組のうち、残留同士でも潮間帯の残留でも意識直後でもない組。

| シード | 年齢で落ちた（異種、延べTick） | 距離内だが影響圏外（延べTick） | 拠点（異種） | 拠点（人間同士） | 懐胎が進まない（食料・子の飢え、延べTick） | 出産時の食料（人間同士） | お産の結末 | 混血出生 | 人間同士の出生 | その他 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | その他の異種:年齢で落ちた:双方 414、その他の異種:年齢で落ちた:山の民 3270、その他の異種:年齢で落ちた:海の民 846、越境・残留:年齢で落ちた:双方 96、越境・残留:年齢で落ちた:山の民 1545、越境・残留:年齢で落ちた:海の民 370 | ign:意識直後:距離内だが影響圏外Tick 320、ign:越境・残留:距離内だが影響圏外Tick 1488 | 整った 0／不足で延びた 0 | 整った 0／不足で延びた 0 | 異種 0／人間 0 | 払えた 0／足りなかった 0／量 0 | 0 | 0 | 0 | 0 |
| 2000 | その他の異種:年齢で落ちた:双方 363、その他の異種:年齢で落ちた:山の民 2592、その他の異種:年齢で落ちた:海の民 584、越境・残留:年齢で落ちた:双方 242、越境・残留:年齢で落ちた:山の民 798、越境・残留:年齢で落ちた:海の民 283 | ign:意識直後:距離内だが影響圏外Tick 289、ign:越境・残留:距離内だが影響圏外Tick 1254 | 整った 0／不足で延びた 0 | 整った 0／不足で延びた 0 | 異種 0／人間 0 | 払えた 0／足りなかった 0／量 0 | 0 | 0 | 0 | 0 |
| 3000 | その他の異種:年齢で落ちた:双方 309、その他の異種:年齢で落ちた:山の民 2929、その他の異種:年齢で落ちた:海の民 514、越境・残留:年齢で落ちた:双方 63、越境・残留:年齢で落ちた:山の民 1165、越境・残留:年齢で落ちた:海の民 221 | ign:意識直後:距離内だが影響圏外Tick 268、ign:越境・残留:距離内だが影響圏外Tick 1555 | 整った 0／不足で延びた 0 | 整った 0／不足で延びた 0 | 異種 0／人間 0 | 払えた 0／足りなかった 0／量 0 | 0 | 0 | 0 | 0 |
| 4242 | その他の異種:年齢で落ちた:双方 630、その他の異種:年齢で落ちた:山の民 3723、その他の異種:年齢で落ちた:海の民 543、越境・残留:年齢で落ちた:双方 174、越境・残留:年齢で落ちた:山の民 1542、越境・残留:年齢で落ちた:海の民 397 | ign:意識直後:距離内だが影響圏外Tick 334、ign:越境・残留:距離内だが影響圏外Tick 1690 | 整った 0／不足で延びた 0 | 整った 0／不足で延びた 0 | 異種 0／人間 0 | 払えた 0／足りなかった 0／量 0 | 0 | 0 | 0 | 0 |

| シード | 異種（意識直後）の蓄積の最大の分布 | 人間同士の蓄積の最大の分布 | 意識の主（海の民）を覚えた山の民が佇む間に主へ最も近づいた実際の距離 m（人数/10%/中央/90%。4f239f0 は世界の最寄りの無伴侶の海の民との距離で、定義が違う） | 伴侶の蓄積の押し出し・摩擦で解消 |
| --- | --- | --- | --- | --- |
| 1000 | <1: 283、1〜5: 288、5〜10: 154、10〜15: 17、15〜20: 0、≥20: 0 | <1: 0、1〜4: 0、4〜8: 0、8〜12: 0、12〜14: 0、≥14: 0 | 45/17/39/187 | 蓄積の押し出し 589 |
| 2000 | <1: 215、1〜5: 227、5〜10: 138、10〜15: 11、15〜20: 0、≥20: 0 | <1: 0、1〜4: 0、4〜8: 0、8〜12: 0、12〜14: 0、≥14: 0 | 41/14/44/146 | 蓄積の押し出し 187 |
| 3000 | <1: 222、1〜5: 237、5〜10: 132、10〜15: 13、15〜20: 0、≥20: 0 | <1: 0、1〜4: 0、4〜8: 0、8〜12: 0、12〜14: 0、≥14: 0 | 57/14/54/176 | 蓄積の押し出し 106 |
| 4242 | <1: 304、1〜5: 346、5〜10: 153、10〜15: 12、15〜20: 0、≥20: 0 | <1: 0、1〜4: 0、4〜8: 0、8〜12: 0、12〜14: 0、≥14: 0 | 45/18/45/205 | 蓄積の押し出し 547 |

- 異種の伴侶成立は蓄積20、人間同士は14（HUMAN_BOND_THRESHOLD）。蓄積は相手ごとに4件まで、会わない相手の分は約1000 Tick で 1/e に薄れる（MateBonds）。

## 結ばれた異種の組の行き先・採食の往復・意識の主の死（測定のみ）

| シード | 結ばれた組 | 成立時に双方が子を持てる年齢 | 懐胎した組 | 出生した組 | 組ごとの結末 | 懐胎したのに出生しなかった理由 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 片方が亡くなった組：種族・死因・cycleState・食料値・体力・採食の往復中・懐胎中・成立からのTick |
| --- | --- |
| 1000 | なし |

| シード | 食べに出た（回/異なる個体） | 食べられる深さに着いた | 食料値が食欲の線まで戻った | 結ばれた場所か拠点へ戻った | 戻れなかった（理由別） | 実行終了時に往復の途中 | 往路Tick計/海にいたTick計/往復Tick計 | 懐胎中に食べに出た/往復中の懐胎Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 0/0 | 0 | 0 | 0 | 0 | 0 | 0/0/0 | 0/0 |
| 1000 | 往復中の故郷での体力回復：0 Tick・0 |

| シード | 種族・伴侶 | 故郷の帯にいたTick（代謝の対象） | 故郷の帯にいたTick（代謝の対象外） | 回復を受けたTick | 回復量 | 上限（100）で切り捨てた量 |
| --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 1000 | abyssal:伴侶なし | 502933 | 0 | 502933 | 90370.87 | 157.07 |
| 1000 | highlander:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 1000 | highlander:伴侶なし | 134326 | 593 | 134919 | 24285.42 | -0.00 |

| シード | 判断の中で体力が増えたTick（帯の外/帯の内） | 旧台本の分岐に入ったTick（場所別） |
| --- | --- | --- |
| 1000 | 0/0 | abyssal:帯の内 399928、abyssal:帯の外 444、highlander:帯の内 71771、highlander:帯の外 1891 |

| シード | 海の民（伴侶なし）が帰ろうとした（理由別） | 旧判定（canReturnHome） | 既に残留と記録されていた/既に食料帯にいた | 食料帯に着いた | 着くまでのTick計 | 着いて食べられた/食べた量 | 潮が満ちるまでに届かなかった（うち塩で遅い） | 残留と記録された後に着いた | 実行終了時：帰る途中/着いて線まで戻る前 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 体力低下 789、既に残留と記録されていた 42、既に食料帯にいた 237、旧判定で帰れる 522、旧判定で残留 1835、潮が引いた 1547、空腹 15、空腹と体力低下 6 | 帰れる:着いた 377、残留:着いた 1205 | 42/237 | 2341 | 28022 | 1061/1053.36 | 31（0） | 30 | 0/14 |

| シード | 届かなかった（理由別：途中の死は死因別） | 着いた後の結末 | 帰る途中Tick（計） |
| --- | --- | --- | --- |
| 1000 | 帰る途中で亡くなった:傷 11、帰る途中で亡くなった:寿命 5 | 、食欲の線まで戻る前に亡くなった:傷（食べた） 111、、食欲の線まで戻る前に亡くなった:傷（食べられなかった） 7、、食欲の線まで戻る前に亡くなった:寿命（食べた） 510、、食欲の線まで戻る前に亡くなった:濁り（沈殿）（食べた） 70、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べた） 47、:再び越境に出た（食べた） 35、:対策で越境に出た（食べた） 44、:対策で越境に出た（食べられなかった） 3、:着いた時に既に線以上・線まで戻り、通常の周期へ（食べられなかった） 493、:線まで戻り、通常の周期へ（食べた） 982、:線まで戻り、通常の周期へ（食べられなかった） 25 |  27936、:反抗者:着いて回復中 4813、:残留と記録された後 143 |

| シード | 越境（伴侶なし・反抗者でない海の民） | 潮間帯にいたTick（区分別） |
| --- | --- | --- |
| 1000 | 出発から線で反転までのTick 27765、出発後に線で帰還へ反転:体力低下 753、出発後に線で帰還へ反転:空腹 15、出発直後（1Tick以内）に線で帰還へ反転:体力低下 8、出発直後（1Tick以内）に線で帰還へ反転:空腹 2、潮間帯にいたTick:反抗者・伴侶なし 38、潮間帯にいたTick:通常・伴侶なし 118547、衝動は満ちたが見送った:体力低下 1234、衝動は満ちたが見送った:帰還の回復の途中 8、衝動は満ちたが見送った:空腹 37、衝動は満ちたが見送った:空腹と体力低下 85、越境に出た 1829 | 反抗者・伴侶なし 38、通常・伴侶なし 118547 |

| シード | W の局所的な偏り（wbias:。Tick は受け手ごと） |
| --- | --- |
| 1000 | 引力と斥力がともにある相手と間合いの内Tick:abyssal→abyssal 3827、引力と斥力がともにある相手へ接近したTick:abyssal→abyssal 7704、引力の相手が間合いの内にいた（接近不要）Tick:abyssal→abyssal 56754、引力の相手が間合いの内にいた（接近不要）Tick:highlander→highlander 8、影響圏内だが見える距離の外（接近の候補にしない） 41150、接近が効いたTick:abyssal→abyssal 109424、接近が効いたTick:highlander→highlander 20、接近の引力（計） 108286.57、接近を抑えた:帰還中 69479、接近を抑えた:生理の線以下 46569、斥力の間合いが効いたTick:abyssal→abyssal 5307 |

| シード | 影響圏内の組（id の小さい側の影響圏） | 延べTick | 異なる組 | 組ごとの延べTickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 組ごとの最長の連続Tickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 延べの最大 | 連続の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | abyssal×abyssal | 1200517 | 38495 | 1435/7878/11489/15390/2303/0 | 1518/10668/13768/11965/576/0 | 414 | 267 |
| 1000 | abyssal×highlander | 72694 | 6017 | 408/2177/2308/1117/7/0 | 439/2807/2102/669/0/0 | 162 | 84 |
| 1000 | highlander×highlander | 194389 | 4962 | 253/1222/1306/1630/551/0 | 270/1595/1349/1583/165/0 | 441 | 364 |
| 1000 | 意識直後の異種 | 21364 | 1947 | 156/804/647/340/0/0 | 172/967/537/271/0/0 | 75 | 75 |

| シード | 帰還の区分の定義の確認（retdef:。開始時の区分→着いた時・亡くなった時の区分） |
| --- | --- |
| 1000 | 途中の死:開始時反抗者・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 40、途中の死:開始時通常・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 121、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:着いて線まで戻る前 584、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:食料帯に着く前 16、食料帯に着いた:開始時反抗者・伴侶なし→着いた時反抗者・伴侶なし 42、食料帯に着いた:開始時通常・伴侶なし→着いた時通常・伴侶なし 2299 |

| シード | 潮珀の吐き出し・浮上（amber:。距離は正規化座標） | 学んだ対策 shed_at_tide（shed:。出発時の値は計） | 伴侶のいる反抗者の行き先（rebel:、Tick） |
| --- | --- | --- | --- |
| 1000 | 吐き出し:excursion 906、吐き出し:excursion:帰還中 183、吐き出し:本人の領域:tidal 1089、吐き出し:海の民 1089、吐き出し:結節と本人の距離（最大） 0、吐き出し:結節と本人の距離（計） 0、吐き出し:結節のy（計） 652.6634、深海結晶から浮かんだ 316、濁りは線以上だが浅瀬にいない（吐き出さず）:umi 7801 | 出発時の体力（計） 29821.5、出発時の食料値（計） 39654.1、実行できなかった:故郷にいない 423、生理の線で見送った:体力低下 9834、生理の線で見送った:帰還の回復の途中 9、生理の線で見送った:空腹 16、生理の線で見送った:空腹と体力低下 557、越境に出た 542、選ばれた 11381 | 0 |

| シード | 帰還・採食（区分：反抗者／通常・伴侶あり／なし。試みは理由別、途中の死は場所・死因別） |
| --- | --- |
| 1000 | 反抗者・伴侶なし：試み:体力低下 36、試み:空腹と体力低下 6、試みた時に既に食料帯にいた 42、途中の死:着いて線まで戻る前:傷 2、途中の死:着いて線まで戻る前:寿命 120、途中の死:着いて線まで戻る前:濁り（沈殿） 29、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 10、食料帯に着いた 42 |
| 1000 | 通常・伴侶なし：元の暮らしへ戻った 1500、着いた後、線まで戻る前に終わった:再び越境に出た 35、着いた後、線まで戻る前に終わった:対策で越境に出た 47、着いて食べられた 1061、線まで回復 1007、線まで回復（着いた時に既に） 493、試み:体力低下 753、試み:潮が引いた 1547、試み:空腹 15、試みた時に既に食料帯にいた 195、途中の死:着いて線まで戻る前:傷 116、途中の死:着いて線まで戻る前:寿命 390、途中の死:着いて線まで戻る前:濁り（沈殿） 41、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 37、途中の死:食料帯に着く前:傷 11、途中の死:食料帯に着く前:寿命 5、食料帯に着いた 2299 |

| シード | 時点 | 件 | 食料値 10%/中央/90% | 体力 10%/中央/90% | 自分の食料帯までの距離m 10%/中央/90% |
| --- | --- | --- | --- | --- | --- |
| 1000 | 越境に出た時 | 1829 | 54.7/71.8/79.1 | 50.0/76.9/93.1 | 0/0/0 |
| 1000 | 帰ろうとし始めた時:通常・伴侶なし | 2315 | 50.8/68.1/76.6 | 38.7/51.6/75.7 | 113/1075/1272 |
| 1000 | 越境に出た時:対策（shed_at_tide） | 542 | 65.5/74.3/81.1 | 42.2/53.5/69.4 | 0/0/0 |
| 1000 | 潮が満ちるまでに届かなかった時 | 31 | 68.0/72.6/76.8 | 31.0/37.9/39.6 | 156/681/1211 |
| 1000 | 帰ろうとし始めた時:反抗者・伴侶なし | 42 | 24.6/66.7/77.7 | 20.7/31.6/35.6 | 0/0/0 |
| 1000 | 帰る途中で亡くなった時 | 16 | 49.9/67.2/72.5 | -8.8/-1.6/34.8 | 0/301/691 |

| シード | 亡くなった意識の主（うち山の民がまだ佇んでいた/既に伴侶） | 死因 | cycleState | 食料値 平均（15未満の数） | 体力 平均 | 年齢比 平均 | 濁り 平均 | 主になってからのTick 中央 | 佇み中の主の死：死因／cycleState |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 37（4/0） | 傷 6、寿命 29、濁り（沈殿） 1、飢え（食料値15未満で体力が尽きた） 1 | excursion 2、home 27、stranded 8 | 50.1（4） | 23.4 | 0.93 | 67.7 | 273 | 傷／home 2、寿命／home 2 |

| シード | 結ばれた組 | 成立時に双方が子を持てる年齢 | 懐胎した組 | 出生した組 | 組ごとの結末 | 懐胎したのに出生しなかった理由 |
| --- | --- | --- | --- | --- | --- | --- |
| 2000 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 片方が亡くなった組：種族・死因・cycleState・食料値・体力・採食の往復中・懐胎中・成立からのTick |
| --- | --- |
| 2000 | なし |

| シード | 食べに出た（回/異なる個体） | 食べられる深さに着いた | 食料値が食欲の線まで戻った | 結ばれた場所か拠点へ戻った | 戻れなかった（理由別） | 実行終了時に往復の途中 | 往路Tick計/海にいたTick計/往復Tick計 | 懐胎中に食べに出た/往復中の懐胎Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | 0/0 | 0 | 0 | 0 | 0 | 0 | 0/0/0 | 0/0 |
| 2000 | 往復中の故郷での体力回復：0 Tick・0 |

| シード | 種族・伴侶 | 故郷の帯にいたTick（代謝の対象） | 故郷の帯にいたTick（代謝の対象外） | 回復を受けたTick | 回復量 | 上限（100）で切り捨てた量 |
| --- | --- | --- | --- | --- | --- | --- |
| 2000 | abyssal:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 2000 | abyssal:伴侶なし | 513952 | 0 | 513952 | 92359.60 | 151.76 |
| 2000 | highlander:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 2000 | highlander:伴侶なし | 131161 | 587 | 131748 | 23714.59 | 0.05 |

| シード | 判断の中で体力が増えたTick（帯の外/帯の内） | 旧台本の分岐に入ったTick（場所別） |
| --- | --- | --- |
| 2000 | 0/0 | abyssal:帯の内 411434、abyssal:帯の外 614、highlander:帯の内 65967、highlander:帯の外 3428 |

| シード | 海の民（伴侶なし）が帰ろうとした（理由別） | 旧判定（canReturnHome） | 既に残留と記録されていた/既に食料帯にいた | 食料帯に着いた | 着くまでのTick計 | 着いて食べられた/食べた量 | 潮が満ちるまでに届かなかった（うち塩で遅い） | 残留と記録された後に着いた | 実行終了時：帰る途中/着いて線まで戻る前 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | 体力低下 818、既に残留と記録されていた 68、既に食料帯にいた 284、旧判定で帰れる 541、旧判定で残留 1787、潮が引いた 1490、空腹 9、空腹と体力低下 11 | 帰れる:着いた 323、残留:着いた 1205 | 68/284 | 2307 | 27461 | 1009/947.91 | 29（0） | 28 | 1/19 |

| シード | 届かなかった（理由別：途中の死は死因別） | 着いた後の結末 | 帰る途中Tick（計） |
| --- | --- | --- | --- |
| 2000 | 帰る途中で亡くなった:傷 9、帰る途中で亡くなった:寿命 11 | 、食欲の線まで戻る前に亡くなった:傷（食べた） 93、、食欲の線まで戻る前に亡くなった:傷（食べられなかった） 5、、食欲の線まで戻る前に亡くなった:寿命（食べた） 501、、食欲の線まで戻る前に亡くなった:濁り（沈殿）（食べた） 115、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べた） 44、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べられなかった） 2、:再び越境に出た（食べた） 17、:再び越境に出た（食べられなかった） 1、:対策で越境に出た（食べた） 31、:対策で越境に出た（食べられなかった） 1、:着いた時に既に線以上・線まで戻り、通常の周期へ（食べられなかった） 489、:線まで戻り、通常の周期へ（食べた） 961、:線まで戻り、通常の周期へ（食べられなかった） 28 |  27584、:反抗者:着いて回復中 5278、:残留と記録された後 120 |

| シード | 越境（伴侶なし・反抗者でない海の民） | 潮間帯にいたTick（区分別） |
| --- | --- | --- |
| 2000 | 出発から線で反転までのTick 25273、出発後に線で帰還へ反転:体力低下 761、出発後に線で帰還へ反転:空腹 9、出発直後（1Tick以内）に線で帰還へ反転:体力低下 10、潮間帯にいたTick:通常・伴侶なし 112798、衝動は満ちたが見送った:体力低下 1333、衝動は満ちたが見送った:帰還の回復の途中 2、衝動は満ちたが見送った:空腹 41、衝動は満ちたが見送った:空腹と体力低下 80、越境に出た 1780 | 通常・伴侶なし 112798 |

| シード | W の局所的な偏り（wbias:。Tick は受け手ごと） |
| --- | --- |
| 2000 | 引力と斥力がともにある相手と間合いの内Tick:abyssal→abyssal 3259、引力と斥力がともにある相手へ接近したTick:abyssal→abyssal 6821、引力の相手が間合いの内にいた（接近不要）Tick:abyssal→abyssal 52774、影響圏内だが見える距離の外（接近の候補にしない） 41120、接近が効いたTick:abyssal→abyssal 111025、接近が効いたTick:highlander→highlander 1、接近の引力（計） 110462.76、接近を抑えた:帰還中 69018、接近を抑えた:生理の線以下 52472、斥力の間合いが効いたTick:abyssal→abyssal 4459 |

| シード | 影響圏内の組（id の小さい側の影響圏） | 延べTick | 異なる組 | 組ごとの延べTickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 組ごとの最長の連続Tickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 延べの最大 | 連続の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | abyssal×abyssal | 1236434 | 39585 | 1339/7617/11942/16482/2205/0 | 1393/10416/15265/12131/380/0 | 370 | 250 |
| 2000 | abyssal×highlander | 54607 | 4843 | 331/1901/1781/829/1/0 | 365/2313/1662/503/0/0 | 101 | 69 |
| 2000 | highlander×highlander | 165981 | 4247 | 213/1104/1115/1330/485/0 | 232/1396/1143/1315/161/0 | 405 | 312 |
| 2000 | 意識直後の異種 | 17360 | 1554 | 122/653/488/291/0/0 | 139/760/427/228/0/0 | 69 | 69 |

| シード | 帰還の区分の定義の確認（retdef:。開始時の区分→着いた時・亡くなった時の区分） |
| --- | --- |
| 2000 | 途中の死:開始時反抗者・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 68、途中の死:開始時通常・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 110、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:着いて線まで戻る前 582、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:食料帯に着く前 20、食料帯に着いた:開始時反抗者・伴侶なし→着いた時反抗者・伴侶なし 68、食料帯に着いた:開始時通常・伴侶なし→着いた時通常・伴侶なし 2239 |

| シード | 潮珀の吐き出し・浮上（amber:。距離は正規化座標） | 学んだ対策 shed_at_tide（shed:。出発時の値は計） | 伴侶のいる反抗者の行き先（rebel:、Tick） |
| --- | --- | --- | --- |
| 2000 | 吐き出し:excursion 773、吐き出し:excursion:帰還中 151、吐き出し:本人の領域:tidal 924、吐き出し:海の民 924、吐き出し:結節と本人の距離（最大） 0、吐き出し:結節と本人の距離（計） 0、吐き出し:結節のy（計） 559.2667、深海結晶から浮かんだ 312、濁りは線以上だが浅瀬にいない（吐き出さず）:umi 7534 | 出発時の体力（計） 27852.9、出発時の食料値（計） 37920.9、実行できなかった:故郷にいない 530、生理の線で見送った:体力低下 12484、生理の線で見送った:帰還の回復の途中 5、生理の線で見送った:空腹 14、生理の線で見送った:空腹と体力低下 683、越境に出た 514、選ばれた 14230 | 0 |

| シード | 帰還・採食（区分：反抗者／通常・伴侶あり／なし。試みは理由別、途中の死は場所・死因別） |
| --- | --- |
| 2000 | 反抗者・伴侶なし：試み:体力低下 57、試み:空腹と体力低下 11、試みた時に既に食料帯にいた 68、途中の死:着いて線まで戻る前:傷 2、途中の死:着いて線まで戻る前:寿命 122、途中の死:着いて線まで戻る前:濁り（沈殿） 39、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 15、食料帯に着いた 68 |
| 2000 | 通常・伴侶なし：元の暮らしへ戻った 1478、着いた後、線まで戻る前に終わった:再び越境に出た 18、着いた後、線まで戻る前に終わった:対策で越境に出た 32、着いて食べられた 1009、線まで回復 989、線まで回復（着いた時に既に） 489、試み:体力低下 761、試み:潮が引いた 1490、試み:空腹 9、試みた時に既に食料帯にいた 216、途中の死:着いて線まで戻る前:傷 96、途中の死:着いて線まで戻る前:寿命 379、途中の死:着いて線まで戻る前:濁り（沈殿） 76、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 31、途中の死:食料帯に着く前:傷 9、途中の死:食料帯に着く前:寿命 11、食料帯に着いた 2239 |

| シード | 時点 | 件 | 食料値 10%/中央/90% | 体力 10%/中央/90% | 自分の食料帯までの距離m 10%/中央/90% |
| --- | --- | --- | --- | --- | --- |
| 2000 | 越境に出た時 | 1780 | 56.9/72.7/79.5 | 49.4/76.9/93.0 | 0/0/0 |
| 2000 | 帰ろうとし始めた時:通常・伴侶なし | 2260 | 52.1/68.7/76.9 | 38.5/50.5/75.5 | 36/1074/1242 |
| 2000 | 越境に出た時:対策（shed_at_tide） | 514 | 67.6/74.0/80.8 | 41.7/52.1/68.9 | 0/0/0 |
| 2000 | 潮が満ちるまでに届かなかった時 | 29 | 60.9/71.3/77.4 | 27.8/36.6/39.2 | 25/704/1348 |
| 2000 | 帰ろうとし始めた時:反抗者・伴侶なし | 68 | 20.9/66.5/78.7 | 12.1/27.5/34.5 | 0/0/0 |
| 2000 | 帰る途中で亡くなった時 | 20 | 41.2/74.6/80.6 | -1.9/19.4/35.1 | 0/0/750 |

| シード | 亡くなった意識の主（うち山の民がまだ佇んでいた/既に伴侶） | 死因 | cycleState | 食料値 平均（15未満の数） | 体力 平均 | 年齢比 平均 | 濁り 平均 | 主になってからのTick 中央 | 佇み中の主の死：死因／cycleState |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2000 | 36（2/0） | 傷 4、寿命 23、濁り（沈殿） 6、飢え（食料値15未満で体力が尽きた） 3 | excursion 1、home 29、stranded 6 | 53.9（4） | 20.8 | 0.90 | 74.7 | 304 | 傷／home 2 |

| シード | 結ばれた組 | 成立時に双方が子を持てる年齢 | 懐胎した組 | 出生した組 | 組ごとの結末 | 懐胎したのに出生しなかった理由 |
| --- | --- | --- | --- | --- | --- | --- |
| 3000 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 片方が亡くなった組：種族・死因・cycleState・食料値・体力・採食の往復中・懐胎中・成立からのTick |
| --- | --- |
| 3000 | なし |

| シード | 食べに出た（回/異なる個体） | 食べられる深さに着いた | 食料値が食欲の線まで戻った | 結ばれた場所か拠点へ戻った | 戻れなかった（理由別） | 実行終了時に往復の途中 | 往路Tick計/海にいたTick計/往復Tick計 | 懐胎中に食べに出た/往復中の懐胎Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3000 | 0/0 | 0 | 0 | 0 | 0 | 0 | 0/0/0 | 0/0 |
| 3000 | 往復中の故郷での体力回復：0 Tick・0 |

| シード | 種族・伴侶 | 故郷の帯にいたTick（代謝の対象） | 故郷の帯にいたTick（代謝の対象外） | 回復を受けたTick | 回復量 | 上限（100）で切り捨てた量 |
| --- | --- | --- | --- | --- | --- | --- |
| 3000 | abyssal:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 3000 | abyssal:伴侶なし | 506749 | 0 | 506749 | 91070.99 | 143.83 |
| 3000 | highlander:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 3000 | highlander:伴侶なし | 130095 | 595 | 130690 | 23524.16 | 0.04 |

| シード | 判断の中で体力が増えたTick（帯の外/帯の内） | 旧台本の分岐に入ったTick（場所別） |
| --- | --- | --- |
| 3000 | 0/0 | abyssal:帯の内 399532、abyssal:帯の外 514、highlander:帯の内 66472、highlander:帯の外 5719 |

| シード | 海の民（伴侶なし）が帰ろうとした（理由別） | 旧判定（canReturnHome） | 既に残留と記録されていた/既に食料帯にいた | 食料帯に着いた | 着くまでのTick計 | 着いて食べられた/食べた量 | 潮が満ちるまでに届かなかった（うち塩で遅い） | 残留と記録された後に着いた | 実行終了時：帰る途中/着いて線まで戻る前 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3000 | 体力低下 839、既に残留と記録されていた 65、既に食料帯にいた 258、旧判定で帰れる 549、旧判定で残留 1862、潮が引いた 1549、空腹 8、空腹と体力低下 15 | 帰れる:着いた 373、残留:着いた 1220 | 65/258 | 2385 | 29123 | 1032/1001.27 | 28（0） | 27 | 1/17 |

| シード | 届かなかった（理由別：途中の死は死因別） | 着いた後の結末 | 帰る途中Tick（計） |
| --- | --- | --- | --- |
| 3000 | 帰る途中で亡くなった:体力が尽きた（食料値15以上） 1、帰る途中で亡くなった:傷 13、帰る途中で亡くなった:寿命 11 | 、食欲の線まで戻る前に亡くなった:傷（食べた） 57、、食欲の線まで戻る前に亡くなった:傷（食べられなかった） 13、、食欲の線まで戻る前に亡くなった:寿命（食べた） 552、、食欲の線まで戻る前に亡くなった:濁り（沈殿）（食べた） 99、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べた） 54、:再び越境に出た（食べた） 28、:対策で越境に出た（食べた） 47、:着いた時に既に線以上・線まで戻り、通常の周期へ（食べられなかった） 539、:線まで戻り、反抗者の暮らしへ戻った（食べた） 1、:線まで戻り、通常の周期へ（食べた） 956、:線まで戻り、通常の周期へ（食べられなかった） 22 |  29130、:反抗者 17、:反抗者:着いて回復中 5119、:残留と記録された後 122 |

| シード | 越境（伴侶なし・反抗者でない海の民） | 潮間帯にいたTick（区分別） |
| --- | --- | --- |
| 3000 | 出発から線で反転までのTick 27674、出発後に線で帰還へ反転:体力低下 790、出発後に線で帰還へ反転:空腹 7、出発直後（1Tick以内）に線で帰還へ反転:体力低下 10、出発直後（1Tick以内）に線で帰還へ反転:空腹 1、潮間帯にいたTick:反抗者・伴侶なし 122、潮間帯にいたTick:通常・伴侶なし 119360、衝動は満ちたが見送った:体力低下 1233、衝動は満ちたが見送った:帰還の回復の途中 1、衝動は満ちたが見送った:空腹 32、衝動は満ちたが見送った:空腹と体力低下 84、越境に出た 1870 | 反抗者・伴侶なし 122、通常・伴侶なし 119360 |

| シード | W の局所的な偏り（wbias:。Tick は受け手ごと） |
| --- | --- |
| 3000 | 引力と斥力がともにある相手と間合いの内Tick:abyssal→abyssal 3725、引力と斥力がともにある相手へ接近したTick:abyssal→abyssal 6635、引力の相手が間合いの内にいた（接近不要）Tick:abyssal→abyssal 57052、引力の相手が間合いの内にいた（接近不要）Tick:highlander→highlander 22、影響圏内だが見える距離の外（接近の候補にしない） 41953、接近が効いたTick:abyssal→abyssal 110203、接近が効いたTick:highlander→highlander 9、接近の引力（計） 109462.32、接近を抑えた:帰還中 74654、接近を抑えた:生理の線以下 48869、斥力の間合いが効いたTick:abyssal→abyssal 5464 |

| シード | 影響圏内の組（id の小さい側の影響圏） | 延べTick | 異なる組 | 組ごとの延べTickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 組ごとの最長の連続Tickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 延べの最大 | 連続の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 3000 | abyssal×abyssal | 1111133 | 36975 | 1520/8140/10900/14296/2119/0 | 1595/10770/13222/10831/557/0 | 409 | 236 |
| 3000 | abyssal×highlander | 57529 | 5116 | 386/1976/1870/881/3/0 | 414/2465/1717/520/0/0 | 130 | 77 |
| 3000 | highlander×highlander | 177438 | 4454 | 207/1087/1102/1527/531/0 | 235/1398/1141/1524/156/0 | 391 | 334 |
| 3000 | 意識直後の異種 | 17658 | 1643 | 174/664/521/284/0/0 | 188/777/455/223/0/0 | 72 | 72 |

| シード | 帰還の区分の定義の確認（retdef:。開始時の区分→着いた時・亡くなった時の区分） |
| --- | --- |
| 3000 | 途中の死:開始時反抗者・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 64、途中の死:開始時通常・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 129、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:着いて線まで戻る前 582、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:食料帯に着く前 25、食料帯に着いた:開始時反抗者・伴侶なし→着いた時反抗者・伴侶なし 65、食料帯に着いた:開始時通常・伴侶なし→着いた時通常・伴侶なし 2320 |

| シード | 潮珀の吐き出し・浮上（amber:。距離は正規化座標） | 学んだ対策 shed_at_tide（shed:。出発時の値は計） | 伴侶のいる反抗者の行き先（rebel:、Tick） |
| --- | --- | --- | --- |
| 3000 | 吐き出し:excursion 825、吐き出し:excursion:帰還中 174、吐き出し:本人の領域:tidal 999、吐き出し:海の民 999、吐き出し:結節と本人の距離（最大） 0、吐き出し:結節と本人の距離（計） 0、吐き出し:結節のy（計） 604.2964、深海結晶から浮かんだ 314、濁りは線以上だが浅瀬にいない（吐き出さず）:umi 8350 | 出発時の体力（計） 28780.9、出発時の食料値（計） 38196.7、実行できなかった:故郷にいない 541、生理の線で見送った:体力低下 10012、生理の線で見送った:帰還の回復の途中 10、生理の線で見送った:空腹 9、生理の線で見送った:空腹と体力低下 858、越境に出た 522、選ばれた 11952 | 0 |

| シード | 帰還・採食（区分：反抗者／通常・伴侶あり／なし。試みは理由別、途中の死は場所・死因別） |
| --- | --- |
| 3000 | 反抗者・伴侶なし：元の暮らしへ戻った 1、着いて食べられた 1、線まで回復 1、試み:体力低下 49、試み:空腹 1、試み:空腹と体力低下 15、試みた時に既に食料帯にいた 64、途中の死:着いて線まで戻る前:傷 6、途中の死:着いて線まで戻る前:寿命 133、途中の死:着いて線まで戻る前:濁り（沈殿） 41、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 13、食料帯に着いた 65 |
| 3000 | 通常・伴侶なし：元の暮らしへ戻った 1517、着いた後、線まで戻る前に終わった:再び越境に出た 28、着いた後、線まで戻る前に終わった:対策で越境に出た 47、着いて食べられた 1031、線まで回復 978、線まで回復（着いた時に既に） 539、試み:体力低下 790、試み:潮が引いた 1549、試み:空腹 7、試みた時に既に食料帯にいた 194、途中の死:着いて線まで戻る前:傷 64、途中の死:着いて線まで戻る前:寿命 419、途中の死:着いて線まで戻る前:濁り（沈殿） 58、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 41、途中の死:食料帯に着く前:体力が尽きた（食料値15以上） 1、途中の死:食料帯に着く前:傷 13、途中の死:食料帯に着く前:寿命 11、食料帯に着いた 2320 |

| シード | 時点 | 件 | 食料値 10%/中央/90% | 体力 10%/中央/90% | 自分の食料帯までの距離m 10%/中央/90% |
| --- | --- | --- | --- | --- | --- |
| 3000 | 越境に出た時 | 1870 | 58.6/72.3/79.2 | 50.2/77.4/93.3 | 0/0/0 |
| 3000 | 帰ろうとし始めた時:通常・伴侶なし | 2346 | 51.7/68.4/76.2 | 38.5/51.4/75.7 | 169/1067/1255 |
| 3000 | 越境に出た時:対策（shed_at_tide） | 522 | 65.4/73.7/81.2 | 41.8/53.8/70.4 | 0/0/0 |
| 3000 | 潮が満ちるまでに届かなかった時 | 28 | 66.1/73.6/75.8 | 31.6/37.6/39.7 | 117/590/1168 |
| 3000 | 帰ろうとし始めた時:反抗者・伴侶なし | 65 | 21.2/61.9/76.9 | 16.7/29.9/35.9 | 0/0/0 |
| 3000 | 帰る途中で亡くなった時 | 25 | 46.2/70.2/77.3 | -7.7/-0.2/34.8 | 0/114/664 |

| シード | 亡くなった意識の主（うち山の民がまだ佇んでいた/既に伴侶） | 死因 | cycleState | 食料値 平均（15未満の数） | 体力 平均 | 年齢比 平均 | 濁り 平均 | 主になってからのTick 中央 | 佇み中の主の死：死因／cycleState |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3000 | 50（1/0） | 傷 7、寿命 36、濁り（沈殿） 5、飢え（食料値15未満で体力が尽きた） 2 | excursion 3、home 39、stranded 8 | 43.5（9） | 25.2 | 0.93 | 72.4 | 277 | 寿命／home 1 |

| シード | 結ばれた組 | 成立時に双方が子を持てる年齢 | 懐胎した組 | 出生した組 | 組ごとの結末 | 懐胎したのに出生しなかった理由 |
| --- | --- | --- | --- | --- | --- | --- |
| 4242 | 0 | 0 | 0 | 0 | 0 | 0 |

| シード | 片方が亡くなった組：種族・死因・cycleState・食料値・体力・採食の往復中・懐胎中・成立からのTick |
| --- | --- |
| 4242 | なし |

| シード | 食べに出た（回/異なる個体） | 食べられる深さに着いた | 食料値が食欲の線まで戻った | 結ばれた場所か拠点へ戻った | 戻れなかった（理由別） | 実行終了時に往復の途中 | 往路Tick計/海にいたTick計/往復Tick計 | 懐胎中に食べに出た/往復中の懐胎Tick |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4242 | 0/0 | 0 | 0 | 0 | 0 | 0 | 0/0/0 | 0/0 |
| 4242 | 往復中の故郷での体力回復：0 Tick・0 |

| シード | 種族・伴侶 | 故郷の帯にいたTick（代謝の対象） | 故郷の帯にいたTick（代謝の対象外） | 回復を受けたTick | 回復量 | 上限（100）で切り捨てた量 |
| --- | --- | --- | --- | --- | --- | --- |
| 4242 | abyssal:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 4242 | abyssal:伴侶なし | 502449 | 0 | 502449 | 90311.32 | 129.50 |
| 4242 | highlander:伴侶あり | 0 | 0 | 0 | 0 | 0 |
| 4242 | highlander:伴侶なし | 137956 | 595 | 138551 | 24939.15 | 0.03 |

| シード | 判断の中で体力が増えたTick（帯の外/帯の内） | 旧台本の分岐に入ったTick（場所別） |
| --- | --- | --- |
| 4242 | 0/0 | abyssal:帯の内 394964、abyssal:帯の外 506、highlander:帯の内 71205、highlander:帯の外 1596 |

| シード | 海の民（伴侶なし）が帰ろうとした（理由別） | 旧判定（canReturnHome） | 既に残留と記録されていた/既に食料帯にいた | 食料帯に着いた | 着くまでのTick計 | 着いて食べられた/食べた量 | 潮が満ちるまでに届かなかった（うち塩で遅い） | 残留と記録された後に着いた | 実行終了時：帰る途中/着いて線まで戻る前 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4242 | 体力低下 839、既に残留と記録されていた 63、既に食料帯にいた 260、旧判定で帰れる 565、旧判定で残留 1898、潮が引いた 1605、空腹 11、空腹と体力低下 8 | 帰れる:着いた 373、残留:着いた 1274 | 63/260 | 2441 | 29374 | 1125/1108.24 | 34（0） | 34 | 2/18 |

| シード | 届かなかった（理由別：途中の死は死因別） | 着いた後の結末 | 帰る途中Tick（計） |
| --- | --- | --- | --- |
| 4242 | 帰る途中で亡くなった:傷 10、帰る途中で亡くなった:寿命 10 | 、食欲の線まで戻る前に亡くなった:傷（食べた） 55、、食欲の線まで戻る前に亡くなった:傷（食べられなかった） 11、、食欲の線まで戻る前に亡くなった:寿命（食べた） 569、、食欲の線まで戻る前に亡くなった:濁り（沈殿）（食べた） 87、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べた） 53、、食欲の線まで戻る前に亡くなった:飢え（食料値15未満で体力が尽きた）（食べられなかった） 1、:再び越境に出た（食べた） 21、:対策で越境に出た（食べた） 58、:対策で越境に出た（食べられなかった） 4、:着いた時に既に線以上・線まで戻り、通常の周期へ（食べられなかった） 502、:線まで戻り、通常の周期へ（食べた） 1046、:線まで戻り、通常の周期へ（食べられなかった） 16 |  29320、:反抗者:着いて回復中 5477、:残留と記録された後 166 |

| シード | 越境（伴侶なし・反抗者でない海の民） | 潮間帯にいたTick（区分別） |
| --- | --- | --- |
| 4242 | 出発から線で反転までのTick 27705、出発後に線で帰還へ反転:体力低下 783、出発後に線で帰還へ反転:空腹 11、出発後に線で帰還へ反転:空腹と体力低下 1、出発直後（1Tick以内）に線で帰還へ反転:体力低下 7、出発直後（1Tick以内）に線で帰還へ反転:空腹 1、潮間帯にいたTick:通常・伴侶なし 122849、衝動は満ちたが見送った:体力低下 1206、衝動は満ちたが見送った:帰還の回復の途中 2、衝動は満ちたが見送った:空腹 21、衝動は満ちたが見送った:空腹と体力低下 86、越境に出た 1875 | 通常・伴侶なし 122849 |

| シード | W の局所的な偏り（wbias:。Tick は受け手ごと） |
| --- | --- |
| 4242 | 引力と斥力がともにある相手と間合いの内Tick:abyssal→abyssal 3877、引力と斥力がともにある相手へ接近したTick:abyssal→abyssal 7433、引力の相手が間合いの内にいた（接近不要）Tick:abyssal→abyssal 59145、引力の相手が間合いの内にいた（接近不要）Tick:highlander→highlander 74、影響圏内だが見える距離の外（接近の候補にしない） 46095、接近が効いたTick:abyssal→abyssal 111962、接近が効いたTick:highlander→highlander 24、接近の引力（計） 111339.64、接近を抑えた:帰還中 80321、接近を抑えた:生理の線以下 49902、斥力の間合いが効いたTick:abyssal→abyssal 5039 |

| シード | 影響圏内の組（id の小さい側の影響圏） | 延べTick | 異なる組 | 組ごとの延べTickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 組ごとの最長の連続Tickの分布（<2/2〜5/6〜20/21〜100/101〜500/≥501） | 延べの最大 | 連続の最大 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4242 | abyssal×abyssal | 1215268 | 37438 | 1269/6902/10968/16005/2294/0 | 1329/9469/13627/12492/521/0 | 413 | 277 |
| 4242 | abyssal×highlander | 78899 | 6849 | 523/2498/2601/1224/3/0 | 550/3187/2433/679/0/0 | 112 | 92 |
| 4242 | highlander×highlander | 198536 | 5263 | 239/1330/1436/1663/595/0 | 259/1694/1480/1674/156/0 | 369 | 338 |
| 4242 | 意識直後の異種 | 23652 | 2122 | 171/814/774/363/0/0 | 185/1002/656/279/0/0 | 73 | 73 |

| シード | 帰還の区分の定義の確認（retdef:。開始時の区分→着いた時・亡くなった時の区分） |
| --- | --- |
| 4242 | 途中の死:開始時反抗者・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 61、途中の死:開始時通常・伴侶なし→死亡時反抗者・伴侶なし:着いて線まで戻る前 122、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:着いて線まで戻る前 593、途中の死:開始時通常・伴侶なし→死亡時通常・伴侶なし:食料帯に着く前 20、食料帯に着いた:開始時反抗者・伴侶なし→着いた時反抗者・伴侶なし 63、食料帯に着いた:開始時通常・伴侶なし→着いた時通常・伴侶なし 2378 |

| シード | 潮珀の吐き出し・浮上（amber:。距離は正規化座標） | 学んだ対策 shed_at_tide（shed:。出発時の値は計） | 伴侶のいる反抗者の行き先（rebel:、Tick） |
| --- | --- | --- | --- |
| 4242 | 吐き出し:excursion 898、吐き出し:excursion:帰還中 194、吐き出し:本人の領域:tidal 1092、吐き出し:海の民 1092、吐き出し:結節と本人の距離（最大） 0、吐き出し:結節と本人の距離（計） 0、吐き出し:結節のy（計） 660.1982、深海結晶から浮かんだ 312、濁りは線以上だが浅瀬にいない（吐き出さず）:umi 8122、濁りは線以上だが浅瀬にいない（吐き出さず）:yama 2 | 出発時の体力（計） 31329.3、出発時の食料値（計） 41788.3、実行できなかった:故郷にいない 481、生理の線で見送った:体力低下 9104、生理の線で見送った:帰還の回復の途中 5、生理の線で見送った:空腹 16、生理の線で見送った:空腹と体力低下 559、越境に出た 573、選ばれた 10738 | 0 |

| シード | 帰還・採食（区分：反抗者／通常・伴侶あり／なし。試みは理由別、途中の死は場所・死因別） |
| --- | --- |
| 4242 | 反抗者・伴侶なし：試み:体力低下 56、試み:空腹と体力低下 7、試みた時に既に食料帯にいた 63、途中の死:着いて線まで戻る前:傷 2、途中の死:着いて線まで戻る前:寿命 125、途中の死:着いて線まで戻る前:濁り（沈殿） 39、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 17、食料帯に着いた 63 |
| 4242 | 通常・伴侶なし：元の暮らしへ戻った 1564、着いた後、線まで戻る前に終わった:再び越境に出た 21、着いた後、線まで戻る前に終わった:対策で越境に出た 62、着いて食べられた 1125、線まで回復 1062、線まで回復（着いた時に既に） 502、試み:体力低下 783、試み:潮が引いた 1605、試み:空腹 11、試み:空腹と体力低下 1、試みた時に既に食料帯にいた 197、途中の死:着いて線まで戻る前:傷 64、途中の死:着いて線まで戻る前:寿命 444、途中の死:着いて線まで戻る前:濁り（沈殿） 48、途中の死:着いて線まで戻る前:飢え（食料値15未満で体力が尽きた） 37、途中の死:食料帯に着く前:傷 10、途中の死:食料帯に着く前:寿命 10、食料帯に着いた 2378 |

| シード | 時点 | 件 | 食料値 10%/中央/90% | 体力 10%/中央/90% | 自分の食料帯までの距離m 10%/中央/90% |
| --- | --- | --- | --- | --- | --- |
| 4242 | 越境に出た時 | 1875 | 57.1/72.3/79.1 | 50.3/76.6/93.0 | 0/0/0 |
| 4242 | 帰ろうとし始めた時:通常・伴侶なし | 2400 | 50.6/67.5/76.4 | 38.6/51.3/75.5 | 140/1071/1277 |
| 4242 | 越境に出た時:対策（shed_at_tide） | 573 | 64.2/73.8/81.1 | 41.6/52.9/70.1 | 0/0/0 |
| 4242 | 帰ろうとし始めた時:反抗者・伴侶なし | 63 | 29.1/67.5/77.4 | 17.2/32.9/35.4 | 0/0/0 |
| 4242 | 潮が満ちるまでに届かなかった時 | 34 | 57.1/72.7/79.1 | 33.7/38.4/39.7 | 141/800/1171 |
| 4242 | 帰る途中で亡くなった時 | 20 | 56.4/70.0/79.4 | -5.0/17.2/35.1 | 0/51/639 |

| シード | 亡くなった意識の主（うち山の民がまだ佇んでいた/既に伴侶） | 死因 | cycleState | 食料値 平均（15未満の数） | 体力 平均 | 年齢比 平均 | 濁り 平均 | 主になってからのTick 中央 | 佇み中の主の死：死因／cycleState |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4242 | 40（2/0） | 傷 2、寿命 35、濁り（沈殿） 2、飢え（食料値15未満で体力が尽きた） 1 | excursion 4、home 33、stranded 3 | 50.4（3） | 27.1 | 0.98 | 70.1 | 289 | 傷／home 1、寿命／home 1 |

- 故郷での体力回復（今回）：既存の +0.18 を、本人が実際に故郷の帯（海の民は SEA_FEED_Y 以上、山の民は稜線 RIDGE_Y 未満。NativeMetabolism.naturalFoodAtHand）にいる Tick だけ受ける。対象は既存の身体の代謝の対象（海・山の民で genesis が climbed。原型・人型・意識直後の山の民は対象外）。「故郷の帯の外で回復した Tick」は回復がこの1か所だけなので構成上 0。確認として、判断（台本の分岐を含む）の中で体力が毎 Tick の減り 0.10 より多く戻った Tick を帯の内外で数える（判断の外の既存の回復、例：集い・治療・羊歯は対象外）。「旧台本の分岐に入った Tick」は、これまで回復を与えていた分岐に入った時の場所（測定のみ。今は回復しない）。上限の切り捨ては 100 までの分のみで、その後の body.energyCap の切り捨ては数えない。

- 死因は測定器の分け方（海・山の民の終わりの条件の順）：濁り（沈殿、海の民の濁り98以上）・霧化・寿命・傷（20 Tick 以内の傷・脅威）・飢え（体力が尽き、食料値15未満）・体力が尽きた（食料値15以上）。結末「伴侶でなくなった」は死・出生以外で伴侶の記録が外れたもの。

## 需要の記憶：接触経路（第1段階の追加修正 2章）

| シード | 作成・更新（接触経路別） | 伝えなかった・欠けた（理由別） | 重複更新/重複を抑えた/押し出し | 失効（理由別） | 仕事・売上・交換への接続（全体） | 接続（記憶の出どころ別） | 記憶の相手と一致 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1000 | 受けた依頼 13、接触:会話 10、接触:市で居合わせた 6 | 会話:支払いの見込みなし 293、市で居合わせた:そばに誰もいない 277、市で居合わせた:支払いの見込みなし 10、市で居合わせた:言葉で欠けた 239、買い付け:支払いの見込みなし 8 | 4/12/0 | 支払いの見込みなし 7、相手がいない 12 | 記憶が職につながった 1 | 記憶が職につながった:接触:市で居合わせた 1 | 0 |
| 2000 | 受けた依頼 2、接触:会話 8、接触:市で居合わせた 5 | 会話:支払いの見込みなし 219、市で居合わせた:そばに誰もいない 143、市で居合わせた:支払いの見込みなし 37、市で居合わせた:言葉で欠けた 59、買い付け:支払いの見込みなし 27、買い付け:言葉で欠けた 1 | 5/3/0 | 相手がいない 8 | 記憶が職につながった 2 | 記憶が職につながった:接触:会話 2 | 0 |
| 3000 | 受けた依頼 1、接触:会話 20、接触:市で居合わせた 26 | 会話:支払いの見込みなし 115、市で居合わせた:そばに誰もいない 323、市で居合わせた:支払いの見込みなし 53、市で居合わせた:言葉で欠けた 156、買い付け:支払いの見込みなし 10 | 8/29/0 | 支払いの見込みなし 22、相手がいない 6 | 記憶が仕事につながった 1、記憶が売上につながった 1、記憶が職につながった 2 | 記憶が仕事の開始につながった:接触:市で居合わせた 1、記憶が売上につながった:接触:市で居合わせた 1、記憶が職につながった:接触:市で居合わせた 2 | 記憶の相手と売上が一致 1、記憶の相手と売上が一致:接触:市で居合わせた 1 |
| 4242 | 受けた依頼 8、接触:会話 1、接触:市で居合わせた 5 | 会話:支払いの見込みなし 778、市で居合わせた:そばに誰もいない 235、市で居合わせた:支払いの見込みなし 70、市で居合わせた:言葉で欠けた 96、買い付け:支払いの見込みなし 23 | 0/0/0 | 支払いの見込みなし 3、相手がいない 7 | 0 | 0 | 0 |

- 接触経路：会話＝言葉の通じた発話の聞き手へ、話し手のいちばん新しい自分の不足1件（量は聞き取れた割合で欠ける）。市で居合わせた＝買いに来て売り手がいなかった時、売り買いの届く範囲（300m）に居た人（索引の順で3人まで）。買い付け＝原料の買い付けの先で買えなかった時、そこに居た人（120m・3人まで）。言葉の理解が0.3未満なら伝わらない。尋ねた本人に塩貨も手放せる物もなければ伝えない。仕事場で居合わせる経路は置いていない（未接続）。

| シード | 原料の買い付け（原料別：知る持ち主なし・接触・成功・諦めなど） |
| --- | --- |
| 1000 | herbs:不在 2、herbs:不在（知る持ち主なし） 3217、herbs:出発:見えた作り手 15、herbs:売り切れ 8、herbs:接触 8、herbs:諦めた 291 |
| 2000 | herbs:不在 7、herbs:不在（知る持ち主なし） 3906、herbs:出発:見えた作り手 38、herbs:売り切れ 21、herbs:接触 21、herbs:諦めた 343 |
| 3000 | herbs:不在 8、herbs:不在（知る持ち主なし） 3568、herbs:出発:見えた作り手 27、herbs:売り切れ 10、herbs:接触 10、herbs:諦めた 332、rawShiohaku:不在（知る持ち主なし） 5、rawShiohaku:諦めた 1 |
| 4242 | herbs:不在 9、herbs:不在（知る持ち主なし） 3024、herbs:出発:見えた作り手 40、herbs:売り切れ 23、herbs:接触 23、herbs:諦めた 264 |

## 海・山の民と人間の仕事の計上（第1段階の追加修正 3章）

| シード | 種族別（職へ向かったTick・到着して働いたTick・昼に生理で戻ったTick（越境・残留を分ける）） | 目的地への移動（押す力が止まったが60mの外/着いている、延べTick） | 仕事場にいるものとして数えた件数 |
| --- | --- | --- | --- |
| 1000 | abyssal:到着して働いたTick 1053、abyssal:生理で戻ったTick 45516、abyssal:生理で戻ったTick:excursion 8853、abyssal:生理で戻ったTick:stranded 2571、abyssal:職へ向かったTick 6955、highlander:到着して働いたTick 97、highlander:生理で戻ったTick 10019、highlander:生理で戻ったTick:excursion 2886、highlander:生理で戻ったTick:stranded 2443、highlander:職へ向かったTick 3200 | abyssal:押す力が止まったが着いていないTick 116140、abyssal:目的地に着いているTick 257592、highlander:押す力が止まったが着いていないTick 52158、highlander:目的地に着いているTick 149112 | 0（atWorkNow・workShare の種族の例外を外した） |
| 2000 | abyssal:到着して働いたTick 744、abyssal:生理で戻ったTick 51342、abyssal:生理で戻ったTick:excursion 7457、abyssal:生理で戻ったTick:stranded 2562、abyssal:職へ向かったTick 5823、highlander:到着して働いたTick 52、highlander:生理で戻ったTick 11966、highlander:生理で戻ったTick:excursion 2618、highlander:生理で戻ったTick:stranded 2205、highlander:職へ向かったTick 3558 | abyssal:押す力が止まったが着いていないTick 119406、abyssal:目的地に着いているTick 251395、highlander:押す力が止まったが着いていないTick 48891、highlander:目的地に着いているTick 142335 | 0（atWorkNow・workShare の種族の例外を外した） |
| 3000 | abyssal:到着して働いたTick 977、abyssal:生理で戻ったTick 50769、abyssal:生理で戻ったTick:excursion 8905、abyssal:生理で戻ったTick:stranded 2862、abyssal:職へ向かったTick 6401、highlander:到着して働いたTick 120、highlander:生理で戻ったTick 9971、highlander:生理で戻ったTick:excursion 2796、highlander:生理で戻ったTick:stranded 2583、highlander:職へ向かったTick 2997 | abyssal:押す力が止まったが着いていないTick 114801、abyssal:目的地に着いているTick 262520、highlander:押す力が止まったが着いていないTick 48779、highlander:目的地に着いているTick 147762 | 0（atWorkNow・workShare の種族の例外を外した） |
| 4242 | abyssal:到着して働いたTick 818、abyssal:生理で戻ったTick 43964、abyssal:生理で戻ったTick:excursion 7501、abyssal:生理で戻ったTick:stranded 2722、abyssal:職へ向かったTick 5644、highlander:到着して働いたTick 115、highlander:生理で戻ったTick 11441、highlander:生理で戻ったTick:excursion 2818、highlander:生理で戻ったTick:stranded 2932、highlander:職へ向かったTick 3570 | abyssal:押す力が止まったが着いていないTick 120582、abyssal:目的地に着いているTick 256620、highlander:押す力が止まったが着いていないTick 50283、highlander:目的地に着いているTick 146574 | 0（atWorkNow・workShare の種族の例外を外した） |

- 到着して働いたTick は HumanBehavior.markWork（仕事場に着いて働いた）を通ったティック。人間も同じ欄に入る。目的地への移動の欄は全ての目的地（生理の台本の行き先を含む）への延べで、仕事場に限らない。

## 自給の分解（第1段階の追加修正 4章）

| シード | 結末 | 件 | 出発時の距離m（計） | 着いた/着かなかった | 移動Tick（計） | 採集Tick（計） | 一歩が呼ばれなかったTick | 目標量（計） | 得た量（計） | 場所の出どころ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

| シード | 採集Tick の限り（潮・霧・運べる重さ・枯渇） | 移動（着いた後に範囲外/80mの外だが押す力の止まる距離の内で採った） | 食料職の巡り/仕事で食料を得られなかった巡り | 食料職の自給分/余り |
| --- | --- | --- | --- | --- |
| 1000 | 0 | 0 | 0/0 | 0/0 |
| 2000 | 0 | 0 | 0/0 | 0/0 |
| 3000 | 0 | 0 | 0/0 | 0/0 |
| 4242 | 0 | 0 | 0/0 | 0/0 |

- 一巡りの上限は TRIP_TICKS＝20 Tick、着いてから採れるのは GATHER_TICKS＝10 Tick まで。「着いた後に範囲外」は着いた後、目的地の周りの行き過ぎで到着範囲の外にいたティック。

## 未接続・取れなかった値

- 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md）で残した近似：海・山の民の自給は人間と同じ細かさにしていない（種族の食料は NativeMetabolism のまま。職に就いた海・山の民の仕事は、今回から仕事場に着いて働いたティックだけ数える）。労働との交換は置いていない（交換は原料・道具・手袋と食料だけ）。自給で「買う」は食事の時の買い物のままで、自給の道中に買いに行く経路はない。一巡りの品の行き先は持ち主の手元の古い巡りから順に割り当て、買った食料と自分で獲った食料は区別しない。食料の仕事で得た獲物の素材（pouch）は一巡りの収穫に入れていない。治療・お産・仲介の一巡りの長さは経路が渡さない（今回から既定の長さ・前の巡りとの差で埋めず、時間の付いていない一巡りとして件数を出す）。
- 実収穫：個人の採取（職でない採取の旅）、伐採・鋳造・保存（領域の合計で動く経路）、牧畜の素材、運搬の買い出し（自分の買い物）は一巡りに接続していない。
- 実収穫の被害：毒（塩化・霧化）と道具の破損は数えていない（傷を負ったティックだけ）。
- 制度予期：治療はつないでいない。民兵は測定器で数えるだけで、個体の担い手は置かない。
- 仲介を経た信念：情報を運ぶのは会話の仲介だけ。売買の仲介は信念を運ばないので、件数だけを別欄に出す。
- 裁き・免許・民兵：名前のラベルが付く仕組みがないため、ラベルの Tick は n/a。
- 概念：利用者は呼び出し側で確定している個体（経験した人・治療者と患者・意見箱を使った人）。担い手は実体の担い手が生きている時だけ。
- 第1段階の追加修正（衣の材の溜め場の担い手の採取）で今回も広げていない未接続：care の時間の付いていない一巡り、霧水の全体在庫そのもの、救助の付き添い、stranded の既存の倍率や台本、山の民の越境・残留、sink_to_crystal／climb_home、Sight の遮蔽・霧、間合いの外での斥力回避、覚えた治療者への移動、師の探し方（第3段階）。組織・統治・抗争など第2段階の経路。本人が住まい自体・施設自体・補強する穴自体に在場しているかの接続、パッチの帯域内のx位置、他の harvestProduct の呼び出し先（ConceptEmergence の蓄え場・NecessityConcepts の衣の材の溜め場の担い手は接続済み。残りは IndustrySupplyChainEngine のマクロ産業）、担い手が実体の場所自体に在場しているか、CACHE_CAP で切れた分の行き先。概念の発明・存続・後継者など第3段階の仕組み。

- 空間索引：正確さは 3000 Tick までの状態一致で確認。性能改善は未確認（成熟区間の索引なし条件を測っていない）。
