// 縦向きと PC で、解除の行が出る・出ない、視点の中・外の表示が変更前後で同じかを見る（アプリの JS は止める）。node unchanged.cjs <出力>
const { chromium } = require('playwright');
const fs = require('fs');
const S = { 視点の外・手動操作中: [0, 1], 視点中・手動操作中: [1, 1], 視点の外・手動操作なし: [0, 0] };
(async () => {
  const b = await chromium.launch();
  const out = {};
  const run = async (n, port, touch, sizes) => {
    const p = await b.newPage({ viewport: { width: 800, height: 480 }, hasTouch: touch });
    await p.route((u) => u.hostname !== 'localhost', (r) => r.abort());
    await p.route(/\.js$/, (r) => r.abort());
    await p.goto(`http://localhost:${port}/`, { waitUntil: 'load' });
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      for (const k in S)
        (out[`${touch ? 'touch' : 'pc'}-${width}x${height} ${k}`] ??= {})[n] = await p.evaluate(([pov, manual]) => {
          const $ = (i) => document.getElementById(i);
          const show = (e, v) => e.classList.toggle('hidden', !v);
          show($('view-presets'), 1);
          show($('manual-bar'), pov || manual);
          show($('btn-manual-fast'), manual);
          show($('btn-pov-front'), pov);
          show($('manual-stick'), pov && manual);
          show($('manual-updown'), pov && manual);
          show(document.querySelector('[data-preset=focus]'), 1);
          $('view-presets').classList.toggle('with-stick', !!(pov && manual));
          $('btn-pov').classList.toggle('is-on', !!pov);
          $('btn-manual').textContent = manual ? '手動 #232 解除' : '手動操作';
          return [...document.querySelectorAll('#manual-bar>button,#view-presets>button,#manual-updown>button')].map((e) => {
            const r = e.getBoundingClientRect();
            const q = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return [e.id || e.dataset.preset, r.x, r.y, r.width, r.height, q && (q.id || q.dataset.preset || q.tagName)];
          });
        }, S[k]);
    }
    await p.close();
  };
  await Promise.all([['base', 4301], ['new', 4302]].flatMap(([n, port]) => [run(n, port, true, [[390, 844], [375, 667]]), run(n, port, false, [[1280, 800], [844, 390]])]));
  await b.close();
  fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
  for (const k in out) console.log(JSON.stringify(out[k].base) === JSON.stringify(out[k].new) ? 'SAME' : 'DIFF', k);
})();
