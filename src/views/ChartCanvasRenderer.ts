/**
 * 世界平均の思考偏差ベクトル W(t) 推移チャート Canvas 2D レンダラー
 */

import type { HistoryRecord } from '../models/types';

const CHART_LINES = [
  { key: 'w1' as const, color: '#fbbf24' },
  { key: 'w2' as const, color: '#38bdf8' },
  { key: 'w3' as const, color: '#34d399' },
  { key: 'w4' as const, color: '#fb7185' },
];

export class ChartCanvasRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement, container: HTMLElement) {
    this.canvas = canvas;
    this.container = container;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Chart 2D rendering context could not be initialized.');
    }
    this.ctx = ctx;
  }

  /** 直近履歴スライスから W(t) 折れ線チャートを描画する */
  public render(slice: readonly HistoryRecord[]): void {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(100, this.container.clientWidth || 300);
    const h = Math.max(50, this.container.clientHeight || 96);

    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    const midY = h / 2;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    if (slice.length < 2) {
      ctx.restore();
      return;
    }

    const stepX = w / (slice.length - 1);
    for (const line of CHART_LINES) {
      ctx.beginPath();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.key === 'w4' ? 2.2 : 1.5;
      slice.forEach((pt, idx) => {
        const x = idx * stepX;
        const y = midY - pt[line.key] * (midY - 6);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    ctx.restore();
  }
}
