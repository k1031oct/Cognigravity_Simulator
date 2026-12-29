/**
 * 介入の第3ラウンド判断4件の実走の数え上げ（合否は評価しない。src の振る舞いには触らない）。
 *
 * 使い方: npx tsx scripts/intervention/checkRound3.ts <loop|gather|attack|wait|lang|hash> <シード> [引数]
 *   loop    無一物で入り、掘る→住まいへ歩いて持ち帰る→売り込む→手渡す。拍ごとに全員の塩貨と潮珀の増減を見て、出どころを出す
 *           （強制した状態：塩貨60の人間12人と、鋳造師の職と「潮珀を仕事で使った」履歴を持たせた1人を検査が置く）
 *   gather  浜で「採る」を1度頼み、終わるまで拍ごとの量・場所の残り・体力を出す
 *   attack  [folk|player] 知り合いのいる輪の1人のそばへ霧狼を置いて襲わせ（強制）、傷・困りごと・呼び声・駆けつけを、呼べる時まで追う。
 *           [hold] を付けると、呼べる時まで体力を 50・食料値を 80 に留める（癒えない傷の代わり。飢えや傷で先に亡くならないように。強制した状態）
 *           （第3ラウンドの時点の決まり＝360拍待つ・傷が癒えるまで、を前提にした場面。いまの決まりの場面は checkAttackVoice.ts）
 *   wait    投入の直後から、課題で助けを呼べるようになるまで。民が自分の番で上げた声の、課題を引き受けてからの拍も数える
 *   lang    海の民の輪で聞き続け、選べる言葉の移り変わりと、選んだ時・選ばない時の語りの通じ方を出す
 *   hash    [拍数] 介入なしの状態ハッシュ（100拍ごと。困りごとの印を外したものも）と、襲われた困りごと・声・駆けつけの数
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { insertPlayer, moveManual, placeManual, setManual } from '../../src/engine/PlayerCharacters';
import { choosePlayerLang, orderAct, tellable, troubleOf } from '../../src/engine/PlayerActs';
import type { PlayerAct, PlayerOrder, TellTopic } from '../../src/models/PlayerTypes';
import { LANG_SHORT, speakableLangs, understanding, voiceLang } from '../../src/models/LanguageTypes';
import { WorldAgent } from '../../src/models/WorldAgent';
import { launchFromDen } from '../../src/engine/ThreatSystem';
import { denPlace } from '../../src/engine/space/ThreatDens';
import { noteUsedGood } from '../../src/engine/OwnGoods';
import { foodHeld } from '../../src/engine/Trade';
import { guessOf } from '../../src/engine/WInference';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { bandAt } from '../../src/models/Geography';
// @ts-expect-error 型定義のない mjs
import { stateHash } from '../parallel/stateHash.mjs';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [mode, seedA, optA = '', opt2 = ''] = process.argv.slice(2);
const seed = Number(seedA);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const s = e.getState();
const M = (v: number): number => metersToNorm(s.scale, v);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y) * s.scale.sizeM;
const beats = (n: number): void => {
  for (let i = 0; i < n; i++) stepBeat(e);
};
const alive = (a: WorldAgent): boolean => s.agents.includes(a);
const counts = (prefix: string): string => Object.entries(s.familyMeter.counts).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => `${k.slice(prefix.length)} ${v}`).join('・') || 'なし';
const crowd = (species: string): WorldAgent => {
  const f = s.agents.filter((a) => a.species === species);
  const n = (a: WorldAgent): number => f.filter((o) => dist(o, a) <= 15).length;
  return f.reduce((p, q) => (n(q) > n(p) ? q : p));
};
const act = (o: PlayerOrder): PlayerAct => {
  const n = s.players.acts?.length ?? 0;
  orderAct(s, o);
  for (let k = 0; k < 6 && (s.players.acts?.length ?? 0) === n; k++) stepBeat(e);
  const x = s.players.acts!.at(-1)!;
  console.log(`拍 ${x.tick} 行い ${x.kind}：${x.ok ? '成' : '否'}「${x.note}」`);
  return x;
};
/** 強制した状態：c のそばに人間の大人を n 人、4 m おきに置く */
function settle(c: { x: number; y: number }, n: number): WorldAgent[] {
  const rng = new SeededRandom(seed);
  const hs: WorldAgent[] = [];
  for (let k = 0; k < n; k++) {
    const h = new WorldAgent(s.nextId++, 'human', c.x + M(4 * (k % 4)), c.y + M(4 * Math.floor(k / 4)), s, rng);
    h.age = Math.round(h.maxAge * 0.4);
    h.newbornChecked = true;
    hs.push(h);
  }
  s.agents.push(...hs);
  s.agentGrid = null;
  return hs;
}
/** 手で (x, y) まで歩く（地形に遮られ、疲れる） */
const walk = (a: WorldAgent, to: { x: number; y: number }): number => {
  for (let k = 0; k < 400 && dist(a, to) > 5; k++) {
    const d = dist(a, to);
    moveManual(s, ((to.x - a.x) * s.scale.sizeM * Math.min(10, d)) / d, ((to.y - a.y) * s.scale.sizeM * Math.min(10, d)) / d);
  }
  return dist(a, to);
};

if (mode === 'loop') {
  beats(20);
  const vein = [...s.shiohakuNodes].sort((p, q) => q.value - p.value)[0];
  const a = insertPlayer(s, 'pioneer', vein);
  setManual(s, a.id);
  const hs = settle({ x: a.x, y: a.y }, 13);
  const minter: WorldAgent = hs[0];
  for (const h of hs) h.wealth = 60;
  const raw = (): number => a.larder.rawShiohaku + a.spatial.amber;
  console.log(`投入の直後 #${a.id}：塩貨 ${a.wealth}・食べ物 ${foodHeld(a)}・潮珀 ${raw()}。鉱脈まで ${dist(a, vein).toFixed(0)}m、住まいまで ${dist(a, { x: a.homeX, y: a.homeY }).toFixed(0)}m`);
  // 塩貨の増減を拍ごとに相手と並べる
  let w = a.wealth;
  const audit = (label: string): void => {
    if (Math.abs(a.wealth - w) > 1e-9) console.log(`  塩貨 ${w.toFixed(3)}→${a.wealth.toFixed(3)}（${label}）`);
    w = a.wealth;
  };
  act({ kind: 'sell' });
  console.log(`鉱脈へ歩く：残り ${walk(a, vein).toFixed(0)}m`);
  let dug: number = 0;
  for (let k = 0; k < 4; k++) {
    const x: PlayerAct = act({ kind: 'dig' });
    dug += x.qty ?? 0;
  }
  audit('掘る間');
  act({ kind: 'sell' });
  console.log(`掘った計 ${dug.toFixed(3)}：背負っている ${a.spatial.amber.toFixed(3)}・手元 ${a.larder.rawShiohaku.toFixed(3)}`);
  const left = walk(a, { x: a.homeX, y: a.homeY });
  beats(1);
  audit('歩く間');
  console.log(`住まいへ歩いた（残り ${left.toFixed(0)}m）：背負っている ${a.spatial.amber.toFixed(3)}・手元 ${a.larder.rawShiohaku.toFixed(3)}`);
  minter.job = 'minter';
  noteUsedGood(s, minter, 'rawShiohaku', 1);
  for (let k = 0; k < 4 && a.larder.rawShiohaku >= 1; k++) {
    placeManual(s, minter.x + M(2), minter.y);
    const m0 = minter.wealth;
    const r0 = a.larder.rawShiohaku;
    const n = s.players.acts!.length;
    orderAct(s, { kind: 'sell' });
    // 行いは Tick の初めに行う。その場の増減だけを見るため、行った Tick で止める
    for (let t = 0; t < 2000 && s.players.acts!.length === n; t++) e.step();
    const x = s.players.acts!.at(-1)!;
    console.log(`拍 ${x.tick} 行い sell：${x.ok ? '成' : '否'}「${x.note}」｜潮珀 ${r0.toFixed(3)}→${a.larder.rawShiohaku.toFixed(3)}・塩貨 ${w.toFixed(3)}→${a.wealth.toFixed(3)}・鋳造師の塩貨 ${m0.toFixed(3)}→${minter.wealth.toFixed(3)}`);
    w = a.wealth;
    stepBeat(e);
    audit('売り込みの後の1拍');
  }
  const to = hs.find((h) => h !== minter && alive(h))!;
  placeManual(s, to.x + M(1), to.y);
  const n = s.players.acts!.length;
  orderAct(s, { kind: 'give', goods: 'coin', amount: 2 });
  for (let t = 0; t < 2000 && s.players.acts!.length === n; t++) e.step();
  const g = s.players.acts!.at(-1)!;
  console.log(`拍 ${g.tick} 行い give：${g.ok ? '成' : '否'}「${g.note}」｜塩貨 ${w.toFixed(3)}→${a.wealth.toFixed(3)}`);
  const last = a.handOffs.at(-1);
  const got = g.direct[0] !== undefined ? s.agents.find((o) => o.id === g.direct[0])?.handOffs.at(-1) : undefined;
  console.log(`手渡しの記録：渡した側 ${JSON.stringify(last)}・受けた側 ${JSON.stringify(got)}`);
}

if (mode === 'gather') {
  beats(20);
  const a = insertPlayer(s, 'recorder', crowd(optA || 'highlander'));
  setManual(s, a.id);
  const e0 = a.energy;
  console.log(`帯 ${bandAt(a.x, a.y)}、投入の直後の食べ物 ${foodHeld(a)}`);
  act({ kind: 'gather' });
  const x = s.players.acts!.at(-1)!;
  act({ kind: 'gather' });
  for (let i = 0; i < 80 && x.trip; i++) {
    stepBeat(e);
    if (i % 10 === 0) console.log(`拍 ${s.tick}：${x.note}｜手元 ${foodHeld(a).toFixed(3)}・体力 ${a.energy.toFixed(1)}・${a.intent}`);
  }
  console.log(`終わり（拍 ${s.tick}）：${x.note}。手元 ${foodHeld(a).toFixed(3)}・体力 ${e0.toFixed(1)}→${a.energy.toFixed(1)}`);
}

if (mode === 'attack') {
  beats(20);
  const c = crowd('highlander');
  const hs = settle(c, 12);
  const a = insertPlayer(s, 'mediator', c);
  setManual(s, a.id);
  // 知り合う：輪の中で語る（語れる話がなければ、そばの鉱脈を見てくる）
  const vein = [...s.shiohakuNodes].sort((p, q) => dist(p, c) - dist(q, c))[0];
  placeManual(s, vein.x + M(2), vein.y);
  for (let k = 0; k < 8 && !a.knownMemories.vein; k++) stepBeat(e);
  for (let k = 0; k < 40; k++) {
    const h = hs.filter(alive);
    placeManual(s, h[k % h.length].x + M(2), h[k % h.length].y);
    const topic = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).find((t) => tellable(s, a, t));
    if (topic && k % 4 === 0) orderAct(s, { kind: 'tell', topic });
    stepBeat(e);
  }
  const live = hs.filter(alive);
  const known = (x: WorldAgent): number => live.filter((o) => o !== x && guessOf(o, x.id)).length;
  const v = optA === 'folk' ? live.reduce((p, q) => (known(q) > known(p) ? q : p)) : a;
  console.log(`襲われる人 #${v.id}（${v === a ? '介入者' : '民'}）、この人への推量を持つ人間 ${known(v)}人`);
  // 霧狼を巣から出し、そばへ置く（強制）。傷は既存の襲撃のまま
  const w = s.wild.roster.find((x) => x.kind === 'mist_wolf' && !x.out && !x.apex && x.denId !== null)!;
  launchFromDen(s, w, denPlace(s, w.denId ?? undefined)!);
  const t = s.threats.find((x) => x.id === w.id)!;
  // 襲撃は届く範囲の一人にしか当たらないので、介入者は輪から 400 m 離れた所で襲わせる
  if (v === a) placeManual(s, a.x + M(400), a.y);
  for (let k = 0; k < 40 && v.energy > 45 && alive(v); k++) {
    t.x = v.x + M(1);
    t.y = v.y;
    t.retreating = false;
    t.fed = 0;
    t.hp = t.maxHp ?? t.hp;
    stepBeat(e);
  }
  t.retreating = true;
  const ask = (): ReturnType<typeof troubleOf> => troubleOf(s, v);
  console.log(`拍 ${s.tick}：襲われた後の体力 ${v.energy.toFixed(1)}・困りごとの始まり ${v.attacked?.since ?? 'なし'}・表示 ${JSON.stringify(ask())}`);
  if (v === a) act({ kind: 'help' });
  const sos0 = s.missionStats.sos;
  const seen = new Set<number>();
  let called = false;
  for (let i = 0; i < 480 && alive(v); i++) {
    // 呼べる時まで傷が癒えない場面（強制）
    if (opt2 === 'hold' && v.attacked && !called) {
      v.energy = 50;
      v.satiety = 80;
    }
    if (v.mission && v === a) v.mission = null; // 課題の声と分けて、襲われた声だけを見る（強制）
    const near = hs.find(alive);
    if (v === a && near) placeManual(s, near.x + M(40), near.y);
    const since = v.attacked?.since;
    if (v === a && since !== undefined && s.tick - since >= 360 && !called) {
      const x = act({ kind: 'help' });
      called = x.trouble === 'attacked';
      console.log(`  襲われてから ${x.tick - since}拍・聞き取った ${x.direct.length}人・向かった [${x.went ?? []}]`);
      act({ kind: 'help' });
    } else stepBeat(e);
    if (v !== a && v.attacked?.askedHelp && !called) {
      called = true;
      console.log(`拍 ${s.tick}：民が自分で声を上げた（襲われてから ${s.tick - v.attacked.since}拍）。声の数 ${s.missionStats.sos - sos0}`);
    }
    for (const o of s.agents) if (o.spatial.answering?.callerId === v.id && !seen.has(o.id)) {
      seen.add(o.id);
      const g = guessOf(o, v.id);
      console.log(`  向かった #${o.id}（${o.species}）：隔たり ${dist(o, v).toFixed(0)}m・体力 ${o.energy.toFixed(0)}・本人の推量 ${g ? 'あり' : 'なし'}`);
    }
    if (i % 40 === 0) console.log(`拍 ${s.tick}：体力 ${v.energy.toFixed(1)}・困りごと ${JSON.stringify(ask())}`);
    if (!v.attacked) {
      console.log(`拍 ${s.tick}：襲われた困りごとが消えた（体力 ${v.energy.toFixed(1)}）`);
      break;
    }
    if (called && i > 0 && ![...seen].some((id) => s.agents.find((o) => o.id === id)?.spatial.answering)) break;
  }
  console.log(`駆けつけ：${counts('駆けつけ:')}`);
}

if (mode === 'wait') {
  beats(20);
  const a = insertPlayer(s, 'mediator', crowd('highlander'));
  setManual(s, a.id);
  const folk = new Map<number, number>();
  const asked: number[] = [];
  let first = -1;
  act({ kind: 'help' });
  for (let i = 0; i < 460; i++) {
    stepBeat(e);
    for (const o of s.agents) if (o !== a && o.mission?.askedHelp && folk.get(o.id) !== o.mission.since) {
      folk.set(o.id, o.mission.since);
      asked.push(s.tick - o.mission.since);
    }
    const t = troubleOf(s, a);
    if (i % 60 === 0) console.log(`拍 ${s.tick}：${JSON.stringify(t)}`);
    if (t && t.wait === 0 && !t.asked && first < 0) {
      first = s.tick;
      const since = a.mission?.since ?? a.attacked?.since ?? 0;
      console.log(`拍 ${s.tick}：呼べるようになった（困りごとから ${s.tick - since}拍、投入から ${s.tick - 20}拍）`);
      act({ kind: 'help' });
      act({ kind: 'help' });
      break;
    }
  }
  console.log(`民が自分の番で声を上げた時の、課題を引き受けてからの拍：${asked.join('・') || 'なし'}`);
}

if (mode === 'lang') {
  beats(20);
  const a = insertPlayer(s, 'evangelist', crowd('abyssal'));
  setManual(s, a.id);
  const show = (): void => console.log(`拍 ${s.tick}：選べる言葉 [${speakableLangs(a).map((l) => LANG_SHORT[l])}]・声に出す言葉 ${LANG_SHORT[voiceLang(a).lang]}（${voiceLang(a).level.toFixed(2)}）・海の民の言葉の理解 ${understanding(a, 4).toFixed(2)}`);
  show();
  console.log(`話せない言葉を選ぶ：${choosePlayerLang(a, 4) ? '選べた' : '断られた'}`);
  for (let k = 0; k < 60; k++) {
    const c = crowd('abyssal');
    placeManual(s, c.x + M(2), c.y);
    if (k === 40) console.log(`海の民の言葉を選ぶ：${choosePlayerLang(a, 4) ? '選べた' : '断られた'}`);
    const topic = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).find((t) => tellable(s, a, t));
    if (topic && k % 4 === 0) act({ kind: 'tell', topic });
    else stepBeat(e);
    if (k % 20 === 19) show();
  }
}

if (mode === 'hash') {
  const len = Number(optA || 600);
  const troubles = new Set<string>();
  let voices = 0;
  for (let i = 0; i < len; i++) {
    stepBeat(e);
    for (const o of s.agents) if (o.attacked) {
      troubles.add(`${o.id}:${o.attacked.since}`);
      if (o.attacked.askedHelp && !troubles.has(`v${o.id}:${o.attacked.since}`)) {
        troubles.add(`v${o.id}:${o.attacked.since}`);
        voices++;
      }
    }
    if (s.tick % 100 !== 0) continue;
    // 困りごとの印だけを外したハッシュ：これが基準と同じなら、歴史はまだ分かれていない
    const marks = s.agents.filter((o) => o.attacked).map((o) => [o, o.attacked!] as const);
    const full = stateHash(s);
    for (const [o] of marks) delete o.attacked;
    const bare = stateHash(s);
    for (const [o, m] of marks) o.attacked = m;
    console.log(`${s.tick} ${full} 印を外すと ${bare} 人 ${s.agents.length}・襲われた困りごと ${troubles.size - voices}・その声 ${voices}・襲撃 ${JSON.stringify(s.threatEncounters.hitsOn)}・駆けつけ ${counts('駆けつけ:')}`);
  }
}
