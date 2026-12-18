/**
 * 山の民と自然の脅威の低い水準の意思疎通（docs/threat-society-spec-2026-12-13.md）
 *
 * 山の民は、近くに来た脅威に言葉（身振り・息・声の調子）で語りかけ、撃退ではなく巣・棲み家への撤退へ誘導することが
 * 多少できる。通じるかどうかは、覚えた獣の言葉・知性と、獣の飢え（飢えた獣には通じにくい）で決まる。
 * しくじりは学習の問題 beast_talk（問題ベクトル31成分目）になり、対策は
 *  - 獣の言葉を学ぶ（近くのよく通じる者から教わるほど早い）
 *  - 通訳を頼る（よく通じる者のそばで語りかける。人間・海の民も通訳を頼れば語りかけられる）
 *  - 通じない相手を避ける（早めに逃げ、語りかけない）
 * 改善も忌避も候補になる。乱数は個体と脅威とティックのハッシュ（spaceHash）で、世界の乱数の流れを消費しない。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { CountermeasureId, FactorId } from '../models/LearningTypes';
import type { Threat } from './ThreatSystem';
import { spaceHash } from '../models/SpaceTypes';
import { metersToNorm } from '../data/worldScale';
import { clamp } from '../utils/math';
import { isSocialBeing } from '../models/SpeciesSociety';
import { perceivesPerson } from './InterpreterSense';
import { compareOn, noteGuide, noteSeek } from './InterpreterMeter';
import { nearbyAgents } from './InformationPropagation';
import { wildIndividual } from './WildPredators';
import { noteChance, spatialFailure } from './space/SpatialEvents';

/** 語りかけられる距離（正規化座標）・試みる間隔（ティック） */
export const GUIDE_RADIUS = 0.06;
const TALK_INTERVAL = 8;
/** 山の民が生まれつき持つ獣の言葉の通じやすさ */
const HIGHLANDER_TONGUE = 0.3;
/** 通訳がそばにいるとみなす距離・通訳を探す距離（m） */
export const INTERPRETER_NEAR = 0.05;
const INTERPRETER_SEEK_M = 400;
/** 学ぶ時の伸び（ひとりで・教わって） */
const LEARN_ALONE = 0.04;
const LEARN_TAUGHT = 0.12;

/** 獣の言葉の通じやすさ（生まれつき＋覚えた分） */
export function tongueOf(a: WorldAgent): number {
  return clamp((a.species === 'highlander' ? HIGHLANDER_TONGUE : 0) + a.spatial.beastTongue, 0, 1);
}

/**
 * 頼っている通訳（いま知覚していて近く、自分より通じる者）。知覚していない通訳は、そばにいるとは分からない（現在位置は使わない）。
 * 通訳を頼る関係（interpreterId・interpreterUntil）は本人が保持しているが、通訳が今どこにいて生きているかは、見えている時だけ
 */
function interpreterNear(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  const s = a.spatial;
  if (s.interpreterId === null || s.interpreterUntil <= state.tick) return null;
  const o = state.agents.find((x) => x.id === s.interpreterId);
  if (!o) return null;
  const perceived = perceivesPerson(state, a, o);
  const near = perceived && Math.hypot(o.x - a.x, o.y - a.y) <= INTERPRETER_NEAR && o.energy > 0 && tongueOf(o) > tongueOf(a);
  // 測定のみ：これまでの判定（現在位置と生きているかだけ）なら通訳がそばにいたか
  noteGuide(state, a, near ? 'perceived' : 'absent', compareOn() && o.energy > 0 && Math.hypot(o.x - a.x, o.y - a.y) <= INTERPRETER_NEAR && tongueOf(o) > tongueOf(a));
  return near ? o : null;
}

/**
 * 近くの脅威に語りかけて、巣・棲み家へ帰そうとする。帰せたら true（その人は逃げも闘いもしない）。
 * 語りかけるのは、獣の言葉が少しでも通じる者か、通訳を頼っている者だけ。避けると決めた者は語りかけない
 */
export function tryGuide(state: SimulationWorldState, a: WorldAgent, t: Threat): boolean {
  const s = a.spatial;
  if (t.retreating || t.kind === 'twobreath_crab' || t.kind === 'memory_jelly' || !isSocialBeing(a)) return false;
  if (s.avoidBeastUntil > state.tick || state.tick - s.talkTick < TALK_INTERVAL) return false;
  const interp = interpreterNear(state, a);
  const own = tongueOf(a);
  if (own <= 0 && !interp) return false;
  s.talkTick = state.tick;
  const st = state.threatEncounters;
  st.talkTried[a.species]++;
  if (interp) st.talkViaInterpreter++;
  const skill = Math.max(own, interp ? tongueOf(interp) : 0);
  const hunger = wildIndividual(state, t.id)?.hunger ?? 0.5;
  const apex = t.kind === 'rock_devourer' || t.kind === 'abyss_wyrm';
  const chance = clamp((0.1 + 0.6 * skill + 0.4 * a.intellect) * (1 - 0.6 * hunger) * (apex ? 0.3 : 1), 0.02, 0.85);
  if (spaceHash(a.id * 7919 + t.id, state.tick) < chance) {
    t.retreating = true;
    t.guided = true;
    st.guided++;
    noteChance(state, a, 'beast_talk', false);
    // 通じた経験も言葉を少し覚えさせる
    s.beastTongue = Math.min(1, s.beastTongue + 0.01);
    return true;
  }
  st.talkFailed[a.species]++;
  noteChance(state, a, 'beast_talk', true);
  spatialFailure(state, a, 'beast_talk');
  return false;
}

/** 自分より通じる、近くの者（教わる相手・通訳の候補）。候補は、いま知覚している者だけ */
function betterSpeakerNear(state: SimulationWorldState, a: WorldAgent): WorldAgent | null {
  const r = metersToNorm(state.scale, INTERPRETER_SEEK_M);
  const mine = tongueOf(a);
  let best: WorldAgent | null = null;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || !isSocialBeing(o) || Math.hypot(o.x - a.x, o.y - a.y) > r) continue;
    if (!(tongueOf(o) > mine + 0.05)) continue;
    const perceived = perceivesPerson(state, a, o);
    noteSeek(state, a, perceived);
    if (perceived && (!best || tongueOf(o) > tongueOf(best))) best = o;
  }
  return best;
}

export function beastTalkCandidates(state: SimulationWorldState, a: WorldAgent, list: { factor: FactorId; counter: CountermeasureId; score: number }[]): void {
  const s = a.spatial;
  // 知性の高い者ほど言葉を学べば済むと考える
  list.push({ factor: 'words_unknown', counter: 'learn_beast_tongue', score: 0.35 + 0.5 * a.intellect });
  list.push({ factor: 'no_interpreter', counter: 'ask_interpreter', score: s.interpreterUntil > state.tick ? 0.1 : betterSpeakerNear(state, a) ? 0.55 : 0.15 });
  // しくじり続けた者ほど、通じない相手は避けるほうがよいと考える
  list.push({ factor: 'beast_unreasonable', counter: 'avoid_beasts', score: s.avoidBeastUntil > state.tick ? 0.1 : 0.2 + 0.5 * s.talkLevel });
}

/** 対策：獣の言葉を学ぶ（近くによく通じる者がいれば教わって早く伸びる） */
export function learnBeastTongue(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.energy < 10) return false;
  const teacher = betterSpeakerNear(state, a);
  a.spatial.beastTongue = Math.min(1, a.spatial.beastTongue + (teacher ? LEARN_TAUGHT : LEARN_ALONE));
  a.energy -= 2;
  return true;
}

/** 対策：通訳を頼る（近くのよく通じる者のそばで語りかける。いなければ果たせない） */
export function askInterpreter(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  const o = betterSpeakerNear(state, a);
  if (!o) return false;
  a.spatial.interpreterId = o.id;
  a.spatial.interpreterUntil = until;
  return true;
}
