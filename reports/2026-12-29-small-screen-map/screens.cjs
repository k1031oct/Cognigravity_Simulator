/**
 * 画面の大きさごとに、手動操作の前・間の配置と「手動 解除」の当たりを測る（2D の地図。世界の拍は進めない）。
 * 使い方: node screens.cjs <URL> <画像の出力先|-> <幅x高さ[t][m]> ...   t はタッチの画面（pointer: coarse）、m は最大化
 */
const { chromium } = require('playwright');
const [url, out, ...sizes] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  for (const size of sizes) {
    const [, w, h, t, m] = size.match(/^(\d+)x(\d+)(t?)(m?)$/);
    const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!t, isMobile: !!t });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route(/fonts\.g/, (r) => r.abort());
    await p.goto(url);
    await p.waitForFunction(() => !!window.__cgInspect);
    if (m) await p.evaluate(() => document.querySelector('#btn-maximize').click());
    const read = () => p.evaluate(() => {
      const box = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
      const m = document.querySelector('#btn-manual').getBoundingClientRect();
      const hit = document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2);
      const o = { hit: hit?.id || hit?.tagName || null, overflow: document.querySelector('#sim-shell').scrollHeight - document.querySelector('#sim-shell').clientHeight };
      for (const s of ['#world-canvas-container', '#manual-bar', '#btn-manual', '#player-row', '#act-row', '#btn-act-fold', '#control-row', '#pc-panel', '#pc-policy', '#btn-pc-compare']) o[s] = box(s);
      o.acts = [...document.querySelectorAll('#act-row button, #act-row label, #act-row input, #act-info')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(','); }).join(' ');
      return o;
    });
    const before = await read();
    await p.evaluate(() => document.querySelector('#btn-pc-control').click());
    await p.waitForTimeout(500);
    if (await p.evaluate(() => document.querySelector('#btn-view-3d').classList.contains('is-on'))) await p.evaluate(() => document.querySelector('#btn-view-3d').click());
    await p.waitForTimeout(500);
    const manual = await read();
    if (out !== '-') await p.screenshot({ path: `${out}/${size}.png` });
    let open = null;
    if (manual['#btn-act-fold']) {
      await p.click('#btn-act-fold');
      open = await read();
      if (out !== '-') await p.screenshot({ path: `${out}/${size}-open.png` });
    }
    // 本物の押下で解除する
    let released = false;
    try {
      const point = await p.locator('#btn-manual').boundingBox();
      if (t) await p.touchscreen.tap(point.x + point.width / 2, point.y + point.height / 2);
      else await p.mouse.click(point.x + point.width / 2, point.y + point.height / 2);
      await p.waitForFunction(() => window.__cgView.manual().id === null, undefined, { timeout: 3000 });
      released = true;
    } catch { /* 押しても解除されない */ }
    console.log(JSON.stringify({ size, before, manual, open, released, after: await read(), errors }));
    await c.close();
  }
  await b.close();
})();
