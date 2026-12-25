#!/usr/bin/env python3
"""deaths_*.jsonl の表。使い方：deaths_table.py 名前... （名前は deaths_<名前>.jsonl）"""
import json, sys, collections
D = '/home/user/base/reports/2026-12-26-store-chain'
for n in sys.argv[1:]:
    rows = [json.loads(l) for l in open(f'{D}/deaths_{n}.jsonl')]
    days = [r for r in rows if r['k'] == 'day']
    st = rows[0]
    print(f"== {n}  geo={st['geo']} fp0={st['fp0']} k={st['perturb']}")
    cum = 0
    for d in days:
        h = 'highlander'
        cum += d['deaths'][h]
        b = d['beat']; pd = b.get(h + '|人拍', 0) / 240
        causes = {k.split('|')[1]: v for k, v in d['causes'].items() if k.startswith(h)}
        loss = sorted(((k.split('|')[1], v / pd) for k, v in d['loss'].items() if k.startswith(h)), key=lambda x: -x[1])
        gain = sum(v for k, v in d['gain'].items() if k.startswith(h)) / pd
        expo = {k.split('|')[1]: round(v / pd, 2) for k, v in d['expo'].items() if k.startswith(h)}
        r = lambda k: b.get(h + '|' + k, 0) / b[h + '|人拍']
        print(f"day{d['day']} fp={d['fingerprint']} deaths={d['deaths'][h]} cum={cum} alive={d['count'][h]} person-days={pd:.1f} causes={causes}")
        print(f"   loss/pd total={sum(v for _, v in loss):.1f} gain/pd={gain:.1f} " + ' '.join(f"{k.split('@')[0]}={v:.2f}" for k, v in loss if v >= 0.05))
        print(f"   expo/pd {expo}")
        print(f"   ridge={r('稜線帯'):.3f} b3={r('帯3'):.3f} b4={r('帯4'):.3f} b5={r('帯5'):.3f} detour={r('伝い歩き中'):.3f} mist={r('霧'):.3f} sat={r('食料値'):.1f} energy={r('体力'):.1f} level={r('高さ段'):.3f} paired={r('伴侶あり'):.3f}")
