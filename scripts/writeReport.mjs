/**
 * 測定を走らせ、出力をそのまま reports/ に書き出す（docs/evaluation-report-spec-2026-12-12.md の形）
 *
 * 使い方: node scripts/writeReport.mjs [シード数] [Tick数] [指示書のパス]
 *   既定は 4シード×8000Tick。コミットしてから走らせる（対象コミットは HEAD）。
 * 建物数の推移の表と、終了時の画像（reports/screenshots/）も入れる（inspection/）。
 * 結果の読み取り・前回との比較・判断はしない（分析は別に行う）。
 */
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [n = '4', ticks = '8000', spec = '（指定なし）'] = process.argv.slice(2);
const git = (args) => execSync(`git ${args}`, { encoding: 'utf8' }).trim();
const run = (args) => spawnSync('npx', args, { encoding: 'utf8', shell: true, maxBuffer: 1 << 28 });

const hash = git('rev-parse HEAD');
const short = git('rev-parse --short HEAD');
const dirty = git('status --porcelain -- src scripts') !== '';
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const tsc = run(['tsc', '--noEmit']);
const look = mkdtempSync(join(tmpdir(), 'cognigravity-'));
const sim = run(['tsx', 'scripts/finalReport.ts', n, ticks, `"${look}"`]);
const prefix = `${date}-${short}`;
// 3D の撮影用に、アプリと同じ 3D 描画を 1 本の JS にまとめる（scripts/inspection/shoot3d.ts）
let bundleError = '';
try {
  const req = createRequire(createRequire(import.meta.url).resolve('vite'));
  req('esbuild').buildSync({ entryPoints: ['scripts/inspection/shoot3d.ts'], bundle: true, format: 'iife', outfile: join(look, 'shoot3d.js'), logLevel: 'silent' });
} catch (e) {
  bundleError = String(e);
}
const shoot = spawnSync(createRequire(import.meta.url)('electron'), [...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'scripts/inspection/shoot.cjs', look, 'reports/screenshots', prefix], {
  encoding: 'utf8',
  env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined },
});
const load = (f) => JSON.parse(readFileSync(join(look, f), 'utf8'));
const seeds = readdirSync(look).filter((f) => /^\d+\.json$/.test(f)).map(load);
const shotsOk = shoot.status === 0 && existsSync(join(look, 'images.json'));
const images = shotsOk ? load('images.json') : [];
const shot3dError = bundleError || (existsSync(join(look, 'shoot3d-error.txt')) ? readFileSync(join(look, 'shoot3d-error.txt'), 'utf8') : '');
const shots3d = images.filter((i) => i.mode.startsWith('3d')).length;
rmSync(look, { recursive: true, force: true });

// 前回の書き出し（reports/latest.md）の実測と、行ごとに並べる：数字を伏せた形が同じ行どうしを対にして、数字が変わった行だけを出す
const block = (md) => (md.match(/## 実測\n\n```text\n([\s\S]*?)\n```/) ?? [])[1] ?? '';
const prevMd = existsSync('reports/latest.md') ? readFileSync('reports/latest.md', 'utf8') : '';
const prevName = (prevMd.match(/^# 実行結果 (\S+) (\S+)/) ?? []).slice(1).join('-');
function diffOf(prevText, curText) {
  const skeleton = (l) => l.replace(/-?\d+(?:\.\d+)?/g, '#');
  const pool = new Map();
  for (const l of prevText.split('\n')) {
    const k = skeleton(l);
    if (!pool.has(k)) pool.set(k, []);
    pool.get(k).push(l);
  }
  const out = [];
  const added = [];
  for (const l of curText.split('\n')) {
    const q = pool.get(skeleton(l));
    if (q && q.length) {
      const p = q.shift();
      if (p !== l) out.push(`- ${p}`, `+ ${l}`);
    } else added.push(`+ ${l}`);
  }
  const removed = [...pool.values()].flat().filter((l) => l.trim()).map((l) => `- ${l}`);
  return { changed: out, added, removed };
}
const seriesTable = (s) => `### シード ${s.seed}

| tick | 人口 | 人間 | 山の民 | 海の民 | 住まい（軒） | 施設 |
|---:|---:|---:|---:|---:|---:|---:|
${s.series.map(({ tick, people: p, homes, facilities }) => `| ${tick} | ${p.human + p.highlander + p.abyssal} | ${p.human} | ${p.highlander} | ${p.abyssal} | ${homes} | ${facilities} |`).join('\n')}`;
const MODE_TITLE = {
  world: '全体図',
  town: '集落の拡大図（施設と住まいの合計が最も多いシード）',
  '3d-world': '3D 全体',
  '3d-town': '3D 集落（施設と住まいの重心を斜め上から）',
};
const imageOf = (i) => {
  const title = `シード ${i.seed}・tick ${i.tick} ${MODE_TITLE[i.mode] ?? i.mode}`;
  return `### ${title}\n\n![${title}](screenshots/${i.file})`;
};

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

## 建物数の推移

住まいは住む人のいる軒数、施設は建っている数。

${seeds.map(seriesTable).join('\n\n') || '書き出しなし'}

## 終了時点の画像

${shotsOk ? images.map(imageOf).join('\n\n') : `撮影に失敗\n\n\`\`\`text\n${(shoot.stderr ?? String(shoot.error)).trimEnd()}\n\`\`\``}

3D の撮影: ${shot3dError ? `失敗\n\n\`\`\`text\n${shot3dError.trimEnd()}\n\`\`\`` : `${shots3d}枚`}

## 前回との差

${(() => {
  if (!prevMd) return '前回の書き出し（reports/latest.md）がないため、差は出していない。';
  const d = diffOf(block(prevMd), sim.stdout.trimEnd());
  return `前回: reports/${prevName}.md。数字を伏せた形が同じ行を対にし、数字が変わった行（- 前回 / + 今回）、今回だけの行、前回だけの行を並べる。評価はしない。

### 数字が変わった行（${d.changed.length / 2}行）

\`\`\`diff
${d.changed.join('\n') || '（なし）'}
\`\`\`

### 今回だけの行（${d.added.length}行）

\`\`\`diff
${d.added.join('\n') || '（なし）'}
\`\`\`

### 前回だけの行（${d.removed.length}行）

\`\`\`diff
${d.removed.join('\n') || '（なし）'}
\`\`\``;
})()}
`;
const file = `reports/${date}-${short}.md`;
for (const p of [file, 'reports/latest.md']) writeFileSync(p, text);
console.log(`${file} 型チェック ${tsc.status === 0 ? '通過' : '失敗'}・測定の終了コード ${sim.status}・画像 ${images.length}枚`);
process.exit(tsc.status === 0 && sim.status === 0 && shotsOk ? 0 : 1);
