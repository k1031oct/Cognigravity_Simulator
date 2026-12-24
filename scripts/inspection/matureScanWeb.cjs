/**
 * 成熟した集落での再撮影（docs/player-viewpoint-mature-settlement-reshoot-2026-12-13.md）の撮影状態の選択を、画面と同じ世界で行う。
 *
 * Node（tsx）と画面（Chromium）では同じシードでも Tick 80 前後から浮動小数の末尾が食い違い、Tick 8000 では別の世界になるため、
 * 画面で撮る状態は画面の世界で選ぶ。vite の開発サーバーでアプリを開き（モジュールは /src のまま）、同じページの中で
 * buildScene3D と FACILITY_MODELS・isHomeModel を import して、povNearby と同じ定義で数える（matureScan.ts と同じ数え方・順位）。
 * 世界には触らない（選択も投入もしない）。結果は JSON 1 行。
 *
 * 使い方: node scripts/inspection/matureScanWeb.cjs <シード> <開始Tick> <終了Tick>
 */
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const { stepToBeat, stepBeats } = require('./hashInPage.cjs');

const [seed = '1000', from = '7800', to = '8200'] = process.argv.slice(2);
const PORT = 4187;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** ページの中で、今の Tick の候補を数える（9〜15 時でなければ null） */
const SCAN_TICK = async () => {
  if (!window.__scanMods) {
    window.__scanMods = {
      scene: await import('/src/engine/render3d/Scene3D.ts'),
      vp: await import('/src/views/Viewpoints3D.ts'),
      ws: await import('/src/models/WorldState.ts'),
    };
  }
  const { scene: S3, vp, ws } = window.__scanMods;
  const st = window.__cgInspect.state();
  const env = ws.computeEnvClocks(st, false);
  if (!(env.gameHour >= 9 && env.gameHour <= 15)) return null;
  const scene = S3.buildScene3D(st, env);
  const S = st.scale.sizeM;
  const facs = scene.places.filter((p) => vp.FACILITY_MODELS.has(p.model));
  const homes = scene.places.filter((p) => vp.isHomeModel(p.model));
  const f = scene.fog;
  const out = [];
  for (const a of st.agents) {
    if (a.spatial.placeId !== null) continue;
    const x = a.x;
    const y = Math.max(0.34, Math.min(0.6, a.y));
    const d = (px, py) => Math.hypot(px - x, py - y) * S;
    const count = (r) => ({
      facilities: facs.filter((p) => d(p.x, p.y) <= r).length,
      homes: homes.filter((p) => d(p.x, p.y) <= r).length,
      people: scene.people.filter((p) => d(p.x, p.y) <= r).length,
      creatures: scene.creatures.filter((c) => d(c.x, c.y) <= r).reduce((s, c) => s + c.count, 0),
    });
    const r120 = count(120);
    const c = Math.max(0, Math.min(f.cols - 1, Math.floor(x * f.cols)));
    const rr = Math.max(0, Math.min(f.rows - 1, Math.floor(y * f.rows)));
    const m = f.density[rr * f.cols + c] ?? 0;
    const vis = 2000 * (1 - m) ** 2 + 15;
    const dens = (1.6 / vis) * (m > 0.05 ? 1 : 0.2);
    const visibilityM = dens > 0 ? Math.sqrt(-Math.log(0.05)) / dens : Infinity;
    let nearestBuiltM = Infinity;
    for (const p of [...facs, ...homes]) nearestBuiltM = Math.min(nearestBuiltM, d(p.x, p.y));
    const ok = r120.facilities >= 1 && r120.homes >= 1 && r120.people >= 5;
    const cand = { tick: st.tick, hour: Math.round(env.gameHour * 100) / 100, agentId: a.id, species: a.species, x, y, r30: count(30), r60: count(60), r120, visibilityM: Math.round(visibilityM), nearestBuiltM: Math.round(nearestBuiltM * 10) / 10, ok };
    if (ok) {
      // 撮影の報告用：最寄りの施設・住まいと、120m 以内の施設と住まいの重心
      const nearest = (arr) => {
        let best = null;
        for (const p of arr) {
          const k = d(p.x, p.y);
          if (!best || k < best.distM) best = { model: p.model, x: p.x, y: p.y, distM: Math.round(k * 10) / 10 };
        }
        return best;
      };
      const built = [...facs, ...homes].filter((p) => d(p.x, p.y) <= 120);
      const cx = built.reduce((s, p) => s + p.x, 0) / built.length;
      const cy = built.reduce((s, p) => s + p.y, 0) / built.length;
      cand.detail = { nearestFacility: nearest(facs), nearestHome: nearest(homes), builtWithin120: built.length, centroid: { x: cx, y: cy, distM: Math.round(d(cx, cy) * 10) / 10 } };
    }
    out.push(cand);
  }
  return out;
};

(async () => {
  const dev = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore', detached: true });
  await wait(4000);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    // 開発サーバーは初回に依存を最適化してページを読み直すので、落ち着くまで待って開き直す
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => !!window.__cgInspect, null, { timeout: 120000 });
    await page.evaluate(() => import('/src/engine/render3d/Scene3D.ts'));
    await wait(10000);
    await page.goto(`http://localhost:${PORT}/`);
    await page.waitForFunction(() => !!window.__cgInspect, null, { timeout: 120000 });
    await page.evaluate(() => import('/src/engine/render3d/Scene3D.ts'));
    await wait(3000);
    await page.fill('#seed-input', seed);
    await page.click('#btn-reset');
    const T0 = Number(from);
    const T1 = Number(to);
    for (let t = 0; t < T0; t += 200) await stepToBeat(page, Math.min(t + 200, T0));
    let ticksInWindow = 0;
    let examined = 0;
    const okList = [];
    let closest = null;
    const lack = (c) => Math.max(0, 1 - c.r120.facilities) + Math.max(0, 1 - c.r120.homes) + Math.max(0, 5 - c.r120.people) / 5;
    const better = (a, b) => {
      const av = a.visibilityM >= 300 ? 1 : 0;
      const bv = b.visibilityM >= 300 ? 1 : 0;
      if (av !== bv) return av > bv;
      const ab = a.r120.facilities + a.r120.homes;
      const bb = b.r120.facilities + b.r120.homes;
      if (ab !== bb) return ab > bb;
      if (a.r60.people !== b.r60.people) return a.r60.people > b.r60.people;
      if (a.r120.people !== b.r120.people) return a.r120.people > b.r120.people;
      return a.nearestBuiltM < b.nearestBuiltM;
    };
    for (;;) {
      const tick = await page.evaluate(() => window.__cgInspect.state().tick);
      if (tick > T1) break;
      const cands = await page.evaluate(SCAN_TICK);
      if (cands) {
        ticksInWindow++;
        for (const c of cands) {
          examined++;
          if (c.ok) okList.push(c);
          if (!closest || lack(c) < lack(closest) || (lack(c) === lack(closest) && better(c, closest))) closest = c;
        }
      }
      if (tick >= T1) break;
      await stepBeats(page, 1);
    }
    let best = null;
    for (const c of okList) if (!best || better(c, best)) best = c;
    console.log(JSON.stringify({ seed: Number(seed), from: T0, to: T1, where: 'web', ticksInWindow, examined, okCount: okList.length, best, closest }));
  } finally {
    await browser.close();
    try {
      process.kill(-dev.pid);
    } catch {
      /* 既に終わっている */
    }
  }
})();
