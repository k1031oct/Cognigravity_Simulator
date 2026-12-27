/**
 * 12-26 の replay.ts の写しに、追い出す相手の規則を2つ足したもの（stay・gone）。ほかは同じ。
 *   stay：直前の拍かこの拍に更新された既存の記録は追い出さない（全員そうなら新入りが出る）。ほかは最弱
 *   gone：記録の m で別の相手と成立ずみの人の記録があれば、それを先に出す。なければ最弱
 * 記録（log.ts の出力）を、任意の蓄積の規則で読み直す（src を一切読み込まない。別に書いた実装）。
 * 世界は固定：門の番・gain・接触の記憶・知覚(op)・成立(m)は記録のまま。規則を変えても行動へは戻らない。
 * 使い方（本体の規則の読み直しと記録の突き合わせ）: tsx replay.ts 記録名（拡張子なし） 本体の候補(K0|K4)
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

const FADE = 1000;
const THRESHOLD = [20, 14]; // 0 異種／1 人間

export type Gate = 'K0' | 'K4';
export type Victim = 'weak' | 'lru' | 'prot' | 'stay' | 'gone';
/** pend：その場で押し出された記録は器の外に無制限に積み続け、最弱を上回ったら入る。pendG：さらに K4 の門が器の外の積みも見る */
export interface Rule { gate: Gate; slots: number; victim: Victim; pend?: 'pend' | 'pendG' }
export const ruleName = (r: Rule): string => `${r.gate} 枠${r.slots === Infinity ? '∞' : r.slots}${r.pend ? ' ' + r.pend : ' ' + { weak: '最弱', lru: '最古更新', prot: '申し出保護', stay: '続いている人を残す', gone: '相手が決まった人から' }[r.victim]}`;

export interface Log { byTick: any[][][]; snaps: Map<number, any[]>; pushed: number; meta: any }
export function readLog(base: string): Log {
  const rows = gunzipSync(readFileSync(base + '.jsonl.gz')).toString().trim().split('\n').map((l) => JSON.parse(l) as any[]);
  const byTick: any[][][] = [];
  const snaps = new Map<number, any[]>();
  let last = -1;
  for (const r of rows) {
    if (r[0] === 's') {
      snaps.set(r[1], r[2]);
      continue;
    }
    if (r[1] !== last) byTick.push([]);
    last = r[1];
    byTick[byTick.length - 1].push(r);
  }
  const meta = JSON.parse(readFileSync(base + '.json', 'utf8'));
  return { byTick, snaps, pushed: meta.pushed, meta };
}

interface Rec { id: number; v: number; t: number; born: number; adds: number; offer?: number; offerSeen?: number }
const live = (tick: number, e: { v: number; t: number }): number => e.v * Math.exp(-(tick - e.t) / FADE);

/** 向き：0 海→山／1 山→海／2 人間 */
export interface Turn {
  t: number; a: number; o: number; dir: number; cross: boolean;
  contact: boolean; open: boolean; hadRecord: boolean; attempt: '' | 'room' | 'other' | 'self';
  retained: boolean; gain: number; value: number; reinsertGap: number | null; evictedBefore: boolean;
  order: number; turnsOfHolder: number; openPartners: number; insertedSide: boolean;
}
export interface Eviction {
  t: number; holder: number; victim: number; dir: number; self: boolean; v: number; gain: number;
  minOther: number; adds: number; sinceUpdate: number; tie: boolean; updatedNow: boolean;
  offer: boolean; offerSeen: boolean; otherHeld: boolean; ages: number[]; idle: number[];
  order: number; turnsOfHolder: number; openPartners: number; readded: boolean;
}
export interface PairSide { first: number; turns: number; open: number; adds: number; kept: number; first20: number }
export interface Pair { h: number; a: number; first: number; side: [PairSide, PairSide]; formed: number; evictions: number; evictionsAtForm: number }
export interface Result {
  turns: Turn[]; evictions: Eviction[]; pairs: Pair[];
  pairBeats: { total: number; oneSided: number; bothSided: number; oneSidedKept: number; bothSidedKept: number };
  sizes: { sum: number; n: number; max: number };
  tops: Map<string, number>;
  wouldConsent: number; totalGain: number[];
  check: { gate: number; add: number; intent: number; snap: number; adds: number; snapRecords: number; first: unknown };
}

export function simulate(log: Log, rule: Rule, verify = false): Result {
  const recs = new Map<number, Rec[]>();
  const side = new Map<string, Rec>();
  const taken = new Set<number>(); // 記録の m で成立ずみの人
  const list = (id: number): Rec[] => {
    let l = recs.get(id);
    if (!l) recs.set(id, (l = []));
    return l;
  };
  const evictedAt = new Map<string, number>();
  const openEvictions = new Map<string, Eviction[]>();
  const pairs = new Map<string, Pair>();
  const out: Result = {
    turns: [], evictions: [], pairs: [], pairBeats: { total: 0, oneSided: 0, bothSided: 0, oneSidedKept: 0, bothSidedKept: 0 },
    sizes: { sum: 0, n: 0, max: 0 }, tops: new Map(), wouldConsent: 0, totalGain: [0, 0, 0],
    check: { gate: 0, add: 0, intent: 0, snap: 0, adds: 0, snapRecords: 0, first: null },
  };
  const bad = (k: 'gate' | 'add' | 'intent' | 'snap', x: unknown): void => {
    out.check[k]++;
    out.check.first ??= { kind: k, x };
  };
  const pairOf = (hi: number, ab: number, tick: number): Pair => {
    const key = `${hi}:${ab}`;
    let p = pairs.get(key);
    const s = (): PairSide => ({ first: -1, turns: 0, open: 0, adds: 0, kept: 0, first20: -1 });
    if (!p) pairs.set(key, (p = { h: hi, a: ab, first: tick, side: [s(), s()], formed: -1, evictions: 0, evictionsAtForm: 0 }));
    return p;
  };
  const crossKey = new Map<string, string>(); // 「本人>相手」→ 組

  /** 蓄積を1回足す。返すのは今の値（本体の addBondProgress の戻り値に当たる） */
  function add(tick: number, a: number, o: number, gain: number, turn: Turn, sink: Eviction[]): number {
    const l = list(a);
    const key = `${a}>${o}`;
    out.totalGain[turn.dir] += gain;
    let e = l.find((x) => x.id === o);
    if (e) {
      e.v = live(tick, e) + Math.max(0, gain);
      e.t = tick;
      e.adds++;
      return e.v;
    }
    const before = evictedAt.get(key);
    turn.evictedBefore = before !== undefined;
    turn.reinsertGap = before === undefined ? null : tick - before;
    const s = side.get(key);
    e = s ? { ...s, v: live(tick, s) + Math.max(0, gain), t: tick, adds: s.adds + 1 } : { id: o, v: Math.max(0, gain), t: tick, born: tick, adds: 1 };
    l.push(e);
    turn.attempt = 'room';
    if (l.length > rule.slots) {
      let cand = l.map((_, i) => i);
      if (rule.victim === 'prot') cand = cand.filter((i) => l[i].offer === undefined && l[i].offerSeen === undefined);
      const score = rule.victim === 'lru' ? (x: Rec): number => x.t : (x: Rec): number => live(tick, x);
      if (rule.victim === 'stay') cand = cand.filter((i) => l[i] === e || l[i].t < tick - 1);
      if (rule.victim === 'gone' && cand.some((i) => taken.has(l[i].id))) cand = cand.filter((i) => taken.has(l[i].id));
      let w = cand[0];
      for (const i of cand) if (score(l[i]) < score(l[w])) w = i;
      const x = l[w];
      const v = live(tick, x);
      const self = x === e;
      const others = l.filter((r) => r !== x);
      const holdsBack = list(x.id).some((r) => r.id === a);
      const ev: Eviction = {
        t: tick, holder: a, victim: x.id, dir: turn.dir, self, v, gain,
        minOther: Math.min(...others.map((r) => live(tick, r))),
        adds: self ? x.adds - 1 : x.adds, sinceUpdate: tick - x.t, tie: others.some((r) => live(tick, r) === v), updatedNow: !self && x.t === tick,
        offer: x.offer !== undefined, offerSeen: x.offerSeen !== undefined, otherHeld: holdsBack,
        ages: l.filter((r) => r !== e).map((r) => tick - r.born), idle: l.filter((r) => r !== e).map((r) => tick - r.t),
        order: turn.order, turnsOfHolder: 0, openPartners: 0, readded: false,
      };
      l.splice(w, 1);
      sink.push(ev);
      out.evictions.push(ev);
      evictedAt.set(`${a}>${x.id}`, tick);
      turn.attempt = self ? 'self' : 'other';
      if (rule.pend && self) side.set(key, e);
      const pk = crossKey.get(`${a}>${x.id}`);
      if (pk) pairs.get(pk)!.evictions++;
    }
    if (l.includes(e)) {
      if (s) side.delete(key);
      turn.insertedSide = !!s;
      for (const ev of openEvictions.get(key) ?? []) ev.readded = true;
      openEvictions.delete(key);
    }
    return e.v;
  }

  /** 申し出の書き込み（MateConsent.mateIntent と expressOffer に当たる） */
  function intent(tick: number, a: number, o: number, bond: number, kind: number, op: number): string {
    const e = list(a).find((x) => x.id === o);
    const held = !!e && e.offerSeen !== undefined;
    if (bond < THRESHOLD[kind]) return 'none';
    if (held) return 'consented';
    if (e && e.offer === undefined) e.offer = tick;
    if (op) {
      const back = list(o).find((x) => x.id === a);
      if (back) back.offerSeen = tick;
    }
    return 'offered';
  }

  const snapTicks = verify ? [...log.snaps.keys()].sort((x, y) => x - y) : [];
  let nextSnap = 0;
  const snapsBefore = (t: number): void => {
    while (nextSnap < snapTicks.length && snapTicks[nextSnap] < t) checkSnap(log.snaps.get(snapTicks[nextSnap])!, snapTicks[nextSnap++]);
  };
  for (const events of log.byTick) {
    const tick = events[0][1] as number;
    snapsBefore(tick);
    const tickTurns: Turn[] = [];
    const tickEv: Eviction[] = [];
    const beat = new Map<Pair, [boolean, boolean, boolean, boolean, boolean, boolean]>();
    const newTurn = (a: number, o: number, dir: number): Turn => {
      const turn: Turn = { t: tick, a, o, dir, cross: dir < 2, contact: false, open: true, hadRecord: false, attempt: '', retained: false, gain: 0, value: 0, reinsertGap: null, evictedBefore: false, order: 1 + tickTurns.filter((x) => x.a === a).length, turnsOfHolder: 0, openPartners: 0, insertedSide: false };
      tickTurns.push(turn);
      out.turns.push(turn);
      return turn;
    };
    for (let k = 0; k < events.length; k++) {
      const r = events[k];
      if (r[0] === 'g') {
        const [, , a, o, dir, inContact, known, gain, , , op] = r;
        const turn = newTurn(a, o, dir);
        turn.contact = !!inContact;
        turn.hadRecord = list(a).some((x) => x.id === o);
        turn.open = !!inContact || (rule.gate === 'K4' && (turn.hadRecord || (rule.pend === 'pendG' && side.has(`${a}>${o}`))));
        turn.gain = gain;
        if (verify && turn.open !== !!known) bad('gate', r);
        const hi = dir === 1 ? a : o;
        const ab = dir === 1 ? o : a;
        const p = pairOf(hi, ab, tick);
        crossKey.set(`${a}>${o}`, `${hi}:${ab}`);
        const d = p.side[dir as 0 | 1];
        d.turns++;
        if (d.first < 0) d.first = tick;
        let b = beat.get(p);
        if (!b) beat.set(p, (b = [false, false, false, false, false, false]));
        b[dir] = true;
        if (turn.open) {
          d.open++;
          b[2 + dir] = true;
          const value = add(tick, a, o, gain, turn, tickEv);
          turn.value = value;
          turn.retained = list(a).some((x) => x.id === o);
          d.adds++;
          if (turn.retained) {
            d.kept++;
            b[4 + dir] = true;
            if (value >= THRESHOLD[0] && d.first20 < 0) d.first20 = tick;
          }
          const res = intent(tick, a, o, value, 0, op);
          if (res === 'consented') out.wouldConsent++;
          if (verify) {
            const logged = events.slice(k + 1).find((x) => x[0] === 'i' && x[2] === a && x[3] === o);
            if (!logged || logged[5] !== res) bad('intent', { r, res, logged });
          }
        }
        if (verify) {
          const n = events[k + 1];
          const hasAdd = !!n && n[0] === 'a' && n[2] === a && n[3] === o;
          if (hasAdd !== turn.open) bad('add', { r, why: 'add の有無' });
        }
      } else if (r[0] === 'a') {
        const [, , a, o, kind, gain, n, had, has, evId, evV, evOffer, evSeen, , holds, op] = r;
        if (kind === 1) {
          const turn = newTurn(a, o, 2);
          turn.hadRecord = list(a).some((x) => x.id === o);
          turn.gain = gain;
          const nBefore = list(a).length;
          const count = out.evictions.length;
          const value = add(tick, a, o, gain, turn, tickEv);
          turn.value = value;
          turn.retained = list(a).some((x) => x.id === o);
          if (verify) check(r, nBefore, turn, count);
          const res = intent(tick, a, o, value, 1, op);
          if (res === 'consented') out.wouldConsent++;
          if (verify) {
            const logged = events.slice(k + 1).find((x) => x[0] === 'i' && x[2] === a && x[3] === o);
            if (!logged || logged[5] !== res) bad('intent', { r, res, logged });
          }
        } else if (verify) {
          const turn = tickTurns[tickTurns.length - 1];
          const ev = tickEv[tickEv.length - 1];
          const mine = turn.attempt === 'self' || turn.attempt === 'other' ? ev : null;
          const nBefore = list(a).length - (turn.attempt === 'room' ? 1 : 0);
          out.check.adds++;
          if (turn.a !== a || turn.o !== o || gain !== turn.gain || n !== nBefore || !!had !== turn.hadRecord || !!has !== turn.retained || (mine?.victim ?? null) !== evId || (mine?.v ?? null) !== evV ||
            (!!mine && (mine.offer !== (evOffer !== null) || mine.offerSeen !== (evSeen !== null) || mine.otherHeld !== !!holds))) bad('add', { r, turn, mine });
        }
      } else if (r[0] === 'm') {
        const [, , a, b] = r;
        taken.add(a);
        taken.add(b);
        recs.set(a, []);
        recs.set(b, []);
        for (const key of [...side.keys()]) if (key.startsWith(a + '>') || key.startsWith(b + '>')) side.delete(key);
        const p = pairs.get(`${a}:${b}`) ?? pairs.get(`${b}:${a}`);
        if (p && p.formed < 0) {
          p.formed = tick;
          p.evictionsAtForm = p.evictions;
        }
      }
    }
    function check(r: any[], nBefore: number, turn: Turn, count: number): void {
      const [, , , , , gain, n, had, has, evId, evV, evOffer, evSeen, , holds] = r;
      const mine = out.evictions.length > count ? out.evictions[out.evictions.length - 1] : null;
      out.check.adds++;
      if (gain !== turn.gain || n !== nBefore || !!had !== turn.hadRecord || !!has !== turn.retained || (mine?.victim ?? null) !== evId || (mine?.v ?? null) !== evV ||
        (!!mine && (mine.offer !== (evOffer !== null) || mine.offerSeen !== (evSeen !== null) || mine.otherHeld !== !!holds))) bad('add', { r, turn, mine });
    }
    // 拍の終わり
    const partners = new Map<number, Set<number>>();
    const count = new Map<number, number>();
    for (const x of tickTurns) {
      count.set(x.a, (count.get(x.a) ?? 0) + 1);
      if (x.open) {
        let s = partners.get(x.a);
        if (!s) partners.set(x.a, (s = new Set()));
        s.add(x.o);
      }
    }
    for (const x of tickTurns) {
      x.turnsOfHolder = count.get(x.a)!;
      x.openPartners = partners.get(x.a)?.size ?? 0;
    }
    for (const ev of tickEv) {
      ev.turnsOfHolder = count.get(ev.holder)!;
      ev.openPartners = partners.get(ev.holder)?.size ?? 0;
      const key = `${ev.holder}>${ev.victim}`;
      if (!list(ev.holder).some((x) => x.id === ev.victim)) {
        const g = openEvictions.get(key);
        if (g) g.push(ev);
        else openEvictions.set(key, [ev]);
      } else ev.readded = true;
    }
    for (const b of beat.values()) {
      out.pairBeats.total++;
      const one = (x: boolean, y: boolean): boolean => (b[0] && b[1] ? x !== y : x || y);
      const both = (x: boolean, y: boolean): boolean => b[0] && b[1] && x && y;
      if (one(b[2], b[3])) out.pairBeats.oneSided++;
      if (both(b[2], b[3])) out.pairBeats.bothSided++;
      if (one(b[4], b[5])) out.pairBeats.oneSidedKept++;
      if (both(b[4], b[5])) out.pairBeats.bothSidedKept++;
    }
    // この拍に番のあった本人の、記録の件数と、いちばん強い記録（Attention.ts の選び方。同値の細かい決め手は見ない）
    for (const a of count.keys()) {
      const l = list(a);
      out.sizes.sum += l.length;
      out.sizes.n++;
      out.sizes.max = Math.max(out.sizes.max, l.length);
      let best = -1;
      let bv = -1;
      for (const x of l) {
        const v = live(tick, x);
        if (v > bv) {
          best = x.id;
          bv = v;
        }
      }
      out.tops.set(`${tick}:${a}`, best);
    }
  }
  snapsBefore(Infinity);
  // 100拍ごとの状態の突き合わせ（番のない拍の状態は直前の拍の終わりと同じ）
  function checkSnap(snap: any[], tick: number): void {
    for (const [id, , , bonds] of snap) {
      const mine = list(id).map((x) => [x.id, x.v, x.t, x.offer ?? null, x.offerSeen ?? null]);
      out.check.snapRecords += bonds.length;
      if (JSON.stringify(mine) !== JSON.stringify(bonds)) bad('snap', { tick, id, mine, bonds });
    }
  }
  out.pairs = [...pairs.values()];
  return out;
}

declare const process: { argv: string[] };
if (process.argv[1]?.endsWith('replay.ts')) {
  const [base, gate] = [process.argv[2], process.argv[3] as Gate];
  const log = readLog(base);
  const r = simulate(log, { gate, slots: 4, victim: 'weak' }, true);
  console.log(JSON.stringify({ 記録: base, 拍: log.meta.beats, 番: r.turns.length, 押し出し_読み直し: r.evictions.length, 押し出し_本体: log.pushed, 突き合わせ: r.check }));
}
