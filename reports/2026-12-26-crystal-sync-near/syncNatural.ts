/**
 * 自然走行の集計（測定のみ。src は変えない）：大結晶との同期が「大結晶のそばにいること」になる前後を、同じ数え方で比べる。
 * 変更前の版の src でも動く（src の新しい export に頼らない。相対 import だけなので、基準版の同じ相対位置に置いて走らせる）。
 *
 * 濁りが同期で増えた拍の数え方（版は engine/GreatCrystal に atGreatCrystal があるかで見分ける）：
 *  - 変更前：故郷の段（homeStage）が海の身体の行き先を決めた拍。距離は濁りを足した時（判断の時）の本人の位置
 *  - 変更後：拍の前からいた海の民のうち、拍の終わりに大結晶の 60m の内にいた者（移動は同期より前に済み、湧き・誕生は同期より後）。
 *    世界の側の数（causal の「crystal:同期した拍」）と並べて、数え漏れがないかを見る
 *
 * 使い方: npx tsx reports/2026-12-26-crystal-sync-near/syncNatural.ts <シード> [拍数=240]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { JUDGMENT_STAGES } from '../../src/models/OneJudgment';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import * as GreatCrystalEngine from '../../src/engine/GreatCrystal';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { deathInfoOf } from '../../src/engine/IgnitionFunnel';
import { AT_VENUE_M } from '../../src/engine/Venues';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { stepBeat } from '../../scripts/timescale/clock';
import { stateHash } from '../../scripts/parallel/stateHash.mjs';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const BEATS = Number(process.argv[3] ?? 240);
const NEAR_VERSION = 'atGreatCrystal' in (GreatCrystalEngine as Record<string, unknown>);

const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const state = engine.getState();
const M = state.scale.sizeM;
const gc = state.greatCrystal;
const dist = (p: { x: number; y: number }): number => Math.hypot(p.x - gc.x, p.y - gc.y) * M;
const abyssals = (): WorldAgent[] => state.agents.filter((a) => a.species === 'abyssal');

// 故郷の段が決めた海の身体の行き先（拍ごとに作り直す）
const decided = new Map<WorldAgent, { d: number; intent: string }>();
for (const s of JUDGMENT_STAGES) if (s.name === '故郷の帯') {
  const orig = s.run;
  (s as { run: typeof orig }).run = (c) => {
    const p = orig(c);
    if (p && bodyTermsOf(c.agent).homeResonance === 'crystal') decided.set(c.agent, { d: dist(c.agent), intent: c.agent.intent });
    return p;
  };
}

let murkBeats = 0;
let murkNear = 0;
let nearBeats = 0;
let maxNear = 0;
const murkWho = new Set<number>();
const nearWho = new Set<number>();
const deaths: Record<string, number> = {};
const medians: string[] = [];
const sum = { n: 0, energy: 0, satiety: 0, noise: 0 };
const min = { energy: Infinity, satiety: Infinity, noise: Infinity };

const median = (xs: number[]): number => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

for (let b = 1; b <= BEATS; b++) {
  decided.clear();
  const before = abyssals();
  stepBeat(engine);
  const present = new Set(state.agents);
  for (const a of before) if (!present.has(a)) {
    const cause = deathInfoOf(state, a).cause;
    deaths[cause] = (deaths[cause] ?? 0) + 1;
  }
  const near = before.filter((a) => dist(a) <= AT_VENUE_M);
  nearBeats += near.length;
  maxNear = Math.max(maxNear, near.length);
  for (const a of near) nearWho.add(a.id);
  if (NEAR_VERSION) {
    for (const a of near) {
      murkBeats++;
      murkNear++;
      murkWho.add(a.id);
    }
  } else {
    for (const [a, p] of decided) {
      murkBeats++;
      if (p.d <= AT_VENUE_M) murkNear++;
      murkWho.add(a.id);
    }
  }
  for (const a of abyssals()) {
    sum.n++;
    sum.energy += a.energy;
    sum.satiety += a.satiety;
    sum.noise += a.noise;
    min.energy = Math.min(min.energy, a.energy);
    min.satiety = Math.min(min.satiety, a.satiety);
    min.noise = Math.min(min.noise, a.noise);
  }
  if (b % 30 === 0) medians.push(`${b}:${median(abyssals().map(dist)).toFixed(0)}m(${abyssals().length}人)`);
}

const causal = meterOf(state).causal as Record<string, number>;
const end = abyssals();
const stat = (f: (a: WorldAgent) => number): string => (end.length ? `平均 ${(end.reduce((s, a) => s + f(a), 0) / end.length).toFixed(2)}・最小 ${Math.min(...end.map(f)).toFixed(2)}` : 'なし');
const stillGoing = end.filter((a) => decided.get(a)?.intent === '深海大結晶のそばへ向かう' && dist(a) > AT_VENUE_M);
const pct = (x: number, n: number): string => (n ? `${((100 * x) / n).toFixed(1)}%` : '—');

console.log(`seed ${seed} beats ${BEATS} 版=${NEAR_VERSION ? '変更後（そばにいること）' : '変更前（故郷の段）'}`);
console.log(`濁りが同期で増えた延べ拍 ${murkBeats}・人数 ${murkWho.size}・そのうち60m以内 ${murkNear}（${pct(murkNear, murkBeats)}）${NEAR_VERSION ? `・世界の側の数 ${causal['crystal:同期した拍'] ?? 0}` : ''}`);
console.log(`60m以内にいた延べ拍 ${nearBeats}・人数 ${nearWho.size}・拍ごとの最大同時人数 ${maxNear}`);
console.log(`大結晶の預け入れ ${state.speciesTraits.crystalDeposits}・受け取り ${state.speciesTraits.crystalReceipts}`);
console.log(`海の民の人口（終了時） ${end.length}・体力 ${stat((a) => a.energy)}・食料値 ${stat((a) => a.satiety)}・濁り ${stat((a) => a.noise)}`);
console.log(
  sum.n
    ? `海の民の全期間（延べ ${sum.n} 拍）：体力 平均 ${(sum.energy / sum.n).toFixed(2)}・最小 ${min.energy.toFixed(2)}／食料値 平均 ${(sum.satiety / sum.n).toFixed(2)}・最小 ${min.satiety.toFixed(2)}／濁り 平均 ${(sum.noise / sum.n).toFixed(2)}・最小 ${min.noise.toFixed(2)}`
    : '海の民の全期間：なし'
);
console.log(`海の民の死因 ${Object.keys(deaths).sort().map((k) => `${k} ${deaths[k]}`).join('・') || 'なし'}`);
console.log(`潮珀の吐き出し（海の民） ${causal['amber:吐き出し:海の民'] ?? 0}`);
console.log(`大結晶からの距離の中央値（30拍ごと） ${medians.join(' ')}`);
console.log(`故郷の段で大結晶へ向かいながら終了時に60mの内にいない ${stillGoing.length}人${stillGoing.length ? `：${stillGoing.map((a) => `#${a.id} ${dist(a).toFixed(0)}m`).join(', ')}` : ''}`);
const grid = state.agentGrid;
state.agentGrid = null;
console.log(`世界の状態ハッシュ ${stateHash({ st: state, rng: (engine as unknown as { rng: { state: number } }).rng.state })}`);
state.agentGrid = grid;
