import json,sys
D=json.load(open(sys.argv[1]))
print('day',D['day'],'pairs',len(D['recs']))
for r in D['recs']:
    f=r['atForm']
    print(r['id'],'t',r['formed'],f.get('elem'),f.get('elev'),'sea' if f['seaFeedHere'] else 'LAND','below',r['below'],r['belowFirst'],'det',r['detourBeats'],'puts',r['puts'],'end',r['end'],r['endWhy'],'trips',[(t['start'],t['reached'],t['fed'],t['full'],t['put'],t['endWhy']) for t in r['trips']])
