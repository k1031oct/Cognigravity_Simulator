/**
 * 海・山の民の、生理の台本と目的駆動の行動の両立（docs/three-species-society-spec-2026-12-10.md 1章）
 *
 * 生理的な行動（潮珀の排出・風化への帰還・潮間帯での寄り添い・霧散葬・沈殿葬）は廃止せず、優先する。
 * 生理に差し迫った引きがない時だけ、引き受けた務め（依頼・市・祭り・民兵・欲求の旅）や職へ向かう。
 * 故郷を離れている間は体力が戻らないので、疲れれば生理の台本（故郷での休息）へ帰る：生理は制約になる。
 */

import { inStrandedCycle, type EnvClocks, type Point2D } from './types';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { ABYSSAL_SHED_NOISE } from '../data/worldConstants';
import { behaveHuman } from './HumanBehavior';
import { NATIVE_LATE_LIFE } from '../engine/NativeProblems';
import { feltMist, feltTide } from '../engine/space/Perception';
import { noteCausal } from '../engine/EmergenceMeter';
import { bodyTermsOf, type BodyTerms } from './BodyTerms';

/** 故郷を離れて務めに出られる体力の下限（これを下回ると故郷へ戻って休む） */
export const AWAY_MIN_ENERGY = 40;
/** これより腹が減ると、務めより食べることを選ぶ */
export const HUNGRY_NATIVE = 30;
/** 風化欲求がこれ以上なら稜線へ帰る（WeatheringDesire.WEATHER_PULL と同じ値） */
const WEATHER_PULL = 0.5;
/** 昼（職に出る時間）の範囲：人間の周期と同じ */
const DAY_START = 0.22;
const DAY_END = 0.62;

/** 生理の差し迫った引き（あれば台本に従う）。種族ではなく身体の条件（潮珀を吐く身体か）で線を選ぶ */
function physiologyPulls(agent: WorldAgent, env: EnvClocks, body: BodyTerms): boolean {
  if (!body.formed || agent.partnerId !== null) return true;
  if (agent.energy < AWAY_MIN_ENERGY) return true;
  if (agent.cycleState === 'excursion' || inStrandedCycle(agent)) return true;
  if (agent.age > agent.maxAge * NATIVE_LATE_LIFE) return true;
  // 腹が減れば、食べに行く（海の民は深みへ、山の民は稜線か潮珀の鉱脈へ。食性と食料事情）
  if (agent.satiety < HUNGRY_NATIVE) return true;
  if (body.shedsAmber) return agent.noise >= ABYSSAL_SHED_NOISE + 10;
  // 風化欲求が満ちた山の民は、務めや職より稜線へ帰る（WeatheringDesire）
  if (agent.weatherUrge >= WEATHER_PULL) return true;
  return agent.etherealness > 85 || feltMist(agent, env) > 0.65;
}

/**
 * 生理の差し迫った引きのうち、身体の理由だけ（伴侶・原型・周期の越境は含めない）。あれば理由、なければ null。
 * 家族の夜の帰還（FamilyReturn）が、身体の引きに先を譲るために読む。physiologyPulls の身体の線と同じ値
 */
export function nativeBodyReason(agent: WorldAgent, env: EnvClocks): string | null {
  if (agent.energy < AWAY_MIN_ENERGY) return '体力が生理の線を下回る';
  if (agent.age > agent.maxAge * NATIVE_LATE_LIFE) return '老い・葬送';
  if (agent.satiety < HUNGRY_NATIVE) return '食料値が生理の線を下回る（空腹）';
  if (agent.species === 'abyssal') return agent.noise >= ABYSSAL_SHED_NOISE + 10 ? '濁りが排出の線を越えた' : null;
  if (agent.weatherUrge >= WEATHER_PULL) return '風化欲求が稜線へ引く';
  return agent.etherealness > 85 || feltMist(agent, env) > 0.65 ? '霧化・濃霧' : null;
}

/**
 * 海・山の民が目的駆動で向かう先（なければ null で生理の台本に従う）。
 * 務め（SocialTask）は昼夜を問わず、職は昼の間だけ、人間と同じ振る舞い（HumanBehavior）で働く
 */
export function nativePurposeTarget(
  agent: WorldAgent,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom,
  body: BodyTerms = bodyTermsOf(agent)
): Point2D | null {
  if (agent.isRebel && agent.task === null && agent.job === null) return null;
  const day = env.rhythmProgress >= DAY_START && env.rhythmProgress <= DAY_END;
  if (physiologyPulls(agent, env, body)) {
    // 測定のみ：職のある海・山の民が、昼に生理の引きで職へ向かわなかったティック（越境・残留を分ける）
    if (agent.job !== null && day) noteCausal(state, `nwork:${agent.species}:生理で戻ったTick${agent.cycleState === 'home' ? '' : `:${agent.cycleState}`}`);
    return null;
  }
  if (agent.task) {
    agent.intent = agent.task.intent;
    return { x: agent.task.x, y: agent.task.y };
  }
  if (agent.job !== null && day) {
    noteCausal(state, `nwork:${agent.species}:職へ向かったTick`);
    return behaveHuman(agent, env.rhythmProgress, feltTide(env), feltMist(agent, env), state, rng);
  }
  return null;
}
