/**
 * 親から子への手渡し（2026-12-20。設計判断項目7）の構造確認。**実走の事例ではない**（位置・持ち物・課題・親子関係を強制する）。
 * 実際の関数（WorldAgent の constructor、ParentHandOff.parentHandOff・processParentHandOff）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/handOffStructureCheck.ts
 *  H0. ソース：出生時の自動の分与（wealth×0.15・parentA?.hasGloves）がなく、constructor は塩貨0・素手。手渡しは ParentHandOff だけ
 *  H1. 出生：塩貨・手袋を持つ両親から子が生まれても、親の持ち分は動かず、子は塩貨0・素手・手渡しの記録なし
 *  H2. 在場（AT_VENUE_M の内）し知覚している、不足した子へ、親の余りから渡る。保存量が合う。身に着けた手袋は親に残る。記録が両方に残る
 *  H3. 不在（知覚しているが AT_VENUE_M の外）の子へは渡らない。知覚していない子へも渡らない（何も動かない）
 *  H4. 親の確保分を割っては渡らない（手持ちが確保分以下なら渡らない。確保分を超える分だけ渡る）。余りの細工物がなければ手袋は渡らない
 *  H5. 親でない人からは渡らない（子の一覧に入れても、親子関係を確かめて渡さない）
 *  H6. 課題を持たない子（不足が読めない子）へ塩貨は渡らない
 *  H7. 毎ティックの処理（processParentHandOff）が、位相の合う親から在場する子へ渡す
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged } from '../../src/models/WorldState';
import { coinKeepOf, parentHandOff, processParentHandOff } from '../../src/engine/ParentHandOff';
import { CARE_INTERVAL } from '../../src/engine/Exposure';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { isAt, AT_VENUE_M } from '../../src/engine/Venues';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import type { Mission } from '../../src/engine/MissionSystem';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
for (let i = 0; i < 5; i++) engine.step();
const rng = new SeededRandom(7);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const m = metersToNorm(state.scale, 1);
const O = { x: 0.5, y: 0.45 };
state.agentGrid = null;
state.space.running = false;
state.threats = [];
const cnt = (k: string): number => state.familyMeter.counts['手渡し:' + k] ?? 0;
const mk = (dxM: number, sex: 'male' | 'female' | null = null): WorldAgent => {
  const a = new WorldAgent(state.nextId++, 'human', O.x + dxM * m, O.y, state, rng);
  a.x = O.x + dxM * m;
  a.y = O.y;
  a.homeX = a.x;
  a.homeY = a.y;
  a.age = Math.floor(a.maxAge * 0.3);
  a.energy = 90;
  a.satiety = 80;
  a.noise = 0;
  a.spatial.mist = 0;
  a.partnerId = null;
  a.mission = null;
  a.wealth = 0;
  a.hasGloves = false;
  a.larder.wares = 0;
  a.familyNeed = 0;
  a.motherId = -1;
  a.fatherId = -1;
  a.handOffs = [];
  if (sex) a.sex = sex;
  return a;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
  state.agentGrid = null;
};
const buyMission = (target: number): Mission => ({ kind: 'tool', route: 'buy', target, since: state.tick, progress: 0, urgency: 0.5, deadline: state.tick + 10_000 });
const held = (x: WorldAgent): number => x.larder.wares + (x.hasGloves ? 1 : 0);
const snap = (xs: WorldAgent[]): string => JSON.stringify(xs.map((x) => [x.wealth, x.hasGloves, x.larder.wares, x.handOffs.length]));

// H0：ソース
{
  const wa = src('src/models/WorldAgent.ts');
  out.push(`H0. constructor に親の wealth×0.15 の分与・parentA?.hasGloves の複製がない：${ok(!/wealth \* 0\.15/.test(wa) && !/parentA\?\.hasGloves|parentB\?\.hasGloves/.test(wa))}`);
  out.push(`H0. constructor は this.wealth = 0・this.hasGloves = false：${ok(/this\.wealth = 0;/.test(wa) && /this\.hasGloves = false;/.test(wa))}`);
  const files = ['src/engine/SimulationEngine.ts', 'src/models/WorldAgent.ts', 'src/engine/Family.ts', 'src/engine/PopulationCarryingCapacity.ts'];
  const calls = files.filter((f) => /parentHandOff\(|processParentHandOff\(/.test(src(f)));
  out.push(`H0. 手渡しを呼ぶのは SimulationEngine の毎ティックの処理だけ（出生処理・家族処理から呼ばない）：${calls.join('、')} ${ok(calls.length === 1 && calls[0] === 'src/engine/SimulationEngine.ts')}`);
}

// H1：出生
{
  const mom = mk(0, 'female');
  const dad = mk(5, 'male');
  mom.wealth = 40;
  dad.wealth = 30;
  mom.hasGloves = true;
  dad.hasGloves = true;
  dad.larder.wares = 2;
  setWorld([mom, dad]);
  const before = snap([mom, dad]);
  const kid = new WorldAgent(state.nextId++, 'human', mom.x, mom.y, state, rng, mom, dad);
  out.push(`H1. 出生の前後で両親の塩貨・手袋・細工物・記録：${before} → ${snap([mom, dad])} ${ok(before === snap([mom, dad]))}`);
  out.push(`H1. 子：塩貨 ${kid.wealth}、手袋 ${kid.hasGloves}、手渡しの記録 ${kid.handOffs.length} 件 ${ok(kid.wealth === 0 && !kid.hasGloves && kid.handOffs.length === 0)}`);
}

// H2：在場・知覚・不足した子へ、親の余りから
{
  const mom = mk(0, 'female');
  const kid = mk(20);
  kid.motherId = mom.id;
  setWorld([mom, kid]);
  mom.wealth = 50;
  mom.hasGloves = true;
  mom.larder.wares = 2;
  kid.mission = buyMission(6);
  kid.wealth = 1;
  const keep = coinKeepOf(state, mom);
  const seen = perceivesPerson(state, mom, kid);
  const here = isAt(state, kid, mom);
  const w0 = mom.wealth + kid.wealth;
  const g0 = held(mom) + held(kid);
  const n = parentHandOff(state, mom);
  out.push(`H2. 前提：母は子を知覚 ${seen}、子は母から20m（AT_VENUE_M ${AT_VENUE_M}m の内）${here}、母の確保分 ${keep.toFixed(4)}、子の不足 5 ${ok(seen && here && keep < 50 - 5)}`);
  out.push(`H2. 渡した品目 ${n}、母の塩貨 50→${mom.wealth.toFixed(4)}、子 1→${kid.wealth.toFixed(4)}（不足の分だけ） ${ok(n === 2 && Math.abs(mom.wealth - 45) < 1e-9 && Math.abs(kid.wealth - 6) < 1e-9)}`);
  out.push(`H2. 塩貨の保存（母＋子）${w0}→${(mom.wealth + kid.wealth).toFixed(6)} ${ok(Math.abs(w0 - mom.wealth - kid.wealth) < 1e-9)}`);
  out.push(`H2. 手袋：母の細工物 2→${mom.larder.wares}、母の着けた手袋 ${mom.hasGloves}（手放さない）、子の手袋 ${kid.hasGloves}、手袋の数（母＋子）${g0}→${held(mom) + held(kid)} ${ok(mom.larder.wares === 1 && mom.hasGloves && kid.hasGloves && g0 === held(mom) + held(kid))}`);
  out.push(`H2. 記録：母 ${JSON.stringify(mom.handOffs.map((r) => [r.fromId === mom.id, r.toId === kid.id, r.goods, r.amount]))}、子 ${kid.handOffs.length} 件 ${ok(mom.handOffs.length === 2 && kid.handOffs.length === 2 && mom.handOffs.every((r) => r.tick === state.tick && r.fromId === mom.id && r.toId === kid.id))}`);
  const again = parentHandOff(state, mom);
  out.push(`H2. 不足が満ちた後にもう一度見ても渡らない：${again} 件 ${ok(again === 0)}`);
}

// H3：不在・知覚外
{
  const mom = mk(0, 'female');
  const near = mk(150);
  const far = mk(6000);
  near.motherId = mom.id;
  far.motherId = mom.id;
  setWorld([mom, near, far]);
  mom.wealth = 50;
  mom.larder.wares = 3;
  near.mission = buyMission(5);
  far.mission = buyMission(5);
  const seenNear = perceivesPerson(state, mom, near);
  const seenFar = perceivesPerson(state, mom, far);
  const a0 = cnt('不在:塩貨（子が AT_VENUE_M の外。渡らない）');
  const u0 = cnt('知覚外:親が子を知覚していない（不足は読まない。渡らない）');
  const before = snap([mom, near, far]);
  const n = parentHandOff(state, mom);
  out.push(`H3. 前提：150m の子を知覚 ${seenNear}・在場 ${isAt(state, near, mom)}、6km の子を知覚 ${seenFar} ${ok(seenNear && !isAt(state, near, mom) && !seenFar)}`);
  out.push(`H3. 渡った品目 ${n}、持ち分と記録 ${before} → ${snap([mom, near, far])} ${ok(n === 0 && before === snap([mom, near, far]))}`);
  out.push(`H3. 数えた：不在（塩貨）+${cnt('不在:塩貨（子が AT_VENUE_M の外。渡らない）') - a0}、知覚外 +${cnt('知覚外:親が子を知覚していない（不足は読まない。渡らない）') - u0} ${ok(cnt('不在:塩貨（子が AT_VENUE_M の外。渡らない）') - a0 === 1 && cnt('知覚外:親が子を知覚していない（不足は読まない。渡らない）') - u0 === 1)}`);
}

// H4：確保分を割らない
{
  const mom = mk(0, 'female');
  const kid = mk(20);
  kid.motherId = mom.id;
  setWorld([mom, kid]);
  mom.mission = buyMission(8);
  mom.familyNeed = 0.5;
  const keep = coinKeepOf(state, mom);
  mom.wealth = keep; // 手持ちがちょうど確保分
  mom.hasGloves = true; // 着けた手袋だけ（余りの細工物なし）
  kid.mission = buyMission(10);
  const before = snap([mom, kid]);
  const n = parentHandOff(state, mom);
  out.push(`H4. 母の確保分 ${keep.toFixed(4)}（課題の目標 8＋本人と扶養分の食費の蓄え）。手持ち＝確保分・着けた手袋だけ：渡った ${n}、${before} → ${snap([mom, kid])} ${ok(n === 0 && before === snap([mom, kid]) && mom.hasGloves)}`);
  mom.wealth = keep + 3;
  const n2 = parentHandOff(state, mom);
  out.push(`H4. 手持ち＝確保分＋3：渡った塩貨 ${kid.wealth.toFixed(4)}（3 だけ）、母に残る ${mom.wealth.toFixed(4)}（＝確保分）、着けた手袋は母に残る ${mom.hasGloves} ${ok(n2 === 1 && Math.abs(kid.wealth - 3) < 1e-9 && Math.abs(mom.wealth - keep) < 1e-9 && mom.hasGloves && !kid.hasGloves)}`);
}

// H5：親でない人からは渡らない
{
  const stranger = mk(0, 'female');
  const kid = mk(20);
  kid.motherId = -1;
  setWorld([stranger, kid]);
  stranger.wealth = 80;
  stranger.larder.wares = 3;
  kid.mission = buyMission(5);
  const before = snap([stranger, kid]);
  const n = parentHandOff(state, stranger, [kid]);
  const n2 = parentHandOff(state, stranger);
  out.push(`H5. 親でない人の一覧に子を入れて呼んでも・既定の一覧（本人の子なし）でも：渡った ${n}／${n2}、${before} → ${snap([stranger, kid])} ${ok(n === 0 && n2 === 0 && before === snap([stranger, kid]))}`);
}

// H6：課題を持たない子へ塩貨は渡らない
{
  const mom = mk(0, 'female');
  const kid = mk(20);
  kid.motherId = mom.id;
  kid.hasGloves = true;
  setWorld([mom, kid]);
  mom.wealth = 80;
  const before = snap([mom, kid]);
  const n = parentHandOff(state, mom);
  out.push(`H6. 課題なし・手袋ありの子：渡った ${n}、${before} → ${snap([mom, kid])} ${ok(n === 0 && before === snap([mom, kid]))}`);
}

// H7：毎ティックの処理
{
  const dad = mk(0, 'male');
  const kid = mk(20);
  kid.fatherId = dad.id;
  setWorld([dad, kid]);
  dad.wealth = 60;
  kid.mission = buyMission(4);
  const tick0 = state.tick;
  state.tick = tick0 - (tick0 % CARE_INTERVAL) + (dad.id % CARE_INTERVAL) + CARE_INTERVAL;
  processParentHandOff(state);
  out.push(`H7. 位相の合うティックの processParentHandOff：子の塩貨 0→${kid.wealth.toFixed(4)}、父 60→${dad.wealth.toFixed(4)} ${ok(Math.abs(kid.wealth - 4) < 1e-9 && Math.abs(dad.wealth - 56) < 1e-9)}`);
  state.tick += 1;
  const w = kid.wealth;
  kid.mission = buyMission(10);
  processParentHandOff(state);
  out.push(`H7. 位相の合わないティック：子の塩貨 ${w.toFixed(4)}→${kid.wealth.toFixed(4)}（動かない） ${ok(kid.wealth === w)}`);
  state.tick = tick0;
}

console.log(out.join('\n'));
console.log(bad === 0 ? '\n全項目 成立' : `\n不成立 ${bad} 件`);
if (bad > 0) process.exitCode = 1;
