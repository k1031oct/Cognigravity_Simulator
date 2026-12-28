/**
 * 視点の切り替えボタンを押した直後の表示と、世界の状態ハッシュ（停止中・手動操作中。シード1598、100拍で2人投入＋60拍）
 * 使い方（リポジトリの直下で、vite preview を起こしてから）: node reports/2026-12-28-view-switch-immediate/switch.cjs <URL> <出力.json>
 * 「集落」は検査の世界に建物がないので、viewSettlement を「視点を離れて数を返す」ものに差し替えた場合も見る（viewSettlement の本物の動きの確認ではない）
 */
const { writeFileSync } = require('node:fs');
const { chromium } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('../../scripts/inspection/hashInPage.cjs');
const [url, out] = process.argv.slice(2);
(async () => {
  const t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  p.setDefaultTimeout(300000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => !!window.__cgInspect);
  const click = (sel) => p.evaluate((s) => document.querySelector(s).click(), sel);
  await p.evaluate(() => (document.getElementById('seed-input').value = '1598'));
  await click('#btn-reset');
  if ((await p.textContent('#btn-reset')).includes('本当に')) await click('#btn-reset');
  await p.waitForFunction(() => document.getElementById('world-seed-lbl').textContent === '#1598');
  await stepBeats(p, 100);
  await click('#btn-pc-insert');
  await click('#btn-pc-insert');
  await stepBeats(p, 60);
  const id = await p.evaluate(() => window.__cgInspect.state().players.list[0].agentId);
  await click('#btn-view-3d');
  await p.waitForFunction(() => window.__cgView.camera() !== null);
  const enter = () =>
    p.evaluate((i) => {
      document.getElementById('btn-pov').click();
      document.querySelector(`#pov-list:not(.hidden) [data-pov-id="${i}"]`)?.click();
      return window.__cgView.pov()?.id ?? null;
    }, id);
  await enter();
  await click('#btn-manual');
  const h0 = await p.evaluate(HASH_IN_PAGE);
  const rows = [];
  for (const [w, h] of [[390, 844], [844, 390], [1280, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const kind of ['world', 'town', 'townStub', 'focus', 'front']) {
      const entered = await enter();
      rows.push({
        size: `${w}x${h}`,
        kind,
        entered,
        ...(await p.evaluate(([k, i]) => {
          const st = window.__cgInspect.state();
          const r = window.__cgView.renderer();
          const sel = st.selectedId;
          if (k === 'focus') st.selectedId = i;
          if (k === 'townStub') r.viewSettlement = () => (r.exitPov(), { facilities: 1, homes: 1, people: 0 });
          const shown = (x) => document.getElementById(x).getClientRects().length > 0;
          const read = () => ({ pov: window.__cgView.pov()?.id ?? null, text: document.getElementById('btn-pov').textContent, front: shown('btn-pov-front'), updown: shown('manual-updown'), stick: shown('manual-stick'), bar: shown('manual-bar') });
          const before = read();
          document.querySelector(`#view-presets > [data-preset="${k === 'townStub' ? 'town' : k}"]`).click();
          const after = read();
          st.selectedId = sel;
          delete r.viewSettlement;
          return { before, after };
        }, [kind, id])),
      });
    }
  }
  const h1 = await p.evaluate(HASH_IN_PAGE);
  await stepBeats(p, 30);
  const h2 = await p.evaluate(HASH_IN_PAGE);
  await b.close();
  writeFileSync(out, JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), errors, hashes: { beforePress: h0, afterPress: h1, after30Beats: h2 }, rows }, null, 1));
  for (const r of rows) console.log(r.size, r.kind, r.entered, JSON.stringify(r.before), '->', JSON.stringify(r.after));
  console.log(errors, h0.hash.slice(0, 12), h1.hash.slice(0, 12), h2.tick, h2.hash.slice(0, 12), (Date.now() - t0) / 1000);
})();
