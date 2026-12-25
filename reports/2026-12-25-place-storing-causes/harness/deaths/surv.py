# 摂動B（k=11〜15）だけで、始めからいた山の民（born==0）を死亡／生存に分け、1人×240拍あたりの出入りと回数を出す
import json,statistics as st
R='$S/p2/raw'
cats=['AgentMotion','AgentBehavior:57','AgentBehavior:102','RecordedMedia','expo:cold','expo:storm','cap','victim','walk:mul','walk:brace','wound','clothing_make','Vegetation','n:blocked','n:detourTick']
def key(c,old):
    m={'AgentMotion':['AgentMotion:214' if old else 'AgentMotion:237'],'cap':['NativeMetabolism:335' if old else 'NativeMetabolism:343'],'victim':['WorldProcesses:291' if old else 'WorldProcesses:292'],'clothing_make':['Exposure:422' if old else 'Exposure:447'],'RecordedMedia':['RecordedMedia:240'],'Vegetation':['Vegetation:72'],'wound':['WorldAgent:679','WorldAgent:692'] if old else ['WorldAgent:684','WorldAgent:697']}
    return m.get(c,[c])
for g in ('old','new'):
    D=[];A=[]
    for k in range(11,16):
        try: dd=open(f'{R}/{g}_1001_k{k}.deaths.jsonl'); aa=open(f'{R}/{g}_1001_k{k}.alive.jsonl')
        except FileNotFoundError: continue
        D+=[x for x in map(json.loads,dd)]; A+=[json.loads(l) for l in aa if l.strip()]
    for name,S,all_ in (('死亡',[x for x in D if x['born']==0],D),('生存',[x for x in A if x['born']==0],A)):
        beats=sum(x['tick']-x['born'] for x in S)
        print(f'== {g} {name}: n={len(S)}（全員では{len(all_)}） 生きた拍の平均 {beats/len(S):.0f}')
        for c in cats:
            v=sum(x['life'].get(k_,0) for x in S for k_ in key(c,g=='old'))
            print(f'   {c:18s} /240拍 {v/beats*240:9.3f}   1人あたり累計 {v/len(S):9.2f}')
        print('   砂絵の回数/人 %.2f、体力の平均(終わり) %.1f'%(st.mean(-x['life'].get('RecordedMedia:240',0)/25 for x in S), st.mean(x['energy'] for x in S)))
