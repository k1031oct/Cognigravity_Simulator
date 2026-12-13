/**
 * 3D化準備の測定（docs/3d-preparation-spec-2026-12-13.md 測定・報告）
 *
 * 定義の抜け（生物21種の3D配置・パーツのマテリアル）と、シードごとに場面（engine/render3d/Scene3D）を
 * 2000tick ごとと終了時に組み立てた時の数（置いた生き物・場所・空・海・霧）、知覚できる変化の件数を、数字だけ出す。
 * 行の形は毎回同じにして、前回との差分が読めるようにする。評価はしない。世界には触らない（場面は読むだけ）。
 */

import type { SimulationWorldState } from '../src/models/WorldState';
import { buildScene3D, summarizeScene } from '../src/engine/render3d/Scene3D';
import { CREATURE_MODELS, checkCreatureModels } from '../src/data/creatureModels';
import { checkPartMaterials } from '../src/data/partMaterials';
import { PERCEIVED_SIGNS, PERCEIVED_SIGN_LABEL } from '../src/models/SpaceTypes';
import { buildRenderPlan, checkCreatureShapes, summarizePlan, PRIMS } from '../src/engine/render3d/RenderPlan';

const SAMPLE_TICKS = 2000;

interface SeedRow {
  seed: number;
  samples: { tick: number; s: Record<string, number | string> }[];
  end: Record<string, number | string>;
  /** 3D 描画の組み立て（形×マテリアルの束）の数。2000tick ごとと終了時 */
  plans: { tick: number; p: Record<string, number | string> }[];
  /** 同じ状態から 2 度組んで指紋が同じだったか */
  sameTwice: boolean;
  noticed: Record<string, number>;
  bySpecies: Record<string, number>;
  packetSigns: Record<string, number>;
  failed: string[];
}

export interface Render3dAgg {
  rows: SeedRow[];
  cur: { tick: number; s: Record<string, number | string> }[];
  curPlans: { tick: number; p: Record<string, number | string> }[];
}

export const createRender3dAgg = (): Render3dAgg => ({ rows: [], cur: [], curPlans: [] });

function planOf(st: SimulationWorldState): Record<string, number | string> {
  try {
    return summarizePlan(buildRenderPlan(buildScene3D(st), st.worldSeed));
  } catch (e) {
    return { error: String(e) };
  }
}

export function sampleRender3d(agg: Render3dAgg, st: SimulationWorldState): void {
  if (st.tick % SAMPLE_TICKS !== 0) return;
  try {
    agg.cur.push({ tick: st.tick, s: summarizeScene(buildScene3D(st)) });
  } catch (e) {
    agg.cur.push({ tick: st.tick, s: { error: String(e) } });
  }
  agg.curPlans.push({ tick: st.tick, p: planOf(st) });
}

export function collectRender3d(agg: Render3dAgg, st: SimulationWorldState, seed: number): void {
  const failed: string[] = [];
  let end: Record<string, number | string> = {};
  try {
    end = summarizeScene(buildScene3D(st));
  } catch (e) {
    failed.push(`場面の組み立てに失敗：${String(e)}`);
  }
  for (const c of agg.cur) if ('error' in c.s) failed.push(`tick ${c.tick} の場面の組み立てに失敗：${c.s.error}`);
  const packetSigns: Record<string, number> = {};
  for (const p of st.space.social) {
    if (p.level !== 'region') continue;
    for (const [k, v] of Object.entries(p.signs)) packetSigns[k] = (packetSigns[k] ?? 0) + (v ?? 0);
  }
  const pc = st.space.perception;
  if (Object.values(pc.noticed).every((v) => v === 0)) failed.push('知覚できる変化が 0 件');
  const endPlan = planOf(st);
  const again = planOf(st);
  const sameTwice = !('error' in endPlan) && endPlan.fingerprint === again.fingerprint;
  if ('error' in endPlan) failed.push(`3D 描画の組み立てに失敗：${endPlan.error}`);
  else if (!sameTwice) failed.push('3D 描画の組み立てが同じ状態から 2 度で違った');
  for (const c of agg.curPlans) if ('error' in c.p) failed.push(`tick ${c.tick} の 3D 描画の組み立てに失敗：${c.p.error}`);
  const plans = [...agg.curPlans];
  if (plans[plans.length - 1]?.tick !== st.tick) plans.push({ tick: st.tick, p: endPlan });
  agg.rows.push({ seed, samples: agg.cur, end, plans, sameTwice, noticed: { ...pc.noticed }, bySpecies: { ...pc.bySpecies }, packetSigns, failed });
  agg.cur = [];
  agg.curPlans = [];
}

const line = (s: Record<string, number | string>): string =>
  `生き物の置き場所 ${s.creatureGroups}（台帳 ${s.ledger}・人里の脅威 ${s.threat}・巣 ${s.den}）・個体 ${s.creatureIndividuals}・種 ${s.speciesShown}・置けなかった群れ ${s.skipped}／場所 ${s.places}（崩れの段あり ${s.damagedPlaces}）／海面 ${s.seaLevel}m ${s.trend}・岸の平均 y ${s.shoreY}／月齢 ${s.moonPhase}・月の高さ ${s.moonAltitude}°・月の光 ${s.moonlight}・空の明るさ ${s.daylight}／霧の色 ${s.fogColor}・最も濃い所の見通し ${s.minVisibilityM}m`;

const planLine = (p: Record<string, number | string>): string =>
  `束 ${p.batches}・形 ${p.prims}（生き物 ${p.creaturePrims}・場所 ${p.placePrims}・人 ${p.personPrims}）・描いた個体 ${p.individuals}・省いた個体 ${p.culled}・人 ${p.people}／形別 ${PRIMS.map((k) => `${k} ${p[`prim:${k}`]}`).join('・')}／指紋 ${p.fingerprint}`;

export function printRender3d(agg: Render3dAgg): void {
  console.log('   [3D化準備：配置の定義・場面・知覚できる変化]');
  const cm = checkCreatureModels();
  const pm = checkPartMaterials();
  console.log(`     生物の3D配置の定義 ${CREATURE_MODELS.length}種（確定 ${CREATURE_MODELS.filter((m) => m.status === 'confirmed').length}・案 ${CREATURE_MODELS.filter((m) => m.status === 'proposal').length}）、抜け ${cm.length}件${cm.length ? `：${cm.join('・')}` : ''}`);
  const sh = checkCreatureShapes();
  console.log(`     3D描画の部位の形 抜け ${sh.length}件${sh.length ? `：${sh.join('・')}` : ''}（体の中の部位は描かない）`);
  console.log(`     部位のマテリアル 解決 ${pm.resolved}／${pm.parts}部位、抜け ${pm.missing.length}件${pm.missing.length ? `：${pm.missing.join('・')}` : ''}`);
  for (const r of agg.rows) {
    console.log(`     シード ${r.seed}：`);
    for (const x of r.samples) console.log(`       tick ${x.tick}：${'error' in x.s ? `失敗 ${x.s.error}` : line(x.s)}`);
    if (Object.keys(r.end).length) {
      console.log(`       終了時：${line(r.end)}`);
      console.log(`       終了時の種別の個体数：${CREATURE_MODELS.map((m) => `${m.label} ${r.end[`n:${m.id}`] ?? 0}`).join('・')}`);
      console.log(`       終了時の場所の形別：${Object.entries(r.end).filter(([k]) => k.startsWith('p:')).map(([k, v]) => `${k.slice(2)} ${v}`).join('・') || 'なし'}`);
    }
    for (const x of r.plans) console.log(`       3D描画 tick ${x.tick}：${'error' in x.p ? `失敗 ${x.p.error}` : planLine(x.p)}`);
    console.log(`       3D描画の決定論（同じ状態から2度組んで同じ指紋）：${r.sameTwice ? '同じ' : '違う'}`);
    console.log(`       知覚できる変化（累計）：${PERCEIVED_SIGNS.map((k) => `${PERCEIVED_SIGN_LABEL[k]} ${r.noticed[k] ?? 0}`).join('・')}`);
    console.log(`       気づいた種族：人間 ${r.bySpecies.human ?? 0}・海の民 ${r.bySpecies.abyssal ?? 0}・山の民 ${r.bySpecies.highlander ?? 0}`);
    console.log(`       社会の区画（地域）に上がった変化（直近の集計）：${PERCEIVED_SIGNS.map((k) => `${PERCEIVED_SIGN_LABEL[k]} ${r.packetSigns[k] ?? 0}`).join('・')}`);
    console.log(`       失敗：${r.failed.length ? r.failed.join('・') : 'なし'}`);
  }
}
