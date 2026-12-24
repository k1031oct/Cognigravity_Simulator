/**
 * バイオーム再編と脅威生態系の検証（docs/ecosystem-biome-threats-spec-2026-12-10.md 9節）
 *
 * - 6帯域の台帳：帯域1〜5に①一次生産者と②一次消費者があり、帯域6は②だけ（①は死骸の沈降で代替）
 * - 食物連鎖の接続：②の台帳を枯渇させると、③の襲撃の動機が上がり、野の個体が飢える（飢餓スイッチ）
 * - 特異点獣は繁栄に呼応する：人が少ない間は来る動機が0
 * - 認知の逆流連鎖：記憶クラゲは浜近くの人の w4 の過剰とノイズに引き寄せられる
 * 実測（出現・撃退・死者・盗難・特異点獣）は multiSeedVerification で報告する。
 */

import { ECOLOGY_MACRO_TICK } from '../src/data/ecologyAndIndustries';
import { createInitialWorldState } from '../src/models/WorldState';
import { WorldAgent } from '../src/models/WorldAgent';
import { SeededRandom } from '../src/utils/prng';
import { ECO_SPECIES } from '../src/data/ecologyAndIndustries';
import { BANDS, BAND_DEFINITIONS } from '../src/data/biomes';
import { PREDATOR_PREY } from '../src/data/threats';
import { getSpeciesDefinition } from '../src/models/EcosystemGrid';
import { motive, predatorHunger, prosperity } from '../src/engine/ThreatSystem';
import { meanHunger, processWildPredators } from '../src/engine/WildPredators';
import type { SimulationWorldState } from '../src/models/WorldState';

import { homelandAtLevel, homelandX } from '../src/models/Geography';

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`検証失敗: ${message}`);
}

function runBandLedgers(): void {
  for (const b of BANDS) {
    const here = ECO_SPECIES.filter((d) => d.band === b);
    const producers = here.filter((d) => d.trophic === 1).length;
    const consumers = here.filter((d) => d.trophic === 2).length;
    assert(consumers > 0, `帯域${b}（${BAND_DEFINITIONS[b].label}）に一次消費者がいません`);
    assert(b === 6 ? producers === 0 : producers > 0, `帯域${b}の一次生産者の数が仕様と違います: ${producers}`);
    for (const d of here) assert(d.zone === BAND_DEFINITIONS[b].zone, `${d.label} の領域が帯域と食い違います`);
  }
  console.log(`[OK] 6帯域の台帳：${BANDS.map((b) => `${BAND_DEFINITIONS[b].label} ${ECO_SPECIES.filter((d) => d.band === b).length}種`).join('・')}（外洋の一次生産者は死骸の沈降で代替）`);
}

function world(humans: number): SimulationWorldState {
  const state = createInitialWorldState(4446);
  const rng = new SeededRandom(4446);
  for (let i = 0; i < humans; i++) {
    const p = homelandAtLevel(homelandX(0.2 + (i % 10) * 0.06), 0.38 + (i % 3) * 0.05);
    const a = new WorldAgent(state.nextId++, 'human', p.x, p.y, state, rng);
    state.agents.push(a);
  }
  state.lastFedHumans = humans;
  state.tick = ECOLOGY_MACRO_TICK;
  processWildPredators(state, rng);
  return state;
}

function setPrey(state: SimulationWorldState, ratio: number): void {
  for (const sp of state.ecosystem.species) {
    if (!PREDATOR_PREY.mist_wolf.includes(sp.speciesId)) continue;
    const K = getSpeciesDefinition(sp.speciesId).carryingCapacity;
    sp.patches = sp.patches.map(() => K * ratio);
  }
}

function runStarvationSwitch(): void {
  const state = world(20);
  const rng = new SeededRandom(1);
  setPrey(state, 0.95);
  const fullMotive = motive(state, 'mist_wolf', 0.5, 0.7);
  const fullHunger = predatorHunger(state, 'mist_wolf');
  setPrey(state, 0.12);
  for (let i = 0; i < 30; i++) {
    state.tick += ECOLOGY_MACRO_TICK;
    processWildPredators(state, rng);
    setPrey(state, 0.12);
  }
  const starvedMotive = motive(state, 'mist_wolf', 0.5, 0.7);
  const starvedHunger = meanHunger(state, 'mist_wolf');
  assert(starvedMotive > fullMotive, `獲物を枯渇させても霧狼の動機が上がりません: ${fullMotive.toFixed(2)} → ${starvedMotive.toFixed(2)}`);
  assert(starvedHunger > 0.5, `獲物を枯渇させても野の霧狼が飢えません: ${starvedHunger.toFixed(2)}`);
  console.log(
    `[OK] 飢餓スイッチ：霧狼の獲物（森鹿・カモシカ・岩羊・野生ヤギ）を枯渇させると、飢え ${fullHunger.toFixed(2)} → ${starvedHunger.toFixed(2)}、人里へ来る動機 ${fullMotive.toFixed(2)} → ${starvedMotive.toFixed(2)}`
  );
}

function runApexAndJelly(): void {
  const few = world(12);
  const many = world(100);
  assert(prosperity(few) === 0, '人が少ない世界で特異点獣を呼ぶ繁栄が0になりません');
  assert(prosperity(many) > 0, '人の多い世界で繁栄が0のままです');
  const calm = world(20);
  const jellyCalm = motive(calm, 'memory_jelly', 0.9, 0);
  for (const a of calm.agents) {
    a.w[3] = 0.95;
    a.noise = 80;
  }
  const jellyRestless = motive(calm, 'memory_jelly', 0.9, 0);
  assert(jellyRestless > jellyCalm, `w4 の過剰とノイズで記憶クラゲの動機が上がりません: ${jellyCalm.toFixed(2)} → ${jellyRestless.toFixed(2)}`);
  console.log(
    `[OK] 特異点獣を呼ぶ繁栄：人間12人で ${prosperity(few).toFixed(2)}・100人で ${prosperity(many).toFixed(2)}。記憶クラゲの動機（満ち潮）：落ち着いた浜 ${jellyCalm.toFixed(2)} → w4 の過剰とノイズの浜 ${jellyRestless.toFixed(2)}`
  );
}

export function runBiomeVerification(): void {
  runBandLedgers();
  runStarvationSwitch();
  runApexAndJelly();
}
