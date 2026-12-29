"""startLow.ts の記録を従来の記録（reports/2026-12-28-band6-outlook/run_c4a3337.csv）や別の走行と照合し、推移を出す。
使い方: python3 -I check.py ref <従来CSV> <CSV>... ／ same <CSV> <CSV> ／ table <CSV> [間隔]"""
import csv, sys
rd = lambda p: list(csv.DictReader(open(p)))
mode, a = sys.argv[1], sys.argv[2:]
if mode == 'ref':
    o = {r['beat']: r for r in rd(a[0])}
    for p in a[1:]:
        rows = []
        for r in rd(p):
            if r['mark'] == 'placed' or (r['mark'] == 'before' and r['beat'] == '0'):
                if r['mark'] == 'placed': break
            if r['beat'] in o: rows.append(r)
        bad = [r['beat'] for r in rows if r['state_hash'] != o[r['beat']]['state_hash']]
        d = max((abs(float(r[f'b{b}_pct']) - 100*float(o[r['beat']][f'bio_b{b}'])/float(o[r['beat']][f'cap_b{b}'])) for r in rows for b in (5, 6)), default=0)
        print(p.split('/')[-1], f"縮める前の共通 {len(rows)} 行（拍 {rows[0]['beat']}〜{rows[-1]['beat']}）、ハッシュ不一致 {len(bad)}、最初の不一致 {bad[0] if bad else 'なし'}、残量%の差の最大 {d:.5f}")
        for r in rows[:2]: print('  拍', r['beat'], '帯5', f"{float(r['b5_pct']):.2f}", '帯6', f"{float(r['b6_pct']):.2f}")
elif mode == 'same':
    x, y = rd(a[0]), rd(a[1]); n = min(len(x), len(y))
    bad = [x[i]['beat'] for i in range(n) if x[i]['state_hash'] != y[i]['state_hash']]
    print(f'共通 {n} 行（{len(x)}／{len(y)}）、ハッシュ不一致 {len(bad)}、最後の共通の拍 {x[n-1]["beat"]}')
else:
    step = int(a[1]) if len(a) > 1 else 250; R = rd(a[0]); on = False
    print('| 拍 | 置いてから | 帯5 | 帯6 | 帯6の区間最低 | 枯渇パッチ（この拍／区間の最大） | 海の民 | 山の民 | 食料値 | 海：増／減／餓死 | 流れ込み／採取 |\n|' + ' --- |'*11)
    for r in R:
        on = on or r['mark'] in ('before', 'placed')
        if not on or (r['since'] and int(r['since']) % step): continue
        fl = f"{float(r['inflow_b6']):.0f}／{float(r['take_b6']):.0f}" if r['inflow_b6'] else ''
        print('|', ' | '.join([r['beat'], {'before': '直前', 'placed': '0（直後）'}.get(r['mark'], r['since']), f"{float(r['b5_pct']):.1f}%", f"{float(r['b6_pct']):.1f}%", (r['int_min_b6_pct'] and f"{float(r['int_min_b6_pct']):.1f}%"), f"{r['dep_b6']}／{r['int_maxdep_b6']}", r['pop_abyssal'], r['pop_highlander'], r['sat_abyssal'], f"{r['in_abyssal']}／{r['out_abyssal']}／{r['starved_abyssal']}", fl]), '|')
