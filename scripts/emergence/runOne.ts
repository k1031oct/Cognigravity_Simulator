/**
 * 創発の測定の1本（1シード×1条件）。結果を JSON で標準出力へ出す（emergenceReport.mjs から起動される）
 *
 * 使い方: npx tsx scripts/emergence/runOne.ts <シード> <Tick数> <条件> [空間索引の人数の下限]
 *   条件: none（三機構すべて無効）/ trust / returns / expectation / all
 * docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 6章
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { meterOf, INSTITUTION_KINDS, CAPS } from '../../src/engine/EmergenceMeter';
import { SKILL_IDS, type SkillId } from '../../src/models/SkillTypes';
import { FOOD_SOURCES } from '../../src/models/ThreatSocietyTypes';

declare const process: { argv: string[]; stdout: { write(s: string): void }; resourceUsage(): { maxRSS: number } };
import type { Species } from '../../src/models/types';

const [seedArg, ticksArg, cond = 'all', gridArg] = process.argv.slice(2);
const seed = Number(seedArg);
const ticks = Number(ticksArg);
setMechanisms({
  trust: cond === 'all' || cond === 'trust',
  returns: cond === 'all' || cond === 'returns',
  expectation: cond === 'all' || cond === 'expectation',
  gridMinAgents: gridArg !== undefined ? Number(gridArg) : null,
});

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
const ms = new Float32Array(ticks);
const pop = new Uint16Array(ticks);
const t0 = performance.now();
for (let i = 0; i < ticks; i++) {
  const s = performance.now();
  engine.step();
  ms[i] = performance.now() - s;
  pop[i] = state.agents.length;
}
const wallMs = performance.now() - t0;

/** 区間の Tick 時間の中央値・95パーセンタイル・最大と、人口 */
function window(from: number, to: number) {
  const xs = Array.from(ms.subarray(from, to)).sort((a, b) => a - b);
  const ps = Array.from(pop.subarray(from, to));
  if (xs.length === 0) return null;
  return {
    from: from + 1,
    to,
    median: xs[Math.floor(xs.length / 2)],
    p95: xs[Math.floor(xs.length * 0.95)],
    max: xs[xs.length - 1],
    popMin: Math.min(...ps),
    popMax: Math.max(...ps),
    popMean: ps.reduce((a, b) => a + b, 0) / ps.length,
  };
}
// 人口が最も多い1,000 Tick 区間（累積和で探す）
let bestFrom = 0;
if (ticks > 1000) {
  let sum = 0;
  for (let i = 0; i < 1000; i++) sum += pop[i];
  let best = sum;
  for (let i = 1000; i < ticks; i++) {
    sum += pop[i] - pop[i - 1000];
    if (sum > best) {
      best = sum;
      bestFrom = i - 999;
    }
  }
}

const m = meterOf(state);
const institutions = Object.fromEntries(
  INSTITUTION_KINDS.map((k) => {
    const t = m.institutions[k];
    return [k, { ...t, users: t.users.size, carriers: t.carriers.size }];
  })
);
// 概念の担い手は実体の担い手から（使われた時に担い手が分からないため）
institutions.concept.carriers = new Set(state.learning.instances.filter((i) => i.keeperId >= 0).map((i) => i.keeperId)).size;
institutions.pact.carriers = new Set(state.commerce.ledger.pacts.map((p) => p.negotiatorId)).size;

// 技能ごとの実績（終了時に生きている人の要約の合計・平均）
const skills: Record<string, { people: number; tries: number; ok: number; food: number; coin: number; mat: number; ticks: number; harm: number; miss: number }> = {};
for (const a of state.agents) {
  for (const id of SKILL_IDS) {
    const r = a.skills[id as SkillId]?.ret;
    if (!r || r.tries < 1) continue;
    const s = (skills[id] ??= { people: 0, tries: 0, ok: 0, food: 0, coin: 0, mat: 0, ticks: 0, harm: 0, miss: 0 });
    s.people++;
    s.tries += r.tries;
    s.ok += r.ok;
    s.food += r.food;
    s.coin += r.coin;
    s.mat += r.mat;
    s.ticks += r.ticks;
    s.harm += r.harm;
    s.miss += r.miss;
  }
}

// 上限の確認（終了時）
let storiesOver = 0;
let contactsMax = 0;
let expectMax = 0;
for (const a of state.agents) {
  contactsMax = Math.max(contactsMax, a.contacts.length);
  expectMax = Math.max(expectMax, a.expectations.length);
  for (const t of ['threat', 'vein', 'recipe'] as const) if ((a.knownMemories[t] ? 1 : 0) + (a.altMemories[t] ? 1 : 0) > CAPS.stories) storiesOver++;
}

const species = (sp: Species) => state.agents.filter((a) => a.species === sp);
const jobs: Record<string, number> = {};
for (const a of state.agents) if (a.job) jobs[a.job] = (jobs[a.job] ?? 0) + 1;
const abyssal = species('abyssal');
let denRaids = 0;
for (const p of state.space.places) for (const h of p.history) if (h.kind === 'raided') denRaids++;

const out = {
  seed,
  ticks,
  cond,
  grid: gridArg ?? null,
  wallMs,
  peakMB: process.resourceUsage().maxRSS / 1024,
  tickTime: {
    t6000_7000: ticks >= 7000 ? window(6000, 7000) : null,
    busiest1000: ticks > 1000 ? window(bestFrom, bestFrom + 1000) : window(0, ticks),
    all: window(0, ticks),
  },
  pop: { human: species('human').length, highlander: species('highlander').length, abyssal: abyssal.length },
  maxHumanPop: state.maxHumanPop,
  endings: state.cycleEndings.length,
  cycle: state.cycleCount,
  venues: state.venues.venues.length,
  venuesByKind: state.venues.venues.reduce<Record<string, number>>((r, v) => ((r[v.kind] = (r[v.kind] ?? 0) + 1), r), {}),
  dwellings: state.agents.filter((a) => a.dwelling).length,
  conceptsNamed: state.learning.concepts.filter((c) => c.named).length,
  conceptsTried: state.learning.stats.conceptsTried,
  pactsFormed: state.commerce.ledger.stats.pactsFormed,
  pactsBroken: state.commerce.ledger.stats.pactsBroken,
  interpreters: state.languages.interpreters,
  mediatedTalk: state.languages.mediatedTalk,
  mediatedTrade: state.languages.mediatedTrade,
  trials: state.societyStats.trials,
  finesCollected: state.societyStats.finesCollected,
  licenseFees: state.societyStats.licenseFees,
  unlicensed: state.societyStats.unlicensed,
  militiaDrafted: state.societyStats.militiaDrafted,
  jobs,
  skillUses: state.skills.uses,
  skillPaid: state.skills.paid,
  skillUnpaid: state.skills.unpaid,
  abyssalFood: Object.fromEntries(FOOD_SOURCES.map((f) => [f, state.foodSources.abyssal?.[f] ?? null])),
  abyssalArmed: { weapon: abyssal.filter((a) => a.hasWeapon).length, armor: abyssal.filter((a) => a.hasArmor).length, of: abyssal.length },
  denRaids,
  hunts: state.threatEncounters.hunts,
  institutions,
  crossTradesBeforePact: m.crossTradesBeforePact,
  trust: m.trust,
  returns: m.returns,
  skills,
  expectation: m.expectation,
  caps: { ...m.caps, storiesOverAtEnd: storiesOver, contactsMax, expectMax },
  samples: m.samples.filter((s) => s.tick % 500 === 0 || s === m.samples[m.samples.length - 1]),
  skillsLost: m.samples.reduce<Record<string, number>>((r, s) => {
    for (const k of s.skillsLost) r[k] = (r[k] ?? 0) + 1;
    return r;
  }, {}),
};
process.stdout.write(`@@RESULT@@${JSON.stringify(out)}\n`);
