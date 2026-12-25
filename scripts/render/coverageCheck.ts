/**
 * 描き出しの網羅の確認：使い方 tsx scripts/render/coverageCheck.ts [シード=1000]
 * 1. 静的：src の民の意図の文（intent）を全部集め、行動の分類（PersonState.classifyIntent）に当たるか
 * 2. 動的：showcase の区別を1つずつ状態へ入れ、その前後で場面と描画の計画が変わるか（変わらなければ、その区別は画面に出ない）
 * 3. 組んだ形が全部作れるか（頂点があり NaN がない）、場面が素の値だけか（JSON にして戻しても同じ計画）
 * 場面を組む前後で状態のハッシュも比べる。合否の評価はせず、生の数を出す
 */
// @ts-expect-error Node の型は入れていない
import { readdirSync, readFileSync, statSync } from 'node:fs';
// @ts-expect-error Node の型は入れていない
import { join } from 'node:path';
import { buildScene3D, type Scene3D } from '../../src/engine/render3d/Scene3D';
import { buildRenderPlan, type Prim } from '../../src/engine/render3d/RenderPlan';
import { PERSON_HEIGHT_M } from '../../src/engine/render3d/PlanTypes';
import { classifyIntent } from '../../src/engine/render3d/PersonState';
import { geometryFor } from '../../src/views/render3d/Geometries';
import { makeShowcase } from './showcase';
import { stateHash } from './stateHash';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);

/* 1. 意図の文 */
const files = (d: string): string[] => readdirSync(d).flatMap((f: string) => { const p = join(d, f); return statSync(p).isDirectory() ? (f === 'render3d' ? [] : files(p)) : p.endsWith('.ts') ? [p] : []; });
const texts = new Map<string, string>();
for (const f of [...files('src/engine'), ...files('src/models')])
  readFileSync(f, 'utf8').split('\n').forEach((line: string, i: number, all: string[]) => {
    const head = /\bintent\s*(=|:)(?!=)|\bintent =$|(?<!function )\bstart\(state, a, '|(?<!function )setTarget\(state/.exec(line);
    if (!head || /FamilyMeter|bump/.test(line)) return;
    const body = line.slice(head.index) + (/=\s*$/.test(line) ? all[i + 1] : '');
    // テンプレートの中の式（入れ子の引用符を含む）は X に置き換える
    const flat = body.replace(/\$\{[^}]*\}/g, 'X');
    for (const m of flat.matchAll(/'([^']*)'|`([^`]*)`/g)) {
      const t = m[1] ?? m[2];
      if (/[ぁ-んァ-ヶ一-龠]/.test(t)) texts.set(t, `${f}:${i + 1}`);
    }
  });
const missed = [...texts].filter(([t]) => classifyIntent(t) === null);
const kinds: Record<string, number> = {};
for (const [t] of texts) { const k = String(classifyIntent(t)); kinds[k] = (kinds[k] ?? 0) + 1; }
console.log(`意図の文 ${texts.size}・分類に当たらない ${missed.length}`, JSON.stringify(kinds));
for (const [t, at] of missed) console.log(`  当たらない：${t}（${at}）`);

/* 2. 区別ごと */
const { state, cases } = makeShowcase(seed);
type Parts = Record<string, string>;
let touched = 0;
let last: Scene3D | null = null;
const look = (): Parts => {
  const before = stateHash(state);
  const scene = buildScene3D(state);
  const plan = buildRenderPlan(scene, seed);
  if (stateHash(state) !== before) touched++;
  last = scene;
  const { creatures, places, goods, people, trees, terrain, sea, sky, fog, tick, origin, skipped, ...rest } = scene;
  void [creatures, places, goods, people, trees, sky, tick, origin, skipped];
  const out: Parts = { 計画: stateHash(plan.batches), 地形: stateHash(terrain), 海: stateHash(sea), 霧: stateHash(fog) };
  for (const [k, v] of Object.entries(rest)) out[k] = stateHash(v);
  return out;
};
let prev = look();
// 並べる前の自然な世界の民が水に隠れていないか（足元＋背丈が海面より上に出るか）
{
  const inSea = last!.people.filter((p) => p.act.swim);
  const hidden = inSea.filter((p) => p.z + PERSON_HEIGHT_M[p.species] * p.size * 0.94 <= p.seaM);
  console.log(`自然な世界の民 ${last!.people.length}・水の中 ${inSea.length}・頭まで水に隠れる ${hidden.length}`);
}
let shown = 0;
const none: string[] = [];
for (const c of cases) {
  c.put();
  const now = look();
  const diff = Object.keys(now).filter((k) => now[k] !== prev[k]);
  prev = now;
  if (diff.length) shown++;
  else none.push(`${c.id} ${c.name}`);
  console.log(`${c.id}\t${c.name}\t${diff.length ? `変わる（${diff.join('・')}）` : '変わらない'}`);
}
console.log(`区別 ${cases.length}・描画の入力が変わった ${shown}・変わらない ${none.length}${none.length ? `：${none.join(' / ')}` : ''}`);
console.log(`場面と計画を組む前後で状態のハッシュが違った回数 ${touched}`);

/* 3. 形と素の値 */
const plan = buildRenderPlan(last!, seed);
const back = buildRenderPlan(JSON.parse(JSON.stringify(last)) as Scene3D, seed);
console.log(`JSON にして戻した場面の計画：${stateHash(back.batches) === stateHash(plan.batches) ? '同じ' : '違う'}`);
let bad = 0;
const prims = new Set<Prim>(plan.batches.map((b) => b.prim));
for (const p of prims)
  for (const lod of [0, 1, 2] as const) {
    const a = geometryFor(p, lod).getAttribute('position').array as Float32Array;
    if (a.length === 0 || a.some((v) => !Number.isFinite(v))) { bad++; console.log(`  形が作れない：${p} ${['遠く', 'ふつう', '間近'][lod]}`); }
  }
let nan = 0;
for (const b of plan.batches) for (const n of b.instances) if (![n.x, n.y, n.z, n.yaw, n.pitch, n.sx, n.sy, n.sz, ...(n.stance ? [n.stance.still, n.stance.go].flatMap((p) => Object.values(p)) : []), ...(n.cond ?? [])].every(Number.isFinite)) nan++;
console.log(`束 ${plan.batches.length}・形の種類 ${prims.size}・作れない形 ${bad}・数でない置き方 ${nan}`);
