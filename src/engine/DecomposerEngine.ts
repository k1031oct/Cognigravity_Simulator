/**
 * 分解者層の世界への接続（docs/decomposer-layer-spec-2026-12-10.md 3節・4節）
 *
 * 1. 発生：全種の死（人間・海と山の民・自然の脅威）・排泄・採取の残渣が、その場のパッチのデトリタスに加わる。
 *    量は体の大きさに比例（人間 1.0 基準）。採取の残渣と野生の入れ替わりは EcosystemGrid で加える
 * 2. 分解・還流・濁り：MacroTick ごとに DecomposerLayer.stepDecomposition（生態系の繁殖の直前）
 * 3. 濁りの毒圧：濁りのある場所にいる人間は思考の濁り（noise）と塩化が溜まる（防護具で和らぐ）。
 *    新しい病気の仕組みは作らず、既存の塩化・ノイズの経路に足す（医療は塩化・霧化を通して効く）
 * 4. 情報の水平伝播：死んだ個体の長期の記憶の断片が分解者層に残り（山で長く、海で短く）、
 *    その場にいる個体が低い確率で取り込む（正確に残れば話題の記憶、欠けていればノイズとして混入）。
 *    年代記・記憶の忘却は、語られている死者が死んだ帯域で補正される（山で死んだ者ほど長く語られる）
 *
 * 断片の取り込みはシードの乱数列を乱さないよう、個体 id とティックからの決定論的なハッシュで判定する。
 */

import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import type { InformationPacket } from '../models/InformationTypes';
import type { EcoZone } from '../data/ecologyAndIndustries';
import { bandZone } from '../data/biomes';
import { bandAt } from '../models/Geography';
import type { BandId } from '../data/biomes';
import { ECOLOGY_MACRO_TICK } from '../data/ecologyAndIndustries';
import {
  addDetritusAt,
  patchAt,
  stepDecomposition,
  turbidityAt,
} from '../models/DecomposerLayer';
import type { MemoryFragment } from '../models/DecomposerLayer';
import {
  BODY_SIZE,
  DEATH_ZONE_KEEP_TICKS,
  EXCRETA_PER_TICK,
  FRAGMENT_NOISE,
  FRAGMENT_TICKS_PER_RETENTION,
  FRAGMENT_UPTAKE_CHANCE,
  FRAGMENT_UPTAKE_FIDELITY,
  FRAGMENTS_PER_DEATH,
  INFO_RETENTION,
  MAX_FRAGMENTS,
  TURBID_NOISE_PER_TICK,
  TURBID_SALT_PER_TICK,
} from '../data/decomposerConstants';
import { rememberEvent } from './Renown';

/** 決定論的な [0,1) のハッシュ（シードの乱数列を使わない） */
function hash01(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

/** 個体が死んだ：死骸をその場のデトリタスへ、長期の記憶の断片を分解者層へ残す */
export function depositRemains(state: SimulationWorldState, a: WorldAgent): void {
  const d = state.ecosystem.decomposer;
  const size = BODY_SIZE[a.species];
  addDetritusAt(d, a.x, a.y, size);
  d.stats.fromDeaths += size;
  d.stats.bodies++;
  const band = bandAt(a.x, a.y);
  d.deathPlaces[a.id] = { band, tick: state.tick, human: a.species === 'human' };
  depositFragments(state, a, band);
}

/** 自然の脅威・野の捕食者が死んだ：死骸（size は人間 1.0 基準）がその場のデトリタスになる */
export function depositThreatRemains(state: SimulationWorldState, size: number, x: number, y: number): void {
  const d = state.ecosystem.decomposer;
  addDetritusAt(d, x, y, size);
  d.stats.fromDeaths += size;
  d.stats.bodies++;
}

function depositFragments(state: SimulationWorldState, a: WorldAgent, band: BandId): void {
  const d = state.ecosystem.decomposer;
  const lasting = a.eventMemories
    .filter((m) => m.lasting && m.fidelity >= 0.3)
    .sort((m1, m2) => m2.magnitude * m2.fidelity - m1.magnitude * m1.fidelity)
    .slice(0, FRAGMENTS_PER_DEATH);
  if (lasting.length === 0) return;
  const row = d.cells[band];
  const patch = patchAt(a.x, row.length);
  const life = FRAGMENT_TICKS_PER_RETENTION * INFO_RETENTION[bandZone(band)];
  for (const m of lasting) {
    d.fragments.push({ band, patch, packet: m.packet, fidelity: m.fidelity, depositedTick: state.tick, expiresTick: state.tick + life });
    d.stats.fragmentsDeposited++;
  }
  if (d.fragments.length > MAX_FRAGMENTS) {
    d.fragments.sort((f1, f2) => f1.expiresTick - f2.expiresTick);
    d.fragments.splice(0, d.fragments.length - MAX_FRAGMENTS);
  }
}

/** いまの断片の正確さ（残された時から、消えるまでに薄れていく） */
function fragmentFidelity(f: MemoryFragment, tick: number): number {
  const life = Math.max(1, f.expiresTick - f.depositedTick);
  return f.fidelity * Math.max(0, 1 - (tick - f.depositedTick) / life);
}

/**
 * 毎ティック呼ぶ（MacroTick の境目だけ動く。生態系の繁殖より前）：
 * 排泄をデトリタスへ、分解・還流・濁りを進め、記憶の断片を取り込ませ、古い死者の帯域の記録を消す
 */
export function processDecomposers(state: SimulationWorldState, tideLevel: number, mistLevel: number): void {
  if (state.tick % ECOLOGY_MACRO_TICK !== 0) return;
  const d = state.ecosystem.decomposer;
  const excreta = EXCRETA_PER_TICK * ECOLOGY_MACRO_TICK;
  for (const a of state.agents) {
    if (a.species === 'human' || a.genesis === 'climbed') {
      addDetritusAt(d, a.x, a.y, excreta);
      d.stats.fromExcreta += excreta;
    }
  }
  stepDecomposition(d, tideLevel, mistLevel);

  d.fragments = d.fragments.filter((f) => f.expiresTick > state.tick);
  if (d.fragments.length > 0) uptakeFragments(state);

  for (const id of Object.keys(d.deathPlaces)) {
    const p = d.deathPlaces[Number(id)];
    if (state.tick - p.tick > DEATH_ZONE_KEEP_TICKS) delete d.deathPlaces[Number(id)];
  }
}

function uptakeFragments(state: SimulationWorldState): void {
  const d = state.ecosystem.decomposer;
  const byCell = new Map<string, MemoryFragment[]>();
  for (const f of d.fragments) {
    const key = `${f.band}:${f.patch}`;
    const list = byCell.get(key);
    if (list) list.push(f);
    else byCell.set(key, [f]);
  }
  for (const a of state.agents) {
    const band = bandAt(a.x, a.y);
    const list = byCell.get(`${band}:${patchAt(a.x, d.cells[band].length)}`);
    if (!list) continue;
    if (hash01(a.id, state.tick, 1) >= FRAGMENT_UPTAKE_CHANCE) continue;
    const f = list[Math.floor(hash01(a.id, state.tick, 2) * list.length)];
    const received = fragmentFidelity(f, state.tick) * FRAGMENT_UPTAKE_FIDELITY;
    if (received >= 0.3) {
      rememberEvent(state, a, f.packet, received, 'decomposer');
      d.stats.fragmentsAsMemory++;
    } else {
      a.noise = Math.min(100, a.noise + FRAGMENT_NOISE);
      d.stats.fragmentsAsNoise++;
    }
  }
}

/** 濁りのある場所にいる人間に毒圧を加える（毎ティック。guard は防護具の割合） */
export function applyTurbidityPressure(state: SimulationWorldState, a: WorldAgent, guard: number): void {
  const t = turbidityAt(state.ecosystem.decomposer, a.x, a.y);
  if (t <= 0) return;
  a.noise = Math.min(100, a.noise + TURBID_NOISE_PER_TICK * t);
  a.saltLevel += TURBID_SALT_PER_TICK * t * guard;
}

/** 帯域ごとの忘却の補正（情報の保持の立方根を汽水基準で。山 ≈1.49、汽水 1、海 ≈0.69） */
const FORGET_FACTOR: Record<EcoZone, number> = {
  yama: Math.cbrt(INFO_RETENTION.yama / INFO_RETENTION.kisui),
  kisui: 1,
  umi: Math.cbrt(INFO_RETENTION.umi / INFO_RETENTION.kisui),
};

/** 出来事が語っている死者が死んだ帯域による、忘れるまでの長さの倍率（語られている死者がいなければ 1） */
export function deathPlaceForgetFactor(state: SimulationWorldState, packet: InformationPacket): number {
  const places = state.ecosystem.decomposer.deathPlaces;
  let factor = 0;
  for (const s of packet.about ?? []) {
    if (s.kind !== 'person') continue;
    const p = places[s.id];
    if (p) factor = Math.max(factor, FORGET_FACTOR[bandZone(p.band)]);
  }
  return factor > 0 ? factor : 1;
}

/** 語られなくなった人が死者なら、死んだ帯域ごとに「死んでから忘れられるまで」を数える */
export function noteForgottenAfterDeath(state: SimulationWorldState, personId: number): void {
  const d = state.ecosystem.decomposer;
  const p = d.deathPlaces[personId];
  if (!p || !p.human) return;
  const rec = d.stats.forgottenAfterDeath[bandZone(p.band)];
  rec.count++;
  rec.ticks += state.tick - p.tick;
}
