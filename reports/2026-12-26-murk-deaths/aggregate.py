import json
L=lambda f:[json.loads(x) for x in open(f)]
for r in ['before','after','before_meal','after_shed','after_blocks','after_room','before_feed','after_nohit']:
  X=L(f'{r}_1598_agents.jsonl')
  print(r,len(X),'murk',sum(bool(a['cause'] and '濁り' in a['cause']) for a in X),'94+',sum(a['firstNoise94'] is not None for a in X),'reb',sum(a['rebelTick'] is not None for a in X),'reb before94',sum(1 for a in X if a['firstNoise94'] and a['rebelTick'] and a['rebelTick']<a['firstNoise94']),'sheds',sum(a['sheds'] for a in X),'blocked',sum(a.get('blocked',0) for a in X),'sync',sum(a['syncedBeats'] for a in X),'sync/1000beat %.0f'%(1000*sum(a['syncedBeats'] for a in X)/sum(a['beats'] for a in X)),'b5beats',sum(a['beatsBand5'] for a in X))
B=L('after_blocks_1598_agents.jsonl')
V=[a for a in B if a['cause']]
print('13:blocked',sum(a['blocked'] for a in V),'sheds',sum(a['sheds'] for a in V))
for a in V: print(a['id'],a['deathTick'],a['firstNoise94'],a['blocked'],a['sheds'],a['syncedBeats'],sum(a['syncedFuneralByClass'].values()),a['beatsBand5'],a['eatingBeatsBand5'],round(a['gainBand5'],1),round(a['eatingGainBand5'],1),{k:v['pos']+v['neg'] for k,v in a['buckets'].items()})
# same individuals synced in 'before' at common tick
b={(a['id'],a['maxAge'],a['initialNoise']):a for a in L('before_1598_agents.jsonl')}
m=[(a,b[k]) for a in V if (k:=(a['id'],a['maxAge'],a['initialNoise'])) in b]
print('matched',len(m),'before starved',sum(bool(y['cause'] and '飢え' in y['cause']) for _,y in m),'survived',sum(y['cause'] is None for _,y in m))
