# 回帰比較（base=32081f9／impl=伝い歩きの輪でやめた升を次に選ばない）

## 本数・終了コード（前後同じ）
- 各101本。終了コード非0は16本（うち timeout 3本）。終了コードが変わった確認は0。片側だけの確認は0。壁時計 base 3581秒／impl 3579秒（JOBS=2）。
- timeout（900秒、両側とも）：governmentChainVerification、survivalSectionVerification、territoryVerification。片側だけの timeout はないので1800秒の単独再実行はしていない。
- rc=1（両側）：carrying / caveIn / concept / information / learning / necessities / relation / skill / space / speciesSociety の各 Verification（「検証失敗」の例外）、signCueStructureCheck・voiceCueStructureCheck（`git show <旧版>:src/engine/WInference.ts` が失敗。写しで走らせているためと推測）、wGuessForceStructureCheck（不成立1件）。

## 判定行の数（まとめ行は除く。前→後）
成立 989→989、不成立 23→23、[生きている] 9→9、[OK] 14→14、OK 37→37、例外 22→22。
判定が変わった行 0、判定行の数が変わった確認 0。そのため判定の単独再実行はしていない。

## 値が変わった確認
| 確認 | 代表的な行（前 → 後） | 大きさ |
|---|---|---|
| genesisSmoke（seed 1000, 86400拍） | fingerprint b0fcccd182aec52c → 8410892e5a8eeb50 | 人数 116/136/0 は同じ。単独で再実行し、両側とも同じ指紋を再現 |
| crystalStructureCheck | C8 別のシードの値 9efaacf → 1f4c6d6a（成立のまま） | 1行。同じシードの値 32842040 は同じ |
| survivalSectionVerification | 480拍 highlander 115→119、1440拍 95→88、1920拍 95→102。240拍は指紋のみ 56efd5b4…→3ebaaab1… | highlander −7〜+7、生きている創世の民 highlander −7〜+7・abyssal は2160拍以降で109→110、最大の領域の住人 0〜+9。abyssal の人口は 2160拍以降で +1（201→202 など） |
| governmentChainVerification | seed 4242 900拍：最大の住人 47→43、長老の年齢の住人の最大 3→2。800拍：組織 15→16 | seed 4242 の 300拍以降で違う（最大の住人 0〜−4、領域ごとの住人は数人の差）。seed 1148：100拍 最大の住人 31→32、200拍 領域 11→12・最大 34→33・組織 13→14。出口の拍（900、seed 1000 は100）と統治の数は同じ |
| territoryVerification | 同上（同じ形の行） | 同上 |

値の違いではないもの（実行ごとの揺れ）：fieldStructureCheck（秒）、signCue・voiceCueStructureCheck（pid と写しのパス）。残る93本は、伏せた項目（秒・速度・メモリ・pid・パス・スタック行）を除いて出力が同じ。

## 打ち切られた3本の到達点
- governmentChain・territory：seed 1148 が base は300拍まで、impl は200拍まで出力。
- survivalSection：base は2880拍（12日）まで、impl は2640拍（11日）まで出力。
- 到達点の差の原因（計算量の違いか負荷の揺れか）は切り分けていない。

## 指定の確認
- birthChainVerification：全93行が前後同じ（バイト単位で一致）。
- placeStoreCheck_1000 / 1001 / 1296：各6行すべて前後同じ（バイト単位で一致）。

## 原因
値の違いは src の差（loopExits：輪でやめた升を次に選ばない）で歩き方が変わったためと推測。genesisSmoke は同じ側で再現するので揺れではない。個々の値がどの移動から分かれたかは追っていない。

## 未検証
- timeout 3本の打ち切り以降の判定と値。
- genesisSmoke 以外の値の違いの再現性（単独再実行していない）。
- scripts/fields/storeWayCheck.ts（追加の E1〜E6）は回帰の101本に含まれず、走らせていない。
- regress.sh が除いている7本（decomposer / desire / language / multiSeed / player / speciesTraits / venue の Verification）。

## 備考
実行中に base・impl の写しの scripts/lw/ に、この比較担当ではないファイル（scene.ts など）が作られた（written.txt）。src の差は実行後も上記4ファイルのまま。

出力：compare.txt（比較の全文）、solo/genesisSmoke.{base,impl}.txt
