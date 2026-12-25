import json,sys,statistics as st,glob,os,collections
sys.path.insert(0,os.path.dirname(__file__)) if False else None
R='$S/p2/raw'
def days(l): return [json.loads(x) for x in open(f'{R}/{l}.txt') if x.startswith('{')]
def dead(l): return [json.loads(x) for x in open(f'{R}/{l}.deaths.jsonl')]
def done(l): return os.path.exists(f'{R}/{l}.txt') and 'done' in open(f'{R}/{l}.txt').read()
def med(v): return st.median(v) if v else float('nan')
def mean(v): return st.mean(v) if v else float('nan')
groups=sys.argv[1:]  # 例: old_1001 new_1001
G={}
for g in groups:
    labs=[os.path.basename(p)[:-4] for p in sorted(glob.glob(f'{R}/{g}_k*.txt'))]
    labs=[l for l in labs if done(l) and int(l.rsplit('k',1)[1])>=int(os.environ.get('KMIN','0'))]
    G[g]=labs
    print(f'# {g}: 走行 {len(labs)} 本 {labs}')
# 1) 全体の収支（山の民 全員、1人×1日あたり）
cats=set()
F={}
for g,labs in G.items():
    tot=collections.Counter(); hb=0
    for l in labs:
        for d in days(l):
            tot.update(d['totals']); hb+=d['hBeats']
    F[g]=(tot,hb); cats|=set(tot)
# 1拍=6分, 1日=240拍
print('\n## 山の民全員の体力の出入り（1人×1日=240拍あたり。n:は回数）')
print('cat | '+' | '.join(G))
for c in sorted(cats,key=lambda c:-max(abs(F[g][0][c]/F[g][1]) for g in G)):
    print(c,'|',' | '.join(f'{F[g][0][c]/F[g][1]*240:.3f}' for g in G))
print('人×拍 |',' | '.join(str(F[g][1]) for g in G))
# 2) 死者
print('\n## 死者（走行あたり平均の人数と内訳）')
for g,labs in G.items():
    D=[x for l in labs for x in dead(l)]; n=len(labs)
    print(f'\n### {g}: 死者 {len(D)} 人（{len(D)/n:.1f}/走行）')
    cc=collections.Counter(x['cause']+('+threat' if x['threatRecent'] else '') for x in D)
    print('死因',{k:round(v/n,1) for k,v in cc.items()})
    print('帯',{k:round(v/n,1) for k,v in sorted(collections.Counter(x['band'] for x in D).items())})
    print('意図 上位',[(k,round(v/n,1)) for k,v in collections.Counter(x['intent'] for x in D).most_common(6)])
    E=[x for x in D if x['cause']=='energy']
    for name,S in (('体力切れ',E),('寿命',[x for x in D if x['cause']=='age'])):
        if not S: continue
        print(f"{name} n={len(S)} ({len(S)/n:.1f}/走行): 年齢中央 {med([x['age'] for x in S]):.0f} 寿命比中央 {med([x['age']/x['maxAge'] for x in S]):.2f} 標高中央 {med([x['elev'] for x in S]):.0f}m 満腹中央 {med([x['satiety'] for x in S]):.1f} 住まいまで中央 {med([x['dHomeM'] for x in S]):.0f}m 伝い歩き中に死亡 {sum(x['detour'] for x in S)/len(S):.2f} 伴侶あり {sum(x['partner'] for x in S)/len(S):.2f} 生まれが走行中 {sum(x['born']>0 for x in S)/len(S):.2f}")
        for key in ('lastDay','life'):
            keys=set()
            for x in S: keys|=set(x[key])
            print(f'  {key} の平均:',', '.join(f'{k} {mean([x[key].get(k,0) for x in S]):.2f}' for k in sorted(keys,key=lambda k:-abs(mean([x[key].get(k,0) for x in S]))) if abs(mean([x[key].get(k,0) for x in S]))>=0.3))
    print('残差の絶対値の最大',max((abs(x['residual']) for x in D),default=0))
