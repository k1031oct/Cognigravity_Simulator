/** 時間尺度のスモーク：空の式の直接評価（1年分）・寿命の抽選・暦の換算。一致しなければ例外で終わる */
import { SeededRandom } from '../../src/utils/prng';
import { lifespanOf } from '../../src/models/WorldAgent';
import { dayOfYearAt, MOON_CYCLE_DAYS, moonPhaseAt, seasonAt, sunAltitudeOn, tideAmplitudeOf } from '../../src/models/SkyClock';
import { HUMAN_BIRTH_COOLDOWN, HUMAN_BIRTH_COOLDOWN_WAR, HUMAN_GESTATION_TICKS, HUMAN_GESTATION_WAR_TICKS, NEAP_TIDE_AMPLITUDE } from '../../src/data/worldConstants';
import { BEATS_PER_DAY, BEATS_PER_YEAR, periodicDue, SECONDS_PER_DAY } from '../../src/data/timeScale';
import { independenceAge } from '../../src/engine/Family';
import { NEWBORN_FRAGILE_TICKS } from '../../src/engine/Medicine';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';

let failed = 0;
const check = (name: string, got: number | string, want: number | string, tol = 0): void => {
  const ok = typeof got === 'number' && typeof want === 'number' ? Math.abs(got - want) <= tol : got === want;
  if (!ok) failed++;
  console.log(`${ok ? 'OK' : 'NG'}  ${name}: ${typeof got === 'number' ? +got.toFixed(4) : got}（目標 ${want}${tol ? ` ±${tol}` : ''}）`);
};

// 太陽：1年 × 1分刻み
const noon: number[] = [];
const dayLen: number[] = [];
for (let d = 0; d < 365; d++) {
  let max = -90;
  let up = 0;
  for (let m = 0; m < 1440; m++) {
    const alt = sunAltitudeOn(d, m / 60);
    max = Math.max(max, alt);
    if (alt > 0) up++;
  }
  noon.push(max);
  dayLen.push(up / 60);
}
check('南中高度 夏至（通日171）', noon[171], 85, 0.05);
check('南中高度 冬至（通日354）', noon[354], 35, 0.05);
check('南中高度の年間の最大', Math.max(...noon), 85, 0.05);
check('南中高度の年間の最小', Math.min(...noon), 35, 0.05);
check('昼の長さの最長（時間）', Math.max(...dayLen), 13.6, 0.1);
check('昼の長さの最短（時間）', Math.min(...dayLen), 8, 0.1);

// 月：新月の間隔
const news: number[] = [];
for (let h = 1; h < 365 * 24 * 60; h++) if (moonPhaseAt((h - 1) * 60) > moonPhaseAt(h * 60)) news.push(h / 1440);
check('新月の間隔の平均（日）', (news[news.length - 1] - news[0]) / (news.length - 1), MOON_CYCLE_DAYS, 0.001);
check('月齢周期（日）', MOON_CYCLE_DAYS, 29.53);
check('潮位振幅 上弦', tideAmplitudeOf(0.25, NEAP_TIDE_AMPLITUDE), 0.4, 1e-9);
check('潮位振幅 満月', tideAmplitudeOf(0.5, NEAP_TIDE_AMPLITUDE), 1, 1e-9);
check('潮位振幅 新月', tideAmplitudeOf(0, NEAP_TIDE_AMPLITUDE), 1, 1e-9);

// 季節
const span: Record<string, number[]> = {};
for (let d = 0; d < 365; d++) (span[seasonAt(d * SECONDS_PER_DAY)] ??= []).push(d);
check('春の始まり', span['春'][0], 59);
check('夏', `${span['夏'][0]}〜${span['夏'].at(-1)}`, '151〜242');
check('秋', `${span['秋'][0]}〜${span['秋'].at(-1)}`, '243〜333');
check('通日の折り返し', dayOfYearAt(365 * SECONDS_PER_DAY), 0);

// 寿命：各20万回
const rng = new SeededRandom(1000);
for (const [sp, lo, hi, mean, want, from, to] of [
  ['highlander', 420, 560, 490, 20, 17.142857, 22.857143],
  ['human', 280, 400, 340, 60, 49.411765, 70.588235],
  ['abyssal', 450, 600, 525, 100, 85.714286, 114.285714],
] as const) {
  let sum = 0;
  let min = Infinity;
  let max = 0;
  for (let i = 0; i < 200000; i++) {
    const y = lifespanOf(sp, rng.range(lo, hi), mean) / BEATS_PER_YEAR;
    sum += y;
    min = Math.min(min, y);
    max = Math.max(max, y);
  }
  check(`寿命の平均 ${sp}（年）`, sum / 200000, want, want * 0.002);
  check(`寿命の最小 ${sp}（年）`, min, from, 0.01);
  check(`寿命の最大 ${sp}（年）`, max, to, 0.01);
}

// 期間の換算
check('懐胎（年）', HUMAN_GESTATION_TICKS / BEATS_PER_YEAR, 0.75, 1e-9);
check('懐胎 戦乱期の比', HUMAN_GESTATION_WAR_TICKS / HUMAN_GESTATION_TICKS, 2, 1e-9);
check('出産後の間隔（年）', HUMAN_BIRTH_COOLDOWN / BEATS_PER_YEAR, 2, 1e-9);
check('間隔 戦乱期の比', HUMAN_BIRTH_COOLDOWN_WAR / HUMAN_BIRTH_COOLDOWN, 2.4, 1e-9);
check('新生児の脆弱期（日）', NEWBORN_FRAGILE_TICKS / BEATS_PER_DAY, 28);
check('独り立ちの線 最小・中心・最大（年）', [0.05, 0.2, 0.5].map((l) => (independenceAge(l) / BEATS_PER_YEAR).toFixed(2)).join(' / '), '1.80 / 3.00 / 4.80');
check('生活日（日）', FOOD_DAY_TICKS / BEATS_PER_DAY, 1);
check('満塩（時間。0.85／拍、係数1の身体）', (100 / 0.85) / 10, 11.8, 0.05);

// 周期の番は刻み幅によらない
for (const dt of [1, 4, 16, 60, 7]) {
  let n = 0;
  let t = 0;
  while (t < SECONDS_PER_DAY) {
    const u = Math.min(SECONDS_PER_DAY, t + dt);
    n += periodicDue(t, u, 360);
    t = u;
  }
  check(`拍の番の数（刻み ${dt}秒で1日）`, n, 240);
}
if (failed > 0) {
  throw new Error(`失敗 ${failed}件`);
}
console.log('すべて一致');
