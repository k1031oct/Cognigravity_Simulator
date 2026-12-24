/**
 * 創発の測定の1本（1シード×1条件）。結果を JSON で標準出力へ出す（emergenceReport.mjs から起動される）
 *
 * 使い方: npx tsx scripts/emergence/runOne.ts <シード> <Tick数> <条件> [空間索引の人数の下限]
 * 2026-12-14 修正指示（docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md）の値も出す：
 * 仲介を経た信念と検証、裁きの目撃者と選定理由、免許の段階、概念ごとの利用者・担い手、技能別の実収穫（実行全体）
 *   条件: none（三機構すべて無効）/ trust / returns / expectation / all
 * docs/emergence-measurement-trust-returns-expectation-spec-2026-12-14.md 6章
 */
import { mateConsentSummary } from '../../src/engine/MateConsentMeter';
import { wInferenceSummary } from '../../src/engine/WInferenceMeter';
import { ownGoodsSummary } from './ownGoodsTrack';
import { handOffSummary } from './handOffTrack';
import { ownRawReads } from '../../src/engine/OwnRawUse';
import { upbringingSummary } from './upbringingTrack';
import { placeCountsOf, newPlaceTrack, trackPlaces } from './placeCapacityTrack';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
import { meterOf, INSTITUTION_KINDS, CAPS } from '../../src/engine/EmergenceMeter';
import { SKILL_IDS, type SkillId } from '../../src/models/SkillTypes';
import { FOOD_SOURCES } from '../../src/models/ThreatSocietyTypes';

declare const process: { argv: string[]; env: Record<string, string | undefined>; stdout: { write(s: string): void }; resourceUsage(): { maxRSS: number } };
import type { Species } from '../../src/models/types';
import { wForce } from '../../src/engine/WForces';
import { calcAffinity } from '../../src/utils/math';
import { estateTotals } from '../../src/engine/Inheritance';
import { heldOf } from '../../src/engine/WorkRounds';
import { personalDailyFoodNeed } from '../../src/engine/PopulationCarryingCapacity';
import { stagePairCounts, bondMaxDistribution, ignitionOf, pairBookOf, contactSummary } from '../../src/engine/IgnitionFunnel';
import { relationSummary } from '../../src/engine/AttentionMeter';
import { awakeningSummary } from '../../src/engine/AwakeningMeter';
import { baseBuildSummary } from '../../src/engine/BaseBuildMeter';
import { familyMeterSummary } from '../../src/engine/FamilyMeter';
import { originSnapshot } from '../../src/engine/NativeOrigin';
import { summarizePlots } from '../../src/engine/LandPlots';
import { stepBeat } from '../timescale/clock';

// 全知の判定との比較の測定（全脅威・全人口にまたがる走査）は、測定の実行でだけ on（METER_COMPARE=0 で off。off でも判断・移動・乱数は同じ）
setMeterCompare(process.env.METER_COMPARE !== '0');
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
// 第1段階の追加指示：原料の保存則（持ち手の在庫の増減と流れの差）と、生まれた・亡くなった人の W（測定のみ。シミュに触れない）
const RAWS = ['materials', 'rawShiohaku', 'mistMoss', 'herbs', 'reeds'] as const;
type Raw = (typeof RAWS)[number];
const rawHeld = (): Record<Raw, number> => {
  const r = Object.fromEntries(RAWS.map((k) => [k, 0])) as Record<Raw, number>;
  for (const a of state.agents) {
    for (const k of RAWS) r[k] += a.larder[k];
    r.rawShiohaku += a.spatial.amber;
  }
  return r;
};
const rawStart = rawHeld();
const rawDiscard = Object.fromEntries(RAWS.map((k) => [k, 0])) as Record<Raw, number>;
const birthW: number[][] = [];
const humanDeathCauses: Record<string, number> = {};
const deathW: number[][] = [];
let alive = new Map(state.agents.map((a) => [a.id, a]));
const placeTrack = newPlaceTrack();
const t0 = performance.now();
for (let i = 0; i < ticks; i++) {
  const s = performance.now();
  stepBeat(engine);
  ms[i] = performance.now() - s;
  pop[i] = state.agents.length;
  const now = new Map(state.agents.map((a) => [a.id, a]));
  for (const [id, a] of alive) {
    if (now.has(id)) continue;
    for (const k of RAWS) rawDiscard[k] += a.larder[k];
    rawDiscard.rawShiohaku += a.spatial.amber;
    if (a.species === 'human') {
      deathW.push([...a.w]);
      // 亡くなった人間の死因（測定のみ）：本人の記録の死因・毒・傷・寿命・飢え（食料値15未満）・その他
      const cause = a.deathCause ?? (a.saltLevel >= 100 || a.etherealness >= 100 ? 'poison' : a.wealth > 135 ? 'salt_statue_wealth' : a.energy <= 0 && i + 1 - Math.max(a.lastWoundTick, a.lastThreatHitTick) <= 20 ? 'wound' : a.age >= a.maxAge ? 'age' : a.satiety < 15 ? 'hunger' : 'other');
      humanDeathCauses[cause] = (humanDeathCauses[cause] ?? 0) + 1;
    }
  }
  for (const [id, a] of now) if (!alive.has(id) && a.species === 'human') birthW.push([...a.w]);
  alive = now;
  // 砂絵・潮珀結節の場所ごとの数（測定のみ。読むだけ）
  trackPlaces(placeTrack, state, i + 1);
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
// 終了時に担い手のいる概念の実体（実行全体の「異なる担い手」とは別の欄）
const conceptKeepersAtEnd = new Set(state.learning.instances.filter((i) => i.keeperId >= 0).map((i) => i.keeperId)).size;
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
const rawFoodTotalOf = (a: (typeof state.agents)[number]): number => {
  let n = 0;
  for (const v of Object.values(a.larder.food)) n += v;
  return n;
};
const jobs: Record<string, number> = {};
for (const a of state.agents) if (a.job) jobs[a.job] = (jobs[a.job] ?? 0) + 1;
const abyssal = species('abyssal');
let denRaids = 0;
for (const p of state.space.places) for (const h of p.history) if (h.kind === 'raided') denRaids++;

// 概念ごとの反復・利用者・担い手・個体不明・ラベル前・持続・世代越え
const conceptRows = [...m.concepts.entries()].map(([id, c]) => {
  const def = state.learning.concepts.find((x) => x.id === id);
  return {
    id,
    named: def?.named ?? false,
    repeats: c.repeats,
    users: c.users.size,
    carriers: c.carriers.size,
    unknown: c.unknown,
    beforeLabel: c.beforeLabel,
    span: c.lastTick - c.firstTick,
    afterGen: c.afterGen,
  };
});
const conceptTotals = conceptRows.reduce(
  (r, c) => ({ concepts: r.concepts + 1, repeats: r.repeats + c.repeats, unknown: r.unknown + c.unknown, beforeLabel: r.beforeLabel + c.beforeLabel, afterGen: r.afterGen + c.afterGen, withUsers: r.withUsers + (c.users > 0 ? 1 : 0), withCarriers: r.withCarriers + (c.carriers > 0 ? 1 : 0), crossGen: r.crossGen + (c.afterGen > 0 ? 1 : 0) }),
  { concepts: 0, repeats: 0, unknown: 0, beforeLabel: 0, afterGen: 0, withUsers: 0, withCarriers: 0, crossGen: 0 }
);
const topConcepts = conceptRows.sort((a, b) => b.repeats - a.repeats || a.id - b.id).slice(0, 12);

// 組織と長の持続
const lives = [...m.orgLives.values()];
const med = (xs: number[]) => (xs.length ? xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)] : null);
const orgLife = {
  seen: lives.length,
  gone: lives.filter((l) => l.gone).length,
  spanMedian: med(lives.map((l) => l.last - l.first)),
  guildSeen: lives.filter((l) => l.kind === 'tidal_guild').length,
  guildSpanMedian: med(lives.filter((l) => l.kind === 'tidal_guild').map((l) => l.last - l.first)),
  leaderChanges: lives.reduce((s, l) => s + l.leaderChanges, 0),
  tenureMedian: med(m.leaderTenures),
  tenures: m.leaderTenures.length,
};

// 裁き手の反復
const judgeTimes = [...m.expectation.judgeTimes.values()];
const { judgeTimes: _jt, lastJudge: _lj, ...expectationPlain } = m.expectation;
const judges = { distinct: judgeTimes.length, maxTimes: judgeTimes.length ? Math.max(...judgeTimes) : 0, repeated: judgeTimes.filter((x) => x > 1).length };

// 第1段階（docs/human-emergence-causal-repair-spec-2026-12-14.md）：W の分布、伴侶の軸ごとの差、引力と斥力、旧近似率 S、需要の記憶、手元の在庫
const humansEnd = species('human');
const wStats = [0, 1, 2, 3].map((k) => {
  const xs = humansEnd.map((a) => a.w[k]);
  const mean = xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null;
  const sd = mean === null ? null : Math.sqrt(xs.reduce((x, y) => x + (y - mean) ** 2, 0) / xs.length);
  return { mean, sd, neg: xs.filter((x) => x < 0).length, pos: xs.filter((x) => x > 0).length };
});
const byIdEnd = new Map(state.agents.map((a) => [a.id, a]));
const pairs: { d: number[]; s: number; pull: number; push: number; w4: number }[] = [];
for (const a of state.agents) {
  if (a.partnerId === null || a.id > a.partnerId) continue;
  const p = byIdEnd.get(a.partnerId);
  if (!p) continue;
  const f = wForce(a.w, p.w);
  pairs.push({ d: [0, 1, 2, 3].map((k) => Math.abs(a.w[k] - p.w[k])), s: calcAffinity(a.w, p.w), pull: f.pull, push: f.push, w4: (Math.abs(a.w[3]) + Math.abs(p.w[3])) / 2 });
}
const avg = (xs: number[]) => (xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null);
let contactPairs = 0;
let bothHigh = 0;
let pullOnly = 0;
let pushOnly = 0;
const sOfContacts: number[] = [];
for (const a of state.agents) {
  for (const c of a.contacts) {
    const o = byIdEnd.get(c.fromId);
    if (!o) continue;
    const f = wForce(a.w, o.w);
    contactPairs++;
    sOfContacts.push(calcAffinity(a.w, o.w));
    if (f.pull >= 0.3 && f.push >= 0.3) bothHigh++;
    else if (f.pull >= 0.3) pullOnly++;
    else if (f.push >= 0.3) pushOnly++;
  }
}
// 原料の流れ・保存則・持ち手の偏り
const rawEnd = rawHeld();
const estateEnd = estateTotals(state);
const flow = (k: string, what: string): number => m.causal[`flow:${k}:${what}`] ?? 0;
const rawFlows = Object.fromEntries(
  RAWS.map((k) => {
    const produced = flow(k, 'produced');
    const consumed = flow(k, 'consumed');
    const holders = state.agents.map((a) => a.larder[k]).filter((v) => v > 1e-6).sort((x, y) => y - x);
    const total = holders.reduce((x, y) => x + y, 0);
    return [
      k,
      {
        start: rawStart[k],
        produced,
        consumed,
        sold: flow(k, 'sold'),
        tradedCoin: flow(k, 'traded_coin'),
        mintedCoin: flow(k, 'minted_coin'),
        discarded: rawDiscard[k],
        end: rawEnd[k],
        // 亡くなった人の住まいに残った量（終了時）と、残った物の劣化（docs/self-provisioning-work-round-fix-spec-2026-12-14.md 4章）
        atPlaces: estateEnd[k] ?? 0,
        decayed: m.causal[`estate:劣化:${k}`] ?? 0,
        // 説明のつかない増減（正なら流れに数えない入り、負なら数えない出）
        unexplained: rawEnd[k] + (estateEnd[k] ?? 0) - rawStart[k] - produced + consumed + rawDiscard[k] + (m.causal[`estate:劣化:${k}`] ?? 0),
        holders: holders.length,
        topShare: total > 0 ? holders[0] / total : null,
      },
    ];
  })
);
const wDist = (xs: number[][]) => [0, 1, 2, 3].map((k) => {
  const v = xs.map((w) => w[k]);
  const mean = v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
  return { mean, sd: mean === null ? null : Math.sqrt(v.reduce((x, y) => x + (y - mean) ** 2, 0) / v.length), neg: v.filter((x) => x < 0).length };
});
const groupW = (key: (a: (typeof humansEnd)[number]) => string) => {
  const g = new Map<string, number[][]>();
  for (const a of humansEnd) {
    const k = key(a);
    if (!g.has(k)) g.set(k, []);
    g.get(k)!.push([...a.w]);
  }
  return Object.fromEntries([...g].map(([k, xs]) => [k, { n: xs.length, mean: wDist(xs).map((d) => d.mean) }]));
};
const jobsEnd: Record<string, number> = {};
for (const a of humansEnd) jobsEnd[a.job ?? '-'] = (jobsEnd[a.job ?? '-'] ?? 0) + 1;
const stage1fix = {
  rawFlows,
  births: { n: birthW.length, w: wDist(birthW) },
  humanDeathCauses,
  hybridsBorn: state.totalHybridsBorn,
  deaths: { n: deathW.length, w: wDist(deathW) },
  wByTongue: groupW((a) => String(a.tongue)),
  wByTerritory: groupW((a) => (a.territoryId === null ? '-' : String(a.territoryId))),
  jobsEnd,
  demandAtCap: state.agents.filter((a) => a.demandNotes.length >= 8).length,
  supplyWanting: state.agents.filter((a) => a.supplyWant).length,
  waitingWork: state.agents.filter((a) => state.tick < a.workWaitUntil).length,
};
// 自給と仕事の一巡り（docs/self-provisioning-work-round-fix-spec-2026-12-14.md）：終了時の状態
const lotsEnd: Record<string, { lots: number; left: number; oldest: number }> = {};
for (const a of state.agents) {
  for (const l of a.workLots) {
    const e = (lotsEnd[`${l.job}:${l.kind}`] ??= { lots: 0, left: 0, oldest: 0 });
    e.lots++;
    e.left += l.left;
    e.oldest = Math.max(e.oldest, state.tick - l.done);
  }
}
let lotShortOfHeld = 0;
for (const a of state.agents) {
  const by = new Map<string, number>();
  for (const l of a.workLots) by.set(l.kind, (by.get(l.kind) ?? 0) + l.left);
  for (const [k, v] of by) if (v > heldOf(a, k as Parameters<typeof heldOf>[1]) + 1e-6) lotShortOfHeld++;
}
const humansNow = species('human');
const selfRound = {
  openRounds: state.agents.filter((a) => a.workRound).length,
  openRoundsByJob: state.agents.reduce<Record<string, number>>((r, a) => (a.workRound ? ((r[a.workRound.job] = (r[a.workRound.job] ?? 0) + 1), r) : r), {}),
  lotsEnd,
  lotShortOfHeld,
  provisioningNow: humansNow.filter((a) => a.provision).length,
  foodSpots: { holders: humansNow.filter((a) => a.foodSpots.length > 0).length, spots: humansNow.reduce((x, a) => x + a.foodSpots.length, 0) },
  humanFoodShort: humansNow.filter((a) => a.workCapacity > 0 && rawFoodTotalOf(a) < personalDailyFoodNeed(a)).length,
  humanSatietyMean: humansNow.length ? humansNow.reduce((x, a) => x + a.satiety, 0) / humansNow.length : null,
  ownWants: { holders: state.agents.filter((a) => a.ownWants.length > 0).length, wants: state.agents.reduce((x, a) => x + a.ownWants.length, 0) },
  rawOutlets: { holders: state.agents.filter((a) => a.rawOutlets.length > 0).length, outlets: state.agents.reduce((x, a) => x + a.rawOutlets.length, 0) },
  demandWithPartner: state.agents.reduce((x, a) => x + a.demandNotes.filter((n) => n.partner !== null).length, 0),
  demandBySrc: state.agents.reduce<Record<string, number>>((r, a) => {
    for (const n of a.demandNotes) r[n.src] = (r[n.src] ?? 0) + 1;
    return r;
  }, {}),
  estatesEnd: estateEnd,
  amberHeldByHumans: humansNow.reduce((x, a) => x + a.larder.rawShiohaku + a.spatial.amber, 0),
  amberHeldByAll: state.agents.reduce((x, a) => x + a.larder.rawShiohaku + a.spatial.amber, 0),
  foodUnmet: state.commerce.foodUnmet,
};
// 着火漏斗（IgnitionFunnel）：段ごとの異なる組・蓄積の最大の分布・佇む間に最も近づいた距離
const lingerMins = [...ignitionOf(state).lingerMin.values()].sort((x, y) => x - y);
const q = (xs: number[], p: number): number | null => (xs.length ? xs[Math.min(xs.length - 1, Math.floor(xs.length * p))] : null);
const funnel = {
  stagePairs: stagePairCounts(state),
  bondEdgesCross: [1, 5, 10, 15, 20],
  bondCross: bondMaxDistribution(state, 'ign:意識直後', [1, 5, 10, 15, 20]),
  bondEdgesHuman: [1, 4, 8, 12, 14],
  bondHuman: bondMaxDistribution(state, 'hum', [1, 4, 8, 12, 14]),
  lingerMin: { n: lingerMins.length, p10: q(lingerMins, 0.1), p50: q(lingerMins, 0.5), p90: q(lingerMins, 0.9) },
  family: { births: state.family.births, birthsHybrid: state.family.birthsHybrid, birthsPure: state.family.birthsPure },
  contactEdges: [2, 6, 21, 101, 501],
  contacts: contactSummary(state, [2, 6, 21, 101, 501]),
};
// 結ばれた異種の組の行き先・採食の往復・意識の主の死（IgnitionFunnel の記録。測定のみ）
const book = pairBookOf(state);
const byIdNow = new Map(state.agents.map((a) => [a.id, a]));
const pairRows = [...book.pairs.values()].map((p) => {
  let end = p.end;
  const hl = byIdNow.get(p.hl);
  const ab = byIdNow.get(p.ab);
  if (!end) {
    const together = hl && ab && hl.partnerId === ab.id;
    const mother = hl && ab ? (hl.sex === 'female' ? hl : ab) : null;
    if (!together) end = '伴侶でなくなった（死・出生以外）';
    else if (mother && mother.gestationTimer > 0) end = '実行終了時に継続：懐胎中';
    else if (mother && !mother.isFertile && mother.age >= mother.maxAge * 0.2) end = '実行終了時に継続：母が子を持てる年齢を過ぎた';
    else if (hl && ab && !hl.canConceiveWith(ab)) end = '実行終了時に継続：年齢前';
    else end = '実行終了時に継続：子を持てる年齢で懐胎なし';
  }
  return { ...p, end };
});
const tally = (xs: string[]): Record<string, number> => xs.reduce<Record<string, number>>((r, k) => ((r[k] = (r[k] ?? 0) + 1), r), {});
const medianOf = (xs: number[]): number | null => (xs.length ? xs.slice().sort((x, y) => x - y)[Math.floor(xs.length / 2)] : null);
const meanOf = (xs: number[]): number | null => (xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null);
const md = book.masterDeaths;
const bonded = {
  pairs: pairRows.length,
  fertileAtStart: pairRows.filter((p) => p.fertileAtStart).length,
  conceived: pairRows.filter((p) => p.conceived >= 0).length,
  born: pairRows.filter((p) => p.born >= 0).length,
  ends: tally(pairRows.map((p) => p.end!)),
  deaths: pairRows.filter((p) => p.death).map((p) => ({ ...p.death!, gestating: p.gestatingAtDeath, afterBond: p.death!.tick - p.start })),
  conceivedNotBorn: tally(pairRows.filter((p) => p.conceived >= 0 && p.born < 0).map((p) => (p.death ? `${p.end}（懐胎中だった：${p.gestatingAtDeath ? 'はい' : 'いいえ'}）` : p.end!))),
  foragers: book.foragers.size,
  // 時点ごとの身体（食料値・体力・自分の食料帯までの距離 m）の件数と分位（10%/中央/90%）
  snaps: Object.fromEntries([...book.snaps].map(([k, s]) => {
    const qs = (xs: number[]) => { const v = xs.slice().sort((x, y) => x - y); return v.length ? [v[Math.floor(v.length * 0.1)], v[Math.floor(v.length / 2)], v[Math.floor(v.length * 0.9)]] : null; };
    return [k, { n: s.sat.length, sat: qs(s.sat), en: qs(s.en), dist: qs(s.dist) }];
  })),
  homewardAtEnd: {
    enRoute: state.agents.filter((a) => a.homeward && a.homeward.reached < 0).length,
    arrivedNotSated: state.agents.filter((a) => a.homeward && a.homeward.reached >= 0).length,
  },
  foragingAtEnd: state.agents.filter((a) => a.forage).length,
  masterDeaths: {
    n: md.length,
    lingering: md.filter((d) => d.hlLingering).length,
    bonded: md.filter((d) => d.bonded).length,
    cause: tally(md.map((d) => d.cause)),
    cycleState: tally(md.map((d) => d.cycleState)),
    satietyMean: meanOf(md.map((d) => d.satiety)),
    satietyLow: md.filter((d) => d.satiety < 15).length,
    energyMean: meanOf(md.map((d) => d.energy)),
    ageMean: meanOf(md.map((d) => d.ageRatio)),
    noiseMean: meanOf(md.map((d) => d.noise)),
    sinceMasterMedian: medianOf(md.map((d) => d.sinceMaster)),
    lingeringCause: tally(md.filter((d) => d.hlLingering).map((d) => `${d.cause}／${d.cycleState}`)),
  },
};
const stage1 = {
  bonded,
  funnel,
  causal: m.causal,
  selfRound,
  fix: stage1fix,
  wStats,
  partners: { pairs: pairs.length, axisDiff: [0, 1, 2, 3].map((k) => avg(pairs.map((p) => p.d[k]))), s: avg(pairs.map((p) => p.s)), pull: avg(pairs.map((p) => p.pull)), push: avg(pairs.map((p) => p.push)), w4: avg(pairs.map((p) => p.w4)) },
  contactForces: { pairs: contactPairs, bothHigh, pullOnly, pushOnly, sMean: avg(sOfContacts) },
  demandNotes: { holders: state.agents.filter((a) => a.demandNotes.length > 0).length, notes: state.agents.reduce((x, a) => x + a.demandNotes.length, 0) },
  stockHeld: ['materials', 'rawShiohaku', 'mistMoss', 'herbs', 'reeds', 'coral', 'tools', 'weapons', 'wares', 'mistWater'].reduce<Record<string, number>>((r, k) => ((r[k] = state.agents.reduce((x, a) => x + ((a.larder as unknown as Record<string, number>)[k] ?? 0), 0)), r), {}),
  warehouseLeft: Object.entries(state.warehouse).filter(([k, v]) => k !== 'food' && typeof v === 'number' && v > 1e-6).length,
};

const grid = (engine as unknown as { agentGrid: { rebuilds: number; staleRebuilds: number; movedRebuilds: number } }).agentGrid;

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
  // 居合わせの節（copresenceSection.mjs）：終了時の脅威の数・伴侶の組・懐胎中の人（種族別）。測定のみ
  endState: {
    threats: state.threats.length,
    partnerPairs: state.agents.filter((a) => a.partnerId !== null && a.id < a.partnerId && state.agents.some((b) => b.id === a.partnerId && b.partnerId === a.id)).length,
    gestating: state.agents.reduce<Record<string, number>>((r, a) => (a.gestationTimer > 0 ? ((r[a.species] = (r[a.species] ?? 0) + 1), r) : r), {}),
  },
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
  // 脅威による被害・傷・死・狩りの成立（既存の累計。測定のみ）
  threatSummary: { stats: state.threatStats, enc: state.threatEncounters, quests: { posted: state.societyStats.questsPosted, failed: state.societyStats.questsFailed, threatsHunted: state.societyStats.threatsHunted } },
  institutions,
  crossTradesBeforePact: m.crossTradesBeforePact,
  trust: m.trust,
  returns: m.returns,
  skills,
  expectation: expectationPlain,
  judges,
  license: m.license,
  orgLife,
  concepts: { totals: conceptTotals, top: topConcepts, unlinked: m.conceptUnlinked, routes: m.conceptRoutes, keepersAtEnd: conceptKeepersAtEnd },
  stage1,
  // 関係記憶と注意・意識成立までの接触（測定のみ。docs ではなく今回の指示：reports/ のレポートの節）
  attention: { relation: relationSummary(state), awakening: awakeningSummary(state) },
  // 異種の組の拠点づくり：決める→歩く→採る→運ぶ→置く→建てる（測定のみ。BaseBuilding）
  baseBuild: baseBuildSummary(state),
  // 家族の因果：出生位置・出生時の食料・出産後の関係と周期・懐胎の距離（測定のみ。FamilyMeter）
  family: familyMeterSummary(state),
  // 海・山の民の現れ方の元の記録：終了時に生きている記録持ちの数（測定のみ。engine/NativeOrigin。経路ごとの件数は family.counts の「元の記録:」）
  nativeOrigin: originSnapshot(state),
  // 霧水の場所ごとの在庫の終了時の値（測定のみ。engine/KirimizuPlaces。区画の番号の順）
  kirimizuPlacesEnd: state.kirimizuPlaces.map((v) => Number(v.toFixed(3))),
  // 砂絵・潮珀結節の場所ごとの数（測定のみ。scripts/emergence/placeCapacityTrack.ts。終了時と100 Tick ごとの分布）
  placeCapacity: { ...placeTrack, end: placeCountsOf(state) },
  // 伴侶成立の相互同意：申し出ごとの終了時の分類（測定のみ。engine/MateConsentMeter）
  mateConsent: mateConsentSummary(state),
  // 言動から W を推し量る仕組み：終了時の推量と本物の W の差（測定のみ。engine/WInferenceMeter）
  wInference: wInferenceSummary(state),
  // 本人の作った・売った品の履歴：終了時の要約（測定のみ。engine/OwnGoods、scripts/emergence/ownGoodsTrack.ts）
  ownGoods: ownGoodsSummary(state),
  // 親から子への手渡し：終了時に生きている人の記録（測定のみ。engine/ParentHandOff、scripts/emergence/handOffTrack.ts）
  handOff: handOffSummary(state),
  // 本人の「その原料を使う人か」を本人の履歴で読んだ回数（測定のみ。engine/OwnRawUse.ownRawReads。2026-12-21 判断14）
  ownRawReads: { ...ownRawReads },
  // 出生後の育ち（w4・母語）：終了時に生きている出生した子の要約（測定のみ。engine/Upbringing、scripts/emergence/upbringingTrack.ts）
  upbringing: upbringingSummary(state),
  // 区画ごとの土地の状態の要約（終了時。測定のみ。LandPlots）
  landPlots: summarizePlots(state),
  medical: state.medicalStats,
  militiaUnits: { territories: m.militiaTerritories.size, orgs: m.militiaOrgs.size },
  gridStats: { rebuilds: grid.rebuilds, staleRebuilds: grid.staleRebuilds, movedRebuilds: grid.movedRebuilds },
  caps: { ...m.caps, storiesOverAtEnd: storiesOver, contactsMax, expectMax },
  samples: m.samples.filter((s) => s.tick % 500 === 0 || s === m.samples[m.samples.length - 1]),
  skillsLost: m.samples.reduce<Record<string, number>>((r, s) => {
    for (const k of s.skillsLost) r[k] = (r[k] ?? 0) + 1;
    return r;
  }, {}),
};
process.stdout.write(`@@RESULT@@${JSON.stringify(out)}\n`);
