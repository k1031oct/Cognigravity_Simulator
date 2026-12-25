/** showcase の状態から作った場面を JSON にする（showcaseShot.mjs が呼ぶ）。使い方：tsx showcaseScene.ts <シード> <書き出し先> */
// @ts-expect-error Node の型は入れていない
import { writeFileSync } from 'node:fs';
import { buildScene3D } from '../../src/engine/render3d/Scene3D';
import { makeShowcase } from './showcase';

declare const process: { argv: string[] };
const [seed, out] = [Number(process.argv[2]), process.argv[3]];
const { state, cases, land, water } = makeShowcase(seed);
const plain = buildScene3D(state);
// 天気は最後に別の場面で見る（嵐の中では並べた物が見えにくい）
for (const c of cases) if (!c.id.startsWith('C') && c.name !== '廃墟') c.put();
state.calendarSec = Math.floor(state.calendarSec / 86400) * 86400 + 11 * 3600;
const f = state.space.field;
const mist = f.mist.slice();
f.mist.fill(0.02);
const day = buildScene3D(state);
f.mist.splice(0, mist.length, ...mist);
for (const c of cases) if (c.id === 'C3') c.put();
// 嵐の区別は日付（冬）だけを変えているので、見える昼の時刻にする
state.calendarSec += 13 * 3600;
const storm = buildScene3D(state);
const o = day.origin;
const at = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x - o.x, y: p.y - o.y });
writeFileSync(out, JSON.stringify({ seed, sizeM: state.scale.sizeM, land: at(land), water: at(water), scenes: { plain, day, storm } }));
