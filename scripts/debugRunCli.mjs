/**
 * ヘッドレス・デバッグランナー Node CLI エントリ（CSV/ への書き出し＆対話コンソール処理）
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { runDebugSimulation } from './debugRun.ts';

const WORKSPACE_ROOT = 'C:\\Engineering\\Cognigravity_Simulator';
/**
 * 既定の実行 Tick 数。世界ループ（文明紀）3周を網羅する長さ（= 1,000 ゲーム日）。
 * 40シード実測で3周完了は 7,055〜10,220 Tick（中央 7,925）だったため、最も遅いシードにも余裕を持たせる。
 */
const DEFAULT_TICKS = 12000;

function resolveCsvDir() {
  if (fs.existsSync(WORKSPACE_ROOT)) {
    return path.join(WORKSPACE_ROOT, 'CSV');
  }
  return path.resolve(process.cwd(), 'CSV');
}

function parseArgs(argv) {
  let seed = Math.floor(1000 + Math.random() * 9000);
  let ticks = DEFAULT_TICKS;
  let interactive = false;
  // ワールドの規模：legacy（これまで）/ skyrim（約6.1km四方・約1,000人）
  let scale = 'legacy';

  for (const arg of argv) {
    if (arg === '--interactive') interactive = true;
    else if (arg.startsWith('--seed=')) {
      const n = Number.parseInt(arg.slice('--seed='.length), 10);
      if (Number.isFinite(n) && n > 0) seed = n;
    } else if (arg.startsWith('--scale=')) {
      scale = arg.slice('--scale='.length);
    } else if (arg.startsWith('--ticks=')) {
      const n = Number.parseInt(arg.slice('--ticks='.length), 10);
      if (Number.isFinite(n) && n > 0) ticks = n;
    }
  }
  return { seed, ticks, interactive, scale };
}

function runAndWrite(seed, ticks, scale = 'legacy') {
  console.log(`\n▶ World #${seed} のヘッドレスデバッグ実行を開始します (${ticks.toLocaleString()} Tick)...`);
  const res = runDebugSimulation(seed, ticks, (t, total, cycle, era) => {
    console.log(
      `  ... ${t.toLocaleString()} / ${total.toLocaleString()} Tick 通過 (現在: 第${cycle}文明紀 / ${era})`
    );
  }, scale);

  const csvDir = resolveCsvDir();
  fs.mkdirSync(csvDir, { recursive: true });
  const csvPath = path.join(csvDir, `${res.baseFilename}.csv`);
  const logPath = path.join(csvDir, `${res.baseFilename}_debug.log`);

  fs.writeFileSync(csvPath, res.csvContent, 'utf8');
  fs.writeFileSync(logPath, res.logContent, 'utf8');

  console.log(`\n✅ 完了しました！ (${res.elapsedMs} ms)`);
  console.log(
    `   到達: 第${res.cycleCount}文明紀 | 偉人: ${res.legendCount}名 | 抗争: ${res.conflictCount}回 | 共同体: ${res.communityTypeCount}種 (並立 ${res.multiCommunityTicks}T)`
  );
  console.log(`   📊 CSV保存先 : ${csvPath}`);
  console.log(`   📝 ログ保存先: ${logPath}`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  runAndWrite(opts.seed, opts.ticks, opts.scale);

  if (!opts.interactive) return;

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

  while (true) {
    const ans = String(
      await ask(
        '\n[続けて実行する場合は Seed番号 (または r でランダム) を入力 / そのまま Enter で終了]: '
      )
    ).trim();
    if (!ans) break;
    const nextSeed =
      ans.toLowerCase() === 'r'
        ? Math.floor(1000 + Math.random() * 9000)
        : Number.parseInt(ans, 10);
    if (Number.isFinite(nextSeed) && nextSeed > 0) {
      runAndWrite(nextSeed, opts.ticks, opts.scale);
    } else {
      console.log('有効な正の整数 Seed（または r）を入力してください。');
    }
  }
  rl.close();
}

void main();
