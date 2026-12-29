/**
 * 介入の判断6件の実走の数え上げ（合否は評価しない。src の振る舞いには触らない）。
 *
 * 使い方: npx tsx scripts/intervention/checkSix.ts <lang|body|humans|place|read|digpath|preach> <シード> [投入の拍=100] [続ける拍=300] [方針=recorder] [lang の相手=highlander|abyssal]
 *   lang   人の輪の中に立ち、4拍おきに語りながら民の会話を聞く。言葉の習熟・理解と、語りの通じ方を20拍ごとに出す
 *   body   脅威のそばで戦い、体力・傷・休んだ後の戻り方を拍ごとに出す。同じ場所の民の体力も並べる。歩いた分の疲れも出す
 *   humans 人間のいる場面（検査が人間の大人を集落に置いた、強制した状態）で、手渡し・助けを呼ぶ・語る・締め出しの各行いを通す
 *   place  投入を頼んだ場所と、実際に立った場所
 *   read   記録を書き、読める所（3m）へ民を1人だけ4拍立たせて（強制した状態）元の場所へ戻し、読んだ後に人づてで広がるかを見る
 *   preach 手動にしない伝道者を、検査が置いた人間12人のそばへ投入し、方針の語りの拍（tick%240＝23）の前後で、聞き取った人と、その人たちの W・記憶を見る
 *   digpath 同じ世界を2つ進め、片方だけで掘り、世界の状態のどの部分がいつ違い始めたかを順に出す
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { insertPlayer, insertionPoint, moveManual, placeManual, setManual } from '../../src/engine/PlayerCharacters';
import { orderAct, tellable } from '../../src/engine/PlayerActs';
import type { PlayerOrder, PlayerPolicy, TellTopic } from '../../src/models/PlayerTypes';
import type { SimulationWorldState } from '../../src/models/WorldState';
import { WorldAgent, langOf } from '../../src/models/WorldAgent';
import { LANG_SHORT, speaksLearned, understanding, type LangId } from '../../src/models/LanguageTypes';
import { denPlace } from '../../src/engine/space/ThreatDens';
import { launchFromDen } from '../../src/engine/ThreatSystem';
import { homelandAtLevel, terrainLevelAt } from '../../src/models/Geography';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { THREAT_DEFINITIONS } from '../../src/data/threats';
import { ticksBeforeBeat } from '../../src/engine/ParkedMotion';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [mode, seedA, atA = '100', lenA = '300', policyA = 'recorder', withA = 'highlander'] = process.argv.slice(2);
const seed = Number(seedA);
const at = Number(atA);
const len = Number(lenA);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
for (let i = 0; i < at; i++) stepBeat(e);
const s = e.getState();
const M = (v: number): number => metersToNorm(s.scale, v);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y) * s.scale.sizeM;

/** 15m（ふつうの声の届く距離）の内に、人のいちばん多い人（species を渡せばその種族の中で） */
function crowd(st: SimulationWorldState, species?: string): WorldAgent {
  const folk = st.agents.filter((a) => !a.player && (!species || a.species === species));
  const n = (a: WorldAgent): number => folk.filter((o) => dist(o, a) <= 15).length;
  return folk.reduce((p, q) => (n(q) > n(p) ? q : p));
}
/** 声の届く所に、いま話せる話を持つ話し手のいちばん多い人（聞く機会のある輪） */
function talkers(st: SimulationWorldState, species: string): WorldAgent {
  const folk = st.agents.filter((a) => !a.player && a.species === species);
  const speaks = folk.filter((a) => a.w[1] > -0.3 && (a.eventMemories.length > 0 || Object.values(a.knownMemories).some(Boolean)));
  const n = (a: WorldAgent): number => speaks.filter((o) => dist(o, a) <= 15).length;
  return folk.reduce((p, q) => (n(q) > n(p) ? q : p));
}
/** 強制した状態：c のそばに人間の大人を12人置く */
function settle(c: { x: number; y: number }): WorldAgent[] {
  const rng = new SeededRandom(seed);
  const hs: WorldAgent[] = [];
  for (let k = 0; k < 12; k++) {
    const h = new WorldAgent(s.nextId++, 'human', c.x + M(4 * (k % 4)), c.y + M(4 * Math.floor(k / 4)), s, rng);
    h.age = Math.round(h.maxAge * 0.4);
    h.newbornChecked = true;
    h.wealth = 60;
    hs.push(h);
  }
  s.agents.push(...hs);
  s.agentGrid = null;
  return hs;
}
const act = (o: PlayerOrder): string => {
  orderAct(s, o);
  stepBeat(e);
  const x = s.players.acts![s.players.acts!.length - 1];
  return `${x.ok ? '成' : '否'}「${x.note}」`;
};

if (mode === 'place') {
  const c = crowd(s);
  const t = s.territories.find((x) => x.ruinTick === null && x.memberIds.length > 0);
  const deep = s.agents.filter((a) => a.species === 'abyssal').reduce((p, q) => (terrainLevelAt(q.x, q.y) > terrainLevelAt(p.x, p.y) ? q : p));
  // 人からも集落からも遠い所
  let lone = { x: 0.5, y: 0.5 };
  let best = 0;
  for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
    const p = { x: i / 40, y: j / 40 };
    const d = Math.min(...s.agents.map((a) => dist(a, p)), ...s.territories.map((x) => dist(x, p) - x.radius * s.scale.sizeM));
    if (d > best) { best = d; lone = p; }
  }
  for (const [name, p] of [['人のいちばん多い所', c], ['いちばん深い海の民', deep], ['領域の中心', t ?? c], [`人から遠い所（最寄りの人・集落まで ${best.toFixed(0)}m）`, lone]] as const) {
    const q = insertionPoint(s, p);
    const near = Math.min(...s.agents.map((a) => dist(a, q)));
    console.log(`${name}（段 ${terrainLevelAt(p.x, p.y).toFixed(2)}）→ ${dist(p, q).toFixed(0)}m ずれて立つ・最寄りの民まで ${near.toFixed(0)}m・段 ${terrainLevelAt(q.x, q.y).toFixed(2)}`);
  }
}

if (mode === 'lang') {
  // 母語は投入した所（山の民のそば）で決まる。相手が海の民なら、そこへ移って聞く＝いちばん隔たった言葉
  const a = insertPlayer(s, policyA as PlayerPolicy, crowd(s, 'highlander'));
  setManual(s, a.id);
  const L = (withA === 'abyssal' ? 4 : 0) as LangId;
  console.log(`シード ${seed}・#${a.id}（${LANG_SHORT[langOf(a)]}母語、習熟 [${a.langSkill}]）、相手は${LANG_SHORT[L]}の輪`);
  console.log('拍 | 相手の言葉の習熟 | 聞いてわかる割合 | その言葉を話せる割合 | 民が自分の言葉をわかる割合（会った人の平均） | この間の語り：声の届いた聞き手・取れた・取れなかった | 民の声：届いた・取れた');
  let told = 0;
  let got = 0;
  let lost = 0;
  const met = new Set<number>();
  let heard0 = a.langHeard[L];
  let hears = 0;
  let mem = new Set(Object.values(a.knownMemories).map((m) => m!.packet.id));
  let news = 0;
  const row = (): void => {
    const f = s.agents.filter((o) => met.has(o.id));
    const theirs = f.reduce((t, o) => t + understanding(o, langOf(a)), 0) / Math.max(1, f.length);
    console.log(`${s.tick} | ${a.langSkill[L].toFixed(3)} | ${understanding(a, L).toFixed(3)} | 話せる ${speaksLearned(a, L).toFixed(3)} | ${theirs.toFixed(3)}（${f.length}人） | ${told}・${got}・${lost} | ${hears}拍・新しい話 ${news}`);
    told = got = lost = hears = news = 0;
  };
  row();
  for (let i = 0; i < len; i++) {
    const p = talkers(s, withA);
    placeManual(s, p.x + M(2), p.y);
    const topic = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).filter((x) => tellable(s, a, x)).sort((x, y) => tellable(s, a, y)!.fidelity - tellable(s, a, x)!.fidelity)[0];
    if (topic && i % 4 === 0) {
      const g0 = s.infoStats.garbled;
      orderAct(s, { kind: 'tell', topic });
      e.step(); // 行いは Tick の初め。拍の処理が来る前の Tick なら、この間の聞き違いは自分の語りの分だけ
      const x = s.players.acts!.at(-1)!;
      if (x.kind === 'tell' && x.tick >= s.tick - 1) {
        got += x.direct.length;
        lost += s.infoStats.garbled - g0;
        told += x.direct.length + s.infoStats.garbled - g0;
        for (const o of s.agents) if (o !== a && dist(o, a) <= 15) met.add(o.id);
      }
    }
    stepBeat(e);
    if (a.langHeard[L] !== heard0) {
      heard0 = a.langHeard[L];
      hears++;
    }
    const now = new Set([...Object.values(a.knownMemories).filter((m) => m!.via !== 'witness').map((m) => m!.packet.id), ...a.eventMemories.filter((m) => m.via !== 'witness').map((m) => m.packet.id)]);
    for (const id of now) if (!mem.has(id)) news++;
    mem = now;
    if ((i + 1) % 20 === 0) row();
  }
}

if (mode === 'body') {
  // 脅威が出ていなければ、霧狼を1頭、既存の「巣から出る」入口で出す（強制した状態。出た後は既存の仕組みのまま）
  const launch = (): void => {
    if (s.threats.some((x) => !x.retreating)) return;
    const w = s.wild.roster.find((x) => x.kind === 'mist_wolf' && !x.out && !x.apex && x.size >= 0.95 && x.denId !== null);
    const den = w ? denPlace(s, w.denId ?? undefined) : null;
    if (w && den) launchFromDen(s, w, den);
    console.log(w && den ? `霧狼 #${w.id} を巣から出した（強制）` : '巣を持つ霧狼がいない');
  };
  launch();
  const t0 = s.threats[0];
  const spot0 = homelandAtLevel(t0?.x ?? 0.5, 0.45);
  const a = insertPlayer(s, policyA as PlayerPolicy, spot0);
  setManual(s, a.id);
  // 歩いた分の疲れ（拍は進めない）
  for (const [dx, dy] of [[0, -500], [0, 500], [500, 0], [-500, 0]]) {
    const b = a.energy;
    const l0 = terrainLevelAt(a.x, a.y);
    moveManual(s, dx, dy);
    console.log(`歩く (${dx}, ${dy})m：段 ${l0.toFixed(3)}→${terrainLevelAt(a.x, a.y).toFixed(3)}、体力 ${b.toFixed(3)}→${a.energy.toFixed(3)}`);
  }
  let t = null as (typeof s.threats)[number] | null;
  let i = 0;
  let fought = 0;
  let hits = 0;
  const show = (x: string): void => console.log(`拍 ${s.tick} ${x} 体力 ${a.energy.toFixed(2)} 食料値 ${a.satiety.toFixed(0)} 傷の拍 ${a.lastWoundTick} 住まいまで ${dist(a, { x: a.homeX, y: a.homeY }).toFixed(0)}m ${a.intent}`);
  for (; i < len && fought < 25; i++) {
    t = s.threats.find((x) => !x.retreating && x.hp > 0) ?? null;
    if (!t) {
      launch();
      stepBeat(e);
      continue;
    }
    placeManual(s, t.x + M(2), t.y);
    const e0 = a.energy;
    const hp0 = t.hp;
    const h0 = a.lastWoundTick;
    const near = s.agents.filter((o) => !o.player && dist(o, t!) <= 152);
    const own = near.map((o) => [o.id, o.energy] as const);
    const r = act({ kind: 'fight' });
    fought++;
    if (a.lastWoundTick !== h0) hits++;
    show(`${THREAT_DEFINITIONS[t.kind].label} hp ${hp0.toFixed(2)}→${t.hp.toFixed(2)} 傷 ${a.lastWoundTick !== h0 ? 'あり' : 'なし'}（体力の差 ${(a.energy - e0).toFixed(2)}）${r} そばの民 ${own.map(([id, v]) => `#${id}:${((s.agents.find((o) => o.id === id)?.energy ?? NaN) - v).toFixed(2)}`).slice(0, 4).join(' ')}`);
    if (a.energy < 20) break;
  }
  console.log(`戦った拍 ${fought}・傷を受けた拍 ${hits}・脅威 ${s.threats.length}`);
  // 住まいへ戻って休む（民と同じ回復の道だけ。拍を進めるだけで、体力には触らない）
  placeManual(s, a.homeX, a.homeY);
  // 比べる相手：同じ体・W・持ち物・体力・食料値の、介入者でない人間を同じ住まいに置く（強制した状態）
  const o = new WorldAgent(s.nextId++, 'human', a.x, a.y, s, new SeededRandom(seed));
  Object.assign(o, { homeX: a.homeX, homeY: a.homeY, w: [...a.w], body: { ...a.body }, age: a.age, maxAge: a.maxAge, sex: a.sex, humanAutonomy: a.humanAutonomy, vigor: a.vigor, energy: a.energy, satiety: a.satiety, saltLevel: a.saltLevel, etherealness: a.etherealness, noise: a.noise, wealth: a.wealth, larder: structuredClone(a.larder), job: a.job, newbornChecked: true, lastWoundTick: a.lastWoundTick, lastThreatHitTick: a.lastThreatHitTick });
  s.agents.push(o);
  s.agentGrid = null;
  for (let k = 0; k < 240; k++) {
    stepBeat(e);
    if (k % 20 === 0) show(`休む｜介入者でない人 体力 ${o.energy.toFixed(2)} 食料値 ${o.satiety.toFixed(0)} 住まいまで ${dist(o, { x: o.homeX, y: o.homeY }).toFixed(0)}m ${o.intent}｜`);
  }
}

if (mode === 'humans') {
  // 強制した状態：山の民の輪のそばに、人間の大人を12人置く（世界の自然な成り立ちではない）
  const c = crowd(s, 'highlander');
  const hs = settle(c);
  const a = insertPlayer(s, policyA as PlayerPolicy, c);
  setManual(s, a.id);
  console.log(`人間 ${hs.length}人（母語 ${hs.map((h) => LANG_SHORT[langOf(h)]).join('・')}）、介入者 #${a.id}（${LANG_SHORT[langOf(a)]}）`);
  // 介入者は無一物で入るので、手渡しの確かめに使う物は、検査が手元に置く（強制した状態）
  a.larder.wares = 1;
  a.larder.food.salted_fish = 3;
  a.wealth = 20;
  const by = (o: WorldAgent): Record<string, number> => ({ 食べ物: Object.values(o.larder.food).reduce((x, y) => x + y, 0), 塩貨: o.wealth, 手袋: (o.hasGloves ? 1 : 0) + o.larder.wares });
  const sumAll = (): Record<string, number> => { const t: Record<string, number> = {}; for (const o of s.agents) for (const [k, v] of Object.entries(by(o))) t[k] = (t[k] ?? 0) + v; return t; };
  for (const o of [{ kind: 'give', goods: 'food' }, { kind: 'give', goods: 'coin', amount: 5 }, { kind: 'give', goods: 'coin' }, { kind: 'give', goods: 'gloves' }, { kind: 'give', goods: 'gloves' }] as PlayerOrder[]) {
    const h = s.agents.find((x) => x.id === hs[0].id) ?? hs[0];
    placeManual(s, h.x + M(1), h.y);
    orderAct(s, o);
    const p0 = by(a);
    const total0 = sumAll();
    const e0 = new Map(s.agents.map((x) => [x.id, by(x)]));
    // 拍の処理（食べる・傷む・融ける）が混ざらないよう、行いを1 Tick だけで見る
    e.step();
    const x = s.players.acts!.at(-1)!;
    const r = s.agents.find((q) => q.id === x.direct[0]);
    const d = (u: Record<string, number>, v: Record<string, number>): string => Object.keys(u).map((k) => `${k} ${(v[k] - u[k]).toFixed(4)}`).join('・');
    console.log(`${x.ok ? '成' : '否'}「${x.note}」 介入者 ${d(p0, by(a))}｜受け手 ${r ? d(e0.get(r.id)!, by(r)) : '—'}｜世界の計 ${d(total0, sumAll())}（1 Tick の融けを含む）`);
    stepBeat(e);
  }
  for (let k = 0; k < len; k++) {
    const h = hs.filter((x) => s.agents.includes(x));
    if (h.length === 0) break;
    const o = h[k % h.length];
    placeManual(s, o.x + M(2), o.y);
    const topic = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).find((x) => tellable(s, a, x));
    if (k % 8 === 0) console.log(`拍 ${s.tick} 助け ${act({ kind: 'help' })}`);
    else if (k % 8 === 4 && topic) console.log(`拍 ${s.tick} 語る ${act({ kind: 'tell', topic })}`);
    else stepBeat(e);
  }
  const alive = hs.filter((x) => s.agents.includes(x));
  console.log(`拍 ${s.tick}：置いた人間のうち ${alive.length}人が残る。介入者への推量を持つ人間 ${alive.filter((x) => x.contacts.some((q) => q.fromId === a.id && q.guessW)).length}人。介入者が民の言葉から得た習熟 [${a.langSkill.map((v) => v.toFixed(2))}]、人間の側の習熟（介入者の言葉） ${alive.map((x) => x.langSkill[langOf(a)].toFixed(2)).join(' ')}`);
  for (const x of s.players.acts!) if (x.kind === 'tell') console.log(`  語り 拍 ${x.tick}：直接 ${x.direct.length}・後で知った ${x.reached.length}`);
}

if (mode === 'read') {
  // 相手は withA の種族（海の中では、塩華アシ紙は水没ですぐ読めなくなる）
  const c = crowd(s, withA === 'human' ? 'highlander' : withA);
  const a = insertPlayer(s, 'recorder', c);
  setManual(s, a.id);
  const n = s.shiohakuNodes[0];
  placeManual(s, n.x + M(5), n.y);
  for (let k = 0; k < 8 && !a.knownMemories.vein; k++) stepBeat(e);
  placeManual(s, c.x + M(2), c.y);
  console.log(`書く ${act({ kind: 'write' })}（#${a.id}・${LANG_SHORT[langOf(a)]}）`);
  const w = s.players.acts!.at(-1)!;
  const r = s.infoRecords.find((x) => x.authorId === a.id);
  console.log(`記録の判読度 書いた拍 ${r?.legibility.toFixed(3) ?? 'もうない'}`);
  // 介入者は離れる（手動の間も、ふだんの会話の番では民と同じく声で話すので、記録だけの道にする）
  placeManual(s, c.x + M(3000), c.y);
  // human なら、書いた後に、検査が人間12人を記録の 60m 横へ置き、その1人に読ませる
  if (withA === 'human') settle({ x: c.x + M(60), y: c.y });
  // 読み手：この話をまだ知らず、まわりに人の多い民（話す人・鉱脈を隠さない人を先に見る）
  const folk = s.agents.filter((o) => !o.player && o.species === (withA as string) && o.knownMemories.vein?.packet.rootId !== w.rootId).sort((p, q) => Number(q.w[1] > -0.3 && !(q.w[2] > 0.3 && q.w[2] > q.w[1])) - Number(p.w[1] > -0.3 && !(p.w[2] > 0.3 && p.w[2] > p.w[1])));
  const o = folk.reduce((p, q) => (s.agents.filter((x) => dist(x, q) <= 15).length > s.agents.filter((x) => dist(x, p) <= 15).length ? q : p));
  const back = { x: o.x, y: o.y };
  for (let k = 0; k < 4 && r; k++) {
    // 拍の間（360 Tick）に歩いて離れるので、読む番の来る拍の直前に立たせる
    while (ticksBeforeBeat(s) > 0) e.step();
    o.x = r.x + M(1);
    o.y = r.y;
    stepBeat(e);
  }
  console.log(`4拍後の判読度 ${r?.legibility.toFixed(3)}・記録は${r && s.infoRecords.includes(r) ? '残っている' : '失われた'}`);
  o.x = back.x;
  o.y = back.y;
  const via = (x: WorldAgent): string | undefined => { const m = [...Object.values(x.knownMemories), ...x.eventMemories].find((y) => y!.packet.rootId === w.rootId); return m ? `${m.via}・正確さ ${m.fidelity.toFixed(2)}・拍 ${m.heardTick}` : undefined; };
  console.log(`読み手 #${o.id}（${o.species}、介入者の言葉をわかる割合 ${understanding(o, langOf(a)).toFixed(2)}）：${via(o) ?? '読んだが意味が取れなかった／読まなかった'}`);
  for (let k = 0; k < len; k++) stepBeat(e);
  for (const x of s.agents) if (x !== a && via(x)) console.log(`  覚えている人 #${x.id}（${x.species}）：${via(x)}`);
  console.log(`拍 ${s.tick}：後でこの話を知った人（跡の数え上げ） [${w.reached}]`);
}

if (mode === 'digpath') {
  const e2 = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
  for (let i = 0; i < at; i++) stepBeat(e2);
  const b = e2.getState();
  const n = [...s.shiohakuNodes].sort((p, q) => q.value - p.value)[0];
  for (const w of [s, b]) {
    const p = insertPlayer(w, 'pioneer', n);
    setManual(w, p.id);
    placeManual(w, n.x, n.y);
  }
  const seen = new Set<string>();
  const cmp = (path: string, x: unknown, y: unknown, depth: number): void => {
    if (x === y || seen.has(path)) return;
    if (typeof x === 'object' && x && typeof y === 'object' && y && depth > 0 && !ArrayBuffer.isView(x) && !Array.isArray(x) && !(x instanceof Map)) {
      for (const k of Object.keys(x)) if (k !== 'players' && k !== 'logs' && k !== 'agentGrid' && k !== 'nextLogId') cmp(`${path}.${k}`, (x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], depth - 1);
      return;
    }
    const f = (v: unknown): string => JSON.stringify(v instanceof Map ? [...v] : ArrayBuffer.isView(v) ? [...(v as unknown as number[])] : v, (k, v) => (k === 'infoPacket' ? undefined : v)) ?? '';
    if (path === '.agents') return;
    let same: boolean;
    try { same = f(x) === f(y); } catch { return; }
    if (same) return;
    seen.add(path);
    if (ArrayBuffer.isView(x)) {
      const X = x as unknown as number[];
      const Y = y as unknown as number[];
      let c = 0;
      let mx = 0;
      for (let i = 0; i < X.length; i++) if (X[i] !== Y[i]) { c++; mx = Math.max(mx, Math.abs(X[i] - Y[i])); }
      console.log(`拍 ${s.tick} ${path}：違う升 ${c}/${X.length}・最大 ${mx.toExponential(2)}`);
    } else console.log(`拍 ${s.tick} ${path}`);
  };
  const keys = new Set<string>();
  for (let i = 0; i < len; i++) {
    if ((s.players.acts ?? []).filter((x) => x.ok).length < 6 && !s.players.orders?.length) orderAct(s, { kind: 'dig' });
    stepBeat(e);
    stepBeat(e2);
    cmp('', s, b, 3);
    const other = new Map(b.agents.map((x) => [x.id, x]));
    for (const x of s.agents) {
      if (x.player) continue;
      const y = other.get(x.id);
      if (!y) continue;
      for (const k of ['x', 'y', 'energy', 'noise', 'satiety', 'etherealness'] as const) if (x[k] !== y[k] && !keys.has(k)) { keys.add(k); console.log(`拍 ${s.tick} 人の ${k} が最初に違った：#${x.id}（${x.species}・掘った所から ${dist(x, n).toFixed(0)}m）${x[k]} / ${y[k]}`); }
      for (const k of Object.keys(x.spatial) as (keyof typeof x.spatial)[]) { const u = x.spatial[k]; if (typeof u === 'number' && u !== y.spatial[k] && !keys.has(`spatial.${k}`)) { keys.add(`spatial.${k}`); console.log(`拍 ${s.tick} 人の足元の ${k} が最初に違った：#${x.id}（${x.species}・${dist(x, n).toFixed(0)}m）${u} / ${y.spatial[k]}`); } }
    }
  }
}

if (mode === 'preach') {
  const hs = settle(crowd(s, 'highlander'));
  const a = insertPlayer(s, 'evangelist', hs[0]);
  const rec = s.players.list[0];
  for (let k = 0; k < len; k++) {
    const day = (s.tick + 1) % 240 === 23;
    if (day) {
      // 強制した状態：語る拍の直前に、人間の1人の 2m 横へ立たせる
      while (ticksBeforeBeat(s) > 0) e.step();
      a.x = hs[0].x + M(2);
      a.y = hs[0].y;
      a.vx = a.vy = 0;
    }
    const w0 = new Map(s.agents.map((o) => [o.id, JSON.stringify(o.w)]));
    const n0 = rec.acts;
    stepBeat(e);
    if (day) {
      const m = tellable(s, a, 'event');
      const kept = hs.filter((o) => JSON.stringify(o.w) === w0.get(o.id)).length;
      console.log(`拍 ${s.tick}：伝道者の話「${m?.packet.detail ?? 'なし'}」、語りを聞き取った人 ${rec.acts - n0}人。15m の内の人間 ${hs.filter((o) => dist(o, a) <= 15).length}人、話を覚えている人間 ${hs.filter((o) => m && o.eventMemories.some((q) => q.packet.rootId === m.packet.rootId)).length}人、この拍に W が動かなかった人間 ${kept}/${hs.length}人`);
    }
  }
}
