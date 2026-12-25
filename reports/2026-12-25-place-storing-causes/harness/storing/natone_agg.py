import json
S='$S/p1'
for m in ('same','none','nopull','nopull1600','none1600'):
    R=[json.loads(l) for l in open(S+f'/natone_1001_{m}.txt') if l.startswith('{')]
    for i in (217,119,116,274):
        B=[r for r in R if r['id']==i]
        live=[r for r in B if not r.get('gone')]
        if not live: print(m,i,'記録なし'); continue
        reached=[r['t'] for r in live if r['reached'] is not None and r['reached']>=0]
        dt=[r['dTarget'] for r in live if r['dTarget'] is not None]
        dp=sorted(r['dPartner'] for r in live if r['dPartner'] is not None)
        print(m,i,'拍',len(live),'t',live[0]['t'],'-',live[-1]['t'],'伝い中',sum(1 for r in live if r['det']),'違う升',len(set(r['cell'] for r in live)),'標高',min(r['elev'] for r in live),max(r['elev'] for r in live),'拠点から最大',max(r['dBond'] for r in live),'目標まで最小',min(dt),'reached',reached[:1],'相手距離中央',dp[len(dp)//2] if dp else None,'手の替わり',sum(1 for a,b in zip(live,live[1:]) if a['det'] and b['det'] and a['det'][0]!=b['det'][0]),'gone',[(r['t'],r['e'],r['noise']) for r in B if r.get('gone')])
        print('   最初',{k:live[0][k] for k in ('e','sat','dBond','dTarget','det','elev','intent')})
