/**
 * 影の器：plans.patch の本体の実装とは別に書いた、候補ごとの接触の記憶（器・器の外の積み・蓄積）の写し。
 * 1本の走行で起きた書き込み・prune・蓄積の門の番を同じ順番で受け取る。世界の状態は読むだけ（書かない）
 */
const CAP = 3;
const PRESENCE = 0.3;
const FADE = 600;
const FLOOR = 0.05;
const BOND_FADE = 1000;
const BOND_SLOTS = 4;

export interface Entry { id: number; strength: number; refreshed: number; sp: string }
interface Pend { id: number; strength: number; refreshed: number }
export interface Bond { id: number; v: number; t: number }
export interface Holder { list: Entry[]; pend: Pend[]; bond: Bond[]; enc: Map<number, { last: number; full: boolean }> }
type Agent = { id: number; species: string };
type State = { tick: number; agents: any[] };

export const BUCKETS = ['8以下', '9-12', '13-16', '17以上'];
export const bucketOf = (n: number): number => (n <= 8 ? 0 : n <= 12 ? 1 : n <= 16 ? 2 : 3);
const DIRS = ['海→山', '山→海'];

interface PairGate { dir: string; a: number; o: number; first: number; firstOpen: number; prev: boolean; closes: number; reached: boolean }
const newDir = () => ({ turns: 0, known: 0, buckets: BUCKETS.map(() => ({ turns: 0, known: 0 })) });

export class Shadow {
  holders = new WeakMap<object, Holder>();
  dirs: Record<string, ReturnType<typeof newDir>> = { '海→山': newDir(), '山→海': newDir() };
  pairs = new Map<string, PairGate>();
  evicted = 0;
  size = { all: { sum: 0, n: 0, max: 0 }, cross: { sum: 0, n: 0, max: 0 } };
  constructor(readonly plan: string) {}

  of(a: object): Holder {
    let h = this.holders.get(a);
    if (!h) this.holders.set(a, (h = { list: [], pend: [], bond: [], enc: new Map() }));
    return h;
  }
  private capacity(): number {
    return this.plan === 'K5' ? Infinity : this.plan[0] === 'C' ? Number(this.plan.slice(1)) : 8;
  }
  private live(tick: number, c: { strength: number; refreshed: number }): number {
    return c.strength * Math.exp(-(tick - c.refreshed) / FADE);
  }
  private victim(tick: number, h: Holder): number {
    const L = h.list;
    const s = L.map((c) => this.live(tick, c));
    const weakest = (idx: number[]): number => idx.reduce((w, i) => (s[i] < s[w] ? i : w), idx[0]);
    const all = L.map((_, i) => i);
    if (this.plan === 'K3') {
      const free = all.filter((i) => !h.bond.some((b) => b.id === L[i].id));
      return weakest(free.length ? free : all);
    }
    if (this.plan === 'K6') {
      const groups = new Map<string, number[]>();
      for (const i of all) {
        const g = groups.get(L[i].sp);
        if (g) g.push(i);
        else groups.set(L[i].sp, [i]);
      }
      const max = Math.max(...[...groups.values()].map((g) => g.length));
      // 件数が最大の種族の、それぞれの最弱を並びの順にして、その中の最弱（同じ強さは並びの先）
      return weakest([...groups.values()].filter((g) => g.length === max).map(weakest).sort((a, b) => a - b));
    }
    return weakest(all);
  }
  private place(tick: number, h: Holder, id: number, add: number, sp: string): { c: Entry; evicted: Entry | null } {
    let c = h.list.find((x) => x.id === id);
    if (c) {
      c.strength = Math.min(CAP, this.live(tick, c) + add);
      c.refreshed = tick;
      c.sp = sp;
      return { c, evicted: null };
    }
    c = { id, strength: add, refreshed: tick, sp };
    h.list.push(c);
    if (h.list.length <= this.capacity()) return { c, evicted: null };
    const evicted = h.list.splice(this.victim(tick, h), 1)[0];
    this.evicted++;
    if (this.plan === 'K2' && evicted !== c) {
      this.drop(h, evicted.id);
      h.pend.push({ id: evicted.id, strength: evicted.strength, refreshed: evicted.refreshed });
    }
    return { c, evicted };
  }
  private drop(h: Holder, id: number): void {
    const i = h.pend.findIndex((x) => x.id === id);
    if (i >= 0) h.pend.splice(i, 1);
  }
  seen(tick: number, a: Agent, o: Agent): void {
    const h = this.of(a);
    let enc: { last: number; full: boolean } | undefined;
    if (this.plan === 'K1') {
      enc = h.enc.get(o.id);
      if (!enc || tick - enc.last > 1) h.enc.set(o.id, (enc = { last: tick, full: false }));
      enc.last = tick;
      if (enc.full) return;
    }
    let pend: Pend | undefined;
    let add = PRESENCE;
    if (!h.list.some((x) => x.id === o.id)) {
      pend = h.pend.find((x) => x.id === o.id);
      if (!pend) h.pend.push((pend = { id: o.id, strength: PRESENCE, refreshed: tick }));
      else if (pend.refreshed !== tick) {
        const base = pend.refreshed === tick - 1 ? pend.strength : this.live(tick, pend);
        pend.strength = Math.min(CAP, base + PRESENCE);
        pend.refreshed = tick;
      }
      add = pend.strength;
    }
    const r = this.place(tick, h, o.id, add, o.species);
    if (pend && r.evicted !== r.c) this.drop(h, o.id);
    if (enc && r.c.strength >= CAP - 1e-9) enc.full = true;
  }
  write(state: State, listener: Agent, senderId: number, add: number): void {
    const h = this.of(listener);
    const sp = this.plan === 'K6' ? (state.agents.find((x) => x.id === senderId)?.species ?? '不明') : '';
    const r = this.place(state.tick, h, senderId, add, sp);
    if (r.evicted !== r.c) this.drop(h, senderId);
  }
  prune(state: State): void {
    for (const a of state.agents) {
      const h = this.holders.get(a);
      if (!h) continue;
      h.list = h.list.filter((c) => this.live(state.tick, c) >= FLOOR);
      h.pend = h.pend.filter((c) => this.live(state.tick, c) >= FLOOR);
    }
  }
  known(a: Agent, o: Agent): boolean {
    const h = this.of(a);
    const bonded = h.bond.some((b) => b.id === o.id);
    if (h.list.some((c) => c.id === o.id)) return true;
    if (this.plan === 'K4') return bonded;
    if (this.plan === 'K4p') return bonded || h.pend.some((x) => x.id === o.id);
    return false;
  }
  bondAdd(tick: number, a: Agent, o: Agent, gain: number): number {
    const h = this.of(a);
    const live = (x: Bond): number => x.v * Math.exp(-(tick - x.t) / BOND_FADE);
    let e = h.bond.find((x) => x.id === o.id);
    if (e) {
      e.v = live(e) + Math.max(0, gain);
      e.t = tick;
      return e.v;
    }
    e = { id: o.id, v: Math.max(0, gain), t: tick };
    h.bond.push(e);
    if (h.bond.length > BOND_SLOTS) {
      let w = 0;
      for (let i = 1; i < h.bond.length; i++) if (live(h.bond[i]) < live(h.bond[w])) w = i;
      h.bond.splice(w, 1);
    }
    return e.v;
  }
  gate(tick: number, a: Agent, o: Agent, crowd: number, gain: number, threshold: number): boolean {
    const known = this.known(a, o);
    const dir = a.species === 'highlander' ? '山→海' : '海→山';
    const d = this.dirs[dir];
    d.turns++;
    d.buckets[bucketOf(crowd)].turns++;
    const key = `${a.id}>${o.id}`;
    let p = this.pairs.get(key);
    if (!p) this.pairs.set(key, (p = { dir, a: a.id, o: o.id, first: tick, firstOpen: -1, prev: false, closes: 0, reached: false }));
    if (known) {
      d.known++;
      d.buckets[bucketOf(crowd)].known++;
      if (p.firstOpen < 0) p.firstOpen = tick;
      if (this.bondAdd(tick, a, o, gain) >= threshold) p.reached = true;
    } else if (p.prev) p.closes++;
    p.prev = known;
    return known;
  }
  mated(a: Agent, b: Agent): void {
    this.of(a).bond = [];
    this.of(b).bond = [];
  }
  endBeat(state: State): void {
    for (const a of state.agents) {
      const n = this.holders.get(a)?.list.length ?? 0;
      for (const s of a.species === 'human' ? [this.size.all] : [this.size.all, this.size.cross]) {
        s.sum += n;
        s.n++;
        s.max = Math.max(s.max, n);
      }
    }
  }
  summary() {
    const out: Record<string, unknown> = {};
    for (const dir of DIRS) {
      const d = this.dirs[dir];
      const ps = [...this.pairs.values()].filter((p) => p.dir === dir);
      const delays = ps.filter((p) => p.firstOpen >= 0).map((p) => p.firstOpen - p.first).sort((x, y) => x - y);
      const m = delays.length >> 1;
      out[dir] = {
        ...d,
        pairs: ps.length,
        delayMean: delays.length ? delays.reduce((x, y) => x + y, 0) / delays.length : null,
        delayMedian: delays.length ? (delays.length % 2 ? delays[m] : (delays[m - 1] + delays[m]) / 2) : null,
        delays,
        neverOpened: ps.length - delays.length,
        closes: ps.reduce((x, p) => x + p.closes, 0),
        reached: ps.filter((p) => p.reached).length,
      };
    }
    const reached = new Set([...this.pairs.values()].filter((p) => p.reached).map((p) => `${p.a}>${p.o}`));
    out.bothReached = [...this.pairs.values()].filter((p) => p.reached && p.dir === '山→海' && reached.has(`${p.o}>${p.a}`)).length;
    out.size = this.size;
    out.evicted = this.evicted;
    return out;
  }
}
