/**
 * 測定を走らせ、出力をそのまま reports/ に書き出す（docs/evaluation-report-spec-2026-12-12.md の形）
 *
 * 使い方: node scripts/writeReport.mjs [シード数] [Tick数] [指示書のパス]
 *   既定は 4シード×8000Tick。コミットしてから走らせる（対象コミットは HEAD）。
 * 結果の読み取り・前回との比較・判断はしない（分析は別に行う）。
 */
import { execSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const [n = '4', ticks = '8000', spec = '（指定なし）'] = process.argv.slice(2);
const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const run = (args) => spawnSync('npx', args, { encoding: 'utf8', shell: true, maxBuffer: 1 << 28 });

const hash = git('rev-parse HEAD');
const short = git('rev-parse --short HEAD');
const dirty = git('status --porcelain -- src scripts') !== '';
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const tsc = run(['tsc', '--noEmit']);
const sim = run(['tsx', 'scripts/finalReport.ts', n, ticks]);

const text = `# 実行結果 ${date} ${short}

- 対象コミット: ${hash}${dirty ? '（コミットしていない変更を含む）' : ''}
- 指示書: ${spec}
- 測定条件: ${n}シード × ${ticks}tick（\`npx tsx scripts/finalReport.ts ${n} ${ticks}\`）

## 型チェック・検証

- 型チェック: ${tsc.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${tsc.stdout.trimEnd()}\n\`\`\``}
- 測定の終了コード: ${sim.status}

## 実測

\`\`\`text
${(sim.stdout + (sim.status === 0 ? '' : sim.stderr)).trimEnd()}
\`\`\`

## 前回との差

自動の書き出しのため、比較はしていない。
`;
const file = `reports/${date}-${short}.md`;
for (const p of [file, 'reports/latest.md']) writeFileSync(p, text);
console.log(`${file} 型チェック ${tsc.status === 0 ? '通過' : '失敗'}・測定の終了コード ${sim.status}`);
process.exit(tsc.status === 0 && sim.status === 0 ? 0 : 1);
