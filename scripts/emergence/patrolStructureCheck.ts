/**
 * 見回りの置き換え（2026-12-20 その7）の構造確認。**実走の事例ではない**（位置・施設・見えたものの記憶・領域を強制し、歩く代わりに位置を行き先へ置く）。
 * 実際の Patrol.patrolAim / patrolArrive と HumanBehavior.behaveHuman（patrol の分岐）・Sight.processSight を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/patrolStructureCheck.ts
 *  P. 世界の式（集まり場±sin(tick)×400m）なしに、見回りの行き先と順序が本人の情報（見て覚えた場所・着いて確かめた時・受け持ち）で進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { patrolAim } from '../../src/engine/Patrol';
import { processSight, refreshScene } from '../../src/engine/space/Sight';
import { behaveHuman } from '../../src/models/HumanBehavior';
import { gatherPlace } from '../../src/engine/Venues';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_ITEMS } from '../../src/data/foodItems';
import type { Venue } from '../../src/models/VenueTypes';
import { SeededRandom } from '../../src/utils/prng';
import { runBeats } from '../timescale/clock';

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
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const m = metersToNorm(state.scale, 1);
const fm = (d: number): string => `${(d / m).toFixed(1)}m`;
const dist = (p: { x: number; y: number }, q: { x: number; y: number }): number => Math.hypot(p.x - q.x, p.y - q.y);

const all = [...state.agents].sort((p, q) => p.id - q.id);
const A = all.find((a) => a.species === 'human') ?? all[0];
if (A.species !== 'human') out.push(`（注）tick 5 に人間がいないので、見回りの役は #${A.id}（${A.species}）を使う。種族は書き換えていない`);
A.job = 'mercenary';
// 強制した状態：世界にはこの1人だけ。住まいは (0.5, 0.5)
state.agentGrid = null;
state.agents = [A];
state.threats = [];
const HOME = { x: 0.5, y: 0.5 };
const rng = new SeededRandom(7);
const reset = (): void => {
  A.homeX = HOME.x;
  A.homeY = HOME.y;
  A.x = HOME.x;
  A.y = HOME.y;
  A.spatial.seen.clear();
  A.spatial.patrolled.clear();
  A.spatial.mist = 0;
  A.spatial.trapped = null;
  A.territoryId = null;
  A.task = null;
  A.partnerId = null;
  A.provision = null;
  A.energy = 100;
  A.satiety = 100;
  A.saltLevel = 0;
  A.noise = 0;
  A.humanAutonomy = 1;
  for (const f of FOOD_ITEMS) A.larder.food[f.id] = 0;
  A.larder.food[FOOD_ITEMS[1].id] = 50;
  A.familyNeed = 0;
  state.venues.venues = [];
  state.venues.cells = [];
  refreshScene(state);
};
/** 施設（clinic。見回りの対象の種類 facility として見える）を住まいから dxM の所に置く */
const addPlace = (dxM: number): Venue => {
  const v: Venue = { id: 900 + state.venues.venues.length, kind: 'clinic', x: HOME.x + dxM * m, y: HOME.y, generic: '診療所', name: `試しの場所${dxM}`, foundedTick: state.tick, uses: 0, lastUsedTick: state.tick, built: false };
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
const remembers = (v: Venue): boolean => A.spatial.seen.has(1e8 + v.id);
const dayTarget = (): { x: number; y: number } => behaveHuman(A, 0.5, 0, 0, state, rng);
const nameAt = (p: { x: number; y: number }, vs: Venue[]): string => {
  if (dist(p, HOME) < 1e-12) return '住まい';
  const v = vs.find((x) => dist(p, x) < 1e-12);
  return v ? v.name : `どこでもない点（住まいから ${fm(dist(p, HOME))}）`;
};

// P1：ソース
{
  const hb = src('src/models/HumanBehavior.ts');
  const br = hb.slice(hb.indexOf("if (behavior === 'patrol')"), hb.indexOf("if (behavior === 'tavern')"));
  const pt = src('src/engine/Patrol.ts');
  const aim = pt.slice(pt.indexOf('export function patrolAim'), pt.indexOf('export function patrolArrive'));
  const c1 = !br.includes('gatherPlace') && !br.includes('Math.sin') && !br.includes('metersToNorm') && br.includes('patrolAim(state, agent)');
  const c2 = aim.includes('a.spatial.seen') && !/gatherPlace|venueFor|territor|state\.agents|state\.venues|sight\.scene|Math\.sin|state\.threats/.test(aim);
  out.push(`P1. ソース：patrol の分岐は gatherPlace・sin(tick)・400m を持たず patrolAim を呼ぶ ${ok(c1)}。patrolAim は本人の見えたものの記憶・着いた時の覚え・住まいだけを読み、集まり場・領域・施設の一覧・見る対象の一覧・他人・脅威を読まない ${ok(c2)}`);
}

// P2：領域に住む（集まり場は 400m 先）・覚えている場所なし。以前の式なら集まり場±sin(tick)×400m
{
  reset();
  const T = { id: 99999, ruinTick: null, x: HOME.x + 400 * m, y: HOME.y } as unknown as (typeof state.territories)[number];
  state.territories.push(T);
  A.territoryId = 99999;
  const c = gatherPlace(state, A);
  const ts: string[] = [];
  let allHome = true;
  for (let i = 0; i < 3; i++) {
    state.tick += 50;
    const tgt = dayTarget();
    const old = { x: c.x + Math.sin(state.tick * 0.02 + A.id) * 400 * m, y: c.y };
    allHome &&= dist(tgt, HOME) < 1e-12;
    ts.push(`tick ${state.tick}：今 ${fm(dist(tgt, HOME))}（以前の式なら住まいから ${fm(dist(old, HOME))}）`);
  }
  out.push(`P2. 領域に住み集まり場は ${fm(dist(c, HOME))} 先、覚えている場所なし：昼の行き先は住まいから ${ts.join('、')} ${ok(allHome)}`);
  state.territories.splice(state.territories.indexOf(T), 1);
  A.territoryId = null;
}

// P3：受け持ちに施設が2つ（東 600m・西 800m。互いに 1400m で、片方のそばからもう片方は見えない（目の届く距離は人 600m・山の民 900m））。見て覚えていない間は住まい
{
  reset();
  const E = addPlace(600);
  const W = addPlace(-800);
  const t0 = dayTarget();
  out.push(`P3. 受け持ちに施設が2つあるが本人は見ていない：記憶 東 ${remembers(E) ? 'あり' : 'なし'}／西 ${remembers(W) ? 'あり' : 'なし'}、行き先は ${nameAt(t0, [E, W])} ${ok(!remembers(E) && !remembers(W) && dist(t0, HOME) < 1e-12)}`);

  // P4：東のそば、次に西のそばで見回して覚える → 先に見た（いちばん長く確かめていない）東が行き先
  A.x = E.x - 20 * m;
  lookAround();
  A.x = W.x + 20 * m;
  lookAround();
  const tE = A.spatial.seen.get(1e8 + E.id)?.tick ?? -1;
  const tW = A.spatial.seen.get(1e8 + W.id)?.tick ?? -1;
  const a1 = dayTarget();
  out.push(`P4. 東（tick ${tE} に見た）・西（tick ${tW} に見た）を覚えた：行き先は ${nameAt(a1, [E, W])}（先に見た方） ${ok(tE < tW && dist(a1, E) < 1e-12)}`);

  // P5：東に着く（位置を置く）と確かめた時が記され、次は西。西に着けば次は東。順序は本人の見た時・着いた時の覚えだけで回る
  const seq: string[] = [];
  let cur = a1;
  let alternates = true;
  for (let i = 0; i < 4; i++) {
    A.x = cur.x;
    A.y = cur.y;
    state.tick++;
    dayTarget(); // 着いた Tick（patrolArrive が記す）
    processSight(state);
    const next = dayTarget();
    const from = nameAt(cur, [E, W]);
    const to = nameAt(next, [E, W]);
    seq.push(`${from}に着く→${to}`);
    alternates &&= from !== to && to !== '住まい';
    cur = next;
  }
  out.push(`P5. 着くたびに次の行き先：${seq.join('、')} ${ok(alternates)}`);
}

// P6：受け持ちの外（住まいから 1800m）の場所は、覚えていても見回らない。見ていない近くの場所も見回らない
{
  reset();
  const far = addPlace(1800);
  const near = addPlace(300);
  A.x = far.x - 20 * m;
  lookAround();
  A.x = HOME.x;
  const t = dayTarget();
  out.push(`P6. 1800m の場所を覚え（${remembers(far) ? 'あり' : 'なし'}）、300m の場所は見ていない（${remembers(near) ? 'あり' : 'なし'}）：行き先は ${nameAt(t, [far, near])} ${ok(remembers(far) && !remembers(near) && dist(t, HOME) < 1e-12)}`);
}

// P7：覚えた場所が世界から消えても、本人は記憶の位置へ行って確かめる（今の状態を先読みしない）。着けば次へ移る
{
  reset();
  const gone = addPlace(600);
  const other = addPlace(-800);
  A.x = gone.x - 20 * m;
  lookAround();
  A.x = other.x + 20 * m;
  lookAround();
  state.venues.venues = [other];
  refreshScene(state);
  const t1 = dayTarget();
  A.x = t1.x;
  A.y = t1.y;
  state.tick++;
  dayTarget();
  const t2 = dayTarget();
  out.push(`P7. 先に覚えた場所（${gone.name}）が施設の一覧から消えた：行き先は ${nameAt(t1, [gone, other])}、着いた後の行き先は ${nameAt(t2, [gone, other])} ${ok(dist(t1, gone) < 1e-12 && dist(t2, other) < 1e-12)}`);
}

// P8：霧（mist=1）で 280m 先の場所を見回した：記憶の有無と行き先が一致する
{
  reset();
  const v = addPlace(300);
  A.x = v.x - 280 * m;
  A.y = v.y;
  A.spatial.mist = 1;
  state.space.running = false;
  lookAround();
  A.x = HOME.x;
  A.y = HOME.y;
  A.spatial.mist = 0;
  const r = remembers(v);
  const aim = patrolAim(state, A);
  out.push(`P8. 霧で 280m 先から見回した：記憶 ${r ? 'あり' : 'なし'}、行き先は ${aim.thing ? v.name : '住まい'} ${ok(r === (aim.thing !== null))}（記憶の有無と行き先が一致すること）`);
}

out.push(`不成立 ${bad}`);
for (const l of out) console.log(l);
if (bad > 0) process.exitCode = 1;
