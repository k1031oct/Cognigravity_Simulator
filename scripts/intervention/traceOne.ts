/**
 * 介入の因果の追跡（1シード×1経路）：同じシードの世界を2つ、同じ拍に同じ人を投入して手動にし、
 * 片方だけで行いを頼む。拍ごとに個体を突き合わせ、最初に違いが出た人・違いの中身・広がりを出す。
 * 2つの世界は行いの拍まで完全に同じなので、違いはすべて行いから始まる。src の振る舞いには触らない（読むだけ）。
 *
 * 使い方: npx tsx scripts/intervention/traceOne.ts <シード> <tell|write|dig|store|build|give:food|give:coin|give:gloves|help|fight> <投入の拍> <終わりの拍> [行いの回数=1]
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { insertPlayer, interventionMetrics, placeManual, setManual } from '../../src/engine/PlayerCharacters';
import { memoryWorthRecording } from '../../src/engine/RecordedMedia';
import { SPEAK_INTERVAL } from '../../src/engine/InformationPropagation';
import { orderAct, tellable } from '../../src/engine/PlayerActs';
import type { GiveGoods, PlayerOrder, PlayerPolicy, TellTopic } from '../../src/models/PlayerTypes';
import type { SimulationWorldState } from '../../src/models/WorldState';
import type { WorldAgent } from '../../src/models/WorldAgent';
import { langOf } from '../../src/models/WorldAgent';
import { LANG_SHORT } from '../../src/models/LanguageTypes';
import { digTideLimit } from '../../src/models/HumanBehavior';
import { metersToNorm } from '../../src/data/worldScale';
import { infoDistance } from '../../src/data/informationChannels';
import { computeEnvClocks } from '../../src/models/WorldState';
// @ts-expect-error 型宣言のない検査用の道具
import { stateHash } from '../parallel/stateHash.mjs';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [seedA, kindA, insertA, endA, timesA = '1'] = process.argv.slice(2);
const seed = Number(seedA);
const [kindB, goodsB] = kindA.split(':');
const kind = kindB as PlayerOrder['kind'];
const simple: PlayerOrder = kind === 'give' ? { kind, goods: (goodsB ?? 'food') as GiveGoods } : ({ kind } as PlayerOrder);
const insertAt = Number(insertA);
const end = Number(endA);
const times = Number(timesA);
const POLICY: Record<PlayerOrder['kind'], PlayerPolicy> = { tell: 'evangelist', write: 'recorder', dig: 'pioneer', store: 'merchant', build: 'pioneer', give: 'merchant', help: 'merchant', fight: 'adventurer', gather: 'recorder', sell: 'pioneer' };

const make = (): SimulationEngine => new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const worlds = [make(), make()] as const;
const [idle, acted] = worlds;
const player = (s: SimulationWorldState): WorldAgent => s.agents.find((a) => a.id === s.players.manualId)!;

/**
 * 行く場所（検査が操作する人の代わりに選ぶ。世界の側の判断ではない）：掘るなら大きな鉱脈、食べ物なら腹の減った人のそば、
 * ほかは、まだ聞いていない人が 15m（ふつうの声の届く距離）以内にいちばん多い人のそば。相手から 2m に立つ
 */
function spot(s: SimulationWorldState): { x: number; y: number } {
  if (kind === 'dig') {
    const n = [...s.shiohakuNodes].sort((p, q) => q.value - p.value)[0];
    return { x: n.x, y: n.y };
  }
  // 戦うなら、いま出ている脅威のうち人にいちばん近いもののそば
  if (kind === 'fight' && s.threats.length > 0) {
    const far = (t: { x: number; y: number }): number => Math.min(...s.agents.filter((a) => !a.player).map((a) => Math.hypot(a.x - t.x, a.y - t.y)));
    const t = s.threats.reduce((p, q) => (far(q) < far(p) ? q : p));
    return { x: t.x + metersToNorm(s.scale, 2), y: t.y };
  }
  const r = metersToNorm(s.scale, 15);
  const heard = new Set((s.players.acts ?? []).flatMap((x) => x.direct));
  const near = s.agents.filter((a) => !a.player);
  const score = (a: WorldAgent): number =>
    kind === 'store' || kind === 'give' ? -a.satiety : near.filter((o) => !heard.has(o.id) && Math.hypot(o.x - a.x, o.y - a.y) <= r).length;
  const best = near.reduce((p, q) => (score(q) > score(p) ? q : p));
  return { x: best.x + metersToNorm(s.scale, 2), y: best.y };
}

const views: Record<string, (a: WorldAgent) => unknown> = {
  // 話の番号（id・rootId）は、誰かの聞き違いが1つ増えるだけで後の番号がずれるので、中身で比べる
  記憶: (a) => [a.eventMemories.map((m) => [m.packet.originTick, m.packet.originId, m.packet.topic, m.packet.about, m.fidelity]), Object.values(a.knownMemories).map((m) => m && [m.packet.topic, m.packet.originTick, m.packet.x, m.packet.y, m.fidelity])],
  接触: (a) => (a.contacts ?? []).map((c) => [c.fromId, c.strength, c.s, c.influence]),
  W: (a) => a.w,
  身体: (a) => [a.satiety, a.energy, a.noise],
  手元: (a) => [a.larder.food, a.wealth, a.spatial.amber],
  位置: (a) => [a.x, a.y],
};
/** 行いの後、最初に違いの出た人の、種類ごとの最初の1人（どの道で届いたかを読むため） */
const firstOf = new Map<string, string>();
/** 人ごとに、もう一方の世界と初めて違った拍（中身の種類ごと） */
const firstDiff = new Map<number, Record<string, number>>();
function diff(): { ids: number[]; what: Record<string, number>; only: number; movedM: number } {
  const other = new Map(idle.getState().agents.map((a) => [a.id, a]));
  const ids: number[] = [];
  const what: Record<string, number> = {};
  let only = 0;
  let movedM = 0;
  for (const a of acted.getState().agents) {
    if (a.player) continue;
    const b = other.get(a.id);
    if (!b) {
      only++;
      continue;
    }
    let d = false;
    movedM = Math.max(movedM, Math.hypot(a.x - b.x, a.y - b.y) * acted.getState().scale.sizeM);
    for (const [k, f] of Object.entries(views)) {
      if (JSON.stringify(f(a)) === JSON.stringify(f(b))) continue;
      what[k] = (what[k] ?? 0) + 1;
      const f0 = firstDiff.get(a.id) ?? {};
      f0[k] ??= acted.getState().tick;
      if (!firstOf.has(k)) {
        const s = acted.getState();
        const me = player(s);
        const act = s.players.acts?.[0];
        const m = (x: { x: number; y: number }): number => Math.round(Math.hypot(a.x - x.x, a.y - x.y) * s.scale.sizeM);
        firstOf.set(k, `拍 ${s.tick} #${a.id}（${a.species}・${a.intent}／行いなし：${b.intent}）介入者から ${m(me)}m・行いの場所から ${act ? m(act) : '—'}m。あり ${JSON.stringify(f(a)).slice(0, 400)} なし ${JSON.stringify(f(b)).slice(0, 400)}`);
      }
      firstDiff.set(a.id, f0);
      d = true;
    }
    if (d) ids.push(a.id);
  }
  return { ids, what, only, movedM };
}

for (let i = 0; i < insertAt; i++) worlds.forEach(stepBeat);
for (const w of worlds) {
  const s = w.getState();
  const p = insertPlayer(s, POLICY[kind], spot(s));
  setManual(s, p.id);
  // 投入の決まり（人の住める段の最寄り）で離れた所に立つことがあるので、手動操作で目当ての所へ動かす
  // 語る・書く経路は、まず鉱脈のそばに立って自分の目で見る（見ていないことは語れない）
  const n = kind === 'tell' || kind === 'write' ? s.shiohakuNodes[0] : null;
  const at = n ? { x: n.x, y: n.y - infoDistance(s.scale, 'veinSee') / 2 } : spot(s);
  placeManual(s, at.x, at.y);
}
console.log(`シード ${seed}・経路 ${kind}・投入の拍 ${insertAt}（#${player(acted.getState()).id}、${LANG_SHORT[langOf(player(acted.getState()))]}母語）`);

let done = 0;
let shown = 0;
let first = -1;
let same = '';
const log: unknown[] = [];
for (let t = insertAt; t < end; t++) {
  const s = acted.getState();
  const me = player(s);
  let order: PlayerOrder | null = null;
  if (done < times && (s.players.orders?.length ?? 0) === 0) {
    if (kind === 'tell') {
      // いちばん確かに覚えている話を語る
      const known = (['event', 'vein', 'threat', 'recipe'] as TellTopic[]).filter((x) => tellable(s, me, x)).sort((x, y) => tellable(s, me, y)!.fidelity - tellable(s, me, x)!.fidelity);
      const topic = known[0];
      const last = [...(s.players.acts ?? [])].reverse().find((x) => x.kind === 'tell');
      if (topic && (!last || s.tick - last.tick >= SPEAK_INTERVAL)) order = { kind, topic };
    } else if (kind === 'write') {
      if (memoryWorthRecording(s, me)) order = { kind };
    } else if (kind === 'dig') {
      if (computeEnvClocks(s).tideLevel < digTideLimit(me) - 0.05) order = { kind };
    } else if (kind !== 'fight' || s.threats.some((x) => !x.retreating)) order = simple;
  }
  if (order) {
    if (first < 0) same = `${stateHash(idle.getState()) === stateHash(s)}`;
    // 両方の世界で同じ所へ動かし、片方だけで頼む
    const p = spot(s);
    if (kind !== 'dig' || done === 0) for (const w of worlds) placeManual(w.getState(), p.x, p.y);
    orderAct(s, order);
    done++;
  }
  worlds.forEach(stepBeat);
  const acts = s.players.acts ?? [];
  const last = acts[acts.length - 1];
  if (last && last.id > shown) {
    shown = last.id;
    console.log(`拍 ${s.tick}：${last.kind} ${last.ok ? '成' : '否'}「${last.note}」 聞き手 [${last.direct}]`);
    if (first < 0) first = s.tick;
  }
  // 初めて違った拍を取りこぼさないよう、行いの後は毎拍突き合わせる（表示は間引く）
  const shownBeat = s.tick - first < 6 || (s.tick - first) % 20 === 0 || t === end - 1;
  if (first > 0 && !shownBeat) diff();
  if (first > 0 && (s.tick - first < 6 || (s.tick - first) % 20 === 0 || t === end - 1)) {
    const d = diff();
    const lineage = d.ids.filter((id) => acts.some((x) => x.direct.includes(id))).length;
    console.log(`  +${s.tick - first}拍 違いのある人 ${d.ids.length}（うち直接聞いた人 ${lineage}）${JSON.stringify(d.what)} 位置の差の最大 ${d.movedM.toFixed(2)}m・片方だけにいる人 ${d.only}${s.tick - first < 6 ? ` ids=[${d.ids.slice(0, 12)}]` : ''}`);
    log.push(d);
  }
}
console.log(`行いの直前まで2つの世界のハッシュが同じ：${same}`);
for (const [k, v] of firstOf) console.log(`最初に違った ${k}：${v}`);
{
  // 書いた記録を読んで知った人と、その人たちから先へ人づてに知った人
  const s = acted.getState();
  const w = (s.players.acts ?? []).find((x) => x.kind === 'write' && x.rootId !== undefined);
  if (w) for (const a of s.agents) for (const m of [...a.eventMemories, ...Object.values(a.knownMemories)]) if (m && m.packet.rootId === w.rootId) console.log(`書いた話を覚えている人 #${a.id}（${a.species}）：${m.via}・拍 ${m.heardTick}・正確さ ${m.fidelity.toFixed(2)}`);
}
for (const act of acted.getState().players.acts ?? []) {
  console.log(JSON.stringify({ tick: act.tick, kind: act.kind, ok: act.ok, topic: act.topic, knewBefore: act.knewBefore?.length, direct: act.direct.length, reached: act.reached.length, chronicle: act.chronicle, goods: act.goods, energy: act.energy, wounded: act.wounded, qty: act.qty, taken: act.taken }));
}
const pick = (w: SimulationEngine): unknown => {
  const s = w.getState();
  return { ...interventionMetrics(s), orgs: s.organizations.length, renownTop: Object.entries(s.renown).sort((a, b) => b[1].value - a[1].value).slice(0, 3).map(([k, v]) => `${k}:${v.value}`), chronicle: s.chronicleEntries.map((e) => `${e.birthTick}:${e.rawName}`), dug: s.space.stats.dugWork, stores: s.space.stores.list.length, hash: stateHash(s).slice(0, 12) };
};
// 年代記の食い違い：片方の世界にだけある項目の、語られている人と起点の行い
const keyOf = (e: SimulationWorldState['chronicleEntries'][number]): string => `${e.subjectKind}${e.subjectId}`;
for (const [label, w, o] of [['行いありだけ', acted, idle], ['行いなしだけ', idle, acted]] as const) {
  const have = new Set(o.getState().chronicleEntries.map(keyOf));
  for (const e of w.getState().chronicleEntries) {
    if (have.has(keyOf(e))) continue;
    const id = e.subjectId;
    const other = o.getState().agents.find((a) => a.id === id);
    const me = w.getState().agents.find((a) => a.id === id);
    console.log(
      `年代記・${label}：${e.birthTick}拍 ${e.fullName}（${e.subjectKind}#${id}）起点「${e.originDeed}」${e.originTick}拍。本人が初めて違った拍 ${JSON.stringify(firstDiff.get(id) ?? null)}、親 [${me ? [me.motherId, me.fatherId] : '不在'}]、もう一方の世界に同じ番号の人 ${other ? 'いる' : 'いない'}、もう一方の世界での語る人 ${o.getState().renown[`p${id}`]?.value ?? 0}`
    );
  }
}
{
  // 違いの広がり：記憶・W が初めて違った人の数を、行いからの拍で並べる
  for (const k of ['記憶', 'W']) {
    const beats = [...firstDiff.entries()].filter(([, v]) => v[k] !== undefined).map(([id, v]) => [v[k] - first, id]).sort((p, q) => p[0] - q[0]);
    console.log(`${k}が初めて違った順（行いからの拍:番号）：${beats.slice(0, 24).map(([b, id]) => `${b}:#${id}`).join(' ')}（計 ${beats.length}人）`);
  }
}
console.log('行いなし', JSON.stringify(pick(idle)));
console.log('行いあり', JSON.stringify(pick(acted)));
