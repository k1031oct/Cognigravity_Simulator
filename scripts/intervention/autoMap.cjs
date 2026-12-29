/**
 * 「投入して操作」を押した直後の通し確認：描く範囲の外なら 2D の地図へ自動で戻ってキーで歩けるか、範囲の中ならこれまでどおり視点に入るか。
 * ボタンとキーは実際の入力。投入する所だけは、検査が範囲の外（中）の民を選んで決める（地図で選んだのと同じ状態）。
 * 合否は評価せず、見えた値を JSON で出す。
 *
 * 使い方: node scripts/intervention/autoMap.cjs <URL> <画像の出力先> <shutMap.ts の JSON> [シード=1598] [投入前に進める拍=10] [場面。省くと全部]
 * 場面ごとに世界を作り直すので、場面を分けて同時に走らせられる
 */
const { chromium } = require('playwright');
const [target, out, shutFile, seed = '1598', warm = '10', only] = process.argv.slice(2);
const home = JSON.parse(require('fs').readFileSync(shutFile, 'utf8')).home;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  const res = { seed, warm, scenes: {} };
  const scene = async (name, where, { open3d = false, povFirst = false, run = false } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
    page.setDefaultTimeout(900000);
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    await page.goto(target);
    await page.waitForFunction(() => !!window.__cgInspect);
    await page.fill('#seed-input', seed);
    await page.click('#btn-reset');
    if ((await page.textContent('#btn-reset')).includes('本当に')) await page.click('#btn-reset');
    await page.evaluate((n) => { while (window.__cgInspect.state().tick < n) window.__cgInspect.step(30); }, Number(warm));
    // 範囲の外（中）の民のうち、まわり60mにいちばん人の多い人を選ぶ
    const pick = (inside) =>
      page.evaluate(([h, want]) => {
        const s = window.__cgInspect.state();
        const IN = want ? 0.01 : 0;
        const isIn = (a) => a.x >= h.x + IN && a.y >= h.y + IN && a.x <= h.x + 1 - IN && a.y <= h.y + 1 - IN;
        const near = (a) => s.agents.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= 60 / s.scale.sizeM).length;
        const c = s.agents.filter((a) => isIn(a) === want);
        const a = c.reduce((p, q) => (near(q) > near(p) ? q : p));
        s.selectedId = a.id;
        return a.id;
      }, [home, inside]);
    const look = () =>
      page.evaluate(() => {
        const s = window.__cgInspect.state();
        const a = s.agents.find((x) => x.id === s.players.manualId);
        const m = window.__cgView.manual();
        return {
          manualId: s.players.manualId, is3d: document.querySelector('#btn-view-3d').classList.contains('is-on'), pov: window.__cgView.pov()?.id ?? null,
          mapKeys: m.map, povKeys: m.active, x: a?.x, y: a?.y, sizeM: s.scale.sizeM, motionTick: s.motionTick, ticker: document.querySelector('#ticker').textContent.trim(),
        };
      });
    if (povFirst) {
      await pick(true);
      await page.click('#btn-pc-control');
      await page.waitForFunction(() => window.__cgView.pov()?.id != null);
    } else if (open3d) await page.click('#btn-view-3d');
    if (run) await page.click('#btn-toggle');
    await pick(where === 'in');
    const before = await page.evaluate(() => ({ is3d: document.querySelector('#btn-view-3d').classList.contains('is-on'), pov: window.__cgView.pov()?.id ?? null }));
    const t0 = Date.now();
    await page.click('#btn-pc-control');
    const after = await look();
    const clickMs = Date.now() - t0;
    await page.screenshot({ path: `${out}/${seed}-${name}.png`, timeout: 300000 });
    // ほかに何も押さずに、そのままキーを1秒押す（視点の中はソフトウェア描画の1コマが1秒を超えることがあるので、動き始めるまで最長20秒）
    const p = await look();
    const m0 = await page.evaluate(() => window.__cgView.manual().log.meters);
    await page.keyboard.down('d');
    await wait(1000);
    if (p.povKeys) await page.waitForFunction((m) => window.__cgView.manual().log.meters > m, m0, { timeout: 20000 }).catch(() => {});
    await page.keyboard.up('d');
    await wait(100);
    const q = await look();
    res.scenes[name] = { before, clickMs, after, keyD: { dxM: +((q.x - p.x) * p.sizeM).toFixed(2), dyM: +((q.y - p.y) * p.sizeM).toFixed(2), ticks: q.motionTick - p.motionTick }, end: { is3d: q.is3d, pov: q.pov } };
    await page.close();
  };
  const SCENES = {
    'out-from-map': ['out'],
    'out-from-3d': ['out', { open3d: true }],
    'out-from-other-pov': ['out', { povFirst: true }],
    'out-running': ['out', { run: true }],
    'in-from-map': ['in'],
    'in-from-3d': ['in', { open3d: true }],
  };
  for (const [name, args] of Object.entries(SCENES)) if (!only || only === name) await scene(name, ...args);
  res.errors = errors;
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
