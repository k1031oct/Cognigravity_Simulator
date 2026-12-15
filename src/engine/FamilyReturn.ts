/**
 * 夜に親が家族の拠点へ戻る判断（Family.processFamilies の直接座標ステップの代わり）。
 *
 * 判断の材料は従来のまま：夜・独り立ち前の子・子と親が共有する拠点・親が閉じ込められていない・拠点から AT_BASE より離れている・
 * care（W・子への関係値・食料値）と24 Tickごとの既存ハッシュ。成立したら座標を足さず、そのTickの本人の目標座標を家族の拠点にするだけで、
 * 歩みは通常の移動（AgentInteraction）が速度・地形・荷・身体・衝突・閉じ込めを通して決める。
 *
 * 先に身体・既に始まった往復（閉じ込め・老い・葬送・潮・生理の線・採食の往復・拠点づくりの往復・自給の往復・潮の相の切り替わり）。
 * 親は自分の住まいの記録（親の住まい＝子の拠点）と、自分の子（motherId／fatherId）だけを見る。見えていない子の位置・世界の走査は使わない。
 * 親一人の1Tickの目標は1つ：子を id の小さい順に見て、care が成立した最初の子の拠点を目標にする（子の列挙順に左右されない）。
 */
import type { EnvClocks, Point2D } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { AT_BASE, isFamilyNight, parentReturnsForChild } from './Family';
import { bumpFamily } from './FamilyMeter';
import { hasBaseTrip } from './BaseBuilding';
import { nativeBodyReason } from '../models/NativeSocialLife';
import { feltClimate } from './space/Perception';

/** 独り立ち前の子を、親の id ごとに引ける索引（1 Tick に1回、全個体を1度なぞって作る。対の走査はしない） */
let cache: { tick: number; agents: readonly WorldAgent[]; n: number; kids: Map<number, WorldAgent[]> } | null = null;

function kidsIndex(state: SimulationWorldState): Map<number, WorldAgent[]> {
  if (cache && cache.tick === state.tick && cache.agents === state.agents && cache.n === state.agents.length) return cache.kids;
  const kids = new Map<number, WorldAgent[]>();
  for (const c of state.agents) {
    if (c.independent || c.energy <= 0 || !c.dwelling) continue;
    for (const pid of c.motherId === c.fatherId ? [c.motherId] : [c.motherId, c.fatherId]) {
      if (pid < 0) continue;
      const list = kids.get(pid);
      if (list) list.push(c);
      else kids.set(pid, [c]);
    }
  }
  for (const list of kids.values()) if (list.length > 1) list.sort((a, b) => a.id - b.id);
  cache = { tick: state.tick, agents: state.agents, n: state.agents.length, kids };
  return kids;
}

/** 身体・既に始まった往復が先にある理由（なければ null）。種族ごとの既存の優先順位（AgentBehavior・NativeSocialLife・HumanBehavior）と同じ意味 */
function yieldReason(agent: WorldAgent, env: EnvClocks, tide: number, mist: number): string | null {
  if (agent.species === 'human') {
    if (agent.provision !== null) return '自給の採食の往復';
    if (agent.satiety < 30) return '空腹（自給が先）';
    if (agent.saltLevel >= 25 && agent.job !== 'salt_scraper') return '塩化（診療所へ）';
    return null;
  }
  if (agent.genesis !== 'climbed') return '原型・人型（未成）';
  const body = nativeBodyReason(agent, env);
  if (body) return body;
  if (agent.homeward) return '潮・生理の帰還中';
  if (agent.forage) return '採食の往復中';
  if (hasBaseTrip(agent)) return '拠点づくりの往復中';
  if (agent.partnerId === null) {
    // 伴侶のいない山の民・海の民：潮の相が切り替わるTickは、既存の周期の判断（越境・帰還の始まり）を先に通す
    const phase = agent.species === 'abyssal' ? (tide > 0.52 ? 'high_tide' : 'low_tide') : tide < 0.48 ? 'low_tide' : 'high_tide';
    if (phase !== agent.lastCyclePhase) return '潮の相の切り替わり（周期の判断が先）';
    if (agent.species === 'highlander' && mist > 0.38) return '霧の稜線の身体（霧化の進み・霧水）';
  }
  return null;
}

/**
 * 夜に子のいる拠点へ戻ろうとするなら、その拠点を今Tickの目標座標として返す（なければ null＝既存の判断へ）。
 * 呼び出しは decideTarget の中の個体ごとに1回。測定は FamilyMeter の counts へ数えるだけで判断へ戻さない
 */
export function familyNightTarget(agent: WorldAgent, env: EnvClocks, state: SimulationWorldState): Point2D | null {
  if (!isFamilyNight(env) || agent.energy <= 0) return null;
  const all = kidsIndex(state).get(agent.id);
  if (!all) return null;
  const mine = all.filter((c) => c.dwelling === agent.dwelling);
  if (mine.length === 0) return null;
  const sp = agent.species;
  const fm = state.familyMeter;
  fm.returnPeople[agent.id] = sp;
  bumpFamily(state, `夜帰還:対象の親のTick:${sp}`);
  if (mine.length > 1) bumpFamily(state, `夜帰還:子が複数いる親のTick:${sp}`);
  const trip = fm.trips[agent.id];
  const stop = (why: string): null => {
    if (trip && trip.last < state.tick) trip.broke = why;
    return null;
  };
  if (agent.spatial.trapped) {
    bumpFamily(state, `夜帰還:抑えられたTick:閉じ込められている:${sp}`);
    return stop('閉じ込め');
  }
  const base = mine[0].dwelling!;
  const d = Math.hypot(agent.x - base.x, agent.y - base.y);
  if (d <= AT_BASE) {
    bumpFamily(state, `夜帰還:既に拠点（AT_BASE 以内）にいたTick:${sp}`);
    return stop('既に拠点にいる');
  }
  // 子を id の小さい順に見て、care が成立した最初の子の拠点（決定的。子が複数でも目標は1つ）
  let chosen: WorldAgent | null = null;
  let yes = 0;
  for (const c of mine) {
    if (parentReturnsForChild(state, agent, c).yes) {
      yes++;
      chosen ??= c;
    }
  }
  if (!chosen) {
    bumpFamily(state, `夜帰還:careが不成立のTick:${sp}`);
    return stop('careが不成立');
  }
  bumpFamily(state, `夜帰還:careが成立したTick:${sp}`);
  if (yes > 1) bumpFamily(state, `夜帰還:複数の子でcareが成立したTick（目標は1つ）:${sp}`);
  if (new Set(mine.map((c) => c.dwelling)).size > 1) bumpFamily(state, `夜帰還:拠点の異なる子がいる親のTick:${sp}`);
  const felt = feltClimate(agent, env);
  const why = yieldReason(agent, env, felt.tide, felt.mist);
  if (why) {
    bumpFamily(state, `夜帰還:careは成立したが身体・往復が先のTick:${sp}`);
    bumpFamily(state, `夜帰還:先に譲った理由:${why}:${sp}`);
    return stop(why);
  }
  const target = { x: chosen.dwelling!.x, y: chosen.dwelling!.y };
  agent.intent = '夜、子の待つ家族の拠点へ戻る';
  bumpFamily(state, `夜帰還:家族の拠点が目標に選ばれたTick:${sp}`);
  if (trip && trip.last === state.tick) bumpFamily(state, '夜帰還:1Tickに目標が複数回上書きされた回数');
  const dM = d * state.scale.sizeM;
  if (trip && trip.last >= state.tick - 1) {
    trip.last = state.tick;
    trip.ticks++;
    trip.dDecide = dM;
    trip.broke = '';
  } else {
    fm.trips[agent.id] = { species: sp, start: state.tick, last: state.tick, d0: dM, dDecide: dM, broke: '', ticks: 1, baseX: target.x, baseY: target.y };
    bumpFamily(state, `夜帰還:往路の始まり:${sp}`);
  }
  return target;
}
