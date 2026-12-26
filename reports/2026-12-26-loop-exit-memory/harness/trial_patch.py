import sys
p=sys.argv[1]+'/src/engine/space/Barriers.ts'; s=open(p).read()
def r(a,b):
    global s
    assert s.count(a)==1,a; s=s.replace(a,b)
r("  looped: boolean;\n}","  looped: boolean;\n  left: number[];\n}")
r("loopHand: 1 | 0 | -1 = 0): Detour","loopHand: 1 | 0 | -1 = 0, left: number[] = []): Detour")
r("exit: -1, looped: false }","exit: -1, looped: false, left }")
r("  let best = Infinity;\n","  let best = Infinity;\n  d.exit = -1;\n")
r("    const c = centreOf(cell);\n    const dist","    if (d.left.includes(cell)) continue;\n    const c = centreOf(cell);\n    const dist")
r("  // やめる升へ着く前に","  if (d.exit < 0) { const f=(globalThis as any).__v?.full; if (f==='forget') { for (const q of d.trail.slice(from)) { const k=d.left.indexOf(Math.floor(q/4)); if(k>=0) d.left.splice(k,1);} d.trail.splice(0, d.trail.length, ...d.trail.slice(from)); return noticeLoop(d);} if (f==='swap'&&!(d as any).sw) { (d as any).sw=1; d.hand = d.hand===1?-1:1; d.dir=(d.dir+2)%4; turn(placeMapsOf(activeGeography()).shut,d); d.trail=[d.cell*4+d.dir]; return; } }\n  // やめる升へ着く前に")
r("      d.looped = true;\n","      d.looped = true;\n      d.left.push(cell);\n")
r("    d.hitD = Math.max(d.hitD, dist);\n","    d.hitD = Math.max(d.hitD, dist);\n    if ((globalThis as any).__v?.clear) d.left.length = 0;\n")
open(p,'w').write(s)
