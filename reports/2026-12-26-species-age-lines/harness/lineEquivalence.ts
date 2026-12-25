/**
 * 線の書き換えの前後で判定が同じか（旧い式を写して、境目の前後の整数の年齢で比べる）と、表の1種族だけを替えた時にその種族だけが動くか（強制した状態）。
 * 使い方: npx tsx reports/2026-12-26-species-age-lines/harness/lineEquivalence.ts
 */
import { newWorld } from '../../../scripts/formation/pair';
import { AGE_LINES } from '../../../src/data/worldConstants';
import { WorldAgent } from '../../../src/models/WorldAgent';
import { SeededRandom } from '../../../src/utils/prng';

const { state } = newWorld(1598);
const rng = new SeededRandom(3);
let n = 0;
let bad = 0;
for (const sp of ['highlander', 'human', 'abyssal'] as const) for (const sex of ['female', 'male'] as const) for (let i = 0; i < 500; i++) {
  const a = new WorldAgent(state.nextId++, sp, 0.5, 0.45, state, rng);
  a.sex = sex;
  for (const line of [0, 0.08, 0.2, 0.6, 0.8, 1]) for (let d = -2; d <= 2; d++) {
    a.age = Math.max(0, Math.round(a.maxAge * line) + d);
    const r = a.age / Math.max(1, a.maxAge);
    n++;
    if (a.isAdultAge !== (r >= 0.2) || a.isFertile !== (r >= 0.2 && r < (sex === 'female' ? 0.6 : 0.8)) || a.isRationPriority !== (sex === 'female' || r < 0.2)) bad++;
  }
}
console.log(`旧い式との比較 ${n}件・食い違い ${bad}件`);
const at = (sp: 'highlander' | 'human' | 'abyssal'): boolean => { const a = new WorldAgent(state.nextId++, sp, 0.5, 0.45, state, rng); a.age = Math.round(a.maxAge * 0.1); return a.isAdultAge && a.isFertile; };
const show = (): string => (['highlander', 'human', 'abyssal'] as const).map((s) => `${s} ${at(s)}`).join('・');
console.log(`寿命の10%で子を持てるか：そのまま ${show()}`);
const saved = AGE_LINES.abyssal.adult;
AGE_LINES.abyssal.adult = 0.08;
console.log(`　　　　　　　　　　　　：海の始まりだけ8%（強制） ${show()}`);
AGE_LINES.abyssal.adult = saved;
