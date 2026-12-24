"""nativeLives.ts の記録を、変更前と変更後で並べて表にする（測定のみ）。
使い方：python3 nativeLives.py <変更前.jsonl> <変更後.jsonl>"""
import collections as C, json, statistics as st, sys

runs = [('変更前', sys.argv[1]), ('変更後', sys.argv[2])]
SP = [('highlander', '山'), ('abyssal', '海')]
data = {}
for name, f in runs:
    rows = C.defaultdict(list)
    for l in open(f):
        x = json.loads(l)
        rows[x['k']].append(x)
    data[name] = rows
last = max(x['day'] for x in data['変更前']['check'])
win = lambda beat: max(0, beat - 1) // 2400
W = range((last + 9) // 10)
wn = [f'{w * 10 + 1}〜{min(last, w * 10 + 10)}' for w in W]
def table(head, body):
    print('| ' + ' | '.join(head) + ' |\n|' + ' --- |' * len(head))
    for r in body: print('| ' + ' | '.join(str(c) for c in r) + ' |')
    print()
avg = lambda v: sum(v) / len(v) if v else float('nan')
f1 = lambda v: f'{v:.1f}'
pc = lambda a, b: f'{100 * a / b:.0f}%' if b else '—'

print('## 人口の出入り（日の終わり）\n')
body = []
for sp, j in SP:
    for name, _ in runs:
        d = data[name]
        for w in W:
            a = [x for x in d['appear'] if x['sp'] == sp and x['path'] != '創世' and win(x['beat']) == w]
            z = [x for x in d['death'] if x['sp'] == sp and win(x['beat']) == w]
            c = {x['day']: x['count'][sp] for x in d['check']}
            p = C.Counter(x['path'] for x in a)
            body.append([j, name, wn[w], c.get(w * 10, 110), '・'.join(f'{k} {v}' for k, v in p.most_common()) or 0, len(z), len(a) - len(z), c[min(last, w * 10 + 10)]])
table(['種', '版', '日', '初め', '現れた', '死亡', '差', '終わり'], body)

print('## 死因（既存の区分）\n')
for sp, j in SP:
    causes = [c for c, _ in C.Counter(x['cause'] for n, _ in runs for x in data[n]['death'] if x['sp'] == sp).most_common()]
    body = []
    for name, _ in runs:
        z = [x for x in data[name]['death'] if x['sp'] == sp]
        for w in W:
            c = C.Counter(x['cause'] for x in z if win(x['beat']) == w)
            body.append([j, name, wn[w]] + [c[k] for k in causes])
        body.append([j, name, '計'] + [sum(x['cause'] == k for x in z) for k in causes])
    table(['種', '版', '日'] + causes, body)

print('## 死亡率（延べ100人日あたり）\n')
body = []
for sp, j in SP:
    for name, _ in runs:
        pop = {x['day']: x['count'][sp] for x in data[name]['check']}
        r = []
        for w in W:
            days = [k for k in pop if w * 10 < k <= w * 10 + 10]
            r.append(f1(100 * sum(x['sp'] == sp and win(x['beat']) == w for x in data[name]['death']) / sum(pop[k] for k in days)))
        body.append([j, name] + r)
table(['種', '版'] + wn, body)

print('## 死亡時の年齢（寿命に対する割合）と、現れてからの日数\n')
body = []
for sp, j in SP:
    for name, _ in runs:
        z = [x for x in data[name]['death'] if x['sp'] == sp]
        lv = [x for x in data[name]['live'] if x['sp'] == sp]
        b = lambda v: [pc(sum(lo <= x['ageRatio'] < hi for x in v), len(v)) for lo, hi in ((0, .2), (.2, .4), (.4, .6), (.6, .88), (.88, 9))]
        q = [x['days'] for x in z]
        body.append([j, name, '死亡', len(z)] + b(z) + [f'{st.median(q):.1f}' if q else '—', C.Counter(x['genesis'] for x in z).most_common()])
        body.append([j, name, '生存の標本', len(lv)] + b(lv) + ['—', '—'])
table(['種', '版', '', '件数', '0〜0.2', '0.2〜0.4', '0.4〜0.6', '0.6〜0.88', '0.88〜', '現れてから死ぬまでの中央（日）', '段階'], body)

print('## 近さ：死亡した個体と、同じ窓の生存の標本（平均）\n')
def near(v):
    n = max(1, len(v))
    return [len(v)] + [f'{sum(x[k] for x in v) / n:.1f}' for k in ('same60', 'same150', 'same1', 'cross150', 'cross1')] + [f"{avg([x['contact']['same'] / max(1, x['days']) for x in v]):.0f}", f"{avg([x['contact']['cross'] / max(1, x['days']) for x in v]):.0f}"]
body = []
for sp, j in SP:
    for w in W:
        for name, _ in runs:
            for k, t in (('death', '死亡'), ('live', '生存')):
                body.append([j, wn[w], name, t] + near([x for x in data[name][k] if x['sp'] == sp and win(x['beat']) == w and x['genesis'] == 'climbed']))
table(['種', '日', '版', '', '件数', '同種60m', '同種150m', '同種150m・直前1日', '他種150m', '他種150m・直前1日', '接触 同種（延べ拍/日）', '接触 他種'], body)

print('## 食料帯への到達：死亡した個体と生存の標本\n')
body = []
for sp, j in SP:
    for name, _ in runs:
        z = [x for x in data[name]['death'] if x['sp'] == sp and x['genesis'] == 'climbed']
        hung = [x for x in z if x['cause'].startswith('飢え')]
        weak = [x for x in z if x['cause'].startswith('体力')]
        lv = [x for x in data[name]['live'] if x['sp'] == sp and x['genesis'] == 'climbed']
        for t, v in (('死亡（全部）', z), ('うち飢え', hung), ('うち体力が尽きた', weak), ('生存の標本', lv)):
            if not v: continue
            n = len(v)
            m = [x['targetDistM'] for x in v if x['targetDistM'] is not None]
            body.append([j, name, t, n, pc(sum(x['atFood'] for x in v), n), pc(sum(x['food2'] == 0 for x in v), n), pc(sum(x['food2'] > 0 for x in v), n), f"{100 * avg([x['food2'] for x in v]):.0f}%", f1(avg([x['ate2'] for x in v])), f1(avg([x['sat'] for x in v])), pc(sum(d <= 92 for d in m), len(m)), pc(sum(d <= 92 and not x['atFood'] and x['targetAtFood'] is True for x, d in ((x, x['targetDistM']) for x in v if x['targetDistM'] is not None)), len(m))])
table(['種', '版', '', '件数', 'その時に食料帯', '直前2日に一度も届かず', '届いた', '直前2日に食料帯にいた割合', '食べた回数', '食料値', '行き先の92m以内', '行き先は食料帯・手前で止まり帯の外'], body)

print('## 食料帯の外に出た往復\n')
body = []
for sp, j in SP:
    for name, _ in runs:
        t = [x for x in data[name]['trip'] if x['sp'] == sp and x['climbed'] and x['beats'] >= 10]
        e = C.Counter(x['end'] for x in t)
        ret = [x['beats'] / 10 for x in t if x['end'] == '戻った']
        body.append([j, name, len(t), e['戻った'], e['死'], e['窓の終わり'], pc(e['死'], e['戻った'] + e['死']), f1(st.median(ret)) if ret else '—', f1(st.median([x['beats'] / 10 for x in t if x['end'] == '死'])) if e['死'] else '—'])
table(['種', '版', '往復（1時間以上）', '戻った', '途中で死亡', '窓の終わり', '死亡の割合', '戻るまで中央（時間）', '死ぬまで中央（時間）'], body)

print('## 死亡時の行動（上から10）\n')
import re
for sp, j in SP:
    ks = C.Counter(re.sub(r'\d+', '#', x['intent']) for n, _ in runs for x in data[n]['death'] if x['sp'] == sp).most_common(10)
    table([f'{j}：行動', '変更前', '変更後'], [[k] + [sum(re.sub(r'\d+', '#', x['intent']) == k and x['sp'] == sp for x in data[n]['death']) for n, _ in runs] for k, _ in ks])

print('## 延べの時間と体力の出入り（代謝のある個体。1人1日あたり）\n')
body = []
for sp, j in SP:
    for w in W:
        for name, _ in runs:
            tot = [0] * 8
            food = 0
            for x in data[name]['budget']:
                s, ww, g, i, f = x['key'].split('|')
                if s != sp or int(ww) != w or g != '代謝あり': continue
                tot = [p + q for p, q in zip(tot, x['b'])]
                food += x['b'][0] * int(f)
            k = 240 / tot[0]
            body.append([j, wn[w], name, f'{100 * food / tot[0]:.0f}%', f1(tot[5] * k), '-24.0', f1(-tot[2] * k), f1(-tot[3] * k), f1(-tot[4] * k), f1(tot[6] * k), f1(tot[1] * k)])
table(['種', '日', '版', '食料帯にいた割合', '故郷での回復', '基本代謝', '歩き', '傷', '飢え', 'ほか（砂絵・曝露・襲撃など）', '差し引き'], body)

print('## 指紋\n')
table(['版', '日', '指紋'], [[n, x['day'], x['fingerprint']] for n, _ in runs for x in data[n]['check'] if 'fingerprint' in x])
