/**
 * 線で描く印（engine/render3d/SceneMarks）：伴侶の結び・領域の境・信念の輪・道・集まり場・波紋・依頼・人の印。
 * 画素の太さの線（three の LineSegments2）を、描き方ごとに1つの束にする。線は地面と海面の高い方に沿わせ、窓の縁で切る。
 * 世界の物ではなく地図の印なので、光と霧は受けない。プレイヤー視点では隠す。
 */

import * as THREE from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { groundZ } from '../../engine/render3d/PlacePlan';
import type { Scene3D } from '../../engine/render3d/Scene3D';
import { clipToWindow, type PeopleMark, type RingMark } from '../../engine/render3d/SceneMarks';

/** 束の描き方：色（頂点の色を使う束は白）・太さ（画素）・濃さ・破線・手前の物に隠れず見せる */
interface Style {
  color?: string;
  width: number;
  opacity: number;
  dashed?: boolean;
  onTop?: boolean;
}
const STYLES = {
  // 伴侶（2D と同じ桃色。異種は太く濃く）
  link: { color: '#f472b6', width: 1.4, opacity: 0.6 },
  linkCross: { color: '#f472b6', width: 3, opacity: 0.95 },
  // 領域の境（色は町・集落・廃墟。2D と同じ点線）
  border: { width: 1.8, opacity: 0.85, dashed: true },
  ruin: { width: 1.2, opacity: 0.45, dashed: true },
  creed: { width: 2.6, opacity: 0.95, dashed: true },
  venue: { width: 1.6, opacity: 0.6 },
  // 波紋は薄れる段ごと
  ripple0: { width: 1.8, opacity: 0.85 },
  ripple1: { width: 1.6, opacity: 0.55 },
  ripple2: { width: 1.4, opacity: 0.3 },
  footRoad: { color: '#bea06e', width: 1.6, opacity: 0.8 },
  road: { color: '#d9b378', width: 3, opacity: 0.85 },
  path: { color: '#d9b378', width: 1.2, opacity: 0.45 },
  oldRoad: { color: '#a8a29e', width: 1.2, opacity: 0.55, dashed: true },
  person: { width: 2.2, opacity: 0.95, onTop: true },
  personDash: { width: 1.8, opacity: 0.9, dashed: true, onTop: true },
  quest: { width: 3.4, opacity: 0.95, onTop: true },
} satisfies Record<string, Style>;
type Name = keyof typeof STYLES;

/** 人の印の輪：半径（人の拡大1倍の時の m）・角の数・向き。偉人はひし形、プレイヤーは四角（2D と同じ） */
const PERSON: Record<PeopleMark['kind'], { r: number; n: number; turn: number; bundle: 'person' | 'personDash' }> = {
  legend: { r: 1.7, n: 4, turn: 0, bundle: 'person' },
  player: { r: 2.2, n: 4, turn: Math.PI / 4, bundle: 'person' },
  selected: { r: 2.6, n: 24, turn: 0, bundle: 'person' },
  rebel: { r: 1.25, n: 20, turn: 0, bundle: 'personDash' },
  stranded: { r: 1.25, n: 20, turn: 0, bundle: 'personDash' },
  mute: { r: 0.85, n: 16, turn: 0, bundle: 'person' },
};
/** 地面に沿わせるために線を刻む長さ（m） */
const STEP_M = 40;

type Vec = [number, number, number];

class Bundle {
  readonly line: LineSegments2;
  private readonly material: LineMaterial;
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly run: number[] = [];
  private travelled = 0;
  private cap = 0;

  constructor(style: Style) {
    this.material = new LineMaterial({
      color: new THREE.Color(style.color ?? '#ffffff'),
      linewidth: style.width,
      vertexColors: !style.color,
      dashed: style.dashed ?? false,
      transparent: true,
      opacity: style.opacity,
      depthWrite: false,
      depthTest: !style.onTop,
      toneMapped: false,
    });
    this.line = new LineSegments2(new LineSegmentsGeometry(), this.material);
    this.line.frustumCulled = false;
    this.line.renderOrder = style.onTop ? 9 : 8;
    this.line.visible = false;
  }

  begin(): void {
    this.pos.length = this.col.length = this.run.length = 0;
    this.travelled = 0;
  }

  push(a: Vec, b: Vec, c: THREE.Color): void {
    this.pos.push(...a, ...b);
    this.col.push(c.r, c.g, c.b, c.r, c.g, c.b);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    this.run.push(this.travelled, (this.travelled += d));
  }

  /** 束の中身を GPU へ。入り切らなくなった時だけ入れ物を作り直す */
  commit(): void {
    const n = this.pos.length / 6;
    this.line.visible = n > 0;
    if (n === 0) return;
    if (n > this.cap) {
      this.cap = Math.max(64, 1 << Math.ceil(Math.log2(n)));
      const g = new LineSegmentsGeometry();
      g.setPositions(new Float32Array(this.cap * 6));
      g.setColors(new Float32Array(this.cap * 6));
      const dist = new THREE.InstancedInterleavedBuffer(new Float32Array(this.cap * 2), 2, 1);
      g.setAttribute('instanceDistanceStart', new THREE.InterleavedBufferAttribute(dist, 1, 0));
      g.setAttribute('instanceDistanceEnd', new THREE.InterleavedBufferAttribute(dist, 1, 1));
      this.line.geometry.dispose();
      this.line.geometry = g;
    }
    const g = this.line.geometry;
    for (const [name, values] of [['instanceStart', this.pos], ['instanceColorStart', this.col], ['instanceDistanceStart', this.run]] as const) {
      const data = (g.getAttribute(name) as THREE.InterleavedBufferAttribute).data;
      (data.array as Float32Array).set(values);
      data.needsUpdate = true;
    }
    g.instanceCount = n;
  }

  setDash(dash: number, gap: number): void {
    this.material.dashSize = dash;
    this.material.gapSize = gap;
  }

  setResolution(w: number, h: number): void {
    this.material.resolution.set(w, h);
  }

  dispose(): void {
    this.line.geometry.dispose();
    this.material.dispose();
  }
}

export class MarkView {
  private readonly group = new THREE.Group();
  private readonly bundles = {} as Record<Name, Bundle>;
  private data: Scene3D | null = null;
  private sizeM = 1;
  /** 地面の印と人の印を組み直す必要があるか */
  private groundDirty = false;
  private peopleDirty = false;
  private dist = 0;
  private boost = 0;
  private readonly colors = new Map<string, THREE.Color>();

  constructor(scene: THREE.Scene) {
    for (const name of Object.keys(STYLES) as Name[]) {
      this.bundles[name] = new Bundle(STYLES[name]);
      this.group.add(this.bundles[name].line);
    }
    scene.add(this.group);
  }

  setScene(s: Scene3D, sizeM: number): void {
    this.data = s;
    this.sizeM = sizeM;
    this.groundDirty = this.peopleDirty = true;
  }

  /** 人が補間で動いた */
  movePeople(): void {
    this.peopleDirty = true;
  }

  resize(w: number, h: number): void {
    for (const b of Object.values(this.bundles)) b.setResolution(w, h);
  }

  /**
   * 描く前に呼ぶ。dist はカメラと注視点の距離（m）、boost は人の拡大、poseOf は人の今の位置（m。補間中の位置）。
   * 印の大きさ（依頼の「！」・集まり場の輪・破線）は、距離が変わっても画面で同じくらいに見えるようにする
   */
  frame(show: boolean, dist: number, boost: number, poseOf: (id: number) => { x: number; z: number } | null): void {
    this.group.visible = show;
    if (!show || !this.data) return;
    if (!this.dist || dist > this.dist * 1.2 || dist < this.dist / 1.2) {
      this.dist = dist;
      this.groundDirty = true;
    }
    if (boost !== this.boost) {
      this.boost = boost;
      this.peopleDirty = true;
    }
    // 地面との重なりを避ける浮かせ幅
    this.group.position.y = 0.8 + dist * 0.0008;
    const dash = Math.max(8, this.dist * 0.01);
    for (const name of ['border', 'ruin', 'creed', 'oldRoad'] as const) this.bundles[name].setDash(dash, dash * 0.8);
    this.bundles.personDash.setDash(0.55 * boost, 0.4 * boost);
    if (this.groundDirty) this.buildGround();
    if (this.peopleDirty) this.buildPeople(poseOf);
    this.groundDirty = this.peopleDirty = false;
  }

  dispose(): void {
    for (const b of Object.values(this.bundles)) b.dispose();
    this.group.removeFromParent();
  }

  private color(hex: string): THREE.Color {
    let c = this.colors.get(hex);
    if (!c) this.colors.set(hex, (c = new THREE.Color(hex)));
    return c;
  }

  /** 線を置く高さ（m）：描いている地面の面（TerrainView の角の格子と同じ三角形）と、その場所の海面の高い方 */
  private surfaceY(u: number, v: number): number {
    const t = this.data!.terrain;
    const cols = t.elementCols;
    const rows = t.elementRows;
    const gx = Math.max(0, Math.min(cols - 1e-6, u * cols));
    const gy = Math.max(0, Math.min(rows - 1e-6, v * rows));
    const c = Math.floor(gx);
    const r = Math.floor(gy);
    const fx = gx - c;
    const fy = gy - r;
    const at = (cc: number, rr: number): number => groundZ(t, cc / cols, rr / rows);
    const ground =
      fx + fy <= 1
        ? at(c, r) + (at(c + 1, r) - at(c, r)) * fx + (at(c, r + 1) - at(c, r)) * fy
        : at(c + 1, r + 1) + (at(c, r + 1) - at(c + 1, r + 1)) * (1 - fx) + (at(c + 1, r) - at(c + 1, r + 1)) * (1 - fy);
    const f = this.data!.fields;
    const sea = f.seaM[Math.min(f.groundRows - 1, Math.floor((gy / rows) * f.groundRows)) * f.groundCols + Math.min(f.groundCols - 1, Math.floor((gx / cols) * f.groundCols))];
    return Math.max(ground, sea);
  }

  /** 場面の座標（窓が 0〜1）の線分を、窓で切って地面に沿わせる */
  private drape(b: Bundle, ax: number, ay: number, bx: number, by: number, c: THREE.Color): void {
    const cut = clipToWindow(ax, ay, bx, by);
    if (!cut) return;
    const [x0, y0, x1, y1] = cut;
    const s = this.sizeM;
    const n = Math.max(1, Math.ceil((Math.hypot(x1 - x0, y1 - y0) * s) / STEP_M));
    let prev: Vec = [x0 * s, this.surfaceY(x0, y0), y0 * s];
    for (let i = 1; i <= n; i++) {
      const u = x0 + ((x1 - x0) * i) / n;
      const v = y0 + ((y1 - y0) * i) / n;
      const next: Vec = [u * s, this.surfaceY(u, v), v * s];
      b.push(prev, next, c);
      prev = next;
    }
  }

  private ring(b: Bundle, x: number, y: number, r: number, c: THREE.Color): void {
    const n = Math.max(24, Math.min(160, Math.ceil((r * this.sizeM * Math.PI * 2) / 80)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const d = ((i + 1) / n) * Math.PI * 2;
      this.drape(b, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(d) * r, y + Math.sin(d) * r, c);
    }
  }

  /** 地面に固定の印：境・信念・集まり場・波紋・道・依頼 */
  private buildGround(): void {
    const marks = this.data!.marks;
    const names: Name[] = ['border', 'ruin', 'creed', 'venue', 'ripple0', 'ripple1', 'ripple2', 'footRoad', 'road', 'path', 'oldRoad', 'quest'];
    for (const n of names) this.bundles[n].begin();
    const BUNDLE: Record<Exclude<RingMark['kind'], 'ripple'>, Name> = { town: 'border', settlement: 'border', ruin: 'ruin', creed: 'creed', venue: 'venue' };
    for (const m of marks.rings) {
      const name: Name = m.kind !== 'ripple' ? BUNDLE[m.kind] : m.alpha > 0.33 ? 'ripple0' : m.alpha > 0.17 ? 'ripple1' : 'ripple2';
      const r = m.kind === 'venue' ? Math.max(35, this.dist * 0.007) / this.sizeM : m.r;
      this.ring(this.bundles[name], m.x, m.y, r, this.color(m.color));
    }
    const ROAD = { foot: 'footRoad', road: 'road', path: 'path', old: 'oldRoad' } as const;
    const white = this.color('#ffffff');
    for (const p of marks.paths) this.drape(this.bundles[ROAD[p.kind]], p.ax, p.ay, p.bx, p.by, white);
    // 依頼の「！」：地面から立つ棒と点（募集中は黄、引き受け済みは緑）
    const len = Math.max(10, this.dist * 0.022);
    for (const q of marks.quests) {
      const x = q.x * this.sizeM;
      const z = q.y * this.sizeM;
      const y = this.surfaceY(q.x, q.y);
      const c = this.color(q.status === 'open' ? '#facc15' : '#86efac');
      this.bundles.quest.push([x, y + len * 0.45, z], [x, y + len * 1.45, z], c);
      this.bundles.quest.push([x, y, z], [x, y + len * 0.18, z], c);
    }
    for (const n of names) this.bundles[n].commit();
  }

  /** 人に付いて動く印：伴侶の線と、足元の輪 */
  private buildPeople(poseOf: (id: number) => { x: number; z: number } | null): void {
    const marks = this.data!.marks;
    const s = this.sizeM;
    const names = ['link', 'linkCross', 'person', 'personDash'] as const;
    for (const n of names) this.bundles[n].begin();
    const at = (id: number, x: number, y: number): { u: number; v: number } => {
      const p = poseOf(id);
      return p ? { u: p.x / s, v: p.z / s } : { u: x, v: y };
    };
    const white = this.color('#ffffff');
    for (const l of marks.links) {
      const a = at(l.aId, l.ax, l.ay);
      const b = at(l.bId, l.bx, l.by);
      this.drape(this.bundles[l.cross ? 'linkCross' : 'link'], a.u, a.v, b.u, b.v, white);
    }
    for (const m of marks.people) {
      const look = PERSON[m.kind];
      const p = at(m.id, m.x, m.y);
      const r = (look.r * this.boost) / s;
      const c = this.color(m.color);
      const y = this.surfaceY(p.u, p.v) + 0.2 * this.boost;
      const point = (i: number): Vec => {
        const a = look.turn + (i / look.n) * Math.PI * 2;
        return [(p.u + Math.cos(a) * r) * s, y, (p.v + Math.sin(a) * r) * s];
      };
      for (let i = 0; i < look.n; i++) this.bundles[look.bundle].push(point(i), point(i + 1), c);
    }
    for (const n of names) this.bundles[n].commit();
  }
}
