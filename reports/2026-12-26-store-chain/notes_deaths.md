# 山の民の死亡 77→107：切り分けの途中メモ（測定のみ）

## 1. コード読み：往復の荷（haul）が無い時に蓄えのコードが山の民へ届く道（aa8660d）
- eatFromPlace（NativeMetabolism.feedFromSociety／PopulationCarryingCapacity）：noticedStore は list が空なら null → 0 を返すだけ。
- stepStores：list が空なら即 return。
- gatherSurplus／carryToStore（BandStages.bondForageAim）：伴侶と結ばれた場所のある者の採食の往復だけ。組が無い日は呼ばれない。
  山の民が組の中でここに来ても、SEA_BANDS に届かないので units=0 の storeHaul を作り、次の行で null に戻す（fitLoad の統計だけが動き得る）。
- loadDrag／loadKg：a.storeHaul がある時だけ分岐。
- storeStep／haulFromTrip（SelfProvision）：人間だけ（この走行に人間はいない）。
- WorldAgent の storeHaul・storeNote は指紋に入らない。LoadStats の 'store' は統計。
- → 組が1つも無い1日目に蓄えが山の民を変える道は、読んだ限り無い（実測は下）。

## 道具
- deaths_instrument.py：測定用の複製 worktree（/home/user/wt/deaths_*）の src で、体力を書く文を __W で包む（patch は deaths_instrument_*.patch）。蓄えの無効化は deaths_nostore.patch。
- deaths_ledger.ts：書き手（関数@ファイル）ごとの増減、曝露の成分、帯の滞在、死亡ごとの記録。
- deaths_queue.sh deaths_queue1.txt（xargs -P2）

## 2. 蓄えの無効化（実測、deaths_fin.jsonl / deaths_fin_nostore.jsonl）
6日すべて指紋が一致（9010c5dc… e278e900… 0f74773f… f00ff52c… 85bdb792… 02ed7b2c…）、山の民の死亡 7,15,27,25,19,14=107 も同一。
→ この6日間、蓄えのコードは世界の状態を一切変えていない。計器は指紋を乱さない（fin day1=nat_new、b0 day1=nat_base）。

## 3. 層ごと（途中。山の民の死亡／日、1〜3日目）
b0 2,10,21 (計33)／l1 2,13,13 (28)／l3 1,8,13 (22)／l4 2,9,20 (31)／l6a 7,20,26 (53)／fin 7,15,27 (49)
→ 1〜3日目の跳ねは l6a（通れない地形・伝い歩き・急な下り）の層で出る。曝露の増え（b0 0.86→fin 4.76/人日）は別で、l6a では 0.98。
亡くなった人の体力の減りは、どの層も「砂絵（押し出された記憶。1枚25）2〜3枚＋基礎消費」。
次：fin で 壁なし／急な下りなし／砂絵なし、b0 で砂絵なし（deaths_queue2.txt）、揺らぎ（queue1 の k=1..3）。

## 4. 層・揺らぎ（実測、1〜3日目）
- l6b（471868a）・st・fin は3日すべて指紋が同じ。l6b より後の変更も蓄えも効いていない。
- 揺らぎ（世界を作った後に rng を k 回空引き。地理 a57518ce・初期指紋は同じ、day1 以降の指紋は変わる）：3日累計の山の民の死亡
  b0: k0..3 = 33, 29, 25, 32（1日目 2,3,3,4）
  fin: k0..3 = 49, 50, 50, 55（1日目 7,7,7,7）
  → 範囲は重ならない。3日目までの増えは乱数の揺らぎでは説明しにくい。4〜6日目は複製していない。

## 5. 仕組み（実測）
- fin で壁なし（walkTo を素通し。人・獣とも）：2,10,18 = 30（b0 2,10,21 = 33、fin 7,15,27 = 49）。
- fin で急な下りの疲れなし：7,13,29 = 49（効果なし）。
- 砂絵（押し出された記憶）なし：b0 0,0,0 ／ fin 0,0,3。
- 1日目の砂絵の求め（deaths_sandprobe_*.json）：l4 132件・9か所・描いた36枚、l6a 1031件・21か所・93枚。
- 亡くなった人（1日目）は全員 3枚（-75）描いている。
残り：4〜6日目は壁なし・複製ともに測っていない。壁で記憶の押し出しが増える理由は未特定。
