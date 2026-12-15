/**
 * 社会の者の脅威反応の構造確認（知覚の経路）。**実走の事例ではない**（状態・位置・記憶を強制する）。
 * 実際の processThreats（ThreatReaction）と processSociety を通す。
 * 使い方: npx tsx scripts/emergence/threatPerceptionStructureCheck.ts
 *  1. 見えている脅威（既存の見える距離 threatSee の内）には、逃げる・向かうで反応する（歩幅の内）
 *  2. 見えていない脅威（見える距離の外）と、場所の記録がない噂（使えない記憶・古い記憶・記憶なし）には、方向反応しない。獣を避けると決めただけの人にも向きは作らない
 *  3. 記憶に残る場所だけへ向かう（防衛・狩り）／避ける（逃走）。反応先は記録の座標で、実際の脅威の今の位置ではない
 *  4. 記憶の場所に着いて脅威が見えなくても、今の位置へ追尾しない
 *  5. 見えている脅威と古い記憶が同時にあれば、見えている脅威へ応じる（記憶の場所は現在位置で補正しない）
 *  6. 逃げる一歩：帯の端（y 0.3〜0.7）を越えても既存の歩幅の内。世界の物理境界（0.02〜0.98）だけで切れる
 *  7. 討伐依頼の引き受け手の行き先は、依頼に記された場所のまま（脅威の今の位置へ書き換わらない）
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { processThreats } from '../../src/engine/ThreatSystem';
import { processSociety } from '../../src/engine/SocietySystem';
import { infoDistance } from '../../src/data/informationChannels';
import { SeededRandom } from '../../src/utils/prng';
import type { WorldAgent } from '../../src/models/WorldAgent';
import type { KnownMemory } from '../../src/models/InformationTypes';
import type { ThreatKind } from '../../src/data/threats';

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
for (let i = 0; i < 5; i++) engine.step();
const rng = new SeededRandom(7);
const M = state.scale.sizeM;
const out: string[] = [];
const ok = (c: boolean): string => (c ? '成立' : '【不成立】');
const pool = state.agents.filter((x) => x.species === 'abyssal').sort((p, q) => p.id - q.id);
const [A, B] = pool;
if (!A || !B) throw new Error('個体が足りない（未検証）');
const SEE = infoDistance(state.scale, 'threatSee') * M;
const WARN = infoDistance(state.scale, 'threatWarn') * M;
const ARRIVE = infoDistance(state.scale, 'arrive') * M;
const FLEE_STEP_M = 0.005 * M;

function prep(x: WorldAgent): void {
  x.partnerId = null; x.energy = 80; x.satiety = 80; x.noise = 0; x.etherealness = 0; x.saltLevel = 0; x.wealth = 0;
  x.isRebel = false; x.job = null; x.task = null; x.hasWeapon = false;
  x.knownMemories = {}; x.altMemories = {};
  x.spatial.avoidBeastUntil = -1; x.spatial.raidUntil = -1;
  x.vx = 0; x.vy = 0; x.independent = true;
  x.age = Math.floor(x.maxAge * 0.3);
}
type Who = 'human' | 'highlander' | 'merc' | 'hunter';
function setup(who: Who, x: number, y: number): WorldAgent {
  prep(A); prep(B);
  A.species = who === 'hunter' ? 'abyssal' : who === 'highlander' ? 'highlander' : 'human';
  if (who === 'highlander') A.genesis = 'climbed';
  if (who === 'merc') A.job = 'mercenary';
  if (who === 'hunter') A.satiety = 40;
  A.x = x; A.y = y;
  B.x = 0.95; B.y = 0.95;
  state.agents = [A, B] as typeof state.agents;
  state.agentGrid = null;
  state.threats = [];
  state.quests = [];
  return A;
}
const threat = (id: number, x: number, y: number, kind: ThreatKind = 'salt_eel'): void => {
  state.threats.push({ id, kind, x, y, hp: 30, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: y });
};
function remember(a: WorldAgent, x: number, y: number, o: { fidelity?: number; age?: number; kind?: string; via?: KnownMemory['via'] } = {}): void {
  a.knownMemories.threat = {
    packet: { id: 777, topic: 'threat', subject: 99, x, y, detail: o.kind ?? 'salt_eel', originTick: state.tick - (o.age ?? 0), originId: 0, rootId: 777, corrupted: false },
    fidelity: o.fidelity ?? 1, heardTick: state.tick, via: o.via ?? 'witness',
  };
}
const dist = (a: { x: number; y: number }, x: number, y: number): number => Math.hypot(a.x - x, a.y - y) * M;
const run = (a: WorldAgent): { moved: number; x0: number; y0: number } => {
  const x0 = a.x, y0 = a.y;
  processThreats(state, rng, 0.5, 0);
  return { moved: Math.hypot(a.x - x0, a.y - y0) * M, x0, y0 };
};
// 脅威の種類ごとの動ける高さ（rangeY）の内に置く：塩食いウツボ 0.58〜0.82（cy）、霧狼 0.14〜0.5（wy）
const cx = 0.4, cy = 0.7, wy = 0.2;

// 1. 見えている脅威には反応する（脅威は先に獲物へ寄るので、見える距離の内の 75m に置く。人は 152m（CONTACT）の内の脅威には、動かずその場で打ち合う）
{
  const a = setup('human', cx, cy);
  threat(1, cx, cy + 75 / M);
  const { moved, y0 } = run(a);
  out.push(`1. 人間の大人：見える距離（${SEE.toFixed(0)}m）の内、75m に脅威：逃げた（離れる向き）=${a.y < y0}、動いた距離 ${moved.toFixed(1)}m（既存の歩幅 ${FLEE_STEP_M.toFixed(1)}m） ${ok(a.y < y0 && moved <= FLEE_STEP_M * 1.0001 && moved > 0)}`);
  const m = setup('merc', cx, cy);
  threat(1, cx, cy + 75 / M);
  const hp0 = state.threats[0].hp;
  run(m);
  out.push(`1. 傭兵：75m に脅威：打ち合った（脅威の体力 ${hp0}→${state.threats[0].hp.toFixed(1)}）=${state.threats[0].hp < hp0} ${ok(state.threats[0].hp < hp0)}`);
  const h = setup('hunter', cx, wy);
  threat(1, cx, wy + 75 / M, 'mist_wolf');
  const hh0 = state.threats[0].hp;
  run(h);
  out.push(`1. 飢えた海の民の大人：75m に肉のある脅威：打ち合った（脅威の体力 ${hh0}→${state.threats[0].hp.toFixed(1)}）=${state.threats[0].hp < hh0} ${ok(state.threats[0].hp < hh0)}`);
  const hl = setup('highlander', cx, cy);
  threat(1, cx, cy + 75 / M);
  const rhl = run(hl);
  out.push(`1. 山の民：75m に脅威：逃げた=${hl.y < rhl.y0}、動いた距離 ${rhl.moved.toFixed(1)}m ${ok(hl.y < rhl.y0 && rhl.moved <= FLEE_STEP_M * 1.0001)}`);
}

// 2. 見えていない脅威・場所の記録がない噂には方向反応しない
{
  const cases: { label: string; who: Who; d: number; setup?: (a: WorldAgent) => void; kind?: ThreatKind }[] = [
    { label: '人間の大人・脅威 150m（見える距離の外・記憶なし）', who: 'human', d: 150 },
    { label: '人間の大人・脅威 400m（従来の逃げる半径 488m の内）', who: 'human', d: 400 },
    { label: '獣を避けると決めた人間・脅威 400m（場所の記録なし）', who: 'human', d: 400, setup: (a) => { a.spatial.avoidBeastUntil = state.tick + 100; } },
    { label: '傭兵・脅威 1000m（従来の防衛半径 1830m の内）', who: 'merc', d: 1000 },
    { label: '襲撃を決めた人間・脅威 1000m', who: 'human', d: 1000, setup: (a) => { a.spatial.raidUntil = state.tick + 100; } },
    { label: '飢えた海の民・肉のある脅威 1500m（従来の狩り半径 2135m の内。高さ 0.2 から）', who: 'hunter', d: 1500, kind: 'mist_wolf' },
    { label: '山の民・脅威 300m', who: 'highlander', d: 300 },
  ];
  for (const c of cases) {
    const y = c.who === 'hunter' ? wy : cy;
    const a = setup(c.who, cx, y);
    c.setup?.(a);
    threat(1, cx, y + c.d / M, c.kind);
    const { moved } = run(a);
    out.push(`2. ${c.label}：動いた距離 ${moved.toFixed(3)}m ${ok(moved === 0)}`);
  }
  // 場所の記録がない噂：使えない記憶（確信が足りない）・古びた記憶
  for (const [label, o] of [['確信の足りない記憶（fidelity 0.3）', { fidelity: 0.3 }], ['古びた記憶（原因の出来事から 30 Tick。脅威の記憶の寿命は 24）', { age: 30 }]] as const) {
    for (const who of ['human', 'merc'] as const) {
      const a = setup(who, cx, cy);
      remember(a, cx, cy + 100 / M, o);
      threat(1, cx, cy + 1000 / M);
      const { moved } = run(a);
      out.push(`2. ${who === 'human' ? '人間の大人' : '傭兵'}・${label}（場所は 100m 先）・実際の脅威は 1000m：動いた距離 ${moved.toFixed(3)}m ${ok(moved === 0)}`);
    }
  }
}

// 3. 記憶の場所だけへ向かう／避ける（実際の脅威は別の所）
{
  const a = setup('merc', cx, cy);
  remember(a, cx, cy + 600 / M);
  threat(1, cx, cy - 900 / M); // 実際の脅威は反対側
  const d0 = dist(a, cx, cy + 600 / M);
  const r = run(a);
  const d1 = dist(a, cx, cy + 600 / M);
  out.push(`3. 傭兵・記憶の場所は 600m 先（実際の脅威は反対側 900m）：記憶の場所へ ${d0.toFixed(0)}m→${d1.toFixed(0)}m、動いた距離 ${r.moved.toFixed(1)}m（歩幅 ${(0.006 * M).toFixed(1)}m 以内）、反対側へは動かない（y が増えた=${a.y > r.y0}） ${ok(d1 < d0 && a.y > r.y0 && r.moved <= 0.006 * M * 1.0001)}`);
  const h = setup('hunter', cx, wy);
  remember(h, cx, wy + 1200 / M, { kind: 'mist_wolf' });
  threat(1, cx, wy - 500 / M, 'mist_wolf');
  const hd0 = dist(h, cx, wy + 1200 / M);
  const rh = run(h);
  out.push(`3. 飢えた海の民・記憶の場所は 1200m 先（種類は記録のまま mist_wolf。実際の脅威は反対側）：${hd0.toFixed(0)}m→${dist(h, cx, wy + 1200 / M).toFixed(0)}m、動いた距離 ${rh.moved.toFixed(1)}m ${ok(dist(h, cx, wy + 1200 / M) < hd0 && h.y > rh.y0 && rh.moved <= 0.01 * M * 1.0001)}`);
  const hk = setup('hunter', cx, wy);
  remember(hk, cx, wy + 1200 / M, { kind: 'memory_jelly' });
  const rk = run(hk);
  out.push(`3. 飢えた海の民・記憶の種類が肉のない脅威（memory_jelly）：狩りには向かわない（動いた距離 ${rk.moved.toFixed(3)}m。場所は 1200m 先で噂を行動に使う範囲の外） ${ok(rk.moved === 0)}`);
  const f = setup('human', cx, cy);
  remember(f, cx, cy + 200 / M);
  threat(1, cx, cy - 900 / M); // 実際の脅威は反対側
  const fd0 = dist(f, cx, cy + 200 / M);
  const rf = run(f);
  out.push(`3. 人間の大人・記憶の場所は 200m 先（噂を行動に使う範囲 ${WARN.toFixed(0)}m の内。実際の脅威は反対側 900m）：記憶の場所から ${fd0.toFixed(0)}m→${dist(f, cx, cy + 200 / M).toFixed(0)}m に離れた、動いた距離 ${rf.moved.toFixed(1)}m（歩幅 ${FLEE_STEP_M.toFixed(1)}m） ${ok(dist(f, cx, cy + 200 / M) > fd0 && f.y < rf.y0 && rf.moved <= FLEE_STEP_M * 1.0001)}`);
  const g = setup('human', cx, cy);
  remember(g, cx, cy + 400 / M);
  const rg = run(g);
  out.push(`3. 人間の大人・記憶の場所が噂を行動に使う範囲（${WARN.toFixed(0)}m）の外（400m）：動いた距離 ${rg.moved.toFixed(3)}m ${ok(rg.moved === 0)}`);
  const hl = setup('highlander', cx, cy);
  remember(hl, cx, cy + 150 / M, { via: 'bone_flute' });
  const rhl = run(hl);
  out.push(`3. 山の民・骨笛で聞いた場所が 150m 先：離れる向きへ動いた=${hl.y < rhl.y0}、動いた距離 ${rhl.moved.toFixed(1)}m ${ok(hl.y < rhl.y0 && rhl.moved <= FLEE_STEP_M * 1.0001)}`);
}

// 4. 記憶の場所に着いて見えなくても、今の位置へ追尾しない
{
  const a = setup('merc', cx, cy);
  remember(a, cx, cy + 5 / M);
  threat(1, cx, cy + 400 / M);
  const r = run(a);
  out.push(`4. 傭兵・記憶の場所に着いている（5m。着いたとみなす距離 ${ARRIVE.toFixed(0)}m の内）・実際の脅威は 400m 先：動いた距離 ${r.moved.toFixed(3)}m（追尾しない） ${ok(r.moved === 0)}`);
  const b = setup('merc', cx, cy);
  remember(b, cx, cy + 80 / M);
  threat(1, cx, cy + 80 / M + 300 / M); // 記録の場所から先へ動いた脅威
  let traveled = 0;
  for (let i = 0; i < 40; i++) { const y0 = b.y; processThreats(state, rng, 0.5, 0); traveled += (b.y - y0) * M; }
  out.push(`4. 傭兵・記憶の場所は 80m 先・脅威は記録の場所のさらに 300m 先：40 Tick で進んだ ${traveled.toFixed(1)}m（記録の場所までの 80m で止まる。それ以上は進まない） ${ok(traveled <= 80 + 1e-6 && traveled > 60)}`);
}

// 5. 見えている脅威と古い記憶が同時
{
  const a = setup('human', cx, cy);
  remember(a, cx, cy - 150 / M, { age: 10 });
  threat(1, cx, cy + 50 / M); // 見えている脅威は反対側
  const r = run(a);
  out.push(`5. 人間の大人・記憶の場所は 150m 北、見えている脅威は 50m 南：見えている脅威から離れた（北へ動いた）=${a.y < r.y0}、動いた距離 ${r.moved.toFixed(1)}m ${ok(a.y < r.y0 && r.moved <= FLEE_STEP_M * 1.0001)}`);
}

// 6. 逃げる一歩の範囲：帯の端を越えても歩幅の内、世界の物理境界だけで切れる
{
  const a = setup('human', cx, 0.699);
  threat(1, cx, 0.699 + 30 / M);
  const r = run(a);
  // 脅威は先に寄ってくるので、人は +y と反対（帯の端 0.7 の内側）へ逃げる。帯の端を越える向きは次の設定で確かめる
  const b = setup('human', cx, 0.699);
  threat(2, cx, 0.699 - 60 / M);
  const rb = run(b);
  out.push(`6. 帯の端（y=0.699）の人間の大人が、脅威（y が小さい側 60m）から帯の外（y>0.7）へ向かって逃げる：y ${rb.y0.toFixed(4)}→${b.y.toFixed(4)}、動いた距離 ${rb.moved.toFixed(1)}m（歩幅 ${FLEE_STEP_M.toFixed(1)}m 以内）、帯の端（0.7）を越えた=${b.y > 0.7} ${ok(b.y > 0.7 && rb.moved <= FLEE_STEP_M * 1.0001 && rb.moved > 0)}`);
  void a; void r;
  const w = setup('human', cx, 0.8);
  threat(1, cx, 0.8 - 60 / M);
  const rw = run(w);
  out.push(`6. 帯の外（y=0.8）の人間の大人：座標が帯の中へ飛ばない（y ${rw.y0.toFixed(4)}→${w.y.toFixed(4)}）、動いた距離 ${rw.moved.toFixed(1)}m ${ok(w.y > 0.8 && rw.moved <= FLEE_STEP_M * 1.0001)}`);
  const e = setup('human', cx, 0.9795);
  threat(1, cx, 0.97, 'abyss_wyrm');
  const re = run(e);
  out.push(`6. 世界の端の近く（y=0.9795）で端へ向かって逃げる：y ${re.y0.toFixed(4)}→${e.y.toFixed(4)}（0.98 を越えない＝世界の物理境界だけで切れる）、動いた距離 ${re.moved.toFixed(1)}m ${ok(e.y <= 0.98 + 1e-12 && e.y > 0.9795 && re.moved <= FLEE_STEP_M * 1.0001)}`);
  const c = setup('human', cx, 0.6);
  threat(1, cx, 0.6 + 60 / M);
  const rc = run(c);
  out.push(`6. 帯の中（y=0.6）の人間の大人が帯の中で逃げる：動いた距離 ${rc.moved.toFixed(1)}m（歩幅の内） ${ok(rc.moved <= FLEE_STEP_M * 1.0001 && c.y < 0.6)}`);
}

// 7. 討伐依頼の引き受け手の行き先は依頼に記された場所のまま
{
  const a = setup('merc', cx, cy);
  threat(5, cx, cy + 600 / M);
  a.territoryId = 1; // 領域の住民として扱われるための最小の印（実際の判定は processSociety の isResident）
  const q = {
    id: 9, kind: 'hunt', poster: '構造確認', payer: { kind: 'person', agentId: B.id, escrow: 0 }, boardId: null, territoryId: 1, targetId: 5,
    x: cx, y: cy + 600 / M, reward: 1, slots: 3, takerIds: [a.id], postedTick: state.tick, expiresTick: state.tick + 500, status: 'taken', text: '構造確認',
  } as unknown as (typeof state.quests)[number];
  state.quests = [q];
  a.task = { kind: 'quest', refId: 9, x: q.x, y: q.y, until: state.tick + 500 } as typeof a.task;
  state.threats[0].y = cy + 900 / M; // 脅威が動いた
  const before = { qx: q.x, qy: q.y, tx: a.task!.x, ty: a.task!.y };
  processSociety(state);
  const stayed = q.x === before.qx && q.y === before.qy && a.task !== null && a.task.x === before.tx && a.task.y === before.ty;
  out.push(`7. 討伐依頼（引き受け済み）の脅威が 300m 動いた後の processSociety：依頼の場所・引き受け手の行き先は記されたまま=${stayed}（依頼の状態 ${q.status}） ${ok(stayed)}`);
}

console.log('# 脅威の知覚の構造確認（強制した状態。実走の事例ではない）');
console.log(`- 既存の定義：見える距離（threatSee）${SEE.toFixed(0)}m、噂を行動に使う範囲（threatWarn）${WARN.toFixed(0)}m、着いたとみなす距離（arrive）${ARRIVE.toFixed(0)}m`);
for (const l of out) console.log(l);
