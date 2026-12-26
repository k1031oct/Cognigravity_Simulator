/**
 * 場の計算（基準 b184cc8 → 実装 a382430）の構造確認。**実走の事例ではない**（位置・被覆・時刻・体を強制する）。
 * 実装の意図（各ファイル冒頭のコメントと data/fieldRules の値）を、実装の式の写しでなく別の道筋で確かめる：
 * 時系列からの当てはめ、地理の標高・要素から自分で作った通行の規則、灰の2つの面積から出した半径、量の帳簿など。
 *
 * 使い方：tsx scripts/fields/fieldStructureCheck.ts [シード=1000] [基準の作業コピー（霧の前後比較。省くと比較なし）] [項目=abcdefg]
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { newEngine } from '../timescale/lib';
import { stepBeat } from '../timescale/clock';
import { ELEMENTS } from '../../src/data/landforms';
import { BEAT_SECONDS, BEATS_PER_DAY } from '../../src/data/timeScale';
import { activeGeography, geoIndex, levelOf, nearestInLevels, GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M } from '../../src/models/geo/GeoGrid';
import { ENCLOSED_CELL, placeMapsOf, SHUT_E, SHUT_N, SHUT_S, SHUT_W } from '../../src/models/geo/PlaceMaps';
import { computeEnvClocks } from '../../src/models/WorldState';
import { WorldAgent } from '../../src/models/WorldAgent';
import { moveAgent } from '../../src/models/AgentMotion';
import { COARSE_CELLS, COARSE_COLS, COARSE_PER_X, COARSE_PER_Y, GROUND_COLS, GROUND_PER_X, GROUND_PER_Y, groundIndex } from '../../src/models/SpaceTypes';
import { heightAt, seaAt, stepTerrain, waterDepth } from '../../src/engine/space/Terrain';
import { perceive } from '../../src/engine/space/Perception';
import { coverAt, coverOf, restoreByGreen, treadOn } from '../../src/engine/space/Vegetation';
import { wearGround } from '../../src/engine/space/Ground';
import { beginSpace } from '../../src/engine/space/SpaceSystem';
import { walkTo } from '../../src/engine/space/Barriers';
import { moveThreats, type Threat } from '../../src/engine/ThreatSystem';
import { newDwelling, processExposure, stormExposure } from '../../src/engine/Exposure';
import { processLifeCycleAndFates } from '../../src/engine/FateAndMortalityProcessor';
import { stepCoarseField, windSpeedAt } from '../../src/engine/space/CoarseField';
import { depositHere, noticedStore, stepStores, storeTotal } from '../../src/engine/space/FoodStores';
import { eatFromPlace, haulFromTrip, storeStep } from '../../src/engine/PlaceStoring';
import { loadKg } from '../../src/engine/space/Load';
import { dayOfYearAt } from '../../src/models/SkyClock';
import { SeededRandom } from '../../src/utils/prng';
import { THREAT_DEFINITIONS } from '../../src/data/threats';

declare const process: { argv: string[]; exitCode?: number };
const seed = Number(process.argv[2] ?? 1000);
const baseRoot = process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : null;
const only = process.argv[4] ?? 'abcdefg';

const engine = newEngine(seed);
const state = engine.getState();
stepBeat(engine);
const g = activeGeography();
const maps = placeMapsOf(g);
const M = state.scale.sizeM;
const rng = new SeededRandom(seed ^ 0x55);
const original = state.agents.slice();

let fails = 0;
const say = (name: string, c: boolean, text: string): void => {
  if (!c) fails++;
  console.log(`${c ? '成立' : '【不成立】'} ${name}：${text}`);
};
const note = (name: string, text: string): void => console.log(`測定 ${name}：${text}`);
const head = (t: string): void => console.log(`\n## ${t}`);
let t0 = Date.now();
const lap = (): void => {
  console.log(`（${((Date.now() - t0) / 1000).toFixed(1)} 秒）`);
  t0 = Date.now();
};

const mk = (species: 'human' | 'abyssal' | 'highlander', x: number, y: number): WorldAgent => {
  const a = new WorldAgent(state.nextId++, species, x, y, state, rng);
  Object.assign(a, { x, y, vx: 0, vy: 0, energy: 90, satiety: 80, dwelling: null, hasArmor: false, hasGear: false, clothing: 0, partnerId: null });
  a.age = a.maxAge * 0.4;
  return a;
};
const emptyLarder = (a: WorldAgent): void => {
  for (const k of Object.keys(a.larder.food)) (a.larder.food as Record<string, number>)[k] = 0;
};
const solo = (...as: WorldAgent[]): void => {
  state.agents = as;
  state.agentGrid = null;
  state.threats = [];
};
const setCover = (i: number, c: number): void => {
  state.space.vegetation.cover[i] = c;
  state.space.vegetation.touched[i] = state.tick;
};
const u = (k: number, i: number): number => {
  let h = Math.imul((seed ^ Math.imul(k, 0x9e3779b1)) | 0, 0x85ebca6b) ^ Math.imul(i, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const EL = (name: string): number => ELEMENTS.indexOf(name as (typeof ELEMENTS)[number]);
const geoXY = (i: number): { x: number; y: number } => ({ x: ((i % GEO_COLS) + 0.5) / GEO_PER_X, y: (Math.floor(i / GEO_COLS) + 0.5) / GEO_PER_Y });
const groundXY = (i: number): { x: number; y: number } => ({ x: ((i % GROUND_COLS) + 0.5) / GROUND_PER_X, y: (Math.floor(i / GROUND_COLS) + 0.5) / GROUND_PER_Y });
const home = g.homeland;
const inHomeBox = (k: number, i: number): { x: number; y: number } => ({ x: home.x + u(k, 2 * i), y: home.y + u(k, 2 * i + 1) });

/* ───────────── (a) 場所の潮 ───────────── */
function tide(): void {
  head('(a) 場所の潮');
  solo();
  const P = BEATS_PER_DAY / 2;
  // 朔望1回ぶんに近い、潮の周期の整数倍の長さ
  const N = P * 59;
  const { ratio, lag, basins } = maps.tide;
  const picks: number[] = [];
  const wanted = new Map<string, number>();
  for (let i = 0; i < ratio.length; i++) {
    const p = groundXY(i);
    if (!g.sea[geoIndex(p.x, p.y)]) continue;
    const key = `${ratio[i].toFixed(2)}|${Math.round(lag[i] * 4)}`;
    if (!wanted.has(key)) wanted.set(key, i);
  }
  const all = [...wanted.values()];
  for (let k = 0; k < all.length && picks.length < 24; k += Math.max(1, Math.floor(all.length / 24))) picks.push(all[k]);
  const open = picks.concat();
  let flat = -1;
  for (let i = 0; i < ratio.length && flat < 0; i++) if (ratio[i] === 1 && lag[i] === 0 && g.sea[geoIndex(groundXY(i).x, groundXY(i).y)]) flat = i;
  const outer: number[] = [];
  const series = open.map(() => [] as number[]);
  const flatDiff: number[] = [];
  const start = state.calendarSec;
  const tick0 = state.tick;
  // 岸の知覚：場所の海面の向きと、本人が持つ潮の向き
  const shores: WorldAgent[] = [];
  for (const i of open) {
    const p = groundXY(i);
    if (waterDepth(state, p.x, p.y) > 0) shores.push(mk('abyssal', p.x, p.y));
  }
  // 場所を増やす：水の中の点を、遅れの違う所から取る
  const seenLag = new Set<number>();
  for (let k = 0; k < 200000 && shores.length < 40; k++) {
    const p = { x: u(91, 2 * k) * 10, y: u(91, 2 * k + 1) * 10 };
    const i = groundIndex(p.x, p.y);
    const key = Math.round(lag[i] * 2) * 1000 + Math.round(ratio[i] * 100);
    if (waterDepth(state, p.x, p.y) > 2 && (!seenLag.has(key) || k % 500 === 0)) {
      seenLag.add(key);
      shores.push(mk('abyssal', p.x, p.y));
    }
  }
  let perceiveN = 0;
  let perceiveBad = 0;
  const prevSea = shores.map((a) => seaAt(state, a.x, a.y));
  for (let t = 1; t <= N; t++) {
    state.tick = tick0 + t;
    state.calendarSec = start + t * BEAT_SECONDS;
    const env = computeEnvClocks(state, false);
    stepTerrain(state, env.tideLevel);
    outer.push(state.space.terrain.seaLevel);
    open.forEach((i, k) => {
      const p = groundXY(i);
      series[k].push(seaAt(state, p.x, p.y));
    });
    if (flat >= 0) {
      const p = groundXY(flat);
      flatDiff.push(Math.abs(seaAt(state, p.x, p.y) - state.space.terrain.seaLevel));
    }
    shores.forEach((a, k) => {
      const now = seaAt(state, a.x, a.y);
      a.spatial.sensed = true;
      perceive(state, a, env, false);
      if (t > 1 && a.spatial.perceived.tide !== 0 && Math.abs(now - prevSea[k]) > 1e-6) {
        perceiveN++;
        if (a.spatial.perceived.tide !== (now > prevSea[k] ? 1 : -1)) perceiveBad++;
      }
      prevSea[k] = now;
    });
  }
  // 潮の周期の複素振幅（外洋と場所）
  const coef = (v: number[]): { re: number; im: number } => {
    let re = 0;
    let im = 0;
    for (let t = 0; t < v.length; t++) {
      re += v[t] * Math.cos((2 * Math.PI * t) / P);
      im += v[t] * Math.sin((2 * Math.PI * t) / P);
    }
    return { re, im };
  };
  const o = coef(outer);
  let worstR = 0;
  let worstL = 0;
  const rows: string[] = [];
  open.forEach((i, k) => {
    const c = coef(series[k]);
    const r = Math.hypot(c.re, c.im) / Math.hypot(o.re, o.im);
    let ph = Math.atan2(c.im, c.re) - Math.atan2(o.im, o.re);
    ph = ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    const lagM = (ph / (2 * Math.PI)) * P;
    const want = ((lag[i] % P) + P) % P;
    const dl = Math.min(Math.abs(lagM - want), P - Math.abs(lagM - want));
    worstR = Math.max(worstR, Math.abs(r - ratio[i]));
    if (ratio[i] > 0.05) worstL = Math.max(worstL, dl);
    if (rows.length < 8) rows.push(`比 ${ratio[i].toFixed(3)}→実測 ${r.toFixed(3)}・遅れ ${lag[i].toFixed(2)}→実測 ${lagM.toFixed(2)}拍`);
  });
  say('a1 比1・遅れ0の所は外洋と一致', flat >= 0 && Math.max(...flatDiff) < 1e-9, flat < 0 ? '比1・遅れ0の海の升がない' : `${N}拍の差の最大 ${Math.max(...flatDiff).toExponential(1)} m`);
  say('a2 内海・湾の振幅比と遅れが PlaceMaps の値と合う', worstR < 0.02 && worstL < 0.5, `${open.length}か所、比の差の最大 ${worstR.toFixed(4)}、遅れの差の最大 ${worstL.toFixed(3)}拍。例：${rows.join('／')}`);
  say('a3 知覚した潮の向きが場所の海面と一致', perceiveN > 0 && perceiveBad / perceiveN < 0.005, `水の上の ${shores.length}人、比べた ${perceiveN}件のうち食い違い ${perceiveBad}件`);
  const rs = basins.map((b) => b.ratio);
  const lags = Array.from(lag);
  note('a 盆地', `内海の盆地 ${basins.length}、振幅比 ${Math.min(...rs).toFixed(3)}〜${Math.max(...rs).toFixed(3)}、地面の升の遅れ 最大 ${lags.reduce((m, x) => Math.max(m, x), 0).toFixed(1)}拍（周期 ${P}拍）、口のない盆地 ${basins.filter((b) => b.mouthM2 === 0).length}`);
  state.tick = tick0;
  state.calendarSec = start;
}

/* ───────────── (b) 植生 ───────────── */
function vegetation(): void {
  head('(b) 植生');
  const v = state.space.vegetation;
  const { cap, kind, ash } = maps.soil;
  const tick0 = state.tick;
  // 踏む
  let n = 0;
  let worst = 0;
  for (let i = 0; i < 4000 && n < 200; i++) {
    const p = inHomeBox(11, i);
    const c = groundIndex(p.x, p.y);
    if (cap[c] < 0.1) continue;
    const a = mk('human', p.x, p.y);
    a.spatial.sensed = true;
    a.spatial.lastX = p.x - 1 / GROUND_PER_X;
    a.spatial.lastY = p.y;
    if (groundIndex(a.spatial.lastX, a.spatial.lastY) === c) continue;
    solo(a);
    state.tick += 1;
    const before = coverAt(state, c);
    const treads = v.treads;
    wearGround(state);
    if (v.treads === treads) continue;
    n++;
    worst = Math.max(worst, Math.abs(before - coverAt(state, c) - 0.02));
  }
  say('b1 升へ踏み入ると被覆が0.02減る（wearGround 経由）', n > 50 && worst < 1e-6, `${n}升、0.02 との差の最大 ${worst.toExponential(1)}`);
  // 再生：時定数は設計版の Tick ×6拍（900・800・700）
  const tau: Record<number, number> = { 1: 900 * 6, 2: 800 * 6, 3: 700 * 6 };
  const res: string[] = [];
  let bad = 0;
  for (const k of [1, 2, 3]) {
    const c = cap.findIndex((x, i) => kind[i] === k && x > 0.3);
    if (c < 0) {
      res.push(`種類${k}の升なし`);
      continue;
    }
    setCover(c, cap[c]);
    state.tick = tick0 + 10;
    for (let j = 0; j < 10; j++) treadOn(state, c);
    const c0 = coverAt(state, c);
    const at = state.tick;
    let err = 0;
    for (const dt of [1, 17, 240, 5400, 20000]) {
      state.tick = at + dt;
      // 途中で何度読んでも同じ
      for (let j = 0; j < 5; j++) coverAt(state, c);
      err = Math.max(err, Math.abs(coverAt(state, c) - (cap[c] - (cap[c] - c0) * Math.exp(-dt / tau[k]))));
    }
    state.tick = at + tau[k] * 40;
    const back = coverAt(state, c);
    if (err > 1e-6 || Math.abs(back - cap[c]) > 1e-6) bad++;
    res.push(`種類${k}：上限 ${cap[c].toFixed(3)}、10回踏んで ${c0.toFixed(3)}、指数の式との差 ${err.toExponential(1)}、40τ 後 ${back.toFixed(3)}`);
  }
  say('b2 再生は読む間隔によらず、目標は土壌の上限', bad === 0, res.join('／'));
  // 上限の範囲
  let lo = Infinity;
  let hi = 0;
  let below = 0;
  let cnt = 0;
  for (let i = 0; i < cap.length; i++) {
    if (cap[i] <= 0) continue;
    cnt++;
    lo = Math.min(lo, cap[i]);
    hi = Math.max(hi, cap[i]);
    if (cap[i] < 0.05 - 1e-6) below++;
  }
  say('b3 上限が0.05〜1.3に入る（地面の升）', lo >= 0.05 - 1e-6 && hi <= 1.3 + 1e-6, `被覆を持つ ${cnt}升、最小 ${lo.toFixed(4)}・最大 ${hi.toFixed(4)}、0.05未満 ${below}升（海と陸が混じる升の平均を含む）`);
  // 灰：2つの面積（4.36・3.09 km²）から半径を出す
  const fresh = newEngine(seed).getState();
  const r15 = Math.sqrt(3.09e6 / Math.PI);
  const r05 = Math.sqrt(4.36e6 / Math.PI);
  const cr = maps.volcano.crater;
  let inN = 0;
  let inBad = 0;
  let outN = 0;
  let outBad = 0;
  let zero = 0;
  for (let i = 0; i < cap.length; i++) {
    const p = groundXY(i);
    const r = Math.hypot(p.x - cr.x, p.y - cr.y) * M;
    const c = fresh.space.vegetation.cover[i];
    if (cap[i] > 0 && c === 0) zero++;
    if (cap[i] <= 0) continue;
    if (r < r15 - 100) {
      inN++;
      if (c !== 0) inBad++;
    } else if (r > r15 + 100) {
      outN++;
      if (c !== cap[i]) outBad++;
    }
  }
  say('b4 灰が0.15 m以上の所は0から始まり、外は上限から始まる', inBad === 0 && outBad === 0 && inN > 0, `半径 ${r15.toFixed(0)} m（0.05 m の線は ${r05.toFixed(0)} m）。内側 ${inN}升で0でない ${inBad}、外側 ${outN}升で上限でない ${outBad}、0で始まる升 ${zero}、灰の記録がある升 ${ash.filter((x) => x > 0).length}`);
  // 洞窟
  state.tick = tick0 + 1;
  const cave = state.space.places.find((p) => p.kind === 'cave');
  const richest = cap.indexOf(hi);
  const a = mk('highlander', cave ? cave.x : groundXY(richest).x, cave ? cave.y : groundXY(richest).y);
  solo(a);
  setCover(groundIndex(a.x, a.y), 1.2);
  if (cave) {
    beginSpace(state, computeEnvClocks(state, false));
    const e0 = a.energy;
    restoreByGreen(state, a, 100, 1);
    say('b5 洞窟の中では被覆0', a.spatial.underground && coverOf(state, a) === 0 && a.energy === e0, `underground=${a.spatial.underground}、有効な被覆 ${coverOf(state, a)}、足元の升の被覆 ${coverAt(state, groundIndex(a.x, a.y)).toFixed(2)}`);
  } else say('b5 洞窟の中では被覆0', false, '洞窟の場所がこのシードにない（未確認）');
  // 食べて戻る体力
  a.spatial.underground = false;
  const c = groundIndex(a.x, a.y);
  const gain = (cover: number, beats: number, share: number): number => {
    setCover(c, cover);
    a.energy = 10;
    restoreByGreen(state, a, beats, share);
    return a.energy - 10;
  };
  say('b6 被覆0.35以下では食べても戻らない', gain(0, 60, 1) === 0 && gain(0.2, 60, 1) === 0 && gain(0.35, 60, 1) <= 1e-9 && gain(0.36, 60, 1) > 0, `0.35→${gain(0.35, 60, 1).toExponential(1)}、0.36→${gain(0.36, 60, 1).toFixed(4)}`);
  let per = 0;
  for (const cv of [0.4, 0.7, 1, 1.15, 1.3]) for (const sh of [0.3, 1, 2]) for (const bt of [1, 7, 60]) per = Math.max(per, gain(cv, bt, sh) / bt);
  say('b7 1拍あたり0.12を超えない', per <= 0.12 + 1e-9, `条件を振った最大 ${per.toFixed(4)}／拍`);
  // 判断の側が読んでいない
  const walk = (d: string): string[] => (readdirSync(d) as string[]).flatMap((f: string): string[] => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]));
  const src = new URL('../../src', import.meta.url).pathname;
  const hits = walk(src)
    .filter((f) => f.endsWith('.ts'))
    .flatMap((f) =>
      (readFileSync(f, 'utf8') as string)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .map((l) => l.replace(/\/\/.*$/, ''))
        .filter((l) => /coverAt|coverNear|perceived\.green|\bgreenNear\b|pv\.green|space\.vegetation|space\/Vegetation/.test(l))
        .map(() => f.slice(src.length + 1)),
    );
  const files = [...new Set(hits)];
  const allowed = new Set(['engine/space/Vegetation.ts', 'engine/space/Perception.ts', 'engine/space/Ground.ts', 'engine/ThreatSystem.ts', 'engine/render3d/Scene3D.ts', 'models/SpaceTypes.ts', 'engine/NativeMetabolism.ts', 'engine/PopulationCarryingCapacity.ts']);
  say('b8 判断（W・推測・申し出・行き先）の側は植生を読まない', files.every((f) => allowed.has(f)), `植生に触れるファイル：${files.join('、')}（知覚・身体〔食事・傷〕・踏み・表現だけ）`);
  state.tick = tick0;
}

/* ───────────── (c) 通れない地形 ───────────── */
function barriers(): void {
  head('(c) 通れない地形');
  const shut = maps.shut;
  const CLIFF = EL('cliff');
  const mouth = new Uint8Array(CELLS);
  for (const c of g.caves) mouth[c.cell] = 1;
  const lava = maps.volcano.lava;
  const wall = (i: number): boolean => (g.element[i] === CLIFF && !mouth[i]) || lava[i] === 1;
  const surf = (i: number): number => Math.max(0, g.elevation[i]);
  const rule = (i: number, j: number): boolean => {
    const d = Math.floor(i / GEO_COLS) === Math.floor(j / GEO_COLS) ? CELL_W_M : CELL_H_M;
    return (!mouth[i] && !mouth[j] && Math.abs(surf(i) - surf(j)) / d > 0.8) || (wall(j) && !wall(i));
  };
  const nb = (i: number): [number, number][] => {
    const c = i % GEO_COLS;
    const r = Math.floor(i / GEO_COLS);
    const out: [number, number][] = [];
    if (c + 1 < GEO_COLS) out.push([i + 1, SHUT_E]);
    if (c > 0) out.push([i - 1, SHUT_W]);
    if (r + 1 < GEO_ROWS) out.push([i + GEO_COLS, SHUT_S]);
    if (r > 0) out.push([i - GEO_COLS, SHUT_N]);
    return out;
  };
  const isShut = (i: number, j: number): boolean => nb(i).some(([k, bit]) => k === j && (shut[i] & bit) !== 0);
  let diff = 0;
  let forced = 0;
  let edges = 0;
  let closed = 0;
  for (let i = 0; i < CELLS; i++) {
    // 出口のない囲いだった升から、外へ出る向きに通した辺だけは、規則では塞がれていて通っている（PlaceMaps.openEnclosures）
    const enclosed = (maps.noStart[i] & ENCLOSED_CELL) !== 0;
    for (const [j] of nb(i)) {
      edges++;
      if (isShut(i, j)) closed++;
      if (isShut(i, j) === rule(i, j)) continue;
      if (enclosed && !isShut(i, j)) forced++;
      else diff++;
    }
  }
  say('c1 塞がれた辺が、地理から自分で作った規則（段差0.8超・岩壁/溶岩へ外から入れない）と一致', diff === 0, `向き付きの辺 ${edges}、塞がれ ${((100 * closed) / edges).toFixed(2)}%、食い違い ${diff}、出口のない囲いから外へ通した辺 ${forced}`);

  // 直線の区間：塞がれていないと答えた区間は、細かく刻んでも塞がれた辺を横切らない／当たった区間は、着いた所まで開いた辺だけで行ける
  const cellOf = (x: number, y: number): number => Math.min(GEO_ROWS - 1, Math.max(0, Math.floor(y * GEO_PER_Y))) * GEO_COLS + Math.min(GEO_COLS - 1, Math.max(0, Math.floor(x * GEO_PER_X)));
  const step = (a: number, b: number): boolean => {
    if (a === b) return true;
    const dc = (b % GEO_COLS) - (a % GEO_COLS);
    const dr = Math.floor(b / GEO_COLS) - Math.floor(a / GEO_COLS);
    if (Math.abs(dc) + Math.abs(dr) === 1) return !isShut(a, b);
    if (Math.abs(dc) === 1 && Math.abs(dr) === 1) {
      const h = a + dc;
      const v = a + dr * GEO_COLS;
      return (!isShut(a, h) && !isShut(h, b)) || (!isShut(a, v) && !isShut(v, b));
    }
    return false;
  };
  const within = (from: number, to: number, pad: number): boolean => {
    const c0 = Math.min(from % GEO_COLS, to % GEO_COLS) - pad;
    const c1 = Math.max(from % GEO_COLS, to % GEO_COLS) + pad;
    const r0 = Math.min(Math.floor(from / GEO_COLS), Math.floor(to / GEO_COLS)) - pad;
    const r1 = Math.max(Math.floor(from / GEO_COLS), Math.floor(to / GEO_COLS)) + pad;
    const seen = new Set([from]);
    const q = [from];
    while (q.length) {
      const i = q.pop()!;
      if (i === to) return true;
      for (const [j] of nb(i)) {
        const c = j % GEO_COLS;
        const r = Math.floor(j / GEO_COLS);
        if (seen.has(j) || c < c0 || c > c1 || r < r0 || r > r1 || isShut(i, j)) continue;
        seen.add(j);
        q.push(j);
      }
    }
    return false;
  };
  let segs = 0;
  let hits = 0;
  let crossed = 0;
  let unreachable = 0;
  for (let k = 0; segs < 200000 && k < 600000; k++) {
    const p = inHomeBox(21, k);
    const len = (u(22, k) * 120) / M;
    const ang = u(23, k) * Math.PI * 2;
    const nx = p.x + Math.cos(ang) * len;
    const ny = p.y + Math.sin(ang) * len;
    const to = walkTo(p.x, p.y, nx, ny);
    segs++;
    if (!to.hit) {
      let last = cellOf(p.x, p.y);
      const n = 400;
      for (let s = 1; s <= n; s++) {
        const c = cellOf(p.x + ((nx - p.x) * s) / n, p.y + ((ny - p.y) * s) / n);
        if (!step(last, c)) {
          crossed++;
          break;
        }
        last = c;
      }
      if (cellOf(to.x, to.y) !== cellOf(nx, ny)) crossed++;
    } else {
      hits++;
      if (!within(cellOf(p.x, p.y), cellOf(to.x, to.y), 0)) unreachable++;
    }
  }
  say('c2 無作為の区間（120 m まで）で塞がれた辺を越えない', crossed === 0 && unreachable === 0, `${segs}本（当たり ${hits}本）、素通りで塞がれた辺を横切る ${crossed}、当たって着いた所が開いた辺でつながらない ${unreachable}`);

  // 閉じ込め：始まりの土地の中央から行ける升と、そこへ戻れる升
  const bfs = (from: number[], forward: boolean): Uint8Array => {
    const seen = new Uint8Array(CELLS);
    const q = new Int32Array(CELLS);
    let tail = 0;
    for (const i of from) {
      seen[i] = 1;
      q[tail++] = i;
    }
    for (let headI = 0; headI < tail; headI++) {
      const i = q[headI];
      for (const [j] of nb(i)) {
        if (seen[j] || (forward ? isShut(i, j) : isShut(j, i))) continue;
        seen[j] = 1;
        q[tail++] = j;
      }
    }
    return seen;
  };
  let seedCell = -1;
  let best = 0;
  for (let k = 0; k < 6; k++) {
    const p = inHomeBox(31, k);
    const c = cellOf(p.x, p.y);
    if (g.sea[c]) continue;
    const size = bfs([c], true).reduce((t, x) => t + x, 0);
    if (size > best) {
      best = size;
      seedCell = c;
    }
  }
  const out = bfs([seedCell], true);
  const back = bfs([seedCell], false);
  let landTrapped = 0;
  let landNoEntry = 0;
  let trappedOpen = 0;
  for (let i = 0; i < CELLS; i++) {
    if (g.sea[i]) continue;
    if (!back[i]) {
      landTrapped++;
      if (!wall(i)) trappedOpen++;
    }
    if (!out[i]) landNoEntry++;
  }
  {
    let oneWay = 0;
    let oneWayHome = 0;
    let land = 0;
    const done = new Uint8Array(CELLS);
    const sizes: number[] = [];
    for (let i = 0; i < CELLS; i++) {
      if (g.sea[i]) continue;
      land++;
      if (!(out[i] && !back[i] && !wall(i))) continue;
      oneWay++;
      const c = geoXY(i);
      if (c.x >= home.x && c.x < home.x + 1 && c.y >= home.y && c.y < home.y + 1) oneWayHome++;
      if (done[i]) continue;
      // 同じくぼ地のまとまり（開いた辺でつながる、戻れない升どうし）
      const q = [i];
      done[i] = 1;
      let n = 0;
      while (q.length) {
        const k = q.pop()!;
        n++;
        for (const [j] of nb(k)) if (!done[j] && !g.sea[j] && out[j] && !back[j] && !wall(j) && !isShut(k, j)) { done[j] = 1; q.push(j); }
      }
      sizes.push(n);
    }
    sizes.sort((a, b) => b - a);
    note('c3b 入れるが戻れない升（岩壁・溶岩を除く）', `${oneWay}升（陸 ${land}升の ${((100 * oneWay) / land).toFixed(2)}%）、始まりの土地の中 ${oneWayHome}升、まとまり ${sizes.length}個、大きい順 ${sizes.slice(0, 5).join('・')}升。主なつながりは出発の升 ${seedCell} から`);
  }
  say('c3 閉じ込められる升がない（主なつながりへ戻れない陸の升）', landTrapped === 0, `戻れない陸の升 ${landTrapped}（うち岩壁・溶岩でない升 ${trappedOpen}）、外から入れない陸の升 ${landNoEntry}`);

  // 伝い歩き：つながっている出発点と行き先の組を、実際の moveAgent で歩かせる
  let tried = 0;
  let arrived = 0;
  let looping = 0;
  let crossings = 0;
  let velocityBad = 0;
  let blocked = 0;
  const examples: string[] = [];
  const t1 = Date.now();
  for (let k = 0; tried < 250 && k < 20000 && Date.now() - t1 < 30000; k++) {
    const p = inHomeBox(41, k);
    const len = (150 + u(42, k) * 1500) / M;
    const ang = u(43, k) * Math.PI * 2;
    const q = { x: p.x + Math.cos(ang) * len, y: p.y + Math.sin(ang) * len };
    const a0 = cellOf(p.x, p.y);
    const a1 = cellOf(q.x, q.y);
    if (g.sea[a0] || g.sea[a1] || !out[a0] || !back[a0] || !out[a1] || !back[a1] || q.x < 0.05 || q.y < 0.05) continue;
    const a = mk('human', p.x, p.y);
    solo(a);
    a.motion = { target: q, rel: 1, leave: null, cos: 1, sin: 0, partner: null, approach: null };
    tried++;
    const seen = new Set<number>();
    let lastNew = 0;
    let t = 0;
    let done = false;
    let prev = a0;
    const budget = 30000;
    for (; t < budget; t++) {
      const bx = a.x;
      const by = a.y;
      const before = state.space.stats.blockedMoves;
      a.energy = 90;
      moveAgent(a, state, 1 / 360, false);
      if (state.space.stats.blockedMoves > before) {
        blocked++;
        if (Math.abs(a.vx - (a.x - bx)) > 1e-12 || Math.abs(a.vy - (a.y - by)) > 1e-12) velocityBad++;
      }
      const c = cellOf(a.x, a.y);
      if (!step(prev, c)) crossings++;
      prev = c;
      if (!seen.has(c)) {
        seen.add(c);
        lastNew = t;
      }
      if (Math.hypot(q.x - a.x, q.y - a.y) <= 0.016) {
        done = true;
        break;
      }
    }
    if (done) arrived++;
    else {
      if (t - lastNew > budget / 2) looping++;
      if (examples.length < 5) examples.push(`(${p.x.toFixed(4)},${p.y.toFixed(4)})→(${q.x.toFixed(4)},${q.y.toFixed(4)}) 残り ${(Math.hypot(q.x - a.x, q.y - a.y) * M).toFixed(0)} m、訪れた升 ${seen.size}、最後に新しい升 ${lastNew}Tick`);
    }
  }
  say('c4 実際の歩みでも塞がれた辺を越えない・当たったら進んだ分だけが速度に残る', crossings === 0 && velocityBad === 0, `${tried}組、当たり ${blocked}回、越えた ${crossings}、速度が進んだ分と違う ${velocityBad}`);
  note('c5 伝い歩きで着けない例', `つながっている ${tried}組（150〜1650 m）のうち、30,000 Tick（拍で83拍）で着いた ${arrived}、着けない ${tried - arrived}（うち後半に新しい升が増えない＝同じ所を回る／止まる ${looping}）。例：${examples.join('／') || 'なし'}`);

  // 獣の移動：段の範囲への寄せ戻し（RANGE_SLIP）を含めて、塞がれた辺を越えるか
  let moves = 0;
  let through = 0;
  let through2 = '';
    const names = Object.keys(THREAT_DEFINITIONS) as Threat['kind'][];
    for (const kind of names) {
      const def = THREAT_DEFINITIONS[kind];
      let nk = 0;
      for (let k = 0; k < 20000 && nk < 400; k++) {
        const p = inHomeBox(51, k);
        const lv = levelOf(p);
        if (lv < def.rangeLevel[0] || lv > def.rangeLevel[1]) continue;
        const ang = u(52, k) * Math.PI * 2;
        const t = { id: 900000 + k, kind, x: p.x, y: p.y, hp: 100, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: p.y, goal: { ref: null, x: p.x + (Math.cos(ang) * 300) / M, y: p.y + (Math.sin(ang) * 300) / M, mult: 1, source: 'wander' } } as unknown as Threat;
        solo();
        state.threats = [t];
        let prev = cellOf(t.x, t.y);
        nk++;
        for (let s = 0; s < 400; s++) {
          moveThreats(state, 1, false);
          const c = cellOf(t.x, t.y);
          moves++;
          if (!step(prev, c) && !within(prev, c, 0)) {
            through++;
            if (!through2) through2 = `${def.label}、升 ${prev}→${c}、座標 (${t.x.toFixed(4)},${t.y.toFixed(4)})、高さ ${g.elevation[prev].toFixed(0)}→${g.elevation[c].toFixed(0)} m`;
            break;
          }
          prev = c;
        }
      }
    }
    // c6b：段の範囲への寄せ直し（moveThreats の nearestInLevels）は walkTo を通らない。寄せ直しの幅（64 m）の内で、間が塞がれた行き先を返す点があるかを探す
  {
    let near = 0;
    let across = 0;
    let ex = '';
    for (let k = 0; k < 400000; k++) {
      const q = inHomeBox(55, k);
      const def = THREAT_DEFINITIONS[names[k % names.length]];
      const p2 = nearestInLevels(q.x, q.y, def.rangeLevel[0], def.rangeLevel[1]);
      const d = Math.hypot(p2.x - q.x, p2.y - q.y) * M;
      if (d === 0 || d > 64) continue;
      near++;
      const a0 = cellOf(q.x, q.y);
      const a1 = cellOf(p2.x, p2.y);
      if (walkTo(q.x, q.y, p2.x, p2.y).hit && !within(a0, a1, 0)) {
        across++;
        if (!ex) ex = `${def.label}：(${q.x.toFixed(5)},${q.y.toFixed(5)})→(${p2.x.toFixed(5)},${p2.y.toFixed(5)}) ${d.toFixed(0)} m、高さ ${g.elevation[a0].toFixed(0)}→${g.elevation[a1].toFixed(0)} m`;
      }
    }
    note('c6b 寄せ直しが塞がれた所を飛び越える点', `寄せ直しの幅の内で行き先が変わる点 ${near}、うち直線が塞がれ外接の範囲にも通り道がない ${across}${ex ? `。例：${ex}` : ''}`);
  }
  say('c6 獣も塞がれた辺を越えない（moveThreats 全体）', through === 0, `${names.length}種、のべ ${moves}歩、塞がれた辺の向こうへ移った獣 ${through}${through2 ? `。例：${through2}` : ''}`);
}

/* ───────────── (d) 傷 ───────────── */
function wounds(): void {
  head('(d) 傷と致命打');
  const tick0 = state.tick;
  state.tick = tick0 + 100;
  let p = inHomeBox(61, 0);
  for (let k = 1; g.sea[geoIndex(p.x, p.y)]; k++) p = inHomeBox(61, k);
  const a = mk('human', p.x, p.y);
  const other = mk('human', p.x + 60 / M, p.y);
  const c = groundIndex(a.x, a.y);
  const threat = (): Threat => {
    const kind = 'wolf' as Threat['kind'];
    return { id: 777, kind, x: a.x, y: a.y, hp: 100, leaderId: null, fed: 0, retreating: false, bornTick: state.tick, homeY: a.y, goal: { ref: null, x: a.x, y: a.y, mult: 0, source: 'wander' } } as unknown as Threat;
  };
  let tName = '';
    const kind = (Object.keys(THREAT_DEFINITIONS) as Threat['kind'][])[0];
    tName = THREAT_DEFINITIONS[kind].label;
    const hit = (cover: number, mt: number, people: WorldAgent[]): { loss: number; fatal: boolean } => {
      solo(...people);
      setCover(c, cover);
      const t = { ...threat(), kind };
      state.threats = [t];
      state.motionTick = mt;
      a.energy = 90;
      const f0 = state.threatEncounters.fatal.human;
      moveThreats(state, 1, false);
      return { loss: 90 - a.energy, fatal: state.threatEncounters.fatal.human > f0 };
    };
    a.spatial.threatSeen = state.tick;
    const l0 = hit(0, 5, [a]).loss;
    const l5 = hit(0.5, 5, [a]).loss;
    const l1 = hit(1, 5, [a]).loss;
    const l13 = hit(1.3, 5, [a]).loss;
    say('d1 被覆1で傷が70%減る', l0 > 0 && Math.abs(l1 / l0 - 0.3) < 1e-6 && Math.abs(l5 / l0 - 0.65) < 1e-6 && Math.abs(l13 - l1) < 1e-9, `${tName}：被覆0で ${l0.toFixed(2)}、0.5で ${(l5 / l0).toFixed(3)}倍、1で ${(l1 / l0).toFixed(3)}倍、1.3で ${(l13 / l0).toFixed(3)}倍`);
    a.spatial.threatSeen = -9999;
    a.spatial.underground = false;
    const rate = (cover: number, people: WorldAgent[], n = 20000): number => {
      let f = 0;
      for (let i = 1; i <= n; i++) if (hit(cover, i * 7 + 3, people).fatal) f++;
      return f / n;
    };
    const open = rate(0.1, [a]);
    say('d2 開けた所・単独・未知覚の命中で、致命打は約5%', Math.abs(open - 0.05) < 0.006, `${(100 * open).toFixed(2)}%（20,000回）`);
    const notAlone = rate(0.1, [a, other], 3000);
    const covered = rate(0.36, [a], 3000);
    a.spatial.threatSeen = state.tick - 1;
    const seenR = rate(0.1, [a], 3000);
    a.spatial.threatSeen = -9999;
    a.spatial.underground = true;
    const under = rate(0.1, [a], 3000);
    a.spatial.underground = false;
    a.dwelling = newDwelling(state, a, a.x, a.y);
    const inHouse = rate(0.1, [a], 3000);
    a.dwelling = null;
    say('d3 それ以外では致命打がない', notAlone + covered + seenR + under + inHouse === 0, `そばに人 ${notAlone}・被覆0.36 ${covered}・脅威に気づいていた ${seenR}・穴の中 ${under}・住まいの中 ${inHouse}`);
    let mt = 1;
    while (!hit(0.1, mt, [a]).fatal) mt++;
    const e = a.energy;
    state.agents = [a];
    processLifeCycleAndFates(state, rng);
    say('d4 致命打の人は生死の処理で亡くなる', !state.agents.includes(a) && e <= -50, `命中後の体力 ${e.toFixed(1)}`);
    state.tick = tick0;
}

/* ───────────── (e) 嵐 ───────────── */
function storm(): void {
  head('(e) 嵐');
  const tick0 = state.tick;
  const sec0 = state.calendarSec;
  const cr = maps.volcano.crater;
  const heightM = new Float64Array(COARSE_CELLS);
  const water = new Float64Array(COARSE_CELLS);
  const sx = GEO_COLS / COARSE_COLS;
  const sy = GEO_ROWS / (COARSE_CELLS / COARSE_COLS);
  for (let i = 0; i < CELLS; i++) {
    const q = Math.floor(Math.floor(i / GEO_COLS) / sy) * COARSE_COLS + Math.floor((i % GEO_COLS) / sx);
    heightM[q] += Math.max(0, g.elevation[i]) / (sx * sy);
    if (g.sea[i] || g.river[i] || g.lakeDepth[i] > 0) water[q] += 1 / (sx * sy);
  }
  const ashR = Math.sqrt(4.36e6 / Math.PI);
  const air = (x: number, y: number, heat: number, doy: number): number => {
    const q = Math.floor(y * COARSE_PER_Y) * COARSE_COLS + Math.floor(x * COARSE_PER_X);
    const cos = (peak: number): number => Math.cos(((doy - peak) / 365) * Math.PI * 2);
    const cx = (Math.floor(x * COARSE_PER_X) + 0.5) / COARSE_PER_X;
    const cy = (Math.floor(y * COARSE_PER_Y) + 0.5) / COARSE_PER_Y;
    const r = Math.hypot(cx - cr.x, cy - cr.y) * M;
    const geo = r > ashR + 0.5 ? 0 : 4.5 * Math.pow(0.6 / 4.5, r / ashR);
    return 17.5 + (1 - water[q]) * 10 * cos(211) + water[q] * 5 * cos(236) + 5 * heat - 0.0065 * heightM[q] + geo;
  };
  const a = mk('human', 0.5, 0.5);
  solo(a);
  let n = 0;
  let bad = 0;
  let yes = 0;
  let wetStorm = 0;
  let wetN = 0;
  for (let k = 0; k < 60000; k++) {
    const x = 0.05 + u(71, k) * 9.9;
    const y = 0.05 + u(72, k) * 9.9;
    state.calendarSec = Math.floor(u(73, k) * 365) * 86400 + 43200;
    Object.assign(a, { x, y });
    a.spatial.sensed = true;
    a.spatial.heat = u(74, k) * 2 - 1;
    a.spatial.wind = u(75, k);
    const got = stormExposure(state, a) > 0;
    if (waterDepth(state, x, y) >= 0.5) {
      wetN++;
      if (got) wetStorm++;
      if (waterDepth(state, x, y) >= 2 && got) bad++;
      continue;
    }
    if (waterDepth(state, x, y) > 0) continue;
    const c = air(x, y, a.spatial.heat, dayOfYearAt(state.calendarSec));
    if (Math.abs(c - 10) < 0.05) continue;
    n++;
    const want = a.spatial.wind >= 0.55 && c <= 10;
    if (want) yes++;
    if (got !== want) bad++;
  }
  say('e1 嵐は風0.55以上かつ気温10°C以下（気温は地理から別に計算）、水中では起きない', bad === 0 && yes > 0, `陸 ${n}点（うち嵐の条件 ${yes}）で食い違い ${bad}、水の中 ${wetN}点のうち嵐 ${wetStorm}`);
  // 衣と住まい：嵐の有無の差
  state.calendarSec = 20 * 86400;
  let p = inHomeBox(76, 0);
  for (let k = 1; g.sea[geoIndex(p.x, p.y)] || g.river[geoIndex(p.x, p.y)] || heightAt(state, p.x, p.y) < 20; k++) p = inHomeBox(76, k);
  const env = computeEnvClocks(state, false);
  const loss = (wind: number, clothing: number, house: boolean): number => {
    Object.assign(a, { x: p.x, y: p.y, energy: 90, clothing, clothingSpecies: 'human', exposureLevel: 0, dwelling: house ? newDwelling(state, a, p.x, p.y) : null });
    a.spatial.sensed = true;
    a.spatial.heat = -1;
    a.spatial.wind = wind;
    a.spatial.mist = 0;
    // 本人の順番の拍を1回だけ通す
    for (let t = 0; t < 1000; t++) {
      state.tick = tick0 + t;
      solo(a);
      processExposure(state, env);
      if (a.exposureLevel !== 0 || a.energy !== 90) break;
    }
    return 90 - a.energy;
  };
  const d = (c: number, h: boolean): number => loss(0.9, c, h) - loss(0.1, c, h);
  const none = d(0, false);
  const cloth = d(1, false);
  const house = d(0, true);
  say('e2 住まいと衣で嵐の削れが減る', none > 0 && cloth < none && house < none, `気温 ${air(p.x, p.y, -1, dayOfYearAt(state.calendarSec)).toFixed(1)}°C、嵐の分の削れ：裸 ${none.toFixed(3)}、衣 ${cloth.toFixed(3)}、住まい ${house.toFixed(3)}`);
  state.tick = tick0;
  state.calendarSec = sec0;
}

/* ───────────── (f) 霧 ───────────── */
async function fog(): Promise<void> {
  head('(f) 霧（粗い層だけを4日）');
  const roots: [string, string][] = [['実装', new URL('../..', import.meta.url).pathname.replace(/\/$/, '')]];
  if (baseRoot) roots.unshift(['基準', baseRoot]);
  const result: Record<string, { series: number[]; law: number[]; ridge: number; hollow: number; homeAll: number; thick: number }> = {};
  for (const [name, root] of roots) {
    const W = await import(`${root}/src/models/WorldState.ts`);
    const C = await import(`${root}/src/engine/space/CoarseField.ts`);
    const G = await import(`${root}/src/models/Geography.ts`);
    const s = W.createInitialWorldState(seed);
    const f = s.space.field;
    const ridge: number[] = [];
    const hollow: number[] = [];
    const homeCells: number[] = [];
    for (let i = 0; i < COARSE_CELLS; i++) {
      const p = { x: ((i % COARSE_COLS) + 0.5) / COARSE_PER_X, y: (Math.floor(i / COARSE_COLS) + 0.5) / COARSE_PER_Y };
      if (G.inHomeland(p)) homeCells.push(i);
      if (G.bandAt(p.x, p.y) > 2) continue;
      if (f.hollow[i] > 0.65) hollow.push(i);
      else if (f.hollow[i] < 0.35) ridge.push(i);
    }
    const r = { series: [] as number[], law: [] as number[], ridge: 0, hollow: 0, homeAll: 0, thick: 0 };
    const mean = (ids: number[]): number => ids.reduce((t, i) => t + f.mist[i], 0) / ids.length;
    for (let t = 1; t <= 4 * BEATS_PER_DAY; t++) {
      s.tick = t;
      s.calendarSec = t * BEAT_SECONDS;
      const env = W.computeEnvClocks(s, false);
      C.stepCoarseField(s.space, env, seed, t);
      if (t <= 2 * BEATS_PER_DAY) continue;
      let sum = 0;
      for (let i = 0; i < COARSE_CELLS; i++) sum += f.mist[i];
      r.series.push(sum / COARSE_CELLS);
      r.law.push(env.mistLevel);
      r.ridge += mean(ridge) / (2 * BEATS_PER_DAY);
      r.hollow += mean(hollow) / (2 * BEATS_PER_DAY);
      r.homeAll += mean(homeCells) / (2 * BEATS_PER_DAY);
      r.thick += homeCells.filter((i) => f.mist[i] > 0.45).length / homeCells.length / (2 * BEATS_PER_DAY);
    }
    result[name] = r;
    const bad = f.mist.some((v: number) => !Number.isFinite(v) || v < 0 || v > 1);
    say(`f0 ${name}：霧が0〜1の有限の値`, !bad, `升 ${COARSE_CELLS}`);
  }
  const corr = (a: number[], b: number[]): number => {
    const m = (v: number[]): number => v.reduce((t, x) => t + x, 0) / v.length;
    const ma = m(a);
    const mb = m(b);
    let s = 0;
    let va = 0;
    let vb = 0;
    a.forEach((x, i) => {
      s += (x - ma) * (b[i] - mb);
      va += (x - ma) ** 2;
      vb += (b[i] - mb) ** 2;
    });
    return s / Math.sqrt(va * vb);
  };
  for (const [name, r] of Object.entries(result)) {
    const day = r.series.slice(0, BEATS_PER_DAY);
    const peak = day.indexOf(Math.max(...day));
    const lawPeak = r.law.slice(0, BEATS_PER_DAY).indexOf(Math.max(...r.law.slice(0, BEATS_PER_DAY)));
    const total = r.series.reduce((t, x) => t + x, 0) / r.series.length;
    let period = 0;
    for (let i = 0; i < BEATS_PER_DAY; i++) period = Math.max(period, Math.abs(r.series[i] - r.series[i + BEATS_PER_DAY]));
    note(`f ${name}`, `世界の平均 ${total.toFixed(4)}（最大 ${Math.max(...day).toFixed(3)}・最小 ${Math.min(...day).toFixed(4)}）、故郷の平均 ${r.homeAll.toFixed(4)}・濃霧(>0.45)の升 ${(100 * r.thick).toFixed(1)}%、山の尾根 ${r.ridge.toFixed(4)}・窪地 ${r.hollow.toFixed(4)}、霧律との相関 ${corr(r.series, r.law).toFixed(3)}、頂点 ${peak}拍（霧律 ${lawPeak}拍）、3日目と4日目の差の最大 ${period.toFixed(4)}`);
  }
  const imp = result['実装'];
  say('f1 尾根より窪地が濃い', imp.ridge < imp.hollow, `尾根 ${imp.ridge.toFixed(4)} ／ 窪地 ${imp.hollow.toFixed(4)}`);
  say('f2 霧律の1日周期が残る', corr(imp.series, imp.law) > 0.7, `霧律との相関 ${corr(imp.series, imp.law).toFixed(3)}`);
  if (result['基準']) {
    const m = (v: number[]): number => v.reduce((t, x) => t + x, 0) / v.length;
    note('f3 総量の前後差', `世界の平均 ${m(result['基準'].series).toFixed(4)} → ${m(imp.series).toFixed(4)}（${((m(imp.series) / m(result['基準'].series) - 1) * 100).toFixed(1)}%）、故郷 ${result['基準'].homeAll.toFixed(4)} → ${imp.homeAll.toFixed(4)}（${((imp.homeAll / result['基準'].homeAll - 1) * 100).toFixed(1)}%）`);
  }
  void stepCoarseField;
  void windSpeedAt;
}

/* ───────────── (g) 食料の蓄え ───────────── */
function stores(): void {
  head('(g) 食料の蓄え');
  const st = state.space.stores;
  st.list = [];
  for (const k of ['puts', 'put', 'takes', 'taken'] as const) Object.assign(st.stats[k], { human: 0, abyssal: 0, highlander: 0 });
  st.stats.rotted = 0;
  const people: WorldAgent[] = [];
  let p = inHomeBox(81, 0);
  for (let k = 1; g.sea[geoIndex(p.x, p.y)]; k++) p = inHomeBox(81, k);
  for (let i = 0; i < 12; i++) {
    const a = mk((['human', 'abyssal', 'highlander'] as const)[i % 3], p.x + (((i % 4) * 40) / M), p.y);
    emptyLarder(a);
    a.larder.food.fish = 3;
    a.larder.food.cured_meat = 1;
    people.push(a);
  }
  solo(...people);
  const sum = (a: WorldAgent): number => Object.values(a.larder.food).reduce((x, y) => x + y, 0);
  const inStores = (): number => st.list.reduce((t, s) => t + storeTotal(s), 0);
  let worst = 0;
  let out = 0;
  let inn = 0;
  let lost = 0;
  let farBad = 0;
  let farTried = 0;
  for (let k = 0; k < 3000; k++) {
    const a = people[Math.floor(u(82, k) * people.length)];
    const before = sum(a);
    const sb = inStores();
    const r = u(83, k);
    if (r < 0.45) {
      const done = depositHere(state, a, u(84, k) * 0.8);
      const moved = before - sum(a);
      inn += moved;
      worst = Math.max(worst, Math.abs(inStores() - sb - moved), Math.abs((done?.put ?? 0) - moved));
      a.larder.food.fish += 0.5;
    } else if (r < 0.9) {
      const near = st.list.some((s) => Math.hypot(s.x - a.x, s.y - a.y) * M <= 60);
      const sat = a.satiety;
      const got = eatFromPlace(state, a, u(85, k) * 0.6);
      void sat;
      out += got;
      worst = Math.max(worst, Math.abs(sb - inStores() - got), Math.abs(sum(a) - before));
      if (!near) {
        farTried++;
        if (got > 0) farBad++;
      }
    } else {
      stepStores(state);
      lost += sb - inStores();
    }
  }
  say('g1 量の釣り合い（置いた＝取った＋傷んだ＋残り。帳簿は自分で取る）', Math.abs(inn - out - lost - inStores()) < 1e-6 && worst < 1e-6, `置いた ${inn.toFixed(2)}・取った ${out.toFixed(2)}・傷んだ ${lost.toFixed(2)}・残り ${inStores().toFixed(2)}、1回ごとのずれの最大 ${worst.toExponential(1)}`);
  st.list = [];
  const a = people[0];
  const b = people[1];
  Object.assign(a, { x: p.x });
  a.larder.food.fish = 2;
  depositHere(state, a, 1);
  Object.assign(b, { x: p.x + 61 / M });
  const far = eatFromPlace(state, b, 0.3);
  Object.assign(b, { x: p.x + 20 / M });
  const seen = noticedStore(state, b);
  const near = eatFromPlace(state, b, 0.3);
  say('g2 その場にいない人は取れない', far === 0 && farBad === 0 && (!seen || near > 0), `61 m 先 ${far}、20 m 先 ${near.toFixed(2)}（気づいた=${!!seen}）、乱順の中で遠くから取れた ${farBad}／${farTried}`);

  head('(g-R) コードレビューの指摘の再現（合否ではなく挙動の記録）');
  // R1：覚えている蓄えがなくなっていても、着くまで覚えが消えず、採りに出る前に毎回そこへ向かう
  st.list = [];
  const h = mk('human', p.x + 1500 / M, p.y);
  solo(h);
  h.dwelling = newDwelling(state, h, p.x, p.y);
  h.storeNote = { x: p.x, y: p.y, left: 0.06, tick: state.tick - 100000 };
  const dest = storeStep(state, h, () => 1);
  note('R1 古い覚え', `蓄えは実際には無い。覚え left=0.06・100000拍前。1500 m 離れた所で行き先=${dest ? `覚えの場所（${(Math.hypot(dest.x - h.x, dest.y - h.y) * M).toFixed(0)} m）` : 'なし'}。left と経過は判断に使われていない`);
  // R2：荷の分を食べてしまっても、置きに行く判断が次に走るまで荷の重さが残る
  emptyLarder(h);
  h.larder.food.fish = 3;
  h.storeNote = null;
  haulFromTrip(state, h, 3, 0.5);
  const kg0 = loadKg(state, h);
  emptyLarder(h);
  note('R2 荷の重さの残り', `運ぶ荷を持った直後 ${kg0.toFixed(1)} kg、手元の食料を全部失った後も ${loadKg(state, h).toFixed(1)} kg（storeStep が呼ばれるまで。任務中・夜は呼ばれない）`);
}

const run = async (): Promise<void> => {
  console.log(`# 場の計算の構造確認（シード ${seed}。強制した状態。実走の事例ではない）`);
  const items: [string, () => void | Promise<void>][] = [['a', tide], ['b', vegetation], ['c', barriers], ['d', wounds], ['e', storm], ['f', fog], ['g', stores]];
  for (const [k, f] of items) {
    if (!only.includes(k)) continue;
    state.agents = original.slice();
    state.threats = [];
    try {
      await f();
    } catch (e) {
      fails++;
      console.log(`【不成立】 (${k}) 異常終了：${(e as Error).stack}`);
    }
    lap();
  }
  console.log(`\n不成立 ${fails} 件`);
};
await run();
