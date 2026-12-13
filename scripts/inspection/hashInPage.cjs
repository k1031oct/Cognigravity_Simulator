/**
 * 検査で共有：ページの中で世界の状態の SHA-256 を求める関数（uiCheck.cjs・povCheck.cjs）
 */
/** ページの中で世界の状態を丸ごとたどって SHA-256 にする（scripts/parallel/stateHash.mjs と同じたどり方。UI だけの selectedId は除く） */
const HASH_IN_PAGE = async () => {
  const st = window.__cgInspect.state();
  const keepSel = st.selectedId;
  st.selectedId = null;
  const seen = new Map();
  const num = new Float64Array(1);
  const bits = new BigUint64Array(num.buffer);
  const parts = [];
  let text = '';
  const put = (s) => {
    text += s;
    if (text.length > 1 << 16) {
      parts.push(new TextEncoder().encode(text));
      text = '';
    }
  };
  const stack = [st];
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
        parts.push(new TextEncoder().encode(text));
        text = '';
        parts.push(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)));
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
  parts.push(new TextEncoder().encode(text));
  st.selectedId = keepSel;
  const total = parts.reduce((a, p) => a + p.length, 0);
  const all = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    all.set(p, o);
    o += p.length;
  }
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', all));
  return { tick: st.tick, hash: [...d].map((b) => b.toString(16).padStart(2, '0')).join('') };
};

module.exports = { HASH_IN_PAGE };
