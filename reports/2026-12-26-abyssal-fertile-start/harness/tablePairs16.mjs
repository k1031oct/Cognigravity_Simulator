// pairs16.ts の出力（方式ごとの jsonl）を表にする。使い方: node tablePairs16.mjs 出力のディレクトリ
import { readFileSync } from 'node:fs';
const d = process.argv[2];
for (const m of ['entry', 'before', 'eve', 'control']) {
  const R = readFileSync(`${d}/${m}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  console.log(`## ${m}：${R.length}組・入口で双方が窓の中 ${R.filter((r) => r.entry.every((e) => e.isFertile)).length}・懐胎 ${R.filter((r) => r.firstBeat['懐胎'] !== undefined).length}・入口で海の民が成人 ${R.filter((r) => r.abyssalIsAdultAtEntry[0]).length}`);
  for (const r of R) console.log(`${r.version} ${r.pair}\tN=${r.N}拍（${r.Nyears}年）\t足した ${r.added}\t重なり ${r.overlapYearsAfterFormation.width}年\t走った拍 ${r.beats}\t懐胎 ${r.firstBeat['懐胎'] ?? '-'}\t止まった段 ${r.firstMissingStage ?? 'なし'}\t年齢外 ${Object.entries(r.reasons).filter(([k]) => k.startsWith('年齢外')).map(([k, v]) => k.slice(4) + v).join(' ') || '0'}`);
}
