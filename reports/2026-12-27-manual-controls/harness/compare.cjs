// 使い捨て：水の上の描画が基準の版と同じ画素かを比べる（同じ世界・同じ視点、波の時間と霧の流れを 0 に揃える）
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const repo = '/home/user/Cognigravity_Simulator';
const SP = '/tmp/claude-0/-home-user-Cognigravity-Simulator/70bd1c95-95ee-568a-92c9-c3ceb404f326/scratchpad';
let src = fs.readFileSync(path.join(repo, 'scripts/inspection/manualHeightCheck.cjs'), 'utf8');
src = src.slice(0, src.indexOf('/* ─────────── 画面の操作'));
src = src.replace('const URL = `http://localhost:${PORT}/`;', 'let URL = "";');
src += `
const SP = '${SP}';
const still = (p) => p.evaluate(() => {
  const r = window.__cgView.renderer();
  r.shared.uDrift.value.set(0, 0);
  r.sky.setShadow(true);
  r.renderer.shadowMap.needsUpdate = true;
  r.renderOnce();
  const gl = r.canvas;
  return { png: gl.toDataURL('image/png'), size: [gl.width, gl.height], cam: r.camera.position.toArray(), under: r.shared.uUnder ? r.shared.uUnder.value : null };
});
(async () => {
  const grid = groundGrid();
  const builds = [['base', SP + '/basecopy', ['--outDir', SP + '/distbase'], 4232], ['new', '${repo}', [], 4233]];
  const servers = builds.map(([, cwd, extra, port]) => spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort', ...extra], { cwd, stdio: 'ignore', detached: true }));
  let browser;
  const shots = {};
  try {
    for (const [, , , port] of builds) for (;;) { if (await fetch('http://localhost:' + port + '/').then((r) => r.ok, () => false)) break; await wait(200); }
    browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
    for (const [name, , , port] of builds) {
      URL = 'http://localhost:' + port + '/';
      const { p, id } = await setup(browser);
      log(name + ' setup');
      await p.click('#btn-manual');
      await p.evaluate(() => document.activeElement && document.activeElement.blur());
      const s = (shots[name] = {});
      const take = async (label) => {
        await frames(p);
        const a = await still(p);
        const b = await still(p);
        s[label] = a;
        s[label].self = await diffStat(p, a.png, b.png);
        savePng('cmp-' + name + '-' + label + '.png', a.png);
        log(name + ' ' + label);
      };
      await take('land');
      await placeInSea(p, id, grid);
      await take('sea');
      await p.evaluate(() => window.__cgView.look(0, 120));
      await take('sea-down');
      if (name === 'new') {
        const cmp = await browser.newPage();
        for (const label of Object.keys(shots.base)) {
          const a = shots.base[label];
          const b = shots.new[label];
          console.log(label, JSON.stringify({ size: a.size, camBase: a.cam, camNew: b.cam, underNew: b.under, selfBase: a.self, selfNew: b.self, baseVsNew: await diffStat(cmp, a.png, b.png) }));
        }
      }
      await p.close();
    }
  } finally {
    if (browser) await browser.close();
    for (const s of servers) try { process.kill(-s.pid); } catch {}
  }
})();
function diffStat(p, a, b) {
  return p.evaluate(async ([u, v]) => {
    const load = async (s) => { const img = new Image(); img.src = s; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const x = await load(u), y = await load(v);
    let n = 0, max = 0;
    for (let i = 0; i < x.length; i += 4) { const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2])); if (d > 0) n++; if (d > max) max = d; }
    return { pixels: x.length / 4, differing: n, maxDiff: max };
  }, [a, b]);
}
`;
process.chdir(repo);
const m = new Module(path.join(repo, 'scripts/inspection/__compare.cjs'));
m.filename = path.join(repo, 'scripts/inspection/__compare.cjs');
m.paths = Module._nodeModulePaths(path.join(repo, 'scripts/inspection'));
m._compile(src, m.filename);
