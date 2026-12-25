/**
 * 構造確認（測定のみ。src は書き換えない）：大結晶を最も深い場所に置き、空間の場を偏らせる（2026-12-22 ユーザー判断）
 *
 *   C1. 大結晶の置き場は始まりの土地（故郷。北西の角 geo.homeland から1単位四方）の中で標高が最小の升（シード 1000・1148・1296。2026-12-24 ユーザー判断）。
 *       故郷の範囲の升を地形の標高から数え直す（src の locateDeepest は使わない）。最小の升が複数ある時は、最小より高い升から最も遠い升（直線距離で数え直す）
 *   C2. 世界の状態の大結晶（state.greatCrystal）の位置が、地形の最も深い点と一致する
 *   C3. 大結晶の場・置き場を読む所は、地形（Geography）・大結晶の型・粗い層の場（CoarseField）・潮珀の偏り（AmberRise）・潮珀の浮かぶ所（FateAndMortalityProcessor）だけ。
 *       人物の判断の側のファイルは大結晶の場・置き場を読まない（場経由だけ）。state.greatCrystal の x・y を読む所がない
 *       （2026-12-26 判断で、海の民の大結晶との同期に限り「人物の判断の側は読まない」を改めた。海の民は場所を生まれつき知り（本能）、
 *        大結晶の型の crystalPlace を通して場所を使う。x・y を直接読む所は今もない。例外の広がりは C9 で見る）
 *   C4. 同じシードで同じ置き場・同じ大結晶の効き・同じ場（2つのエンジンを同じシードで 100 ティック進めて霧・流れが一致）。別のシードでは違う
 *   C5. 大結晶の効きは大結晶の升で 1、他の升はそれより小さい（届く範囲は流体の値から決まる）
 *   C6. 潮珀の浮かぶ x の、以前（0.15 + 0.7·u）からのずれ
 *   C7. 潮珀の届く範囲が専用の値から引かれ、流体の定数を参照していない：AmberRise.ts の import は地形だけ。
 *       流体の値（SPACE_MEDIA）を書き換えて場を作り直すと、霧・流れの効きは変わり、潮珀の効き・浮かぶ x は変わらない
 *   C8. 同じシードで同じ潮珀の浮かび方（2つのエンジンを同じシードで 300 ティック進めて結節が一致）
 *   C9. 海の民の同期の例外が外へ広がっていない：大結晶の場所 crystalPlace を使う src のファイルは GreatCrystalTypes・GreatCrystal・BandStages だけ、
 *       そばにいるかの atGreatCrystal は GreatCrystal・BandStages だけ
 *
 * 使い方: npx tsx scripts/emergence/crystalStructureCheck.ts
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, generateGeography, useGeography, homelandAtLevel } from '../../src/models/Geography';
import { createInitialWorldState } from '../../src/models/WorldState';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { crystalFieldFor } from '../../src/engine/space/CoarseField';
import { AMBER_CRYSTAL_REACH, AMBER_RISE_MID_LEVEL, AMBER_RISE_X, amberCrystalPullAt, amberRiseX } from '../../src/engine/space/AmberRise';
import { SPACE_MEDIA } from '../../src/data/spaceMedia';
import { COARSE_CELLS, COARSE_COLS } from '../../src/models/SpaceTypes';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';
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
    const p = `${dir}/${f}`;
    if (statSync(p).isDirectory()) r.push(...files(p));
    else if (p.endsWith('.ts')) r.push(p);
  }
  return r;
}
const hashArr = (a: ArrayLike<number>): string => {
  let h = 2166136261;
  for (let i = 0; i < a.length; i++) {
    const v = Math.round(a[i] * 1e9);
    h = Math.imul(h ^ (v & 0xffff), 16777619);
    h = Math.imul(h ^ (v >>> 16), 16777619);
  }
  return (h >>> 0).toString(16);
};

// C1
for (const seed of [1000, 1148, 1296]) {
  const g = generateGeography(seed);
  const c = g.crystal;
  // 故郷の範囲：升の中心が [x, x+1) × [y, y+1) に入る升（models/Geography の homeland・inHomeland の定義）
  const h = g.homeland;
  const inHome = (i: number): boolean => {
    const x = ((i % GEO_COLS) + 0.5) / GEO_PER_X;
    const y = (Math.floor(i / GEO_COLS) + 0.5) / GEO_PER_Y;
    return x >= h.x && x < h.x + 1 && y >= h.y && y < h.y + 1;
  };
  let min = Infinity;
  let cellsHome = 0;
  let worldMin = Infinity;
  for (let i = 0; i < g.elevation.length; i++) {
    if (g.elevation[i] < worldMin) worldMin = g.elevation[i];
    if (!inHome(i)) continue;
    cellsHome++;
    if (g.elevation[i] < min) min = g.elevation[i];
  }
  const tied: number[] = [];
  for (let i = 0; i < g.elevation.length; i++) if (inHome(i) && g.elevation[i] === min) tied.push(i);
  check(
    `C1. シード${seed}`,
    cellsHome === GEO_PER_X * GEO_PER_Y && inHome(c.cell) && g.elevation[c.cell] === min && c.elevationM === min && c.tiedCells === tied.length && tied.length === 1,
    `置き場 (x ${c.x.toFixed(4)}, y ${c.y.toFixed(4)}) 升 ${c.cell}（列 ${c.cell % GEO_COLS}・行 ${Math.floor(c.cell / GEO_COLS)}／${GEO_COLS}×${GEO_ROWS}）、故郷 (x ${h.x}, y ${h.y}) の ${cellsHome} 升の中か=${inHome(c.cell)}、標高 ${g.elevation[c.cell]} m＝故郷の最小 ${min} m（世界全体の最小 ${worldMin} m）、故郷の最小の升 ${tied.length}`
  );
}

// C2
for (const seed of [1000, 1148]) {
  const st = createInitialWorldState(seed);
  const g = generateGeography(seed);
  check(`C2. シード${seed}`, st.greatCrystal.x === g.crystal.x && st.greatCrystal.y === g.crystal.y, `state.greatCrystal (${st.greatCrystal.x.toFixed(4)}, ${st.greatCrystal.y.toFixed(4)})・地形の最も深い点 (${g.crystal.x.toFixed(4)}, ${g.crystal.y.toFixed(4)})`);
}

// C3
const ALLOWED = new Set(['src/models/Geography.ts', 'src/models/GreatCrystalTypes.ts', 'src/engine/space/CoarseField.ts', 'src/engine/space/AmberRise.ts', 'src/engine/FateAndMortalityProcessor.ts']);
// 地理の大結晶（g.crystal・activeGeography().crystal）と、大結晶の場の関数。物の種類の created.crystal などは数えない
const SYM = /\b(crystalFieldFor|crystalPullAt|amberRiseX|amberCrystalPullAt|AMBER_CRYSTAL_REACH|AmberRise|deepestPoint|locateDeepest|CrystalField|DeepestPoint)\b|(\bg|\bgeo|Geography\(\w*\))\.crystal\b/;
const hits: string[] = [];
const posReads: string[] = [];
for (const f of files('src')) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, n) => {
    const t = l.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (SYM.test(l)) hits.push(`${f}:${n + 1}`);
    if (/greatCrystal\.(x|y)\b|crystal\.(x|y)\b/.test(l) && !ALLOWED.has(f)) posReads.push(`${f}:${n + 1}`);
  });
}
const outside = hits.filter((h) => !ALLOWED.has(h.split(':')[0]));
const filesHit = [...new Set(hits.map((h) => h.split(':')[0]))];
check('C3. 大結晶の場・置き場を読む所', outside.length === 0, `${hits.length} 行・ファイル ${filesHit.join('・')}（許した5ファイルの外 ${outside.length}${outside.length ? '：' + outside.join(', ') : ''}）`);
check('C3. state.greatCrystal の x・y を許した外で読む所', posReads.length === 0, `${posReads.length} 件${posReads.length ? '：' + posReads.join(', ') : ''}`);

// C9
for (const [name, users] of [
  ['crystalPlace', ['src/engine/GreatCrystal.ts', 'src/models/BandStages.ts', 'src/models/GreatCrystalTypes.ts']],
  ['atGreatCrystal', ['src/engine/GreatCrystal.ts', 'src/models/BandStages.ts']],
] as [string, string[]][]) {
  const re = new RegExp(`\\b${name}\\b`);
  const found = files('src')
    .filter((f) => re.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')))
    .sort();
  check(`C9. ${name} を使う src のファイル`, found.join() === [...users].sort().join(), found.join('・'));
}

// C4
{
  const a = generateGeography(1000).crystal;
  const b = generateGeography(1000).crystal;
  const other = generateGeography(1148).crystal;
  useGeography(1000);
  const k1 = hashArr(crystalFieldFor(1000).pull);
  useGeography(1148);
  const k2 = hashArr(crystalFieldFor(1148).pull);
  useGeography(1000);
  const k3 = hashArr(crystalFieldFor(1000).pull);
  setMeterCompare(true);
  setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
  const run = (seed: number): string => {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
    runBeats(e, 100);
    const f = e.getState().space.field;
    return `${hashArr(f.mist)}/${hashArr(f.windX)}/${hashArr(f.windY)}`;
  };
  const r1 = run(1000);
  const r2 = run(1000);
  const r3 = run(1148);
  check('C4. 同じシード', a.cell === b.cell && k1 === k3 && r1 === r2, `置き場 ${a.cell}=${b.cell}、効き ${k1}=${k3}、100 ティック後の霧/流れ ${r1}=${r2}`);
  check('C4. 別のシード', other.cell !== a.cell && k1 !== k2 && r1 !== r3, `置き場 ${other.cell}、効き ${k2}、場 ${r3}`);
}

// C5
{
  useGeography(1000);
  const f = crystalFieldFor(1000);
  let maxOther = 0;
  let n01 = 0;
  let n001 = 0;
  for (let i = 0; i < COARSE_CELLS; i++) {
    if (i === f.cell) continue;
    maxOther = Math.max(maxOther, f.pull[i]);
    if (f.pull[i] >= 0.1) n01++;
    if (f.pull[i] >= 0.01) n001++;
  }
  const c = f.cell % COARSE_COLS;
  const r = Math.floor(f.cell / COARSE_COLS);
  check('C5. シード1000', f.pull[f.cell] === 1 && maxOther < 1, `大結晶の粗い升（列 ${c}・行 ${r}）=1、他の升の最大 ${maxOther.toFixed(4)}、効き≥0.1 の升 ${n01}、≥0.01 の升 ${n001}、収まるまで ${f.iterations} 回`);
}

// C6
{
  useGeography(1000);
  let maxDev = 0;
  for (let k = 0; k <= 1000; k++) {
    const u = k / 1000;
    maxDev = Math.max(maxDev, Math.abs(amberRiseX(1000, u, homelandAtLevel) - (0.15 + 0.7 * u)));
  }
  out.push(`C6. シード1000 の潮珀の浮かぶ x の以前からのずれ（u を 0.001 刻み）最大 ${maxDev.toFixed(5)}（x の単位。世界の幅 6,100 m で ${(maxDev * 6100).toFixed(1)} m）`);
}

// C7（流体の値はこのプロセスのメモリ上だけで書き換える。書き換えの後に実走しないよう、C8 は先に済ませる）
{
  const run = (seed: number): { n: number; h: string } => {
    const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
    runBeats(e, 300);
    const ns = e.getState().shiohakuNodes;
    return { n: ns.filter((n) => n.origin === 'crystal').length, h: hashArr(ns.flatMap((n) => [n.x, n.y, n.value])) };
  };
  const a = run(1000);
  const b = run(1000);
  const c = run(1148);
  check('C8. 同じシード', a.h === b.h && a.n > 0 && a.h !== c.h, `300 ティック後の結節の位置・値 ${a.h}=${b.h}（うち深海結晶から ${a.n}）、別のシード ${c.h}`);

  const src = readFileSync('src/engine/space/AmberRise.ts', 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const imports = [...code.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  const fluid = /SPACE_MEDIA|spaceMedia|CoarseField|crystalFieldFor|mixing|mistRate/.test(code);
  check('C7. AmberRise.ts の参照', !fluid && imports.length === 1 && imports[0] === '../../models/Geography', `import は ${imports.join('・')} だけ、流体の名の参照 ${fluid ? 'あり' : 'なし'}`);

  const us = Array.from({ length: 101 }, (_, k) => k / 100);
  const snap = (seed: number): { fluid: string; amber: string } => {
    useGeography(seed);
    return { fluid: hashArr(crystalFieldFor(seed).pull), amber: hashArr([...us.map((u) => amberRiseX(seed, u, homelandAtLevel)), ...us.map((u) => amberCrystalPullAt(seed, u, 0.75))]) };
  };
  const before = snap(1000);
  const keep = [1, 2, 3, 4, 5, 6].map((k) => ({ ...SPACE_MEDIA[k as 1] }));
  for (const k of [1, 2, 3, 4, 5, 6] as const) Object.assign(SPACE_MEDIA[k], { mixing: 0.2, mistRate: 0.01 });
  snap(1148); // シードごとの覚えを捨てさせる
  const after = snap(1000);
  for (const k of [1, 2, 3, 4, 5, 6] as const) Object.assign(SPACE_MEDIA[k], keep[k - 1]);
  check('C7. 流体の値を書き換えた時', before.fluid !== after.fluid && before.amber === after.amber, `霧・流れの効き ${before.fluid}→${after.fluid}（変わる）、潮珀の効きと浮かぶ x ${before.amber}→${after.amber}（変わらない）`);

  useGeography(1000);
  const g = generateGeography(1000).crystal;
  const pulls: number[] = [];
  for (let j = 0; j < 192; j++) {
    const x = AMBER_RISE_X[0] + ((AMBER_RISE_X[1] - AMBER_RISE_X[0]) * (j + 0.5)) / 192;
    const p = homelandAtLevel(x, AMBER_RISE_MID_LEVEL);
    pulls.push(amberCrystalPullAt(1000, p.x, p.y));
  }
  check('C7. 潮珀の効き', amberCrystalPullAt(1000, g.x, g.y) === 1 && Math.abs(amberCrystalPullAt(1000, g.x, g.y - AMBER_CRYSTAL_REACH) - Math.exp(-1)) < 1e-9, `届く範囲 ${AMBER_CRYSTAL_REACH}（${(AMBER_CRYSTAL_REACH * 6100).toFixed(0)} m）、大結晶の所で 1、浮かぶ段の中ほどで ${Math.min(...pulls).toFixed(4)}〜${Math.max(...pulls).toFixed(4)}`);
}

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
