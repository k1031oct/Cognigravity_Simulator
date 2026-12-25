/**
 * 16組（形成時の写し）の、子を成せる窓の重なりを線の候補ごとに計算する（計算だけ。src の線は変えない・走らせない）
 * 使い方: node overlap.mjs 23d2799のsummary.json ff01476のsummary.json
 * 年は「成立から後の年数」。創世・形成時の年齢と個体の寿命は写しの値のまま
 */
import { readFileSync } from 'node:fs';
const Y = 240 * 365;
const pairs = process.argv.slice(2).flatMap((p, i) => JSON.parse(readFileSync(p, 'utf8')).formations.map((f) => ({ v: ['23d2799', 'ff01476'][i], key: f.pair, xs: [f.f, f.m].map((a) => ({ sp: a.species, sex: a.sex, age: a.age / Y, life: a.maxAge / Y })) })));
// 線：個体 → [始まり, 終わり]（年）
const ratio = (h, a) => (x) => { const r = x.sp === 'highlander' ? h : a; return [r[0] * x.life, (x.sex === 'female' ? r[1] : r[2]) * x.life]; };
const NOW = [0.2, 0.6, 0.8];
const cases = {
  '現行＝実装後（3種族とも 20%／女60%・男80%）': ratio(NOW, NOW),
  '山の終わりだけ寿命の88%（老いて休みに向かう既存の線）': ratio([0.2, 0.88, 0.88], NOW),
  '山の終わりだけ寿命の100%': ratio([0.2, 1, 1], NOW),
  '海の始まりだけ寿命の8%（働ける力が出る既存の線）': ratio(NOW, [0.08, 0.6, 0.8]),
  '海の始まりだけ寿命の4%（山の平均寿命の2割＝4年に合わせる）': ratio(NOW, [0.04, 0.6, 0.8]),
  '海の始まりだけ寿命の12%（人間の平均寿命の2割＝12年に合わせる）': ratio(NOW, [0.12, 0.6, 0.8]),
  '海の始まりだけ15年固定（ロアの人間の成人式）': (x) => (x.sp === 'abyssal' ? [15, NOW[x.sex === 'female' ? 1 : 2] * x.life] : ratio(NOW, NOW)(x)),
  '海の始まり8%＋山の終わり88%': ratio([0.2, 0.88, 0.88], [0.08, 0.6, 0.8]),
};
const window = (line, x) => line(x).map((t) => Math.max(0, t - x.age));
const overlap = (line, p) => { const [a, b] = p.xs.map((x) => window(line, x)); return [Math.max(a[0], b[0]), Math.min(a[1], b[1])]; };
console.log('組数', pairs.length);
for (const [name, line] of Object.entries(cases)) {
  const os = pairs.map((p) => overlap(line, p));
  const ok = os.map(([a, b]) => b - a).filter((d) => d > 0).sort((a, b) => a - b);
  console.log(`${name}\t重なる ${ok.length}/16\t懐胎0.75年以上の幅 ${ok.filter((d) => d >= 0.75).length}/16\t幅の中央 ${ok.length ? ok[Math.floor(ok.length / 2)].toFixed(2) : '-'}年\t最も早い始まり ${ok.length ? Math.min(...os.filter(([a, b]) => b > a).map(([a]) => a)).toFixed(2) : '-'}年後`);
}
console.log('\n組ごと（現行＝実装後。成立から後の年）');
for (const p of pairs) {
  const line = cases['現行＝実装後（3種族とも 20%／女60%・男80%）'];
  const h = p.xs.find((x) => x.sp === 'highlander'), a = p.xs.find((x) => x.sp === 'abyssal');
  const [wh, wa] = [window(line, h), window(line, a)], [lo, hi] = overlap(line, p);
  // 山の線を今のままにして重なりが始まる海の始まりの割合の上限
  console.log(`${p.v} ${p.key}\t山(${h.sex}・寿命${h.life.toFixed(2)}) ${wh.map((v) => v.toFixed(2)).join('〜')}\t海(${a.sex}・寿命${a.life.toFixed(2)}) ${wa.map((v) => v.toFixed(2)).join('〜')}\t重なり ${hi > lo ? `${lo.toFixed(2)}〜${hi.toFixed(2)}（${(hi - lo).toFixed(2)}年）` : `なし（${(lo - hi).toFixed(2)}年足りない）`}\t重なるための海の始まりの上限 ${(100 * (wh[1] + a.age) / a.life).toFixed(2)}%\t山の寿命の内に届くか ${wa[0] < h.life - h.age ? 'はい' : 'いいえ'}`);
}
