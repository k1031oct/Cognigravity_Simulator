/**
 * 手動確認モードの上下の操作（しゃがむ・跳ぶ・潜る・浮く）
 *
 * 高さは画面の視点だけが持つ値で、世界の状態には書かない（水平の速さも変えない）。
 * 下の定数は視点の操作のための値で、世界の値ではない。画面にも three にも依らない（検査でそのまま動かす）。
 */

/** 立った時・しゃがんだ時の目の高さ（足元から m） */
export const EYE_STAND_M = 1.6;
export const EYE_CROUCH_M = 1.0;
/** しゃがむ・立つにかかる時間（秒） */
export const CROUCH_S = 0.2;
/** 跳んだ時の足元の上がり（m）と重力（m/秒²）。初速はこの 2 つから決まる */
export const JUMP_APEX_M = 1.0;
export const GRAVITY_MPS2 = 9.81;
export const JUMP_V0_MPS = Math.sqrt(2 * GRAVITY_MPS2 * JUMP_APEX_M);
/** 水の中の上下の速さ（m/秒。通常と高速） */
export const SWIM_MPS = 1.2;
export const SWIM_FAST_MPS = 4;

const EPS = 1e-6;

/** その場所の地面の高さ ground と、立つ（浮く）時の足元の高さ base（m） */
export interface HeightEnv {
  ground: number;
  base: number;
}

/** 上下の入力。up・down は押している間、jump は押した瞬間（1 回だけ） */
export interface VerticalInput {
  up: boolean;
  down: boolean;
  jump: boolean;
  fast: boolean;
}

export class ManualHeight {
  /** 足元の高さ（m） */
  private z = 0;
  private vz = 0;
  /** しゃがみの深さ（0 立つ〜1 しゃがむ） */
  private crouchAt = 0;
  private inAir = false;
  /** 水に潜って、深さを保っている */
  private under = false;
  private swim = false;

  get crouch(): number {
    return this.crouchAt;
  }

  get airborne(): boolean {
    return this.inAir;
  }

  get submerged(): boolean {
    return this.under;
  }

  /** 入力がなくても時間を進める必要がある（跳んでいる・陸でしゃがみから立つ途中） */
  get busy(): boolean {
    return this.inAir || (!this.swim && this.crouchAt > 0);
  }

  pose(): { z: number; eyeM: number } {
    return { z: this.z, eyeM: EYE_STAND_M - (EYE_STAND_M - EYE_CROUCH_M) * this.crouchAt };
  }

  reset(): void {
    this.z = this.vz = this.crouchAt = 0;
    this.inAir = this.under = this.swim = false;
  }

  /** 時間を進めずに、今の場所の地面と水面へ合わせる（水平の移動や Tick の後） */
  follow({ ground, base }: HeightEnv): void {
    this.swim = base > ground + EPS;
    if (!this.swim) this.under = false;
    if (this.inAir) this.z = Math.max(this.z, base);
    else if (!this.swim) this.z = ground;
    else if (this.under) {
      this.z = Math.max(ground, Math.min(base, this.z));
      this.under = this.z < base - EPS;
    } else this.z = base;
  }

  /** dt 秒進める */
  step(dt: number, input: VerticalInput, env: HeightEnv): void {
    this.follow(env);
    const { ground, base } = env;
    if (!this.inAir && !this.swim && (input.up || input.jump)) {
      this.inAir = true;
      this.vz = JUMP_V0_MPS;
    }
    if (this.inAir) {
      // 放物運動をそのまま積分する（コマの長さで高さが変わらない）
      this.z += this.vz * dt - (GRAVITY_MPS2 * dt * dt) / 2;
      this.vz -= GRAVITY_MPS2 * dt;
      if (this.z <= base) {
        this.z = base;
        if (this.vz <= 0) {
          this.vz = 0;
          this.inAir = false;
        }
      }
      // 跳んでいる間のしゃがみは目の高さだけを下げる
      this.easeCrouch(dt, input.down);
    } else if (!this.swim) {
      this.easeCrouch(dt, input.down);
    } else if (input.down && !input.up) {
      // 潜る。底に着いたら、そのまま下を押すとしゃがむ
      if (this.z > ground + EPS) {
        this.z = Math.max(ground, this.z - (input.fast ? SWIM_FAST_MPS : SWIM_MPS) * dt);
        this.under = this.z < base - EPS;
      } else this.easeCrouch(dt, true);
    } else if (input.up && !input.down) {
      // 先に立ってから浮く。水面からは跳び出さない
      if (this.crouchAt > 0) this.easeCrouch(dt, false);
      else if (this.under) {
        this.z = Math.min(base, this.z + (input.fast ? SWIM_FAST_MPS : SWIM_MPS) * dt);
        this.under = this.z < base - EPS;
        if (!this.under) this.z = base;
      }
    }
  }

  private easeCrouch(dt: number, down: boolean): void {
    const d = dt / CROUCH_S;
    this.crouchAt = down ? Math.min(1, this.crouchAt + d) : Math.max(0, this.crouchAt - d);
    // 足し引きの端数を残さない
    if (this.crouchAt < EPS) this.crouchAt = 0;
    else if (this.crouchAt > 1 - EPS) this.crouchAt = 1;
  }
}
