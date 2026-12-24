"""energyLedger.ts の記録を、変更前と変更後で並べて表にする（測定のみ）。
使い方：python3 energyLedger.py <変更前.jsonl> <変更後.jsonl>"""
import collections as C, json, re, sys

runs = [('変更前', sys.argv[1]), ('変更後', sys.argv[2])]
data = {n: [json.loads(l) for l in open(f)] for n, f in runs}
last = min(max(x['day'] for x in d if x['k'] == 'day') for d in data.values())
W = range((last + 9) // 10)
name = lambda s: 'ほか' if s.startswith('ほか') else s
def table(head, body):
    print('| ' + ' | '.join(head) + ' |\n|' + ' --- |' * len(head))
    for r in body: print('| ' + ' | '.join(str(c) for c in r) + ' |')
    print()
for sp, j in (('highlander', '山'), ('abyssal', '海')):
    sums, days = {}, {}
    for n in data:
        for w in W:
            t = C.defaultdict(lambda: [0, 0.0]); pd = 0
            for x in data[n]:
                if x['k'] != 'day' or not w * 10 < x['day'] <= min(last, w * 10 + 10): continue
                pd += x['count'][sp]
                for k, (c, d) in x['by'].items():
                    s, f = k.split('|')
                    if s == sp: t[name(f)][0] += c; t[name(f)][1] += d
            sums[n, w], days[n, w] = t, pd
    tot = C.Counter()
    for t in sums.values():
        for k, (c, d) in t.items(): tot[k] += d
    keys = [k for k, _ in sorted(tot.items(), key=lambda t: t[1])]
    print(f'## {j}の民：処理ごとの体力の減り（1人1日あたり。かっこは件数）\n')
    table(['日', '版'] + keys, [[f'{w * 10 + 1}〜{min(last, w * 10 + 10)}', n] + [f'{sums[n, w][k][1] / days[n, w]:.1f}（{sums[n, w][k][0]}）' for k in keys] for w in W for n in data])
    print(f'## {j}の民：亡くなった個体が最後の2日に失った体力（1人あたり）\n')
    body = []
    for n in data:
        z = [x for x in data[n] if x['k'] == 'death' and x['sp'] == sp and x['beat'] <= last * 240]
        t = C.Counter(); has = C.Counter()
        for x in z:
            seen = set()
            for k, (c, d) in x['last2'].items(): t[name(k)] += d; seen.add(name(k))
            for k in seen: has[k] += 1
        body.append([n, len(z)] + [f'{t[k] / max(1, len(z)):.1f}（{has[k]}人）' for k in keys])
    table(['版', '死亡'] + keys, body)
print('## 日ごとの背景\n')
pick = [d for d in (1, 2, 3, 5, 10, 20, 30, 40, 49) if d <= last]
body = []
for n in data:
    p = None
    prev = {}
    for x in data[n]:
        if x['k'] != 'day': continue
        if x['day'] in pick:
            c = x['counters']
            body.append([n, x['day'], x['count']['highlander'], x['count']['abyssal'], x['rebels']['highlander'], x['kinNearRebel'].get('highlander', '—'), x['murk']['highlander'], x['murk']['abyssal'], x['info']['deliveries'], x['info']['displacedRecords'],
                         sum(v for k, v in c.items() if '描けた:押し出された' in k), sum(v for k, v in c.items() if '描けなかった:押し出された' in k), next((v for k, v in c.items() if '同族を襲った' in k), 0), json.dumps(x['topics']), round(x['exposure']['highlander']), x['fingerprint']])
table(['版', '日', '山', '海', '反抗した山の民', '襲撃の届く距離の同族（平均）', '濁り 山の足元', '濁り 海の足元', '情報が届いた（累計）', '押し出されて描いた砂絵（累計）', '場所に余地あり（累計）', '余地なし（累計）', '襲撃（累計・両種）', '砂絵の話題', '曝露の合計 山（既存の記録）', '指紋'], body)
