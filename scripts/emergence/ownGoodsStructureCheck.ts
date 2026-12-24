/**
 * 本人の作った・売った品の履歴（2026-12-20。設計判断項目6）の構造確認。**実走の事例ではない**（職・履歴・手元を強制する）。
 * 実際の WorkRounds.producedLot／startRound・addMade・finishProduction、OwnGoods.noteSoldGood（Trade.noteDeal が呼ぶもの）、
 * JobAssignment.priceHope、JobDemand.tellWant（→ producerJob）、Trade.processUnsold、Skills.noteSale を通す。
 * 使い方: npx tsx scripts/emergence/ownGoodsStructureCheck.ts
 *  G0. 配線：src に職→品の固定表（JOB_PRODUCT・jobProducts）と品→技能の固定表（GOODS_SKILL・FOOD_SKILLS）を読む行がないこと。
 *      作った・売った時点で履歴を書く行があること（ソースの文字列）
 *  G1. 履歴のない人（職は farmer）：品なし。見込みの倍率1、尋ねられた food の作り手にならない、売れ残りをどの働き方へも返さない、売上を技能へ数えない
 *  G2. 職の名（farmer）と違う品を作った人（artisan の巡りで tools を作った）：tool はその人の品。見込み・作り手・売上・売れ残りが artisan へ
 *  G3. 売っただけの人（職 forester で herbs を売った）：herbs はその人の品（作り手は forester）。売上は作った記録がないので技能へ数えない
 *  G4. 作った量0の巡りは履歴に書かない。作った量のある巡り（finishProduction）は書く
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw, existsSync as existsSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
const existsSync = existsSyncRaw as (p: string) => boolean;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { addMade, finishProduction, producedLot, startRound } from '../../src/engine/WorkRounds';
import { hasOwnGood, noteSoldGood, ownKindsUnder, ownWorkFor } from '../../src/engine/OwnGoods';
import { priceHope } from '../../src/engine/JobAssignment';
import { tellWant } from '../../src/engine/JobDemand';
import { ownPriceSignal, processUnsold } from '../../src/engine/Trade';
import { noteSale } from '../../src/engine/Skills';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};

// G0
{
  const files: string[] = [];
  const walk = (d: string): void => {
    for (const e of readdirSync(d)) {
      const p = `${d}/${e}`;
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.ts')) files.push(p);
    }
  };
  walk('src');
  const code = (l: string): string => l.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
  const hits = (re: RegExp, codeOnly = true): string[] =>
    files.flatMap((p) =>
      readFileSync(p, 'utf8')
        .split('\n')
        .map((l, i) => [l, i] as const)
        .filter(([l]) => !(codeOnly && /^\s*(\*|\/\*\*|\/\/)/.test(l)) && re.test(codeOnly ? code(l) : l))
        .map(([l, i]) => `${p}:${i + 1}: ${l.trim().slice(0, 140)}`)
    );
  out.push(`G0. src/data/jobProducts.ts がない：${ok(!existsSync('src/data/jobProducts.ts'))}`);
  const table = hits(/JOB_PRODUCT|jobProducts|GOODS_SKILL|FOOD_SKILLS/);
  out.push(`G0. src のコード（注釈を除く）で JOB_PRODUCT／jobProducts／GOODS_SKILL／FOOD_SKILLS を読む行：${table.length} 件 ${ok(table.length === 0)}`);
  for (const h of table) out.push(`    ${h}`);
  const comments = hits(/JOB_PRODUCT|jobProducts|GOODS_SKILL|FOOD_SKILLS/, false).filter((h) => !table.includes(h));
  out.push(`G0. （参考）注釈の中にだけ名前が残る行：${comments.length} 件`);
  for (const h of comments) out.push(`    ${h}`);
  const src = (p: string): string => readFileSync(p, 'utf8');
  const body = (p: string, fn: string): string => {
    const s = src(p);
    const i = s.indexOf(`function ${fn}(`);
    return i < 0 ? '' : s.slice(i, s.indexOf('\n}\n', i));
  };
  out.push(`G0. Trade.noteDeal が売り手の履歴を書く（noteSoldGood）：${ok(/noteSoldGood\(state, s, kind\)/.test(body('src/engine/Trade.ts', 'noteDeal')))}`);
  out.push(`G0. WorkRounds.finishProduction が作った履歴を書く（noteMadeGood）：${ok(/noteMadeGood\(/.test(body('src/engine/WorkRounds.ts', 'finishProduction')))}`);
  out.push(`G0. WorkRounds.producedLot が作った履歴を書く（noteMadeGood）：${ok(/noteMadeGood\(/.test(body('src/engine/WorkRounds.ts', 'producedLot')))}`);
  out.push(`G0. JobDemand.producerJob が聞き手本人の履歴（ownWorkFor）だけで決める：${ok(/ownWorkFor\(listener/.test(body('src/engine/JobDemand.ts', 'producerJob')) && !/Object\.entries/.test(body('src/engine/JobDemand.ts', 'producerJob')))}`);
}

const [A, B] = state.agents;
const setup = (a: WorldAgent, job: WorldAgent['job']): void => {
  a.species = 'human';
  a.job = job;
  a.ownGoods = [];
  a.demandNotes = [];
  a.skills = {};
  a.workRound = null;
  a.workLots = [];
  a.larder.tools = 0;
  a.larder.herbs = 0;
  a.wealth = 5;
};
const asker = (): void => {
  B.species = 'human';
  B.wealth = 5;
  B.x = A.x;
  B.y = A.y;
};
state.agents = [A, B] as typeof state.agents;
state.agentGrid = null;
const missOf = (a: WorldAgent, s: string): number => (a.skills as Record<string, { ret?: { miss: number } }>)[s]?.ret?.miss ?? 0;
const earnedOf = (a: WorldAgent, s: string): number => (a.skills as Record<string, { earned: number }>)[s]?.earned ?? 0;
/** processUnsold を、A の本人の日の区切りで今日売れていない状態で1回通す */
const unsoldOnce = (): void => {
  A.age = FOOD_DAY_TICKS * 10;
  A.lastSoldTick = state.tick - FOOD_DAY_TICKS * 2;
  B.age = FOOD_DAY_TICKS * 10 + 1;
  processUnsold(state);
};

// G1
{
  setup(A, 'farmer');
  asker();
  out.push('G1. 履歴のない人（職 farmer。作った・売った記録なし）');
  out.push(`  履歴：${A.ownGoods.length} 件、food を作った・売った：${hasOwnGood(A, 'food')} ${ok(A.ownGoods.length === 0 && !hasOwnGood(A, 'food'))}`);
  out.push(`  farmer の品（ownKindsUnder）：[${ownKindsUnder(A, 'farmer').join(',')}]、見込みの倍率 priceHope(farmer)＝${priceHope(A, 'farmer')} ${ok(ownKindsUnder(A, 'farmer').length === 0 && priceHope(A, 'farmer') === 1)}`);
  tellWant(state, B, A, 'food', 1, '構造確認', 1);
  out.push(`  尋ねられた food：需要の記憶 ${A.demandNotes.length} 件（作り手にならない） ${ok(A.demandNotes.length === 0)}`);
  A.larder.tools = 3;
  const m0 = missOf(A, 'farmer');
  unsoldOnce();
  out.push(`  売れ残り（tools 3）：farmer の実績の miss ${m0}→${missOf(A, 'farmer')}、artisan ${missOf(A, 'artisan')}（どこへも返さない） ${ok(missOf(A, 'farmer') === m0 && missOf(A, 'artisan') === 0)}`);
  noteSale(state, A, 'food', 1);
  out.push(`  food を売った代金1：farmer の稼ぎ ${earnedOf(A, 'farmer')}（作った記録がないので数えない） ${ok(earnedOf(A, 'farmer') === 0)}`);
}

// G2
{
  setup(A, 'farmer');
  asker();
  producedLot(state, A, 'artisan', '構造確認', 'tools', 2, state.tick, 0);
  out.push('G2. 職の名（farmer）と違う品を作った人（artisan の巡りで tools を2作った）');
  out.push(`  履歴：${JSON.stringify(A.ownGoods.map((g) => ({ out: g.out, job: g.job, made: g.made, sold: g.sold })))}`);
  out.push(`  tool はその人の品：${hasOwnGood(A, 'tool')}、food は：${hasOwnGood(A, 'food')} ${ok(hasOwnGood(A, 'tool') && !hasOwnGood(A, 'food'))}`);
  const hope = priceHope(A, 'artisan');
  out.push(`  artisan の品：[${ownKindsUnder(A, 'artisan').join(',')}]、priceHope(artisan)＝${hope.toFixed(4)}（ownPriceSignal(tool)＝${ownPriceSignal(A, 'tool').toFixed(4)}）、farmer の品：[${ownKindsUnder(A, 'farmer').join(',')}] ${ok(ownKindsUnder(A, 'artisan').join() === 'tool' && hope === ownPriceSignal(A, 'tool') && ownKindsUnder(A, 'farmer').length === 0)}`);
  tellWant(state, B, A, 'tool', 1, '構造確認', 1);
  tellWant(state, B, A, 'food', 1, '構造確認', 1);
  out.push(`  尋ねられた tool・food：需要の記憶 ${JSON.stringify(A.demandNotes.map((n) => ({ job: n.job, kind: n.kind })))}（tool は artisan、food は作り手にならない） ${ok(A.demandNotes.length === 1 && A.demandNotes[0].job === 'artisan' && A.demandNotes[0].kind === 'tool')}`);
  out.push(`  作り手の働き方 ownWorkFor(tool)＝${ownWorkFor(A, 'tool')}（今の職は ${A.job}） ${ok(ownWorkFor(A, 'tool') === 'artisan')}`);
  noteSale(state, A, 'tool', 1);
  out.push(`  tool を売った代金1：artisan の稼ぎ ${earnedOf(A, 'artisan')}、farmer ${earnedOf(A, 'farmer')} ${ok(earnedOf(A, 'artisan') === 1 && earnedOf(A, 'farmer') === 0)}`);
  A.larder.tools = 3;
  const m0 = missOf(A, 'artisan');
  unsoldOnce();
  out.push(`  売れ残り（tools 3）：artisan の実績の miss ${m0}→${missOf(A, 'artisan').toFixed(4)}、farmer ${missOf(A, 'farmer')} ${ok(missOf(A, 'artisan') > m0 && missOf(A, 'farmer') === 0)}`);
}

// G3
{
  setup(A, 'forester');
  asker();
  noteSoldGood(state, A, 'herbs');
  out.push('G3. 売っただけの人（職 forester。表の品は materials・reeds。herbs を売った）');
  out.push(`  履歴：${JSON.stringify(A.ownGoods.map((g) => ({ out: g.out, job: g.job, made: g.made, sold: g.sold, soldKinds: g.soldKinds })))}`);
  out.push(`  herbs はその人の品：${hasOwnGood(A, 'herbs')}、materials は：${hasOwnGood(A, 'materials')} ${ok(hasOwnGood(A, 'herbs') && !hasOwnGood(A, 'materials'))}`);
  out.push(`  forester の品：[${ownKindsUnder(A, 'forester').join(',')}] ${ok(ownKindsUnder(A, 'forester').join() === 'herbs')}`);
  tellWant(state, B, A, 'herbs', 1, '構造確認', 1);
  tellWant(state, B, A, 'materials', 1, '構造確認', 1);
  out.push(`  尋ねられた herbs・materials：需要の記憶 ${JSON.stringify(A.demandNotes.map((n) => ({ job: n.job, kind: n.kind })))} ${ok(A.demandNotes.length === 1 && A.demandNotes[0].job === 'forester' && A.demandNotes[0].kind === 'herbs')}`);
  noteSale(state, A, 'herbs', 1);
  out.push(`  herbs を売った代金1：forester の稼ぎ ${earnedOf(A, 'forester')}（作った記録がないので技能へ数えない） ${ok(earnedOf(A, 'forester') === 0)}`);
}

// G4
{
  setup(A, 'fisher_hunter');
  startRound(state, A, 'fisher_hunter', '構造確認', 'food');
  finishProduction(state, A);
  const empty = A.ownGoods.length;
  startRound(state, A, 'fisher_hunter', '構造確認2', 'food');
  addMade(A, 1.5);
  finishProduction(state, A);
  out.push('G4. 一巡りの作り終え（finishProduction）');
  out.push(`  作った量0の巡り：履歴 ${empty} 件 ${ok(empty === 0)}`);
  out.push(`  作った量1.5の巡り：履歴 ${JSON.stringify(A.ownGoods.map((g) => ({ out: g.out, job: g.job, made: g.made })))} ${ok(A.ownGoods.length === 1 && A.ownGoods[0].made === 1.5 && A.ownGoods[0].job === 'fisher_hunter')}`);
}

console.log(out.join('\n'));
console.log(bad === 0 ? '\n全項目 成立' : `\n不成立 ${bad} 項目`);
if (bad > 0) process.exitCode = 1;
