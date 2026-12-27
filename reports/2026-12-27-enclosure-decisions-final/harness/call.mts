/** 直接起動すると何も走らない確認（run…Verification を書き出すだけのもの）を呼ぶ */
const m = await import(process.argv[2]); const fs = Object.entries(m).filter(([k, v]) => /^run\w*Verification$/.test(k) && typeof v === 'function');
if (fs.length === 0) throw new Error('呼ぶ関数がない');
for (const [, f] of fs) { const r = await (f as any)(); if (Array.isArray(r) && r.length) { console.log('失敗の一覧', r); process.exitCode = 1; } }
