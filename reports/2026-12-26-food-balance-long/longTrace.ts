/**
 * 海の食料と海の民の長期の釣り合いを追う（測定のみ。状態を読むだけで、エンジンの乱数も状態も動かさない。相対 import だけ）。
 * foodTrace.ts（reports/2026-12-26-hunger-band5）と同じ stepBeat・生まれた/亡くなったの数え方・状態のハッシュを使う。
 * 使い方: npx tsx reports/2026-12-26-food-balance-long/longTrace.ts <シード> <拍数> <出力CSV>
 * CSV は拍0と250拍ごとに1行（拍数が250の倍数でなければ最後の拍にも1行）。1行ごとに追記するので、途中で止めても残る。出力CSVは開始時に上書きする。
 *
 * 列（「累計」は拍0から、「区間」は直前の行より後の拍。拍0の行の区間の列は 0）:
 *  beat                       拍（state.tick）
 *  pop_abyssal/highlander/human 人口
 *  sat_mean / sat_min / sat_lt30 / sat_lt15   海の民の食料値の平均・最小・30未満の人数・15未満の人数（海の民がいなければ平均・最小は空欄）
 *  bio_b5 / bio_b6            帯5・帯6の rawFood の種のバイオマスの合計
 *  share_b5 / share_b6        同じものの収容力（パッチ数×K の合計）に対する割合
 *  sea_food_ratio             seaFoodRatio(state)（帯5・6の rawFood のバイオマス／収容力）
 *  bio_<種> / depleted_<種>   帯5・6の rawFood の種ごとのバイオマスと枯渇パッチ数（isPatchDepleted）
 *  taken_b5_cum / taken_b6_cum   本人の手で採った量（harvest.stats.personalTaken）の累計
 *  taken_b5_int / taken_b6_int   同じものの区間の量
 *  regrow_resid_b5 / _b6      区間の（バイオマスの変化＋personalTaken）。純粋な再生量ではない：
 *                             personalTaken に入らない採取があればその分だけ小さく出る（再生−ほかの取り去り）
 *  death_*_cum                海の民の死の累計。deathInfoOf の区分：dakuri=濁り（沈殿）, ue=飢え, kizu=傷, jumyo=寿命, tairyoku=体力, kirika=霧化, other=その他。
 *                             foodTrace と同じく「拍の前にいた海の民が、拍の後に state.agents にいない」で数える
 *  new_abyssal_cum            foodTrace の「増えた海の民」と同じ（拍の後の海の民のうち、拍の前の海の民にいなかった個体）
 *  new_spawn_cum / new_reappear_cum   湧き・再出現の累計。recordOrigin が書く測定の数え
 *                             state.familyMeter.counts の「元の記録:現れた（件）:湧き:abyssal」「…:再出現:abyssal」を読んで分ける（創世は含まない）
 *  new_rediff_cum             人間からの再分化（拍の前に人間などとして同じ個体がいた）の累計
 *  gate_closed_beats_int      区間で seaFoodRatio < 0.55 だった拍の数
 *  sched_beats_int            区間で湧きの予定の式が1体以上になった拍の数（門が閉じていた拍も含む）
 *  sched_closed_int / sched_open_int   区間の予定の湧きの体数（門が閉じていた拍／開いていた拍）
 *  sched_open_cum             開いていた拍の予定の体数の累計。new_spawn_cum と一致すれば式の再現が合っている
 *  noise_mean / noise_median / noise_p90 / noise_max / noise_ge80   海の民の濁り（median・p90 は昇順の線形補間）
 *  crystal_deposits / crystal_receipts   大結晶の預け・受け取りの累計
 *  state_hash                 foodTrace と同じ状態のハッシュ
 *
 * 湧きの門の数え方：このプローブは processPlaceGeneration の呼び出しの時点を直接は見られず、拍の前後の状態から式を再計算する。
 *  - tick：呼び出し前に state.tick++ 済みなので、拍の後の state.tick が呼び出し時の値。
 *  - 人数：呼び出しより前に海の民を増減させる処理はない（死・再出現・再分化は後の processLifeCycleAndFates）ので、拍の前の海の民の数。
 *  - 海の比：呼び出し後にパッチのバイオマスを変える処理はない（成長・採取は前）ので、拍の後の seaFoodRatio。
 *  - 0.55（ABYSSAL_GENESIS_SEA）と 0.75（SEA_REFERENCE）は export されていないので、ここに写している（src を変えたら合わせる）。
 *  - 門が閉じた拍の予定の体数は「門がなかったら」の仮の値で、foodScale はその拍の海の比から同じ式で出す。
 * 湧いてその拍のうちに亡くなった個体は、new_spawn_cum には入るが new_abyssal_cum と death_*_cum には入らない。
 */
// @ts-ignore このリポジトリには @types/node がないので、型なしで読む
import { appendFileSync, writeFileSync } from 'node:fs';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { getSpeciesDefinition, isPatchDepleted } from '../../src/models/EcosystemGrid';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { seaFoodRatio } from '../../src/engine/WorldLifecycleProcesses';
import { stepBeat } from '../../scripts/timescale/clock';

declare const process: { argv: string[]; exit(code: number): never };
const seed = Number(process.argv[2] ?? 1598);
const BEATS = Number(process.argv[3] ?? 6500);
const OUT = process.argv[4];
if (!OUT) {
  console.log('使い方: npx tsx longTrace.ts <シード> <拍数> <出力CSV>');
  process.exit(1);
}
const EVERY = 250;
const GATE = 0.55;
const SEA_REF = 0.75;
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const st = e.getState();

const foodSpecies = st.ecosystem.species.filter((sp) => {
  const d = getSpeciesDefinition(sp.speciesId);
  return d.product === 'rawFood' && (d.band === 5 || d.band === 6);
});
const ofBand = (band: number) => foodSpecies.filter((sp) => getSpeciesDefinition(sp.speciesId).band === band);
const sum = (v: number[]): number => v.reduce((t, x) => t + x, 0);
const biomass = (band: number): number => sum(ofBand(band).map((sp) => sum(sp.patches)));
const capacity = (band: number): number => sum(ofBand(band).map((sp) => sp.patches.length * getSpeciesDefinition(sp.speciesId).carryingCapacity));
const taken = (band: number): number => sum(ofBand(band).map((sp) => st.harvest.stats.personalTaken[sp.speciesId] ?? 0));
const appeared = (path: string): number => st.familyMeter.counts[`元の記録:現れた（件）:${path}:abyssal`] ?? 0;

const hashState = (): string => {
  let h = 2166136261;
  for (const a of st.agents) for (const ch of `${a.id}|${a.species}|${a.x}|${a.y}|${a.satiety}|${a.energy}|${a.noise}|${a.wealth}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  for (const sp of st.ecosystem.species) for (const ch of sp.patches.join()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0).toString(16);
};

const CAUSES: [string, string][] = [['dakuri', '濁り'], ['ue', '飢え'], ['kizu', '傷'], ['jumyo', '寿命'], ['tairyoku', '体力'], ['kirika', '霧化'], ['other', 'その他']];
const deaths: Record<string, number> = {};
let births = 0;
let rediff = 0;
let schedOpenCum = 0;
const gate = { closedBeats: 0, schedBeats: 0, schedClosed: 0, schedOpen: 0 };
const prev = { bio5: biomass(5), bio6: biomass(6), taken5: taken(5), taken6: taken(6) };

const quantile = (sorted: number[], q: number): number => {
  const i = (sorted.length - 1) * q;
  const lo = Math.floor(i);
  return sorted[lo] + (sorted[Math.ceil(i)] - sorted[lo]) * (i - lo);
};

let wroteHeader = false;
const row = (b: number): void => {
  const ab = st.agents.filter((a) => a.species === 'abyssal');
  const n = ab.length;
  const sat = ab.map((a) => a.satiety);
  const noise = ab.map((a) => a.noise).sort((x, y) => x - y);
  const f = (v: number): string => v.toFixed(3);
  const now = { bio5: biomass(5), bio6: biomass(6), taken5: taken(5), taken6: taken(6) };
  const int5 = now.taken5 - prev.taken5;
  const int6 = now.taken6 - prev.taken6;
  const cols: [string, string | number][] = [
    ['beat', st.tick],
    ['pop_abyssal', n],
    ['pop_highlander', st.agents.filter((a) => a.species === 'highlander').length],
    ['pop_human', st.agents.filter((a) => a.species === 'human').length],
    ['sat_mean', n ? f(sum(sat) / n) : ''],
    ['sat_min', n ? f(Math.min(...sat)) : ''],
    ['sat_lt30', sat.filter((v) => v < 30).length],
    ['sat_lt15', sat.filter((v) => v < 15).length],
    ['bio_b5', f(now.bio5)],
    ['bio_b6', f(now.bio6)],
    ['share_b5', (now.bio5 / capacity(5)).toFixed(4)],
    ['share_b6', (now.bio6 / capacity(6)).toFixed(4)],
    ['sea_food_ratio', seaFoodRatio(st).toFixed(4)],
    ...foodSpecies.flatMap((sp): [string, string | number][] => {
      const d = getSpeciesDefinition(sp.speciesId);
      return [
        [`bio_${sp.speciesId}`, f(sum(sp.patches))],
        [`depleted_${sp.speciesId}`, sp.patches.filter((v) => isPatchDepleted(d, v)).length],
      ];
    }),
    ['taken_b5_cum', f(now.taken5)],
    ['taken_b6_cum', f(now.taken6)],
    ['taken_b5_int', f(int5)],
    ['taken_b6_int', f(int6)],
    ['regrow_resid_b5', f(now.bio5 - prev.bio5 + int5)],
    ['regrow_resid_b6', f(now.bio6 - prev.bio6 + int6)],
    ...CAUSES.map(([key]): [string, number] => [`death_${key}_cum`, deaths[key] ?? 0]),
    ['new_abyssal_cum', births],
    ['new_spawn_cum', appeared('湧き')],
    ['new_reappear_cum', appeared('再出現')],
    ['new_rediff_cum', rediff],
    ['gate_closed_beats_int', gate.closedBeats],
    ['sched_beats_int', gate.schedBeats],
    ['sched_closed_int', gate.schedClosed],
    ['sched_open_int', gate.schedOpen],
    ['sched_open_cum', schedOpenCum],
    ['noise_mean', n ? f(sum(noise) / n) : ''],
    ['noise_median', n ? f(quantile(noise, 0.5)) : ''],
    ['noise_p90', n ? f(quantile(noise, 0.9)) : ''],
    ['noise_max', n ? f(noise[n - 1]) : ''],
    ['noise_ge80', noise.filter((v) => v >= 80).length],
    ['crystal_deposits', st.speciesTraits.crystalDeposits],
    ['crystal_receipts', st.speciesTraits.crystalReceipts],
    ['state_hash', hashState()],
  ];
  if (!wroteHeader) {
    writeFileSync(OUT, `${cols.map((c) => c[0]).join(',')}\n`);
    wroteHeader = true;
  }
  appendFileSync(OUT, `${cols.map((c) => c[1]).join(',')}\n`);
  Object.assign(prev, now);
  gate.closedBeats = gate.schedBeats = gate.schedClosed = gate.schedOpen = 0;
};

row(0);
for (let b = 1; b <= BEATS; b++) {
  const before = st.agents.filter((a) => a.species === 'abyssal');
  const beforeAll = new Set(st.agents);
  stepBeat(e);
  const now = new Set(st.agents);
  const old = new Set(before);
  for (const a of st.agents) if (a.species === 'abyssal' && !old.has(a)) {
    births++;
    if (beforeAll.has(a)) rediff++;
  }
  for (const a of before) if (!now.has(a)) {
    const c = deathInfoOf(st, a).cause;
    const key = CAUSES.find(([, head]) => c.startsWith(head))?.[0] ?? 'other';
    deaths[key] = (deaths[key] ?? 0) + 1;
  }
  // 湧きの予定の式（processPlaceGeneration と同じ入力。上の説明）
  const sea = seaFoodRatio(st);
  const closed = sea < GATE;
  const scale = st.scale.populationFactor;
  const pop = before.length / (scale * Math.min(1.2, sea / SEA_REF));
  const interval = pop < 16 ? 25 : pop < 24 ? 50 : pop < 32 ? 110 : 320;
  const spawns =
    scale === 1
      ? st.tick % interval === 0
        ? 1
        : 0
      : Math.floor(((st.tick + 1) * scale) / interval) - Math.floor((st.tick * scale) / interval);
  if (closed) {
    gate.closedBeats++;
    gate.schedClosed += spawns;
  } else {
    gate.schedOpen += spawns;
    schedOpenCum += spawns;
  }
  if (spawns >= 1) gate.schedBeats++;
  if (b % EVERY === 0 || b === BEATS) row(b);
}
console.log(`状態のハッシュ ${hashState()}（拍 ${st.tick}）`);
