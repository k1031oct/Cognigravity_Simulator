/**
 * 地面に置かれた物の場面（描き出しの網羅 reports/2026-12-25-render-coverage.md の B8〜B18・B20・B25・B26）。
 * 世界の状態に在る物だけを、素の値の欄（量・進み・薄れ level と、種類・段 variant）で読み出す。状態は読むだけ・乱数は使わない。
 * 区切りの段は、状態を分けている既存の閾値があればそれを使い、量のような連続の値の区切りは表現の値（各所に注記）。
 */

import { seaAt } from '../space/Terrain';
import type { SimulationWorldState } from '../../models/WorldState';
import { GROUND_COLS, GROUND_ROWS, spaceHash } from '../../models/SpaceTypes';
import { bilinear } from '../../models/TerrainTypes';
import { activeGeography, homeland } from '../../models/Geography';
import { LEGIBLE_THRESHOLD } from '../../data/informationChannels';
import { SHIOHAKU_NODE_VALUE_MAX } from '../../data/worldConstants';
import { storeTotal } from '../space/FoodStores';
import { DAILY_FOOD_PER_CAPITA } from '../PopulationCarryingCapacity';
import { DWELLING_MIN } from '../Exposure';
import type { GoodsInstance } from './Scene3D';

/** 荷の量が「山いっぱい」に見える量（人日分の食料。表現の値） */
const FULL_DAYS = 32;
/** 大結晶に刻める考えの上限（GreatCrystal の CRYSTAL_CAPACITY と同じ値） */
const CRYSTAL_CAPACITY = 24;
/** 珊瑚の結節の大きさの上限（生まれる時の幅の上の値。FateAndMortalityProcessor の range(7, 13)） */
const REEF_SIZE_MAX = 13;
/** 住まいに重ならないよう、残した物・概念の実体をずらして置く距離（m。表現の値） */
const BESIDE_M = 7;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
/** 食料の量（人日分）→ 0〜1（少ない量の違いほど分かるように対数） */
const amountLevel = (amount: number): number => clamp01(Math.log2(1 + Math.max(0, amount) / DAILY_FOOD_PER_CAPITA) / Math.log2(1 + FULL_DAYS));
/** 0〜1 → 1〜n の段 */
const step = (level: number, n: number): number => Math.min(n, 1 + Math.floor(clamp01(level) * n));

export function goodsOf(state: SimulationWorldState): GoodsInstance[] {
  const home = homeland();
  const out: GoodsInstance[] = [];
  type Extra = Partial<Pick<GoodsInstance, 'scale' | 'level' | 'variant' | 'yaw'>>;
  const push = (kind: GoodsInstance['kind'], p: { x: number; y: number }, extra: Extra = {}, float = true): void => {
    if (p.x < home.x || p.y < home.y || p.x > home.x + 1 || p.y > home.y + 1) return;
    const ground = bilinear(state.space.terrain.height, GROUND_COLS, GROUND_ROWS, p.x, p.y);
    // 蓄え・現場・荷は水に浮かべず、海面の下なら海面に出す（潮をかぶっている）。海の底に付く物は float=false
    out.push({ kind, x: p.x - home.x, y: p.y - home.y, z: float ? Math.max(ground, seaAt(state, p.x, p.y) - 0.3) : ground, scale: 1, ...extra });
  };
  /** 同じ地点の建物に隠れないよう、id で決まる向きへ少しずらす */
  const beside = (p: { x: number; y: number }, id: number, salt: number): { x: number; y: number } => {
    const a = spaceHash(state.worldSeed ^ salt, id) * Math.PI * 2;
    const d = BESIDE_M / state.scale.sizeM;
    return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
  };

  // 食料の蓄えと落ちた荷（量で大きさと数）。仕留められた獣の体は肉の量で大きさ
  for (const s of state.space.stores.list) {
    const level = amountLevel(storeTotal(s));
    push('store', s, { level, variant: String(step(level, 3)), scale: 0.8 + 0.6 * level });
  }
  for (const d of state.space.drops) {
    const level = amountLevel(d.amount);
    if (d.carcass) push('carcass', d, { level, scale: 0.7 + 0.8 * level });
    else push('drop', d, { level, variant: String(step(level, 3)), scale: 0.8 + 0.6 * level });
  }
  // 建築中の現場：level は集まった材の割合、variant は手間の進みの段（杭→柱→梁→屋根の骨。区切りは表現の値）
  for (const p of state.buildProjects) {
    const work = clamp01(p.labor / p.laborNeeded);
    const stage = work <= 0 ? 'stakes' : work < 1 / 3 ? 'posts' : work < 2 / 3 ? 'beams' : 'roof';
    push('project', p, { level: clamp01(p.materials / p.materialsNeeded), variant: stage });
  }
  // 置かれた物：年代記に記された（語られる）物は印を持つ
  for (const r of state.worldObjects) if (r.holderId === null) push('relic', r, { variant: r.chronicleId !== null ? 'told' : 'plain' });
  for (const s of state.statues) push('cornerstone', s, {}, false);
  // 大結晶：刻まれた考えの数で、まわりの輝く結晶が増える
  {
    const n = state.greatCrystal.records.length;
    const level = clamp01(n / CRYSTAL_CAPACITY);
    push('crystal', activeGeography().crystal, { level, variant: String(n === 0 ? 0 : step(level, 3)) }, false);
  }
  // 潮珀の結節（値で大きさ・由来で色と形）と珊瑚の結節（大きさ）。どちらも地面（海の底）に付く
  for (const n of state.shiohakuNodes) {
    const level = clamp01(n.value / SHIOHAKU_NODE_VALUE_MAX);
    push('shiohaku', n, { level, variant: n.origin ?? 'initial', scale: 0.6 + 0.9 * level }, false);
  }
  for (const n of state.reefNodes) {
    const level = clamp01(n.size / REEF_SIZE_MAX);
    push('reef', n, { level, scale: 0.5 + level }, false);
  }
  // 砂絵：life（0〜100）で薄れる
  for (const s of state.sandArts) {
    const level = clamp01(s.life / 100);
    push('sand_art', s, { level, variant: String(step(level, 4)) }, false);
  }
  // 刻まれた記録。砂絵の記録は sandArts と同じ物なので描かない
  for (const r of state.infoRecords) {
    if (r.kind === 'SAND_MANDALA') continue;
    if (r.kind === 'REED_PAPER_OR_WOOD') {
      // 判読できる下限（LEGIBLE_THRESHOLD）を割ったものは灰色の札
      push('record_paper', r, { level: clamp01(r.legibility), variant: r.legibility < LEGIBLE_THRESHOLD ? 'blurred' : 'clear' });
      continue;
    }
    const variant = r.material === '石碑' ? 'stele' : r.material === '塩像' ? 'salt' : 'gem';
    // 塩像の記録は、像（statues）と同じ地点にあるので横へ寄せる
    push('record_crystal', variant === 'salt' ? { x: r.x + 1.3 / state.scale.sizeM, y: r.y } : r, { variant }, false);
  }
  // 道しるべ：傷み（wear 0〜1。1 で消える）で傾き、布が色褪せる
  for (const w of state.space.waymarks) push('waymark', w, { level: clamp01(w.wear), variant: String(Math.min(2, Math.floor(clamp01(w.wear) * 3))) });
  // 隊商：積荷の量で荷の山、襲われていれば傷んだ姿。向きは行き先の領域
  for (const c of state.caravans) {
    const level = amountLevel(Object.values(c.cargo).reduce((a, v) => a + (v ?? 0), 0));
    const to = state.territories.find((t) => t.id === c.toId);
    push('caravan', c, {
      level,
      variant: `${level <= 0 ? 0 : step(level, 3)}${c.attacks > 0 ? 'x' : ''}`,
      yaw: to ? Math.atan2(to.y - c.y, to.x - c.x) : spaceHash(state.worldSeed ^ 0x6c11, c.id) * Math.PI * 2,
    });
  }
  // 掲示板：掲示された依頼の数で札が増える
  for (const b of state.noticeBoards) push('board', b, { variant: String(b.posted <= 0 ? 0 : b.posted < 3 ? 1 : b.posted < 6 ? 2 : 3) });
  // 拠点の建築地に置かれた材（終わっていない組だけ）。住まいが建つ量（DWELLING_MIN）に対する割合
  for (const s of state.baseBuild.sites) {
    if (s.endTick >= 0 || s.units <= 0) continue;
    const level = clamp01(s.units / DWELLING_MIN);
    push('base_timber', s, { level, variant: String(step(level, 3)) });
  }
  // 亡くなった人の残した物
  for (const e of state.estates) push('estate', beside(e, e.ownerId, 0x6c12));
  // 概念の実体：試し中は縄張りの杭・根付いたら立った標・廃れたら倒れた標
  for (const i of state.learning.instances) push('concept', beside(i, i.id, 0x6c13), { variant: i.status });
  // 開かれている間の市と祭り（領域の集まり場）
  for (const g of state.gatherings) {
    if (state.tick >= g.endTick) continue;
    const t = state.territories.find((x) => x.id === g.territoryId && x.ruinTick === null);
    if (t) push(g.kind === 'bazaar' ? 'stall' : 'festival', t);
  }
  return out;
}
