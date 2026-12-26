import { newEngine } from './timescale/lib';
import { nearestAtLevel, bandAt, useGeography } from '../src/models/Geography';
import { moveAgent, planMotion } from '../src/models/AgentMotion';
import { spatialStep } from '../src/engine/space/SpatialMovement';
const s = newEngine(1148).getState(); useGeography(1148); const a = s.agents.find((x) => x.id === 66)!; s.agents = [a]; s.threats = []; s.agentGrid = null;
for (const p of process.argv.slice(2)) { const [n, x, y] = p.split(':'); a.x = +x; a.y = +y; a.vx = a.vy = 0; a.detour = null; a.loopHand = 0 as never; let at = -1; const cells = new Set<string>();
  for (let b = 0; b < 480 && at < 0; b++) { s.tick++; const t = nearestAtLevel(a.x, a.y, 0.52); const dx = t.x - a.x, dy = t.y - a.y; planMotion(a, t, spatialStep(s, a, dx, dy, Math.hypot(dx, dy) || .001), null, null); for (let i = 0; i < 360; i++) moveAgent(a, s, 1 / 360, false, []); a.energy = 80; cells.add(a.x.toFixed(3) + a.y.toFixed(3)); if (Math.hypot(t.x - a.x, t.y - a.y) <= .015) at = b + 1; }
  console.log(n, at > 0 ? `行き先の92m以内まで${at}拍` : '480拍で着かず', `終わり(${a.x.toFixed(3)},${a.y.toFixed(3)}) 帯${bandAt(a.x, a.y)}`); }
