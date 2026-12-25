# モーションとオブジェクトの描き出しの網羅（2026-12-25）

- 基準コミット：`ff01476`（発射時の main。作業開始時に origin/main と一致を確認）
- 作業ブランチ：`claude/happy-cerf-edl4nx`（この実行環境で push を許された専用ブランチ。指示の例 `lane-render-coverage` に当たる。main へは入れていない）
- 対象は 3D 描画（`engine/render3d`・`views/render3d`）。3D の描画枠は始まりの土地の窓のまま

## 1. 列挙（実装の前の状態）

根拠はコード上の区別（型・分岐・種類）だけ。「○」描けている／「△」描いているが状態の違いが読めない／「×」描かれていない。「効き」は世界の読みやすさへの効き（大・中・小）。

### 1-A. 民の動作と身体

| # | 項目 | コード上の区別 | 基準の 3D | 効き |
|---|---|---|---|---|
| A1 | 歩く／止まる | `vx,vy`（`Scene3D.moving`） | ○ 手足を振る | － |
| A2 | 泳ぐ | `Terrain.isInWater`・`personZAt` | △ 海面下に置くが、立ち姿のまま歩く | 大 |
| A3 | 行動の種類（休む・食べる・集う・掘る・採る・運ぶ・建てる・作る・商う・治す・治療を待つ・見張る・共鳴／同期・寄り添う・弔い・さまよう） | `WorldAgent.intent` と、`atWorkTick`・`task.kind`・`trip`・`provision`・`workRound`・`basePlan`・`storeHaul`・`forage` | × どれも同じ立ち姿 | 大 |
| A4 | 脅威からの逃走・立ち向かい | `state.reactionGoals`（`mode: flee/approach`） | × | 大 |
| A5 | 閉じ込め・土砂のかぶさり・救助 | `spatial.trapped`（`pinned`・`mode`）・`spatial.rescue` | × | 大 |
| A6 | 荷（食料・材・潮珀）と重さ | `Load.loadKg`・`trip.carried`・`storeHaul`・`basePlan.carry`・`spatial.amber` | × | 大 |
| A7 | 年頃（幼子・見習い・大人・老い） | `ageWorkCapacity`（寿命の 8・20・70%） | × 子も大人の背丈 | 大 |
| A8 | 塩化 | `saltLevel`（25・30・100 の線） | × | 大 |
| A9 | 霧化 | `etherealness`（25・40・85・100 の線） | × | 大 |
| A10 | 弱り・傷 | `energy`（35 の線）・`lastWoundTick`・`lastThreatHitTick` | × | 中 |
| A11 | 懐胎 | `gestationTimer` | × | 小 |
| A12 | 山の民の成り立ち | `genesis`（prototype／humanoid／conscious／climbed） | × | 中 |
| A13 | 衣・道具・武具・防具・防寒具・靴・手袋・防護具・装飾 | `clothing`・`hasTool`・`hasWeapon`・`hasArmor`・`hasColdwear`・`hasShoes`・`hasGloves`・`hasGear`・`ornaments` | × | 中 |
| A14 | 持っている物（遺物） | `heldObjectId` | × | 小 |
| A15 | 反抗・残留・失語 | `isRebel`・`cycleState==='stranded'`・`isMute` | × | 中 |
| A16 | 伴侶の結びつき | `partnerId` | × | 中 |
| A17 | 語られる人・プレイヤー・選んだ人 | `chronicleEntries`・`player`・`selectedId` | × | 中 |
| A18 | 迷い・通れない地形を伝う | `astrayUntil`・`detour` | △ 向きと移動だけ | 小 |
| A19 | 職 | `job` | × | 小 |
| A20 | 会話・知覚・学習・欲求・W | `knownMemories`・`learning`・`desire`・`w` ほか | × | 小 |

### 1-B. 世界のオブジェクト

| # | 項目 | コード上の区別 | 基準の 3D | 効き |
|---|---|---|---|---|
| B1 | 台帳の生き物 20 種 | `ecosystem.species` | ○ | － |
| B2 | 人里の脅威 7 種 | `ThreatKind` | △ 記憶クラゲと二息ガニが描かれていない（採取定義の `threat` に対応がなく読み飛ばす） | 大 |
| B3 | 脅威の傷・退き・抱えた食料・巣へ帰された | `wounded`・`retreating`・`fed`・`guided` | × | 中 |
| B4 | 洞窟・穴・遺跡・集落・施設・住まいと崩れ | `PlacePacket`・`Building`・`Dwelling` | ○ | － |
| B5 | 崩落の予兆・補強 | `omen` 0〜3・`shoredUntil` | × | 大 |
| B6 | 穴の深さ | `PlacePacket.depth` | × どの穴も同じ大きさ | 小 |
| B7 | 建築中の現場の進み | `BuildProject.materials/labor` | △ 進みが読めない | 大 |
| B8 | 食料の蓄え・落ちた荷の量 | `FoodStore.goods`・`DroppedGoods.amount` | △ 量が読めない | 中 |
| B9 | 潮珀の結節 | `shiohakuNodes`（`value`・`origin`） | × | 大 |
| B10 | 珊瑚の結節 | `reefNodes`（`size`） | × | 中 |
| B11 | 砂絵 | `sandArts`（`life`） | × | 中 |
| B12 | 刻まれた記録（紙・木札／結晶・塩像・石碑） | `infoRecords`（`kind`・`legibility`） | × | 中 |
| B13 | 道しるべ | `space.waymarks`（`wear`） | × | 中 |
| B14 | 隊商 | `caravans`（`cargo`・`attacks`） | × | 大 |
| B15 | 掲示板 | `noticeBoards` | × | 中 |
| B16 | 拠点の建築地に置かれた材 | `baseBuild.sites`（`units`） | × | 中 |
| B17 | 亡くなった人の残した物 | `estates` | × | 小 |
| B18 | 概念の実体 | `learning.instances`（`status`） | × | 中 |
| B19 | 集まり場（施設の芽） | `venues.venues`（`built`） | × | 中 |
| B20 | 市・祭り | `gatherings`（`kind`） | × | 大 |
| B21 | 依頼 | `quests`（`status`） | × | 小 |
| B22 | 領域の境・廃墟・国 | `territories`・`nations` | × | 中 |
| B23 | 街道・足の道・古道 | `roads` | △ 踏み固めの色だけ | 中 |
| B24 | 信念の特異点 | `singularities` | × | 小 |
| B25 | 置かれた物：語られる／ただの物 | `worldObjects.chronicleId` | △ 区別がない | 小 |
| B26 | 大結晶に刻まれた知識 | `greatCrystal.records` | △ 結晶だけ | 小 |
| B27 | 越境の波紋 | `ripples` | × | 中 |

### 1-C. 場の現れ

| # | 項目 | コード上の区別 | 基準の 3D | 効き |
|---|---|---|---|---|
| C1 | 霧の濃さ・溜まり | `field.mist` | ○ | － |
| C2 | 風の強さと向き（升ごと） | `field.windX/windY` | △ 窓の平均の強さだけ。向きと場所の差がない | 大 |
| C3 | 嵐 | `PLACE_PHYSICS.stormWind`・`stormC` | × | 大 |
| C4 | 気温（季節・標高・昼夜） | `temperatureAt` | × | 中 |
| C5 | 潮の満ち引き（外洋） | `terrain.seaLevel` | ○ | － |
| C6 | 潮の場所差（内海・湾の遅れと振幅） | `Terrain.seaAt`（`ratio`・`lag`） | × 一枚の海面 | 中 |
| C7 | 植生の被覆（陸） | `vegetation.cover` | ○ | － |
| C8 | 海草床の被覆 | 土壌 `kind===2` | × | 小 |
| C9 | 踏み固め | `field.trodden` | ○ | － |
| C10 | 溶岩・火口・灰 | `placeMapsOf().volcano.lava`・`soil.ash` | × | 中 |
| C11 | 昼夜・月・月齢 | `EnvClocks` | ○ | － |
| C12 | 湿り気・潮珀の量・霧水の在庫（升ごと） | `field.damp`・`field.amber`・`kirimizuPlaces` | × | 小 |
