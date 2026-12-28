"""今回の走行と前回の26,000拍の走行を比べ、帯5・帯6の残量と人口を出す。使い方: python3 -I compare.py <今回CSV> <前回CSV> [間隔]"""
import csv, sys
new, old = ([r for r in csv.DictReader(open(p))] for p in sys.argv[1:3])
step = int(sys.argv[3]) if len(sys.argv) > 3 else 1000
o = {r['beat']: r for r in old}
pct = lambda r, b: 100 * float(r[f'bio_b{b}']) / float(r[f'cap_b{b}'])
common = [r for r in new if r['beat'] in o]
diff = [r['beat'] for r in common if r['state_hash'] != o[r['beat']]['state_hash']]
print(f"共通 {len(common)} 行、ハッシュ不一致 {len(diff)} 行、最初の不一致 {diff[0] if diff else 'なし'}")
print('拍 海の民 山の民 食料値 帯5% 帯6% 枯渇b5 枯渇b6')
for r in new:
    if int(r['beat']) % step == 0 or r is new[-1]:
        print(r['beat'], r['pop_abyssal'], r['pop_highlander'], r['sat_mean'], f"{pct(r,5):.1f} {pct(r,6):.1f}", r['dep_b5'], r['dep_b6'])
