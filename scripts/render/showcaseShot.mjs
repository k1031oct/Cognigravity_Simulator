/**
 * 列挙の区別を並べた場面を、アプリと同じ描画で PNG にする（ヘッドレスの Chromium。ソフトウェア描画）。
 * 使い方：node scripts/render/showcaseShot.mjs <書き出しの置き場所> [シード=1000]
 * シェーダの失敗など console の error の数も出す。
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [out, seed = '1000'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const json = join(out, `scene-${seed}.json`);
execFileSync('npx', ['tsx', 'scripts/render/showcaseScene.ts', seed, json], { stdio: 'inherit' });
const viteRequire = createRequire(require.resolve('vite'));
const js = viteRequire('esbuild').buildSync({ entryPoints: ['scripts/render/showcasePage.ts'], bundle: true, write: false, format: 'iife', target: 'es2022' }).outputFiles[0].text;
const d = JSON.parse(readFileSync(json, 'utf8'));
const M = 1 / d.sizeM;
const L = d.land;
const W = d.water;
const shots = [
  ['people', 'day', { x: L.x, y: L.y, dist: 42, el: 0.5 }],
  ['people-near', 'day', { x: L.x, y: L.y - 6 * M, dist: 20, el: 0.3 }],
  ['people-near2', 'day', { x: L.x, y: L.y + 10 * M, dist: 20, el: 0.3 }],
  ['threats', 'day', { x: L.x - 5 * M, y: L.y - 25 * M, dist: 34, el: 0.35 }],
  ['goods', 'day', { x: L.x, y: L.y + 40 * M, dist: 75, el: 0.55 }],
  ['water', 'day', { x: W.x + 12 * M, y: W.y + 4 * M, dist: 45, el: 0.5 }],
  ['town', 'day', { x: L.x, y: L.y, dist: 420, el: 0.75 }],
  ['world', 'day', null],
  ['storm', 'storm', { x: L.x, y: L.y, dist: 90, el: 0.3 }],
  ['storm-world', 'storm', null],
];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 760 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => (m.type() === 'error' || /THREE/.test(m.text())) && errors.push(m.text().slice(0, 600)));
await page.setContent('<body style="margin:0"></body>');
await page.addScriptTag({ content: js });
await page.evaluate((s) => void (window.data = JSON.parse(s)), JSON.stringify(d));
for (const [name, scene, cam] of shots) {
  const r = await page.evaluate(([sc, c]) => window.shot(window.data.scenes[sc], window.data.seed, c), [scene, cam]);
  writeFileSync(join(out, `${name}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
  console.log(name, `描画呼び出し ${r.stats.calls}・三角形 ${r.stats.triangles}`);
}
console.log(`console の error ${errors.length}`);
for (const e of errors.slice(0, 5)) console.log(e);
await browser.close();
