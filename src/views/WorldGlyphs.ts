/**
 * 自然の脅威と建築物の描き分け（docs/desire-intellect-scale-spec-2026-12-10.md 6章）
 *
 * 脅威は種類ごとに形・色・大きさを変え、大きさは食物連鎖の段（trophic）で決まる。特異点獣は格の違いが一目で分かるよう、
 * 倍以上の大きさの星形に、脈打つ後光と名前を付ける。
 * 建築物は種類ごとの小さな絵（住まい・倉庫・掲示板・施設・概念の実体）で描く。
 * 描画だけの関数で、世界の状態は変えない（検証は描画を通らない）。
 */

import type { Threat } from '../engine/ThreatSystem';
import type { BuildingKind } from '../models/SocialTypes';
import { THREAT_DEFINITIONS, isApexKind } from '../data/threats';

type Ctx = CanvasRenderingContext2D;

/** 脅威の色（凡例と共通） */
export const THREAT_COLORS: Record<Threat['kind'], string> = {
  salt_eel: '#ef4444',
  scissor_shark: '#1d4ed8',
  mist_wolf: '#cbd5e1',
  memory_jelly: '#c4b5fd',
  twobreath_crab: '#fb923c',
  rock_devourer: '#be123c',
  abyss_wyrm: '#7c3aed',
};

function star(ctx: Ctx, x: number, y: number, outer: number, inner: number, points: number): void {
  ctx.beginPath();
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 === 0 ? outer : inner;
    const ang = (Math.PI / points) * k - Math.PI / 2;
    if (k === 0) ctx.moveTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
    else ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
  }
  ctx.closePath();
}

/** 脅威を1体描く（s は拡大に応じた大きさの倍率） */
export function drawThreat(ctx: Ctx, t: Threat, x: number, y: number, s: number, tick: number): void {
  const def = THREAT_DEFINITIONS[t.kind];
  const size = (3 + 1.6 * def.trophic) * s;
  const color = THREAT_COLORS[t.kind];
  ctx.save();
  ctx.globalAlpha = t.retreating ? 0.45 : 0.95;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  switch (t.kind) {
    case 'salt_eel': {
      // うねる長い体
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      for (let k = 0; k <= 8; k++) {
        const px = x - size + (2 * size * k) / 8;
        const py = y + Math.sin(k * 1.3 + tick * 0.2) * size * 0.35;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + size, y + Math.sin(8 * 1.3 + tick * 0.2) * size * 0.35, 1.8 * s, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'scissor_shark': {
      // 背びれ（三角）と2本の鋏
      ctx.beginPath();
      ctx.moveTo(x - size, y + size * 0.5);
      ctx.lineTo(x + size * 0.2, y - size);
      ctx.lineTo(x + size * 0.6, y + size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 1.4 * s;
      ctx.beginPath();
      ctx.moveTo(x + size * 0.6, y + size * 0.3);
      ctx.lineTo(x + size * 1.2, y - size * 0.1);
      ctx.moveTo(x + size * 0.6, y + size * 0.3);
      ctx.lineTo(x + size * 1.2, y + size * 0.6);
      ctx.stroke();
      break;
    }
    case 'mist_wolf': {
      // 耳の立った頭（灰）と目
      ctx.beginPath();
      ctx.moveTo(x - size * 0.8, y - size);
      ctx.lineTo(x - size * 0.3, y - size * 0.4);
      ctx.lineTo(x + size * 0.3, y - size * 0.4);
      ctx.lineTo(x + size * 0.8, y - size);
      ctx.lineTo(x + size * 0.8, y + size * 0.1);
      ctx.lineTo(x, y + size);
      ctx.lineTo(x - size * 0.8, y + size * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - size * 0.4, y - size * 0.15, 1.4 * s, 1.4 * s);
      ctx.fillRect(x + size * 0.25, y - size * 0.15, 1.4 * s, 1.4 * s);
      break;
    }
    case 'memory_jelly': {
      // 半球の傘と垂れる触手
      ctx.beginPath();
      ctx.arc(x, y, size, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 0.9 * s;
      ctx.beginPath();
      for (let k = -1; k <= 1; k++) {
        ctx.moveTo(x + k * size * 0.5, y);
        ctx.lineTo(x + k * size * 0.5 + Math.sin(tick * 0.15 + k) * 1.5 * s, y + size * 1.1);
      }
      ctx.stroke();
      break;
    }
    case 'twobreath_crab': {
      // 横長の甲羅と左右のはさみ
      ctx.beginPath();
      ctx.ellipse(x, y, size, size * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x - size * 1.3, y - size * 0.5, size * 0.45, 0, Math.PI * 2);
      ctx.arc(x + size * 1.3, y - size * 0.5, size * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rock_devourer':
    case 'abyss_wyrm': {
      // 特異点獣：脈打つ後光・大きな星形・名前
      const pulse = 1 + 0.15 * Math.sin(tick * 0.12);
      const halo = ctx.createRadialGradient(x, y, size * 0.3, x, y, size * 2.2 * pulse);
      halo.addColorStop(0, `${color}aa`);
      halo.addColorStop(1, `${color}00`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, size * 2.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      star(ctx, x, y, size * 1.6, size * 0.7, t.kind === 'rock_devourer' ? 6 : 8);
      ctx.fill();
      ctx.lineWidth = 1.5 * s;
      ctx.strokeStyle = '#fde68a';
      ctx.stroke();
      ctx.font = `bold ${Math.round(10 * Math.min(1.6, s))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`★${def.label}`, x, y - size * 1.9);
      break;
    }
  }
  ctx.restore();
}

/** 特異点獣かどうか（描画の順：大きいものを後に重ねる） */
export const isApexThreat = (t: Threat): boolean => isApexKind(t.kind);

/* ─────────────────────── 建築物 ─────────────────────── */

const BUILDING_STYLE: Record<BuildingKind, { color: string; mark: string }> = {
  tavern: { color: '#f59e0b', mark: '酒' },
  market: { color: '#22d3ee', mark: '市' },
  workshop: { color: '#a78bfa', mark: '工' },
  clinic: { color: '#fb7185', mark: '✚' },
  bellpost: { color: '#34d399', mark: '鈴' },
  shrine: { color: '#38bdf8', mark: '⛩' },
};

/** 建てられた施設（屋根のある建物に種類の印。傷むほど薄い） */
export function drawBuilding(ctx: Ctx, kind: BuildingKind, x: number, y: number, s: number, wear: number, label: string | null): void {
  const st = BUILDING_STYLE[kind];
  const w = 7 * s;
  ctx.save();
  ctx.globalAlpha = 0.95 - 0.6 * wear;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(x - w, y - w * 0.4, w * 2, w * 1.4);
  ctx.beginPath();
  ctx.moveTo(x - w * 1.25, y - w * 0.4);
  ctx.lineTo(x, y - w * 1.4);
  ctx.lineTo(x + w * 1.25, y - w * 0.4);
  ctx.closePath();
  ctx.fillStyle = st.color;
  ctx.fill();
  ctx.strokeStyle = st.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - w, y - w * 0.4, w * 2, w * 1.4);
  ctx.font = `bold ${Math.round(8 * s)}px Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = st.color;
  ctx.fillText(st.mark, x, y + w * 0.75);
  if (label) {
    ctx.font = '9px Inter, sans-serif';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.fillText(label, x, y - w * 1.6);
  }
  ctx.restore();
}

/** 住まい（小さな三角屋根。同じ場所の住まいはまとめて1つ） */
export function drawHome(ctx: Ctx, x: number, y: number, s: number, count: number): void {
  const w = (2 + Math.min(3, Math.sqrt(count))) * s;
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#d6b98c';
  ctx.fillRect(x - w * 0.7, y - w * 0.2, w * 1.4, w * 0.9);
  ctx.beginPath();
  ctx.moveTo(x - w, y - w * 0.2);
  ctx.lineTo(x, y - w);
  ctx.lineTo(x + w, y - w * 0.2);
  ctx.closePath();
  ctx.fillStyle = '#92400e';
  ctx.fill();
  ctx.restore();
}

/** 倉庫（木箱。中身が多いほど箱が積み上がる） */
export function drawWarehouse(ctx: Ctx, x: number, y: number, s: number, fill: number, label: string | null): void {
  const b = 4 * s;
  const stacks = 1 + Math.min(2, Math.floor(fill));
  ctx.save();
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1;
  for (let k = 0; k < stacks; k++) {
    const bx = x - b * (stacks - 1) * 0.5 + k * b * 0.9;
    const by = y - (k % 2) * b * 0.8;
    ctx.fillStyle = '#b45309';
    ctx.fillRect(bx - b / 2, by - b / 2, b, b);
    ctx.strokeRect(bx - b / 2, by - b / 2, b, b);
    ctx.beginPath();
    ctx.moveTo(bx - b / 2, by - b / 2);
    ctx.lineTo(bx + b / 2, by + b / 2);
    ctx.stroke();
  }
  if (label) {
    ctx.font = '9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253, 230, 138, 0.9)';
    ctx.fillText(label, x, y - b * 1.6);
  }
  ctx.restore();
}

/** 掲示板（2本の脚に板） */
export function drawNoticeBoard(ctx: Ctx, x: number, y: number, s: number, posted: number): void {
  const w = 5 * s;
  ctx.save();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(x - w * 0.7, y);
  ctx.lineTo(x - w * 0.7, y + w);
  ctx.moveTo(x + w * 0.7, y);
  ctx.lineTo(x + w * 0.7, y + w);
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(x - w, y - w * 0.8, w * 2, w * 0.9);
  ctx.fillStyle = '#b91c1c';
  for (let k = 0; k < Math.min(3, posted); k++) ctx.fillRect(x - w * 0.7 + k * w * 0.55, y - w * 0.6, w * 0.35, w * 0.45);
  ctx.restore();
}

const INSTANCE_COLORS = { trial: '#facc15', established: '#4ade80', abandoned: '#64748b' } as const;

/** 概念の実体（菱形の台座に印。試し中は黄・定着は緑・廃れたものは灰） */
export function drawConceptInstance(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  status: keyof typeof INSTANCE_COLORS,
  label: string | null
): void {
  const r = 5 * s;
  const color = INSTANCE_COLORS[status];
  ctx.save();
  ctx.globalAlpha = status === 'abandoned' ? 0.45 : 0.95;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (label) {
    ctx.font = '9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.fillText(label, x, y - r - 3);
  }
  ctx.restore();
}
