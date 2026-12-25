// 使い方: tsx call.mts <*Verification.ts の絶対パス> … 直接実行しても何も呼ばない検証の run*Verification() を引数なしで呼ぶ
import { pathToFileURL } from 'node:url';
const m: Record<string, unknown> = await import(pathToFileURL(process.argv[2]).href);
const names = Object.keys(m).filter((k) => /^run\w*Verification$/.test(k));
if (names.length !== 1) throw new Error(`呼ぶ関数が1つに決まりません: ${names.join(',')}`);
(m[names[0]] as () => void)();
console.log(`[呼び出し完了] ${names[0]}`);
