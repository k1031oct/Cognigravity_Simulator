/**
 * 実走で自然に成立した16組を、海の民の子を持てる窓の始まりを寿命の8%にした線で追い直す（切り分けた状態。実走の事例ではない）。
 * 戻し方は reports/2026-12-25-unseparated-pairs/harness/baseChain.ts と同じ：同じシードの人のいない世界を成立の拍まで進め、写しの二人だけを戻す。
 * 写しは過去の版（23d2799・ff01476）のもので、今の版にだけある欄は WorldAgent の初期値のまま。
 *
 * 使い方: npx tsx pairs16.ts <entry|before|eve|control> [組の鍵|all]　／　npx tsx pairs16.ts list
 *  - entry：二人の age に同じ N を足す（N は両方が isFertile になる最小の 240＝FOOD_DAY_TICKS の倍数）。懐胎まで最大800拍
 *  - before：entry と同じ N を足し、走行の間だけ海の民の窓の始まりを成人の線（以前の値）に戻す（**強制した対照**）。150拍
 *  - eve：N−480（2生活日早い）を足す。窓の始まりまで240拍より長く残るので、150拍の間は窓の外のまま
 *    （N−240 だと、N の切り上げのため150拍の途中で窓に入る組が14/16ある）
 *  - control：age を変えない。150拍
 * どの方式も体力・食料値・位置は書かない。変えるのは age だけ（二人の他の欄が変わっていないことを機械的に確かめる）。
 *
 * **entry の入口が代わりにしていること**：二人が N 拍を生き延び、伴侶のまま、そばにいて、体力・食料値・場所・記憶が形成時のままであること。
 * どれもここでは確かめていない。世界の拍（state.tick）も進めないので、拍で覚える欄（mateSeen など）は形成時のまま。
 * age に依る欄：lifestyleDays は本人の生活日の番号（age÷240）を覚える欄で、N を足した後は今日の番号と一致しなくなる（日が過ぎた時と同じ扱い）。
 * N は 240 の倍数なので本人の日の区切りの位相は変わらない。independent・upbringing・job は age を足しただけでは見直されないので、入口の値を出力する
 */
import { createHash } from 'node:crypto';
import { newWorld, beat } from '../../../scripts/formation/pair';
import { WorldAgent } from '../../../src/models/WorldAgent';
import { AGE_LINES } from '../../../src/data/worldConstants';
import { FOOD_DAY_TICKS } from '../../../src/data/ecologyAndIndustries';
import { BEATS_PER_YEAR } from '../../../src/data/timeScale';
import { restoreAgent, relink, StageTracker, nearInfo, r3 } from '../../2026-12-25-unseparated-pairs/harness/lib';
import { loadPairs, type PairRecord } from './snapshots';

declare const process: { argv: string[] };

type Mode = 'entry' | 'before' | 'eve' | 'control';
const MODES: readonly Mode[] = ['entry', 'before', 'eve', 'control'];
const ENTRY_BEATS = 800;
const OTHER_BEATS = 150;

const endRatio = (a: WorldAgent): number => (a.sex === 'female' ? AGE_LINES[a.species].femaleFertileEnd : AGE_LINES[a.species].maleFertileEnd);
const years = (beats: number): number => r3(beats / BEATS_PER_YEAR);

/** 両方が isFertile になる最小の 240 の倍数（今の線。age は試した後で元に戻す） */
function entryBeats(pair: readonly WorldAgent[]): number {
  const saved = pair.map((a) => a.age);
  const fertileAt = (n: number): boolean => {
    pair.forEach((a, i) => (a.age = saved[i] + n));
    const ok = pair.every((a) => a.isFertile);
    pair.forEach((a, i) => (a.age = saved[i]));
    return ok;
  };
  const need = Math.max(0, ...pair.map((a) => a.maxAge * AGE_LINES[a.species].fertileStart - a.age));
  const n = Math.ceil(need / FOOD_DAY_TICKS) * FOOD_DAY_TICKS;
  if (!fertileAt(n) || (n >= FOOD_DAY_TICKS && fertileAt(n - FOOD_DAY_TICKS))) throw new Error(`N=${n} が両方 isFertile になる最小の倍数ではない`);
  return n;
}

const plain = (v: unknown): unknown => (v instanceof Map || v instanceof Set ? [...v] : v);
/** 個体の自分の欄（age を除く）。他の個体への参照は id にする */
const withoutAge = (a: WorldAgent): string =>
  JSON.stringify(Object.entries(a).filter(([k]) => k !== 'age'), (_k, v: unknown) => (v instanceof WorldAgent ? { id: v.id } : plain(v)));

/** 二人の数値と文字列の欄、拍の指紋（同じ走行なら同じ値になる） */
function fingerprint(tick: number, pair: readonly WorldAgent[]): string {
  const rows = pair.map((a) => Object.entries(a).filter(([, v]) => typeof v === 'number' || typeof v === 'string').sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)));
  return createHash('sha256').update(JSON.stringify([tick, rows.map((r) => r.map(([k, v]) => [k, String(v)]))])).digest('hex');
}

function runPair(rec: PairRecord, mode: Mode): void {
  const t0 = performance.now();
  const w = newWorld(rec.seed);
  w.state.agents = [] as unknown as typeof w.state.agents;
  while (w.state.tick < rec.snap.tick) beat(w, []);
  const s = w.state;
  const f = restoreAgent(s, rec.snap.f);
  const m = restoreAgent(s, rec.snap.m);
  const pair = [f, m] as const;
  relink(pair);
  s.agents = [f, m] as unknown as typeof s.agents;
  s.agentGrid = null;
  s.threats = [];
  s.quests = [];
  s.nextId = Math.max(s.nextId, f.id + 1, m.id + 1);
  s.shiohakuNodes = rec.snap.shiohakuNodes as typeof s.shiohakuNodes;
  for (const site of rec.snap.sites) s.baseBuild.sites.push({ ...site } as (typeof s.baseBuild.sites)[number]);
  s.baseBuild.nextSiteId = Math.max(s.baseBuild.nextSiteId, ...rec.snap.sites.map((x) => x.id + 1));

  const formed = pair.map((a) => a.age);
  const N = entryBeats(pair);
  const from = Math.max(0, ...pair.map((a) => a.maxAge * AGE_LINES[a.species].fertileStart - a.age));
  const to = Math.min(...pair.map((a) => a.maxAge * endRatio(a) - a.age));
  const add = mode === 'control' ? 0 : mode === 'eve' ? N - FOOD_DAY_TICKS * 2 : N;
  if (add < 0) throw new Error(`足す拍数が負（N=${N}）`);
  const before = pair.map(withoutAge);
  for (const a of pair) a.age += add;
  if (pair.some((a, i) => withoutAge(a) !== before[i] || a.age - formed[i] !== add)) throw new Error('入口で age 以外が変わっている');

  const oldStart = AGE_LINES.abyssal.fertileStart;
  try {
    if (mode === 'before') AGE_LINES.abyssal.fertileStart = AGE_LINES.abyssal.adult;
    const entry = pair.map((a, i) => ({
      id: a.id, species: a.species, sex: a.sex, maxAgeYears: years(a.maxAge), ageAtFormation: formed[i], ageAtEntry: a.age, isFertile: a.isFertile, isAdultAge: a.isAdultAge,
      ageWorkCapacity: r3(a.ageWorkCapacity), independent: a.independent, hasUpbringing: !!a.upbringing, job: a.job, energy: r3(a.energy), satiety: r3(a.satiety),
    }));
    const near = nearInfo(s, f, m);
    const tracker = new StageTracker(s, f.id, m.id);
    const limit = mode === 'entry' ? ENTRY_BEATS : OTHER_BEATS;
    for (let i = 1; i <= limit; i++) {
      beat(w, pair);
      tracker.observe(s);
      if ((mode === 'entry' && tracker.first['懐胎'] !== undefined) || s.agents.length === 0) break;
    }
    const report = tracker.report(s);
    console.log(JSON.stringify({
      version: rec.version, pair: rec.pair, mode,
      forced: mode === 'before' ? '二人だけの世界に写しを戻した状態。age に N を足し、海の民の窓の始まりを成人の線にした（強制した対照）' : '二人だけの世界に写しを戻した状態。変えたのは age だけ',
      entry, abyssalIsAdultAtEntry: entry.filter((e) => e.species === 'abyssal').map((e) => e.isAdultAge),
      formationTick: rec.snap.tick, N, Nyears: years(N), added: add,
      overlapYearsAfterFormation: { from: years(from), to: years(to), width: years(to - from) },
      near, firstBeat: tracker.first, firstMissingStage: report.firstMissingStage, reasons: report.reasons, beats: tracker.beats,
      fingerprint: fingerprint(s.tick, pair), seconds: Math.round((performance.now() - t0) / 1000),
    }));
  } finally {
    AGE_LINES.abyssal.fertileStart = oldStart;
  }
}

const [mode, key = 'all'] = process.argv.slice(2);
const all = loadPairs();
if (mode === 'list') {
  for (const p of all) console.log(p.key);
} else {
  if (!MODES.includes(mode as Mode)) throw new Error(`方式は ${MODES.join('|')}|list`);
  const picked = key === 'all' ? all : all.filter((p) => p.key === key || p.pair === key);
  if (picked.length === 0 || (key !== 'all' && picked.length > 1)) throw new Error(`組が定まらない：${key}（list で鍵を確認）`);
  for (const p of picked) runPair(p, mode as Mode);
}
