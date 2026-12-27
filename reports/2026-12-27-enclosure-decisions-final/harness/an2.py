import json,sys,os
from collections import Counter
O=os.path.join(os.path.dirname(__file__),'..','out')
for s in ('1148','1000','4242'):
  for t in ('base','impl'):
    j=json.load(open(f'{O}/{t}/n{s}.json')); P=j['people']
    print(f'## {s} {t} {j["day"]}日')
    for k,n in sorted(Counter((p['how'],p['sp']) for p in P).items()):
      G=[p for p in P if (p['how'],p['sp'])==k]
      print(f"  現れ方 {k[0]}:{k[1]} {n}人 岩壁{sum(p['startMask']&1>0 for p in G)} 囲い{sum(p['startMask']&2>0 for p in G)} 溶岩など{sum(p['startMask']&~3>0 for p in G)} 避ける升{sum(p['startMask']>0 for p in G)} 残り{sum(p['alive'] for p in G)}")
    print('  囲いだった升に連続1日以上',[(p['id'],p['sp'],p['how'],p['startMask'],p['maxRun'],p['alive']) for p in P if p['maxRun']>=240],'触れた人',sum(p['enc']>0 for p in P))
    print('  反抗',Counter(p['sp'] for p in P if p['rebel']),'apartになった人',Counter(p['sp'] for p in P if p['apart']),'着けないと知った',Counter(p['sp'] for p in P if p['noWay']))
    for k,v in j['T'].items(): print('  ',k,json.dumps(v,ensure_ascii=False))
    print('   計',json.dumps(j['fam'],ensure_ascii=False))
