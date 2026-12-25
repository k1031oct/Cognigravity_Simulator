// counterfactual movement-only replay of the failing 1001 trips (real moveAgent): partner-hold on (partner at its recorded per-beat positions) vs off. usage: npx tsx partnerReplay.ts
import * as fs from 'node:fs';
import { bandAt, nearestAtLevel, useGeography } from '../../src/models/Geography';
import { moveAgent, planMotion } from '../../src/models/AgentMotion';
import { newEngine } from '../../scripts/timescale/lib';
import { stepBeat } from '../../scripts/timescale/clock';
const engine = newEngine(1001);
const state = engine.getState();
useGeography(1001);
stepBeat(engine);
const M = state.scale.sizeM;
const ab = state.agents.find((a) => a.species === 'abyssal')!;
const hi = state.agents.find((a) => a.species === 'highlander')!;
state.agents = [ab, hi]; state.agentGrid = null; state.threats = [];
ab.partnerId = hi.id; hi.partnerId = ab.id; hi.energy = 100;
const energy = ab.energy;
const rows = fs.readFileSync(new URL('./tripProbe_1001.tsv', import.meta.url), 'utf8').trim().split('\n').slice(2).map((l) => l.split('\t'));
const out: string[] = [];
for (const id of ['217', '119', '116']) {
  const R = rows.filter((r) => r[1] === id);
  for (const [name, mode] of [['partner hold ON (recorded partner positions)', 1], ['partner hold OFF', 0]] as const) {
    Object.assign(ab, { x: Number(R[0][2]), y: Number(R[0][3]), vx: 0, vy: 0, detour: null });
    let arrivedBeat = -1, minD = Infinity, maxD = 0;
    for (let i = 0; i < R.length; i++) {
      const r = R[i];
      ab.energy = energy;
      if (bandAt(ab.x, ab.y) >= 5) { arrivedBeat = i; break; }
      const d = Math.hypot(ab.x - Number(r[16]), ab.y - Number(r[17])) * M;
      minD = Math.min(minD, d); maxD = Math.max(maxD, d);
      hi.x = Number(r[12]); hi.y = Number(r[13]);
      const t = nearestAtLevel(ab.x, ab.y, 0.88);
      planMotion(ab, t, { rel: 1, ux: t.x - ab.x, uy: t.y - ab.y, leave: false } as never, mode && r[9] === '1' ? hi : null, null);
      ab.motion!.cos = 1; ab.motion!.sin = 0; ab.motion!.rel = 1;
      for (let k = 0; k < 360; k++) moveAgent(ab, state, 1 / 360, false);
    }
    out.push(`ab${id} ${name}: real trip beats=${R.length}; replay reached feed band at beat-start #${arrivedBeat} (-1=never within real trip length); distFromBond at beat starts ${minD.toFixed(0)}-${maxD.toFixed(0)}m`);
  }
}
fs.writeFileSync(new URL('./partnerReplay_1001.txt', import.meta.url), out.join('\n') + '\n');
console.log(out.join('\n'));
