/**
 * 連続空間フィールド（山 / タイダルゾーン / 海）Canvas 2D レンダラー
 */

import type { EnvClocks, FacilityDefinition } from '../models/types';
import type { SimulationWorldState } from '../models/WorldState';
import { clamp } from '../utils/math';
import { territoryLabel } from '../models/TerritoryTypes';

export class WorldCanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly facilities: readonly FacilityDefinition[];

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

  /** 現在の世界状態を Canvas へ描画する */
  public render(state: SimulationWorldState, env: EnvClocks): void {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(300, this.container.clientWidth || 600);
    const h = Math.max(300, this.container.clientHeight || 460);

    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    const { tideLevel, mistLevel } = env;
    const yamaEnd = h * 0.27;
    const seaStart = h * 0.68;
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. 山・潮間帯・海のベースグラデーション
    const gradYama = ctx.createLinearGradient(0, 0, 0, yamaEnd);
    gradYama.addColorStop(0, '#334155');
    gradYama.addColorStop(1, '#1e293b');
    ctx.fillStyle = gradYama;
    ctx.fillRect(0, 0, w, yamaEnd);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, yamaEnd, w, seaStart - yamaEnd);

    const gradSea = ctx.createLinearGradient(0, seaStart, 0, h);
    gradSea.addColorStop(0, '#082f49');
    gradSea.addColorStop(1, '#04121e');
    ctx.fillStyle = gradSea;
    ctx.fillRect(0, seaStart, w, h - seaStart);

    // 2. 潮位波面
    const waterTop = seaStart + (h - seaStart) * 0.35 * (1 - tideLevel) - h * 0.05 * tideLevel;
    ctx.fillStyle = 'rgba(6, 182, 212, 0.26)';
    ctx.fillRect(0, waterTop, w, Math.max(0, h - waterTop));

    ctx.beginPath();
    ctx.moveTo(0, waterTop);
    for (let x = 0; x <= w; x += 20) {
      ctx.lineTo(x, waterTop + Math.sin(x * 0.03 + state.tick * 0.12) * 2.5);
    }
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3. 山頂からの白霧レイヤー
    const mistBottom = yamaEnd + h * 0.24 * mistLevel;
    const gradMist = ctx.createLinearGradient(0, 0, 0, Math.max(1, mistBottom));
    gradMist.addColorStop(0, `rgba(241, 245, 249, ${0.32 + mistLevel * 0.38})`);
    gradMist.addColorStop(1, 'rgba(241, 245, 249, 0)');
    ctx.fillStyle = gradMist;
    ctx.fillRect(0, 0, w, mistBottom);

    // 4. 領域ラベル
    ctx.font = '10px Inter, sans-serif';
    ctx.fillStyle = 'rgba(203, 213, 225, 0.65)';
    ctx.textAlign = 'left';
    ctx.fillText('▲ 山の領域（白霧・無言の稜線・霧散葬）', 10, 16);
    ctx.fillText('◆ タイダルゾーン（残留交わり・文化反抗・桟橋都市）', 10, yamaEnd + 14);
    ctx.fillText('▼ 海の領域（水没市場・深海記憶結晶都市・熱水炉心）', 10, seaStart + 14);

    // 4b. 創発した領域（集落・街は境界の点線と集まり場の名前、廃墟は薄い灰色、国は都に王冠）
    for (const t of state.territories) {
      const ruin = t.ruinTick !== null;
      ctx.strokeStyle = ruin
        ? 'rgba(148, 163, 184, 0.25)'
        : t.tier === 'town'
          ? 'rgba(252, 211, 77, 0.55)'
          : 'rgba(190, 242, 100, 0.45)';
      ctx.lineWidth = t.tier === 'town' ? 1.4 : 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(t.x * w, t.y * h, t.radius * w, t.radius * h, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const capital = state.nations.find((n) => n.capitalId === t.id);
      ctx.fillStyle = ruin ? 'rgba(148, 163, 184, 0.5)' : 'rgba(241, 245, 249, 0.8)';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${capital ? '👑' : ''}${territoryLabel(t)}${ruin ? '' : ` ${t.memberIds.length}`}`,
        t.x * w,
        t.y * h - 4
      );
    }
    ctx.textAlign = 'left';

    // 5. 霧消しの砂絵・珊瑚礁・深海大結晶・潮珀鉱脈
    for (const art of state.sandArts) {
      const alpha = clamp(art.life / 100, 0, 1) * 0.6;
      ctx.strokeStyle = `rgba(253, 224, 71, ${alpha})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(art.x * w, art.y * h, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 空間に刻まれた記録（アシ紙・木札は判読度で薄れ、潮珀結晶・塩像・石碑は残り続ける。砂絵は上の円）
    for (const rec of state.infoRecords) {
      if (rec.kind === 'SAND_MANDALA') continue;
      const lasting = rec.kind === 'SHIOHAKU_CRYSTAL_OR_SALT_STATUE';
      ctx.fillStyle = lasting
        ? `rgba(125, 211, 252, ${rec.cycle < state.cycleCount ? 0.9 : 0.6})`
        : `rgba(214, 180, 120, ${clamp(rec.legibility, 0, 1) * 0.8})`;
      ctx.fillRect(rec.x * w - 2, rec.y * h - 2, 4, 4);
    }

    const coreX = w * 0.5;
    const coreY = h * 0.90;
    for (const n of state.reefNodes) {
      ctx.fillStyle = 'rgba(59, 130, 246, 0.35)';
      ctx.fillRect(n.x * w - 4, n.y * h - 4, 8, 8);
    }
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

    for (const node of state.shiohakuNodes) {
      const nx = node.x * w;
      const ny = node.y * h;
      ctx.beginPath();
      ctx.moveTo(nx, ny - 4);
      ctx.lineTo(nx + 3.5, ny);
      ctx.lineTo(nx, ny + 4);
      ctx.lineTo(nx - 3.5, ny);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
    }

    // 6. 6施設マーカー
    if (state.currentPhaseIdx >= 1 || state.agents.some((a) => a.species === 'human')) {
      for (const fac of this.facilities) {
        const isActive = state.facilityActive[fac.id];
        ctx.globalAlpha = isActive ? 1 : 0.22;
        const fx = fac.rx * w;
        const fy = fac.ry * h;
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
        ctx.fillText(isActive ? fac.name : `${fac.name}（未発生）`, fx, fy - 16);
        ctx.globalAlpha = 1;
      }
    }

    // 7. 塩化礎石・波紋
    for (const st of state.statues) {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(st.x * w - 3.5, st.y * h - 7, 7, 12);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(st.x * w - 3.5, st.y * h - 7, 7, 12);
    }

    // 7b. 前の世界の名もなき旅人が残した遺物（金色の菱形）
    for (const r of state.inheritedRelics) {
      const rx = r.x * w;
      const ry = r.y * h;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx + 5, ry);
      ctx.lineTo(rx, ry + 7);
      ctx.lineTo(rx - 5, ry);
      ctx.closePath();
      ctx.fillStyle = '#fcd34d';
      ctx.fill();
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    for (const rp of state.ripples) {
      const rad = Math.max(0.5, rp.r * Math.min(w, h));
      ctx.beginPath();
      ctx.arc(rp.x * w, rp.y * h, rad, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = clamp(rp.alpha, 0, 1);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }

    // 8. 伴侶ペア結線と全エージェント描画
    const agentMap = new Map(state.agents.map((a) => [a.id, a]));
    for (const a of state.agents) {
      if (a.partnerId !== null && a.id < a.partnerId) {
        const p = agentMap.get(a.partnerId);
        if (p) {
          const isCross = a.species !== p.species;
          ctx.beginPath();
          ctx.moveTo(a.x * w, a.y * h);
          ctx.lineTo(p.x * w, p.y * h);
          ctx.strokeStyle = isCross ? 'rgba(244, 114, 182, 0.90)' : 'rgba(244, 114, 182, 0.50)';
          ctx.lineWidth = isCross ? 2.4 : 1.4;
          ctx.stroke();
        }
      }
    }

    for (const a of state.agents) {
      const ax = a.x * w;
      const ay = a.y * h;
      const baseR = a.isLegend
        ? 8.5
        : a.species === 'human'
          ? clamp(3.8 + a.wealth / 40, 3.8, 6.8)
          : 4.8;
      const r = Math.max(2.0, baseR + (a.isLegend ? 0 : (a.scaleCharge / 100) * 2.2));

      if (a.id === state.selectedId) {
        ctx.beginPath();
        ctx.arc(ax, ay, r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      if (a.isLegend || a.scaleCharge >= 35) {
        const auraR = Math.max(1.0, 0.055 * Math.sqrt(Math.max(0.1, a.scaleFactor)) * Math.min(w, h));
        ctx.beginPath();
        ctx.arc(ax, ay, auraR, 0, Math.PI * 2);
        ctx.strokeStyle = a.isLegend
          ? `${a.legendColor || '#facc15'}55`
          : 'rgba(251, 191, 36, 0.22)';
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (a.isLegend) {
        ctx.beginPath();
        ctx.moveTo(ax, ay - r);
        ctx.lineTo(ax + r, ay);
        ctx.lineTo(ax, ay + r);
        ctx.lineTo(ax - r, ay);
        ctx.closePath();
        ctx.fillStyle = a.legendState === 'remnant' ? '#94a3b8' : a.legendColor || '#facc15';
        ctx.fill();
        ctx.strokeStyle = a.legendColor || '#facc15';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = 'bold 10px Inter, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        const suffix = a.legendState === 'remnant' ? ' [遺物残留]' : '';
        ctx.fillText((a.name || '') + suffix, ax, ay - r - 6);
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

    // 9. 自然の脅威（ウツボ＝赤い菱形、クラゲ＝薄紫の丸、カニ＝橙の小さな四角）
    for (const t of state.threats) {
      const tx = t.x * w;
      const ty = t.y * h;
      ctx.save();
      ctx.globalAlpha = t.retreating ? 0.45 : 0.95;
      if (t.kind === 'salt_eel') {
        ctx.beginPath();
        ctx.moveTo(tx, ty - 7);
        ctx.lineTo(tx + 6, ty);
        ctx.lineTo(tx, ty + 7);
        ctx.lineTo(tx - 6, ty);
        ctx.closePath();
        ctx.fillStyle = '#ef4444';
        ctx.fill();
      } else if (t.kind === 'memory_jelly') {
        ctx.beginPath();
        ctx.arc(tx, ty, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(196, 181, 253, 0.85)';
        ctx.fill();
      } else {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(tx - 3, ty - 3, 6, 6);
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
