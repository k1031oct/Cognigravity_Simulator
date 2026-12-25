/**
 * 構造確認（測定のみ。src は書き換えない）：地形の要素と自然洞窟（2026-12-22 ユーザー指示）
 *
 *   L1. 必須要素がすべてある（面積・数）
 *   L2. それぞれが成因の条件の上に載っている。できるだけ classifyBiome の読む値ではなく、標高・海・川の升から数え直して確かめる。
 *       湖は堰止湖・三日月湖・出口のない窪地の水（深さ・広さが VALLEYS の下限以上で、水面がほぼ水平）のどれか
 *       半島の岩壁は有無を問わない（種で決まる）。標高と岩の固さから数え直した地質の条件の升と岩壁の升が過不足なく一致すること（2026-12-25 ユーザー判断）
 *   L3. 自然洞窟：鍾乳洞は石灰岩体の中だけ、海食洞は海に接した崖の付け根だけ、珊瑚の海中洞窟は珊瑚の石灰岩体の中だけ、
 *       海溝の海中洞窟は深海の岩壁だけ。陸の洞窟（鍾乳洞・海食洞）は現行の配置規則どおり（地形から数え直した候補の升がすべて陸の洞窟から 250 m 以内・
 *       陸の洞窟どうしは 250 m 以上・できやすい順に並ぶ・海中の洞窟より先）。世界の状態の自然洞窟が地理の洞窟と一致
 *   L4. 帯域・要素・大きな地形を書くのは classifyBiome の結果だけ。要素・洞窟の位置・石灰岩体を読むのは地形の側だけ（民の判断は読まない）
 *   L5. 同じシードで同じ地形・要素・洞窟。別のシードでは違う。進めても動かない
 *   L6. 枠：南が海（約3割）。大結晶は始まりの土地（故郷）の中で標高が最小の升で、外に開いた海（2026-12-24 ユーザー判断。海の割合とは別の項目）
 *
 * 使い方: npx tsx scripts/emergence/landformStructureCheck.ts [seed ...]（既定 1000 1148 1296 1333）
 */
// @ts-ignore 型定義（@types/node）がない環境でも型検査を通す。実行は tsx
import { readFileSync as readFileSyncRaw, readdirSync as readdirSyncRaw, statSync as statSyncRaw } from 'node:fs';
const readFileSync = readFileSyncRaw as (f: string, enc: string) => string;
const readdirSync = readdirSyncRaw as (d: string) => string[];
const statSync = statSyncRaw as (p: string) => { isDirectory(): boolean };
import { CAVES, ELEMENTS, ELEMENT_LABELS, LANDFORMS, LANDFORM_LABELS, LANDFORM_RULES, VALLEYS, type ElementId, type LandformId } from '../../src/data/landforms';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, generateGeography, geographyFor, type Geography } from '../../src/models/Geography';
import { CELL_H_M, CELL_W_M } from '../../src/models/geo/GeoGrid';
import { createInitialWorldState } from '../../src/models/WorldState';
import { WorldConfigRepository } from '../../src/repositories/WorldConfigRepository';
import { SimulationHistoryRepository } from '../../src/repositories/SimulationHistoryRepository';
import { SimulationEngine } from '../../src/engine/SimulationEngine';
import { WORLD_M, WORLD_SCALE, WORLD_SPAN } from '../../src/data/worldScale';
import { runBeats } from '../timescale/clock';

declare const process: { argv: string[] };
const seeds = process.argv.slice(2).map(Number);
if (seeds.length === 0) seeds.push(1000, 1148, 1296, 1333);
const CELLS = GEO_COLS * GEO_ROWS;
// 升の大きさは世界全体の1辺から（世界は WORLD_SPAN 単位四方。1単位の長さで割ると距離が 1/10 になる）
const W = WORLD_M / GEO_COLS;
const H = WORLD_M / GEO_ROWS;
const KM2 = (W * H) / 1e6;
const out: string[] = [];
let ok = true;
const check = (name: string, pass: boolean, detail: string): void => {
  out.push(`${name} ${detail} ${pass ? '成立' : '不成立'}`);
  if (!pass) ok = false;
};
const col = (i: number): number => i % GEO_COLS;
const row = (i: number): number => Math.floor(i / GEO_COLS);
const around = (i: number, reach = 1): number[] => {
  const r: number[] = [];
  for (let dr = -reach; dr <= reach; dr++)
    for (let dc = -reach; dc <= reach; dc++) {
      const c = col(i) + dc;
      const q = row(i) + dr;
      if ((dc || dr) && c >= 0 && q >= 0 && c < GEO_COLS && q < GEO_ROWS) r.push(q * GEO_COLS + c);
    }
  return r;
};
/** 8方向のひとつながり */
function groups(sel: (i: number) => boolean): number[][] {
  const seen = new Uint8Array(CELLS);
  const list: number[][] = [];
  for (let s = 0; s < CELLS; s++) {
    if (seen[s] || !sel(s)) continue;
    const g = [s];
    seen[s] = 1;
    for (let k = 0; k < g.length; k++) for (const j of around(g[k])) if (!seen[j] && sel(j)) {
      seen[j] = 1;
      g.push(j);
    }
    list.push(g);
  }
  return list.sort((a, b) => b.length - a.length);
}
const distM = (i: number, j: number): number => Math.hypot((col(i) - col(j)) * W, (row(i) - row(j)) * H);
// 世界が広がって升が約550万になったので、総当たりと Math.min(...大きい配列) は使えない（結果は同じ）
const minOf = (v: number[]): number => v.reduce((m, x) => Math.min(m, x), Infinity);
const maxOf = (v: number[]): number => v.reduce((m, x) => Math.max(m, x), -Infinity);
/** 升の集まり targets のうち、直線距離で最も近い升を返す関数（升目の区画を外へ広げて探す。厳密に最も近い升） */
function nearestOf(targets: Iterable<number>): (i: number) => number {
  const B = 32;
  const bc = Math.ceil(GEO_COLS / B);
  const br = Math.ceil(GEO_ROWS / B);
  const box: number[][] = Array.from({ length: bc * br }, () => []);
  for (const j of targets) box[Math.floor(row(j) / B) * bc + Math.floor(col(j) / B)].push(j);
  return (i: number): number => {
    const c0 = Math.floor(col(i) / B);
    const r0 = Math.floor(row(i) / B);
    let best = -1;
    let d = Infinity;
    for (let ring = 0; ring < Math.max(bc, br); ring++) {
      for (let r = r0 - ring; r <= r0 + ring; r++)
        for (let c = c0 - ring; c <= c0 + ring; c++) {
          if (r < 0 || c < 0 || r >= br || c >= bc || Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== ring) continue;
          for (const j of box[r * bc + c]) {
            const v = distM(i, j);
            if (v < d || (v === d && j < best)) {
              d = v;
              best = j;
            }
          }
        }
      // 次の輪の区画は、少なくとも ring × B 升ぶん離れている
      if (d <= ring * B * Math.min(W, H)) break;
    }
    return best;
  };
}
const hashGeo = (g: Geography): string => {
  let h = 2166136261;
  const mix = (v: number): void => {
    h = Math.imul(h ^ v, 16777619) >>> 0;
  };
  for (let i = 0; i < CELLS; i++) {
    mix(Math.round(g.elevation[i] * 1000));
    mix(g.band[i] | (g.element[i] << 4) | (g.landform[i] << 8) | (g.limestone[i] << 12) | (g.river[i] << 13) | (g.coralRock[i] << 14) | (g.deepWall[i] << 15));
  }
  for (const c of g.caves) {
    mix(c.cell);
    mix(Math.round(c.depth * 1000));
  }
  return h.toString(16);
};

for (const seed of seeds) {
  const g = generateGeography(seed);
  const T = `シード${seed}`;
  const cells = (e: ElementId): number[] => Array.from({ length: CELLS }, (_, i) => i).filter((i) => ELEMENTS[g.element[i]] === e);
  const form = (f: LandformId): number[] => Array.from({ length: CELLS }, (_, i) => i).filter((i) => LANDFORMS[g.landform[i]] === f);
  const km2 = (v: number[]): string => (v.length * KM2).toFixed(3);
  const isE = (i: number, e: ElementId): boolean => ELEMENTS[g.element[i]] === e;

  // L1
  const need = ELEMENTS.filter((e) => e !== 'grassland');
  const lack = need.filter((e) => cells(e).length === 0).map((e) => ELEMENT_LABELS[e]);
  const lackF = (['enclosed_water', 'peninsula', 'island', 'tied_island'] as const).filter((f) => form(f).length === 0).map((f) => LANDFORM_LABELS[f]);
  check(`L1. ${T}`, lack.length + lackF.length === 0, `${ELEMENTS.map((e) => `${ELEMENT_LABELS[e]} ${km2(cells(e))}`).join('・')}・${LANDFORMS.map((f) => `${LANDFORM_LABELS[f]} ${km2(form(f))}`).join('・')}（km²）${lack.length + lackF.length ? `、ない要素 ${[...lack, ...lackF].join('・')}` : ''}`);

  // L2 内海：囲まれた海のかたまりは1つで、半島の先端より東・島の列より北。南の縁へまっすぐ抜けにくい
  const enclosed = form('enclosed_water');
  const eg = groups((i) => LANDFORMS[g.landform[i]] === 'enclosed_water');
  const tip = g.uplift.peninsulaTip;
  const isleY = Math.max(...g.uplift.islands.map((p) => p.y));
  const outEnc = enclosed.filter((i) => !(((col(i) + 0.5) / GEO_COLS) * WORLD_SPAN > tip.x - 0.14 && ((row(i) + 0.5) / GEO_ROWS) * WORLD_SPAN < isleY + 0.02)).length;
  // 南へまっすぐ（縦の列で）見て、陸に当たる割合
  const blocked = (v: number[]): number => v.filter((i) => {
    for (let r = row(i) + 1; r < GEO_ROWS; r++) if (!g.sea[r * GEO_COLS + col(i)]) return true;
    return false;
  }).length / Math.max(1, v.length);
  const open = form('open_water');
  check(`L2. ${T} 内海`, eg.length === 1 && outEnc === 0 && blocked(enclosed) > blocked(open), `囲まれた海のかたまり ${eg.length}（${eg.map((x) => (x.length * KM2).toFixed(2)).join('・')} km²）、半島より東・島の列より北から外れる升 ${outEnc}、真南が陸で塞がれる割合 内海 ${(blocked(enclosed) * 100).toFixed(0)}%・外の海 ${(blocked(open) * 100).toFixed(0)}%`);

  // 浅瀬
  const flat = cells('tidal_flat');
  const shoal = cells('rock_shoal');
  check(`L2. ${T} 浅瀬`, [...flat, ...shoal].every((i) => g.sea[i] && g.elevation[i] >= -4) && shoal.every((i) => g.rock[i] >= 0.5 && LANDFORMS[g.landform[i]] === 'open_water'),
    `干潟 ${flat.length} 升（内海の側 ${flat.filter((i) => LANDFORMS[g.landform[i]] === 'enclosed_water').length}・湾の側 ${flat.filter((i) => LANDFORMS[g.landform[i]] === 'open_water').length}）と岩盤 ${shoal.length} 升はすべて海で深さ 4 m（潮の半幅）以内、岩盤はすべて固い岩の上でうねりの届く側（岩壁まで 200 m 以内 ${shoal.filter((i) => around(i, 9).some((j) => isE(j, 'cliff') && distM(i, j) <= 200)).length} 升）`);

  // 半島・島：標高だけから数え直す
  const land = groups((i) => g.elevation[i] >= 0);
  const main = new Set(land[0]);
  const isl = form('island');
  const pen = form('peninsula');
  const tied = form('tied_island');
  const chain = groups((i) => LANDFORMS[g.landform[i]] === 'island').filter((x) => x.length >= 4);
  check(`L2. ${T} 離島`, isl.length > 0 && isl.every((i) => !main.has(i) || !around(i).some((j) => LANDFORMS[g.landform[j]] === 'mainland')), `本土と離れた島の升 ${isl.length}（うち標高 0 m 以上の8方向のつながりでも本土から離れている ${isl.filter((i) => !main.has(i)).length}）、4升以上の島 ${chain.length}（${chain.map((x) => `x ${(x.reduce((s, i) => s + col(i) + 0.5, 0) / x.length / GEO_COLS).toFixed(2)} y ${(x.reduce((s, i) => s + row(i) + 0.5, 0) / x.length / GEO_ROWS).toFixed(2)}`).join('、')}）、置いた島の中心 ${g.uplift.islands.length}`);
  check(`L2. ${T} 陸繋島`, tied.length > 0 && tied.every((i) => main.has(i)), `砂州でつながる島の升 ${tied.length}（すべて標高 0 m 以上で本土とつながる）`);
  const pg = groups((i) => LANDFORMS[g.landform[i]] === 'peninsula');
  const tipCliff = Array.from({ length: CELLS }, (_, i) => i).filter((i) => isE(i, 'cliff') && Math.hypot(((col(i) + 0.5) / GEO_COLS) * WORLD_SPAN - tip.x, ((row(i) + 0.5) / GEO_ROWS) * WORLD_SPAN - tip.y) < 0.06).length;
  // 岩壁は地質の条件の升にだけ、漏れなく置く。勾配と岩の露出は生の標高・岩の固さから数え直す（Float32 の丸めは src の持ち方に合わせる）
  const diagM = Math.hypot(CELL_W_M, CELL_H_M);
  const steepest = (i: number): number => Math.fround(around(i).reduce((s, j) => Math.max(s, (g.elevation[i] - g.elevation[j]) / (col(j) === col(i) ? CELL_H_M : row(j) === row(i) ? CELL_W_M : diagM)), 0));
  const cliffSite = (i: number): boolean => {
    if (g.sea[i] || g.lakeDepth[i] > 0 || g.river[i]) return false;
    const slope = steepest(i);
    return slope >= LANDFORM_RULES.cliffGrade && Math.fround(g.rock[i] * Math.min(1, slope / LANDFORM_RULES.bareGrade)) >= LANDFORM_RULES.bareRock;
  };
  const penCliff = pen.filter((i) => isE(i, 'cliff'));
  const penSite = pen.filter(cliffSite);
  const stray = penCliff.filter((i) => !cliffSite(i)).length;
  const missed = penSite.filter((i) => !isE(i, 'cliff')).length;
  check(`L2. ${T} 半島`, pen.length > 0 && stray === 0 && missed === 0, `突き出した陸のかたまり ${pg.filter((x) => x.length >= 20).map((x) => `${(x.length * KM2).toFixed(2)} km²（x ${(x.reduce((s, i) => s + col(i) + 0.5, 0) / x.length / GEO_COLS).toFixed(2)}）`).join('・')}、半島の岩壁 ${penCliff.length} 升・地質の条件を満たす升 ${penSite.length}（条件のない岩壁 ${stray}・条件があるのに岩壁でない ${missed}${penCliff.length + penSite.length === 0 ? '。半島には岩壁も条件を満たす升もない' : ''}）、半島の先端から 0.06（約 366 m）以内の岩壁 ${tipCliff} 升`);

  // 密林・平野・沼地
  const nearestSea = nearestOf(Array.from({ length: CELLS }, (_, i) => i).filter((i) => g.sea[i]));
  const jungle = cells('jungle');
  const sample = jungle.filter((_, k) => k % 5 === 0);
  const jungleSea = sample.filter((i) => LANDFORMS[g.landform[nearestSea(i)]] === 'enclosed_water').length;
  check(`L2. ${T} 密林`, jungle.length > 0 && jungle.every((i) => g.elevation[i] < 45) && jungleSea / sample.length > 0.95, `${jungle.length} 升すべて標高 45 m 未満、5升おきに直線距離で最も近い海を数え直して内海の側 ${jungleSea}/${sample.length}、湿り気の最小 ${minOf(jungle.map((i) => g.wetness[i])).toFixed(2)}`);
  const plain = cells('plain');
  const nearestRiver = nearestOf(g.rivers.flatMap((r) => r.cells));
  const riverNear = (i: number): number => distM(i, nearestRiver(i));
  const plainFar = maxOf(plain.map(riverNear));
  check(`L2. ${T} 平野`, plain.every((i) => g.alluvium[i] >= 0.5 && g.level[i] >= 0.3 && !g.sea[i]), `${plain.length} 升すべて川の土砂のたまった沖積地（川の升から直線で最大 ${plainFar.toFixed(0)} m）、標高 ${minOf(plain.map((i) => g.elevation[i])).toFixed(1)}〜${maxOf(plain.map((i) => g.elevation[i])).toFixed(1)} m`);
  const marsh = cells('marsh');
  const back = marsh.filter((i) => g.alluvium[i] >= 0.5);
  const tidal = marsh.filter((i) => g.alluvium[i] < 0.5);
  const far = (v: number[]): number => v.reduce((s, i) => s + riverNear(i), 0) / Math.max(1, v.length);
  check(`L2. ${T} 沼地`, tidal.every((i) => g.elevation[i] <= 4 && g.seaDistM[i] <= 200), `後背湿地 ${back.length} 升（川からの平均 ${far(back).toFixed(0)} m。平野は ${far(plain).toFixed(0)} m）、内海の干潟の陸側の縁 ${tidal.length} 升（すべて満潮の高さ 4 m 以下・海まで 200 m 以内）`);

  // 湖・岩壁・川・山
  const dammed = new Set(g.dammedLakes.flatMap((l) => l.cells));
  const oxbow = new Set(g.oxbows.flat());
  const lake = cells('lake');
  // 堰止湖でも三日月湖でもない湖の升は、出口のない窪地の水（RiverProcess.fillLakes）。8方向のひとつながりごとに地形から確かめる
  //  深さ（水面−湖底）と広さが下限以上、かつ窪地：水面の高さより 0.2 m 以上低い所だけを通っては、湖から海へ出られない
  //  （0.2 m は水位の刻み 0.1 m と、升ごとの水面の傾き 0.0005 m を含む余裕。湖底は 水面の高さ−lakeDepth）
  const other = lake.filter((i) => !dammed.has(i) && !oxbow.has(i));
  const otherSet = new Set(other);
  const basins = groups((i) => otherSet.has(i));
  const ground = (i: number): number => g.elevation[i] - g.lakeDepth[i];
  const reach = new Int32Array(CELLS);
  const escapes = (b: number[], tag: number): boolean => {
    const level = b.reduce((m, i) => Math.min(m, g.elevation[i]), Infinity) - 0.2;
    const q = b.filter((i) => ground(i) < level);
    for (const i of q) reach[i] = tag;
    for (let k = 0; k < q.length; k++) {
      if (g.sea[q[k]]) return true;
      for (const j of around(q[k])) if (reach[j] !== tag && ground(j) < level) {
        reach[j] = tag;
        q.push(j);
      }
    }
    return false;
  };
  const shallow = basins.filter((b) => !(maxOf(b.map((i) => g.lakeDepth[i])) >= VALLEYS.lakeMinDepthM - 1e-4));
  const small = basins.filter((b) => b.length * KM2 < VALLEYS.lakeMinKm2);
  const leaks = basins.filter((b, k) => escapes(b, k + 1));
  //  水面はほぼ水平：fillLakes は越え口から升ごとに 0.0005 m ずつ上げるだけなので、ひとつながりの中の高低は 0.1 m（刻み）＋0.0005 m×升の数まで
  const spread = (b: number[]): number => maxOf(b.map((i) => g.elevation[i])) - minOf(b.map((i) => g.elevation[i]));
  const tilted = basins.filter((b) => !(spread(b) <= 0.1 + 5e-4 * b.length));
  check(`L2. ${T} 湖`, lake.length > 0 && lake.every((i) => g.lakeDepth[i] > 0 && !g.sea[i]) && shallow.length + small.length + leaks.length + tilted.length === 0,
    `堰止湖 ${g.dammedLakes.map((l) => `${l.cells.length} 升・水面 ${l.surfaceM.toFixed(0)} m・堰 ${l.damM} m`).join('／') || 'なし'}、三日月湖 ${g.oxbows.length}（${oxbow.size} 升）、窪地の湖 ${basins.length}（${other.length} 升。最も浅い深さ ${basins.length ? minOf(basins.map((b) => maxOf(b.map((i) => g.lakeDepth[i])))).toFixed(2) : '−'} m・最も小さい広さ ${basins.length ? minOf(basins.map((b) => b.length * KM2)).toFixed(3) : '−'} km²。深さ ${VALLEYS.lakeMinDepthM} m 未満 ${shallow.length}・広さ ${VALLEYS.lakeMinKm2} km² 未満 ${small.length}・下って海へ抜けるもの ${leaks.length}・水面の高低が最大 ${basins.length ? maxOf(basins.map(spread)).toFixed(3) : '−'} m で水平でないもの ${tilted.length}）`);
  const cliff = cells('cliff');
  const drop = (i: number): number => Math.max(...around(i).map((j) => (g.elevation[i] - g.elevation[j]) / distM(i, j)));
  const cSea = cliff.filter((i) => around(i, 2).some((j) => g.sea[j]));
  const cSeaSet = new Set(cSea);
  const cRiver = cliff.filter((i) => !cSeaSet.has(i) && around(i, 2).some((j) => g.river[j]));
  check(`L2. ${T} 岩壁`, cliff.every((i) => drop(i) >= 0.8 - 1e-4 && g.rock[i] >= 0.5), `${cliff.length} 升すべて勾配 0.8 以上・固い岩（海ぎわ ${cSea.length}：外の海に面する ${cSea.filter((i) => g.swell[i] > 0.17).length}・内海に面する ${cSea.filter((i) => g.swell[i] <= 0.17).length}、峡谷の川ぎわ ${cRiver.length}、その他の急な岩 ${cliff.length - cSea.length - cRiver.length}）`);
  let down = true;
  for (const r of g.rivers) {
    const run = r.cells.filter((i) => g.river[i] === 1);
    for (let k = 1; k < run.length; k++) if (!(g.elevation[run[k]] < g.elevation[run[k - 1]])) down = false;
  }
  check(`L2. ${T} 河川`, down && g.rivers.some((r) => r.toSea), `${g.rivers.length} 本（海へ ${g.rivers.filter((r) => r.toSea).length}）、必ず下る=${down}、内海へ注ぐ ${g.rivers.filter((r) => r.toSea && LANDFORMS[g.landform[r.cells[r.cells.length - 1]]] === 'enclosed_water').length} 本`);
  const mt = [...cells('mountain'), ...cells('forest')];
  check(`L2. ${T} 山間部・森林`, mt.every((i) => g.elevation[i] >= 110 - 0.01), `${mt.length} 升すべて標高 110 m 以上（既存の段 0.28）。北半分 ${((mt.filter((i) => row(i) < GEO_ROWS / 2).length / mt.length) * 100).toFixed(1)}%`);

  // L3 洞窟
  const karst = g.caves.filter((c) => c.kind === 'karst');
  const seaCaves = g.caves.filter((c) => c.kind === 'sea');
  check(`L3. ${T} 鍾乳洞`, karst.length > 0 && karst.every((c) => g.limestone[c.cell] === 1 && g.elevation[c.cell] >= 110), `${karst.length} か所すべて石灰岩体（${(g.limestone.reduce((s, v) => s + v, 0) * KM2).toFixed(2)} km²）の中・標高 110 m 以上`);
  check(`L3. ${T} 海食洞`, seaCaves.length > 0 && seaCaves.every((c) => isE(c.cell, 'cliff') && around(c.cell).some((j) => g.sea[j]) && g.rock[c.cell] >= 0.5), `${seaCaves.length} か所すべて岩壁の升で隣が海（外海の側 ${seaCaves.filter((c) => c.swell > 0.17).length}・内海の側 ${seaCaves.filter((c) => c.swell <= 0.17).length}。離島・陸繋島に ${seaCaves.filter((c) => ['island', 'tied_island'].includes(LANDFORMS[g.landform[c.cell]])).length}）`);
  // 珊瑚：岩体の条件を、標高・岩・うねり・川の口からの直線距離で数え直す
  const coralCells = Array.from({ length: CELLS }, (_, i) => i).filter((i) => g.coralRock[i] === 1);
  const mouths = g.rivers.filter((r) => r.toSea).map((r) => r.cells.find((i) => g.sea[i]) ?? r.cells[r.cells.length - 1]);
  const nearestMouth = nearestOf(mouths);
  const mouthFar = minOf(coralCells.map((i) => distM(i, nearestMouth(i))));
  const deepest = minOf(coralCells.map((i) => g.elevation[i]));
  const shallowest = maxOf(coralCells.map((i) => g.elevation[i]));
  const bodies = groups((i) => g.coralRock[i] === 1);
  const isleCells = [...form('island'), ...form('tied_island')];
  const nearestIsle = nearestOf(isleCells);
  const byIsle = coralCells.filter((i) => LANDFORMS[g.landform[i]] !== 'enclosed_water' && isleCells.length > 0 && distM(i, nearestIsle(i)) <= 300).length;
  const inEnc = coralCells.filter((i) => LANDFORMS[g.landform[i]] === 'enclosed_water').length;
  check(`L3. ${T} 珊瑚の石灰岩体`, coralCells.length > 0 && coralCells.every((i) => g.sea[i] === 1 && g.rock[i] >= 0.5 && g.swell[i] <= 0.36) && shallowest <= -4 && deepest >= -25 && mouthFar >= 360 && bodies.every((b) => b.length * KM2 >= 0.005),
    `${coralCells.length} 升（${(coralCells.length * KM2).toFixed(3)} km²）、かたまり ${bodies.length}（${bodies.map((b) => `${b.length} 升 x ${(b.reduce((s, i) => s + col(i) + 0.5, 0) / b.length / GEO_COLS).toFixed(2)} y ${(b.reduce((s, i) => s + row(i) + 0.5, 0) / b.length / GEO_ROWS).toFixed(2)}`).join('・')}）、深さ ${(-shallowest).toFixed(1)}〜${(-deepest).toFixed(1)} m、うねりの最大 ${maxOf(coralCells.map((i) => g.swell[i])).toFixed(2)}、岩の硬さの最小 ${minOf(coralCells.map((i) => g.rock[i])).toFixed(2)}、川の口から直線で最小 ${mouthFar.toFixed(0)} m、内海の中 ${inEnc}・内海の外で島まで 300 m 以内 ${byIsle}・その他 ${coralCells.length - inEnc - byIsle}`);
  const coralCaves = g.caves.filter((c) => c.kind === 'coral');
  const trench = g.caves.filter((c) => c.kind === 'trench');
  check(`L3. ${T} 珊瑚の海中洞窟`, coralCaves.length > 0 && coralCaves.every((c) => g.coralRock[c.cell] === 1), `${coralCaves.length} か所、珊瑚の石灰岩体の外 ${coralCaves.filter((c) => g.coralRock[c.cell] !== 1).length}`);
  const walls = Array.from({ length: CELLS }, (_, i) => i).filter((i) => g.deepWall[i] === 1);
  const isWall = (i: number): boolean => g.sea[i] === 1 && g.elevation[i] <= -150 + 1e-3 && drop(i) >= 1 - 1e-4;
  const deepSlope = Array.from({ length: CELLS }, (_, i) => i).filter((i) => g.sea[i] && g.elevation[i] <= -150).length;
  check(`L3. ${T} 海溝の海中洞窟`, trench.length > 0 && walls.every(isWall) && trench.every((c) => g.deepWall[c.cell] === 1 && isWall(c.cell) && g.band[c.cell] === 6),
    `${trench.length} か所、深海の岩壁の外 ${trench.filter((c) => !isWall(c.cell)).length}（岩壁 ${walls.length} 升＝${(walls.length * KM2).toFixed(2)} km²、深さ 150 m 以上の海底 ${deepSlope} 升のうち）、洞窟の深さ ${Math.min(...trench.map((c) => -g.elevation[c.cell])).toFixed(0)}〜${Math.max(...trench.map((c) => -g.elevation[c.cell])).toFixed(0)} m・勾配 ${Math.min(...trench.map((c) => drop(c.cell))).toFixed(2)}〜${Math.max(...trench.map((c) => drop(c.cell))).toFixed(2)}、すべて帯域6`);
  // 陸の洞窟の位置：現行の配置規則（models/geo/PlaceTraits の caveSites）。候補の升は地形から数え直す
  //  鍾乳洞の候補：石灰岩体の中の、海・川・湖でない升。海食洞の候補：海に接する（隣の8升に海。40 m 以内はこれだけ）高さ 15 m 以上の岩壁の升
  const gapU = CAVES.spacingM / WORLD_SCALE.sizeM;
  const onLand = g.caves.filter((c) => c.kind === 'karst' || c.kind === 'sea');
  const inside = (i: number): boolean => {
    const x = (col(i) + 0.5) / GEO_PER_X;
    const y = (row(i) + 0.5) / GEO_PER_Y;
    return x >= CAVES.edge && x <= WORLD_SPAN - CAVES.edge && y >= CAVES.edge && y <= WORLD_SPAN - CAVES.edge;
  };
  const karstCand = (i: number): boolean => inside(i) && !g.sea[i] && g.limestone[i] === 1 && !g.river[i] && !(g.lakeDepth[i] > 0);
  const seaCand = (i: number): boolean => inside(i) && !g.sea[i] && isE(i, 'cliff') && g.elevation[i] >= CAVES.seaCliffM && around(i).some((j) => g.sea[j]);
  const boxes = new Map<string, { x: number; y: number }[]>();
  for (const c of onLand) {
    const k = `${Math.floor(c.x / gapU)},${Math.floor(c.y / gapU)}`;
    const list = boxes.get(k);
    if (list) list.push(c);
    else boxes.set(k, [c]);
  }
  const covered = (i: number): boolean => {
    const x = (col(i) + 0.5) / GEO_PER_X;
    const y = (row(i) + 0.5) / GEO_PER_Y;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if ((boxes.get(`${Math.floor(x / gapU) + dx},${Math.floor(y / gapU) + dy}`) ?? []).some((c) => Math.hypot(c.x - x, c.y - y) < gapU)) return true;
    return false;
  };
  let candidates = 0;
  let uncovered = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!karstCand(i) && !seaCand(i)) continue;
    candidates++;
    if (!covered(i)) uncovered++;
  }
  const offCand = onLand.filter((c) => !(c.kind === 'karst' ? karstCand(c.cell) : seaCand(c.cell)) || c.x !== (col(c.cell) + 0.5) / GEO_PER_X || c.y !== (row(c.cell) + 0.5) / GEO_PER_Y).length;
  let tooNear = 0;
  onLand.forEach((a, k) => onLand.slice(k + 1).forEach((b) => (tooNear += Math.hypot(a.x - b.x, a.y - b.y) < gapU ? 1 : 0)));
  // できやすさ（0〜1）は深さから戻せる（深さは種類ごとの幅の中の位置）。並びはできやすい順
  const strength = onLand.map((c) => {
    const [a, b] = c.kind === 'karst' ? CAVES.karstDepth : CAVES.seaDepth;
    return (c.depth - a) / (b - a);
  });
  const disordered = strength.filter((v, k) => k > 0 && v > strength[k - 1] + 1e-9).length;
  const badDepth = strength.filter((v) => !(v >= -1e-9 && v <= 1 + 1e-9)).length;
  const landFirst = onLand.every((c, k) => g.caves[k] === c);
  check(`L3. ${T} 陸の洞窟の位置`, onLand.length > 0 && uncovered === 0 && offCand === 0 && tooNear === 0 && disordered === 0 && badDepth === 0 && landFirst,
    `鍾乳洞・海食洞 ${onLand.length}：候補の升 ${candidates} のうち陸の洞窟から ${CAVES.spacingM} m 以内にないもの ${uncovered}、候補の外にある洞窟 ${offCand}、${CAVES.spacingM} m 未満の組 ${tooNear}、できやすい順でない並び ${disordered}、深さが幅の外 ${badDepth}、海中の洞窟より先に並ぶ ${landFirst}`);
  let gap = Infinity;
  g.caves.forEach((a, k) => g.caves.slice(k + 1).forEach((b) => (gap = Math.min(gap, distM(a.cell, b.cell)))));
  const st = createInitialWorldState(seed);
  const natural = st.space.places.filter((p) => p.origin === 'natural');
  check(`L3. ${T} 世界の状態`, natural.length === g.caves.length && natural.every((p, k) => p.x === g.caves[k].x && p.y === g.caves[k].y) && gap >= 249.9, `自然洞窟 ${natural.length}＝地理の洞窟 ${g.caves.length}、最も近い2つの間 ${gap.toFixed(0)} m`);

  // L6
  const share = g.sea.reduce((s, v) => s + v, 0) / CELLS;
  let south = 0;
  for (let i = CELLS - GEO_COLS; i < CELLS; i++) south += g.sea[i];
  check(`L6. ${T} 枠`, share > 0.25 && share < 0.35 && south === GEO_COLS, `海 ${(share * 100).toFixed(1)}%、南の縁の海の升 ${south}/${GEO_COLS}`);
  // 大結晶：故郷の範囲（升の中心が北西の角から1単位四方の中）の標高の最小を地形から数え直す
  const home = g.homeland;
  const inHome = (i: number): boolean => {
    const x = (col(i) + 0.5) / GEO_PER_X;
    const y = (row(i) + 0.5) / GEO_PER_Y;
    return x >= home.x && x < home.x + 1 && y >= home.y && y < home.y + 1;
  };
  let min = Infinity;
  let homeCells = 0;
  let tiedHome = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!inHome(i)) continue;
    homeCells++;
    if (g.elevation[i] < min) {
      min = g.elevation[i];
      tiedHome = 1;
    } else if (g.elevation[i] === min) tiedHome++;
  }
  const cc = g.crystal.cell;
  check(`L6. ${T} 大結晶`, homeCells === GEO_PER_X * GEO_PER_Y && inHome(cc) && g.elevation[cc] === min && tiedHome === 1 && LANDFORMS[g.landform[cc]] === 'open_water',
    `大結晶 (x ${g.crystal.x.toFixed(4)}, y ${g.crystal.y.toFixed(4)})・故郷 (x ${home.x}, y ${home.y}) の中か=${inHome(cc)}・標高 ${g.elevation[cc]} m＝故郷の最小 ${min} m（最小の升 ${tiedHome}）・大きな地形 ${LANDFORM_LABELS[LANDFORMS[g.landform[cc]]]}、内海のかたまりの最も近い升まで ${minOf(enclosed.map((i) => distM(i, cc))).toFixed(0)} m`);

  // L5
  const [h0, h1, h2] = [hashGeo(g), hashGeo(generateGeography(seed)), hashGeo(generateGeography(seed + 1))];
  check(`L5. ${T} 再現`, h0 === h1 && h0 !== h2, `同じシード ${h0}＝${h1}、別のシード ${h2}`);
}

// L5 進めても動かない
{
  const e = new SimulationEngine(new WorldConfigRepository(), new SimulationHistoryRepository(), seeds[0]);
  const before = hashGeo(geographyFor(seeds[0]));
  runBeats(e, 100);
  check('L5. 100 拍の前後', before === hashGeo(geographyFor(seeds[0])), `${before}→${hashGeo(geographyFor(seeds[0]))}`);
}

// L4 正本
{
  const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? files(`${d}/${f}`) : f.endsWith('.ts') ? [`${d}/${f}`] : []));
  const code = (p: string): string[] => readFileSync(p, 'utf8').split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l));
  const src = files('src').map((p) => ({ p, lines: code(p) }));
  const find = (re: RegExp): string[] => src.flatMap(({ p, lines }) => lines.filter((l) => re.test(l)).map((l) => `${p}: ${l.trim().slice(0, 90)}`));
  const writes = find(/\b(band|element|landform)\[i\]\s*=[^=]/);
  check('L4. 分類の升に書く行', writes.length === 3 && writes.every((l) => l.startsWith('src/models/Geography.ts') && /\bk\.(band|element|landform)\b/.test(l)), `${writes.length}（${writes.join(' | ')}）`);
  const calls = find(/\bclassifyBiome\(/);
  check('L4. classifyBiome', calls.length === 2 && calls.every((l) => l.startsWith('src/models/Geography.ts')), `定義と呼び出し ${calls.length}（${calls.join(' | ')}）`);
  // 場の計算の下地（土壌の上限・通れない地形・霧の源・潮。2026-12-25 正本指示 第1部）。地形の側で、民の判断からは読まない
  const FIELD = ['src/data/fieldRules.ts', 'src/models/geo/PlaceMaps.ts'];
  const rules = find(/LANDFORM_RULES\.|= LANDFORM_RULES/).map((l) => l.split(':')[0]);
  check('L4. 判定の値を読むファイル', [...new Set(rules)].every((f) => ['src/models/Geography.ts', 'src/models/geo/PlaceTraits.ts', 'src/data/landforms.ts', ...FIELD].includes(f)), [...new Set(rules)].join('・'));
  const readers = [...new Set(find(/\b(elementAt|landformAt|limestone|coralRock|deepWall|seaAround|calmAreaKm2|LandformId|ElementId|ELEMENTS|LANDFORMS)\b|geographyFor\(\w+\)\.caves/).map((l) => l.split(':')[0]))];
  const allowed = ['src/data/landforms.ts', 'src/models/Geography.ts', 'src/models/geo/PlaceTraits.ts', 'src/engine/space/NaturalCaves.ts', ...FIELD, 'src/engine/render3d/Scene3D.ts'];
  check('L4. 要素・石灰岩体・珊瑚の岩体・深海の岩壁・洞窟の位置を読むファイル', readers.every((f) => allowed.includes(f)), `${readers.join('・')}（地形の側と表現層の外 ${readers.filter((f) => !allowed.includes(f)).length}）`);
}

console.log(out.join('\n'));
console.log(ok ? 'すべて成立' : '不成立あり');
