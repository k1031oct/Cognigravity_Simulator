/**
 * 手動操作の上下（しゃがむ・跳ぶ・潜る・浮く）の画面での確認
 *
 * ビルド済みの dist を vite preview で開き、Playwright（Chromium・swiftshader）で実際のキーを押して確かめる。
 * 世界の状態ハッシュで、上下の操作が世界に書かないことも見る。
 *
 * 使い方: npx vite build && node scripts/inspection/manualHeightCheck.cjs <出力ディレクトリ>（失敗があれば終了コード 1）
 */
const { spawn, spawnSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('./hashInPage.cjs');

const outDir = resolve(process.argv[2] || 'reports/manual-height');
mkdirSync(outDir, { recursive: true });
const PORT = 4197;
const URL = `http://localhost:${PORT}/`;
const SEED = 1598;
/** ソフトウェア描画は 1 コマに数秒かかることがある。待ちは時間ではなくコマと状態で決め、上限は長く取る */
const LONG = 600000;
/** 投入する拍と、その後に進める拍（投入した直後の #232 は描く窓の少し西にいて視点に入れない。60 拍後には窓の中） */
const INSERT_BEAT = 100;
const AFTER_INSERT = 60;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const info = {};
const check = (name, ok, detail) => {
  results.push({ name, ok: !!ok, detail: detail ?? null });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === undefined ? '' : `  ${JSON.stringify(detail)}`}`);
};
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

/** 地面の升の数（ページの外で定数を読む） */
function groundGrid() {
  const r = spawnSync('npx', ['tsx', '-e', "import('./src/models/SpaceTypes.ts').then((m) => console.log(JSON.stringify({ perX: m.GROUND_PER_X, perY: m.GROUND_PER_Y, cols: m.GROUND_COLS })))"], { encoding: 'utf8' });
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

const errors = [];
const t0 = Date.now();
const log = (m) => console.log(`... ${Math.round((Date.now() - t0) / 1000)} 秒 ${m}`);
async function openPage(browser) {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 } });
  page.setDefaultTimeout(LONG);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => !!window.__cgInspect);
  return page;
}

const manual = (p) => p.evaluate(() => window.__cgView.manual());
const pov = (p) => p.evaluate(() => window.__cgView.pov());
const seaSide = (p) => p.evaluate(() => window.__cgView.renderer().sky.sea.material.side);
/** 描画を数コマ待つ */
const frames = (p, n = 3) =>
  p.evaluate(
    (k) =>
      new Promise((done) => {
        const f = (i) => (i <= 0 ? done() : requestAnimationFrame(() => f(i - 1)));
        f(k);
      }),
    n
  );
const until = (p, fn, arg) => p.waitForFunction(fn, arg, { timeout: LONG, polling: 50 });

async function enterPov(p, id) {
  await p.click('#btn-pov');
  await wait(300);
  if (await p.isVisible('#pov-list')) await p.click(`#pov-list [data-pov-id="${id}"]`);
  await until(p, (i) => window.__cgView.pov()?.id === i, id);
  await frames(p);
}

/** 世界を作り、100 拍で 2 人を投入して 60 拍進め、3D の 1 人目の視点に入る */
async function setup(browser) {
  const p = await openPage(browser);
  await p.fill('#seed-input', String(SEED));
  await p.click('#btn-reset');
  if ((await p.textContent('#btn-reset')).includes('本当に')) await p.click('#btn-reset');
  await wait(300);
  await stepBeats(p, INSERT_BEAT);
  await p.click('#btn-pc-insert');
  await p.click('#btn-pc-insert');
  await stepBeats(p, AFTER_INSERT);
  const ids = await p.evaluate(() => window.__cgInspect.state().players.list.map((x) => x.agentId));
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.click('#btn-view-3d');
  await wait(3000);
  await enterPov(p, ids[0]);
  return { p, id: ids[0] };
}

/** 2D の地図の「地図で置く」で、描く窓の中の深い海へ対象を置き、3D の視点へ戻る */
async function placeInSea(p, id, grid) {
  const origin = await p.evaluate(() => window.__cgView.renderer().rawScene.origin);
  await p.click('#btn-view-3d');
  await wait(800);
  const spot = await p.evaluate(
    ([g, o]) => {
      const t = window.__cgInspect.state().space.terrain;
      let best = null;
      for (let j = 1; j < 200; j++)
        for (let i = 1; i < 200; i++) {
          const fx = i / 200;
          const fy = j / 200;
          const w = window.__cgView.toWorld2d(fx, fy);
          if (w.x < o.x + 0.05 || w.x > o.x + 0.95 || w.y < o.y + 0.05 || w.y > o.y + 0.95) continue;
          // 升とその周りがすべて深い所のうち、水深 12 m にいちばん近い所
          const c = Math.floor(w.x * g.perX);
          const r = Math.floor(w.y * g.perY);
          let lo = Infinity;
          let hi = -Infinity;
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) {
              const d = t.seaLevel - t.height[(r + dr) * g.cols + c + dc];
              lo = Math.min(lo, d);
              hi = Math.max(hi, d);
            }
          if (lo > 9 && (!best || Math.abs((lo + hi) / 2 - 12) < best.score)) best = { fx, fy, score: Math.abs((lo + hi) / 2 - 12) };
        }
      return best;
    },
    [grid, origin]
  );
  if (!spot) throw new Error('描く窓の中に深い海がない');
  // 押すとフォーカスが残るので、キーの確認の前に外す
  await p.click('#btn-manual-place');
  const box = await p.locator('#world-canvas').boundingBox();
  await p.mouse.click(box.x + spot.fx * box.width, box.y + spot.fy * box.height);
  await wait(500);
  await p.click('#btn-view-3d');
  await wait(3000);
  await enterPov(p, id);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
}

/** 目の高さ（camera.y）を毎コマ記録しながら act を行い、条件が満ちるまで待つ */
async function record(p, act, doneFn) {
  await p.evaluate(() => {
    window.__ys = [];
    window.__rec = true;
    const f = () => {
      if (!window.__rec) return;
      const v = window.__cgView.pov();
      const h = window.__cgView.manual().height;
      window.__ys.push({ y: v.camera.y, air: h.airborne });
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
  await act();
  await doneFn();
  await frames(p);
  return p.evaluate(() => {
    window.__rec = false;
    return window.__ys;
  });
}

const landed = (p) => () => until(p, () => !window.__cgView.manual().height.airborne);

async function jumpOnce(p, holdMs) {
  return record(
    p,
    async () => {
      if (holdMs === 0) await p.keyboard.press('Space');
      else {
        await p.keyboard.down('Space');
        await until(p, () => window.__cgView.manual().height.airborne);
        await p.keyboard.up('Space');
      }
      await frames(p, 2);
    },
    landed(p)
  );
}

/** 陸での Space と Ctrl */
async function landKeys(p) {
  const base = (await pov(p)).camera.y;
  const tap = await jumpOnce(p, 0);
  const tapRise = Math.max(...tap.map((s) => s.y)) - base;
  await p.keyboard.down('ControlLeft');
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await frames(p);
  const low = { eye: (await pov(p)).eyeHeightM, y: (await pov(p)).camera.y };
  await p.keyboard.up('ControlLeft');
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  await frames(p);
  return { base, tapRise, tapAir: tap.some((s) => s.air), low, after: { eye: (await pov(p)).eyeHeightM, y: (await pov(p)).camera.y } };
}

/** 水の中の Ctrl（潜る）と Space（浮く）。between は潜ったままの間に行う */
async function waterKeys(p, between) {
  const start = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p) };
  await p.keyboard.down('ControlLeft');
  await until(p, () => {
    const h = window.__cgView.manual().height;
    return window.__cgView.pov().camera.y < h.sea - 1.5;
  });
  await p.keyboard.up('ControlLeft');
  await frames(p);
  const dived = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p) };
  await frames(p, 4);
  const held = { h: (await manual(p)).height, y: (await pov(p)).camera.y };
  if (between) await between();
  await p.keyboard.down('Space');
  await until(p, () => !window.__cgView.manual().height.submerged);
  await frames(p, 3);
  const atTopHeld = { h: (await manual(p)).height, y: (await pov(p)).camera.y };
  await p.keyboard.up('Space');
  await frames(p);
  const up = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p) };
  return { start, dived, held, atTopHeld, up };
}

/**
 * 今の視点を PNG にする（波の時間を止めて描く）。画を見て分かる大きさにするため、撮る間だけ窓を広げる。
 * hideSea は海面を消して描く（窓の大きさが変わると場面が組み直されて表示が戻るので、描く直前に消す）
 */
async function grab(p, hideSea = false) {
  const small = p.viewportSize();
  await p.setViewportSize({ width: 1280, height: 800 });
  await frames(p, 2);
  const url = await p.evaluate((hide) => {
    const r = window.__cgView.renderer();
    const was = r.sky.sea.visible;
    if (hide) r.sky.sea.visible = false;
    r.renderOnce();
    const png = r.canvas.toDataURL('image/png');
    r.sky.sea.visible = was;
    return png;
  }, hideSea);
  await p.setViewportSize(small);
  await frames(p, 2);
  return url;
}
const savePng = (name, url) => writeFileSync(join(outDir, name), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
/** 2 枚の画の違う画素の割合 */
const diffRatio = (p, a, b) =>
  p.evaluate(
    async ([u, v]) => {
      const load = async (s) => {
        const img = new Image();
        img.src = s;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, c.width, c.height).data;
      };
      const x = await load(u);
      const y = await load(v);
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 6) n++;
      return n / (x.length / 4);
    },
    [a, b]
  );

/* ─────────── 画面の操作 ─────────── */

async function flow(browser, grid) {
  const { p, id } = await setup(browser);
  log('flow: setup 完了');

  const unmanualY = (await pov(p)).camera.y;
  // 手動操作が切れている時の Space は、今までどおりフォーカスのあるボタンを押す（この後の確認の対照）
  await p.focus('#btn-manual');
  await p.keyboard.press('Space');
  await wait(300);
  check('手動操作が切れている時、ボタンの上の Space はボタンを押す（対照）', (await manual(p)).id === id);
  await p.click('#btn-manual');
  await wait(200);
  await p.click('#btn-manual');
  await wait(300);
  const focus = await p.evaluate(() => document.activeElement?.id);
  await p.keyboard.press('Space');
  await frames(p, 5);
  await landed(p)();
  check(
    'ボタンを押した直後の Space で手動操作が切れない',
    focus === 'btn-manual' && (await manual(p)).id === id && (await p.getAttribute('#btn-manual', 'aria-pressed')) === 'true',
    { focus, id: (await manual(p)).id }
  );
  const title = await p.getAttribute('#btn-manual', 'title');
  check('手動操作の間のボタンの説明にキーがある', title.includes('Space') && title.includes('Ctrl'), title);

  const h0 = (await manual(p)).height;
  check('陸：手動操作の目の位置は、手動でない時と同じ', near((await pov(p)).camera.y, unmanualY), { unmanualY, y: (await pov(p)).camera.y });
  check('投入した所は陸で、目は 1.6 m', near(h0.ground, h0.base) && near((await pov(p)).eyeHeightM, 1.6) && near(h0.z, h0.ground), h0);
  check('水の上では海面は表だけ', (await seaSide(p)) === 0);

  const land = await landKeys(p);
  log('flow: 陸のキー');
  info.land = land;
  check('陸：Space（短い押下）で目が上がる', land.tapAir && land.tapRise > 0.3 && land.tapRise <= 1 + 1e-6, { riseM: land.tapRise });
  check('陸：着地して元の高さ', near((await pov(p)).camera.y, land.base), { base: land.base, y: (await pov(p)).camera.y });
  check('陸：Ctrl で目が 1.0 m', near(land.low.eye, 1.0) && near(land.base - land.low.y, 0.6), land.low);
  check('陸：Ctrl を離すと 1.6 m', near(land.after.eye, 1.6) && near(land.after.y, land.base), land.after);
  const held = await jumpOnce(p, 1);
  info.holdRise = Math.max(...held.map((s) => s.y)) - land.base;
  check('陸：Space を押し続けても跳んで戻る', info.holdRise > 0.3 && info.holdRise <= 1 + 1e-6, { riseM: info.holdRise });
  await p.keyboard.down('ControlRight');
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  check('陸：右の Ctrl でもしゃがむ', near((await manual(p)).height.eyeM, 1.0));

  // Ctrl を押している間だけ、閉じる前の確認を出す
  const unload = () => p.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  const whileCtrl = await unload();
  // しゃがんでも水平の速さは変わらない
  const l0 = (await manual(p)).log;
  await p.keyboard.down('KeyW');
  await until(p, (s) => window.__cgView.manual().log.seconds > s + 0.3, l0.seconds);
  await p.keyboard.up('KeyW');
  const l1 = (await manual(p)).log;
  const mps = (l1.meters - l0.meters) / (l1.seconds - l0.seconds);
  await p.keyboard.up('ControlRight');
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  check('Ctrl を押している間だけ閉じる前の確認を出す', whileCtrl === true && (await unload()) === false, { whileCtrl });
  check('しゃがんでも水平の速さは 1.2 m/秒', near(mps, 1.2, 1e-6), { mps });

  // 文字入力中は Space・Ctrl を受けない
  const y0 = (await pov(p)).camera.y;
  await p.focus('#seed-input');
  await p.keyboard.down('Space');
  await p.keyboard.down('ControlLeft');
  await frames(p, 3);
  const typing = { v: (await manual(p)).vertical, h: (await manual(p)).height, y: (await pov(p)).camera.y };
  await p.keyboard.up('ControlLeft');
  await p.keyboard.up('Space');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  check('文字入力中は Space・Ctrl を受けない', !typing.v.up && !typing.v.down && !typing.v.jump && !typing.h.airborne && typing.h.crouch === 0 && near(typing.y, y0), typing);

  // 跳んでいる最中に画面から離れても、着地まで進み、その後は描画の輪を使わない
  await p.keyboard.down('Space');
  await until(p, () => window.__cgView.manual().height.airborne);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await landed(p)();
  await p.keyboard.up('Space');
  await frames(p, 5);
  const blurred = { h: (await manual(p)).height, v: (await manual(p)).vertical };
  check('跳んでいる最中の blur：着地して入力は解ける', !blurred.h.airborne && near(blurred.h.z, blurred.h.base) && !blurred.v.up, blurred);
  const loops = await p.evaluate(
    () =>
      new Promise((done) => {
        const raw = window.requestAnimationFrame;
        let n = 0;
        window.requestAnimationFrame = (cb) => {
          if (String(cb).includes('releaseAll')) n++;
          return raw.call(window, cb);
        };
        const f = (i) => {
          if (i > 0) return raw.call(window, () => f(i - 1));
          window.requestAnimationFrame = raw;
          done(n);
        };
        f(5);
      })
  );
  check('上下の動きが終わると入力の描画の輪は止まる', loops === 0, { loops });

  // 水の上の画
  await p.click('#btn-pov-front');
  log('flow: 海へ置く');
  await placeInSea(p, id, grid);
  const hw = (await manual(p)).height;
  check('海：水深 8 m より深く、水面に浮いて目は海の上', hw.sea - hw.ground > 8 && near(hw.z, hw.base) && near(hw.z, hw.sea - 0.6) && (await pov(p)).camera.y > hw.sea, { depthM: hw.sea - hw.ground, ...hw });
  savePng('above-water.png', await grab(p));

  const water = await waterKeys(p, async () => {
    // ステータスを開いて閉じても深さは保つ
    const before = (await pov(p)).camera.y;
    await p.click('#btn-status');
    await wait(800);
    await p.click('#status-close');
    await wait(1500);
    check('水中：ステータスを開閉しても深さを保つ', near((await pov(p)).camera.y, before), { before, after: (await pov(p)).camera.y });

    savePng('underwater.png', await grab(p));
    // 見上げて、海面が下から見えるか：海面を消した画、直す前（表だけ）の画と比べる
    await p.evaluate(() => window.__cgView.look(0, -160));
    await frames(p);
    const withSea = await grab(p);
    savePng('underwater-up.png', withSea);
    const noSea = await grab(p, true);
    await p.evaluate(() => {
      const sky = window.__cgView.renderer().sky;
      sky.setUnderwater = () => {};
      sky.sea.material.side = 0;
    });
    const frontOnly = await grab(p);
    savePng('underwater-up-frontside.png', frontOnly);
    await p.evaluate(() => delete window.__cgView.renderer().sky.setUnderwater);
    info.underSea = { withSeaVsNoSea: await diffRatio(p, withSea, noSea), frontOnlyVsNoSea: await diffRatio(p, frontOnly, noSea) };
    check('水中：海面が下から見える（表だけでは見えない）', info.underSea.withSeaVsNoSea > 0.05 && info.underSea.frontOnlyVsNoSea < 0.001, info.underSea);
    await p.click('#btn-pov-front');
    await p.evaluate(() => window.__cgView.look(0, 160));
    await frames(p);
    savePng('underwater-down.png', await grab(p));
    await p.click('#btn-pov-front');
    await frames(p);
  });
  log('flow: 水のキー');
  info.water = water;
  check('水中：Ctrl で目が海面より下', water.dived.y < water.dived.h.sea && water.dived.h.submerged, { eyeBelowSeaM: water.dived.h.sea - water.dived.y });
  check('水中：海面は両面', water.dived.side === 2, { side: water.dived.side });
  check('水中：離すと深さを保つ', near(water.held.y, water.dived.y), { dived: water.dived.y, held: water.held.y });
  check('水中：Space で水面へ戻り、跳び出さない', near(water.atTopHeld.h.z, water.atTopHeld.h.base) && !water.atTopHeld.h.airborne && near(water.up.y, water.start.y), {
    start: water.start.y,
    atTopHeld: water.atTopHeld.y,
    up: water.up.y,
  });
  check('浮き上がると海面は表だけに戻る', water.up.side === 0, { side: water.up.side });

  // 視点を離れて入り直すと、水面の立った高さから
  await p.keyboard.down('ControlLeft');
  await until(p, () => window.__cgView.pov().camera.y < window.__cgView.manual().height.sea - 1);
  await p.keyboard.up('ControlLeft');
  await p.click('#view-presets [data-preset="world"]');
  await frames(p);
  const sideOut = await seaSide(p);
  await enterPov(p, id);
  const re = { h: (await manual(p)).height, y: (await pov(p)).camera.y };
  check('水中で視点を離れる：海面は表だけに戻る', sideOut === 0, { sideOut });
  check('視点に入り直すと水面の高さから', !re.h.submerged && near(re.h.z, re.h.base) && near(re.h.eyeM, 1.6) && near(re.y, water.start.y), re);
  await p.close();
}

/* ─────────── 世界の状態ハッシュ ─────────── */

const BEATS_A = 20;
const BEATS_B = 10;

/** mode: 'none'（手動操作なし）・'idle'（手動操作でキーなし）・'keys'（陸と水で Space・Ctrl） */
async function fingerprint(browser, mode, grid) {
  const { p, id } = await setup(browser);
  const r = { mode, pairs: [] };
  log(`fingerprint ${mode}: setup 完了`);
  const hash = () => p.evaluate(HASH_IN_PAGE);
  const around = async (label, fn) => {
    const before = await hash();
    await fn();
    const after = await hash();
    r.pairs.push({ label, before: before.hash, after: after.hash, ticks: [before.tick, after.tick] });
  };
  if (mode !== 'none') {
    await p.click('#btn-manual');
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await wait(300);
  }
  if (mode === 'keys') await around('陸', () => landKeys(p));
  await stepBeats(p, BEATS_A);
  await wait(500);
  r.a = await hash();
  if (mode !== 'none') {
    await placeInSea(p, id, grid);
    r.depthM = await p.evaluate(() => {
      const h = window.__cgView.manual().height;
      return h.sea - h.ground;
    });
    if (mode === 'keys') await around('水', () => waterKeys(p));
    await stepBeats(p, BEATS_B);
    await wait(500);
    r.b = await hash();
    r.alive = (await manual(p)).id === id;
  }
  await p.close();
  return r;
}

(async () => {
  const grid = groundGrid();
  const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
  let browser = null;
  const stopPreview = () => {
    try {
      process.kill(-preview.pid);
    } catch {
      /* 既に終わっている */
    }
  };
  // 途中で止められても、こちらで起こした preview は残さない
  for (const s of ['SIGINT', 'SIGTERM'])
    process.once(s, () => {
      stopPreview();
      process.exit(1);
    });
  try {
    for (let i = 0; ; i++) {
      if (preview.exitCode !== null) throw new Error(`vite preview が終了した（ポート ${PORT}）`);
      if (await fetch(URL).then((r) => r.ok, () => false)) break;
      if (i > 600) throw new Error('vite preview が応答しない');
      await wait(200);
    }
    browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
    await flow(browser, grid);
    const none = await fingerprint(browser, 'none', grid);
    const idle = await fingerprint(browser, 'idle', grid);
    const keys = await fingerprint(browser, 'keys', grid);
    info.fingerprint = { none, idle, keys };
    check('手動操作でキーなしと、Space・Ctrl ありで状態が同じ（陸の後）', idle.a.hash === keys.a.hash && idle.a.tick === keys.a.tick, { idle: idle.a, keys: keys.a });
    check('手動操作でキーなしと、Space・Ctrl ありで状態が同じ（水の後）', idle.b.hash === keys.b.hash && idle.b.tick === keys.b.tick && idle.alive && keys.alive, { idle: idle.b, keys: keys.b });
    for (const q of keys.pairs) check(`上下のキーの直前と直後で状態が同じ（${q.label}。拍は進めない）`, q.before === q.after && q.ticks[0] === q.ticks[1], q);
    info.noneVsIdle = { same: none.a.hash === idle.a.hash, none: none.a, idle: idle.a };
    console.log(`INFO 手動操作なしと手動操作（キーなし）の状態: ${info.noneVsIdle.same ? '同じ' : '違う'} ${JSON.stringify(info.noneVsIdle)}`);
    check('画面のエラーがない', errors.length === 0, errors);
  } catch (e) {
    check('確認が最後まで走る', false, String(e && e.stack ? e.stack : e));
  } finally {
    if (browser) await browser.close();
    stopPreview();
  }
  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(join(outDir, 'manualHeightCheck.json'), JSON.stringify({ seed: SEED, seconds: Math.round((Date.now() - t0) / 1000), passed: results.length - failed, failed, results, info }, null, 1));
  console.log(`${results.length - failed} PASS / ${failed} FAIL（${Math.round((Date.now() - t0) / 1000)} 秒）`);
  process.exit(failed === 0 ? 0 : 1);
})();
