/**
 * 建築物と自然の脅威の層（WorldCanvasRenderer から呼ぶ。描き方は WorldGlyphs）
 *
 * 住まい・倉庫・掲示板・建てられた施設・概念の実体を種類ごとの絵で、脅威を種類ごとの形・色・大きさで描く。
 * 名前の札は拡大したときだけ出す（全体表示で文字が重ならないように）。
 */

import type { SimulationWorldState } from '../models/WorldState';
import { FACILITIES } from '../data/worldConstants';
import { preservedFoodTotal, rawFoodTotal } from '../models/EcosystemGrid';
import { territoryLabel } from '../models/TerritoryTypes';
import { drawBuilding, drawConceptInstance, drawHome, drawNoticeBoard, drawThreat, drawWarehouse, isApexThreat } from './WorldGlyphs';

type Ctx = CanvasRenderingContext2D;
type Proj = (n: number) => number;

/** 拡大率に応じた絵の大きさの倍率 */
const glyphScale = (zoom: number): number => Math.min(2.2, 0.7 + 0.25 * Math.sqrt(zoom));

/** 住まい（人間の家。近い家は約 50m の格子でまとめる）・倉庫・掲示板・施設・概念の実体 */
export function drawStructures(ctx: Ctx, state: SimulationWorldState, X: Proj, Y: Proj, zoom: number): void {
  const s = glyphScale(zoom);
  const labels = zoom >= 2.5;
  const cell = 50 / state.scale.sizeM;
  const homes = new Map<string, { x: number; y: number; n: number }>();
  for (const a of state.agents) {
    if (a.species !== 'human') continue;
    const key = `${Math.round(a.homeX / cell)}:${Math.round(a.homeY / cell)}`;
    const h = homes.get(key);
    if (h) h.n++;
    else homes.set(key, { x: Math.round(a.homeX / cell) * cell, y: Math.round(a.homeY / cell) * cell, n: 1 });
  }
  for (const h of homes.values()) drawHome(ctx, X(h.x), Y(h.y), s, h.n);

  // 倉庫：都市の倉庫（酒場のそば）と、自分の倉庫を持つ集落・街の倉庫
  const food = (wh: Parameters<typeof rawFoodTotal>[0]): number => (rawFoodTotal(wh) + preservedFoodTotal(wh)) / 40;
  if (state.agents.some((a) => a.species === 'human')) {
    const tavern = FACILITIES.find((f) => f.id === 'tavern')!;
    drawWarehouse(ctx, X(tavern.rx + 0.03), Y(tavern.ry + 0.025), s, food(state.warehouse), labels ? '都市の倉庫' : null);
  }
  for (const t of state.territories) {
    if (t.ruinTick !== null || !t.economy) continue;
    drawWarehouse(ctx, X(t.x + 0.012), Y(t.y + 0.01), s, food(t.economy.warehouse), labels ? `${territoryLabel(t)}の倉庫` : null);
  }
  for (const b of state.noticeBoards) drawNoticeBoard(ctx, X(b.x), Y(b.y), s, b.posted);
  for (const b of state.buildings) {
    const def = FACILITIES.find((f) => f.id === b.kind);
    drawBuilding(ctx, b.kind, X(b.x), Y(b.y), s, b.wear, labels ? def?.name ?? null : null);
  }
  for (const p of state.buildProjects) {
    ctx.save();
    ctx.setLineDash([2, 2]);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.strokeRect(X(p.x) - 6 * s, Y(p.y) - 6 * s, 12 * s, 12 * s);
    ctx.restore();
  }
  const concepts = new Map(state.learning.concepts.map((c) => [c.id, c]));
  for (const inst of state.learning.instances) {
    const c = concepts.get(inst.conceptId);
    drawConceptInstance(ctx, X(inst.x), Y(inst.y), s, inst.status, labels ? c?.name ?? '名もない試み' : null);
  }
}

/** 自然の脅威（特異点獣は最後に重ねて、格の違いが埋もれないようにする） */
export function drawThreats(ctx: Ctx, state: SimulationWorldState, X: Proj, Y: Proj, zoom: number): void {
  const s = glyphScale(zoom);
  for (const t of state.threats) if (!isApexThreat(t)) drawThreat(ctx, t, X(t.x), Y(t.y), s, state.tick);
  for (const t of state.threats) if (isApexThreat(t)) drawThreat(ctx, t, X(t.x), Y(t.y), s, state.tick);
}
