# B-08：異種の拠点づくりの往復に入る入口を本人の側だけで — 実装と生の測定

- 指示: 2026-12-21 の Muse 判断（監査 reports/2026-12-21-a15a2af-behavior-criteria-audit.md の B-08。ユーザーから判断を委任済み）
- 基準コミット: 81aa086b23a67f4cddab80b9d7fd9461ec66d364（B-04 の報告。src は 037460e と同じ）。作業開始時のチェックアウトは claude/happy-cerf-t3v7fa（ccf2a6c。origin/main の祖先）で未コミット変更なし。origin/main を fetch して HEAD が 81aa086 と一致することを確かめ、main を origin/main に合わせてから作業した
- 実装コミット: 48cc0d6cc6d6ec59f62edc1b9ab63f409ef769ff（main）
- 未コミット変更・競合・指示同士の矛盾: なし
- 自動生成の測定レポート: reports/2026-12-21-48cc0d6-stage1-base-entry-self-main-base.md（reports/latest.md も同じ内容に差し替え）
- 測定コマンド:
  - `node scripts/emergence/emergenceReport.mjs main base --ticks-main 3000 --seeds 1000 --base 81aa086b23a67f4cddab80b9d7fd9461ec66d364 --tag stage1-base-entry-self`（基準は git worktree に出して同じ環境で測った。測定後に worktree は削除）
  - `npx tsx scripts/emergence/baseEntryTrack.ts 1000 3000`（今回と、基準 81aa086 の worktree に同じファイルを置いて実行）
  - `npx tsx scripts/emergence/baseEntryStructureCheck.ts`（今回と基準で実行）
- 実行条件: シード1000 × 3,000 Tick、三機構すべて有効（全機能ON）。Node v22.23.5、CPU 4、並列度 2。依存は `pnpm install --frozen-lockfile --ignore-scripts`（lockfile どおり）
- 型チェック（`./node_modules/.bin/tsc --noEmit -p .`）: 失敗。出たのは既存の scripts 由来の3件だけ（scripts/emergence/socialRemainderStructureCheck.ts の node:fs と暗黙の any 2件）。今回の変更による指摘はなし
- ビルド（`./node_modules/.bin/vite build`）: 成功（dist/assets/index-OXNEV8BG.js 1,474.31 kB）
- 監査レポート・既存レポート・docs/ は書き換えていない

## 0. 実施した範囲・実施しなかった範囲

| 項目 | 状態 |
| --- | --- |
| B-08 の入口：相方を世界の一覧から引いて存在・死を確かめる読みをやめる | 実施 |
| B-08 の入口：建築地の台帳（site.endTick）を入口で読むのをやめる | 実施（建築地を知覚・記憶する既存の経路がないため「使わない形」） |
| 伴侶のできた conscious の山の民の代謝・回復の配線 | **未実施**（止まる条件に当たる。6章） |

## 1. 実装の形（src/engine/BaseBuilding.ts のみ）

| 項目 | 基準（81aa086） | 今回（48cc0d6） |
| --- | --- | --- |
| 計画の有無 | 本人の basePlan（本人の記憶） | 同じ |
| 建築地 | `siteOf(state, plan.siteId)`（台帳）が無い、または `site.endTick >= 0` なら入らない | 入口では台帳を読まない。入口を通った後に、範囲外の後段（B-09〜B-13：材の量 site.units・座標・置く・建てる）のために従来どおり siteOf で記録を引く。`!site` の null 守りは後段の型の守りとして残した（建築地の記録は beginCrossBase が作るだけで、削除の経路は src にない） |
| 相方 | `partnerOf`＝`state.agents.find(a.partnerId)`（世界から引く）が無ければ入らない。`plan.partnerId !== partner.id` なら入らない | 本人の記録どうしの突き合わせ `a.partnerId !== plan.partnerId` なら入らない。世界から相方を引いて存在・死・状態を確かめない |
| 本人の体 | ableToHaul（energy≧AWAY_MIN_ENERGY 40、satiety≧HUNGRY_NATIVE 30、!headingToRest、!forage、!homeward、!trapped） | 同じ（値・条件は変えていない） |
| 入口の後の相方その人 | 入口で引いた partner を isCarrierNow・build へ渡す | `partnerBodyOf(state, plan.partnerId)` で引き、InterpreterSense.personFix の o と同じ扱いで、知覚の判定（isCarrierNow の perceivesPerson）と、範囲外の既存の後段（build の moveIn）にだけ渡す |
| 相方が世界にいない時の担い手（B-09） | 入口で null（届かない） | `!!partner && perceivesPerson(...)` が偽＝知覚できない時と同じ枝（「自分の計画と体で担う」。2026-12-19 決定A） |
| 相方が世界にいない時の建築（B-13） | 入口で null（届かない） | 本人だけが moveIn。相方の moveIn・basePlan の書き込みはしない（相方がいないので落ちないための null の扱い） |

- 測定のみの欄（state.baseBuild.counts。判断へ戻さない）：
  - `entry:本人の伴侶の記録が計画の相方と違う（入らない）`
  - `entry:本人の体が動けない（ableToHaul 偽）:<genesis>`
  - `entry:入った:<genesis>`
  - `entry:測定のみ:建築地の記録は終わっていたが、本人は知らずに入った`（入口が台帳を読んでいれば入らなかった Tick）
  - `entry:測定のみ:相方は世界にいなかったが、本人は知らずに入った`（入口が世界から相方を引いていれば入らなかった Tick）
  - `建築:相方が世界にいず、本人だけが移り住んだ`
- 変更ファイル: src/engine/BaseBuilding.ts、scripts/emergence/baseEntryStructureCheck.ts（新規）、scripts/emergence/baseEntryTrack.ts（新規・測定のみ）
- 事実として生じる違い（評価はしない）：
  - 基準で入口が null を返していた2つの場合に、今回は入口を通る：(a) 建築地の記録が終わっている（site.endTick≧0）のに本人の計画が残っている時、(b) 相方が世界にいない（死んで一覧から除かれた）のに本人の計画が残っている時。
  - (b) は、死の処理（processLifeCycleAndFates）が processFamilies の maintainBasePlans より後に走るため、次の Tick の本人の行動（agent.step）で起こりうる（maintainBasePlans が同じ Tick の後で「死（伴侶が亡くなった）」として計画を終える）。
  - (a) は、相方の側だけが maintainBasePlans で計画を終えた時（例：相方だけが「既存の拠点を共有」を知覚した）に起こりうる。今回の形では、本人は知らないまま往復・置く・建てるを続けうる。終わった建築地に材が置かれる・建つ経路は B-11・B-13 の側（範囲外）で、触っていない。
  - 実走では (a)(b) とも 0 件（下の 3章。入口に届いた回数が 0）。

## 2. 監査：B-08 の入口（advanceBasePlan の入口と ableToHaul）の読み取り箇所

入口＝`advanceBasePlan` の先頭から、ableToHaul を通って `plan.advanced = state.tick` を書くまでの判断（src/engine/BaseBuilding.ts:186-211）。

### 本人の計画（記憶）

| 読み取り | 用途 |
| --- | --- |
| a.basePlan（有無） | 計画がなければ入らない |
| plan.partnerId | 本人の伴侶の記録との突き合わせ |
| 計 2 |  |

### 本人の記録・身体

| 読み取り | 用途 |
| --- | --- |
| a.partnerId（本人の伴侶の記録） | plan.partnerId との突き合わせ |
| a.energy | ableToHaul（≧40） |
| a.satiety | ableToHaul（≧30） |
| headingToRest(a)（a.age・a.maxAge・a.noise・a.etherealness。AgeRest） | ableToHaul・noteLeak（測定） |
| a.forage | ableToHaul |
| a.homeward | ableToHaul |
| a.spatial.trapped | ableToHaul |
| 計 7 |  |

### 知覚・記憶を経由する相方の読み

| 読み取り | 件数 |
| --- | --- |
| 入口の判断の中 | 0（入口は相方について本人の記録 a.partnerId・plan.partnerId だけを読む） |

### 世界側の記録の直接の読み（入口の判断の中）

| 読み取り | 件数 |
| --- | --- |
| 建築地の台帳 state.baseBuild.sites（site の有無・site.endTick） | 0 |
| 世界の一覧から相方を引く state.agents.find（存在・死） | 0 |
| 相方の状態（energy・basePlan 等） | 0 |

### 入口の後（範囲外の既存の後段）に残る読み（今回は数えるだけ・触っていない）

| 読み取り | 箇所・用途 |
| --- | --- |
| siteOf(state, plan.siteId)（台帳） | 後段の材の量 site.units（B-11・B-13 の need）、座標 site.x/y（isAt・aimAt）、置く・建てる、site.trips 等の記録。`!site` の null 守り |
| partnerBodyOf(state, plan.partnerId)（state.agents.find） | isCarrierNow の perceivesPerson の判定（知覚の判定にだけ使う。InterpreterSense.personFix の o と同じ形）。知覚している時だけ相方の basePlan・ableToHaul・energy を読む既存の B-09。build の moveIn(partner)・partner.basePlan=null（B-13。知覚を通らない既存の書き込み） |
| 測定のみ（判断へ戻さない） | site.endTick・partner の有無を entry:測定のみ:* の欄に数える |

## 3. 生の数字（シード1000 × 3,000 Tick、三機構すべて有効）

| 欄 | a15a2af 報告（監査に引かれた既存レポートの数。判断24より前の src） | 直近の同条件報告（037460e：81aa086） | 基準 81aa086（今回同じ環境） | 今回 48cc0d6 |
| --- | --- | --- | --- | --- |
| 伴侶あり conscious の山の民（異なる個体／延べTick） | 欄なし（伴侶成立3組） | 欄なし（伴侶の組 延べTick 0） | 0／0 | 0／0 |
| その体力が前 Tick より上がった回数（回復の書き手が動いた回数として数えた） | 欄なし | 欄なし | 0 | 0 |
| その体力の最低／最後 | 欄なし | 欄なし | なし（該当個体0） | なし（該当個体0） |
| ableToHaul と同じ条件を満たした延べTick（伴侶あり conscious の山の民） | 欄なし | 欄なし | 0 | 0 |
| うち拠点づくりの記憶を持っていた延べTick | 欄なし | 欄なし | 0 | 0 |
| 入口に届いた・入った（entry:* の欄） | 欄なし | 欄なし | 欄なし（基準の src にない） | 0（鍵が作られなかった） |
| 拠点づくりを決めた組 | 1 | 0 | 0 | 0 |
| 往復を始めた（trip:始めた） | 0 | 0 | 0 | 0 |
| 採取の試み／採れた件数 | 0／0 | 0／0 | 0／0 | 0／0 |
| 完成した拠点 | 0 | 0 | 0 | 0 |
| 拠点不足で懐胎が延びた（conceptionDeferred） | 53 | 0 | 0 | 0 |

- 「伴侶あり conscious の山の民」「体力」「ableToHaul と同じ条件」は scripts/emergence/baseEntryTrack.ts が各 Tick の engine.step() の後に外から数えた（species='highlander'・genesis='conscious'・partnerId≠null。ableToHaul と同じ式を同じ既存の定数で外から評価）。体力が上がった回数は「前 Tick の終わりより今 Tick の終わりの体力が大きい」回数で、書き手ごとには分けていない。
- このシード・Tick 数では伴侶の組が成立していない（直近の報告と同じ。意識直後の伴侶成立 0、結ばれた組 0）。**B-08 の入口の新しい形は実走0件で、構造確認（4章）でだけ確かめた**。新しい測定欄も実走では1度も数えられていない。

### 世界の集計（合否にしない。生の数）

| 出所 | 人間 | 山の民 | 海の民 | 混血出生 | 人間同士の出生 | 施設 | 住まい | 概念 試み/命名 | 裁き |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 基準 81aa086 | 0 | 33 | 73 | 0 | 0 | 23 | 0 | 394/2 | 7 |
| 今回 48cc0d6 | 0 | 33 | 73 | 0 | 0 | 23 | 0 | 394/2 | 7 |

## 4. 構造確認（強制状態。実走の事例ではない）

`npx tsx scripts/emergence/baseEntryStructureCheck.ts`。シード1000 の Tick5 の山の民1人（genesis を conscious に強制）・海の民1人を借り、二人だけの世界で beginCrossBase の後に advanceBasePlan を直接呼ぶ。本人＝山の民（建築地のそば）、相方＝海の民（遠く・見えない、または 0.0005 の距離で見える）。

| 確認 | 今回 48cc0d6 | 基準 81aa086（同じファイルを置いて実行） |
| --- | --- | --- |
| E1 建築地の台帳の終わり（endTick）を変えても入口の結果が同じ | 成立（-1／終わった値とも往路を始めた。測定キー +1） | 【不成立】（終わった値で null） |
| E2 相方を世界の一覧から除いても、相方が世界にいて見えない時と同じ | 成立（どちらも往路を始めた。測定キー +1） | 【不成立】（除いた時 null） |
| E3 本人の伴侶の記録が計画の相方と違う・伴侶の記録なし → 入らない | 成立 | 【不成立】と出たが、行き先は今回と同じ null。不成立は測定キー（基準の src にない）の増分 0 による |
| E4 本人の体力 39.9 で入らない、40 で入る | 成立 | 成立 |
| E5 材の揃った建築地で、相方が世界にいない時の建築：本人だけ移り住む・例外なし／相方が世界にいる時は二人とも同じ住まい | 成立（完成 +1） | 【不成立】（入口で null のため完成 +0。相方がいる時は二人とも同じ住まい） |
| E6 相方の本物の体力 41／100 を変えても、見えない時の本人の結果が同じ | 成立（見える時は 100 で本人が担わない：既存の B-09 の担い手の判定） | 成立 |
| 【不成立】の数 | 0 | 4 |

### 既存の構造確認（基準 81aa086 と今回で実行。fixture は書き換えていない）

| 構造確認 | 基準の【不成立】 | 今回の【不成立】 |
| --- | --- | --- |
| familyBirthStructureCheck | 0 | 0 |
| baseBuildStructureCheck | 0 | 0 |
| mateConsentStructureCheck | 0 | 0 |
| birthFoodStructureCheck | 0 | 0 |
| familyReturnStructureCheck | 0 | 0 |
| wGuessForceStructureCheck | 0 | 0 |
| copresenceStructureCheck | 0 | 0 |
| attentionStructureCheck | 0 | 0 |
| individualStructureCheck | 1（P12） | 1（P12） |
| nearPerceivedStructureCheck | 0 | 0 |
| baseDecideSelfStructureCheck | 0 | 0 |

## 5. 未接続・失敗

- 型チェックは既存の3件で失敗（基準でも出る。今回の変更とは無関係）。
- B-08 の入口の新しい形は、このシード×3,000 Tick では伴侶の組が0のため実走0件（未検証）。構造確認でだけ確かめた。
- 建築地を本人が知覚・記憶する既存の経路はない（Sight.refreshScene の見る対象は施設・場所・住まいで、BaseSite は入っていない）。そのため入口では台帳を「使わない形」にした。入口の後（B-09〜B-13）は台帳を従来どおり読む（範囲外）。
- 入口を通った後の相方その人の引き方（state.agents.find）は、知覚の判定（B-09）と建てる時の移り住み（B-13）のために残っている（範囲外）。
- 終わった建築地（相方の側だけ計画を終えた時）へ本人が往復・置く・建てるを続けうる。その時の B-11・B-13 の扱いは範囲外で触っていない（1章）。
- 伴侶のできた conscious の山の民の代謝・回復の配線は未実施（6章）。

## 6. 止まった部分：conscious の山の民の代謝・回復の配線

指示の止まる条件「conscious の山の民に別の生理が意図されている根拠がコードや docs にある場合は、代謝の配線は実装せず、その根拠を報告して止まる」に当たると読んだ。以下はコード・docs で確かめた事実だけ。

### 別の生理を示す記述（コード）

| 箇所 | 記述 |
| --- | --- |
| src/engine/NativeMetabolism.ts:321（processNativeMetabolism、`if (!inNativeMetabolism(a)) continue;` の直前のコメント） | 「霧の中で形を成している途中の原型は、まだ食べない（潮珀と霧そのものに支えられている）」。このコメントは 1b0160c（2026-12-10、食性の導入）で `if (a.genesis !== 'climbed') continue;` に付けて入り、climbed でない個体（原型・人型・意識直後＝conscious）すべてを代謝から外す条件に付いている |
| src/engine/NativeMetabolism.ts:161-164（inNativeMetabolism） | 「既存の身体の代謝（processNativeMetabolism）の対象か：海・山の民のうち、山を登り終えた個体（原型・人型・意識直後は対象外）」（4fe1d09、2026-12-14） |
| src/models/AgentBehavior.ts:44-48（restOnHomeGround、故郷での体力回復 +0.18） | 「対象は既存の身体の代謝の対象（NativeMetabolism.inNativeMetabolism：海・山の民のうち山を登り終えた個体。原型・人型・意識直後は対象外）」 |
| src/models/BodyTerms.ts:17 と :97-101（bodyTermsOf） | 「身体が形を成し終えているか（genesis === 'climbed'。霧と潮珀から生まれる身体だけが原型・人型・意識直後を通る）」。climbed でなければ formed: false |
| src/models/SpeciesSociety.ts:22（isSocialBeing） | 社会の担い手は人間か genesis==='climbed' の海・山の民（DATA_FLOW.md 38行にも同じ記述） |

### docs で確かめた範囲

- docs/ に conscious・意識直後の生理（食べる・休む）を定める記述は見つからなかった（`grep "意識直後|'conscious'|意識を得た|原型|genesis" docs/` で該当なし）。
- DATA_FLOW.md 29行：「霧（≥0.35）と潮間帯の海の民の潮珀から原型が生まれ（genesis: prototype → humanoid → conscious → climbed）、潮珀に触れて意識を得て、70tick 海の民のそばに佇んでから山を登る。登る前に海の民と結ばれた子が混血（人間）になる」。生理（食べる・休む）の記述はない。
- DATA_FLOW.md 43行・NativeMetabolism.ts 冒頭が正本として挙げる docs/food-ecology-spec-2026-12-10.md は、リポジトリの docs/ にない。

### 確かめた事実（判断はしない）

- 「潮珀と霧そのものに支えられている」に当たる、climbed でない個体の体力・食料値を書き戻す経路は src に見つからなかった（NascentBody.ts に energy・satiety の書き込みはない）。conscious の個体の体力は AgentBehavior の毎Tick −0.10 などで下がり、上げる書き手は確認した範囲にない（監査 a15a2af の §0.4・B-08 の注と同じ）。
- 記述が「原型」と書く箇所（NativeMetabolism.ts:321）と、「原型・人型・意識直後」と書く箇所（NativeMetabolism.ts:162、AgentBehavior.ts:47、BodyTerms.ts:17）がある。conscious を対象外とする条件そのもの（genesis!=='climbed'）は導入時から変わっていない。
- 上の記述を「別の生理の意図」と読むか「配線の欠け」と読むかは Muse の判断に残す。配線を入れる場合の触る箇所は inNativeMetabolism（NativeMetabolism.ts:162）1か所で、そこを読む箇所は processNativeMetabolism（NativeMetabolism.ts:322）、restOnHomeGround（AgentBehavior.ts:51）、AgentBehavior の測定2か所（:34・:69）、AgentInteraction.ts:63（wApproachHeldBy の「生理の線以下」：W の引力による接近を抑える理由。伴侶ありの個体は同じ関数の先の行で「伴侶あり」として返るため、伴侶ありの個体には届かない）の5か所（事実のみ）。
