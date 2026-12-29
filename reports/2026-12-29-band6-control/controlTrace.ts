/**
 * reports/2026-12-29-band6-start15/startLow.ts の写しに、山の民の記録（読むだけ）を足したもの。世界の機構・値は変えない。
 * 引数・縮め方・拍の進め方・元の列の値は startLow.ts と同じ（同じ引数なら元の列は同じ値になる）。足した所には「追加」と書いた。
 * 使い方: npx tsx controlTrace.ts <シード> <走らせる拍数> <出力CSV> [目標の割合 または none] [置く拍=0]
 * 追加の列（state_hash の後ろ）。区間の列は直前の行より後の拍:
 *  sat_highlander / hungry_highlander        食料値の平均、15未満の人数（海の民の列と同じ式）
 *  int_maxhungry_hl / int_hungrybeats_hl     15未満の人数の区間の最大、のべ人拍
 *  int_mist_mean                             霧の濃さ（computeEnvClocks）の区間平均
 *  mineral_b1 / mineral_cells0_b1            帯1の栄養塩の合計、0.001未満のセル数
 *  shiohaku_n / shiohaku_value               潮珀の鉱脈の数と価値の合計
 *  hl_mist / hl_mineral / hl_shiohaku        山の民が区間に吸った霧（食料）・鉱物（栄養塩）・潮珀（価値）
 *  hl_eaten / hl_src_*                       区間に食べた量の合計と、源泉別
 *  b1_pct〜b4_pct                            帯1〜4の食料（rawFood）の残量%
 *  hl_take_b1〜b6                            山の民が区間に獲った rawFood（写しの中だけ。持ち主を数える経路の分）
 * 山の民の餓死は <出力CSV>.starved.csv に、起きた拍ごとに1行（拍、件数、その拍に消えた山の民のうち直前の食料値が15未満の人の id:帯:食料値:年齢）
 */
// @ts-ignore このリポジトリには @types/node がないので、型なしで読む
import { appendFileSync, writeFileSync } from 'node:fs';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { getSpeciesDefinition, isPatchDepleted } from '../../src/models/EcosystemGrid';
import { SEA_INFLOW_RATIO } from '../../src/data/ecologyAndIndustries';
import { computeEnvClocks } from '../../src/models/WorldState'; // 追加
import { bandAt } from '../../src/models/Geography'; // 追加
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[]; exit(code: number): never };
const seed = Number(process.argv[2]);
const BEATS = Number(process.argv[3]);
const OUT = process.argv[4];
const TARGET = !process.argv[5] || process.argv[5] === 'none' ? null : Number(process.argv[5]);
const AT = Number(process.argv[6] ?? 0);
if (!OUT || !Number.isInteger(seed) || !(BEATS > 0) || !(AT >= 0) || (TARGET !== null && !(TARGET > 0 && TARGET < 1))) {
  console.log('使い方: startLow.ts <シード> <走らせる拍数> <出力CSV> [目標の割合|none] [置く拍]');
  process.exit(1);
}
const EVERY = 250;

const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();
const eco = st.ecosystem;
const defOf = (id: string) => getSpeciesDefinition(id as never);
const food = (b: number) => eco.species.filter((sp) => defOf(sp.speciesId).product === 'rawFood' && defOf(sp.speciesId).band === b);
const sum = (v: number[]): number => v.reduce((t, x) => t + x, 0);
const cap = (b: number): number => sum(food(b).map((sp) => sp.patches.length * defOf(sp.speciesId).carryingCapacity));
const bio = (b: number): number => sum(food(b).map((sp) => sum(sp.patches)));
const pct = (b: number): number => (100 * bio(b)) / cap(b);
const ratios = (b: number): number[] => food(b).flatMap((sp) => sp.patches.map((v) => v / defOf(sp.speciesId).carryingCapacity));
const depleted = (b: number): number => sum(food(b).map((sp) => sp.patches.filter((v) => isPatchDepleted(defOf(sp.speciesId), v)).length));

/* ───────── 計測（読むだけ） ───────── */
let metered = false;
let acc: Record<string, number> = {};
const add = (k: string, v: number): void => {
  acc[k] = (acc[k] ?? 0) + v;
};
const seaBand = (id: string): number | null => {
  const d = defOf(id);
  return d.product === 'rawFood' && (d.band === 5 || d.band === 6) ? d.band : null;
};
(globalThis as any).__shareMeter = {
  harvestEnter(): void {},
  // 追加：山の民が獲った rawFood を帯別に
  attribute(species: string, _route: string, id: string, amount: number): void {
    const d = defOf(id);
    if (species === 'highlander' && d.product === 'rawFood') add(`hl_take_b${d.band}`, amount);
  },
  eatEnter(): void {},
  grow(on: unknown, id: string, _p: number, before: number, after: number): void {
    const b = seaBand(id);
    if (on !== eco) return;
    metered = true;
    if (b === null) return;
    add(`growth_b${b}`, after - before);
    add(`inflow_b${b}`, SEA_INFLOW_RATIO * defOf(id).carryingCapacity * (1 - before / defOf(id).carryingCapacity));
  },
  harvestTake(on: unknown, id: string, _p: number, amount: number): void {
    const b = seaBand(id);
    if (on === eco && b !== null) add(`take_b${b}`, amount);
  },
  eatTake(on: unknown, _k: string, id: string, _p: number, take: number): void {
    const b = seaBand(id);
    if (on === eco && b !== null) add(`pred_b${b}`, take);
  },
};

/** shareTrace.ts の hashState と同じ式（従来の記録と照合するため） */
const hashState = (): string => {
  let h = 2166136261;
  for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
};

const idsOf = (s: string): Set<number> => new Set(st.agents.filter((a) => a.species === s).map((a) => a.id));
let prevIds = { abyssal: idsOf('abyssal'), highlander: idsOf('highlander') };
const KINDS = ['abyssal', 'highlander'] as const;
let prevStarved = { ...st.speciesTraits.starvedDeaths };
let minB6 = Infinity;
let maxDep6 = 0;
let depBeats6 = 0;
let maxDep5 = 0;
/* 追加：山の民の記録（読むだけ） */
const EVENTS = `${OUT}.starved.csv`;
const hl = () => st.agents.filter((a) => a.species === 'highlander');
const snap = () => new Map(hl().map((a) => [a.id, `${bandAt(a.x, a.y)}:${a.satiety.toFixed(2)}:${a.age.toFixed(0)}`] as const));
let prevHl = snap();
let maxHungryHl = 0;
let hungryBeatsHl = 0;
let mistSum = 0;
let mistBeats = 0;
const totals = (): Record<string, number> => ({
  hl_mist: st.speciesTraits.mistInhaled,
  hl_mineral: st.speciesTraits.mineralsTaken,
  hl_shiohaku: st.speciesTraits.shiohakuTaken,
  hl_eaten: st.speciesTraits.eaten.highlander,
  ...Object.fromEntries(Object.entries(st.foodSources.highlander).map(([k, v]) => [`hl_src_${k}`, v as number])),
});
let prevTotals = totals();
const observeHl = (starved: number): void => {
  const now = snap();
  if (starved > 0) {
    const gone = [...prevHl].filter(([id, v]) => !now.has(id) && Number(v.split(':')[1]) < 15).map(([id, v]) => `${id}:${v}`);
    appendFileSync(EVENTS, `${st.tick},${starved},${gone.join(' ')}\n`);
  }
  prevHl = now;
  const h = hl().filter((a) => a.satiety < 15).length;
  maxHungryHl = Math.max(maxHungryHl, h);
  hungryBeatsHl += h;
  mistSum += computeEnvClocks(st).mistLevel;
  mistBeats++;
};
const hlCols = (): [string, string | number][] => {
  const v = hl();
  const cells = eco.decomposer.cells[1];
  const t = totals();
  const out: [string, string | number][] = [
    ['sat_highlander', v.length ? (sum(v.map((a) => a.satiety)) / v.length).toFixed(3) : ''],
    ['hungry_highlander', v.filter((a) => a.satiety < 15).length],
    ['int_maxhungry_hl', maxHungryHl],
    ['int_hungrybeats_hl', hungryBeatsHl],
    ['int_mist_mean', mistBeats ? (mistSum / mistBeats).toFixed(5) : ''],
    ['mineral_b1', sum(cells.map((c) => c.nutrients)).toFixed(5)],
    ['mineral_cells0_b1', cells.filter((c) => c.nutrients < 0.001).length],
    ['shiohaku_n', st.shiohakuNodes.length],
    ['shiohaku_value', sum(st.shiohakuNodes.map((n) => n.value)).toFixed(4)],
    ...Object.keys(t).map((k): [string, string] => [k, (t[k] - (prevTotals[k] ?? 0)).toFixed(5)]),
    ...[1, 2, 3, 4].map((b): [string, string] => [`b${b}_pct`, pct(b).toFixed(4)]),
    ...[1, 2, 3, 4, 5, 6].map((b): [string, string] => [`hl_take_b${b}`, metered ? (acc[`hl_take_b${b}`] ?? 0).toFixed(5) : '']),
  ];
  prevTotals = t;
  maxHungryHl = hungryBeatsHl = mistSum = mistBeats = 0;
  return out;
};

/** 拍ごとに見る：減った・増えた人数、飢えで尽きた数、枯渇したパッチ */
const observe = (): void => {
  if (st.ecosystem !== eco) throw new Error('state.ecosystem が差し替わった');
  for (const k of KINDS) {
    const now = idsOf(k);
    for (const id of now) if (!prevIds[k].has(id)) add(`in_${k}`, 1);
    for (const id of prevIds[k]) if (!now.has(id)) add(`out_${k}`, 1);
    prevIds[k] = now;
    const s = st.speciesTraits.starvedDeaths[k];
    if (s < prevStarved[k]) throw new Error('starvedDeaths が巻き戻った');
    add(`starved_${k}`, s - prevStarved[k]);
    if (k === 'highlander') observeHl(s - prevStarved[k]); // 追加
  }
  prevStarved = { ...st.speciesTraits.starvedDeaths };
  minB6 = Math.min(minB6, pct(6));
  const d6 = depleted(6);
  maxDep6 = Math.max(maxDep6, d6);
  if (d6 > 0) depBeats6++;
  maxDep5 = Math.max(maxDep5, depleted(5));
};

let wroteHeader = false;
const row = (mark: string): void => {
  const f = (k: string): string => (metered ? (acc[k] ?? 0).toFixed(6) : '');
  const n = (k: string): number => acc[k] ?? 0;
  const of = (k: string) => st.agents.filter((a) => a.species === k);
  const ab = of('abyssal');
  const r6 = ratios(6);
  const cols: [string, string | number][] = [
    ['beat', st.tick],
    ['since', mark === 'before' ? '' : st.tick - AT],
    ['mark', mark],
    ['b5_pct', pct(5).toFixed(4)],
    ['b6_pct', pct(6).toFixed(4)],
    ['pop_abyssal', ab.length],
    ['pop_highlander', of('highlander').length],
    ['sat_abyssal', ab.length ? (sum(ab.map((a) => a.satiety)) / ab.length).toFixed(3) : ''],
    ['hungry_abyssal', ab.filter((a) => a.satiety < 15).length],
    ['dep_b5', depleted(5)],
    ['dep_b6', depleted(6)],
    ['npatch_b6', r6.length],
    ['patch_min_b6', (100 * Math.min(...r6)).toFixed(4)],
    ['patch_max_b6', (100 * Math.max(...r6)).toFixed(4)],
    ['int_min_b6_pct', minB6 === Infinity ? '' : minB6.toFixed(4)],
    ['int_maxdep_b5', maxDep5],
    ['int_maxdep_b6', maxDep6],
    ['int_depbeats_b6', depBeats6],
    ...KINDS.flatMap((k): [string, number][] => [[`in_${k}`, n(`in_${k}`)], [`out_${k}`, n(`out_${k}`)], [`starved_${k}`, n(`starved_${k}`)]]),
    ...[5, 6].flatMap((b): [string, string][] => ['growth', 'inflow', 'take', 'pred'].map((k) => [`${k}_b${b}`, f(`${k}_b${b}`)])),
    ['state_hash', hashState()],
    ...hlCols(), // 追加
  ];
  if (!wroteHeader) {
    writeFileSync(EVENTS, 'beat,starved,gone\n'); // 追加
    writeFileSync(OUT, `${cols.map((c) => c[0]).join(',')}\n`);
    wroteHeader = true;
  }
  appendFileSync(OUT, `${cols.map((c) => c[1]).join(',')}\n`);
  acc = {};
  minB6 = Infinity;
  maxDep5 = maxDep6 = depBeats6 = 0;
};

/** 初期状態の変更はここだけ。乱数は引かない */
const place = (): void => {
  if (TARGET === null) return;
  const k = (TARGET * cap(6)) / bio(6);
  for (const sp of food(6)) for (let p = 0; p < sp.patches.length; p++) sp.patches[p] *= k;
  console.log(`拍 ${st.tick}: 帯6（${food(6).map((sp) => sp.speciesId).join('・')}）に ×${k.toFixed(6)}、残量 ${pct(6).toFixed(4)}%、枯渇パッチ ${depleted(6)}/${ratios(6).length}`);
};

const run = (n: number): void => {
  for (let i = 1; i <= n; i++) {
    stepBeat(e);
    observe();
    if (st.tick % EVERY === 0 || i === n) row(TARGET !== null && AT > 0 && st.tick === AT ? 'before' : '');
  }
};
if (AT > 0) {
  row('');
  run(AT);
} else row(TARGET === null ? '' : 'before');
if (TARGET !== null) {
  place();
  row('placed');
}
run(BEATS);
console.log(`状態のハッシュ ${hashState()}（拍 ${st.tick}）`);
