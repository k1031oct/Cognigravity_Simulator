/**
 * 裁き・民兵・徒弟・免許（性質定義 8-4）
 *
 * 制度の担い手・応じる人・守る人は、全て W の分布から出る（一度実装して、問題があれば直す：ユーザー確認 2026-12-09）。
 * W の値は人々の暮らしの中で寄り合うので、「高い・低い」は領域の住人の広がりと比べて測る（BeliefSystem.unitStats）。
 *
 * - 裁き：裁き手は、W が領域の平均から外れておらず（偏りがない）、w2（言語・枠組み）の高い人。
 *   恨みを抱えた住人は裁き手に裁きを求め、受け入れるかは裁き手との近さと本人の w3 で決まる。
 *   受け入れても、w4 の高い人の恨みは解けにくい。解けなかった恨みは不満として残る。科料は裁き手が受け取る。
 * - 民兵：戦のとき、応じるかは w3（社会への帰属）と w4（土地・仲間への執着）が素地で、その上に熱量が乗る（生存と組織維持の天秤：腹が減っていれば応じにくい）。
 * - 徒弟：親方（作り方を知る人）が弟子を取るかは w4（次代への執着）と w2（教える言語）。弟子の向き不向きは w1（過程志向）。
 *   弟子入りは W の相性で起きる。
 * - 免許：w3 の高い人々の組織（ギルド）が、市場の秩序を目的に設ける決まり。額は長の w3 で決まる。
 *   守るかは各人の w3 で決まり、守らない者は出来事として語られ、ギルドの人の不満と裁きの対象になる。
 */

import { bump, meterOf, observe, observeReaction } from './EmergenceMeter';
import { judgeByExpectation, licenseLean, noteLicense, noteTrialOutcome, noteTrialWitnessed, trialWitnesses } from './InstitutionExpectation';
import { infoDistance } from '../data/informationChannels';
import { mechanisms } from './Mechanisms';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { Territory } from '../models/TerritoryTypes';
import { territoryLabel } from '../models/TerritoryTypes';
import { personName } from '../data/organizations';
import { clamp } from '../utils/math';
import { drawnBy, wForce } from './WForces';
import { unitStats } from './BeliefSystem';
import { addGrievance } from './Grievance';
import { reportDeed } from './Renown';
import { addOrgRecord } from './OrganizationSystem';
import { knowsRecipe } from './InformationPropagation';
import { learnRecipeByPractice } from './InformationSituations';

const MILITIA_SIZE = 4;
const CRAFT_JOBS = new Set(['artisan', 'weaponsmith', 'apothecary', 'builder']);
const MIN_SPREAD = 0.01;
/** 裁きを受け入れる・恨みが解ける・民兵に応じる・親方が弟子を取る・免許を守る境（広がりで測った値） */
const ACCEPT_TRIAL = 0.5;
const RESOLVE_GRUDGE = 0.3;
const UNRESOLVED_GRIEVANCE = 5;
const MILITIA_WILL = 0.3;
const MASTER_WILL = 0;
const LICENSE_COMPLY = -1;

type Stats = { mean: number[]; sd: number[] };
/** 領域の広がりと比べた、その人の成分 i の高さ（z）。−3〜3 ほど */
const rel = (a: WorldAgent, i: number, st: Stats): number => (a.w[i] - st.mean[i]) / Math.max(st.sd[i], MIN_SPREAD);
/** z を 0〜1 に寄せる */
const unit = (z: number): number => clamp(0.5 + z / 6, 0, 1);

const isAdult = (a: WorldAgent): boolean => a.age / Math.max(1, a.maxAge) >= 0.2 && a.workCapacity > 0;

/** 裁き手：W が平均から外れていない（偏りの小さい）人のうち、w2 の最も高い人 */
function judgeOf(residents: WorldAgent[], st: Stats): WorldAgent | undefined {
  let best: WorldAgent | undefined;
  let bestScore = -Infinity;
  for (const a of residents) {
    if (!isAdult(a) || a.grudgeUntil > 0) continue;
    const bias = Math.max(...[0, 1, 2, 3].map((i) => Math.abs(rel(a, i, st))));
    const score = rel(a, 1, st) - bias * 0.5;
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return best;
}

/** 恨みを抱えた住人が裁き手に裁きを求める（統治の見直しから） */
export function holdTrials(state: SimulationWorldState, t: Territory, residents: WorldAgent[]): void {
  const parties = residents.filter((a) => a.grudgeUntil > state.tick);
  if (parties.length === 0) return;
  const st = unitStats(state, t.id);
  // 裁き手：争う人々の裁きの予期を先に読み、予期がまだなければ W による候補選定を最初の試行に使う（InstitutionExpectation）
  const eligible = residents.filter((a) => a.grudgeUntil <= state.tick && isAdult(a));
  // 同じ領域の住人の第三者予期も、この見直しの時に一度だけ集計する（2026-12-14 修正指示 2章）
  const pick = judgeByExpectation(state, parties, eligible, residents);
  const expected = pick.judge;
  const judge = expected ?? judgeOf(residents.filter((a) => a.grudgeUntil <= state.tick), st);
  if (!judge) return;
  const ex = meterOf(state).expectation;
  if (mechanisms.expectation) {
    bump(expected ? ex.pickedByExpectation : ex.pickedByW, 'trial');
    if (!expected) bump(ex.judgeFallback, pick.reason);
    if (pick.byThirdParty) ex.judgeByThirdParty++;
  }
  {
    // 担い手の反復と交代（測定器だけ。三機構の有無によらず数える）
    const last = ex.lastJudge.get(t.id);
    if (last === judge.id) ex.judgeSame++;
    else if (last !== undefined) ex.judgeChanged++;
    ex.lastJudge.set(t.id, judge.id);
    ex.judgeTimes.set(judge.id, (ex.judgeTimes.get(judge.id) ?? 0) + 1);
  }
  // 目撃者：同じ領域の住人から、裁き手のそばの人を決まった順に最大4人（乱数を使わない）
  const see = infoDistance(state.scale, 'deedSee');
  let n = 0;
  let fines = 0;
  let unresolved = 0;
  for (const a of parties) {
    // 裁き手への引力が受け入れを押し、斥力が引力を上回れば受け入れない（WForces）
    const jf = wForce(a.w, judge.w);
    const accept = jf.push > jf.pull ? 0 : 0.6 * clamp(0.5 + jf.pull, 0, 1) + 0.4 * unit(rel(a, 2, st));
    if (accept < ACCEPT_TRIAL) {
      observeReaction(state, 'trial', 'refused');
      noteTrialOutcome(state, judge, a, false, false, 0);
      noteTrialWitnessed(state, judge, trialWitnesses(state, judge, a, see), false, false, 0);
      continue;
    }
    n++;
    const fine = Math.max(0, Math.min(a.wealth, Math.min(2, a.wealth * 0.1)));
    a.wealth -= fine;
    a.dayExemptLoss += fine;
    judge.wealth += fine;
    fines += fine;
    // w4 の高い人ほど恨みは解けにくい。解けなければ不満として残る
    const resolved = accept - 0.5 * unit(rel(a, 3, st)) >= RESOLVE_GRUDGE;
    if (resolved) {
      a.grudgeUntil = state.tick;
      a.rebellion = Math.max(0, a.rebellion - 3);
    } else {
      addGrievance(a, UNRESOLVED_GRIEVANCE);
      unresolved++;
      observeReaction(state, 'trial', 'unresolved');
    }
    observe(state, 'trial', judge, a, { coin: fine, paid: fine > 0 });
    noteTrialOutcome(state, judge, a, true, resolved, fine);
    noteTrialWitnessed(state, judge, trialWitnesses(state, judge, a, see), true, resolved, fine);
  }
  if (n === 0) return;
  state.societyStats.trials += n;
  state.societyStats.finesCollected += fines;
  addOrgRecord(state, 'society', territoryLabel(t), `『${territoryLabel(t)}』で${personName(state.worldSeed, judge.id)}（#${judge.id}）が${n}件の争いを裁きました（科料${fines.toFixed(1)}、恨みの解けなかった者${unresolved}人）。`);
  if (n >= 3) reportDeed(state, judge, 'governance', 1, `#${judge.id}が『${territoryLabel(t)}』の争いを裁いた`);
}

/** 戦のとき、応じる人が民兵として国境へ向かう（集めてある間は補うだけ） */
export function draftMilitia(state: SimulationWorldState, t: Territory, enemy: Territory, residents: WorldAgent[]): WorldAgent[] {
  const front = { x: t.x + (enemy.x - t.x) * 0.3, y: t.y + (enemy.y - t.y) * 0.3 };
  const current = residents.filter((a) => a.task?.kind === 'militia' && a.task.refId === t.id);
  for (const a of current) a.task!.until = state.tick + 110;
  const need = MILITIA_SIZE - current.length;
  if (need <= 0) return current;
  const st = unitStats(state, t.id);
  const will = (a: WorldAgent): number =>
    0.35 * unit(rel(a, 2, st)) + 0.35 * unit(rel(a, 3, st)) + 0.3 * a.zeal - (a.satiety < 30 ? 0.3 : 0) - 0.3;
  const recruits = residents
    .filter((a) => a.task === null && isAdult(a) && a.energy >= 50 && a.job !== 'mercenary' && will(a) >= MILITIA_WILL - 0.3)
    .sort((x, y) => will(y) - will(x) || x.id - y.id)
    .slice(0, need);
  if (recruits.length > 0) meterOf(state).militiaTerritories.add(t.id);
  for (const a of recruits) {
    observe(state, 'militia', null, a);
    a.task = { kind: 'militia', refId: t.id, x: front.x, y: front.y, until: state.tick + 110, intent: `民兵として『${territoryLabel(enemy)}』との国境を守る` };
    current.push(a);
  }
  state.societyStats.militiaDrafted += recruits.length;
  return current;
}

/** 親方が弟子を取って作り方を教え、ギルドが無免許の職人から免許料を取る（組織の見直しから） */
export function guildCrafts(
  state: SimulationWorldState,
  orgId: number,
  members: WorldAgent[],
  residents: WorldAgent[]
): { taught: number; fees: number } {
  const org = state.organizations.find((o) => o.id === orgId);
  if (!org) return { taught: 0, fees: 0 };
  // 免許の段階を数える（測定器。判断には戻さない。2026-12-14 修正指示 3章）
  const LF = meterOf(state).license;
  LF.entered++;
  const st = unitStats(state, org.territoryId);
  // 徒弟：次代への執着（w4）と教える言語（w2）を持つ親方が、W の合う、過程を重んじる（w1）若者を弟子にとる
  let taught = 0;
  const masters = members.filter((a) => knowsRecipe(state, a) && rel(a, 3, st) + rel(a, 1, st) >= MASTER_WILL);
  const pupils = residents.filter((a) => {
    const r = a.age / Math.max(1, a.maxAge);
    return r >= 0.12 && r < 0.35 && !knowsRecipe(state, a);
  });
  for (const m of masters) {
    const p = pupils
      .filter((x) => drawnBy(x.w, m.w))
      .sort((x, y) => rel(y, 0, st) - rel(x, 0, st) || x.id - y.id)[0];
    if (!p) continue;
    pupils.splice(pupils.indexOf(p), 1);
    learnRecipeByPractice(state, p, '徒弟として親方の手ほどき');
    taught++;
  }
  // 免許：w3 の高い人々の組織だけが設ける。額は長の w3、守るかは各人の w3
  let fees = 0;
  const leader = members.find((a) => a.id === org.leaderId);
  const guildW3 = members.reduce((s, a) => s + rel(a, 2, st), 0) / Math.max(1, members.length);
  if (!leader) LF.noLeader++;
  else if (guildW3 > 0) LF.w3Met++;
  else LF.w3Unmet++;
  if (leader && guildW3 > 0) {
    const targets = residents.filter((a) => a.job !== null && CRAFT_JOBS.has(a.job) && a.orgId !== org.id).length;
    if (targets > 0) LF.withTargets++;
    LF.outsideCrafters += targets;
    const fee = clamp(0.2 + 0.4 * unit(rel(leader, 2, st)), 0.2, 0.6);
    const where = { id: org.id, leaderId: leader.id, x: leader.homeX, y: leader.homeY, territoryId: org.territoryId };
    for (const a of residents) {
      if (a.job === null || !CRAFT_JOBS.has(a.job) || a.orgId === org.id) continue;
      // 守るかは W に、その組織への正当性と制裁予期を足して決める（予期がなければ W だけ。InstitutionExpectation）
      const byW = rel(a, 2, st) >= LICENSE_COMPLY;
      if (a.expectations.some((e) => e.role === 'license' && e.holderKind === 'org' && e.holderId === org.id)) LF.withExpectation++;
      const comply = rel(a, 2, st) + licenseLean(state, a, org.id, leader.id) >= LICENSE_COMPLY;
      if (comply !== byW) {
        if (comply) meterOf(state).expectation.licenseFlippedComply++;
        else meterOf(state).expectation.licenseFlippedDefy++;
      }
      if (comply) {
        const paid = Math.min(a.wealth, fee);
        a.wealth -= paid;
        a.dayExemptLoss += paid;
        org.treasury += paid;
        fees += paid;
        if (paid > 0) LF.paid++;
        else LF.noMoney++;
        observe(state, 'license', leader, a, { coin: paid, paid: paid > 0 });
        noteLicense(state, a, where, true);
      } else {
        observe(state, 'license', leader, a, { coin: 0, paid: false });
        observeReaction(state, 'license', 'unlicensed');
        LF.unlicensed++;
        noteLicense(state, a, where, false);
        // 無免許：語られ、ギルドの長の不満になり、裁きの対象になる
        state.societyStats.unlicensed++;
        addGrievance(leader, 1);
        a.holdGrudge(state.tick);
        reportDeed(state, a, 'governance', 1, `#${a.id}が『${org.name}』の免許を持たずに働いた`);
      }
    }
  }
  state.societyStats.apprenticeships += taught;
  state.societyStats.licenseFees += fees;
  return { taught, fees };
}
