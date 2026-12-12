/**
 * 衣の低下と通訳の切り分け（docs/coupling-fix-plan-2026-12-12.md 1章・6章）
 *
 * 外から数えるだけで、世界の内側の判断には使わない。空間の値（a.spatial）がない版の世界でも同じ数え方ができる
 * （結合前の版に同じ測定を入れて比べるため）。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import type { WorldAgent } from '../src/models/WorldAgent';
import { createClothingStats, type ClothingStats } from '../src/models/NecessityTypes';
import { COUNTER_LABEL } from '../src/engine/LearningCountermeasures';
import type { CountermeasureId } from '../src/models/LearningTypes';
import { createLanguageStats } from '../src/models/LanguageTypes';

const SAMPLE = 20;
const EPOCH = 1000;
/** 身をさらしているとみなす曝露（衣のない子に親が衣を作る目安と同じ） */
const EXPOSED = 0.15;

interface InterpreterLife {
  since: number;
  age: number;
  left: number;
  before: number;
  mediations: number;
  earned0: number;
  earned: number;
  wealth0: number;
  wealth: number;
  last: number;
  lastAge: number;
  maxAge: number;
  satiety: number;
  diplomat: boolean;
  ended: boolean;
}

export interface CauseAgg {
  cloth: ClothingStats;
  flow: Record<'made' | 'store' | 'mended' | 'child' | 'inherited' | 'worn' | 'death', number>;
  /** 標本：人間・衣あり／衣のない人のうち 身をさらしている・子ども・体力20未満・迷い中・霧待ち・道中・一度も衣を持たない */
  humans: number;
  clothed: number;
  bare: number;
  bareExposed: number;
  bareNever: number;
  ex: Record<'child' | 'tired' | 'astray' | 'waiting' | 'trip', number>;
  byEpoch: { humans: number; clothed: number; bareExposed: number }[];
  lives: Map<string, InterpreterLife>;
  talk: { mediated: number; trade: number; interpreters: number }[];
  unmediated: { talk: number[]; trade: number[] };
}

export const createCauseAgg = (): CauseAgg => ({
  cloth: createClothingStats(),
  flow: { made: 0, store: 0, mended: 0, child: 0, inherited: 0, worn: 0, death: 0 },
  humans: 0, clothed: 0, bare: 0, bareExposed: 0, bareNever: 0,
  ex: { child: 0, tired: 0, astray: 0, waiting: 0, trip: 0 },
  byEpoch: [],
  lives: new Map(),
  talk: [],
  unmediated: { talk: createLanguageStats().unmediatedTalk, trade: createLanguageStats().unmediatedTrade },
});

const wears = (a: WorldAgent): boolean => a.clothing > 0.1 && a.clothingSpecies === a.species;

/** 毎ティック（走らせながら） */
export function trackCauses(agg: CauseAgg, st: SimulationWorldState, seed: number): void {
  const seen = new Set<string>();
  for (const a of st.agents) {
    if (!a.interpreter) continue;
    const key = `${seed}:${a.id}`;
    seen.add(key);
    let l = agg.lives.get(key);
    if (!l) {
      l = { since: st.tick, age: a.age, left: 0, before: a.mediations, mediations: 0, earned0: a.skills.interpret?.earned ?? 0, earned: 0, wealth0: a.wealth, wealth: 0, last: 0, lastAge: 0, maxAge: 0, satiety: 0, diplomat: false, ended: false };
      agg.lives.set(key, l);
    }
    l.mediations = a.mediations - l.before;
    l.earned = (a.skills.interpret?.earned ?? 0) - l.earned0;
    l.wealth = a.wealth;
    l.last = st.tick;
    l.lastAge = a.age;
    l.maxAge = a.maxAge;
    l.satiety = a.satiety;
    l.diplomat = a.diplomat;
  }
  for (const [key, l] of agg.lives) if (!l.ended && key.startsWith(`${seed}:`) && !seen.has(key)) l.ended = true;

  const e = Math.floor((st.tick - 1) / EPOCH);
  if (st.tick % EPOCH === 0) {
    const t = (agg.talk[e] ??= { mediated: 0, trade: 0, interpreters: 0 });
    // 累計を足しておき、表示の時に区切りごとの差にする
    t.mediated += st.languages.mediatedTalk;
    t.trade += st.languages.mediatedTrade;
    t.interpreters += st.languages.interpreters;
  }
  if (st.tick % SAMPLE !== 0) return;
  const ep = (agg.byEpoch[e] ??= { humans: 0, clothed: 0, bareExposed: 0 });
  for (const a of st.agents) {
    if (a.species !== 'human') continue;
    agg.humans++;
    ep.humans++;
    if (wears(a)) {
      agg.clothed++;
      ep.clothed++;
      continue;
    }
    agg.bare++;
    if (a.clothingSpecies !== a.species) agg.bareNever++;
    if (a.exposureLevel < EXPOSED) continue;
    agg.bareExposed++;
    ep.bareExposed++;
    if (a.age / Math.max(1, a.maxAge) < 0.2) agg.ex.child++;
    if (a.energy < 20) agg.ex.tired++;
    if (a.trip) agg.ex.trip++;
    const s = (a as Partial<WorldAgent>).spatial;
    if (!s) continue;
    if (s.astrayUntil > st.tick) agg.ex.astray++;
    else if (s.inMistTrip && s.waitClearUntil > st.tick) agg.ex.waiting++;
  }
}

/** シードの終わり */
export function collectCauses(agg: CauseAgg, st: SimulationWorldState): void {
  const n = st.necessities;
  const c = n.cloth;
  for (const k of ['tries', 'tired', 'noMaterial', 'made'] as const) for (const w of ['self', 'child', 'mend'] as const) agg.cloth[k][w] += c[k][w];
  for (const [k, v] of Object.entries(c.chosen)) {
    const t = (agg.cloth.chosen[k] ??= { executed: 0, failed: 0 });
    t.executed += v.executed;
    t.failed += v.failed;
  }
  for (const k of ['failBare', 'failClothed', 'rawSum', 'feltSum', 'feltN'] as const) agg.cloth[k] += c[k];
  const f = agg.flow;
  f.made += n.clothingMade.human;
  f.store += n.clothingFromStore;
  f.mended += n.clothingRepaired;
  f.child += n.clothingForChild;
  f.inherited += n.clothingInherited;
  f.worn += n.clothingWornOut;
  f.death += n.clothingLostAtDeath;
  for (const k of ['talk', 'trade'] as const) {
    const from = k === 'talk' ? st.languages.unmediatedTalk : st.languages.unmediatedTrade;
    from.forEach((v, i) => (agg.unmediated[k][i] += v));
  }
}

const pct = (a: number, b: number): string => (b > 0 ? `${((100 * a) / b).toFixed(1)}%` : '—');
const mid = (xs: number[]): string => {
  const s = [...xs].sort((p, q) => p - q);
  return s.length ? s[s.length >> 1].toFixed(0) : '—';
};

export function printClothingCauses(agg: CauseAgg): void {
  const c = agg.cloth;
  const row = (w: 'self' | 'child' | 'mend'): string => `試み ${c.tries[w]}・できた ${c.made[w]}・体力不足 ${c.tired[w]}・材が採れず ${c.noMaterial[w]}`;
  console.log('   [衣の切り分け（人間。衣を作る仕事だけは3種族）]');
  console.log(`     自分の衣を作る：${row('self')}／子に作る：${row('child')}／繕う：${row('mend')}`);
  const ch = Object.entries(c.chosen).sort((p, q) => q[1].executed + q[1].failed - p[1].executed - p[1].failed);
  const all = ch.reduce((s, [, v]) => s + v.executed + v.failed, 0);
  console.log(`     曝露の失敗 ${c.failBare + c.failClothed}（衣のない時 ${c.failBare}・衣のある時 ${c.failClothed}）のあとに選んだ対策 計${all}：${ch.map(([k, v]) => `${COUNTER_LABEL[k as CountermeasureId] ?? k} ${v.executed + v.failed}（できず ${v.failed}）`).join('・') || 'なし'}`);
  console.log(`     曝露の強さの平均（1人あたり） 守りの前 ${(c.rawSum / Math.max(1, c.feltN)).toFixed(3)}・守りの後 ${(c.feltSum / Math.max(1, c.feltN)).toFixed(3)}`);
  const f = agg.flow;
  console.log(`     衣の出入り：作った ${f.made}（うち子へ ${f.child}）・溜め場で仕立てた ${f.store}・繕った ${f.mended}・受け継いだ ${f.inherited}／擦り切れた ${f.worn}・持ち主の死で失われた ${f.death}`);
  console.log(`     標本（${SAMPLE}tickごと）人間 ${agg.humans}：衣あり ${pct(agg.clothed, agg.humans)}・衣がなく身をさらしている ${pct(agg.bareExposed, agg.humans)}・衣がないが身をさらしていない ${pct(agg.bare - agg.bareExposed, agg.humans)}（衣のない人のうち一度も持ったことがない ${pct(agg.bareNever, agg.bare)}）`);
  const x = agg.ex;
  const b = agg.bareExposed;
  console.log(`     衣がなく身をさらしている人の様子：子ども ${pct(x.child, b)}・体力20未満 ${pct(x.tired, b)}・道中 ${pct(x.trip, b)}・道に迷っている ${pct(x.astray, b)}・霧待ち ${pct(x.waiting, b)}`);
  console.log(`     ${EPOCH}tickごとの衣の保有率（人間の標本数）：${agg.byEpoch.map((e, i) => (e ? `〜${(i + 1) * EPOCH} ${pct(e.clothed, e.humans)}（${e.humans}）` : '')).filter(Boolean).join('・')}`);
}

export function printInterpreterCauses(agg: CauseAgg): void {
  const ls = [...agg.lives.values()];
  const dead = ls.filter((l) => l.ended);
  const old = dead.filter((l) => l.lastAge >= l.maxAge - 2).length;
  console.log('   [通訳の切り分け]');
  console.log(`     通訳になった ${ls.length}人：終わりまでいた ${ls.length - dead.length}・亡くなった ${dead.length}（天寿 ${old}・それ以外 ${dead.length - old}）・通訳の名で呼ばれていた長さは［技能］の節`);
  if (ls.length > 0) {
    const n = ls.length;
    const sum = (f: (l: InterpreterLife) => number): number => ls.reduce((s, l) => s + f(l), 0);
    console.log(`     通訳になった時の年齢の割合 平均 ${pct(sum((l) => l.age / l.maxAge), n)}・寿命の中央 ${mid(ls.map((l) => l.maxAge))}、通訳でいた長さ 平均 ${(sum((l) => l.last - l.since) / n).toFixed(0)}tick・中央 ${mid(ls.map((l) => l.last - l.since))}`);
    console.log(`     通訳になってからの仲介 計${sum((l) => l.mediations)}回（1人あたり ${(sum((l) => l.mediations) / n).toFixed(1)}・一度もない人 ${ls.filter((l) => l.mediations === 0).length}）、仲介の収入 計${sum((l) => l.earned).toFixed(1)}塩貨（1人あたり ${(sum((l) => l.earned) / n).toFixed(2)}。通訳の間の塩貨の増減 1人あたり ${(sum((l) => l.wealth - l.wealth0) / n).toFixed(1)}）`);
  }
  const why = ['どちらかが相手の言葉もわかるが取り持ちには数えない', '両方の言葉がわかる人が世界にいない', 'いるが離れていて、そばに他の人もいない', 'いるが離れていて、そばの人は片方しかわからない'];
  for (const [k, label] of [['talk', '会話'], ['trade', '売り買い']] as const) {
    const v = agg.unmediated[k];
    const t = v.reduce((s, x) => s + x, 0);
    console.log(`     ${label}で仲介が使われなかった ${t}：${why.map((w, i) => `${w} ${v[i]}（${pct(v[i], t)}）`).join('・')}`);
  }
  const d = agg.talk.map((t, i) => {
    const p = agg.talk[i - 1] ?? { mediated: 0, trade: 0, interpreters: 0 };
    return `〜${(i + 1) * EPOCH} ${t.mediated - p.mediated}・${t.trade - p.trade}・${t.interpreters - p.interpreters}`;
  });
  console.log(`     ${EPOCH}tickごとの（会話の仲介・売り買いの仲介・新しい通訳）：${d.join('／')}`);
}
