/**
 * 月の満ち欠けの描画（docs/threat-society-spec-2026-12-13.md：潮は文字で示さず、月の描画で表す）
 *
 * moonPhase：0 = 新月、0.25 = 上弦、0.5 = 満月、0.75 = 下弦。
 */

/** 円の中心 (cx, cy)・半径 r に月を描く */
export function paintMoon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, moonPhase: number): void {
  ctx.save();
  // 影の側（新月の暗い円）
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
  ctx.lineWidth = Math.max(0.5, r * 0.08);
  ctx.stroke();
  // 光る側：半円と、明暗境界の楕円（cos で幅が変わる）
  const p = ((moonPhase % 1) + 1) % 1;
  const waxing = p < 0.5;
  const k = Math.cos(p * Math.PI * 2); // 1 = 新月、−1 = 満月
  ctx.beginPath();
  // 光る半分（満ちていく間は右、欠けていく間は左）
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !waxing);
  // 明暗境界：楕円の横半径 |k|·r。新月寄りなら光る半分を削り、満月寄りなら反対側へ膨らむ
  ctx.ellipse(cx, cy, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, waxing ? k > 0 : k < 0);
  ctx.closePath();
  ctx.fillStyle = 'rgba(254, 243, 199, 0.95)';
  ctx.fill();
  ctx.restore();
}

/** 専用のキャンバスいっぱいに月を描く */
export function drawMoon(canvas: HTMLCanvasElement | null, moonPhase: number): void {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const r = Math.min(canvas.width, canvas.height) / 2 - 2;
  paintMoon(ctx, canvas.width / 2, canvas.height / 2, r, moonPhase);
}
