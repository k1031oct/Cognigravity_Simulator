/**
 * 個体間の認知重力相互作用・斥力・W伝播・反逆蓄積・ボンディング・物理移動（DATA_FLOW.md Step 2e〜2f 準拠）
 */

import { bodySpeed, reactionPush } from '../engine/ReactionMove';
import { noteReactionMove } from '../engine/ReactionMoveMeter';
import { asymmetricInfluence, notePerceivedPresence } from '../engine/Relations';
import { spatialStep } from '../engine/space/SpatialMovement';
import { mistOf } from '../engine/space/Climate';
import { isInWater } from '../engine/space/Terrain';
import { markGuard } from '../engine/ConceptEmergence';
import { mechanisms } from '../engine/Mechanisms';
import { auditCandidates } from '../engine/InformationPropagation';
import type { EnvClocks, Point2D } from './types';
import { HUMAN_BOND_THRESHOLD } from '../data/worldConstants';
import type { SimulationWorldState } from './WorldState';
import type { WorldAgent } from './WorldAgent';
import type { SeededRandom } from '../utils/prng';
import { clamp } from '../utils/math';
import { guessedForce, guessedMateTerms } from '../engine/WForces';
import { addBondProgress, bondBias, partnerStrainStep } from '../engine/MateBonds';
import { canBond } from '../engine/PopulationCarryingCapacity';
import { applyTurbidityPressure } from '../engine/DecomposerEngine';
import { noteBonded, noteIgnition, notePairBond, notePairStage } from '../engine/IgnitionFunnel';
import { noteCausal } from '../engine/EmergenceMeter';
import { AT_VENUE_M } from '../engine/Venues';
import { infoDistance } from '../data/informationChannels';
import { inNativeMetabolism } from '../engine/NativeMetabolism';
import { AWAY_MIN_ENERGY, HUNGRY_NATIVE } from './NativeSocialLife';
import { noteContact } from '../engine/IgnitionFunnel';
import { attentionOf } from '../engine/Attention';
import { KidTrace } from '../engine/ChildMoveMeter';
import { noteApproachHeld, noteApproachUsed } from '../engine/AttentionMeter';
import { perceivesPerson, personFix } from '../engine/InterpreterSense';
import { guessOf, seeDeed } from '../engine/WInference';
import { noteWI } from '../engine/WInferenceMeter';
import { heldOffer, mateIntent } from '../engine/MateConsent';
import { notePendingGate, noteOffererFix } from '../engine/MateConsentMeter';
import { noteApproachPerception, noteBondMemoryGate, noteCopresentBond, notePartnerHold } from '../engine/CopresenceMeter';
import { bumpIndividual } from '../engine/IndividualMeter';
import { noteW4Input } from '../engine/Upbringing';
import { levelOf } from './Geography';
import { MIST_LINE_LEVEL } from '../engine/BellGuide';

/** 個体どうしの力の場の半径を決めた基準の広さ（m）。ワールドの広さとの比で縮める（懐胎・拠点の入口の「そば」も同じ k で縮める。WorldProcesses） */
export const FORCE_REFERENCE_SIDE_M = 1600;
/** 目的地へ押す力が止まる距離（正規化座標。ワールドの広さで縮めていない） */
export const TARGET_PUSH_STOP = 0.015;

/**
 * ターゲットへの推進力・近傍個体との相互作用・座標更新・境界越境判定を適用する
 */
/** 伴侶への接近維持の強さ（1ティック）と止まる距離（基準の広さの正規化座標）。W の引力による接近の上限・尺度にも使う */
const PARTNER_HOLD_PULL = 0.0032;
const PARTNER_HOLD_STOP = 0.022;

/**
 * W の引力による局所的な接近を抑える理由（生理と既に始まっている身体の往復が先）。抑えないなら null。
 * 帰還中（homeward）・伴侶の採食の往復中（forage）・伴侶がいる（既存の接近維持）・海と山の民が既存の生理の線を下回っている
 */
function wApproachHeldBy(a: WorldAgent): string | null {
  if (a.homeward) return '帰還中';
  if (a.forage) return '採食の往復中';
  if (a.partnerId !== null) return '伴侶あり（既存の接近維持）';
  if (inNativeMetabolism(a) && (a.satiety < HUNGRY_NATIVE || a.energy < AWAY_MIN_ENERGY)) return '生理の線以下';
  return null;
}

/** 濃霧の毒が体に溜まる速さ（1ティック・霧の濃さ1あたり）と、霧の外で抜ける速さ */
const MIST_POISON_RATE = 0.9;
/** 人間どうしの一組あたりの考え方の伝播（1ティック・影響の大きさ1あたり） */
const HUMAN_W_TRANSFER = 0.0001;
/** 意識直後の異種の伴侶成立の閾値（従来の値 20 の写し） */
const CROSS_BOND_THRESHOLD = 20;
const MIST_POISON_RECOVERY = 0.15;
/** 防護具をつけた人に溜まる毒の割合 */
const PROTECTIVE_GEAR_FACTOR = 0.3;
/** 濁りが毒として体に残り始める濃さと、その速さ（1ティック） */
const TURBID_POISON_NOISE = 60;
const TURBID_POISON_RATE = 0.05;

export function applyAgentInteractionsAndMovement(
  agent: WorldAgent,
  target: Point2D,
  env: EnvClocks,
  state: SimulationWorldState,
  rng: SeededRandom
): void {
  const allAgents = state.agents;
  // 測定のみ：年齢由来で働けない子の座標の動きを力ごとに分ける（ChildMoveMeter）
  const kt = agent.species === 'human' && agent.tooYoungToWork ? new KidTrace(agent) : null;

  const dx = target.x - agent.x;
  const dy = target.y - agent.y;
  const dist = Math.hypot(dx, dy) || 0.001;
  const speed = bodySpeed(agent);

  // 流体の重さ・風・霧で歩みが変わり、霧の中では迷い、危ない所は避ける（engine/space/SpatialMovement）
  const step = spatialStep(state, agent, dx, dy, dist);
  // 測定のみ：目的地へ押す力の止まる距離（0.015）の内だが、場所に着いたとみなす距離（Venues.AT_VENUE_M）の外にいるティック
  if (dist <= TARGET_PUSH_STOP && dist * state.scale.sizeM > AT_VENUE_M) noteCausal(state, `move:${agent.species}:押す力が止まったが着いていないTick`);
  else if (dist * state.scale.sizeM <= AT_VENUE_M) noteCausal(state, `move:${agent.species}:目的地に着いているTick`);
  if (dist > TARGET_PUSH_STOP || step.leave) {
    agent.vx += step.ux * speed * step.mul;
    agent.vy += step.uy * speed * step.mul;
  }
  kt?.mark('目標へ押す力（避ける・救助の向きを含む）');
  // 脅威への反応（逃げる・向かう・通訳のそばへ寄る）は、前の Tick に置かれた点への力として、目標へ押す力と同じ身体の因果を通って足される（ReactionMove）。目標は書き換えない
  const react = reactionPush(state, agent);
  if (react) {
    agent.vx += react.dx;
    agent.vy += react.dy;
  }
  kt?.mark('脅威への反応の力');

  const myRepel = agent.getRepulsion();
  // 人と人の距離（影響圏・間合い・伴侶との距離）は、基準の1辺1600m で決めた値と同じメートルに揃える
  const k = FORCE_REFERENCE_SIDE_M / state.scale.sizeM;
  const influenceRadius = 0.075 * Math.sqrt(Math.max(0.1, agent.scaleFactor)) * k;
  const maxCheckBox = Math.max(0.09 * k, influenceRadius);
  // どの作用も届かない距離（影響圏・いちばん広い間合いのうち大きいほう）。これより遠い相手は近似率も計算せず飛ばす
  const reach = Math.max(influenceRadius, 0.052 * myRepel * k);

  // 個体が多い規模では、空間の区切りで近くの候補だけを調べる（順番は全員を調べるときと同じ）
  const candidates = state.agentGrid ? state.agentGrid.candidates(agent.x, agent.y, maxCheckBox + 0.05 * k) : allAgents;
  if (state.agentGrid && mechanisms.gridAudit) auditCandidates(state, agent.x, agent.y, maxCheckBox, 0.05 * k, candidates);
  // W の引力による局所的な接近：影響圏内で見える距離（deedSee）にいる相手のうち、引力のいちばん強い一人（同点は id の小さい人）。
  // 斥力は既存の間合い（minSpace の広がりと押し返し）で効く。目的地は書き換えず、速度へ偏りを足すだけ
  const seeR = infoDistance(state.scale, 'deedSee');
  // 注意（Attention）：覚えた主、または実際に接触して蓄積した相手のうち蓄積が最も大きい一人が見えていて引力の候補なら、一般の最強引力より優先する。
  // 引力が 0 以下の相手は従来どおり接近の候補にならない（斥力による間合いは消さない）。注意対象がいなければ一般の W 接近は従来どおり
  type Approach = { o: WorldAgent; pull: number; push: number; dx: number; dy: number; d: number; stop: number };
  const att = attentionOf(state, agent);
  let approach: Approach | null = null;
  let attApproach: Approach | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const other = candidates[i];
    if (other.id === agent.id) continue;

    const odx = other.x - agent.x;
    const ody = other.y - agent.y;
    if (Math.abs(odx) > maxCheckBox || Math.abs(ody) > maxCheckBox) continue;

    const odist = Math.hypot(odx, ody) || 0.001;
    // 測定のみ：伴侶形成の距離（0.085k）の内にいるのに、影響圏の外で相互作用として数えられない組（IgnitionFunnel）
    if (odist < 0.085 * k && odist >= influenceRadius && agent.partnerId !== other.id) {
      if (agent.species === 'highlander' && other.species === 'abyssal') noteIgnition(state, `${agent.genesis === 'conscious' ? '意識直後' : '越境・残留'}:距離内だが影響圏外Tick`);
      else if (agent.species === 'human' && other.species === 'human' && agent.id < other.id) noteCausal(state, 'hum:距離内だが影響圏外Tick');
    }
    if (odist >= reach && agent.partnerId !== other.id) continue;
    // W の軸ごとの引力と斥力（近似率 S は行動に使わない。WForces）。相手の W は本物ではなく、本人の接触の記憶にある
    // その相手への推量（WInference.guessOf）で読む。推量が無ければ既存の既定の形（引力・斥力 0）。2026-12-21 判断24（M-09・M-10）
    const myGuess = guessOf(agent, other.id);
    const force = guessedForce(agent.w, myGuess);
    noteWI(state, myGuess ? '引力斥力:推量を使った（Tick×組）' : '引力斥力:推量なしで既定（引力斥力0。Tick×組）');
    const isCrossSpecies =
      agent.species !== other.species &&
      ((agent.species === 'highlander' && other.species === 'abyssal') ||
        (agent.species === 'abyssal' && other.species === 'highlander'));

    // 知覚した居合わせ → 本人の接触の記憶（2026-12-21 ユーザー判断。言葉の理解は条件にしない）。
    // 範囲は伴侶形成の蓄積の居合わせと同じ：影響圏の内かつ 0.085k の内で、本人（agent）が相手を実際に知覚している時。
    // 本人の番に本人の知覚を通して書く（世界の側からの一括書き込みはしない）。書いた後に、同じ Tick の蓄積のゲートが本人の記憶を読む
    if (odist < influenceRadius && odist < 0.085 * k && perceivesPerson(state, agent, other)) notePerceivedPresence(state, agent, other);

    // 伴侶との接近維持（同行）：調べる箱の内にいて、いま実際に知覚できている伴侶だけ（既存の視界の定義。InterpreterSense.perceivesPerson）。
    // 霧・遮蔽で知覚できない伴侶の今の位置へは引かない（最後に見た場所への帰りは既存の目標の側：山の民の mateX・mateY など）
    if (agent.partnerId === other.id) {
      const partnerSeen = perceivesPerson(state, agent, other);
      // 伴侶の継続：W4 の絶対値と引力が支え、W4 の差と斥力が摩擦として溜まる（MateBonds）。そばにいて知覚できた1ティックだけ
      if (agent.species === 'human' && other.species === 'human' && odist < 0.085 * k) {
        noteCopresentBond(state, '伴侶の摩擦（そばにいる1Tick）', partnerSeen);
        if (partnerSeen) partnerStrainStep(state, agent, other, force);
      }
      if (!partnerSeen) {
        notePartnerHold(state, agent, false, false);
        continue;
      }
      if (odist > PARTNER_HOLD_STOP * k) {
        agent.vx += (odx / odist) * PARTNER_HOLD_PULL;
        agent.vy += (ody / odist) * PARTNER_HOLD_PULL;
        notePartnerHold(state, agent, true, true);
      } else notePartnerHold(state, agent, true, false);
      continue;
    }

    // 間合い：引力が弱いほど・斥力が強いほど広い（両方高い相手は近づきつつ摩擦も残る。w4 の斥力は myRepel）
    const minSpace = (0.020 + (1 - force.pull) * 0.016 + force.push * 0.032) * myRepel * k;
    if (odist < minSpace) {
      const push = ((minSpace - odist) / minSpace) * 0.0030 * myRepel;
      agent.vx -= (odx / odist) * push;
      agent.vy -= (ody / odist) * push;
      // 測定のみ：斥力で広がった間合いの押し返しが効いた Tick
      if (force.push > 0 && odist < influenceRadius) noteCausal(state, `wbias:斥力の間合いが効いたTick:${agent.species}→${other.species}`);
    }

    // 影響圏内での W 伝播・反逆思想蓄積・滞在ボンディング
    if (odist < influenceRadius) {
      if (agent.id < other.id) noteContact(state, agent, other);
      if (att && other.id === att.id && force.pull <= 0 && odist <= seeR) noteCausal(state, 'attn:接近:注意対象が見えているが引力が0（接近の候補にならない）');
      if (force.pull > 0) {
        if (odist > seeR) noteCausal(state, 'wbias:影響圏内だが見える距離の外（接近の候補にしない）');
        else {
          // 接近の候補は、見える距離の内で、いま実際に知覚できている相手だけ（霧・遮蔽で知覚できない相手の今の位置へは寄らない）。
          // 知覚の判定は、注意対象か、いまの最強の候補を置き換える相手にだけ行う（置き換えない相手は判定しなくても結果は同じ）
          const isAtt = !!att && other.id === att.id;
          const wins = !approach || force.pull > approach.pull || (force.pull === approach.pull && other.id < approach.o.id);
          if (isAtt || wins) {
            const seen = perceivesPerson(state, agent, other);
            noteApproachPerception(state, agent, isAtt, seen);
            if (seen) {
              const cand: Approach = { o: other, pull: force.pull, push: force.push, dx: odx, dy: ody, d: odist, stop: Math.max(PARTNER_HOLD_STOP * k, minSpace) };
              if (isAtt) attApproach = cand;
              if (wins) approach = cand;
            }
          }
        }
      }
      const bothStranded =
        agent.cycleState === 'stranded' && other.cycleState === 'stranded';
      const tidalPair =
        bothStranded ||
        ((agent.cycleState === 'stranded' || other.cycleState === 'stranded') &&
          agent.getZone() === 'tidal' &&
          other.getZone() === 'tidal');
      // 人どうしの考え方の伝播は、近くにいる人の数だけ重なる（町では何十人もの影響を同時に受ける）。
      // 一人ひとりの考え方が溶けて一つにならないよう、人間どうしでは一組あたりの伝播を細くする（性質定義 6-7：傾向の伝播は個人間の相互影響）
      const humanPair = agent.species === 'human' && other.species === 'human';
      // 人間どうしの寄りは非対称の重み（受け手の W × 重み行列 × 受け手が推し量った送り手の W）で決まり、負なら離れる（Relations）。
      // 近づくかどうか（近似率）とは別系統
      // 受け手（other）が送り手（agent）をいま知覚している時だけ、受け手は送り手の行いを見て推量を動かし（WInference.seeDeed）、
      // 受け手の側で自分の W を、受け手本人の推量（送り手の本物の W ではない）へ寄せる（2026-12-20 設計判断項目4）。
      // 影響圏の内にいるだけで、知覚していない相手の W を書き換えない（2026-12-20 その12 A-個体 12）。推量が無ければ寄せない（既定）
      const otherSees = perceivesPerson(state, other, agent);
      if (otherSees) {
        seeDeed(state, other, agent);
        const g = guessOf(other, agent.id);
        const transferRate = !g
          ? 0
          : isCrossSpecies && tidalPair
            ? 0.03
            : humanPair
              ? HUMAN_W_TRANSFER * asymmetricInfluence(other.w, g) * agent.scaleFactor
              : 0.002 * agent.scaleFactor;
        if (!g) {
          noteWI(state, '伝播:受け手が送り手を知覚・推量なしで既定（寄せない。Tick×組）');
        } else if (transferRate !== 0) {
          const w4Before = other.w[3];
          for (let k = 0; k < 4; k++) {
            other.w[k] = clamp(other.w[k] + (g[k] - other.w[k]) * transferRate, -1, 1);
          }
          // 出生した子の w4 の蓄積（測定のみ。受け手が送り手を知覚した後なので数え分けない。Upbringing）
          if (other.upbringing) noteW4Input(state, other, w4Before, 'そばで知覚した人の言動（W の伝播）', agent.id, null);
          bumpIndividual(state, '12 Wの伝播:受け手が送り手を知覚して自分のWを寄せた（Tick×組）');
          noteWI(state, '伝播:推量を寄せる先にした（Tick×組）');
        }
      } else bumpIndividual(state, '12 Wの伝播:影響圏の内だが受け手が送り手を知覚していない（寄せない。Tick×組）');

      // 理不尽の蓄積：斥力（摩擦）× 高w4 で自種族への反逆思想が育つ。引力で打ち消さない
      if ((agent.species === 'highlander' || agent.species === 'abyssal') && force.push > 0) {
        const w4Factor = 0.4 + 0.6 * Math.max(0, agent.w[3]);
        agent.rebellion = clamp((agent.rebellion || 0) + force.push * 0.35 * w4Factor, 0, 100);
      }

      // 異種間（海×山）の取り残され滞在ボンディング
      // 混血の定義（性質定義 9-2）：意識を持ったばかりで山を登る前の山の民と、海の民が交わる
      const nascentPair = (agent.species === 'highlander' ? agent : other).genesis === 'conscious';
      // 測定のみ：異種の組の段（山の民の側から数える。IgnitionFunnel）
      if (isCrossSpecies && agent.species === 'highlander' && odist < 0.085 * k) crossFunnel(state, agent, other, nascentPair, tidalPair);
      // 測定のみ：本人（agent）が相手（other）の申し出の表れを覚えている組で、本人の番に既存の組の条件のどれで止まったか（MateConsentMeter）
      if (isCrossSpecies && odist < 0.085 * k && heldOffer(agent, other.id)) notePendingGate(state, '意識直後の異種', crossGateOf(state, agent, other, nascentPair, tidalPair));
      if (isCrossSpecies && (tidalPair || nascentPair) && odist < 0.085 * k) {
        agent.gainTransgression(rng.range(0.3, 0.8), state);
        if (
          nascentPair &&
          !agent.formerHuman &&
          !other.formerHuman &&
          agent.partnerId === null &&
          other.partnerId === null &&
          agent.sex !== other.sex &&
          nascentMayBond(agent, other) &&
          agent.cooldown === 0 &&
          other.cooldown === 0 &&
          copresent(state, agent, other, '伴侶形成の蓄積（意識直後の異種）') &&
          inContactMemory(state, agent, other)
        ) {
          // 伴侶形成の蓄積は相手ごと（MateBonds）。W4 の絶対値が押し、引力で偏り、W4 の差と斥力が鈍らせる。
          // 蓄積は、同じ場所にいて実際に知覚できた相手との間だけ（copresent）。
          // 関係の蓄積は子を持てる年齢の前から進む（年齢は新しく身ごもる時だけ見る。WorldProcesses）。
          // 意識の主（海の民）を覚えた山の民は、その主との実際の接触でだけ蓄積する
          // 相手の W4 は本人の推量で読む（判断24。M-12。推量なしは W の項 0）
          const mt = guessedMateTerms(agent.w, myGuess);
          noteWI(state, myGuess ? '蓄積:推量を使った:意識直後の異種（Tick×組）' : '蓄積:推量なしで既定（Wの項0）:意識直後の異種（Tick×組）');
          const gain = (0.35 + 1.7 * (mt.drive + force.pull)) * (1 - 0.5 * clamp(mt.friction + force.push, 0, 1)) * (bothStranded ? 1 : 0.6);
          const bond = addBondProgress(state, agent, other, gain);
          notePairBond(state, 'ign:意識直後', agent, other, bond);
          // 伴侶成立は一方ずつの相互同意（MateConsent）：本人の蓄積が閾値に達した時、本人が相手の申し出の表れを知覚して覚えていれば
          // 本人が同意して成立（相手の内部は読まない。判断23）。覚えていなければ本人が申し出る（行為として表れ、相手が知覚すれば覚える）だけで、
          // partnerId は書かない（相手が相手自身の番に同意するまで待つ）
          if (mateIntent(state, agent, other, bond, CROSS_BOND_THRESHOLD, '意識直後の異種') === 'consented') {
            notePairStage(state, 'ign:意識直後', '伴侶成立', 7, agent, other);
            if (!agent.canConceiveWith(other)) notePairStage(state, 'ign:意識直後', '伴侶成立:年齢前', 7.5, agent, other);
            // 伴侶の居場所の覚え：同意した本人（agent）は相手をいま知覚している（copresent）。申し出た側（other）は、
            // いま知覚していればその位置、知覚していなければ本人の最後に見た場所（personFix）。どちらもなければ覚えを書き換えない
            const hl = agent.species === 'highlander' ? agent : other;
            const ab = hl === agent ? other : agent;
            agent.mateX = other.x;
            agent.mateY = other.y;
            agent.mateSeen = state.tick;
            const fix = personFix(state, other, agent.id, agent);
            noteOffererFix(state, fix ? fix.how : 'none');
            if (fix) {
              other.mateX = fix.x;
              other.mateY = fix.y;
              other.mateSeen = state.tick;
            }
            // 結ばれた場所：双方がその時に実際にいた場所を戻る場所として覚える（拠点が整えば拠点に置き換わる）
            for (const x of [hl, ab]) {
              x.bondX = x.x;
              x.bondY = x.y;
              x.bondSet = true;
            }
            noteBonded(state, hl, ab);
            agent.partnerId = other.id;
            other.partnerId = agent.id;
            agent.bondWith = [];
            other.bondWith = [];
            agent.gestationTimer = 0;
          }
        }
      }

      // 人間同士の滞在ボンディング（w4 > 0 が少子化ゲートとして機能。刹那・無関心の w4 < 0 では誰とも結ばれない）
      if (
        agent.species === 'human' &&
        other.species === 'human' &&
        odist < 0.085 * k
      ) {
        if (agent.id < other.id) humanFunnel(state, agent, other);
        // 測定のみ：本人（agent）が相手（other）の申し出の表れを覚えている組で、本人の番にどの条件で止まったか（MateConsentMeter）
        if (heldOffer(agent, other.id)) notePendingGate(state, '人間同士', humanGateOf(state, agent, other));
        const heritageSim = 1.0 - Math.abs(agent.heritage - other.heritage) * 0.5;

        if (
          canBond(agent, other) &&
          agent.partnerId === null &&
          other.partnerId === null &&
          agent.canConceiveWith(other) &&
          agent.cooldown === 0 &&
          other.cooldown === 0 &&
          copresent(state, agent, other, '伴侶形成の蓄積（人間同士）')
        ) {
          // 伴侶形成（docs/human-emergence-causal-repair-spec-2026-12-14.md 第1段階）：双方の |W4| が押し、
          // 相手選びは w1〜w3 の引力・言葉・接触の履歴と信頼で偏る。W4 の差と斥力は摩擦として鈍らせる。硬い適合閾値は置かない
          // 相手の W4 は本人の推量で読む（判断24。M-19。推量なしは W の項 0）
          const mt = guessedMateTerms(agent.w, myGuess);
          noteWI(state, myGuess ? '蓄積:推量を使った:人間同士（Tick×組）' : '蓄積:推量なしで既定（Wの項0）:人間同士（Tick×組）');
          const gain =
            (0.5 * mt.drive + 0.5 * force.pull + 0.2) *
            (1 - 0.5 * clamp(mt.friction + force.push, 0, 1)) *
            (1.2 + heritageSim * 0.8) *
            bondBias(agent, other) * 2;
          const bond = addBondProgress(state, agent, other, gain);
          notePairBond(state, 'hum', agent, other, bond);
          // 伴侶成立は一方ずつの相互同意（MateConsent）。本人が同意した時だけ双方の partnerId を書く
          if (mateIntent(state, agent, other, bond, HUMAN_BOND_THRESHOLD, '人間同士') === 'consented') {
            notePairStage(state, 'hum', '伴侶成立', 7, agent, other);
            agent.partnerId = other.id;
            other.partnerId = agent.id;
            agent.bondWith = [];
            other.bondWith = [];
            agent.gestationTimer = 0;
            other.gestationTimer = 0;
          }
        }
      }
    }
  }

  kt?.mark('間合いの押し返し');
  // 一般の最強引力の相手（従来の選び方）と、注意対象が見えていればその相手のどちらを使うか
  const plainApproach = approach as Approach | null;
  if (attApproach) approach = attApproach;
  if (approach) {
    const pair = `${agent.species}→${approach.o.species}`;
    const held = wApproachHeldBy(agent);
    if (held) {
      noteCausal(state, `wbias:接近を抑えた:${held}`);
      if (attApproach) noteApproachHeld(state, agent, att, held);
    } else if (approach.d > approach.stop) {
      noteApproachUsed(state, agent, att, approach.o, plainApproach ? plainApproach.o : null);
      // 引力の強さ（0〜1）× 伴侶への接近維持の強さ。止まる距離は伴侶の距離と、その相手との間合いの大きいほう
      agent.vx += (approach.dx / approach.d) * PARTNER_HOLD_PULL * approach.pull;
      agent.vy += (approach.dy / approach.d) * PARTNER_HOLD_PULL * approach.pull;
      if (kt) kt.approachTo = approach.o;
      noteCausal(state, `wbias:接近が効いたTick:${pair}`);
      noteCausal(state, 'wbias:接近の引力（計）', approach.pull);
      if (approach.push > 0) noteCausal(state, `wbias:引力と斥力がともにある相手へ接近したTick:${pair}`);
      if (approach.d > seeR) noteCausal(state, 'wbias:見えていない相手へ効いた');
    } else {
      noteCausal(state, `wbias:引力の相手が間合いの内にいた（接近不要）Tick:${pair}`);
      if (approach.push > 0) noteCausal(state, `wbias:引力と斥力がともにある相手と間合いの内Tick:${pair}`);
    }
  }

  kt?.mark('Wの接近');
  // 速度減衰と座標クランプ
  agent.vx *= 0.84;
  agent.vy *= 0.84;
  const from = react ? { x: agent.x, y: agent.y } : null;
  const raw = react ? { x: agent.x + agent.vx, y: agent.y + agent.vy } : null;
  agent.x = clamp(agent.x + agent.vx, 0.04, 0.96);
  agent.y = clamp(agent.y + agent.vy, 0.04, 0.96);
  if (react && from && raw) noteReactionMove(state, agent, from, raw, react);
  kt?.finish(state, agent.intent.startsWith('年齢でまだ働けない'), !!step.leave);

  // Step 2f: 領域越境カウントと境界事故（半塩化・白霧失語）
  const currentZone = agent.getZone();
  if (currentZone !== agent.lastZone) {
    agent.transgressionCount++;
    state.totalTransgressions++;
    agent.gainTransgression(rng.range(6, 11), state);
    agent.lastZone = currentZone;
  }

  if (agent.species === 'human') {
    if (isInWater(state, agent, env.tideLevel)) {
      agent.saltLevel += 0.85 * (agent.hasGear ? PROTECTIVE_GEAR_FACTOR : 1) * markGuard(agent, state.tick) * agent.body.saltIntake;
      agent.noise += 0.4;
      agent.gainTransgression(0.5, state);
    }
    // 濃霧は毒：吸うほど体が霧に満たされていく（満ちると、山寄りの血なら風の民へ、そうでなければ霧に溶けて死ぬ）
    // 毒場の印（概念の実体）を知っている人は、印の近くで毒を浴びる量が減る（ConceptEmergence）
    const guard = (agent.hasGear ? PROTECTIVE_GEAR_FACTOR : 1) * markGuard(agent, state.tick);
    // 濁り（思考の濁り noise）も霧と同じ毒：濃く溜まった濁りは体に塩となって残る（塩化は毒の進行）
    // 分解の滞りによる場所の濁りも、思考の濁りと塩化を押し上げる（分解者層）
    applyTurbidityPressure(state, agent, guard * agent.body.saltIntake);
    if (agent.noise > TURBID_POISON_NOISE) agent.saltLevel += TURBID_POISON_RATE * ((agent.noise - TURBID_POISON_NOISE) / (100 - TURBID_POISON_NOISE)) * guard * agent.body.saltIntake;
    // 霧の濃さは世界一律ではなく、足元の値（谷に溜まり、建物や集落では薄い）
    const mistHere = mistOf(agent, env);
    if (levelOf(agent) < MIST_LINE_LEVEL && mistHere > 0.45) agent.etherealness = Math.min(100, agent.etherealness + MIST_POISON_RATE * mistHere * guard * agent.body.mistIntake);
    else if (agent.etherealness > 0) agent.etherealness = Math.max(0, agent.etherealness - MIST_POISON_RECOVERY);
    if (levelOf(agent) < MIST_LINE_LEVEL && mistHere > 0.45 && !agent.isMute) {
      // 失語（霧の毒の体への作用。分類B）と、霧が濁りを洗う作用（霧浴と同じ）は残す。W を固定値（w[1]=−0.85）に書き換えない。
      // 言葉を失った後の W は、その後の接触・指折り語の語りで動く（2026-12-20 その12 A-個体 13）
      agent.isMute = true;
      state.muteEvents++;
      bumpIndividual(state, '13 失語:霧の線の向こうで言葉を失った（Wは書き換えない）');
      agent.noise = 0;
      agent.gainTransgression(20, state);
    }
  }
}

/**
 * 居合わせ：既存の距離条件を満たした組で、a が o をいま実際に知覚できているか（既存の視界の定義。InterpreterSense.perceivesPerson）。
 * 関係の蓄積は知覚できた相手との間だけで起きる。測定（CopresenceMeter）に数える
 */
function copresent(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, path: '伴侶形成の蓄積（人間同士）' | '伴侶形成の蓄積（意識直後の異種）'): boolean {
  const seen = perceivesPerson(state, a, o);
  noteCopresentBond(state, path, seen);
  return seen;
}

/**
 * 伴侶の蓄積のゲート（2026-12-21 ユーザー判断。M-09／M-12 の系路）：相手 o が本人 a の接触の記憶に載っている時だけ蓄積が進む。
 * 載っていない相手との蓄積は進まない
 */
function inContactMemory(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): boolean {
  const known = a.contacts.some((c) => c.fromId === o.id);
  noteBondMemoryGate(state, a, known);
  return known;
}

/**
 * 測定のみ（IgnitionFunnel）：山の民 a と海の民 b が伴侶形成の距離内・影響圏内にいる1ティック。
 * 既存の条件の順に、どの段まで満たしたかを数える（判断には戻さない）
 */
function crossFunnel(state: SimulationWorldState, a: WorldAgent, b: WorldAgent, nascent: boolean, tidal: boolean): void {
  const pre = nascent ? 'ign:意識直後' : tidal ? 'ign:越境・残留' : 'ign:その他の異種';
  notePairStage(state, pre, '距離内', 0, a, b);
  if (nascent) {
    // 意識直後の組：蓄積の条件の順（覚えた主か → 無伴侶 → 異性 → 冷却 → 元人間）。年齢は蓄積の条件から外したので別欄
    if (a.awareOf?.kind === 'abyssal') {
      if (a.awareOf.id !== b.id) return void noteIgnition(state, '意識直後:覚えた主でない海の民と距離内Tick');
      notePairStage(state, pre, '覚えた主', 0.5, a, b);
    } else if (a.awareOf?.kind === 'node') notePairStage(state, pre, '覚えた場所で触れた海の民', 0.5, a, b);
    if (a.partnerId !== null || b.partnerId !== null) return;
    notePairStage(state, pre, '双方無伴侶', 1, a, b);
    if (a.sex === b.sex) return;
    notePairStage(state, pre, '異性', 2, a, b);
    if (a.cooldown > 0 || b.cooldown > 0) return;
    notePairStage(state, pre, '冷却なし', 4, a, b);
    if (a.formerHuman || b.formerHuman) return;
    notePairStage(state, pre, '元人間でない', 5, a, b);
    notePairStage(state, pre, '蓄積', 6, a, b);
    if (a.isFertile && b.isFertile) notePairStage(state, pre, '双方子を持てる年齢', 3, a, b);
    else {
      notePairStage(state, pre, '蓄積:年齢前', 6.5, a, b);
      noteIgnition(state, `意識直後:蓄積中に年齢前:${!a.isFertile && !b.isFertile ? '双方' : !a.isFertile ? '山の民' : '海の民'}`);
    }
    return;
  }
  if (a.partnerId !== null || b.partnerId !== null) return;
  notePairStage(state, pre, '双方無伴侶', 1, a, b);
  if (a.sex === b.sex) return;
  notePairStage(state, pre, '異性', 2, a, b);
  if (!a.isFertile || !b.isFertile) {
    noteIgnition(state, `${pre.slice(4)}:年齢で落ちた:${!a.isFertile && !b.isFertile ? '双方' : !a.isFertile ? '山の民' : '海の民'}`);
    return;
  }
  notePairStage(state, pre, '双方子を持てる年齢', 3, a, b);
  if (a.cooldown > 0 || b.cooldown > 0) return;
  notePairStage(state, pre, '冷却なし', 4, a, b);
  if (a.formerHuman || b.formerHuman) return;
  notePairStage(state, pre, '元人間でない', 5, a, b);
}

/** 測定のみ：異種の組で、本人の番に伴侶形成の蓄積の条件のどれで止まったか（条件の順。copresent の測定は数えない） */
function crossGateOf(state: SimulationWorldState, a: WorldAgent, o: WorldAgent, nascent: boolean, tidal: boolean): string {
  if (!nascent) return tidal ? '組の範囲:取り残されの組だが意識直後の組でない' : '組の範囲:意識直後の組でない';
  if (a.formerHuman || o.formerHuman) return '組の範囲:元人間';
  if (a.partnerId !== null || o.partnerId !== null) return '本人に伴侶がいる';
  if (a.sex === o.sex) return '体の条件:同性';
  if (!nascentMayBond(a, o)) return '組の範囲:覚えた主でない';
  if (a.cooldown > 0 || o.cooldown > 0) return '冷却中';
  if (!perceivesPerson(state, a, o)) return '知覚なし';
  return '条件はそろった（蓄積へ進む）';
}

/** 測定のみ：人間同士の組で、本人の番に伴侶形成の蓄積の条件のどれで止まったか（条件の順。copresent の測定は数えない） */
function humanGateOf(state: SimulationWorldState, a: WorldAgent, o: WorldAgent): string {
  if (!canBond(a, o)) return '体の条件:canBond（食料値）';
  if (a.partnerId !== null || o.partnerId !== null) return '本人に伴侶がいる';
  if (!a.canConceiveWith(o)) return '体の条件:canConceiveWith';
  if (a.cooldown > 0 || o.cooldown > 0) return '冷却中';
  if (!perceivesPerson(state, a, o)) return '知覚なし';
  return '条件はそろった（蓄積へ進む）';
}

/** 意識直後の山の民と海の民が伴侶形成の蓄積に進める相手か：主（海の民）を覚えていればその主だけ。場所を覚えていれば、そこで触れた海の民 */
function nascentMayBond(x: WorldAgent, y: WorldAgent): boolean {
  const hl = x.species === 'highlander' ? x : y;
  const ab = hl === x ? y : x;
  return hl.awareOf?.kind !== 'abyssal' || hl.awareOf.id === ab.id;
}

/** 測定のみ（IgnitionFunnel）：人間同士が伴侶形成の距離内・影響圏内にいる1ティック（id の小さい側から数える） */
function humanFunnel(state: SimulationWorldState, a: WorldAgent, b: WorldAgent): void {
  notePairStage(state, 'hum', '距離内', 0, a, b);
  if (a.partnerId !== null || b.partnerId !== null) return;
  notePairStage(state, 'hum', '双方無伴侶', 1, a, b);
  if (a.sex === b.sex) return;
  notePairStage(state, 'hum', '異性', 2, a, b);
  if (!a.isFertile || !b.isFertile) return;
  notePairStage(state, 'hum', '双方子を持てる年齢', 3, a, b);
  if (a.cooldown > 0 || b.cooldown > 0) return;
  notePairStage(state, 'hum', '冷却なし', 4, a, b);
  if (!canBond(a, b)) return;
  notePairStage(state, 'hum', '体の余裕（食料値）', 5, a, b);
  notePairStage(state, 'hum', '蓄積', 6, a, b);
}
