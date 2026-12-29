/**
 * 手動操作の上下（しゃがむ・跳ぶ・潜る・浮く）の画面での確認
 *
 * ビルド済みの dist を vite preview で開き、Playwright（Chromium・swiftshader）で実際のキーを押し、画面の上下ボタンへ
 * CDP で本物のタッチを送って確かめる。水の中の色（uniform と画素）・雨の筋と月・ボタンの置き場所も見る。
 * 世界の状態ハッシュで、上下の操作が世界に書かないことも見る。
 *
 * 使い方: npx vite build && node scripts/inspection/manualHeightCheck.cjs <出力ディレクトリ> [部分]（失敗があれば終了コード 1）
 * 部分は flow・layout・none・idle・keys のどれか。省くと全部（layout は flow の中で見る）。部分ごとに出力先とポート
 * （環境変数 MANUAL_CHECK_PORT。既定は 4197）を分ければ同時に走らせられる。状態ハッシュの比べは、比べる 2 つを走らせた時だけする
 */
const { spawn, spawnSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('./hashInPage.cjs');

const outDir = resolve(process.argv[2] || 'reports/manual-height');
mkdirSync(outDir, { recursive: true });
const PORT = Number(process.env.MANUAL_CHECK_PORT || 4197);
const URL = `http://localhost:${PORT}/`;
const SEED = 1598;
const PARTS = ['flow', 'layout', 'none', 'idle', 'keys'];
const PART = process.argv[3] || null;
if (PART !== null && !PARTS.includes(PART)) {
  console.error(`部分は ${PARTS.join('・')} のどれか: ${PART}`);
  process.exit(2);
}
/** layout で見る画面の大きさを絞る（例 667x375,800x360。省くと全部）。分けて同時に走らせるため */
const SIZES = process.env.MANUAL_CHECK_SIZES?.split(',') ?? null;
const wanted = ([width, height]) => SIZES === null || SIZES.includes(`${width}x${height}`);
/** ソフトウェア描画は 1 コマに数秒かかることがある。待ちは時間ではなくコマと状態で決め、上限は長く取る */
const LONG = 600000;
/** 投入する拍と、その後に進める拍 */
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

/** 描く範囲（homeland()）の左上（ページの外でシードの地理から求める） */
function homeCorner() {
  const r = spawnSync('npx', ['tsx', '-e', `import('./src/models/Geography.ts').then((m) => { m.useGeography(${SEED}); console.log(JSON.stringify(m.homeland())); })`], { encoding: 'utf8' });
  return JSON.parse(r.stdout.trim().split('\n').pop());
}

const errors = [];
const t0 = Date.now();
const log = (m) => console.log(`... ${Math.round((Date.now() - t0) / 1000)} 秒 ${m}`);
async function openPage(browser, hasTouch = true) {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 }, hasTouch });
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

/** 描く範囲の中の陸にいる民のうち、範囲の端からいちばん遠い人を選ぶ（投入は選んだ人の所になる。範囲の外の人には視点で入れない） */
const pickInside = (p) =>
  p.evaluate(([h, g]) => {
    const s = window.__cgInspect.state();
    const t = s.space.terrain;
    const edge = (a) => Math.min(a.x - h.x, h.x + 1 - a.x, a.y - h.y, h.y + 1 - a.y);
    const land = (a) => t.height[Math.floor(a.y * g.perY) * g.cols + Math.floor(a.x * g.perX)] > t.seaLevel + 1;
    const c = s.agents.filter((a) => edge(a) > 0 && land(a)).sort((a, b) => edge(b) - edge(a))[0];
    if (!c) throw new Error('描く範囲の中の陸に民がいない');
    s.selectedId = c.id;
    return { id: c.id, species: c.species, x: c.x, y: c.y, edge: edge(c) };
  }, [homeCorner(), groundGrid()]);

/** 世界を作り、100 拍で描く範囲の中に 2 人を投入して 60 拍進め、3D の 1 人目の視点に入る */
async function setup(browser, hasTouch = true) {
  const p = await openPage(browser, hasTouch);
  await p.fill('#seed-input', String(SEED));
  await p.click('#btn-reset');
  if ((await p.textContent('#btn-reset')).includes('本当に')) await p.click('#btn-reset');
  await wait(300);
  await stepBeats(p, INSERT_BEAT);
  info.picked = await pickInside(p);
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

/** 描く窓の中の深い海へ対象を立たせ、3D の視点へ戻る（「地図で置く」は 2026-12-29 から離れた所へ置けないので、検査が座標を直接置く） */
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
  await p.evaluate(([fx, fy, who]) => {
    const w = window.__cgView.toWorld2d(fx, fy);
    const a = window.__cgInspect.state().agents.find((x) => x.id === who);
    a.x = w.x;
    a.y = w.y;
  }, [spot.fx, spot.fy, id]);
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

/**
 * 画面へ本物のタッチを送る。指は番号で分ける。down(指, 要素) で置き、move で動かし、up で離す。
 * cancel はすべての指を取り消す（pointercancel になる）
 */
async function touches(p) {
  const cdp = await p.context().newCDPSession(p);
  const active = new Map();
  const send = (type, points = [...active.values()]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const center = async (sel) => {
    const b = await p.locator(sel).boundingBox();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  return {
    // point を渡すと、要素の中心ではなくその座標に置く
    async down(finger, sel, point) {
      active.set(finger, { ...(point ?? (await center(sel))), id: finger });
      await send('touchStart');
    },
    async move(finger, dx, dy) {
      const t = active.get(finger);
      active.set(finger, { ...t, x: t.x + dx, y: t.y + dy });
      await send('touchMove');
    },
    async up(finger) {
      // 離す指だけを touchEnd に載せる（touchMove から外すだけでは離れない）
      const t = active.get(finger);
      active.delete(finger);
      await send('touchEnd', [t]);
    },
    async cancel() {
      active.clear();
      await send('touchCancel', []);
    },
  };
}
const keyCtl = (p, code) => ({ on: () => p.keyboard.down(code), off: () => p.keyboard.up(code) });
const touchCtl = (t, sel) => ({ on: () => t.down(1, sel), off: () => t.up(1) });
const vertical = async (p) => (await manual(p)).vertical;
const isOn = (p, sel) => p.evaluate((s) => document.querySelector(s).classList.contains('is-on'), sel);
const waterU = (p) => p.evaluate(() => window.__cgView.renderer().shared.uUnder.value);

/** 水の中の下の操作（潜る。はじめは Ctrl）と上の操作（浮く。はじめは Space）。between は潜ったままの間に行う */
async function waterKeys(p, between, down = keyCtl(p, 'ControlLeft'), up_ = keyCtl(p, 'Space')) {
  const start = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p), under: await waterU(p) };
  await down.on();
  await until(p, () => {
    const h = window.__cgView.manual().height;
    return window.__cgView.pov().camera.y < h.sea - 1.5;
  });
  await down.off();
  await frames(p);
  const dived = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p), under: await waterU(p) };
  await frames(p, 4);
  const held = { h: (await manual(p)).height, y: (await pov(p)).camera.y };
  if (between) await between();
  await up_.on();
  await until(p, () => !window.__cgView.manual().height.submerged);
  await frames(p, 3);
  const atTopHeld = { h: (await manual(p)).height, y: (await pov(p)).camera.y };
  await up_.off();
  await frames(p);
  const up = { h: (await manual(p)).height, y: (await pov(p)).camera.y, side: await seaSide(p), under: await waterU(p) };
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

/** 画の色の平均（R・G・B） */
const meanRgb = (p, url) =>
  p.evaluate(async (s) => {
    const img = new Image();
    img.src = s;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const x = g.getImageData(0, 0, c.width, c.height).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < x.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += x[i + k];
    return sum.map((v) => Math.round((v / (x.length / 4)) * 10) / 10);
  }, url);
const bluish = ([r, g, b]) => g > r * 1.3 && b > r * 1.3 && g - r > 15 && b - r > 15;

/** C キー（Ctrl と同じ）：陸のしゃがみ・修飾キーを伴う C・文字入力中・閉じる前の確認 */
async function cKey(p) {
  const unload = () => p.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await p.keyboard.down('KeyC');
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await frames(p);
  const low = (await pov(p)).eyeHeightM;
  const asked = await unload();
  await p.keyboard.up('KeyC');
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  check('陸：C でもしゃがみ、離すと立つ', near(low, 1.0) && near((await manual(p)).height.eyeM, 1.6), { low });
  check('C を押している間は閉じる前の確認を出さない', asked === false, { asked });

  // 修飾キーを伴う C（コピーなど）は受けず、既定の動作も止めない
  const mods = [];
  for (const mod of ['ctrlKey', 'metaKey', 'altKey']) {
    mods.push(
      await p.evaluate((m) => {
        const passed = window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', [m]: true, cancelable: true }));
        const down = window.__cgView.manual().vertical.down;
        window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyC', key: 'c' }));
        return { m, passed, down };
      }, mod)
    );
  }
  // 実際のキーでも：Ctrl を押したまま C を押し、Ctrl だけ離すと下の入力は残らない
  await p.keyboard.down('ControlLeft');
  await p.keyboard.down('KeyC');
  await p.keyboard.up('ControlLeft');
  await frames(p);
  const afterCtrl = (await vertical(p)).down;
  await p.keyboard.up('KeyC');
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  check('Ctrl・Meta・Alt を伴う C は受けない', mods.every((x) => x.passed && !x.down) && afterCtrl === false, { mods, afterCtrl });

  await p.focus('#seed-input');
  await p.keyboard.down('KeyC');
  await frames(p, 3);
  const typing = { down: (await vertical(p)).down, crouch: (await manual(p)).height.crouch };
  await p.keyboard.up('KeyC');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  check('文字入力中は C を受けない', !typing.down && typing.crouch === 0, typing);
}

/** 陸のタッチの上下ボタン（本物のタッチ）。stick が false なら水平に動かすスティックの項目を省く（状態のハッシュ用） */
async function landTouch(p, t, stick = true) {
  const UP = '#btn-manual-up';
  const DOWN = '#btn-manual-down';
  // 直前の操作でしゃがみから立った分がカメラに届くのを待つ
  await frames(p);
  const base = (await pov(p)).camera.y;
  const tap = await record(
    p,
    async () => {
      await t.down(1, UP);
      await t.up(1);
      await frames(p, 2);
    },
    landed(p)
  );
  const rise = Math.max(...tap.map((s) => s.y)) - base;
  // 着地の高さは、水平に動かす前に比べる
  const back = near((await pov(p)).camera.y, base);
  await t.down(1, DOWN);
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await frames(p);
  const low = { eye: (await pov(p)).eyeHeightM, on: await isOn(p, DOWN) };
  await t.up(1);
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  const after = { eye: (await manual(p)).height.eyeM, on: await isOn(p, DOWN) };

  // スティックと下ボタンを別の指で同時に。スティックの指を離しても下は続く
  let both = null;
  let stickUp = null;
  if (stick) {
    const l0 = (await manual(p)).log;
    await t.down(1, '#manual-stick');
    await t.move(1, 0, -40);
    await t.down(2, DOWN);
    await until(p, (s) => window.__cgView.manual().log.seconds > s + 0.3 && window.__cgView.manual().height.crouch === 1, l0.seconds);
    both = { intent: (await manual(p)).intent, v: await vertical(p), meters: (await manual(p)).log.meters - l0.meters };
    await t.up(1);
    await frames(p);
    stickUp = { intent: (await manual(p)).intent, v: await vertical(p) };
    await t.up(2);
    await until(p, () => window.__cgView.manual().height.crouch === 0);
  }

  // ボタンとキー：片方を離しても、もう片方の方向は続く
  await t.down(1, DOWN);
  await p.keyboard.down('KeyC');
  await t.up(1);
  await frames(p);
  const keyLeft = (await vertical(p)).down;
  await t.down(1, DOWN);
  await p.keyboard.up('KeyC');
  await frames(p);
  const padLeft = (await vertical(p)).down;
  await t.up(1);
  await frames(p);
  const none = (await vertical(p)).down;
  await until(p, () => window.__cgView.manual().height.crouch === 0);

  // 取り消し（pointercancel）と画面から離れた時は解ける
  await t.down(1, DOWN);
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await t.cancel();
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  const canceled = { v: await vertical(p), on: await isOn(p, DOWN) };
  await t.down(1, DOWN);
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await until(p, () => window.__cgView.manual().height.crouch === 0);
  const blurred = { v: await vertical(p), on: await isOn(p, DOWN) };
  await t.cancel();
  return { rise, air: tap.some((s) => s.air), back, low, after, both, stickUp, keyLeft, padLeft, none, canceled, blurred };
}

/** 上下ボタン・スティック・視点プリセット・キャンバスの置き場所を画面から読む */
const readLayout = (p) =>
  p.evaluate(() => {
    const rect = (el) => {
      const b = el.getBoundingClientRect();
      return { id: el.id || el.textContent.trim().slice(0, 12), l: b.left, t: b.top, r: b.right, b: b.bottom };
    };
    const shown = (el) => el.getClientRects().length > 0;
    const mine = ['btn-manual-up', 'btn-manual-down'].map((i) => rect(document.getElementById(i)));
    const stick = rect(document.getElementById('manual-stick'));
    const box = rect(document.getElementById('world-canvas-container'));
    const others = [...document.querySelectorAll('button')].filter((b) => shown(b) && !b.classList.contains('manual-updown-btn')).map(rect);
    const presets = [...document.querySelectorAll('#view-presets > button')].filter(shown).map(rect);
    const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    const pairs = (as, bs) => as.flatMap((a) => bs.filter((b) => hit(a, b)).map((b) => [a.id, b.id]));
    const overlaps = [...pairs(mine, others), ...pairs(mine, [stick]), ...pairs(presets, [stick])];
    const within = (a) => a.l >= box.l && a.t >= box.t && a.r <= box.r && a.b <= box.b;
    return {
      up: mine[0],
      down: mine[1],
      stick,
      overlaps,
      inside: mine.every(within),
      stickInside: within(stick),
      // 文字の範囲がボタンの横幅に収まっているか
      presets: [...document.querySelectorAll('#view-presets > button')].filter(shown).map((el) => {
        const a = rect(el);
        const range = document.createRange();
        range.selectNodeContents(el);
        const text = range.getBoundingClientRect();
        return { id: a.id, inside: within(a), top: a.t, size: [Math.round((a.r - a.l) * 10) / 10, Math.round((a.b - a.t) * 10) / 10], fits: text.left >= a.l - 0.5 && text.right <= a.r + 0.5 };
      }),
      canvasW: Math.round(box.r - box.l),
      canvasH: Math.round(box.b - box.t),
      stickOverlaps: pairs([stick], others),
      coarse: matchMedia('(pointer: coarse)').matches,
      direction: getComputedStyle(document.getElementById('manual-updown')).flexDirection,
    };
  });
const size = (a) => [Math.round((a.r - a.l) * 10) / 10, Math.round((a.b - a.t) * 10) / 10];
const geometry = (name, r) => ({
  name,
  canvas: [r.canvasW, r.canvasH],
  direction: r.direction,
  up: { x: r.up.l, y: r.up.t, size: size(r.up) },
  down: { x: r.down.l, y: r.down.t, size: size(r.down) },
  stick: { x: r.stick.l, y: r.stick.t, size: size(r.stick) },
  inside: r.inside,
  stickInside: r.stickInside,
  presets: r.presets,
  overlaps: r.overlaps,
  stickOverlaps: r.stickOverlaps,
});

/** 通常の表示で：ボタンの中心と四隅の内側でボタンがいちばん上にあり、本物のタッチで ▲ は跳んで着地、▼ はしゃがんで立つ */
async function pressable(p, t, name) {
  const top = await p.evaluate(() =>
    ['btn-manual-up', 'btn-manual-down'].map((id) => {
      const el = document.getElementById(id);
      const b = el.getBoundingClientRect();
      // 角は丸い（半径 12px）ので、丸みの内側になる 6px 入った所を見る
      const d = 6;
      const points = [[b.left + b.width / 2, b.top + b.height / 2], [b.left + d, b.top + d], [b.right - d, b.top + d], [b.left + d, b.bottom - d], [b.right - d, b.bottom - d]];
      return { id, hits: points.map(([x, y]) => document.elementFromPoint(x, y)?.id ?? null) };
    })
  );
  check(`${name}：上下ボタンは中心と四隅の内側でいちばん上にある`, top.every((x) => x.hits.every((h) => h === x.id)), top);

  const wait60 = (fn) => p.waitForFunction(fn, undefined, { timeout: 60000, polling: 50 }).then(() => true, () => false);
  const ys = await record(
    p,
    async () => {
      await t.down(1, '#btn-manual-up');
      await t.up(1);
      await frames(p, 2);
    },
    landed(p)
  );
  const air = ys.some((s) => s.air);
  check(`${name}：▲ のタッチで跳んで着地する`, air && !(await manual(p)).height.airborne, { air });
  await t.down(1, '#btn-manual-down');
  const crouched = await wait60(() => window.__cgView.manual().height.crouch === 1);
  await t.up(1);
  const stood = await wait60(() => window.__cgView.manual().height.crouch === 0);
  check(`${name}：▼ のタッチでしゃがみ、離すと立つ`, crouched && stood, { crouched, stood });
}

/** 視点の切り替えボタンが 1 行に並び、文字が横にはみ出さず、すべてキャンバスの中にあるか（選んだ人へと正面も出ている状態で） */
function presetRow(name, r) {
  const ids = r.presets.map((a) => a.id);
  check(
    `${name}：視点の切り替えボタンは「選んだ人へ」「正面」も含めて 1 行に並び、文字がはみ出さず、すべてキャンバスの中にある`,
    r.coarse && r.presets.length === 5 && ids.includes('選んだ人へ') && ids.includes('btn-pov-front') && r.presets.every((a) => a.inside && a.fits && near(a.top, r.presets[0].top, 0.5)),
    { canvasW: r.canvasW, canvasH: r.canvasH, coarse: r.coarse, presets: r.presets }
  );
}

/** 正面ボタン：中心でいちばん上にあり、本物のタッチで見回した向きが基本の向きへ戻る */
async function frontTap(p, t, name) {
  await p.evaluate(() => window.__cgView.look(120, 60));
  await frames(p);
  const before = await pov(p);
  const top = await p.evaluate(() => {
    const b = document.getElementById('btn-pov-front').getBoundingClientRect();
    return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id ?? null;
  });
  await t.down(1, '#btn-pov-front');
  await t.up(1);
  const reset = await p
    .waitForFunction(() => window.__cgView.pov().lookYaw === 0 && window.__cgView.pov().lookPitch === 0, undefined, { timeout: 60000, polling: 50 })
    .then(() => true, () => false);
  check(`${name}：「正面」は中心でいちばん上にあり、タッチで基本の向きに戻る`, top === 'btn-pov-front' && before.lookYaw !== 0 && before.lookPitch !== 0 && reset, {
    top,
    before: [before.lookYaw, before.lookPitch],
    reset,
  });
}

/** 手動操作中に、中心がいちばん上にない視点の切り替えボタン（記録だけ。解除の行が前にあるので重なる所がある） */
const coveredPresets = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('#view-presets > button')]
      .filter((el) => el.getClientRects().length > 0)
      .flatMap((el) => {
        const b = el.getBoundingClientRect();
        const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return el.contains(hit) ? [] : [{ id: el.id || el.textContent.trim().slice(0, 12), hit: hit?.id || hit?.tagName || null }];
      })
  );

/** 「解除」を本物のタッチで押して手動操作が外れるのを見てから、click() で手動操作に戻す。point は押す座標（省くと中心） */
async function releaseAndRestore(p, t, id, point) {
  const wait60 = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 60000, polling: 50 }).then(() => true, () => false);
  await t.down(1, '#btn-manual', point);
  await t.up(1);
  const released = await wait60(() => window.__cgView.manual().id === null);
  await p.evaluate(() => document.getElementById('btn-manual').click());
  const restored = await wait60((i) => window.__cgView.manual().id === i && !document.getElementById('manual-updown').classList.contains('hidden'), id);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  return { released, restored };
}

/** 解除ボタン：中心でいちばん上にあり、本物のタッチで手動操作が外れる（外した後は手動操作に戻す） */
async function releaseTap(p, t, name, id) {
  const covered = await coveredPresets(p);
  const top = await p.evaluate(() => {
    const b = document.getElementById('btn-manual').getBoundingClientRect();
    return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.id ?? null;
  });
  const r = await releaseAndRestore(p, t, id);
  check(`${name}：「解除」は中心でいちばん上にあり、タッチで手動操作が外れる`, top === 'btn-manual' && r.released && r.restored, { top, ...r, coveredPresets: covered });
}

/**
 * 「全体」「集落」：プレイヤー視点の間、中心でいちばん上にあり、本物のタッチが届いて反応する。
 * 反応は、プレイヤー視点を離れてその視点に移る（moved）か、「集落」で建物がまだない時の知らせ（noTown。視点はそのまま）。
 * 押した後は、対象の一覧から click() でプレイヤー視点に戻す（手動操作は続いたまま）
 */
async function worldTownTap(p, t, name, id) {
  const wait60 = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 60000, polling: 50 }).then(() => true, () => false);
  for (const [preset, label] of [['world', '全体'], ['town', '集落']]) {
    const sel = `#view-presets > [data-preset="${preset}"]`;
    const before = await p.evaluate((s) => {
      const el = document.querySelector(s);
      const b = el.getBoundingClientRect();
      window.__pressed = [];
      document.getElementById('view-presets').addEventListener('click', (e) => window.__pressed.push(e.target.closest('[data-preset]')?.dataset.preset ?? null), { once: true, capture: true });
      return { pov: window.__cgView.pov()?.id ?? null, top: el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)) };
    }, sel);
    await t.down(1, sel);
    await t.up(1);
    const NO_TOWN = 'まだ建物がないので、集落の視点はありません';
    const responded = await wait60(([k, msg]) => window.__cgView.pov() === null || (k === 'town' && document.getElementById('ticker').textContent.includes(msg)), [preset, NO_TOWN]);
    const response = !responded ? null : (await pov(p)) === null ? 'moved' : 'noTown';
    const pressed = await p.evaluate(() => window.__pressed);
    if (response === 'moved') await p.evaluate((i) => {
      document.getElementById('btn-pov').click();
      document.querySelector(`#pov-list:not(.hidden) [data-pov-id="${i}"]`)?.click();
    }, id);
    const back = await wait60((i) => window.__cgView.pov()?.id === i && !document.getElementById('manual-updown').classList.contains('hidden'), id);
    await p.evaluate(() => document.activeElement && document.activeElement.blur());
    await frames(p);
    check(`${name}：プレイヤー視点の間、「${label}」は中心でいちばん上にあり、タッチが届いて反応する`, before.pov === id && before.top && responded && pressed.length === 1 && pressed[0] === preset && back, { ...before, response, pressed, back });
  }
}

/**
 * プレイヤー視点の外で手動操作が続いている間の「全体」「集落」：解除の行が出ていて、中心でいちばん上にあり、本物のタッチが届く。
 * 「全体」のタッチで視点を離れ、続けて「集落」「全体」をタッチする。視点の外では押しても視点の有無が変わらないので、
 * 届いたかは click の data-preset で見る。最後は click() でプレイヤー視点に戻す（手動操作は続いたまま）
 */
async function worldTownOutsidePov(p, t, name, id) {
  const wait60 = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 60000, polling: 50 }).then(() => true, () => false);
  const sel = (preset) => `#view-presets > [data-preset="${preset}"]`;
  const tap = async (preset) => {
    await t.down(1, sel(preset));
    await t.up(1);
  };
  // 押した click の処理が終わった時点（次のコマや表示の更新を待たない）の、視点の操作の表示を写し取る
  await p.evaluate(() => {
    const read = () => {
      const shown = (i) => document.getElementById(i).getClientRects().length > 0;
      return {
        pov: window.__cgView.pov()?.id ?? null,
        stopped: document.getElementById('icon-play').textContent.includes('開始'),
        tick: window.__cgInspect.state().tick,
        povText: document.getElementById('btn-pov').textContent,
        povOn: document.getElementById('btn-pov').classList.contains('is-on'),
        front: shown('btn-pov-front'),
        updown: shown('manual-updown'),
        stick: shown('manual-stick'),
        withStick: document.getElementById('view-presets').classList.contains('with-stick'),
      };
    };
    window.__leave = { before: read(), after: null };
    window.addEventListener('click', () => (window.__leave.after = read()), { once: true });
  });
  await tap('world');
  const left = await wait60(() => window.__cgView.pov() === null && window.__leave.after !== null);
  const leave = await p.evaluate(() => window.__leave);
  const { before: b0, after: a0 } = leave;
  check(
    `${name}：停止中に「全体」を押した直後、離れた視点の操作（プレイヤー視点の番号・正面・▲▼・スティック）が残らない`,
    left && b0.stopped && b0.pov === id && b0.povOn && b0.front && b0.updown && b0.stick && a0 && a0.pov === null && a0.tick === b0.tick && a0.povText === 'プレイヤー視点' && !a0.povOn && !a0.front && !a0.updown && !a0.stick && !a0.withStick,
    leave
  );
  // 離れた直後と、別の操作で表示を更新した後の両方で見る（どちらも視点の外の表示のはず）。
  // 更新は表示フィルターの開け閉めで起こす（世界の状態は変えない）
  for (const synced of [false, true]) {
    if (synced)
      await p.evaluate(() => {
        document.getElementById('btn-filter').click();
        document.getElementById('btn-filter').click();
      });
    await frames(p);
    await p.screenshot({ path: join(outDir, `outside-${synced ? 'synced' : 'just-left'}-${name}.png`) });
    const covered = await coveredPresets(p);
    for (const [preset, label] of [['town', '集落'], ['world', '全体']]) {
      const before = await p.evaluate((s) => {
        const el = document.querySelector(s);
        const b = el.getBoundingClientRect();
        window.__pressed = [];
        document.getElementById('view-presets').addEventListener('click', (e) => window.__pressed.push(e.target.closest('[data-preset]')?.dataset.preset ?? null), { once: true, capture: true });
        return {
          pov: window.__cgView.pov()?.id ?? null,
          manual: window.__cgView.manual().id,
          shownAsPov: document.getElementById('btn-pov').classList.contains('is-on') || document.getElementById('view-presets').classList.contains('with-stick'),
          bar: document.getElementById('manual-bar').getClientRects().length > 0,
          rect: [b.left, b.top, b.width, b.height],
          top: el.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)),
        };
      }, sel(preset));
      await tap(preset);
      const reached = await wait60((k) => window.__pressed.length === 1 && window.__pressed[0] === k, preset);
      await frames(p);
      const still = (await manual(p)).id === id;
      check(`${name}：プレイヤー視点の外で手動操作中（${synced ? '表示の更新後' : '離れた直後'}）、「${label}」は中心でいちばん上にあり、タッチが届く`, left && !before.shownAsPov && before.pov === null && before.manual === id && before.bar && before.top && reached && still, { ...before, reached, still, coveredPresets: covered });
    }
  }
  await p.evaluate((i) => {
    document.getElementById('btn-pov').click();
    document.querySelector(`#pov-list:not(.hidden) [data-pov-id="${i}"]`)?.click();
  }, id);
  const back = await wait60((i) => window.__cgView.pov()?.id === i && !document.getElementById('manual-updown').classList.contains('hidden'), id);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await frames(p);
  check(`${name}：プレイヤー視点に戻る`, back);
}

/**
 * スマホの縦と横（通常の表示と最大化）：上下ボタンは 2 つともキャンバスの中にあり、スティック・視点プリセット・他のボタンと
 * 重ならない。縦はスティックの左に縦 2 段（上下がスティックと揃う）、横はスティックの左に横 1 列（下がスティックと揃う）。
 * 横の通常の表示ではスティックがキャンバスの上で切れる（上下ボタンより前からある）ので、スティックが中かは info に残すだけ。
 * スティックと右の列の重なりも同じく info に残す。通常の表示では実際に押せるかも見る。
 * 通常の表示の 844x390・667x375・800x360 は、視点の切り替えボタンが 1 行でキャンバスの中にあることも見る。
 * 低い 667x375・800x360 は上下ボタンの押しやすさと重なりも見て、「正面」も押す。800x360 は上下ボタンの高さが 25px であることも見る。
 * 通常の表示の 844x390・667x375・800x360 は、「解除」が中心でいちばん上にあってタッチで外れること（外した後は手動操作に戻す）と、
 * プレイヤー視点の間と、視点の外で手動操作が続く間に「全体」「集落」がタッチで押せること（押した後は視点に戻す）も見る。568x320・932x430 は記録だけする
 */
async function layout(p) {
  const small = p.viewportSize();
  const { id } = await manual(p);
  const maximize = () => p.evaluate(() => document.getElementById('btn-maximize').click());
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height });
    await frames(p, 3);
  };
  const t = await touches(p);
  const rows = [];
  for (const max of [false, true]) {
    if (max) await maximize();
    for (const [width, height] of [[390, 844], [844, 390]].filter(wanted)) {
      await resize(width, height);
      const r = await readLayout(p);
      const name = `${width}x${height}${max ? '-max' : ''}`;
      await p.screenshot({ path: join(outDir, `layout-${name}.png`) });
      rows.push(geometry(name, r));
      const is48 = (a) => size(a).every((v) => near(v, 48, 0.5));
      const placed =
        width < height
          ? near(r.up.l, r.down.l, 0.5) && r.up.b <= r.down.t && near(r.up.t, r.stick.t, 0.5) && near(r.down.b, r.stick.b, 0.5) && r.up.r <= r.stick.l
          : near(r.up.t, r.down.t, 0.5) && near(r.up.b, r.down.b, 0.5) && r.up.r <= r.down.l && r.down.r <= r.stick.l && near(r.down.b, r.stick.b, 0.5);
      check(
        `${name}：上下ボタンは 48px で${width < height ? '縦 2 段' : '横 1 列'}にスティックの左に揃い、キャンバスの中にあって、ボタン・スティック・プリセットと重ならない`,
        r.coarse && r.overlaps.length === 0 && r.inside && is48(r.up) && is48(r.down) && placed,
        { up: size(r.up), down: size(r.down), canvasH: r.canvasH, inside: r.inside, coarse: r.coarse, overlaps: r.overlaps }
      );
      if (!max) {
        if (width > height) presetRow(name, r);
        await pressable(p, t, name);
        if (width === 844) {
          await releaseTap(p, t, name, id);
          await worldTownTap(p, t, name, id);
          await worldTownOutsidePov(p, t, name, id);
        }
      }
    }
    if (!max)
      for (const [width, height, checked] of [[667, 375, true], [800, 360, true], [568, 320, false], [932, 430, false]].filter(wanted)) {
        await resize(width, height);
        const r = await readLayout(p);
        const g = geometry(`${width}x${height}`, r);
        await p.screenshot({ path: join(outDir, `layout-${g.name}.png`) });
        rows.push(g);
        console.log(`INFO ${g.name} ${JSON.stringify(g)}`);
        if (!checked) continue;
        presetRow(g.name, r);
        check(`${g.name}：上下ボタンはキャンバスの中にあり、ボタン・スティック・プリセットと重ならない`, r.inside && r.overlaps.length === 0, { up: size(r.up), down: size(r.down), inside: r.inside, overlaps: r.overlaps });
        await pressable(p, t, g.name);
        await frontTap(p, t, g.name);
        await releaseTap(p, t, g.name, id);
        await worldTownTap(p, t, g.name, id);
        await worldTownOutsidePov(p, t, g.name, id);
        if (width === 800) check(`${g.name}：上下ボタンの高さは 25px`, [r.up, r.down].every((a) => near(a.b - a.t, 25, 1)), { up: size(r.up), down: size(r.down) });
      }
  }
  await maximize();
  await p.setViewportSize(small);
  await frames(p, 2);
  return rows;
}

/** マウスの PC（タッチなし）は、横長でも pointer: coarse でなく、上下ボタンは縦 2 段のまま */
async function pcLayout(browser) {
  const sizes = [[1280, 800], [844, 390]].filter(wanted);
  if (sizes.length === 0) return [];
  const { p, id } = await setup(browser, false);
  await p.click('#btn-manual');
  await until(p, (i) => window.__cgView.manual().id === i && !document.getElementById('manual-updown').classList.contains('hidden'), id);
  const rows = [];
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await frames(p, 3);
    const r = await readLayout(p);
    const name = `pc-${width}x${height}`;
    await p.screenshot({ path: join(outDir, `layout-${name}.png`) });
    rows.push(geometry(name, r));
    check(`${name}：pointer: coarse でなく、上下ボタンは縦 2 段`, !r.coarse && r.direction === 'column' && r.up.b <= r.down.t && near(r.up.l, r.down.l, 0.5), {
      coarse: r.coarse,
      direction: r.direction,
      up: size(r.up),
      down: size(r.down),
    });
  }
  await p.close();
  return rows;
}

/** 置き場所だけを見る部分（flow の中で見る分と同じ） */
async function layoutOnly(browser) {
  const { p, id } = await setup(browser);
  await p.click('#btn-manual');
  await until(p, (i) => window.__cgView.manual().id === i && !document.getElementById('manual-updown').classList.contains('hidden'), id);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  log('layout: setup 完了');
  info.layout = await layout(p);
  await p.close();
  info.pcLayout = await pcLayout(browser);
}

/**
 * 水の中の雨の筋と月、潮を隠した時の水の色。場面の写しを嵐・月ありにして空と海に渡す（世界の状態は変えない）。
 * 目が水の中の時に呼ぶ
 */
async function rainAndMoon(p) {
  const apply = (tide) =>
    p.evaluate((t) => {
      const r = window.__cgView.renderer();
      const s = r.data.scene;
      const stormy = { ...s, fields: { ...s.fields, storm: s.fields.storm.map(() => 1) }, sky: { ...s.sky, moonAltitude: 40 } };
      r.sky.apply(stormy, r.sizeM, { night: true, tide: t, mist: true });
    }, tide);
  const read = () =>
    p.evaluate(() => {
      const r = window.__cgView.renderer();
      return { rain: r.sky.rain.visible, moon: r.sky.moon.visible, under: r.shared.uUnder.value };
    });
  await apply(true);
  const applied = await read();
  await frames(p, 2);
  const under = await read();
  await apply(false);
  await frames(p, 2);
  const noTide = await read();
  await apply(true);
  await frames(p, 2);
  return { applied, under, noTide };
}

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

  await cKey(p);
  const t = await touches(p);
  const tl = await landTouch(p, t);
  info.landTouch = tl;
  log('flow: 陸の C とタッチ');
  check('陸：上ボタンのタッチで跳んで戻る', tl.air && tl.rise > 0.3 && tl.rise <= 1 + 1e-6 && tl.back, { riseM: tl.rise, air: tl.air, back: tl.back });
  check('陸：下ボタンのタッチでしゃがみ、離すと立つ', near(tl.low.eye, 1.0) && tl.low.on && near(tl.after.eye, 1.6) && !tl.after.on, { low: tl.low, after: tl.after });
  check('スティックと下ボタンを 2 本の指で同時に使え、片方を離しても他方は続く', tl.both.intent.f > 0.9 && tl.both.v.down && tl.both.meters > 0.2 && tl.stickUp.intent.f === 0 && tl.stickUp.v.down, { both: tl.both, stickUp: tl.stickUp });
  check('ボタンとキーの片方を離しても、もう片方の下の入力は続く', tl.keyLeft && tl.padLeft && !tl.none, { keyLeft: tl.keyLeft, padLeft: tl.padLeft, none: tl.none });
  check('pointercancel でボタンが解ける', !tl.canceled.v.down && !tl.canceled.on, tl.canceled);
  check('画面から離れるとボタンが解ける', !tl.blurred.v.down && !tl.blurred.on, tl.blurred);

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

  info.layout = await layout(p);
  info.pcLayout = await pcLayout(browser);
  log('flow: 置き場所');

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

    const inWater = await grab(p);
    savePng('underwater.png', inWater);
    info.underColor = { front: await meanRgb(p, inWater) };
    check('水中：画が水色に寄る（青・緑が赤より明らかに大きい）', bluish(info.underColor.front), info.underColor);
    const rm = await rainAndMoon(p);
    info.rainMoon = { under: rm };
    check('水中：雨の筋と月は隠れる', !rm.applied.rain && !rm.applied.moon && !rm.under.rain && !rm.under.moon && rm.under.under === 1, { applied: rm.applied, under: rm.under });
    check('水中でも潮を隠していれば水の色を付けない（雨と月は元の条件）', rm.noTide.under === 0 && rm.noTide.rain && rm.noTide.moon, rm.noTide);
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
    const down = await grab(p);
    savePng('underwater-down.png', down);
    info.underColor.down = await meanRgb(p, down);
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
  check('水の色の uniform は水の中の時だけ入り、浮いたら戻る', water.start.under === 0 && water.dived.under === 1 && water.up.under === 0, { start: water.start.under, dived: water.dived.under, up: water.up.under });

  // 水の上では雨の筋と月は元の条件で出る
  const dry = await p.evaluate(() => {
    const sky = window.__cgView.renderer().sky;
    return { rain: sky.rain.visible === sky.rainOn, moon: sky.moon.visible === sky.moonOn };
  });
  check('浮き上がると雨の筋と月は元の表示条件に戻る', dry.rain && dry.moon, dry);

  for (const [name, down, up] of [
    ['C キー', keyCtl(p, 'KeyC'), keyCtl(p, 'Space')],
    ['タッチの上下ボタン', touchCtl(t, '#btn-manual-down'), touchCtl(t, '#btn-manual-up')],
  ]) {
    const w = await waterKeys(p, null, down, up);
    check(
      `水中：${name}で潜り、深さを保ち、水面へ戻る`,
      w.dived.h.submerged && w.dived.y < w.dived.h.sea && near(w.held.y, w.dived.y) && !w.up.h.submerged && near(w.up.y, w.start.y),
      { eyeBelowSeaM: w.dived.h.sea - w.dived.y, up: w.up.y, start: w.start.y }
    );
  }
  log('flow: 水の C とタッチ');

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

/** C でしゃがんで立つ（状態のハッシュ用） */
async function cKeyOnly(p) {
  await p.keyboard.down('KeyC');
  await until(p, () => window.__cgView.manual().height.crouch === 1);
  await p.keyboard.up('KeyC');
  await until(p, () => window.__cgView.manual().height.crouch === 0);
}

/** mode: 'none'（手動操作なし）・'idle'（手動操作でキーなし）・'keys'（陸と水で Space・Ctrl・C・上下ボタン） */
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
  const t = await touches(p);
  if (mode === 'keys') {
    await around('陸', () => landKeys(p));
    await around('陸の C', () => cKeyOnly(p));
    await around('陸のタッチ', () => landTouch(p, t, false));
  }
  await stepBeats(p, BEATS_A);
  await wait(500);
  r.a = await hash();
  if (mode !== 'none') {
    await placeInSea(p, id, grid);
    r.depthM = await p.evaluate(() => {
      const h = window.__cgView.manual().height;
      return h.sea - h.ground;
    });
    if (mode === 'keys') {
      await around('水', () => waterKeys(p));
      await around('水の C', () => waterKeys(p, null, keyCtl(p, 'KeyC')));
      await around('水のタッチ', () => waterKeys(p, null, touchCtl(t, '#btn-manual-down'), touchCtl(t, '#btn-manual-up')));
    }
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
    if (PART === null || PART === 'flow') await flow(browser, grid);
    if (PART === 'layout') await layoutOnly(browser);
    const run = {};
    for (const mode of ['none', 'idle', 'keys']) if (PART === null || PART === mode) run[mode] = await fingerprint(browser, mode, grid);
    const { none, idle, keys } = run;
    if (Object.keys(run).length > 0) info.fingerprint = run;
    if (idle && keys) {
      check('手動操作でキーなしと、Space・Ctrl・C・上下ボタンありで状態が同じ（陸の後）', idle.a.hash === keys.a.hash && idle.a.tick === keys.a.tick, { idle: idle.a, keys: keys.a });
      check('手動操作でキーなしと、Space・Ctrl・C・上下ボタンありで状態が同じ（水の後）', idle.b.hash === keys.b.hash && idle.b.tick === keys.b.tick && idle.alive && keys.alive, { idle: idle.b, keys: keys.b });
    }
    if (keys) for (const q of keys.pairs) check(`上下の操作の直前と直後で状態が同じ（${q.label}。拍は進めない）`, q.before === q.after && q.ticks[0] === q.ticks[1], q);
    if (none && idle) {
      info.noneVsIdle = { same: none.a.hash === idle.a.hash, none: none.a, idle: idle.a };
      console.log(`INFO 手動操作なしと手動操作（キーなし）の状態: ${info.noneVsIdle.same ? '同じ' : '違う'} ${JSON.stringify(info.noneVsIdle)}`);
    }
    check('画面のエラーがない', errors.length === 0, errors);
  } catch (e) {
    check('確認が最後まで走る', false, String(e && e.stack ? e.stack : e));
  } finally {
    if (browser) await browser.close();
    stopPreview();
  }
  const failed = results.filter((r) => !r.ok).length;
  writeFileSync(join(outDir, 'manualHeightCheck.json'), JSON.stringify({ seed: SEED, part: PART ?? 'all', seconds: Math.round((Date.now() - t0) / 1000), passed: results.length - failed, failed, results, info }, null, 1));
  console.log(`${results.length - failed} PASS / ${failed} FAIL（${Math.round((Date.now() - t0) / 1000)} 秒）`);
  process.exit(failed === 0 ? 0 : 1);
})();
