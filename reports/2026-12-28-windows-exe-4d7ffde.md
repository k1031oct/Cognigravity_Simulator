# Windows exe の再構築（3回目、実機確認用）

- 基準コミット：`4d7ffde`（着手時の origin/main と一致。未コミットの変更・同じ作業の形跡なし）
- 実装コミット：なし。コードも設定も変えていない
- 着手時、環境の作業ブランチは古い `ccf2a6c` にあったので、main へ切り替えてから作業した
- 帯6の長走行の測定には触れていない
- 合否と完了の判定はしていない

## 1. 結果

1. x64 の Windows exe を作り、Wine 上で起動、最初の画面、「開始」後の拍の進みを2回確かめた。**実機の Windows では起動していない。**
2. `pnpm run dist:win` の最初の段階（`pnpm run build`）が、前回と同じ既存の型エラー3件で止まる。前回と同じく `vite build` を直接使った。
3. **Wine では日本語がすべて四角になり、文字の表示は確かめられなかった**（前回と同じ）。同じ `app.asar` を Linux 版 Electron で起動すると、日本語も絵文字も読めた。
4. **今回の新しい変更（横向き第3ラウンド、表示更新2件）は、この exe に入っているが、exe 上では操作していない。**

## 2. 受け取り方

zip は、この作業のセッション（ルーチン「CogniGravity Muse連携」の 2026-12-28 15:27 UTC の回）の会話に添付した。リポジトリと GitHub Releases には置いていない。

| 項目 | 値 |
| --- | --- |
| zip | `CogniGravity-Simulator-3.6.0-4d7ffde-win-x64.zip`（123,522,639 B、展開後 310,820,341 B） |
| zip の SHA256 | `69d9a6a08535624602b22f3dc3128ad8c1c503728d50a1041179707868fe6c0d` |
| 起動するファイル | `win-unpacked/CogniGravity Simulator.exe`（201,233,920 B、PE32+ x86-64） |
| exe の SHA256 | `0073087cb1f2992f4d56f9b73229a7cda9d065c541f0e2bff1fcff21d718b5ee` |
| `app.asar` の SHA256 | `3a9e1876b5e0b9b09ff9a83c044defa5ce7c94c5e14f4d5117cc46b9e79db9fe` |

- フォルダごと展開して使う。exe だけを取り出すと動かない。
- 署名はない（既存の設定のまま）。Windows の警告が出ることがある。
- ビルドした環境は使い捨てで、`release/` は残らない。

## 3. 実行条件とビルド

Linux x64、Node 22.24.0、pnpm 10.28.0、Electron 35.7.5、electron-builder 26.18.0、Wine 9.0（`fonts-wine` あり、Noto Sans CJK なし）。

| 手順 | 結果 |
| --- | --- |
| `pnpm install --frozen-lockfile` | 成功 |
| `tsc --noEmit` | **失敗（終了コード2、既存の3件だけ。新規なし）** |
| `pnpm run build` | **失敗（同じ3件で止まる）** |
| `vite build` | 成功。500 kB 超のチャンクの警告だけ |
| `electron-builder --win dir --x64 -c.electronDist=<Windows 版の Electron> --publish never` | 成功 |

- 型の3件は `scripts/emergence/socialRemainderStructureCheck.ts` の 12行（TS2307）と 242行（TS7006 が2件）。
- Windows 版の Electron の SHA256 は `node_modules/electron/checksums.json` と一致した。
- `app.asar` 内の `dist/` と `electron/` は、ビルドしたもの・リポジトリのものとバイト単位で一致した。
- Wine で起動した exe と `app.asar` は、ビルドしたものとバイト単位で一致した。zip の整合性の検査はエラーなし。
- `d87b236` から `4d7ffde` の間で `src/` の変更は `src/style.css` と `src/views/SimulatorView.ts` の2ファイルだけ（画面側）。`electron/`、`index.html`、`package.json`、`pnpm-lock.yaml`、`vite.config.ts` に差はない。

## 4. 起動確認

| 環境 | 最初の画面 | 「開始」後の拍（0 / 15 / 30 / 45秒） | 種 |
| --- | --- | --- | --- |
| exe を Wine で起動、1回目 | 表示された | 0 → 94 → 256 → 436 | 1756 |
| exe を Wine で起動、2回目（単独） | 表示された | 0 → 175 → 355 → 535 | 9487 |
| 同じ `app.asar` を Linux 版 Electron で起動 | 表示された | 0 → 177 → 357 → 536 | 9345 |

- どれも仮想画面で、`--no-sandbox --disable-gpu` を付けた。
- Wine の1回目は最初の30秒が遅い。この時は Linux 版の起動と zip の圧縮が同時に動いていた。それが原因と見ているが、切り分けはしていない。単独の2回目は前回（176 / 356 / 535）とほぼ同じだった。
- 画面（Wine は1回目）：[Wine の最初](2026-12-28-windows-exe-4d7ffde/wine-first.png)、[Wine の開始後](2026-12-28-windows-exe-4d7ffde/wine-running.png)、[Linux の開始後](2026-12-28-windows-exe-4d7ffde/linux-running.png)
- 接続した後のコンソールのエラーは3回とも0件。警告は Wine で2件（WebGL のソフトウェア描画、three.js の拡張なし）、Linux でその2件と CSP の1件。
- Wine のプロセスのログには `remote_font_face_source.cc(352)] NOTREACHED hit.` が2回とも出ている。原因は調べていない。
- Wine の画像では、左上の時代名の所が空白（前回と同じ）。Linux では表示された。
- 前回あった Wine の起動失敗（スタックあふれなど）は、今回の2回では出なかった。前回分かった条件（環境変数を絞る、`fonts-wine` を入れる、仮想画面の上で Wine を初期化する）を最初から揃えていた。

## 5. 未確認の項目（実機でしか分からないもの）

- 実機の Windows での起動、未署名の警告の出方、日本語と絵文字の表示
- GPU での描画、実際の速さ、実際のタッチでの操作感

次の項目は実機に限らず、今回の exe では確かめていない。

- 横向きで解除の行が出ている間の「全体」「集落」の位置、ボタンやダブルクリックで視点を離れた直後の表示
- 3D の画面、手動操作、ロアWiki、CSV とスクリーンショットの保存、20,000T の早送り、長時間の実行
- ネットワークのない所での表示
- `CogniGravity-Debug-12000T.exe`（今回も作っていない。zip にも入っていない）

## 6. 判断事項

なし。

## 7. モデル運用

ビルド、起動確認、報告のすべてを1つのセッションで行った。モデルの切り替え、補助エージェントへの委譲、相談役への相談はしていない。

## 8. 変更ファイル

この報告と `reports/2026-12-28-windows-exe-4d7ffde/` の画像3枚（いずれも新規）。
