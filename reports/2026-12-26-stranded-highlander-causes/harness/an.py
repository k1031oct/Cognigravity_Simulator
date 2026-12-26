import csv,sys,collections as C
S=sys.argv[1]
for t in ['old1148','new1148','new4242','new1000']:
    rows=[r for r in csv.DictReader(open(f'{S}/out/{t}.days.pocket.csv'))]; last=max(int(r['day']) for r in rows)
    print('=====',t,'day',last)
    by=C.defaultdict(list)
    for r in rows: by[r['id']].append(r)
    for sp in ('highlander','abyssal'):
        ev=[(i,v) for i,v in by.items() if v[0]['species']==sp and any(int(r['pocket'])>0 for r in v)]
        allv=[v for v in by.values() if v[0]['species']==sp]
        esc=dead=stay=0; reb=C.Counter(); lens=[]
        for i,v in ev:
            f=next(k for k,r in enumerate(v) if int(r['pocket'])>0); w=v[f:]
            out=any(int(r['pocket'])==0 for r in w); died=int(v[-1]['day'])<last
            esc+=out; dead+=(died and not out); stay+=(not died and not out); lens.append(len(w)); reb[v[-1]['rebel']]+=1
        print(sp,'見た人',len(allv),'囲いに居た',len(ev),'後で囲いの外',esc,'囲いで死',dead,'まだ囲い',stay,'最後の反抗',dict(reb))
    d=[r for r in rows if int(r['day'])==last and r['species']=='highlander']
    print('生存山の民',len(d),'囲い',sum(int(r['pocket'])>0 for r in d))
    # freeze: 直近5日の体力の幅<=3 & 移動の幅<=300m
    for sp in ('highlander','abyssal','human'):
        fr=[]
        for i,v in by.items():
            if v[0]['species']!=sp or int(v[-1]['day'])<last or len(v)<5: continue
            w=v[-5:]
            if max(float(r['emax']) for r in w)-min(float(r['emin']) for r in w)<=3 and max(float(r['span_m']) for r in w)<=300: fr.append(i)
        n=sum(1 for v in by.values() if v[0]['species']==sp and int(v[-1]['day'])==last)
        print(' 動かず張り付き5日',sp,len(fr),'/',n, 'うち囲い',sum(int(by[i][-1]['pocket'])>0 for i in fr), '反抗',sum(by[i][-1]['rebel']=='1' for i in fr))
    if len(d)<=40:
        for r in d: print('  ',r['id'],'reb'+r['rebel'],r['cycle'],'p'+r['partner'],'(%s,%s)'%(r['x'],r['y']),'b'+r['band'],r['energy']+'/'+r['cap'],'min',r['emin'],'path',r['path_m'],'span',r['span_m'],'det',r['detourBeats'],'pocket',r['pocket'],r['intent'][:22])
