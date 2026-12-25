/**
 * 3D 描画の組み立ての型と、組み立てで共有する小さな道具（RenderPlan・CreaturePlan・PlacePlan・PersonPlan が使う）
 * three.js には依存しない。
 */

import type { RenderMaterial } from '../../data/partMaterials';
import type { Species } from '../../models/types';

/**
 * 形の名前。形そのものは views/render3d の Geometry 群が組む。
 * - 'post'：1辺1の柱（中心が原点）
 * - 'c:<種>.<部位>'・'h:<種族>.<部位>'・'b:<場所>.<部品>.<崩れの段>'・'t:<木>.<部位>.<変種>'・'g:<物>'：体・建物ひとつ分の座標で組んだ形（足元の中心が原点）
 */
export type BasicPrim = 'post';
export const PRIMS = ['post', 'creature', 'person', 'place', 'tree', 'goods'] as const;
export type PrimClass = (typeof PRIMS)[number];
export type Prim = BasicPrim | `${'c' | 'h' | 'b' | 't' | 'g'}:${string}`;
const CLASS_OF: Record<string, PrimClass> = { c: 'creature', h: 'person', b: 'place', t: 'tree', g: 'goods' };
export const primClass = (p: Prim): PrimClass => (p[1] === ':' ? CLASS_OF[p[0]] : (p as BasicPrim));

/** 1つの形の置き方（世界の m。X 東西・Y 高さ・Z 山→海） */
export interface PrimInstance {
  /** 画面での大きさ（画素）がこれより小さければ描かない（森の描き足しの木） */
  minPx?: number;
  x: number;
  y: number;
  z: number;
  /** 縦軸まわりの向き（ラジアン）と、前後の傾き（ラジアン） */
  yaw: number;
  pitch: number;
  /** 大きさ（m。長さ・高さ・幅） */
  sx: number;
  sy: number;
  sz: number;
  /** 個体の足元（遠くから見る時に生き物・人を大きく見せる拡大の中心。場所は自分の位置） */
  ax: number;
  ay: number;
  az: number;
  /** 動く個体の印（'p:人の id'・'t:脅威の id'）。描画の Tick 間補間とプレイヤー視点で、足元を中心に動かす・隠すのに使う */
  ref?: string;
  /** 個体ごとの色のばらつき（材質の色に掛ける 0xrrggbb。なければそのまま） */
  tint?: number;
  /** 体の種類（動く個体だけ） */
  body?: BodyKind;
  /** 人の行い（世界の状態から分かるものだけ） */
  act?: PersonAct;
  /** 台帳の動物が置き場所のまわりで動く時の決めごと */
  wander?: Wander;
  /** 人の姿勢：立ち止まっている時（still）と、歩いている時（go） */
  stance?: { still: Stance; go: Stance };
  /** 人の身体の状態（どれも 0〜1）：霧化・塩化・弱り・傷 */
  cond?: readonly [number, number, number, number];
}

/** 体の動かし方と、脚の長さ（形の m。歩幅のもと）・形に対する大きさの倍率 */
export interface BodyKind {
  kind: 'person' | 'quad' | 'crab' | 'swim' | 'turtle';
  leg: number;
  scale: number;
}

/** 人の姿勢（行いごと）。掘る・摘む・手仕事・話す・泳ぐの動きは PersonAct が受け持つ */
export interface Stance {
  /** 前傾（rad。負は反る）・しゃがみ（0〜1） */
  lean: number;
  crouch: number;
  /** 腕を肩から上げる角度（rad。負なら右手だけ）・肘の曲げ（rad）・作業の振れ（rad） */
  arm: number;
  elbow: number;
  swing: number;
  /** 体を倒す向き（1 仰向け・−1 うつ伏せ・0 立つ） */
  lie: -1 | 0 | 1;
}

/** 人の行い：掘る・摘む（採る）・手仕事・話す・泳ぐ、背の荷と疲れ（0〜1）、顔を向ける向き */
export interface PersonAct {
  dig?: boolean;
  gather?: boolean;
  craft?: boolean;
  talk?: boolean;
  swim: boolean;
  burden: number;
  lookAt?: number;
}

/** 台帳の動物の動き方（表現の値。個体の位置は世界の状態に無い） */
export interface Wander {
  kind: BodyKind['kind'];
  /** 個体と群れのハッシュの種 */
  seed: number;
  group: number;
  /** 動き回る広さ（m）・速さ（m/秒）・一周の歩幅（m） */
  range: number;
  speed: number;
  stride: number;
  /** 駆ける割合・草を食む割合・成体の高さ（m） */
  run: number;
  graze: number;
  height: number;
}

/** 遠くから見る時の拡大の扱い：person 人と人里の脅威・animal 台帳の動物・tree 森の木（森と分かる程度に少しだけ）・none 拡大しない（草・場所） */
export type BoostClass = 'person' | 'animal' | 'tree' | 'none';

/** 同じ形・同じ質感でまとめて描くひと束 */
export interface PrimBatch {
  key: string;
  prim: Prim;
  material: RenderMaterial;
  /** 何の部位か（測定・確かめ用） */
  owner: 'creature' | 'place' | 'person' | 'tree';
  boost: BoostClass;
  instances: PrimInstance[];
}

export interface RenderPlan {
  tick: number;
  sizeM: number;
  batches: PrimBatch[];
  /** 群れが大きくて描くのを省いた個体の数 */
  culledIndividuals: number;
  /** 描いた生き物の個体・場所・人 */
  individuals: number;
  places: number;
  people: number;
}

/** 種族ごとの背の高さ（m） */
export const PERSON_HEIGHT_M: Record<Species, number> = { highlander: 1.9, human: 1.7, abyssal: 1.6 };

/** 濡れの段（質感の束を増やし過ぎないよう 3 段に丸める） */
export const WET_STEPS = [0, 0.5, 1];
export const wetStep = (w: number): number => (w < 0.25 ? 0 : w < 0.75 ? 1 : 2);

/** 決定論のハッシュ（0〜1） */
export function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d) >>> 0;
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39) >>> 0;
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** 明るさを k 倍にする色（0〜255 に丸める） */
export function greyTint(k: number, warm = 0): number {
  const c = (v: number): number => Math.round(Math.max(0, Math.min(255, v * 255)));
  return (c(k + warm) << 16) | (c(k) << 8) | c(k - warm);
}

/** 縦軸で回した位置のずれ（世界の X 東西・Z 山→海。yaw = 0 で +X を向き、π/2 で +Z（海の方）を向く） */
export const rot = (yaw: number, fx: number, fz: number): [number, number] => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [fx * c - fz * s, fx * s + fz * c];
};

export class Batcher {
  readonly map = new Map<string, PrimBatch>();
  add(key: string, prim: Prim, material: RenderMaterial, owner: PrimBatch['owner'], boost: BoostClass, inst: PrimInstance): void {
    const k = `${prim}|${key}`;
    let b = this.map.get(k);
    if (!b) this.map.set(k, (b = { key: k, prim, material, owner, boost, instances: [] }));
    b.instances.push(inst);
  }
}
