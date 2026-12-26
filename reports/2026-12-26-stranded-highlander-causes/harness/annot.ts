
import { readFileSync, writeFileSync } from 'node:fs';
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
/** 1日ごとの表の位置に、囲い（外へ出る辺のない1000升未満の成分）の升の数を付ける（囲いでなければ 0） */
const f = process.argv[3]; const L = readFileSync(f, 'utf8').trim().split('\n'); void big;
writeFileSync(f.replace('.csv', '.pocket.csv'), L.map((l, n) => { if (n === 0) return l + ',pocket,comp'; const c = l.split(','); const i = Math.floor(+c[7] * GEO_PER_Y) * C + Math.floor(+c[6] * GEO_PER_X); const k = comp[i]; return `${l},${!out[k] && size[k] < 1000 ? size[k] : 0},${k}`; }).join('\n') + '\n');
