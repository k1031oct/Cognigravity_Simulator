/**
 * 関係記憶の注意（Attention）の構造確認。実走ではなく、状態を強制して直接呼ぶ（第1段階の追加修正）。**実走の事例ではない**。
 * 使い方: npx tsx scripts/emergence/attentionStructureCheck.ts
 * 確認：
 *  1. 最後に見た場所の更新は、deedSee（150m）以内で実際に見えた時だけ（addBondProgress）
 *  2. 注意対象の選び方：蓄積が最大の一人／同値なら最後に見たTickの新しい方／それも同じなら W の引力が大きい方／主を覚えた山の民は主だけ
 *  3. W接近：見えている注意対象が、一般の最強引力の相手より優先される（斥力による間合いは別に残る）
 *  4. 見えていない時は、相手の現在位置ではなく最後に見た場所が行き先の基準になる（海の民の越境先）
 *  5. 帰還中・生理の線以下では、注意より帰還が優先される（越境先・W接近とも）
 *  6. 主を覚えた山の民は、蓄積のより大きい別の相手が見えていても乗り換えない
 *  7. 関係記憶がなければ、越境先は既存の固定式のまま
 *  8. 故郷の周期の海の身体も、接触した相手に注意を向ける（帰還・生理の線が先。山の民の故郷の周期は変わらない。段の順）
 *  9. 最後に見た場所に着いて相手を知覚できなければ、また見るまでそこへ向かわない（記憶は残る。世界に相手がいるかは読まない。越境中の海の民・山の民も同じ）
 * シード1000の Tick5 の個体を借り、位置・W・関係の記録を強制し、state.agents を一時的にその個体だけにして呼ぶ。終わりに全て戻す。
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { moveAgent } from '../../src/models/AgentMotion';
import { beginReactions } from '../../src/engine/ReactionMove';
import { bandAt, levelOf, nearestAtLevel, nearestInBands } from '../../src/models/Geography';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { decideOne, JUDGMENT_STAGES, type JudgeTrace } from '../../src/models/OneJudgment';
import { homeAttentionStage } from '../../src/models/BandStages';
import { feltClimate } from '../../src/engine/space/Perception';
import { SeededRandom } from '../../src/utils/prng';
import { attentionOf } from '../../src/engine/Attention';
import { addBondProgress } from '../../src/engine/MateBonds';
import { wForce } from '../../src/engine/WForces';
import { infoDistance } from '../../src/data/informationChannels';
import { TARGET_PUSH_STOP } from '../../src/models/AgentMotion';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats, ticksPerBeat } from '../timescale/clock';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const sizeM = state.scale.sizeM;
const see = infoDistance(state.scale, 'deedSee');
const causal = (k: string): number => Number((meterOf(state).causal as Record<string, number>)[k] ?? 0);
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const abs = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const hls = state.agents.filter((x) => x.species === 'highlander').sort((p, q) => p.id - q.id);
if (abs.length < 3 || hls.length < 2) throw new Error(`個体が足りない（海${abs.length}・山${hls.length}。未検証）`);
const [A, N1, N2] = abs;
const [H, H2] = hls;
const allAgents = state.agents;
const grid = state.agentGrid;
const env = computeEnvClocks(state);
const rng = new SeededRandom(7);
const tick = state.tick;
type Save = { x: WorldAgent; px: number; py: number; vx: number; vy: number; w: number[]; bw: WorldAgent['bondWith']; ps: number | null; cs: string; hw: unknown; fg: unknown; sat: number; en: number; gen: string; ao: unknown; ax: number; ay: number; as: number; gt: number; lc: unknown; noise: number; ct: WorldAgent['contacts'] };
const saves: Save[] = [A, N1, N2, H, H2].map((x) => ({ x, px: x.x, py: x.y, vx: x.vx, vy: x.vy, w: [...x.w], bw: x.bondWith, ps: x.partnerId, cs: x.cycleState, hw: x.homeward, fg: x.forage, sat: x.satiety, en: x.energy, gen: x.genesis, ao: x.awareOf, ax: x.awareX, ay: x.awareY, as: x.awareSeen, gt: x.genesisTimer, lc: x.lastCyclePhase, noise: x.noise, ct: x.contacts }));
const reset = (x: WorldAgent): void => { x.bondWith = []; x.partnerId = null; x.homeward = null; x.forage = null; x.satiety = 80; x.energy = 80; x.noise = 0; x.vx = 0; x.vy = 0; };
const live = (xs: WorldAgent[]): void => { state.agents = xs as typeof state.agents; state.agentGrid = null; };
const entry = (o: WorldAgent, v: number, seen: number, ox = o.x, oy = o.y) => ({ id: o.id, v, t: tick, x: ox, y: oy, seen });
const tideNow = (x: WorldAgent): 'high_tide' | 'low_tide' => (feltClimate(x, env).tide > 0.52 ? 'high_tide' : 'low_tide');

/** 拍の相互作用（歩みを置く）→ 動作の 1 Tick 分の移動（静止から1回押した速度を見る） */
const interactAndPush = (a: WorldAgent): void => {
  beginReactions(state);
  applyAgentInteractionsAndMovement(a, { x: a.x, y: a.y }, env, state, rng);
  moveAgent(a, state, 1 / ticksPerBeat(state), false);
};

// ── 1. 最後に見た場所の更新は、見える距離以内で実際に見えた時だけ ──
{
  [A, H].forEach(reset);
  H.x = 0.5; H.y = 0.5;
  A.x = 0.5 + (see * sizeM - 20) / sizeM; A.y = 0.5; // 130m
  addBondProgress(state, A, H, 1);
  const e1 = A.bondWith[0];
  const near = e1.seen === tick && e1.x === H.x && e1.y === H.y;
  // 見える距離の外（200m）では、蓄積は足せても最後に見た場所は更新しない
  const oldX = e1.x;
  H.x = 0.5 + 200 / sizeM; // 相手が動いた
  A.x = 0.5;
  state.tick += 3;
  addBondProgress(state, A, H, 1);
  const far = e1.x === oldX && e1.seen === tick;
  state.tick -= 3;
  out.push(`1. 最後に見た場所の更新：130m で蓄積した時は相手の位置とTickを覚えた＝${ok(near)}／200m で蓄積した時は更新しない（前の場所・前のTickのまま）＝${ok(far)}`);
}

// ── 2. 注意対象の選び方 ──
{
  [A, N1, N2, H].forEach(reset);
  // 遠くに置いて見えない状態にする（選び方は蓄積・最後に見たTick・引力だけで決まる）
  for (const [x, dx] of [[A, 0], [N1, 3000], [N2, 3500]] as [WorldAgent, number][]) { x.x = 0.2 + dx / sizeM; x.y = 0.5; }
  live([A, N1, N2]);
  const memoBust = (): void => { state.tick++; };
  // 蓄積が最大の一人
  A.bondWith = [entry(N1, 3, tick), entry(N2, 7, tick)];
  const a1 = attentionOf(state, A);
  // 古いほど薄れる：蓄積の値が大きくても、ずっと前に足した分は今の値が小さい（今の値で比べる）
  memoBust();
  A.bondWith = [{ ...entry(N1, 9, tick), t: tick - 3000 }, entry(N2, 2, tick)];
  const a2 = attentionOf(state, A);
  // 同値：最後に見たTickが新しい方
  memoBust();
  A.bondWith = [entry(N1, 5, tick - 10), entry(N2, 5, tick - 2)];
  const a3 = attentionOf(state, A);
  // 同値・同じTick：W の引力が大きい方
  memoBust();
  A.w = [0.5, 0.5, 0.5, 0]; N1.w = [0.9, 0.9, 0.9, 0]; N2.w = [0.2, 0.2, 0.2, 0];
  A.bondWith = [entry(N1, 5, tick - 2), entry(N2, 5, tick - 2)];
  const p1 = wForce(A.w, N1.w).pull;
  const p2 = wForce(A.w, N2.w).pull;
  const a4 = attentionOf(state, A);
  const expect4 = p1 === p2 ? '（引力が同じ：決められない）' : p1 > p2 ? N1.id : N2.id;
  // 見えている時は見えている相手の今の位置（その場所とTickを最後に見た場所として覚え直す）、見えていない時はその最後に見た場所（相手の今の位置は使わない）
  memoBust();
  N2.x = A.x + 80 / sizeM; N2.y = A.y; // 80m
  A.bondWith = [entry(N2, 5, 1, 0.9, 0.9)];
  const a5 = attentionOf(state, A);
  const seenAt = { x: N2.x, y: N2.y };
  memoBust();
  N2.x = A.x + 400 / sizeM; // 400m 先へ離れた（見えない）
  const a6 = attentionOf(state, A);
  out.push(
    `2. 注意対象の選び方：蓄積3対7→蓄積の大きい#${N2.id}＝${ok(a1?.id === N2.id && a1.kind === 'bond')}／古い9（3000Tick前）対新しい2→今の値の大きい#${N2.id}＝${ok(a2?.id === N2.id)}／同値5・最後に見たTick新しい#${N2.id}＝${ok(a3?.id === N2.id)}／同値・同Tick→引力の大きい方（引力 #${N1.id}=${p1.toFixed(3)} #${N2.id}=${p2.toFixed(3)}、期待 ${expect4}、結果 #${a4?.id}）＝${ok(typeof expect4 === 'string' || a4?.id === expect4)}\n` +
      `   80mで見えている時は相手の今の位置を使い（visible=${a5?.visible}・今の位置と一致=${Math.abs((a5?.x ?? 0) - seenAt.x) < 1e-12}）、その場所を最後に見た場所として覚え直す＝${ok(!!a5?.visible && Math.abs((a5?.x ?? 0) - seenAt.x) < 1e-12)}／その後400m 先へ離れて見えない時は、400m 先の今の位置ではなく80mで見た最後の場所（visible=${a6?.visible}・x=${a6?.x?.toFixed(4)}、今の位置 x=${N2.x.toFixed(4)}）＝${ok(!!a6 && !a6.visible && a6.x === seenAt.x && a6.x !== N2.x)}`
  );
}

// ── 3. W接近：見えている注意対象が、一般の最強引力の相手より優先される ──
{
  [A, N1, N2, H].forEach(reset);
  A.w = [0.5, 0.5, 0.5, 0];
  N1.w = [0.9, 0.9, 0.9, 0];
  N2.w = [0.2, 0.2, 0.2, 0];
  const pStrong = wForce(A.w, N1.w).pull;
  const pWeak = wForce(A.w, N2.w).pull;
  // 判断24 以降、引力・斥力は相手の本物の W ではなく本人の推量（接触の記憶の guessW）で読む（推量なしは引力斥力 0）。
  // A が N1・N2 について、それぞれの W と同じ推量を持つ状態を作る（wGuessForceStructureCheck と同じ形で接触の記憶を直接置く）
  const guessContact = (o: WorldAgent) => ({ fromId: o.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: tick, via: 'talk' as const, guessW: [...o.w] as [number, number, number, number] });
  const moveOnce = (att: boolean): { vx: number; picked: string } => {
    state.tick++;
    A.x = 0.5; A.y = 0.88; A.vx = 0; A.vy = 0;
    // 左 N1（引力が強い）・右 N2（引力が弱い）。どちらも見える距離（150m）の内、間合いの外
    N1.x = A.x - 90 / sizeM; N1.y = A.y; N2.x = A.x + 90 / sizeM; N2.y = A.y;
    N1.vx = N1.vy = N2.vx = N2.vy = 0;
    A.bondWith = att ? [entry(N2, 6, state.tick)] : [];
    A.contacts = [guessContact(N1), guessContact(N2)] as typeof A.contacts;
    A.cycleState = 'home'; A.lastCyclePhase = tideNow(A);
    live([A, N1, N2]);
    const before = causal('attn:接近の相手:海の民:蓄積中の注意対象');
    interactAndPush(A);
    return { vx: A.vx, picked: causal('attn:接近の相手:海の民:蓄積中の注意対象') > before ? '注意対象' : '一般の最強引力' };
  };
  const withAtt = moveOnce(true);
  const without = moveOnce(false);
  out.push(`3. W接近（A は #${N1.id}・#${N2.id} について各々の W と同じ推量を持つ）：推量での引力 #${N1.id}(左)=${pStrong.toFixed(3)} > #${N2.id}(右)=${pWeak.toFixed(3)}。注意対象＝#${N2.id}（蓄積6・90mで見えている）：注意あり vx=${withAtt.vx.toExponential(3)}（右へ＝注意対象へ。${ok(withAtt.vx > 0)}、分類=${withAtt.picked}）／注意なし vx=${without.vx.toExponential(3)}（左へ＝一般の最強引力。${ok(without.vx < 0)}）`);
}

// ── 4. 見えていない時は最後に見た場所（海の民の越境先） ──
// 関係記憶がない時の越境先（2026-12-20 その12 以降）：本人の今いる所から四方で最も近い、越境の帯の段（BodyTerms.awayBandLevel）の所へ
// （2026-12-24 の地理の再構築で y は段ではなくなったので、段の探し方は src の nearestAtLevel を使う）
const awayPoint = (x: WorldAgent): { x: number; y: number } => nearestAtLevel(x.x, x.y, bodyTermsOf(x).awayBandLevel!);
/** 帰還の行き先：本人の今いる所から四方で最も近い、故郷の帯の段（BodyTerms.homeBandLevel）の所 */
const homePoint = (x: WorldAgent): { x: number; y: number } => nearestAtLevel(x.x, x.y, bodyTermsOf(x).homeBandLevel!);
/**
 * 空腹の時の行き先（2026-12-26 判断：帯5へも食べに行く）：記憶（seaEmpty）のない人は四方で最も近い食料帯へ。それが帯5なら帯5の所
 * （押す力の止まる距離の内なら、同じ向きに TARGET_PUSH_STOP 先）、帯6なら従来の故郷の帯の段の所
 */
const hungryPoint = (x: WorldAgent): { x: number; y: number } => {
  const p = nearestInBands(x.x, x.y, [5, 6]);
  if (bandAt(p.x, p.y) !== 5) return homePoint(x);
  const d = Math.hypot(p.x - x.x, p.y - x.y);
  if (d === 0 || d > TARGET_PUSH_STOP) return p;
  return { x: p.x + ((p.x - x.x) / d) * TARGET_PUSH_STOP, y: p.y + ((p.y - x.y) / d) * TARGET_PUSH_STOP };
};
const near2 = (p: { x: number; y: number }, q: { x: number; y: number }): boolean => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;
const excursion = (att: WorldAgent | null, e: ReturnType<typeof entry> | null, opt: { hw?: boolean; sat?: number } = {}): { x: number; y: number } => {
  [A, H].forEach(reset);
  state.tick++;
  A.cycleState = 'excursion'; A.excursionStart = state.tick - 1; A.isRebel = false;
  A.x = 0.5; A.y = 0.5; A.age = 1; A.satiety = opt.sat ?? 80;
  A.lastCyclePhase = tideNow(A);
  if (att && e) A.bondWith = [e];
  if (opt.hw) A.homeward = { start: state.tick - 1, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' } as never;
  live([A, H]);
  return decideAgentTarget(A, env, state, rng);
};
{
  // 相手 H は遠く（1500m）にいて見えない。最後に見た場所は別の所（0.30, 0.52）
  H.x = 0.5 + 1500 / sizeM; H.y = 0.5;
  const far = excursion(H, entry(H, 5, 1, 0.30, 0.52));
  const farOk = far.x === 0.30 && far.y === 0.52;
  // 相手が80mで見えている：相手の今の位置
  H.x = 0.5 + 80 / sizeM; H.y = 0.5;
  const near = excursion(H, entry(H, 5, 1, 0.30, 0.52));
  const nearOk = Math.abs(near.x - H.x) < 1e-12 && Math.abs(near.y - H.y) < 1e-12;
  // 関係記憶がない：既存の固定式
  const none = excursion(null, null);
  const fx = awayPoint(A);
  const noneOk = near2(none, fx) && Math.abs(levelOf(none) - bodyTermsOf(A).awayBandLevel!) < 0.01;
  out.push(`4. 越境先：相手が1500m先で見えない→最後に見た場所 (0.30, 0.52) へ（得た目的地 (${far.x.toFixed(3)}, ${far.y.toFixed(3)})。相手の今の位置 (${(0.5 + 1500 / sizeM).toFixed(3)}, 0.5) は使わない）＝${ok(farOk)}／80mで見えている→相手の今の位置（得た (${near.x.toFixed(3)}, ${near.y.toFixed(3)})）＝${ok(nearOk)}／関係記憶なし→本人の今いる所から帯へ（2026-12-20 その12。以前は固定式）（得た (${none.x.toFixed(3)}, ${none.y.toFixed(3)})・四方で最も近い段 ${bodyTermsOf(A).awayBandLevel} の所 (${fx.x.toFixed(3)}, ${fx.y.toFixed(3)})、得た所の段 ${levelOf(none).toFixed(3)}）＝${ok(noneOk)}`);
  out.push(`   見えていない相手の現在位置を使った件数（測定器）＝${causal('attn:見えていない相手の現在位置を行動に使った')}`);
}

// ── 5. 帰還中・生理の線以下では、注意より帰還が優先される ──
{
  H.x = 0.5 + 80 / sizeM; H.y = 0.5;
  const hw = excursion(H, entry(H, 5, 1, 0.30, 0.52), { hw: true });
  const hwAt = homePoint(A);
  const hwOk = near2(hw, hwAt) && !near2(hw, H);
  const hunger = excursion(H, entry(H, 5, 1, 0.30, 0.52), { sat: 10 }); // HUNGRY_NATIVE（30）未満
  const hungerOk = A.homeward !== null && near2(hunger, hungryPoint(A)) && !near2(hunger, H);
  // W接近：帰還中は接近を抑える（注意対象が見えていても動かない）。帰還中でない同じ配置では右へ動くこと（対照）も見る
  const holdRun = (homing: boolean): { vx: number; held: number; heldAtt: number } => {
    [A, N1, N2].forEach(reset);
    A.w = [0.5, 0.5, 0.5, 0]; N2.w = [0.9, 0.9, 0.9, 0]; N1.w = [0.2, 0.2, 0.2, 0];
    state.tick++;
    A.x = 0.5; A.y = 0.88; N2.x = A.x + 90 / sizeM; N2.y = A.y; N1.x = A.x - 90 / sizeM; N1.y = A.y;
    A.bondWith = [entry(N2, 6, state.tick)]; A.cycleState = 'excursion'; A.lastCyclePhase = tideNow(A);
    A.contacts = [N1, N2].map((o) => ({ fromId: o.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk' as const, guessW: [...o.w] as [number, number, number, number] })) as typeof A.contacts;
    A.homeward = homing ? ({ start: state.tick - 1, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' } as never) : null;
    live([A, N1, N2]);
    const c0 = causal('wbias:接近を抑えた:帰還中');
    const a0 = causal('attn:帰還・生理で注意を抑えた:接近:帰還中');
    interactAndPush(A);
    return { vx: A.vx, held: causal('wbias:接近を抑えた:帰還中') - c0, heldAtt: causal('attn:帰還・生理で注意を抑えた:接近:帰還中') - a0 };
  };
  const held = holdRun(true);
  const free = holdRun(false);
  out.push(`5. 帰還・生理が先：帰還中の越境先＝故郷の海の深み（得た (${hw.x.toFixed(3)}, ${hw.y.toFixed(3)})）で、注意対象のいる所ではない＝${ok(hwOk)}／生理の線以下（食料値10）では帰還に入り、行き先は故郷の海の深み＝${ok(hungerOk)}／帰還中のW接近は抑えられ（接近を抑えた:帰還中 +${held.held}・注意を抑えた:接近 +${held.heldAtt}）、速度は注意対象へ向かわない（vx=${held.vx.toExponential(3)}、右の注意対象 #${N2.id} へなら正。帰還中でなければ vx=${free.vx.toExponential(3)}）＝${ok(held.held > 0 && held.vx <= 1e-12 && free.vx > 0)}`);
}

// ── 6. 主を覚えた山の民は、蓄積の大きい別の相手が見えていても乗り換えない ──
{
  [A, N1, N2, H].forEach(reset);
  H.genesis = 'conscious'; H.genesisTimer = 10; H.partnerId = null;
  H.x = 0.5; H.y = 0.5;
  A.x = 0.5 + 500 / sizeM; A.y = 0.5;       // 主 A は500m先で見えない
  N1.x = 0.5 + 60 / sizeM; N1.y = 0.5;     // 別の海の民 N1 は60mで見えている
  H.awareOf = { kind: 'abyssal', id: A.id }; H.awareX = 0.62; H.awareY = 0.5; H.awareSeen = tick - 4;
  H.bondWith = [entry(N1, 50, tick), entry(A, 1, tick - 4)]; // 別の相手のほうが蓄積がずっと大きい
  state.tick++;
  live([H, A, N1]);
  const att = attentionOf(state, H);
  const t = decideAgentTarget(H, env, state, rng);
  const holdsMaster = att?.id === A.id && att.kind === 'master';
  // 主が見えるようになったら、主の今の位置
  A.x = 0.5 + 70 / sizeM; A.y = 0.5; state.tick++;
  const t2 = decideAgentTarget(H, env, state, rng);
  const att2 = attentionOf(state, H);
  out.push(`6. 主を覚えた山の民：蓄積50の別の海の民 #${N1.id}（60mで見えている）がいても、注意対象は覚えた主 #${A.id}（kind=${att?.kind}）＝${ok(holdsMaster)}／主が見えない時の行き先は主の最後に見た場所 (0.62, 0.5) で #${N1.id} の位置ではない（得た (${t.x.toFixed(3)}, ${t.y.toFixed(3)})）＝${ok(t.x === 0.62 && t.y === 0.5)}／主が70mで見えれば主の今の位置（得た (${t2.x.toFixed(3)}, ${t2.y.toFixed(3)})、visible=${att2?.visible}）＝${ok(Math.abs(t2.x - A.x) < 1e-9 && !!att2?.visible)}`);
  // 場所を覚えた山の民は、見えている注意対象（蓄積が最大の相手）へ。見えていなければ覚えた場所のまま
  H.awareOf = { kind: 'node' }; H.awareX = 0.40; H.awareY = 0.5; state.tick++;
  A.x = 0.5 + 400 / sizeM; // 蓄積は N1 のほうが大きい
  const t3 = decideAgentTarget(H, env, state, rng);
  state.tick++;
  N1.x = 0.5 + 2000 / sizeM; // N1 も見えなくなる
  const t4 = decideAgentTarget(H, env, state, rng);
  out.push(`   場所を覚えた山の民：注意対象 #${N1.id}（蓄積最大）が60mで見えていればその今の位置（得た (${t3.x.toFixed(3)}, ${t3.y.toFixed(3)})・#${N1.id} は (${(0.5 + 60 / sizeM).toFixed(3)}, 0.5)）＝${ok(Math.abs(t3.x - (0.5 + 60 / sizeM)) < 1e-9)}／見えない時は覚えた場所 (0.40, 0.5)（得た (${t4.x.toFixed(3)}, ${t4.y.toFixed(3)})）＝${ok(t4.x === 0.40 && t4.y === 0.5)}`);
}

// ── 8. 故郷の周期の接触した相手への注意 ──
{
  const NEW = '接触した相手への注意（故郷の周期の海の身体）';
  const ctxOf = (x: WorldAgent) => {
    const felt = feltClimate(x, env);
    return { agent: x, env, state, rng, tide: felt.tide, mist: felt.mist, body: bodyTermsOf(x) };
  };
  const decide = (x: WorldAgent): { x: number; y: number; stage: string } => {
    const trace: JudgeTrace = { stage: '', ground: '' };
    const p = decideOne(ctxOf(x), trace);
    return { x: p.x, y: p.y, stage: trace.stage };
  };
  const atHome = (att: WorldAgent | null, e: ReturnType<typeof entry> | null, opt: { hw?: boolean; sat?: number; en?: number } = {}) => {
    [A, H].forEach(reset);
    state.tick++;
    A.cycleState = 'home'; A.isRebel = false;
    A.x = 0.5; A.y = 0.5; A.age = 1; A.satiety = opt.sat ?? 80; A.energy = opt.en ?? 80;
    A.lastCyclePhase = tideNow(A);
    if (att && e) A.bondWith = [e];
    if (opt.hw) A.homeward = { start: state.tick - 1, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' } as never;
    live([A, H]);
    const d = decide(A);
    return { ...d, home: opt.sat === undefined ? homePoint(A) : hungryPoint(A) };
  };
  const toHome = (d: ReturnType<typeof atHome>): boolean => d.stage === '故郷の帯' && near2(d, d.home) && !near2(d, H);
  const got = (d: { x: number; y: number; stage: string }): string => `得た (${d.x.toFixed(3)}, ${d.y.toFixed(3)})・段「${d.stage}」`;
  H.x = 0.5 + 1500 / sizeM; H.y = 0.5;
  const far = atHome(H, entry(H, 5, 1, 0.30, 0.52));
  out.push(`8. 故郷の周期：相手が1500m先で見えない→最後に見た場所 (0.30, 0.52) へ（${got(far)}。相手の今の位置 (${H.x.toFixed(3)}, 0.5) は使わない）＝${ok(far.stage === NEW && far.x === 0.30 && far.y === 0.52)}`);
  H.x = 0.5 + 80 / sizeM; H.y = 0.5;
  const near = atHome(H, entry(H, 5, 1, 0.30, 0.52));
  out.push(`   80mで見えている→相手の今の位置（${got(near)}）＝${ok(near.stage === NEW && Math.abs(near.x - H.x) < 1e-12 && Math.abs(near.y - H.y) < 1e-12)}`);
  const none = atHome(null, null);
  // 2026-12-26 判断：故郷の段の海の身体は、帰還中・生理の線以下でなければ、故郷の帯ではなく生まれつき知る大結晶のそばへ向かう
  const toCrystal = none.stage === '故郷の帯' && near2(none, state.greatCrystal) && !near2(none, H);
  out.push(`   関係記憶なし→故郷の段で大結晶のそばへ（${got(none)}）＝${ok(toCrystal)}`);
  const heldKey = (why: string): string => `attn:帰還・生理で注意を抑えた:故郷の行き先:${why}`;
  for (const [label, opt, why] of [
    ['帰ろうとしている（homeward）', { hw: true }, '潮'],
    ['食料値10', { sat: 10 }, '生理の線（空腹）'],
    ['体力30（40未満）', { en: 30 }, '生理の線（体力低下）'],
  ] as [string, { hw?: boolean; sat?: number; en?: number }, string][]) {
    const heldBefore = causal(heldKey(why));
    const d = atHome(H, entry(H, 5, 1, 0.30, 0.52), opt);
    const held = causal(heldKey(why)) - heldBefore;
    out.push(`   ${label}→注意対象が80mで見えていても故郷の帯へ（${got(d)}・注意を抑えた:故郷の行き先:${why} +${held}）＝${ok(toHome(d) && held === 1)}`);
  }
  // 山の民の故郷の周期：新しい段は行き先を返さず、新しい段を外した時と同じ段・同じ行き先
  const hlRun = (skip: boolean): { x: number; y: number; stage: string; own: unknown } => {
    [A, H].forEach(reset);
    state.tick++;
    H.genesis = 'climbed'; H.age = 1; H.isRebel = false;
    H.cycleState = 'home'; H.x = 0.5; H.y = 0.5; A.x = 0.5 + 80 / sizeM; A.y = 0.5;
    H.lastCyclePhase = tideNow(H);
    H.bondWith = [entry(A, 5, 1, 0.30, 0.52)];
    live([H, A]);
    const own = homeAttentionStage(ctxOf(H));
    const s = JUDGMENT_STAGES.find((x) => x.name === NEW)! as { run: (c: ReturnType<typeof ctxOf>) => unknown };
    const orig = s.run;
    if (skip) s.run = () => null;
    const d = decide(H);
    s.run = orig;
    return { ...d, own };
  };
  const withStage = hlRun(false);
  const skipped = hlRun(true);
  out.push(`   故郷の周期の山の民（形を成した身体・接触の蓄積あり）：新しい段は null（${ok(withStage.own === null)}）／決めた段は「${withStage.stage}」で、新しい段を外した時（「${skipped.stage}」）と同じ段・同じ行き先＝${ok(withStage.stage === skipped.stage && withStage.stage !== NEW && near2(withStage, skipped))}`);
  const names = JUDGMENT_STAGES.map((s) => s.name);
  const i = names.indexOf(NEW);
  out.push(`   段の順：新しい段は「越境中」より後で「故郷の帯」の直前（越境中=${names.indexOf('越境中')}・新しい段=${i}・故郷の帯=${names.indexOf('故郷の帯')}）＝${ok(i >= 0 && names.indexOf('越境中') < i && i === names.indexOf('故郷の帯') - 1)}`);
}

// ── 9. 最後に見た場所に着いて相手がいなければ、そこへ向かうのをやめる ──
{
  const NEW = '接触した相手への注意（故郷の周期の海の身体）';
  const PX = 0.30;
  const PY = 0.52;
  const GAVE = 'attn:注意をやめた:最後に見た場所に着いて相手が見えなかった:';
  /** 記憶と本人の状態は持ち越し、位置だけ置き直して次のティックの判断を1回行う */
  const step = (x: WorldAgent, px: number, py: number, others: WorldAgent[]): { x: number; y: number; stage: string } => {
    state.tick++;
    x.x = px; x.y = py; x.vx = 0; x.vy = 0;
    x.lastCyclePhase = tideNow(x);
    live([x, ...others]);
    const felt = feltClimate(x, env);
    const trace: JudgeTrace = { stage: '', ground: '' };
    const p = decideOne({ agent: x, env, state, rng, tide: felt.tide, mist: felt.mist, body: bodyTermsOf(x) }, trace);
    return { x: p.x, y: p.y, stage: trace.stage };
  };
  const setup = (x: WorldAgent, cycle: 'home' | 'excursion', o: WorldAgent): ReturnType<typeof entry> & { missed?: number } => {
    [A, H, N1].forEach(reset);
    x.cycleState = cycle; x.isRebel = false; x.age = 1;
    if (cycle === 'excursion') x.excursionStart = state.tick;
    const e = entry(o, 5, 1, PX, PY);
    x.bondWith = [e];
    return e;
  };
  const got = (d: { x: number; y: number; stage: string }): string => `得た (${d.x.toFixed(3)}, ${d.y.toFixed(3)})・段「${d.stage}」`;
  const at = (d: { x: number; y: number }, p: { x: number; y: number }): boolean => near2(d, p);
  const place = { x: PX, y: PY };
  const farX = 0.5 + 1500 / sizeM;
  const same = (e: ReturnType<typeof entry>, before: ReturnType<typeof entry>): boolean => e.v === before.v && e.t === before.t && e.x === before.x && e.y === before.y && e.seen === before.seen && e.id === before.id;

  // (a)(b)(c)
  H.x = farX; H.y = 0.5;
  const e = setup(A, 'home', H);
  const before = { ...e };
  const c0 = causal(`${GAVE}abyssal`);
  const a = step(A, PX, PY, [H]);
  const count = causal(`${GAVE}abyssal`) - c0;
  out.push(`9. (a) 最後に見た場所に着いて見えない→故郷の帯へ（${got(a)}・missed=${e.missed}（今のTick ${state.tick}）・記憶は ${A.bondWith.length} 件で v=${e.v} 場所 (${e.x}, ${e.y})・やめた +${count}）＝${ok(a.stage === '故郷の帯' && !at(a, place) && A.bondWith[0] === e && same(e, before) && e.missed === state.tick && count === 1)}`);
  const missedAt = e.missed;
  const b = step(A, 0.5, 0.5, [H]);
  out.push(`   (b) その後また離れても、見えない間はそこへ戻らない（${got(b)}・missed=${e.missed}）＝${ok(b.stage === '故郷の帯' && !at(b, place) && e.missed === missedAt && causal(`${GAVE}abyssal`) - c0 === 1)}`);
  H.x = 0.5 + 80 / sizeM;
  const c1 = step(A, 0.5, 0.5, [H]);
  const clearedOk = e.missed === undefined && !('missed' in e);
  const seenAt = { x: H.x, y: H.y };
  out.push(`   (c) 相手が80mで見える→今の位置へ（${got(c1)}）・missed は消える（${e.missed}）＝${ok(c1.stage === NEW && at(c1, H) && clearedOk)}`);
  H.x = farX + 0.3;
  const c2 = step(A, 0.7, 0.5, [H]);
  out.push(`      その後また見えなくなれば、遠くの新しい最後に見た場所 (${seenAt.x.toFixed(3)}, ${seenAt.y.toFixed(3)}) へ向かう（${got(c2)}）＝${ok(c2.stage === NEW && at(c2, seenAt) && e.missed === undefined)}`);

  // (d) 押す力の止まる距離のすぐ外
  H.x = farX;
  const e4 = setup(A, 'home', H);
  const d = step(A, PX + TARGET_PUSH_STOP * 1.01, PY, [H]);
  out.push(`   (d) 止まる距離 ${(TARGET_PUSH_STOP * sizeM).toFixed(1)}m のすぐ外（${(TARGET_PUSH_STOP * 1.01 * sizeM).toFixed(1)}m）ではまだ向かう（${got(d)}・missed=${e4.missed}）＝${ok(d.stage === NEW && at(d, place) && e4.missed === undefined)}`);

  // (e) 相手が世界にいる（最後に見た場所から150mより遠い）時と、世界にいない時
  const variant = (present: boolean) => {
    H.x = PX + 400 / sizeM; H.y = PY;
    const m = setup(A, 'home', H);
    const others = present ? [H] : [];
    const p = step(A, PX, PY, others);
    const q = step(A, 0.5, 0.5, others);
    return { p, q, missed: m.missed !== undefined };
  };
  const inW = variant(true);
  const gone = variant(false);
  out.push(`   (e) 相手が400m先に実在する時と世界にいない時で同じ判断（実在: ${got(inW.p)}→${got(inW.q)}・missed=${inW.missed}／不在: ${got(gone.p)}→${got(gone.q)}・missed=${gone.missed}）＝${ok(inW.missed && gone.missed && inW.p.stage === gone.p.stage && inW.q.stage === gone.q.stage && at(inW.p, gone.p) && at(inW.q, gone.q))}`);

  // (f) 越境中の海の民（注意の段）と越境中の山の民（NativeWays.bandAim）
  for (const [label, x, o] of [['海の民の越境中', A, H], ['山の民の越境中（bandAim）', H, A]] as [string, WorldAgent, WorldAgent][]) {
    const saved = { g: x.genesis, r: x.ridgeReturnStart, es: x.excursionStart };
    o.x = farX; o.y = 0.5;
    const m = setup(x, 'excursion', o);
    if (x.species === 'highlander') { x.genesis = 'climbed'; x.ridgeReturnStart = -1; }
    const k0 = causal(`${GAVE}${x.species}`);
    const first = step(x, 0.5, 0.5, [o]);
    const arrive = step(x, PX, PY, [o]);
    const later = step(x, 0.5, 0.5, [o]);
    const k = causal(`${GAVE}${x.species}`) - k0;
    out.push(`   (f) ${label}：着く前は最後に見た場所へ（${got(first)}）／着いて見えなければやめる（${got(arrive)}）／離れても戻らない（${got(later)}・missed=${m.missed}・やめた +${k}）＝${ok(at(first, place) && !at(arrive, place) && !at(later, place) && m.missed !== undefined && x.bondWith[0] === m && k === 1)}`);
    x.genesis = saved.g; x.ridgeReturnStart = saved.r; x.excursionStart = saved.es;
  }
}

// 戻す
for (const s of saves) {
  const x = s.x;
  x.x = s.px; x.y = s.py; x.vx = s.vx; x.vy = s.vy; x.w = s.w as typeof x.w; x.bondWith = s.bw; x.partnerId = s.ps; x.cycleState = s.cs as typeof x.cycleState; x.homeward = s.hw as typeof x.homeward; x.forage = s.fg as typeof x.forage;
  x.satiety = s.sat; x.energy = s.en; x.genesis = s.gen as typeof x.genesis; x.awareOf = s.ao as typeof x.awareOf; x.awareX = s.ax; x.awareY = s.ay; x.awareSeen = s.as; x.genesisTimer = s.gt; x.lastCyclePhase = s.lc as typeof x.lastCyclePhase; x.noise = s.noise; x.contacts = s.ct;
}
state.agents = allAgents;
state.agentGrid = grid;
console.log(out.join('\n'));
