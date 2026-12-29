/** 小さい画面で手動操作を始めた時の、地図の枠の高さと「手動 解除」ボタンの当たり。使い方: node smallScreen.cjs <URL> [幅x高さ ...] */
const { chromium } = require('playwright');
const [url, ...sizes] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  for (const size of sizes) {
    const [width, height] = size.split('x').map(Number);
    const p = await b.newPage({ viewport: { width, height } });
    await p.goto(url);
    await p.waitForFunction(() => !!window.__cgInspect);
    const read = () => p.evaluate(() => {
      const h = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; };
      const m = document.querySelector('#btn-manual').getBoundingClientRect();
      const hit = document.elementFromPoint(m.x + m.width / 2, m.y + m.height / 2);
      return { map: h('#world-canvas-container'), actRow: h('#act-row'), btn: h('#btn-manual'), hit: hit?.id || hit?.tagName || null };
    });
    const before = await read();
    await p.evaluate(() => { document.querySelector('#btn-pc-insert').click(); const s = window.__cgInspect.state(); window.__id = s.players.list.at(-1).agentId; });
    await p.evaluate(() => document.querySelector('#btn-pc-control').click());
    await p.waitForTimeout(500);
    const is3d = await p.evaluate(() => document.querySelector('#btn-view-3d').classList.contains('is-on'));
    if (is3d) await p.evaluate(() => document.querySelector('#btn-view-3d').click());
    await p.waitForTimeout(500);
    console.log(size, JSON.stringify({ before: before.map, after: await read() }));
    await p.close();
  }
  await b.close();
})();
