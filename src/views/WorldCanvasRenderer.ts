/**
 * 連続空間フィールド（山 / タイダルゾーン / 海）Canvas 2D レンダラー
 */

import { POLICIES } from '../models/PlayerTypes';
import { FOOT_ROAD_TRIPS } from '../models/CommerceTypes';
import { CREED_LABELS } from '../models/BeliefTypes';
import type { ChronicleEntry, EnvClocks, FacilityDefinition } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { clamp } from '../utils/math';
import { territoryLabel } from '../models/TerritoryTypes';
import { paintMoon } from './MoonGlyph';
import { atmosphereOf } from '../engine/render3d/Scene3D';
import { GEO_COLS, GEO_PER_X, GEO_PER_Y, GEO_ROWS, geographyFor } from '../models/Geography';
import { COARSE_PER_X, COARSE_PER_Y } from '../models/SpaceTypes';
import { WORLD_M, WORLD_SPAN } from '../data/worldScale';
import { drawStructures, drawThreats } from './WorldStructureLayer';
import { ALL_FILTER_KEYS, type DisplayFilter, type FilterKey } from '../state/DisplayFilter';

const SHOW_ALL: DisplayFilter = new Set(ALL_FILTER_KEYS);

/** 座標1単位あたりの拡大の上限（画面の横幅が約300m になる） */
const MAX_ZOOM = 20;

export class WorldCanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly facilities: readonly FacilityDefinition[];
  /** 表示の倍率（1 = 世界全体）と、画面の中心に来る位置（世界全体に対する割合 0〜1） */
  private zoom = 1;
  private centerX = 0.5;
  private centerY = 0.5;
  /** 最初の枠を始まりの土地に合わせた世界 */
  private framedSeed: number | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    facilities: readonly FacilityDefinition[]
  ) {
    this.canvas = canvas;
    this.container = container;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D rendering context could not be initialized.');
    }
    this.ctx = ctx;
    this.facilities = facilities;
  }

  /** 表示の倍率 */
  public getZoom(): number {
    return this.zoom;
  }

  /** 画面上の位置（キャンバスの幅・高さに対する割合 0〜1）を世界の座標に直す */
  public toWorld(fx: number, fy: number): { x: number; y: number } {
    const p = this.toFraction(fx, fy);
    return { x: p.x * WORLD_SPAN, y: p.y * WORLD_SPAN };
  }

  private toFraction(fx: number, fy: number): { x: number; y: number } {
    return { x: this.centerX + (fx - 0.5) / this.zoom, y: this.centerY + (fy - 0.5) / this.zoom };
  }

  /** 画面上の位置を中心に拡大・縮小する（倍率 1〜MAX_ZOOM）。指した場所は画面上で動かない */
  public zoomAt(fx: number, fy: number, factor: number): void {
    const before = this.toFraction(fx, fy);
    this.zoom = clamp(this.zoom * factor, 1, MAX_ZOOM * WORLD_SPAN);
    this.centerX = before.x - (fx - 0.5) / this.zoom;
    this.centerY = before.y - (fy - 0.5) / this.zoom;
    this.clampView();
  }

  /** 画面の割合だけ表示をずらす（ドラッグ） */
  public panBy(dfx: number, dfy: number): void {
    this.centerX -= dfx / this.zoom;
    this.centerY -= dfy / this.zoom;
    this.clampView();
  }

  /** 世界の座標 (x, y) が画面に入るように表示をずらす（倍率は変えない）。画面の外なら中心に、端に近ければ余白の内まで */
  public keepInView(x: number, y: number): void {
    const MARGIN = 0.15;
    const fx = 0.5 + (x / WORLD_SPAN - this.centerX) * this.zoom;
    const fy = 0.5 + (y / WORLD_SPAN - this.centerY) * this.zoom;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) this.panBy(0.5 - fx, 0.5 - fy);
    else this.panBy(clamp(fx, MARGIN, 1 - MARGIN) - fx, clamp(fy, MARGIN, 1 - MARGIN) - fy);
  }

  /** 世界全体の表示に戻す */
  public resetView(): void {
    this.zoom = 1;
    this.centerX = 0.5;
    this.centerY = 0.5;
  }

  private clampView(): void {
    const half = 0.5 / this.zoom;
    this.centerX = clamp(this.centerX, half, 1 - half);
    this.centerY = clamp(this.centerY, half, 1 - half);
  }

  private geoSeed: number | null = null;
  private geoCanvas: HTMLCanvasElement | null = null;

  /** 帯域ごとの地の色と川の色で描いた地理の画像（升1つを1画素） */
  private geographyImage(seed: number): HTMLCanvasElement {
    if (this.geoCanvas && this.geoSeed === seed) return this.geoCanvas;
    const g = geographyFor(seed);
    const cv = document.createElement('canvas');
    cv.width = GEO_COLS;
    cv.height = GEO_ROWS;
    const c2 = cv.getContext('2d');
    if (c2) {
      const img = c2.createImageData(GEO_COLS, GEO_ROWS);
      const BAND_RGB: Record<number, [number, number, number]> = { 1: [71, 85, 105], 2: [51, 65, 85], 3: [30, 41, 59], 4: [22, 32, 50], 5: [8, 47, 73], 6: [4, 18, 30] };
      for (let i = 0; i < GEO_COLS * GEO_ROWS; i++) {
        const [r, gg, b] = g.river[i] || g.lakeDepth[i] > 0 ? [56, 140, 190] : BAND_RGB[g.band[i]];
        img.data[i * 4] = r;
        img.data[i * 4 + 1] = gg;
        img.data[i * 4 + 2] = b;
        img.data[i * 4 + 3] = 255;
      }
      c2.putImageData(img, 0, 0);
    }
    this.geoSeed = seed;
    this.geoCanvas = cv;
    return cv;
  }

  /** 現在の世界状態を Canvas へ描画する */
  public render(state: SimulationWorldState, env: EnvClocks, filter: DisplayFilter = SHOW_ALL): void {
    const show = (k: FilterKey): boolean => filter.has(k);
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(300, this.container.clientWidth || 600);
    // 高さは枠のとおりに描く（下限を置くと、低い枠で絵が縦に縮む）。460 は枠の高さがまだ取れない時の仮の値
    const h = this.container.clientHeight || 460;

    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    // 新しい世界は、始まりの土地を画面いっぱいにして始める
    if (this.framedSeed !== state.worldSeed) {
      this.framedSeed = state.worldSeed;
      const o = geographyFor(state.worldSeed).homeland;
      this.zoom = WORLD_SPAN;
      this.centerX = (o.x + 0.5) / WORLD_SPAN;
      this.centerY = (o.y + 0.5) / WORLD_SPAN;
      this.clampView();
    }

    // 世界の座標 → 画面の位置（拡大・移動を反映）。zoom は座標1単位を画面の何倍に描くか
    const zoom = this.zoom / WORLD_SPAN;
    const left = (this.centerX - 0.5 / this.zoom) * WORLD_SPAN;
    const top = (this.centerY - 0.5 / this.zoom) * WORLD_SPAN;
    const X = (nx: number): number => (nx - left) * zoom * w;
    const Y = (ny: number): number => (ny - top) * zoom * h;
    const bottom = Y(WORLD_SPAN);
    // 人や生き物の点の大きさ：1px≒7m なので小さく描き、拡大するほど少し大きくする
    const dot = 0.4 * clamp(Math.sqrt(zoom), 1, 3);
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. 地理：地形から引いた帯域（山・潮間帯・海）と川の地図（models/Geography。シードごとに一度だけ描く）
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.geographyImage(state.worldSeed), X(0), Y(0), X(WORLD_SPAN) - X(0), bottom - Y(0));

    // 2〜3b. 月・潮・濃霧は HUD の数字ではなく描画で表す（engine/render3d/Scene3D の空・海・霧）
    const atm = atmosphereOf(state, env);
    const { sky, sea, fog } = atm;

    // 2. 潮：地面の升の列ごとの岸の線まで海を満たす（満ち潮で岸が山側へ上がる）。大潮ほど波打ち際の泡が広い
    const cols = sea.shoreline.length;
    const colX = (c: number): number => X((c / cols) * WORLD_SPAN);
    if (show('tide')) {
    const wave = (c: number): number => Math.sin(c * 0.9 + state.tick * 0.35) * (1 + sea.waveM);
    ctx.beginPath();
    ctx.moveTo(X(0), bottom);
    for (let c = 0; c < cols; c++) ctx.lineTo(colX(c + 0.5), Y(sea.shoreline[c]) + wave(c));
    ctx.lineTo(X(WORLD_SPAN), bottom);
    ctx.closePath();
    ctx.fillStyle = `rgba(6, 182, 212, ${0.18 + 0.1 * sea.range})`;
    ctx.fill();
    ctx.beginPath();
    for (let c = 0; c < cols; c++) {
      const px = colX(c + 0.5);
      const py = Y(sea.shoreline[c]) + wave(c);
      if (c === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = sea.trend === 'rising' ? 'rgba(207, 250, 254, 0.85)' : 'rgba(34, 211, 238, 0.6)';
    ctx.lineWidth = 1 + 2.5 * sea.range;
    ctx.stroke();
    }

    // 3. 霧：粗い層の升ごとの濃さを、その時の霧の色（昼は白、月夜は青白、闇夜は暗い灰）で重ねる
    const fr = parseInt(fog.color.slice(1, 3), 16);
    const fg = parseInt(fog.color.slice(3, 5), 16);
    const fb = parseInt(fog.color.slice(5, 7), 16);
    for (let r = 0; show('mist') && r < fog.rows; r++) {
      for (let c = 0; c < fog.cols; c++) {
        const d = fog.density[r * fog.cols + c];
        if (d < 0.05) continue;
        ctx.fillStyle = `rgba(${fr}, ${fg}, ${fb}, ${(0.6 * d ** 1.3).toFixed(3)})`;
        const x0 = X(c / COARSE_PER_X);
        const y0 = Y(r / COARSE_PER_Y);
        const x1 = X((c + 1) / COARSE_PER_X);
        const y1 = Y((r + 1) / COARSE_PER_Y);
        if (x1 < 0 || y1 < 0 || x0 > w || y0 > h) continue;
        ctx.fillRect(x0, y0, x1 - x0 + 0.5, y1 - y0 + 0.5);
      }
    }

    // 3b. 夜の暗さ（月の光で和らぐ）と、空を渡る月（昇って沈む位置・満ち欠け。霧が濃いほど霞む）
    const dark = (1 - sky.daylight) * (0.5 - 0.3 * sky.moonlight);
    if (show('night') && dark > 0.01) {
      ctx.fillStyle = `rgba(2, 6, 23, ${dark.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (show('night') && sky.moonAltitude > 0 && sky.moonAzimuth <= Math.PI) {
      const mx = w * (0.06 + 0.88 * (sky.moonAzimuth / Math.PI));
      const my = 16 + (1 - Math.min(1, sky.moonAltitude / 60)) * 44;
      const meanMist = fog.density.reduce((x, v) => x + v, 0) / fog.density.length;
      ctx.save();
      ctx.globalAlpha = clamp(1 - 0.75 * meanMist, 0.15, 1) * (1 - 0.7 * sky.daylight);
      if (sky.moonlight > 0.05) {
        const glow = ctx.createRadialGradient(mx, my, 6, mx, my, 40);
        glow.addColorStop(0, `rgba(254, 243, 199, ${(0.35 * sky.moonlight).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(254, 243, 199, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(mx - 40, my - 40, 80, 80);
      }
      paintMoon(ctx, mx, my, 10, sky.moonPhase);
      ctx.restore();
    }

    // 4. 領域ラベル（始まりの土地の左端の列で、地形から引いた帯域が潮間帯・海に変わる所）
    const geo = geographyFor(state.worldSeed);
    const home = geo.homeland;
    const labelCol = Math.round(home.x * GEO_PER_X) + 2;
    const homeRow = Math.round(home.y * GEO_PER_Y);
    const firstRow = (minBand: number): number => {
      for (let r = homeRow; r < homeRow + GEO_PER_Y; r++) if (geo.band[r * GEO_COLS + labelCol] >= minBand) return r / GEO_PER_Y;
      return home.y + 1;
    };
    const yamaEnd = Y(firstRow(3));
    const seaStart = Y(firstRow(5));
    const labelX = Math.max(10, X(home.x) + 10);
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.textAlign = 'left';
    ctx.fillText('▲ 山の領域（白霧・無言の稜線・霧散葬）', labelX, Y(home.y) + 16);
    ctx.fillText('◆ タイダルゾーン（残留交わり・文化反抗・桟橋都市）', labelX, yamaEnd + 14);
    ctx.fillText('▼ 海の領域（水没市場・深海記憶結晶都市・熱水炉心）', labelX, seaStart + 14);

    // 4b. 創発した領域（集落・街は境界の点線と集まり場の名前、廃墟は薄い灰色、国は都に王冠）
    for (const t of show('territory') ? state.territories : []) {
      const ruin = t.ruinTick !== null;
      ctx.strokeStyle = ruin
        ? 'rgba(148, 163, 184, 0.25)'
        : t.tier === 'town'
          ? 'rgba(252, 211, 77, 0.55)'
          : 'rgba(190, 242, 100, 0.45)';
      ctx.lineWidth = t.tier === 'town' ? 1.4 : 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(X(t.x), Y(t.y), t.radius * w * zoom, t.radius * h * zoom, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const capital = state.nations.find((n) => n.capitalId === t.id);
      ctx.fillStyle = ruin ? 'rgba(148, 163, 184, 0.5)' : 'rgba(241, 245, 249, 0.8)';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${capital ? '👑' : ''}${territoryLabel(t)}${ruin ? '' : ` ${t.memberIds.length}`}`,
        X(t.x),
        Y(t.y) - 4
      );
    }
    ctx.textAlign = 'left';

    // 4c. 街道（隊商が通った道。2回で街道として太く）と、開かれている市・祭り
    for (const r of show('road') ? state.roads : []) {
      // 足の街道（運ぶ人に繰り返し歩かれた区画どうしの道。Carrying）は踏み固められてから描く
      if (r.aId < 0) {
        if (r.trips < FOOT_ROAD_TRIPS) continue;
        ctx.strokeStyle = 'rgba(190, 160, 110, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(X(r.ax), Y(r.ay));
        ctx.lineTo(X(r.bx), Y(r.by));
        ctx.stroke();
        continue;
      }
      // 領域が廃墟になって消えても、道は古道として薄く残る
      const a = state.territories.find((t) => t.id === r.aId && t.ruinTick === null);
      const b = state.territories.find((t) => t.id === r.bId && t.ruinTick === null);
      const old = !a || !b;
      ctx.strokeStyle = old ? 'rgba(168, 162, 158, 0.35)' : r.trips >= 2 ? 'rgba(217, 179, 120, 0.7)' : 'rgba(217, 179, 120, 0.3)';
      ctx.lineWidth = !old && r.trips >= 2 ? 2.2 : 1;
      ctx.setLineDash(old ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(X(a?.x ?? r.ax), Y(a?.y ?? r.ay));
      ctx.lineTo(X(b?.x ?? r.bx), Y(b?.y ?? r.by));
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const g of show('gathering') ? state.gatherings : []) {
      const t = state.territories.find((x) => x.id === g.territoryId);
      if (!t) continue;
      ctx.strokeStyle = g.kind === 'bazaar' ? 'rgba(251, 191, 36, 0.8)' : 'rgba(244, 114, 182, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(X(t.x), Y(t.y), Math.max(8, t.radius * 0.6 * w * zoom), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.textAlign = 'center';
      ctx.fillText(g.kind === 'bazaar' ? '市' : '祭り', X(t.x), Y(t.y) + 12);
    }
    ctx.textAlign = 'left';

    // 4d. 信念の特異点に染まった領域（類型の色の二重の輪）と、本拠に特異点の名
    for (const creed of show('creed') ? state.singularities : []) {
      if (creed.endedTick !== null || creed.seatId === null) continue;
      const color = CREED_LABELS[creed.archetype].color;
      for (const id of [creed.seatId]) {
        const t = state.territories.find((x) => x.id === id && x.ruinTick === null);
        if (!t) continue;
        const r = Math.max(10, t.radius * w * zoom);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 3]);
        ctx.beginPath();
        ctx.arc(X(t.x), Y(t.y), r * 1.08, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        if (id === creed.seatId) {
          ctx.fillStyle = color;
          ctx.font = 'bold 11px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🌀${creed.title}`, X(t.x), Y(t.y) - r * 1.08 - 4);
          ctx.font = '10px Inter, sans-serif';
        }
      }
      ctx.textAlign = 'left';
    }

    // 5. 霧消しの砂絵・珊瑚礁・深海大結晶・潮珀鉱脈
    for (const art of show('inscription') ? state.sandArts : []) {
      const alpha = clamp(art.life / 100, 0, 1) * 0.6;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(X(art.x), Y(art.y), 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 空間に刻まれた記録（アシ紙・木札は判読度で薄れ、潮珀結晶・塩像・石碑は残り続ける。砂絵は上の円）
    for (const rec of show('inscription') ? state.infoRecords : []) {
      if (rec.kind === 'SAND_MANDALA') continue;
      const lasting = rec.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE';
      ctx.fillStyle = lasting
        ? `rgba(125, 211, 252, ${rec.cycle < state.cycleCount ? 0.9 : 0.6})`
        : `rgba(214, 180, 120, ${clamp(rec.legibility, 0, 1) * 0.8})`;
      ctx.fillRect(X(rec.x) - 2, Y(rec.y) - 2, 4, 4);
    }

    const coreX = X(geo.homeland.x + 0.5);
    const coreY = Y(geo.homeland.y + 0.9);
    for (const n of show('seabed') ? state.reefNodes : []) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.35)';
      ctx.fillRect(X(n.x) - 4, Y(n.y) - 4, 8, 8);
    }
    if (show('seabed')) {
    ctx.beginPath();
    ctx.moveTo(coreX, coreY - 14);
    ctx.lineTo(coreX + 11, coreY);
    ctx.lineTo(coreX, coreY + 14);
    ctx.lineTo(coreX - 11, coreY);
    ctx.closePath();
    ctx.fillStyle = '#0284c7';
    ctx.fill();
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    }
    for (const node of show('seabed') ? state.shiohakuNodes : []) {
      const nx = X(node.x);
      const ny = Y(node.y);
      ctx.beginPath();
      ctx.moveTo(nx, ny - 4);
      ctx.lineTo(nx + 3.5, ny);
      ctx.lineTo(nx, ny + 4);
      ctx.lineTo(nx - 3.5, ny);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    }

    // 6. 結晶化した施設（固定の候補地はない。営みの繰り返しから生まれた場所だけを描く。Venues）
    for (const v of show('venue') ? state.venues.venues : []) {
      const fac = this.facilities.find((f) => f.id === v.kind);
      if (!fac) continue;
      {
        ctx.globalAlpha = v.built ? 1 : 0.75;
        const fx = X(v.x);
        const fy = Y(v.y);
        ctx.beginPath();
        ctx.arc(fx, fy, 13, 0, Math.PI * 2);
        ctx.fillStyle = fac.color + '18';
        ctx.fill();
        ctx.strokeStyle = fac.color + '55';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.font = '600 9px Inter, sans-serif';
        ctx.fillStyle = fac.color;
        ctx.textAlign = 'center';
        ctx.fillText(v.name, fx, fy - 16);
        ctx.globalAlpha = 1;
      }
    }

    // 6b. 建築物（住まい・倉庫・掲示板・建てられた施設・建築中の現場・概念の実体：WorldStructureLayer）
    if (show('structure')) drawStructures(ctx, state, X, Y, zoom);

    // 7. 塩化礎石・波紋
    for (const st of show('object') ? state.statues : []) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(X(st.x) - 3.5, Y(st.y) - 7, 7, 12);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(X(st.x) - 3.5, Y(st.y) - 7, 7, 12);
    }

    // 7b. 世界に在る物（置かれた物だけ。誰かが持つ物は持ち主と一緒に動く）。語られる物は金、ただの物は灰
    for (const r of show('object') ? state.worldObjects : []) {
      if (r.holderId !== null) continue;
      const rx = X(r.x);
      const ry = Y(r.y);
      const told = r.chronicleId !== null;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx + 5, ry);
      ctx.lineTo(rx, ry + 7);
      ctx.lineTo(rx - 5, ry);
      ctx.closePath();
      ctx.fillStyle = told ? '#fcd34d' : '#a8a29e';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    for (const rp of state.ripples) {
      const rad = Math.max(0.5, rp.r * Math.min(w, h) * zoom);
      ctx.beginPath();
      ctx.arc(X(rp.x), Y(rp.y), rad, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = clamp(rp.alpha, 0, 1);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }

    // 8. 伴侶ペア結線と全エージェント描画
    const agentMap = new Map(state.agents.map((a) => [a.id, a]));
    for (const a of state.agents) {
      if (show('partner') && a.partnerId !== null && a.id < a.partnerId) {
        const p = agentMap.get(a.partnerId);
        if (p) {
          const isCross = a.species !== p.species;
          ctx.beginPath();
          ctx.moveTo(X(a.x), Y(a.y));
          ctx.lineTo(X(p.x), Y(p.y));
          ctx.strokeStyle = isCross ? 'rgba(244, 114, 182, 0.90)' : 'rgba(244, 114, 182, 0.50)';
          ctx.lineWidth = isCross ? 2.4 : 1.4;
          ctx.stroke();
        }
      }
    }

    // 年代記に記され、いまも語られている人（偉人）。偉人という旗はなく、語りが続いている間だけ偉人として見える
    const toldPeople = new Map<number, ChronicleEntry>();
    for (const e of state.chronicleEntries) {
      if (e.subjectKind === 'person' && e.status === 'told') toldPeople.set(e.subjectId, e);
    }
    for (const a of state.agents) {
      if (!show(a.species)) continue;
      const ax = X(a.x);
      const ay = Y(a.y);
      const told = show('legend') ? toldPeople.get(a.id) : undefined;
      const isLegend = told !== undefined;
      const legendColor = told?.color ?? '#facc15';
      const baseR = isLegend
        ? 8.5
        : a.species === 'human'
          ? clamp(3.8 + a.wealth / 40, 3.8, 6.8)
          : 4.8;
      const r = isLegend
        ? baseR * Math.max(0.6, Math.min(1, dot))
        : Math.max(1.2, (baseR + (a.scaleCharge / 100) * 2.2) * dot);

      if (a.id === state.selectedId) {
        ctx.beginPath();
        ctx.arc(ax, ay, r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // 投入されたプレイヤーキャラクター：紫の四角の枠と方針の頭文字
      if (a.player && show('player')) {
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.strokeRect(ax - r - 4, ay - r - 4, (r + 4) * 2, (r + 4) * 2);
        ctx.fillStyle = '#f5d0fe';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(POLICIES[a.player].label.slice(0, 1), ax + r + 5, ay - r - 2);
      }

      // 影響の届く範囲（点線の円）。人が多く円で地図が埋まるので、偉人と選んだ個体だけ描く
      if (isLegend || (a.scaleCharge >= 35 && a.id === state.selectedId)) {
        const auraR = Math.max(1.0, 0.055 * Math.sqrt(Math.max(0.1, a.scaleFactor)) * Math.min(w, h) * zoom);
        ctx.beginPath();
        ctx.arc(ax, ay, auraR, 0, Math.PI * 2);
        ctx.strokeStyle = isLegend
          ? `${legendColor}55`
          : 'rgba(251, 191, 36, 0.22)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (isLegend) {
        ctx.beginPath();
        ctx.moveTo(ax, ay - r);
        ctx.lineTo(ax + r, ay);
        ctx.lineTo(ax, ay + r);
        ctx.lineTo(ax - r, ay);
        ctx.closePath();
        ctx.fillStyle = legendColor;
        ctx.fill();
        ctx.strokeStyle = legendColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.fillText(told.rawName, ax, ay - r - 6);
      } else {
        const alpha = a.species === 'highlander' ? clamp(1 - a.etherealness / 115, 0.2, 1) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(ax, ay, r, 0, Math.PI * 2);
        ctx.fillStyle = a.getColor();
        ctx.fill();

        if (a.isRebel) {
          ctx.beginPath();
          ctx.arc(ax, ay, r + 3.5, 0, Math.PI * 2);
          ctx.strokeStyle = '#c084fc';
          ctx.setLineDash([2, 2]);
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (a.cycleState === 'stranded') {
          ctx.beginPath();
          ctx.arc(ax, ay, r + 3.0, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.75)';
          ctx.setLineDash([2, 2]);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (a.saltLevel >= 25) {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 8b. 道中の隊商（茶色の荷車）と、依頼の場所（!）
    for (const c of show('caravan') ? state.caravans : []) {
      const cx = X(c.x);
      const cy = Y(c.y);
      ctx.fillStyle = c.attacks > 0 ? '#f97316' : '#d9b378';
      ctx.fillRect(cx - 4, cy - 3, 8, 6);
      ctx.strokeStyle = '#3f2a14';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 4, cy - 3, 8, 6);
    }
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    for (const q of show('quest') ? state.quests : []) {
      if (q.kind === 'escort') continue;
      ctx.fillStyle = q.status === 'open' ? 'rgba(250, 204, 21, 0.95)' : 'rgba(134, 239, 172, 0.95)';
      ctx.fillText('!', X(q.x), Y(q.y) - 6);
    }
    ctx.textAlign = 'left';
    ctx.font = '10px Inter, sans-serif';

    // 9. 自然の脅威（種類ごとの形・色・大きさ。特異点獣は後光と名前で格の違いを見せる：WorldStructureLayer）
    if (show('threat')) drawThreats(ctx, state, X, Y, zoom);

    // 10. 縮尺（右下。横方向の実寸）と、拡大中の倍率
    const metersPerPx = WORLD_M / (w * this.zoom);
    const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].find((m) => m / metersPerPx >= 60) ?? 20000;
    const barPx = nice / metersPerPx;
    const bx = w - 16 - barPx;
    const by = h - 14;
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.lineTo(bx + barPx, by - 4);
    ctx.stroke();
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.9)';
    ctx.textAlign = 'center';
    ctx.fillText(nice >= 1000 ? `${nice / 1000} km` : `${nice} m`, bx + barPx / 2, by - 6);
    ctx.textAlign = 'right';
    ctx.fillText(
      this.zoom > 1.01 ? `×${this.zoom.toFixed(1)}（ダブルクリックで全体に戻る）` : 'ホイールで拡大・ドラッグで移動',
      w - 16,
      by - 20
    );
    ctx.textAlign = 'left';

    ctx.restore();
  }
}
