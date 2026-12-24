/**
 * 塩貨・蓄え・潮珀の相続（Inheritance.inheritOnDeath）で、受け取れるのは、heirsOf が選んだ段の中で、亡くなった人の実際の位置から AT_VENUE_M（60m）以内にいる人だけにしたことの構造確認。
 * 実走ではなく、状態を強制して inheritOnDeath を直接呼ぶ（第1段階の追加修正）。**実走の事例ではない**。
 * 使い方: npx tsx scripts/emergence/inheritAtStructureCheck.ts
 * シード1000の Tick5 の山の民5人を借り、位置・親子（motherId）・伴侶（partnerId）・住まい（homeX/homeY）・塩貨・蓄えを強制し、
 * state.agents を一時的にその人たちだけにして inheritOnDeath を1回呼ぶ（heirsOf を通る）。終わりに全て戻す。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { inheritOnDeath, estateTotals } from '../../src/engine/Inheritance';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { createInitialWarehouse } from '../../src/models/EcosystemGrid';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const pool = state.agents.filter((x) => x.species === 'highlander').sort((p, q) => p.id - q.id);
if (pool.length < 5) throw new Error(`山の民が5人未満（${pool.length}人。未検証）`);
const [dead, k1, k2, pt, mate] = pool;
const all = [dead, k1, k2, pt, mate];
const allAgents = state.agents, estates0 = state.estates;
const save = all.map((x) => ({ x, px: x.x, py: x.y, hx: x.homeX, hy: x.homeY, w: x.wealth, larder: x.larder, amber: x.spatial.amber, mid: x.motherId, fid: x.fatherId, pid: x.partnerId, e: x.energy }));
const c0 = { inh: state.commerce.inheritances, coin: state.commerce.inheritedCoin, lp: state.commerce.larderPassed };
const K = 'inhAt:';
const names = [
  '死の延べ（inheritOnDeath に届いた）', '物のある死の延べ', '物が何もない死の延べ', '選ばれた相続人の延べ', '在場者の延べ', '不在者の延べ', '全員在場の件数', '一部在場の件数', '全員不在の件数',
  '在場者へ移った塩貨', '在場者へ移った蓄え', '不在者へ移った件数', '不在者へ移った塩貨', '不在者へ移った蓄え',
  '全員不在で住まいの遺物になった:件数', '全員不在で住まいの遺物になった:塩貨', '全員不在で住まいの遺物になった:蓄え', 'もともと相続人がいなくて遺物になった:件数', 'もともと相続人がいなくて遺物になった:塩貨', 'もともと相続人がいなくて遺物になった:蓄え',
].map((n) => K + n);
const out: string[] = [];
type O = { k1?: number | null; k2?: number | null; pt?: number | null; mate?: number | null; empty?: boolean };
const d = (v: number) => +v.toFixed(3);
const stock = (x: typeof dead) => ({ w: x.wealth, fish: x.larder.food.fish, mat: x.larder.materials, rs: x.larder.rawShiohaku });
const scenario = (label: string, o: O) => {
  // 亡くなった人：塩貨5・fish 3・materials 2・運んでいた潮珀1（手元の rawShiohaku へ数えられる）。位置は元の位置、住まいは同じ場所
  for (const x of all) { x.larder = createInitialWarehouse(); for (const [k, v] of Object.entries(x.larder)) if (typeof v === 'number') (x.larder as any)[k] = 0; for (const k of Object.keys(x.larder.food)) (x.larder.food as any)[k] = 0; x.wealth = 0; x.spatial.amber = 0; x.motherId = null as any; x.fatherId = null as any; x.partnerId = null; x.energy = Math.max(x.energy, 50); }
  dead.wealth = o.empty ? 0 : 5; dead.larder.food.fish = o.empty ? 0 : 3; dead.larder.materials = o.empty ? 0 : 2; dead.spatial.amber = o.empty ? 0 : 1;
  const place = (x: typeof dead, off: number) => { x.x = dead.x + off / sizeM; x.y = dead.y; x.homeX = dead.homeX + 1000 / sizeM; x.homeY = dead.homeY; }; // 住まいは同居者の判定の外（同居者だけ後で寄せる）
  const roster: typeof dead[] = [dead];
  if (o.k1 != null) { place(k1, o.k1); k1.motherId = dead.id; roster.push(k1); }
  if (o.k2 != null) { place(k2, o.k2); k2.fatherId = dead.id; roster.push(k2); }
  if (o.pt != null) { place(pt, o.pt); dead.partnerId = pt.id; roster.push(pt); }
  if (o.mate != null) { place(mate, o.mate); mate.homeX = dead.homeX; mate.homeY = dead.homeY; roster.push(mate); }
  state.agents = roster as any;
  state.estates = [];
  const before = new Map(all.map((x) => [x, stock(x)]));
  const m0 = names.map(causal);
  inheritOnDeath(state, dead);
  const m1 = names.map(causal);
  const left = estateTotals(state);
  const nEst = state.estates.length;
  state.agents = allAgents;
  const delta = (x: typeof dead) => { const b = before.get(x)!, a = stock(x); return `[塩貨+${d(a.w - b.w)} fish+${d(a.fish - b.fish)} materials+${d(a.mat - b.mat)} 潮珀+${d(a.rs - b.rs)}]`; };
  const names2: [string, typeof dead][] = [['子1', k1], ['子2', k2], ['伴侶', pt], ['同居者', mate]];
  out.push(
    `${label}（亡くなった人から: 子1=${o.k1 ?? 'なし'}・子2=${o.k2 ?? 'なし'}・伴侶=${o.pt ?? 'なし'}・同居者=${o.mate ?? 'なし'}${o.k1 != null || o.k2 != null || o.pt != null || o.mate != null ? '[m]' : ''}。AT_VENUE_M=60m）:\n` +
    `  手元に移った: ${names2.filter(([, x]) => roster.includes(x)).map(([n, x]) => `${n}${delta(x)}`).join(' ') || '（受け手の候補なし）'}\n` +
    `  亡くなった人の手元に残った塩貨${d(dead.wealth)}・fish${d(dead.larder.food.fish)} ／ 住まいの遺物 ${nEst}件（塩貨${d(left.coin)}・食料${d(left.food ?? 0)}・materials${d(left.materials ?? 0)}・潮珀${d(left.rawShiohaku ?? 0)}）\n` +
    `  計測 ${names.map((n, i) => (m1[i] - m0[i] ? `${n.slice(K.length)}+${d(m1[i] - m0[i])}` : '')).filter(Boolean).join('、')}`
  );
};
scenario('子1が59m（在場）：既存どおり子1が受け取る', { k1: 59 });
scenario('子1が61m（不在）だけ：子1へは何も移らず住まいの遺物（全員不在）', { k1: 61 });
scenario('子1が300m（不在）だけ：子1へは何も移らず住まいの遺物（全員不在）', { k1: 300 });
scenario('子1が10m（在場）・子2が300m（不在）：在場の子1だけで均等に（子1が全量。不在の子2の取り分は取り置かない）', { k1: 10, k2: 300 });
scenario('子1・子2が両方在場（10m・59m）：2人で均等に', { k1: 10, k2: 59 });
scenario('子1・子2が両方不在（61m・300m）・伴侶が在場：伴侶の段へ進まず、住まいの遺物', { k1: 61, k2: 300, pt: 10 });
scenario('子なし・伴侶が在場（10m）：伴侶が受け取る', { pt: 10 });
scenario('子なし・伴侶が不在（300m）・同居者が在場：同居者の段へ進まず、住まいの遺物', { pt: 300, mate: 10 });
scenario('子なし・伴侶なし・同居者が在場（59m）：同居者が受け取る', { mate: 59 });
scenario('子なし・伴侶なし・同居者が不在（300m）：何も移らず住まいの遺物（全員不在）', { mate: 300 });
scenario('相続人がいない（もともと）：従来どおり住まいの遺物', {});
scenario('物が何もない死・子が不在（61m）：遺物は作らない', { k1: 61, empty: true });
save.forEach((v) => { v.x.x = v.px; v.x.y = v.py; v.x.homeX = v.hx; v.x.homeY = v.hy; v.x.wealth = v.w; v.x.larder = v.larder; v.x.spatial.amber = v.amber; v.x.motherId = v.mid; v.x.fatherId = v.fid; v.x.partnerId = v.pid; v.x.energy = v.e; });
state.agents = allAgents; state.estates = estates0;
state.commerce.inheritances = c0.inh; state.commerce.inheritedCoin = c0.coin; state.commerce.larderPassed = c0.lp;
console.log(out.join('\n'));
