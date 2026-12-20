/**
 * 工房の職場の置き換え（2026-12-20 その6）の構造確認。**実走の事例ではない**（位置・施設・見えたものの記憶・領域を強制する）。
 * 実際の WorkBench.benchFor と HumanBehavior.behaveHuman（workshop の分岐）・Sight.processSight を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/workBenchStructureCheck.ts
 *  W. 世界の式（集まり場+50m・住まいから通える工房を知覚なしに）なしに、工房の使用が本人の営み（行く・見る・使う）で進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { benchFor } from '../../src/engine/WorkBench';
import { processSight, refreshScene, remembersVenue } from '../../src/engine/space/Sight';
import { behaveHuman } from '../../src/models/HumanBehavior';
import { gatherPlace, venueFor, AT_VENUE_M } from '../../src/engine/Venues';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_ITEMS } from '../../src/data/foodItems';
import type { Venue } from '../../src/models/VenueTypes';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { SeededRandom } from '../../src/utils/prng';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
for (let i = 0; i < 5; i++) engine.step();
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const m = metersToNorm(state.scale, 1);
const fm = (d: number): string => `${(d / m).toFixed(1)}m`;

const all = [...state.agents].sort((p, q) => p.id - q.id);
const A = all.find((a) => a.species === 'human') ?? all[0];
if (A.species !== 'human') out.push(`（注）tick 5 に人間がいないので、職人の役は #${A.id}（${A.species}）を使う。種族は書き換えていない`);
A.job = 'artisan';
// 強制した状態：世界にはこの1人だけ。住まいは (0.5, 0.5)
state.agentGrid = null;
state.agents = [A];
const HOME = { x: 0.5, y: 0.5 };
const rng = new SeededRandom(7);
const reset = (): void => {
  A.homeX = HOME.x;
  A.homeY = HOME.y;
  A.x = HOME.x;
  A.y = HOME.y;
  A.spatial.seen.clear();
  A.spatial.mist = 0;
  A.spatial.trapped = null;
  A.territoryId = null;
  A.task = null;
  A.partnerId = null;
  A.provision = null;
  A.energy = 100;
  A.satiety = 100;
  A.noise = 0;
  A.humanAutonomy = 1;
  A.workWaitUntil = 0;
  A.craftProgress = 0;
  A.larder.materials = 10;
  A.larder.wares = 0;
  for (const f of FOOD_ITEMS) A.larder.food[f.id] = 0;
  A.larder.food[FOOD_ITEMS[1].id] = 50;
  A.familyNeed = 0;
  state.venues.venues = [];
  state.venues.cells = [];
};
const addWorkshop = (dxM: number): Venue => {
  const v: Venue = { id: 900 + state.venues.venues.length, kind: 'workshop', x: HOME.x + dxM * m, y: HOME.y, generic: '工房', name: `試しの工房${dxM}`, foundedTick: state.tick, uses: 0, lastUsedTick: state.tick, built: false };
  state.venues.venues.push(v);
  refreshScene(state);
  return v;
};
/** 本人が実際に見回す（Sight.processSight。番の来るティックまで進める） */
const lookAround = (): void => {
  for (let i = 0; i < 6; i++) {
    state.tick++;
    processSight(state);
  }
};
const dayTarget = (): { x: number; y: number } => behaveHuman(A, 0.5, 0, 0, state, rng);

// W1：ソース
{
  const hb = src('src/models/HumanBehavior.ts');
  const br = hb.slice(hb.indexOf("if (behavior === 'workshop')"), hb.indexOf("if (behavior === 'field'"));
  const wb = src('src/engine/WorkBench.ts');
  const bf = wb.slice(wb.indexOf('export function benchFor'), wb.indexOf('const P ='));
  const c1 = !br.includes('venueFor') && !br.includes('gatherPlace') && !br.includes('metersToNorm') && br.includes('benchFor(state, agent)');
  const c2 = bf.includes('remembersVenue') && !bf.includes('gatherPlace') && !bf.includes('venueFor') && !bf.includes('territory');
  out.push(`W1. ソース：workshop の分岐は venueFor・gatherPlace・集まり場+50m を持たず benchFor を呼ぶ ${ok(c1)}。benchFor は本人の見えたものの記憶（remembersVenue）と住まいだけを読み、集まり場・領域・venueFor を読まない ${ok(c2)}`);
}

// W2：住まいから 300m に工房があるが、本人は見ていない（以前の式なら venueFor で工房になった）
{
  reset();
  const v = addWorkshop(300);
  const old = venueFor(state, A, 'workshop');
  const b = benchFor(state, A);
  out.push(`W2. 工房は住まいから 300m（以前の式 venueFor：${old ? old.name : 'なし'}）、本人の記憶になし：仕事場は ${b.venue ? b.venue.name : '住まい'}（${fm(Math.hypot(b.x - HOME.x, b.y - HOME.y))}） ${ok(old === v && b.venue === null && b.x === HOME.x && b.y === HOME.y)}`);
}

// W3：領域に住む（集まり場は 400m 先）・工房なし。以前の式なら集まり場+50m
{
  reset();
  const T = { id: 99999, ruinTick: null, x: HOME.x + 400 * m, y: HOME.y } as unknown as (typeof state.territories)[number];
  state.territories.push(T);
  A.territoryId = 99999;
  const c = gatherPlace(state, A);
  const b = benchFor(state, A);
  const tgt = dayTarget();
  out.push(`W3. 領域に住み、集まり場は ${fm(Math.hypot(c.x - HOME.x, c.y - HOME.y))} 先（以前の式なら集まり場+50m）：仕事場は ${b.venue ? b.venue.name : '住まい'}、昼の行き先は住まいから ${fm(Math.hypot(tgt.x - HOME.x, tgt.y - HOME.y))} ${ok(b.venue === null && Math.hypot(tgt.x - HOME.x, tgt.y - HOME.y) < 1e-12)}`);
  state.territories.splice(state.territories.indexOf(T), 1);
  A.territoryId = null;
}

// W4：本人が工房のそばへ行って実際に見回すと、その工房を覚え、仕事場になる
{
  reset();
  const v = addWorkshop(300);
  A.x = v.x - 20 * m;
  A.y = v.y;
  lookAround();
  const t = remembersVenue(state, A, v.id);
  A.x = HOME.x;
  A.y = HOME.y;
  const b = benchFor(state, A);
  const tgt = dayTarget();
  out.push(`W4. 工房のそば（20m）で見回した（processSight）：記憶 ${t ? 'あり' : 'なし'}、仕事場は ${b.venue ? b.venue.name : '住まい'}、昼の行き先は工房から ${fm(Math.hypot(tgt.x - v.x, tgt.y - v.y))} ${ok(!!t && b.venue === v && Math.hypot(tgt.x - v.x, tgt.y - v.y) < 1e-12)}`);
}

// W5：仕事場に着いていない間は働いたことにならず、着くと働き、品を作り終えるとその工房の利用に数えられる
{
  reset();
  const v = addWorkshop(300);
  A.x = v.x - 20 * m;
  lookAround();
  A.x = HOME.x;
  const w0 = A.atWorkTick;
  state.tick++;
  dayTarget();
  const awayWorked = A.atWorkTick === state.tick;
  const p0 = A.craftProgress;
  A.x = v.x;
  A.y = v.y;
  let ticks = 0;
  const uses0 = v.uses;
  while (A.larder.wares < 1 && ticks < 2000) {
    state.tick++;
    ticks++;
    dayTarget();
  }
  out.push(
    `W5. 住まいにいる間：働いた ${awayWorked ? 'はい' : 'いいえ'}・手の進み ${p0.toFixed(3)}（前 ${w0}）。工房（${AT_VENUE_M}m 以内）に着いて ${ticks} Tick：品 ${A.larder.wares}、材 10→${A.larder.materials.toFixed(2)}、働いた Tick ${A.atWorkTick === state.tick ? '今' : A.atWorkTick}、工房の利用 ${uses0}→${v.uses} ${ok(!awayWorked && p0 === 0 && A.larder.wares === 1 && v.uses === uses0 + 1)}`
  );
}

// W6：覚えている工房が二つ：住まいに近い方。通える距離（1.5km）の外の工房は覚えていても仕事場にしない
{
  reset();
  const near = addWorkshop(-400);
  const farV = addWorkshop(1800);
  const mid = addWorkshop(900);
  for (const v of [near, farV, mid]) {
    A.x = v.x - 20 * m;
    A.y = v.y;
    lookAround();
  }
  const r = [near, farV, mid].map((v) => (remembersVenue(state, A, v.id) ? 'あり' : 'なし')).join('／');
  const b = benchFor(state, A);
  out.push(`W6. 覚えた工房（400m／1800m／900m）：記憶 ${r}、仕事場は ${b.venue ? b.venue.name : '住まい'} ${ok(b.venue === near)}`);
  state.venues.venues = [farV];
  const b2 = benchFor(state, A);
  out.push(`    1800m の工房だけが残る：仕事場は ${b2.venue ? b2.venue.name : '住まい'} ${ok(b2.venue === null)}`);
}

// W7：霧の中で見回しても、見えなかった工房は覚えず、仕事場にならない
{
  reset();
  const v = addWorkshop(300);
  A.x = v.x - 280 * m;
  A.y = v.y;
  A.spatial.mist = 1;
  state.space.running = false;
  lookAround();
  const t = remembersVenue(state, A, v.id);
  const b = benchFor(state, A);
  out.push(`W7. 霧（mist=1）で工房から 280m の所から見回した：記憶 ${t ? 'あり' : 'なし'}、仕事場は ${b.venue ? b.venue.name : '住まい'} ${ok(!!t === (b.venue === v))}（記憶の有無と仕事場が一致すること）`);
}

// W8：施設が消えれば（世界の一覧から外れれば）、覚えていても仕事場にしない（施設の消滅は今回の範囲外の仕組みのまま）
{
  reset();
  const v = addWorkshop(300);
  A.x = v.x - 20 * m;
  lookAround();
  state.venues.venues = [];
  const b = benchFor(state, A);
  out.push(`W8. 見て覚えた工房が施設の一覧から消えた：記憶の鍵 ${A.spatial.seen.has(1e8 + v.id) ? 'あり' : 'なし'}、仕事場は ${b.venue ? b.venue.name : '住まい'} ${ok(b.venue === null)}（残した部分：施設の存否は世界の一覧から読む）`);
}

out.push(`不成立 ${bad}`);
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
