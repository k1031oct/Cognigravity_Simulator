/**
 * 描画の有無で世界が変わらないか：同じシードの世界を2つ進め、片方だけ拍ごとに 3D の場面と計画を組む。
 * 使い方：tsx scripts/render/neutralCheck.ts [シード=1000] [Tick=21600]
 * 出すのは生の値だけ（個体の指紋・状態まるごとのハッシュ・組んだ回数・組む直前と直後のハッシュの一致）
 */
import { fingerprint, newEngine } from '../timescale/lib';
import { stateHash } from './stateHash';
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
import { buildRenderPlan, summarizePlan } from '../../src/engine/render3d/RenderPlan';

declare const process: { argv: string[] };
const seed = Number(process.argv[2] ?? 1000);
const ticks = Number(process.argv[3] ?? 21600);
const run = (draw: boolean): Record<string, unknown> => {
  const e = newEngine(seed);
  const s = e.getState();
  let built = 0;
  let sameAround = 0;
  let checked = 0;
  let twice = 0;
  for (let t = 1; t <= ticks; t++) {
    e.step(1);
    if (!draw || t % 360 !== 0) continue;
    // 全部の状態を歩くハッシュは重いので、10 拍に1度だけ組む前後を比べる
    const look = t % 3600 === 0;
    const before = look ? stateHash(s) : '';
    const p = summarizePlan(buildRenderPlan(buildScene3D(s), seed)).fingerprint;
    built++;
    if (!look) continue;
    checked++;
    if (stateHash(s) === before) sameAround++;
    if (summarizePlan(buildRenderPlan(buildScene3D(s), seed)).fingerprint === p) twice++;
  }
  return { seed, ticks, draw, beat: s.tick, fingerprint: fingerprint(s), stateHash: stateHash(s), built, checked, sameAround, samePlanTwice: twice };
};
console.log(JSON.stringify(run(process.argv[4] !== 'off')));
