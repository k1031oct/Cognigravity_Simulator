/**
 * 関係値の正の入口と W の非対称な関係の場面検証（docs/necessities-commerce-spec-2026-12-11.md 4章）
 *
 * - 非対称の重み：同じ軸どうしは0、能力第一は継承第一に寄り財力第一から離れる、負の軸どうしでは符号が反転する
 * - 会話で聞いた側の記憶に話し手・近似率・重みが残り、関係値はその集計。正なら W が寄り、負なら離れる
 * - 聞き直せば強まり、思い出さなければ薄れて消える。器から押し出されれば消える。亡くなった書き手の記録でも関係は続く
 * - 領域どうしの関係へ、住人の記憶の集計が下から積まれる
 * - 同じ場面は同じ結果になる（決定性）
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { asymmetricInfluence, memoryDrift, noteContact, pruneContacts, relationTo } from '../src/engine/Relations';
import { recordCue } from '../src/engine/WInference';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import type { CognitionVector } from '../src/models/types';
import { runBeats } from './timescale/clock';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function person(state: SimulationWorldState, rng: SeededRandom, w: CognitionVector): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', 0.5, 0.5, state, rng);
  a.w = [...w] as CognitionVector;
  state.agents.push(a);
  return a;
}

function scenario(seed: number): { text: string; key: string } {
  const state = createInitialWorldState(seed);
  state.agents = [];
  const rng = new SeededRandom(seed);
  const W1: CognitionVector = [0.8, 0, 0, 0];
  const W3: CognitionVector = [0, 0, 0.8, 0];
  const W4: CognitionVector = [0, 0, 0, 0.8];
  assert(asymmetricInfluence(W1, W1) === 0, '同じ軸どうしの重みが0ではありません');
  assert(asymmetricInfluence(W1, W4) > 0 && asymmetricInfluence(W1, W3) < 0, '能力第一が継承第一に寄り、財力第一から離れません');
  assert(asymmetricInfluence(W4, W3) > 0, '継承第一の財力第一への重みが正ではありません（W4→W3 のポジティブ化）');
  const negW1: CognitionVector = [-0.8, 0, 0, 0];
  assert(Math.sign(asymmetricInfluence(negW1, W4)) === -Math.sign(asymmetricInfluence(W1, W4)), '負の軸で符号が反転しません');

  // 会話：能力第一の聞き手が、継承第一の話し手から聞く（正）と、財力第一の話し手から聞く（負）
  const listener = person(state, rng, [0.6, 0.1, 0.1, 0.3]);
  const heir = person(state, rng, [0.1, 0.1, 0.1, 0.8]);
  const rich = person(state, rng, [0.1, 0.1, 0.8, 0.1]);
  const w0 = [...listener.w];
  noteContact(state, listener, heir.id, recordCue(heir.w), 'talk', true);
  const towardHeir = Math.abs(listener.w[3] - heir.w[3]) < Math.abs(w0[3] - heir.w[3]);
  noteContact(state, listener, rich.id, recordCue(rich.w), 'talk', true);
  const rHeir = relationTo(state, listener, heir.id);
  const rRich = relationTo(state, listener, rich.id);
  assert(rHeir > 0 && rRich < 0, `関係値の正負が非対称の重みに合いません（継承 ${rHeir.toFixed(3)}・財力 ${rRich.toFixed(3)}）`);
  assert(towardHeir, '正の接触で W が話し手へ寄りません');
  const c = listener.contacts.find((x) => x.fromId === heir.id)!;
  assert(c.s > 0 && c.s <= 1 && c.via === 'talk', '記憶に近似率と受け取り方が残っていません');
  // 聞き直すと強まり、思い出さなければ薄れて消える
  noteContact(state, listener, heir.id, recordCue(heir.w), 'talk', true);
  const again = relationTo(state, listener, heir.id);
  assert(again > rHeir, '聞き直しても関係が強まりません');
  state.tick += 1200;
  const faded = relationTo(state, listener, heir.id);
  assert(faded < again * 0.3, '思い出さないのに関係が薄れません');
  state.tick = 4009;
  pruneContacts(state);
  assert(listener.contacts.length === 0 && state.relationStats.faded >= 2, '薄れきった記憶が消えません');

  // 器は8人分：9人目で、いちばん薄れた記憶が押し出される
  for (let k = 0; k < 9; k++) {
    const sp = person(state, rng, [0.1, 0.1, 0.1, 0.7]);
    state.tick += 5;
    noteContact(state, listener, sp.id, recordCue(sp.w), 'talk', true);
  }
  assert(listener.contacts.length === 8 && state.relationStats.evicted === 1, '器から記憶が押し出されません');

  // 亡くなった書き手の記録を読んでも、関係は続く
  const reader = person(state, rng, [0.6, 0.1, 0.1, 0.3]);
  noteContact(state, reader, 99999, recordCue([0.1, 0.1, 0.1, 0.8]), 'record', false);
  assert(relationTo(state, reader, 99999) > 0 && state.relationStats.fromDead === 1, '亡くなった書き手の記録で関係が残りません');

  // 領域どうしの関係へ下から積む：A の住人が B の住人から良い話を聞いていれば正
  const A = [person(state, rng, [0.6, 0.1, 0.1, 0.3]), person(state, rng, [0.5, 0.1, 0.1, 0.4])];
  const B = [person(state, rng, [0.1, 0.1, 0.1, 0.8])];
  for (const x of A) noteContact(state, x, B[0].id, recordCue(B[0].w), 'talk', true);
  const drift = memoryDrift(state, A, B);
  assert(drift > 0, '住人の記憶の集計が領域どうしの関係へ積まれません');
  const rs = state.relationStats;
  return {
    text: `継承第一から聞いた能力第一の人の関係 ${rHeir.toFixed(3)}（聞き直して ${again.toFixed(3)}、1200tick 後 ${faded.toFixed(3)}）・財力第一からは ${rRich.toFixed(3)}、正${rs.positive}／負${rs.negative}、押し出し${rs.evicted}・薄れ${rs.faded}、領域へ下から ${drift.toFixed(3)}`,
    key: `${rHeir.toFixed(9)}|${rRich.toFixed(9)}|${listener.w.map((v) => v.toFixed(9)).join(',')}|${drift.toFixed(9)}`,
  };
}

export function runRelationVerification(): void {
  const a = scenario(5);
  const b = scenario(5);
  assert(a.key === b.key, '同じ場面で関係値が食い違います（決定性）');
  // 自然の実行で、会話の受け手の記憶に話し手が残っている
  const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 4242);
  runBeats(engine, 1200);
  const st = engine.getState();
  const held = st.agents.reduce((s, x) => s + x.contacts.length, 0);
  assert(st.relationStats.talk > 0 && held > 0, '会話の受け手の記憶に話し手が残りません');
  console.log(`[OK] 関係値の正の入口と W の非対称：${a.text}。自然の実行 1200tick で会話の接触 ${st.relationStats.talk}・正の割合 ${((100 * st.relationStats.positive) / Math.max(1, st.relationStats.positive + st.relationStats.negative)).toFixed(0)}%。決定性 OK`);
}
