# DEVELOPMENT_PLAN.md — CogniGravity Simulator 開発計画書

## 1. プロジェクト目的と開発体制

単体HTMLプロトタイプ（`cognigravity_simulator_v3_4.html` および `lore_wiki.html`）で確立された「二元坩堝と認知重力（CogniGravity）」の自律歴史生成シミュレーションおよび世界観ロアアーカイブを、保守性・拡張性・再現性の高い **TypeScript モジュラーアーキテクチャ（MVVM + Repository）** へ移行し、継続的な機能開発・検証基盤を構築する。

### 役割分担（Project Constitution 準拠）

| アクター | 役割 | 担当領域 |
| :--- | :--- | :--- |
| **User** | Tech Lead / Reviewer | 仕様・世界観の最終決定、`DATA_FLOW.md` の承認、未決バランス方針の決定、最終マージ判断 |
| **Antigravity** | Executor / Architect | `DATA_FLOW.md` の設計・同期、MVVM + Repository 分割実装、シード再現PRNG整備、型検査・ビルド・ヘッドレス検証、ロア整合性監査 |

---

## 2. 技術スタック・設計規約

| **項目** | **採用方針** |
| :--- | :--- |
| **ビルド・実行環境** | Vite + TypeScript（`strict: true`）＋ Electron / electron-builder（Windows `.exe` スタンドアロン出力） |
| **アーキテクチャ** | MVVM (`*ViewModel` / `*UiState` / `*View`) + `*Repository` パターン |
| **ファイル分割基準** | 機能・責務ごとに単一ファイルへ分割（**1ファイル約300行以内**を目安） |
| **乱数・再現性** | `SeededRandom`（Mulberry32）を導入し、`World_Seed` 指定による同一歴史の完全再現を保証 |
| **原本保全** | `01_simulator/`, `02_lore/`, `README_HANDOFF.md` はリファレンス原本として変更せず保持 |

---

## 3. マイルストーンとフェーズ計画

| フェーズ | タスク内容 | 状態 |
| :--- | :--- | :--- |
| **Milestone 1: 基盤ドキュメント策定** | 引き継ぎパッケージ精査と設計基準の確立 | 完了 |
| └─ `DATA_FLOW.md` 策定 | MVVM + Repository データフロー・ドメインモデル・6フェーズ分岐定義の明文化 | 完了 |
| └─ `DEVELOPMENT_PLAN.md` / `README.md` 策定 | 開発ロードマップ・環境構築手順・未決事項トラッカーの整備 | 完了 |
| **Milestone 2: TypeScript モジュール分割移植 (v3.4準拠)** | 単体HTML 2本（計4,062行）のモジュラーTypeScript化 | 完了 |
| └─ ドメインモデル＆シード乱数層 (`src/utils/`, `src/models/`) | `SeededRandom`、エージェント属性・種族別行動・CogniGravity相互作用の分離実装 | 完了 |
| └─ データ＆リポジトリ層 (`src/data/`, `src/repositories/`) | フェーズ定義（15分岐）、履歴管理＆23列CSV出力、ロアWiki全29記事＆エイリアス解決 | 完了 |
| └─ エンジン＆ViewModel層 (`src/engine/`, `src/state/`, `src/viewmodels/`) | 1Tick進行エンジン、`SimulatorViewModel`, `ChronicleViewModel`, `LoreWikiViewModel` 実装 | 完了 |
| └─ View＆統合シェル層 (`index.html`, `src/views/`) | シミュレーター画面（シード指定UI追加）＋ロアWiki画面のタブ統合・ビルド＆ヘッドレス検証 | 完了 |
| **Milestone 3: ロア整合性監査と次期仕様決定** | `lore_wiki` 全29記事とシミュレーター実装の突き合わせ・課題整理 | 監査完了・判断待ち |
| └─ ロア整合性レポート作成 | 8偉人・遺物・量産品・文化・法・生態系ロジックの実装対応表と乖離箇所の洗い出し | 完了 |
| └─ 未決事項・潜在課題の方針協議 | 下記「未決事項トラッカー」の各項目について Tech Lead 判断を仰ぎ次期バージョン（v3.5〜）へ反映 | 予定 |

---

## 4. 未決事項・検討課題トラッカー（Tech Lead 判断待ち）

実装時は現行 `v3.4` の確定仕様を維持しつつ、以下の項目を次期調整候補として管理する。

| ID | 対象領域 | 現状の挙動・課題 | 選択肢 / 備考 |
| :--- | :--- | :--- | :--- |
| **ISSUE-01** | 第V期（Phase III）の分岐偏り | ガレン（`immortal_swordsman`: `w1 >= 0.25 \|\| highlander`）の条件が広く、リュシア（`silent_saint`）や錬金術師が発火しにくい | **v3.4.2 で解決**：条件を満たす分岐から重み付きシード乱数抽選で選ぶ方式に変更（Tech Lead 決定）。8シード実測：ガレン38% / リュシア20% / 錬金術師42% |
| **ISSUE-02** | 第VII期（Phase V）の分岐偏り | 殻の民（`shell_people`: `heritage >= 0 \|\| w3 >= 0`）が優先評価され、海寄り人間が常時存在するため風の民になりにくい | **v3.4.2 で解決**：ISSUE-01 と同じ重み付き抽選で解消。8シード実測：殻の民52% / 風の民48% |
| **ISSUE-03** | 人間ピーク人口の創発性 | 人間繁殖上限を `150` に分離済みだが、自然ピークが上限付近に張り付くか自律収束するかの長期検証 | 資源在庫（`foodStock`, `kirimizuStock`）や空間密度との連動強化を検討 |
| **ISSUE-04** | ガレン（`core_melt`）の種族束縛 | `immortal_swordsman` に `canonSpecies: 'highlander'` が未設定だった場合、人間が昇格した際の炉心潜行挙動の保証 | **解決**（Tech Lead 決定 2026-12-06）：人間のガレンも認める。種族束縛はしない。`verify:sim` で人間を強制昇格させ、全検証シードで炉心溶解まで到達することを確認（`scripts/legendFateVerification.ts`） |
| **ISSUE-05** | 第VIII期「最後の観測者」の名称とロアWiki赤リンク | ロアWiki「8人の偉人」の8人目『名もなき旅人』の束縛有無、およびロア本文中の未作成記事への `[[...]]` リンク解決 | エイリアス辞書による既存記事への誘導、または新規サブ記事の追加可否を検討 |
| **ISSUE-06** | 時代進行のデッドロック（**v3.4.1 で修正済み**） | 20シード調査で5シードが途中停止：①第V期ゲート（人間8人以上）待ちの戦乱で人間が1〜3人に固定、②第VI期衰退で人間が絶滅し第VII期の候補が消滅、③第VIII期で元人間・不死個体が全滅し候補が消滅 | ①前線疲弊による一時停戦（8人未満で停止・24人で再燃）、②衰退期は人間1〜4人で解錠Tickを待たず判定、③海・山の民も最後の観測者になれる救済条件。`verify:sim` に8シード×20,000Tickの停止検出と分岐発火率集計を追加 |
| **ISSUE-07** | 第VI期（Phase IV）の分岐偏り（v3.4.2 実測） | 重み付き抽選後も `bloodline_tyrant` 89% / `utopia_architect` 11%。理想郷の条件（`w4 <= 0.1` または `w3 >= 0.2`）を満たす人間が少ないため | **仕様として確定**（Tech Lead 決定 2026-12-06）：理想郷ルートはレアケースとして意図された挙動。`weight` 補正は行わない |
