/**
 * 帯5・帯6の食料（product 'rawFood' の種）の減り方を「人が獲った／捕食者が食べた／再生」に分ける（測定のみ）。
 * prepareCopy.sh が作ったコピーの中で動かす（src に入れた globalThis.__shareMeter の呼び出しを受ける）。
 * 呼び出しを受ける側は状態も乱数も動かさない。走らせ方は longTrace.ts（reports/2026-12-26-food-balance-long）と同じ。
 * 使い方: npx tsx reports/2026-12-27-band56-food-share/shareTrace.ts <シード> <拍数> <出力CSV>
 * CSV は拍0と250拍ごと（と最後の拍）に1行、1行ごとに追記。出力CSVは開始時に上書きする。
 *
 * 列（「区間」は直前の行より後の拍。拍0の行の区間の列は 0）:
 *  bio_<種|b5|b6> / dep_ / npatch_      バイオマス・枯渇パッチ数・パッチ数（cap_b5/_b6 はパッチ数×K の合計）
 *  growth_                              区間の growEcosystem で実際に変わった量（再定着込み）。recol_ はそのうち再定着の式の量
 *  take_<abyssal|highlander|human|unattributed>_  区間の人の採取（harvestProduct）。unattributed は持ち主の分からない採取
 *  pred_<salt_eel|scissor_shark|abyss_wyrm|other>_  区間の捕食者が食べた量
 *  route_<trip|work|forage|threat|cache>_b5/b6      区間の海の民の採取の道筋別
 *  residual_b5/b6                       区間の Δバイオマス −（growth − 人 − 捕食者）。0 のはず
 *  roster_/out_/hunger_<種類>           名簿の頭数（全体・里に出ている数）と平均の飢え（特異点獣は別の種類）
 *  want_/eaten_<種類>                   区間の捕食者の食べたい量と食べた量
 *  wild_births / wild_deaths            state.wild の累計（全種類。里で仕留められた分は deaths に入らない）
 *  attr_mismatch                        累計。持ち主の呼び出しが直前の採取と合わなかった回数（0 のはず）
 *  S0_/S1_/S2_ bio_,dep_,cum_ b5/b6     影の世界（下記）のバイオマス・枯渇パッチ数・累計の取り去り
 *  s0_maxdiff                           区間の各拍の後に取った、影 S0 と本物のパッチ（全種）の差の絶対値の最大
 *
 * 影の世界：本物の状態に触らない、パッチだけの写し（全種）。本物の呼び出しのたびに、同じ式を影自身のパッチに当てる。
 *   成長は本物で使われた mod と nutrientGrowthFactor をそのまま使い、B・枯渇・再定着は影の値。
 *   人の採取は本物と同じ effort/bands/only、捕食は本物と同じ want。
 *   S0＝両方（対照。本物と一致するはず） S1＝人だけ（塩食いウツボ・鋏鮫・深淵の海竜の食事を抜く） S2＝捕食者だけ（人の採取をすべて抜く）
 *   影では、人の行動・捕食者の頭数と want・栄養塩は本物のまま（影の残量に応じて変わることはない）。
 */
// @ts-ignore このリポジトリには @types/node がないので、型なしで読む
import { appendFileSync, writeFileSync } from 'node:fs';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { getSpeciesDefinition, isPatchDepleted } from '../../src/models/EcosystemGrid';
import { PATCH_ACCESSIBILITY, RECOLONIZE_FLOW_RATIO, RECOLONIZE_SOURCE_RATIO } from '../../src/data/ecologyAndIndustries';
import { BAND_DEFINITIONS } from '../../src/data/biomes';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[]; exit(code: number): never };
const seed = Number(process.argv[2] ?? 1598);
const BEATS = Number(process.argv[3] ?? 500);
const OUT = process.argv[4];
if (!OUT) {
  console.log('使い方: npx tsx shareTrace.ts <シード> <拍数> <出力CSV>');
  process.exit(1);
}
const EVERY = 250;
/** harvestProduct の OVERHARVEST_FLOOR_RATIO と eatFrom の 0.15（export されていないので写し。違えば s0_maxdiff に出る） */
const HARVEST_FLOOR = 0.1;
const EAT_FLOOR = 0.15;

const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();
const eco = st.ecosystem;

const BANDS = [5, 6] as const;
const SEA = eco.species.map((sp) => sp.speciesId as string).filter((id) => {
  const d = getSpeciesDefinition(id as never);
  return d.product === 'rawFood' && (d.band === 5 || d.band === 6);
});
const isSea = new Set(SEA);
const bandOf = (id: string): number => getSpeciesDefinition(id as never).band;
const AGENTS = ['abyssal', 'highlander', 'human', 'unattributed'];
const KINDS = ['salt_eel', 'scissor_shark', 'abyss_wyrm'];
const PREDS = [...KINDS, 'other'];
const ROUTES = ['trip', 'work', 'forage', 'threat', 'cache'];
const seaKind = new Set(KINDS);

/* ───────── 区間の集計 ───────── */
let acc: Record<string, number> = {};
const add = (key: string, v: number): void => {
  acc[key] = (acc[key] ?? 0) + v;
};
let pending: { id: string; amount: number } | null = null;
let mismatch = 0;
const flushPending = (): void => {
  if (pending && isSea.has(pending.id)) add(`take_unattributed_${pending.id}`, pending.amount);
  pending = null;
};

/* ───────── 影の世界 ───────── */
interface Shadow {
  name: string;
  people: boolean;
  seaPredators: boolean;
  patches: Map<string, number[]>;
  before: number[];
  cum: Record<number, number>;
}
const shadows: Shadow[] = ([['S0', true, true], ['S1', true, false], ['S2', false, true]] as const).map(([name, people, seaPredators]) => ({
  name,
  people,
  seaPredators,
  patches: new Map(eco.species.map((sp) => [sp.speciesId as string, [...sp.patches]])),
  before: [],
  cum: { 5: 0, 6: 0 },
}));
const shadowTaken = (s: Shadow, id: string, v: number): void => {
  if (isSea.has(id)) s.cum[bandOf(id)] += v;
};

const shadowGrow = (s: Shadow, id: string, p: number, mod: number, ngf: number): void => {
  const def = getSpeciesDefinition(id as never);
  const K = def.carryingCapacity;
  const patches = s.patches.get(id)!;
  if (p === 0) s.before = [...patches];
  const before = s.before;
  const B = before[p];
  const depletedFactor = isPatchDepleted(def, B) ? 0.5 : 1;
  const growth = def.growthRate * B * (1 - B / K) * mod * depletedFactor * ngf;
  let next = B + growth;
  if (isPatchDepleted(def, B)) {
    const neighbors = [before[p - 1], before[p + 1]].filter((v) => v !== undefined);
    if (neighbors.some((v) => v > RECOLONIZE_SOURCE_RATIO * K)) next += RECOLONIZE_FLOW_RATIO * K;
  }
  patches[p] = Math.max(0, Math.min(K, next));
};

const shadowHarvest = (s: Shadow, product: string, effort: number, bands: readonly number[] | null, only: readonly string[] | null): void => {
  const targets: { id: string; patches: number[]; p: number; avail: number; pull: number; K: number }[] = [];
  for (const sp of eco.species) {
    const def = getSpeciesDefinition(sp.speciesId);
    if (only ? !only.includes(def.id) : def.product !== product) continue;
    if (bands && !bands.includes(def.band)) continue;
    const patches = s.patches.get(sp.speciesId)!;
    for (let p = 0; p < patches.length; p++) {
      const B = patches[p];
      if (isPatchDepleted(def, B)) continue;
      const avail = Math.max(0, B - HARVEST_FLOOR * def.carryingCapacity);
      const pull = B * (def.harvestPreference ?? 1) * (PATCH_ACCESSIBILITY[p] ?? 1) * BAND_DEFINITIONS[def.band].access;
      targets.push({ id: sp.speciesId, patches, p, avail, pull, K: def.carryingCapacity });
    }
  }
  const totalPull = targets.reduce((t, x) => t + x.pull, 0);
  if (totalPull <= 0) return;
  for (const t of targets) {
    const share = effort * (t.pull / totalPull);
    const density = t.patches[t.p] / t.K;
    const amount = Math.min(t.avail, share * Math.min(1, density / 0.5));
    t.patches[t.p] -= amount;
    shadowTaken(s, t.id, amount);
  }
};

const shadowEat = (s: Shadow, prey: readonly string[], want: number): void => {
  const targets: { id: string; patches: number[]; p: number; avail: number }[] = [];
  let total = 0;
  for (const sp of eco.species) {
    if (!prey.includes(sp.speciesId)) continue;
    const def = getSpeciesDefinition(sp.speciesId);
    const patches = s.patches.get(sp.speciesId)!;
    for (let p = 0; p < patches.length; p++) {
      if (isPatchDepleted(def, patches[p])) continue;
      const avail = patches[p] - EAT_FLOOR * def.carryingCapacity;
      if (avail <= 0) continue;
      targets.push({ id: sp.speciesId, patches, p, avail });
      total += avail;
    }
  }
  if (total <= 0) return;
  for (const t of targets) {
    const take = Math.min(t.avail, want * (t.avail / total));
    t.patches[t.p] -= take;
    shadowTaken(s, t.id, take);
  }
};

/* ───────── src からの呼び出し ───────── */
(globalThis as any).__shareMeter = {
  grow(on: unknown, id: string, p: number, before: number, after: number, mod: number, ngf: number, recol: number): void {
    if (on !== eco) return;
    if (isSea.has(id)) {
      add(`growth_${id}`, after - before);
      add(`recol_${id}`, recol);
    }
    for (const s of shadows) shadowGrow(s, id, p, mod, ngf);
  },
  harvestEnter(on: unknown, product: string, effort: number, bands: readonly number[] | null, only: readonly string[] | null): void {
    if (on !== eco) return;
    flushPending();
    for (const s of shadows) if (s.people) shadowHarvest(s, product, effort, bands, only);
  },
  harvestTake(on: unknown, id: string, _p: number, amount: number): void {
    if (on !== eco) return;
    flushPending();
    pending = { id, amount };
  },
  attribute(species: string, route: string, id: string, amount: number): void {
    if (!pending || pending.id !== id || pending.amount !== amount) {
      mismatch++;
      return;
    }
    pending = null;
    if (!isSea.has(id)) return;
    add(`take_${AGENTS.includes(species) ? species : 'unattributed'}_${id}`, amount);
    if (species === 'abyssal') add(`route_${route}_b${bandOf(id)}`, amount);
  },
  eatEnter(on: unknown, kind: string, prey: readonly string[], want: number): void {
    if (on !== eco) return;
    flushPending();
    if (seaKind.has(kind)) add(`want_${kind}`, want);
    for (const s of shadows) if (s.seaPredators || !seaKind.has(kind)) shadowEat(s, prey, want);
  },
  eatTake(on: unknown, kind: string, id: string, _p: number, take: number): void {
    if (on !== eco) return;
    if (seaKind.has(kind)) add(`eaten_${kind}`, take);
    if (isSea.has(id)) add(`pred_${seaKind.has(kind) ? kind : 'other'}_${id}`, take);
  },
};

/* ───────── 行 ───────── */
const hashState = (): string => {
  let h = 2166136261;
  for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
};
const sum = (v: number[]): number => v.reduce((t, x) => t + x, 0);
const patchesOf = (id: string): number[] => eco.species.find((sp) => sp.speciesId === id)!.patches;
const depOf = (id: string, patches: number[]): number => patches.filter((v) => isPatchDepleted(getSpeciesDefinition(id as never), v)).length;
const inBand = (b: number): string[] => SEA.filter((id) => bandOf(id) === b);
const bandBio = (b: number): number => sum(inBand(b).map((id) => sum(patchesOf(id))));
let prevBio: Record<number, number> = { 5: bandBio(5), 6: bandBio(6) };
let s0Max = 0;
const checkS0 = (): void => {
  if (st.ecosystem !== eco) throw new Error('state.ecosystem が差し替わった');
  for (const sp of eco.species) {
    const sh = shadows[0].patches.get(sp.speciesId)!;
    sp.patches.forEach((v, p) => {
      s0Max = Math.max(s0Max, Math.abs(v - sh[p]));
    });
  }
};

let wroteHeader = false;
const row = (): void => {
  flushPending();
  const ab = st.agents.filter((a) => a.species === 'abyssal');
  const g = (k: string): number => acc[k] ?? 0;
  const f = (v: number): string => (v === 0 ? '0' : v.toFixed(8));
  const cols: [string, string | number][] = [
    ['beat', st.tick],
    ['pop_abyssal', ab.length],
    ['pop_highlander', st.agents.filter((a) => a.species === 'highlander').length],
    ['sat_mean', ab.length ? (sum(ab.map((a) => a.satiety)) / ab.length).toFixed(3) : ''],
    ['state_hash', hashState()],
  ];
  const flowKeys = ['growth', 'recol', ...AGENTS.map((a) => `take_${a}`), ...PREDS.map((k) => `pred_${k}`)];
  for (const id of SEA) {
    cols.push([`bio_${id}`, f(sum(patchesOf(id)))], [`dep_${id}`, depOf(id, patchesOf(id))], [`npatch_${id}`, patchesOf(id).length]);
    for (const k of flowKeys) cols.push([`${k}_${id}`, f(g(`${k}_${id}`))]);
  }
  for (const b of BANDS) {
    const ids = inBand(b);
    const tot = (k: string): number => sum(ids.map((id) => g(`${k}_${id}`)));
    const bio = bandBio(b);
    cols.push(
      [`cap_b${b}`, sum(ids.map((id) => patchesOf(id).length * getSpeciesDefinition(id as never).carryingCapacity))],
      [`bio_b${b}`, f(bio)],
      [`dep_b${b}`, sum(ids.map((id) => depOf(id, patchesOf(id))))],
      [`npatch_b${b}`, sum(ids.map((id) => patchesOf(id).length))]
    );
    for (const k of flowKeys) cols.push([`${k}_b${b}`, f(tot(k))]);
    for (const r of ROUTES) cols.push([`route_${r}_b${b}`, f(g(`route_${r}_b${b}`))]);
    const out = sum(AGENTS.map((a) => tot(`take_${a}`))) + sum(PREDS.map((k) => tot(`pred_${k}`)));
    const residual = wroteHeader ? bio - prevBio[b] - (tot('growth') - out) : 0;
    cols.push([`residual_b${b}`, residual.toExponential(3)]);
    prevBio[b] = bio;
  }
  for (const k of KINDS) {
    const members = st.wild.roster.filter((w) => (w.apex ?? w.kind) === k);
    cols.push(
      [`roster_${k}`, members.length],
      [`out_${k}`, members.filter((w) => w.out).length],
      [`hunger_${k}`, members.length ? (sum(members.map((w) => w.hunger)) / members.length).toFixed(4) : ''],
      [`want_${k}`, f(g(`want_${k}`))],
      [`eaten_${k}`, f(g(`eaten_${k}`))]
    );
  }
  cols.push(['wild_births', st.wild.births], ['wild_deaths', st.wild.deaths], ['attr_mismatch', mismatch]);
  for (const s of shadows) {
    for (const b of BANDS) {
      cols.push(
        [`${s.name}_bio_b${b}`, f(sum(inBand(b).map((id) => sum(s.patches.get(id)!))))],
        [`${s.name}_dep_b${b}`, sum(inBand(b).map((id) => depOf(id, s.patches.get(id)!)))],
        [`${s.name}_cum_b${b}`, f(s.cum[b])]
      );
    }
  }
  cols.push(['s0_maxdiff', s0Max.toExponential(3)]);
  if (!wroteHeader) {
    writeFileSync(OUT, `${cols.map((c) => c[0]).join(',')}\n`);
    wroteHeader = true;
  }
  appendFileSync(OUT, `${cols.map((c) => c[1]).join(',')}\n`);
  acc = {};
  s0Max = 0;
};

acc = {};
checkS0();
row();
for (let b = 1; b <= BEATS; b++) {
  stepBeat(e);
  checkS0();
  if (b % EVERY === 0 || b === BEATS) row();
}
console.log(`状態のハッシュ ${hashState()}（拍 ${st.tick}）`);
