/**
 * 短い走行で CSV を書き出し、世界の状態の指紋を残す（測定のみ）。変更の前後の版の両方で同じ物を動かす。
 * 使い方: npx tsx reports/2026-12-28-csv-band-food/csvRun.ts <シード> <拍数> <出力の頭>
 * <頭>.csv … exportToCsvString の出力 ／ <頭>.hash … 100拍ごとの状態全体の SHA-256
 * 帯の残量の列があれば、毎拍、shareTrace.ts と同じ定義（bio_b ÷ cap_b）でパッチから数え直して突き合わせる
 */
// @ts-ignore このリポジトリには @types/node がないので、型なしで読む
import { writeFileSync } from 'node:fs';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { CSV_HEADERS, SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { ECO_SPECIES } from '../../src/data/ecologyAndIndustries';
import { stepBeat } from '../../scripts/timescale/clock';
// @ts-ignore 型のない mjs
import { stateHash } from '../../scripts/parallel/stateHash.mjs';

declare const process: { argv: string[] };
const [seed, beats, out] = [Number(process.argv[2]), Number(process.argv[3]), process.argv[4]];
const hist = new SimulationHistoryRepository();
const e = new SimulationEngine(new WorldConfigRepository(), hist, seed);
const direct = new Map<number, number[]>();
const hashes: string[] = [];
const note = (): void => {
  const st = e.getState();
  direct.set(
    st.tick,
    [1, 2, 3, 4, 5, 6].map((b) => {
      const food = ECO_SPECIES.filter((d) => d.product === 'rawFood' && d.band === b);
      const rows = food.map((d) => st.ecosystem.species.find((s) => s.speciesId === d.id)!.patches);
      const bio = rows.flat().reduce((t, v) => t + v, 0);
      return (bio / food.reduce((t, d, i) => t + rows[i].length * d.carryingCapacity, 0)) * 100;
    })
  );
  if (st.tick % 100 === 0) hashes.push(`${st.tick} ${stateHash(st)}`);
};
note();
for (let i = 0; i < beats; i++) {
  stepBeat(e);
  note();
}
const csv = hist.exportToCsvString();
writeFileSync(`${out}.csv`, csv);
writeFileSync(`${out}.hash`, `${hashes.join('\n')}\n`);
const at = CSV_HEADERS.indexOf('Band1_Food_Pct');
if (at >= 0) {
  let worst = 0;
  let n = 0;
  for (const line of csv.split('\n').slice(1)) {
    const cells = line.split(',').slice(-6).map(Number);
    const want = direct.get(Number(line.split(',')[1]))!;
    cells.forEach((v, i) => {
      worst = Math.max(worst, Math.abs(v - want[i]));
      n++;
    });
  }
  console.log(`直接計算との差の最大 ${worst.toFixed(6)}（${n} 個の値。丸めは小数2桁）`);
}
console.log(`シード${seed} 拍${e.getState().tick} 列${CSV_HEADERS.length} 最後の指紋 ${hashes[hashes.length - 1]}`);
