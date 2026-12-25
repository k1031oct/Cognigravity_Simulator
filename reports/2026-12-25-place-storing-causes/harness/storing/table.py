import json,sys
for seed in (1001,1000):
    D=json.load(open(f'$S/p1/nat_{seed}.json'))
    end=D['tick']
    print(f'## seed {seed} (end tick {end})')
    for r in D['recs']:
        a=r['atForm']
        tr=r['trips']
        print(f"#{r['id']} p={r['partnerSp']}#{r['partner']} day{r['formedDay']} t{r['formed']} beats{r['beats']} end={r['endWhy'] or '継続'} | bond cliff={a['cliff']} elem={a['elem']} elev={a['elev']} seaHere={a['seaFeedHere']} straight={a.get('straight')} out={a.get('outPath')} back={a.get('backPathTo60m')} inCell={a.get('reachIn')} lineOut={a.get('lineOut')} moved={len(r['bondMoved'])} | form sat{a['sat']} e{a['e']} {a['genesis']} | below{r['below']}(first+{r['belowFirst']-r['formed'] if r['belowFirst']>=0 else '-'}) minS{r['minSat']} minE{r['minE']} detourB{r['detourBeats']} maxD{r['maxDBond']} puts{r['puts']}")
        if r['belowNoForage']: print('    belowNoForage', r['belowNoForage'])
        for t in tr:
            x=f"    trip +{t['start']-r['formed']} {t['reason']} dStart{t['dStart']} reached{'+%d'%(t['reached']-t['start']) if t['reached']>=0 else '-'} fed{'+%d'%(t['fed']-t['start']) if t['fed']>=0 else '-'} gather{'+%d'%(t['gather']-t['start']) if t['gather']>=0 else '-'} full{'+%d'%(t['full']-t['start']) if t['full']>=0 else '-'} units{t['units']} dG{t['dGather']} held0={t['held0']} put{'+%d'%(t['put']-t['start']) if t['put']>=0 else '-'} holdLost{'+%d'%(t['holdLost']-t['start']) if t['holdLost']>=0 else '-'} carryB{t['carryBeats']} minD{t['minDCarry'] if t['minDCarry']<1e8 else '-'} detB{t['carryDetourBeats']} maxD{t['maxD']} end={t['endWhy'] or '途中'}(+{t['end']-t['start'] if t['end']>=0 else '-'})"
            if t['end']<0 or t['fed']<0 or (t['full']>=0 and t['put']<0): x+=f" last={t['last']}"
            if t.get('path'): x+=f" 帰路={t['path'].get('backPathTo60m')}(直線{t['path'].get('straight')},lineHit{t['path'].get('lineBack')})"
            print(x)
