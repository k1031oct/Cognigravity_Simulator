/**
 * プレイヤーキャラクターの投入の場面検証（docs/necessities-commerce-spec-2026-12-11.md 8章）
 *
 * - 投入した人は方針の W・職を持ち、年を取らず倒れず、毎日方針に沿った行き先へ向かい続ける（単発の目的ではない）
 * - 方針の行いは、ほかの人の W・恨み・濁り・住まい・締め出しを直接書き換えない（2026-12-29 の決定）
 * - 調停者も初めから言葉は通じず、開拓者は人の住む所から離れて住まいを構える
 * - 方針ごとに NPC との S の平均が違う（W の偏りで組める相手が変わる）
 * - 同じシード・同じ投入は同じ結果になり（決定性）、介入なしのベースラインと同じ指標で比べられる
 */

import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import type { CognitionVector } from '../src/models/types';
import type { Territory } from '../src/models/TerritoryTypes';
import { POLICIES, POLICY_ORDER } from '../src/models/PlayerTypes';
import { insertPlayer, interventionMetrics, processPlayers } from '../src/engine/PlayerCharacters';
import { crossDealBlocked } from '../src/engine/TradeLedger';
import { isPractical } from '../src/engine/Languages';
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { metersToNorm } from '../src/data/worldScale';
import { runBeats } from './timescale/clock';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function npc(state: SimulationWorldState, rng: SeededRandom, x: number, y: number, w: CognitionVector, territoryId: number | null = null): WorldAgent {
  const a = new WorldAgent(state.nextId++, 'human', x, y, state, rng);
  a.x = x;
  a.y = y;
  a.homeX = x;
  a.homeY = y;
  a.w = [...w] as CognitionVector;
  a.territoryId = territoryId;
  a.age = a.maxAge * 0.5;
  state.agents.push(a);
  return a;
}

function toDay(state: SimulationWorldState): void {
  state.tick += FOOD_DAY_TICKS - (state.tick % FOOD_DAY_TICKS) + 23;
  processPlayers(state);
}

function scenes(): string {
  // 方針の行い：1生活日の行いで、周りの人の W・恨み・濁り・住まいがどれも変わらない（伝道者は語る記憶を持たせていないので声も出ない）
  const state = createInitialWorldState(11);
  state.agents = [];
  const rng = new SeededRandom(11);
  const folk = [npc(state, rng, 0.5, 0.45, [0.2, 0.6, 0.1, 0.4]), npc(state, rng, 0.5005, 0.45, [0.1, -0.6, 0.6, -0.4])];
  for (const o of folk) {
    o.grudgeUntil = 1e6;
    o.noise = 50;
  }
  const seen = (): string => JSON.stringify(folk.map((o) => [o.w, o.grudgeUntil, o.noise, o.homeX, o.homeY]));
  const before = seen();
  const ps = (['evangelist', 'mediator', 'guardian', 'pioneer', 'hermit'] as const).map((p) => insertPlayer(state, p, { x: 0.5, y: 0.45 }));
  toDay(state);
  assert(seen() === before, '方針の行いが、周りの人の W・恨み・濁り・住まいを直接書き換えています');
  const ev = ps[0];
  assert(ev.task?.kind === 'player' && ev.job === POLICIES.evangelist.job, '伝道者が方針の行き先と職を持ちません');

  // 守護者：そばにいても、敵意のある地元の締め出しは消えない（締め出しの判断は地元の人のもの）
  const s2 = createInitialWorldState(12);
  s2.agents = [];
  s2.territories = [];
  const rng2 = new SeededRandom(12);
  const mk = (id: number, x: number): Territory => {
    const t = { id, baseName: `検${id}`, tier: 'settlement', x, y: 0.45, radius: 0.1, memberIds: [], foundedTick: 0, peakPop: 0, nationId: null, ruinTick: null, emptyReviews: 0, economy: null, government: null } as unknown as Territory;
    s2.territories.push(t);
    return t;
  };
  const A = mk(1, 0.3);
  const B = mk(2, 0.6);
  const outsider = npc(s2, rng2, 0.6, 0.45, [0, 0, 0.8, 0], A.id);
  outsider.homeX = 0.3;
  const host = npc(s2, rng2, 0.6, 0.45, [0.8, 0, 0, 0], B.id);
  A.memberIds.push(outsider.id);
  B.memberIds.push(host.id);
  let blockedAlone = 0;
  for (let k = 0; k < 40; k++) {
    s2.tick++;
    if (crossDealBlocked(s2, outsider, host, 'food')) blockedAlone++;
  }
  const guard = insertPlayer(s2, 'guardian', { x: 0.6, y: 0.45 });
  guard.x = 0.6;
  guard.y = 0.45;
  guard.w = [0.1, 0.1, 0.8, 0.1];
  let blockedGuarded = 0;
  for (let k = 0; k < 40; k++) {
    s2.tick++;
    if (crossDealBlocked(s2, outsider, host, 'food')) blockedGuarded++;
  }
  assert(blockedAlone > 0 && blockedGuarded > 0, `守護者がそばにいると締め出しが消えています（${blockedAlone}→${blockedGuarded}）`);

  // 調停者は初めから三言語を話せない。開拓者は人の住む所から離れて住まいを構える
  const med = insertPlayer(s2, 'mediator', { x: 0.5, y: 0.45 });
  assert(med.langSkill.every((v) => v === 0) && [1, 2, 3].filter((l) => isPractical(med, l as 1 | 2 | 3)).length === 1, '調停者が初めから母語以外を話せます');
  const pio = insertPlayer(s2, 'pioneer', { x: 0.3, y: 0.45 });
  toDay(s2);
  const dMin = Math.min(...s2.territories.map((t) => Math.hypot(t.x - pio.homeX, t.y - pio.homeY)));
  const far = metersToNorm(s2.scale, 1500);
  assert(dMin >= far, `開拓者が人の住む所から離れて住まいを構えません（${((dMin / far) * 1500).toFixed(0)}m）`);
  return `5方針の1生活日で周りの人の W・恨み・濁り・住まいは変わらず、締め出しは守護者なし ${blockedAlone}/40・あり ${blockedGuarded}/40、調停者の習熟は0から、開拓者は領域から ${((dMin / far) * 1500).toFixed(0)}m に住まい`;
}

/**
 * 方針ごとの NPC との S（信頼の様子）の場面（強制した状態）：8方針を 3km ずつ離して置き、それぞれの 100m に同じ顔ぶれの W の NPC 3人を置いて、
 * 本物の processPlayers を10日分通す
 */
function trustScene(): string {
  const state = createInitialWorldState(12);
  state.agents = [];
  const rng = new SeededRandom(12);
  const ws: CognitionVector[] = [[0.2, 0.6, 0.1, 0.4], [0.6, -0.2, 0.3, 0.1], [-0.3, 0.2, 0.6, -0.2]];
  POLICY_ORDER.forEach((policy, i) => {
    const x = 0.5 + i * metersToNorm(state.scale, 3000);
    const a = insertPlayer(state, policy, { x, y: 0.45 });
    a.x = x;
    a.y = 0.45;
    ws.forEach((w, k) => npc(state, rng, x + metersToNorm(state.scale, 50 + 20 * k), 0.45, w));
  });
  for (let d = 0; d < 10; d++) toDay(state);
  const means = state.players.list.map((rec) => {
    assert(rec.trustDays > 0, `${POLICIES[rec.policy].label}の信頼の標本がありません`);
    return rec.trustSum / rec.trustDays;
  });
  const spread = Math.max(...means) - Math.min(...means);
  assert(spread > 0.05, `方針ごとの NPC との S の平均に差がありません（${spread.toFixed(3)}）`);
  return `置いた NPC との S の平均の幅 ${spread.toFixed(2)}`;
}

function natural(seed: number): { text: string; key: string } {
  const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  runBeats(e, 600);
  const st = e.getState();
  const ids = POLICY_ORDER.map((p, i) => insertPlayer(st, p, { x: 0.15 + i * 0.1, y: 0.45 }).id);
  runBeats(e, 800);
  const s = e.getState();
  const trust: string[] = [];
  for (const rec of s.players.list) {
    const a = s.agents.find((x) => x.id === rec.agentId);
    assert(!!a && rec.endedTick === null, `${POLICIES[rec.policy].label}が去ってしまいました（倒れず方針に沿って行動し続けるはず）`);
    assert(a!.job === POLICIES[rec.policy].job && a!.w.every((v, i) => Math.abs(v - POLICIES[rec.policy].w[i]) < 0.2), `${POLICIES[rec.policy].label}が方針の職や W を保ちません`);
    // 信頼の標本は 1km 以内の人間（プレイヤー以外）が要る。この実行の長さでは人間が生まれないので、要件は trustScene で確かめる
    if (rec.trustDays > 0) trust.push(`${POLICIES[rec.policy].label} ${(rec.trustSum / rec.trustDays).toFixed(2)}`);
  }
  const m = interventionMetrics(s);
  return {
    text: `自然の実行（seed ${seed}、Tick 600 に8方針を投入し800tick）：全員が方針の職と W のまま行動し続け、NPC との S の平均 ${trust.join('・') || '標本なし（NPC の人間がいない）'}、人間 ${m.humans}`,
    key: `${ids.join(',')}|${s.players.list.map((r) => `${r.acts.toFixed(4)}:${r.trustSum.toFixed(6)}`).join('|')}|${m.humans}|${m.trades}`,
  };
}

export function runPlayerVerification(): void {
  const scene = scenes();
  const trustText = trustScene();
  const a = natural(4242);
  const b = natural(4242);
  assert(a.key === b.key, '同じ投入で結果が食い違います（決定性）');
  console.log(`[OK] プレイヤーキャラクターの投入：${scene}。${trustText}。${a.text}。決定性 OK`);
}
