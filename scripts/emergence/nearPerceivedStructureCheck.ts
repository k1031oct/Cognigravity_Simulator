/**
 * G-03（2026-12-21 Muse 判断）：懐胎・拠点の入口（WorldProcesses.processReproduction）の「そば（near）」を、
 * 蓄積側（AgentInteraction。M-08）と同じ定義（dist < 0.085×k かつ 双方が互いを知覚。InterpreterSense.perceivesPerson）にした形の構造確認。
 * **実走の事例ではない**（状態・位置・霧を強制する）。実際の processReproduction を通す。
 * 使い方: npx tsx scripts/emergence/nearPerceivedStructureCheck.ts
 *  N1. 約136m〜518m の間（300m）で双方が知覚している組：near にならない（ensureBase が呼ばれない。旧定義ではそば）
 *  N2. 約136m 以内（100m）で双方とも知覚していない組：near にならない
 *  N3. 約136m 以内（100m）で片方だけが知覚している組：near にならない（強制できた場合のみ）
 *  N4. 約136m 以内（100m）で双方が知覚している組：near になる（ensureBase が呼ばれる）
 *  N5. 始まった胎（gestationTimer>0）は near でなくても（300m）進む
 *  N0. k は既存の定数から導く：FORCE_REFERENCE_SIDE_M / state.scale.sizeM、0.085×k×sizeM の値
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processReproduction } from '../../src/engine/WorldProcesses';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentInteraction';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const k = FORCE_REFERENCE_SIDE_M / M;
const out: string[] = [];
let fails = 0;
const ok = (c: boolean): string => {
  if (!c) fails++;
  return c ? '成立' : '【不成立】';
};
const pool = [...state.agents].sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const causal = (key: string): number => meterOf(state).causal[key] ?? 0;
let PRE = 'ign:意識直後';
const baseCalls = (): number => causal(`${PRE}:拠点不足で懐胎が延びた`) + causal(`${PRE}:拠点が整った`);

function prep(x: WorldAgent, sex: 'male' | 'female', species: 'highlander' | 'abyssal' | 'human', partner: WorldAgent): void {
  x.partnerId = partner.id; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 10;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false; x.species = species; x.independent = true;
  x.genesis = species === 'highlander' ? 'conscious' : 'climbed';
  x.formerHuman = false; x.awareOf = null; x.cycleState = 'home';
  x.sex = sex; x.cooldown = 0; x.gestationTimer = 0; x.age = Math.floor(x.maxAge * 0.3);
  x.vx = 0; x.vy = 0; x.spatial.mist = 0; x.spatial.seen.clear(); x.homeward = null; x.forage = null;
  (x.spatial as { trapped: unknown }).trapped = null;
}
interface Res { mSees: boolean; fSees: boolean; calls: number; gest0: number; gest1: number; keys: Record<string, number> }
/** 母 A（山の民・意識直後）と父 B（海の民）の伴侶の組。距離 dM（m）、霧（母・父・場）を強制して processReproduction を1回通す */
function run(dM: number, mist: { m: number; f: number; field: number }, gest0 = 0, human = false): Res {
  PRE = human ? 'hum' : 'ign:意識直後';
  prep(A, 'female', human ? 'human' : 'highlander', B);
  prep(B, 'male', human ? 'human' : 'abyssal', A);
  A.gestationTimer = gest0;
  A.x = 0.4; A.y = 0.5; B.x = 0.4; B.y = 0.5 + dM / M;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null; state.threats = [];
  if (state.space.running) state.space.field.mist.fill(mist.field);
  A.spatial.mist = mist.m; B.spatial.mist = mist.f;
  const mSees = perceivesPerson(state, A, B);
  const fSees = perceivesPerson(state, B, A);
  const watch = ['伴侶:旧定義のそば（dist<0.085・kなし・知覚なし）', '伴侶:距離内（0.085×k）', '伴侶:距離内で知覚が両方向なし', '伴侶:距離内で知覚が片方向だけ（母だけ知覚）', '伴侶:距離内で知覚が片方向だけ（父だけ知覚）'];
  const before = watch.map((w) => causal(`${PRE}:${w}`));
  const c0 = baseCalls();
  processReproduction(state, rng);
  const keys: Record<string, number> = {};
  watch.forEach((w, i) => { const d = causal(`${PRE}:${w}`) - before[i]; if (d) keys[w] = d; });
  return { mSees, fSees, calls: baseCalls() - c0, gest0, gest1: A.gestationTimer, keys };
}
const show = (r: Res): string => `母→父の知覚=${r.mSees}、父→母の知覚=${r.fSees}、ensureBase の呼び出し=${r.calls}、測定欄 ${JSON.stringify(r.keys)}`;

out.push(`N0. k = FORCE_REFERENCE_SIDE_M(${FORCE_REFERENCE_SIDE_M}) / sizeM(${M}) = ${k.toFixed(4)}。新しい距離 0.085×k = ${(0.085 * k * M).toFixed(1)}m、旧定義 0.085 = ${(0.085 * M).toFixed(1)}m（世界座標）`);

const clear = { m: 0, f: 0, field: 0 };
const n1 = run(300, clear);
out.push(`N1. 300m・晴れ：${show(n1)}（双方知覚していても 136m の外なので near でない。旧定義ではそば） ${ok(n1.mSees && n1.fSees && n1.calls === 0 && n1.keys['伴侶:旧定義のそば（dist<0.085・kなし・知覚なし）'] === 1 && !n1.keys['伴侶:距離内（0.085×k）'])}`);

// 知覚を落とす霧の組み合わせを、既存の視界の定義のまま探す（強制）
const combos = [0.5, 0.75, 1].flatMap((m) => [0, 0.5, 1].flatMap((f) => [0, 0.5, 1].map((field) => ({ m, f, field }))));
const allMist = [{ m: 1, f: 1, field: 1 }, ...combos];
let n2: Res | null = null;
// 海の民の耳（earM 500）は霧でもほとんど縮まないので、異種の組は 136m 以内で双方とも知覚しない状態を霧では作れない。人間同士の組でも確かめる
let n2Pair = '';
for (const human of [false, true]) {
  for (const d of [100, 120, 130]) {
    for (const c of allMist) { const r = run(d, c, 0, human); if (!r.mSees && !r.fSees) { n2 = r; n2Pair = `${human ? '人間同士' : '異種（山の民の母・海の民の父）'}・${d}m・霧：母 ${c.m}・父 ${c.f}・場 ${c.field}`; break; } }
    if (n2) break;
  }
  if (n2) break;
  out.push(`    （N2：${human ? '人間同士' : '異種'}の組では 136m 以内で双方とも知覚しない霧の状態を作れなかった）`);
}
out.push(n2 ? `N2. 136m 以内・双方知覚していない（${n2Pair}）：${show(n2)} ${ok(n2.calls === 0 && n2.keys['伴侶:距離内で知覚が両方向なし'] === 1)}` : 'N2. 136m 以内で双方とも知覚しない霧の状態を作れなかった（未検証）');
PRE = 'ign:意識直後';

let n3: Res | null = null;
const oneWay = [...combos, ...[0, 0.25, 0.5].flatMap((m) => [0.75, 1].flatMap((f) => [0, 0.5, 1].map((field) => ({ m, f, field }))))];
for (const d of [100, 120, 130]) {
  for (const c of oneWay) { const r = run(d, c); if (r.mSees !== r.fSees) { n3 = r; out.push(`    （N3 の霧：母 ${c.m}・父 ${c.f}・場 ${c.field}、距離 ${d}m）`); break; } }
  if (n3) break;
}
out.push(n3 ? `N3. 136m 以内・片方向だけ知覚：${show(n3)} ${ok(n3.calls === 0 && (n3.keys['伴侶:距離内で知覚が片方向だけ（母だけ知覚）'] === 1 || n3.keys['伴侶:距離内で知覚が片方向だけ（父だけ知覚）'] === 1))}` : 'N3. 片方向だけ知覚する状態を霧の強制では作れなかった（未検証。霧は双方の間で対称に近いため）');

const n4 = run(100, clear);
out.push(`N4. 100m・晴れ：${show(n4)}（双方知覚・136m 以内で near。ensureBase が呼ばれる） ${ok(n4.mSees && n4.fSees && n4.calls === 1 && n4.keys['伴侶:距離内（0.085×k）'] === 1)}`);

const n5 = run(300, clear, 5);
out.push(`N5. 始まった胎（gestationTimer=5）・300m（near でない）：${show(n5)}、gestationTimer ${n5.gest0}→${n5.gest1}（near を再要求せず進む） ${ok(n5.calls === 0 && n5.gest1 > n5.gest0)}`);
const n5b = run(100, { m: 1, f: 1, field: 1 }, 5);
out.push(`N5b. 始まった胎・100m・霧（知覚 母=${n5b.mSees}/父=${n5b.fSees}）：gestationTimer ${n5b.gest0}→${n5b.gest1} ${ok(n5b.gest1 > n5b.gest0)}`);

console.log('# 懐胎・拠点の入口の「そば」の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
console.log(`不成立 ${fails}`);
if (fails) process.exitCode = 1;
