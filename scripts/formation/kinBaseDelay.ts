/**
 * 人間同士の拠点づくりの所要拍の内訳：決める抽選・そば（在場）・建築地までの距離・歩み・材のどこで待ったか（強制した場面。src は変えない）
 * 入口は出生の鎖の拠点区間と同じ（同じ所・伴侶・体力90・食料値90）。版ごとの git worktree で同じファイルを走らせる
 * 使い方: npx tsx scripts/formation/kinBaseDelay.ts <シード> [個体の乱数,…]
 */
import { baseOf } from '../../src/engine/Family';
import { perceivesPerson } from '../../src/engine/InterpreterSense';
import { FORCE_REFERENCE_SIDE_M } from '../../src/models/AgentMotion';
import { meterOf } from '../../src/engine/EmergenceMeter';
import { beat, metres, newWorld, place } from './pair';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const agentSeeds = (process.argv[3] ?? String(seed)).split(',').map(Number);
const BEATS = 400;
for (const g of agentSeeds) {
  const p = place(newWorld(seed), 0, ['human', 'human'], 0.45, g);
  const { state, f, m } = p;
  for (const [x, o] of [[f, m], [m, f]] as const) {
    x.partnerId = o.id;
    x.bondX = x.x; x.bondY = x.y; x.bondSet = true;
    x.mateX = o.x; x.mateY = o.y; x.mateSeen = state.tick;
    x.bondWith = [];
  }
  const M = state.scale.sizeM;
  const at0 = { x: f.x, y: f.y };
  const counts = state.familyMeter.counts;
  const total = (re: RegExp): number => Object.entries(counts).filter(([k]) => re.test(k)).reduce((t, [, v]) => t + v, 0);
  const events: string[] = [];
  const intents = new Map<string, number>();
  let n = 0, near = 0, decided = 0, failed = 0, walking = 0;
  const done = (): boolean => !!baseOf(f) && baseOf(f) === m.dwelling;
  let site = '';
  while (n < BEATS && !done()) {
    beat(p, [f, m]);
    n++;
    const isNear = metres(p) < (0.085 * FORCE_REFERENCE_SIDE_M / M) * M && perceivesPerson(state, f, m) && perceivesPerson(state, m, f);
    if (isNear) near++;
    const d = total(/拠点の決定\(B-04\):呼び出し:(母|父)が決めた/);
    const plan = f.basePlan ?? m.basePlan;
    if (plan) walking++;
    if (d > decided) {
      // 決めた拍：建築地の失敗・計画・完成のどれになったか
      const b = plan ? Math.hypot(plan.x - (f.basePlan ? f.x : m.x), plan.y - (f.basePlan ? f.y : m.y)) * M : null;
      if (events.length < 12) events.push(`${n}拍 決めた${state.family.baseBuildFailed > failed ? '→その場で建てられず' : b !== null ? `→計画（建てる人から${b.toFixed(0)}m）` : done() ? '→建った' : ''}`);
      decided = d;
    } else if (state.family.baseBuildFailed > failed && events.length < 12) events.push(`${n}拍 着いたが建てられず`);
    failed = state.family.baseBuildFailed;
    for (const x of [f, m]) intents.set(x.intent, (intents.get(x.intent) ?? 0) + 1);
    if (done()) site = `入口から${(Math.hypot(baseOf(f)!.x - at0.x, baseOf(f)!.y - at0.y) * M).toFixed(0)}m`;
  }
  console.log(JSON.stringify({
    シード: seed, 個体の乱数: g, 拠点まで: done() ? n : `${n}拍で未完`, 完成した所: site, そばの拍: near, '抽選（外れ/決めた）': [total(/本人の判定:抽選外れ/), decided], 建てられず: failed, '建てる処理が在場で落ちた': Object.entries(meterOf(state).causal as Record<string, number>).filter(([k]) => k.startsWith('dwellAt:family:在場していなかった')).reduce((t, [, v]) => t + v, 0), 計画のある拍: walking,
    出来事: events, 意図の人拍: Object.fromEntries([...intents].sort((a, b) => b[1] - a[1]).slice(0, 7)), 建築地の決め方: Object.fromEntries(Object.entries(counts).filter(([k]) => k.startsWith('建築地:'))),
  }));
}
