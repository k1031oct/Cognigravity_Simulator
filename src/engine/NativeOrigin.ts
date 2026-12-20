/**
 * 海・山の民の現れ方の「元」を親の記録として付ける（2026-12-21 判断19 の (b)。社会は人物から）。
 *
 * 海・山の民の種族には出生の経路がない（全員が親なしで現れる。reports/2026-12-21-fa4cf96-stage1-native-child-parent-record-stopped.md）。
 * 同種の出生経路は作らず、現れ方（条件・収容力・置き換えの条件）も変えない。既存の現れ方のうち、コードの上で
 * その個体の元にあたる実在の個体が1人に決まる経路だけ、その個体を既存の親の記録（motherId・fatherId）の片方に書く：
 *  - 再出現（FateAndMortalityProcessor.processLifeCycleAndFates）：死んだ個体 a の枠（state.agents の同じ位置）を
 *    新しい個体が置き換える。元＝置き換えられた死んだ個体 a（その時点で実在した個体。記録だけが残る）
 *  - 原型（WorldLifecycleProcesses.processPlaceGeneration の山の民）：潮間帯の海の民 src が吐いた潮珀と霧から成り、
 *    位置も src から決まる。元＝その海の民 src（霧は個体ではないので記録しない）
 * 記録しない経路（元にあたる個体がコードにない）：
 *  - 創世の第一世代（SimulationEngine.initSimulation）：元の個体が実在しない
 *  - 海の民の場所の収容力による湧き（processPlaceGeneration の海の民）：位置は乱数、条件は種族の人数と海の食料の比（集計）だけで、
 *    元にあたる個体を選ぶ行がない。場所・集計は親にしない
 * 元は1個体なので、元の性別の側（女なら motherId、男なら fatherId）だけに書き、もう片方は -1 のまま（捏造しない）。
 * constructor に親として渡さない（親を渡すと W・知性・値の見覚え・世代の受け継ぎが動くため）。記録を書くだけで、
 * 乱数・出現条件・出生率・種の配分には触らない。
 * 親子を前提とする既存の経路（手渡し・声への手渡し・身内の言葉・家族の蓄え・子の衣・独り立ち・相続など）へ入るのは記録の自然な帰結で、
 * 各経路の知覚・在場の条件はそのまま。
 * 測定（接頭辞「元の記録:」。FamilyMeter.bumpFamily）は数えるだけで判断へ戻さない。どの個体がどの経路で記録を得たかの索引も測定専用。
 */
import type { SimulationWorldState } from '../models/WorldState';
import type { WorldAgent } from '../models/WorldAgent';
import { FERTILE_START_RATIO } from '../data/worldConstants';
import { bumpFamily } from './FamilyMeter';

export type OriginPath = '創世' | '再出現' | '原型' | '湧き';

const P = '元の記録:';
const bump = (state: SimulationWorldState, k: string, n = 1): void => bumpFamily(state, P + k, n);

/** 測定専用：元の記録を得た個体の id → 経路（判断には使わない） */
const tagged = new WeakMap<SimulationWorldState, Map<number, OriginPath>>();

const minor = (c: WorldAgent): boolean => c.age / Math.max(1, c.maxAge) < FERTILE_START_RATIO;

/**
 * 現れた海・山の民 child に、元の個体 origin を親の記録として書く。origin が null なら書かず、理由を数える
 */
export function recordOrigin(state: SimulationWorldState, child: WorldAgent, path: OriginPath, origin: WorldAgent | null, noneReason = ''): void {
  bump(state, `現れた（件）:${path}:${child.species}`);
  if (!origin || origin === child) {
    bump(state, `記録なし（件）:${path}:${child.species}:${noneReason || '元の個体がない'}`);
    return;
  }
  if (origin.sex === 'female') child.motherId = origin.id;
  else child.fatherId = origin.id;
  bump(state, `記録あり（件）:${path}:${child.species}:${origin.sex === 'female' ? '母' : '父'}:元の種族 ${origin.species}`);
  if (minor(child)) bump(state, `記録あり・未成年で現れた（件）:${path}:${child.species}`);
  let m = tagged.get(state);
  if (!m) tagged.set(state, (m = new Map()));
  m.set(child.id, path);
}

/** 測定専用：元の記録で親を得た個体なら、その経路 */
export function originPathOf(state: SimulationWorldState, c: WorldAgent): OriginPath | undefined {
  return tagged.get(state)?.get(c.id);
}

/** 測定専用：元の記録を持つ個体が親子の経路に入った・入れなかった件を数える（経路の判断には戻さない） */
export function noteOriginKin(state: SimulationWorldState, c: WorldAgent, label: string, n = 1): void {
  const p = originPathOf(state, c);
  if (p) bump(state, `親子経路:${label}:${p}:${c.species}`, n);
}

/** 測定専用：いま生きている、元の記録を持つ海・山の民の数（未成年・親が生きているか） */
export function originSnapshot(state: SimulationWorldState): Record<string, number> {
  const out: Record<string, number> = {};
  const m = tagged.get(state);
  if (!m) return out;
  const byId = new Map(state.agents.map((x) => [x.id, x]));
  const add = (k: string): void => void (out[k] = (out[k] ?? 0) + 1);
  for (const a of state.agents) {
    const p = m.get(a.id);
    if (!p || a.species === 'human') continue;
    const tag = `${p}:${a.species}`;
    add(`生存:${tag}`);
    if (minor(a)) add(`生存・未成年:${tag}`);
    const parentAlive = [a.motherId, a.fatherId].some((id) => id >= 0 && byId.has(id));
    add(`${parentAlive ? '親が生きている' : '親は生きていない'}:${tag}`);
    if (a.genesis !== 'climbed') add(`社会の担い手でない（原型・登りの途中）:${tag}`);
  }
  return out;
}
