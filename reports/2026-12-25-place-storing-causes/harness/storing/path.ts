// 運び始めてから Tick ごとの跡（拠点の周りの壁の図・拠点からの距離・60m 以内にいた Tick と拍の区切り）
import { candidates } from './scene';
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import { useGeography, activeGeography, geoIndex } from '../../src/models/Geography';
import { placeMapsOf } from '../../src/models/geo/PlaceMaps';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y } from '../../src/models/geo/GeoGrid';
declare const process: { argv: string[] };
const seed = Number(process.argv[2]);
const base = candidates(seed)[Number(process.argv[3] ?? 0)];
const until = Number(process.argv[4] ?? 400);
const engine = newEngine(seed); const state = engine.getState(); useGeography(seed);
const M = state.scale.sizeM;
stepBeat(engine);
const hi = state.agents.find((a) => a.species === 'highlander')!;
const ab = state.agents.find((a) => a.species === 'abyssal')!;
const prep = (a: any, p: any): void => {
  Object.assign(a, { x: base.x, y: base.y, vx: 0, vy: 0, partnerId: p.id, bondX: base.x, bondY: base.y, bondSet: true, energy: 90, satiety: 90, noise: 0, etherealness: 0, saltLevel: 0, genesis: 'climbed', isRebel: false, job: null, task: null, forage: null, homeward: null, cycleState: 'home', ridgeReturnStart: -1, basePlan: null, dwelling: null, cooldown: 99999, gestationTimer: 0 });
  a.age = Math.floor(a.maxAge * 0.4);
  for (const k of Object.keys(a.larder.food)) a.larder.food[k] = 0;
};
prep(hi, ab); prep(ab, hi); ab.satiety = 25;
const visits = new Map<number, number>();
const dist = (x: number, y: number): number => Math.hypot(x - base.x, y - base.y) * M;
let in60 = 0, ticks = 0, beatIn60 = 0, beats = 0, minTick = Infinity, speedMax = 0, sumStep = 0;
const perBeat: string[] = [];
for (let t = 0; t < until; t++) {
  state.agents = [hi, ab]; state.agentGrid = null; state.threats = [];
  hi.satiety = Math.max(hi.satiety, 80);
  const from = state.tick; let lo = Infinity, hiD = 0, walked = 0, n = 0;
  while (state.tick === from) {
    const px = ab.x, py = ab.y;
    engine.step(); n++;
    const carrying = !!(ab as any).storeHaul?.full;
    if (carrying) {
      const d = dist(ab.x, ab.y);
      ticks++; if (d <= 60) in60++;
      minTick = Math.min(minTick, d); lo = Math.min(lo, d); hiD = Math.max(hiD, d);
      const step = Math.hypot(ab.x - px, ab.y - py) * M; walked += step;
      visits.set(geoIndex(ab.x, ab.y), (visits.get(geoIndex(ab.x, ab.y)) ?? 0) + 1);
    }
  }
  if ((ab as any).storeHaul?.full && lo < Infinity) {
    beats++; if (dist(ab.x, ab.y) <= 60) beatIn60++;
    perBeat.push(`${t} 拍内の拠点距離 ${lo.toFixed(0)}..${hiD.toFixed(0)} m 歩いた ${walked.toFixed(0)} m 拍末 ${dist(ab.x, ab.y).toFixed(0)} Tick数 ${n}`);
  }
}
console.log(`運搬中の Tick ${ticks} うち拠点60m以内 ${in60}（最短 ${minTick.toFixed(1)} m）／拍末 ${beats} うち60m以内 ${beatIn60}`);
// 図：拠点の周り（地理の升）。壁は升の間の | と - 、B=拠点、o=運搬中に通った升
const shut = placeMapsOf(activeGeography()).shut;
const bi = geoIndex(base.x, base.y); const bc = bi % GEO_COLS, br = Math.floor(bi / GEO_COLS);
const R = 9;
console.log(`拠点の升 ${bc},${br} 升の大きさ ${(M / GEO_PER_X).toFixed(1)}×${(M / GEO_PER_Y).toFixed(1)} m  図は東が右・南が下。|,- は両向きまたは片向きに塞がれた辺（>,<,v,^ は片向きにだけ塞がれる：矢の向きへ出られない）`);
const lvl = activeGeography().elevation;
const wallE = (i: number): string => { const a = (shut[i] & 1) !== 0, b = (shut[i + 1] & 2) !== 0; return a && b ? '|' : a ? '>' : b ? '<' : ' '; };
const wallS = (i: number): string => { const a = (shut[i] & 4) !== 0, b = (shut[i + GEO_COLS] & 8) !== 0; return a && b ? '-' : a ? 'v' : b ? '^' : ' '; };
for (let r = br - R; r <= br + R; r++) {
  let l1 = '', l2 = '';
  for (let c = bc - R; c <= bc + R; c++) {
    const i = r * GEO_COLS + c;
    const mark = i === bi ? 'B' : visits.has(i) ? 'o' : '.';
    l1 += mark + wallE(i); l2 += wallS(i) + ' ';
  }
  console.log(l1); console.log(l2);
}
console.log('標高（m、拠点の周り ±4 升）');
for (let r = br - 4; r <= br + 4; r++) { let l = ''; for (let c = bc - 4; c <= bc + 4; c++) l += lvl[r * GEO_COLS + c].toFixed(0).padStart(5); console.log(l); }
console.log(perBeat.join('\n'));
