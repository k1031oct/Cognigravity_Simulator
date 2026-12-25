/** 世界の状態まるごとのハッシュ（描画が状態を書き換えていないかの確認用）。Map・Set・型付き配列・循環する参照も歩く */
export function stateHash(root: unknown): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9747b28c;
  const buf = new DataView(new ArrayBuffer(8));
  const word = (v: number): void => {
    h1 = Math.imul(h1 ^ v, 0x01000193);
    h2 = Math.imul(h2 ^ (v + 0x51ed), 0x01000193);
    h2 ^= h2 >>> 13;
  };
  const num = (v: number): void => {
    buf.setFloat64(0, v);
    word(buf.getInt32(0));
    word(buf.getInt32(4));
  };
  const str = (s: string): void => {
    word(s.length);
    for (let i = 0; i < s.length; i++) word(s.charCodeAt(i));
  };
  const seen = new Map<object, number>();
  const stack: unknown[] = [root];
  while (stack.length) {
    const v = stack.pop();
    if (typeof v === 'number') num(v);
    else if (typeof v === 'string') str(v);
    else if (typeof v === 'boolean') word(v ? 3 : 5);
    else if (v === null) word(7);
    else if (typeof v !== 'object') word(11);
    else {
      const at = seen.get(v as object);
      if (at !== undefined) {
        word(at);
        continue;
      }
      seen.set(v as object, seen.size + 100);
      if (ArrayBuffer.isView(v)) for (const n of v as unknown as Iterable<number>) num(n);
      else if (v instanceof Map) for (const [k, x] of v) stack.push(k, x);
      else if (v instanceof Set) for (const k of v) stack.push(k);
      else if (Array.isArray(v)) {
        word(v.length);
        for (const x of v) stack.push(x);
      } else for (const [k, x] of Object.entries(v as object)) stack.push(k, x);
    }
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}
