/**
 * 大結晶の場の静的な分布（3シード）と、通常の世界（シード1000・全人口）の短い実走の集計（src は変えない。段の名は run を包んで読むだけ）。
 * 使い方: npx tsx reports/2026-12-25-home-pair-contact/homeCensus.ts [拍数=240] [打ち切り秒=1080]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WorldAgent } from '../../src/models/WorldAgent';
import { homeland, inHomeland, nearestInLevels, terrainLevelAt } from '../../src/models/Geography';
import { crystalFieldFor } from '../../src/engine/space/CoarseField';
import { coarseIndex, COARSE_CELLS, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y } from '../../src/models/SpaceTypes';
import { JUDGMENT_STAGES } from '../../src/models/OneJudgment';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const BEATS = Number(process.argv[2] ?? 240);
const CAP_S = Number(process.argv[3] ?? 1080);

const decided = new WeakMap<WorldAgent, { stage: string; x: number; y: number; tick: number }>();
for (const s of JUDGMENT_STAGES) {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p) decided.set(c.agent, { stage: s.name, x: p.x, y: p.y, tick: c.state.tick });
    return p;
  };
}

const q = (v: number[]): string => {
  if (!v.length) return 'n=0';
  const s = [...v].sort((a, b) => a - b);
  const at = (p: number): string => s[Math.min(s.length - 1, Math.floor(p * s.length))].toExponential(2);
  return `n=${s.length} min=${at(0)} median=${at(0.5)} p90=${at(0.9)} p99=${at(0.99)} max=${s[s.length - 1].toExponential(2)} >0.01:${s.filter((x) => x > 0.01).length}`;
};

console.log('# static');
for (const seed of [1000, 1148, 1296]) {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const state = engine.getState();
  const M = state.scale.sizeM;
  const cf = crystalFieldFor(seed);
  const gc = state.greatCrystal;
  const h = homeland();
  console.log(`\nseed ${seed} sizeM=${M} homeland origin=(${h.x},${h.y}) greatCrystal=(${gc.x.toFixed(3)},${gc.y.toFixed(3)}) level=${terrainLevelAt(gc.x, gc.y).toFixed(3)} inHomeland=${inHomeland(gc)} fieldCrystal=(${cf.x.toFixed(3)},${cf.y.toFixed(3)}) iterations=${cf.iterations}`);
  const centre = (i: number): { x: number; y: number } => ({ x: ((i % COARSE_COLS) + 0.5) / COARSE_PER_X, y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y });
  const all = Array.from({ length: COARSE_CELLS }, (_, i) => i);
  const home = all.filter((i) => inHomeland(centre(i)));
  console.log(`coarse cells: world ${COARSE_CELLS}, homeland ${home.length} (cell ${(M / COARSE_PER_X).toFixed(0)}m x ${(M / COARSE_PER_Y).toFixed(0)}m)`);
  for (const level of [0.45, 0.66, 0.88]) {
    const cells = home.filter((i) => Math.abs(terrainLevelAt(centre(i).x, centre(i).y) - level) <= 0.02);
    console.log(`homeland cells at level ${level}±0.02: pull ${q(cells.map((i) => cf.pull[i]))}`);
  }
  console.log(`all homeland cells: pull ${q(home.map((i) => cf.pull[i]))}`);
  const hot = all.filter((i) => cf.pull[i] > 0.01);
  const rad = Math.max(0, ...hot.map((i) => Math.hypot(centre(i).x - gc.x, centre(i).y - gc.y) * M));
  console.log(`cells with pull>0.01 (world): ${hot.length}, in homeland: ${hot.filter((i) => inHomeland(centre(i))).length}; max radius from crystal to such a cell centre: ${rad.toFixed(0)}m`);
  for (const level of [0.45, 0.66]) {
    const p = nearestInLevels(0.5, 0.45, level - 0.01, level + 0.01);
    console.log(`pair spot level ${level}: (${p.x.toFixed(3)},${p.y.toFixed(3)}) inHomeland=${inHomeland(p)} pull=${cf.pull[coarseIndex(p.x, p.y)].toExponential(2)} distToCrystal=${(Math.hypot(p.x - gc.x, p.y - gc.y) * M).toFixed(0)}m`);
  }
}

console.log('\n# natural run seed 1000 (full population, stepBeat)');
const t0 = Date.now();
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const BINS = ['<0.6', '0.6-0.68', '0.68-0.82', '0.82-0.9', '>0.9'];
const bin = (L: number): number => (L < 0.6 ? 0 : L < 0.68 ? 1 : L < 0.82 ? 2 : L <= 0.9 ? 3 : 4);

function census(beat: number): void {
  const state = engine.getState();
  const M = state.scale.sizeM;
  const gc = state.greatCrystal;
  const count = (sp: string): WorldAgent[] => state.agents.filter((a) => a.species === sp);
  const abs = count('abyssal');
  const table = new Map<string, number[]>();
  for (const a of abs) {
    const row = table.get(a.cycleState) ?? [0, 0, 0, 0, 0];
    row[bin(terrainLevelAt(a.x, a.y))]++;
    table.set(a.cycleState, row);
  }
  const d = abs.map((a) => Math.hypot(a.x - gc.x, a.y - gc.y) * M).sort((a, b) => a - b);
  const stages = new Map<string, number>();
  let homeN = 0, homeNear = 0;
  for (const a of abs) {
    const s = decided.get(a);
    const name = s && s.tick === state.tick ? s.stage : '(no decision this beat)';
    stages.set(name, (stages.get(name) ?? 0) + 1);
    if (name === '故郷の帯') {
      homeN++;
      if (Math.hypot(s!.x - a.x, s!.y - a.y) * M <= 91) homeNear++;
    }
  }
  console.log(`\nbeat ${beat} elapsed ${((Date.now() - t0) / 1000).toFixed(0)}s agents=${state.agents.length} abyssal=${abs.length} highlander=${count('highlander').length}`);
  console.log(`  cycle x levelbin[${BINS.join(', ')}]: ${[...table].map(([k, v]) => `${k}=[${v.join(',')}]`).join(' ')}`);
  console.log(`  dist to crystal m: min=${d[0]?.toFixed(0)} median=${d[Math.floor(d.length / 2)]?.toFixed(0)}`);
  console.log(`  deciding stage: ${[...stages].map(([k, v]) => `${k}=${v}`).join(' ')}`);
  console.log(`  stage 故郷の帯: ${homeN}/${abs.length}; own target within 91m: ${homeNear}/${homeN}${homeN ? ` = ${(homeNear / homeN).toFixed(3)}` : ''}`);
  const hls = count('highlander');
  const gen = new Map<string, number>();
  for (const a of hls) gen.set(a.genesis, (gen.get(a.genesis) ?? 0) + 1);
  const conscious = hls.filter((a) => a.genesis === 'conscious');
  console.log(`  highlander genesis: ${[...gen].map(([k, v]) => `${k}=${v}`).join(' ')}; conscious=${conscious.length}`);
  for (const h of conscious) {
    const aw = h.awareOf;
    if (aw?.kind !== 'abyssal') { console.log(`    hl#${h.id} awareOf=${aw ? aw.kind : 'none'} partner=${h.partnerId ?? 'none'}`); continue; }
    const o = state.agents.find((a) => a.id === aw.id);
    console.log(`    hl#${h.id} timer=${h.genesisTimer} L=${terrainLevelAt(h.x, h.y).toFixed(2)} awareOf ab#${aw.id} ${o ? `cycle=${o.cycleState} abL=${terrainLevelAt(o.x, o.y).toFixed(2)} pair=${(Math.hypot(o.x - h.x, o.y - h.y) * M).toFixed(0)}m opposite=${+(o.sex !== h.sex)}` : '(gone)'} partner=${h.partnerId ?? 'none'}`);
  }
}

let done = 0;
for (let beat = 1; beat <= BEATS; beat++) {
  stepBeat(engine);
  done = beat;
  if (beat === 1 || beat % 10 === 0) census(beat);
  if ((Date.now() - t0) / 1000 > CAP_S) break;
}
console.log(`\nran ${done}/${BEATS} beats in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
