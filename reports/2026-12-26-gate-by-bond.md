# 伴侶の蓄積の門を、蓄積の記録でも開ける（接触の記憶の候補3）

- **途中経過。同入力比較・自然走行・部品別の回帰・出生の鎖・決定性は測定中で、結果はまだない**
- 基準コミット：`2ddd740`（開始時の origin/main と一致、未コミット変更なし）。実装コミット：`868c057`
- 変えた所：`src/models/AgentInteraction.ts` の門1か所。相手が本人の接触の記憶にいるか、本人にその相手との蓄積の記録（`bondWith`）がある時に開く
- 確かめたこと：構造確認（`perceivedContactStructureCheck.ts`、P7・P8 を追加）成立、型チェックの失敗は既存の3件だけ、`vite build` 成功
- 指示が挙げた報告 `2026-12-26-contact-memory-candidates.md` は main にない。同じ内容と数字（37.8%・76.1%）を持つ `2026-12-25-contact-memory-designs.md` を、それと見なした
