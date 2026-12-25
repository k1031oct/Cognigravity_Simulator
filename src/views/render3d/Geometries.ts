/** 形の名前（engine/render3d/PlanTypes の Prim）から three の形を引く。形は初めて使う時に組み、近い用（hi）と遠い用（lo）を別に持つ */

import * as THREE from 'three';
import type { Prim } from '../../engine/render3d/PlanTypes';
import type { Species } from '../../models/types';
import { creatureGeometry } from './CreatureGeometry';
import { goodsGeometry } from './GoodsGeometry';
import { treeGeometry } from './Flora';
import { MeshBuilder } from './MeshBuilder';
import { personGeometry } from './PersonGeometry';
import { placeGeometry } from './PlaceGeometry';

function make(prim: Prim, hi: boolean): THREE.BufferGeometry {
  const [name, a = '', v = '0'] = prim.slice(2).split('.');
  switch (prim.slice(0, 2)) {
    case 'c:':
      return creatureGeometry(name, a, hi);
    case 'h:':
      return personGeometry(name as Species, a, hi);
    case 'b:':
      return placeGeometry(name, a, Number(v), hi);
    case 't:':
      return treeGeometry(name, a, Number(v), hi);
    case 'g:':
      return goodsGeometry(name, hi, a);
  }
  const b = new MeshBuilder(hi);
  b.box([0, 0, 0], [1, 1, 1]);
  return b.build();
}

const cache = new Map<string, THREE.BufferGeometry>();
export function geometryFor(prim: Prim, hi: boolean): THREE.BufferGeometry {
  const key = `${prim}|${hi ? 1 : 0}`;
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make(prim, hi)));
  return g;
}
