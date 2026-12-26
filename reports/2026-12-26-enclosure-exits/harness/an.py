import json
for s in ('1148','1000','4242'):
  for t in ('base','impl'):
    j=json.load(open(f'out/{t}/n{s}.json')); P=j['people']; H=[p for p in P if p['sp']=='highlander']
    F=[p for p in H if p['founder']]; N=[p for p in H if not p['founder']]
    f=lambda L,c:sum(1 for p in L if c(p))
    print(s,t,f"創世山{len(F)} 始まり岩壁{f(F,lambda p:p['startMask']&1)} 始まり囲い{f(F,lambda p:p['startMask']&2)} 囲いに触れた{f(F,lambda p:p['enc']>0)} 連続1日以上{f(F,lambda p:p['maxRun']>=240)} 残り{f(F,lambda p:p['alive'])} | 後から{len(N)} 始まり避ける升{f(N,lambda p:p['startMask']>0)} 連続1日以上{f(N,lambda p:p['maxRun']>=240)} 残り{f(N,lambda p:p['alive'])}")
    R=[p for p in H if p['rebel']>0]
    print('   反抗',len(R),'稜線の拍',sum(p['ridge'] for p in R),'うちstranded',sum(p['strandedRidge'] for p in R),'着けないと知った人',{k:f([p for p in P if p['sp']==k],lambda p:p['noWay']>0) for k in('highlander','abyssal')},'loops',j['stats'].get('loopsLeft'), '海の避ける升始まり',f([p for p in P if p['sp']=='abyssal'],lambda p:p['startMask']>0))
    if t=='base': print('   捕まった創世', [(p['id'],p['startMask'],p['maxRun'],p['alive']) for p in F if p['maxRun']>=240])
    if t=='impl': print('   連続1日以上', [(p['id'],p['startMask'],p['maxRun'],p['alive'],p['founder']) for p in H if p['maxRun']>=240])
