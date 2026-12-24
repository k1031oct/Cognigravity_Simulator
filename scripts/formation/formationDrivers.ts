/**
 * 異種の組が散る駆動の切り分け：止める駆動を1件ずつ変え、同じ入口から最大200拍だけ見る（強制した場面。実走の事例ではない。src は変えない）
 * 使い方: npx tsx scripts/formation/formationDrivers.ts <シード>
 *         npx tsx scripts/formation/formationDrivers.ts <シード> agents <初め> <数>   場面5・7だけを、個体の乱数を替えて並べる
 */
import { computeEnvClocks } from '../../src/models/WorldState';
import { feltTide } from '../../src/engine/space/Perception';
import { liveBondOf } from '../../src/engine/MateBonds';
import { beat, converted, metres, newWorld, place } from './pair';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const BEATS = 200;
const agentsMode = process.argv[3] === 'agents';

interface Case {
  name: string;
  start: number;
  level: number;
  cycle: 'home' | 'excursion';
  /** 潮の変わり目を感じさせない（次の拍の相を先に覚えさせる）＝潮で始まる帰還だけを止める */
  noTurn?: boolean;
  /** 置いた時に、今の潮の相は既に感じている（既定は未設定＝最初の拍が必ず「変わり目」になる。出生の鎖の入口と同じ） */
  knowsTide?: boolean;
  /** 佇みの時計を止める */
  linger?: boolean;
  /** 相手の W を正しく推量している（判断24 の前の読み方に当たる） */
  guess?: boolean;
  /** 位置を固定する */
  hold?: boolean;
}
const CASES: Case[] = [
  { name: '1 出生の鎖の入口・越境（段0.45・0拍）', start: 0, level: 0.45, cycle: 'excursion' },
  { name: '2 出生の鎖の入口・故郷（段0.66・0拍）', start: 0, level: 0.66, cycle: 'home' },
  { name: '3 1から潮の帰還だけ止める', start: 0, level: 0.45, cycle: 'excursion', noTurn: true },
  { name: '4 2から故郷の帯への引きだけ止める（越境中にして潮の帰還も止める）', start: 0, level: 0.66, cycle: 'excursion', noTurn: true },
  { name: '5 満ち始め（31拍）に越境中で置く。何も止めない', start: 31, level: 0.45, cycle: 'excursion', knowsTide: true },
  { name: '6 3に加えて佇みの時計も止める', start: 0, level: 0.45, cycle: 'excursion', noTurn: true, linger: true },
  { name: '7 5に加えて相手の W を正しく推量', start: 31, level: 0.45, cycle: 'excursion', knowsTide: true, guess: true },
  { name: '8 3に加えて相手の W を正しく推量', start: 0, level: 0.45, cycle: 'excursion', noTurn: true, guess: true },
  { name: '9 位置を固定（佇みはそのまま）', start: 0, level: 0.45, cycle: 'excursion', hold: true },
];

const phaseAt = (tick: number): 'low_tide' | 'high_tide' =>
  feltTide(computeEnvClocks({ tick, calendarSec: (tick - 1) * 360 + 1, mistBoost: 0 } as never)) > 0.52 ? 'high_tide' : 'low_tide';

const base = newWorld(seed);
const old = !converted(base.state);
console.log(`# シード${seed} ${old ? '変換前' : '変換後'}`);
const first = Number(process.argv[4] ?? 1);
const runs = agentsMode
  ? Array.from({ length: Number(process.argv[5] ?? 6) }, (_, i) => first + i).flatMap((g) => [CASES[4], CASES[6]].map((c) => ({ c, g })))
  : CASES.map((c) => ({ c, g: seed }));
for (const { c, g } of runs) {
  // 世界は場面ごとに作り直す（前の場面の歩みを持ち越さない。地形はシードで覚えられている）
  const p = place(newWorld(seed), c.start, ['highlander', 'abyssal'], c.level, g);
  const { state, f: hl, m: ab } = p;
  hl.genesis = 'conscious';
  hl.genesisTimer = 0;
  hl.awareOf = { kind: 'abyssal', id: ab.id };
  hl.awareX = ab.x;
  hl.awareY = ab.y;
  hl.awareSeen = state.tick;
  ab.cycleState = c.cycle;
  if (c.knowsTide) ab.lastCyclePhase = phaseAt(state.tick + 1);
  const at = { hx: hl.x, hy: hl.y, ax: ab.x, ay: ab.y };
  const hold = c.hold ? (): void => { hl.x = at.hx; hl.y = at.hy; ab.x = at.ax; ab.y = at.ay; hl.vx = hl.vy = ab.vx = ab.vy = 0; } : undefined;
  let hits = 0;
  let stranded = 0;
  let lastHit = 0;
  let best = 0;
  let n = 0;
  let lingerEnd = -1;
  const d: number[] = [];
  const why = new Map<string, number>();
  let leftBy = '';
  let hlLeft = '';
  while (n < BEATS && hl.genesis === 'conscious' && hl.partnerId === null) {
    if (c.noTurn) ab.lastCyclePhase = phaseAt(state.tick + 1);
    if (c.linger) hl.genesisTimer = 1;
    if (c.guess) for (const [x, o] of [[hl, ab], [ab, hl]] as const) {
      const e = x.contacts.find((k) => k.fromId === o.id);
      if (e) e.guessW = [...o.w] as [number, number, number, number];
    }
    beat(p, [hl, ab], hold);
    n++;
    if (hl.cycleState === 'stranded' && (ab.cycleState as string) === 'stranded') stranded++;
    if (lingerEnd < 0 && hl.genesisTimer >= 70) lingerEnd = n;
    const e = hl.bondWith.find((x) => x.id === ab.id);
    if ((e && e.t === state.tick) || hl.partnerId !== null) { hits++; lastHit = n; }
    best = Math.max(best, Math.min(liveBondOf(state, hl, ab.id), liveBondOf(state, ab, hl.id)));
    const m = metres(p);
    if (n <= 6 || n === 30 || n === 60) d.push(+m.toFixed(0));
    if (!leftBy && m >= 136) { leftBy = `${n}拍 海:${ab.intent}${ab.homeward ? `（帰還の理由 ${ab.homeward.reason}）` : ''}`; hlLeft = hl.intent; }
    const k = `${ab.intent}`;
    why.set(k, (why.get(k) ?? 0) + 1);
  }
  if (agentsMode) {
    console.log(JSON.stringify({ 個体の乱数: g, 場面: c.name.slice(0, 1), 成立: hl.partnerId !== null ? n : null, 蓄積した拍: hits, 双方の蓄積の最大: +best.toFixed(2) }));
    continue;
  }
  console.log(JSON.stringify({
    場面: c.name, 結果: hl.partnerId !== null ? `成立 ${n}拍` : hl.genesis !== 'conscious' ? `登り終えて閉じた ${n}拍` : `${n}拍で打ち切り`,
    蓄積した拍: hits, 最後に蓄積した拍: lastHit, 双方の蓄積の最大: +best.toFixed(2), '1〜6・30・60拍の距離m': d, 接触圏を出た時: leftBy || 'なし', その時の山の民: hlLeft, 佇みの終わり: lingerEnd, 双方残留の拍: stranded, 山の民は反抗者: hl.isRebel,
    海の民の意図の拍: Object.fromEntries(why),
  }));
}
