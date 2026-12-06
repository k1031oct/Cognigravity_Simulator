/**
 * シード再現可能な疑似乱数生成器（Mulberry32 アルゴリズム）
 * World_Seed 指定による歴史の完全再現を保証する。
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
    if (this.state === 0) {
      this.state = 0x6d2b79f5;
    }
  }

  /**
   * 新しいシード値で内部状態をリセットする
   */
  public reset(seed: number): void {
    this.state = seed >>> 0;
    if (this.state === 0) {
      this.state = 0x6d2b79f5;
    }
  }

  /**
   * [0, 1) の一様乱数を返す
   */
  public next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * [min, max) の連続一様乱数を返す
   */
  public range(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  /**
   * [min, max) の整数乱数を返す
   */
  public int(min: number, maxExclusive: number): number {
    return Math.floor(this.range(min, maxExclusive));
  }

  /**
   * 配列からランダムに1要素を選択する
   */
  public pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)];
  }
}

/**
 * 新規ランダム世界シード（1000〜9999）を生成する（未指定時のみ使用）
 */
export function generateRandomSeed(): number {
  return Math.floor(1000 + Math.random() * 9000);
}
