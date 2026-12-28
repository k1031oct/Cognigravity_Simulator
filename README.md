# CogniGravity Simulator

転生サンドボックスRPG「CogniGravity（仮）」のシミュレータです。4D Scale Space Engine（空間演算）による物理・生態系のシミュレーションと、個体の行動の積み重ねから社会が創発する社会シミュレータを組み合わせた、プロシージャル歴史生成シミュレーター／インタラクティブ世界観ロアWikiの統合開発リポジトリです。

設計の核は「社会は人が作るもの」。制度・職業・概念・評判のような上位の仕掛けを直接置かず、すべてが個体の失敗と改善、欲求、情報伝播の積み重ねから創発します。

## 現在の状態

- ステージ1の開発・検証が進行中。人間はまだ登場していない
- 出生チェーンは区間検証（部分検証）で全区間通過
- 海の食料バランスについて長走行の測定を継続中（直近の測定報告は 2026-12-28）
- 開発ルールは [CLAUDE.md](CLAUDE.md) に集約

## 主要ドキュメント

- [DATA_FLOW.md](DATA_FLOW.md) — **Source of Truth**: MVVM + Repository アーキテクチャ、状態モデル、1Tickデータフロー
- [DEVELOPMENT_PLAN.md](DEVELOPMENT_PLAN.md) — 開発計画、ファイル分割規約、課題トラッカー
- [README_HANDOFF.md](README_HANDOFF.md) — 引き継ぎ仕様原本（歴史的資料）
- `docs/` — 実装指示書の置き場。設計が決まったら仕様書をここに置き、実装と検証が完了したら削除する運用

## ディレクトリ構成

| パス | 説明 |
| :--- | :--- |
| `src/` | TypeScript ソースコード一式（MVVM + Repository） |
| └─ `src/models/` | ドメインモデル（`WorldState`, `WorldAgent`, `EcosystemGrid`、学習・概念の型定義） |
| └─ `src/data/` | 定数・生態系・脅威の定義・ロアWikiデータ |
| └─ `src/repositories/` | Repository層（`WorldConfigRepository`, `SimulationHistoryRepository`, `LoreArticleRepository`） |
| └─ `src/engine/` | シミュレーションの各系統（社会創発・生態系・身体と医療・学習） |
| └─ `src/state/` | 不変UI状態モデル |
| └─ `src/viewmodels/` | ViewModel層 |
| └─ `src/views/` | View層（Canvas 2Dレンダラー・Wikiビューア） |
| └─ `src/utils/` | シード付きPRNG（`SeededRandom`）および数理ユーティリティ |
| `electron/` | Windows デスクトップアプリ（Electron Main / Preload） |
| `scripts/` | ヘッドレス総合検証スイート（シード再現・複数シード長時間実測ほか） |
| `01_simulator/` / `02_lore/` | 引き継ぎ原本（リファレンス保存用） |

## セットアップ・起動コマンド

```powershell
# 依存パッケージのインストール
pnpm install

# デスクトップアプリとして開発起動（Viteビルド + Electron起動）
pnpm run electron:start

# Windows用スタンドアロン .exe のビルド（release/ 配下に出力）
pnpm run dist:win

# 描画なしヘッドレスで一括実行し CSV/ にCSV＋全推移デバッグログを出力
pnpm run debug:sim
# （SeedやTick数を指定する場合: pnpm run debug:sim -- --seed=9378 --ticks=12000）

# ブラウザ開発サーバーの起動（Web版確認用）
pnpm run dev

# ヘッドレス・シミュレーション総合検証
pnpm run verify:sim
```

検証の土台は決定性です。同じシードではCSVがバイト一致しなければなりません。

## 世界の仕組み

1. **性質からの社会創発**：時代の門・分岐・社会パラメータを置かず、共同体・組織・信念・職業のすべてが個体の性質と行動から生まれる。ラベル（時代名・共同体の型・職業名）は事後的に付く。
2. **生態系と分解者層**：6帯域の食物連鎖と、死骸を処理する分解者層（山の菌糸網と海の微生物）。滞留は濁りとして見える。
3. **医療**：治療の成否は治療者の習熟で決まり、確率ではない。出産の危険は母の身体の状態で決まる。
4. **失敗と改善のサイクル**：個体は失敗に対して仮説を立て、似た問題に出くわした時に実行し、成功すれば学習する。評価は即時自己評価と事後評価の二層。
5. **概念の創発と評判**：仕組みや概念は、解消されない失敗の蓄積から「あった方がいい」という発想として生まれ、効けば名前が付いて広がり、効かなければ廃れる。評価は一人ひとりが持ち、評判はその分布として成立する。
6. **ロアWiki**：アプリ内タブで閲覧・検索・双方向リンク遷移が可能。記事は世界の内側の言葉で書かれ、実装用語を持ち込まない。
