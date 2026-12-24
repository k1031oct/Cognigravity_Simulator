/**
 * Venues の tick%40==23 の置き換え（2026-12-20 その4）の構造確認。**実走の事例ではない**（Tick・区画・施設を強制する）。
 * 実際の Venues.processVenues・noteActivity を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/venueOwnTimeStructureCheck.ts
 *  V. 世界の合図（tick%40==23）なしに、区画の薄れ・営んだ人の除外・区画の消滅・施設の消滅が、区画・施設・覚え自身の経過で進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { noteActivity, processVenues } from '../../src/engine/Venues';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import type { Venue } from '../../src/models/VenueTypes';
import { runBeats } from '../timescale/clock';
import { lifeBeats } from '../../src/data/timeScale';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const near = (x: number, y: number): boolean => Math.abs(x - y) < 1e-9;
const people = [...state.agents].sort((p, q) => p.id - q.id).slice(0, 3);
if (people.length < 3) throw new Error('個体が足りない（未検証）');
const [A, B, C] = people;
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const reset = (): void => {
  state.venues.venues = [];
  state.venues.cells = [];
};
/** 世界の tick%40==23 か（world=true）／外れたティック（false）へ、t 以降で最初に進める */
const tickFrom = (t: number, world: boolean): number => {
  while ((t % FOOD_DAY_TICKS === 23) !== world) t++;
  return t;
};
const SPOT = { x: 0.31, y: 0.42 };

// V1：ソース
{
  const v = src('src/engine/Venues.ts');
  const body = v.slice(v.indexOf('export function processVenues'), v.indexOf('export function syncFacilityFlags'));
  const gateAt = body.search(/state\.tick\s*%\s*FOOD_DAY_TICKS/);
  const cellsAt = body.indexOf('fadeCellsOwn(');
  const fadeAt = body.indexOf('fadeVenuesOwn(');
  const own = src('src/engine/VenueOwnTime.ts');
  const ownWorld = /state\.tick\s*%/.test(own.replace(/export function noteVenueOwn[\s\S]*?\n}\n/, ''));
  // 2026-12-20 その9：結晶化の見直し（tick%40==23）も外したので、processVenues に世界の tick%40 の判定は残らない
  const c = gateAt < 0 && cellsAt >= 0 && fadeAt > cellsAt && !/c\.n\s*\*=/.test(body) && !ownWorld;
  out.push(`V1. ソース：processVenues の区画の薄れ・除外・消滅（fadeCellsOwn）と施設の消滅（fadeVenuesOwn）は世界の tick%40 を読まず、VenueOwnTime は（測定の欄分け以外で）世界の tick%40 を読まない。processVenues に tick%40==23 の判定は残らない（結晶化は Venues.crystallizeBy へ。2026-12-20 その9） ${ok(c)}`);
}

// V2・V3：区画の薄れ（区画が作られてからの丸1生活日）
{
  reset();
  state.tick = tickFrom(1000, false) ;
  while (state.tick % FOOD_DAY_TICKS !== 5) state.tick++;
  const t0 = state.tick;
  noteActivity(state, 'shrine', A, SPOT.x, SPOT.y);
  const cell = state.venues.cells[0];
  cell.n = 4;
  cell.sx = 4 * SPOT.x;
  cell.sy = 4 * SPOT.y;
  state.tick = tickFrom(t0 + 1, true);
  processVenues(state);
  out.push(`V2. 区画を tick ${t0} に作り、世界の tick%${FOOD_DAY_TICKS}==23（tick ${state.tick}、作られてから ${state.tick - t0} Tick）で processVenues：繰り返し 4.0000→${cell.n.toFixed(4)}（薄れない） ${ok(near(cell.n, 4))}`);
  state.tick = t0 + FOOD_DAY_TICKS;
  processVenues(state);
  out.push(`V3. 作られてから丸1生活日（tick ${state.tick}、生活日の位相 ${state.tick % FOOD_DAY_TICKS}）：繰り返し ${cell.n.toFixed(4)}（×0.85 の ${(4 * 0.85).toFixed(4)}）、重心 x ${(cell.sx / cell.n).toFixed(4)}（変わらない） ${ok(near(cell.n, 3.4) && near(cell.sx / cell.n, SPOT.x))}`);
  state.tick = t0 + 3 * FOOD_DAY_TICKS + 7;
  processVenues(state);
  out.push(`V3b. 読まずに tick ${state.tick}（起点から3生活日と7Tick）：繰り返し ${cell.n.toFixed(4)}（4×0.85^3 の ${(4 * 0.85 ** 3).toFixed(4)}）、起点 ${cell.fadedTick}（端数は持ち越し） ${ok(near(cell.n, 4 * 0.85 ** 3) && cell.fadedTick === t0 + 3 * FOOD_DAY_TICKS)}`);
}

// V4：営んだ人の除外（その人が最後にそこで営んでから USER_MEMORY）
{
  reset();
  const MEM = FOOD_DAY_TICKS * 5;
  const tA = 9 * FOOD_DAY_TICKS + lifeBeats(2); // 生活日の始まりから少し後
  const tB = tA + lifeBeats(30);
  state.tick = tA;
  noteActivity(state, 'shrine', A, SPOT.x, SPOT.y);
  state.tick = tB;
  noteActivity(state, 'shrine', B, SPOT.x, SPOT.y);
  const cell = state.venues.cells[0];
  cell.n = 50;
  state.tick = tA + MEM - 1;
  processVenues(state);
  const keep = cell.users.map((u) => u.id).join(',');
  state.tick = tA + MEM;
  processVenues(state);
  const after1 = cell.users.map((u) => u.id).join(',');
  out.push(`V4. 営んだ人 #${A.id}（tick ${tA}）・#${B.id}（tick ${tB}）。tick ${tA + MEM - 1}：[${keep}]、tick ${tA + MEM}（生活日の位相 ${(tA + MEM) % FOOD_DAY_TICKS}。#${A.id} の覚えから ${MEM} Tick）：[${after1}]（#${A.id} だけ外れる） ${ok(keep === `${A.id},${B.id}` && after1 === `${B.id}`)}`);
  state.tick = tickFrom(tA + MEM + 1, true);
  processVenues(state);
  out.push(`V4b. 世界の tick%${FOOD_DAY_TICKS}==23（tick ${state.tick}。#${B.id} の覚えから ${state.tick - tB} Tick）：[${cell.users.map((u) => u.id).join(',')}]（まだ外れない） ${ok(state.tick - tB < MEM && cell.users.length === 1)}`);
}

// V5：区画の消滅（区画の量が薄れて 0.5 未満になった時）
{
  reset();
  state.tick = 3001;
  noteActivity(state, 'tavern', C, SPOT.x, SPOT.y);
  const cell = state.venues.cells[0];
  cell.n = 0.55;
  state.tick = tickFrom(3002, true);
  processVenues(state);
  const stillAt23 = state.venues.cells.includes(cell);
  state.tick = 3001 + FOOD_DAY_TICKS;
  processVenues(state);
  out.push(`V5. 量 0.55 の区画（tick 3001 に作った）：世界の tick%${FOOD_DAY_TICKS}==23 で残る ${stillAt23 ? 'はい' : 'いいえ'}、自身の1生活日（tick ${state.tick}、生活日の位相 ${state.tick % FOOD_DAY_TICKS}）で ${cell.n.toFixed(4)} になり消えた ${!state.venues.cells.includes(cell) ? 'はい' : 'いいえ'} ${ok(stillAt23 && !state.venues.cells.includes(cell))}`);
}

// V6：施設の消滅（最後に使われてから FADE_TICKS）
{
  reset();
  const FADE = FOOD_DAY_TICKS * 10;
  const L = 4005;
  const v: Venue = { id: 9001, kind: 'clinic', x: SPOT.x, y: SPOT.y, generic: '試しの診療所', name: '試しの診療所', foundedTick: L - 50, uses: 3, lastUsedTick: L, built: false };
  state.venues.venues.push(v);
  state.facilityActive.clinic = true;
  const faded0 = state.venues.stats.faded.clinic;
  state.tick = tickFrom(L + FADE - (FOOD_DAY_TICKS - 1), true);
  const idle23 = state.tick - L;
  processVenues(state);
  const at23 = state.venues.venues.includes(v);
  state.tick = L + FADE - 1;
  processVenues(state);
  const before = state.venues.venues.includes(v);
  state.tick = L + FADE;
  processVenues(state);
  const gone = !state.venues.venues.includes(v);
  out.push(`V6. 最後に使われた tick ${L} の施設：世界の tick%${FOOD_DAY_TICKS}==23（使われずに ${idle23} Tick）で残る ${at23 ? 'はい' : 'いいえ'}、${FADE - 1} Tick で残る ${before ? 'はい' : 'いいえ'}、${FADE} Tick（tick ${L + FADE}、生活日の位相 ${(L + FADE) % FOOD_DAY_TICKS}）で消えた ${gone ? 'はい' : 'いいえ'}・消えた数 ${faded0}→${state.venues.stats.faded.clinic}・施設の印 ${state.facilityActive.clinic} ${ok(idle23 < FADE - 1 && at23 && before && gone && state.venues.stats.faded.clinic === faded0 + 1 && !state.facilityActive.clinic)}`);
}

// V7：（2026-12-20 その9 で置き換え）結晶化は世界の tick%40==23 の見直しでは起きず、区画で営んだ本人の営み（noteActivity）の時に起きる
{
  reset();
  state.tick = 5001;
  for (const p of [A, B, C]) noteActivity(state, 'shrine', p, SPOT.x, SPOT.y);
  const already = state.venues.venues.length;
  const cell = state.venues.cells[0];
  cell.n = 30;
  cell.sx = 30 * SPOT.x;
  cell.sy = 30 * SPOT.y;
  state.tick = tickFrom(5003, true);
  processVenues(state);
  const notByWorld = state.venues.venues.length === 0;
  state.tick++;
  noteActivity(state, 'shrine', A, SPOT.x, SPOT.y);
  out.push(`V7. 結晶化の条件を満たす区画（量30・3人）：3人の営みの時点の施設 ${already}、世界の tick%${FOOD_DAY_TICKS}==23 の processVenues で結晶化しない ${notByWorld ? 'はい' : 'いいえ'}、次の本人の営み（tick ${state.tick}）で結晶化した ${state.venues.venues.length === 1 ? 'はい' : 'いいえ'} ${ok(already === 0 && notByWorld && state.venues.venues.length === 1)}`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
