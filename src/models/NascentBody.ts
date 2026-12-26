/**
 * 形を成していない身体（霧と潮珀から生まれる身体の原型・人型・意識直後）の行き先。
 * AgentBehavior.ts から移した（2026-12-20 decideTarget の種族切替の統合。中身は同じ。測定の印 groundFrom だけ足した）
 */

import { heldSeekPlace, holdSeen, nearestPerceivedAbyssal } from '../engine/HumanoidSense';
import { nearForMeter, noteHumanoidGoal, noteHumanoidMaster, type HumanoidGoal } from '../engine/HumanoidMeter';
import type { Point2D, ShiohakuNode } from './types';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import { bumpIndividual } from '../engine/IndividualMeter';
import { veinsInSight } from '../engine/VeinSight';
import { noteIgnition, noteLingerDistance, noteMaster } from '../engine/IgnitionFunnel';
import { infoDistance } from '../data/informationChannels';
import { attentionOf, seenById } from '../engine/Attention';
import { noteLingerAttention } from '../engine/AttentionMeter';
import { noteAwakened, noteHumanoidTick } from '../engine/AwakeningMeter';
import { TARGET_PUSH_STOP } from './AgentMotion';
import { naturalFoodAtHand } from '../engine/NativeMetabolism';
import { AGE_LINES } from '../data/worldConstants';
import { advanceBasePlan } from '../engine/BaseBuilding';
import { groundFrom } from '../engine/JudgmentMeter';
import { inMountainBands } from './Geography';
import { levelAim } from '../engine/NoWay';

/** 原型が人型を成すまで（ティック） */
const PROTOTYPE_TICKS = 30;
/** 潮珀（鉱脈・海の民）に触れて意識が満ちる速さ（1ティック）と、触れているとみなす距離 */
const AWARENESS_RATE = 0.03;
export const AWARENESS_TOUCH = 0.07;
/** 山を登り終えたとみなす所：山の帯域（結晶峰・霧樹林。地形から引く。以前の y ≤ 0.28） */
/** 意識を得たばかりの山の民が、登り始める前に潮間帯で海の民のそばに佇む長さ（ティック） */
const CONSCIOUS_LINGER = 70;

/**
 * 生まれたばかりの山の民（性質定義 9-2）：原型は霧のなかに漂い、やがて人型を成し、潮珀に触れながら意識を持つ。
 * 意識を持った山の民は山を登り、風化を望む。登る前に海の民と結ばれれば、その子が混血（人間）になる（伴侶がいる間は留まる）
 */
export function behaveNascentHighlander(agent: WorldAgent, state: SimulationWorldState): Point2D {
  if (agent.genesis === 'prototype') {
    agent.intent = '霧と潮珀の原型（形を成しつつある）';
    agent.genesisTimer++;
    if (agent.genesisTimer >= PROTOTYPE_TICKS) {
      agent.genesis = 'humanoid';
      agent.role = '山の民（人型を成したばかり）';
      noteIgnition(state, '人型になった');
    }
    groundFrom('身体の状態');
    return { x: agent.x, y: agent.y - 0.002 };
  }
  if (agent.genesis === 'humanoid') {
    agent.intent = '潮珀に触れ、意識を得ようとしている';
    // 向かう先は、潮珀の結節（場所。今回は変えていない）と、いま知覚している海の民のうち近いほう。
    // 知覚している海の民がいなければ、知覚した海の民を最後に見た場所。どれもなければ既存の徘徊（HumanoidSense）
    let target: { x: number; y: number } | null = null;
    let targetAgent: WorldAgent | null = null;
    let best = Infinity;
    let goal: HumanoidGoal = 'wander';
    // 潮珀の結節は、本人の目に入る結節だけ（人間の採掘と同じ「目に入る」距離。VeinSight）。世界の全結節は走査しない（2026-12-20 その12 A-個体 8）
    const inSight = veinsInSight(state, agent);
    const nearNode: ShiohakuNode | null = inSight[0] ?? null;
    const dNode = nearNode ? Math.hypot(nearNode.x - agent.x, nearNode.y - agent.y) : Infinity;
    bumpIndividual(state, nearNode ? '8 人型:目に入る結節があった（Tick）' : state.shiohakuNodes.length > 0 ? '8 人型:結節は世界にあったが目に入っていない（使わない。Tick）' : '8 人型:結節が世界になかった（Tick）');
    if (nearNode) {
      best = dNode;
      target = nearNode;
      goal = 'node';
    }
    const seen = nearestPerceivedAbyssal(state, agent);
    if (seen.o) holdSeen(state, agent, seen.o);
    if (seen.o && seen.d < best) {
      best = seen.d;
      target = seen.o;
      targetAgent = seen.o;
      goal = 'perceived';
    }
    if (!seen.o) {
      const held = heldSeekPlace(agent, AWARENESS_TOUCH, true);
      if (held && Math.hypot(held.x - agent.x, held.y - agent.y) < best) {
        target = held;
        goal = 'held';
      }
    }
    noteHumanoidGoal(state, agent, goal, targetAgent);
    // 触れているのは、実際にそこにある結節か、いま知覚している海の民だけ（最後に見た場所は触れる相手ではない）
    const touchD = Math.min(dNode, seen.d);
    const touching = touchD <= AWARENESS_TOUCH;
    // 測定のみ：既存の接触の測定（世界で最寄りの結節と海の民。判断には使わない）
    const near = nearForMeter(state, agent);
    noteHumanoidTick(state, agent, near, AWARENESS_TOUCH);
    if (touching) agent.awareness = Math.min(1, agent.awareness + AWARENESS_RATE);
    noteIgnition(state, touching ? '人型:潮珀か海の民に触れたTick' : '人型:触れていないTick');
    if (agent.awareness >= 1) {
      agent.genesis = 'conscious';
      agent.genesisTimer = 0;
      agent.role = '山の民（意識を得たばかり・登る前）';
      noteIgnition(state, '意識を得た');
      noteIgnition(state, agent.isFertile ? '意識を得た時:子を持てる年齢' : agent.age < agent.maxAge * AGE_LINES[agent.species].fertileStart ? '意識を得た時:子を持てる年齢の前' : '意識を得た時:子を持てる年齢の後');
      noteIgnition(state, '意識を得た時の年齢比の和', agent.age / Math.max(1, agent.maxAge));
      // 意識の主は、意識が満ちたティックに触れていた、いま知覚している海の民か潮珀の結節（近いほう）
      const masterAb = seen.o && seen.d <= dNode ? seen.o : null;
      const master: { x: number; y: number } | null = masterAb ?? nearNode;
      // 測定のみ：意識が満ちたティックの接触の内訳と、対象結節の由来・吐き手（記憶対象の決め方には使わない）
      noteAwakened(state, agent, near, AWARENESS_TOUCH, masterAb ?? nearNode);
      noteHumanoidMaster(state, agent, masterAb, !!nearNode);
      if (master) {
        agent.awareOf = masterAb ? { kind: 'abyssal', id: masterAb.id } : { kind: 'node' };
        agent.awareX = master.x;
        agent.awareY = master.y;
        agent.awareSeen = state.tick;
        noteAwareOf(state, agent, masterAb);
        if (masterAb) noteMaster(state, masterAb.id, agent);
      } else noteIgnition(state, '意識を得た時:主も場所もない');
    }
    groundFrom(goal === 'held' ? '最後に見た場所' : target ? '知覚した対象' : '本人の今いる位置＋帯');
    return target ? { x: target.x, y: target.y } : levelAim(state, agent, 0.5);
  }
  // conscious：伴侶がいれば潮間帯に留まり、いなければ山を登る。伴侶の居場所は見える範囲で見えた時だけ覚え直す（全知で追わない）
  const see = infoDistance(state.scale, 'deedSee');
  if (agent.partnerId !== null) {
    noteIgnition(state, '意識:伴侶と留まるTick');
    agent.intent = '登る前に結ばれた海の民と、結ばれた場所（拠点）に留まる';
    // 伴侶が見えれば居場所の記憶は覚え直すが、戻る場所（結ばれた場所・拠点）は伴侶の採食先へ引きずらない
    const p = seenById(state, agent, agent.partnerId, see);
    if (p) {
      agent.mateX = p.x;
      agent.mateY = p.y;
      agent.mateSeen = state.tick;
      noteIgnition(state, '意識:伴侶と留まるTick:伴侶が見えた');
    } else noteIgnition(state, '意識:伴侶と留まるTick:伴侶が見えない');
    // 決めた拠点づくりの往復の間だけ、その往復の行き先（材の帯・建築地）を差し込む（BaseBuilding）
    const haul = advanceBasePlan(state, agent);
    if (haul) {
      groundFrom('記憶');
      return haul;
    }
    if (agent.bondSet) {
      groundFrom('記憶');
      return { x: agent.bondX, y: agent.bondY };
    }
    noteIgnition(state, '意識:伴侶と留まるTick:戻る場所がない（最後に見た伴侶の場所へ）');
    groundFrom(agent.mateSeen < 0 ? '本人の今いる位置＋帯' : '最後に見た場所');
    return agent.mateSeen < 0 ? { x: agent.x, y: agent.y } : { x: agent.mateX, y: agent.mateY };
  }
  // 意識を得たばかりの間は、意識の主（覚えた海の民か潮珀の場所）のそばに佇む。別の相手へは乗り換えない。その間に結ばれなければ山を登る
  agent.genesisTimer++;
  if (agent.genesisTimer === CONSCIOUS_LINGER) {
    noteIgnition(state, '意識:伴侶なく佇み終えた');
    noteLingerEnd(state, agent);
  }
  if (agent.genesisTimer < CONSCIOUS_LINGER && agent.awareOf) {
    noteIgnition(state, '意識:佇むTick');
    if (agent.isFertile) noteIgnition(state, '意識:佇むTick:本人が子を持てる年齢');
    const aw = agent.awareOf;
    if (aw.kind === 'abyssal') {
      const o = seenById(state, agent, aw.id, see);
      if (o) {
        agent.awareX = o.x;
        agent.awareY = o.y;
        agent.awareSeen = state.tick;
        noteIgnition(state, '意識:佇むTick:主が見えた');
        groundFrom('知覚した対象');
        noteLingerAttention(state, '主を覚えた山の民が、見えている主へ');
      } else {
        groundFrom('最後に見た場所');
        if (Math.hypot(agent.x - agent.awareX, agent.y - agent.awareY) <= TARGET_PUSH_STOP) noteIgnition(state, '意識:佇むTick:主が見えず最後に見た場所にいた');
        else noteIgnition(state, '意識:佇むTick:主が見えず最後に見た場所へ向かっていた');
      }
      // 測定のみ：主との実際の距離（判断には使わない）
      const truth = state.agents.find((x) => x.id === aw.id);
      if (truth) noteLingerDistance(state, agent, Math.hypot(truth.x - agent.x, truth.y - agent.y) * state.scale.sizeM);
      if (truth?.homeward && truth.homeward.reached < 0) noteIgnition(state, '意識:佇むTick:主が故郷へ帰る途中');
      else if (truth && truth.cycleState === 'home' && naturalFoodAtHand(truth)) noteIgnition(state, '意識:佇むTick:主が故郷の帯にいる');
      agent.intent = '意識を得たばかり、意識の主（海の民）のそばに佇む';
    } else {
      // 場所を覚えた：実際に接触して蓄積した相手（注意対象）が見えていれば、その相手の今いる所へ。見えていない時は覚えた場所のまま
      const att = attentionOf(state, agent);
      if (att && att.visible) {
        noteLingerAttention(state, '場所を覚えた山の民が、見えている注意対象へ');
        agent.intent = '意識を得たばかり、潮珀のそばで接触した海の民（注意対象）のそばに佇む';
        groundFrom('知覚した対象');
        return { x: att.x, y: att.y };
      }
      if (att) noteLingerAttention(state, `場所を覚えた山の民：注意対象は見えていない（覚えた場所のまま）`);
      noteIgnition(state, Math.hypot(agent.x - agent.awareX, agent.y - agent.awareY) <= TARGET_PUSH_STOP ? '意識:佇むTick:覚えた場所にいた' : '意識:佇むTick:覚えた場所へ向かっていた');
      agent.intent = '意識を得たばかり、意識の満ちた潮珀のそばに佇む';
      groundFrom('記憶');
    }
    return { x: agent.awareX, y: agent.awareY };
  }
  if (inMountainBands(agent)) {
    noteIgnition(state, '意識:伴侶なく登り終えた');
    agent.genesis = 'climbed';
    agent.role = '山の民';
    agent.cycleState = 'home';
  }
  agent.intent = '意識を得て、風化を望み山を登る';
  groundFrom('本人の今いる位置＋帯');
  return levelAim(state, agent, 0.15);
}

/** 測定のみ：意識の主を覚えた時の内訳（判断には戻さない） */
function noteAwareOf(state: SimulationWorldState, h: WorldAgent, o: WorldAgent | null): void {
  if (!o) {
    noteIgnition(state, '意識を得た時:場所（潮珀の結節）を覚えた');
    return;
  }
  noteIgnition(state, '意識を得た時:主（海の民）を覚えた');
  noteIgnition(state, '意識を得た時:主の年齢比の和', o.age / Math.max(1, o.maxAge));
  noteIgnition(state, '意識を得た時:主の濁りの和', o.noise);
  noteIgnition(state, `意識を得た時:主が${o.sex !== h.sex ? '異性' : '同性'}`);
  if (o.partnerId !== null) noteIgnition(state, '意識を得た時:主に既に伴侶あり');
  noteIgnition(state, `意識を得た時:主が${o.isFertile ? '子を持てる年齢' : o.age < o.maxAge * AGE_LINES[o.species].fertileStart ? '子を持てる年齢の前' : '子を持てる年齢の後'}`);
  if (o.cooldown > 0) noteIgnition(state, '意識を得た時:主が出産後の冷却中');
  if (o.formerHuman) noteIgnition(state, '意識を得た時:主が元人間');
  if (o.sex !== h.sex && o.partnerId === null && o.cooldown === 0 && !o.formerHuman) noteIgnition(state, '意識を得た時:主と結ばれうる（異性・無伴侶・冷却なし・元人間でない）');
}

/** 測定のみ：伴侶なく佇み終えた理由（覚えた主の今の状態。判断には戻さない） */
function noteLingerEnd(state: SimulationWorldState, h: WorldAgent): void {
  const aw = h.awareOf;
  const why = (r: string): void => noteIgnition(state, `意識:伴侶なく佇み終えた理由:${r}`);
  if (!aw) return why('主も場所もない');
  if (aw.kind === 'node') return why('場所を覚えた（その場で結ばれなかった）');
  const o = state.agents.find((x) => x.id === aw.id);
  if (!o) return why('主が亡くなった');
  if (o.sex === h.sex) return why('主が同性');
  if (o.partnerId !== null) return why('主に伴侶がいる');
  if (o.formerHuman) return why('主が元人間');
  if (o.cooldown > 0 || h.cooldown > 0) return why('出産後の冷却');
  if (state.tick - h.awareSeen > 1) return why('主が見える範囲にいなかった');
  return why('主と結ばれうるが蓄積が届かなかった');
}

