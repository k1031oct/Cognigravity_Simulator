# 「大結晶と同期」を、大結晶のそばにいることに改める（途中経過）

- 基準コミット：`f8ea834`（着手時の origin/main と一致。未コミットの変更・競合・同じ作業の形跡なし）
- 実装コミット：`f51817b`
- 状態：**測定の途中**。終わり次第、このファイルを書き直す

済んだもの：
- 短いハーネス `scripts/emergence/crystalSyncStructureCheck.ts`：すべて成立（シード 1000・1148・1296）
- 型チェック：失敗は既存の3件だけ（`scripts/emergence/socialRemainderStructureCheck.ts`）
- `vite build`：成功

測定中：自然走行の前後、出生の鎖、統治の区間、構造確認の全件、部品別の回帰、決定性
