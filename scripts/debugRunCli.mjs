/**
 * ヘッドレス・デバッグランナー Node CLI エントリ（CSV/ への書き出し＆対話コンソール処理）
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { runDebugSimulation } from './debugRun.ts';

const WORKSPACE_ROOT = 'C:\\Engineering\\Cognigravity_Simulator';
function resolveCsvDir() {
  if (fs.existsSync(WORKSPACE_ROOT)) {
    return path.join(WORKSPACE_ROOT, 'CSV');
  }
  return path.resolve(process.cwd(), 'CSV');
}

function parseArgs(argv) {
  let seed = Math.floor(1000 + Math.random() * 9000);
  /** 指定がなければ undefined（第3文明紀が終わるまで。debugRun の END_AFTER_CIVILIZATION） */
  let ticks;
  let interactive = false;

  for (const arg of argv) {
    if (arg === '--interactive') interactive = true;
    else if (arg.startsWith('--seed=')) {
      const n = Number.parseInt(arg.slice('--seed='.length), 10);
      if (Number.isFinite(n) && n > 0) seed = n;
    } else if (arg.startsWith('--ticks=')) {
      const n = Number.parseInt(arg.slice('--ticks='.length), 10);
      if (Number.isFinite(n) && n > 0) ticks = n;
      else {
        // 読めない指定を、上限のない実行にしない
        console.error(`--ticks には正の整数を指定してください: ${arg}`);
        process.exit(1);
      }
    }
  }
  return { seed, ticks, interactive };
}

function runAndWrite(seed, ticks) {
  const span = ticks === undefined ? '第3文明紀が終わるまで' : `${ticks.toLocaleString()} Tick`;
  console.log(`\n▶ World #${seed} のヘッドレスデバッグ実行を開始します (${span})...`);
  if (ticks === undefined) {
    console.log('   既定の実行は非常に長くかかることがあります（途中で止めるとファイルは残りません）。');
    console.log('   短く見たい場合は --ticks=拍数 を指定してください（1拍 = 6 分、240 拍 = 1 日）。');
  }
  const res = runDebugSimulation(seed, ticks, (t, total, cycle, era) => {
    console.log(
      `  ... ${t.toLocaleString()}${total === undefined ? '' : ` / ${total.toLocaleString()}`} Tick 通過 (現在: 第${cycle}文明紀 / ${era})`
    );
  });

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
  runAndWrite(opts.seed, opts.ticks);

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
      runAndWrite(nextSeed, opts.ticks);
    } else {
      console.log('有効な正の整数 Seed（または r）を入力してください。');
    }
  }
  rl.close();
}

void main();
