/**
 * 襲われた時の呼び声の判断3件（待たない・見失えば終わる・子も呼ぶ）の実走の数え上げ（合否は評価しない。src の振る舞いには触らない）。
 *
 * 使い方: npx tsx scripts/intervention/checkAttackVoice.ts <シード> <adult|child|player> [離す距離 m=400] [交わす拍=40]
 *   人間12人（child では6人を子にする）を置いて言葉を交わさせ、1人を輪から離して霧狼に襲わせる（置く・離す・襲わせるのは強制。傷・声・応えは既存のまま）。
 *   襲われた拍・声の拍・聞き取った人・向かった人・着いた人、見失って困りごとが終わる拍と傷の残り、再び襲わせた時の声を、拍ごとに追う
 */
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { insertPlayer, placeManual, setManual } from '../../src/engine/PlayerCharacters';
import { orderAct, troubleOf } from '../../src/engine/PlayerActs';
import { newPacket, utter } from '../../src/engine/InformationPropagation';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { launchFromDen } from '../../src/engine/ThreatSystem';
import { denPlace } from '../../src/engine/space/ThreatDens';
import { guessOf } from '../../src/engine/WInference';
import { SeededRandom } from '../../src/utils/prng';
import { metersToNorm } from '../../src/data/worldScale';
import { stepBeat } from '../timescale/clock';

declare const process: { argv: string[] };
const [seedA, who = 'adult', awayA = '400', warmA = '40'] = process.argv.slice(2);
const seed = Number(seedA);
const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seed);
const s = e.getState();
const M = (v: number): number => metersToNorm(s.scale, v);
const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y) * s.scale.sizeM;
const alive = (a: WorldAgent): boolean => s.agents.includes(a);

for (let i = 0; i < 20; i++) stepBeat(e);
const natives = s.agents.filter((a) => a.species === 'highlander');
const near = (a: WorldAgent): number => natives.filter((o) => dist(o, a) <= 15).length;
const c = natives.reduce((p, q) => (near(q) > near(p) ? q : p));
const at = { x: c.x, y: c.y };
const rng = new SeededRandom(seed);
const hs: WorldAgent[] = [];
for (let k = 0; k < 12; k++) {
  const h = new WorldAgent(s.nextId++, 'human', at.x + M(4 * (k % 4)), at.y + M(4 * Math.floor(k / 4)), s, rng);
  h.age = Math.round(h.maxAge * (who === 'child' && k % 2 ? 0.12 : 0.4));
  h.newbornChecked = true;
  hs.push(h);
}
// 速さのため、場面から 2 km より遠い個体は初めに外す（強制した状態）
s.agents = s.agents.filter((o) => dist(o, at) <= 2000);
s.agents.push(...hs);
s.agentGrid = null;
let me: WorldAgent | null = null;
if (who === 'player') {
  me = insertPlayer(s, 'mediator', c);
  setManual(s, me.id);
}
for (let k = 0; k < Number(warmA); k++) {
  const l = hs.filter(alive);
  if (me && l.length) placeManual(s, l[k % l.length].x + M(2), l[k % l.length].y);
  // 知り合う：襲わせる側の1人に、鉱脈の話を語らせる（強制した発話。届き方・推量の付き方は既存のまま）
  const talker = me ?? l.filter((h) => h.isAdultAge === (who !== 'child'))[0];
  if (talker && k % 4 === 0) utter(s, computeEnvClocks(s), talker, newPacket(s, 'vein', talker.id, talker.x, talker.y, '鉱脈', talker.id), 1, 'voice');
  stepBeat(e);
}
const live = hs.filter(alive);
const known = (x: WorldAgent): number => live.filter((o) => o !== x && guessOf(o, x.id)).length;
const pool = me ? [me] : live.filter((h) => h.isAdultAge === (who !== 'child'));
const v = pool.reduce((p, q) => (known(q) > known(p) ? q : p));
const place = (): void => {
  const r = live.filter((o) => o !== v && alive(o));
  const x = r.reduce((p, o) => p + o.x, 0) / r.length + M(Number(awayA));
  const y = r.reduce((p, o) => p + o.y, 0) / r.length;
  if (v === me) placeManual(s, x, y);
  else {
    v.x = x;
    v.y = y;
  }
  s.agentGrid = null;
};
console.log(`拍 ${s.tick}：襲われる人 #${v.id}（${who}、大人の年 ${v.isAdultAge}）、この人への推量を持つ人間 ${known(v)}人／${live.length - 1}人`);

const heardNow = (): number => s.familyMeter.counts['応え手:聞き手（延べ）'] ?? 0;
let heard = heardNow();
const seen = new Set<string>();
let since = -1;
let asked = false;
let sos = s.missionStats.sos;
/** 1拍進め、変わったことを出す */
const step = (): void => {
  const hit0 = v.lastThreatHitTick;
  const went0 = new Set(s.agents.filter((o) => o.spatial.answering?.callerId === v.id).map((o) => o.id));
  stepBeat(e);
  const t = v.attacked;
  const h = heardNow();
  if (v.lastThreatHitTick !== hit0) console.log(`  拍 ${s.tick}：襲われた（体力 ${v.energy.toFixed(1)}）`);
  if (t && t.since !== since) {
    since = t.since;
    asked = false;
    console.log(`  拍 ${s.tick}：新しい困りごと（始まり ${t.since}）`);
  }
  if (t?.askedHelp && !asked) {
    asked = true;
    console.log(`  拍 ${s.tick}：声が上がった（襲われてから ${s.tick - t.since}拍、体力 ${v.energy.toFixed(1)}）。聞き取った人 ${h - heard}人（この拍の計）`);
  }
  heard = h;
  if (s.missionStats.sos !== sos) console.log(`  拍 ${s.tick}：世界の助けの声の数 ${sos}→${(sos = s.missionStats.sos)}`);
  if (!t && since >= 0 && !seen.has(`end${since}`)) {
    seen.add(`end${since}`);
    console.log(`  拍 ${s.tick}：困りごとが終わった（最後に襲われた拍 ${v.lastThreatHitTick}・最後に知覚した拍 ${v.spatial.threatSeen}・体力 ${v.energy.toFixed(1)}・生きている ${alive(v)}）`);
  }
  for (const o of s.agents) {
    const r = o.spatial.answering;
    if (r?.callerId === v.id && !went0.has(o.id)) console.log(`  拍 ${s.tick}：#${o.id}（${o.species}）が向かった：隔たり ${dist(o, r).toFixed(0)}m・体力 ${o.energy.toFixed(0)}・本人の推量 ${guessOf(o, v.id) ? 'あり' : 'なし'}`);
    if (!r && went0.has(o.id)) console.log(`  拍 ${s.tick}：#${o.id} が向かうのを終えた：呼び手との隔たり ${dist(o, v).toFixed(0)}m`);
  }
};
const help = (): void => {
  const n = s.players.acts?.length ?? 0;
  orderAct(s, { kind: 'help' });
  for (let k = 0; k < 6 && (s.players.acts?.length ?? 0) === n; k++) step();
  const x = s.players.acts!.at(-1)!;
  console.log(`  拍 ${x.tick}：行い help ${x.ok ? '成' : '否'}「${x.note}」・向かった [${x.went ?? []}]`);
};

for (let round = 1; round <= 2 && alive(v); round++) {
  place();
  console.log(`襲撃 ${round} 回目（輪から ${awayA}m 離す）。表示 ${JSON.stringify(troubleOf(s, v))}`);
  const w = s.wild.roster.find((x) => x.kind === 'mist_wolf' && !x.out && !x.apex && x.denId !== null)!;
  launchFromDen(s, w, denPlace(s, w.denId ?? undefined)!);
  const beast = s.threats.find((x) => x.id === w.id)!;
  const hit0 = v.lastThreatHitTick;
  // 2度傷を負うまで、そばに置く（強制）
  let hits = 0;
  for (let k = 0; k < 20 && hits < 2 && alive(v); k++) {
    beast.x = v.x + M(1);
    beast.y = v.y;
    beast.retreating = false;
    const h = v.lastThreatHitTick;
    step();
    if (v.lastThreatHitTick !== h) hits++;
    if (v === me && v.attacked && hits === 1) {
      console.log(`  表示 ${JSON.stringify(troubleOf(s, v))}`);
      help();
      help();
    }
  }
  if (v.lastThreatHitTick === hit0) console.log('  襲われなかった');
  // 獣を世界から除く（強制）。巣の名簿には戻す
  s.threats = s.threats.filter((x) => x !== beast);
  w.out = false;
  console.log(`  拍 ${s.tick}：獣を除いた（体力 ${v.energy.toFixed(1)}）`);
  for (let k = 0; k < 90 && alive(v) && (v.attacked || s.agents.some((o) => o.spatial.answering?.callerId === v.id)); k++) step();
  if (v === me) help();
}
console.log(`終わり 拍 ${s.tick}：生きている ${alive(v)}。駆けつけ ${JSON.stringify(Object.fromEntries(Object.entries(s.familyMeter.counts).filter(([k]) => k.startsWith('駆けつけ:'))))}`);
