"""対照走行と縮めた走行を、従来の記録と照合し、山の民の餓死と人口・食料を並べる。
使い方（リポジトリの根で）: python3 -I reports/2026-12-29-band6-control/analyze.py <対照CSV> <縮めたCSV>"""
import csv, sys
rd = lambda p: list(csv.DictReader(open(p)))
C, S = rd(sys.argv[1]), rd(sys.argv[2])
ref = {r['beat']: r for r in rd('reports/2026-12-28-band6-outlook/run_c4a3337.csv')}
old = rd('reports/2026-12-29-band6-start15/mature15.csv')

print('## 照合')
bad = [r['beat'] for r in C if r['beat'] in ref and r['state_hash'] != ref[r['beat']]['state_hash']]
n = [r for r in C if r['beat'] in ref]
print(f"対照と従来（run_c4a3337）: 共通 {len(n)} 行（拍 {n[0]['beat']}〜{n[-1]['beat']}）、ハッシュ不一致 {len(bad)}、最初 {bad[0] if bad else 'なし'}")
m = min(len(S), len(old))
diff = [(old[i]['beat'], k) for i in range(m) for k in old[i] if old[i][k] != S[i][k]]
print(f"縮めた走行と前回の mature15.csv: 共通 {m} 行（最後 {old[m-1]['beat']}）、元の列の不一致 {len(diff)} {diff[:3]}")
pre = [(a, b) for a, b in zip(C, S) if int(a['beat']) <= 11500 and b['mark'] != 'placed']
skip = {'since', 'mark'}
print(f"縮める前の対照と縮めた走行: {len(pre)} 行、全列の不一致 {sum(a[k] != b[k] for a, b in pre for k in a if k not in skip)}")

ev = lambda p: rd(p + '.starved.csv')
ec, es = ev(sys.argv[1]), ev(sys.argv[2])
print('\n## 山の民の餓死')
for name, e, rows in (('対照', ec, C), ('縮めた', es, S)):
    for lo, hi in ((0, 5000), (5000, 11500), (11500, 18000)):
        x = [r for r in e if lo < int(r['beat']) <= hi]
        k = sum(int(r['starved']) for r in x)
        print(f"{name} {lo}〜{hi}: {k} 人", f"（最初 {x[0]['beat']}、最後 {x[-1]['beat']}）" if x else '')
    assert sum(int(r['starved']) for r in e) == sum(int(r['starved_highlander']) for r in rows), name
    print(f'{name} 11,500拍より後の拍:', ' '.join(r['beat'] + (f"×{r['starved']}" if r['starved'] != '1' else '') for r in e if int(r['beat']) > 11500))

f = lambda r, k, d=1: f'{float(r[k]):.{d}f}' if r[k] else ''
s = {r['beat']: r for r in S if r['mark'] != 'placed'}
print('\n## 並べた推移（対照／縮めた）')
cols = [('帯5%', 'b5_pct', 1), ('帯6%', 'b6_pct', 1), ('海の民', 'pop_abyssal', 0), ('山の民', 'pop_highlander', 0), ('山：餓死', 'starved_highlander', 0),
        ('山：食料値', 'sat_highlander', 1), ('山：15未満の最大', 'int_maxhungry_hl', 0), ('霧の濃さ', 'int_mist_mean', 3), ('帯1の鉱物', 'mineral_b1', 1),
        ('潮珀の価値', 'shiohaku_value', 0), ('山：霧', 'hl_mist', 1), ('山：鉱物', 'hl_mineral', 1), ('山：潮珀', 'hl_shiohaku', 1)]
print('| 拍 | ' + ' | '.join(c[0] for c in cols) + ' |\n|' + ' --- |' * (len(cols) + 1))
for r in C:
    if int(r['beat']) >= 11000 and r['beat'] in s:
        print(f"| {r['beat']} | " + ' | '.join(f"{f(r, k, d)}／{f(s[r['beat']], k, d)}" for _, k, d in cols) + ' |')

print('\n## 1,000拍ごとの対照（拍0から）')
for r in C:
    if int(r['beat']) % 1000 == 0:
        print(r['beat'], *(f"{t}={f(r, k, d)}" for t, k, d in cols), *(f'b{b}={f(r, f"b{b}_pct")}' for b in (1, 2, 3, 4)))
print('\n## 山の民が食べた源泉と獲った帯（11,500拍より後の合計）')
for name, rows in (('対照', C), ('縮めた', S)):
    x = [r for r in rows if int(r['beat']) > 11500]
    print(name, {k: round(sum(float(r[k] or 0) for r in x), 2) for k in C[0] if k.startswith('hl_')})

print('\n## 餓死した人の帯・年齢（消えた直前。11,500拍より後）と、人口の段ごとの率')
for name, e, rows in (('対照', ec, C), ('縮めた', es, S)):
    g = [x.split(':') for r in e if int(r['beat']) > 11500 for x in r['gone'].split()]
    ages = sorted(int(x[3]) for x in g)
    bands = {b: sum(x[1] == b for x in g) for b in sorted({x[1] for x in g})}
    print(name, f"記録に出た {len(g)} 人、帯ごと {bands}、年齢 {ages[0]}〜{ages[-1]}（中央 {ages[len(ages)//2]}）" if g else 'なし')
    late = [r for r in rows if int(r['beat']) > 11500]
    for lo, hi in ((0, 100), (100, 110), (110, 999)):
        x = [r for r in late if lo <= int(r['pop_highlander']) < hi]
        pb = sum(int(r['pop_highlander']) * 250 for r in x)
        k = sum(int(r['starved_highlander']) for r in x)
        print(f"  区間末の人口 {lo}〜{hi-1}: {len(x)} 区間、餓死 {k}、10万人拍あたり {k/pb*1e5:.2f}" if pb else f'  {lo}〜{hi-1}: なし')
    avg = sum(int(r['pop_highlander']) for r in late if int(r['beat']) <= 17000 and r['mark'] != 'placed') / 22
    print(f'  11,750〜17,000拍の平均人口 {avg:.1f}、死んだ人など減った計 {sum(int(r["out_highlander"]) for r in late)}')
