/** 形の名前（engine/render3d/PlanTypes の Prim）から three の形を引く。形は初めて使う時に組み、遠く・ふつう・間近の3段を別に持つ */

import * as THREE from 'three';
import type { Prim } from '../../engine/render3d/PlanTypes';
import type { Species } from '../../models/types';
import { creatureGeometry } from './CreatureGeometry';
import { goodsGeometry } from './GoodsGeometry';
import { treeGeometry } from './Flora';
import { MeshBuilder, type Lod } from './MeshBuilder';
import { personGeometry } from './PersonGeometry';
import { placeGeometry } from './PlaceGeometry';

function make(prim: Prim, lod: Lod): THREE.BufferGeometry {
  const [name, a = '', v = '0'] = prim.slice(2).split('.');
  switch (prim.slice(0, 2)) {
    case 'c:':
      return creatureGeometry(name, a, lod);
    case 'h:':
      return personGeometry(name as Species, a, lod);
    case 'b:':
      return placeGeometry(name, a, Number(v), lod);
    case 't:':
      return treeGeometry(name, a, Number(v), lod);
    case 'g:':
      return goodsGeometry(name, a, lod);
  }
  const b = new MeshBuilder(lod);
  b.box([0, 0, 0], [1, 1, 1]);
  return b.build();
}

const cache = new Map<string, THREE.BufferGeometry>();
export function geometryFor(prim: Prim, lod: Lod): THREE.BufferGeometry {
  const key = `${prim}|${lod}`;
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make(prim, lod)));
  return g;
}

/** もう組んであるか（間近の形は組むのに時間がかかるので、数コマに分けて組む） */
export const geometryReady = (prim: Prim, lod: Lod): boolean => cache.has(`${prim}|${lod}`);
