# findings.md を、手書きの本文（head.md）と生の出力（ana.txt / brk_B.txt / surv_B.txt など）から組み立てる
P='$S/p2'
s=open(P+'/head.md').read()
s+='\n\n## 付録A：全走行の表（raw/ana.txt をそのまま）\n```\n'+open(P+'/raw/ana.txt').read()+'```\n'
s+='\n## 付録B：体力の出入り（摂動Bの k=11〜15。raw/brk_B.txt をそのまま）\n```\n'+open(P+'/raw/brk_B.txt').read()+'```\n'
s+='\n## 付録C：始めからいた山の民の死亡・生存の比較（raw/surv_B.txt）\n```\n'+open(P+'/raw/surv_B.txt').read()+'```\n'
s+='\n## 付録D：指紋の照合（raw/fp_check.txt）\n```\n'+open(P+'/raw/fp_check.txt').read()+'```\n'
s+='\n## 付録E：砂絵を描こうとした回数（raw/cnt_sand.txt）\n```\n'+open(P+'/raw/cnt_sand.txt').read()+'```\n## 付録F：蓄積ありなしの最初のずれ（raw/trace_k13.txt）\n```\n'+open(P+'/raw/trace_k13.txt').read()+'```\n'
open(P+'/findings.md','w').write(s)
