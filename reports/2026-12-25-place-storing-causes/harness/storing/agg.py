import json
for seed in (1001,1000):
    D=json.load(open(f'$S/p1/nat_{seed}.json'))
    R=D['recs']; end=D['tick']
    for lim,name in ((1440,'6日まで'),(2400,'10日まで')):
        S=[r for r in R if r['formed']<=lim]
        T=[(r,t) for r in S for t in r['trips'] if t['start']<=lim]
        def c(f): return sum(1 for x in S if f(x))
        print(seed,name,'組',len(S),'拠点が海の食べる段',c(lambda r:r['atForm']['seaFeedHere']),'陸',c(lambda r:not r['atForm']['seaFeedHere']),
          '| 線を割った組',c(lambda r:r['belowFirst']>=0 and r['belowFirst']<=lim),'(陸',c(lambda r:not r['atForm']['seaFeedHere'] and 0<=r['belowFirst']<=lim),')',
          '| 往復',len(T),'reached',sum(1 for r,t in T if 0<=t['reached']<=lim),'fed',sum(1 for r,t in T if 0<=t['fed']<=lim),'gather',sum(1 for r,t in T if 0<=t['gather']<=lim),'full',sum(1 for r,t in T if 0<=t['full']<=lim),'put',sum(1 for r,t in T if 0<=t['put']<=lim),'holdLost',sum(1 for r,t in T if 0<=t['holdLost']<=lim))
    put=[t['put']-t['start'] for r in R for t in r['trips'] if t['put']>=0]
    car=[t['put']-t['full'] for r in R for t in r['trips'] if t['put']>=0]
    if put: print(' 往復開始→置く 拍 min/中央/max',min(put),sorted(put)[len(put)//2],max(put),'運び始め→置く',min(car),sorted(car)[len(car)//2],max(car))
    sea=[r for r in R if r['atForm']['seaFeedHere']]; land=[r for r in R if not r['atForm']['seaFeedHere']]
    for n,g in (('海',sea),('陸',land)):
        if not g: continue
        print(' ',n,len(g),'組 lineOut塞がれ',sum(r['atForm']['lineOut'] for r in g),'cliff',sum(r['atForm']['cliff'] for r in g),'elev',sorted(r['atForm']['elev'] for r in g),'相手との距離',sorted(r['atForm']['partnerD'] for r in g))
        print('   cycle', {k:sum(1 for r in g if r['atForm']['cycle']==k) for k in set(r['atForm']['cycle'] for r in g)}, '相手のgenesis',{k:sum(1 for r in g if r['atForm']['partnerGenesis']==k) for k in set(str(r['atForm']['partnerGenesis']) for r in g)})
    print(' 終わり方',{k:sum(1 for r in R if (r['endWhy'] or '継続')==k) for k in set(r['endWhy'] or '継続' for r in R)})
