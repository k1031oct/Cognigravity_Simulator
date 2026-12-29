/**
 * プレイヤーの手動確認モードとスクリーンショットの確認（docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md）
 *
 * ビルド済みの dist を vite preview で開き、Playwright（Chromium・swiftshader）で確かめて reports/ に数字と確認結果だけを書く。評価はしない。
 * Electron の Screenshots/ への保存は、Playwright の _electron で electron/main.cjs を起動して確かめる。
 * 4 シード × 8,000 Tick の状態ハッシュは manualParity.mjs の JSON（変更前・変更後）を読む。
 *
 * 使い方: pnpm run build && node scripts/inspection/manualCheck.cjs <変更前の parity JSON> <変更後の parity JSON> <変更前のコミット>
 */
const { spawn, spawnSync, execSync } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync, existsSync, statSync, readdirSync, rmSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium, _electron } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('./hashInPage.cjs');

const SPEC = 'docs/player-manual-inspection-and-screenshot-spec-2026-12-13.md';
const [beforeFile = '', afterFile = '', beforeCommit = ''] = process.argv.slice(2);
const EXPECT_1598 = 'c33e0ee5782606be44a569876a8c6bd24e7da1536092b4a1d070f7586f378ff2';
const PORT = 4185;
const URL = `http://localhost:${PORT}/`;
const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 390, height: 844 };

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const short = git('rev-parse --short HEAD');
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const prefix = `${date}-${short}-manual`;
const shotDir = 'reports/screenshots';
mkdirSync(shotDir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPage(browser, vp, opts = {}) {
  const page = await browser.newPage({ viewport: vp, acceptDownloads: true, ...opts });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => !!window.__cgInspect);
  return { page, errors };
}
async function reset(p, seed) {
  await p.fill('#seed-input', String(seed));
  await p.click('#btn-reset');
  if ((await p.textContent('#btn-reset')).includes('本当に')) await p.click('#btn-reset');
  await wait(300);
}
const motionTickOf = (p) => p.evaluate(() => window.__cgInspect.state().motionTick);
/** 拍を n 回進める */
const step = stepBeats;
/** 1生活日の拍の数（src/data/ecologyAndIndustries.ts の FOOD_DAY_TICKS） */
const LIFE_DAY_BEATS = 240;
const tickOf = (p) => p.evaluate(() => window.__cgInspect.state().tick);
const agentOf = (p, id) =>
  p.evaluate((i) => {
    const a = window.__cgInspect.state().agents.find((x) => x.id === i);
    return a ? { id: a.id, x: a.x, y: a.y, task: a.task ? a.task.kind : null, trip: a.trip ? true : false, vx: a.vx, vy: a.vy } : null;
  }, id);
const sizeM = (p) => p.evaluate(() => window.__cgInspect.state().scale.sizeM);
const manual = (p) => p.evaluate(() => window.__cgView.manual());
const pov = (p) => p.evaluate(() => window.__cgView.pov());
const statusOpen = (p) => p.evaluate(() => !document.getElementById('status-window').classList.contains('hidden'));
async function enterPov(p, k = 0) {
  await p.click('#btn-pov');
  await wait(200);
  if (await p.isVisible('#pov-list')) await p.click(`#pov-list .pov-item >> nth=${k}`);
  await wait(800);
}
async function toObserve(p) {
  for (let i = 0; i < 5; i++) {
    if ((await p.textContent('#btn-speed')).includes('観察')) return;
    await p.click('#btn-speed');
  }
}
async function toSpeed1(p) {
  for (let i = 0; i < 5; i++) {
    if ((await p.textContent('#btn-speed')).trim() === '×1') return;
    await p.click('#btn-speed');
  }
}
/** キーを押している間（wall ms）の移動 */
async function hold(p, keys, ms, id) {
  const a0 = await agentOf(p, id);
  const l0 = (await manual(p)).log;
  const c0 = (await pov(p))?.camera ?? null;
  for (const k of keys) await p.keyboard.down(k);
  const t0 = Date.now();
  await wait(ms);
  for (const k of [...keys].reverse()) await p.keyboard.up(k);
  const wall = Date.now() - t0;
  await wait(250);
  const a1 = await agentOf(p, id);
  const l1 = (await manual(p)).log;
  const c1 = (await pov(p))?.camera ?? null;
  const S = await sizeM(p);
  const dx = (a1.x - a0.x) * S;
  const dy = (a1.y - a0.y) * S;
  return {
    keys: keys.join('+'),
    wallMs: wall,
    inputS: l1.seconds - l0.seconds,
    distM: Math.hypot(dx, dy),
    loggedM: l1.meters - l0.meters,
    dirRad: Math.atan2(dy, dx),
    cam: c0 && c1 ? { dx: c1.x - c0.x, dz: c1.z - c0.z, dist: Math.hypot(c1.x - c0.x, c1.z - c0.z) } : null,
    camVsBody: c1 ? Math.hypot(c1.x - a1.x * S, c1.z - a1.y * S) : null,
  };
}
const ang = (r) => ((((r * 180) / Math.PI) % 360) + 360) % 360;
const angDiff = (a, b) => {
  let d = ((a - b) * 180) / Math.PI;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
};

/* ─────────── 既存確認の状態ハッシュ（手動操作なし） ─────────── */

async function hash1598(browser) {
  const { page, errors } = await openPage(browser, WIDE);
  await reset(page, 1598);
  await step(page, 1500);
  await page.click('#btn-pc-insert');
  await page.click('#btn-pc-insert');
  await step(page, 300);
  const h = await page.evaluate(HASH_IN_PAGE);
  await page.close();
  return { ...h, errors };
}

/* ─────────── 手動操作 ─────────── */

async function manualFlow(browser) {
  const { page: p, errors } = await openPage(browser, WIDE);
  const r = { errors };
  await reset(p, 1598);
  await step(p, 1500);
  await p.click('#btn-pc-insert');
  await p.click('#btn-pc-insert');
  const ids = await p.evaluate(() => window.__cgInspect.state().players.list.map((x) => x.agentId));
  r.ids = ids;
  await p.click('#btn-view-3d');
  await wait(5000);
  r.beforeManualBtn = await p.evaluate(() => ({ barHidden: document.getElementById('manual-bar').classList.contains('hidden') }));
  await enterPov(p, 0);
  await wait(2000);
  const id = (await pov(p)).id;
  r.target = id;
  r.before = await agentOf(p, id);
  await p.click('#btn-manual');
  await wait(300);
  r.start = { manual: await manual(p), agent: await agentOf(p, id), btn: await p.evaluate(() => ({ text: document.getElementById('btn-manual').textContent, pressed: document.getElementById('btn-manual').getAttribute('aria-pressed') })) };

  // 入力なしで拍を進める（停止中に step で1生活日。方針の行いの時刻 DAY_PHASE を必ず1回含む）
  const a0 = await agentOf(p, id);
  const t0 = await tickOf(p);
  await step(p, LIFE_DAY_BEATS);
  await wait(800);
  const a1 = await agentOf(p, id);
  r.idle = { ticks: `${t0}→${await tickOf(p)}`, dxM: (a1.x - a0.x) * (await sizeM(p)), dyM: (a1.y - a0.y) * (await sizeM(p)), task: a1.task, trip: a1.trip };

  // 停止中の移動：通常・高速（Shift）・斜め・向きを変えて
  await p.click('#btn-pov-front');
  await wait(300);
  const yaw0 = (await pov(p)).baseYaw;
  r.yaw0 = yaw0;
  r.walk = await hold(p, ['KeyW'], 2000, id);
  r.fast = await hold(p, ['Shift', 'KeyW'], 1000, id);
  r.diag = await hold(p, ['KeyW', 'KeyD'], 2000, id);
  r.back = await hold(p, ['ArrowDown'], 1000, id);
  // 「高速」ボタン
  await p.click('#btn-manual-fast');
  r.fastBtn = { pressed: await p.getAttribute('#btn-manual-fast', 'aria-pressed') };
  r.fastBtnMove = await hold(p, ['KeyW'], 1000, id);
  await p.click('#btn-manual-fast');
  // 右へ 90 度見回してから前へ
  await p.evaluate(() => window.__cgView.look(Math.PI / 2 / 0.005, 0));
  await wait(300);
  const yaw90 = (await pov(p)).baseYaw + (await pov(p)).lookYaw;
  r.turned = { yaw: yaw90, ...(await hold(p, ['KeyW'], 1500, id)) };
  await p.click('#btn-pov-front');

  // 文字入力中はキーを受けない
  const a2 = await agentOf(p, id);
  await p.focus('#seed-input');
  await p.keyboard.down('KeyW');
  await wait(800);
  await p.keyboard.up('KeyW');
  await p.fill('#seed-input', '');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  const a3 = await agentOf(p, id);
  r.typing = { distM: Math.hypot(a3.x - a2.x, a3.y - a2.y) * (await sizeM(p)) };
  // 画面から離れる（blur）と押したままの入力を解く
  await p.keyboard.down('KeyW');
  await wait(300);
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  await wait(200);
  const i0 = (await manual(p)).intent;
  const a4 = await agentOf(p, id);
  await wait(600);
  const a5 = await agentOf(p, id);
  await p.keyboard.up('KeyW');
  r.blur = { intent: i0, distAfterM: Math.hypot(a5.x - a4.x, a5.y - a4.y) * (await sizeM(p)) };

  // 仮想スティック：上へ半分・右へ端まで・右上へ端の外
  const box = await p.locator('#manual-stick').boundingBox();
  r.stickBox = box;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  r.stick = [];
  for (const [ox, oy, label] of [
    [0, -20, '上へ半分（前・強さ 0.5）'],
    [40, 0, '右へ端まで（右・強さ 1）'],
    [60, -60, '右上へ端の外（斜め・強さ 1 に収める）'],
  ]) {
    const b0 = await agentOf(p, id);
    const l0 = (await manual(p)).log;
    await p.mouse.move(cx, cy);
    await p.mouse.down();
    await p.mouse.move(cx + ox, cy + oy, { steps: 4 });
    await wait(150);
    const it = (await manual(p)).intent;
    await wait(1000);
    await p.mouse.up();
    await wait(250);
    const b1 = await agentOf(p, id);
    const l1 = (await manual(p)).log;
    const after = (await manual(p)).intent;
    const S = await sizeM(p);
    r.stick.push({ label, intent: it, strength: Math.hypot(it.f, it.r), inputS: l1.seconds - l0.seconds, distM: Math.hypot(b1.x - b0.x, b1.y - b0.y) * S, dirRad: Math.atan2(b1.y - b0.y, b1.x - b0.x), afterRelease: after, lookYaw: (await pov(p)).lookYaw });
  }

  // 観察再生中：世界は進み、手動対象は入力なしで動かず、入力でカメラがすぐ動く
  await toObserve(p);
  const o0 = { tick: await motionTickOf(p), a: await agentOf(p, id) };
  await p.click('#btn-toggle');
  await wait(5000);
  const o1 = { tick: await motionTickOf(p), a: await agentOf(p, id) };
  const cam0 = (await pov(p)).camera;
  await p.keyboard.down('KeyW');
  await wait(120);
  const cam1 = (await pov(p)).camera;
  await wait(900);
  await p.keyboard.up('KeyW');
  const o2 = { tick: await motionTickOf(p) };
  await p.click('#btn-toggle');
  await toSpeed1(p);
  const S = await sizeM(p);
  r.observe = { ticks: `${o0.tick}→${o1.tick}`, idleDistM: Math.hypot(o1.a.x - o0.a.x, o1.a.y - o0.a.y) * S, cam120ms: Math.hypot(cam1.x - cam0.x, cam1.z - cam0.z), tickWhileKey: `${o1.tick}→${o2.tick}` };

  // 3D 一人称のスクリーンショット（Web はダウンロード）
  r.shot3d = await screenshot(p, '3d-pov');

  // 2D と 3D の切り替えで手動操作が続くか・地図で置く
  await p.click('#btn-view-3d');
  await wait(800);
  r.in2d = { manual: await manual(p), bar: await p.evaluate(() => ({ hidden: document.getElementById('manual-bar').classList.contains('hidden'), text: document.getElementById('btn-manual').textContent, place: !document.getElementById('btn-manual-place').classList.contains('hidden') })) };
  await p.click('#btn-manual-place');
  r.placePressed = await p.getAttribute('#btn-manual-place', 'aria-pressed');
  const cbox = await p.locator('#world-canvas').boundingBox();
  const fx = 0.37;
  const fy = 0.52;
  const want = await p.evaluate(([a, b]) => window.__cgView.toWorld2d(a, b), [fx, fy]);
  const selBefore = await p.evaluate(() => window.__cgInspect.state().selectedId);
  await p.mouse.click(cbox.x + fx * cbox.width, cbox.y + fy * cbox.height);
  await wait(300);
  const placed = await agentOf(p, id);
  r.place = { want, got: { x: placed.x, y: placed.y }, diffM: Math.hypot(placed.x - want.x, placed.y - want.y) * S, pressedAfter: await p.getAttribute('#btn-manual-place', 'aria-pressed'), selBefore, selAfter: await p.evaluate(() => window.__cgInspect.state().selectedId) };
  // 配置待ちでない時の地図の選択（壊していないか）
  await p.mouse.click(cbox.x + 0.5 * cbox.width, cbox.y + 0.5 * cbox.height);
  r.selectAfter = await p.evaluate(() => window.__cgInspect.state().selectedId);
  // 選ぶとステータス（個体）が開くので閉じる
  r.statusOnSelect = await statusOpen(p);
  if (r.statusOnSelect) await p.click('#status-close');
  await wait(300);
  r.shot2d = await screenshot(p, '2d');
  // 3D へ戻すと同じ位置から見るか
  await p.click('#btn-view-3d');
  await wait(4000);
  await enterPov(p, ids.indexOf(id));
  await wait(1500);
  const pv = await pov(p);
  r.back3d = { povId: pv?.id, camVsPlacedM: pv ? Math.hypot(pv.camera.x - placed.x * S, pv.camera.z - placed.y * S) : null, eye: pv?.eyeHeightM };

  // 複数プレイヤーの切り替え：もう1人の視点で「手動」を押すと、前の対象は解除されて切り替わる
  const other = ids.find((x) => x !== id);
  await enterPov(p, ids.indexOf(other));
  await wait(800);
  const ob = await agentOf(p, id);
  await p.keyboard.down('KeyW');
  await wait(600);
  await p.keyboard.up('KeyW');
  const oa = await agentOf(p, id);
  r.notViewed = { distM: Math.hypot(oa.x - ob.x, oa.y - ob.y) * S, btn: await p.textContent('#btn-manual') };
  await p.click('#btn-manual');
  await wait(300);
  r.switch = { manual: (await manual(p)).id, from: id, to: other, btn: await p.textContent('#btn-manual') };

  // 解除して方針 AI へ戻る（1 生活日進めて、務めか位置が変わるか）
  await p.click('#btn-manual');
  await wait(300);
  const rel0 = await agentOf(p, other);
  r.released = { manual: (await manual(p)).id };
  await step(p, LIFE_DAY_BEATS);
  const rel1 = await agentOf(p, other);
  r.released.after = { task: rel1.task, movedM: Math.hypot(rel1.x - rel0.x, rel1.y - rel0.y) * S };

  // 対象喪失：手動にした対象を世界から外して 1拍（このページの世界は比べない）
  await enterPov(p, ids.indexOf(other));
  await p.click('#btn-manual');
  await wait(300);
  const before = (await manual(p)).id;
  await p.evaluate((i) => {
    const st = window.__cgInspect.state();
    st.agents = st.agents.filter((a) => a.id !== i);
  }, before);
  await step(p, 1);
  await wait(1500);
  r.lost = { before, after: (await manual(p)).id, bar: await p.evaluate(() => document.getElementById('manual-bar').classList.contains('hidden')) };

  // 新しい世界
  await enterPov(p, 0);
  if ((await manual(p)).id === null) await p.click('#btn-manual');
  const nw0 = (await manual(p)).id;
  await reset(p, 1598);
  await wait(800);
  r.newWorld = { before: nw0, after: (await manual(p)).id, tick: await tickOf(p) };
  await p.close();
  return r;
}

/** スクリーンショットのボタン（Web はダウンロードを受ける） */
async function screenshot(p, tag) {
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#btn-shot')]);
  const name = dl.suggestedFilename();
  const file = join(shotDir, `${prefix}-${tag}-${name}`);
  await dl.saveAs(file);
  const shot = await p.evaluate(() => window.__cgView.shot());
  const canvas = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#world-canvas-container canvas')].find((x) => x.style.display !== 'none' && x.offsetParent !== null);
    return c ? { w: c.width, h: c.height } : null;
  });
  const b64 = readFileSync(file).toString('base64');
  const pix = await p.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    let sq = 0;
    let n = 0;
    const colors = new Set();
    for (let i = 0; i < d.length; i += 4 * 97) {
      const v = (d[i] + d[i + 1] + d[i + 2]) / 3;
      sum += v;
      sq += v * v;
      n++;
      colors.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
    }
    const mean = sum / n;
    return { w: img.width, h: img.height, mean, std: Math.sqrt(Math.max(0, sq / n - mean * mean)), colors: colors.size };
  }, b64);
  return { tag, name, file, bytes: statSync(file).size, shot, canvas, pix, ticker: await p.textContent('#ticker-text') };
}

/* ─────────── 広い幅・狭い幅の配置 ─────────── */

async function layout(browser, vp, tag) {
  const { page: p, errors } = await openPage(browser, vp);
  await reset(p, 1598);
  await step(p, 1500);
  await p.click('#btn-pc-insert');
  await p.click('#btn-pc-insert');
  await p.click('#btn-view-3d');
  await wait(5000);
  await enterPov(p, 0);
  await p.click('#btn-manual');
  await p.click('#btn-manual-fast');
  await wait(1500);
  const measure = () =>
    p.evaluate(() => {
      const sel = '#overlay-buttons .overlay-btn, #manual-bar .overlay-btn, #view-presets .overlay-btn, #manual-stick';
      const items = [...document.querySelectorAll(sel)]
        .filter((el) => el.offsetParent !== null && !el.classList.contains('hidden'))
        .map((el) => {
          const b = el.getBoundingClientRect();
          return { t: el.id || el.textContent.trim(), x: b.left, y: b.top, w: Math.round(b.width), h: Math.round(b.height), in: b.left >= 0 && b.right <= window.innerWidth && b.top >= 0 && b.bottom <= window.innerHeight };
        });
      const over = [];
      for (let i = 0; i < items.length; i++)
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i];
          const b = items[j];
          if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) over.push(`${a.t}×${b.t}`);
        }
      return { scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, items, over };
    });
  const r3 = await measure();
  const f3 = `${prefix}-${tag}-3d.png`;
  await p.screenshot({ path: join(shotDir, f3) });
  await p.click('#btn-view-3d');
  await wait(800);
  const r2 = await measure();
  const f2 = `${prefix}-${tag}-2d.png`;
  await p.screenshot({ path: join(shotDir, f2) });
  await p.close();
  return { vp, r3, f3, r2, f2, errors };
}

/* ─────────── Electron の Screenshots/ ─────────── */

async function electronShot() {
  const dir = resolve('Screenshots');
  const existed = existsSync(dir) ? new Set(readdirSync(dir)) : new Set();
  const app = await _electron.launch({ executablePath: resolve('node_modules/electron/dist/electron'), args: ['--no-sandbox', resolve('electron/main.cjs')], env: { ...process.env, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } });
  try {
    const p = await app.firstWindow();
    await p.waitForFunction(() => !!window.__cgInspect, null, { timeout: 60000 });
    await stepBeats(p, 50);
    await p.click('#btn-shot');
    await wait(2000);
    const shot = await p.evaluate(() => window.__cgView.shot());
    const hasApi = await p.evaluate(() => !!(window.desktopApi && window.desktopApi.savePng));
    const added = existsSync(dir) ? readdirSync(dir).filter((f) => !existed.has(f)) : [];
    const files = added.map((f) => ({ f, bytes: statSync(join(dir, f)).size }));
    return { hasApi, shot, dir, files };
  } finally {
    await app.close();
  }
}

(async () => {
  const t0 = Date.now();
  const tsc = spawnSync('npx', ['tsc', '--noEmit'], { encoding: 'utf8', shell: true });
  const build = spawnSync('npx', ['vite', 'build'], { encoding: 'utf8', shell: true });
  const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore', detached: true });
  await wait(3000);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const res = {};
  try {
    const all = [
      ['h', hash1598],
      ['m', manualFlow],
      ['lw', (b) => layout(b, WIDE, 'wide')],
      ['ln', (b) => layout(b, NARROW, 'narrow')],
    ];
    for (const [k, fn] of all.filter(([k]) => !process.env.ONLY || process.env.ONLY === k)) {
      try {
        res[k] = await fn(browser);
      } catch (e) {
        res[k] = { failed: String(e && e.stack ? e.stack : e) };
      }
    }
  } finally {
    await browser.close();
    try {
      process.kill(-preview.pid);
    } catch {
      /* 既に終わっている */
    }
  }
  if (process.env.ONLY) {
    console.log(JSON.stringify(res[process.env.ONLY]).slice(0, 3000));
    process.exit(0);
  }
  try {
    res.e = await electronShot();
  } catch (e) {
    res.e = { failed: String(e && e.stack ? e.stack : e) };
  }

  // 変更後の parity を並行して回している時は、できるまで待つ（最大 20 分）
  for (let i = 0; afterFile && !existsSync(afterFile) && i < 240; i++) await wait(5000);
  const f1 = (v, d = 1) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));
  const L = [];
  const unmet = [];
  L.push(`# プレイヤーの手動確認モードとスクリーンショットの確認 ${date} ${short}`);
  L.push('');
  L.push(`- 指示書: ${SPEC}`);
  L.push(`- 対象コミット: ${git('rev-parse HEAD')}`);
  L.push(`- 型チェック（tsc --noEmit）: ${tsc.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${tsc.stdout}${tsc.stderr}\n\`\`\``}`);
  L.push(`- ビルド（vite build）: ${build.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${build.stdout}${build.stderr}\n\`\`\``}`);
  if (beforeCommit) L.push(`- 変更ファイル（${beforeCommit.slice(0, 7)}..HEAD）: ${git(`diff --name-only ${beforeCommit} HEAD`).split('\n').filter(Boolean).map((f) => `\`${f}\``).join('、')}`);
  L.push(`- 描画はソフトウェア（swiftshader）。移動の時間は requestAnimationFrame の実測で、実機の値ではない。確認全体の所要 ${Math.round((Date.now() - t0) / 1000)} 秒`);
  L.push('');

  L.push('## 手動操作を使わない世界（4 シード × 8,000 Tick、並列度 2）');
  L.push('');
  if (beforeFile && afterFile && existsSync(beforeFile) && existsSync(afterFile)) {
    const B = JSON.parse(readFileSync(beforeFile, 'utf8'));
    const A = JSON.parse(readFileSync(afterFile, 'utf8'));
    L.push(`- 変更前 ${B.commit.slice(0, 7)}（所要 ${Math.round(B.wallMs / 1000)} 秒）・変更後 ${A.commit.slice(0, 7)}（所要 ${Math.round(A.wallMs / 1000)} 秒）`);
    L.push('');
    L.push('| シード | 変更前の状態ハッシュ | 変更後の状態ハッシュ | 一致 | 測定出力の一致 |');
    L.push('|---|---|---|---|---|');
    for (const b of B.results) {
      const a = A.results.find((x) => x.seed === b.seed);
      const same = a && a.state === b.state;
      if (!same) unmet.push(`シード ${b.seed} の状態ハッシュが変更前と違う`);
      L.push(`| ${b.seed} | ${b.state.slice(0, 16)}… | ${a ? `${a.state.slice(0, 16)}…` : '-'} | ${same ? 'はい' : 'いいえ'} | ${a && a.outputHash === b.outputHash ? 'はい' : 'いいえ'} |`);
    }
    L.push('');
    const main = (A.results[A.results.length - 1]?.output ?? '').split('\n').filter((l) => /\[OK\]|人間の数|最初の人間/.test(l)).slice(0, 3);
    for (const b of B.results) {
      const a = A.results.find((x) => x.seed === b.seed);
      const pick = (o) => (o.split('\n').find((l) => l.includes('人間の数（立ち上がり')) ?? '').trim();
      L.push(`- シード ${b.seed} の主要な数字（変更後）: ${a ? pick(a.output) : '-'}`);
    }
    if (main.length === 0) L.push('- 主要な数字の行が見つからなかった');
    if (A.failures.length || B.failures.length) L.push(`- 失敗: ${[...B.failures, ...A.failures].join(' / ')}`);
  } else {
    L.push('- 測っていない（parity の JSON がない）');
    unmet.push('4 シード × 8,000 Tick の状態ハッシュの比較');
  }
  L.push('');

  L.push('## 既存確認の状態ハッシュ（シード 1598・拍 1500 に 2 人投入・拍 1800、手動操作なし）');
  L.push('');
  if (res.h.failed) L.push(`- 失敗: ${res.h.failed}`);
  else {
    L.push(`- 期待: ${EXPECT_1598}`);
    L.push(`- 今回: 拍 ${res.h.tick} ${res.h.hash}`);
    L.push(`- 一致: ${res.h.hash === EXPECT_1598 ? 'はい' : 'いいえ'}`);
    if (res.h.hash !== EXPECT_1598) unmet.push('シード 1598 の既存確認の状態ハッシュが一致しない');
  }
  L.push('');

  const m = res.m;
  L.push('## 手動操作（広い幅 1440×900、シード 1598・拍 1500 に 2 人投入）');
  L.push('');
  if (m.failed) {
    L.push(`- 失敗: ${m.failed}`);
    unmet.push('手動操作の確認が途中で失敗した');
  } else {
    L.push(`- プレイヤー #${m.ids.join('・#')}、手動の対象 #${m.target}。投入前の左上の行: ${m.beforeManualBtn.barHidden ? '非表示' : '表示'}`);
    L.push(`- 開始: 手動の対象 #${m.start.manual.id}・ボタン「${m.start.btn.text}」aria-pressed=${m.start.btn.pressed}。開始前の務め ${m.before.task ?? 'なし'}・運び ${m.before.trip ? 'あり' : 'なし'} → 開始後の務め ${m.start.agent.task ?? 'なし'}・運び ${m.start.agent.trip ? 'あり' : 'なし'}・速度 (${m.start.agent.vx}, ${m.start.agent.vy})`);
    L.push(`- 入力なしで拍 ${m.idle.ticks}（停止中に step）: 座標の差 x ${f1(m.idle.dxM, 4)} m・y ${f1(m.idle.dyM, 4)} m・務め ${m.idle.task ?? 'なし'}・運び ${m.idle.trip ? 'あり' : 'なし'}`);
    L.push('');
    L.push('| 入力 | 押した時間（実測） | 入力の時間（rAF の積算） | 実際の移動距離 | 入力の時間 × 速度 | 移動方向 − 基準の向き | カメラの移動 |');
    L.push('|---|---|---|---|---|---|---|');
    const row = (label, x, mps, refYaw, expectDeg) => {
      const dd = angDiff(x.dirRad, refYaw);
      L.push(`| ${label} | ${x.wallMs} ms | ${f1(x.inputS, 3)} s | ${f1(x.distM, 2)} m | ${f1(x.inputS * mps, 2)} m | ${f1(dd, 1)} 度（期待 ${expectDeg} 度） | ${x.cam ? `${f1(x.cam.dist, 2)} m` : '-'} |`);
    };
    row('W（通常 1.2 m/秒）', m.walk, 1.2, m.yaw0, 0);
    row('Shift+W（高速 30 m/秒）', m.fast, 30, m.yaw0, 0);
    row('W+D（斜め・通常）', m.diag, 1.2, m.yaw0, 45);
    row('↓（後ろ・通常）', m.back, 1.2, m.yaw0, 180);
    row(`W（「高速」ボタン aria-pressed=${m.fastBtn.pressed}）`, m.fastBtnMove, 30, m.yaw0, 0);
    row('右へ 90 度見回して W', m.turned, 1.2, m.yaw0, 90);
    L.push('');
    L.push(`- 斜め（W+D）の速さ: ${f1(m.diag.distM / Math.max(1e-6, m.diag.inputS), 3)} m/秒（通常 W ${f1(m.walk.distM / Math.max(1e-6, m.walk.inputS), 3)} m/秒）`);
    L.push(`- キーを離した直後のカメラと対象の足元の水平の差: ${f1(m.walk.camVsBody, 3)} m（停止中・Tick の組み直しなし）`);
    L.push(`- 文字入力中（シード欄）に W を 800 ms: 移動 ${f1(m.typing.distM, 3)} m`);
    L.push(`- W を押したまま画面から離れた（blur）: 入力 前 ${f1(m.blur.intent.f, 2)}・右 ${f1(m.blur.intent.r, 2)}、その後 600 ms の移動 ${f1(m.blur.distAfterM, 3)} m`);
    L.push('');
    L.push(`- 仮想スティック（${Math.round(m.stickBox.width)}×${Math.round(m.stickBox.height)} px、右下）`);
    for (const s of m.stick) {
      L.push(`  - ${s.label}: 入力 前 ${f1(s.intent.f, 2)}・右 ${f1(s.intent.r, 2)}（強さ ${f1(s.strength, 2)}）・入力の時間 ${f1(s.inputS, 3)} s・移動 ${f1(s.distM, 2)} m（${f1(s.distM / Math.max(1e-6, s.inputS), 2)} m/秒）・方向 ${f1(angDiff(s.dirRad, m.yaw0), 1)} 度・離した後の入力 ${f1(Math.hypot(s.afterRelease.f, s.afterRelease.r), 2)}・見回しの角度 ${f1(s.lookYaw, 3)} rad（スティックでは見回さない）`);
    }
    L.push('');
    L.push(`- 観察再生（1/秒）: 5 秒で動作の Tick ${m.observe.ticks}、その間の手動対象の移動 ${f1(m.observe.idleDistM, 4)} m。W を押して 120 ms 後のカメラの移動 ${f1(m.observe.cam120ms, 3)} m。W を押している間の動作の Tick ${m.observe.tickWhileKey}`);
    L.push(`- 2D へ切り替え: 手動の対象 #${m.in2d.manual.id}・左上の行 ${m.in2d.bar.hidden ? '非表示' : '表示'}「${m.in2d.bar.text}」・「地図で置く」${m.in2d.bar.place ? '表示' : '非表示'}`);
    L.push(`- 地図で置く: 押した後 aria-pressed=${m.placePressed} → 地図の指定 (${f1(m.place.want.x, 5)}, ${f1(m.place.want.y, 5)})・配置後 (${f1(m.place.got.x, 5)}, ${f1(m.place.got.y, 5)})・指定との隔たり ${f1(m.place.diffM, 3)} m（60 m より離れた所は断られ、動かない）・配置後 aria-pressed=${m.place.pressedAfter}・選択 #${m.place.selBefore}→#${m.place.selAfter}（置く操作では選択を変えない）`);
    L.push(`- 配置待ちでない時の地図の選択: 選択 #${m.selectAfter}・ステータス（個体）${m.statusOnSelect ? 'が開いた' : 'は開かない'}`);
    L.push(`- 3D へ戻してプレイヤー視点: #${m.back3d.povId}・カメラと置いた位置の水平の差 ${f1(m.back3d.camVsPlacedM, 3)} m・目の高さ ${f1(m.back3d.eye, 2)} m`);
    L.push(`- 手動対象でない人（#${m.switch.to}）の視点で W を 600 ms: 手動対象 #${m.target} の移動 ${f1(m.notViewed.distM, 3)} m・ボタン「${m.notViewed.btn}」`);
    L.push(`- 複数プレイヤーの切り替え: ボタンを押して手動の対象 #${m.switch.from} → #${m.switch.manual}（ボタン「${m.switch.btn}」）`);
    L.push(`- 解除: 手動の対象 ${m.released.manual === null ? 'なし' : `#${m.released.manual}`}。${LIFE_DAY_BEATS} 拍後の #${m.switch.to}: 務め ${m.released.after.task ?? 'なし'}・移動 ${f1(m.released.after.movedM, 1)} m`);
    L.push(`- 対象喪失（検査のページだけで対象を世界から外して 1 拍）: 手動の対象 #${m.lost.before} → ${m.lost.after === null ? 'なし' : `#${m.lost.after}`}・左上の行 ${m.lost.bar ? '非表示' : '表示'}`);
    L.push(`- 新しい世界: 手動の対象 #${m.newWorld.before} → ${m.newWorld.after === null ? 'なし' : `#${m.newWorld.after}`}（拍 ${m.newWorld.tick}）`);
    if (m.errors.length) L.push(`- ページのエラー: ${m.errors.join(' / ')}`);
  }
  L.push('');

  L.push('## スクリーンショット');
  L.push('');
  if (!m.failed) {
    for (const s of [m.shot3d, m.shot2d]) {
      L.push(`- ${s.tag}: ファイル名 \`${s.name}\`・画素 ${s.pix.w}×${s.pix.h}（表示中のキャンバスの実画素 ${s.canvas ? `${s.canvas.w}×${s.canvas.h}` : '-'}、画面 1440×900）・容量 ${s.bytes.toLocaleString()} バイト・明るさの平均 ${f1(s.pix.mean, 1)}・標準偏差 ${f1(s.pix.std, 1)}・色の種類（標本）${s.pix.colors}（${s.pix.std > 2 && s.pix.colors > 8 ? '空白でない' : '空白の疑い'}）`);
      L.push(`  - 表示: 「${(s.ticker || '').trim()}」`);
      L.push(`  - ![${s.tag}](screenshots/${s.file.split('/').pop()})`);
    }
    L.push('- UI: キャンバス要素の toDataURL だけを保存（ボタン・窓・スティックは別の要素なので含まれない）。画素数がキャンバスの実画素と同じで、画面全体（1440×900 の上の帯・操作行を含む）より小さい');
  }
  const e = res.e;
  if (e.failed) {
    L.push(`- Electron の Screenshots/: 確かめられなかった（${e.failed.split('\n')[0]}）`);
    unmet.push('Electron の Screenshots/ への保存');
  } else {
    L.push(`- Electron: desktopApi.savePng ${e.hasApi ? 'あり' : 'なし'}・保存先 ${e.shot?.savedTo ?? '-'}・追加されたファイル ${e.files.map((f) => `\`${f.f}\`（${f.bytes.toLocaleString()} バイト）`).join('、') || 'なし'}${e.shot?.error ? `・エラー ${e.shot.error}` : ''}`);
    L.push(`  - クラウドの環境では C:\\Engineering\\Cognigravity_Simulator がないので、CSV と同じ解決順でリポジトリ直下（DATA_FLOW.md のある所）の Screenshots/ へ保存した`);
    if (!e.files.length) unmet.push('Electron の Screenshots/ にファイルができなかった');
  }
  L.push('');

  L.push('## 広い幅と狭い幅（3D 一人称で手動操作・高速を入れた状態と、2D）');
  L.push('');
  for (const lt of [res.lw, res.ln]) {
    if (lt.failed) {
      L.push(`- 失敗: ${lt.failed}`);
      continue;
    }
    for (const [name, x, f] of [
      ['3D', lt.r3, lt.f3],
      ['2D', lt.r2, lt.f2],
    ]) {
      L.push(`- ${lt.vp.width}×${lt.vp.height} ${name}: 縦 ${x.scrollH}/${x.innerH} px・横 ${x.scrollW}/${x.innerW} px（縦スクロール${x.scrollH > x.innerH ? 'あり' : 'なし'}）・重なり ${x.over.length ? x.over.join('、') : 'なし'}`);
      L.push(`  - 操作部: ${x.items.map((i) => `「${i.t}」${i.w}×${i.h}${i.in ? '' : '（画面外）'}`).join('、')}`);
      L.push(`  - ![${lt.vp.width} ${name}](screenshots/${f})`);
      if (x.scrollH > x.innerH) unmet.push(`${lt.vp.width}×${lt.vp.height} ${name} で縦スクロールがある`);
      if (x.over.length) unmet.push(`${lt.vp.width}×${lt.vp.height} ${name} で重なり（${x.over.join('、')}）`);
    }
    if (lt.errors.length) L.push(`- ページのエラー: ${lt.errors.join(' / ')}`);
  }
  L.push('');
  L.push('## 未達・確認できなかった項目');
  L.push('');
  for (const u of unmet) L.push(`- ${u}`);
  L.push('- 実機 GPU での描画とタッチ端末での仮想スティック（マウスのポインターイベントで確かめた）');
  L.push('- 移動の時間は swiftshader の requestAnimationFrame の間隔に左右される（1 フレーム最大 0.1 秒で区切る）。実機の値ではない');
  L.push('');
  const out = `reports/${prefix}.md`;
  writeFileSync(out, L.join('\n'));
  console.log(out);
})();
