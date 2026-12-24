/**
 * 年齢由来でまだ働けない独り立ち前の子の職（ChildWork）の構造確認。**実走の事例ではない**。年齢・職・務め・一巡り・閉じ込めを強制して、
 * 実際の decideAgentTarget（目標決定）と reviewJobs（職選択）を通す。
 * 使い方: npx tsx scripts/emergence/childWorkStructureCheck.ts
 * 確認：
 *  1. 働けない子（寿命の8%未満・独り立ち前）に職・建築の務め・仕事の一巡りを強制しても、目標を決める前に外れる。技能・持ち物・W・関係値・住まい・家族は残る。目標は職由来でない
 *  2. 職選択の入口：働けない子は reviewJobs で職に就かず、見直しの対象から外れた件数が増える
 *  3. 働ける力が出た（寿命の10%）独り立ち前の子は、reviewJobs の対象から外れない（既存の経路が塞がれない。就くかは既存の合図次第）
 *  4. 閉じ込め中の大人（独り立ち済み）の職は、閉じ込めだけでは外れない（workCapacity は 0 だが ageWorkCapacity は 1）。閉じ込められた働ける独り立ち前の子も外れない
 *  5. 働けない子が成長して働けるようになった後、外した職は戻らず、既存の見直しだけで職に就けること（誕生日で配られない）
 * シード1000の Tick5 の個体を借り、species を human に強制して使う。
 */
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { lifeBeats } from '../../src/data/timeScale';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { reviewJobs } from '../../src/engine/JobAssignment';
import { newDwelling } from '../../src/engine/Exposure';
import { moveIn } from '../../src/engine/Family';
import { SeededRandom } from '../../src/utils/prng';
import { runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const KID = pool[0];
const ADULT = pool[1];
const MOM = pool[2];
if (!KID || !ADULT || !MOM) throw new Error('個体が足りない（未検証）');
for (const x of [KID, ADULT, MOM]) { x.species = 'human'; x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.isRebel = false; x.forage = null; x.homeward = null; x.cycleState = 'home'; x.basePlan = null; x.provision = null; }
const env = { ...computeEnvClocks(state), rhythmProgress: 0.4 };
const base = newDwelling(state, MOM, 0.5, 0.47);
const cnt = (k: string): number => state.familyMeter.counts[k] ?? 0;
const HELD = '子の職:働けない子を職選択の対象から身体（年齢）で外したTick';

function child(ratio: number): void {
  KID.age = Math.floor(KID.maxAge * ratio);
  KID.independent = false; KID.motherId = MOM.id; KID.fatherId = -1;
  moveIn(KID, base); moveIn(MOM, base);
  KID.x = 0.5; KID.y = 0.5; KID.task = null; KID.job = null; KID.workRound = null;
  state.agents = [KID, MOM, ADULT] as typeof state.agents;
  state.agentGrid = null;
}

// 1：働けない子に職を強制 → 目標決定前に外れる
child(0.04);
KID.job = 'fisher_hunter';
KID.task = { kind: 'build', refId: 1, x: 0.4, y: 0.5, until: state.tick + 50, intent: '建てる' } as never;
KID.workRound = { job: 'fisher_hunter', route: 'food_work', kind: 'food', start: state.tick, x: KID.x, y: KID.y, worked: 3, made: 0, last: state.tick } as never;
const keep = { w: [...KID.w], larder: JSON.stringify(KID.larder), dwelling: KID.dwelling, mother: KID.motherId, skills: JSON.stringify(KID.skills ?? null), wealth: KID.wealth };
const t1 = decideAgentTarget(KID, env, state, rng);
const diff = [JSON.stringify(KID.w) !== JSON.stringify(keep.w) && 'W', JSON.stringify(KID.larder) !== keep.larder && '蓄え', KID.dwelling !== keep.dwelling && '住まい', KID.motherId !== keep.mother && '母', JSON.stringify(KID.skills ?? null) !== keep.skills && '技能', KID.wealth !== keep.wealth && '財布'].filter(Boolean);
const unchanged = diff.length === 0;
out.push(`1. 働けない子（寿命の4%・workCapacity ${KID.workCapacity}）に職・建築の務め・一巡りを強制：決定後 職=${KID.job} 務め=${KID.task ? 'あり' : 'なし'} 一巡り=${KID.workRound ? 'あり' : 'なし'}、目標 (${t1.x.toFixed(3)}, ${t1.y.toFixed(3)}) 意図「${KID.intent}」 ${ok(KID.job === null && KID.task === null && KID.workRound === null && !/として働く/.test(KID.intent))}`);
out.push(`1b. 技能・持ち物・W・住まい・家族・財布は残った（変わったもの：${diff.join('・') || 'なし'}） ${ok(unchanged)}（外した件数 職 ${cnt('子の職:外した職')}・務め ${cnt('子の職:外した職由来の務め（建築）')}・一巡り ${cnt('子の職:閉じた仕事の一巡り')}）`);

// 2：職選択の入口
child(0.04);
const h0 = cnt(HELD);
let took2 = 0;
for (let i = 0; i < FOOD_DAY_TICKS; i++) { state.tick++; reviewJobs(state); if (KID.job !== null) took2++; }
out.push(`2. 働けない子で reviewJobs を ${FOOD_DAY_TICKS} Tick（職の見直し2周）：職に就いた回数 ${took2}、職選択の対象から外した件数 +${cnt(HELD) - h0} ${ok(took2 === 0 && cnt(HELD) - h0 === FOOD_DAY_TICKS)}`);

// 3：働ける力が出た子は塞がれない
child(0.10);
const h1 = cnt(HELD);
let tookAt = -1;
for (let i = 0; i < lifeBeats(200) && tookAt < 0; i++) { state.tick++; reviewJobs(state); if (KID.job !== null) tookAt = i; }
out.push(`3. 働ける力が出た子（寿命の10%・workCapacity ${KID.workCapacity.toFixed(2)}）：外した件数 +${cnt(HELD) - h1}（0であるべき）${ok(cnt(HELD) === h1)}、既存の見直しで職に就いたか ${tookAt >= 0 ? `就いた（${tookAt + 1} Tick目・${KID.job}）` : '就かなかった（既存の合図次第。この強制した状態では未検証）'}`);

// 4：閉じ込め
child(0.4);
KID.independent = true;
ADULT.age = Math.floor(ADULT.maxAge * 0.4); ADULT.independent = true; ADULT.job = 'farmer';
ADULT.spatial.trapped = { x: ADULT.x, y: ADULT.y, since: 0 } as never;
decideAgentTarget(ADULT, env, state, rng);
out.push(`4a. 閉じ込め中の大人：workCapacity ${ADULT.workCapacity}・ageWorkCapacity ${ADULT.ageWorkCapacity}・職 ${ADULT.job} ${ok(ADULT.workCapacity === 0 && ADULT.ageWorkCapacity === 1 && ADULT.job === 'farmer')}`);
ADULT.spatial.trapped = null as never;
child(0.10);
KID.job = 'fisher_hunter';
KID.spatial.trapped = { x: KID.x, y: KID.y, since: 0 } as never;
decideAgentTarget(KID, env, state, rng);
out.push(`4b. 閉じ込め中の働ける独り立ち前の子（年齢由来ではない）：workCapacity ${KID.workCapacity}・職 ${KID.job} ${ok(KID.workCapacity === 0 && KID.job === 'fisher_hunter')}`);
KID.spatial.trapped = null as never;

// 5：成長後に外した職は戻らない（配られない）
child(0.075);
KID.job = 'farmer';
decideAgentTarget(KID, env, state, rng);
const droppedJob = KID.job;
KID.age = Math.floor(KID.maxAge * 0.081);
state.agents = [KID, MOM, ADULT] as typeof state.agents;
const hold = KID.job;
out.push(`5. 働けない間に外した職は、働けるようになった（寿命の8.1%・workCapacity ${KID.workCapacity.toFixed(2)}）直後も戻らない（職=${hold}。外した直後 ${droppedJob}）。就くのは既存の見直し（reviewJobs）だけ ${ok(droppedJob === null && hold === null)}`);

console.log('# 子の職の構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
