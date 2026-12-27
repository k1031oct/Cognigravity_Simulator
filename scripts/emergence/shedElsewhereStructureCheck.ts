/**
 * 構造確認（測定のみ。src は書き換えない）：濁りを吐こうとした浅瀬が結節で塞がっていれば、別の浅瀬を探す（2026-12-26 判断）
 *
 *   (a) 塞がった浅瀬で吐こうとして吐けないと、その場所を覚え、行き先が覚えのない場所になる（接触した相手が見えていても）
 *   (b) 行く先が空いているかは読まない：隣の浅瀬も塞がっていても空いていても、行き先は同じ
 *   (c) 濁りが線未満・覚えなし・帰還中なら、行き先は従来の決め方（覚えがない時と同じ）
 *   (d) 吐けた場所は覚えから消え、覚えのない浅瀬にいる間はそこに留まる。次の越境に出ると忘れる
 *   (e) 山の民・人間・反抗した海の民・伴侶のいる海の民は、覚えがあっても行き先が変わらない
 *   (f) 歩み：塞がった浅瀬に置いた1人が、別の場所へ歩いて着き、濁りが線を下回るまで吐く（世界の拍をそのまま進める）
 *   (g) (f) で吐けた場所も初めに塞いでおくと、そこも覚えてさらに次へ行く
 *
 * 個体と結節は状態を強制して置く（**実走の事例ではない**）。使い方: npx tsx scripts/emergence/shedElsewhereStructureCheck.ts [シード…]
 */
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import { computeEnvClocks, type SimulationWorldState } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { bodyTermsOf } from '../../src/models/BodyTerms';
import { decideOne, type JudgeTrace } from '../../src/models/OneJudgment';
import { homelandAtLevel, homelandX, nearestAtLevel, useGeography } from '../../src/models/Geography';
import { capacityPlaceOf, nodesAt, NODES_PER_PLACE } from '../../src/engine/PlaceCapacity';
import { departOnExcursion } from '../../src/models/SeaHomeward';
import { feltClimate } from '../../src/engine/space/Perception';
import { ABYSSAL_SHED_NOISE } from '../../src/data/worldConstants';
import { SeededRandom } from '../../src/utils/prng';

declare const process: { argv: string[]; exitCode?: number };
type P = { x: number; y: number };
const seeds = process.argv.slice(2).map(Number);
if (seeds.length === 0) seeds.push(1598, 1000, 1148);
let bad = 0;
const say = (name: string, ok: boolean, note: string): void => {
  if (!ok) bad++;
  console.log(`${ok ? '成立' : '【不成立】'} ${name}：${note}`);
};
const same = (p: P, q: P): boolean => Math.abs(p.x - q.x) < 1e-9 && Math.abs(p.y - q.y) < 1e-9;

for (const seed of seeds) {
  const engine = newEngine(seed);
  const st: SimulationWorldState = engine.getState();
  useGeography(seed);
  const M = st.scale.sizeM;
  const start = homelandAtLevel(homelandX(0.5), 0.5);
  const home = capacityPlaceOf(start.x, start.y);
  const fill = (p: P): void => {
    const place = capacityPlaceOf(p.x, p.y);
    while (nodesAt(st, place) < NODES_PER_PLACE) st.shiohakuNodes.push({ x: p.x, y: p.y, value: 1e6, origin: 'crystal', born: st.tick });
  };
  const make = (species: WorldAgent['species'], over: Partial<WorldAgent>): WorldAgent => {
    const a = new WorldAgent(st.nextId++, species, start.x, start.y, st, new SeededRandom(seed));
    Object.assign(a, { x: start.x, y: start.y, age: 1, energy: 90, satiety: 90, noise: 70, isRebel: false, cycleState: 'excursion', excursionStart: st.tick, partnerId: null, homeward: null, forage: null, bondWith: [], job: null, task: null, mission: null, genesis: 'climbed' });
    Object.assign(a, over);
    a.lastCyclePhase = 'high_tide';
    return a;
  };
  /** 潮は満ちたまま（潮の変わり目を起こさない）で、1拍の判断だけを通す */
  const decide = (a: WorldAgent, others: WorldAgent[] = []): { aim: P; stage: string } => {
    st.agents = [a, ...others] as typeof st.agents;
    st.agentGrid = null;
    const env = computeEnvClocks(st);
    const trace: JudgeTrace = { stage: '', ground: '' };
    const aim = decideOne({ agent: a, env, state: st, rng: new SeededRandom(seed), tide: 0.9, mist: feltClimate(a, env).mist, body: bodyTermsOf(a) }, trace);
    return { aim, stage: `${trace.stage}/${trace.ground}` };
  };
  const m = (p: P, q: P): string => `${(Math.hypot(p.x - q.x, p.y - q.y) * M).toFixed(0)} m`;
  const T = `シード${seed}`;
  const nodes0 = st.shiohakuNodes.slice();
  const reset = (): void => {
    st.shiohakuNodes = nodes0.slice();
    fill(start);
  };

  // (a)
  reset();
  const a = make('abyssal', {});
  const da = decide(a);
  say(`(a1) ${T} 塞がった浅瀬`, a.noise === 70 && a.shedBlockedTick === st.tick && a.fullShallows.join() === `${home}` && capacityPlaceOf(da.aim.x, da.aim.y) !== home, `濁り${a.noise}・覚え[${a.fullShallows}]・行き先の場所 ${capacityPlaceOf(da.aim.x, da.aim.y)}（${m(da.aim, a)}）・段「${da.stage}」・意図「${a.intent}」`);
  const mate = make('highlander', { cycleState: 'home', x: start.x + 20 / M });
  const withMate = make('abyssal', { bondWith: [{ id: mate.id, v: 5, t: st.tick, x: mate.x, y: mate.y, seen: st.tick }] });
  const dm = decide(withMate, [mate]);
  const calm = make('abyssal', { noise: 10, bondWith: [{ id: mate.id, v: 5, t: st.tick, x: mate.x, y: mate.y, seen: st.tick }] });
  const dc = decide(calm, [mate]);
  say(`(a2) ${T} 接触した相手が見えていても`, same(dm.aim, da.aim) && same(dc.aim, mate), `行き先は(a1)と同じ=${same(dm.aim, da.aim)}・濁り10の人は相手のもとへ=${same(dc.aim, mate)}`);

  // (b)
  fill(da.aim);
  fill(nearestAtLevel(a.x, a.y, 0.5, (x, y) => capacityPlaceOf(x, y) !== home));
  const db = decide(make('abyssal', {}));
  say(`(b) ${T} 行く先の空きは読まない`, same(db.aim, da.aim), `隣を塞いだ時の行き先が同じ=${same(db.aim, da.aim)}`);

  // (c)
  reset();
  const cases: [string, Partial<WorldAgent>][] = [
    ['濁りが線未満', { noise: ABYSSAL_SHED_NOISE - 1 }],
    ['帰還中', { homeward: { start: st.tick, reason: '潮が引いた', reached: -1, ate: 0, stranded: 0, gateOk: true, energyLine: false, startCls: '通常・伴侶なし' } as WorldAgent['homeward'] }],
    ['空腹', { satiety: 10 }],
  ];
  for (const [label, over] of cases) {
    const w = make('abyssal', { ...over, fullShallows: [home] });
    const o = make('abyssal', over);
    const dw = decide(w);
    const dn = decide(o);
    say(`(c) ${T} ${label}`, same(dw.aim, dn.aim) && dw.stage === dn.stage && w.intent === o.intent, `覚えの有無で行き先が同じ・段「${dw.stage}」・意図「${w.intent}」`);
  }

  // (d)
  st.shiohakuNodes = [];
  const d = make('abyssal', { fullShallows: [home, -1] });
  const dd = decide(d);
  const left = d.fullShallows.join();
  const shed = d.noise;
  departOnExcursion(d, st, '確認');
  say(`(d) ${T} 吐けた場所`, left === '-1' && shed === 62 && same(dd.aim, d) && d.fullShallows.length === 0, `濁り70→${shed}・覚え[${home},-1]→[${left}]・留まる=${same(dd.aim, d)}・次の越境に出た後の覚え ${d.fullShallows.length}`);

  // (e)
  reset();
  for (const [label, species, over] of [
    ['山の民', 'highlander', {}],
    ['人間', 'human', { cycleState: 'home' }],
    ['反抗した海の民', 'abyssal', { isRebel: true }],
    ['伴侶のいる海の民', 'abyssal', { partnerId: -1 }],
  ] as [string, WorldAgent['species'], Partial<WorldAgent>][]) {
    const w = make(species, over);
    w.fullShallows = [home];
    const o = make(species, over);
    Object.assign(o, { homeX: w.homeX, homeY: w.homeY, w: [...w.w], id: w.id });
    const dw = decide(w);
    const dn = decide(o);
    say(`(e) ${T} ${label}`, same(dw.aim, dn.aim) && dw.stage === dn.stage && w.shedBlockedTick < 0, `段「${dw.stage}」・行き先が同じ=${same(dw.aim, dn.aim)}`);
  }

  // (f)(g)：世界の拍をそのまま進める。本人だけを残し、始まりの場所の塞がりは毎拍保つ
  /** (f) で初めて吐けた所 */
  let shedAt: P = da.aim;
  for (const [label, chain] of [['(f)', false], ['(g)', true]] as const) {
    const e = newEngine(seed);
    const s2 = e.getState();
    useGeography(seed);
    const w = new WorldAgent(s2.nextId++, 'abyssal', start.x, start.y, s2, new SeededRandom(seed));
    const second = chain ? capacityPlaceOf(shedAt.x, shedAt.y) : -1;
    const keep = (): void => {
      for (const [p, place] of [[start, home], [shedAt, second]] as [P, number][]) while (place >= 0 && nodesAt(s2, place) < NODES_PER_PLACE) s2.shiohakuNodes.push({ x: p.x, y: p.y, value: 1e6, origin: 'crystal', born: s2.tick });
    };
    // 満潮まで待ってから置く（潮が引けば帰るので、満ちている間に終わるかを見る）
    let wait = 0;
    s2.agents.splice(0, s2.agents.length, w);
    const put = (): void => void Object.assign(w, { x: start.x, y: start.y, vx: 0, vy: 0, age: 1, energy: 90, satiety: 90, noise: 70, isRebel: false, cycleState: 'home', partnerId: null, homeward: null, bondWith: [], fullShallows: [], excursionUrge: 0, motion: null, detour: null });
    put();
    const phase0 = (): string | null => w.lastCyclePhase;
    while (wait < 400) {
      const was = phase0();
      stepBeat(e);
      s2.agents.splice(0, s2.agents.length, w);
      put();
      wait++;
      if (was === 'low_tide' && phase0() === 'high_tide') break;
    }
    put();
    departOnExcursion(w, s2, '確認');
    s2.shiohakuNodes = [];
    const path: string[] = [];
    let beats = 0;
    let done = 0;
    let far = 0;
    let blocked = 0;
    let shedAtSet = false;
    for (; beats < 60 && !done; ) {
      s2.agents.splice(0, s2.agents.length, w);
      keep();
      const at = capacityPlaceOf(w.x, w.y);
      if (path[path.length - 1] !== `${at}`) path.push(`${at}`);
      stepBeat(e);
      beats++;
      if (w.shedBlockedTick === s2.tick) blocked++;
      if (!chain && w.noise < 70 && !shedAtSet) {
        shedAt = { x: w.x, y: w.y };
        shedAtSet = true;
      }
      far = Math.max(far, Math.hypot(w.x - start.x, w.y - start.y) * M);
      if (w.noise < ABYSSAL_SHED_NOISE) done = beats;
      if (w.cycleState !== 'excursion' || w.homeward) break;
    }
    const memory = w.fullShallows;
    say(`${label} ${T} 歩み`, done > 0 && memory.includes(home) && (!chain || memory.length >= 2), `満潮まで${wait}拍待って置いた・${beats}拍・吐けなかった拍 ${blocked}・通った場所 ${path.join('→')}・いちばん離れた ${far.toFixed(0)} m・濁り${w.noise.toFixed(1)}・覚え[${memory}]・意図「${w.intent}」${w.homeward ? `・帰還「${w.homeward.reason}」` : ''}`);
  }
}
console.log(bad === 0 ? 'すべて成立' : `不成立 ${bad}`);
if (bad > 0) process.exitCode = 1;
