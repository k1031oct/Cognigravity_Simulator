/**
 * 構造確認（測定のみ。src は書き換えない）：大結晶を最も深い場所に置き、空間の場を偏らせる（2026-12-22 ユーザー判断）
 *
 *   C1. 大結晶の置き場は地図の標高の最小の升（シード 1000・1148・1296）。最小の升が複数ある時は、最小より高い升から最も遠い升
 *   C2. 世界の状態の大結晶（state.greatCrystal）の位置が、地形の最も深い点と一致する
 *   C3. 大結晶の場・置き場を読む所は、地形（Geography）・大結晶の型・粗い層の場（CoarseField）・潮珀の浮かぶ所（FateAndMortalityProcessor）だけ。
 *       人物の判断の側のファイルは大結晶の場・置き場を読まない（場経由だけ）。state.greatCrystal の x・y を読む所がない
 *   C4. 同じシードで同じ置き場・同じ大結晶の効き・同じ場（2つのエンジンを同じシードで 100 ティック進めて霧・流れが一致）。別のシードでは違う
 *   C5. 大結晶の効きは大結晶の升で 1、他の升はそれより小さい（届く範囲は流体の値から決まる）
 *   C6. 潮珀の浮かぶ x の、以前（0.15 + 0.7·u）からのずれ
 *
 * 使い方: npx tsx scripts/emergence/crystalStructureCheck.ts
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
import { GEO_COLS, GEO_ROWS, generateGeography, useGeography, yAtLevel } from '../../src/models/Geography';
import { createInitialWorldState } from '../../src/models/WorldState';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { amberRiseX, crystalFieldFor } from '../../src/engine/space/CoarseField';
import { COARSE_CELLS, COARSE_COLS } from '../../src/models/SpaceTypes';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { setMeterCompare } from '../../src/engine/MeterScope';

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
  let min = Infinity;
  for (let i = 0; i < g.elevation.length; i++) if (g.elevation[i] < min) min = g.elevation[i];
  const c = g.crystal;
  check(
    `C1. シード${seed}`,
    g.elevation[c.cell] === min && c.elevationM === min,
    `置き場 (x ${c.x.toFixed(4)}, y ${c.y.toFixed(4)}) 升 ${c.cell}（列 ${c.cell % GEO_COLS}・行 ${Math.floor(c.cell / GEO_COLS)}／${GEO_COLS}×${GEO_ROWS}）、標高 ${g.elevation[c.cell]} m＝地図の最小 ${min} m、最小の升 ${c.tiedCells}、最小より高い升まで ${c.shallowerDistM.toFixed(0)} m`
  );
}

// C2
for (const seed of [1000, 1148]) {
  const st = createInitialWorldState(seed);
  const g = generateGeography(seed);
  check(`C2. シード${seed}`, st.greatCrystal.x === g.crystal.x && st.greatCrystal.y === g.crystal.y, `state.greatCrystal (${st.greatCrystal.x.toFixed(4)}, ${st.greatCrystal.y.toFixed(4)})・地形の最も深い点 (${g.crystal.x.toFixed(4)}, ${g.crystal.y.toFixed(4)})`);
}

// C3
const ALLOWED = new Set(['src/models/Geography.ts', 'src/models/GreatCrystalTypes.ts', 'src/engine/space/CoarseField.ts', 'src/engine/FateAndMortalityProcessor.ts']);
// 地理の大結晶（g.crystal・activeGeography().crystal）と、大結晶の場の関数。物の種類の created.crystal などは数えない
const SYM = /\b(crystalFieldFor|crystalPullAt|amberRiseX|deepestPoint|locateDeepest|CrystalField|DeepestPoint)\b|(\bg|\bgeo|Geography\(\w*\))\.crystal\b/;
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
check('C3. 大結晶の場・置き場を読む所', outside.length === 0, `${hits.length} 行・ファイル ${filesHit.join('・')}（許した4ファイルの外 ${outside.length}${outside.length ? '：' + outside.join(', ') : ''}）`);
check('C3. state.greatCrystal の x・y を許した外で読む所', posReads.length === 0, `${posReads.length} 件${posReads.length ? '：' + posReads.join(', ') : ''}`);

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
    for (let t = 0; t < 100; t++) e.step();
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
    maxDev = Math.max(maxDev, Math.abs(amberRiseX(1000, u, yAtLevel) - (0.15 + 0.7 * u)));
  }
  out.push(`C6. シード1000 の潮珀の浮かぶ x の以前からのずれ（u を 0.001 刻み）最大 ${maxDev.toExponential(3)}（x の単位。世界の幅 6,100 m で ${(maxDev * 6100).toExponential(3)} m）`);
}

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
