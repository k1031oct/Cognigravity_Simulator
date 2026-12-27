import json,sys
for v in sys.argv[1:]:
    R=[json.loads(l) for l in open(f'{v}_agents.jsonl')]
    d=[r for r in R if r['cause'] and '濁り' in r['cause']]
    al=[r for r in R if r['cause'] is None]
    print(v,'人',len(R),'死',{c:sum(r['cause']==c for r in R) for c in {r['cause'] for r in R}},'94超',sum(r['firstNoise94'] is not None for r in R),'反抗した',sum(r['rebelTick'] is not None for r in R),
     '伴侶を得た',sum(r['firstPartnerTick'] is not None for r in R),'新しい個体',sum(r['firstSeen']>0 for r in R),'同期',sum(r['syncedBeats'] for r in R),'受け取り',sum(r['crystalReceipts'] for r in R))
    print('  終了時 平均濁り %.1f 食料 %.1f 体力 %.1f'%tuple(sum(r[k] for r in al)/len(al) for k in('finalNoise','satiety','energy')),'最後に死んだ拍',[r['deathTick'] for r in d])
