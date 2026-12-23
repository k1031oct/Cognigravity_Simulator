/**
 * 近くの相手を速く探すための空間の区切り（一様グリッド）
 *
 * 世界の座標（0〜WORLD_SPAN）を cellSize の升目に区切り、各升目に個体の添字を入れておく。
 * 半径 r の問い合わせは、その円にかかる升目の中だけを調べる。全員と比べると O(n²) になる処理を、
 * 人数にほぼ比例する手間に抑える。
 *
 * 結果は元の配列の順（添字の昇順）で返すので、全員を順に調べたときと同じ順番で処理できる（決定論を保つ）。
 * 升目は作った時点の位置で決まる。そのあと個体が動いても候補が欠けないよう、問い合わせのたびに区切った時からの
 * 動きの最大を測って半径に足す（動きが升目の大きさを越えていれば、今の位置で区切り直す）。
 * 速さに上限がない（力の積み重ね・付き添い・閉じ込め）ため、決まった余白では足りないことがあった。
 * 最終的な距離の判定は呼び出し側が今の位置で行う。
 *
 * 個体の追加・削除（誕生・死・場所の生成）で配列の添字がずれるため、配列を書き換えた所で invalidate() を呼ぶ。
 * 次の問い合わせで、その時の配列と位置で区切り直す（作った時点の配列の写しは持たない。docs/emergence-meter-expectation-grid-fix-spec-2026-12-14.md 6章）。
 *
 * 将来は、創発した領域（集落・街・国）をこの区切りの上位の単位として使う。
 */

import { WORLD_SPAN } from '../data/worldScale';

export interface Positioned {
  x: number;
  y: number;
}

export class SpatialGrid<T extends Positioned> {
  private readonly cols: number;
  private readonly cells: number[][];
  private readonly used: number[][] = [];
  private items: readonly T[] = [];
  /** 配列が書き換わって、次の問い合わせの前に区切り直す必要がある */
  private stale = false;
  /** 区切った時の位置（余白の監査用） */
  private posX = new Float64Array(0);
  private posY = new Float64Array(0);
  /** 区切り直した回数（ティック初めの区切り＋配列の書き換えによる区切り直し） */
  rebuilds = 0;
  staleRebuilds = 0;
  movedRebuilds = 0;

  constructor(private readonly cellSize: number) {
    this.cols = Math.max(1, Math.ceil(WORLD_SPAN / cellSize));
    this.cells = Array.from({ length: this.cols * this.cols }, () => []);
  }

  private cellIndex(v: number): number {
    return Math.min(this.cols - 1, Math.max(0, Math.floor(v / this.cellSize)));
  }

  /** 今の位置で区切り直す（items は生きている配列そのもの。書き換えたら invalidate() を呼ぶ） */
  rebuild(items: readonly T[]): void {
    this.items = items;
    this.stale = false;
    this.rebuilds++;
    // 升は多いので、前の区切りで使った升だけを空にする
    for (const c of this.used) c.length = 0;
    this.used.length = 0;
    if (this.posX.length < items.length) {
      this.posX = new Float64Array(Math.max(items.length, this.posX.length * 2, 64));
      this.posY = new Float64Array(this.posX.length);
    }
    for (let i = 0; i < items.length; i++) {
      this.posX[i] = items[i].x;
      this.posY[i] = items[i].y;
      const cell = this.cells[this.cellIndex(items[i].y) * this.cols + this.cellIndex(items[i].x)];
      if (cell.length === 0) this.used.push(cell);
      cell.push(i);
    }
  }

  /** 配列が書き換わった（個体の追加・削除）。次の問い合わせの前に、その時の配列と位置で区切り直す */
  invalidate(): void {
    this.stale = true;
  }

  /** 区切った時からの、添字 i の個体の動いた距離（監査用。区切り直しが必要な状態なら -1） */
  movedSince(i: number): number {
    if (this.stale || i >= this.items.length) return -1;
    const it = this.items[i];
    return Math.max(Math.abs(it.x - this.posX[i]), Math.abs(it.y - this.posY[i]));
  }

  /** 区切りの元の配列（監査用） */
  get source(): readonly T[] {
    return this.items;
  }

  /** 添字を並べ替えるための作業領域（問い合わせのたびに確保しない） */
  private scratch = new Int32Array(256);

  /** (x, y) から半径 r にかかる升目にいる個体を、元の配列の順で返す（距離の判定はしない） */
  candidates(x: number, y: number, r: number): T[] {
    if (this.stale) {
      this.staleRebuilds++;
      this.rebuild(this.items);
    }
    // 区切った時からの動きの最大。升目の大きさを越えていれば今の位置で区切り直し、そうでなければ半径に足す
    const items = this.items;
    const px = this.posX;
    const py = this.posY;
    let moved = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const d = Math.max(Math.abs(it.x - px[i]), Math.abs(it.y - py[i]));
      if (d > moved) moved = d;
    }
    if (moved > this.cellSize) {
      this.movedRebuilds++;
      this.rebuild(items);
      moved = 0;
    }
    r += moved;
    const x0 = this.cellIndex(x - r);
    const x1 = this.cellIndex(x + r);
    const y0 = this.cellIndex(y - r);
    const y1 = this.cellIndex(y + r);
    let n = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) n += this.cells[cy * this.cols + cx].length;
    }
    if (this.scratch.length < n) this.scratch = new Int32Array(Math.max(n, this.scratch.length * 2));
    let k = 0;
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (const i of this.cells[cy * this.cols + cx]) this.scratch[k++] = i;
      }
    }
    // 数値の型付き配列の並べ替え（昇順）は、比較関数を使う並べ替えよりずっと速い
    const idx = this.scratch.subarray(0, n).sort();
    const out: T[] = new Array(n);
    let m = 0;
    for (let j = 0; j < n; j++) {
      const it = this.items[idx[j]];
      if (it !== undefined) out[m++] = it;
    }
    out.length = m;
    return out;
  }

  /** (x, y) から半径 r 以内にいる個体を、元の配列の順で返す */
  within(x: number, y: number, r: number): T[] {
    return this.candidates(x, y, r).filter((it) => Math.hypot(it.x - x, it.y - y) <= r);
  }
}
