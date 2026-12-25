#!/usr/bin/env python3
"""使い方: python3 -I compare.py [base側のregディレクトリ impl側のregディレクトリ]
引数なしは reg/base と reg/impl。impl を省いて1つだけ渡すと、その側の件数だけを出す。"""
import sys, os, re, difflib, csv
S = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 実行ごとに揺れるため、比較の前に伏せる（行は残し、該当の数値だけを * にする）
VOLATILE = [
    ('経過秒 "sec"', r'"sec":\s*[\d.]+', '"sec":*'),
    ('Tick/秒 "ticksPerSec"', r'"ticksPerSec":\s*[\d.]+', '"ticksPerSec":*'),
    ('Tick/秒', r'[\d,.]+\s*(Tick|拍)/秒|(Tick|拍)/秒[ :：]*[\d,.]+', '*/秒'),
    ('ミリ秒', r'[\d.]+\s*ms\b', '*ms'),
    ('所要時間の語を伴う秒・分', r'(経過|所要|実時間|実行時間|かかった)([^\d\n]{0,6})[\d.]+\s*(秒|分|s\b)', r'\1\2*\3'),
    ('メモリ量', r'[\d.]+\s*(MB|MiB|GB|GiB|KB)\b', '*MB'),
    ('node のプロセス番号', r'\(node:\d+\)', '(node:*)'),
    ('木の場所 base/impl', r'scratchpad/(base|impl)\b', 'scratchpad/*'),
]
DROP = [('スタックの行 "    at …"', r'^\s+at\s'), ('Node.js の版の行', r'^Node\.js v')]

SUMMARY = re.compile(r'不成立(あり|[:： ]*\d+\s*(件|項目)?\s*$)|^【不成立】\s*\d+\s*$|全項目\s*成立|すべて成立')

def verdict(l):
    """判定行なら判定の並びを返す"""
    if SUMMARY.search(l): return ()
    v = []
    if '不成立' in l: v.append('不成立')
    elif '成立' in l: v.append('成立')
    for k in ('[生きている]', '[止まっている]', '[未判定]', '[OK]', '[NG]', '✅', '❌'):
        if k in l: v.append(k)
    m = re.match(r'^\s*(OK|NG)\s', l)
    if m: v.append(m.group(1))
    if re.search(r'検証失敗|AssertionError|^\S*Error:', l): v.append('例外')
    return tuple(v)

COLS = ['成立', '不成立', '[生きている]', '[止まっている]', '[未判定]', '[OK]', '[NG]', '✅', '❌', 'OK', 'NG', '例外']

def load(d, name):
    p = os.path.join(d, name + '.txt')
    out = []
    if not os.path.exists(p): return out
    for l in open(p, encoding='utf-8', errors='replace').read().splitlines():
        if any(re.search(r, l) for _, r in DROP): continue
        for _, r, s in VOLATILE: l = re.sub(r, s, l)
        out.append(l)
    return out

def status(d):
    return {r['name']: r for r in csv.DictReader(open(os.path.join(d, 'status.tsv')), delimiter='\t')}

def counts(lines):
    c = dict.fromkeys(COLS, 0)
    for l in lines:
        for v in verdict(l): c[v] += 1
    return c

def key(l):
    return re.sub(r'\d+(\.\d+)?', '#', re.sub(r'【?不成立】?|成立|生きている|止まっている|未判定', 'J', l))

def label(l):
    return re.sub(r'\d+(\.\d+)?', '#', re.sub(r'【?不成立】?|成立', '', re.split(r'[：:]', l, 1)[0])).strip()[:60]

def pairs(a, b):
    sm = difflib.SequenceMatcher(None, [key(x) for x in a], [key(x) for x in b], autojunk=False)
    P, A, B = [], [], []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal': P += list(zip(a[i1:i2], b[j1:j2]))
        else:
            A += a[i1:i2]; B += b[j1:j2]
    rest = []
    for x in A:
        hit = next((y for y in B if label(y) == label(x) and label(x)), None)
        if hit is None: rest.append(x)
        else: B.remove(hit); P.append((x, hit))
    return P, rest, B

def short(l): return l if len(l) <= 600 else l[:600] + ' …(略)'

def table(d, st):
    tot = dict.fromkeys(COLS, 0)
    for n in sorted(st):
        for k, v in counts(load(d, n)).items(): tot[k] += v
    rcs = [n for n in st if st[n]['rc'] != '0']
    to = [n for n in st if st[n]['note'].startswith('timeout')]
    print(f'## {d}\n本数 {len(st)}／終了コード非0 {len(rcs)}（うち timeout {len(to)}）／秒の合計 {sum(int(st[n]["sec"]) for n in st)}')
    print('判定行の数（まとめ行は除く）：' + '、'.join(f'{k} {v}' for k, v in tot.items() if v))
    for n in sorted(rcs): print(f'  rc={st[n]["rc"]} {n} ({st[n]["sec"]}秒)')
    for n in sorted(st):
        if int(st[n]['dropped_bytes']): print(f'  出力を打ち切り {n}：超過 {st[n]["dropped_bytes"]} バイト')

def main():
    a = sys.argv[1:]
    if len(a) == 1:
        table(a[0], status(a[0])); return
    bd, idr = a if a else (os.path.join(S, 'reg/base'), os.path.join(S, 'reg/impl'))
    sb, si = status(bd), status(idr)
    table(bd, sb); table(idr, si)
    print('\n## 除いた（伏せた）もの：' + '、'.join([x[0] for x in VOLATILE] + [x[0] + '（行ごと）' for x in DROP]))
    for n in sorted(set(sb) ^ set(si)): print(f'片側だけにある確認：{n}（{"base" if n in sb else "impl"}）')
    V, W, U, same, CT, RC = [], {}, {}, [], [], []
    for n in sorted(set(sb) & set(si)):
        x, y = load(bd, n), load(idr, n)
        if sb[n]['rc'] != si[n]['rc']: RC.append(f'{n}: rc {sb[n]["rc"]} → {si[n]["rc"]}')
        cx, cy = counts(x), counts(y)
        if cx != cy: CT.append(n + ': ' + '、'.join(f'{k} {cx[k]}→{cy[k]}' for k in COLS if cx[k] != cy[k]))
        if x == y: same.append(n); continue
        P, ra, rb = pairs(x, y)
        for p, q in P:
            if p == q: continue
            if verdict(p) != verdict(q): V.append((n, p, q))
            else: W.setdefault(n, []).append((p, q))
        if ra or rb: U[n] = (ra, rb)
    print(f'\n## 終了コードの変化 {len(RC)}', *RC, sep='\n')
    print(f'\n## 判定行の数が変わった確認 {len(CT)}', *CT, sep='\n')
    print(f'\n## 判定が変わった行 {len(V)}')
    for n, p, q in V: print(f'[{n}]\n  base: {short(p)}\n  impl: {short(q)}')
    print(f'\n## 判定は同じで値が変わった確認 {len(W)}（各確認、先頭8組まで）')
    for n, l in W.items():
        print(f'[{n}] {len(l)}行')
        for p, q in l[:8]: print(f'  base: {short(p)}\n  impl: {short(q)}')
    print(f'\n## 対応の取れない行がある確認 {len(U)}（各側、先頭8行まで）')
    for n, (ra, rb) in U.items():
        print(f'[{n}] base のみ {len(ra)}行／impl のみ {len(rb)}行')
        for l in ra[:8]: print('  - ' + short(l))
        for l in rb[:8]: print('  + ' + short(l))
    print(f'\n## 出力が同じ確認 {len(same)}')
main()
