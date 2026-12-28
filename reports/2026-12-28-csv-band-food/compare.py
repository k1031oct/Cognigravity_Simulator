"""CSV の前後比較と、shareTrace の bio/cap との突き合わせ。使い方: python3 -I compare.py <前の頭> <後の頭> [shareTrace の CSV]"""
import csv, sys
def lines(p): return open(p + '.csv', encoding='utf-8').read().split('\n')
a, b = lines(sys.argv[1]), lines(sys.argv[2])
cut = [l.rsplit(',', 6)[0] for l in b]
print('行数', len(a), len(b), '／既存35列の文字列が全行一致:', a == cut)
print('足した列:', b[0].rsplit(',', 6)[1:])
print('指紋の一致:', open(sys.argv[1] + '.hash').read() == open(sys.argv[2] + '.hash').read())
rows = {r['Tick']: r for r in csv.DictReader(l for l in b)}
for t in list(rows)[::60] + [list(rows)[-1]]:
    print(' 拍', t, [rows[t][f'Band{i}_Food_Pct'] for i in range(1, 7)])
for p in sys.argv[3:]:
    for m in csv.DictReader(open(p)):
        if m['beat'] in rows:
            for i in (5, 6):
                v = float(m[f'bio_b{i}']) / float(m[f'cap_b{i}']) * 100
                print(p.split('/')[-1], '拍', m['beat'], 'hash', m['state_hash'], f'帯{i} bio/cap {v:.6f} CSV', rows[m['beat']][f'Band{i}_Food_Pct'])
