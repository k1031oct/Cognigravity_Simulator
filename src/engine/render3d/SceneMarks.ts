/**
 * 3D の場面の「印」：地図の上の線で読む物（伴侶の結び・領域の境・道・集まり場・依頼・人の印・波紋）。
 * 条件と色は 2D の地図（views/WorldCanvasRenderer）と同じ。three.js に依存しない。世界の状態は読むだけ。
 * 位置は場面の窓の北西の角からの座標（窓は 0〜1。はみ出す分は描く側が clipToWindow で切る）。
 */

import type { SimulationWorldState } from '../../models/WorldState';
import type { Species } from '../../models/types';
import { FOOT_ROAD_TRIPS } from '../../models/CommerceTypes';
import { CREED_LABELS } from '../../models/BeliefTypes';
import { FACILITIES } from '../../data/worldConstants';

export interface LinkMark {
  aId: number;
  bId: number;
  /** 異種の伴侶（太く濃く描く） */
  cross: boolean;
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface RingMark {
  kind: 'town' | 'settlement' | 'ruin' | 'creed' | 'venue' | 'ripple';
  x: number;
  y: number;
  /** 半径（窓の一辺を 1 とする）。0 は集まり場（描く側が見える大きさを決める） */
  r: number;
  color: string;
  /** 波紋の濃さ（0〜1） */
  alpha: number;
}

export interface PathMark {
  /** foot 足の道・road 街道（2回以上通った）・path 1回の道・old 古道（端の領域が失われた） */
  kind: 'foot' | 'road' | 'path' | 'old';
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface PeopleMark {
  id: number;
  kind: 'legend' | 'player' | 'selected' | 'rebel' | 'stranded' | 'mute';
  species: Species;
  x: number;
  y: number;
  color: string;
}

export interface QuestMark {
  x: number;
  y: number;
  status: 'open' | 'taken';
}

export interface SceneMarks {
  links: LinkMark[];
  rings: RingMark[];
  paths: PathMark[];
  people: PeopleMark[];
  quests: QuestMark[];
}

/** 線分を窓（0〜1 四方）の中に切る。外なら null */
export function clipToWindow(ax: number, ay: number, bx: number, by: number): [number, number, number, number] | null {
  const dx = bx - ax;
  const dy = by - ay;
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, ax], [dx, 1 - ax], [-dy, ay], [dy, 1 - ay]]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t);
    else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [ax + dx * t0, ay + dy * t0, ax + dx * t1, ay + dy * t1];
}

export function marksOf(state: SimulationWorldState, origin: { x: number; y: number }): SceneMarks {
  const ox = origin.x;
  const oy = origin.y;
  const inWindow = (p: { x: number; y: number }): boolean => p.x >= ox && p.y >= oy && p.x <= ox + 1 && p.y <= oy + 1;
  const marks: SceneMarks = { links: [], rings: [], paths: [], people: [], quests: [] };

  const byId = new Map(state.agents.map((a) => [a.id, a]));
  const told = new Map<number, string>();
  for (const e of state.chronicleEntries) if (e.subjectKind === 'person' && e.status === 'told') told.set(e.subjectId, e.color ?? '#facc15');

  for (const a of state.agents) {
    if (a.partnerId !== null && a.id < a.partnerId) {
      const p = byId.get(a.partnerId);
      if (p && clipToWindow(a.x - ox, a.y - oy, p.x - ox, p.y - oy))
        marks.links.push({ aId: a.id, bId: p.id, cross: a.species !== p.species, ax: a.x - ox, ay: a.y - oy, bx: p.x - ox, by: p.y - oy });
    }
    if (!inWindow(a)) continue;
    const mark = (kind: PeopleMark['kind'], color: string): void => {
      marks.people.push({ id: a.id, kind, species: a.species, x: a.x - ox, y: a.y - oy, color });
    };
    const legend = told.get(a.id);
    if (legend !== undefined) mark('legend', legend);
    if (a.player) mark('player', '#e879f9');
    if (a.id === state.selectedId) mark('selected', '#ffffff');
    // 反抗が残留より先（2D の地図と同じ）
    if (a.isRebel) mark('rebel', '#c084fc');
    else if (a.cycleState === 'stranded') mark('stranded', '#f472b6');
    if (a.isMute) mark('mute', '#cbd5e1');
  }

  for (const t of state.territories) {
    const kind = t.ruinTick !== null ? 'ruin' : t.tier === 'town' ? 'town' : 'settlement';
    const color = kind === 'ruin' ? '#94a3b8' : kind === 'town' ? '#fcd34d' : '#bef264';
    marks.rings.push({ kind, x: t.x - ox, y: t.y - oy, r: t.radius, color, alpha: 1 });
    // 国の都は境が二重（2D の王冠に当たる）
    if (kind !== 'ruin' && state.nations.some((n) => n.capitalId === t.id)) marks.rings.push({ kind, x: t.x - ox, y: t.y - oy, r: t.radius * 0.94, color, alpha: 1 });
  }
  // 信念の特異点の本拠：類型の色の二重の輪
  for (const creed of state.singularities) {
    if (creed.endedTick !== null || creed.seatId === null) continue;
    const t = state.territories.find((x) => x.id === creed.seatId && x.ruinTick === null);
    if (!t) continue;
    for (const k of [1.08, 1.18]) marks.rings.push({ kind: 'creed', x: t.x - ox, y: t.y - oy, r: t.radius * k, color: CREED_LABELS[creed.archetype].color, alpha: 1 });
  }
  // 集まり場（施設の芽）。建てられた施設は建物として描かれる
  for (const v of state.venues.venues) {
    const fac = FACILITIES.find((f) => f.id === v.kind);
    if (!fac || v.built || !inWindow(v)) continue;
    marks.rings.push({ kind: 'venue', x: v.x - ox, y: v.y - oy, r: 0, color: fac.color, alpha: 1 });
  }
  for (const rp of state.ripples) marks.rings.push({ kind: 'ripple', x: rp.x - ox, y: rp.y - oy, r: rp.r, color: rp.color, alpha: Math.max(0, Math.min(1, rp.alpha)) });

  for (const r of state.roads) {
    // 足の道（運ぶ人に繰り返し歩かれた区画どうし）は踏み固められてから描く
    if (r.aId < 0) {
      if (r.trips < FOOT_ROAD_TRIPS) continue;
      marks.paths.push({ kind: 'foot', ax: r.ax - ox, ay: r.ay - oy, bx: r.bx - ox, by: r.by - oy });
      continue;
    }
    const a = state.territories.find((t) => t.id === r.aId && t.ruinTick === null);
    const b = state.territories.find((t) => t.id === r.bId && t.ruinTick === null);
    marks.paths.push({
      kind: !a || !b ? 'old' : r.trips >= 2 ? 'road' : 'path',
      ax: (a?.x ?? r.ax) - ox, ay: (a?.y ?? r.ay) - oy, bx: (b?.x ?? r.bx) - ox, by: (b?.y ?? r.by) - oy,
    });
  }

  for (const q of state.quests) {
    if (q.kind === 'escort' || (q.status !== 'open' && q.status !== 'taken') || !inWindow(q)) continue;
    marks.quests.push({ x: q.x - ox, y: q.y - oy, status: q.status });
  }
  return marks;
}
