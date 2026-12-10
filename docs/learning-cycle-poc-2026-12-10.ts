/**
 * 失敗→仮説→評価サイクルの最小再現（PoC）
 * - 問題ベクトル：表層成分（ドメイン固有）と構造成分（変化のパターン）を持つ
 * - 類似検知：W の近似率と同じ S=(1+cos)/2
 * - 知性：構造成分の重みを上げる（抽象化の範囲）
 * - 評価の窓：短期判定と長期判定を分け、食い違いで仮説を改訂する
 */

// 特徴の並び: [食料低下, 塩化上昇, 体力欠損, 脅威圧] が表層、
// [枯渇, 閾値超過, 競合, 連鎖] が構造
type Vec = number[];
const SURFACE = 4;

function cosine(a: Vec, b: Vec): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  if (na === 0 || nb === 0) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}
const approx = (a: Vec, b: Vec) => (1 + cosine(a, b)) / 2;

// 知性で重み付け：知性が高いほど構造成分の重みが上がる
function weighted(v: Vec, intelligence: number): Vec {
  return v.map((x, i) => x * (i < SURFACE ? 1 - 0.5 * intelligence : 0.5 + 1.5 * intelligence));
}
const similarity = (a: Vec, b: Vec, intel: number) => approx(weighted(a, intel), weighted(b, intel));

interface Hypothesis {
  problem: Vec;
  domain: string;
  factor: string;
  countermeasure: string;
  trials: number;
  shortOk: number;
  longOk: number;
  window: number; // 評価の窓（tick）
}
interface OpenEval {
  hyp: Hypothesis;
  before: Vec;
  startTick: number;
  shortChecked: boolean;
}

class Agent {
  name: string; intelligence: number;
  problems: { vec: Vec; domain: string }[] = [];
  hypotheses: Hypothesis[] = [];
  open: OpenEval[] = [];
  constructor(name: string, intelligence: number) { this.name = name; this.intelligence = intelligence; }

  // 失敗に出くわす：似た問題の仮説があれば返す
  encounter(vec: Vec, domain: string): Hypothesis | null {
    this.problems.push({ vec, domain });
    let best: Hypothesis | null = null; let bestSim = 0;
    for (const h of this.hypotheses) {
      const s = similarity(vec, h.problem, this.intelligence);
      if (s > bestSim) { bestSim = s; best = h; }
    }
    return bestSim >= 0.75 ? best : null;
  }
  formHypothesis(vec: Vec, domain: string, factor: string, countermeasure: string, window: number): Hypothesis {
    const h: Hypothesis = { problem: vec, domain, factor, countermeasure, trials: 0, shortOk: 0, longOk: 0, window };
    this.hypotheses.push(h);
    return h;
  }
  execute(h: Hypothesis, before: Vec, tick: number) {
    h.trials++;
    this.open.push({ hyp: h, before, startTick: tick, shortChecked: false });
  }
  // 評価：短期（窓の1/4）と長期（窓の終わり）で前後比較する
  evaluate(tick: number, nowVec: Vec, log: string[]) {
    for (const ev of [...this.open]) {
      const age = tick - ev.startTick;
      const target = ev.before[4]; // 枯渇成分の改善を見る
      if (!ev.shortChecked && age >= ev.hyp.window / 4) {
        ev.shortChecked = true;
        if (nowVec[4] < target) { ev.hyp.shortOk++; log.push(`  [${this.name}] 短期判定 tick${tick}: 改善 (${target.toFixed(2)}→${nowVec[4].toFixed(2)})`); }
        else log.push(`  [${this.name}] 短期判定 tick${tick}: 改善なし (${target.toFixed(2)}→${nowVec[4].toFixed(2)})`);
      }
      if (age >= ev.hyp.window) {
        if (nowVec[4] < target && nowVec[7] < 0.5) { ev.hyp.longOk++; log.push(`  [${this.name}] 長期判定 tick${tick}: 成功パターンとして確定`); }
        else log.push(`  [${this.name}] 長期判定 tick${tick}: 短期と食い違い → 仮説を改訂し、この問題の窓を延長 (${ev.hyp.window}→${ev.hyp.window * 2})`);
        if (!(nowVec[4] < target && nowVec[7] < 0.5)) ev.hyp.window *= 2;
        this.open = this.open.filter((o) => o !== ev);
      }
    }
  }
}

// ── シナリオ ──
// 倉庫の食料が減っていく問題（表層: 食料低下が主、構造: 枯渇）
const warehouseProblem: Vec = [0.9, 0.0, 0.2, 0.0, 0.85, 0.1, 0.2, 0.1];
// 帯域のバイオマスが減っていく問題（表層は違うが、構造は同じ枯渇）
const biomassProblem: Vec = [0.05, 0.65, 0.1, 0.75, 0.9, 0.15, 0.25, 0.1];

const low = new Agent('知性の低い個体', 0.15);
const high = new Agent('知性の高い個体', 0.9);
const log: string[] = [];

console.log(`問題同士の類似度（表層は違うが構造は同じ枯渇）:`);
console.log(`  知性0.15 の見え方: ${(similarity(warehouseProblem, biomassProblem, 0.15)).toFixed(3)}`);
console.log(`  知性0.90 の見え方: ${(similarity(warehouseProblem, biomassProblem, 0.9)).toFixed(3)}`);
console.log('');

// 両者とも倉庫の問題で失敗し、仮説「配給で消費を抑える」を得る
for (const a of [low, high]) {
  a.encounter(warehouseProblem, '倉庫');
  a.formHypothesis(warehouseProblem, '倉庫', '消費が生産を上回る', '配給で消費を抑える', 400);
}
// 次に帯域バイオマスの問題に出くわす
for (const a of [low, high]) {
  const hit = a.encounter(biomassProblem, '帯域');
  console.log(`${a.name}: 帯域の問題に対して ${hit ? `仮説「${hit.countermeasure}」を転用できた` : '似た問題に気づけず、仮説を引けなかった'}`);
}
console.log('');

// 評価の窓のデモ：短期は効くが長期で裏目に出る対策（他所から獲りすぎる）
const gambler = new Agent('目先の対策を試す個体', 0.6);
const h = gambler.formHypothesis(warehouseProblem, '倉庫', '在庫が足りない', '隣の帯域から獲ってくる', 400);
gambler.execute(h, warehouseProblem, 0);
gambler.evaluate(100, [0.5, 0, 0.1, 0, 0.3, 0.1, 0.2, 0.2], log); // 短期: 枯渇は改善
gambler.evaluate(400, [0.6, 0, 0.2, 0, 0.4, 0.2, 0.3, 0.9], log); // 長期: 連鎖（隣の崩壊）が悪化
console.log('評価の窓（短期成功→長期失敗の反転）:');
console.log(log.join('\n'));
console.log(`  仮説の記録: 試行${h.trials} / 短期成功${h.shortOk} / 長期成功${h.longOk} / 窓は ${h.window} に延長された`);
