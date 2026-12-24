/**
 * 計測のみ（src は変えない）：landform L2 の半島・内海・密林で外れる升がどこにあり、どの分類規則でそうなったか。
 * 使い方: npx tsx scripts/geography/landformDoubtProbe.ts [seed ...]（既定 1000 1148 1296 1333）
 */
import { ELEMENTS, LANDFORMS, LANDFORM_RULES, MACRO } from '../../src/data/landforms';
import { WORLD_M, WORLD_SPAN } from '../../src/data/worldScale';
import { generateGeography } from '../../src/models/Geography';
import { CELLS, CELL_H_M, CELL_W_M, GEO_COLS, GEO_ROWS, GEO_PER_X, GEO_PER_Y, components, hash, markWhere, nearestFrom } from '../../src/models/geo/GeoGrid';

declare const process: { argv: string[] };
const seeds = process.argv.slice(2).map(Number);
if (seeds.length === 0) seeds.push(1000, 1148, 1296, 1333);
const UNIT_M = WORLD_M / WORLD_SPAN;
const col = (i: number): number => i % GEO_COLS;
const row = (i: number): number => Math.floor(i / GEO_COLS);
const X = (i: number): number => (col(i) + 0.5) / GEO_PER_X;
const Y = (i: number): number => (row(i) + 0.5) / GEO_PER_Y;
const KM2 = (CELL_W_M * CELL_H_M) / 1e6;
const f = (v: number, n = 0): string => v.toFixed(n);

for (const seed of seeds) {
  const g = generateGeography(seed);
  const el = (i: number): string => ELEMENTS[g.element[i]];
  const lf = (i: number): string => LANDFORMS[g.landform[i]];
  const tip = g.uplift.peninsulaTip;
  const isleY = Math.max(...g.uplift.islands.map((p) => p.y));
  const dTip = (i: number): number => Math.hypot(X(i) - tip.x, Y(i) - tip.y) * UNIT_M;
  const ph = (k: number): number => hash(seed ^ 0x6e0a, k);
  const rootX = MACRO.peninsulaX[0] + (MACRO.peninsulaX[1] - MACRO.peninsulaX[0]) * ph(21);
  const midX = (rootX - 0.02 + 0.04 * ph(22)) * WORLD_SPAN;
  console.log(`\n===== シード${seed} =====`);
  console.log(`半島の先端（骨組みの軸の端）x ${f(tip.x, 3)} y ${f(tip.y, 3)}・軸の中ほど x ${f(midX, 3)}・島の列の最も南 y ${f(isleY, 3)}・島 ${g.uplift.islands.length}（単位。1単位 ${UNIT_M} m）`);

  // ── 半島の先端と岩壁 ──
  const t = Math.floor(tip.y * GEO_PER_Y) * GEO_COLS + Math.floor(tip.x * GEO_PER_X);
  let nSea = Infinity, nCliff = Infinity, nSeaCliff = Infinity;
  let iCliff = -1;
  const within = [366, 1000, 1300, 2000, 3000].map((r) => ({ r, cliff: 0, coast: 0, coastCliff: 0, coastHard: 0, coastSteep: 0, sea: 0, cells: 0 }));
  const touchesSea = (i: number, reach: number): boolean => {
    for (let dr = -reach; dr <= reach; dr++)
      for (let dc = -reach; dc <= reach; dc++) {
        const c = col(i) + dc, r = row(i) + dr;
        if (c >= 0 && r >= 0 && c < GEO_COLS && r < GEO_ROWS && g.sea[r * GEO_COLS + c]) return true;
      }
    return false;
  };
  for (let i = 0; i < CELLS; i++) {
    const d = dTip(i);
    if (d > 6000) {
      if (el(i) === 'cliff' && d < nCliff) (nCliff = d), (iCliff = i);
      continue;
    }
    if (g.sea[i]) nSea = Math.min(nSea, d);
    const cliff = el(i) === 'cliff';
    if (cliff && d < nCliff) (nCliff = d), (iCliff = i);
    const coast = !g.sea[i] && touchesSea(i, 2);
    if (cliff && touchesSea(i, 2)) nSeaCliff = Math.min(nSeaCliff, d);
    for (const w of within) {
      if (d > w.r) continue;
      w.cells++;
      if (g.sea[i]) w.sea++;
      if (cliff) w.cliff++;
      if (coast) {
        w.coast++;
        if (cliff) w.coastCliff++;
        if (g.rock[i] >= LANDFORM_RULES.bareRock) w.coastHard++;
        if (g.slope[i] >= LANDFORM_RULES.cliffGrade) w.coastSteep++;
      }
    }
  }
  console.log(`[半島] 先端の升：${g.sea[t] ? '海' : '陸'}・要素 ${el(t)}・地形 ${lf(t)}・標高 ${f(g.elevation[t], 1)} m・岩の硬さ ${f(g.rock[t], 2)}。先端から最も近い 海 ${f(nSea)} m・岩壁 ${f(nCliff)} m${iCliff >= 0 ? `（x ${f(X(iCliff), 3)} y ${f(Y(iCliff), 3)}、${lf(iCliff)}）` : ''}・海ぎわの岩壁 ${f(nSeaCliff)} m`);
  console.log('  半径m\t升\t海の割合\t岩壁の升\t海岸の升\tうち岩壁\tうち固い岩(≥0.5)\tうち勾配≥0.8');
  for (const w of within) console.log(`  ${w.r}\t${w.cells}\t${f((w.sea / w.cells) * 100)}%\t${w.cliff}\t${w.coast}\t${w.coastCliff}\t${w.coastHard}\t${w.coastSteep}`);
  // 先端から8方向に、初めて海に出るまでの距離
  const dirs = [['東', 1, 0], ['南東', 1, 1], ['南', 0, 1], ['南西', -1, 1], ['西', -1, 0], ['北西', -1, -1], ['北', 0, -1], ['北東', 1, -1]] as const;
  console.log('  先端から初めて海に出るまで: ' + dirs.map(([n, dx, dy]) => {
    const L = Math.hypot(dx, dy);
    for (let m = 0; m < 30000; m += 10) {
      const x = tip.x + (dx / L) * (m / UNIT_M), y = tip.y + (dy / L) * (m / UNIT_M);
      if (x < 0 || y < 0 || x >= WORLD_SPAN || y >= WORLD_SPAN) return `${n} 縁`;
      if (g.sea[Math.floor(y * GEO_PER_Y) * GEO_COLS + Math.floor(x * GEO_PER_X)]) return `${n} ${m}`;
    }
    return `${n} >30000`;
  }).join('・'));

  // ── 内海 ──
  const enc = markWhere((i) => lf(i) === 'enclosed_water');
  const all = components(enc);
  let total = 0;
  for (let i = 0; i < CELLS; i++) total += enc[i];
  const out = markWhere((i) => enc[i] === 1 && !(X(i) > tip.x - 0.14 && Y(i) < isleY + 0.02));
  const oc = components(out);
  // Macro の「内海の範囲」（海底を浅くする範囲。buildMacro の inner と同じ式を写す）
  const chainMid = { x: (tip.x / WORLD_SPAN + 1.02) / 2, y: tip.y / WORLD_SPAN + 0.022 };
  const inInner = (i: number): boolean => {
    const u = X(i) / WORLD_SPAN, v = Y(i) / WORLD_SPAN, tx = tip.x / WORLD_SPAN, ty = tip.y / WORLD_SPAN;
    return u > midX / WORLD_SPAN && v < (u < chainMid.x ? ty + ((u - tx) / (chainMid.x - tx)) * (chainMid.y - ty) : chainMid.y);
  };
  let nOut = 0, west = 0, southN = 0, both = 0, outInner = 0, encInner = 0, maxW = 0, maxS = 0;
  for (let i = 0; i < CELLS; i++) {
    if (!enc[i]) continue;
    if (inInner(i)) encInner++;
    if (!out[i]) continue;
    nOut++;
    const w = !(X(i) > tip.x - 0.14), s = !(Y(i) < isleY + 0.02);
    if (w && s) both++;
    else if (w) west++;
    else southN++;
    if (w) maxW = Math.max(maxW, tip.x - X(i));
    if (s) maxS = Math.max(maxS, Y(i) - isleY);
    if (inInner(i)) outInner++;
  }
  const bbox = (mark: Uint8Array): string => {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let i = 0; i < CELLS; i++) if (mark[i]) (a = Math.min(a, X(i))), (b = Math.max(b, X(i))), (c = Math.min(c, Y(i))), (d = Math.max(d, Y(i)));
    return `x ${f(a, 3)}〜${f(b, 3)} y ${f(c, 3)}〜${f(d, 3)}`;
  };
  console.log(`[内海] 囲まれた海 ${total} 升（${f(total * KM2, 1)} km²）・かたまり ${all.sizes.length}・範囲 ${bbox(enc)}・骨組みの内海の範囲の中 ${f((encInner / total) * 100, 2)}%`);
  console.log(`  外れる升 ${nOut}（${f((nOut / total) * 100, 3)}%・${f(nOut * KM2, 2)} km²）: 西だけ ${west}・南だけ ${southN}・両方 ${both}。西の端は先端の西 ${f(maxW, 3)} 単位（${f(maxW * UNIT_M)} m。基準 0.14＝854 m）・南は島の列の南へ ${f(maxS, 3)} 単位（${f(maxS * UNIT_M)} m。基準 0.02＝122 m）。外れる升のうち骨組みの内海の範囲の中 ${outInner}`);
  const oid = oc.sizes.map((n, k) => ({ n, k })).sort((a, b) => b.n - a.n);
  console.log(`  外れる升のかたまり ${oc.sizes.length}`);
  for (const { n, k } of oid.slice(0, 8)) {
    const mark = markWhere((i) => oc.label[i] === k);
    let sx = 0, sy = 0, sw = 0, dmin = Infinity, edge = Infinity, dep = 0;
    for (let i = 0; i < CELLS; i++) {
      if (!mark[i]) continue;
      sx += X(i); sy += Y(i); sw += g.swell[i]; dep = Math.min(dep, g.elevation[i]);
      dmin = Math.min(dmin, dTip(i));
      edge = Math.min(edge, Math.min(X(i), Y(i), WORLD_SPAN - X(i), WORLD_SPAN - Y(i)) * UNIT_M);
    }
    console.log(`   ${n} 升（${f(n * KM2, 3)} km²） 中心 x ${f(sx / n, 3)} y ${f(sy / n, 3)}・${bbox(mark)}・先端から最短 ${f(dmin)} m・世界の縁から最短 ${f(edge)} m・うねり平均 ${f(sw / n, 3)}・最深 ${f(dep, 1)} m`);
  }

  // ── 密林 ──
  const coast = nearestFrom(g.sea);
  const seaList: number[] = [];
  for (let i = 0; i < CELLS; i++) if (g.sea[i] && touchesSeaLand(i)) seaList.push(i);
  function touchesSeaLand(i: number): boolean {
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const c = col(i) + dc, r = row(i) + dr;
      if (c >= 0 && r >= 0 && c < GEO_COLS && r < GEO_ROWS && !g.sea[r * GEO_COLS + c]) return true;
    }
    return false;
  }
  // 直線距離で最も近い海の升（同じ距離なら升の番号の小さい方。landform チェックと同じ）
  const B = 32, bc = Math.ceil(GEO_COLS / B), br = Math.ceil(GEO_ROWS / B);
  const box: number[][] = Array.from({ length: bc * br }, () => []);
  for (const j of seaList) box[Math.floor(row(j) / B) * bc + Math.floor(col(j) / B)].push(j);
  const dist = (i: number, j: number): number => Math.hypot((col(i) - col(j)) * CELL_W_M, (row(i) - row(j)) * CELL_H_M);
  const nearest = (i: number): number => {
    const c0 = Math.floor(col(i) / B), r0 = Math.floor(row(i) / B);
    let best = -1, d = Infinity;
    for (let ring = 0; ring < Math.max(bc, br); ring++) {
      for (let r = r0 - ring; r <= r0 + ring; r++)
        for (let c = c0 - ring; c <= c0 + ring; c++) {
          if (r < 0 || c < 0 || r >= br || c >= bc || Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== ring) continue;
          for (const j of box[r * bc + c]) {
            const v = dist(i, j);
            if (v < d || (v === d && j < best)) (d = v), (best = j);
          }
        }
      if (d <= ring * B * Math.min(CELL_W_M, CELL_H_M)) break;
    }
    return best;
  };
  const jungle: number[] = [];
  for (let i = 0; i < CELLS; i++) if (el(i) === 'jungle') jungle.push(i);
  const sample = jungle.filter((_, k) => k % 5 === 0);
  const sampleBad = sample.filter((i) => lf(nearest(i)) !== 'enclosed_water').length;
  const bad = jungle.filter((i) => lf(nearest(i)) !== 'enclosed_water');
  const chamferBad = jungle.filter((i) => lf(coast.from[i]) !== 'enclosed_water').length;
  const gaps = bad.map((i) => dist(i, coast.from[i]) - dist(i, nearest(i))).sort((a, b) => a - b);
  const q = (v: number[], p: number): string => (v.length ? f(v[Math.min(v.length - 1, Math.floor(p * v.length))], 1) : '-');
  console.log(`[密林] ${jungle.length} 升。チェックと同じ 5升おき：内海の側 ${sample.length - sampleBad}/${sample.length}（${f((1 - sampleBad / sample.length) * 100, 1)}%）。全升：直線の最寄りの海が内海でない ${bad.length}（${f((bad.length / jungle.length) * 100, 1)}%）。分類が読む最寄りの海（8方向の距離 nearestFrom）が内海でない ${chamferBad}`);
  if (bad.length) {
    const near = bad.map((i) => dist(i, nearest(i))).sort((a, b) => a - b);
    console.log(`  外れる升：直線の最寄りの海まで m 中央 ${q(near, 0.5)}・最大 ${q(near, 1)}。分類が選んだ海はそれより 中央 ${q(gaps, 0.5)} m・最大 ${q(gaps, 1)} m 遠い。最寄りの海のうねり 平均 ${f(bad.reduce((s, i) => s + g.swell[nearest(i)], 0) / bad.length, 3)}（基準 0.17）`);
    const enc2 = markWhere((i) => enc[i] === 1);
    const toEnc = nearestFrom(enc2);
    const toEncD = bad.map((i) => toEnc.dist[i]).sort((a, b) => a - b);
    console.log(`  外れる升から内海まで（8方向距離） 中央 ${q(toEncD, 0.5)} m・最大 ${q(toEncD, 1)} m。内海チェックの枠（先端の西854m・島の列の南122m）の外にある外れ升 ${bad.filter((i) => !(X(i) > tip.x - 0.14 && Y(i) < isleY + 0.02)).length}、分類が選んだ海が内海チェックの「外れる升」 ${bad.filter((i) => out[coast.from[i]]).length}`);
    const bm = new Uint8Array(CELLS);
    for (const i of bad) bm[i] = 1;
    const bcp = components(bm);
    console.log(`  外れる升のかたまり ${bcp.sizes.length}（大きい順 ${bcp.sizes.map((n, k) => ({ n, k })).sort((a, b) => b.n - a.n).slice(0, 5).map(({ n, k }) => {
      const cs = bad.filter((i) => bcp.label[i] === k);
      return `${n} 升 x ${f(cs.reduce((s, i) => s + X(i), 0) / n, 2)} y ${f(cs.reduce((s, i) => s + Y(i), 0) / n, 2)}`;
    }).join('、')}）`);
  }
}
