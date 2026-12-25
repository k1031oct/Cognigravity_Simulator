# 余った食料を拠点へ運んで置く仕組み：シード1001で0回になる段（測定だけ。合否は出さない）

土台は main ff01476 の写し `$S/wt/head_p1`（src は無変更。`diff -r $S/p1/src.orig $S/wt/head_p1/src` が空）。
S=$S
指紋：計測つきの自然走行は、1000 が 6日目まで素の `parked.ts exact` と一致（parked_plain_1000.txt）し 8日目まで reports の fin_1000.txt と一致。1001 は 6日目まで nat_new_1001.txt と一致。
注意：reports の nat_new_1000.txt の6日目以降（指紋 b2c0b9c4…）は ff01476 の指紋（1c61865e…）と違う。古い版の記録とみられる（推測）。

## 要点（強制した場面と自然走行は別の話）

### 乙：自然走行 1001（置かないのは、運ぶより手前で切れているから）
確かめた事
- 6日まで8組・10日まで19組。10日で荷1回・置いた1回（#284、9日目）。1000 は12組で荷29回・置いた29回。
- 段の切れ方は2通り。
  1. 拠点（結ばれた場所）が海の食べる段の中：19組中14組（6日までは8組中5組。残る陸の3組のうち2組は下の往路の失敗、1組 #116 は7日目に線を割る）。その場で食べられ、食料値は67を割らない（14組のうち #284 だけが30を割った：29）。空腹・体力の線を割らないので採食の往復が始まらず、gatherSurplus（往復の中でだけ呼ばれる）に一度も入らない。
  2. 拠点が陸：5組（標高 7〜98 m。5組とも拠点から海への直線が塞がれている）。線を割った4組は往復に出るが4組とも食料帯に着かず、体力が尽きて死ぬ。線を割っている拍のほぼ全部が伝い歩き中（141/142、185/188、164/165、325/327）。残る1組（#367）は10日目の結びで未到達の段。
- 1000 は12組中10組が陸（標高 1〜21 m）で、直線は塞がれていない。往復37・着いた37・食べ終えた35・採り終えた29・置いた29・荷を途中で失った0。

### 甲：強制した場面（拠点から遠ざかる理由）
確かめた事（1001、候補の近い順の先頭＝placeStoreCheck の拠点）
- 0拍で海へ、86拍で採り始め、146拍で拠点から440 m・荷1.475。147拍で88 m、148拍に拍の中で23 m、157拍に13 mまで寄るが置けず、169〜174拍に最大1255 m、190拍以後は拠点から123〜158 mの輪を回り続ける。
- 手元は373拍に0（運び始めの手元1.17のうち、本人が食べた0.82・傷んだ0.35）。508拍に体力が尽きて死ぬ。
- placeStoreCheck が出す「最も遠く2954 m」は死後の値。only() が死んだ本人を毎拍 state.agents に戻すため。
- 体力の内訳（運び始め以後）：基礎 −36.2、歩みの疲れ −36.5、曝露 −18.1、採集(goHarvest) −5、衣 −4、植生 +3.9、故郷の地面 +0.7。
- 切れ方の仕組み
  - 拠点の升は岩壁(cliff)の要素で、外から入る道がない（入れるつながりは14升だけ）。ただし60 m以内の升には海から入れる（道のり466 m）。
  - 着いたかは拍の判断の時にしか見ない。運搬中の82080 Tickのうち348 Tickは60 m以内にいた（最短12.8 m）が、拍末228回では0回。
  - 91.5 m以内で60 mより外だと aimAt が行き先を拠点の先へ91.5 mずらす。147拍はこれで行き先が拠点の先になった。
  - 伝い歩きを抜ける条件は「行き先まで hitD(105 m) − 31.8 m より近い」。輪の上は123 m以上なので抜けない。200升ごとに手を替え、約11.5拍周期で同じ輪を往復する（手の替え29回）。

### 場面の1点は代表的か（候補の近い順20点）
| | 置けた | 往路で着かない | 復路で置けない |
|---|---|---|---|
| 1000 | 20/20 | 0 | 0 |
| 1001 | 7/20 | 7（順位2,4,5,7,8,9,10。全部体力が尽きる） | 6（順位0,1,12,13,16,17） |
- 1001の拠点が岩壁の升の10点では4点、そうでない10点では3点が置けた。**岩壁の升を選んだことは失敗の主な理由ではない**。
- 1001の候補145点のうち岩壁の升は52点、1000は401点中11点。1000の上位20点は標高3〜11 mの平地、1001は40〜102 m。
- 順位18の「置けた」は0.12だけ。

## 反実

### 強制した場面 1001（20点で置けた数）
| 条件 | 置けた | ファイル |
|---|---|---|
| そのまま | 7/20 | batch_1001.txt |
| 毎Tick着いたかを見る | 9/20（順位0,1が新たに置く） | cf_tick.txt |
| 段差の辺を外す（岩壁は残す） | 10/20 | cf_nostep.txt |
| 岩壁の規則を外す（段差は残す） | 14/20 | cf_nowall.txt |
| 通れない辺を全部なし | 20/20 | cf_none.txt |
| 伴侶への接近維持の力を外す | 13/20（失敗13点のうち6点 0,1,12,13,16,17 が置く。成功7点は置けたまま） | cf_nopull.txt・cf_nopull_ok.txt |

力を外すと、残る往路の失敗は壁ぎわに留まらず約3 km まで伝って離れ、多くは着かずに体力が尽きる。場面では力だけでは足りず、壁の伝い歩きも効いている。

自然走行の陸の5拠点をそのまま場面にすると、通れない辺ありでも5点とも置けた（cf_bond_same.txt）。**場面は自然走行の往路の失敗を再現しない**（自然では相手が意識直後の山の民で、拠点の30〜150 m先から出る。場面は強制した組で拠点ちょうどから出る）。

### 自然走行 1001 の陸の組（往路で死ぬ4人すべて）
| 条件 | #217 | #119 | #116 | #274 |
|---|---|---|---|---|
| そのまま | 23升を回り1180拍に体力切れ | 10升を回り1335拍に体力切れ | 1升の角で164拍動かず1805拍に体力切れ | 16升を回る（8日目末も未到達。10日走行では死ぬ） |
| 通れない辺なし（世界全体） | 1040拍に着く | 1163拍に着く | 1643拍に着く | 1842拍に着く |
| 4人だけ伴侶への接近維持を外す | 1042拍に着く | 1155拍に着く | 1643拍に着く | 1846拍に着く |

- #217・#119 は切り替え tick 1000、#116・#274 は tick 1600（それまでの履歴を保つ。natone_1001_{none,nopull}1600.txt）。
- #217・#119 の後2条件では「採る→運ぶ→拠点の約87〜89 mまで戻って往復が終わる」が繰り返される。#116 も同じ並びが1回以上ある。#274 は8日目末の時点で食べている段まで。置いた回数そのものは数えていない。
- **自然走行の往路の失敗は、通れない地形と伴侶への接近維持の力の両方がそろって起きている**（どちらか一方を外すと4人とも着く）。
- これは往路の反実。往路が通れば後の段（採る・運ぶ・置く）がすべての組で進むか、1001の荷・置いた回数がどれだけ増えるかは未確認。

## 推測（未確認）
- 伴侶の力は、壁に沿う歩みと向きが合わない時に打ち消して、壁ぎわ・角に留める、という力の釣り合いは推測（力の分解は測っていない）。
- #116 が角で止まるのは、力を外すと着くことは確かめた。角で力がどう釣り合うかは測っていない。
- 1001で組が海の中で結ばれやすい理由は未確認（結ばれた時の海の民の状態は 1001 の海の組が stranded 8・excursion 4・home 2、1000 の陸の組が stranded 3・excursion 7）。

## 調整の候補（提案だけ。効果を測ったのは上の反実の範囲）
1. 着いたかを Tick でも見る（または置ける距離で歩みを止める）。
2. 伝い歩き中は伴侶への接近維持を弱める・外す。
3. 伝い歩きの抜け条件・手の替え（輪を検知する）。
4. 拠点を「歩いて入れる升」に限る（場面の選び方も。ただし主因ではない）。
5. 拠点が食料帯の中の組は往復が始まらないので、そもそも蓄える必要があるかは仕様の判断。

## 自然走行の表
全組の表は下の付録（nat_table.txt と同じ）。集計は nat_agg.txt。
列：拠点の要素・標高・seaHere（拠点が食べる段）・straight/out/back（海への直線・道のりm）・lineOut（直線が塞がれる）・below（線を割った拍）・trip（往復ごと。+n は拍）。
往復の時間（1000）：往復の開始→置く 70〜215拍（中央84）、運び始め→置く 4〜5拍。1001の #284：147拍、6拍。

## コマンドと所要時間（すべて $S/wt/head_p1 で npx tsx）
| コマンド | 出力（$S/p1） | 時間 |
|---|---|---|
| scripts/fields/placeStoreCheck.ts 1000/1001 | check_*.txt | 20秒／34秒 |
| scripts/probe/one.ts 種 順位 | scene_*.txt | 10〜27秒 |
| scripts/probe/path.ts 1001 0 400 | path_1001_r0.txt | 未計測 |
| scripts/probe/static.ts 種 25 | static_*.txt | 未計測 |
| scripts/probe/batch.ts 種 0..19 | batch_*.txt | 196秒／265秒 |
| scripts/probe/cf.ts 1001 条件 順位 | cf_*.txt | 条件ごと106〜195秒 |
| scripts/probe/cf_bond.ts same/none nat_1001.json | cf_bond_*.txt | 未計測 |
| scripts/probe/natural.ts 種 10 | nat_*.json / .log | 約11分ずつ（2本並行） |
| scripts/probe/natural_one.ts same/none/nopull [切り替えtick=1000] | natone_*.txt | 約10分ずつ（2本並行） |
| scripts/timescale/parked.ts 1000 6 exact | parked_plain_1000.txt | 293秒 |
（*_run1 は置いた判定に不具合があった最初の走行。使わない。）

## 付録：自然走行の全組
```
## seed 1001 (end tick 2400)
#126 p=highlander#247 day2 t426 beats1975 end=継続 | bond cliff=False elem=outer_sea elev=-19.7 seaHere=True straight=1043 out=1197 back=1123 inCell=101580 lineOut=False moved=0 | form sat76.8 e98.5 climbed | below0(first+-) minS67.6 minE98.5 detourB0 maxD14 puts0
#199 p=highlander#273 day3 t556 beats1845 end=継続 | bond cliff=False elem=rock_shoal elev=-0.2 seaHere=True straight=992 out=1409 back=1324 inCell=93544 lineOut=False moved=0 | form sat75.5 e98.9 climbed | below0(first+-) minS67.4 minE86.9 detourB0 maxD94 puts0
#217 p=highlander#291 day4 t775 beats405 end=本人の死（体力が尽きた） | bond cliff=False elem=grassland elev=72.6 seaHere=False straight=1105 out=1673 back=1599 inCell=97684 lineOut=True moved=0 | form sat78.1 e98.6 climbed | below142(first+263) minS27.6 minE3.9 detourB141 maxD250 puts0
    trip +263 体力の線 dStart149 reached- fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD250 end=途中(+-) last={'d': 39, 'sat': 27.6, 'e': 3.9, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#119 p=highlander#310 day5 t987 beats348 end=本人の死（体力が尽きた） | bond cliff=False elem=grassland elev=97.9 seaHere=False straight=1199 out=1673 back=1631 inCell=98773 lineOut=True moved=0 | form sat51.6 e65.7 climbed | below188(first+160) minS8.2 minE0 detourB185 maxD160 puts0
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 1}
    trip +161 体力の線 dStart121 reached- fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD160 end=途中(+-) last={'d': 68, 'sat': 8.2, 'e': 0, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#158 p=highlander#316 day5 t1100 beats1301 end=継続 | bond cliff=False elem=outer_sea elev=-9.3 seaHere=True straight=543 out=614 back=540 inCell=96246 lineOut=False moved=0 | form sat82.5 e95 climbed | below0(first+-) minS67.8 minE95 detourB0 maxD153 puts0
#116 p=highlander#352 day6 t1270 beats535 end=本人の死（体力が尽きた） | bond cliff=False elem=river elev=7 seaHere=False straight=1316 out=1663 back=1589 inCell=100634 lineOut=True moved=0 | form sat76.2 e92.6 climbed | below165(first+370) minS9.5 minE0.2 detourB164 maxD128 puts0
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 1}
    trip +371 空腹 dStart66 reached- fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD87 end=途中(+-) last={'d': 87, 'sat': 9.5, 'e': 0.2, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#230 p=highlander#341 day6 t1344 beats389 end=伴侶を失った（相手が消えた） | bond cliff=False elem=outer_sea elev=-83.1 seaHere=True straight=75 out=116 back=21 inCell=99558 lineOut=False moved=0 | form sat78.3 e100 climbed | below0(first+-) minS67.6 minE88 detourB0 maxD168 puts0
#271 p=highlander#344 day6 t1417 beats391 end=伴侶を失った（相手が消えた） | bond cliff=False elem=outer_sea elev=-87.1 seaHere=True straight=89 out=85 back=42 inCell=99721 lineOut=False moved=0 | form sat80.2 e100 climbed | below0(first+-) minS67.5 minE100 detourB0 maxD63 puts0
#171 p=highlander#372 day7 t1468 beats336 end=伴侶を失った（相手が消えた） | bond cliff=False elem=rock_shoal elev=-2.2 seaHere=True straight=1091 out=1239 back=1165 inCell=101773 lineOut=False moved=0 | form sat81.5 e100 climbed | below0(first+-) minS69.7 minE100 detourB0 maxD99 puts0
#284 p=highlander#375 day7 t1484 beats917 end=継続 | bond cliff=False elem=rock_shoal elev=-1.3 seaHere=True straight=1089 out=1271 back=1197 inCell=101703 lineOut=False moved=0 | form sat76.9 e95.2 climbed | below9(first+495) minS29 minE59.8 detourB0 maxD1313 puts1
    belowNoForage {'タイダルゾーンで山の伴侶と寄り添う': 1}
    trip +496 空腹 dStart123 reached+1 fed+81 gather+81 full+141 units1.787 dG1076 held0=1.653 put+147 holdLost- carryB6 minD85 detB0 maxD1313 end=往復を終えた（拠点へ戻った）(+147) 帰路=1324(直線1076,lineHitFalse)
#268 p=highlander#374 day7 t1506 beats895 end=継続 | bond cliff=False elem=rock_shoal elev=-0.2 seaHere=True straight=1141 out=1536 back=1461 inCell=91830 lineOut=True moved=0 | form sat81.6 e98.5 climbed | below0(first+-) minS67.7 minE98.5 detourB2 maxD636 puts0
#274 p=highlander#388 day7 t1521 beats646 end=本人の死（体力が尽きた） | bond cliff=False elem=grassland elev=71.8 seaHere=False straight=1099 out=1620 back=1546 inCell=98064 lineOut=True moved=0 | form sat69.8 e93.8 climbed | below327(first+319) minS0 minE0.2 detourB325 maxD285 puts0
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 1}
    trip +320 空腹 dStart30 reached- fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD285 end=途中(+-) last={'d': 88, 'sat': 0, 'e': 0.2, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#191 p=highlander#382 day7 t1555 beats846 end=継続 | bond cliff=False elem=outer_sea elev=-12.4 seaHere=True straight=785 out=953 back=868 inCell=100709 lineOut=False moved=0 | form sat70.6 e100 climbed | below0(first+-) minS67.2 minE100 detourB0 maxD200 puts0
#281 p=highlander#385 day7 t1658 beats743 end=継続 | bond cliff=False elem=outer_sea elev=-11.8 seaHere=True straight=829 out=1176 back=1101 inCell=95753 lineOut=False moved=0 | form sat77.6 e100 climbed | below0(first+-) minS67.6 minE100 detourB0 maxD208 puts0
#114 p=highlander#400 day8 t1718 beats683 end=継続 | bond cliff=False elem=rock_shoal elev=-1.3 seaHere=True straight=605 out=646 back=551 inCell=95159 lineOut=True moved=0 | form sat80 e81 climbed | below0(first+-) minS67.5 minE81 detourB0 maxD82 puts0
#261 p=highlander#383 day8 t1807 beats594 end=継続 | bond cliff=False elem=outer_sea elev=-12.1 seaHere=True straight=802 out=943 back=890 inCell=100881 lineOut=False moved=0 | form sat78.8 e100 climbed | below0(first+-) minS67.5 minE100 detourB0 maxD68 puts0
#214 p=highlander#410 day8 t1839 beats562 end=継続 | bond cliff=False elem=rock_shoal elev=-1.7 seaHere=True straight=701 out=762 back=710 inCell=92775 lineOut=True moved=0 | form sat79.7 e88 climbed | below0(first+-) minS67.5 minE87 detourB0 maxD92 puts0
#210 p=highlander#423 day9 t2016 beats385 end=継続 | bond cliff=False elem=rock_shoal elev=-1.2 seaHere=True straight=1133 out=1218 back=1144 inCell=102043 lineOut=False moved=0 | form sat72.4 e100 climbed | below0(first+-) minS67.3 minE100 detourB0 maxD147 puts0
#367 p=highlander#434 day10 t2287 beats114 end=継続 | bond cliff=False elem=grassland elev=64.6 seaHere=False straight=969 out=1377 back=1303 inCell=97535 lineOut=True moved=0 | form sat62.5 e89.9 climbed | below0(first+-) minS48.3 minE78.5 detourB0 maxD12 puts0
## seed 1000 (end tick 2400)
#250 p=highlander#247 day2 t323 beats2078 end=継続 | bond cliff=False elem=grassland elev=5.9 seaHere=False straight=1116 out=1239 back=1154 inCell=106416 lineOut=False moved=0 | form sat70.8 e92 climbed | below0(first+-) minS44 minE71.5 detourB0 maxD166 puts0
#134 p=highlander#336 day6 t1275 beats1126 end=継続 | bond cliff=False elem=grassland elev=5.5 seaHere=False straight=1205 out=1345 back=1271 inCell=106286 lineOut=False moved=0 | form sat45.5 e40.7 climbed | below63(first+7) minS44.3 minE39.6 detourB0 maxD1218 puts9
    trip +7 体力の線 dStart0 reached+3 fed+29 gather+29 full+89 units1.741 dG1190 held0=0.98 put+94 holdLost- carryB5 minD66 detB0 maxD1218 end=往復を終えた（拠点へ戻った）(+94) 帰路=1250(直線1190,lineHitFalse)
    trip +155 体力の線 dStart13 reached+3 fed+25 gather+25 full+85 units1.83 dG1119 held0=1.55 put+89 holdLost- carryB4 minD109 detB0 maxD1120 end=往復を終えた（拠点へ戻った）(+89) 帰路=1186(直線1119,lineHitFalse)
    trip +281 体力の線 dStart32 reached+3 fed+19 gather+19 full+79 units1.828 dG1124 held0=1.545 put+84 holdLost- carryB5 minD90 detB0 maxD1124 end=往復を終えた（拠点へ戻った）(+84) 帰路=1207(直線1124,lineHitFalse)
    trip +396 体力の線 dStart15 reached+3 fed+24 gather+24 full+84 units1.826 dG1114 held0=1.539 put+89 holdLost- carryB5 minD76 detB0 maxD1115 end=往復を終えた（拠点へ戻った）(+89) 帰路=1176(直線1114,lineHitFalse)
    trip +521 体力の線 dStart89 reached+3 fed+19 gather+19 full+79 units1.825 dG1032 held0=1.533 put+84 holdLost- carryB5 minD91 detB0 maxD1126 end=往復を終えた（拠点へ戻った）(+84) 帰路=1144(直線1032,lineHitFalse)
    trip +636 体力の線 dStart6 reached+3 fed+24 gather+24 full+84 units1.823 dG1121 held0=1.527 put+89 holdLost- carryB5 minD63 detB0 maxD1121 end=往復を終えた（拠点へ戻った）(+89) 帰路=1186(直線1121,lineHitFalse)
    trip +762 体力の線 dStart28 reached+3 fed+18 gather+18 full+78 units1.344 dG1156 held0=1.221 put+83 holdLost- carryB5 minD65 detB0 maxD1156 end=往復を終えた（拠点へ戻った）(+83) 帰路=1260(直線1156,lineHitFalse)
    trip +876 体力の線 dStart2 reached+3 fed+24 gather+24 full+84 units1.816 dG1144 held0=1.513 put+88 holdLost- carryB4 minD143 detB0 maxD1144 end=往復を終えた（拠点へ戻った）(+88) 帰路=1176(直線1144,lineHitFalse)
    trip +1002 体力の線 dStart36 reached+3 fed+9 gather+9 full+69 units1.812 dG1084 held0=1.505 put+74 holdLost- carryB5 minD66 detB0 maxD1116 end=往復を終えた（拠点へ戻った）(+74) 帰路=1186(直線1084,lineHitFalse)
    trip +1099 体力の線 dStart12 reached+4 fed+11 gather+11 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD1119 end=途中(+-) last={'d': 1078, 'sat': 83.6, 'e': 40.8, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.261}
#215 p=highlander#340 day6 t1286 beats976 end=伴侶を失った（相手が消えた） | bond cliff=False elem=grassland elev=20.6 seaHere=False straight=1550 out=2139 back=2086 inCell=106965 lineOut=False moved=0 | form sat44.3 e42.9 climbed | below147(first+29) minS37.3 minE37.1 detourB0 maxD1602 puts8
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 2}
    trip +29 体力の線 dStart0 reached+5 fed+77 gather+77 full+137 units1.348 dG1527 held0=0.679 put+142 holdLost- carryB5 minD85 detB0 maxD1569 end=往復を終えた（拠点へ戻った）(+142) 帰路=2055(直線1527,lineHitFalse)
    trip +240 体力の線 dStart11 reached+5 fed+34 gather+34 full+94 units1.219 dG1536 held0=1.128 put+99 holdLost- carryB5 minD222 detB0 maxD1580 end=往復を終えた（拠点へ戻った）(+99) 帰路=2086(直線1536,lineHitFalse)
    trip +350 体力の線 dStart29 reached+6 fed+44 gather+44 full+104 units1.165 dG1587 held0=1.078 put+109 holdLost- carryB5 minD86 detB0 maxD1587 end=往復を終えた（拠点へ戻った）(+109) 帰路=2139(直線1587,lineHitFalse)
    trip +479 体力の線 dStart8 reached+5 fed+13 gather+13 full+73 units1.127 dG1541 held0=1.042 put+78 holdLost- carryB5 minD158 detB0 maxD1546 end=往復を終えた（拠点へ戻った）(+78) 帰路=2055(直線1541,lineHitFalse)
    trip +562 体力の線 dStart37 reached+6 fed+37 gather+37 full+97 units1.087 dG1584 held0=1.005 put+102 holdLost- carryB5 minD85 detB0 maxD1584 end=往復を終えた（拠点へ戻った）(+102) 帰路=2107(直線1584,lineHitFalse)
    trip +684 体力の線 dStart7 reached+5 fed+14 gather+14 full+74 units1.042 dG1554 held0=0.963 put+79 holdLost- carryB5 minD85 detB0 maxD1593 end=往復を終えた（拠点へ戻った）(+79) 帰路=2107(直線1554,lineHitFalse)
    trip +785 体力の線 dStart6 reached+5 fed+17 gather+17 full+77 units0.996 dG1602 held0=0.921 put+82 holdLost- carryB5 minD87 detB0 maxD1602 end=往復を終えた（拠点へ戻った）(+82) 帰路=2129(直線1602,lineHitFalse)
    trip +889 体力の線 dStart6 reached+5 fed+15 gather+15 full+75 units0.934 dG1549 held0=0.865 put+80 holdLost- carryB5 minD85 detB0 maxD1549 end=往復を終えた（拠点へ戻った）(+80) 帰路=2076(直線1549,lineHitFalse)
#283 p=highlander#351 day7 t1493 beats908 end=継続 | bond cliff=False elem=grassland elev=5.1 seaHere=False straight=1179 out=1313 back=1260 inCell=106306 lineOut=False moved=0 | form sat75 e81.4 climbed | below20(first+408) minS52.4 minE39.8 detourB0 maxD1194 puts4
    belowNoForage {'タイダルゾーンで山の伴侶と寄り添う': 1}
    trip +408 体力の線 dStart73 reached+2 fed+39 gather+39 full+99 units1.696 dG1094 held0=1.421 put+103 holdLost- carryB4 minD85 detB0 maxD1095 end=往復を終えた（拠点へ戻った）(+103) 帰路=1154(直線1094,lineHitFalse)
    trip +563 体力の線 dStart5 reached+2 fed+6 gather+6 full+66 units1.695 dG1084 held0=1.415 put+70 holdLost- carryB4 minD86 detB0 maxD1098 end=往復を終えた（拠点へ戻った）(+70) 帰路=1112(直線1084,lineHitFalse)
    trip +656 体力の線 dStart49 reached+2 fed+7 gather+7 full+67 units1.691 dG1066 held0=1.409 put+71 holdLost- carryB4 minD83 detB0 maxD1093 end=往復を終えた（拠点へ戻った）(+71) 帰路=1080(直線1066,lineHitFalse)
    trip +752 体力の線 dStart73 reached+2 fed+7 gather+7 full+67 units1.31 dG1098 held0=1.147 put+71 holdLost- carryB4 minD87 detB0 maxD1130 end=往復を終えた（拠点へ戻った）(+71) 帰路=1048(直線1098,lineHitFalse)
    trip +849 体力の線 dStart7 reached+2 fed+7 gather+7 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD1194 end=途中(+-) last={'d': 1194, 'sat': 81, 'e': 42.2, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.481}
#302 p=highlander#364 day7 t1531 beats870 end=継続 | bond cliff=False elem=tidal_flat elev=-1.7 seaHere=True straight=973 out=1260 back=1176 inCell=106860 lineOut=False moved=0 | form sat77.8 e100 climbed | below7(first+863) minS29.1 minE60.4 detourB0 maxD394 puts0
    belowNoForage {'タイダルゾーンで山の伴侶と寄り添う': 1}
    trip +864 空腹 dStart117 reached+1 fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD394 end=途中(+-) last={'d': 394, 'sat': 29.1, 'e': 60.8, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#154 p=highlander#378 day8 t1737 beats664 end=継続 | bond cliff=False elem=plain elev=3.4 seaHere=False straight=899 out=1260 back=1186 inCell=106969 lineOut=False moved=0 | form sat57.3 e50.2 climbed | below173(first+98) minS42.3 minE28.3 detourB0 maxD972 puts3
    belowNoForage {'タイダルゾーンで山の伴侶と寄り添う': 2}
    trip +98 体力の線 dStart121 reached+1 fed+72 gather+72 full+132 units1.086 dG803 held0=0.615 put+136 holdLost- carryB4 minD91 detB0 maxD896 end=往復を終えた（拠点へ戻った）(+136) 帰路=995(直線803,lineHitFalse)
    trip +294 体力の線 dStart37 reached+3 fed+151 gather+151 full+211 units0.953 dG943 held0=0.355 put+215 holdLost- carryB4 minD83 detB0 maxD972 end=往復を終えた（拠点へ戻った）(+215) 帰路=1239(直線943,lineHitFalse)
    trip +529 体力の線 dStart14 reached+3 fed+10 gather+10 full+70 units0.9 dG933 held0=0.832 put+75 holdLost- carryB5 minD90 detB0 maxD933 end=往復を終えた（拠点へ戻った）(+75) 帰路=1228(直線933,lineHitFalse)
    trip +622 体力の線 dStart8 reached+5 fed+15 gather+15 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD928 end=途中(+-) last={'d': 908, 'sat': 75.2, 'e': 41.2, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.371}
#184 p=highlander#386 day8 t1771 beats630 end=継続 | bond cliff=False elem=plain elev=5.6 seaHere=False straight=1010 out=1387 back=1313 inCell=106956 lineOut=False moved=0 | form sat64.2 e49.3 climbed | below60(first+91) minS49.7 minE38.3 detourB0 maxD1150 puts4
    trip +91 体力の線 dStart125 reached+4 fed+75 gather+75 full+135 units1.142 dG1143 held0=1.057 put+139 holdLost- carryB4 minD88 detB0 maxD1144 end=往復を終えた（拠点へ戻った）(+139) 帰路=1557(直線1143,lineHitFalse)
    trip +296 体力の線 dStart16 reached+4 fed+11 gather+11 full+71 units1.085 dG1150 held0=0.384 put+75 holdLost- carryB4 minD88 detB0 maxD1150 end=往復を終えた（拠点へ戻った）(+75) 帰路=1525(直線1150,lineHitFalse)
    trip +388 体力の線 dStart12 reached+3 fed+10 gather+10 full+70 units1.02 dG983 held0=0.944 put+74 holdLost- carryB4 minD85 detB0 maxD984 end=往復を終えた（拠点へ戻った）(+74) 帰路=1260(直線983,lineHitFalse)
    trip +480 体力の線 dStart89 reached+3 fed+10 gather+10 full+70 units0.965 dG852 held0=0.893 put+74 holdLost- carryB4 minD64 detB0 maxD932 end=往復を終えた（拠点へ戻った）(+74) 帰路=1070(直線852,lineHitFalse)
    trip +571 体力の線 dStart1 reached+5 fed+28 gather+28 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD1072 end=途中(+-) last={'d': 1072, 'sat': 72.9, 'e': 41.3, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.453}
#225 p=highlander#408 day9 t1999 beats402 end=継続 | bond cliff=False elem=grassland elev=1 seaHere=False straight=974 out=1165 back=1091 inCell=106423 lineOut=False moved=0 | form sat61.8 e45.1 climbed | below149(first+194) minS58.7 minE30.5 detourB0 maxD965 puts1
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 1}
    trip +194 体力の線 dStart28 reached+1 fed+25 gather+25 full+85 units1.408 dG948 held0=1.211 put+89 holdLost- carryB4 minD87 detB0 maxD948 end=往復を終えた（拠点へ戻った）(+89) 帰路=1038(直線948,lineHitFalse)
    trip +284 体力の線 dStart4 reached+1 fed+100 gather+100 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD965 end=途中(+-) last={'d': 965, 'sat': 71.3, 'e': 40.8, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.279}
#344 p=highlander#410 day9 t2008 beats393 end=継続 | bond cliff=False elem=grassland elev=10 seaHere=False straight=1159 out=1218 back=1133 inCell=106821 lineOut=False moved=0 | form sat62.7 e74.5 climbed | below18(first+262) minS27.8 minE44 detourB0 maxD1084 puts0
    belowNoForage {'タイダルゾーンで山の伴侶と寄り添う': 1}
    trip +263 空腹 dStart133 reached+1 fed+90 gather+90 full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD1084 end=途中(+-) last={'d': 1084, 'sat': 72.8, 'e': 52.7, 'intent': '帰る前に、拠点へ持ち帰る食料を採る', 'held': 0.879}
#326 p=highlander#412 day9 t2017 beats384 end=継続 | bond cliff=False elem=grassland elev=17.5 seaHere=False straight=1488 out=1493 back=1430 inCell=106083 lineOut=False moved=0 | form sat46.7 e48.4 climbed | below315(first+69) minS27.2 minE13.8 detourB0 maxD1497 puts0
    belowNoForage {'文化反抗のまま、結ばれた場所で山の伴侶と寄り添う': 1}
    trip +70 体力の線 dStart0 reached+71 fed- gather- full- units0 dG-1 held0=-1 put- holdLost- carryB0 minD- detB0 maxD1497 end=途中(+-) last={'d': 1486, 'sat': 73.8, 'e': 33.2, 'intent': '伴侶のもとを離れ、海の深みへ食べに戻る', 'held': 0}
#203 p=highlander#388 day9 t2063 beats338 end=継続 | bond cliff=False elem=outer_sea elev=-20 seaHere=True straight=618 out=646 back=572 inCell=103525 lineOut=False moved=0 | form sat81.5 e100 climbed | below0(first+-) minS67.9 minE100 detourB0 maxD139 puts0
#307 p=highlander#423 day10 t2219 beats182 end=継続 | bond cliff=False elem=grassland elev=4.2 seaHere=False straight=1066 out=1250 back=1165 inCell=106357 lineOut=False moved=0 | form sat76.7 e96.8 climbed | below0(first+-) minS66.8 minE85.4 detourB0 maxD101 puts0
```
