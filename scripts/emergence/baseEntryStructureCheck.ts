/**
 * B-08（異種の拠点づくりの往復に入る入口：BaseBuilding.advanceBasePlan の入口）の構造確認。**実走の事例ではない**。
 * 状態を強制して advanceBasePlan を直接呼ぶ。
 * 使い方: npx tsx scripts/emergence/baseEntryStructureCheck.ts
 * 確認：
 *  E1. 入口は建築地の台帳の終わり（site.endTick）を読まない：endTick を -1／終わった値にしても、返す行き先・往復の始まりが同じ
 *  E2. 入口は世界の一覧から相方を引いて存在を確かめない：相方を state.agents から除いても、相方が世界にいて見えない時と同じ行き先・往復の始まり
 *  E3. 本人の伴侶の記録（a.partnerId）が計画の相方（plan.partnerId）と違えば入らない（null。往復は始まらない）
 *  E4. 本人の体（ableToHaul。値は既存の AWAY_MIN_ENERGY 40）：体力 39.9 で入らない、40 で入る
 *  E5. 材の揃った建築地で、相方が世界にいない時に建てても落ちない（本人だけが移り住む）。相方が世界にいる時は二人とも移り住む（既存どおり）
 *  E6. 相方の本物の体力を変えても、相方が見えていない時の本人の結果は同じ（見えている時だけ担い手の判定に入る：既存の B-09）
 * シード1000の Tick5 の山の民1人・海の民1人を借り、state.agents を一時的にその2人だけにして呼ぶ。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { advanceBasePlan, beginCrossBase } from '../../src/engine/BaseBuilding';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { DWELLING_MIN } from '../../src/engine/Exposure';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const A = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id)[0];
const H = state.agents.filter((x) => x.species === 'highlander').sort((p, q) => p.id - q.id)[0];
if (!A || !H) throw new Error('海の民か山の民がいない（未検証）');
const cnt = (k: string): number => state.baseBuild.counts[k] ?? 0;

/** 本人＝山の民（conscious）が建築地のそば、相方＝海の民は遠く（見えない）。both: 二人とも世界にいる */
function setup(opt: { partnerInWorld: boolean; partnerNear?: boolean }): void {
  for (const x of [A, H]) {
    x.partnerId = x === A ? H.id : A.id;
    x.forage = null; x.homeward = null; x.isRebel = false; x.basePlan = null; x.dwelling = null;
    x.age = 1; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.cycleState = 'home'; x.vx = 0; x.vy = 0;
    x.spatial.amber = 0; x.spatial.trapped = null as never;
  }
  H.genesis = 'conscious';
  H.x = 0.5; H.y = 0.4;
  if (opt.partnerNear) { A.x = 0.5005; A.y = 0.4; } else { A.x = 0.95; A.y = 0.95; }
  state.baseBuild.sites = [];
  state.agents = [A, H] as typeof state.agents;
  state.agentGrid = null;
  beginCrossBase(state, A, H, 0.5, 0.4, false);
  if (!opt.partnerInWorld) {
    state.agents = [H] as typeof state.agents;
    state.agentGrid = null;
  }
}
const run = (a: WorldAgent): string => {
  state.tick++;
  const t = advanceBasePlan(state, a);
  return JSON.stringify({ t: t ? [Number(t.x.toFixed(6)), Number(t.y.toFixed(6))] : null, trip: a.basePlan?.trip?.phase ?? null });
};

// E1
{
  setup({ partnerInWorld: true });
  const r0 = run(H);
  setup({ partnerInWorld: true });
  state.baseBuild.sites[0].endTick = state.tick;
  state.baseBuild.sites[0].endReason = '構造確認：台帳だけ終わらせた';
  const k0 = cnt('entry:測定のみ:建築地の記録は終わっていたが、本人は知らずに入った');
  const r1 = run(H);
  const k1 = cnt('entry:測定のみ:建築地の記録は終わっていたが、本人は知らずに入った');
  out.push(`E1 台帳の終わりを読まない：endTick=-1 → ${r0}／終わった値 → ${r1}（測定キー +${k1 - k0}）　${ok(r0 === r1 && r0.includes('"trip":"out"') && k1 - k0 === 1)}`);
}
// E2
{
  setup({ partnerInWorld: true });
  const seen = perceivesPerson(state, H, A);
  const r0 = run(H);
  setup({ partnerInWorld: false });
  const k0 = cnt('entry:測定のみ:相方は世界にいなかったが、本人は知らずに入った');
  const r1 = run(H);
  const k1 = cnt('entry:測定のみ:相方は世界にいなかったが、本人は知らずに入った');
  out.push(`E2 相方の存在を確かめない：相方は世界にいて見えない（知覚=${seen}）→ ${r0}／相方を世界から除いた → ${r1}（測定キー +${k1 - k0}）　${ok(!seen && r0 === r1 && r0.includes('"trip":"out"') && k1 - k0 === 1)}`);
}
// E3
{
  setup({ partnerInWorld: true });
  H.partnerId = 999999;
  const k0 = cnt('entry:本人の伴侶の記録が計画の相方と違う（入らない）');
  const r = run(H);
  const k1 = cnt('entry:本人の伴侶の記録が計画の相方と違う（入らない）');
  setup({ partnerInWorld: true });
  H.partnerId = null;
  const rn = run(H);
  out.push(`E3 本人の伴侶の記録が計画と違う → ${r}／伴侶の記録なし → ${rn}（伴侶の記録が違う時の入らなかった +${k1 - k0}）　${ok(r === '{"t":null,"trip":null}' && rn === r && k1 - k0 === 1)}`);
}
// E4
{
  setup({ partnerInWorld: true });
  H.energy = 39.9;
  const r39 = run(H);
  setup({ partnerInWorld: true });
  H.energy = 40;
  const r40 = run(H);
  out.push(`E4 本人の体：体力39.9 → ${r39}／40 → ${r40}　${ok(r39 === '{"t":null,"trip":null}' && r40.includes('"trip":"out"'))}`);
}
// E5
{
  setup({ partnerInWorld: false });
  state.baseBuild.sites[0].units = DWELLING_MIN;
  const b0 = cnt('建築:完成した拠点');
  let err = '';
  try { run(H); } catch (e) { err = String(e); }
  const built = cnt('建築:完成した拠点') - b0;
  const hIn = !!H.dwelling;
  const aIn = !!A.dwelling;
  setup({ partnerInWorld: true });
  state.baseBuild.sites[0].units = DWELLING_MIN;
  run(H);
  const both = !!H.dwelling && !!A.dwelling && H.dwelling === A.dwelling;
  out.push(`E5 相方が世界にいない時の建築：完成 +${built}、本人の住まい=${hIn}、相方の住まい=${aIn}、例外=${err || 'なし'}／相方が世界にいる時は二人とも同じ住まい=${both}　${ok(built === 1 && hIn && !aIn && !err && both)}`);
}
// E6
{
  const seq = (pe: number, near: boolean): string => {
    setup({ partnerInWorld: true, partnerNear: near });
    A.energy = pe;
    return run(H);
  };
  const farLo = seq(41, false);
  const farHi = seq(100, false);
  const nearLo = seq(41, true);
  const nearHi = seq(100, true);
  out.push(`E6 相方の本物の体力：見えない時 41→${farLo}／100→${farHi}、見える時 41→${nearLo}／100→${nearHi}　${ok(farLo === farHi)}（見える時の違いは既存の B-09 の担い手の判定）`);
}
console.log(out.join('\n'));
console.log(`【不成立】 ${out.filter((l) => l.includes('【不成立】')).length}`);
