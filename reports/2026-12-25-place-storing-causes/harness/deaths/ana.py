import json,glob,os,itertools,statistics as st,sys
R='$S/p2/raw'
def load(label):
    L=open(f'{R}/{label}.txt').read().split('\n')
    return [json.loads(l) for l in L if l.startswith('{')], 'done' in L
def runs(prefix,seed):
    out={}
    for p in sorted(glob.glob(f'{R}/{prefix}_{seed}_k*.txt')):
        lab=os.path.basename(p)[:-4]; d,done=load(lab)
        if done: out[int(lab.rsplit('k',1)[1])]=d
    return out
def perm(a,b):
    pool=a+b; n=len(a); obs=sum(b)/len(b)-sum(a)/len(a); c=t=0; g=0
    for idx in itertools.combinations(range(len(pool)),n):
        x=[pool[i] for i in idx]; y=[pool[i] for i in range(len(pool)) if i not in idx]
        d=sum(y)/len(y)-sum(x)/len(x); t+=1
        if abs(d)>=abs(obs)-1e-9:c+=1
        if d>=obs-1e-9:g+=1
    return obs,c/t,g/t,t
def uniq(r):
    seen={};dup=[]
    for k,d in sorted(r.items()):
        key=d[-1]['fp']  # 6日目の指紋が同じ走行は1本に数える
        if key in seen: dup.append((k,seen[key]))
        else: seen[key]=k
    return [k for k in seen.values()],dup
if __name__=='__main__':
    for seed in (1001,1000):
        V={}
        names=sorted({os.path.basename(p).rsplit(f'_{seed}_',1)[0] for p in glob.glob(f'{R}/*_{seed}_k*.txt')})
        for f in names:
            r=runs(f,seed)
            if not r: continue
            keep,dup=uniq(r)
            print(f'## {f} seed {seed}')
            print('k | 日ごとの山の民死亡 | 6日計 | 海6日 | 6日目人口(山/海) | 6日目指紋')
            for k,d in sorted(r.items()):
                note='' if k in keep else ' (重複：分布に入れない)'
                print(k,'|',','.join(str(x['hDay']) for x in d),'|',d[-1]['deaths']['highlander'],'|',d[-1]['deaths']['abyssal'],'|',d[-1]['pop']['highlander'],'/',d[-1]['pop']['abyssal'],'|',d[-1]['fp']+note)
            tot=[r[k][-1]['deaths']['highlander'] for k in sorted(keep)]
            V[f]=tot
            print('独立な n=%d 値 %s 平均 %.1f 標準偏差 %.1f 範囲 %d–%d'%(len(tot),tot,st.mean(tot),st.stdev(tot) if len(tot)>1 else 0,min(tot),max(tot)))
        pairs=[('old','new'),('old','nostore')]+[(b,f) for f in V if f.startswith('off-') and not f.startswith('off-sand') for b in ('new','old')]+[('off-sand-old','off-sand-new'),('old','off-sand-old'),('new','off-sand-new')]
        for a,b in pairs:
            if a in V and b in V and len(V[a])>1 and len(V[b])>1:
                o,p2,p1,n=perm(V[a],V[b]); U=sum((y>x)+0.5*(y==x) for x in V[a] for y in V[b])
                print(f'{b} − {a} (seed {seed}): 平均差 {o:.1f} 値の差の幅 {min(V[b])-max(V[a])}〜{max(V[b])-min(V[a])} 並べ替え両側p {p2:.4f} ({n}通り) U {U}/{len(V[a])*len(V[b])}')
