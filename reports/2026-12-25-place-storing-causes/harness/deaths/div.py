import json,glob,os,re
R='$S/p2/raw'
# 日末の位置を k0 と比べ、x か y が 1m 相当(座標 1/sizeM)より違う個体数／共通の個体数
for p in sorted(glob.glob(R+'/*.pos.json')):
    lab=os.path.basename(p)[:-9]; base=re.sub(r'_k\d+$','_k0',lab)
    if lab==base or not os.path.exists(f'{R}/{base}.pos.json'): continue
    a=json.load(open(p)); b=json.load(open(f'{R}/{base}.pos.json'))
    out=[]
    for da,db in zip(a,b):
        m={x[0]:x for x in db}; com=[x for x in da if x[0] in m]
        big=sum(abs(x[1]-m[x[0]][1])>1e-4 or abs(x[2]-m[x[0]][2])>1e-4 for x in com)
        anyd=sum(x[1]!=m[x[0]][1] or x[2]!=m[x[0]][2] for x in com)
        out.append(f'{big}/{anyd}/{len(com)}')
    print(lab,' '.join(out))
