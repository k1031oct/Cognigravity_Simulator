/** 仮想計算：創世の山の民を1人ずつ取り出し、反抗の段の行き先（関係記憶なし＝nearestAtLevel 0.52）へ、拍ごとに行き先を引き直しながら moveAgent だけで歩かせる */
import { newEngine } from './timescale/lib';
import { nearestAtLevel, levelOf, bandAt, useGeography } from '../src/models/Geography';
import { moveAgent, planMotion } from '../src/models/AgentMotion';
import { spatialStep } from '../src/engine/space/SpatialMovement';
const seed = +process.argv[2], days = +process.argv[3];
const s = newEngine(seed).getState(); useGeography(seed);
const all = s.agents.filter((a) => a.species === 'highlander'); s.threats = []; s.agentGrid = null;
const M = s.scale.sizeM; const out = { arrived: 0, stuck: 0 }; const stuck: string[] = []; const arr: number[] = [];
const cap = Date.now() + 100000; let done = 0;
for (const a of all) {
  if (Date.now() > cap) break; done++;
  s.agents = [a]; const x0 = a.x, y0 = a.y; let hit = -1; const pos: number[][] = [];
  for (let b = 0; b < days * 240 && hit < 0; b++) {
    s.tick++; const t = nearestAtLevel(a.x, a.y, 0.52); const dx = t.x - a.x, dy = t.y - a.y;
    planMotion(a, t, spatialStep(s, a, dx, dy, Math.hypot(dx, dy) || 0.001), null, null);
    for (let i = 0; i < 360; i++) moveAgent(a, s, 1 / 360, false, []);
    a.energy = 80; pos.push([a.x, a.y]);
    if (a.getZone() === 'tidal' && Math.hypot(t.x - a.x, t.y - a.y) <= 0.02) hit = b + 1;
  }
  if (hit > 0) { out.arrived++; arr.push(hit); } else { out.stuck++; const q = pos.slice(-240); const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
    stuck.push(`id${a.id} (${x0.toFixed(3)},${y0.toFixed(3)})->(${a.x.toFixed(3)},${a.y.toFixed(3)}) band${bandAt(a.x, a.y)} lv${levelOf(a).toFixed(3)} 終日の幅${(Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * M).toFixed(0)}m detour${a.detour ? 1 : 0}`); }
}
arr.sort((p, q) => p - q);
console.log(`seed ${seed} 対象${done}/${all.length} 着いた${out.arrived} 着かない${out.stuck} 着くまでの拍 中央${arr[arr.length >> 1]} 最大${arr[arr.length - 1]}`); console.log(stuck.join('\n'));
