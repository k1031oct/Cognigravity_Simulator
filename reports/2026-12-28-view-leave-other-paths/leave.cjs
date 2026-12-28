/**
 * ボタン以外で視点を離れた直後の表示と、世界の状態ハッシュ（シード1598、100拍で2人投入＋60拍、停止中）
 * 使い方（リポジトリの直下で、vite preview を起こしてから）: node reports/2026-12-28-view-leave-other-paths/leave.cjs <URL> <出力.json> <dbl|window|gone>（gone は gone と reset。分けて同時に走らせられる）
 * - dbl      ：3D 画面の本物のマウスのダブルクリック。dblclick の処理が終わった時点で読む
 * - window   ：対象の位置を、3D が描く窓の外へ書き換えて描き直す（検査用の細工。対象は生きていて、手動操作は続く。測った後に位置を戻す）
 * - gone     ：対象を state.agents から取り除いて描き直す（検査用の細工。自然な死ではない）
 * - reset    ：視点中に創世し直す（世界ごと入れ替わる）
 * window・gone・reset は、対象がいなくなった知らせ（onPovLost）の処理が終わった時点で読む
 */
const { writeFileSync } = require('node:fs');
const { chromium } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('../../scripts/inspection/hashInPage.cjs');
const [url, out, part] = process.argv.slice(2);
(async () => {
  const t0 = Date.now();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  p.setDefaultTimeout(60000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url);
  await p.waitForFunction(() => !!window.__cgInspect);
  const click = (sel) => p.evaluate((s) => document.querySelector(s).click(), sel);
  const reset = async () => {
    await p.evaluate(() => (document.getElementById('seed-input').value = '1598'));
    await click('#btn-reset');
    if ((await p.textContent('#btn-reset')).includes('本当に')) await click('#btn-reset');
    await p.waitForFunction(() => document.getElementById('world-seed-lbl').textContent === '#1598');
  };
  await reset();
  await stepBeats(p, 100);
  await click('#btn-pc-insert');
  await click('#btn-pc-insert');
  await stepBeats(p, 60);
  const ids = await p.evaluate(() => window.__cgInspect.state().players.list.map((x) => x.agentId));
  const id = ids[0];
  await click('#btn-view-3d');
  await p.waitForFunction(() => window.__cgView.camera() !== null);
  await p.evaluate(() => {
    window.__read = () => {
      const shown = (x) => document.getElementById(x).getClientRects().length > 0;
      return {
        tick: window.__cgInspect.state().tick,
        pov: window.__cgView.pov()?.id ?? null,
        manual: window.__cgView.manual().id,
        text: document.getElementById('btn-pov').textContent,
        front: shown('btn-pov-front'),
        updown: shown('manual-updown'),
        stick: shown('manual-stick'),
        withStick: document.getElementById('view-presets').classList.contains('with-stick'),
        bar: shown('manual-bar'),
        barText: shown('manual-bar') ? document.getElementById('btn-manual').textContent : null,
      };
    };
    const r = window.__cgView.renderer();
    const lost = r.onPovLost;
    r.onPovLost = () => {
      lost();
      window.__after = window.__read();
    };
    window.addEventListener('dblclick', () => (window.__after = window.__read()));
  });
  /** 視点に入り、手動操作を on・off にする */
  const enter = async (man) => {
    await p.evaluate((i) => {
      if (window.__cgView.pov()?.id !== i) {
        document.getElementById('btn-pov').click();
        document.querySelector(`#pov-list:not(.hidden) [data-pov-id="${i}"]`)?.click();
      }
    }, id);
    await p.evaluate((m) => {
      if ((window.__cgView.manual().id !== null) !== m) document.getElementById('btn-manual').click();
      window.__after = null;
    }, man);
    const now = await p.evaluate(() => window.__read());
    if (now.pov !== id || (now.manual !== null) !== man) throw new Error(`視点・手動操作の用意ができない ${JSON.stringify(now)}`);
    return now;
  };
  /** 対象を窓の西の外へ置く・元の位置へ戻す */
  const outside = (on) =>
    p.evaluate((v) => {
      const a = window.__cgInspect.state().agents.find((x) => x.id === v.id);
      if (v.on) {
        window.__at = a.x;
        a.x = window.__cgView.renderer().rawScene.origin.x - 0.01;
      } else a.x = window.__at;
      window.__cgInspect.step(0);
    }, { on, id });
  const rows = [];
  const record = async (kind, man, size, before) => {
    await p.waitForFunction(() => window.__after !== null);
    const after = await p.evaluate(() => window.__after);
    // 比べる用：次の表示更新の後
    await p.evaluate(() => {
      document.getElementById('btn-filter').click();
      document.getElementById('btn-filter').click();
    });
    const synced = await p.evaluate(() => window.__read());
    rows.push({ size, kind, manualOn: man, before, after, synced });
    console.log(size, kind, man ? '手動' : '手動なし', JSON.stringify(before), '->', JSON.stringify(after), synced && JSON.stringify(after) === JSON.stringify(synced) ? '（更新後と同じ）' : '（更新後と違う）');
  };
  const hashes = {};
  for (const [w, h] of part === 'gone' ? [] : [[390, 844], [844, 390], [1280, 800]]) {
    await p.setViewportSize({ width: w, height: h });
    for (const man of [true, false]) {
      const before = await enter(man);
      if (w === 390) hashes[`before-${man}`] = await p.evaluate(HASH_IN_PAGE);
      if (part === 'window') {
        await outside(true);
        await record('window', man, `${w}x${h}`, before);
        await outside(false);
        if (w === 390) hashes[`after-${man}`] = await p.evaluate(HASH_IN_PAGE);
        continue;
      }
      // キャンバスそのものがいちばん上にある点を探して、そこを叩く
      const pt = await p.evaluate(() => {
        const c = window.__cgView.renderer().canvas;
        c.scrollIntoView({ block: 'center' });
        const r = c.getBoundingClientRect();
        for (let y = r.top + 4; y < r.bottom; y += 6)
          for (let x = r.left + 6; x < r.right; x += 12) if (document.elementFromPoint(x, y) === c) return { x, y };
        return null;
      });
      if (!pt) throw new Error(`${w}x${h}：キャンバスを叩ける点がない`);
      await p.mouse.dblclick(pt.x, pt.y);
      await record('dbl', man, `${w}x${h}`, before);
      if (w === 390) hashes[`after-${man}`] = await p.evaluate(HASH_IN_PAGE);
    }
  }
  if (part !== 'gone') {
    await stepBeats(p, 30);
    hashes.after30Beats = await p.evaluate(HASH_IN_PAGE);
  }
  // ここから先は世界を変える
  if (part === 'gone') {
    for (const man of [true, false]) {
      const before = await enter(man);
      await p.evaluate((i) => {
        const st = window.__cgInspect.state();
        window.__kept = st.agents.find((a) => a.id === i);
        st.agents.splice(st.agents.indexOf(window.__kept), 1);
        window.__cgInspect.step(0);
      }, id);
      await record('gone', man, '390x844', before);
      await p.evaluate(() => {
        window.__cgInspect.state().agents.push(window.__kept);
        window.__cgInspect.step(0);
      });
    }
    const before = await enter(true);
    await reset();
    await record('reset', true, '390x844', before);
  }
  await b.close();
  writeFileSync(out, JSON.stringify({ seconds: Math.round((Date.now() - t0) / 1000), errors, hashes, rows }, null, 1));
  console.log(errors, Object.entries(hashes).map(([k, v]) => `${k}@${v.tick}:${v.hash.slice(0, 12)}`).join(' '), (Date.now() - t0) / 1000);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
