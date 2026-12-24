/**
 * 構造確認（2026-12-20 判断1・案1／判断2）：母語は大人の線でいちばん高い言葉に定着し、習熟のある言葉が1つもない未定着の子は話さない。
 * 強制状態（世界の歩みから生まれた状態ではない）。値の調整・判断への配線はない。
 *
 *  T0. ソース：大人の線の定着が読むのは本人の年齢・寿命・育ちの記録・本人の習熟（highestSkillLang）だけ。話し手になる経路に speaksNoWords の止めがある
 *  T1. 大人の線の前は（実用水準に届かなければ）定着しない。線に達したティックに、いちばん高い言葉で定着する（並べば最後に聞いた方）。海・山の民の言葉も塞がない
 *  T2. 線の時点で習熟すべて0の子は定着しない・言葉で話さない（会話・交渉・語り）。骨笛は止めない。後で習熟が付いた時に定着する
 *  T3. 習熟のある未定着の子は、いちばん高い言葉で話す
 *  T4. 判断材料は本人の蓄積だけ：同じ習熟の子は、親・周りの人の言葉が違っても同じ言葉に定着する
 *  T5. 第一世代（生まれずに現れた人）の母語は動かない
 *
 * 使い方: npx tsx scripts/emergence/tongueSettleStructureCheck.ts
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { setMechanisms } from '../../src/engine/Mechanisms';
import { WorldAgent } from '../../src/models/WorldAgent';
import { agentsChanged, computeEnvClocks } from '../../src/models/WorldState';
import { beginReactions } from '../../src/engine/ReactionMove';
import { newPacket, utter } from '../../src/engine/InformationPropagation';
import { tradeUnderstood } from '../../src/engine/Languages';
import { tellWantAround } from '../../src/engine/JobDemand';
import { processUpbringing } from '../../src/engine/Upbringing';
import { crossSpeciesFidelity } from '../../src/models/SpeciesSociety';
import { understanding, spokenLang, speaksNoWords, type LangId } from '../../src/models/LanguageTypes';
import { FERTILE_START_RATIO } from '../../src/data/worldConstants';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { runBeats } from '../timescale/clock';

declare const process: { exitCode?: number };

setMechanisms({ trust: true, returns: true, expectation: true, gridMinAgents: null });
const engine = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), 1000);
const state = engine.getState();
runBeats(engine, 5);
const rng = new SeededRandom(7);
const out: string[] = [];
let bad = 0;
const ok = (c: boolean): string => {
  if (!c) bad++;
  return c ? '成立' : '【不成立】';
};
const src = (f: string): string => readFileSync(f, 'utf8').replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const m = metersToNorm(state.scale, 1);
const O = { x: 0.4, y: 0.5 };
state.space.running = false;
state.threats = [];
const cnt = (k: string): number => state.familyMeter.counts['育ち:' + k] ?? 0;

const prep = (x: WorldAgent, dxM: number, dyM = 0): WorldAgent => {
  x.x = O.x + dxM * m;
  x.y = O.y + dyM * m;
  x.homeX = x.x;
  x.homeY = x.y;
  x.energy = 80;
  x.satiety = 80;
  x.noise = 0;
  x.etherealness = 0;
  x.saltLevel = 0;
  x.isRebel = false;
  x.job = null;
  x.task = null;
  x.hasWeapon = false;
  x.isMute = false;
  x.partnerId = null;
  x.cooldown = 0;
  x.gestationTimer = 0;
  x.contacts = [];
  x.vx = 0;
  x.vy = 0;
  x.spatial.mist = 0;
  x.spatial.seen.clear();
  x.homeward = null;
  x.forage = null;
  x.scaleFactor = 1;
  x.partnerStrain = 0;
  (x.spatial as { trapped: unknown }).trapped = null;
  return x;
};
const human = (dxM: number, sex: 'male' | 'female', tongue: LangId, w4: number): WorldAgent => {
  const a = new WorldAgent(state.nextId++, 'human', O.x + dxM * m, O.y, state, rng);
  prep(a, dxM);
  a.sex = sex;
  a.age = Math.floor(a.maxAge * 0.3);
  a.tongue = tongue;
  a.tongueSettled = true;
  a.w = [0, 0, 0, w4];
  a.motherId = -1;
  a.fatherId = -1;
  return a;
};
const setWorld = (list: WorldAgent[]): void => {
  state.agents = list;
  agentsChanged(state);
  state.agentGrid = null;
  beginReactions(state);
};
const born = (mom: WorldAgent, dad: WorldAgent): WorldAgent => {
  const kid = new WorldAgent(state.nextId++, 'human', mom.x, mom.y, state, rng, mom, dad);
  prep(kid, (mom.x - O.x) / m, (mom.y - O.y) / m);
  kid.age = 1;
  return kid;
};
const lineAge = (k: WorldAgent): number => Math.ceil(k.maxAge * FERTILE_START_RATIO);
const speakOn = (s: WorldAgent, ch: 'voice' | 'bone_flute' = 'voice'): WorldAgent[] => utter(state, computeEnvClocks(state), s, newPacket(state, 'vein', 0, s.x, s.y, '潮珀鉱脈', s.id), 1, ch);
const kidWith = (skills: number[], heard: number[] = [-9999, -9999, -9999, -9999, -9999], momL: LangId = 2, dadL: LangId = 2): WorldAgent => {
  const mom = human(0, 'female', momL, 0);
  const dad = human(3, 'male', dadL, 0);
  setWorld([mom, dad]);
  const k = born(mom, dad);
  k.langSkill = [...skills];
  k.langHeard = [...heard];
  return k;
};
const fmt = (v: readonly number[]): string => `[${v.map((x) => x.toFixed(3)).join(', ')}]`;

// T0. ソース
{
  const up = src('src/engine/Upbringing.ts');
  const body = up.slice(up.indexOf('function settleTongueAtAdultLine'), up.indexOf('export function processUpbringing'));
  const reads = ['state.agents', 'motherId', 'fatherId', 'partnerId', 'langOf(', 'spatial', 'langInputs', 'Math.random'].filter((w) => body.includes(w));
  out.push(`T0a. 大人の線の定着（Upbringing.settleTongueAtAdultLine）が読む他人・世界の欄：${JSON.stringify(reads)}（空＝本人の年齢・寿命・育ちの記録・highestSkillLang だけ） ${ok(reads.length === 0 && body.includes('highestSkillLang(a)') && body.includes('FERTILE_START_RATIO'))}`);
  const guards: [string, string][] = [
    ['src/engine/InformationPropagation.ts', 'utter'],
    ['src/engine/JobDemand.ts', 'tellWantAround'],
    ['src/engine/space/WayTelling.ts', 'askTheWay'],
    ['src/engine/Skills.ts', 'learnTrade'],
    ['src/engine/Languages.ts', 'tradeUnderstood'],
    ['src/engine/RecordedMedia.ts', 'canWrite'],
    ['src/models/SpeciesSociety.ts', 'crossSpeciesFidelity'],
  ];
  const miss = guards.filter(([f, fn]) => {
    const s = src(f);
    const i = s.indexOf(`function ${fn}(`);
    if (i < 0) return true;
    const next = s.indexOf('\nexport function', i + 10);
    return !s.slice(i, next < 0 ? undefined : next).includes('speaksNoWords(');
  });
  out.push(`T0b. 話し手になる経路の speaksNoWords の止め（${guards.map(([, fn]) => fn).join('・')}）：止めのない所 ${JSON.stringify(miss.map(([, fn]) => fn))} ${ok(miss.length === 0)}`);
}

// T1. 大人の線でいちばん高い言葉に定着
{
  const k = kidWith([0, 0.03, 0.05, 0, 0]);
  setWorld([k]);
  k.age = lineAge(k) - 1;
  processUpbringing(state);
  const before = k.tongueSettled;
  k.age = lineAge(k);
  processUpbringing(state);
  const u = k.upbringing!;
  out.push(`T1a. 習熟 ${fmt(k.langSkill)} の子：線の1つ前で定着=${before}、線（年齢 ${k.age}）で定着=${k.tongueSettled}・母語=${k.tongue}（独自2）・道=${u.tongueSettleRoute}・理解 直前 ${u.tongueUnderstandingBefore.toFixed(3)}→直後 ${u.tongueUnderstandingAfter}、隣の言葉（山寄り1）の理解=${understanding(k, 1).toFixed(4)} ${ok(!before && k.tongueSettled && k.tongue === 2 && u.tongueSettleRoute === '大人の線' && u.tongueUnderstandingAfter === 1)}`);
  const t = kidWith([0, 0.04, 0, 0.04, 0], [-9999, 10, -9999, 20, -9999]);
  setWorld([t]);
  t.age = lineAge(t);
  processUpbringing(state);
  out.push(`T1b. 同点（山寄り1・海寄り3 とも 0.04、海寄りを後に聞いた）の子：母語=${t.tongue}（3） ${ok(t.tongueSettled && t.tongue === 3)}`);
  const s = kidWith([0.02, 0, 0.01, 0, 0.06]);
  setWorld([s]);
  s.age = lineAge(s);
  processUpbringing(state);
  out.push(`T1c. いちばん高いのが海の民の言葉（4）の人間の子：母語=${s.tongue}（4。経路は塞いでいない） ${ok(s.tongueSettled && s.tongue === 4)}`);
}

// T2. 習熟すべて0の子
{
  const k = kidWith([0, 0, 0, 0, 0]);
  const L = human(5, 'male', 1, 0);
  setWorld([k, L]);
  k.age = lineAge(k);
  const z0 = cnt('母語:大人の線で習熟すべて0（その時は定着しない）');
  processUpbringing(state);
  processUpbringing(state);
  const settledAtLine = k.tongueSettled;
  out.push(`T2a. 線の時点で習熟すべて0の子：定着=${settledAtLine}、tongueZeroAtLine=${k.upbringing!.tongueZeroAtLine}、欄 +${cnt('母語:大人の線で習熟すべて0（その時は定着しない）') - z0}（2ティック見ても1度）、speaksNoWords=${speaksNoWords(k)} ${ok(!settledAtLine && k.upbringing!.tongueZeroAtLine && cnt('母語:大人の線で習熟すべて0（その時は定着しない）') - z0 === 1 && speaksNoWords(k))}`);
  const u0 = state.infoStats.utterances;
  const l0 = [...L.langSkill];
  const heard = speakOn(k, 'voice');
  out.push(`T2b. その子が声で話す番：聞き取れた人 ${heard.length}、発話の数 +${state.infoStats.utterances - u0}、聞き手（山寄り1）の習熟 ${fmt(l0)}→${fmt(L.langSkill)}、「発話:習熟0の子が話した」=${cnt('発話:習熟0の子が話した')}・「既定値の言葉で話した」=${cnt('発話:既定値の言葉で話した')} ${ok(heard.length === 0 && state.infoStats.utterances === u0 && L.langSkill.every((v, i) => v === l0[i]) && cnt('発話:既定値の言葉で話した') === 0)}`);
  const u1 = state.infoStats.utterances;
  speakOn(k, 'bone_flute');
  out.push(`T2c. その子の骨笛（言葉ではない）：発話の数 +${state.infoStats.utterances - u1}（止めない） ${ok(state.infoStats.utterances - u1 === 1)}`);
  const ask0 = Object.entries(state.familyMeter.counts).filter(([x]) => x.startsWith('育ち:発話:習熟のある言葉がない未定着の子が不足を尋ねる番')).reduce((a, [, v]) => a + v, 0);
  tellWantAround(state, k, 'food', 1, '構造確認', metersToNorm(state.scale, 50));
  const ask1 = Object.entries(state.familyMeter.counts).filter(([x]) => x.startsWith('育ち:発話:習熟のある言葉がない未定着の子が不足を尋ねる番')).reduce((a, [, v]) => a + v, 0);
  const fid = crossSpeciesFidelity(k, L);
  const sl0 = [...L.langSkill];
  tradeUnderstood(state, k, L);
  out.push(`T2d. 不足を尋ねる：止めの欄 +${ask1 - ask0}。概念・学びの語りの届き（crossSpeciesFidelity）=${fid}。交渉：相手（山寄り1）がこの子の言葉を聞いて覚えた=${L.langSkill.some((v, i) => v !== sl0[i])}、この子は相手の言葉を聞いた（山寄り1の習熟 ${k.langSkill[1].toFixed(4)}） ${ok(ask1 - ask0 === 1 && fid === 0 && L.langSkill.every((v, i) => v === sl0[i]) && k.langSkill[1] > 0)}`);
  // 交渉で聞いた分の習熟が付いた → 次の processUpbringing で定着（線の後）
  processUpbringing(state);
  out.push(`T2e. 線の後に習熟が付いた子（交渉で山寄り1を聞いた）：次の processUpbringing で定着=${k.tongueSettled}・母語=${k.tongue}・道=${k.upbringing!.tongueSettleRoute}・理解 直前 ${k.upbringing!.tongueUnderstandingBefore.toFixed(4)}→直後 ${k.upbringing!.tongueUnderstandingAfter} ${ok(k.tongueSettled && k.tongue === 1 && k.upbringing!.tongueSettleRoute === '大人の線の後（習熟が付いた時）')}`);
  const y = kidWith([0, 0, 0, 0, 0]);
  setWorld([y, L]);
  y.age = 10;
  const yu = state.infoStats.utterances;
  speakOn(y);
  out.push(`T2f. 大人の線の前の習熟0の子も同じ（声で話す番：発話の数 +${state.infoStats.utterances - yu}） ${ok(state.infoStats.utterances === yu)}`);
}

// T3. 習熟のある未定着の子はいちばん高い言葉で話す
{
  const k = kidWith([0, 0.01, 0.07, 0, 0.03]);
  const L = human(5, 'male', 1, 0);
  setWorld([k, L]);
  k.age = 10;
  const c0 = cnt('発話:習熟のある未定着の子が話した:独自');
  const l2 = L.langSkill[2];
  speakOn(k);
  out.push(`T3a. 習熟 ${fmt(k.langSkill)} の未定着の子：話す言葉=${spokenLang(k)}（2）、聞き手（山寄り1）の独自の習熟 ${l2.toFixed(4)}→${L.langSkill[2].toFixed(4)}、欄 +${cnt('発話:習熟のある未定着の子が話した:独自') - c0} ${ok(spokenLang(k) === 2 && L.langSkill[2] > l2 && cnt('発話:習熟のある未定着の子が話した:独自') - c0 === 1)}`);
}

// T4. 判断材料は本人の蓄積だけ
{
  const skills = [0.01, 0.02, 0, 0.035, 0];
  const a = kidWith(skills, undefined, 1, 1);
  const b = kidWith(skills, undefined, 3, 2);
  const crowd = [human(4, 'male', 2, 0), human(6, 'female', 2, 0), human(8, 'male', 2, 0)];
  setWorld([a, b, ...crowd]);
  a.age = lineAge(a);
  b.age = lineAge(b);
  processUpbringing(state);
  out.push(`T4a. 同じ習熟 ${fmt(skills)} の子2人（親の言葉 1・1 と 3・2、そばに独自2の大人3人）：母語 ${a.tongue}・${b.tongue}（どちらも 3） ${ok(a.tongue === 3 && b.tongue === 3)}`);
}

// T5. 第一世代は動かない
{
  const g = new WorldAgent(state.nextId++, 'human', O.x, O.y, state, rng);
  const t0 = g.tongue;
  g.langSkill = [0.5, 0, 0, 0, 0.6];
  g.age = Math.ceil(g.maxAge * FERTILE_START_RATIO) + 5;
  setWorld([g]);
  processUpbringing(state);
  out.push(`T5a. 第一世代（両親なし）：tongueSettled=${g.tongueSettled}、upbringing=${g.upbringing}、大人の線の後に習熟を持たせて processUpbringing：母語 ${t0}→${g.tongue} ${ok(g.tongueSettled && g.upbringing === null && g.tongue === t0)}`);
}

for (const l of out) console.log(l);
console.log('');
console.log(bad === 0 ? '全項目 成立' : `不成立 ${bad} 件`);
if (bad > 0) process.exitCode = 1;
