/**
 * 構造確認（測定のみ。src は書き換えない）：地理（models/Geography。2026-12-22 ユーザー指示）
 *
 *   G1. 帯域の升は classifyBiome の結果だけで書かれる（Geography の中で band[...] に書く所が1か所だけで、それが classifyBiome）
 *   G2. src の中に、y だけで帯域・領域を決める参照が残っていない（帯の境目の y の値との比較、帯域の y の範囲、引数1つの bandAt、
 *       y だけを渡す帯域の関数、data/biomes からの bandAt の読み込み）
 *   G3. 帯域を引く関数は Geography の bandAt / classifyBiome だけ（他のファイルに帯域を決める関数の定義がない）
 *   G4. 同じシードで同じ地図（地理を二度作る・世界の状態を二度作る）。別のシードでは違う地図。ティックを進めても地図が動かない
 *   G5. 川は源から海（または別の川・湖）へ、標高が必ず下って流れる。海に届く川がある
 *   G6. classifyBiome の例（海の深さ・海岸の近さ・川べりで帯域が変わる）
 *
 * 使い方: npx tsx scripts/emergence/geographyStructureCheck.ts
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
const join = (a: string, b: string): string => `${a}/${b}`;
import { GEO_COLS, classifyBiome, generateGeography, geographyFor, type Geography } from '../../src/models/Geography';
import { createInitialWorldState } from '../../src/models/WorldState';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { runBeats } from '../timescale/clock';

const out: string[] = [];
let ok = true;
const check = (name: string, pass: boolean, detail: string): void => {
  out.push(`${name} ${detail} ${pass ? '成立' : '不成立'}`);
  if (!pass) ok = false;
};

function files(dir: string): string[] {
  const r: string[] = [];
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) r.push(...files(p));
    else if (p.endsWith('.ts')) r.push(p);
  }
  return r;
}
const src = files('src').map((p) => ({ p, s: readFileSync(p, 'utf8') }));
const codeLines = (s: string): string[] => s.split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*\*)/.test(l));

// G1
const geo = readFileSync('src/models/Geography.ts', 'utf8');
// 2026-12-22：classifyBiome は帯域・要素・大きな地形をまとめて返す（k）。k がほかから書かれていないことも見る
const bandWrites = codeLines(geo).filter((l) => /\bband\[[^\]]+\]\s*=[^=]/.test(l));
const kWrites = codeLines(geo).filter((l) => /\bconst k = classifyBiome\(/.test(l));
check('G1.', bandWrites.length === 1 && /=\s*k\.band;/.test(bandWrites[0]) && kWrites.length === 1, `帯域の升に書く行=${bandWrites.length}（${bandWrites.map((l) => l.trim()).join(' / ')}）`);

// G2
const patterns: [string, RegExp][] = [
  ['帯の境目の y との比較', /(\.y|\bhomeY|\by)\s*[<>]=?\s*0?\.(14|28|5|50|68|84)\b(?!\d)/],
  ['帯の境目の y との比較（逆向き）', /\b0?\.(14|28|5|50|68|84)\s*[<>]=?\s*[\w.]*\.y\b/],
  ['帯域の y の範囲', /BAND_DEFINITIONS\[[^\]]+\]\.y\b/],
  ['引数1つの bandAt', /\bbandAt\(\s*[^,()]*(\([^()]*\))?[^,()]*\)/],
  ['data/biomes からの bandAt・bandWeights・bandCenterY', /import \{[^}]*\b(bandAt|bandWeights|bandCenterY)\b[^}]*\} from '[./]*data\/biomes'/],
  ['y だけを受ける帯域の関数', /function \w*[Bb]and\w*\(\s*y\s*:\s*number\s*\)/],
];
for (const [label, re] of patterns) {
  const hits: string[] = [];
  for (const { p, s } of src) {
    codeLines(s).forEach((l) => {
      if (re.test(l)) hits.push(`${p}: ${l.trim().slice(0, 120)}`);
    });
  }
  check('G2.', hits.length === 0, `${label}=${hits.length}件${hits.length ? `（${hits.join(' | ')}）` : ''}`);
}

// G3
const defs: string[] = [];
for (const { p, s } of src) {
  codeLines(s).forEach((l) => {
    if (/(export\s+)?(function|const)\s+(bandAt|bandOf|biomeAt|classifyBiome|bandOfLevel)\b/.test(l)) defs.push(`${p}: ${l.trim().slice(0, 90)}`);
  });
}
check('G3.', defs.every((d) => d.startsWith('src/models/Geography.ts')), `帯域を引く関数の定義=${defs.length}（${defs.join(' | ')}）`);

// G4
const hashGeo = (g: Geography): string => {
  let h = 2166136261;
  for (let i = 0; i < g.band.length; i++) {
    h = Math.imul(h ^ Math.round(g.elevation[i] * 1000), 16777619) >>> 0;
    h = Math.imul(h ^ g.band[i] ^ (g.river[i] << 4), 16777619) >>> 0;
  }
  return h.toString(16);
};
const hashNums = (v: readonly number[]): string => {
  let h = 2166136261;
  for (const x of v) h = Math.imul(h ^ Math.round(x * 1000), 16777619) >>> 0;
  return h.toString(16);
};
const a1 = hashGeo(generateGeography(1000));
const a2 = hashGeo(generateGeography(1000));
const b1 = hashGeo(generateGeography(1148));
const w1 = createInitialWorldState(1000);
const w2 = createInitialWorldState(1000);
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const before = hashGeo(geographyFor(1000));
const h0 = hashNums(engine.getState().space.terrain.height);
runBeats(engine, 200);
const after = hashGeo(geographyFor(1000));
const h1 = hashNums(engine.getState().space.terrain.height);
check('G4.', a1 === a2 && a1 !== b1 && hashNums(w1.space.terrain.height) === hashNums(w2.space.terrain.height) && before === after && h0 === h1,
  `同じシード ${a1}=${a2}、別のシード ${b1}、世界の地面の高さ二度=${hashNums(w1.space.terrain.height) === hashNums(w2.space.terrain.height)}、200 拍の前後で地図 ${before}→${after}・地面の高さ ${h0}→${h1}`);

// G5
const g = generateGeography(1000);
let downhill = true;
let ends = true;
let upSteps = 0;
let flatSteps = 0;
let maxUpM = 0;
for (const r of g.rivers) {
  const land = r.cells.filter((i) => g.river[i] === 1);
  for (let k = 1; k < land.length; k++)
    if (!(g.elevation[land[k]] < g.elevation[land[k - 1]])) {
      downhill = false;
      const d = g.elevation[land[k]] - g.elevation[land[k - 1]];
      if (d > 0) upSteps++;
      else flatSteps++;
      maxUpM = Math.max(maxUpM, d);
    }
  const last = r.cells[r.cells.length - 1];
  // 湖は川の続き（Geography の川べりの距離と同じ扱い。湖の升は river が 0 になる）
  if (!(g.sea[last] === 1 || g.river[last] === 1 || g.lakeDepth[last] > 0 || g.elevation[last] < 0)) ends = false;
}
check('G5.', downhill && ends && g.rivers.some((r) => r.toSea), `川 ${g.rivers.length} 本（海へ ${g.rivers.filter((r) => r.toSea).length}・合流 ${g.rivers.filter((r) => !r.toSea).length}）、陸の上で標高が必ず下る=${downhill}（上りの段 ${upSteps}・最大 ${maxUpM.toFixed(2)}m、同じ高さの段 ${flatSteps}）、終わりが海か川か湖=${ends}、源の列 ${g.rivers.map((r) => r.cells[0] % GEO_COLS).join(',')}`);

// G6
const ex: [string, number, boolean, number, number, number][] = [
  ['段0.10・陸・水から遠い', 0.1, false, 3000, 3000, 1],
  ['段0.10・川べり（渓谷）', 0.1, false, 3000, 20, 2],
  ['段0.40・陸・水から遠い', 0.4, false, 3000, 3000, 3],
  ['段0.40・海岸から150m', 0.4, false, 150, 3000, 4],
  ['段0.45・川べり（河口の汽水）', 0.45, false, 3000, 20, 4],
  ['段0.35・川べり（上流の平野）', 0.35, false, 3000, 20, 3],
  ['段0.75・海', 0.75, true, 0, 3000, 5],
  ['段0.90・海', 0.9, true, 0, 3000, 6],
];
const res = ex.map(([l, lv, sea, sd, rd, want]) => {
  // 帯域が読むのは段・海・水までの距離だけ（ほかの性質は、帯域に効かないふつうの陸の値）
  const got = classifyBiome({
    level: lv, elevationM: sea ? -10 : 50, sea, river: false, lakeDepthM: 0, seaDistM: sd, riverDistM: rd, swell: 0.5, calmAreaKm2: 0,
    slope: 0.1, bareRock: 0, alluvium: 0, handM: 20, wetness: 0, seaAround: 0, landUnit: 0,
  }).band;
  return { l, got, want, pass: got === want };
});
check('G6.', res.every((r) => r.pass), res.map((r) => `${r.l}→${r.got}`).join('、'));

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
