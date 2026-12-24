/**
 * 行き先の一つの判断（2026-12-20 decideTarget の種族切替の統合）の構造確認。**実走の事例ではない**（身体の条件・位置・状態を強制する）。
 * 実際の関数（OneJudgment.decideOne）を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/oneJudgmentStructureCheck.ts
 *  J0. ソース：decideTarget に種族で関数を切り替える経路がない。判断の段（OneJudgment・BandStages）は種族を読まない（種族を読むのは BodyTerms だけ）
 *  J1. 同じ知覚・欲求・記憶・身体の条件なら、種族が違っても同じ段・同じ判断材料・同じ行き先・同じ状態の変化になる（身体の条件を強制して渡す）
 *  J2. 種族差が出るのは身体の条件の違いだけ：同じ個体（同じ種族）に別の身体の条件を渡すと、その身体の条件の種族と同じ結果になる
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { homelandAtLevel, homelandX } from '../../src/models/Geography';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged, computeEnvClocks } from '../../src/models/WorldState';
import { decideOne, JUDGMENT_STAGES, type JudgeTrace } from '../../src/models/OneJudgment';
import { bodyTermsOf, type BodyTerms } from '../../src/models/BodyTerms';
import { SeededRandom } from '../../src/utils/prng';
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
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const env = computeEnvClocks(state);
state.agentGrid = null;
state.space.running = false;
state.threats = [];

// J0：ソース
{
  const ab = src('src/models/AgentBehavior.ts');
  const dt = ab.slice(ab.indexOf('function decideTarget('));
  const oj = src('src/models/OneJudgment.ts');
  const bs = src('src/models/BandStages.ts');
  const bt = src('src/models/BodyTerms.ts');
  const c: [string, boolean][] = [
    ['decideTarget は behaveHighlander・behaveAbyssal・behaveHuman・nativePurposeTarget を直接呼ばず、decideOne だけを呼ぶ', !/behaveHighlander\(|behaveAbyssal\(|behaveHuman\(|nativePurposeTarget\(/.test(dt) && /decideOne\(/.test(dt)],
    ['decideTarget の行き先の段に species による return の分岐がない（if (agent.species ...) return がない）', !/if \(agent\.species[^)]*\)\s*\{?\s*return/.test(dt)],
    ['AgentBehavior.ts に behaveHighlander・behaveAbyssal の定義が残っていない', !/function behaveHighlander|function behaveAbyssal/.test(ab)],
    ['判断の流れ（OneJudgment.ts）は .species を読まない', !/\.species/.test(oj)],
    ['判断の段（BandStages.ts）は .species を読まない', !/\.species/.test(bs)],
    ['種族を読むのは身体の条件（BodyTerms.bodyTermsOf）だけ', /a\.species === 'highlander'/.test(bt)],
  ];
  for (const [k, v] of c) out.push(`J0. ${k} ${ok(v)}`);
  out.push(`J0. 判断の段の並び：${JUDGMENT_STAGES.map((s) => s.name).join(' → ')}`);
}

/** 個体の写し（id・種族だけ替える）。同じ知覚・欲求・記憶・身体の状態にする */
function twin(a: WorldAgent, id: number, species: 'human' | 'highlander' | 'abyssal'): WorldAgent {
  const b = Object.create(Object.getPrototypeOf(a)) as WorldAgent;
  for (const k of Object.keys(a)) {
    const v = (a as unknown as Record<string, unknown>)[k];
    let copy: unknown = v;
    try {
      copy = structuredClone(v);
    } catch {
      copy = v;
    }
    (b as unknown as Record<string, unknown>)[k] = copy;
  }
  (b as unknown as { id: number }).id = id;
  (b as unknown as { species: string }).species = species;
  return b;
}

interface Scenario {
  name: string;
  set: (a: WorldAgent, partner: WorldAgent) => void;
  tide: number;
  mist: number;
}
/** 以前の世界の座標（x＝横の位置、y＝地形の段）の所。始まりの土地の中に置く（地理を使い始めてから呼ぶ） */
const at = (u: number, level: number): { x: number; y: number } => homelandAtLevel(homelandX(u), level);
const SCENARIOS: Scenario[] = [
  { name: '故郷の帯にいる（伴侶なし・潮と霧は穏やか）', set: (a) => (Object.assign(a, at(0.5, 0.2)), (a.cycleState = 'home')), tide: 0.5, mist: 0.1 },
  { name: '老い（終わりの身体）', set: (a) => (a.age = Math.ceil(a.maxAge * 0.9)), tide: 0.5, mist: 0.1 },
  { name: '越境中（注意対象なし）', set: (a) => (a.cycleState = 'excursion'), tide: 0.5, mist: 0.1 },
  { name: '伴侶がいて結ばれた場所がある（腹は満ちている）', set: (a, p) => ((a.partnerId = p.id), (a.bondSet = true), (a.bondX = at(0.4, 0.5).x), (a.bondY = at(0.4, 0.5).y)), tide: 0.5, mist: 0.1 },
  { name: '伴侶がいて空腹（食料帯の外）', set: (a, p) => ((a.partnerId = p.id), (a.bondSet = true), (a.bondX = at(0.4, 0.5).x), (a.bondY = at(0.4, 0.5).y), (a.satiety = 10)), tide: 0.5, mist: 0.1 },
  { name: '反抗者（伴侶なし・腹は満ちている）', set: (a) => (a.isRebel = true), tide: 0.5, mist: 0.1 },
  { name: '濃い霧（故郷の帯）', set: (a) => (Object.assign(a, at(0.5, 0.2)), (a.cycleState = 'home')), tide: 0.5, mist: 0.5 },
  { name: '潮の変わり目（干潮へ。越境中）', set: (a) => ((a.cycleState = 'excursion'), (a.lastCyclePhase = 'high_tide')), tide: 0.3, mist: 0.1 },
  { name: '潮の変わり目（満潮へ。越境中）', set: (a) => ((a.cycleState = 'excursion'), (a.lastCyclePhase = 'low_tide')), tide: 0.7, mist: 0.1 },
];

interface Result {
  stage: string;
  ground: string;
  x: number;
  y: number;
  cycleState: string;
  homeward: string;
  ridge: number;
  forage: boolean;
  ether: number;
  noise: number;
}
const fmt = (r: Result): string => `段「${r.stage}」・材料「${r.ground}」・行き先 (${r.x.toFixed(3)}, ${r.y.toFixed(3)})・周期 ${r.cycleState}・帰還 ${r.homeward}・稜線への帰還 ${r.ridge >= 0 ? '始めた' : 'なし'}・採食の往復 ${r.forage}`;
const same = (a: Result, b: Result): boolean => JSON.stringify(a) === JSON.stringify(b);

/** 一つの場面を、指定の種族の個体に指定の身体の条件を強制して通す */
function runOnce(sc: Scenario, species: 'human' | 'highlander' | 'abyssal', body: BodyTerms): Result {
  const tmpl = new WorldAgent(state.nextId++, 'highlander', at(0.5, 0.5).x, at(0.5, 0.5).y, state, new SeededRandom(11));
  Object.assign(tmpl, at(0.5, 0.5));
  tmpl.genesis = 'climbed';
  tmpl.age = Math.floor(tmpl.maxAge * 0.3);
  tmpl.energy = 90;
  tmpl.satiety = 80;
  tmpl.noise = 0;
  tmpl.etherealness = 0;
  tmpl.partnerId = null;
  tmpl.contacts = [];
  tmpl.bondWith = [];
  tmpl.task = null;
  tmpl.job = null;
  tmpl.isRebel = false;
  tmpl.cycleState = 'home';
  tmpl.lastCyclePhase = 'low_tide';
  tmpl.homeward = null;
  tmpl.forage = null;
  tmpl.ridgeReturnStart = -1;
  tmpl.excursionUrge = 0;
  const partner = new WorldAgent(state.nextId++, 'abyssal', at(0.9, 0.9).x, at(0.9, 0.9).y, state, new SeededRandom(12));
  Object.assign(partner, at(0.9, 0.9));
  sc.set(tmpl, partner);
  const a = twin(tmpl, 900000, species);
  state.agents = [a, partner];
  agentsChanged(state);
  state.agentGrid = null;
  state.sandArts = [];
  state.shiohakuNodes = [];
  state.kirimizuPlaces.fill(50);
  const trace: JudgeTrace = { stage: '', ground: '' };
  const p = decideOne({ agent: a, env, state, rng: new SeededRandom(5), tide: sc.tide, mist: sc.mist, body }, trace);
  return {
    stage: trace.stage,
    ground: trace.ground,
    x: p.x,
    y: p.y,
    cycleState: a.cycleState,
    homeward: a.homeward ? a.homeward.reason : 'なし',
    ridge: a.ridgeReturnStart,
    forage: !!a.forage,
    ether: Math.round(a.etherealness * 1000) / 1000,
    noise: Math.round(a.noise * 1000) / 1000,
  };
}

// 身体の条件（実際の bodyTermsOf から作る）
const probe = (sp: 'human' | 'highlander' | 'abyssal'): BodyTerms => {
  const t = new WorldAgent(state.nextId++, sp, 0.5, 0.5, state, new SeededRandom(3));
  t.genesis = 'climbed';
  return bodyTermsOf(t);
};
const BODIES: [string, BodyTerms][] = [
  ['霧の身体（山の民の身体の条件）', probe('highlander')],
  ['海の身体（海の民の身体の条件）', probe('abyssal')],
];

// J1・J2
for (const sc of SCENARIOS) {
  for (const [bn, body] of BODIES) {
    const hl = runOnce(sc, 'highlander', body);
    const ay = runOnce(sc, 'abyssal', body);
    out.push(`J1. 場面「${sc.name}」・${bn}：山の民 ${fmt(hl)}`);
    out.push(`    海の民 ${fmt(ay)}：同じ段・材料・行き先・状態の変化 ${ok(same(hl, ay))}`);
  }
  const own = (sp: 'highlander' | 'abyssal'): Result => runOnce(sc, sp, BODIES[sp === 'highlander' ? 0 : 1][1]);
  const hlOwn = own('highlander');
  const ayOwn = own('abyssal');
  const hlAsSea = runOnce(sc, 'highlander', BODIES[1][1]);
  out.push(`J2. 場面「${sc.name}」：山の民に海の身体の条件を渡した結果は、海の民が自分の身体の条件で通った結果と同じ ${ok(same(hlAsSea, ayOwn))}（自分の身体どうしで${same(hlOwn, ayOwn) ? '同じ' : '違う'}）`);
}

out.push(`不成立 ${bad}`);
console.log(out.join('\n'));
if (bad > 0) process.exitCode = 1;
