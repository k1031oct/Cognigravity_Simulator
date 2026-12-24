/**
 * 出生後の育ち（2026-12-20。設計判断項目8：出生時の w4・母語の初期仕様を、出生後の蓄積で決まる形へ）の構造確認。
 * **実走の事例ではない**（位置・霧・言語・W・推量・年齢を強制する）。
 * 実際の関数（WorldAgent の constructor、utter（InformationPropagation）、processLanguages・hearLanguage（Languages）、
 * noteContact（Relations）、applyAgentInteractionsAndMovement（AgentInteraction）、processUpbringing（Upbringing））を通し、ソースも検査する。
 * 使い方: npx tsx scripts/emergence/upbringingStructureCheck.ts
 *  U0. ソース：出生時に他人の w[3] を読む式・親の言葉を母語へ入れる式がない。習熟を伸ばす入口は既存の三つ（会話・記録・その日の身内）だけ
 *  U1. 出生直後：w4 は中立 0（親・周りの人の w4 に関わらない）、母語は未定着、習熟0、どの言葉も理解0。親の言葉は複製されない
 *  U2. 母語の蓄積は知覚した分だけ：その日に見た母の言葉は伸び、見ていない父の言葉は伸びない。声の届く所の話し手の言葉は伸び、届かない所では伸びない
 *  U3. 母語の定着：大人の線でいちばん高い言葉が母語になる（2026-12-20 判断1・案1。U3a）。大人の線の前に実用水準に達した言葉はその時に母語になる（U3b・U3c。
 *      子の年齢は born の 1 のまま）。母の言葉だけを聞いた子＝母の言葉。親でない人の言葉だけを聞いた子＝その人の言葉
 *  U4. w4 の蓄積は知覚した相手からだけ：知覚していない話し手・霧で知覚できない送り手からは w4 は動かない。知覚した送り手（推量あり）からは動く
 *  U5. 形成の決まり：大人の線（FERTILE_START_RATIO）で、蓄積があれば「決まった」、なければ「未形成（中立0）」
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
import { applyAgentInteractionsAndMovement } from '../../src/models/AgentInteraction';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { beginReactions } from '../../src/engine/ReactionMove';
import { newPacket, utter } from '../../src/engine/InformationPropagation';
import { processLanguages } from '../../src/engine/Languages';
import { noteContact } from '../../src/engine/Relations';
import { speechCue } from '../../src/engine/WInference';
import { processUpbringing } from '../../src/engine/Upbringing';
import { understanding, PRACTICAL_UNDERSTANDING, type LangId } from '../../src/models/LanguageTypes';
import { FOOD_DAY_TICKS } from '../../src/data/ecologyAndIndustries';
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
const sumPrefix = (p: string): number => Object.entries(state.familyMeter.counts).filter(([k]) => k.startsWith('育ち:' + p)).reduce((s, [, v]) => s + v, 0);
const fmt = (v: readonly number[]): string => `[${v.map((x) => x.toFixed(4)).join(', ')}]`;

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
const seeNow = (a: WorldAgent, o: WorldAgent): void => {
  a.spatial.seen.set(o.id, { key: o.id, kind: 'person', x: o.x, y: o.y, tick: state.tick, load: false, clothed: false, unsure: false, wrong: false } as never);
};
const speak = (s: WorldAgent): void => {
  const p = newPacket(state, 'vein', 0, s.x, s.y, '潮珀鉱脈', s.id);
  utter(state, computeEnvClocks(state), s, p, 1, 'voice');
};

// U0. ソース
{
  const wa = src('src/models/WorldAgent.ts');
  const lg = src('src/engine/Languages.ts');
  const noOtherW4 = !/nb\.w\[3\]/.test(wa);
  const tongueCalls = wa.match(/motherTongue\([^)]*\)/g) ?? [];
  const noParentTongue = tongueCalls.every((c) => /null, null\)$/.test(c));
  out.push(`U0a. WorldAgent の constructor：他人の w[3] を読む式=${!noOtherW4}、motherTongue の呼び出し=${JSON.stringify(tongueCalls)}（親を渡さない＝第一世代だけ） ${ok(noOtherW4 && noParentTongue && tongueCalls.length > 0)}`);
  const bornBranch = /if \(species === 'human' && parentA && parentB\) \{\s*this\.tongueSettled = false;/.test(wa);
  const w3zero = /const w3 = 0;/.test(wa) && /born && i === 3 \? v :/.test(wa);
  out.push(`U0b. 出生した人間の子は tongueSettled=false で生まれる=${bornBranch}、w4 は 0 で個体のずれ（種族の幅）を掛けない=${w3zero} ${ok(bornBranch && w3zero)}`);
  const gainCalls = (lg.match(/gain\(state, a, [^;]*\);/g) ?? []).length;
  const settle = /if \(a\.langSkill\[lang\] >= PRACTICAL_UNDERSTANDING && a\.age \/ Math\.max\(1, a\.maxAge\) < FERTILE_START_RATIO\) settleTongue\(state, a, lang, '実用水準（大人の線の前）'\);/.test(lg);
  // 習熟を伸ばす入口：hearLanguage（会話・記録から）と processLanguages の身内（その日に見た）だけ
  const hearers = ['src/engine/InformationPropagation.ts', 'src/engine/RecordedMedia.ts'].map((f) => (src(f).match(/hearLanguage\(/g) ?? []).length);
  out.push(`U0c. Languages：gain の呼び出し ${gainCalls} か所（hearLanguage と同居の身内）、未定着の子の大人の線の前の定着は実用水準で settleTongue=${settle}、hearLanguage の呼び出し（会話 ${hearers[0]}・記録 ${hearers[1]}） ${ok(gainCalls === 2 && settle && hearers[0] >= 1 && hearers[1] >= 1)}`);
}

// U1. 出生直後
{
  const mom = human(0, 'female', 1, 0.9);
  const dad = human(3, 'male', 3, 0.9);
  const near = human(20, 'male', 2, -0.8);
  const mom2 = human(0, 'female', 3, -0.9);
  const dad2 = human(3, 'male', 1, -0.9);
  setWorld([mom, dad, near]);
  // 第一世代（human()）の作成は母語別の数を動かすので、出生の直前・直後だけを比べる
  const births0 = [...state.languages.births];
  const b0 = cnt('w4:形成が決まった（大人の線で蓄積1件以上）');
  const kid = born(mom, dad);
  setWorld([mom2, dad2]);
  const kid2 = born(mom2, dad2);
  const zeroUnd = ([0, 1, 2, 3, 4] as LangId[]).every((l) => understanding(kid, l) === 0);
  out.push(`U1a. 両親 w4=0.9・そばの人 w4=-0.8 の子の w4=${kid.w[3]}、両親 w4=-0.9 の子の w4=${kid2.w[3]}（どちらも 0） ${ok(kid.w[3] === 0 && kid2.w[3] === 0)}`);
  out.push(`U1b. 母語の定着=${kid.tongueSettled}、習熟=${fmt(kid.langSkill)}、どの言葉も理解0=${zeroUnd}（母の言葉1・父の言葉3も） ${ok(kid.tongueSettled === false && kid.langSkill.every((x) => x === 0) && zeroUnd)}`);
  out.push(`U1c. 出生で母語別の数（languages.births）が動かない：${JSON.stringify(births0)} → ${JSON.stringify(state.languages.births)}、両親の w4 は 0.9/0.9 のまま=${mom.w[3]}/${dad.w[3]}、育ちの記録=${!!kid.upbringing}、形成済みの数は動かない ${ok(JSON.stringify(births0) === JSON.stringify(state.languages.births) && mom.w[3] === 0.9 && !!kid.upbringing && cnt('w4:形成が決まった（大人の線で蓄積1件以上）') === b0)}`);
  out.push(`U1d. （参考）未定着の子の tongue の欄は既定値 ${kid.tongue}（WorldAgent の欄の初期値。親・種族・場所からは計算していない。判断は tongueSettled=false の間この欄を母語として読まない）`);
}

// U2. 母語の蓄積は知覚した分だけ
{
  const mom = human(0, 'female', 1, 0);
  const dad = human(3, 'male', 3, 0);
  setWorld([mom, dad]);
  const kid = born(mom, dad);
  setWorld([mom, dad, kid]);
  kid.age = FOOD_DAY_TICKS * 2; // 本人の1生活日の区切り
  seeNow(kid, mom); // その日に母を見た（父は見ていない）
  const in0 = sumPrefix('母語:蓄積:その日に一緒にいた身内:');
  processLanguages(state);
  const d = sumPrefix('母語:蓄積:その日に一緒にいた身内:') - in0;
  out.push(`U2a. その日に母だけを見た子：母の言葉(1)の習熟=${kid.langSkill[1].toFixed(4)}、父の言葉(3)=${kid.langSkill[3]}、蓄積の欄 +${d}（母:山寄り ${cnt('母語:蓄積:その日に一緒にいた身内:母:山寄り')}） ${ok(kid.langSkill[1] > 0 && kid.langSkill[3] === 0 && d === 1)}`);
  // 声の届く所・届かない所
  const s = human(5, 'male', 2, 0);
  const far = human(2000, 'male', 0, 0);
  setWorld([s, far, kid]);
  const before = [...kid.langSkill];
  speak(s);
  const after1 = [...kid.langSkill];
  speak(far);
  out.push(`U2b. 5m の話し手（独自の言葉2。子が知覚=${perceivesPerson(state, kid, s)}）が語る：独自の習熟 ${before[2].toFixed(4)}→${after1[2].toFixed(4)}。2000m の話し手（言葉0。子が知覚=${perceivesPerson(state, kid, far)}）が語る：言葉0の習熟 ${after1[0]}→${kid.langSkill[0]} ${ok(after1[2] > before[2] && kid.langSkill[0] === after1[0] && !perceivesPerson(state, kid, far))}`);
}

// U3. 母語の定着
{
  const mom = human(0, 'female', 1, 0);
  const dad = human(3, 'male', 3, 0);
  setWorld([mom, dad]);
  const kid = born(mom, dad);
  setWorld([mom, dad, kid]);
  let days = 0;
  while (kid.tongueSettled === false && days < 500) {
    days++;
    kid.age = FOOD_DAY_TICKS * (days + 1);
    seeNow(kid, mom);
    processLanguages(state);
    processUpbringing(state);
  }
  out.push(`U3a. 母だけを毎日見た子（本人の1生活日ごとに processLanguages と processUpbringing。2026-12-20 案1）：${days} 日目の区切りで定着=${kid.tongueSettled}（年齢 ${kid.age}／大人の線の年齢 ${Math.ceil(kid.maxAge * FERTILE_START_RATIO)}、道=${kid.upbringing!.tongueSettleRoute}）、母語=${kid.tongue}（母の言葉1）、母の言葉の習熟=${kid.langSkill[1].toFixed(4)}（実用水準 ${PRACTICAL_UNDERSTANDING}）、父の言葉の習熟=${kid.langSkill[3]}、定着後の母の言葉の理解=${understanding(kid, 1)} ${ok(kid.tongueSettled && kid.tongue === 1 && kid.langSkill[3] === 0 && understanding(kid, 1) === 1)}`);
  // 親でない人の言葉だけを聞いた子：親の言葉(1・3)ではなく、聞いた言葉(2)が母語になる
  const mom2 = human(0, 'female', 1, 0);
  const dad2 = human(3, 'male', 3, 0);
  setWorld([mom2, dad2]);
  const kid2 = born(mom2, dad2);
  const s = human(5, 'male', 2, 0);
  setWorld([s, kid2]);
  let n = 0;
  while (kid2.tongueSettled === false && n < 5000) {
    n++;
    speak(s);
  }
  const shifted0 = cnt('母語:定着した言葉が生きている親の話す言葉のどれとも違う');
  out.push(`U3b. 親（1・3）は世界にいず、5m の独自の言葉(2)の話し手だけを聞いた子：${n} 回の語りで定着=${kid2.tongueSettled}、母語=${kid2.tongue}、習熟=${fmt(kid2.langSkill)}（定着時に親は世界にいない：${cnt('母語:定着した時に親が世界にいない（比べない）')} 件） ${ok(kid2.tongueSettled && kid2.tongue === 2 && kid2.langSkill[1] === 0 && kid2.langSkill[3] === 0)}`);
  // 親が生きていても、聞いた言葉が親と違えばその言葉
  const mom3 = human(0, 'female', 1, 0);
  const dad3 = human(3, 'male', 3, 0);
  setWorld([mom3, dad3]);
  const kid3 = born(mom3, dad3);
  mom3.x = O.x + 5000 * m; // 親は世界にいるが、子からは知覚できない遠くにいる
  dad3.x = O.x + 5200 * m;
  const s3 = human(5, 'male', 2, 0);
  setWorld([mom3, dad3, s3, kid3]);
  n = 0;
  while (kid3.tongueSettled === false && n < 5000) {
    n++;
    speak(s3);
  }
  out.push(`U3c. 親（1・3）は世界にいるが子から知覚できない遠く（母を知覚=${perceivesPerson(state, kid3, mom3)}）、そばの独自の話し手だけを聞いた子：定着=${kid3.tongueSettled}、母語=${kid3.tongue}、親の言葉の習熟 1:${kid3.langSkill[1]}・3:${kid3.langSkill[3]}、「親の話す言葉のどれとも違う」+${cnt('母語:定着した言葉が生きている親の話す言葉のどれとも違う') - shifted0} ${ok(kid3.tongueSettled && kid3.tongue === 2 && kid3.langSkill[1] === 0 && kid3.langSkill[3] === 0)}`);
}

// U4. w4 の蓄積は知覚した相手からだけ
{
  const mom = human(0, 'female', 2, 0.9);
  const dad = human(3, 'male', 2, 0.9);
  setWorld([mom, dad]);
  const kid = born(mom, dad);
  const S = human(5, 'male', 2, 0.8);
  S.job = 'mercenary';
  setWorld([S, kid]);
  // 知覚していない話し手（推量なし）からの接触：w4 は動かない
  noteContact(state, kid, S.id, speechCue('vein', 'voice'), 'talk', true, 1, false);
  out.push(`U4a. 知覚していない話し手からの接触（noteContact・perceived=偽、手がかりあり）：子の推量=${!!kid.contacts.find((c) => c.fromId === S.id)?.guessW}、子の w4=${kid.w[3]} ${ok(kid.w[3] === 0 && !kid.contacts.find((c) => c.fromId === S.id)?.guessW)}`);
  // 霧で知覚できない送り手（推量を持たせても）：伝播で w4 は動かない
  prep(kid, 115);
  prep(S, 0);
  S.job = 'mercenary';
  kid.contacts = [{ fromId: S.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [0.3, 0.3, 0.3, 0.6] }];
  S.spatial.mist = 1;
  kid.spatial.mist = 1;
  setWorld([S, kid]);
  const seenFog = perceivesPerson(state, kid, S);
  const in0 = sumPrefix('w4:蓄積:そばで知覚した人の言動（W の伝播）');
  applyAgentInteractionsAndMovement(S, { x: S.x, y: S.y }, { ...computeEnvClocks(state), mistLevel: 1 }, state, rng);
  out.push(`U4b. 濃い霧・115m（子が送り手を知覚=${seenFog}、推量あり）：子の w4=${kid.w[3]}、伝播の蓄積の欄 +${sumPrefix('w4:蓄積:そばで知覚した人の言動（W の伝播）') - in0} ${ok(!seenFog && kid.w[3] === 0)}`);
  // 晴れ・20m で知覚した送り手（推量あり）：w4 が推量の側へ動き、蓄積に数えられる
  prep(kid, 20);
  prep(S, 0);
  S.job = 'mercenary';
  kid.contacts = [{ fromId: S.id, s: 0.5, pull: 0, push: 0, influence: 0, strength: 1, refreshed: state.tick, via: 'talk', guessW: [0.3, 0.3, 0.3, 0.6] }];
  setWorld([S, kid]);
  const seen = perceivesPerson(state, kid, S);
  const i1 = sumPrefix('w4:蓄積:そばで知覚した人の言動（W の伝播）');
  applyAgentInteractionsAndMovement(S, { x: S.x, y: S.y }, computeEnvClocks(state), state, rng);
  const g = kid.contacts.find((c) => c.fromId === S.id)?.guessW;
  out.push(`U4c. 晴れ・20m（子が送り手を知覚=${seen}）：子の w4 0→${kid.w[3].toFixed(6)}（子の推量の w4=${g ? g[3].toFixed(4) : 'なし'}、送り手の本物の w4=0.8。寄るか離れるかは既存の非対称の重みの符号）、伝播の蓄積の欄 +${sumPrefix('w4:蓄積:そばで知覚した人の言動（W の伝播）') - i1}（その他の人 ${cnt('w4:蓄積:そばで知覚した人の言動（W の伝播）:その他の人')}） ${ok(seen && kid.w[3] !== 0 && sumPrefix('w4:蓄積:そばで知覚した人の言動（W の伝播）') - i1 === 1)}`);
}

// U5. 形成の決まり（大人の線）
{
  const mom = human(0, 'female', 2, 0);
  const dad = human(3, 'male', 2, 0);
  setWorld([mom, dad]);
  const kidA = born(mom, dad);
  const kidB = born(mom, dad);
  kidA.w[3] = 0.05; // 経路を数えていない変化（本人の暮らしなど）を強制
  setWorld([kidA, kidB]);
  const f0 = cnt('w4:形成が決まった（大人の線で蓄積1件以上）');
  const u0 = cnt('w4:大人の線で蓄積0（中立0のまま。未形成）');
  kidA.age = Math.ceil(kidA.maxAge * FERTILE_START_RATIO) - 1;
  kidB.age = Math.ceil(kidB.maxAge * FERTILE_START_RATIO) - 1;
  processUpbringing(state);
  const beforeAdult = kidA.upbringing!.w4FormedTick < 0 && !kidB.upbringing!.w4Unformed;
  kidA.age = Math.ceil(kidA.maxAge * FERTILE_START_RATIO);
  kidB.age = Math.ceil(kidB.maxAge * FERTILE_START_RATIO);
  processUpbringing(state);
  out.push(`U5a. 大人の線の前は決まらない=${beforeAdult}。線に達した時：蓄積のある子は決まった（w4=${kidA.upbringing!.w4AtFormed}、未分離の日 ${kidA.upbringing!.w4OtherDays}）、蓄積0の子は未形成（w4=${kidB.w[3]}）。欄 +${cnt('w4:形成が決まった（大人の線で蓄積1件以上）') - f0}／+${cnt('w4:大人の線で蓄積0（中立0のまま。未形成）') - u0} ${ok(beforeAdult && kidA.upbringing!.w4FormedTick >= 0 && kidB.upbringing!.w4Unformed && kidB.w[3] === 0)}`);
}

for (const l of out) console.log(l);
console.log('');
console.log(bad === 0 ? '全項目 成立' : `不成立 ${bad} 件`);
if (bad > 0) process.exitCode = 1;
