#!/usr/bin/env python3
"""測定用の複製の src だけを書き換える：体力を書く文を __W(個体, '関数@ファイル', () => { 元の文 }) に包む（値・順序・乱数は同じ）。使い方：deaths_instrument.py <worktree>"""
import os, re, sys
root = sys.argv[1]
assert os.path.basename(root).startswith('deaths_')
PAT = re.compile(r'(?<![\w.])((?:\w+\.)*\w+)\.energy\s*([-+*]?=)(?!=)\s*([^;]*);')
FN = re.compile(r'^(?:export )?(?:async )?function (\w+)|^  (?:public |private |protected )?(\w+)\([^;]*$|^export const (\w+) = ')
n = 0
for d, _, files in os.walk(os.path.join(root, 'src')):
    for f in files:
        if not f.endswith('.ts') or 'render' in d:
            continue
        p = os.path.join(d, f)
        lines = open(p).read().split('\n')
        fn, changed = '?', False
        for i, line in enumerate(lines):
            m = FN.match(line)
            if m:
                fn = next(g for g in m.groups() if g)
            if line.lstrip().startswith(('//', '*', '/*')):
                continue
            new, k = PAT.subn(lambda m: f"(globalThis as any).__W({m[1]}, '{fn}@{f}', () => {{ {m[0]} }});", line)
            if k:
                lines[i] = new
                n += k
                changed = True
        if changed:
            open(p, 'w').write('\n'.join(lines))
print(root, 'wrapped', n)
