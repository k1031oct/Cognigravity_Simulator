/**
 * 実走の追跡（測定のみ）：instrument.patch の呼び口 __pairProbe が本人の番に知らせる値と、拍の後の状態から、
 * 山の民（意識直後）×海の民（異性）の組の、向きごと・拍ごとの蓄積と、申し出・成立を記録する
 */
import { appendFileSync, writeFileSync } from 'node:fs';
import type { WorldAgent } from '../../../src/models/WorldAgent';
import type { SimulationWorldState } from '../../../src/models/WorldState';
import { perceivesPerson } from '../../../src/engine/InterpreterSense';
import { liveBondOf } from '../../../src/engine/MateBonds';
import { guessedForce, guessedMateTerms } from '../../../src/engine/WForces';
import { forceScale } from '../../../src/models/AgentMotion';
import { infoDistance } from '../../../src/data/informationChannels';
import { r3, reachM, snapshotPair, staticCalc, nearInfo } from './lib';

type Probe = {
  agent: number; other: number; vBefore: number; hasBefore: boolean; otherV: number; gain: number; guess: boolean; drive: number; pull: number; friction: number; push: number; stranded: boolean;
  distM: number; rM: number; sf: number; in085: boolean; nascent: boolean; partnered: boolean; mayBond: boolean; cool: boolean; sees: boolean; contact: boolean; former: boolean; sameSex: boolean; heldOffer: boolean; otherSeesAgent: boolean; inDeed: boolean;
};
type DirRow = {
  acc: boolean; gate: string | null; called: boolean; v: number; has: boolean; gain: number; guess: boolean | null; vBefore: number | null; distM: number; rM: number; sf: number;
  sees: boolean | null; seenBy: boolean | null; reachM: number | null; reachBackM: number | null; contact: boolean; offer: number | null; offerSeen: number | null; lost: string | null; pull?: number; push?: number; drive?: number; friction?: number; stranded?: boolean;
};
type PairRec = { h: number; a: number; first: number; rows: { t: number; h: Record<string, unknown>; a: Record<string, unknown>; ha: DirRow; ah: DirRow }[]; offers: Offer[]; formed: number | null; closed: number | null; closeWhy: string | null };
type Offer = { tick: number; offerer: number; target: number; offererSpecies: string; offererSex: string; targetSpecies: string; targetSex: string; vOfferer: number; vTarget: number; targetSees: boolean | null; kept: boolean; consentedTick: number | null };

export class Tracker {
  probes = new Map<string, Probe>();
  pairs = new Map<string, PairRec>();
  formations: Record<string, unknown>[] = [];
  after = new Map<string, { f: number; m: number; rows: unknown[] }>();
  /** 拍の処理の直前の座標（本人の番の座標） */
  private pre = new Map<number, { x: number; y: number; partner: number | null; sf: number }>();
  private known = new Map<number, { species: string; sex: string }>();
  private had = new Map<string, boolean>();
  private partners = new Map<number, number | null>();

  constructor(private out: string) {
    writeFileSync(`${out}/rows.jsonl`, '');
    writeFileSync(`${out}/events.jsonl`, '');
    (globalThis as Record<string, unknown>).__pairProbe = this.probe;
  }

  private event(kind: string, data: unknown): void {
    appendFileSync(`${this.out}/events.jsonl`, JSON.stringify({ kind, ...(data as object) }) + '\n');
  }

  /** 読むだけ（perceivesPerson・contacts・bondWith） */
  private probe = (state: SimulationWorldState, agent: WorldAgent, other: WorldAgent, nascent: boolean, odist: number, inflR: number, k: number, myGuess: Parameters<typeof guessedMateTerms>[1]): void => {
    const cross = (agent.species === 'highlander' && other.species === 'abyssal') || (agent.species === 'abyssal' && other.species === 'highlander');
    if (!cross || !nascent) return;
    const hl = agent.species === 'highlander' ? agent : other;
    const ab = hl === agent ? other : agent;
    const force = guessedForce(agent.w, myGuess);
    const mt = guessedMateTerms(agent.w, myGuess);
    const stranded = agent.cycleState === 'stranded' && other.cycleState === 'stranded';
    const gain = Math.max(0, (0.35 + 1.7 * (mt.drive + force.pull)) * (1 - 0.5 * Math.max(0, Math.min(1, mt.friction + force.push))) * (stranded ? 1 : 0.6) * 2);
    const e = agent.bondWith.find((x) => x.id === other.id);
    const dist = Math.hypot(agent.x - other.x, agent.y - other.y);
    this.probes.set(`${agent.id}>${other.id}`, {
      agent: agent.id, other: other.id, vBefore: liveBondOf(state, agent, other.id), hasBefore: !!e, otherV: liveBondOf(state, other, agent.id), gain, guess: !!myGuess, drive: mt.drive, pull: force.pull, friction: mt.friction, push: force.push, stranded,
      distM: r3(odist * state.scale.sizeM), rM: r3(inflR * state.scale.sizeM), sf: r3(agent.scaleFactor), in085: odist < 0.085 * k, nascent, partnered: agent.partnerId !== null || other.partnerId !== null,
      mayBond: hl.awareOf?.kind !== 'abyssal' || hl.awareOf.id === ab.id, cool: agent.cooldown === 0 && other.cooldown === 0, sees: perceivesPerson(state, agent, other), contact: agent.contacts.some((c) => c.fromId === other.id),
      former: agent.formerHuman || other.formerHuman, sameSex: agent.sex === other.sex, heldOffer: e?.offerSeen !== undefined,
      otherSeesAgent: perceivesPerson(state, other, agent), inDeed: dist <= infoDistance(state.scale, 'deedSee'),
    });
  };

  beginStep(state: SimulationWorldState): void {
    for (const a of state.agents) {
      if (a.species === 'human') continue;
      let p = this.pre.get(a.id);
      if (!p) this.pre.set(a.id, (p = { x: 0, y: 0, partner: null, sf: 1 }));
      p.x = a.x;
      p.y = a.y;
      p.partner = a.partnerId;
      p.sf = a.scaleFactor;
    }
  }

  private passes(p: Probe): boolean {
    return p.in085 && p.nascent && !p.former && !p.partnered && !p.sameSex && p.mayBond && p.cool && p.sees && p.contact;
  }

  private gateOf(state: SimulationWorldState, self: WorldAgent | undefined, other: WorldAgent | undefined, p: Probe | undefined): string | null {
    if (!self || !other) return !self ? '本人が死亡' : '相手が死亡';
    const hl = self.species === 'highlander' ? self : other;
    const ab = hl === self ? other : self;
    if (p) {
      if (this.passes(p)) return null;
      if (!p.nascent) return '登って意識直後でない';
      if (p.partnered) return '伴侶がいる';
      if (!p.in085) return '距離0.085k外';
      if (!p.mayBond) return '覚えた主でない';
      if (!p.cool) return '冷却';
      if (!p.sees) return '知覚なし';
      if (!p.contact) return '接触の記憶にない';
      return `その他:${p.former ? '元人間' : '同性'}`;
    }
    // 呼び口に来なかった向き：拍の直前の座標から理由を求める（推定）
    if (hl.genesis !== 'conscious') return '登って意識直後でない';
    if (self.partnerId !== null || other.partnerId !== null) return '伴侶がいる';
    const a = this.pre.get(self.id) ?? self;
    const b = this.pre.get(other.id) ?? other;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const k = forceScale(state);
    if (d >= 0.085 * k) return '距離0.085k外';
    if (d >= 0.075 * Math.sqrt(Math.max(0.1, self.scaleFactor)) * k) return '影響圏外';
    return 'その他:呼び口に未到達';
  }

  private dirRow(state: SimulationWorldState, selfId: number, otherId: number, byId: Map<number, WorldAgent>): DirRow {
    const self = byId.get(selfId);
    const other = byId.get(otherId);
    const p = this.probes.get(`${selfId}>${otherId}`);
    const gate = this.gateOf(state, self, other, p);
    const e = self?.bondWith.find((x) => x.id === otherId);
    const k = `${selfId}>${otherId}`;
    let lost: string | null = null;
    if (self && this.had.get(k) && !e) lost = self.partnerId !== null ? (self.partnerId === otherId ? '成立で記録が空に' : '別の相手と成立で記録が空に') : '押し出し';
    this.had.set(k, !!e);
    const a = this.pre.get(selfId);
    const b = this.pre.get(otherId);
    const sees = p ? p.sees : self && other ? perceivesPerson(state, self, other) : null;
    const seenBy = self && other ? perceivesPerson(state, other, self) : null;
    const acc = gate === null;
    return {
      acc, gate, called: !!p, v: self ? liveBondOf(state, self, otherId) : 0, has: !!e, gain: acc ? p!.gain : 0, guess: p ? p.guess : null, vBefore: p ? p.vBefore : null,
      distM: p ? p.distM : a && b ? r3(Math.hypot(a.x - b.x, a.y - b.y) * state.scale.sizeM) : -1, rM: p ? p.rM : r3(0.075 * Math.sqrt(Math.max(0.1, a?.sf ?? 1)) * forceScale(state) * state.scale.sizeM), sf: p ? p.sf : r3(a?.sf ?? 0),
      sees, seenBy, reachM: self && other && sees === false ? Math.round(reachM(state, self, other)) : null, reachBackM: self && other && seenBy === false ? Math.round(reachM(state, other, self)) : null,
      contact: !!self?.contacts.some((c) => c.fromId === otherId), offer: e?.offer ?? null, offerSeen: e?.offerSeen ?? null, lost,
      ...(acc ? { pull: r3(p!.pull), push: r3(p!.push), drive: r3(p!.drive), friction: r3(p!.friction), stranded: p!.stranded } : {}),
    };
  }

  private brief(a: WorldAgent | undefined): Record<string, unknown> {
    if (!a) return { alive: false };
    return { alive: true, x: +a.x.toFixed(5), y: +a.y.toFixed(5), zone: a.getZone(), genesis: a.genesis, genesisTimer: a.genesisTimer, cycle: a.cycleState, homeward: !!a.homeward, partner: a.partnerId, sf: r3(a.scaleFactor), intent: a.intent };
  }

  endBeat(state: SimulationWorldState): void {
    const t = state.tick;
    const byId = new Map(state.agents.map((a) => [a.id, a]));
    for (const a of state.agents) if (!this.known.has(a.id)) this.known.set(a.id, { species: a.species, sex: a.sex });
    // 新しく追跡する組（この拍に蓄積した向きがある組）
    for (const p of this.probes.values()) {
      if (!this.passes(p)) continue;
      const hId = this.known.get(p.agent)!.species === 'highlander' ? p.agent : p.other;
      const aId = hId === p.agent ? p.other : p.agent;
      const key = `${hId}-${aId}`;
      if (!this.pairs.has(key)) this.pairs.set(key, { h: hId, a: aId, first: t, rows: [], offers: [], formed: null, closed: null, closeWhy: null });
    }
    // 成立（異種の組）
    const newly: string[] = [];
    for (const a of state.agents) {
      const prev = this.partners.get(a.id) ?? null;
      this.partners.set(a.id, a.partnerId);
      if (a.species !== 'highlander' || a.partnerId === null || prev === a.partnerId) continue;
      const o = byId.get(a.partnerId);
      if (!o || o.species !== 'abyssal') continue;
      newly.push(`${a.id}-${o.id}`);
      this.recordFormation(state, a, o);
    }
    for (const [key, r] of this.pairs) {
      if (r.closed !== null) continue;
      const h = byId.get(r.h);
      const a = byId.get(r.a);
      const ha = this.dirRow(state, r.h, r.a, byId);
      const ah = this.dirRow(state, r.a, r.h, byId);
      const row = { t, h: this.brief(h), a: this.brief(a), ha, ah };
      r.rows.push(row);
      appendFileSync(`${this.out}/rows.jsonl`, JSON.stringify({ pair: key, ...row }) + '\n');
      for (const [d, other, self, target] of [[ha, ah, h, a], [ah, ha, a, h]] as const) {
        if (d.offer !== t || !self || !target) continue;
        const p = this.probes.get(`${self.id}>${target.id}`);
        const o: Offer = {
          tick: t, offerer: self.id, target: target.id, offererSpecies: self.species, offererSex: self.sex, targetSpecies: target.species, targetSex: target.sex,
          vOfferer: d.v, vTarget: other.v, targetSees: p ? p.inDeed && p.otherSeesAgent : null, kept: other.offerSeen === t, consentedTick: null,
        };
        r.offers.push(o);
        this.event('offer', { pair: key, ...o });
      }
      if (newly.includes(key)) {
        r.formed = t;
        r.closed = t;
        r.closeWhy = '成立';
        const consenter = [...this.probes.values()].find((p) => p.heldOffer && this.passes(p) && ((p.agent === r.h && p.other === r.a) || (p.agent === r.a && p.other === r.h)));
        for (const o of r.offers) if (consenter && o.target === consenter.agent) o.consentedTick = t;
        this.event('consent', { pair: key, tick: t, consenter: consenter?.agent ?? null, vConsenter: consenter ? r3(consenter.vBefore + consenter.gain) : null, vOfferer: consenter ? r3(consenter.otherV) : null });
      } else if (!h || !a) {
        r.closed = t;
        r.closeWhy = !h ? '山の民が死亡' : '海の民が死亡';
      } else if (h.genesis !== 'conscious') {
        r.closed = t;
        r.closeWhy = `山の民が意識直後でなくなった(${h.genesis})`;
      }
    }
    // 成立後の拍ごと
    for (const [key, r] of this.after) {
      const f = byId.get(r.f);
      const m = byId.get(r.m);
      if (!f || !m) {
        r.rows.push({ t, fAlive: !!f, mAlive: !!m });
        this.after.delete(key);
        this.event('afterEnd', { pair: key, tick: t, fAlive: !!f, mAlive: !!m });
        continue;
      }
      const n = nearInfo(state, f, m);
      const b = (x: WorldAgent): unknown => ({ fertile: x.isFertile, intent: x.intent, forage: !!x.forage, homeward: !!x.homeward, energy: r3(x.energy), satiety: r3(x.satiety), genesis: x.genesis, cycle: x.cycleState, x: +x.x.toFixed(5), y: +x.y.toFixed(5), basePlan: !!x.basePlan, gest: r3(x.gestationTimer) });
      const row = { t, ...n, partnered: f.partnerId === m.id, f: b(f), m: b(m) };
      r.rows.push(row);
      appendFileSync(`${this.out}/after.jsonl`, JSON.stringify({ pair: key, ...row }) + '\n');
    }
    this.probes.clear();
  }

  private recordFormation(state: SimulationWorldState, hl: WorldAgent, ab: WorldAgent): void {
    const f = hl.sex === 'female' ? hl : ab;
    const m = f === hl ? ab : hl;
    const who = (x: WorldAgent): unknown => ({ id: x.id, species: x.species, sex: x.sex, age: x.age, maxAge: x.maxAge, ageRatio: r3(x.age / x.maxAge), x: x.x, y: x.y, w: x.w.map(r3), genesis: x.genesis, awareOf: x.awareOf, energy: r3(x.energy), satiety: r3(x.satiety), basePlan: !!x.basePlan, dwelling: !!x.dwelling });
    const rec = { tick: state.tick, pair: `${hl.id}-${ab.id}`, hl: hl.id, ab: ab.id, female: f.id, male: m.id, f: who(f), m: who(m), distM: r3(Math.hypot(f.x - m.x, f.y - m.y) * state.scale.sizeM), static: staticCalc(state, f, m), snapshot: snapshotPair(state, f, m) };
    this.formations.push(rec);
    this.after.set(rec.pair, { f: f.id, m: m.id, rows: [] });
    this.event('formation', rec);
  }

  /** 集計 */
  summary(): Record<string, unknown> {
    const pairs: unknown[] = [];
    for (const [key, r] of this.pairs) {
      const agg = (d: 'ha' | 'ah'): Record<string, unknown> => {
        const gates: Record<string, number> = {};
        let acc = 0;
        let gain = 0;
        let guess = 0;
        let vmax = 0;
        let lost = 0;
        for (const row of r.rows) {
          const x = row[d];
          if (x.acc) {
            acc++;
            gain += x.gain;
            if (x.guess) guess++;
          } else gates[x.gate!] = (gates[x.gate!] ?? 0) + 1;
          vmax = Math.max(vmax, x.v, x.acc ? (x.vBefore ?? 0) + x.gain : 0);
          if (x.lost === '押し出し') lost++;
        }
        return { accBeats: acc, gainSum: r3(gain), gainMean: acc ? r3(gain / acc) : null, guessBeats: guess, vMax: r3(vmax), evicted: lost, gates, offers: r.offers.filter((o) => o.offerer === (d === 'ha' ? r.h : r.a)).length };
      };
      const fates = r.offers.map((o) => {
        const d = o.target === r.h ? 'ha' : 'ah';
        const after = r.rows.filter((x) => x.t > o.tick);
        const lastAcc = [...r.rows].reverse().find((x) => x[d].acc);
        const tail = r.rows.filter((x) => x.t > (lastAcc?.t ?? o.tick - 1));
        const gates: Record<string, number> = {};
        for (const x of after) if (!x[d].acc) gates[x[d].gate!] = (gates[x[d].gate!] ?? 0) + 1;
        const accs = r.rows.filter((x) => x[d].acc);
        const meanGain = accs.length ? accs.reduce((s, x) => s + x[d].gain, 0) / accs.length : null;
        const vmax = Math.max(0, ...r.rows.map((x) => (x[d].acc ? (x[d].vBefore ?? 0) + x[d].gain : x[d].v)));
        return {
          ...o, targetAccBeatsAfterOffer: after.filter((x) => x[d].acc).length, targetLastAccTick: lastAcc?.t ?? null, endingGate: tail.find((x) => !x[d].acc)?.[d].gate ?? null, gatesAfterOffer: gates,
          targetVMax: r3(vmax), targetMeanGain: meanGain === null ? null : r3(meanGain), beatsShortAtOwnGain: o.consentedTick || meanGain === null ? null : Math.max(0, Math.ceil((20 - vmax) / meanGain)),
          offerSeenTicks: after.filter((x) => x[d].offerSeen !== null).length,
        };
      });
      pairs.push({ pair: key, h: r.h, a: r.a, firstAcc: r.first, rows: r.rows.length, formed: r.formed, closed: r.closed, closeWhy: r.closeWhy, ha: agg('ha'), ah: agg('ah'), offers: fates, ...(r.offers.length ? { perBeat: r.rows } : {}) });
    }
    const after = [...this.formations].map((f) => {
      const rows = this.after.get(f.pair as string)?.rows ?? null;
      return { pair: f.pair, stillTracked: !!rows, ...(rows ? summarizeAfter(rows as AfterRow[]) : {}) };
    });
    return { offersTracked: [...this.pairs.values()].reduce((s, r) => s + r.offers.length, 0), pairs, formations: this.formations, after };
  }
}

type AfterRow = { t: number; distM: number; inReach: boolean; near: boolean; fSees: boolean; mSees: boolean; partnered: boolean; f?: { fertile: boolean; intent: string; forage: boolean; gest: number }; m?: { fertile: boolean; intent: string; forage: boolean; gest: number } };

export function summarizeAfter(rows: AfterRow[]): Record<string, unknown> {
  const n: Record<string, number> = {};
  const add = (k: string): void => void (n[k] = (n[k] ?? 0) + 1);
  let run = 0;
  let longest = 0;
  let longestAt = 0;
  let longestWhy: Record<string, number> = {};
  let why: Record<string, number> = {};
  for (const r of rows) {
    if (!r.f || !r.m) continue;
    add('beats');
    if (r.near) {
      add('そば');
      run = 0;
      why = {};
    } else {
      const k = !r.inReach ? '距離0.085k外' : '知覚なし';
      add(k);
      run++;
      why[k] = (why[k] ?? 0) + 1;
      why[`女:${r.f.intent}`] = (why[`女:${r.f.intent}`] ?? 0) + 1;
      why[`男:${r.m.intent}`] = (why[`男:${r.m.intent}`] ?? 0) + 1;
      if (run > longest) {
        longest = run;
        longestAt = r.t;
        longestWhy = { ...why };
      }
    }
    if (r.f.fertile && r.m.fertile) add('双方年齢');
    if (r.near && r.f.fertile && r.m.fertile) add('そばかつ双方年齢');
    if (r.f.forage) add('女:採食の往復');
    if (r.m.forage) add('男:採食の往復');
    if (r.f.gest > 0) add('懐胎中');
  }
  const last = rows[rows.length - 1];
  return { ...n, longestSeparation: longest, longestSeparationEndTick: longestAt, longestSeparationWhy: Object.fromEntries(Object.entries(longestWhy).sort((a, b) => b[1] - a[1]).slice(0, 8)), lastDistM: last?.distM };
}
