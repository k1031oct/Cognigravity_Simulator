/** 720x480 で、畳んだ「介入の行い」を本物の押下で開き、行いを頼み、1拍進め、閉じ、手動操作を解除するまで。使い方: node fold.cjs <URL> */
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 720, height: 480 } });
  p.setDefaultTimeout(30000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.route(/fonts\.g/, (r) => r.abort());
  await p.goto(process.argv[2]);
  await p.waitForFunction(() => !!window.__cgInspect);
  const read = () => p.evaluate(() => {
    const s = window.__cgInspect.state();
    return { tick: s.tick, manual: window.__cgView.manual().id, orders: (s.players.orders ?? []).length, row: document.querySelector('#act-row').getClientRects().length > 0, fold: document.querySelector('#btn-act-fold').getClientRects().length > 0, text: document.querySelector('#btn-act-fold').textContent, expanded: document.querySelector('#btn-act-fold').getAttribute('aria-expanded'), map: document.querySelector('#world-canvas-container').clientHeight };
  });
  const log = async (name) => console.log(name, JSON.stringify(await read()));
  await log('始め');
  await p.evaluate(() => document.querySelector('#btn-pc-control').click());
  await p.waitForTimeout(500);
  if (await p.evaluate(() => document.querySelector('#btn-view-3d').classList.contains('is-on'))) await p.evaluate(() => document.querySelector('#btn-view-3d').click());
  await log('手動操作');
  await p.click('#btn-act-fold'); await log('開く');
  await p.click('#act-row [data-act="store"]'); await log('食べ物を置く');
  await p.click('#btn-beat-1'); await p.waitForTimeout(3000); await log('1拍');
  await p.setViewportSize({ width: 1100, height: 700 }); await log('1100x700 に広げる');
  await p.setViewportSize({ width: 720, height: 480 }); await log('720x480 に戻す');
  await p.click('#btn-act-fold'); await log('閉じる');
  await p.click('#btn-act-fold'); await log('もう一度開く');
  await p.click('#btn-manual'); await log('開いたまま解除');
  console.log('画面のエラー', errors.length, errors);
  await b.close();
})();
