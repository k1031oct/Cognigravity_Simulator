/**
 * 道しるべ（SpatialCountermeasures.setWaymark。対策 set_waymark）の在場の構造確認。実走ではなく、状態を強制して対策を直接実行する（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/waymarkAtStructureCheck.ts
 * 新規：迷った記憶の場所 at を本人から 0m／59m／61m／300m に置く。手入れ：既存の道しるべ（at の近く＝MARK_APART_M 未満）を本人から 0m／59m／61m に置く。
 * 材の帯（materials＝帯4）が手の届く帯域に含まれる y で呼ぶ。量0・帯域外も在場している場合で確認。
 * 種族は山の民・海の民（シード1000の人間は0人のため強制していない＝未検証）。測定のための全体状態は判断へ戻さない。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { executeSpatialCountermeasure } from '../../src/engine/space/SpatialCountermeasures';
import { reachableBands } from '../../src/engine/Harvesting';
import { getSpeciesDefinition } from '../../src/models/EcosystemGrid';
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { runBeats } from '../timescale/clock';

/** 地形の段 level の所へ置く（以前の世界の y は地形の段だった。始まりの土地の中で、横の位置は中ほど） */
const atLevel = (a: { x: number; y: number }, level: number): void => { Object.assign(a, homelandAtLevel(homelandX(0.5), level)); };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sp = state.space;
const sizeM = state.scale.sizeM;
const defs = state.ecosystem.species.map((s) => ({ s, d: getSpeciesDefinition(s.speciesId) }));
const mat = () => defs.reduce((t, { s, d }) => (d.product === 'materials' ? t + s.patches.reduce((v, p) => v + p, 0) : t), 0);
const bands4 = [...new Set(defs.filter(({ d }) => d.product === 'materials').map(({ d }) => d.band))];
const ys = Array.from({ length: 101 }, (_, i) => i / 100);
const out: string[] = [`材（materials）の帯 [${bands4}]`];
for (const species of ['highlander', 'abyssal'] as const) {
  const a = state.agents.find((x) => x.species === species);
  if (!a) { out.push(`${species}: 該当者なし（未検証）`); continue; }
  const yIn = ys.find((y) => { atLevel(a, y); return reachableBands(a).some((b) => bands4.includes(b)); });
  const yOut = ys.find((y) => { atLevel(a, y); return !reachableBands(a).some((b) => bands4.includes(b)); });
  if (yIn === undefined) { out.push(`${species}: 帯4が手の届くyなし（未検証）`); continue; }
  const run = (label: string, mode: 'new' | 'tend', offM: number, y: number, zero = false) => {
    atLevel(a, y); a.energy = 100;
    sp.waymarks.length = 0; sp.landmarks.length = 0; a.spatial.memories.length = 0;
    const ox = a.x + offM / sizeM;
    if (mode === 'new') a.spatial.memories.push({ kind: 'astray', cell: 0, x: ox, y: a.y, tick: state.tick } as any);
    else {
      a.spatial.memories.push({ kind: 'astray', cell: 0, x: ox, y: a.y, tick: state.tick } as any);
      sp.waymarks.push({ x: ox, y: a.y, authorId: -1, tick: 0, wear: 0.6 } as any);
    }
    const saved = defs.map(({ s }) => s.patches.slice());
    if (zero) for (const { s, d } of defs) if (d.product === 'materials') s.patches.fill(0);
    const eco0 = mat(), e0 = a.energy, wm0 = sp.waymarks.length, lm0 = sp.landmarks.length, set0 = sp.stats.waymarksSet, w0 = sp.waymarks[0]?.wear;
    const r = executeSpatialCountermeasure(state, 'set_waymark', a, 10);
    out.push(`${species}/${label}（本人から${offM}m。本人の段=${y.toFixed(2)}）: 戻り値${r} 生態系変化${(mat() - eco0).toFixed(4)} 体力変化${a.energy - e0} 道しるべ数増${sp.waymarks.length - wm0} landmark増${sp.landmarks.length - lm0} waymarksSet増${sp.stats.waymarksSet - set0}${mode === 'tend' ? ` wear変化${((sp.waymarks[0]?.wear ?? 0) - (w0 ?? 0)).toFixed(2)}` : ''}`);
    defs.forEach(({ s }, i) => s.patches.splice(0, s.patches.length, ...saved[i]));
  };
  for (const off of [0, 59, 61, 300]) run('新規', 'new', off, yIn);
  for (const off of [0, 59, 61]) run('手入れ', 'tend', off, yIn);
  run('新規 在場・量0', 'new', 0, yIn, true);
  if (yOut !== undefined) run('新規 在場・帯4が手の届く帯域外', 'new', 0, yOut);
  // 記憶なし：at は本人自身（常に在場）
  atLevel(a, yIn); a.energy = 100; sp.waymarks.length = 0; sp.landmarks.length = 0; a.spatial.memories.length = 0;
  const e0 = a.energy; const r = executeSpatialCountermeasure(state, 'set_waymark', a, 10);
  out.push(`${species}/新規 記憶なし（at は本人）: 戻り値${r} 体力変化${a.energy - e0} 道しるべ数${sp.waymarks.length}`);
}
console.log(out.join('\n'));
