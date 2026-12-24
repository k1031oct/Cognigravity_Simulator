/**
 * 成熟した集落での再撮影（docs/player-viewpoint-mature-settlement-reshoot-2026-12-13.md）の撮影状態の選択。
 * シードを Tick 範囲まで進め、ゲーム内時刻 9〜15 時の各 Tick で 3D 場面（buildScene3D）を組み、屋外にいる生存中の個体を選んだ場合の
 * 実際の投入位置（y を 0.34〜0.60 へ制限した後）から、povNearby と同じ定義（FACILITY_MODELS・isHomeModel・場面の人・生き物の数）で数える。
 * 世界には触らない。結果は JSON 1 行。
 * 使い方: npx tsx scripts/inspection/matureScan.ts <シード> <開始Tick> <終了Tick> [個体id]
 * 個体 id を渡すと、終了 Tick のその個体の投入位置について、最寄りの施設・住まい・人と、120m 以内の施設・住まいの重心を出す（detail）。
 */
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
import { computeEnvClocks } from '../../src/models/WorldState';
import { FACILITY_MODELS, isHomeModel } from '../../src/views/Viewpoints3D';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[]; exit: (code: number) => never };
const [seed = '1000', from = '7800', to = '8200', detailId] = process.argv.slice(2);
const T0 = Number(from);
const T1 = Number(to);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), Number(seed));
while (engine.getState().tick < T0) stepBeat(engine);

interface Cand {
  seed: number;
  tick: number;
  hour: number;
  agentId: number;
  species: string;
  x: number;
  y: number;
  r30: Counts;
  r60: Counts;
  r120: Counts;
  visibilityM: number;
  nearestBuiltM: number;
  ok: boolean;
}
interface Counts {
  facilities: number;
  homes: number;
  people: number;
  creatures: number;
}

let examined = 0;
let ticksInWindow = 0;
const okList: Cand[] = [];
let closest: Cand | null = null;
const lack = (c: Cand): number => Math.max(0, 1 - c.r120.facilities) + Math.max(0, 1 - c.r120.homes) + Math.max(0, 5 - c.r120.people) / 5;
const better = (a: Cand, b: Cand): boolean => {
  const av = a.visibilityM >= 300 ? 1 : 0;
  const bv = b.visibilityM >= 300 ? 1 : 0;
  if (av !== bv) return av > bv;
  const ab = a.r120.facilities + a.r120.homes;
  const bb = b.r120.facilities + b.r120.homes;
  if (ab !== bb) return ab > bb;
  if (a.r60.people !== b.r60.people) return a.r60.people > b.r60.people;
  if (a.r120.people !== b.r120.people) return a.r120.people > b.r120.people;
  return a.nearestBuiltM < b.nearestBuiltM;
};

if (detailId !== undefined) {
  while (engine.getState().tick < T1) stepBeat(engine);
  const st = engine.getState();
  const env = computeEnvClocks(st, false);
  const scene = buildScene3D(st, env);
  const S = st.scale.sizeM;
  const a = st.agents.find((q) => q.id === Number(detailId));
  if (!a) throw new Error(`#${detailId} がいない`);
  const x = a.x;
  const y = Math.max(0.34, Math.min(0.6, a.y));
  const d = (px: number, py: number): number => Math.hypot(px - x, py - y) * S;
  const nearest = <T extends { x: number; y: number }>(arr: T[]): (T & { distM: number }) | null => {
    let best: (T & { distM: number }) | null = null;
    for (const p of arr) {
      const k = d(p.x, p.y);
      if (!best || k < best.distM) best = { ...p, distM: Math.round(k * 10) / 10 };
    }
    return best;
  };
  const facs = scene.places.filter((p) => FACILITY_MODELS.has(p.model));
  const homes = scene.places.filter((p) => isHomeModel(p.model));
  const built = [...facs, ...homes].filter((p) => d(p.x, p.y) <= 120);
  const cx = built.reduce((s2, p) => s2 + p.x, 0) / Math.max(1, built.length);
  const cy = built.reduce((s2, p) => s2 + p.y, 0) / Math.max(1, built.length);
  const nf = nearest(facs);
  const nh = nearest(homes);
  const np = nearest(scene.people);
  console.log(
    JSON.stringify({
      seed: Number(seed),
      tick: st.tick,
      hour: env.gameHour,
      agentId: a.id,
      species: a.species,
      indoors: a.spatial.placeId !== null,
      x,
      y,
      nearestFacility: nf && { model: nf.model, distM: nf.distM, x: nf.x, y: nf.y },
      nearestHome: nh && { model: nh.model, distM: nh.distM, x: nh.x, y: nh.y },
      nearestPerson: np && { id: np.id, species: np.species, distM: np.distM },
      builtWithin120: built.length,
      centroid: built.length ? { x: cx, y: cy, distM: Math.round(d(cx, cy) * 10) / 10 } : null,
    })
  );
  process.exit(0);
}

for (;;) {
  const st = engine.getState();
  if (st.tick > T1) break;
  const env = computeEnvClocks(st, false);
  if (env.gameHour >= 9 && env.gameHour <= 15) {
    ticksInWindow++;
    const scene = buildScene3D(st, env);
    const S = st.scale.sizeM;
    const facs = scene.places.filter((p) => FACILITY_MODELS.has(p.model));
    const homes = scene.places.filter((p) => isHomeModel(p.model));
    const f = scene.fog;
    for (const a of st.agents) {
      if (a.spatial.placeId !== null) continue;
      examined++;
      const x = a.x;
      const y = Math.max(0.34, Math.min(0.6, a.y));
      const d = (px: number, py: number): number => Math.hypot(px - x, py - y) * S;
      const count = (r: number): Counts => ({
        facilities: facs.filter((p) => d(p.x, p.y) <= r).length,
        homes: homes.filter((p) => d(p.x, p.y) <= r).length,
        people: scene.people.filter((p) => d(p.x, p.y) <= r).length,
        creatures: scene.creatures.filter((c) => d(c.x, c.y) <= r).reduce((s, c) => s + c.count, 0),
      });
      const r120 = count(120);
      // 見通し：WorldRenderer3D.updateLocalFog（プレイヤー視点・霧を表示）と同じ式。カメラの位置の霧の格子
      const c = Math.max(0, Math.min(f.cols - 1, Math.floor(x * f.cols)));
      const r = Math.max(0, Math.min(f.rows - 1, Math.floor(y * f.rows)));
      const m = f.density[r * f.cols + c] ?? 0;
      const vis = 2000 * (1 - m) ** 2 + 15;
      const dens = (1.6 / vis) * (m > 0.05 ? 1 : 0.2);
      const visibilityM = dens > 0 ? Math.sqrt(-Math.log(0.05)) / dens : Infinity;
      let nearestBuiltM = Infinity;
      for (const p of [...facs, ...homes]) nearestBuiltM = Math.min(nearestBuiltM, d(p.x, p.y));
      const cand: Cand = {
        seed: Number(seed),
        tick: st.tick,
        hour: Math.round(env.gameHour * 100) / 100,
        agentId: a.id,
        species: a.species,
        x,
        y,
        r30: count(30),
        r60: count(60),
        r120,
        visibilityM: Math.round(visibilityM),
        nearestBuiltM: Math.round(nearestBuiltM * 10) / 10,
        ok: r120.facilities >= 1 && r120.homes >= 1 && r120.people >= 5,
      };
      if (cand.ok) okList.push(cand);
      if (!closest || lack(cand) < lack(closest) || (lack(cand) === lack(closest) && better(cand, closest))) closest = cand;
    }
  }
  if (st.tick >= T1) break;
  stepBeat(engine);
}
let best: Cand | null = null;
for (const c of okList) if (!best || better(c, best)) best = c;
console.log(JSON.stringify({ seed: Number(seed), from: T0, to: T1, ticksInWindow, examined, okCount: okList.length, best, closest }));
