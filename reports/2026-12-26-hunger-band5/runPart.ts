/** 部品別の検証を1本だけ走らせる（各ファイルは関数を公開するだけで、直接起動しても何も走らない）。使い方: npx tsx runPart.ts venue */
declare const process: { argv: string[] };
const n = process.argv[2];
const m = (await import(`../../scripts/${n}Verification.ts`)) as Record<string, () => unknown>;
const f = m[`run${n[0].toUpperCase()}${n.slice(1)}Verification`];
if (!f) throw new Error(`検証の関数がない: ${n}`);
const r = f();
if (r !== undefined) console.log(JSON.stringify(r));
console.log(`検証の関数が最後まで走った: ${n}`);
