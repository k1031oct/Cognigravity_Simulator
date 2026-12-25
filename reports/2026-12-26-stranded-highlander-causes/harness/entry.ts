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
import { ELEMENTS } from '../src/data/landforms';
const v2 = placeMapsOf(g).volcano; const cliff = (i: number): boolean => String((ELEMENTS as readonly string[])[g.element[i]]) === 'cliff'; const lava = (i: number): boolean => v2.lava[i] === 1;
const big2 = size.indexOf(size.reduce((a, b) => Math.max(a, b), 0));
const pk = (i: number): boolean => !out[comp[i]] && size[comp[i]] < 1000;
let ent: Record<string, number> = {}; let cap4 = 0; const four = new Set<number>();
for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const w = nx(i, k); if (w >= 0 && comp[w] !== comp[i] && pk(w)) { const n = cliff(i) ? '岩壁から' : lava(i) ? '溶岩から' : 'ほか'; ent[n] = (ent[n] ?? 0) + 1; } }
const closed = new Set<number>(); for (let i = 0; i < N; i++) if (pk(i) && !inn[comp[i]]) closed.add(comp[i]);
const s = newEngine(seed).getState(); useGeography(seed); const start: Record<string, string[]> = { 岩壁: [], 囲い: [], 囲いへ入りうる: [] };
for (const sp of ['highlander', 'abyssal']) for (const a of s.agents.filter((x) => x.species === sp)) { const i = Math.floor(a.y * GEO_PER_Y) * C + Math.floor(a.x * GEO_PER_X); const t = (sp === 'highlander' ? 'H' : 'A') + a.id; if (cliff(i)) start.岩壁.push(t); if (pk(i)) start.囲い.push(t); 
  else { const seen = new Set([i]); const q = [i]; for (let h = 0; h < q.length && h < 3000; h++) { if (pk(q[h])) { start.囲いへ入りうる.push(t); break; } if (comp[q[h]] === big2) continue; for (let k = 0; k < 4; k++) { const w = nx(q[h], k); if (w >= 0 && !seen.has(w)) { seen.add(w); q.push(w); } } } } }
console.log(`seed ${seed} 囲いへ入る辺`, ent, `入口も出口もない成分${closed.size}`); console.log(' 創世の民の始まりの升：', Object.entries(start).map(([k, l]) => `${k} ${l.length}人[${l.join(' ')}]`).join('／'));
