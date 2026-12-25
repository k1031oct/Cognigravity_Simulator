#!/usr/bin/env python3
"""亡くなった山の民の集計。使い方：deaths_dead.py <日まで> 名前... """
import json, sys, collections
D = '/home/user/base/reports/2026-12-26-store-chain'
upto = int(sys.argv[1])
for n in sys.argv[2:]:
    rows = [json.loads(l) for l in open(f'{D}/deaths_{n}.jsonl')]
    ds = [r for r in rows if r['k'] == 'death' and r['sp'] == 'highlander' and r['day'] <= upto]
    N = len(ds)
    if not N: continue
    avg = lambda f: sum(f(r) for r in ds) / N
    def tot(key, sec):
        c = collections.Counter()
        for r in ds:
            for k, v in r[sec][key].items(): c[k.split('@')[0]] += v / N
        return ' '.join(f'{k}={v:.1f}' for k, v in c.most_common(7))
    sand = collections.Counter(int(round(r['life']['loss'].get('onMemoryDisplaced@RecordedMedia.ts', 0) / 25)) for r in ds)
    print(f"== {n} days<= {upto}: dead={N} sinceRidge(beats)={avg(lambda r: r['sinceRidge']):.0f} level={avg(lambda r: r['level']):.3f} band={dict(collections.Counter(r['band'] for r in ds))} sat={avg(lambda r: r['sat']):.0f} age_beats={avg(lambda r: r['beats']):.0f}")
    print(f"   life loss/dead: {tot('loss','life')}\n   life gain/dead: {tot('gain','life')}")
    print(f"   life ridge={avg(lambda r: r['life']['ridge']):.3f} detour={avg(lambda r: r['life']['detour']):.3f} mist={avg(lambda r: r['life']['mist']):.3f} | last day ridge={avg(lambda r: r['last1']['ridge']):.3f} detour={avg(lambda r: r['last1']['detour']):.3f} mist={avg(lambda r: r['last1']['mist']):.3f}")
    print(f"   last-day loss: {tot('loss','last1')}\n   last-day expo: {tot('expo','last1')}")
    print(f"   sand drawings per dead (count:people) {dict(sorted(sand.items()))}")
    print(f"   intents {collections.Counter(r['intent'] for r in ds).most_common(4)}")
