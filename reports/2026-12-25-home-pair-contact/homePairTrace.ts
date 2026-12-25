/**
 * 異種の組（意識直後の山の民×海の民）の接触を拍ごと・個体ごとに追う（強制した場面。実走の事例ではない。src・scripts は変えない）。
 * place / advanceToFlood / beat / formation の入口は scripts/birthChainVerification.ts の写し（あちらは export していない）。
 * 反事実はこのハーネスから実行時の状態を書き換えて行う。段の名は JUDGMENT_STAGES の run を包んで読むだけ（返り値は変えない）。
 * 使い方: npx tsx reports/2026-12-25-home-pair-contact/homePairTrace.ts <シード 1000|1148|1296>
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import type { SimulationWorldState } from '../../src/models/WorldState';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { bodyTermsOf, tidePhaseOf } from '../../src/models/BodyTerms';
import { SeededRandom } from '../../src/utils/prng';
import { bandAt, nearestAtLevel, nearestInLevels, terrainLevelAt } from '../../src/models/Geography';
import { BAND_DEFINITIONS } from '../../src/data/biomes';
import { liveBondOf } from '../../src/engine/MateBonds';
import { feltTide } from '../../src/engine/space/Perception';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentMotion';
import { crystalFieldFor } from '../../src/engine/space/CoarseField';
import { amberCrystalPullAt } from '../../src/engine/space/AmberRise';
import { coarseIndex } from '../../src/models/SpaceTypes';
import { clampWorld } from '../../src/data/worldScale';
import { JUDGMENT_STAGES } from '../../src/models/OneJudgment';
import { SOCIAL_TIDE_TICKS } from '../../src/data/worldConstants';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const FORM_BEATS = 150;

// 段の名と段が返した行き先（読むだけ）
const decided = new Map<WorldAgent, { stage: string; x: number; y: number }>();
for (const s of JUDGMENT_STAGES) {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p) decided.set(c.agent, { stage: s.name, x: p.x, y: p.y });
    return p;
  };
}

const feltPhase = (state: SimulationWorldState): 'low_tide' | 'high_tide' => tidePhaseOf(bodyTermsOf({ species: 'abyssal' } as WorldAgent), feltTide(computeEnvClocks(state, false)));

interface Case {
  name: string;
  level: number;
  cycle: 'home' | 'excursion';
  tide: '満ち始め' | '干潮0時';
  /** 満ち始めから更に何拍、人のいない世界を進めてから置くか */
  offset?: number;
  /** どちらの段の組の母を写すか（B は同じ段の元の場面と同じ母） */
  zeroCrystal?: boolean;
  moveCrystal?: boolean;
  noAmber?: boolean;
  pin?: 'abyssal' | 'highlander';
}
const A1 = { level: 0.45, cycle: 'excursion' as const, tide: '満ち始め' as const };
const A2 = { level: 0.66, cycle: 'home' as const, tide: '満ち始め' as const };
const CASES: Case[] = [
  { name: 'A1', ...A1 },
  { name: 'A2', ...A2 },
  { name: 'B1', ...A2, cycle: 'excursion' },
  { name: 'B2', ...A1, cycle: 'home' },
  { name: 'C1', ...A2, zeroCrystal: true },
  { name: 'C2', ...A1, zeroCrystal: true },
  { name: 'D1', ...A2, moveCrystal: true },
  { name: 'D2', ...A2, noAmber: true },
  { name: 'E-low0', ...A2, tide: '干潮0時' },
  ...[15, 30, 45, 60, 90].map((offset) => ({ name: `E+${offset}`, ...A2, offset })),
  { name: 'F-abPinned', ...A2, pin: 'abyssal' as const },
  { name: 'F-hlPinned', ...A2, pin: 'highlander' as const },
];

/** 出生の鎖の母の割り当て（seeds の並び i：段0.45 は i%2===0、段0.66 は i%2===1 で山の民が母） */
const hlMotherOf = (level: number): boolean => {
  const i = [1000, 1148, 1296].indexOf(seed);
  return level === 0.45 ? i % 2 === 0 : i % 2 === 1;
};

function advanceToFlood(engine: SimulationEngine): void {
  const s = engine.getState();
  s.agents = [] as typeof s.agents;
  s.agentGrid = null;
  let sawLow = false;
  for (let i = 0; i < SOCIAL_TIDE_TICKS * 2; i++) {
    stepBeat(engine);
    s.agents = [] as typeof s.agents;
    s.agentGrid = null;
    s.threats = [];
    if (feltPhase(s) === 'low_tide') sawLow = true;
    else if (sawLow) return;
  }
  throw new Error('潮の満ち始めが2周期のうちに見つかりません');
}

const f2 = (v: number): string => v.toFixed(2);
const f3 = (v: number): string => v.toFixed(3);

function run(c: Case): void {
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  const cf = crystalFieldFor(seed);
  const savedPull = cf.pull.slice();
  if (c.zeroCrystal) cf.pull.fill(0);
  try {
    if (c.tide === '満ち始め') advanceToFlood(engine);
    const state = engine.getState();
    for (let i = 0; i < (c.offset ?? 0); i++) {
      stepBeat(engine);
      state.agents = [] as typeof state.agents;
      state.agentGrid = null;
      state.threats = [];
    }
    const M = state.scale.sizeM;
    const rng = new SeededRandom(seed);
    const p = nearestInLevels(0.5, 0.45, c.level - 0.01, c.level + 0.01);
    const hlMother = hlMotherOf(c.level);
    const species = hlMother ? (['highlander', 'abyssal'] as const) : (['abyssal', 'highlander'] as const);
    const f = new WorldAgent(state.nextId++, species[0], p.x, p.y, state, rng);
    const m = new WorldAgent(state.nextId++, species[1], p.x, p.y, state, rng);
    f.sex = 'female';
    m.sex = 'male';
    for (const x of [f, m]) {
      x.x = p.x; x.y = p.y; x.age = x.maxAge * 0.3; x.energy = 90; x.satiety = 90; x.cooldown = 0; x.gestationTimer = 0;
    }
    m.x += 0.0005;
    const hl = f.species === 'highlander' ? f : m;
    const ab = hl === f ? m : f;
    hl.genesis = 'conscious';
    hl.genesisTimer = 0;
    hl.awareOf = { kind: 'abyssal', id: ab.id };
    hl.awareX = ab.x;
    hl.awareY = ab.y;
    hl.awareSeen = state.tick;
    ab.cycleState = c.cycle;
    if (c.tide === '満ち始め') ab.lastCyclePhase = feltPhase(state);
    state.agents = [f, m] as typeof state.agents;
    state.agentGrid = null;
    state.threats = [];
    state.quests = [];
    const gc = state.greatCrystal;
    const gc0 = { x: gc.x, y: gc.y };
    if (c.moveCrystal) {
      gc.x = clampWorld(gc0.x + 1.0, 0.04);
      gc.y = clampWorld(gc0.y - 0.5, 0.04);
    }
    if (c.noAmber) state.shiohakuNodes = [];

    const startTick = state.tick;
    const who = [['hl', hl], ['ab', ab]] as const;
    console.log(`\n## case ${c.name} seed=${seed} level=${c.level} cycle=${c.cycle} tide=${c.tide}${c.offset ? `+${c.offset}` : ''} mother=${f.species} placedAtTick=${startTick} sizeM=${M} contactLimit=${(0.085 * FORCE_REFERENCE_SIDE_M).toFixed(0)}m`);
    console.log(`crystal(state)=(${f3(gc.x)},${f3(gc.y)}) level ${f3(terrainLevelAt(gc.x, gc.y))}${c.moveCrystal ? ` moved from (${f3(gc0.x)},${f3(gc0.y)})` : ''} | crystalField=(${f3(cf.x)},${f3(cf.y)}) pullAtSpot(original)=${savedPull[coarseIndex(p.x, p.y)].toExponential(3)} inUse=${cf.pull[coarseIndex(p.x, p.y)].toExponential(3)} | spot=(${f3(p.x)},${f3(p.y)}) level ${f3(terrainLevelAt(p.x, p.y))} amberNodes=${state.shiohakuNodes.length}`);
    const n88 = nearestAtLevel(p.x, p.y, 0.88);
    const n88d = Math.hypot(n88.x - p.x, n88.y - p.y) * M;
    console.log(`nearestAtLevel(spot,0.88)=(${f3(n88.x)},${f3(n88.y)}) dist ${n88d.toFixed(0)}m`);

    const metres = (): number => Math.hypot(f.x - m.x, f.y - m.y) * M;
    const distC = (a: WorldAgent): number => Math.hypot(a.x - gc.x, a.y - gc.y) * M;
    /** この拍の変位と、拍の初めの行き先への向きの cos（行き先がない・動いていないなら '-'）。detour＝拍の終わりに障害物を伝っている */
    const heading = new Map<WorldAgent, string>();
    const row = (beatNo: number, moved: Map<WorldAgent, number>, contact: boolean, accrued: boolean): string => {
      const lines = [
        `beat ${beatNo} tick ${state.tick} feltPhase ${feltPhase(state)} | pair ${metres().toFixed(1)}m perceive hl>ab=${+perceivesPerson(state, hl, ab)} ab>hl=${+perceivesPerson(state, ab, hl)} contact=${+contact} accrued=${+accrued} bond hl=${f2(liveBondOf(state, hl, ab.id))} ab=${f2(liveBondOf(state, ab, hl.id))}`,
      ];
      for (const [tag, a] of who) {
        const d = decided.get(a);
        const t = a.motion?.target;
        let s = `  ${tag} pos(${f3(a.x)},${f3(a.y)}) L=${f3(terrainLevelAt(a.x, a.y))} band=${bandAt(a.x, a.y)}:${BAND_DEFINITIONS[bandAt(a.x, a.y)].label} zone=${a.getZone()} cycle=${a.cycleState} homeward=${a.homeward?.reason ?? 'none'} stage=${d?.stage ?? '-'} intent=「${a.intent}」`;
        if (t) {
          s += ` target L=${f3(terrainLevelAt(t.x, t.y))} ${(Math.hypot(t.x - a.x, t.y - a.y) * M).toFixed(0)}m rel=${a.motion!.rel}`;
          if (d && Math.hypot(d.x - t.x, d.y - t.y) > 1e-9) s += ` (stageTarget differs: L=${f3(terrainLevelAt(d.x, d.y))})`;
        } else s += ' target=-';
        s += ` moved=${(moved.get(a) ?? 0).toFixed(1)}m moveCosToPrevTarget=${heading.get(a) ?? '-'} detour=${a.detour ? 1 : 0} leave=${a.motion?.leave ? 1 : 0} energy=${a.energy.toFixed(1)} mist=${f3(a.spatial.mist)} wind=${f3(a.spatial.wind)}`;
        if (a === ab) {
          const cx = gc.x - a.x, cy = gc.y - a.y;
          let cos = '-';
          if (t) {
            const tx = t.x - a.x, ty = t.y - a.y;
            const den = Math.hypot(tx, ty) * Math.hypot(cx, cy);
            if (den > 0) cos = f3((tx * cx + ty * cy) / den);
          }
          s += ` | dCrystal=${distC(a).toFixed(0)}m targetToCrystal=${t ? (Math.hypot(t.x - gc.x, t.y - gc.y) * M).toFixed(0) + 'm' : '-'} cos=${cos} pull=${cf.pull[coarseIndex(a.x, a.y)].toExponential(2)} amberPull=${f3(amberCrystalPullAt(seed, a.x, a.y))}`;
        }
        lines.push(s);
      }
      return lines.join('\n');
    };
    console.log(row(0, new Map(), metres() < 0.085 * FORCE_REFERENCE_SIDE_M, false));

    let i = 0, contactBeats = 0, firstLost = 0, best = 0, unmetD = 0, unmetP = 0, accruedBeats = 0;
    let prevContact = true;
    let lastPrinted = 0;
    let lastRow = '';
    const closest = new Map(who.map(([, a]) => [a, distC(a)]));
    const contactList: number[] = [];
    const accruedList: number[] = [];
    const events: string[] = [];
    const prev = new Map(who.map(([t, a]) => [t, `${a.cycleState}/${a.homeward?.reason ?? 'none'}`]));
    const holdOne = c.pin === 'abyssal' ? ab : c.pin === 'highlander' ? hl : null;
    const hx = holdOne?.x ?? 0, hy = holdOne?.y ?? 0;
    for (; i < FORM_BEATS && hl.genesis === 'conscious' && !(f.partnerId === m.id && m.partnerId === f.id); ) {
      if (c.noAmber) state.shiohakuNodes = [];
      const from = new Map(who.map(([, a]) => [a, { x: a.x, y: a.y }]));
      const aim = new Map(who.map(([, a]) => [a, a.motion ? { x: a.motion.target.x, y: a.motion.target.y } : null]));
      if (holdOne) {
        const t0 = state.tick;
        while (state.tick === t0) {
          holdOne.x = hx; holdOne.y = hy; holdOne.vx = holdOne.vy = 0;
          engine.step();
        }
      } else stepBeat(engine);
      state.agents = state.agents.filter((a) => a === f || a === m || a.motherId === f.id) as typeof state.agents;
      state.agentGrid = null;
      state.threats = [];
      i++;
      const moved = new Map(who.map(([, a]) => [a, Math.hypot(a.x - from.get(a)!.x, a.y - from.get(a)!.y) * M]));
      for (const [, a] of who) {
        const o = from.get(a)!, t = aim.get(a)!;
        const mx = a.x - o.x, my = a.y - o.y;
        const den = t ? Math.hypot(mx, my) * Math.hypot(t.x - o.x, t.y - o.y) : 0;
        heading.set(a, t && den > 0 && moved.get(a)! >= 1 ? f3((mx * (t.x - o.x) + my * (t.y - o.y)) / den) : '-');
      }
      const dOk = metres() < 0.085 * FORCE_REFERENCE_SIDE_M;
      const pOk = perceivesPerson(state, f, m) && perceivesPerson(state, m, f);
      if (!dOk) unmetD++;
      if (!pOk) unmetP++;
      const contact = dOk && pOk;
      const e = hl.bondWith.find((x) => x.id === ab.id);
      const accrued = (!!e && e.t === state.tick) || hl.partnerId !== null;
      if (accrued) { accruedBeats++; accruedList.push(i); }
      if (contact) { contactBeats++; contactList.push(i); } else if (!firstLost) firstLost = i;
      best = Math.max(best, Math.min(liveBondOf(state, f, m.id), liveBondOf(state, m, f.id)));
      for (const [tag, a] of who) {
        closest.set(a, Math.min(closest.get(a)!, distC(a)));
        const now = `${a.cycleState}/${a.homeward?.reason ?? 'none'}`;
        if (now !== prev.get(tag)) {
          events.push(`beat ${i} ${tag}: cycle/homeward ${prev.get(tag)} -> ${now} (feltPhase ${feltPhase(state)}, stage ${decided.get(a)?.stage})`);
          prev.set(tag, now);
        }
      }
      lastRow = row(i, moved, contact, accrued);
      if (i <= 12 || contact !== prevContact) { console.log(lastRow); lastPrinted = i; }
      prevContact = contact;
    }
    if (lastPrinted !== i) console.log(lastRow);
    for (const ev of events) console.log(`event ${ev}`);
    const bonded = f.partnerId === m.id && m.partnerId === f.id;
    console.log(`contactBeatList ${JSON.stringify(contactList)}`);
    console.log(`accruedBeatList ${JSON.stringify(accruedList)}`);
    console.log(`SUMMARY ${JSON.stringify({
      case: c.name, seed, beats: i, bonded, contactBeats, accruedBeats, firstLost: firstLost || null, unmetDist: unmetD, unmetPerc: unmetP,
      maxBond: +best.toFixed(2), endPairM: +metres().toFixed(0), hlGenesis: hl.genesis,
      abClosestCrystalM: +closest.get(ab)!.toFixed(0), abEndCrystalM: +distC(ab).toFixed(0), hlClosestCrystalM: +closest.get(hl)!.toFixed(0), hlEndCrystalM: +distC(hl).toFixed(0),
      nearest088M: +n88d.toFixed(0), abEndL: +terrainLevelAt(ab.x, ab.y).toFixed(3), hlEndL: +terrainLevelAt(hl.x, hl.y).toFixed(3), events: events.length,
    })}`);
    if (crystalFieldFor(seed) !== cf) throw new Error('crystalField cache was replaced');
  } finally {
    cf.pull.set(savedPull);
  }
}

for (const c of CASES) run(c);
