import csv,sys,glob
for f in sorted(sys.argv[1:]):
  r=list(csv.DictReader(open(f)));F=lambda x,k:float(x[k] or 0)
  print('\n',f,'行',len(r),'最後',r[-1]['beat'],r[-1]['state_hash'],'残差',max(abs(F(x,'residual_b5')) for x in r),max(abs(F(x,'residual_b6')) for x in r),'不一致',r[-1]['attr_mismatch'])
  fd=lambda b:next((x['beat'] for x in r if x['dep_b%d'%b]==x['npatch_b%d'%b]),None)
  print('全枯渇',fd(5),fd(6),'人口最大',max(int(x['pop_abyssal']) for x in r),'比<.55初回',next((x['beat'] for x in r if (F(x,'bio_b5')+F(x,'bio_b6'))/(F(x,'cap_b5')+F(x,'cap_b6'))<.55),None))
  for x in r[::4]:
    print(x['beat'],x['pop_abyssal'],x['sat_mean'],*[round(100*F(x,'bio_b%d'%b)/F(x,'cap_b%d'%b)) for b in(5,6)],'dep',x['dep_b5'],x['dep_b6'],'山',x['pop_highlander'])
