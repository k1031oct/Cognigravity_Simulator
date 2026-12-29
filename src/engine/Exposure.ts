/**
 * 必需品の圧力：曝露と、衣・住まい（docs/necessities-commerce-spec-2026-12-11.md 1章）
 *
 * 世界の物理として置くのは圧力だけ。寒さ（高み・深み・夜）・濃霧・濁り（分解者層の濁度）に身をさらすと体が削れる。
 * 種族ごとに耐えられるものが違う（海の民は深みの冷たさと濁りに強く、山の民は高みの寒さと霧に強い。人間は中間）。
 * 衣と住まいは配らない。削れが溜まると個体の失敗（曝露 exposure）になり、失敗と改善のサイクルの仮説として
 * 「衣を作る」「住まいを建てる」が試され、確かめられたものが語られ、概念として結晶する。
 *  - 衣：種族の材（人間はアシの繊維・海の民は塩晶珊瑚の塩の衣・山の民は霧吸い苔の霧除け）で作る。他種族の衣は効かない
 *  - 住まい：故郷に建てる（人間は黒木材・海の民は塩晶珊瑚・山の民は霧吸い苔）。そこにいる間は曝露を遮り、
 *    脅威の傷を和らげ、そこで生まれた子を守る。使わなくても傷み、崩れればなくなる
 *  - 衣の循環：衣を作ったことのある人は、擦り切れかけた衣を繕い（少ない材で）、身をさらす自分の子にも作る。
 *    亡くなった人の衣は、衣のない子（いなければ伴侶）へ受け継がれる（Inheritance）。
 *    伴侶の住まいがあればそこに共に住み、親の住まいで育った大人は身をさらしていれば自分の住まいを建てる
 * 乱数は使わない。
 */

import { lifeBeats } from '../data/timeScale';
import { bumpThreatSpace } from './ThreatSpaceMeter';
import type { Dwelling } from '../models/NecessityTypes';
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { EnvClocks, Species } from '../models/types';
import type { EcoProduct } from '../data/ecologyAndIndustries';
import { getSpeciesDefinition, harvestProduct } from '../models/EcosystemGrid';
import { bandAt, levelOf } from '../models/Geography';
import { turbidityAt } from '../models/DecomposerLayer';
import { isSocialBeing } from '../models/SpeciesSociety';
import { clamp } from '../utils/math';
import { encounterProblem } from './LearningCycle';
import { airOf, chillOf, mistOf } from './space/Climate';
import { waterDepth } from './space/Terrain';
import { IMMERSED_M } from '../data/terrain';
import { PLACE_PHYSICS, WEATHER } from '../data/fieldRules';
import { practise } from './Skills';
import { reachableBands } from './Harvesting';
import { isAt } from './Venues';
import { perceivesPerson } from './InterpreterSense';
import { noteKinRead } from './KinReadMeter';
import { remembersHomeOf } from './space/Sight';
import { noteCausal } from './EmergenceMeter';
import { noteOriginKin } from './NativeOrigin';

const EXPOSURE_INTERVAL = 4;
/** 身体がそのまま耐えられる曝露（これを越えた分が削る） */
const EXPOSURE_TOLERANCE = 0.25;
/** 曝露1（耐えられる分を越えた分）・1ティックあたりの体力の削れ */
const EXPOSURE_DAMAGE = 0.25;
/** 削れがこれだけ溜まると、曝露の失敗として気づく */
const STRAIN_FAILURE = 8;
/** 衣・住まいの守り */
const CLOTHING_GUARD = 0.55;
const GEAR_GUARD = 0.2;
const DWELLING_GUARD = 0.85;
const DWELLING_REACH = 0.03;
/** 擦り切れ・傷み（1ティックあたり） */
const CLOTHING_WEAR = 0.0006;
/** 作る・建てるのに要る材（採取の手間）と、要る量 */
const CLOTHING_EFFORT = 1.2;
const CLOTHING_MIN = 0.5;
export const DWELLING_EFFORT = 3;
export const DWELLING_MIN = 2.5;
/** 住まいを建てる体力の費え（採取の手間 DWELLING_EFFORT に対する分。異種の拠点は往復に分けても、この総量を採った手間に比例して払う） */
export const DWELLING_ENERGY = 12;

/** 種族ごとの耐え方（成分ごとの倍率）：高みの寒さ・深みの冷たさ・夜・濃霧・濁り */
const TOLERANCE: Record<Species, [number, number, number, number, number]> = {
  human: [1, 1, 1, 1, 1],
  abyssal: [1.2, 0.1, 0.5, 1.2, 0.3],
  highlander: [0.3, 1.5, 0.5, 0.25, 1.2],
};

/** 衣と住まいの材（種族の形） */
export const CLOTHING_MATERIAL: Record<Species, EcoProduct> = { human: 'reeds', abyssal: 'coral', highlander: 'mistMoss' };
export const DWELLING_MATERIAL: Record<Species, EcoProduct> = { human: 'materials', abyssal: 'coral', highlander: 'mistMoss' };

/** 気温 1°C ぶんの寒さ：夜の寒さ（0.3）が、熱の場の端から端まで（WEATHER.dayC の2倍）の気温の差に当たる */
const CHILL_PER_C = 0.3 / (2 * WEATHER.dayC);
/** 嵐（強い風と寒さ）の強さ。耐えられる分を引かずに、衣と住まいだけが和らげる（PLACE_PHYSICS.stormDamage がそのまま1拍の削れになる重さ） */
const STORM = PLACE_PHYSICS.stormDamage / EXPOSURE_DAMAGE;

/** 嵐にさらされているか：水の外で、足元の風と気温が線を越えた時（洞窟・建物の中では風が弱い） */
export function stormExposure(state: SimulationWorldState, a: WorldAgent): number {
  if (!a.spatial.sensed || a.spatial.wind < PLACE_PHYSICS.stormWind || airOf(state, a).c > PLACE_PHYSICS.stormC) return 0;
  return waterDepth(state, a.x, a.y) >= IMMERSED_M ? 0 : STORM;
}

/** いまの場所と時刻の曝露（守りの前） */
export function rawExposure(state: SimulationWorldState, a: WorldAgent, env: Pick<EnvClocks, 'sunAltitude' | 'mistLevel'>): number {
  const t = TOLERANCE[a.species];
  // 高さ・深さは地形から：山の帯域なら段の高さ、深淵海溝の帯域なら段の深さ（以前の y の式を地形の段で）
  const band = bandAt(a.x, a.y);
  const level = levelOf(a);
  const altitude = band <= 2 ? Math.max(0, (0.28 - level) / 0.28) : 0;
  const deep = band >= 6 ? Math.max(0, (level - 0.84) / 0.16) : 0;
  // 夜の寒さと濃霧は足元の値（谷は霧が残り、水辺は冷えにくく、尾根は風で冷える。engine/space）
  const night = chillOf(a, env);
  const here = mistOf(a, env);
  const mist = here > 0.45 && band <= 3 ? (here - 0.45) / 0.55 : 0;
  const murk = Math.min(1, 2 * turbidityAt(state.ecosystem.decomposer, a.x, a.y));
  // 季節と地熱で気温がずれた分：冷えれば夜の寒さと同じ重さで加わり、温もれば高さと夜の寒さを和らげる
  const shift = a.spatial.sensed ? airOf(state, a).shift : 0;
  const cold = Math.max(0, 0.8 * altitude * t[0] + 0.3 * night * t[2] - CHILL_PER_C * shift * t[2]);
  return cold + 0.8 * deep * t[1] + mist * t[3] + murk * t[4];
}

/** 衣と防護具の守り（他種族の衣は効かない） */
export function coverOf(a: WorldAgent): number {
  const clothing = a.clothingSpecies === a.species ? a.clothing * CLOTHING_GUARD : 0;
  return clamp(clothing + (a.hasGear ? GEAR_GUARD : 0), 0, 0.8);
}

/** 住まいの中にいれば、その守り（0〜） */
export function shelterOf(a: WorldAgent): number {
  const d = a.dwelling;
  if (!d) return 0;
  return Math.hypot(a.x - d.x, a.y - d.y) <= DWELLING_REACH ? DWELLING_GUARD * d.integrity : 0;
}

/** 毎ティック：曝露で体が削れ、削れが溜まると失敗になる。衣は擦り切れ、住まいは傷む */
export function processExposure(state: SimulationWorldState, env: EnvClocks): void {
  const ns = state.necessities;
  const phase = state.tick % EXPOSURE_INTERVAL;
  const sample = state.tick % 100 === 0;
  for (const a of state.agents) {
    const d = a.dwelling;
    if (d) {
      // 傷みはマテリアルの疲労として space/Fatigue が進める（壊れた時の数えもそちら）
      if (d.integrity <= 0) a.dwelling = null;
    }
    if (sample && isSocialBeing(a)) {
      ns.samples[a.species]++;
      if (a.clothing > 0.1 && a.clothingSpecies === a.species) ns.clothedSamples[a.species]++;
      if (a.dwelling) ns.housedSamples[a.species]++;
    }
    if (a.id % EXPOSURE_INTERVAL !== phase) continue;
    const raw = rawExposure(state, a, env);
    const guard = (1 - coverOf(a)) * (1 - shelterOf(a));
    const felt = raw * guard;
    const storm = stormExposure(state, a) * guard;
    if (storm > 0) {
      ns.stormBeats[a.species] += EXPOSURE_INTERVAL;
      ns.stormDamage[a.species] += EXPOSURE_DAMAGE * storm * EXPOSURE_INTERVAL;
    }
    a.exposureLevel += (felt + storm - a.exposureLevel) * 0.25;
    if (a.species === 'human') {
      ns.cloth.rawSum += raw;
      ns.cloth.feltSum += felt;
      ns.cloth.feltN++;
    }
    if (raw > 0 && a.clothing > 0) {
      a.clothing = Math.max(0, a.clothing - CLOTHING_WEAR * EXPOSURE_INTERVAL);
      if (a.clothing === 0 && a.species === 'human') ns.clothingWornOut++;
    }
    const over = Math.max(0, felt - EXPOSURE_TOLERANCE) + storm;
    if (over <= 0) continue;
    const damage = EXPOSURE_DAMAGE * over * EXPOSURE_INTERVAL;
    a.energy -= damage;
    ns.exposureDamage[a.species] += damage;
    a.exposureStrain += damage;
    if (a.exposureStrain >= STRAIN_FAILURE) {
      a.exposureStrain = 0;
      if (isSocialBeing(a)) {
        ns.exposureFailures[a.species]++;
        if (a.species === 'human') ns.cloth[a.clothing > 0.1 && a.clothingSpecies === a.species ? 'failClothed' : 'failBare']++;
        encounterProblem(state, a, a, 'exposure', false);
      }
    }
  }
}

/**
 * 衣の材を、採る本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。SelfProvision・goHarvest・stock_herbs と同じ既存の判定。
 * 新しい半径・閾値は置いていない）の材だけから採る。手の届く帯域にその種族の衣の材の帯がなければ、生態系・衣・sew技能・体力のどれも動かさず、
 * 採らなかった（reached=false。その試みは成立しなかった）。生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。
 * route：mend（繕い）／self（自分の衣）／child（子の衣）。測定は cloth:<route>: のキーで経路ごとに数える（判断には戻さない）
 */
function gatherClothingMaterial(
  state: SimulationWorldState,
  a: WorldAgent,
  wearer: WorldAgent,
  effort: number,
  min: number,
  route: 'mend' | 'self' | 'child'
): { reached: boolean; got: number } {
  const mk = `cloth:${route}:`;
  const material = CLOTHING_MATERIAL[a.species];
  const reach = reachableBands(a);
  const inReach = state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === material && reach.includes(d.band);
  });
  const biomass = (): number =>
    state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === material ? t + sp.patches.reduce((x, v) => x + v, 0) : t), 0);
  const eco0 = biomass();
  const energy0 = a.energy;
  const sew0 = a.skills.sew?.uses ?? 0;
  const cloth0 = wearer.clothing;
  const clothSp0 = wearer.clothingSpecies;
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に材の帯が${inReach ? '含まれていた' : '含まれていなかった'}`);
  if (!inReach) {
    noteCausal(state, `${mk}手の届く範囲になく採らなかった`);
    // 範囲外では何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (biomass() < eco0 - 1e-9 || a.energy < energy0 || (a.skills.sew?.uses ?? 0) > sew0 || wearer.clothing !== cloth0 || wearer.clothingSpecies !== clothSp0) {
      noteCausal(state, `${mk}範囲外で起きた:生態系減少・衣の変化・技能・体力消費`);
    }
    return { reached: false, got: 0 };
  }
  const got = harvestProduct(state.ecosystem, material, effort, undefined, reach);
  if (got > 0) {
    noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
    noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
    noteCausal(state, `${mk}採れた量（計）`, got);
  }
  if (got < min) noteCausal(state, `${mk}手の届く範囲だったが最低量に足りなかった`);
  return { reached: true, got };
}

/** 繕う・子に作るのを考える間隔（1生活日に1度、id で位相をずらす）と、繕う目安・繕いに要る材 */
export const CARE_INTERVAL = lifeBeats(40);
const MEND_BELOW = 0.35;
const MEND_EFFORT = 0.6;
const MEND_MIN = 0.25;

/**
 * 1生活日に1度：衣を作ったことのある人間の大人（clothingSpecies が自分の種族）は、擦り切れかけた衣を繕い、
 * 衣のない自分の子が身をさらしていれば作ってやる（材は自分で採る。採れなければ作れない）
 */
/**
 * 親の住まいで育ったか（自分の住まいを建てる手本があるか）：本人がいま知覚している親に住まいがあるか、
 * 本人の見えたものの記憶に親の住まいが残っている時だけ。遠くの親の今の住まいは読まない
 */
function knowsParentHome(state: SimulationWorldState, a: WorldAgent, byId: Map<number, WorldAgent>): boolean {
  let old = false;
  for (const id of [a.motherId, a.fatherId]) {
    if (id < 0) continue;
    const p = byId.get(id);
    if (p?.dwelling) old = true;
    if (p && p.dwelling && perceivesPerson(state, a, p)) {
      noteKinRead(state, 'Exposure:親の住まいがあるか（自分の住まいを建てる）', '知覚');
      return true;
    }
    if (remembersHomeOf(state, a, id)) {
      noteKinRead(state, 'Exposure:親の住まいがあるか（自分の住まいを建てる）', '保持');
      return true;
    }
  }
  noteKinRead(state, 'Exposure:親の住まいがあるか（自分の住まいを建てる）', '読まなかった', old);
  return false;
}

export function processClothingCare(state: SimulationWorldState): void {
  const ns = state.necessities;
  const phase = state.tick % CARE_INTERVAL;
  let children: Map<number, WorldAgent[]> | null = null;
  let byId: Map<number, WorldAgent> | null = null;
  for (const a of state.agents) {
    if (a.id % CARE_INTERVAL !== phase || !isSocialBeing(a) || a.energy < 30) continue;
    // 住まい：伴侶の住まいがあれば共に住み、親の住まいで育った大人は、身をさらしていれば自分の住まいを建てる
    if (!a.dwelling && a.age / Math.max(1, a.maxAge) >= 0.2) {
      byId ??= new Map(state.agents.map((x) => [x.id, x]));
      const partner = a.partnerId !== null ? byId.get(a.partnerId) : undefined;
      // 伴侶の住まいを知っているのは、いま伴侶を知覚していて伴侶に住まいがある時か、見えたものの記憶に伴侶の住まいが残っている時だけ（2026-12-20 脅威・空間の塊）
      const knowsPartnerHome = !!partner?.dwelling && (perceivesPerson(state, a, partner) || remembersHomeOf(state, a, partner.id));
      if (partner?.dwelling && partner.dwelling.species === a.species && !knowsPartnerHome) bumpThreatSpace(state, '同居:伴侶の住まいを知らず共に住まなかった（伴侶を知覚せず住まいの記憶もない。以前なら共に住んだ）');
      if (partner?.dwelling && partner.dwelling.species === a.species && knowsPartnerHome) {
        a.dwelling = partner.dwelling;
        ns.dwellingsShared++;
        bumpThreatSpace(state, '同居:伴侶の住まいを知って共に住んだ');
      } else if (a.exposureLevel >= 0.15 && knowsParentHome(state, a, byId) && buildDwelling(state, a)) {
        ns.dwellingsLearned++;
      }
    }
    if (a.clothingSpecies !== a.species || a.energy < 30) continue;
    if (a.clothing > 0 && a.clothing < MEND_BELOW) {
      // 材は本人の今いる位置から手の届く帯域のものだけ。手の届く帯域に材の帯がなければ採らず、体力も使わず、繕いは成立しなかった
      const gathered = gatherClothingMaterial(state, a, a, MEND_EFFORT, MEND_MIN, 'mend');
      ns.cloth.tries.mend++;
      if (gathered.reached) {
        a.energy -= 2;
        if (gathered.got >= MEND_MIN) {
          a.clothing = Math.min(1, a.clothing + 0.5);
          ns.clothingRepaired++;
          ns.cloth.made.mend++;
          noteCausal(state, 'cloth:mend:衣が動いた件数');
        } else {
          ns.materialShort++;
          ns.cloth.noMaterial.mend++;
        }
      }
    }
    if (!children) {
      children = new Map();
      for (const c of state.agents) {
        if (!isSocialBeing(c) || c.age / Math.max(1, c.maxAge) >= 0.2) continue;
        for (const pid of [c.motherId, c.fatherId]) {
          if (pid < 0) continue;
          const list = children.get(pid) ?? [];
          list.push(c);
          children.set(pid, list);
        }
      }
    }
    // 子の選び方と順・条件は従来のまま。作れなかった時、理由が「子が親から AT_VENUE_M の外にいる（不在）」だけなら、その子には何も動かさずに残りの子を続けて見る。
    // 不在でない失敗（体力20未満・材の帯が手の届く帯域外・最低量に足りない等）は従来どおり break（広げない）。
    // 不在だけの失敗：makeClothing は体力20以上で不在の時だけ何も動かさず false を返す（体力は動かないので、失敗のあとに a.energy>=20 かつ不在なら不在だけが理由）
    let skippedAbsent = 0;
    for (const c of children.get(a.id) ?? []) {
      // 子の衣・身のさらしは、いま親が子を知覚している時だけ読む（遠くの子の今の状態は読まない）
      const seesChild = perceivesPerson(state, a, c);
      noteOriginKin(state, c, seesChild ? '子の衣:親が子を知覚した（見る判定へ）' : '子の衣:親が子を知覚せず読まなかった');
      noteKinRead(state, 'Exposure:子の衣（子の身のさらし・衣）', seesChild ? '知覚' : '読まなかった', !seesChild && !(c.clothing > 0.1 && c.clothingSpecies === c.species) && c.exposureLevel >= 0.15);
      if (!seesChild) continue;
      if ((c.clothing > 0.1 && c.clothingSpecies === c.species) || c.exposureLevel < 0.15 || a.energy < 30) continue;
      if (!makeClothing(state, a, c)) {
        if (a.energy >= 20 && !isAt(state, c, a)) {
          // 不在の子を見送って残りの子へ進む（測定のためだけで判断には戻さない）
          skippedAbsent++;
          noteCausal(state, `clothAt:child:不在の子を見送って残りの子へ進んだ延べ（種族）:${a.species}`);
          continue;
        }
        if (skippedAbsent > 0) noteCausal(state, `clothAt:child:不在の子の見送りの後、在場する子が不在でない失敗で従来どおり止まった延べ（種族）:${a.species}`);
        else noteCausal(state, `clothAt:child:不在の子の見送りなしに、不在でない失敗で従来どおり止まった延べ（種族）:${a.species}`);
        break;
      }
      if (skippedAbsent > 0) noteCausal(state, `clothAt:child:不在の子の見送りの後、在場する子へ作れた延べ（種族）:${a.species}`);
      ns.clothingForChild++;
      noteOriginKin(state, c, '子の衣:親が衣を作った');
    }
  }
}

/**
 * 亡くなった人の衣を、衣のない子（いなければ伴侶）へ渡す。渡せれば true。
 * 亡くなった人の身にあった衣は運ぶ人も時間もなく遠くの受け手の身に移ることはないので、受け取れるのは、受け手が亡くなった人 dead から
 * AT_VENUE_M（Venues.isAt）以内にいる時だけ。heirs の列は既存の順のまま見て、bare 条件に合っても不在の人は何も動かさず（dead と受け手の衣・clothingSpecies・clothingInherited のどれも）見送り、
 * 残りの人を続けて見る。在場する bare な相続人がいなければ、既存の伴侶への後段も、伴侶が bare で在場している時だけ。
 * 受け手がいなければ false（呼び出し側の clothingLostAtDeath の既存の扱い）。新しい半径・閾値・優先順位・移動・配達・記憶・遺物としての衣の保管・所要時間は置かない
 */
export function passOnClothing(state: SimulationWorldState, dead: WorldAgent, heirs: readonly WorldAgent[]): boolean {
  const K = 'clothInh:';
  // 以下の noteCausal・snapshot は測定のためだけで、判断には戻さない
  noteCausal(state, `${K}passOnClothing に届いた延べ`);
  if (dead.clothing <= 0.1) return false;
  const bare = (x: WorldAgent | undefined): boolean => !!x && x.species === dead.clothingSpecies && !(x.clothing > 0.1 && x.clothingSpecies === x.species);
  const partner = dead.partnerId !== null ? state.agents.find((x) => x.id === dead.partnerId) : undefined;
  const watch = new Set<WorldAgent>(heirs);
  if (partner) watch.add(partner);
  const snap = new Map([...watch].map((x) => [x, [x.clothing, x.clothingSpecies] as const]));
  const dead0 = [dead.clothing, dead.clothingSpecies] as const, inh0 = state.necessities.clothingInherited;
  const skipped = new Set<WorldAgent>();
  let to: WorldAgent | undefined;
  let via = '';
  for (const x of heirs) {
    if (!bare(x)) continue;
    noteCausal(state, `${K}bare な相続人の判定に届いた延べ`);
    if (!isAt(state, x, dead)) {
      noteCausal(state, `${K}相続人が在場していなかった延べ`);
      noteCausal(state, `${K}不在の相続人を見送った延べ`);
      skipped.add(x);
      continue;
    }
    noteCausal(state, `${K}相続人が在場していた延べ`);
    to = x;
    via = '相続人';
    break;
  }
  if (!to && dead.partnerId !== null) {
    noteCausal(state, `${K}伴侶の後段に入った延べ`);
    if (bare(partner)) {
      noteCausal(state, `${K}伴侶の後段に届いた延べ`);
      if (isAt(state, partner!, dead)) {
        noteCausal(state, `${K}伴侶が在場していた延べ`);
        to = partner;
        via = '伴侶';
      } else {
        noteCausal(state, `${K}伴侶が在場していなかった延べ`);
        skipped.add(partner!);
      }
    }
  }
  const moved = (): boolean => {
    if (dead.clothing !== dead0[0] || dead.clothingSpecies !== dead0[1] || state.necessities.clothingInherited !== inh0) return true;
    for (const x of skipped) {
      const v = snap.get(x)!;
      if (x.clothing !== v[0] || x.clothingSpecies !== v[1]) return true;
    }
    return false;
  };
  if (!to) {
    noteCausal(state, `${K}受け手がおらず false だった延べ`);
    // 見送りでは何も動かさない。動いていれば数える（構造上0。経路を通らなければ未検証）
    if (skipped.size > 0 && moved()) noteCausal(state, `${K}不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数`);
    return false;
  }
  to.clothing = dead.clothing;
  to.clothingSpecies = dead.clothingSpecies;
  dead.clothing = 0;
  state.necessities.clothingInherited++;
  noteCausal(state, `${K}${via}へ渡せた件数`);
  if (skipped.size > 0) noteCausal(state, `${K}不在の人の見送りの後、在場する${via}へ渡せた件数`);
  // 見送った人（不在）の衣は動かない（渡した相手以外）
  for (const x of skipped) {
    const v = snap.get(x)!;
    if (x !== to && (x.clothing !== v[0] || x.clothingSpecies !== v[1])) noteCausal(state, `${K}不在なのに亡くなった人や受け手の衣・clothingSpecies・clothingInherited が動いた件数`);
  }
  return true;
}

/** 対策：衣を作る（種族の材を採って、その種族の形の衣を作る） */
export function makeClothing(state: SimulationWorldState, a: WorldAgent, wearer: WorldAgent = a): boolean {
  const cs = state.necessities.cloth;
  const work = wearer === a ? 'self' : 'child';
  cs.tries[work]++;
  if (a.energy < 20) {
    cs.tired[work]++;
    return false;
  }
  // 子の衣（wearer が本人でない）：子が親 a のそばに着いている（Venues.isAt＝AT_VENUE_M の内）時だけ、既存の材の採取と衣作りへ進む。
  // 着いていなければ生態系・子の衣と clothingSpecies・親の体力・sew技能・made・clothingMade・materialShort・noMaterial のどれも動かさず、作れなかった（false）。
  // tries・tired（体力20未満）は従来のまま（「作ると決めた数」）。自分の衣は従来どおり。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない
  if (wearer !== a && !isAt(state, wearer, a)) {
    const material = CLOTHING_MATERIAL[a.species];
    const biomass = (): number =>
      state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === material ? t + sp.patches.reduce((x, v) => x + v, 0) : t), 0);
    const eco0 = biomass(), energy0 = a.energy, sew0 = a.skills.sew?.uses ?? 0, cloth0 = wearer.clothing, clothSp0 = wearer.clothingSpecies;
    const made0 = cs.made.child, made1 = state.necessities.clothingMade[a.species], short0 = state.necessities.materialShort, noMat0 = cs.noMaterial.child;
    noteCausal(state, `clothAt:child:体力条件を満たして子が在場していなかった延べ（種族）:${a.species}`);
    // 在場していなければ何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (
      biomass() < eco0 - 1e-9 || a.energy < energy0 || (a.skills.sew?.uses ?? 0) > sew0 || wearer.clothing !== cloth0 || wearer.clothingSpecies !== clothSp0 ||
      cs.made.child !== made0 || state.necessities.clothingMade[a.species] !== made1 || state.necessities.materialShort !== short0 || cs.noMaterial.child !== noMat0
    ) {
      noteCausal(state, 'clothAt:child:在場していないのに動いた:生態系・子の衣・親の体力・技能・回数');
    }
    return false;
  }
  if (wearer !== a) noteCausal(state, `clothAt:child:体力条件を満たして子が在場していた延べ（種族）:${a.species}`);
  // 材は作る本人 a の今いる位置から手の届く帯域のものだけ（採るのは本人）。
  // 手の届く帯域に材の帯がなければ採らず、体力も使わず、衣も技能も動かさない（作れなかった）
  const gathered = gatherClothingMaterial(state, a, wearer, CLOTHING_EFFORT, CLOTHING_MIN, work);
  if (!gathered.reached) return false;
  const got = gathered.got;
  a.energy -= 4;
  if (got < CLOTHING_MIN) {
    cs.noMaterial[work]++;
    state.necessities.materialShort++;
    return false;
  }
  wearer.clothing = Math.min(1, 0.5 + got / (CLOTHING_EFFORT * 2));
  wearer.clothingSpecies = a.species;
  // 技能として数えるだけ（できばえは変えない）
  practise(state, a, 'sew');
  cs.made[work]++;
  state.necessities.clothingMade[a.species]++;
  noteCausal(state, `cloth:${work}:衣が動いた件数`);
  return true;
}

/**
 * 住まいの材を、建てる本人 a の今いる位置から手の届く帯域（Harvesting.reachableBands。衣・薬草・SelfProvision・goHarvest と同じ既存の判定。
 * 新しい半径・閾値・移動や旅・記憶・在庫は置いていない）の材だけから採る。手の届く帯域にその種族の住まいの材の帯がなければ、
 * 生態系・住まい・体力のどれも動かさず、採らなかった（reached=false。建てられなかった）。生態系のパッチは帯域の中の個々のx位置を持たない（未接続）。
 * 建てる場所（x,y）への在場は buildDwellingAt で判定する（本人が Venues.AT_VENUE_M の内にいる時だけここへ届く。dwell: の試みた延べは在場していた本人の試みだけ）。
 * route：normal（通常の住まい。buildDwelling）／family（Family の拠点づくり）。測定は dwell:<route>: のキーで経路ごとに数える（判断には戻さない）
 */
function gatherDwellingMaterial(state: SimulationWorldState, a: WorldAgent, route: DwellingRoute): { reached: boolean; got: number } {
  const mk = `dwell:${route}:`;
  const material = DWELLING_MATERIAL[a.species];
  const reach = reachableBands(a);
  const inReach = state.ecosystem.species.some((sp) => {
    const d = getSpeciesDefinition(sp.speciesId);
    return d.product === material && reach.includes(d.band);
  });
  noteCausal(state, `${mk}試みた延べ（種族）:${a.species}`);
  noteCausal(state, `${mk}試みた延べ（本人の帯域）:${bandAt(a.x, a.y)}`);
  noteCausal(state, `${mk}手の届く帯域に材の帯が${inReach ? '含まれていた' : '含まれていなかった'}`);
  noteCausal(state, `${mk}${inReach ? '手の届く帯域に材の帯が含まれていた' : '手の届く帯域に材の帯が含まれていなかった'}（種族）:${a.species}`);
  if (!inReach) {
    noteCausal(state, `${mk}手の届く範囲になく採らなかった`);
    return { reached: false, got: 0 };
  }
  const got = harvestProduct(state.ecosystem, material, DWELLING_EFFORT, undefined, reach);
  if (got > 0) {
    noteCausal(state, `${mk}採れた件数（種族）:${a.species}`);
    noteCausal(state, `${mk}採れた件数（本人の帯域）:${bandAt(a.x, a.y)}`);
    noteCausal(state, `${mk}採れた量（計）`, got);
  }
  if (got < DWELLING_MIN) noteCausal(state, `${mk}手の届く範囲だったが最低量に足りなかった`);
  return { reached: true, got };
}

type DwellingRoute = 'normal' | 'family';

/** 建てたばかりの住まい（建てる本人の種族の形。buildDwellingAt と異種の拠点づくりで同じ） */
export function newDwelling(state: SimulationWorldState, a: WorldAgent, x: number, y: number): Dwelling {
  return { x, y, integrity: 1, species: a.species, builtTick: state.tick, fatigue: 0, sign: 0, noticedSign: 0 };
}

/** これより体力が低ければ住まいを建て始めない */
export const DWELLING_BUILD_MIN_ENERGY = 35;
/** 対策：住まいを建てる（故郷に、種族の材で） */
export function buildDwelling(state: SimulationWorldState, a: WorldAgent): boolean {
  if (a.energy < DWELLING_BUILD_MIN_ENERGY || (a.dwelling && a.dwelling.integrity > 0.6)) return false;
  return buildDwellingAt(state, a, a.homeX, a.homeY, 'normal') !== null;
}

/** 決めた場所に、種族の材で住まいを建てる（子を成す前の拠点づくりにも使う。Family）。建てられなければ null。
 * 建てる場所（x,y）から AT_VENUE_M の内に本人がいなければ何も動かさず null。材は建てる本人 a の今いる位置から手の届く帯域のものだけ。手の届く帯域に材の帯がなければ、採らず、体力も使わず、住まいも変えず、建てられなかった（null） */
export function buildDwellingAt(state: SimulationWorldState, a: WorldAgent, x: number, y: number, route: DwellingRoute = 'normal'): Dwelling | null {
  const mk = `dwell:${route}:`;
  const material = DWELLING_MATERIAL[a.species];
  const biomass = (): number =>
    state.ecosystem.species.reduce((t, sp) => (getSpeciesDefinition(sp.speciesId).product === material ? t + sp.patches.reduce((v, p) => v + p, 0) : t), 0);
  const eco0 = biomass();
  const energy0 = a.energy;
  const dwelling0 = a.dwelling;
  const dwelling0Integrity = a.dwelling?.integrity;
  const built0 = state.necessities.dwellingsBuilt[a.species];
  const short0 = state.necessities.materialShort;
  // 建てる場所（x,y）に、建てる本人が着いている（Venues.isAt＝AT_VENUE_M の内）時だけ、既存の材の採取と建築へ進む。
  // 着いていなければ生態系・住まい・体力・dwellingsBuilt・materialShort のどれも動かさず、建てられなかった（null）。新しい半径・閾値・移動や旅・記憶・在庫・所要時間は置いていない
  if (!isAt(state, a, { x, y })) {
    noteCausal(state, `dwellAt:${route}:在場していなかった延べ（種族）:${a.species}`);
    // 在場していなければ何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (
      biomass() < eco0 - 1e-9 || a.energy < energy0 || a.dwelling !== dwelling0 || a.dwelling?.integrity !== dwelling0Integrity ||
      state.necessities.dwellingsBuilt[a.species] !== built0 || state.necessities.materialShort !== short0
    ) {
      noteCausal(state, `dwellAt:${route}:在場していないのに動いた:生態系・住まい・体力・回数`);
    }
    return null;
  }
  noteCausal(state, `dwellAt:${route}:在場していた延べ（種族）:${a.species}`);
  const gathered = gatherDwellingMaterial(state, a, route);
  if (!gathered.reached) {
    // 範囲外では何も動かさない。動いていれば数える（構造上0。測定のためだけで判断には戻さない）
    if (
      biomass() < eco0 - 1e-9 || a.energy < energy0 || a.dwelling !== dwelling0 || a.dwelling?.integrity !== dwelling0Integrity ||
      state.necessities.dwellingsBuilt[a.species] !== built0 || state.necessities.materialShort !== short0
    ) {
      noteCausal(state, `${mk}範囲外で起きた:生態系減少・住まいの変化・体力消費`);
    }
    return null;
  }
  a.energy -= DWELLING_ENERGY;
  if (gathered.got < DWELLING_MIN) {
    state.necessities.materialShort++;
    return null;
  }
  a.dwelling = newDwelling(state, a, x, y);
  state.necessities.dwellingsBuilt[a.species]++;
  noteCausal(state, `${mk}住まいが建った件数（種族）:${a.species}`);
  noteCausal(state, `${mk}住まいが建った件数（本人の帯域）:${bandAt(a.x, a.y)}`);
  return a.dwelling;
}

/** 住まいの中で受ける脅威の傷は和らぐ（ThreatSystem・WildPredators から使う） */
export function shelterDamageFactor(a: WorldAgent): number {
  return 1 - 0.5 * shelterOf(a) / DWELLING_GUARD;
}
