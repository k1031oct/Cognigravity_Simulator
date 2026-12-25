/**
 * 統治が立たない原因の切り分け（測定だけ。世界の状態は読むだけで、判断には戻さない）
 *
 * 結成された組織ごとに、統治の成立条件（OrganizationSystem.reviewGovernments・establishGovernment）がどこで止まったかを読み取るための生の数字を、
 * JSON の行で出す。条件の値は src の写し（下の定数）。
 *  - 結成（org）：組織の見直しの拍で新しく現れた組織と、結成者・本拠の領域
 *  - 見直し（gov）：組織の見直しの拍ごとに、廃墟でない領域それぞれの、統治の判定に入る住人の数・年齢の比・貴族の家
 *  - 領域（ter）：領域の見直しの拍ごとの人数と、半径 250 m に集まった住まいの最大の数
 * 使い方: npx tsx scripts/emergence/governmentCauseProbe.ts [シード=4242] [拍=5000]
 */
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { isResident } from '../../src/engine/TerritorySystem';
import { GOVERNMENT_MIN_POP } from '../../src/data/organizations';
import { territoryDistance } from '../../src/data/territories';
import { fingerprint } from '../timescale/lib';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 4242);
const beats = Number(process.argv[3] ?? 5000);
/** councilOf の年齢の下限（寿命に対する比） */
const COUNCIL_AGE = 0.2;

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const s = engine.getState();
const out = (kind: string, row: object): void => console.log(JSON.stringify({ kind, tick: s.tick, ...row }));
const ratio = (a: WorldAgent): number => a.age / Math.max(1, a.maxAge);
const r4 = (v: number): number => +v.toFixed(4);
const max = (xs: number[]): number => xs.reduce((m, v) => Math.max(m, v), 0);
const mean = (xs: number[]): number => (xs.length ? xs.reduce((t, v) => t + v, 0) / xs.length : 0);
const species = (xs: WorldAgent[]): Record<string, number> => {
  const n: Record<string, number> = {};
  for (const a of xs) n[a.species] = (n[a.species] ?? 0) + 1;
  return n;
};
const meters = (d: number): number => Math.round(d * s.scale.sizeM);
const reach = territoryDistance(s.scale, 'settlementRadius');

const known = new Set<number>();
const nextTick = (): void => {
  const from = s.tick;
  const e = engine as unknown as { stepParked?: (limit?: number, options?: object) => unknown };
  // 近似なしの早送り（刻み1と同じ計算）。早送りのない版では刻み1
  while (s.tick === from) {
    if (e.stepParked) e.stepParked.call(engine, Infinity, { sleep: false, stride: false, reusePace: false, bodyEveryTick: true });
    else engine.step();
  }
};

out('start', { seed, beats, agents: s.agents.length, ages: max(s.agents.map((a) => a.age)), minMaxAge: s.agents.reduce((m, a) => Math.min(m, a.maxAge), Infinity) });
while (s.tick < beats) {
  nextTick();
  const byId = new Map(s.agents.map((a) => [a.id, a]));
  const alive = (ids: readonly number[]): WorldAgent[] => ids.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined && isResident(a));
  const live = s.territories.filter((t) => t.ruinTick === null);
  if (s.tick % 50 === 25) {
    const social = s.agents.filter(isResident);
    let densest = 0;
    for (const a of social) densest = Math.max(densest, social.filter((o) => Math.hypot(o.homeX - a.homeX, o.homeY - a.homeY) <= reach).length);
    out('ter', { social: species(social), densest, stats: s.territoryStats, live: live.map((t) => ({ id: t.id, pop: t.memberIds.length, peak: t.peakPop, r: meters(t.radius) })) });
  }
  if (s.tick % 100 !== 0) continue;
  for (const o of s.organizations) {
    if (known.has(o.id)) continue;
    known.add(o.id);
    const ms = alive(o.memberIds);
    const t = live.find((x) => x.id === o.territoryId);
    const res = t ? alive(t.memberIds) : [];
    out('org', {
      id: o.id, type: o.kind, parent: o.parentId, territory: o.territoryId, n: ms.length, species: species(ms),
      wealth: r4(mean(ms.map((a) => a.wealth))), wealthMax: r4(max(ms.map((a) => a.wealth))), ageMax: r4(max(ms.map(ratio))),
      homeSpreadM: meters(max(ms.map((a) => Math.hypot(a.homeX - o.seatX, a.homeY - o.seatY)))),
      homesNearSeat: s.agents.filter((a) => isResident(a) && Math.hypot(a.homeX - o.seatX, a.homeY - o.seatY) <= reach).length,
      residents: res.length, residentAgeMax: r4(max(res.map(ratio))),
    });
  }
  out('gov', {
    founded: s.orgStats.founded, governments: s.orgStats.governments, orgs: s.organizations.length,
    nobles: s.organizations.filter((o) => o.kind === 'noble_bloodline').map((o) => ({ id: o.id, n: o.memberIds.length, territory: o.territoryId, leader: o.leaderId !== null })),
    ageMaxAll: r4(max(s.agents.map(ratio))), wealthMaxAll: r4(max(s.agents.map((a) => a.wealth))), wealthSum: r4(s.agents.reduce((t, a) => t + a.wealth, 0)),
    communities: s.communities.map((c) => ({ p: c.purpose, t: c.type, n: c.memberIds.length, w: r4(mean(alive(c.memberIds).map((a) => a.wealth))) })),
    live: live.map((t) => {
      const res = alive(t.memberIds);
      return { id: t.id, residents: res.length, popOk: res.length >= GOVERNMENT_MIN_POP, ageMax: r4(max(res.map(ratio))), elders: res.filter((a) => ratio(a) >= COUNCIL_AGE).length, house: s.organizations.some((o) => o.kind === 'noble_bloodline' && o.territoryId === t.id && o.leaderId !== null && o.memberIds.length >= 4) };
    }),
  });
  if (s.tick % 1000 === 0) out('hash', { hash: fingerprint(s), pop: s.agents.length });
}
out('end', { orgStats: s.orgStats, territoryStats: s.territoryStats });
