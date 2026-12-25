// read-only natural run of seed 1001 up to a beat; for listed abyssals on a forage trip, record per beat the motion plan (partner perceived, partner distance, rel, target) and position. usage: npx tsx tripProbe.ts <seed> <untilBeat> <id,id,...>
import * as fs from 'node:fs';
import { bandAt, nearestAtLevel } from '../../src/models/Geography';
import { PARTNER_HOLD_STOP, forceScale } from '../../src/models/AgentMotion';
import { fingerprint, newEngine } from '../../scripts/timescale/lib';

const [seed, until] = process.argv.slice(2, 4).map(Number);
const ids = new Set(process.argv[4].split(',').map(Number));
const engine = newEngine(seed);
const s = engine.getState();
const M = s.scale.sizeM;
const out = new URL(`./tripProbe_${seed}.tsv`, import.meta.url);
fs.writeFileSync(out, `holdStop_m=${(PARTNER_HOLD_STOP * forceScale(s) * M).toFixed(0)}\nbeat\tab\tx\ty\tdistBond\tband\ttargetDist\trel\tcos\tpartnerSeen\tpartnerDist\tpartnerDistBond\tpx\tpy\tdetour\ttrapped\tbondx\tbondy\n`);
let beats = 0;
while (beats < until) {
  const t = s.tick;
  engine.step(1);
  if (s.tick === t) continue;
  beats++;
  for (const a of s.agents) {
    if (!ids.has(a.id) || !a.forage) continue;
    const m = a.motion;
    const p = s.agents.find((o) => o.id === a.partnerId);
    const d = (u: { x: number; y: number }, v: { x: number; y: number }) => (Math.hypot(u.x - v.x, u.y - v.y) * M).toFixed(0);
    const b = { x: a.bondX, y: a.bondY };
    fs.appendFileSync(out, [beats, a.id, a.x, a.y, d(a, b), bandAt(a.x, a.y), m ? d(a, m.target) : '-', m?.rel.toFixed(2), m?.cos.toFixed(2), m?.partner ? 1 : 0, p ? d(a, p) : '-', p ? d(p, b) : '-', p?.x, p?.y, a.detour ? 1 : 0, a.spatial.trapped ? 1 : 0, b.x, b.y].join('\t') + '\n');
  }
  if (beats % 240 === 0) console.log(`day ${beats / 240} fp=${fingerprint(s)}`);
}
console.log('done');
void nearestAtLevel;
