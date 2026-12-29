/**
 * 2D の地図の絵の画素数と枠の大きさを、画面の大きさごとに 投入前・手動操作中・解除後 で比べる（止めた世界。拍は進めない）。
 * 使い方: node mapFrame.cjs <URL> <画像の出力先> <幅x高さ[t][m][@画素比]> ...   t はタッチの画面、m は最大化
 * scale は [横, 縦] の「画面の1px ÷ 描いた時の1px」。1 なら伸び縮みなし。sha は絵の画素の SHA-256
 */
const { chromium } = require('playwright');
const { createHash } = require('node:crypto');
const { writeFileSync, mkdirSync } = require('node:fs');
const [url, out, ...sizes] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const one = async (size) => {
    const [, w, h, t, m, dpr] = size.match(/^(\d+)x(\d+)(t?)(m?)(?:@([\d.]+))?$/);
    const c = await b.newContext({ viewport: { width: +w, height: +h }, hasTouch: !!t, isMobile: !!t, deviceScaleFactor: +(dpr ?? 1) });
    const p = await c.newPage();
    const errors = [];
    p.setDefaultTimeout(120000);
    p.on('pageerror', (e) => errors.push(e.message));
    await p.route(/fonts\.g/, (r) => r.abort());
    await p.goto(url);
    await p.waitForFunction(() => !!window.__cgInspect);
    await p.evaluate(() => { document.querySelector('#seed-input').value = '1598'; document.querySelector('#seed-input').dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('#btn-reset').click(); });
    await p.evaluate(() => { const r = document.querySelector('#btn-reset'); if (r.textContent.includes('本当に')) r.click(); });
    await p.waitForTimeout(400);
    if (m) await p.evaluate(() => document.querySelector('#btn-maximize').click());
    const read = async (label) => {
      await p.waitForTimeout(500);
      const r = await p.evaluate(() => {
        const cv = document.querySelector('#world-canvas');
        const f = document.querySelector('#world-canvas-container');
        const k = cv.getBoundingClientRect();
        const d = window.devicePixelRatio;
        return { seed: window.__cgInspect.state().worldSeed, frame: [f.clientWidth, f.clientHeight], shown: [k.width, k.height], buffer: [cv.width, cv.height], scale: [k.width * d / cv.width, k.height * d / cv.height].map((v) => +v.toFixed(3)), png: cv.toDataURL() };
      });
      const png = Buffer.from(r.png.split(',')[1], 'base64');
      delete r.png;
      if (process.env.SHOTS) await p.screenshot({ path: `${out}/${size}-${label}.png` });
      return { ...r, sha: createHash('sha256').update(png).digest('hex').slice(0, 16) };
    };
    const before = await read('before');
    await p.evaluate(() => document.querySelector('#btn-pc-control').click());
    await p.waitForTimeout(500);
    await p.evaluate(() => { const v = document.querySelector('#btn-view-3d'); if (v.classList.contains('is-on')) v.click(); });
    const manual = await read('manual');
    await p.evaluate(() => document.querySelector('#btn-manual').click());
    const released = await read('released');
    console.log(JSON.stringify({ size, before, manual, released, errors }));
    await c.close();
  };
  // 同時に開くのは2画面まで（CPU が詰まると開くのが時間切れになる）
  const queue = [...sizes];
  await Promise.all([0, 1].map(async () => { while (queue.length) await one(queue.shift()); }));
  await b.close();
})();
