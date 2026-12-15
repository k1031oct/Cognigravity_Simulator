/**
 * 測定のみ：年齢由来で働けない独り立ち前の子（WorldAgent.tooYoungToWork）の1Tickの座標の動きを、力ごとに分ける。
 * 判断・移動へは戻さない。座標は動かさない。子のTickだけ数える（全個体の走査はしない）。
 *
 * 通常移動（AgentInteraction.applyAgentInteractionsAndMovement）の速度の組み立て：
 *   慣性＝前のTickまでの速度（もとの力は分けていない）／目標へ押す力（目標が今の位置なら止まる。避ける・救助の向きもここ）／
 *   間合いの押し返し（＋伴侶保持。子に伴侶はいない）／W の接近
 *   → 速度に 0.84 を掛けて座標へ足す。力ごとの「距離」は、その力の分の速度ベクトルの大きさ×0.84（m）で、力の向きが逆なら実際の移動より大きくなり得る。
 * 通常移動の外で座標を直接動かす経路（脅威からの逃走・通訳のそばへ寄る・閉じ込め）は、その Tick の移動量を別に数える。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { bumpFamily } from './FamilyMeter';

const DAMP = 0.84;
type Vec = [number, number];
export type KidForce = '慣性（前のTickまでの速度の持ち越し）' | '目標へ押す力（避ける・救助の向きを含む）' | '間合いの押し返し' | 'Wの接近';

export class KidTrace {
  private readonly x0: number;
  private readonly y0: number;
  private last: Vec;
  readonly parts = new Map<KidForce, Vec>();
  approachTo: WorldAgent | null = null;
  constructor(private readonly a: WorldAgent) {
    this.x0 = a.x;
    this.y0 = a.y;
    this.last = [a.vx, a.vy];
    this.parts.set('慣性（前のTickまでの速度の持ち越し）', [a.vx, a.vy]);
  }
  /** ここまでに速度へ加わった分を、その力のものとして記録する */
  mark(force: KidForce): void {
    const d: Vec = [this.a.vx - this.last[0], this.a.vy - this.last[1]];
    this.parts.set(force, d);
    this.last = [this.a.vx, this.a.vy];
  }
  /** 座標を更新した後に呼ぶ。stay：目標が今の位置の経路（留まる目標）か。leave：歩みの向きが避ける・救助に置き換わったか */
  finish(state: SimulationWorldState, stay: boolean, leave: boolean): void {
    const grp = stay ? '留まる目標' : '留まる目標以外';
    const m = state.scale.sizeM;
    const moved = Math.hypot(this.a.x - this.x0, this.a.y - this.y0) * m;
    state.familyMeter.kidMove[this.a.id] = [this.x0, this.y0, this.a.x, this.a.y];
    bumpFamily(state, `子の力:${grp}:延べTick`);
    if (moved > 1e-6) bumpFamily(state, `子の力:${grp}:実際に動いたTick`);
    bumpFamily(state, `子の力:${grp}:実際に動いた距離（m・計）`, moved);
    let top: KidForce | null = null;
    let topV = 1e-9;
    let sum: Vec = [0, 0];
    for (const [f, v] of this.parts) {
      const mag = Math.hypot(v[0], v[1]) * DAMP * m;
      sum = [sum[0] + v[0], sum[1] + v[1]];
      if (mag <= 1e-9) continue;
      bumpFamily(state, `子の力:${grp}:${f}:効いたTick`);
      bumpFamily(state, `子の力:${grp}:${f}:大きさ（m・計）`, mag);
      if (mag > topV) { topV = mag; top = f; }
    }
    bumpFamily(state, `子の力:${grp}:最も大きかった力:${top ?? '力なし（動かなかった）'}`);
    // 力の合成と実際の移動の差（座標の端での切り詰めなど）。分けられない残り
    const resid = Math.abs(moved - Math.hypot(sum[0], sum[1]) * DAMP * m);
    if (resid > 1e-6) bumpFamily(state, `子の力:${grp}:合成と実際の移動の差（未分離・m・計）`, resid);
    if (leave) {
      const kind = this.a.spatial.rescue ? '救助へ向かう歩み' : '穴・巣・予兆を避ける歩み';
      bumpFamily(state, `子の力:${grp}:歩みの向きが置き換わったTick:${kind}`);
    }
    if (this.approachTo) {
      const o = this.approachTo;
      const kin = o.id === this.a.motherId || o.id === this.a.fatherId ? '親' : this.a.motherId >= 0 && o.motherId === this.a.motherId ? 'きょうだい' : o.tooYoungToWork || o.workCapacity <= 0 ? '働けない者' : 'それ以外の大人';
      bumpFamily(state, `子の力:${grp}:Wの接近の相手:${kin}`);
      bumpFamily(state, `子の力:${grp}:Wの接近の相手との距離（m・計）`, Math.hypot(o.x - this.x0, o.y - this.y0) * m);
    }
  }
}

/** 通常移動の外で子の座標を直接動かした経路（脅威からの逃走・通訳のそばへ寄る・閉じ込め）の移動量 */
export function noteKidShift(state: SimulationWorldState, a: WorldAgent, route: string, step: number, actual = step): void {
  if (!a.tooYoungToWork) return;
  bumpFamily(state, `子の座標の直接移動:${route}:Tick`);
  bumpFamily(state, `子の座標の直接移動:${route}:歩幅（m・計）`, step * state.scale.sizeM);
  bumpFamily(state, `子の座標の直接移動:${route}:実際に動いた距離（m・計）`, actual * state.scale.sizeM);
  if (actual > step * 1.5 + 1e-9) bumpFamily(state, `子の座標の直接移動:${route}:歩幅より大きく動いたTick（範囲の切り詰めで座標が飛んだ）`);
}
