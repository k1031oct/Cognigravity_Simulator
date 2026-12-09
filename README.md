# CogniGravity Simulator（二元坩堝・プロシージャル歴史生成シミュレーター）

「4つの普遍的公理」と認知重力ベクトル $W = (w_1, w_2, w_3, w_4)$ によって駆動される自律生態系・プロシージャル歴史＆長編年代記生成シミュレーター、およびインタラクティブ世界観ロアWikiの統合開発リポジトリです。

---

## 1. 主要ドキュメント

開発・設計にあたっては以下の3文書を常に参照してください。

- [DATA_FLOW.md](file:///c:/Engineering/Cognigravity_Simulator/DATA_FLOW.md) — **Source of Truth**: MVVM + Repository アーキテクチャ、状態モデル、1Tickデータフロー、全6フェーズ分岐仕様
- [DEVELOPMENT_PLAN.md](file:///c:/Engineering/Cognigravity_Simulator/DEVELOPMENT_PLAN.md) — 開発計画、ファイル分割規約、課題トラッカー（ISSUE-01〜10）
- [README_HANDOFF.md](file:///c:/Engineering/Cognigravity_Simulator/README_HANDOFF.md) — Muse / 単体シミュレーター v3.4 からの引き継ぎ仕様原本

---

## 2. ディレクトリ構成

| パス | 説明 |
| :--- | :--- |
| `src/` | TypeScript ソースコード一式（責務分割・MVVM + Repository） |
| └─ `src/models/` | ドメインモデル（`WorldState`, `WorldAgent`, `EcosystemGrid`, 種族別行動, 相互作用） |
| └─ `src/data/` | 定数・生態系11種＆18職業・4抗争＆10共同体・全6フェーズ（15分岐）・ロアWikiデータ |
| └─ `src/repositories/` | Repository層（`WorldConfigRepository`, `SimulationHistoryRepository`, `LoreArticleRepository`） |
| └─ `src/engine/` | 状態駆動フェーズゲート、産業サプライチェーン、食料収容力、抗争・共同体、名もなき旅人、世界プロセス群 |
| └─ `src/state/` | 不変UI状態モデル（`SimulatorUiState`, `ChronicleUiState`, `LoreWikiUiState`） |
| └─ `src/viewmodels/` | ViewModel層（`SimulatorViewModel`, `ChronicleViewModel`, `LoreWikiViewModel`） |
| └─ `src/views/` | View層（Canvas 2Dレンダラー・DOMバインディング・モーダル・Wikiビューア） |
| └─ `src/utils/` | シード付きPRNG（`SeededRandom`）および数理ユーティリティ |
| `electron/` | Windows デスクトップアプリ（Electron Main / Preload） |
| `scripts/` | ヘッドレス総合検証スイート（シード再現・8シード60文明紀耐久・炉心溶解・ロアリンク検査） |
| `01_simulator/` | 引き継ぎ原本：`cognigravity_simulator_v3_4.html`（リファレンス保存用） |
| `02_lore/` | 引き継ぎ原本：`lore_wiki.html`（リファレンス保存用） |

---

## 3. セットアップ・起動コマンド

```powershell
# 依存パッケージのインストール
pnpm install

# デスクトップアプリとして開発起動（Viteビルド + Electron起動）
pnpm run electron:start

# Windows用スタンドアロン .exe（GUI版 + 12,000Tick（世界ループ3周）高速デバッグ版）のビルド（release/ 配下に出力）
pnpm run dist:win

# 描画なしヘッドレスで 12,000 Tick（1,000ゲーム日。2026-12-09 の再設計後は周回数はシードしだい）一括実行し CSV/ にCSV＋全推移デバッグログを出力（約1〜2秒）
pnpm run debug:sim
# （SeedやTick数を指定する場合: pnpm run debug:sim -- --seed=9378 --ticks=12000）

# ブラウザ開発サーバーの起動（Web版確認用）
pnpm run dev

# ヘッドレス・シミュレーション総合検証（シード再現・バイオリズム・全分岐・ロア検査）
pnpm run verify:sim
```

---

## 4. 主な機能（v3.6 TypeScript Desktop Edition）

1. **状態駆動の完全創発エンジン（v3.6）**: 固定解錠タイマーや固定確率を廃し、時代の張力（`eraTension`）・好奇心衝動・距離と体力・火種蓄積・曝露風化・世代交代と引き潮によって全ての出来事が状態から自律創発。
2. **3領域生態系・18職業・食料収容力（`R_food`）**: 海・山・汽水×4パッチ（主要11種）のロジスティック生態系と一次〜三次産業（18職業）のサプライチェーンが稼働し、固定人口上限なしで人口が自然収束。
3. **人間間4大抗争・10共同体・名もなき旅人の遺物継承**: 採掘権争い・二派内紛・塩一揆・潮だまりの決闘と10種の共同体が創発し、終焉時に残った『名もなき旅人』の執着遺物が次の文明紀の思考磁場へ引き継がれる。
4. **連続バイオリズム循環と32列CSVエクスポート**: リセットなしで何文明紀も続く通史年代記を編纂し、生態系・産業・抗争・共同体を含む32列の時系列CSVを出力可能。
5. **統合ロアWikiビューア（全7カテゴリ・33記事）**: 根源公理・状態駆動CogniGravity・全15分岐年代記・3領域生態系・18職業サプライチェーン・食料4局面・4抗争10共同体・偉人遺物伝承をアプリ内タブで閲覧・検索・双方向リンク遷移可能。
