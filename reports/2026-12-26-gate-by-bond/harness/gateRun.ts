/**
 * 1本の走行で (a) 影の比較（K0・K4・K4p）と本体との突き合わせ、(b) 自然走行の指標、(c) 100拍ごとの指紋、を取る。
 * 本体の候補は引数（K0＝変更前、K4＝変更後に当たる形）。口は世界を読むだけで、書かず、乱数も引かない。
 * 使い方: TREE=口のある写し tsx gateRun.ts シード 拍 本体の候補 出力先.json
 */
import { writeFileSync } from 'node:fs';
import { loadTree } from './common';
import { extHash } from './ext';
import { Shadow } from './shadow';

declare const process: { argv: string[] };
const [seed, beats, plan, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4] ?? 'K0', process.argv[5]];
const PLANS = ['K0', 'K4', 'K4p'];
const CROSS = '意識直後の異種';
const THRESHOLD = 20;
const BOND_FADE = 1000;
const DIR = ['海→山', '山→海'] as const; // 添字 0＝海の番、1＝山の番

interface Side { turns: number; open: number; bondOnly: number; firstTurn: number; firstAdd: number; first20: number; adds: number; maxV: number }
interface Pair {
  h: number; a: number; side: [Side, Side];
  firstOffer: null | { tick: number; dir: string; own: number; other: number; otherRecord: boolean };
  offers: [number, number];
  formed: null | Record<string, unknown>;
}
const newSide = (): Side => ({ turns: 0, open: 0, bondOnly: 0, firstTurn: -1, firstAdd: -1, first20: -1, adds: 0, maxV: 0 });

async function main(): Promise<void> {
  const T = await loadTree();
  const G = globalThis as any;
  G.__contactPlan = plan;
  const shadows = PLANS.map((p) => new Shadow(p));
  const twin = shadows.find((s) => s.plan === plan)!;
  const check = { gateTurns: 0, gateMismatch: 0, gateOpenMain: 0, agentBeats: 0, entries: 0, containerMismatch: 0, pendEntries: 0, pendMismatch: 0, bondEntries: 0, bondMismatch: 0, firstMismatch: null as unknown };
  const mismatch = (x: unknown): void => void (check.firstMismatch ??= x);

  const pairs = new Map<string, Pair>();
  const sideOf = (a: any): 0 | 1 => (a.species === 'highlander' ? 1 : 0);
  const pairOf = (a: any, o: any): Pair => {
    const hi = a.species === 'highlander' ? a : o;
    const ab = hi === a ? o : a;
    const key = `${hi.id}:${ab.id}`;
    let p = pairs.get(key);
    if (!p) pairs.set(key, (p = { h: hi.id, a: ab.id, side: [newSide(), newSide()], firstOffer: null, offers: [0, 0], formed: null }));
    return p;
  };
  /** この拍に門の番のあった組：[海の番,山の番,海が開いた,山が開いた] */
  let beat = new Map<Pair, [boolean, boolean, boolean, boolean]>();
  const pairBeats = { total: 0, bothTurns_both: 0, bothTurns_one: 0, bothTurns_none: 0, oneTurn_open: 0, oneTurn_none: 0 };
  /** K0 では「蓄積の記録だけなら開けた番」、K4 では「蓄積の記録だけで開いた番」 */
  const bondOnly = [0, 1].map(() => ({ turns: 0, noContactGuess: 0, noMyGuess: 0 }));
  const offers = [0, 0];
  const offersSeen = [0, 0];
  const consents = [0, 0];
  const human = { offers: 0, consents: 0 };
  let pushedAtAdd = 0;

  const liveV = (tick: number, e: any): number => (e ? e.v * Math.exp(-(tick - e.t) / BOND_FADE) : 0);

  G.__cm = {
    seen: (s: any, a: any, o: any) => shadows.forEach((x) => x.seen(s.tick, a, o)),
    write: (s: any, l: any, id: number, add: number) => shadows.forEach((x) => x.write(s, l, id, add)),
    prune: (s: any) => shadows.forEach((x) => x.prune(s)),
    bondAdd: (s: any, a: any, o: any, gain: number) => shadows.forEach((x) => x.bondAdd(s.tick, a, o, gain)),
    mated: (_s: any, a: any, b: any) => shadows.forEach((x) => x.mated(a, b)),
    gate: (s: any, a: any, o: any, known: boolean, pr: { gain: number; near: number; threshold: number; myGuess: boolean }) => {
      let crowd = 0;
      for (const x of s.agents) if (x !== a && Math.hypot(x.x - a.x, x.y - a.y) < pr.near && T.perceivesPerson(s, a, x)) crowd++;
      check.gateTurns++;
      if (known) check.gateOpenMain++;
      for (const x of shadows) {
        const k = x.gate(s.tick, a, o, crowd, pr.gain, pr.threshold);
        if (x === twin && k !== known) {
          check.gateMismatch++;
          mismatch({ kind: 'gate', tick: s.tick, a: a.id, o: o.id, main: known, shadow: k });
        }
      }
      const i = sideOf(a);
      const p = pairOf(a, o);
      const d = p.side[i];
      d.turns++;
      if (d.firstTurn < 0) d.firstTurn = s.tick;
      if (known) d.open++;
      const c = a.contacts.find((x: any) => x.fromId === o.id);
      if (!c && a.bondWith.some((b: any) => b.id === o.id)) {
        d.bondOnly++;
        bondOnly[i].turns++;
        if (!c?.guessW) bondOnly[i].noContactGuess++;
        if (!pr.myGuess) bondOnly[i].noMyGuess++;
      }
      let b = beat.get(p);
      if (!b) beat.set(p, (b = [false, false, false, false]));
      b[i] = true;
      if (known) b[2 + i] = true;
    },
    intent: (s: any, a: any, o: any, r: string, kind: string) => {
      const e = a.bondWith.find((x: any) => x.id === o.id);
      if (kind !== CROSS) {
        if (r === 'consented') human.consents++;
        else if (r === 'offered' && e?.offer === s.tick) human.offers++;
        return;
      }
      const i = sideOf(a);
      const p = pairOf(a, o);
      const d = p.side[i];
      // 異種の intent は蓄積（addBondProgress）の直後に必ず呼ばれる＝「蓄積があった」
      d.adds++;
      if (d.firstAdd < 0) d.firstAdd = s.tick;
      if (!e) pushedAtAdd++;
      else {
        if (e.v > d.maxV) d.maxV = e.v;
        if (e.v >= THRESHOLD && d.first20 < 0) d.first20 = s.tick;
      }
      const oe = o.bondWith.find((x: any) => x.id === a.id);
      if (r === 'offered' && e?.offer === s.tick) {
        offers[i]++;
        p.offers[i]++;
        if (oe?.offerSeen === s.tick) offersSeen[i]++;
        p.firstOffer ??= { tick: s.tick, dir: DIR[i], own: e.v, other: liveV(s.tick, oe), otherRecord: !!oe };
      } else if (r === 'consented') {
        consents[i]++;
        const first = Math.min(...p.side.map((x) => (x.firstTurn < 0 ? Infinity : x.firstTurn)));
        p.formed = {
          tick: s.tick, consenter: DIR[i], firstTurn: first, beatsToForm: s.tick - first,
          firstAdd: [p.side[0].firstAdd, p.side[1].firstAdd], first20: [p.side[0].first20, p.side[1].first20],
          turns: [p.side[0].turns, p.side[1].turns], open: [p.side[0].open, p.side[1].open],
          bond: i === 0 ? [e ? e.v : 0, liveV(s.tick, oe)] : [liveV(s.tick, oe), e ? e.v : 0],
        };
      }
    },
  };

  const e = T.newEngine(seed);
  const fp: Record<number, string> = {};
  const ext: Record<number, string> = {};
  const t0 = performance.now();
  const same = (x: unknown[], y: unknown[]): boolean => JSON.stringify(x) === JSON.stringify(y);
  for (let i = 1; i <= beats; i++) {
    T.stepBeat(e);
    const s = e.getState();
    for (const b of beat.values()) {
      pairBeats.total++;
      if (b[0] && b[1]) pairBeats[b[2] && b[3] ? 'bothTurns_both' : b[2] || b[3] ? 'bothTurns_one' : 'bothTurns_none']++;
      else pairBeats[b[2] || b[3] ? 'oneTurn_open' : 'oneTurn_none']++;
    }
    beat = new Map();
    for (const x of shadows) x.endBeat(s);
    for (const a of s.agents) {
      const h = twin.of(a);
      check.agentBeats++;
      check.entries += a.contacts.length;
      check.pendEntries += a.seenPending.length;
      check.bondEntries += a.bondWith.length;
      if (!same(a.contacts.map((c: any) => [c.fromId, c.strength, c.refreshed]), h.list.map((c) => [c.id, c.strength, c.refreshed]))) {
        check.containerMismatch++;
        mismatch({ kind: 'container', tick: s.tick, a: a.id });
      }
      if (!same(a.seenPending.map((c: any) => [c.fromId, c.strength, c.refreshed]), h.pend.map((c) => [c.id, c.strength, c.refreshed]))) {
        check.pendMismatch++;
        mismatch({ kind: 'pending', tick: s.tick, a: a.id });
      }
      if (!same(a.bondWith.map((c: any) => [c.id, c.v, c.t]), h.bond.map((c) => [c.id, c.v, c.t]))) {
        check.bondMismatch++;
        mismatch({ kind: 'bond', tick: s.tick, a: a.id });
      }
    }
    if (i % 100 === 0 || i === beats) {
      fp[i] = T.fingerprint(s);
      ext[i] = extHash(s);
      const sec = +((performance.now() - t0) / 1000).toFixed(1);
      const alive = new Map<number, any>(s.agents.map((a: any) => [a.id, a]));
      const end = { memories: 0, withGuess: 0, bondRecords: 0 };
      for (const a of s.agents) {
        end.memories += a.contacts.length;
        end.withGuess += a.contacts.filter((c: any) => c.guessW).length;
        end.bondRecords += a.bondWith.length;
      }
      const causal = T.meterOf(s).causal as Record<string, number>;
      const book = [...T.pairBookOf(s).pairs.values()] as any[];
      // 組の一覧に、終了時点の双方の状態を添える（読むだけ）
      const pairList = [...pairs.values()].map((p) => {
        const hi = alive.get(p.h);
        const ab = alive.get(p.a);
        return { ...p, end: { hAlive: !!hi, aAlive: !!ab, hPartnered: !!hi && hi.partnerId !== null, aPartnered: !!ab && ab.partnerId !== null, hGenesis: hi?.genesis ?? null, hCycle: hi?.cycleState ?? null } };
      });
      console.log(JSON.stringify({ 拍: i, 指紋: fp[i], 人数: s.agents.length, 門の番: check.gateTurns, 不一致: [check.gateMismatch, check.containerMismatch, check.pendMismatch, check.bondMismatch], 秒: sec }));
      writeFileSync(out, JSON.stringify({
        seed, beats: i, mainPlan: plan, seconds: sec, fingerprint: fp, ext, check,
        shadows: Object.fromEntries(shadows.map((x) => [x.plan, x.summary()])),
        natural: {
          population: T.countOf(s), agents: s.agents.length, offers, offersSeen, consents, human, pushedAtAdd, pairBeats, bondOnly,
          crossPairs: { bonded: book.length, conceived: book.filter((p) => p.conceived >= 0).length, born: book.filter((p) => p.born >= 0).length },
          totalHybridsBorn: s.totalHybridsBorn, relationStats: s.relationStats, end,
          causal: Object.fromEntries(Object.entries(causal).filter(([k]) => /^(attn:|mate:|ign:|hum:伴侶|hum:懐胎|hum:出生)/.test(k))),
          pairs: pairList,
        },
      }));
    }
  }
}
main();
