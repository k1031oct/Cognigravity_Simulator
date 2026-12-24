/**
 * 出産時の食料支払い（PopulationCarryingCapacity.payBirthFood）で、母の蓄えで足りない残りを父の蓄えから取れるのは、
 * 父が母から AT_VENUE_M（60m）以内にいる時だけにしたことの構造確認。実走ではなく、状態を強制して payBirthFood を直接呼ぶ（第1段階の追加修正）。
 * 使い方: npx tsx scripts/emergence/birthFoodStructureCheck.ts
 * **実走の人間ではない**：シード1000の実走は人間0人なので、Tick5 の状態の山の民2人を借り、種族を一時的に 'human' にして
 * 母・父として位置と蓄えを強制する（母の蓄えと父の蓄えは品目ごとに強制）。終わりに全て戻す。
 * payBirthFood は state・母・父を受け取って呼ぶだけで、世界を進めない。測定のための全体状態は判断へ戻さない。
 * 確認すること：
 *  - 母の蓄えだけで足りる時は、従来どおり父の蓄えが動かない（在場でも不在でも）
 *  - 母の蓄えで足りず父が59m（在場）なら、従来どおり残りを父から取れる（takeFood の品目の順）
 *  - 61m・300m（不在）では父の蓄えが何も動かず、足りないまま戻り値 true（出産は進む）
 *  - 母の蓄えが空で父が不在なら、母からも父からも取れず、戻り値 true
 *  - 母の蓄えに一部だけある時、母の分は先に取り、不在なら残りは取れない
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { payBirthFood, BIRTH_FOOD_COST } from '../../src/engine/PopulationCarryingCapacity';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const items = (a: { larder: { food: Record<string, number> } }): string =>
  Object.entries(a.larder.food).filter(([, v]) => v > 1e-9).map(([k, v]) => `${k}${(+v).toFixed(2)}`).join('/') || 'なし';
const total = (a: { larder: { food: Record<string, number> } }): number => Object.values(a.larder.food).reduce((t, v) => t + v, 0);
const out: string[] = [];
const pool = state.agents.filter((x) => x.species === 'highlander');
if (pool.length < 2) throw new Error(`山の民が2人未満（${pool.length}人。未検証）`);
const [mo, fa] = pool;
const all = [mo, fa];
const save = all.map((x) => ({ x, sp: x.species, px: x.x, py: x.y, food: { ...x.larder.food } }));
const K = 'birthF:';
const names = [
  'payBirthFood に届いた延べ', '母の蓄えだけで足りた延べ', '母の蓄えで足りず父の判定に届いた延べ', '父がいなかった延べ', '父が在場していた延べ', '父が在場していなかった延べ',
  '在場する父の蓄えから取れた件数', '在場する父の蓄えから取れた量', '母の蓄えから取れた量', '合計が BIRTH_FOOD_COST に足りなかった延べ', '不在なのに父の蓄えが動いた件数',
].map((n) => K + n);
const scenario = (label: string, offM: number, o: { moFood: Record<string, number>; faFood: Record<string, number>; noFather?: boolean }) => {
  for (const x of all) {
    x.species = 'human';
    for (const key of Object.keys(x.larder.food)) (x.larder.food as any)[key] = 0;
  }
  Object.assign(mo.larder.food, o.moFood);
  Object.assign(fa.larder.food, o.faFood);
  fa.x = mo.x + offM / sizeM;
  fa.y = mo.y;
  const mo0 = total(mo), fa0 = total(fa), faItems0 = items(fa);
  const m0 = names.map(causal);
  const ret = payBirthFood(state, mo, o.noFather ? null : fa);
  const m1 = names.map(causal);
  const d = (v: number) => +v.toFixed(3);
  out.push(
    `${label}（父の位置＝母から${o.noFather ? '（父なし）' : `${offM}m`}。BIRTH_FOOD_COST=${BIRTH_FOOD_COST}）:\n` +
    `  戻り値 ${ret} ／ 母の蓄え ${d(mo0)}→${d(total(mo))}（取れた ${d(mo0 - total(mo))}）、父の蓄え ${d(fa0)}→${d(total(fa))}（取れた ${d(fa0 - total(fa))}。品目 ${faItems0}→${items(fa)}）\n` +
    `  計測 ${names.map((n, i) => `${n.slice(K.length)}+${d(m1[i] - m0[i])}`).join('、')}`
  );
};
scenario('母の蓄えだけで足りる・父は在場（父の蓄えは動かない）', 0, { moFood: { fish: 3 }, faFood: { fish: 5 } });
scenario('母の蓄えだけで足りる・父は不在300m（父の蓄えは動かない）', 300, { moFood: { fish: 3 }, faFood: { fish: 5 } });
scenario('母の蓄えが一部（0.5）・父が59m（在場）：残りを父から取る', 59, { moFood: { fish: 0.5 }, faFood: { fish: 5 } });
scenario('母の蓄えが一部（0.5）・父が61m（不在）：父の蓄えは動かず、足りないまま', 61, { moFood: { fish: 0.5 }, faFood: { fish: 5 } });
scenario('母の蓄えが一部（0.5）・父が300m（不在）：父の蓄えは動かず、足りないまま', 300, { moFood: { fish: 0.5 }, faFood: { fish: 5 } });
scenario('母の蓄えが空・父が59m（在場）：全部を父から取る', 59, { moFood: {}, faFood: { fish: 5 } });
scenario('母の蓄えが空・父が61m（不在）：何も取れず、戻り値は true', 61, { moFood: {}, faFood: { fish: 5 } });
scenario('母の蓄えが空・父が300m（不在）：何も取れず、戻り値は true', 300, { moFood: {}, faFood: { fish: 5 } });
scenario('母の蓄えが一部・父が在場で父も一部しか持たない：ある分だけ（足りないまま）', 0, { moFood: { fish: 0.5 }, faFood: { fish: 0.7 } });
scenario('母の蓄えが一部・父が不在で複数品目：品目の順に関わらず父の蓄えは何も動かない', 300, { moFood: { fish: 0.5 }, faFood: { fish: 1, greens: 2, meat: 1 } });
scenario('父なし（null）：母の蓄えだけ', 0, { moFood: { fish: 0.5 }, faFood: { fish: 5 }, noFather: true });
save.forEach((v) => { v.x.species = v.sp; v.x.x = v.px; v.x.y = v.py; Object.assign(v.x.larder.food, v.food); });
console.log(out.join('\n'));
