/**
 * 統治が立つまでを区間で確かめる（**自然な実走の事例ではない**。年齢を満たした世界を入口に置く）
 *
 * 長老会は、長老になれる年齢（寿命に対する比。OrganizationSystem の councilOf）の住人がいないと開かれない。
 * 創世の民は年齢0で始まるので、通しの実行では最も早い種族でも数十万拍かかる。そこで入口に「創世の民全員が同じだけ年を重ねた世界」を置き、
 * その先は脅威も人も取り除かず src の時計で自然に進めて、領域・組織・統治が揃うかを見る。
 *  - 足す拍数 N は書かずに、src の見直しが統治を立てる最小の年齢を二分探索して求める
 *  - 入口で変えるのは age だけ（機械的に確かめる）。位置・住まい・記憶・関係・塩貨・拍・乱数はそのまま。領域・組織・共同体・統治は置かない
 *  - 止まったら、最も先まで進んだ領域が止まった条件と、組織の結成を名指しする。条件を1つ外した対照がその名で止まることも確かめる
 *  - 入口は「創世の民全員が N 拍を1人も欠けずに生き延びたこと」の代わりになる。それが成り立つかは別の区間
 *    生き残りの区間（survivalSectionVerification）で、創世からの自然な実走で測る
 * 使い方: npx tsx scripts/governmentChainVerification.ts
 */
import { WorldConfigRepository } from '../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../src/engine/SimulationEngine';
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { WORLD_SCALE, metersToNorm } from '../src/data/worldScale';
import { isResident, reviewTerritories } from '../src/engine/TerritorySystem';
import { reviewOrganizations } from '../src/engine/OrganizationSystem';
import { GOVERNMENT_MIN_POP } from '../src/data/organizations';
import { SETTLEMENT_FOUND_POP, territoryDistance } from '../src/data/territories';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { BEATS_PER_YEAR } from '../src/data/timeScale';
import { stepBeat } from './timescale/clock';

declare const process: { argv: string[] };

/** 既存の検証で使っているシード。1例以上が出口に届けば生きている */
export const SEEDS = [4242, 1000, 1148] as const;
export const CONTROL_SEED = 4242;
const BEATS = 5000;
const CONTROL_BEATS = 300;
/** 組織の見直しの間隔（src の COMMUNITY_REVIEW_INTERVAL） */
const REVIEW = 100;

/** 領域が進んだ段。添字の名は、その段に届かなかったときの条件の名 */
const STOP_NAMES = ['領域', '人数', '年齢（長老になれる住人）', '統治の設置（条件は揃ったが立たない）'] as const;

const newEngine = (seed: number): SimulationEngine => new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
export const ratio = (a: WorldAgent): number => a.age / Math.max(1, a.maxAge);
export const bySpecies = (xs: readonly WorldAgent[]): string => (['highlander', 'abyssal', 'human'] as const).map((s) => `${s} ${xs.filter((a) => a.species === s).length}`).join('・');

/**
 * 統治が立つ最小の整数の年齢。捨て世界に、寿命 maxAge の住人 GOVERNMENT_MIN_POP 人の領域1つ（組織も共同体もなし）を作り、
 * 年齢を替えて src の reviewOrganizations が統治を立てるかを二分探索する
 */
function minCouncilAge(seed: number, maxAge: number): number {
  const state = createInitialWorldState(seed, WORLD_SCALE);
  const rng = new SeededRandom(11);
  const spread = metersToNorm(state.scale, 120);
  for (let i = 0; i < GOVERNMENT_MIN_POP; i++) {
    const a = new WorldAgent(state.nextId++, 'human', 0.5, 0.48, state, rng);
    a.homeX = a.x = 0.5 + Math.cos(i * 2.399) * spread * Math.sqrt((i + 1) / GOVERNMENT_MIN_POP);
    a.homeY = a.y = 0.48 + Math.sin(i * 2.399) * spread * Math.sqrt((i + 1) / GOVERNMENT_MIN_POP);
    a.maxAge = maxAge;
    state.agents.push(a);
  }
  state.communities = [{ id: 1, purpose: 'future_home', type: 'hybrid_nomads', memberIds: state.agents.map((a) => a.id), foundedTick: 0, invited: 0 }];
  state.tick += 25;
  reviewTerritories(state);
  state.communities = [];
  state.tick += 75;
  const t = state.territories[0];
  if (state.territories.length !== 1 || t.memberIds.length !== GOVERNMENT_MIN_POP) throw new Error(`検証失敗: 年齢を探す場面に住人${GOVERNMENT_MIN_POP}人の領域ができません`);

  const stands = (age: number): boolean => {
    for (const a of state.agents) a.age = age;
    t.government = null;
    state.organizations = [];
    state.relations = [];
    reviewOrganizations(state);
    const ok = t.government !== null;
    t.government = null;
    return ok;
  };
  let lo = 0;
  let hi = maxAge;
  if (stands(lo) || !stands(hi)) throw new Error('検証失敗: 年齢を探す場面で、0歳で統治が立つか、寿命の年齢で統治が立ちません');
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (stands(mid)) hi = mid;
    else lo = mid;
  }
  if (!stands(hi) || stands(hi - 1)) throw new Error('検証失敗: 統治が立つ最小の年齢が定まりません');
  return hi;
}

export interface Entrance {
  engine: SimulationEngine;
  state: SimulationWorldState;
  /** 長老になれる年齢の比（N0／最小の寿命） */
  elderRatio: number;
  N0: number;
  N: number;
  minMaxAge: number;
}

/** 創世の世界と、足す拍数 N（年齢はまだ足さない） */
export function prepare(seed: number): Entrance {
  const engine = newEngine(seed);
  const state = engine.getState();
  if (state.agents.length === 0 || state.agents.some((a) => a.age !== 0)) throw new Error('検証失敗: 創世の民の年齢が0ではありません');
  const minMaxAge = Math.min(...state.agents.map((a) => a.maxAge));
  const N0 = minCouncilAge(seed, minMaxAge);
  // 本人の日の区切り（age % FOOD_DAY_TICKS）と世界の拍の位相を、自然に過ごした世界と同じに保つ
  const N = Math.ceil(N0 / FOOD_DAY_TICKS) * FOOD_DAY_TICKS;
  return { engine, state, elderRatio: N0 / minMaxAge, N0, N, minMaxAge };
}

/** 世界と乱数の中身（個体の age を除く） */
function withoutAge(e: Entrance): string {
  return JSON.stringify([e.state, (e.engine as unknown as { rng: unknown }).rng], function (this: unknown, key: string, v: unknown) {
    if (key === 'age' && this instanceof WorldAgent) return undefined;
    return v instanceof Map || v instanceof Set ? [...v] : v;
  });
}

/** 創世の民全員の年齢に同じ N を足し、変わったのが age だけであることを確かめる */
function addAge(e: Entrance): void {
  const before = withoutAge(e);
  const ages = e.state.agents.map((a) => a.age);
  for (const a of e.state.agents) a.age += e.N;
  if (withoutAge(e) !== before || e.state.agents.some((a, i) => a.age - ages[i] !== e.N)) throw new Error('検証失敗: 入口で age 以外が変わっています');
}

/** 入口の世界にすでに在るもの（区間が肩代わりしていないかを読むため） */
function inventory(e: Entrance): string {
  const s = e.state;
  const residents = s.agents.filter(isResident);
  const reach = territoryDistance(s.scale, 'settlementRadius');
  const densest = Math.max(0, ...residents.map((a) => residents.filter((o) => Math.hypot(o.homeX - a.homeX, o.homeY - a.homeY) <= reach).length));
  const elders = residents.filter((a) => ratio(a) >= e.elderRatio);
  return `領域 ${s.territories.length}・組織 ${s.organizations.length}・共同体 ${s.communities.length}・統治 ${s.territories.filter((t) => t.government).length}・塩貨の合計 ${s.agents.reduce((t, a) => t + a.wealth, 0).toFixed(2)}・住人 ${residents.length}人・住まいが集落の半径内に最も集まる人数 ${densest}・長老になれる年齢 ${elders.length}人（${bySpecies(elders)}）`;
}

const ageGates = (s: SimulationWorldState): string => `働ける力がある ${s.agents.filter((a) => a.ageWorkCapacity > 0).length}人・子を持てる年齢 ${s.agents.filter((a) => a.isFertile).length}人`;

interface Outcome {
  ok: boolean;
  /** 止まった条件の名（通れば空） */
  named: string[];
  beats: number;
  detail: string;
}

/** 脅威も人も取り除かず進める。keep があれば、その個体だけを毎拍残す（対照） */
function run(e: Entrance, beats: number, log: (s: string) => void, keep?: Set<WorldAgent>): Outcome {
  const { engine } = e;
  const trim = (): void => {
    if (!keep) return;
    const s = engine.getState();
    s.agents = s.agents.filter((a) => keep.has(a)) as typeof s.agents;
    s.agentGrid = null;
  };
  trim();
  let reached = 0;
  let popAt: number | null = null;
  let orgAt: number | null = null;
  let maxElders = 0;
  let maxEldersInBig = 0;
  let i = 0;
  let ok = false;
  while (i < beats && !ok) {
    stepBeat(engine);
    i++;
    trim();
    const s = engine.getState();
    if (orgAt === null && s.orgStats.founded >= 1) orgAt = i;
    if (s.tick % REVIEW === 0) {
      const byId = new Map(s.agents.filter(isResident).map((a) => [a.id, a]));
      const elders = [...byId.values()].filter((a) => ratio(a) >= e.elderRatio);
      maxElders = Math.max(maxElders, elders.length);
      const rows = s.territories
        .filter((t) => t.ruinTick === null)
        .map((t) => {
          const res = t.memberIds.map((id) => byId.get(id)).filter((a): a is WorldAgent => a !== undefined);
          const old = res.filter((a) => ratio(a) >= e.elderRatio).length;
          // 領主を出せる家（OrganizationSystem の nobleHouse と同じ条件。長がこの領域の住人であること）
          const house = s.organizations.some((o) => o.kind === 'noble_bloodline' && o.territoryId === t.id && o.leaderId !== null && o.memberIds.length >= 4 && res.some((a) => a.id === o.leaderId));
          const popOk = res.length >= GOVERNMENT_MIN_POP;
          const gov = t.government;
          const stage = gov ? 4 : popOk && (old > 0 || house) ? 3 : popOk ? 2 : 1;
          reached = Math.max(reached, stage);
          if (popOk) {
            popAt ??= i;
            maxEldersInBig = Math.max(maxEldersInBig, old);
          }
          const leader = gov && gov.leaderId !== null ? byId.get(gov.leaderId) : undefined;
          return {
            pop: res.length,
            text: `領域${t.id}：住人${res.length}・長老の年齢${old}・貴族の家${house ? 'あり' : 'なし'}・統治${gov ? `${gov.form}（長 ${leader ? `${leader.species}・年齢/寿命 ${ratio(leader).toFixed(4)}` : '不在'}）` : 'なし'}`,
          };
        });
      log(`     ${i}拍：領域${rows.length}・最大の住人${Math.max(0, ...rows.map((r) => r.pop))}・長老の年齢の住人${elders.length}・組織の結成${s.orgStats.founded}・統治${s.orgStats.governments}${rows.length > 0 ? ` ｜ ${rows.map((r) => r.text).join(' ／ ')}` : ''}`);
    }
    ok = s.territoryStats.founded >= 1 && s.orgStats.founded >= 1 && s.orgStats.governments >= 1;
  }
  const s = engine.getState();
  const named: string[] = [];
  if (!ok && reached < 4) named.push(STOP_NAMES[reached]);
  if (!ok && s.orgStats.founded === 0) named.push('組織の結成');
  return {
    ok,
    named,
    beats: i,
    detail: `${i}拍で${ok ? '出口に到達' : `止まっている（${named.join('・')}）`}。領域の創発${s.territoryStats.founded}・組織の結成${s.orgStats.founded}・統治${s.orgStats.governments}。住人${GOVERNMENT_MIN_POP}人以上の領域 ${popAt === null ? 'なし' : `初出 ${popAt}拍（見直しの拍）`}・組織の結成 ${orgAt === null ? 'なし' : `初出 ${orgAt}拍`}。長老の年齢の住人の最大：世界 ${maxElders}人、住人${GOVERNMENT_MIN_POP}人以上の領域の中 ${maxEldersInBig}人`,
  };
}

/** 残す n 人：年齢/寿命の最も大きい人と、その住まいに近い順の n-1 人（同じ領域になりやすいように） */
export function nearestGroup(state: SimulationWorldState, n: number): Set<WorldAgent> {
  const [oldest] = [...state.agents].sort((a, b) => ratio(b) - ratio(a) || a.id - b.id);
  const d = (a: WorldAgent): number => Math.hypot(a.homeX - oldest.homeX, a.homeY - oldest.homeY);
  return new Set([oldest, ...state.agents.filter((a) => a !== oldest).sort((a, b) => d(a) - d(b) || a.id - b.id).slice(0, n - 1)]);
}

export function runGovernmentChainVerification(): string[] {
  const failures: string[] = [];
  const log = (s: string): void => console.log(s);

  log('# 統治の区間（年齢を満たした世界を入口に置く。自然な実走の事例ではない。脅威も人も取り除かず進める）');
  const results: Outcome[] = [];
  for (const seed of SEEDS) {
    const e = prepare(seed);
    log(`  seed ${seed}：創世の民${e.state.agents.length}人（全員0歳）・最小の寿命 ${e.minMaxAge}拍。統治が立つ最小の年齢 N0=${e.N0}拍（年齢/寿命 ${e.elderRatio.toFixed(6)}）、生活日（${FOOD_DAY_TICKS}拍）の倍数に切り上げて N=${e.N}拍`);
    const gatesBefore = ageGates(e.state);
    addAge(e);
    log(`     入口で強制：全員の age に ${e.N} を足す（age 以外の世界と乱数は足す前と一致）`);
    log(`     この入口は「創世の民${e.state.agents.length}人が ${e.N} 拍（${(e.N / BEATS_PER_YEAR).toFixed(2)}年）を1人も欠けずに生き延びたこと」の代わり。これは別に 生き残りの区間（survivalSectionVerification）で測る`);
    log(`     入口の時点：${inventory(e)}`);
    log(`     同時に開くほかの年齢の条件：足す前 ${gatesBefore} → 足した後 ${ageGates(e.state)}`);
    const r = run(e, BEATS, log);
    log(`     - seed ${seed}：${r.detail}`);
    results.push(r);
  }
  const okN = results.filter((r) => r.ok).length;
  const stopped = [...new Set(results.flatMap((r) => r.named))];
  log(`[${okN === 0 ? '止まっている' : '生きている'}] 統治の区間：${okN}/${results.length}例が出口（領域の創発・組織の結成・統治が揃う）に到達${stopped.length > 0 ? `。通らなかった例で止まった条件：${stopped.join('・')}` : ''}`);
  if (okN === 0) failures.push(`統治の区間（${stopped.join('・')}）`);

  /** 対照：条件を1つ外すと、その条件の名で止まる */
  const control = (label: string, expected: string, aged: boolean, size?: number): void => {
    const e = prepare(CONTROL_SEED);
    if (aged) addAge(e);
    log(`  対照の入口（${label}）：${inventory(e)}`);
    const r = run(e, CONTROL_BEATS, log, size === undefined ? undefined : nearestGroup(e.state, size));
    const hit = !r.ok && r.named.some((n) => n.startsWith(expected));
    log(`  対照 ${hit ? '成立' : '【不成立】'}　${label} → ${r.detail}（期待「${expected}」）`);
    if (!hit) failures.push(`対照 ${label}`);
  };
  control('年齢を足さない', '年齢', false);
  control(`${GOVERNMENT_MIN_POP - 1}人だけを残す`, '人数', true, GOVERNMENT_MIN_POP - 1);
  control(`${SETTLEMENT_FOUND_POP - 1}人だけを残す`, '領域', true, SETTLEMENT_FOUND_POP - 1);

  if (failures.length === 0) log('[OK] 統治の区間：生きていて、対照は外した条件の名で止まる');
  return failures;
}

if (process.argv[1]?.endsWith('governmentChainVerification.ts')) {
  const failures = runGovernmentChainVerification();
  if (failures.length > 0) throw new Error(`検証失敗: 統治の区間が止まっているか、不成立の対照があります：${failures.join(' ／ ')}`);
}
