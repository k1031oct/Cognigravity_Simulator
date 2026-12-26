import csv,sys,collections as C
S=sys.argv[1]
for t in ['old1148','new1148','new4242']:
    rows=list(csv.DictReader(open(f'{S}/out/{t}.days.pocket.csv'))); last=max(int(r['day']) for r in rows); by=C.defaultdict(list)
    for r in rows: by[r['id']].append(r)
    fr={}
    for i,v in by.items():
        w=v[-5:]
        if int(v[-1]['day'])==last and len(v)>=5 and max(float(r['emax']) for r in w)-min(float(r['emin']) for r in w)<=3 and max(float(r['span_m']) for r in w)<=300: fr[i]=v[-1]
    print('==',t,last)
    for i,r in fr.items():
        if r['species']=='highlander': print(i,'day0',by[i][0]['day'],'reb'+r['rebel'],r['cycle'],'p'+r['partner'],r['x'],r['y'],'b'+r['band'],r['energy']+'/'+r['cap'],'path',r['path_m'],'span',r['span_m'],'det',r['detourBeats'],'pk',r['pocket'],r['intent'][:24])
    print(C.Counter((r['species'],'reb'+r['rebel'],r['cycle'],'伴侶'+str(r['partner']!=''),'b'+r['band'],r['intent'][:22],'det'+str(int(r['detourBeats'])>120),'静止'+str(float(r['span_m'])<5),'e100'+str(float(r['energy'])>99)) for r in fr.values() if r['species']=='abyssal').most_common(8))
