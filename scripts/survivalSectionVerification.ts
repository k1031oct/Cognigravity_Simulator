/**
 * 生き残りの区間：創世の世界を何も強制せず自然に進め、最も早い種族の創世の民が長老の年齢に届く時点まで人と領域が残るかを測る
 *
 * 統治の区間（governmentChainVerification）の入口は創世の民全員の年齢に N 拍を足す。これは、その間に誰も亡くならないことを黙って置いている。
 * ここではそれを創世から測る。N まで通しで走り切るには1例あたり十数時間以上かかるので、不通過は確定した拍で打ち切る。
 *  - 入口は prepare(seed) の世界そのまま。elderRatio・N0・N は prepare が src から求めた値だけを使う
 *  - 最も早い種族 ＝ 寿命が最小の創世の民の種族。その種族の創世の民全員を見る
 *  - 判定の時点 ＝ その中の生きている住人の年齢/寿命が初めて elderRatio 以上になった拍。そこで住人 GOVERNMENT_MIN_POP 人以上の領域があるかを見る
 *  - それより前に条件が絶たれたら、その名で止める。計算の予算が尽きたら未判定（通過にも不通過にも数えない）
 *  - 失敗として返すのは不成立の対照だけ。区間が止まっていることは実測の結果として表示する
 * 使い方: npx tsx scripts/survivalSectionVerification.ts [シードのカンマ区切り | controls] [最大の日数]
 */
import { createInitialWorldState, type SimulationWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { WORLD_SCALE } from '../src/data/worldScale';
import { isResident } from '../src/engine/TerritorySystem';
import { deathInfoOf } from '../src/engine/IgnitionFunnel';
import { GOVERNMENT_MIN_POP } from '../src/data/organizations';
import { SETTLEMENT_FOUND_POP } from '../src/data/territories';
import { FOOD_DAY_TICKS } from '../src/data/ecologyAndIndustries';
import { BEATS_PER_DAY, BEATS_PER_YEAR } from '../src/data/timeScale';
import { countOf, fingerprint } from './timescale/lib';
import { CONTROL_SEED, SEEDS, bySpecies, nearestGroup, prepare, ratio, type Entrance } from './governmentChainVerification';

declare const process: { argv: string[] };

/** 止まった条件の名 */
export const SURVIVAL_STOP_NAMES = {
  people: '民（住人が0人）',
  age: '年齢（最も早い種族の創世の民が、長老の年齢に届く前に絶えた）',
  territory: '領域',
  population: '人数',
} as const;

/**
 * 計算の予算（日）。通過の基準ではない。尽きたら未判定。
 * 60日まで走らせた実測（reports/2026-12-26-survival-section.md）では、3シードの判定が20日の時点と変わらなかったので短くしてある
 */
const DEFAULT_MAX_DAYS = 20;

const SPECIES = ['highlander', 'abyssal', 'human'] as const;

export type SurvivalVerdict = '生きている' | '止まっている' | '未判定';

export interface SurvivalOptions {
  /** 走らせるシード（省くと SEEDS。空なら本番の例は走らせない） */
  seeds?: readonly number[];
  /** 対照を走らせるか（省くと走らせる） */
  controls?: boolean;
  /** 本番の例の計算の予算（日） */
  maxDays?: number;
}

interface Outcome {
  status: '通過' | '停止' | '未判定';
  /** 停止なら止まった条件の名、未判定ならまだ決まっていない条件 */
  named: string;
  beats: number;
}

/** range が常に下の端を返す乱数（寿命が取りうる最小の値を src に作らせる） */
class LowestRandom extends SeededRandom {
  public range(min: number, _max: number): number {
    return min;
  }
}

/** これから生まれる人の寿命が取りうる最小の値（全種族。捨て世界に個体を作って src から求める） */
function smallestPossibleMaxAge(seed: number): number {
  const state = createInitialWorldState(seed, WORLD_SCALE);
  const rng = new LowestRandom(1);
  return Math.min(...SPECIES.map((s) => new WorldAgent(state.nextId++, s, 0.5, 0.5, state, rng).maxAge));
}

/** 廃墟でない領域の、生きている住人の人数（多い順） */
function territoryPops(s: SimulationWorldState): number[] {
  const residents = new Set(s.agents.filter(isResident).map((a) => a.id));
  return s.territories
    .filter((t) => t.ruinTick === null)
    .map((t) => t.memberIds.filter((id) => residents.has(id)).length)
    .sort((a, b) => b - a);
}

const popsText = (pops: number[]): string => (pops.length === 0 ? 'なし' : pops.join('・'));

/**
 * 脅威も人も取り除かず、拍ごとに確かめながら進める。
 * deadline は長老の年齢に届く者を数える期限（この実行の開始からの拍。創世からなら N）。keep があれば、その個体だけを毎拍残す（対照）
 */
function runSurvival(e: Entrance, deadline: number, maxBeats: number, log: (s: string) => void, keep?: Set<WorldAgent>): Outcome {
  const { engine } = e;
  const founders = [...e.state.agents];
  const [earliest] = [...founders].sort((a, b) => a.maxAge - b.maxAge || a.id - b.id);
  const newbornMaxAge = smallestPossibleMaxAge(e.state.worldSeed);
  /** 長老の年齢の比の下からの見積もり。本当の境目は N0-1 と N0 の間なので、これより大きければ届くかもしれないと数える */
  const reachRatio = (e.N0 - 1) / e.minMaxAge;

  const trim = (): void => {
    if (!keep) return;
    const s = engine.getState();
    s.agents = s.agents.filter((a) => keep.has(a)) as typeof s.agents;
    s.agentGrid = null;
  };
  trim();

  const present = new Set(engine.getState().agents);
  /** 生きている創世の民（対照で取り除いた人は死に数えない） */
  const living = new Map(founders.filter((a) => present.has(a)).map((a) => [a.id, a]));
  const cohortAlive = (): WorldAgent[] => [...living.values()].filter((a) => a.species === earliest.species);
  const cohortStart = cohortAlive().length;
  const cohortFounded = founders.filter((a) => a.species === earliest.species).length;
  log(`     最も早い種族：${earliest.species}（創世の民${cohortFounded}人、うち開始の時点にいる${cohortStart}人）。いちばん早く届く人は id ${earliest.id}・寿命 ${earliest.maxAge}拍。期限 ${deadline}拍・予算 ${maxBeats}拍`);

  const deaths = new Map(SPECIES.map((s) => [s, 0]));
  const personBeats = new Map(SPECIES.map((s) => [s, 0]));
  const cohortCauses = new Map<string, number>();
  let earliestDeath: string | null = null;
  let halfAt: number | null = null;
  let beats = 0;
  let outcome: Outcome | null = null;

  while (outcome === null) {
    if (beats >= maxBeats) {
      const s = engine.getState();
      const waiting = cohortAlive().filter(isResident);
      const nearest = Math.max(0, ...waiting.map(ratio));
      outcome = {
        status: '未判定',
        named: cohortAlive().length > 0
          ? `年齢（最も早い種族の創世の民${cohortAlive().length}人が生きていて、住人の年齢/寿命は最大 ${nearest.toFixed(6)}／必要 ${e.elderRatio.toFixed(6)}）。領域・人数は判定の時点まで見ない`
          : `年齢（最も早い種族の創世の民は絶えたが、ほかの人か生まれる人が期限までに長老の年齢に届きうる）。住人 ${s.agents.filter(isResident).length}人`,
        beats,
      };
      break;
    }

    const from = engine.getState().tick;
    while (engine.getState().tick === from) engine.stepParked();
    beats++;
    trim();
    const s = engine.getState();

    for (const sp of SPECIES) personBeats.set(sp, personBeats.get(sp)! + [...living.values()].filter((a) => a.species === sp).length);
    const now = new Set(s.agents);
    for (const [id, a] of living) {
      if (now.has(a)) continue;
      living.delete(id);
      deaths.set(a.species, deaths.get(a.species)! + 1);
      const cause = deathInfoOf(s, a).cause;
      if (a.species === earliest.species) cohortCauses.set(cause, (cohortCauses.get(cause) ?? 0) + 1);
      if (a === earliest) earliestDeath = `${beats}拍に亡くなった（${cause}）`;
    }
    const cohort = cohortAlive();
    if (halfAt === null && cohortStart > 0 && cohort.length <= Math.floor(cohortStart / 2)) halfAt = beats;

    if (beats % FOOD_DAY_TICKS === 0) {
      const n = countOf(s);
      log(`     ${beats}拍（${beats / FOOD_DAY_TICKS}日）：人口 ${SPECIES.map((sp) => `${sp} ${n[sp]}`).join('・')} ｜ 生きている創世の民 ${bySpecies([...living.values()])} ｜ 領域の住人 ${popsText(territoryPops(s))} ｜ ${fingerprint(s)}`);
    }

    if (!s.agents.some(isResident)) {
      outcome = { status: '停止', named: SURVIVAL_STOP_NAMES.people, beats };
    } else if (cohort.some((a) => isResident(a) && ratio(a) >= e.elderRatio)) {
      const pops = territoryPops(s);
      const elder = cohort.filter((a) => isResident(a) && ratio(a) >= e.elderRatio);
      log(`     判定の時点 ${beats}拍：最も早い種族の創世の民が長老の年齢に届いた（${elder.length}人）。領域の住人 ${popsText(pops)}`);
      outcome =
        pops.length === 0 ? { status: '停止', named: SURVIVAL_STOP_NAMES.territory, beats }
        : pops[0] < GOVERNMENT_MIN_POP ? { status: '停止', named: SURVIVAL_STOP_NAMES.population, beats }
        : { status: '通過', named: '', beats };
    } else if (cohort.length === 0) {
      const left = Math.max(0, deadline - beats);
      const newbornCan = left / newbornMaxAge > reachRatio;
      const aliveCan = s.agents.some((a) => (a.age + left) / Math.max(1, a.maxAge) > reachRatio);
      if (!newbornCan && !aliveCan) {
        outcome = { status: '停止', named: SURVIVAL_STOP_NAMES.age, beats };
      } else if (left === 0) {
        // 期限が来ても、ほかの種族か後から現れた人が長老の年齢に届きうる。停止とは言えず、判定の時点の定義にも当たらない
        outcome = { status: '未判定', named: '年齢（最も早い種族の創世の民は絶えたが、ほかに期限で長老の年齢に届きうる人がいる。判定の時点が定まらない）', beats };
      }
    }
  }

  const s = engine.getState();
  const day = (b: number): string => `${b}拍（${(b / FOOD_DAY_TICKS).toFixed(2)}日）`;
  log(`     打ち切り ${day(outcome.beats)}：${outcome.status}${outcome.named ? `（${outcome.named}）` : ''}`);
  log(`     いちばん早く届くはずの創世の民 id ${earliest.id}：${!present.has(earliest) ? '対照で取り除いた' : (earliestDeath ?? `生きている（年齢/寿命 ${ratio(earliest).toFixed(6)}）`)}`);
  log(`     最も早い種族の創世の民が半分以下になった拍：${cohortStart === 0 ? '対照で全員を取り除いた' : halfAt === null ? 'なっていない' : day(halfAt)}。残り ${cohortAlive().length}/${cohortStart}人`);
  log(`     最も早い種族の創世の民の死因：${[...cohortCauses].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join('・') || 'なし'}`);
  for (const sp of SPECIES) {
    const pb = personBeats.get(sp)!;
    if (pb === 0) continue;
    const rate = deaths.get(sp)! / pb;
    log(`     仮想計算（死亡率を一定とみなした外挿。長く残る人ほど死ににくいので低く出すぎうる。判定には使わない）${sp}の創世の民：死亡${deaths.get(sp)}／延べ${pb}人・拍 → 1人が ${e.N}拍を生きる見込み ${Math.exp(-rate * e.N).toExponential(3)}`);
  }
  if (outcome.named === SURVIVAL_STOP_NAMES.age) log(`     期限の時点の領域は測っていない。打ち切りの時点の領域の住人（記録のみ）：${popsText(territoryPops(s))}`);
  return outcome;
}

const describe = (r: Outcome): string => `${r.beats}拍で${r.status === '通過' ? '通過' : r.status === '停止' ? `止まっている（${r.named}）` : `未判定（まだ決まっていない：${r.named}）`}`;

/** 短い対照（シード CONTROL_SEED）：創世の民の年齢を期限が生活日1つになるまで進め、本番と同じ実行にかける */
function runControls(log: (s: string) => void): string[] {
  const failures: string[] = [];
  const control = (label: string, expected: string | null, keepOf?: (e: Entrance, deadline: number) => Set<WorldAgent>): void => {
    const e = prepare(CONTROL_SEED);
    const added = e.N - FOOD_DAY_TICKS;
    for (const a of e.state.agents) a.age += added;
    const deadline = e.N - added;
    log(`  対照（${label}）：創世の民全員の age に ${added} を足し、期限を ${deadline}拍にする`);
    const r = runSurvival(e, deadline, DEFAULT_MAX_DAYS * BEATS_PER_DAY, log, keepOf?.(e, deadline));
    const hit = expected === null ? r.status === '通過' : r.status === '停止' && r.named === expected;
    log(`  対照 ${hit ? '成立' : '【不成立】'}　${label} → ${describe(r)}（期待「${expected ?? '通過'}」）`);
    if (!hit) failures.push(`対照 ${label}`);
  };
  control('何も取り除かない', null);
  control(`${GOVERNMENT_MIN_POP - 1}人だけを残す`, SURVIVAL_STOP_NAMES.population, (e) => nearestGroup(e.state, GOVERNMENT_MIN_POP - 1));
  control(`${SETTLEMENT_FOUND_POP - 1}人だけを残す`, SURVIVAL_STOP_NAMES.territory, (e) => nearestGroup(e.state, SETTLEMENT_FOUND_POP - 1));
  control('最も早い種族の創世の民を取り除く', SURVIVAL_STOP_NAMES.age, (e, deadline) => {
    const [earliest] = [...e.state.agents].sort((a, b) => a.maxAge - b.maxAge || a.id - b.id);
    const reachRatio = (e.N0 - 1) / e.minMaxAge;
    // ほかの創世の民のうち、期限までに長老の年齢に届きうる人も残さない（後から現れる人も毎拍取り除く）
    return new Set(e.state.agents.filter((a) => a.species !== earliest.species && (a.age + deadline) / Math.max(1, a.maxAge) <= reachRatio));
  });
  control('全員を取り除く', SURVIVAL_STOP_NAMES.people, () => new Set<WorldAgent>());
  return failures;
}

export function runSurvivalSectionVerification(options: SurvivalOptions = {}): { verdict: SurvivalVerdict; failures: string[] } {
  const { seeds = SEEDS, controls = true, maxDays = DEFAULT_MAX_DAYS } = options;
  const log = (s: string): void => console.log(s);

  log('# 生き残りの区間（創世の世界を何も強制せず進める。脅威も人も取り除かない）');
  const results: Outcome[] = [];
  for (const seed of seeds) {
    const e = prepare(seed);
    log(`  seed ${seed}：創世の民${e.state.agents.length}人（${bySpecies(e.state.agents)}。住人 ${e.state.agents.filter(isResident).length}人）。長老の年齢/寿命 ${e.elderRatio.toFixed(6)}・N0=${e.N0}拍・N=${e.N}拍（${(e.N / BEATS_PER_YEAR).toFixed(2)}年）`);
    const r = runSurvival(e, e.N, maxDays * BEATS_PER_DAY, log);
    log(`     - seed ${seed}：${describe(r)}`);
    results.push(r);
  }

  let verdict: SurvivalVerdict = '未判定';
  if (results.length > 0) {
    const okN = results.filter((r) => r.status === '通過').length;
    verdict = okN > 0 ? '生きている' : results.every((r) => r.status === '停止') ? '止まっている' : '未判定';
    const stopped = [...new Set(results.filter((r) => r.status === '停止').map((r) => r.named))];
    const pending = results.filter((r) => r.status === '未判定').length;
    log(`[${verdict}] 生き残りの区間：${okN}/${results.length}例が通過（最も早い種族の創世の民が長老の年齢に届いた時点で、住人${GOVERNMENT_MIN_POP}人以上の領域がある）${stopped.length > 0 ? `。止まった条件：${stopped.join('・')}` : ''}${pending > 0 ? `。未判定 ${pending}例（通過にも不通過にも数えない）` : ''}`);
  }

  const failures = controls ? runControls(log) : [];
  if (controls && failures.length === 0) log('[OK] 生き残りの区間の対照：何も取り除かなければ通過し、外した条件はその名で止まる');
  return { verdict, failures };
}

if (process.argv[1]?.endsWith('survivalSectionVerification.ts')) {
  const [which, days] = process.argv.slice(2);
  const maxDays = days === undefined ? undefined : Number(days);
  if (maxDays !== undefined && !(maxDays > 0)) throw new Error(`最大の日数が正の数ではありません：${days}`);
  const seeds = which === undefined ? undefined : which === 'controls' ? [] : which.split(',').map(Number);
  if (seeds?.some((n) => !Number.isInteger(n))) throw new Error(`シードのカンマ区切りか controls を指定してください：${which}`);
  const { failures } = runSurvivalSectionVerification({ seeds, controls: which === undefined || which === 'controls', maxDays });
  if (failures.length > 0) throw new Error(`検証失敗: 生き残りの区間に不成立の対照があります：${failures.join(' ／ ')}`);
}
