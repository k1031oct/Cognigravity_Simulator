/**
 * 終了時の写し（collect.ts の JSON）を1枚の画像に描く。shoot.cjs が開くページの中で動く
 *
 * 地形は高さの色・陰影・等高線で示す。建物の大きさは、拡大図では実寸（遮蔽の判定と同じ幅）。
 */
/* eslint-disable no-undef */
const SPECIES = { human: ['人間', '#ffffff'], highlander: ['山の民', '#c084fc'], abyssal: ['海の民', '#22d3ee'] };
const HOME_COLOR = '#f97316';
const FACILITY_COLOR = '#e11d48';
/** 洞窟の口：自然洞窟・掘った洞窟 */
const CAVE_COLOR = { natural: '#facc15', dug: '#a3e635' };
/** 脅威の巣（洞窟・遺跡に住み着いた獣）の輪 */
const DEN_COLOR = '#ef4444';
/** 高さ（m）と色 */
const RAMP = [
  [-700, [4, 12, 40]], [-150, [10, 42, 92]], [-25, [24, 92, 148]], [-4, [66, 146, 186]], [0, [118, 184, 200]],
  [0.01, [196, 186, 138]], [8, [132, 158, 96]], [45, [92, 134, 76]], [110, [124, 132, 82]], [300, [132, 110, 82]], [500, [150, 138, 128]], [800, [236, 236, 240]],
];
const CONTOURS = { world: [-400, -200, -100, -25, 25, 50, 100, 200, 300, 400, 500, 600, 700], town: null };

function colorAt(h) {
  let i = 1;
  while (i < RAMP.length - 1 && h > RAMP[i][0]) i++;
  const [h0, a] = RAMP[i - 1];
  const [h1, b] = RAMP[i];
  const k = Math.max(0, Math.min(1, (h - h0) / (h1 - h0)));
  return a.map((v, j) => v + (b[j] - v) * k);
}

/** 升の中心の値を、まわりの4升からならして読む（src/models/TerrainTypes の bilinear と同じ） */
function heightAt(s, x, y) {
  const fx = Math.max(0, Math.min(s.cols - 1, x * s.cols - 0.5));
  const fy = Math.max(0, Math.min(s.rows - 1, y * s.rows - 0.5));
  const c = Math.min(s.cols - 2, Math.floor(fx));
  const r = Math.min(s.rows - 2, Math.floor(fy));
  const kx = fx - c;
  const ky = fy - r;
  const i = r * s.cols + c;
  const v = s.height;
  return (v[i] * (1 - kx) + v[i + 1] * kx) * (1 - ky) + (v[i + s.cols] * (1 - kx) + v[i + s.cols + 1] * kx) * ky;
}

/** 一辺 sideM の枠に建物が最も多く入る位置の左上（正規化座標） */
function densest(s, sideM) {
  const half = sideM / s.sizeM / 2;
  const all = [...s.facilities, ...s.homes];
  let best = { x: 0.5, y: 0.5, n: -1 };
  for (const b of all) {
    const near = all.filter((o) => Math.abs(o.x - b.x) <= half && Math.abs(o.y - b.y) <= half);
    if (near.length > best.n) best = { x: b.x, y: b.y, n: near.length };
  }
  const fit = (v) => Math.max(0, Math.min(1 - 2 * half, v - half));
  return { left: fit(best.x), top: fit(best.y) };
}

/** @returns PNG の data URL */
function draw(s, mode, px, sideM) {
  const town = mode === 'town';
  const span = town ? sideM / s.sizeM : 1;
  const { left, top } = town ? densest(s, sideM) : { left: 0, top: 0 };
  const legendH = 92;
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px + legendH;
  const ctx = canvas.getContext('2d');
  const perM = px / (span * s.sizeM);
  const X = (x) => ((x - left) / span) * px;
  const Y = (y) => ((y - top) / span) * px;

  // 地形：色 × 左上からの光の陰影
  const H = new Float32Array((px + 1) * (px + 1));
  let lo = Infinity;
  let hi = -Infinity;
  for (let j = 0; j <= px; j++)
    for (let i = 0; i <= px; i++) {
      const h = heightAt(s, left + (i / px) * span, top + (j / px) * span);
      H[j * (px + 1) + i] = h;
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
  const step = [1, 2, 5, 10, 20, 50, 100].find((v) => (hi - lo) / v <= 14) ?? 200;
  const lines = town ? Array.from({ length: 40 }, (_, i) => (Math.ceil(lo / step) + i) * step).filter((v) => v < hi) : CONTOURS.world;
  const img = ctx.createImageData(px, px);
  for (let j = 0; j < px; j++)
    for (let i = 0; i < px; i++) {
      const at = j * (px + 1) + i;
      const h = H[at];
      const gx = (H[at + 1] - h) * perM;
      const gy = (H[at + px + 1] - h) * perM;
      const shade = Math.max(0.55, Math.min(1.35, 1 + (gx + gy) * (town ? 2.5 : 0.6)));
      let rgb = colorAt(h).map((v) => v * shade);
      const crosses = (v) => h < v !== H[at + 1] < v || h < v !== H[at + px + 1] < v;
      if (crosses(s.seaLevel)) rgb = [255, 255, 255];
      else if (lines.some(crosses)) rgb = rgb.map((v) => v * 0.68);
      img.data.set([rgb[0], rgb[1], rgb[2], 255], (j * px + i) * 4);
    }
  ctx.putImageData(img, 0, 0);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, px, px);
  ctx.clip();
  const box = (b, halfM, min, fill) => {
    const half = Math.max(min, halfM * perM);
    ctx.fillStyle = fill;
    ctx.fillRect(X(b.x) - half, Y(b.y) - half, half * 2, half * 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(X(b.x) - half, Y(b.y) - half, half * 2, half * 2);
  };
  const caves = s.caves ?? [];
  for (const c of caves) {
    // 三角が洞窟の口。土砂で塞がっているものは中を抜く
    const r = town ? 7 : 4.5;
    ctx.beginPath();
    ctx.moveTo(X(c.x), Y(c.y) - r);
    ctx.lineTo(X(c.x) + r, Y(c.y) + r * 0.8);
    ctx.lineTo(X(c.x) - r, Y(c.y) + r * 0.8);
    ctx.closePath();
    ctx.fillStyle = CAVE_COLOR[c.natural ? 'natural' : 'dug'];
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 1;
    if (!c.blocked) ctx.fill();
    else {
      ctx.lineWidth = 2;
      ctx.strokeStyle = CAVE_COLOR[c.natural ? 'natural' : 'dug'];
    }
    ctx.stroke();
  }
  for (const d of s.dens ?? []) {
    // 赤い二重の輪が巣（遺跡の巣は四角の輪）
    const r = town ? 12 : 8;
    ctx.strokeStyle = DEN_COLOR;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (d.ruin) ctx.rect(X(d.x) - r, Y(d.y) - r, r * 2, r * 2);
    else ctx.arc(X(d.x), Y(d.y), r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(X(d.x), Y(d.y), r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = town ? 0.85 : 1;
  for (const b of s.homes) box(b, s.homeHalfM, 2.5, HOME_COLOR);
  for (const b of s.facilities) box(b, s.facilityHalfM, 4.5, FACILITY_COLOR);
  ctx.globalAlpha = 1;
  for (const p of s.people) {
    ctx.beginPath();
    ctx.arc(X(p.x), Y(p.y), town ? 4 : 1.8, 0, Math.PI * 2);
    ctx.fillStyle = SPECIES[p.species][1];
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = town ? 1 : 0.5;
    ctx.stroke();
  }
  const label = (text, x, y) => {
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  };
  ctx.font = '13px "Yu Gothic UI", "Meiryo", sans-serif';
  if (town) {
    ctx.textAlign = 'center';
    for (const b of s.facilities) label(s.kinds.find((k) => k.id === b.kind)?.name ?? b.kind, X(b.x), Y(b.y) - s.facilityHalfM * perM - 5);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // 凡例
  const inside = (b) => b.x >= left && b.x <= left + span && b.y >= top && b.y <= top + span;
  const count = (list) => list.filter(inside).length;
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, px, px, legendH);
  ctx.fillStyle = '#f9fafb';
  ctx.font = '15px "Yu Gothic UI", "Meiryo", sans-serif';
  const meters = town ? `${sideM}m四方（左上 x ${(left * s.sizeM).toFixed(0)}m・y ${(top * s.sizeM).toFixed(0)}m）` : `世界全体 ${(s.sizeM / 1000).toFixed(1)}km四方`;
  ctx.fillText(`シード ${s.seed}　tick ${s.tick}　${meters}　高さ ${lo.toFixed(0)}〜${hi.toFixed(0)}m　海面 ${s.seaLevel.toFixed(1)}m（白い線）${town ? `　等高線 ${step}mごと` : ''}`, 12, px + 24);
  let x = 12;
  const item = (color, text, round) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    if (round) ctx.arc(x + 6, px + 47, 5, 0, Math.PI * 2);
    else ctx.rect(x, px + 41, 12, 12);
    ctx.fill();
    ctx.fillStyle = '#f9fafb';
    ctx.fillText(text, x + 18, px + 52);
    x += ctx.measureText(text).width + 40;
  };
  item(HOME_COLOR, `住まい ${count(s.homes)}`);
  item(FACILITY_COLOR, `施設 ${count(s.facilities)}`);
  for (const [k, [name, color]] of Object.entries(SPECIES)) item(color, `${name} ${count(s.people.filter((p) => p.species === k))}`, true);
  const shownCaves = (s.caves ?? []).filter(inside);
  item(CAVE_COLOR.natural, `自然洞窟 ${shownCaves.filter((c) => c.natural).length}`);
  item(CAVE_COLOR.dug, `掘った洞窟 ${shownCaves.filter((c) => !c.natural).length}`);
  item(DEN_COLOR, `脅威の巣 ${(s.dens ?? []).filter(inside).length}`);
  // 高さの色と物差し
  const marks = [-600, -150, -25, 0, 8, 45, 110, 300, 500, 700];
  marks.forEach((m, i) => {
    ctx.fillStyle = `rgb(${colorAt(m || 0.01).map(Math.round).join(',')})`;
    ctx.fillRect(12 + i * 74, px + 66, 18, 14);
    ctx.fillStyle = '#f9fafb';
    ctx.font = '13px "Yu Gothic UI", "Meiryo", sans-serif';
    ctx.fillText(`${m}m`, 34 + i * 74, px + 78);
  });
  const barM = town ? 100 : 1000;
  ctx.fillRect(px - 20 - barM * perM, px + 74, barM * perM, 4);
  ctx.fillText(town ? '100m' : '1km', px - 20 - barM * perM, px + 68);
  return canvas.toDataURL('image/png');
}
