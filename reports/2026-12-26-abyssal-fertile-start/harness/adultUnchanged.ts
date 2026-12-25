/**
 * 成人の線に依る振る舞いが動いていないことを確かめる。3種族×2性×500体の maxAge の 0・8・20・60・80・100% の前後±2拍で、
 * isAdultAge・isRationPriority・ageWorkCapacity・tooYoungToWork を変更前の式の写しと比べ（不一致は0のはず）、
 * isFertile の不一致を種族ごとに数える（海の民の [8%,20%) で 偽→真 だけのはず）。src の利用箇所も並べる
 * 使い方: npx tsx adultUnchanged.ts
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WorldAgent } from '../../../src/models/WorldAgent';
import { createInitialWorldState } from '../../../src/models/WorldState';
import { WORLD_SCALE } from '../../../src/data/worldScale';
import { SeededRandom } from '../../../src/utils/prng';

declare const process: { exitCode?: number };

// ── 変更前の式の写し ──
const oldAdult = (r: number): boolean => r >= 0.2;
const oldWork = (r: number): number => {
  if (r < 0.08) return 0;
  if (r < 0.2) return 0.3 + 0.7 * ((r - 0.08) / 0.12);
  if (r < 0.7) return 1;
  return Math.max(0.4, 1 - 0.6 * ((r - 0.7) / 0.3));
};
const oldFertile = (r: number, sex: string): boolean => r >= 0.2 && r < (sex === 'female' ? 0.6 : 0.8);

const state = createInitialWorldState(1000, WORLD_SCALE);
const rng = new SeededRandom(5);
const mismatch = { isAdultAge: 0, isRationPriority: 0, ageWorkCapacity: 0, tooYoungToWork: 0 };
let bad = 0;
let id = 1;
for (const species of ['highlander', 'human', 'abyssal'] as const) {
  const fertile = { total: 0, falseToTrue: 0, trueToFalse: 0, outside: 0 };
  let checks = 0;
  for (const sex of ['female', 'male'] as const) {
    for (let i = 0; i < 500; i++) {
      const a = new WorldAgent(id++, species, 0.5, 0.45, state, rng);
      a.sex = sex;
      for (const ratio of [0, 0.08, 0.2, 0.6, 0.8, 1]) {
        for (let d = -2; d <= 2; d++) {
          a.age = Math.round(ratio * a.maxAge) + d;
          const r = a.age / Math.max(1, a.maxAge);
          checks++;
          if (a.isAdultAge !== oldAdult(r)) mismatch.isAdultAge++;
          if (a.isRationPriority !== (sex === 'female' || !oldAdult(r))) mismatch.isRationPriority++;
          if (a.ageWorkCapacity !== oldWork(r)) mismatch.ageWorkCapacity++;
          for (const independent of [true, false]) {
            a.independent = independent;
            if (a.tooYoungToWork !== (!independent && oldWork(r) <= 0)) mismatch.tooYoungToWork++;
          }
          const now = a.isFertile;
          if (now !== oldFertile(r, sex)) {
            fertile.total++;
            if (now) fertile.falseToTrue++;
            else fertile.trueToFalse++;
            if (!(species === 'abyssal' && r >= 0.08 && r < 0.2 && now)) fertile.outside++;
          }
        }
      }
    }
  }
  bad += fertile.outside;
  console.log(`${species}：確認した年齢の点 ${checks}。isFertile の不一致 ${fertile.total}（偽→真 ${fertile.falseToTrue}・真→偽 ${fertile.trueToFalse}・海の民の[8%,20%)の偽→真でないもの ${fertile.outside}）`);
}
console.log(`変更前の式との不一致（全種族の合計）：${Object.entries(mismatch).map(([k, v]) => `${k} ${v}`).join('・')}`);
bad += Object.values(mismatch).reduce((t, v) => t + v, 0);
console.log(bad === 0 ? '[OK] 成人の線に依る式は不変。isFertile の違いは海の民の[8%,20%)の偽→真だけ' : `[NG] 期待しない不一致 ${bad}`);
if (bad > 0) process.exitCode = 1;

// ── src の利用箇所 ──
const root = fileURLToPath(new URL('../../../', import.meta.url));
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));
for (const name of ['isAdultAge', 'isFertile', 'AGE_LINES']) {
  console.log(`## ${name}`);
  for (const file of files(join(root, 'src')).sort()) {
    readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
      if (!new RegExp(`\\b${name}\\b`).test(line)) return;
      const t = line.trim();
      console.log(`${relative(root, file)}:${i + 1}${/^(\/\/|\/\*|\*)/.test(t) ? '［コメント］' : ''}  ${t.slice(0, 160)}`);
    });
  }
}
