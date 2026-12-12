/**
 * 複数シードを、指定した並列度で測る
 *
 * 既定の並列度は2。1は1つのプロセスで順に回す（一致確認の基準）。2以上はシードごとに別のプロセスにし、同時に動く数を並列度までに抑える。
 * 子が異常終了したら新しいシードは始めず、動いている子の終わりを待って failures に理由を入れて返す。
 */
import { fork } from 'node:child_process';
import { createHash } from 'node:crypto';
import { freemem } from 'node:os';
import { fileURLToPath } from 'node:url';

const WORKER = fileURLToPath(new URL('./seedWorker.mjs', import.meta.url));
/** 既定の並列度（docs/parallel-default-2-2026-12-12.md） */
export const DEFAULT_PARALLEL = 2;
const MEMORY_SAMPLE_MS = 500;
const MB = 1024 * 1024;

function runWorker(seeds, ticks, onResult) {
  return new Promise((done) => {
    const child = fork(WORKER, [String(ticks), ...seeds.map(String)], { execArgv: ['--import', 'tsx'], silent: true });
    let stderr = '';
    let got = 0;
    let error = '';
    child.stdout.resume();
    child.stderr.on('data', (d) => (stderr = (stderr + d).slice(-4000)));
    child.on('message', (m) => {
      got++;
      onResult(m);
    });
    child.on('error', (e) => (error = String(e)));
    child.on('close', (code, signal) => {
      const ok = code === 0 && got === seeds.length && !error;
      done(ok ? null : `シード ${seeds.join('・')}: 終了コード ${code}${signal ? `（${signal}）` : ''}、結果 ${got}/${seeds.length}件\n${error}${stderr}`.trimEnd());
    });
  });
}

/** @returns 全体の所要時間・シードごとの結果・メモリ・失敗の理由 */
export async function runSeeds(seeds, ticks, parallel = DEFAULT_PARALLEL) {
  const queue = parallel <= 1 ? [[...seeds]] : seeds.map((s) => [s]);
  const results = new Map();
  const failures = [];
  // 同時に動いているプロセスのピークの合計（各プロセスのピークが重なったとみなす上側の値）
  const live = new Map();
  const groups = [];
  const free0 = freemem();
  let minFree = free0;
  const timer = setInterval(() => (minFree = Math.min(minFree, freemem())), MEMORY_SAMPLE_MS);
  const t0 = performance.now();

  let nextId = 0;
  const lane = async () => {
    while (queue.length > 0 && failures.length === 0) {
      const job = queue.shift();
      const proc = { peakMB: 0 };
      const id = nextId++;
      live.set(id, proc);
      groups.push([...live.values()]);
      const failure = await runWorker(job, ticks, (m) => {
        proc.peakMB = Math.max(proc.peakMB, m.peakMB);
        results.set(m.seed, { ...m, outputHash: createHash('sha256').update(m.output).digest('hex') });
      });
      live.delete(id);
      if (failure) failures.push(failure);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, queue.length)) }, lane));

  const wallMs = performance.now() - t0;
  clearInterval(timer);
  return {
    parallel,
    wallMs,
    results: seeds.map((s) => results.get(s)).filter(Boolean),
    peakSumMB: Math.max(0, ...groups.map((g) => g.reduce((sum, p) => sum + p.peakMB, 0))),
    systemUsedMB: (free0 - minFree) / MB,
    failures,
  };
}

/** 逐次実行と食い違ったシードと、その内容（空なら一致） */
export function diffFromSequential(base, run) {
  const out = [];
  for (const b of base.results) {
    const r = run.results.find((x) => x.seed === b.seed);
    if (!r) out.push(`${b.seed} 結果なし`);
    else if (r.state !== b.state || r.outputHash !== b.outputHash) {
      out.push(`${b.seed} ${[r.state !== b.state && '最終状態', r.outputHash !== b.outputHash && '測定出力'].filter(Boolean).join('・')}が不一致`);
    }
  }
  return out;
}
