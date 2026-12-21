# 意識直後の山の民の体力を霧・潮珀で支える経路：実装せず停止（値の決定待ち）

- 指示: 2026-12-21 Muse の指示（B-08 で止まった件へのユーザー判断。意識直後〈conscious〉の山の民の体力回復は、既存の代謝〈食べる・休む〉に組み込まず、霧・潮珀による支えとして別の回復経路を配線する）
- 基準コミット: a8e226d（origin/main を fetch して HEAD が一致することを確認。src は 48cc0d6 と同じ）
- 作業ブランチ: main（開始時のチェックアウトは claude/happy-cerf-xdu9dd＝ccf2a6c。origin/main の祖先で、未コミット変更なし。main を origin/main の a8e226d に合わせてから作業した）
- 実装コミット: なし（src は変更していない）。このコミットはレポートと、測定のみのスクリプト scripts/emergence/nascentSupportTrack.ts（新規。src を読むだけで書かない）
- 未コミット変更・競合・指示同士の矛盾: なし
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22、依存は `pnpm install --frozen-lockfile --ignore-scripts`
- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）: 失敗。出たのは既存の scripts 由来の3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件。基準でも出る）。新しいスクリプトによる指摘はなし
- ビルド（`./node_modules/.bin/vite build`）: 成功（dist/assets/index-OXNEV8BG.js 1,474.31 kB。src 不変のため基準と同じ）
- reports/latest.md は差し替えていない（実装がなく、自動生成の測定レポートを作っていないため。停止の報告 fa4cf96 の時と同じ扱い）

## 1. 停止の理由（指示の停止条件に該当）

指示の条件：「回復の量は、コードに既にある回復や場所効果の量のうち、この経路に当てはまる既存のものを使う。新しい回復量・新しい閾値・新しい定数は作らない。既存の量のどれも当てはまらず、新しい値が要る場合は、作らずに止めて報告する（値の決定はユーザーの判断）」

コードを確認した結果、**霧・潮珀から体力（energy）を書き戻す既存の量は1つもない**。霧・潮珀が身体に効く既存の量は、すべて食料値（satiety）への換算で、指示で禁じられている「食料の消費や満腹」に当たる。体力を戻す既存の量は、どれも霧・潮珀とは別の原因（故郷で休む・薬・治療・集い・宿）に付いている。また「霧・潮珀の支えがない場所」を切り分ける閾値も、この経路のために定められたものはない。どれを当てはめるかは値の決定に当たるため、推量で選ばずに止めた。

## 2. 確かめた既存の量（事実のみ。当てはまるかの判断はしない）

### 体力（energy）を戻す既存の量

| 量 | 箇所 | 付いている原因・対象 |
| --- | --- | --- |
| HOME_REST_ENERGY 0.18／Tick | src/models/AgentBehavior.ts:42・54（restOnHomeGround） | 故郷の帯（海の民 y≧0.68、山の民 y<0.28）にいる Tick に受ける「故郷で休む」回復。対象は inNativeMetabolism（登り終えた個体だけ）。指示の「休む」に当たる経路 |
| 人間の休み 0.55×energyRecovery／Tick、夜の住まいで 0.35×energyRecovery、食事で 38×… | src/models/HumanBehavior.ts:113・122・209 | 人間の休む・食べる |
| FERN_ENERGY 15（1回） | src/engine/Harvesting.ts:65・250 | 無影シダの薬（怪我の治療） |
| 35（1回） | src/engine/Medicine.ts:241 | 治療 |
| 12（1回） | src/engine/TertiaryService.ts:122 | 第三次産業のサービス |
| GATHER_REST 15（1回） | src/engine/NativeConcepts.ts:33・95 | 集いの場を目にした取り残された者が休む（概念） |

霧・潮珀の状態に結びついた体力の書き戻しは、この中にない。

### 霧・潮珀が身体に効く既存の量（すべて食料値 satiety か、体力以外）

| 量 | 箇所 | 効き先 |
| --- | --- | --- |
| MIST_NUTRITION 4（霧の濃さ1・1生活日あたり、1人1日の食料の何倍か） | src/engine/NativeMetabolism.ts:56・276 | 霧を吸う → satiety（食べる） |
| SHIOHAKU_TAKE 0.6・SHIOHAKU_NUTRITION 1.5・SHIOHAKU_REACH 0.1 | src/engine/NativeMetabolism.ts:61-63・291-297 | 潮珀の鉱脈を吸う → satiety（食べる）。node.value を減らす |
| MINERAL_NUTRITION 0.6・MINERAL_TAKE 0.06 | src/engine/NativeMetabolism.ts:58-59 | 結晶峰の鉱物 → satiety |
| AWARENESS_RATE 0.03・AWARENESS_TOUCH 0.07 | src/models/NascentBody.ts:27-28 | 人型が潮珀（結節か知覚している海の民）に触れて awareness が満ちる（体力ではない） |
| 濃霧の曝露（here>0.45 かつ y<0.5 で (here−0.45)/0.55 × 耐性） | src/engine/Exposure.ts:79-80 | 曝露（体を削る側） |

### 「支えのある場所」の切り分けに使えそうな既存の閾値・距離（この経路のための値ではない）

| 値 | 箇所 | 元の用途 |
| --- | --- | --- |
| HIGHLANDER_GENESIS_MIST 0.35 | src/engine/WorldLifecycleProcesses.ts:20・81 | 原型が湧く条件（**世界の霧律** mistLevel で判定。場所の値ではない） |
| DENSE_MIST_REACH 0.45 | src/engine/NativeMetabolism.ts:54 | 濃い霧が潮間帯の上（y<0.5）まで下りて山の民が霧を吸える条件（世界の霧律 mistLevel で判定） |
| 0.45（Exposure の濃霧） | src/engine/Exposure.ts:80 | 曝露の濃霧（足元の値 mistOf） |
| AWARENESS_TOUCH 0.07 | src/models/NascentBody.ts:28 | 潮珀に触れているとみなす距離 |
| SHIOHAKU_REACH 0.1 | src/engine/NativeMetabolism.ts:63 | 潮珀の鉱脈を吸える距離（x・y それぞれ） |

### 場所の値を読む既存の口（配線に使える事実）

- 霧：本人の足元の霧 `a.spatial.mist`（src/engine/space/SpaceSystem.ts:58-64 が毎 Tick、本人のいる升 `field.mist[cell]` か場所 `p.mist` から書く）。読み口 `mistOf(a, env)`（src/engine/space/Climate.ts:14。場がまだ進んでいなければ世界の霧律に戻る）、任意の座標は `placeClimate`（同 :23）。
- 潮珀：結節 `state.shiohakuNodes`（座標と value）。本人の目に入る結節だけを返す既存の `veinsInSight(state, a)`（src/engine/VeinSight.ts。人型の判断が使う。ただし「目に入る」は知覚の経路で、指示の「知覚の有無で回復が変わる形にはしない」と合わない可能性がある）。距離で直接見るなら NativeMetabolism.feedHighlander と同じ走査（世界の結節を本人の座標から SHIOHAKU_REACH で切る）。
- 場の潮珀 `field.amber`（src/models/SpaceTypes.ts:53-54）は「升にある潮珀の量（掘れば減り、持ち帰れば増える。まだ何にも効かない）」とあり、書き手は src に見つからない（全升 0 のまま）。

### 対象範囲（現行の切り分け）

- 対象外＝`!inNativeMetabolism(a)` のうち海・山の民（src/engine/NativeMetabolism.ts:162）。genesis が prototype・humanoid・conscious になるのは山の民だけ（WorldLifecycleProcesses.ts:87、NascentBody.ts）。配線を入れる場合の対象は「species==='highlander' && genesis!=='climbed'」と同じになる（事実のみ）。

## 3. 決めてほしい値（質問）

配線の形（本人のいる場所の値だけで、知覚を通さず、代謝の対象外の範囲に限り、食べる・休むに組み込まない）は実装できる状態にあることを確かめた。止まっているのは値だけ：

1. **1 Tick あたりの回復の量**：既存の体力回復の量のどれを使うか（例えば HOME_REST_ENERGY 0.18 は「故郷で休む」の量で、指示の「休む」に当たる経路の値）。あるいは新しい値か。
2. **霧の量・状態への応じ方**：量を足元の霧の濃さに比例させるか（その場合の係数）、ある濃さ以上で一定にするか。その濃さの閾値（既存の 0.35・0.45 のどちらか、または新しい値。既存の 0.35・0.45 はどちらも元は世界の霧律での判定）。
3. **潮珀の応じ方**：結節からの距離（0.07・0.1 のどちらか、または新しい値）、結節の value に比例させるか、回復で value を減らすか（減らせば消費になる）。
4. 霧と潮珀の両方がある場所で足し合わせるか、どちらか一方か。

## 4. 生の数字（測定のみ。src 不変＝基準 a8e226d と同じ）

`npx tsx scripts/emergence/nascentSupportTrack.ts 1000 3000`。各 Tick の engine.step() の後に外から数えた。場所の霧は本人の足元の `a.spatial.mist`、潮珀は本人の座標から value>0 の結節までの最短距離（測定の都合で世界の結節を外から走査）。霧の区切り 0.35・0.45、距離の区切り 0.07・0.1 は既存の値を写しただけ。

### 個体数（異なる個体）

| genesis | 数 |
| --- | --- |
| prototype（原型） | 207 |
| humanoid（人型） | 207 |
| conscious（意識直後） | 207 |
| うち 3,000 Tick 時点で登り終えて生存 | 29 |
| 3,000 Tick 時点でまだ conscious | 4 |
| 原型・人型・意識直後のまま消えた（死） | 0 |
| 伴侶ありの conscious | 0（延べ 0 Tick） |

### 延べ Tick（genesis × 本人の場所の霧・潮珀の状態）

| 場所 | prototype | humanoid | conscious |
| --- | --- | --- | --- |
| 場所未知覚（生まれた Tick） | 207 | 0 | 0 |
| 霧≧0.45・結節≦0.07 | 3,274 | 2,382 | 234 |
| 霧≧0.45・結節≦0.1 | 670 | 158 | 0 |
| 霧≧0.45・結節なし | 191 | 38 | 12 |
| 0.35≦霧<0.45・結節≦0.07 | 550 | 554 | 215 |
| 0.35≦霧<0.45・結節≦0.1 | 45 | 27 | 0 |
| 0.35≦霧<0.45・結節なし | 17 | 2 | 0 |
| 霧<0.35・結節≦0.07 | 1,110 | 3,999 | 15,405 |
| 霧<0.35・結節≦0.1 | 125 | 254 | 678 |
| 霧<0.35・結節なし | 21 | 91 | 1,339 |

### 回復が起きた件数と量

| | 全場所 |
| --- | --- |
| 体力が前 Tick より上がった Tick（原型・人型・意識直後） | 0 |
| その量 | 0 |

（回復の書き手が現状ないことの確認。B-08 の報告 6章と同じ事実）

### 体力の分布（延べ Tick、20刻み）

| genesis | 0-20 | 20-40 | 40-60 | 60-80 | 80-100 |
| --- | --- | --- | --- | --- | --- |
| prototype | 0 | 0 | 0 | 1,601 | 4,609 |
| humanoid | 0 | 64 | 200 | 3,129 | 4,112 |
| conscious | 14 | 124 | 615 | 11,585 | 5,545 |

### 拠点・伴侶（B-08 の報告の数と並べる）

| 欄 | B-08 報告（48cc0d6） | 今回（a8e226d、src 同じ） |
| --- | --- | --- |
| 伴侶あり conscious の山の民（異なる個体／延べTick） | 0／0 | 0／0 |
| 伴侶の組が成立した（partnerId が null→値へ変わった個体の延べ） | 欄なし（伴侶成立 0） | 0 |
| 拠点づくりを決めた／往復を始めた／採取の試み・採れた／完成 | 0／0／0・0／0 | 0／0／0・0／0 |
| 人間／山の民／海の民（3,000 Tick 時点） | 0／33／73 | 0／33／73 |

- 申し出の数は今回のスクリプトでは数えていない（src 不変のため、B-08 の自動生成レポート reports/2026-12-21-48cc0d6-stage1-base-entry-self-main-base.md の値がそのまま当てはまる）。
- このシード・Tick 数では伴侶の組が成立していないため、値が決まって配線しても、拠点往復の入口への影響はこの条件の実走では現れない見込み（事実のみ。B-08 と同じ）。

## 5. 未接続・失敗

- 霧・潮珀の支えによる体力回復の経路：未実装（3章の値の決定待ち）。
- 型チェックは既存の3件で失敗（基準でも出る）。
- 指示の構造確認（支えがない場所では回復しない・本人のいる場所の状態だけで決まる・対象外の個体の回復経路が変わらない）は、実装がないため未実施。
- 場の潮珀 field.amber は書き手がなく常に 0（「まだ何にも効かない」とコメントにある）。潮珀の「量」を場所の値として読むなら、結節（shiohakuNodes の value）が現にある唯一の場所の値。
