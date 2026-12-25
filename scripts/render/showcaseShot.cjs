/**
 * 列挙の区別を並べた場面を、アプリと同じ描画で PNG にする（node_modules の electron で開く）。
 * 使い方：
 *   npx tsx scripts/render/showcaseScene.ts <シード> <場面.json>
 *   npx electron scripts/render/showcaseShot.cjs <場面.json> <書き出しの置き場所> [撮る名前,…]
 * シェーダの失敗など console の error の数も出す。
 */
const { app, BrowserWindow } = require('electron');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join, resolve } = require('node:path');

const args = process.argv.slice(process.argv.findIndex((a) => a.endsWith('showcaseShot.cjs')) + 1);
const [json, out, only] = [resolve(args[0]), resolve(args[1]), args[2]?.split(',')];
mkdirSync(out, { recursive: true });
const esbuild = createRequire(require.resolve('vite'))('esbuild');
const js = join(out, 'page.js');
esbuild.buildSync({ entryPoints: [join(__dirname, 'showcasePage.ts')], bundle: true, outfile: js, format: 'iife', target: 'es2022' });
const html = join(out, 'page.html');
writeFileSync(html, '<!doctype html><meta charset="utf-8"><body style="margin:0"><script src="page.js"></script>');
const d = JSON.parse(readFileSync(json, 'utf8'));
const M = 1 / d.sizeM;
const at = (p, dx, dy, dist, el, az) => ({ x: p.x + dx * M, y: p.y + dy * M, dist, el, az });
const L = d.land;
const W = d.water;
// 並べた人だけを、横一列に向きをそろえて見る場面（front はカメラの方、back は斜め後ろ）
const crowd = d.scenes.day.people.filter((p) => Math.abs(p.x - L.x) < 21 * M && Math.abs(p.y - L.y) < 48 * M && p.y > L.y - 14 * M).sort((a, b) => a.y - b.y || a.x - b.x);
const people = [];
for (const [side, heading] of [['front', Math.PI / 2 - 0.35], ['back', -Math.PI / 2 - 0.5]])
  for (let r = 0; r * 8 < crowd.length; r++) {
    const row = crowd.slice(r * 8, r * 8 + 8).map((p, i) => ({ ...p, x: L.x + (i - 3.5) * 1.5 * M, y: L.y, z: crowd[0].z, heading, act: { ...p.act, lookAt: undefined } }));
    d.scenes[`${side}${r}`] = { ...d.scenes.day, creatures: [], goods: [], marks: { links: [], rings: [], paths: [], people: [], quests: [] }, people: row };
    people.push([`${side}${r}`, `${side}${r}`, { ...at(L, 0, 0, 11.5, 0.16), bare: true }]);
  }
const shots = [
  // 間近：goods:3 は3番目に置いた物、person:3 は並べたままの3人目
  ...(only ?? []).filter((n) => /^(goods|person):\d/.test(n)).map((n) => {
    const i = Number(n.split(':')[1]);
    const p = n[0] === 'g' ? d.scenes.day.goods[i] : crowd[i];
    return [n, 'day', { ...at(p, 0, 0, n[0] === 'g' ? 9 : 4, 0.25), bare: true }];
  }),
  ['people', 'day', at(L, 0, 8, 48, 0.5)],
  ...people,
  ['threats', 'day', at(L, -5, -25, 34, 0.35)],
  ['goods', 'day', at(L, 0, 40, 75, 0.55)],
  ['water', 'day', at(W, 12, 4, 45, 0.5)],
  ['town', 'day', at(L, 0, 0, 420, 0.75)],
  ['world', 'day', null],
  ['plain', 'plain', null],
  ['storm', 'storm', at(L, 0, 0, 90, 0.3)],
  ['storm-world', 'storm', null],
  // 間近：front2:3 のように、並びの番号で1人ずつ寄る
  ...(only ?? []).filter((n) => /^(front|back)\d+:\d/.test(n)).map((n) => {
    const [scene, i] = n.split(':');
    return [n, scene, { ...at(L, (Number(i) - 3.5) * 1.5, 0, 3.4, 0.24), bare: true }];
  }),
].filter(([n]) => !only || only.includes(n));

app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 1420, height: 900, show: false, webPreferences: { offscreen: false, backgroundThrottling: false } });
  const errors = [];
  w.webContents.on('console-message', (e, level, text) => {
    if (level >= 2 && !/Electron Security/.test(text)) errors.push(text.slice(0, 900));
  });
  await w.loadFile(html);
  await w.webContents.executeJavaScript(`window.data = {}; 0`);
  const sent = new Set();
  for (const [name, scene, cam] of shots) {
    if (!sent.has(scene)) {
      sent.add(scene);
      await w.webContents.executeJavaScript(`window.data[${JSON.stringify(scene)}] = JSON.parse(${JSON.stringify(JSON.stringify(d.scenes[scene]))}); 0`);
    }
    const r = await w.webContents.executeJavaScript(`window.shot(window.data[${JSON.stringify(scene)}], ${d.seed}, ${d.sizeM}, ${JSON.stringify(cam)})`);
    writeFileSync(join(out, `${name.replace(':', '-')}.png`), Buffer.from(r.url.split(',')[1], 'base64'));
    console.log(name, JSON.stringify(r.stats));
  }
  console.log(`console の error ${errors.length}`);
  for (const e of errors.slice(0, 6)) console.log(e);
  app.quit();
}).catch((e) => {
  console.error(e);
  app.exit(1);
});
