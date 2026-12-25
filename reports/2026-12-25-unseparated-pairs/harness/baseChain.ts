/**
 * ハーネスB：実走で成立した組の写しを、同じシードの人のいない世界（成立の拍まで進める）へ二人だけ戻して、拠点の鎖を追う（切り分けた状態。実走の事例ではない）。
 * 使い方: npx tsx .../baseChain.ts Aのsummary.json 組(hl-ab) control|aged 拍 出力.json [--hold90] [--level=0.45]
 *  control：年齢はそのまま。aged：双方の年齢を 0.3×maxAge にする（強制）。--hold90：体力と食料値を毎 Tick 90 に保つ（強制）。--level：二人をその段へ移す（強制）
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { deserialize } from 'node:v8';
import { newWorld, beat } from '../../../scripts/formation/pair';
import { nearestInLevels } from '../../../src/models/Geography';
import { restoreAgent, relink, StageTracker, nearInfo, staticCalc, r3 } from './lib';

declare const process: { argv: string[] };
const [summary, key, mode, beatsArg, outFile] = process.argv.slice(2);
const opts = process.argv.slice(7);
const beats = Number(beatsArg);
const A = JSON.parse(readFileSync(summary, 'utf8')) as { seed: number; formations: { pair: string; tick: number; snapshot: { b64: string } }[] };
const rec = A.formations.find((x) => x.pair === key)!;
const snap = deserialize(Buffer.from(rec.snapshot.b64, 'base64')) as { tick: number; f: Record<string, unknown>; m: Record<string, unknown>; shiohakuNodes: unknown; sites: { id: number }[] };
const t0 = performance.now();
const w = newWorld(A.seed);
w.state.agents = [] as unknown as typeof w.state.agents;
while (w.state.tick < snap.tick) beat(w, []);
const s = w.state;
const f = restoreAgent(s, snap.f);
const m = restoreAgent(s, snap.m);
relink([f, m]);
s.agents = [f, m] as unknown as typeof s.agents;
s.agentGrid = null;
s.threats = [];
s.quests = [];
s.nextId = Math.max(s.nextId, f.id + 1, m.id + 1);
s.shiohakuNodes = snap.shiohakuNodes as typeof s.shiohakuNodes;
for (const site of snap.sites) s.baseBuild.sites.push(site as (typeof s.baseBuild.sites)[number]);
s.baseBuild.nextSiteId = Math.max(s.baseBuild.nextSiteId, ...snap.sites.map((x) => x.id + 1));
if (mode === 'aged') for (const a of [f, m]) a.age = Math.round(a.maxAge * 0.3);
const level = opts.find((o) => o.startsWith('--level='));
if (level) {
  const L = Number(level.slice(8));
  const p = nearestInLevels(f.x, f.y, L - 0.01, L + 0.01);
  for (const a of [f, m]) Object.assign(a, { x: p.x, y: p.y, bondX: p.x, bondY: p.y, mateX: p.x, mateY: p.y, motion: null });
}
// --seaE=値：海の民の入口の体力だけを変える（強制）。--at=fx,fy,mx,my：二人の入口の位置だけを変える（強制）
const seaE = opts.find((o) => o.startsWith('--seaE='));
if (seaE) (f.species === 'abyssal' ? f : m).energy = Number(seaE.slice(7));
const at = opts.find((o) => o.startsWith('--at='));
if (at) {
  const [fx, fy, mx, my] = at.slice(5).split(',').map(Number);
  Object.assign(f, { x: fx, y: fy, motion: null });
  Object.assign(m, { x: mx, y: my, motion: null });
}
const hold90 = opts.includes('--hold90');
// --dropLoad：海の民が採食の往復に入ったら荷だけを 0 にする（強制）。--noHold：採食の往復の間だけ、海の民から伴侶への接近維持の引きを外す（強制）
const [dropLoad, noHold] = [opts.includes('--dropLoad'), opts.includes('--noHold')];
const sea = f.species === 'abyssal' ? f : m;
const hold = hold90 || dropLoad || noHold ? (): void => {
  if (hold90) for (const a of [f, m]) { a.energy = 90; a.satiety = 90; }
  if (sea.forage && dropLoad && sea.basePlan) sea.basePlan.carry = 0;
  if (sea.forage && noHold && sea.motion) sea.motion.partner = null;
} : undefined;
const start = { female: { id: f.id, species: f.species, age: f.age, maxAge: f.maxAge, energy: r3(f.energy), satiety: r3(f.satiety) }, male: { id: m.id, species: m.species, age: m.age, maxAge: m.maxAge, energy: r3(m.energy), satiety: r3(m.satiety) }, ...nearInfo(s, f, m), static: staticCalc(s, f, m) };
const tracker = new StageTracker(s, f.id, m.id);
const trace: unknown[] = [];
for (let i = 1; i <= beats; i++) {
  beat(w, [f, m], hold);
  tracker.observe(s);
  const n = nearInfo(s, f, m);
  const b = (a: typeof f): unknown => ({ alive: s.agents.includes(a), e: r3(a.energy), s: r3(a.satiety), fertile: a.isFertile, intent: a.intent, forage: !!a.forage, homeward: !!a.homeward, cycle: a.cycleState, genesis: a.genesis, x: +a.x.toFixed(5), y: +a.y.toFixed(5), trip: a.basePlan?.trip?.phase ?? null, carry: a.basePlan?.carry ?? null });
  trace.push({ i, t: s.tick, ...n, f: b(f), m: b(m) });
  if (tracker.first['懐胎'] !== undefined || s.agents.length === 0) break;
}
const result = { forced: { mode, opts, note: '二人だけの世界に写しを戻した状態' }, pair: key, formationTick: snap.tick, start, ...tracker.report(s), seconds: Math.round((performance.now() - t0) / 1000) };
writeFileSync(outFile, JSON.stringify({ ...result, trace }));
console.log(JSON.stringify({ pair: key, mode, opts, beats: tracker.beats, first: tracker.first, missing: result['firstMissingStage' as keyof typeof result], seconds: result.seconds }));
