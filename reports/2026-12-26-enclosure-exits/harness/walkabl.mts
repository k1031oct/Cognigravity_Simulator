/** 囲いの升に置いた反抗した山の民を、行き先の決め方（NativeWays.bandAim）と実際の移動（planMotion・moveAgent）で最大480拍歩かせる。引数：木の根 シード 囲いの印 標本の数 [名前:x:y …] */
import { readFileSync } from 'node:fs';
const [root, seedS, mask, nS, ...named] = process.argv.slice(2);
const { newEngine } = await import(`${root}/scripts/timescale/lib.ts`);
const { nearestAtLevel, bandAt, useGeography, homeland } = await import(`${root}/src/models/Geography.ts`);
const { geoIndex, GEO_COLS, GEO_PER_X, GEO_PER_Y } = await import(`${root}/src/models/geo/GeoGrid.ts`);
const { moveAgent, planMotion } = await import(`${root}/src/models/AgentMotion.ts`);
const { bandAim } = await import(`${root}/src/engine/NativeWays.ts`);
const { spatialStep } = await import(`${root}/src/engine/space/SpatialMovement.ts`);
const m = readFileSync(mask); const seed = +seedS;
const s = newEngine(seed).getState(); useGeography(seed);
const a = s.agents.find((x: any) => x.species === 'highlander'); s.agents = [a]; s.threats = []; s.agentGrid = null;
const from: [string, number, number][] = named.map((p) => { const [n, x, y] = p.split(':'); return [n, +x, +y]; });
const h = homeland(); const cells: number[] = [];
for (let r = Math.round(h.y * GEO_PER_Y); r < Math.round((h.y + 1) * GEO_PER_Y); r++) for (let c = Math.round(h.x * GEO_PER_X); c < Math.round((h.x + 1) * GEO_PER_X); c++) { const i = r * GEO_COLS + c; if (m[i] === 2) cells.push(i); }
const n = Math.min(+nS, cells.length); for (let k = 0; k < n; k++) { const i = cells[Math.floor(((k + 0.5) * cells.length) / n)]; from.push([`升${i}`, ((i % GEO_COLS) + 0.5) / GEO_PER_X, (Math.floor(i / GEO_COLS) + 0.5) / GEO_PER_Y]); }
const outs: number[] = [], ats: number[] = []; let nw = 0, nwArr = 0;
for (const [name, x, y] of from) { a.x = x; a.y = y; a.vx = a.vy = 0; a.detour = null; a.loopHand = 0; a.loopExits = { cells: [], tx: 0, ty: 0 }; if (a.noWay) { const z: any[] = []; z.push = () => 0; a.noWay = z; } a.motion = null; a.bondWith = []; a.partnerId = null; a.isRebel = true;
  let at = -1, left = -1, know = -1; for (let b = 0; b < 480 && at < 0; b++) { s.tick++; const t = bandAim(s, a, 0.52, '測定'); const dx = t.x - a.x, dy = t.y - a.y; planMotion(a, t, spatialStep(s, a, dx, dy, Math.hypot(dx, dy) || 0.001), null, null); for (let i = 0; i < 360; i++) moveAgent(a, s, 1 / 360, false, []); a.energy = 80; if (know < 0 && a.noWay?.length) know = b + 1; if (left < 0 && !(m[geoIndex(a.x, a.y)] & 2)) left = b + 1; if (Math.hypot(t.x - a.x, t.y - a.y) <= 0.015) at = b + 1; }
  if (name.startsWith('升')) { outs.push(left); ats.push(at); if (a.noWay?.length) { nw++; if (at > 0) nwArr++; } }
  if (!name.startsWith('升') || (at < 0 && process.env.V)) console.log(`${name} 始まり帯${bandAt(x, y)}：囲いを出た ${left}拍、着いた ${at}拍、着けないと知った ${know}拍（覚え${a.noWay?.length ?? '-'}）、終わり(${a.x.toFixed(3)},${a.y.toFixed(3)}) 帯${bandAt(a.x, a.y)}`); }
const med = (v: number[]): number => { const q = v.filter((k) => k > 0).sort((p, r) => p - r); return q[q.length >> 1] ?? -1; };
console.log(`seed ${seed} 始まりの土地の囲いの升 ${cells.length}、標本 ${n}：囲いを出た ${outs.filter((v) => v > 0).length}（中央 ${med(outs)}拍）、行き先に着いた ${ats.filter((v) => v > 0).length}（中央 ${med(ats)}拍）、着けないと知った人 ${nw}（うち着いた ${nwArr}）`);
