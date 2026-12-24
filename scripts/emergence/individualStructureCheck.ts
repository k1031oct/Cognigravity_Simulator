/**
 * 個体モデルの塊の置き換え（2026-12-20 その12）の構造確認。**実走の事例ではない**（位置・霧・潮・持ち物・W を強制する）。
 * 実際の関数（WorldAgent の constructor・decideAgentTarget・applyAgentInteractionsAndMovement・lifestyleShared・applyLifestyleDay）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/individualStructureCheck.ts
 *  P. 世界側の台本・固定式・全域走査・他人の内部読みなしに、出来事がその個体の知覚・記憶・体験・身体だけで進む
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { NATIVE_HOME_LEVEL, WorldAgent } from '../../src/models/WorldAgent';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, bandAt, geographyFor, homeland, homelandAtLevel, homelandX, terrainLevelAt } from '../../src/models/Geography';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { RIDGE_BANDS } from '../../src/engine/NativeMetabolism';
import { agentsChanged, computeEnvClocks } from '../../src/models/WorldState';
import { decideAgentTarget } from '../../src/models/AgentBehavior';
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { applyLifestyleDay } from '../../src/models/LifestyleFeedback';
import { lifestyleShared } from '../../src/engine/SharedActivity';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const fnBody = (s: string, name: string): string => {
  const i = s.indexOf(`function ${name}`);
  if (i < 0) return '';
  const j = s.indexOf('\nfunction ', i + 10);
  const k = s.indexOf('\nexport function ', i + 10);
  const ends = [j, k].filter((x) => x > 0);
  return s.slice(i, ends.length ? Math.min(...ends) : undefined);
};
const m = metersToNorm(state.scale, 1);
const O = { x: 0.5, y: 0.45 };
const env = computeEnvClocks(state);
state.agentGrid = null;
state.space.running = false;
state.threats = [];
const mk = (dxM: number, dyM = 0, species: 'human' | 'highlander' | 'abyssal' = 'human', base = O): WorldAgent => {
  const a = new WorldAgent(state.nextId++, species, base.x + dxM * m, base.y + dyM * m, state, rng);
  a.x = base.x + dxM * m;
  a.y = base.y + dyM * m;
  a.homeX = a.x;
  a.homeY = a.y;
  a.age = Math.floor(a.maxAge * 0.3);
  a.energy = 90;
  a.satiety = 80;
  a.noise = 0;
  a.spatial.mist = 0;
  a.partnerId = null;
  a.contacts = [];
  a.bondWith = [];
  a.task = null;
  a.isMute = false;
  a.isRebel = false;
  a.rebellion = 0;
  return a;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
  state.agentGrid = null;
};

// P0：ソース
{
  const wa = src('src/models/WorldAgent.ts');
  const hb = src('src/models/HumanBehavior.ts');
  const ai = src('src/models/AgentInteraction.ts');
  const lf = src('src/models/LifestyleFeedback.ts');
  const ca = src('src/engine/Carrying.ts');
  // 2026-12-20 decideTarget の種族切替の統合で、山の民・海の民の行き先は BandStages.ts の段へ、人型は NascentBody.ts へ移った
  const hl = src('src/models/BandStages.ts');
  const ay = hl;
  const nh = fnBody(src('src/models/NascentBody.ts'), 'behaveNascentHighlander');
  const c: [string, boolean][] = [
    // 2026-12-20 設計判断項目8：出生時に他人の w[3] を読む式そのものを外した（子は w4 中立 0 で生まれる。engine/Upbringing）
    ['1 出生の w4：出生時に他人の w[3] を読む式（nb.w[3]）がない（項目8で外した）', !/nb\.w\[3\]/.test(wa)],
    ['情報8 母語：1km の内の全員の言葉を知覚の判定なしに足さない（perceivesPerson(state, this, o) を通る）', /perceivesPerson\(state, this, o\)/.test(wa)],
    ['2 住まいの高さ：id で個体ごとにずらす式（id % 4・Math.sin(id)）がない', !/id % 4\)|Math\.sin\(id\)/.test(wa)],
    ['3 分与：親の wealth の 15% を移す式・手袋の自動継承（parentA?.hasGloves）がない', !/wealth \* 0\.15/.test(wa) && !/parentA\?\.hasGloves/.test(wa)],
    ['5 山の民・海の民の行き先：behaveHighlander・behaveAbyssal に agent.id を使う式（agent.id *・agent.id %・Math.sin(agent.id)・tick * 0.02）がない', !/agent\.id \*|agent\.id %|Math\.sin\(agent\.id\)|Math\.cos\(agent\.id\)|tick \* 0\.0/.test(hl + ay) && !/Math\.min\(agent\.id, agent\.partnerId\)/.test(hl)],
    ['6 山の民の帰還：behaveHighlander は canReturnHome・returnFailBoost を読まない（highlanderTideTurn・highlanderReached を通る）', !/canReturnHome|returnFailBoost/.test(hl) && /highlanderTideTurn\(/.test(hl) && /highlanderReached\(/.test(hl)],
    ['7 採掘：canDig は state.shiohakuNodes.length を見ない', !/shiohakuNodes\.length > 0/.test(hb)],
    ['8 人型：behaveNascentHighlander は全結節を回らない（for (const n of state.shiohakuNodes) がなく veinsInSight を通る）', !/for \(const n of state\.shiohakuNodes\)/.test(nh) && /veinsInSight\(state, agent\)/.test(nh)],
    ['9 伴侶の住まい：state.agents.find で伴侶を引いて id の小さいほうの住まいへ行く式がない', !/state\.agents\.find\(\(x\) => x\.id === agent\.partnerId\)/.test(hb) && !/p\.id < agent\.id/.test(hb)],
    ['9 血の周期・夕べの席：agent.id % 5・Math.cos(agent.id * 1.3) の式がない', !/agent\.id % 5|agent\.id \* 1\.3/.test(hb)],
    ['10 鈴守り：lost.y の書き換え・isMute の解除・lost.w の置き直しがない', !/lost\.y = |isMute = false|lost\.w = /.test(hb)],
    ['12 W の伝播：受け手の知覚 perceivesPerson(state, other, agent) を通ってから other.w を書く', /perceivesPerson\(state, other, agent\)/.test(ai) && ai.indexOf('perceivesPerson(state, other, agent)') < ai.indexOf('other.w[k] = clamp')],
    ['13 失語：w[1] = -0.85 の書き換えがない', !/w\[1\] = -0\.85/.test(ai)],
    ['14 活動：applyLifestyleDay は世界の tick で生活日を数えない（agent.age）・HumanBehavior は採掘・市の途中で commerce を掛けない', !/tick \/ FOOD_DAY_TICKS/.test(lf) && /agent\.age \/ FOOD_DAY_TICKS/.test(lf) && !/applyLifestyleDay\(agent, 'commerce'/.test(hb) && !/applyLifestyleDay\(agent, 'tavern'/.test(hb)],
    ['15 原料の買い先：Carrying は相手の職の名（JOB_PRODUCT）で売り手を探さない', !/JOB_PRODUCT/.test(ca)],
  ];
  for (const [k, v] of c) out.push(`P0. ${k} ${ok(v)}`);
}

// P1（1・情報8）：出生。30m の人（w4=0.9）は知覚し、霧の中 600m（半径 0.18 の内）の人（w4=-0.9）は知覚しない
{
  const mom = mk(0, 0, 'human');
  const dad = mk(5, 0, 'human');
  mom.sex = 'female';
  dad.sex = 'male';
  mom.spatial.mist = 0.9;
  const near = mk(30, 0);
  const far = mk(600, 0);
  near.w = [0, 0, 0, 0.9];
  far.w = [0, 0, 0, -0.9];
  mom.w = [0, 0, 0, 0.9];
  dad.w = [0, 0, 0, 0.9];
  const within = 600 * m <= 0.18;
  setWorld([mom, dad, near, far]);

  mom.wealth = 100;
  dad.wealth = 100;
  mom.hasGloves = true;
  const kid = new WorldAgent(state.nextId++, 'human', mom.x, mom.y, state, rng, mom, dad);
  const kidSees = (o: WorldAgent): boolean => perceivesPerson(state, kid, o);
  // 2026-12-20 設計判断項目8：出生時には誰の w4 も読まない・母語も決めない（engine/Upbringing。詳しくは upbringingStructureCheck.ts）
  out.push(`P1（1・情報8→項目8）：母の霧 0.9 の中で生まれた子。30m の人を知覚=${kidSees(near)}・600m（半径 0.18 の内=${within}）の人を知覚=${kidSees(far)}。子の w4=${kid.w[3].toFixed(3)}（期待 0：知覚した3人の 0.9 も読まない）・母語の定着=${kid.tongueSettled}（期待 false）${ok(kid.w[3] === 0 && kid.tongueSettled === false && !kidSees(far))}`);
  out.push(`P3（3）：両親の塩貨 100・母に手袋：子の塩貨=${kid.wealth}・手袋=${kid.hasGloves}・母の塩貨=${mom.wealth}・父の塩貨=${dad.wealth} ${ok(kid.wealth === 0 && !kid.hasGloves && mom.wealth === 100 && dad.wealth === 100)}`);
}

// 海・山の民を登り終えた暮らしに置く
const native = (sp: 'highlander' | 'abyssal', dxM: number, y: number): WorldAgent => {
  const a = mk(dxM, 0, sp, { x: 0.5, y });
  a.genesis = 'climbed';
  a.cycleState = 'home';
  a.etherealness = 0;
  a.strandedCycles = 0;
  return a;
};
const envTide = (t: number) => ({ ...env, tideLevel: t, mistLevel: 0 });

// P5（5）：同じ場所の id の違う山の民2人・海の民2人の越境先は、関係記憶がなければ同じ（本人の今いる所から四方で最も近い越境の段の所へ。2026-12-24 ユーザー判断）
{
  const h1 = native('highlander', 0, 0.45);
  const h2 = native('highlander', 0, 0.45);
  const a1 = native('abyssal', 0, 0.5);
  const a2 = native('abyssal', 0, 0.5);
  for (const h of [h1, h2]) {
    h.cycleState = 'excursion';
    h.lastCyclePhase = 'low_tide';
  }
  for (const a of [a1, a2]) {
    a.cycleState = 'excursion';
    a.lastCyclePhase = 'high_tide';
  }
  setWorld([h1, h2, a1, a2]);
  const t1 = decideAgentTarget(h1, envTide(0.2), state, rng);
  const t2 = decideAgentTarget(h2, envTide(0.2), state, rng);
  const t3 = decideAgentTarget(a1, envTide(0.9), state, rng);
  const t4 = decideAgentTarget(a2, envTide(0.9), state, rng);
  out.push(`P5（5）：山の民 #${h1.id}・#${h2.id} の越境先 (${t1.x.toFixed(3)}, ${t1.y.toFixed(3)})・(${t2.x.toFixed(3)}, ${t2.y.toFixed(3)})、海の民 #${a1.id}・#${a2.id} (${t3.x.toFixed(3)}, ${t3.y.toFixed(3)})・(${t4.x.toFixed(3)}, ${t4.y.toFixed(3)})：id によらず同じ ${ok(t1.x === t2.x && t1.y === t2.y && t3.x === t4.x && t3.y === t4.y)}`);
  // 伴侶のいる山の民：伴侶が見えていればそのそば（以前は 0.32 + (min(id)%5)×0.09, 0.48）
  h1.partnerId = a1.id;
  a1.partnerId = h1.id;
  a1.x = h1.x + 40 * m;
  a1.y = h1.y;
  const tp = decideAgentTarget(h1, envTide(0.2), state, rng);
  out.push(`P5（5）：伴侶のいる山の民：40m 先に見えている伴侶のそば (${tp.x.toFixed(4)}, ${tp.y.toFixed(4)})＝伴侶の今の位置 ${ok(Math.abs(tp.x - a1.x) < 1e-12 && Math.abs(tp.y - a1.y) < 1e-12)}`);
  // P5x：行き先が「四方で最も近い越境の段の所」であることを、src の探索を使わず地形の段の升を総当たりして確かめる。
  // 行き先は隣り合う升の中心の間を段の値で按分した点（Geography.nearestAtLevel）で、升の中心の値が本人と同じ側にしかない円の中には段の線は通らない。
  // 升の中心だけを見るので、許容は升の対角 1つ分（約38m）：本人から「行き先までの距離 − 対角」より近い升の中心は、すべて本人と同じ側
  const diag = Math.hypot(1 / GEO_PER_X, 1 / GEO_PER_Y);
  const lv = geographyFor(state.worldSeed).level;
  const closerCells = (from: { x: number; y: number }, level: number, d: number): number => {
    const r = d - diag;
    if (r <= 0) return 0;
    const side = Math.sign(terrainLevelAt(from.x, from.y) - level);
    let n = 0;
    for (let row = Math.max(0, Math.floor((from.y - r) * GEO_PER_Y)); row <= Math.min(GEO_ROWS - 1, Math.floor((from.y + r) * GEO_PER_Y)); row++)
      for (let col = Math.max(0, Math.floor((from.x - r) * GEO_PER_X)); col <= Math.min(GEO_COLS - 1, Math.floor((from.x + r) * GEO_PER_X)); col++)
        if (Math.hypot((col + 0.5) / GEO_PER_X - from.x, (row + 0.5) / GEO_PER_Y - from.y) < r && Math.sign(lv[row * GEO_COLS + col] - level) !== side) n++;
    return n;
  };
  const h = homeland();
  const starts = [O, { x: h.x + 0.2, y: h.y + 0.3 }, { x: h.x + 0.7, y: h.y + 0.5 }, { x: h.x + 0.4, y: h.y + 0.8 }, { x: 3.2, y: 4.1 }];
  let total = 0, offLevel = 0, closer = 0, movedX = 0, columnRejected = 0, columnTried = 0;
  const lines: string[] = [];
  for (const p of starts)
    for (const sp of ['highlander', 'abyssal'] as const) {
      const a = native(sp, 0, p.y);
      a.x = p.x;
      a.homeX = p.x;
      a.cycleState = 'excursion';
      a.lastCyclePhase = sp === 'highlander' ? 'low_tide' : 'high_tide';
      setWorld([a]);
      const level = bodyTermsOf(a).awayBandLevel!;
      const t = decideAgentTarget(a, envTide(sp === 'highlander' ? 0.2 : 0.9), state, rng);
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      total++;
      if (Math.abs(terrainLevelAt(t.x, t.y) - level) > 1e-5) offLevel++;
      if (closerCells(p, level, d) > 0) closer++;
      if (Math.abs(t.x - p.x) > diag) movedX++;
      lines.push(`${sp} (${p.x.toFixed(2)}, ${p.y.toFixed(2)})→(${t.x.toFixed(3)}, ${t.y.toFixed(3)}) ${(d * state.scale.sizeM).toFixed(0)}m`);
      // 対照：旧い行き先（本人の x の列の中で段をまたぐ最も近い所）は、同じ検査に落ちるはず
      const col = Math.floor(p.x * GEO_PER_X);
      const side = Math.sign(lv[Math.floor(p.y * GEO_PER_Y) * GEO_COLS + col] - level);
      let column = Infinity;
      for (let row = 0; row < GEO_ROWS; row++)
        if (Math.sign(lv[row * GEO_COLS + col] - level) !== side) column = Math.min(column, Math.abs((row + 0.5) / GEO_PER_Y - p.y));
      if (column < Infinity && column - d > diag) {
        columnTried++;
        if (closerCells(p, level, column) > 0) columnRejected++;
      }
    }
  out.push(`P5x（5）：越境先は四方で最も近い越境の段の所：${total} 標本（${lines.join('、')}）。段の外 ${offLevel}・より近い升のある標本 ${closer}・x が本人と違う標本 ${movedX}（対照：x の列の中の行き先が落ちる ${columnRejected}/${columnTried}） ${ok(offLevel === 0 && closer === 0 && movedX > 0 && columnTried > 0 && columnRejected === columnTried)}`);
}

// P6（6）：山の民の帰還は実際に歩いて稜線の帯に入ったかで決まる
{
  const h = native('highlander', 0, 0.46);
  // 潮間帯の段 0.46 の地形へ置く（座標の y はもう段ではないので、始まりの土地の中でその段の所を引く。稜線の帯ではないこと）
  Object.assign(h, homelandAtLevel(homelandX(0.5), 0.46));
  const startBand = bandAt(h.x, h.y);
  h.cycleState = 'excursion';
  h.lastCyclePhase = 'low_tide';
  setWorld([h]);
  h.energy = 5; // 以前の旧判定なら体力で帰れないと残留になる値
  const t1 = decideAgentTarget(h, envTide(0.9), state, rng); // 満ちた
  const s1 = { start: h.ridgeReturnStart >= 0, cs: h.cycleState, level: terrainLevelAt(t1.x, t1.y), band: bandAt(t1.x, t1.y) };
  decideAgentTarget(h, envTide(0.2), state, rng); // 引いた：まだ潮間帯にいる
  const s2 = h.cycleState as string;
  h.x = t1.x; h.y = t1.y; // 行き先の稜線の帯に歩いて入った（位置を強制）
  decideAgentTarget(h, envTide(0.2), state, rng);
  const s3 = { cs: h.cycleState as string, start: h.ridgeReturnStart };
  out.push(`P6（6）：体力5で潮が満ちた：帰り始めた=${s1.start}・状態=${s1.cs}（その場では残留にも帰り着いたにもしない）・出発の帯域=${startBand}・行き先の段=${s1.level.toFixed(3)}・帯域=${s1.band}（稜線）${ok(!RIDGE_BANDS.includes(startBand) && s1.start && s1.cs === 'excursion' && Math.abs(s1.level - NATIVE_HOME_LEVEL.highlander) < 1e-6 && RIDGE_BANDS.includes(s1.band))}／潮が引いた時に潮間帯のまま：${s2} ${ok(s2 === 'stranded')}／稜線の帯に入った：${s3.cs}・帰りの記録=${s3.start} ${ok(s3.cs === 'home' && s3.start === -1)}`);
}

// P8（8）：人型の山の民は、目に入らない結節（2km 先）へは向かわない。目に入る結節（50m）には向かう
{
  const h = mk(0, 0, 'highlander', { x: 0.5, y: 0.6 });
  h.genesis = 'humanoid';
  h.seekSeen = -1;
  setWorld([h]);
  const saved = state.shiohakuNodes;
  state.shiohakuNodes = [{ x: h.x + 2000 * m, y: h.y, value: 20, origin: 'shed', shedBy: -1, born: 0 } as never];
  const t1 = decideAgentTarget(h, env, state, rng);
  state.shiohakuNodes = [{ x: h.x + 50 * m, y: h.y, value: 20, origin: 'shed', shedBy: -1, born: 0 } as never];
  const t2 = decideAgentTarget(h, env, state, rng);
  state.shiohakuNodes = saved;
  out.push(`P8（8）：2km 先の結節だけ：行き先 (${t1.x.toFixed(3)}, ${t1.y.toFixed(3)})（結節 x=${(h.x + 2000 * m).toFixed(3)} ではない）${ok(Math.abs(t1.x - (h.x + 2000 * m)) > 1e-6)}／50m 先の結節：行き先 x=${t2.x.toFixed(4)}（結節 x=${(h.x + 50 * m).toFixed(4)}）${ok(Math.abs(t2.x - (h.x + 50 * m)) < 1e-12)}`);
}

// P9（9）：伴侶のいる人は、伴侶の id が小さくても本人の住まいへ
{
  const p = mk(0, 0);
  const a = mk(400, 0);
  p.homeX = 0.3;
  p.homeY = 0.4;
  a.homeX = 0.6;
  a.homeY = 0.5;
  p.partnerId = a.id;
  a.partnerId = p.id;
  a.provision = null;
  a.satiety = 90;
  setWorld([p, a]);
  const t = decideAgentTarget(a, env, state, rng);
  out.push(`P9（9）：伴侶 #${p.id}（id が小さい）の住まい (0.3, 0.4)、本人 #${a.id} の住まい (0.6, 0.5)：行き先 (${t.x.toFixed(2)}, ${t.y.toFixed(2)}) ${ok(t.x === 0.6 && t.y === 0.5)}`);
}

// P10（10）：鈴守りは迷子を動かさず、失語を解かず、W を置き直さない。迷子が鈴守りを知覚すれば導かれた先を覚え、自分で歩く
{
  const w = mk(0, 0, 'human', { x: 0.5, y: 0.2 });
  const lost = mk(20, 0, 'human', { x: 0.5, y: 0.2 });
  w.job = 'bell_warden' as never;
  lost.isMute = true;
  lost.w = [0.3, -0.85, 0.1, 0.4];
  setWorld([w, lost]);
  const misty = { ...env, mistLevel: 0.9, rhythmProgress: 0.4 };
  const y0 = lost.y;
  decideAgentTarget(w, misty, state, rng);
  const after = { y: lost.y, mute: lost.isMute, w1: lost.w[1], g: lost.guidedTo };
  const t = after.g ? decideAgentTarget(lost, misty, state, rng) : null;
  out.push(`P10（10）：鈴守りが20mの迷子（失語・w2=-0.85）のそばで：迷子の y ${y0.toFixed(3)}→${after.y.toFixed(3)}（動かさない）・失語=${after.mute}・w2=${after.w1}・導かれた先=${after.g ? `(${after.g.x.toFixed(3)}, ${after.g.y.toFixed(3)})・段 ${terrainLevelAt(after.g.x, after.g.y).toFixed(3)}` : 'なし'} ${ok(after.y === y0 && after.mute && after.w1 === -0.85 && !!after.g)}／迷子自身の行き先=${t ? `(${t.x.toFixed(3)}, ${t.y.toFixed(3)})` : 'なし'} ${ok(!!t && !!after.g && t.x === after.g.x && t.y === after.g.y && Math.abs(terrainLevelAt(t.x, t.y) - 0.36) < 1e-6)}`);
}

// P12（12）：W の伝播は受け手が送り手を知覚している時だけ（人間どうし。受け手の霧で知覚が切れる距離を探して置く）
{
  const s = mk(0, 0, 'human', { x: 0.5, y: 0.5 });
  const r = mk(60, 0, 'human', { x: 0.5, y: 0.5 });
  s.w = [0, 0, 0, 0.9];
  r.w = [0.5, 0, 0, 0];
  // 受け手が寄せる先は、受け手本人の接触の記憶にある推量（guessW）。推量が無ければ寄せないので、送り手の W と同じ推量を持たせる（attention 3 と同じ形）
  r.contacts = [{ fromId: s.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [...s.w] }] as typeof r.contacts;
  setWorld([s, r]);
  const k = 1600 / state.scale.sizeM;
  const infl = 0.075 * Math.sqrt(Math.max(0.1, s.scaleFactor)) * k;
  let dM = 20;
  r.spatial.mist = 1;
  while (dM * m < infl * 0.95 && perceivesPerson(state, r, { ...s, x: 0.5, y: 0.5 } as WorldAgent) && (r.x = 0.5 + dM * m) > 0) dM += 5;
  const place = (): void => { s.x = 0.5; s.y = 0.5; r.x = 0.5 + dM * m; r.y = 0.5; s.vx = s.vy = r.vx = r.vy = 0; };
  place();
  const rSees = perceivesPerson(state, r, s);
  const inside = dM * m < infl;
  const w0 = r.w[0];
  applyAgentInteractionsAndMovement(s, { x: s.x, y: s.y }, env, state, rng);
  const moved1 = r.w[0] !== w0;
  place();
  r.spatial.mist = 0;
  const rSees2 = perceivesPerson(state, r, s);
  const w1 = r.w[0];
  applyAgentInteractionsAndMovement(s, { x: s.x, y: s.y }, env, state, rng);
  const moved2 = r.w[0] !== w1;
  out.push(`P12（12）：${dM}m（影響圏 ${(infl / m).toFixed(0)}m の内=${inside}）。受け手の霧 1 で送り手を知覚=${rSees}→受け手の W が動いた=${moved1} ${ok(inside && !rSees && !moved1)}／霧 0 で知覚=${rSees2}→動いた=${moved2} ${ok(rSees2 && moved2)}`);
}

// P13（13）：失語は W を固定値に書き換えない
{
  const a = mk(0, 0, 'human', { x: 0.5, y: 0.2 });
  a.w = [0.1, 0.4, 0.1, 0.1];
  a.spatial.mist = 1;
  setWorld([a]);
  applyAgentInteractionsAndMovement(a, { x: a.x, y: a.y }, { ...env, mistLevel: 1 }, state, rng);
  out.push(`P13（13）：霧の線の向こうの濃霧：失語=${a.isMute}・w2=${a.w[1]}（以前は -0.85）${a.isMute ? ok(a.w[1] !== -0.85) : '（失語の分岐に入らず。未確認）'}`);
  if (!a.isMute) bad++;
}

// P14（14）：活動の W は、その場で誰かを知覚して共にした時だけ。生活日は本人の age
{
  const a = mk(0, 0);
  const place = { x: a.x, y: a.y };
  a.w = [0, 0, 0, 0];
  setWorld([a]);
  const alone = lifestyleShared(state, a, 'commerce', place);
  const wAlone = [...a.w];
  const b = mk(10, 0);
  setWorld([a, b]);
  const shared = lifestyleShared(state, a, 'commerce', place);
  const wShared = [...a.w];
  // 生活日は本人の age：世界の tick を1生活日進めても、本人の age が同じ日なら2度目は掛からない
  state.tick += FOOD_DAY_TICKS;
  const again = applyLifestyleDay(a, 'commerce');
  a.age += FOOD_DAY_TICKS;
  const next = applyLifestyleDay(a, 'commerce');
  out.push(`P14（14）：市に独り：掛かった=${alone}・W=${wAlone.join(',')} ${ok(!alone && wAlone.every((v) => v === 0))}／10m の人を知覚して共に：掛かった=${shared}・w3=${wShared[2].toFixed(3)} ${ok(shared && wShared[2] > 0)}／世界の tick だけ1日進めて再び=${again} ${ok(!again)}・本人の age が1日進んで=${next} ${ok(next)}`);
}

out.push('', '弱さ：15（Carrying の原料の買い先）・9 の伴侶の住まいの覚え（rememberedHomeOf）・14 の夕べの席と酒場の職・抗争（conflictShared）・7 の世界の砂絵・結節の数の欄はソースの確認だけ（強制した状態を作っていない）');
out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
