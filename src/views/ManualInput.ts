/**
 * 手動確認モードの入力（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md）
 *
 * WASD・矢印キー・仮想スティックから、カメラの水平方向を基準にした前後左右の入力（前 f・右 r、長さは 1 まで）を作る。
 * 斜めでも速度を増やさない（長さ 1 に収める）。通常 1.2 m/秒、高速（Shift か「高速」ボタン）30 m/秒。
 * 文字入力中はキーを受けない。画面から離れた時・入力が取り消された時は押したままの入力を解く。
 * 世界には触らない：動かす量（m）を onMove へ渡すだけ（Tick は進めない）。
 */

export const MANUAL_WALK_MPS = 1.2;
export const MANUAL_FAST_MPS = 30;

/** 1 フレームで動かす時間の上限（秒。タブから戻った時に大きく飛ばない） */
const MAX_DT = 0.1;
/** スティックの半径（px） */
const STICK_R = 40;

const KEYS: Record<string, [number, number]> = {
  KeyW: [1, 0],
  ArrowUp: [1, 0],
  KeyS: [-1, 0],
  ArrowDown: [-1, 0],
  KeyD: [0, 1],
  ArrowRight: [0, 1],
  KeyA: [0, -1],
  ArrowLeft: [0, -1],
};

const isTyping = (t: EventTarget | null): boolean => {
  const el = t as HTMLElement | null;
  if (!el || !el.tagName) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable;
};

export class ManualInput {
  private readonly held = new Set<string>();
  private shift = false;
  /** 画面の「高速」ボタン */
  fastToggle = false;
  /** スティックの入力（前・右。長さ 1 まで） */
  private stick: { f: number; r: number } | null = null;
  private stickPointer: number | null = null;
  private raf: number | null = null;
  private lastAt = 0;
  /** 検査用：入力した時間（秒）と動かした距離（m）の積算 */
  readonly log = { seconds: 0, meters: 0 };

  constructor(
    private readonly stickEl: HTMLElement,
    private readonly knobEl: HTMLElement,
    /** 動かしてよいか（手動対象をプレイヤー視点で見ている間だけ） */
    private readonly active: () => boolean,
    /** カメラの水平の向き（ラジアン。x の正が 0、y の正が π/2） */
    private readonly yaw: () => number | null,
    /** 動かす量（m。x の正・y の正） */
    private readonly onMove: (dxM: number, dyM: number) => void
  ) {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift') this.shift = true;
      if (!(e.code in KEYS) || isTyping(e.target) || !this.active()) return;
      e.preventDefault();
      this.held.add(e.code);
      this.kick();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') this.shift = false;
      this.held.delete(e.code);
    });
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
    // 仮想スティック（ドラッグの見回しはキャンバスで受けるので、スティックの要素の中では見回さない）
    const setStick = (e: PointerEvent): void => {
      const b = this.stickEl.getBoundingClientRect();
      let dx = e.clientX - (b.left + b.width / 2);
      let dy = e.clientY - (b.top + b.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > STICK_R) {
        dx = (dx / len) * STICK_R;
        dy = (dy / len) * STICK_R;
      }
      this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      // 画面の上が前、右が右
      this.stick = { f: -dy / STICK_R, r: dx / STICK_R };
    };
    this.stickEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.active()) return;
      this.stickPointer = e.pointerId;
      this.stickEl.setPointerCapture(e.pointerId);
      this.stickEl.classList.add('is-on');
      setStick(e);
      this.kick();
    });
    this.stickEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickPointer) return;
      e.preventDefault();
      setStick(e);
    });
    const endStick = (e: PointerEvent): void => {
      if (e.pointerId !== this.stickPointer) return;
      this.endStick();
    };
    this.stickEl.addEventListener('pointerup', endStick);
    this.stickEl.addEventListener('pointercancel', endStick);
    this.stickEl.addEventListener('lostpointercapture', endStick);
  }

  private endStick(): void {
    this.stickPointer = null;
    this.stick = null;
    this.stickEl.classList.remove('is-on');
    this.knobEl.style.transform = '';
  }

  /** 押したままの入力をすべて解く */
  releaseAll(): void {
    this.held.clear();
    this.shift = false;
    this.endStick();
  }

  fast(): boolean {
    return this.shift || this.fastToggle;
  }

  /** 今の入力（前・右。長さ 1 まで） */
  intent(): { f: number; r: number } {
    let f = 0;
    let r = 0;
    for (const k of this.held) {
      f += KEYS[k][0];
      r += KEYS[k][1];
    }
    if (this.stick) {
      f += this.stick.f;
      r += this.stick.r;
    }
    const len = Math.hypot(f, r);
    return len > 1 ? { f: f / len, r: r / len } : { f, r };
  }

  /** 入力（前 f・右 r）と経過秒から、世界の x・y の移動量（m）を作る */
  static displacement(yaw: number, f: number, r: number, mps: number, dt: number): { dx: number; dy: number } {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // 前 = (cos, sin)、右 = (−sin, cos)（three の x・z、z が世界の y）
    return { dx: (c * f - s * r) * mps * dt, dy: (s * f + c * r) * mps * dt };
  }

  /** 1 回分だけ進める（検査用にも使う） */
  stepBy(dt: number): void {
    const { f, r } = this.intent();
    const yaw = this.yaw();
    if ((f === 0 && r === 0) || yaw === null || !this.active()) return;
    const mps = this.fast() ? MANUAL_FAST_MPS : MANUAL_WALK_MPS;
    const d = ManualInput.displacement(yaw, f, r, mps, dt);
    this.log.seconds += dt;
    this.log.meters += Math.hypot(d.dx, d.dy);
    this.onMove(d.dx, d.dy);
  }

  /** 入力がある間だけ requestAnimationFrame で動かし続ける */
  private kick(): void {
    if (this.raf !== null) return;
    this.lastAt = performance.now();
    const frame = (): void => {
      const now = performance.now();
      const dt = Math.min(MAX_DT, (now - this.lastAt) / 1000);
      this.lastAt = now;
      if (!this.active()) this.releaseAll();
      const { f, r } = this.intent();
      if (f === 0 && r === 0 && this.held.size === 0 && !this.stick) {
        this.raf = null;
        return;
      }
      this.stepBy(dt);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }
}
