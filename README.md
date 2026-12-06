# CogniGravity Simulator（二元坩堝・プロシージャル歴史生成シミュレーター）

「4つの普遍的公理」と認知重力ベクトル $W = (w_1, w_2, w_3, w_4)$ によって駆動される自律生態系・プロシージャル歴史＆長編年代記生成シミュレーター、およびインタラクティブ世界観ロアWikiの統合開発リポジトリです。

---

## 1. 主要ドキュメント

開発・設計にあたっては以下の3文書を常に参照してください。

- [DATA_FLOW.md](file:///c:/Engineering/Cognigravity_Simulator/DATA_FLOW.md) — **Source of Truth**: MVVM + Repository アーキテクチャ、状態モデル、1Tickデータフロー、全6フェーズ分岐仕様
- [DEVELOPMENT_PLAN.md](file:///c:/Engineering/Cognigravity_Simulator/DEVELOPMENT_PLAN.md) — 開発計画、ファイル分割規約、未決事項トラッカー
- [README_HANDOFF.md](file:///c:/Engineering/Cognigravity_Simulator/README_HANDOFF.md) — Muse / 単体シミュレーター v3.4 からの引き継ぎ仕様原本

---

## 2. ディレクトリ構成

| パス | 説明 |
| :--- | :--- |
| `src/` | TypeScript ソースコード一式（1ファイル約300行目安で責務分割） |
| └─ `src/models/` | ドメインモデル（`WorldState`, `WorldAgent`, 種族別行動, 個体間相互作用） |
| └─ `src/data/` | 定数・全6フェーズ（15分岐）長編物語定義・ロアWiki全29記事データ |
| └─ `src/repositories/` | Repository層（`WorldConfigRepository`, `SimulationHistoryRepository`, `LoreArticleRepository`） |
| └─ `src/engine/` | シミュレーション進行エンジン・特異点鋳造・世界プロセス群 |
| └─ `src/state/` | 不変UI状態モデル（`SimulatorUiState`, `ChronicleUiState`, `LoreWikiUiState`） |
| └─ `src/viewmodels/` | ViewModel層（`SimulatorViewModel`, `ChronicleViewModel`, `LoreWikiViewModel`） |
| └─ `src/views/` | View層（Canvas 2Dレンダラー・DOMバインディング・モーダル・Wikiビューア） |
| └─ `src/utils/` | シード付きPRNG（`SeededRandom`）および数理ユーティリティ |
| `01_simulator/` | 引き継ぎ原本：`cognigravity_simulator_v3_4.html`（リファレンス保存用） |
| `02_lore/` | 引き継ぎ原本：`lore_wiki.html`（リファレンス保存用） |

---

## 3. セットアップ・起動コマンド

```powershell
# 依存パッケージのインストール
pnpm install

# デスクトップアプリとして開発起動（Viteビルド + Electron起動）
pnpm run electron:start

# Windows用スタンドアロン .exe のビルド（release/ 配下に出力）
pnpm run dist:win

# ブラウザ開発サーバーの起動（Web版確認用）
pnpm run dev

# ヘッドレス・シミュレーション動作検証（シード再現性＆全フェーズ進行確認）
pnpm run verify:sim
```

---

## 4. 主な機能（v3.5 TypeScript Desktop Edition）

1. **連続バイオリズム生態系（リセットなき歴史循環）**: 人間文明が第IX期で終焉を迎えても世界や海・山の民を強制リセットせず、遺物の風化と世代交代の静寂期を経て、再び自然な異種交配から次の「第N文明紀」が創発する生きたバイオリズムを表現。
2. **主人公選出ファーストによる多様な歴史分岐**: 各時代の活動蓄積（`effCharge`）上位個体から主役を選出し、その個体の思考偏差 $W$ と生き様に応じて全15ルートへ自然に歴史が分岐。
3. **シード指定による完全な歴史再現**: `World_Seed` 指定に対応した決定的PRNG（Mulberry32）により、同じシード値から同一の通史と統計波形を完全再現可能。
4. **通史対応の長編年代記＆23列CSVエクスポート**: 複数文明紀にわたる特異点の物語・遺物伝承を編纂・蓄積し、連続した時系列指標をCSV出力可能。
5. **統合ロアWikiビューア**: 全7カテゴリ・29記事の世界観設定アーカイブをアプリ内タブでシームレスに閲覧・検索可能。
