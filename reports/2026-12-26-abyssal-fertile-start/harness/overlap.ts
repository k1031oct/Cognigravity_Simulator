/**
 * 16組の子を持てる窓の重なりを、写しの age・maxAge・性・種族と AGE_LINES だけから計算する（WorldAgent を使わない。走行はしない）。
 * 今の線と、海の民の窓の始まりを成人の線（以前の値 0.2）にした場合を並べる。値は形成の時点からの年
 * 使い方: npx tsx overlap.ts
 */
import { AGE_LINES } from '../../../src/data/worldConstants';
import { BEATS_PER_YEAR } from '../../../src/data/timeScale';
import { loadPairs } from './snapshots';

type Species = keyof typeof AGE_LINES;
const pairs = loadPairs();
const f2 = (v: number): string => (v / BEATS_PER_YEAR).toFixed(3);

function report(label: string, startOf: (s: Species) => number): void {
  console.log(`# ${label}`);
  const rows = pairs.map((p) => {
    const both = [p.snap.f, p.snap.m].map((d) => ({ species: d.species as Species, sex: d.sex as string, age: d.age as number, maxAge: d.maxAge as number }));
    const from = Math.max(0, ...both.map((a) => a.maxAge * startOf(a.species) - a.age));
    const to = Math.min(...both.map((a) => a.maxAge * (a.sex === 'female' ? AGE_LINES[a.species].femaleFertileEnd : AGE_LINES[a.species].maleFertileEnd) - a.age));
    console.log(`${p.key}\t${both.map((a) => `${a.species}(${a.sex})`).join('×')}\t始まり ${f2(from)}年\t終わり ${f2(to)}年\t幅 ${from < to ? f2(to - from) : `なし（${f2(to - from)}）`}`);
    return { from, width: to - from };
  });
  const over = rows.filter((r) => r.width > 0);
  const medians = (xs: number[]): string => {
    if (xs.length === 0) return 'なし';
    const s = [...xs].sort((a, b) => a - b);
    const n = s.length;
    return `上側の中央値 ${f2(s[Math.floor(n / 2)])}年・中央2値の平均 ${f2((s[Math.floor((n - 1) / 2)] + s[Math.floor(n / 2)]) / 2)}年（n=${n}）`;
  };
  console.log(`重なる組 ${over.length}/${rows.length}・幅0.75年以上 ${over.filter((r) => r.width >= 0.75 * BEATS_PER_YEAR).length}/${rows.length}`);
  console.log(`重なる組の幅：${medians(over.map((r) => r.width))}`);
  console.log(`重なる組の始まり：${medians(over.map((r) => r.from))}・最も早い始まり ${over.length ? f2(Math.min(...over.map((r) => r.from))) : '-'}年`);
}

report('今の線（AGE_LINES の fertileStart）', (s) => AGE_LINES[s].fertileStart);
report('以前の始まり（3種族とも成人の線 0.2）', (s) => AGE_LINES[s].adult);
