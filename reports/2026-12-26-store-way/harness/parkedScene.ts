// 場面（順位）を、刻み1（step）と早送り（stepParked の既定 exact／近似 approx）で同じ拍数進め、指紋と置いた拍を比べる
import { candidates } from './scene';
import { newEngine, fingerprint } from '../timescale/lib';
import { useGeography } from '../../src/models/Geography';
import { PARKED_APPROX } from '../../src/engine/ParkedMotion';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
const cs = candidates(seed);
for (const k of process.argv[3].split(',').map(Number)) for (const mode of ['fine', 'exact', 'approx']) {
  const base = cs[k];
  const e = newEngine(seed);
  const s = e.getState();
  useGeography(seed);
  const go = (): void => { const t = s.tick; while (s.tick === t) mode === 'fine' ? e.step() : e.stepParked(Infinity, mode === 'approx' ? PARKED_APPROX : {}); };
  go();
  const hi: any = s.agents.find((a) => a.species === 'highlander')!;
  const ab: any = s.agents.find((a) => a.species === 'abyssal')!;
  for (const [a, p] of [[hi, ab], [ab, hi]]) {
    Object.assign(a, { x: base.x, y: base.y, vx: 0, vy: 0, partnerId: p.id, bondX: base.x, bondY: base.y, bondSet: true, energy: 90, satiety: 90, noise: 0, etherealness: 0, saltLevel: 0, genesis: 'climbed', isRebel: false, job: null, task: null, forage: null, homeward: null, cycleState: 'home', ridgeReturnStart: -1, basePlan: null, dwelling: null, cooldown: 99999, gestationTimer: 0 });
    a.age = Math.floor(a.maxAge * 0.4);
    for (const f of Object.keys(a.larder.food)) a.larder.food[f] = 0;
  }
  ab.satiety = 25;
  let put = -1;
  for (let t = 0; t < 165; t++) {
    s.agents = [hi, ab]; s.agentGrid = null; s.threats = [];
    hi.satiety = Math.max(hi.satiety, 80);
    go();
    if (put < 0 && s.space.stores.stats.puts.abyssal > 0) put = t;
  }
  console.log(JSON.stringify({ seed, rank: k, mode, put, putsOnWay: (s.space.stats as any).putsOnWay, loops: (s.space.stats as any).loopsLeft, detours: s.space.stats.detoursBegun, fp: fingerprint(s) }));
}
