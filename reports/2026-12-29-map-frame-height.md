# 2D の地図を枠の高さどおりに描く・manualHeightCheck の投入場所を直す（途中経過）

- 基準コミット：`c8640bb`（着手時の origin/main と一致）。環境の作業ブランチは古い `ccf2a6c` だったので main へ切り替えた
- 実装コミット：`280a707`
- 型チェック：失敗は既存の 3 件だけ（`socialRemainderStructureCheck.ts`）。`vite build`：成功
- 測った画面（720x480・720x560・1100x700 など）では、300px 未満の枠で絵の縮みがなくなり、300px 以上の絵は画素まで基準と同じ
- **実行中（結果はまだない）**：残りの画面、指紋の 600 拍までの比べ、直した `manualHeightCheck.cjs` の通し
