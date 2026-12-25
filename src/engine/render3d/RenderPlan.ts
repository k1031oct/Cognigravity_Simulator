/**
 * 3D 描画の組み立て（docs/3d-implementation-spec-2026-12-13.md・docs/3d-graphics-2026-12-25.md）
 *
 * 3D化準備で作った場面（Scene3D）を、描画器（views/WorldRenderer3D.ts の three.js）がそのまま置ける
 * 「形 × マテリアル」ごとのインスタンスの並びに直す。形は種・種族・建物の部位ごとに体全体の座標で組んだもので（views/render3d の Geometry 群）、
 * ここは置き方と質感だけを決める：生き物は CreaturePlan、場所と置かれた物は PlacePlan、人は PersonPlan。
 *
 * three.js には依存しない（Node の測定でも同じものを数えられる）。乱数は使わず、散らばり・色のばらつきはシードと番号のハッシュで決める（決定論）。
 * 世界の状態は変えない。
 */

import type { Scene3D, TreeInstance } from './Scene3D';
import { RENDER_MATERIALS, type RenderMaterial } from '../../data/partMaterials';
import { MAX_DRAWN_PER_GROUP, placeCreature } from './CreaturePlan';
import { groundZ, placeGoods, placePlace } from './PlacePlan';
import { placePerson } from './PersonPlan';
import { Batcher, greyTint, hash01, primClass, PRIMS, type Prim, type PrimBatch, type RenderPlan } from './PlanTypes';

export { CREATURE_SHAPES, checkCreatureShapes, MAX_DRAWN_PER_GROUP } from './CreaturePlan';
export { PERSON_COLORS } from './PersonPlan';
export { PRIMS, type BoostClass, type Prim, type PrimBatch, type PrimInstance, type RenderPlan } from './PlanTypes';

/* ─────────────────────── 木 ─────────────────────── */

const BARK: RenderMaterial = { ...RENDER_MATERIALS.blackwood, color: '#5a5048', surface: 'wood' };
/** 樹冠の色：灰みの緑（霧の森）。高木は深い */
const CROWNS: Record<TreeInstance['kind'], RenderMaterial> = {
  broadleaf: { ...RENDER_MATERIALS.leaf, color: '#66774f' },
  tall: { ...RENDER_MATERIALS.leaf, color: '#4a6248' },
};
const TREE_VARIANTS = 3;

/** 場面の木1本（木立ひとつを表す）のまわりに描き足す木立の数と散らばり（m）。always 本を超える分は、画面で nearPx 画素より大きく見える時だけ描く */
const STAND = { mates: 16, reachM: 66, always: 3, nearPx: 16 };

/** 木立：場面の木を中心に、同じ森の続く範囲へ仲間の木を散らして森の密度を見せる（表現だけ。置き場所は位置のハッシュ） */
function placeTree(b: Batcher, t: TreeInstance, terrain: Scene3D['terrain'], sizeM: number, sea: number): void {
  const elementAt = (u: number, v: number): number =>
    terrain.element[Math.min(terrain.elementRows - 1, Math.floor(v * terrain.elementRows)) * terrain.elementCols + Math.min(terrain.elementCols - 1, Math.floor(u * terrain.elementCols))];
  const home = elementAt(t.x, t.y);
  const root = Math.round(t.x * sizeM * 3) * 31 + Math.round(t.y * sizeM * 3);
  for (let i = 0; i <= STAND.mates; i++) {
    const a = hash01(0x4e11, root + i * 7717) * Math.PI * 2;
    const r = i === 0 ? 0 : STAND.reachM * Math.sqrt(0.06 + 0.94 * hash01(0x4e12, root + i * 7717));
    const x = t.x * sizeM + Math.cos(a) * r;
    const z = t.y * sizeM + Math.sin(a) * r;
    const u = x / sizeM;
    const v = z / sizeM;
    if (i > 0 && (u <= 0 || v <= 0 || u >= 1 || v >= 1 || elementAt(u, v) !== home)) continue;
    // 描いている地面に据える（場面の高さは細かい地形で、面とずれる所がある）
    const y = groundZ(terrain, u, v);
    if (i > 0 && y < sea + 0.5) continue;
    const key = root + i * 7717;
    const n = Math.floor(hash01(0x4e01, key) * TREE_VARIANTS);
    const h = t.heightM * (i === 0 ? 1 : 0.42 + 0.62 * hash01(0x4e13, key));
    const wide = 0.85 + 0.35 * hash01(0x4e02, key);
    const at = { x, y, z, yaw: hash01(0x4e03, key) * Math.PI * 2, pitch: 0, sx: h * wide, sy: h, sz: h * wide, ax: x, ay: y, az: z, ...(i > STAND.always ? { minPx: STAND.nearPx } : {}) };
    const tint = greyTint(0.74 + 0.26 * hash01(0x4e04, key), (hash01(0x4e05, key) - 0.4) * 0.16);
    b.add('w', `t:${t.kind}.trunk.${n}` as Prim, BARK, 'tree', 'tree', at);
    b.add('w', `t:${t.kind}.crown.${n}` as Prim, CROWNS[t.kind], 'tree', 'tree', { ...at, tint });
  }
}

/* ─────────────────────── 組み立て ─────────────────────── */

/**
 * creatureIndexOffset：場面の生き物の並びの何番目から始まるか（台帳の群れだけを先に組んで使い回す時、
 * 残りを同じ番号のハッシュで組むため。0 なら場面全体を組むのと同じ）
 */
export function buildRenderPlan(scene: Scene3D, seed: number, opts: { creatureIndexOffset?: number } = {}): RenderPlan {
  const b = new Batcher();
  const sizeM = scene.terrain.cellWM * scene.terrain.cols;
  const off = opts.creatureIndexOffset ?? 0;
  let culled = 0;
  let individuals = 0;
  scene.creatures.forEach((c, i) => {
    culled += placeCreature(b, c, seed, off + i, sizeM);
    individuals += Math.min(c.count, MAX_DRAWN_PER_GROUP);
  });
  scene.places.forEach((p, i) => placePlace(b, p, scene.terrain, sizeM, seed, i));
  for (const g of scene.goods) placeGoods(b, g, scene.terrain, sizeM);
  for (const t of scene.trees) placeTree(b, t, scene.terrain, sizeM, scene.sea.level);
  for (const p of scene.people) placePerson(b, p, sizeM);
  const batches = [...b.map.values()].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return { tick: scene.tick, sizeM, batches, culledIndividuals: culled, individuals, places: scene.places.length, people: scene.people.length };
}

/**
 * 2つの計画を合わせる（先に組んだ台帳の群れの計画 + 残りの計画）。同じ束は a の後ろに b を続けるので、
 * 場面全体を一度に組んだ時と同じ並びになる（台帳の群れは場面の生き物の並びの先頭）
 */
export function mergeRenderPlans(a: RenderPlan, b: RenderPlan): RenderPlan {
  const map = new Map<string, PrimBatch>();
  for (const bt of a.batches) map.set(bt.key, { ...bt, instances: [...bt.instances] });
  for (const bt of b.batches) {
    const e = map.get(bt.key);
    if (e) e.instances.push(...bt.instances);
    else map.set(bt.key, { ...bt, instances: [...bt.instances] });
  }
  const batches = [...map.values()].sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  return {
    tick: b.tick, sizeM: b.sizeM, batches,
    culledIndividuals: a.culledIndividuals + b.culledIndividuals,
    individuals: a.individuals + b.individuals,
    places: a.places + b.places,
    people: a.people + b.people,
  };
}

/** 測定用の要約（数字だけ）と、同じ場面から同じ並びが出るかを確かめる指紋 */
export function summarizePlan(p: RenderPlan): Record<string, number | string> {
  const byPrim: Record<string, number> = Object.fromEntries(PRIMS.map((k) => [k, 0]));
  const byOwner: Record<string, number> = { creature: 0, place: 0, person: 0, tree: 0 };
  let fp = 0x811c9dc5;
  const mix = (v: number): void => {
    fp = Math.imul(fp ^ (Math.round(v * 100) | 0), 16777619) >>> 0;
  };
  for (const bt of p.batches) {
    byPrim[primClass(bt.prim)] += bt.instances.length;
    byOwner[bt.owner] += bt.instances.length;
    for (let i = 0; i < bt.key.length; i++) mix(bt.key.charCodeAt(i));
    for (const n of bt.instances) {
      mix(n.x);
      mix(n.y);
      mix(n.z);
      mix(n.sx);
      mix(n.yaw);
      mix(n.pitch);
      mix(n.sy);
      if (n.stance) for (const q of [n.stance.still, n.stance.go]) for (const v of [q.lean, q.crouch, q.arm, q.elbow, q.swing, q.lie]) mix(v);
      for (const v of n.cond ?? []) mix(v);
    }
  }
  return {
    batches: p.batches.length,
    prims: p.batches.reduce((a, bt) => a + bt.instances.length, 0),
    creaturePrims: byOwner.creature,
    placePrims: byOwner.place,
    personPrims: byOwner.person,
    treePrims: byOwner.tree,
    individuals: p.individuals,
    culled: p.culledIndividuals,
    people: p.people,
    ...Object.fromEntries(PRIMS.map((k) => [`prim:${k}`, byPrim[k]])),
    fingerprint: fp.toString(16).padStart(8, '0'),
  };
}
