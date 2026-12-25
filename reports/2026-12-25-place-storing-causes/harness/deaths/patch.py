import re,sys,os
root=sys.argv[1]; new=sys.argv[2]=='new'
def sub(f,a,b,cnt=1):
    p=os.path.join(root,'src',f); s=open(p).read()
    assert s.count(a)==cnt,(f,a,s.count(a))
    open(p,'w').write(s.replace(a,b))
E="(globalThis as any).__E"
OFF="(globalThis as any).__OFF"
# special sites first
if new:
    sub('engine/space/SpatialMovement.ts',"""    const brace = CLIMB_WEIGHT[a.species] * Math.max(0, -grade - BARRIER.steepDown);
    const fatigue = FATIGUE * (Math.max(0, 1 / mul - 1) + brace);
    a.energy -= fatigue * dtBeats;
""",f"""    const brace = {OFF}?.has('brace') ? 0 : CLIMB_WEIGHT[a.species] * Math.max(0, -grade - BARRIER.steepDown);
    const fatigue = FATIGUE * (Math.max(0, 1 / mul - 1) + brace);
    a.energy -= fatigue * dtBeats;
    if (dtBeats > 0) {{
      const m = FATIGUE * Math.max(0, 1 / mul - 1) * dtBeats;
      {E}(a, 'walk:mul', -m); {E}(a, 'walk:brace', -FATIGUE * brace * dtBeats);
      const mistF = 1 - 0.2 * Math.max(0, s.mist - THICK_MIST), headF = 1 - 0.15 * Math.min(1, head), g = gradeDrag(a, grade);
      const part = (f: number) => m - FATIGUE * Math.max(0, f / mul - 1) * dtBeats;
      {E}(a, 'info:mist', -part(mistF)); {E}(a, 'info:wind', -part(headF)); {E}(a, 'info:grade', -part(1 / g)); {E}(a, 'info:load', -part(1 / load)); {E}(a, 'info:medium', -part(1 / dragOf(state, a)));
    }}
""")
else:
    sub('engine/space/SpatialMovement.ts',"""    a.energy -= fatigue * dtBeats;
""",f"""    a.energy -= fatigue * dtBeats;
    if (dtBeats > 0) {{
      const m = fatigue * dtBeats;
      {E}(a, 'walk:mul', -m);
      const mistF = 1 - 0.2 * Math.max(0, s.mist - THICK_MIST), headF = 1 - 0.15 * Math.min(1, head), g = gradeDrag(a, grade);
      const part = (f: number) => m - FATIGUE * Math.max(0, f / mul - 1) * dtBeats;
      {E}(a, 'info:mist', -part(mistF)); {E}(a, 'info:wind', -part(headF)); {E}(a, 'info:grade', -part(1 / g)); {E}(a, 'info:load', -part(1 / load)); {E}(a, 'info:medium', -part(1 / dragOf(state, a)));
    }}
""")
if new:
    sub('engine/Exposure.ts',"""    a.energy -= damage;
""",f"""    a.energy -= damage;
    {E}(a, 'expo:storm', -EXPOSURE_DAMAGE * storm * EXPOSURE_INTERVAL); {E}(a, 'expo:cold', -(damage - EXPOSURE_DAMAGE * storm * EXPOSURE_INTERVAL));
""")
    sub('engine/Exposure.ts',"""export function stormExposure(state: SimulationWorldState, a: WorldAgent): number {
""",f"""export function stormExposure(state: SimulationWorldState, a: WorldAgent): number {{
  if ({OFF}?.has('storm')) return 0;
""")
    sub('engine/Exposure.ts',"const shift = a.spatial.sensed ? airOf(state, a).shift : 0;",f"const shift = {OFF}?.has('shift') ? 0 : a.spatial.sensed ? airOf(state, a).shift : 0;")
    sub('models/AgentMotion.ts',"const to = walkTo(from.x, from.y, clampWorld(raw.x, 0.04), clampWorld(raw.y, 0.04));",
      f"const to = {OFF}?.has('walk') ? {{ x: clampWorld(raw.x, 0.04), y: clampWorld(raw.y, 0.04), hit: false }} : walkTo(from.x, from.y, clampWorld(raw.x, 0.04), clampWorld(raw.y, 0.04));\n  if (to.hit) {E}(agent, 'n:blocked', 1);\n  if (agent.detour) {E}(agent, 'n:detourTick', 1);")
    sub('engine/ParkedMotion.ts',"const to = walkTo(from.x, from.y, clampWorld(x, 0.04), clampWorld(y, 0.04));",
      f"const to = {OFF}?.has('walk') ? {{ x: clampWorld(x, 0.04), y: clampWorld(y, 0.04), hit: false }} : walkTo(from.x, from.y, clampWorld(x, 0.04), clampWorld(y, 0.04));")
    sub('engine/PlaceStoring.ts',"""  if (!a.bondSet || a.spatial.trapped) return false;
""",f"""  if ({OFF}?.has('store')) return false;
  if (!a.bondSet || a.spatial.trapped) return false;
""")
    sub('engine/PlaceStoring.ts',"""  if (want <= 1e-9) return 0;
""",f"""  if ({OFF}?.has('store')) return 0;
  if (want <= 1e-9) return 0;
""")
    sub('engine/PlaceStoring.ts',"""  if (!a.dwelling || a.storeHaul) return;
""",f"""  if ({OFF}?.has('store')) return;
  if (!a.dwelling || a.storeHaul) return;
""")
    sub('engine/PlaceStoring.ts',"""export function storeStep(state: SimulationWorldState, a: WorldAgent, short: () => number): Point2D | null {
""",f"""export function storeStep(state: SimulationWorldState, a: WorldAgent, short: () => number): Point2D | null {{
  if ({OFF}?.has('store')) return null;
""")
# generic: every other energy write
pat=re.compile(r"(?<![\w.])((?:\w+\.)?\w+)\.energy (\+=|-=|=) ([^;\n]+);")
n=0
for d,_,fs in os.walk(os.path.join(root,'src')):
    for f in fs:
        if not f.endswith('.ts'): continue
        p=os.path.join(d,f); lines=open(p).read().split('\n')
        for i,l in enumerate(lines):
            if l.strip().startswith(('//','*','/*')): continue
            if f=='Exposure.ts' and 'a.energy -= damage' in l: continue
            if f=='SpatialMovement.ts' and 'fatigue * dtBeats' in l: continue
            if 'rng.range' in l or 'memo.tire' in l: continue
            def rep(m):
                global n; n+=1
                v=m.group(1)
                return f"{{ const __b = {v}.energy; {m.group(0)} {E}({v}, '{f[:-3]}:{i+1}', {v}.energy - __b); }}"
            lines[i]=pat.sub(rep,l)
        open(p,'w').write('\n'.join(lines))
print('wrapped',n)
