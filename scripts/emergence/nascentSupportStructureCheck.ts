/**
 * 判断26（霧・潮珀による体力の支え：AgentBehavior.supportByMistAndAmber）の構造確認。**実走の事例ではない**。
 * 状態を強制して supportByMistAndAmber を直接呼ぶ。
 * 使い方: npx tsx scripts/emergence/nascentSupportStructureCheck.ts
 * 確認：
 *  S1. 霧も結節もない場所（sensed・足元の霧0・範囲内に結節なし）では回復しない（体力が変わらない）
 *  S2. 回復で結節の value が変わらない
 *  S3. 対象外（登り終えた山の民・海の民・人間）は、霧・結節があっても体力が変わらない
 *  S4. 材料は本人の足元の霧と周りの結節だけ：世界の霧律・他の升の霧・場の潮珀 field.amber・範囲の外の結節を変えても結果が同じ
 *  S5. sensed でない個体は、足元の霧の値があっても霧の分が付かない（結節の分だけ）
 *  S6. 量：0.18×霧＋0.18×min(1, 範囲内の value の合計÷26)。範囲は直線距離 0.07（境界の内／外）
 * シード1000の Tick5 の山の民1人・海の民1人・（いれば）人間1人を借りる。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { supportByMistAndAmber, HOME_REST_ENERGY } from '../../src/models/AgentBehavior';
import { SHIOHAKU_NODE_VALUE_MAX } from '../../src/data/worldConstants';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const near = (p: number, q: number): boolean => Math.abs(p - q) < 1e-9;
const H = state.agents.filter((x) => x.species === 'highlander').sort((p, q) => p.id - q.id)[0];
const A = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id)[0];
// 人間：Tick5 の世界には人間がいないため、海の民の体を借りて species だけを human にして確かめる（確認後に戻す）
const HU_SPECIES = 'human' as const;
if (!H || !A) throw new Error('山の民か海の民がいない（未検証）');
const origNodes = state.shiohakuNodes;

function place(a: WorldAgent, opt: { sensed: boolean; mist: number; nodes: { dx: number; dy: number; value: number }[]; genesis?: WorldAgent['genesis'] }): void {
  a.x = 0.5; a.y = 0.5; a.energy = 50;
  if (opt.genesis) a.genesis = opt.genesis;
  a.spatial.sensed = opt.sensed;
  a.spatial.mist = opt.mist;
  state.shiohakuNodes = opt.nodes.map((n) => ({ x: a.x + n.dx, y: a.y + n.dy, value: n.value }));
}
const gainOf = (a: WorldAgent): number => {
  const e0 = a.energy;
  supportByMistAndAmber(a, state);
  return a.energy - e0;
};

// S1
for (const g of ['prototype', 'humanoid', 'conscious'] as const) {
  place(H, { sensed: true, mist: 0, nodes: [{ dx: 0.2, dy: 0, value: 26 }], genesis: g });
  const d = gainOf(H);
  out.push(`S1 ${g} 霧0・範囲内に結節なし（0.2 先に26）: 増分 ${d} → ${ok(d === 0)}`);
}
// S2
place(H, { sensed: true, mist: 0.5, nodes: [{ dx: 0.01, dy: 0, value: 10 }, { dx: 0, dy: 0.03, value: 20 }], genesis: 'conscious' });
const before = state.shiohakuNodes.map((n) => n.value).join(',');
const d2 = gainOf(H);
const after = state.shiohakuNodes.map((n) => n.value).join(',');
out.push(`S2 結節 value 前 [${before}] 後 [${after}]、増分 ${d2.toFixed(6)} → ${ok(before === after && d2 > 0)}`);
// S3
for (const [name, a, g] of [['登り終えた山の民', H, 'climbed'], ['海の民', A, null], ['人間（海の民の体を借りて species を human に）', A, null]] as const) {
  const g0 = a.genesis;
  const sp0 = a.species;
  if (name.startsWith('人間')) a.species = HU_SPECIES;
  place(a, { sensed: true, mist: 0.9, nodes: [{ dx: 0.01, dy: 0, value: 26 }], genesis: (g ?? a.genesis) as WorldAgent['genesis'] });
  const d = gainOf(a);
  out.push(`S3 ${name}（genesis ${a.genesis}）霧0.9・結節26が0.01先: 増分 ${d} → ${ok(d === 0)}`);
  a.genesis = g0;
  a.species = sp0;
}
// S4
place(H, { sensed: true, mist: 0.4, nodes: [{ dx: 0.05, dy: 0, value: 13 }], genesis: 'conscious' });
const ref = gainOf(H);
const mistField = state.space.field.mist;
const amberField = state.space.field.amber;
const mistSave = Array.from(mistField);
const amberSave = Array.from(amberField);
mistField.fill(1);
amberField.fill(999);
place(H, { sensed: true, mist: 0.4, nodes: [{ dx: 0.05, dy: 0, value: 13 }, { dx: 0.08, dy: 0, value: 26 }, { dx: 0, dy: -0.0701, value: 26 }], genesis: 'conscious' });
const changed = gainOf(H);
mistSave.forEach((v, i) => (mistField[i] = v));
amberSave.forEach((v, i) => (amberField[i] = v));
out.push(`S4 全升の霧を1・場の潮珀を999・範囲外（0.08・0.0701 先）に結節26を置いても: 増分 ${changed.toFixed(6)}（基準 ${ref.toFixed(6)}）→ ${ok(near(changed, ref))}`);
// S5
place(H, { sensed: false, mist: 0.9, nodes: [], genesis: 'conscious' });
const d5a = gainOf(H);
place(H, { sensed: false, mist: 0.9, nodes: [{ dx: 0.0, dy: 0.02, value: 13 }], genesis: 'conscious' });
const d5b = gainOf(H);
out.push(`S5 sensed でない・足元の霧0.9・結節なし: 増分 ${d5a} → ${ok(d5a === 0)}／結節13あり: 増分 ${d5b.toFixed(6)}（期待 ${(HOME_REST_ENERGY * 13 / SHIOHAKU_NODE_VALUE_MAX).toFixed(6)}）→ ${ok(near(d5b, HOME_REST_ENERGY * 13 / SHIOHAKU_NODE_VALUE_MAX))}`);
// S6
const cases: { mist: number; nodes: { dx: number; dy: number; value: number }[]; expect: number; label: string }[] = [
  { mist: 0.3, nodes: [], expect: 0.18 * 0.3, label: '霧0.3のみ' },
  { mist: 0, nodes: [{ dx: 0.0699, dy: 0, value: 13 }], expect: 0.18 * 0.5, label: '結節13が0.0699（境界の内）' },
  { mist: 0, nodes: [{ dx: 0.0494, dy: 0.0494, value: 13 }], expect: 0.18 * 0.5, label: '結節13が斜め（x・y各0.0494、直線0.0699：内。箱ではなく直線で測る）' },
  { mist: 0, nodes: [{ dx: 0.06, dy: 0.06, value: 13 }], expect: 0, label: '結節13が斜め（x・y各0.06、直線0.085：外）' },
  { mist: 0, nodes: [{ dx: 0.01, dy: 0, value: 20 }, { dx: -0.01, dy: 0, value: 20 }], expect: 0.18 * 1, label: '結節20+20（合計40→上限1）' },
  { mist: 1, nodes: [{ dx: 0.01, dy: 0, value: 26 }], expect: 0.36, label: '霧1・結節26（両方）' },
  { mist: 0.2, nodes: [{ dx: 0.01, dy: 0, value: 6.5 }], expect: 0.18 * 0.2 + 0.18 * 0.25, label: '霧0.2・結節6.5（両方）' },
];
for (const c of cases) {
  place(H, { sensed: true, mist: c.mist, nodes: c.nodes, genesis: 'humanoid' });
  const d = gainOf(H);
  out.push(`S6 ${c.label}: 増分 ${d.toFixed(6)}（期待 ${c.expect.toFixed(6)}）→ ${ok(near(d, c.expect))}`);
}
place(H, { sensed: true, mist: 1, nodes: [{ dx: 0.01, dy: 0, value: 26 }], genesis: 'conscious' });
H.energy = 99.9;
supportByMistAndAmber(H, state);
out.push(`S6 上限：体力99.9 に 0.36 → ${H.energy}（100 で切る）→ ${ok(H.energy === 100)}`);
state.shiohakuNodes = origNodes;
console.log(out.join('\n'));
