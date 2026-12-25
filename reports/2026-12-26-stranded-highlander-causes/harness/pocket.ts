/** 静的：通れる辺の強連結成分のうち、外へ出る辺のない小さい成分（入れるが出られない囲い）を数える */
import { newEngine } from './timescale/lib';
import { activeGeography, useGeography } from '../src/models/Geography';
import { GEO_COLS as C, GEO_PER_X, GEO_PER_Y, GEO_ROWS as R } from '../src/models/geo/GeoGrid';
import { placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../src/models/geo/PlaceMaps';
const seed = +process.argv[2]; newEngine(seed); useGeography(seed); const g = activeGeography(); const shut = placeMapsOf(g).shut; const N = C * R;
const nx = (i: number, k: number): number => { const c = i % C, r = (i / C) | 0; if (k === 0) return c + 1 < C && !(shut[i] & SHUT_E) ? i + 1 : -1; if (k === 1) return r + 1 < R && !(shut[i] & SHUT_S) ? i + C : -1; if (k === 2) return c > 0 && !(shut[i] & SHUT_W) ? i - 1 : -1; return r > 0 && !(shut[i] & SHUT_N) ? i - C : -1; };
const idx = new Int32Array(N).fill(-1), low = new Int32Array(N), comp = new Int32Array(N).fill(-1), it = new Uint8Array(N); const st: number[] = []; let t = 0, nc = 0; const size: number[] = [];
for (let s = 0; s < N; s++) { if (idx[s] >= 0) continue; const call = [s]; idx[s] = low[s] = t++; st.push(s);
  while (call.length) { const v = call[call.length - 1]; if (it[v] < 4) { const w = nx(v, it[v]++); if (w < 0) continue; if (idx[w] < 0) { idx[w] = low[w] = t++; st.push(w); call.push(w); } else if (comp[w] < 0) low[v] = Math.min(low[v], idx[w]); }
    else { call.pop(); if (call.length) { const p = call[call.length - 1]; low[p] = Math.min(low[p], low[v]); } if (low[v] === idx[v]) { let n = 0, w; do { w = st.pop()!; comp[w] = nc; n++; } while (w !== v); size[nc++] = n; } } } }
const out = new Uint8Array(nc), inn = new Uint8Array(nc); for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const w = nx(i, k); if (w >= 0 && comp[w] !== comp[i]) { out[comp[i]] = 1; inn[comp[w]] = 1; } }
const big = size.indexOf(size.reduce((a, b) => Math.max(a, b), 0));
const band: Record<string, { n: number; cells: number }> = {}; const first = new Map<number, number>(); let ridge = 0, ridgeP = 0;
for (let i = 0; i < N; i++) { const p = !out[comp[i]] && inn[comp[i]] && size[comp[i]] < 1000; if (g.band[i] <= 2) { ridge++; if (p) ridgeP++; } if (p) { const b = band[g.band[i]] ??= { n: 0, cells: 0 }; b.cells++; if (!first.has(comp[i])) { first.set(comp[i], i); b.n++; } } }
console.log(`seed ${seed} 升${N} 最大の成分${size[big]} 入れるが出られない囲い${first.size} 帯域別(囲いの数/升)`, Object.entries(band).map(([b, v]) => `帯${b}:${v.n}/${v.cells}`).join(' '), `稜線の升${ridge} うち囲い${ridgeP}`);
for (const p of process.argv.slice(3)) { const [n, x, y] = p.split(':'); const i = Math.floor(+y * GEO_PER_Y) * C + Math.floor(+x * GEO_PER_X); console.log(n, `囲い=${!out[comp[i]]} 成分の升${size[comp[i]]} 帯${g.band[i]}`); }
