/**
 * 世界の状態を丸ごとたどって SHA-256 にする（逐次実行と並列実行の一致の確認用）
 *
 * 数は倍精度のビットのまま、Map・Set・型付き配列は中身の順のまま読む。同じ物への参照は初めて見た順の番号で表す。
 * 読むだけで、状態は変えない。
 */
import { createHash } from 'node:crypto';

const FLUSH = 1 << 16;

export function stateHash(root) {
  const hash = createHash('sha256');
  const seen = new Map();
  const num = new Float64Array(1);
  const bits = new BigUint64Array(num.buffer);
  let text = '';
  const put = (s) => {
    text += s;
    if (text.length < FLUSH) return;
    hash.update(text);
    text = '';
  };
  // 深い入れ子でも止まらないよう、再帰ではなく積んでたどる
  const stack = [root];
  while (stack.length > 0) {
    const v = stack.pop();
    if (typeof v === 'number') {
      num[0] = v;
      put(`n${bits[0].toString(36)};`);
    } else if (typeof v === 'string') put(`s${v.length}:${v};`);
    else if (v === null || typeof v !== 'object') put(typeof v === 'function' ? 'f;' : `${typeof v}${String(v)};`);
    else if (seen.has(v)) put(`r${seen.get(v)};`);
    else {
      seen.set(v, seen.size);
      const items = [];
      if (ArrayBuffer.isView(v)) {
        put(`b${v.constructor.name}${v.byteLength}:`);
        hash.update(text);
        text = '';
        hash.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
      } else if (Array.isArray(v)) {
        put(`a${v.length};`);
        for (const x of v) items.push(x);
      } else if (v instanceof Map) {
        put(`m${v.size};`);
        for (const [k, x] of v) items.push(k, x);
      } else if (v instanceof Set) {
        put(`t${v.size};`);
        for (const x of v) items.push(x);
      } else {
        const keys = Object.keys(v);
        put(`o${keys.length};`);
        for (const k of keys) items.push(k, v[k]);
      }
      for (let i = items.length - 1; i >= 0; i--) stack.push(items[i]);
    }
  }
  hash.update(text);
  return hash.digest('hex');
}
