/**
 * 年齢由来でまだ働けない独り立ち前の子の「留まる」目標（ChildWork.stayIfTooYoung）の構造確認。**実走の事例ではない**。位置・年齢・身体・時間帯を強制して、
 * 実際の decideAgentTarget（目標決定）と通常移動（applyAgentInteractionsAndMovement）を通す。
 * 使い方: npx tsx scripts/emergence/childStayStructureCheck.ts
 * 確認：
 *  1. 拠点にいる働けない子：昼・夕べ・夜のどれでも、目標は本人の今の位置（拠点）。判断で座標は動かない
 *  2. 拠点外（遠い所）にいる働けない子：昼・夕べ・夜のどれでも、集まり場や遠い自宅へ向かわず、目標は今いる場所
 *  3. 働ける力が出た子（寿命の10%・独り立ち前）と独り立ち済みの大人は、昼の集まり場・夜の自宅への既存の目標のまま（塞がれない）
 *  4. 身体・環境が先に決める経路（体力 35 未満の食事／自宅休息など）も、働けない子は今いる場所が目標（遠い行き先へ単独で向かわない。経路ごとの確認は childBodyStayStructureCheck）
 *  5. 留まる目標でも、周囲の人が実際にそばにいれば既存の通常移動（間合い・W の接近）は働く（座標を固定していない）
 *  6. 家族処理（processFamilies）は誰の座標も動かさない
 * シード1000の Tick5 の個体を借り、species を human に強制して使う。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { newDwelling } from '../../src/engine/Exposure';
import { moveIn, processFamilies } from '../../src/engine/Family';
import { SeededRandom } from '../../src/utils/prng';
import { beginReactions } from '../../src/engine/ReactionMove';
import { moveOneBeat, runBeats } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const KID = pool[0], MOM = pool[1], NEIGH = pool[2];
if (!KID || !MOM || !NEIGH) throw new Error('個体が足りない（未検証）');
for (const x of [KID, MOM, NEIGH]) { x.species = 'human'; x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.isRebel = false; x.forage = null; x.homeward = null; x.cycleState = 'home'; x.basePlan = null; x.provision = null; x.job = null; x.task = null; x.humanAutonomy = 0.9; x.saltLevel = 0; x.wealth = 0; x.spatial.trapped = null as never; }
const baseEnv = computeEnvClocks(state);
const env = (r: number) => ({ ...baseEnv, rhythmProgress: r });
const base = newDwelling(state, MOM, 0.5, 0.47);
const DAY = 0.4, EVE = 0.7, NIGHT = 0.9;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

function setup(ratio: number, x: number, y: number, independent = false): void {
  KID.age = Math.floor(KID.maxAge * ratio);
  KID.independent = independent; KID.motherId = MOM.id; KID.fatherId = -1; KID.job = null; KID.task = null; KID.workRound = null;
  KID.energy = 80; KID.satiety = 80; KID.vx = 0; KID.vy = 0;
  moveIn(KID, base); moveIn(MOM, base);
  KID.x = x; KID.y = y; MOM.x = 0.9; MOM.y = 0.9; NEIGH.x = 0.05; NEIGH.y = 0.05;
  state.agents = [KID, MOM, NEIGH] as typeof state.agents;
  state.agentGrid = null;
}
const stays = (t: { x: number; y: number }): boolean => t.x === KID.x && t.y === KID.y;

// 1・2
for (const [label, x, y] of [['拠点（0.5, 0.47）', 0.5, 0.47], ['拠点から約 3.5km 離れた所（0.2, 0.7）', 0.2, 0.7]] as const) {
  for (const [rn, r] of [['昼', DAY], ['夕べ', EVE], ['夜', NIGHT]] as const) {
    setup(0.04, x, y);
    const p0 = { x: KID.x, y: KID.y };
    const t = decideAgentTarget(KID, env(r), state, rng);
    out.push(`${label === '拠点（0.5, 0.47）' ? '1' : '2'}. 働けない子（寿命の4%）が ${label} にいる ${rn}：目標 (${t.x.toFixed(3)}, ${t.y.toFixed(3)}) は本人の位置 (${p0.x}, ${p0.y}) と同じ、座標は動いていない、意図「${KID.intent}」 ${ok(stays(t) && KID.x === p0.x && KID.y === p0.y)}`);
  }
}
// 3
for (const [label, ratio, indep] of [['働ける力が出た独り立ち前の子（寿命の10%）', 0.10, false], ['独り立ち済みの大人（寿命の30%）', 0.30, true]] as const) {
  const res: string[] = [];
  let all = true;
  for (const [rn, r] of [['昼', DAY], ['夜', NIGHT]] as const) {
    setup(ratio, 0.2, 0.7, indep);
    const t = decideAgentTarget(KID, env(r), state, rng);
    const away = !stays(t);
    all = all && away;
    res.push(`${rn}：目標 (${t.x.toFixed(3)}, ${t.y.toFixed(3)}) 本人の位置と${away ? '違う（既存の受け皿へ）' : '同じ'}`);
  }
  out.push(`3. ${label}：${res.join('・')} ${ok(all)}`);
}
// 4
setup(0.04, 0.2, 0.7);
KID.energy = 20;
const t4 = decideAgentTarget(KID, env(DAY), state, rng);
out.push(`4. 働けない子の体力が 35 未満（身体・環境が先に決める経路）：目標 (${t4.x.toFixed(3)}, ${t4.y.toFixed(3)}) 意図「${KID.intent}」 は今いる場所（遠い行き先へ向かわない） ${ok(stays(t4))}`);
// 5（拍ごとの相互作用は歩みを置くだけ。座標は動作の移動が動かすので、拍1つ分ずつ歩かせる）
const nudge = (neighM: number): { stayed: boolean; movedM: number } => {
  setup(0.04, 0.3, 0.5);
  NEIGH.x = 0.3 + neighM / state.scale.sizeM; NEIGH.y = 0.5;
  const tt = decideAgentTarget(KID, env(DAY), state, rng);
  const p1 = { x: KID.x, y: KID.y };
  const stayed = stays(tt);
  beginReactions(state);
  for (let i = 0; i < 5; i++) {
    applyAgentInteractionsAndMovement(KID, { x: KID.x, y: KID.y }, env(DAY), state, rng);
    moveOneBeat(state, KID);
  }
  return { stayed, movedM: dist(KID, p1) * state.scale.sizeM };
};
const near5 = nudge(12);
const alone5 = nudge(2000);
out.push(`5. 留まる目標（目標＝本人の位置）で、約 12m（間合いの内）に人がいる：5 拍後の位置の変化 ${near5.movedM.toFixed(1)}m、約 2000m なら ${alone5.movedM.toFixed(1)}m（既存の通常移動の間合い・W の接近が働く＝座標を固定していない）${ok(near5.stayed && near5.movedM > 0 && alone5.movedM === 0)}`);
// 6
setup(0.04, 0.2, 0.7);
const snap = state.agents.map((x) => [x.x, x.y] as const);
processFamilies(state, env(NIGHT) as never);
out.push(`6. 家族処理で座標の変わった個体 ${state.agents.filter((x, i) => x.x !== snap[i][0] || x.y !== snap[i][1]).length}人 ${ok(state.agents.every((x, i) => x.x === snap[i][0] && x.y === snap[i][1]))}`);

console.log('# 働けない子の留まりの構造確認（強制した状態。実走の事例ではない）');
for (const l of out) console.log(l);
