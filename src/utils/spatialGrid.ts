/**
 * 近くの相手を速く探すための空間の区切り（一様グリッド）
 *
 * 0〜1 の正規化座標を cellSize の升目に区切り、各升目に個体の添字を入れておく。
 * 半径 r の問い合わせは、その円にかかる升目の中だけを調べる。全員と比べると O(n²) になる処理を、
 * 人数にほぼ比例する手間に抑える。
 *
 * 結果は元の配列の順（添字の昇順）で返すので、全員を順に調べたときと同じ順番で処理できる（決定論を保つ）。
 * 升目は作った時点の位置で決まるため、そのあと動く個体を探すときは margin（1ティックに動きうる距離）を足して問い合わせ、
 * 最終的な距離の判定は呼び出し側が今の位置で行う。
 *
 * 将来は、創発した領域（集落・街・国）をこの区切りの上位の単位として使う。
 */

export interface Positioned {
  x: number;
  y: number;
}

export class SpatialGrid<T extends Positioned> {
  private readonly cols: number;
  private readonly cells: number[][];
  private items: readonly T[] = [];

  constructor(private readonly cellSize: number) {
    this.cols = Math.max(1, Math.ceil(1 / cellSize));
    this.cells = Array.from({ length: this.cols * this.cols }, () => []);
  }

  private cellIndex(v: number): number {
    return Math.min(this.cols - 1, Math.max(0, Math.floor(v / this.cellSize)));
  }

  /** 今の位置で区切り直す */
  rebuild(items: readonly T[]): void {
    this.items = items;
    for (const c of this.cells) c.length = 0;
    for (let i = 0; i < items.length; i++) {
      this.cells[this.cellIndex(items[i].y) * this.cols + this.cellIndex(items[i].x)].push(i);
    }
  }

  /** 添字を並べ替えるための作業領域（問い合わせのたびに確保しない） */
  private scratch = new Int32Array(256);

  /** (x, y) から半径 r にかかる升目にいる個体を、元の配列の順で返す（距離の判定はしない） */
  candidates(x: number, y: number, r: number): T[] {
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
