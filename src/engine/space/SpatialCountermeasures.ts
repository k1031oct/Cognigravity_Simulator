/**
 * 空間の出来事への対策（DATA_FLOW.md 7章）
 *
 * 道しるべを立てる・道を知る人に教わる・霧が晴れるのを待つ／近寄って話す・書き残す／荷を縛る・荷を減らす／
 * 予兆のある穴を避ける・補強する・掘るのをやめる／近寄って確かめる／
 * 閉じ込められたら 掘って抜け出す・助けを呼ぶ・力を残す／人が埋まるのを見たら 深い穴に近づかない・補強する・掘るのをやめる。
 * 見えなかった時は、霧待ち・道しるべ・道を教わるをそのまま使う。
 * どれも次の危ない機会での振る舞いを実際に変え、成否は評価の窓での「しくじる割合」の前後比較で決まる。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { WorldAgent } from '../../models/WorldAgent';
import type { CountermeasureId, FactorId, ProblemUnit } from '../../models/LearningTypes';
import { getSpeciesDefinition, harvestProduct } from '../../models/EcosystemGrid';
import type { EcoProduct } from '../../data/ecologyAndIndustries';
import { bandAt } from '../../data/biomes';
import { reachableBands } from '../Harvesting';
import { isAt } from '../Venues';
import { noteCausal } from '../EmergenceMeter';
import { metersToNorm } from '../../data/worldScale';
import { GROW_TEACH, growIntellect } from '../LearningVectors';
import { nearbyAgents } from '../InformationPropagation';
import { understanding } from '../../models/LanguageTypes';
import { langOf } from '../../models/WorldAgent';
import { dugWarned, shoreUp } from './CaveOmens';
import { chooseEscape } from './CaveIns';
import { decayCandidates, mendThing, spareUse } from './Fatigue';
import { denCandidates, leaveOffering, raidDen } from './ThreatDens';
import { askInterpreter, beastTalkCandidates, learnBeastTongue } from '../BeastTalk';
import { clamp } from '../../utils/math';
import { feltMist } from './Perception';

interface SpatialCandidate {
  factor: FactorId;
  counter: CountermeasureId;
  score: number;
}

/** 決めた振る舞いを続ける長さ（評価の窓の何倍か） */
const KEEP_WINDOWS = 3;
/** 道しるべの材の手間・要る体力、同じ所とみなす距離（m） */
const MARK_EFFORT = 0.4;
const MARK_ENERGY = 5;
const MARK_APART_M = 150;
/** 道を教えてくれる人の、届く距離（m）と、自分より多く知っている升の数 */
const TEACH_M = 300;
const TEACH_MORE = 2;
const BIND_EFFORT = 0.3;

export function spatialCandidates(state: SimulationWorldState, a: WorldAgent, unit: ProblemUnit, list: SpatialCandidate[]): void {
  const s = a.spatial;
  switch (unit) {
    case 'astray':
      list.push({ factor: 'no_landmark', counter: 'set_waymark', score: 0.6 });
      // 歩き慣れていない人ほど、道を知らないせいだと考える
      list.push({ factor: 'unknown_ground', counter: 'learn_way', score: 0.35 + 0.4 / (1 + s.known.size / 8) });
      list.push({ factor: 'thick_air', counter: 'wait_clear', score: s.waitClearUntil > state.tick ? 0.1 : 0.35 + 0.3 * feltMist(a, { mistLevel: s.mist }) });
      return;
    case 'unheard':
      list.push({ factor: 'thick_air', counter: 'speak_close', score: s.speakCloseUntil > state.tick ? 0.1 : 0.6 });
      // 言葉を重んじる人ほど、書き残すことを思いつく
      list.push({ factor: 'voice_fades', counter: 'leave_note', score: 0.4 + 0.3 * Math.max(0, a.w[1]) });
      list.push({ factor: 'thick_air', counter: 'wait_clear', score: 0.4 });
      return;
    case 'spill':
      list.push({ factor: 'loose_load', counter: 'bind_load', score: s.bindUntil > state.tick ? 0.1 : 0.7 });
      list.push({ factor: 'heavy_load', counter: 'lighten_load', score: s.lightUntil > state.tick ? 0.1 : 0.45 });
      return;
    case 'unseen':
      list.push({ factor: 'thick_air', counter: 'wait_clear', score: s.waitClearUntil > state.tick ? 0.1 : 0.45 + 0.3 * feltMist(a, { mistLevel: s.mist }) });
      list.push({ factor: 'no_landmark', counter: 'set_waymark', score: 0.5 });
      list.push({ factor: 'unknown_ground', counter: 'learn_way', score: 0.3 + 0.4 / (1 + s.known.size / 8) });
      return;
    case 'misseen':
      list.push({ factor: 'blurred_sight', counter: 'look_twice', score: s.lookTwiceUntil > state.tick ? 0.1 : 0.65 });
      list.push({ factor: 'thick_air', counter: 'wait_clear', score: s.waitClearUntil > state.tick ? 0.1 : 0.35 + 0.3 * feltMist(a, { mistLevel: s.mist }) });
      return;
    case 'omen': {
      const dug = a.species === 'human' && (a.job === 'miner' || dugWarned(state, a));
      list.push({ factor: 'weak_ground', counter: 'avoid_omen', score: s.avoidOmenUntil > state.tick ? 0.1 : 0.6 });
      // 自分で掘った穴なら、支えることと掘り過ぎたことが思い浮かぶ
      list.push({ factor: 'weak_ground', counter: 'shore_up', score: dug ? 0.7 : 0.45 });
      if (a.species === 'human') list.push({ factor: 'dug_too_deep', counter: 'stop_digging', score: s.stopDigUntil > state.tick ? 0.1 : dug ? 0.65 : 0.25 });
      return;
    }
    case 'trapped': {
      const fit = clamp(a.energy / 100, 0, 1);
      list.push({ factor: 'rubble', counter: 'dig_out', score: 0.35 + 0.4 * fit });
      // 体にかぶさった土砂が重いほど、一人では無理だと考える
      list.push({ factor: 'too_much_alone', counter: 'call_help', score: 0.35 + 0.4 * (s.trapped?.pinned ?? 0) });
      list.push({ factor: 'spent_strength', counter: 'save_strength', score: 0.2 + 0.5 * (1 - fit) });
      return;
    }
    case 'cavein': {
      const digs = a.species === 'human' && a.job === 'miner';
      list.push({ factor: 'deep_hole', counter: 'avoid_caves', score: s.avoidCaveUntil > state.tick ? 0.1 : 0.65 });
      list.push({ factor: 'weak_ground', counter: 'shore_up', score: digs ? 0.6 : 0.4 });
      if (a.species === 'human') list.push({ factor: 'dug_too_deep', counter: 'stop_digging', score: s.stopDigUntil > state.tick ? 0.1 : digs ? 0.6 : 0.3 });
      return;
    }
    case 'decay':
      decayCandidates(state, a, list);
      return;
    case 'den':
      denCandidates(state, a, list);
      return;
    case 'beast_talk':
      beastTalkCandidates(state, a, list);
      return;
  }
}

type SpatialMaterialRoute = 'waymark_new' | 'waymark_tend' | 'bind_load';

/**
 * 道しるべ・荷縛りの材を、本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。住まい・衣・薬草・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけから採る。手の届く帯域にその材（materials／reeds）の帯がなければ、
 * 生態系・道しるべ／荷縛り・体力のどれも動かさず、採らなかった（reached=false。成立しなかった）。
 * 手の届く範囲だったが量0の時の扱い（呼び出し側が false を返し、体力は使わない）は従来のまま。
 * 生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。道しるべの設置・手入れへの在場（手入れは既存の道しるべ、新規は at に本人が Venues.AT_VENUE_M の内にいる）は setWaymark で判定する（荷縛り bind_load は本人の荷なので対象外）。
 * 測定は spatialMat:<route>: のキーで数える（判断には戻さない）
 */
function gatherSpatialMaterial(
  state: SimulationWorldState,
  a: WorldAgent,
  product: EcoProduct,
  effort: number,
  route: SpatialMaterialRoute
): { reached: boolean; got: number } {
  const mk = `spatialMat:${route}:`;
  const reach = reachableBands(a);
  const inReach = state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === product && reach.includes(d.band);
  });
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に材の帯が${inReach ? '含まれていた' : '含まれていなかった'}`);
  noteCausal(state, `${mk}${inReach ? '手の届く帯域に材の帯が含まれていた' : '手の届く帯域に材の帯が含まれていなかった'}（種族）:${a.species}`);
  if (!inReach) {
    noteCausal(state, `${mk}手の届く範囲になく採らなかった`);
    return { reached: false, got: 0 };
  }
  const got = harvestProduct(state.ecosystem, product, effort, undefined, reach);
  if (got > 0) {
    noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
    noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.y)}`);
    noteCausal(state, `${mk}採れた量（計）`, got);
  } else {
    noteCausal(state, `${mk}手の届く範囲だったが量0だった`);
  }
  return { reached: true, got };
}

/** 材の種の生態系の量（測定のためだけ。判断には戻さない） */
function productBiomass(state: SimulationWorldState, product: EcoProduct): number {
  return state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === product ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
}

function setWaymark(state: SimulationWorldState, a: WorldAgent): boolean {
  // 最後に迷った・見えなかった所に立てる
  const sp = state.space;
  let at: { x: number; y: number } = a;
  for (const m of a.spatial.memories) if (m.kind === 'astray' || m.kind === 'unseen') at = m;
  const apart = metersToNorm(state.scale, MARK_APART_M);
  const old = sp.waymarks.find((w) => Math.hypot(w.x - at.x, w.y - at.y) < apart);
  if (a.energy < 25) return false;
  const route: SpatialMaterialRoute = old ? 'waymark_tend' : 'waymark_new';
  const eco0 = productBiomass(state, 'materials');
  const energy0 = a.energy;
  const wear0 = old?.wear;
  const marks0 = sp.waymarks.length;
  const landmarks0 = sp.landmarks.length;
  const set0 = sp.stats.waymarksSet;
  // 実際に手を入れる対象（手入れなら既存の道しるべ、新規なら at）に、本人が着いている（Venues.AT_VENUE_M の内）時だけ材の採取と設置・手入れへ進む。
  // 記憶の選び方・MARK_APART_M・体力25以上は従来のまま。着いていなければ何も動かさず成立しない。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない
  const ak = `waymarkAt:${old ? '手入れ' : '新規'}:`;
  if (!isAt(state, a, old ?? at)) {
    noteCausal(state, `${ak}体力条件を満たして在場していなかった延べ（種族）:${a.species}`);
    // 在場していなければ何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (
      productBiomass(state, 'materials') < eco0 - 1e-9 || a.energy < energy0 || old?.wear !== wear0 ||
      sp.waymarks.length !== marks0 || sp.landmarks.length !== landmarks0 || sp.stats.waymarksSet !== set0
    ) {
      noteCausal(state, `${ak}在場していないのに動いた:生態系・道しるべ・体力・回数`);
    }
    return false;
  }
  noteCausal(state, `${ak}体力条件を満たして在場していた延べ（種族）:${a.species}`);
  const gathered = gatherSpatialMaterial(state, a, 'materials', MARK_EFFORT, route);
  if (!gathered.reached) {
    // 範囲外では何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (
      productBiomass(state, 'materials') < eco0 - 1e-9 || a.energy < energy0 || old?.wear !== wear0 ||
      sp.waymarks.length !== marks0 || sp.landmarks.length !== landmarks0 || sp.stats.waymarksSet !== set0
    ) {
      noteCausal(state, `spatialMat:${route}:範囲外で起きた:生態系減少・道しるべの変化・体力消費`);
    }
    return false;
  }
  if (gathered.got <= 0) return false;
  a.energy -= MARK_ENERGY;
  if (old) old.wear = 0;
  else {
    sp.waymarks.push({ x: at.x, y: at.y, authorId: a.id, tick: state.tick, wear: 0 });
    sp.landmarks.push({ x: at.x, y: at.y });
    sp.stats.waymarksSet++;
  }
  noteCausal(state, `spatialMat:${route}:成立した件数（種族）:${a.species}`);
  noteCausal(state, `spatialMat:${route}:成立した件数（本人の帯域）:${bandAt(a.y)}`);
  return true;
}

/** 荷を縛る：縛る縄の材（reeds）は本人 a の今いる位置から手の届く帯域のものだけ。手の届く帯域に材の帯がなければ、生態系・荷縛り・体力のどれも動かさず成立しない */
function bindLoad(state: SimulationWorldState, a: WorldAgent, until: number): boolean {
  const s = a.spatial;
  const eco0 = productBiomass(state, 'reeds');
  const energy0 = a.energy;
  const bind0 = s.bindUntil;
  const bound0 = state.space.stats.loadsBound;
  const gathered = gatherSpatialMaterial(state, a, 'reeds', BIND_EFFORT, 'bind_load');
  if (!gathered.reached) {
    if (productBiomass(state, 'reeds') < eco0 - 1e-9 || a.energy < energy0 || s.bindUntil !== bind0 || state.space.stats.loadsBound !== bound0) {
      noteCausal(state, 'spatialMat:bind_load:範囲外で起きた:生態系減少・荷縛りの変化・体力消費');
    }
    return false;
  }
  if (gathered.got <= 0) return false;
  a.energy -= 1;
  s.bindUntil = until;
  state.space.stats.loadsBound++;
  noteCausal(state, `spatialMat:bind_load:成立した件数（種族）:${a.species}`);
  noteCausal(state, `spatialMat:bind_load:成立した件数（本人の帯域）:${bandAt(a.y)}`);
  return true;
}

/** 近くの、自分より多くの升を歩いて知っている人に道を教わる（言葉が通じるほど多く伝わる） */
function learnWay(state: SimulationWorldState, a: WorldAgent): boolean {
  const r = metersToNorm(state.scale, TEACH_M);
  let guide: WorldAgent | null = null;
  for (const o of nearbyAgents(state, a.x, a.y, r)) {
    if (o === a || Math.hypot(o.x - a.x, o.y - a.y) > r || o.spatial.known.size < a.spatial.known.size + TEACH_MORE) continue;
    if (!guide || o.spatial.known.size > guide.spatial.known.size || (o.spatial.known.size === guide.spatial.known.size && o.id < guide.id)) guide = o;
  }
  if (!guide) return false;
  const clear = understanding(a, langOf(guide));
  for (const [cell, n] of guide.spatial.known) {
    const got = Math.floor(n * clear);
    if (got > (a.spatial.known.get(cell) ?? 0)) a.spatial.known.set(cell, got);
  }
  growIntellect(guide, GROW_TEACH);
  state.space.stats.waysTaught++;
  return true;
}

/** 空間の対策を実行する。空間の対策でなければ null、実行できなければ false */
export function executeSpatialCountermeasure(state: SimulationWorldState, counter: CountermeasureId, a: WorldAgent, window: number, unit?: ProblemUnit): boolean | null {
  const s = a.spatial;
  const until = state.tick + window * KEEP_WINDOWS;
  switch (counter) {
    case 'set_waymark':
      return setWaymark(state, a);
    case 'learn_way':
      return learnWay(state, a);
    case 'wait_clear':
      s.waitClearUntil = until;
      if (unit !== 'unseen' && unit !== 'misseen') s.hushUntil = until;
      return true;
    case 'look_twice':
      s.lookTwiceUntil = until;
      return true;
    case 'speak_close':
      s.speakCloseUntil = until;
      return true;
    case 'leave_note':
      s.noteUntil = until;
      return true;
    case 'bind_load':
      return bindLoad(state, a, until);
    case 'lighten_load':
      s.lightUntil = until;
      return true;
    case 'avoid_omen':
      s.avoidOmenUntil = until;
      return true;
    case 'shore_up':
      return shoreUp(state, a, until);
    case 'dig_out':
      return chooseEscape(state, a, 'dig', window);
    case 'call_help':
      return chooseEscape(state, a, 'call', window);
    case 'save_strength':
      return chooseEscape(state, a, 'rest', window);
    case 'avoid_caves':
      s.avoidCaveUntil = until;
      return true;
    case 'mend':
      return mendThing(state, a);
    case 'spare_use':
      return spareUse(state, a, until);
    case 'avoid_den':
      s.avoidDenUntil = until;
      return true;
    case 'clear_den':
      return raidDen(state, a, until);
    case 'leave_offering':
      return leaveOffering(state, a, until);
    case 'learn_beast_tongue':
      return learnBeastTongue(state, a);
    case 'ask_interpreter':
      return askInterpreter(state, a, until);
    case 'avoid_beasts':
      s.avoidBeastUntil = until;
      return true;
    case 'stop_digging':
      s.stopDigUntil = until;
      state.space.stats.digsStopped++;
      return true;
    default:
      return null;
  }
}
