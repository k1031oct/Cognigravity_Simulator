"""帯5・帯6の残量の傾き・区間平均・最低と、種ごとの残量・残差を出す。使い方: python3 -I trend.py <CSV>"""
import csv, sys
R = list(csv.DictReader(open(sys.argv[1])))
B = lambda r: int(r['beat'])
P = lambda r, b: 100 * float(r[f'bio_b{b}']) / float(r[f'cap_b{b}'])
def slope(rows, f):
    x = [B(r) / 1000 for r in rows]; y = [f(r) for r in rows]; mx = sum(x)/len(x); my = sum(y)/len(y)
    return sum((a-mx)*(c-my) for a, c in zip(x, y)) / sum((a-mx)**2 for a in x)
end = B(R[-1])
print('区間(両端を含む) 平均b5 平均b6 最低b6 最高b6 傾きb5 傾きb6(点/1000拍) 平均:海の民 山の民 食料値')
def line(a, z):
    s = [r for r in R if a <= B(r) <= z]
    if len(s) < 3: return
    m = lambda f: sum(map(f, s)) / len(s); v = [P(r, 6) for r in s]
    print(a, z, *(f'{q:.2f}' for q in (m(lambda r: P(r,5)), m(lambda r: P(r,6)), min(v), max(v), slope(s, lambda r: P(r,5)), slope(s, lambda r: P(r,6)), m(lambda r: float(r['pop_abyssal'])), m(lambda r: float(r['pop_highlander'])), m(lambda r: float(r['sat_mean'])))))
for a in range(8000, end, 4000): line(a, min(a+4000, end))
print('--- 長い区間'); line(20000, 26000); line(12000, end); line(20000, end); line(26000, end); line(max(0, end-6000), end)
for b in (5, 6):
    r = min(R, key=lambda r: P(r, b)); print(f'帯{b}の最低 {P(r,b):.2f}% 拍{B(r)}')
print('帯6が15%以下の行', [B(r) for r in R if P(r, 6) <= 15], '枯渇パッチのある行', sum(int(r['dep_b5'])+int(r['dep_b6']) > 0 for r in R))
print('残差の最大', max(abs(float(r[f'residual_b{b}'])) for r in R for b in (5, 6)), '持ち主の不一致', R[-1]['attr_mismatch'])
print('海の民の最大', max(int(r['pop_abyssal']) for r in R), '最後の行', end, R[-1]['state_hash'])
sp = [k[4:] for k in R[0] if k.startswith('bio_') and k[4:] not in ('b5', 'b6')]
for q in (26000, end):
    r = next(r for r in R if B(r) == q)
    print(q, {s: round(float(r['bio_'+s])/float(R[0]['bio_'+s])*80, 1) for s in sp})
