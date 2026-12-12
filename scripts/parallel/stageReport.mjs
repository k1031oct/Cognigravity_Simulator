/**
 * 並列度1→2→3の段階測定を走らせ、reports/ に書き出す（docs/parallel-seed-measurement-spec-2026-12-12.md）
 *
 * 使い方: node scripts/parallel/stageReport.mjs [Tick数] [最大の並列度]
 *   既定は 3000Tick・3。コミットしてから走らせる（対象コミットは HEAD）。
 * 並列度2が1より遅い、または異常終了したときは、そこで止めてその数字を書く。採用の判断はしない。
 */
import { execSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { diffFromSequential, runSeeds } from './runSeeds.mjs';

const SPEC = 'docs/parallel-seed-measurement-spec-2026-12-12.md';
const SEEDS = [1000, 1148, 1296, 1333];
const ticks = Math.max(1, Number(process.argv[2] ?? 3000));
const maxParallel = Math.max(1, Math.min(3, Number(process.argv[3] ?? 3)));

const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const sec = (ms) => `${(ms / 1000).toFixed(1)}秒`;
const mb = (v) => `${v.toFixed(0)}MB`;
const fence = (s) => `\`\`\`text\n${s.trimEnd()}\n\`\`\``;

const hash = git('rev-parse HEAD');
const short = git('rev-parse --short HEAD');
const dirty = git('status --porcelain -- src scripts') !== '';
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

const tsc = spawnSync('npx', ['tsc', '--noEmit'], { encoding: 'utf8', shell: true });
const check = spawnSync(process.execPath, ['scripts/parallel/parallelCheck.mjs'], { encoding: 'utf8' });

const runs = [];
let stopped = '';
for (let p = 1; p <= maxParallel; p++) {
  const run = await runSeeds(SEEDS, ticks, p);
  runs.push(run);
  console.log(`並列度${p} 終了（${sec(run.wallMs)}、失敗 ${run.failures.length}件）`);
  if (run.failures.length > 0) stopped = `並列度${p}で異常終了があったため、ここで止めた。`;
  else if (p === 2 && run.wallMs >= runs[0].wallMs) stopped = '並列度2の全体所要時間が並列度1より短くならなかったため、並列度3へは進まなかった。';
  if (stopped) break;
}

const [base] = runs;
const match = (run) => {
  if (run === base) return '-';
  const diff = diffFromSequential(base, run);
  return diff.length === 0 ? '一致' : `不一致（${diff.join('、')}）`;
};
const rows = runs.map(
  (r) =>
    `| ${r.parallel} | ${sec(r.wallMs)}${r.failures.length > 0 ? '（異常終了）' : ''} | ${r.results.map((x) => `${x.seed}: ${sec(x.ms)}`).join('、') || '-'} | ${mb(r.peakSumMB)} | ${match(r)} |`
);
for (let p = runs.length + 1; p <= maxParallel; p++) rows.push(`| ${p} | 測っていない | - | - | - |`);

const raw = runs
  .map((r) =>
    [
      `並列度${r.parallel} 全体 ${sec(r.wallMs)}、同時に動くプロセスのピークの合計 ${mb(r.peakSumMB)}、PC全体の使用メモリの増分の最大 ${mb(r.systemUsedMB)}`,
      ...r.results.map((x) => `  シード${x.seed} ${sec(x.ms)} プロセスのピーク ${mb(x.peakMB)} 最終状態 ${x.state.slice(0, 16)} 測定出力 ${x.outputHash.slice(0, 16)}`),
      ...r.failures.map((f) => `  異常終了 ${f}`),
    ].join('\n')
  )
  .join('\n');

const text = `# 実行結果 ${date} ${short}

- 対象コミット: ${hash}${dirty ? '（コミットしていない変更を含む）' : ''}
- 指示書: ${SPEC}
- 測定条件: ${SEEDS.length}シード（${SEEDS.join(' / ')}）× ${ticks.toLocaleString('en-US')}tick、並列度${runs.map((r) => r.parallel).join(' / ')}
- 実行環境: ${cpus()[0]?.model.trim()}（論理${cpus().length}コア）、メモリ ${(totalmem() / 1024 ** 3).toFixed(0)}GB、Node ${process.version}

## 型チェック・検証

- 型チェック: ${tsc.status === 0 ? '通過' : `失敗\n\n${fence(tsc.stdout)}`}
- 検証スクリプト: \`node scripts/parallel/parallelCheck.mjs\` ${check.status === 0 ? '通過' : '失敗'}

${fence(check.stdout + check.stderr)}

## 並列度の実測

| 並列度 | 全体所要時間 | シード別所要時間 | 最大メモリ | 逐次実行との一致 |
|---|---|---|---|---|
${rows.join('\n')}
${stopped ? `\n${stopped}\n` : ''}
測り方：並列度1は1つのプロセスで4シードを順に、2以上はシードごとに別のプロセスで測る。全体所要時間はプロセスの起動を含み、シード別は含まない。最大メモリは、同時に動いたプロセスそれぞれのピークの合計の最大（ピークが同時に来たとみなす値）。並列度1のプロセスのピークは、そこまでに回したシードを通した値。一致は、最終状態の全体と測定出力の SHA-256 を並列度1と比べた。

${fence(raw)}

## 前回との差

測る対象が違うため、前回のレポートとは比べていない。
`;
const file = `reports/${date}-${short}.md`;
for (const p of [file, 'reports/latest.md']) writeFileSync(p, text);
console.log(`${file}${stopped ? ` ${stopped}` : ''}`);
process.exit(tsc.status === 0 && check.status === 0 && runs.every((r) => r.failures.length === 0) ? 0 : 1);
