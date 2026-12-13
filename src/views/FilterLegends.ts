/**
 * 表示フィルターの凡例（実際の形と色を小さく再現する。脅威と建築物は地図と同じ描画関数を使う）
 */

import type { Threat } from '../engine/ThreatSystem';
import type { FilterKey } from '../state/DisplayFilter';
import { drawBuilding, drawHome, drawThreat } from './WorldGlyphs';
import { paintMoon } from './MoonGlyph';

type Ctx = CanvasRenderingContext2D;

const dot = (ctx: Ctx, x: number, y: number, r: number, color: string): void => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
};

const diamond = (ctx: Ctx, x: number, y: number, r: number, fill: string, stroke?: string): void => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.75, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.75, y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
};

/** 凡例を 32×22（CSS px）の小さなキャンバスに描く */
export function drawLegend(canvas: HTMLCanvasElement, key: FilterKey): void {
  const dpr = window.devicePixelRatio || 1;
  const W = 32;
  const H = 22;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  const cy = H / 2;
  ctx.lineCap = 'round';
  switch (key) {
    case 'highlander':
      dot(ctx, cx, cy, 4.5, '#6ee7b7');
      break;
    case 'human':
      dot(ctx, cx, cy, 4.5, '#fbbf24');
      break;
    case 'abyssal':
      dot(ctx, cx, cy, 4.5, '#22d3ee');
      break;
    case 'legend':
      diamond(ctx, cx, cy, 7, '#facc15', '#facc15');
      break;
    case 'player':
      dot(ctx, cx, cy, 3.5, '#fbbf24');
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 7.5, cy - 7.5, 15, 15);
      break;
    case 'partner':
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(6, cy + 4);
      ctx.lineTo(W - 6, cy - 4);
      ctx.stroke();
      dot(ctx, 6, cy + 4, 3, '#fbbf24');
      dot(ctx, W - 6, cy - 4, 3, '#6ee7b7');
      break;
    case 'territory':
      ctx.strokeStyle = 'rgba(190, 242, 100, 0.8)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 13, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'road':
      ctx.strokeStyle = 'rgba(217, 179, 120, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(3, cy + 5);
      ctx.lineTo(W - 3, cy - 5);
      ctx.stroke();
      break;
    case 'gathering':
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'creed':
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'caravan':
      ctx.fillStyle = '#d9b378';
      ctx.fillRect(cx - 5, cy - 4, 10, 8);
      ctx.strokeStyle = '#3f2a14';
      ctx.strokeRect(cx - 5, cy - 4, 10, 8);
      break;
    case 'quest':
      ctx.font = 'bold 15px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(250, 204, 21, 0.95)';
      ctx.fillText('!', cx, cy + 1);
      break;
    case 'venue':
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b18';
      ctx.fill();
      ctx.strokeStyle = '#f59e0b88';
      ctx.stroke();
      break;
    case 'structure':
      drawHome(ctx, cx - 7, cy + 3, 1.1, 2);
      drawBuilding(ctx, 'tavern', cx + 6, cy + 3, 0.95, 0, null);
      break;
    case 'inscription':
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.6)';
      ctx.beginPath();
      ctx.arc(cx - 4, cy, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214, 180, 120, 0.85)';
      ctx.fillRect(cx + 6, cy - 2, 4, 4);
      break;
    case 'object':
      diamond(ctx, cx - 5, cy, 6, '#fcd34d', '#78350f');
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(cx + 4, cy - 6, 6, 11);
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect(cx + 4, cy - 6, 6, 11);
      break;
    case 'seabed':
      ctx.fillStyle = 'rgba(59, 130, 246, 0.5)';
      ctx.fillRect(cx - 12, cy - 4, 8, 8);
      diamond(ctx, cx + 3, cy, 7, '#0284c7', '#bae6fd');
      diamond(ctx, cx + 11, cy, 4, '#38bdf8');
      break;
    case 'tide':
      ctx.fillStyle = 'rgba(6, 182, 212, 0.3)';
      ctx.fillRect(0, cy, W, H - cy);
      ctx.strokeStyle = 'rgba(207, 250, 254, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 2) ctx.lineTo(x, cy + Math.sin(x * 0.45) * 2);
      ctx.stroke();
      break;
    case 'mist':
      for (let k = 0; k < 4; k++) {
        ctx.fillStyle = `rgba(226, 232, 240, ${0.15 + 0.12 * k})`;
        ctx.fillRect(4 + k * 6, 3, 6, H - 6);
      }
      break;
    case 'night':
      ctx.fillStyle = 'rgba(2, 6, 23, 0.7)';
      ctx.fillRect(0, 0, W, H);
      paintMoon(ctx, cx, cy, 7, 0.35);
      break;
    case 'threat':
      drawThreat(ctx, { kind: 'scissor_shark', retreating: false } as Threat, cx - 6, cy, 0.8, 0);
      drawThreat(ctx, { kind: 'mist_wolf', retreating: false } as Threat, cx + 8, cy, 0.8, 0);
      break;
  }
}
