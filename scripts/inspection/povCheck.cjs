/**
 * プレイヤー視点の目視確認（docs/player-viewpoint-inspection-spec-2026-12-13.md 測定・報告）
 *
 * ビルド済みの dist を vite preview で開き、Playwright（Chromium・swiftshader）で次を確かめて reports/ に数字と確認結果だけを書く。評価はしない。
 * - 数値不変：同じシード・同じ Tick・同じプレイヤー投入で、2D のまま進めた場合と、途中で観察再生・3D 切替・プレイヤー視点・見回し・
 *   表示フィルターの入り切り・通常視点への復帰を行った場合とで、同じ Tick の状態ハッシュが一致するか
 * - 補間と視点の数字（補間の真ん中・目の高さ・実寸・画角・対象の身体）、未投入・複数の切り替え・停止中の見回し・対象喪失
 * - 目視用のスクリーンショット（昼・屋外・正面と見回し・広い幅と狭い幅）と撮影条件、性能の数字
 * - 観察再生の組み直し（台帳の群れの使い回し）が全体を組んだ計画と同じか（planMergeCheck.ts）
 *
 * 使い方: pnpm run build && node scripts/inspection/povCheck.cjs [シード] [投入の拍] [比較の拍]（比較の拍は操作の間に進む分より先に）
 */
const { spawn, spawnSync, execSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { HASH_IN_PAGE, stepBeats } = require('./hashInPage.cjs');

const SPEC = 'docs/player-viewpoint-inspection-spec-2026-12-13.md';
const [seed = '1598', insertAt = '1500', compareAt = '1800'] = process.argv.slice(2);
const SEED = Number(seed);
const TI = Number(insertAt);
const TC = Number(compareAt);
const PORT = 4181;
const URL = `http://localhost:${PORT}/`;
const WIDE = { name: 'wide', width: 1440, height: 900 };
const NARROW = { name: 'narrow', width: 390, height: 844 };

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const short = git('rev-parse --short HEAD');
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const prefix = `${date}-${short}-pov`;
const shotDir = 'reports/screenshots';
mkdirSync(shotDir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function openPage(browser, vp) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => !!window.__cgInspect);
  await page.fill('#seed-input', String(SEED));
  await page.click('#btn-reset');
  return { page, errors };
}
const tickOf = (p) => p.evaluate(() => window.__cgInspect.state().tick);
const motionTickOf = (p) => p.evaluate(() => window.__cgInspect.state().motionTick);
/** 拍を n 回進める */
const step = stepBeats;
/** 速度を観察 1/秒 にする（既定 ×1 から ×2 → ×4 → ×8 → 観察） */
async function toObserve(p) {
  for (let i = 0; i < 5; i++) {
    if ((await p.textContent('#btn-speed')).includes('観察')) return;
    await p.click('#btn-speed');
  }
}
/** プレイヤー視点に入る（1人ならそのまま、複数なら一覧の k 番目） */
async function enterPov(p, k = 0) {
  await p.click('#btn-pov');
  await wait(200);
  if (await p.isVisible('#pov-list')) await p.click(`#pov-list .pov-item >> nth=${k}`);
  await wait(500);
}
async function dragLook(p, dx, dy) {
  const box = await p.locator('#world-canvas-container canvas').first().boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 3 });
  await p.mouse.move(cx + dx, cy + dy, { steps: 3 });
  await p.mouse.up();
}
const povBtn = (p) => p.evaluate(() => ({ text: document.getElementById('btn-pov').textContent, disabled: document.getElementById('btn-pov').disabled }));

/* ─────────── 数値不変 ─────────── */

async function parity(browser) {
  const a = await openPage(browser, WIDE);
  await step(a.page, TI);
  await a.page.click('#btn-pc-insert');
  await a.page.click('#btn-pc-insert');
  await step(a.page, TC - TI);
  const ha = await a.page.evaluate(HASH_IN_PAGE);
  await a.page.close();

  const b = await openPage(browser, WIDE);
  const p = b.page;
  const ops = [];
  const op = async (label, fn) => {
    await fn();
    ops.push(`${label}（拍 ${await tickOf(p)}・Tick ${await motionTickOf(p)}）`);
  };
  await step(p, TI);
  let notInserted = null;
  await op('3D に切替（未投入）', async () => {
    await p.click('#btn-view-3d');
    await wait(4000);
    notInserted = await povBtn(p);
    await p.click('#btn-pov', { force: true }).catch(() => {});
    notInserted.entered = (await p.evaluate(() => window.__cgView.pov())) !== null;
  });
  await op('プレイヤーを2人投入（2D と同じ Tick・同じ方針）', async () => {
    await p.click('#btn-pc-insert');
    await p.click('#btn-pc-insert');
    await wait(500);
  });
  await op('観察 1/秒 で再生', async () => {
    await toObserve(p);
    await p.click('#btn-toggle');
    await wait(3000);
  });
  await op('プレイヤー視点（一覧の1人目）', async () => {
    await enterPov(p, 0);
    await wait(3000);
  });
  await op('ドラッグで見回し', async () => {
    await dragLook(p, 240, -60);
    await wait(1500);
  });
  await op('表示フィルター：人間を隠す→戻す', async () => {
    await p.click('#btn-filter');
    await p.click('#filter-list input[data-key="human"]');
    await wait(1500);
    await p.click('#filter-list input[data-key="human"]');
    await p.click('#btn-filter');
  });
  await op('正面→一覧の2人目へ切り替え', async () => {
    await p.click('#btn-pov-front');
    await enterPov(p, 1);
    await wait(2000);
  });
  await op('集落の視点で通常視点へ', async () => {
    await p.click('[data-preset="town"]');
    await wait(1500);
  });
  await op('プレイヤー視点→ダブルクリックで通常視点へ', async () => {
    await enterPov(p, 0);
    await wait(1500);
    const box = await p.locator('#world-canvas-container canvas').first().boundingBox();
    await p.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    await wait(1000);
  });
  await op('停止→2D に戻す', async () => {
    await p.click('#btn-toggle');
    await p.click('#btn-view-3d');
  });
  const before = await tickOf(p);
  // A と同じ Tick を越えていなければ、同じ拍 TC まで進められる
  const ok = (await motionTickOf(p)) <= ha.motionTick;
  if (ok) await step(p, TC - before);
  const hb = await p.evaluate(HASH_IN_PAGE);
  await p.close();
  return { ha, hb, ops, before, ok, notInserted, errors: [...a.errors, ...b.errors] };
}

/* ─────────── 視点・補間・撮影・性能（広い幅） ─────────── */

async function hourOf(p) {
  const t = await p.textContent('#game-time');
  const m = t.match(/(\d+):(\d+)/);
  return { text: t, hour: m ? Number(m[1]) + Number(m[2]) / 60 : NaN };
}

async function viewpoint(browser) {
  const { page: p, errors } = await openPage(browser, WIDE);
  const r = { errors };
  await step(p, TI);
  // 撮影は建物の中で：施設が最も密集した所（周り 120m の施設・住まいが最多）に最も近い人を選び、そのそばへ投入する（選択は UI だけで世界は変えない）
  r.nearBuilt = await p.evaluate(() => {
    const st = window.__cgInspect.state();
    const S = st.scale.sizeM;
    const built = [...st.buildings.map((b) => ({ x: b.x, y: b.y })), ...st.agents.flatMap((a) => (a.dwelling ? [{ x: a.dwelling.x, y: a.dwelling.y }] : []))];
    let best = null;
    let bestN = -1;
    for (const b of st.buildings) {
      const n = built.filter((q) => Math.hypot(q.x - b.x, q.y - b.y) * S <= 120).length;
      if (n > bestN) {
        bestN = n;
        best = b;
      }
    }
    if (!best) return null;
    let sel = null;
    let d = Infinity;
    for (const a of st.agents) {
      const k = Math.hypot(a.x - best.x, a.y - best.y);
      if (k < d) {
        d = k;
        sel = a;
      }
    }
    st.selectedId = sel ? sel.id : null;
    return { built: bestN, agent: sel?.id ?? null, distM: Math.round(d * S) };
  });
  await p.click('#btn-pc-insert');
  await p.click('#btn-pc-insert');
  const ids = await p.evaluate(() => window.__cgInspect.state().players.list.map((x) => x.agentId));
  r.ids = ids;
  // 昼・屋外になるまで 2 時間（拍 20。旧い暦の 1 Tick）ずつ（最大 24 回 ＝ 2 日）
  let tries = 0;
  for (; tries < 24; tries++) {
    const h = await hourOf(p);
    const outdoor = await p.evaluate((id) => {
      const a = window.__cgInspect.state().agents.find((x) => x.id === id);
      return a ? a.spatial.placeId === null : false;
    }, ids[0]);
    if (h.hour >= 9 && h.hour <= 15 && outdoor) break;
    await step(p, 20);
  }
  await p.click('#btn-view-3d');
  await wait(6000);
  await enterPov(p, 0);
  await wait(6000);
  const cond = async () => ({
    tick: await tickOf(p),
    motionTick: await motionTickOf(p),
    time: (await hourOf(p)).text,
    pov: await p.evaluate(() => window.__cgView.pov()),
    cam: await p.evaluate(() => window.__cgView.camera()),
    near: await p.evaluate(() => window.__cgView.povNearby(120)),
    policy: (await povBtn(p)).text,
    indoors: await p.evaluate((id) => window.__cgInspect.state().agents.find((x) => x.id === id)?.spatial.placeId !== null, ids[0]),
  });
  r.front = await cond();
  r.front.file = `${prefix}-wide-front.png`;
  await p.screenshot({ path: join(shotDir, r.front.file) });
  await p.evaluate(() => window.__cgView.look(Math.PI / 2 / 0.005, 0));
  await wait(6000);
  r.look = await cond();
  r.look.file = `${prefix}-wide-look.png`;
  await p.screenshot({ path: join(shotDir, r.look.file) });

  // 停止中の見回し（再生していない状態で、見回しの角度とカメラの向きが変わるか）
  const s0 = await p.evaluate(() => ({ pov: window.__cgView.pov(), running: document.getElementById('icon-play').textContent }));
  await dragLook(p, -200, 0);
  await wait(3000);
  const s1 = await p.evaluate(() => window.__cgView.pov());
  r.stoppedLook = { running: s0.running, before: s0.pov.lookYaw, after: s1.lookYaw, tickBefore: r.look.motionTick, tickAfter: await motionTickOf(p) };
  await p.click('#btn-pov-front');
  await wait(500);
  r.front2 = (await p.evaluate(() => window.__cgView.pov())).lookYaw;

  // 複数プレイヤーの切り替え
  await enterPov(p, 1);
  await wait(3000);
  r.switched = { from: ids[0], to: (await p.evaluate(() => window.__cgView.pov()))?.id ?? null, btn: (await povBtn(p)).text };
  await enterPov(p, 0);
  await wait(3000);

  // 補間：観察再生で数 Tick（動作の Tick）進め、前 Tick がある所で真ん中を確かめる（動いた対象を選ぶ）
  await toObserve(p);
  await p.click('#btn-toggle');
  await p.evaluate(() => window.__cgView.resetPerf());
  const tPerf0 = Date.now();
  r.mid = [];
  for (let k = 0; k < 12 && r.mid.length < 4; k++) {
    await wait(2500);
    for (const which of [0, 1]) {
      await enterPov(p, which);
      const pr = await p.evaluate(() => window.__cgView.povProbe(0.5));
      if (pr && pr.prev && pr.cur) r.mid.push({ id: ids[which], ...pr });
    }
  }
  await wait(Math.max(0, 15000 - (Date.now() - tPerf0)));
  r.perf = await p.evaluate(() => window.__cgView.perf());
  const st = await p.evaluate(() => window.__cgView.stepTimes());
  const gaps = st.slice(1).map((t, i) => t - st[i]).slice(-30);
  r.tickGaps = gaps;
  await p.click('#btn-toggle');

  // 対象喪失：検査のページだけで対象の人を世界から外し（このページの世界は比べない）、1拍進めて全体へ戻るか
  const target = (await p.evaluate(() => window.__cgView.pov()))?.id;
  await p.evaluate((id) => {
    const st2 = window.__cgInspect.state();
    st2.agents = st2.agents.filter((a) => a.id !== id);
  }, target);
  await step(p, 1);
  await wait(4000);
  r.lost = { target, pov: await p.evaluate(() => window.__cgView.pov()), cam: await p.evaluate(() => window.__cgView.camera()), btn: (await povBtn(p)).text };
  await p.close();
  return r;
}

/* ─────────── 狭い幅：操作部が 1 画面に収まるか ─────────── */

async function narrow(browser) {
  const { page: p, errors } = await openPage(browser, NARROW);
  await step(p, TI);
  await p.click('#btn-pc-insert');
  await p.click('#btn-pc-insert');
  await p.click('#btn-view-3d');
  await wait(5000);
  await enterPov(p, 0);
  await wait(5000);
  const measure = () =>
    p.evaluate(() => {
      const vis = (el) => el.offsetParent !== null;
      const items = [...document.querySelectorAll('#view-presets .overlay-btn, #pov-list .pov-item')].filter(vis).map((el) => {
        const b = el.getBoundingClientRect();
        return { t: el.textContent.trim(), h: Math.round(b.height), in: b.left >= 0 && b.right <= window.innerWidth && b.top >= 0 && b.bottom <= window.innerHeight };
      });
      return { scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, items };
    });
  const r = { errors };
  r.pov = { file: `${prefix}-narrow-pov.png`, m: await measure() };
  await p.screenshot({ path: join(shotDir, r.pov.file) });
  await p.click('#btn-pov');
  await wait(1500);
  r.list = { file: `${prefix}-narrow-list.png`, m: await measure() };
  await p.screenshot({ path: join(shotDir, r.list.file) });
  await p.close();
  return r;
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
    for (const [k, fn] of [['par', parity], ['vp', viewpoint], ['nar', narrow]]) {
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
  const mc = spawnSync('npx', ['tsx', 'scripts/inspection/planMergeCheck.ts', String(SEED), String(TI)], { encoding: 'utf8', shell: true });
  let merge;
  try {
    merge = JSON.parse(mc.stdout.trim().split('\n').pop());
  } catch {
    merge = { error: mc.stderr || mc.stdout };
  }

  const f1 = (v, d = 1) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));
  const L = [];
  L.push(`# プレイヤー視点の確認 ${date} ${short}`);
  L.push('');
  L.push(`- 指示書: ${SPEC}`);
  L.push(`- 対象コミット: ${git('rev-parse HEAD')}`);
  L.push(`- 型チェック（tsc --noEmit）: ${tsc.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${tsc.stdout}${tsc.stderr}\n\`\`\``}`);
  L.push(`- ビルド（vite build）: ${build.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${build.stdout}${build.stderr}\n\`\`\``}`);
  L.push('- 表示と再生間隔だけの変更（src/engine/SimulationEngine・社会・数値は不変）。engine/render3d には読み取り専用の id・向き・印（ref）と、計画を合わせる関数を足した。4シード×8,000 Tick の測定は行わない');
  L.push(`- 描画はソフトウェア（swiftshader）。FPS・フレーム時間は実機の値ではない。確認全体の所要 ${Math.round((Date.now() - t0) / 1000)} 秒`);
  L.push('');

  L.push('## 数値不変（同じ Tick の状態ハッシュ）');
  L.push('');
  const par = res.par;
  if (par.failed) L.push(`- 失敗: ${par.failed}`);
  else {
    L.push(`- シード ${SEED}、投入の拍 ${TI}（方針は既定のままプレイヤーを2人）、比較の拍 ${TC}`);
    L.push(`- 2D のまま進めた場合: 拍 ${par.ha.tick} ${par.ha.hash}`);
    L.push(`- 操作を挟んだ場合: 拍 ${par.hb.tick} ${par.hb.hash}`);
    L.push(`- 挟んだ操作: ${par.ops.join(' → ')} → 残り ${TC - par.before} 拍を同じ step で進めた`);
    L.push(`- 一致: ${par.ha.hash === par.hb.hash && par.ha.tick === par.hb.tick && par.ok ? 'はい' : 'いいえ'}${par.ok ? '' : `（操作の間に拍 ${par.before} まで進み、2D の場合の Tick を越えた）`}`);
    L.push(`- 未投入の時: ボタン「${par.notInserted.text}」・無効 ${par.notInserted.disabled ? 'はい' : 'いいえ'}・押してプレイヤー視点に入ったか ${par.notInserted.entered ? '入った' : '入らない'}`);
    if (par.errors.length) L.push(`- ページのエラー: ${par.errors.join(' / ')}`);
  }
  L.push('');

  L.push('## 観察再生の組み直し（台帳の群れの使い回し）');
  L.push('');
  L.push(merge.error ? `- 失敗: ${merge.error}` : `- シード ${merge.seed}、拍 ${merge.tick}：全体を一度に組んだ計画の指紋 ${merge.whole}、台帳の群れ（${merge.ledgerGroups} 群）を使い回して残りと合わせた指紋 ${merge.merged}（${merge.whole === merge.merged ? '同じ' : '違う'}）。組み立て時間（Node）：全体 ${merge.wholeMs} ms、使い回しの時の残り ${merge.restMs} ms`);
  L.push('');

  const vp = res.vp;
  L.push('## 補間と視点の数字（広い幅 1440×900）');
  L.push('');
  if (vp.failed) L.push(`- 失敗: ${vp.failed}`);
  else {
    const pv = vp.front.pov;
    L.push(`- 対象: プレイヤー #${vp.ids.join('・#')}（投入の拍 ${TI}）。撮影は #${pv.id}`);
    L.push(`- 投入の場所（撮影用のページだけ）: ${vp.nearBuilt ? `施設が最も密集した所（周り 120m の施設・住まい ${vp.nearBuilt.built}）から ${vp.nearBuilt.distM} m の #${vp.nearBuilt.agent} を選んでそのそばへ` : '施設がないので既定（人の最も多い所）'}`);
    L.push(`- 目の高さ（カメラの高さ − 対象の足元）: ${f1(pv.eyeHeightM, 3)} m・画角 ${pv.fov} 度・遠景の拡大 ×${pv.boost}（実寸は ×1）`);
    L.push(`- 対象自身の身体: 形 ${pv.ownBodyPrims} 個のうち描いている ${pv.ownBodyDrawn} 個`);
    if (vp.mid.length === 0) L.push('- 補間の真ん中: 確認できなかった（観察再生中に前 Tick のある対象が取れなかった）');
    for (const m of vp.mid) {
      const mx = (m.prev.x + m.cur.x) / 2;
      const mz = (m.prev.z + m.cur.z) / 2;
      const my = (m.prev.y + m.cur.y) / 2;
      const moved = Math.hypot(m.cur.x - m.prev.x, m.cur.z - m.prev.z);
      const err = m.at ? Math.hypot(m.at.x - mx, m.at.z - mz, m.at.y - my) : NaN;
      L.push(`- 補間の真ん中（alpha 0.5）: #${m.id} Tick ${m.tick - 1}→${m.tick}、移動距離 ${f1(moved)} m${moved > 800 ? '（800m 超のため補間しない）' : ''}、前後の中点とカメラの足元の差 ${f1(err, 3)} m、カメラの高さ − 補間した足元 ${f1(m.eye.y - m.at.y, 2)} m`);
    }
    L.push(`- 停止中の見回し: 再生ボタン「${vp.stoppedLook.running}」の状態で、見回しの角度 ${f1(vp.stoppedLook.before, 3)} → ${f1(vp.stoppedLook.after, 3)} rad（動作の Tick ${vp.stoppedLook.tickBefore} → ${vp.stoppedLook.tickAfter}）。「正面」で ${f1(vp.front2, 3)} rad`);
    L.push(`- 複数プレイヤーの切り替え: #${vp.switched.from} → #${vp.switched.to}（ボタン「${vp.switched.btn}」）`);
    L.push(`- 対象喪失（検査のページだけで #${vp.lost.target} を世界から外して 1 拍進めた）: プレイヤー視点 ${vp.lost.pov === null ? '終了' : `続いている #${vp.lost.pov.id}`}、カメラ ${vp.lost.cam ? `距離 ${f1(vp.lost.cam.camera.distanceM, 0)} m・高さ ${f1(vp.lost.cam.camera.heightM, 0)} m（全体の視点）` : 'なし'}、ボタン「${vp.lost.btn}」`);
    L.push('');
    L.push('## 目視用のスクリーンショット');
    L.push('');
    for (const [name, c] of [['プレイヤー視点の正面', vp.front], ['見回した状態（右へ 90 度）', vp.look]]) {
      const n = c.near;
      const lack = n ? ['facilities', 'homes', 'people'].filter((k) => n[k] === 0) : ['（数えられない）'];
      L.push(`### ${name}`);
      L.push('');
      L.push(`- シード ${SEED}・拍 ${c.tick}・ゲーム内時刻 ${c.time}・対象 ${c.policy}${c.indoors ? '（屋内）' : '（屋外）'}`);
      L.push(`- カメラの高さ ${f1(c.pov.camera.y, 2)} m（足元から ${f1(c.pov.eyeHeightM, 2)} m）・画角 ${c.pov.fov} 度・霧の濃さ ${c.pov.fogDensity.toExponential(2)}（見通し約 ${Number.isFinite(c.pov.visibilityM) ? Math.round(c.pov.visibilityM) : '∞'} m）`);
      L.push(`- 三角形 ${c.cam.triangles.toLocaleString()}・描画呼び出し ${c.cam.calls}・GPU ${c.cam.gpu}`);
      L.push(`- 対象の範囲 120m 以内: 施設 ${n?.facilities ?? '-'}・住まい ${n?.homes ?? '-'}・人 ${n?.people ?? '-'}・生き物 ${n?.creatures ?? '-'}${lack.length ? `（${lack.join('・')} が 0：撮影条件を満たしていない）` : ''}`);
      L.push(`- ![${name}](screenshots/${c.file})`);
      L.push('');
    }
    L.push('## 性能の数字（観察再生中・プレイヤー視点・ソフトウェア描画）');
    L.push('');
    const pf = vp.perf;
    const g = vp.tickGaps;
    const sorted = [...g].sort((a, b) => a - b);
    L.push(`- 観察再生の実際の Tick 間隔: ${g.length ? `中央値 ${Math.round(sorted[Math.floor(sorted.length / 2)])} ms・最小 ${Math.round(sorted[0])} ms・最大 ${Math.round(sorted[sorted.length - 1])} ms（${g.length} 回）` : '取れなかった'}`);
    if (pf) {
      L.push(`- 描画 FPS ${f1(pf.fps, 2)}（${pf.frames} フレーム）・フレームの間隔 中央値 ${f1(pf.frameIntervalMsMedian, 0)} ms／95% ${f1(pf.frameIntervalMsP95, 0)} ms・render 呼び出しの時間 中央値 ${f1(pf.renderMsMedian, 0)} ms`);
      L.push(`- 組み直し: 通常 Tick 中央値 ${f1(pf.rebuildMsMedian, 0)} ms（${pf.rebuilds} 回）・12拍ごと（台帳の群れ込み）中央値 ${f1(pf.rebuildLedgerMsMedian, 0)} ms（${pf.ledgerRebuilds} 回）`);
    }
    L.push('- swiftshader では 1 フレームの描画が重く、描画の輪と同じ requestAnimationFrame で Tick を進めるため、Tick 間隔も 1 秒より延びうる。実機の値として扱わない');
    if (vp.errors.length) L.push(`- ページのエラー: ${vp.errors.join(' / ')}`);
  }
  L.push('');

  const nar = res.nar;
  L.push('## 狭い幅 390×844');
  L.push('');
  if (nar.failed) L.push(`- 失敗: ${nar.failed}`);
  else {
    for (const [name, c] of [['プレイヤー視点', nar.pov], ['対象の一覧を開いた状態', nar.list]]) {
      const m = c.m;
      L.push(`- ${name}: 縦 ${m.scrollH}/${m.innerH} px・横 ${m.scrollW}/${m.innerW} px（縦スクロール${m.scrollH > m.innerH ? 'あり' : 'なし'}）・操作部 ${m.items.map((i) => `「${i.t}」${i.h}px${i.in ? '' : '（画面外）'}`).join('、')}`);
      L.push(`  - ![${name}](screenshots/${c.file})`);
    }
    if (nar.errors.length) L.push(`- ページのエラー: ${nar.errors.join(' / ')}`);
  }
  L.push('');
  L.push('## 未達・確認できなかった項目');
  L.push('');
  L.push('- 実機 GPU での FPS・フレーム時間（ソフトウェア描画のみで確認）');
  L.push('- 補間の見た目のなめらかさ（数字で中点を確かめただけで、動画では確かめていない）');
  L.push('- 対象喪失は、検査のページで対象を世界から外して確かめた（自然な死亡・消失を待っていない）');
  L.push('');
  const file = `reports/${prefix}.md`;
  writeFileSync(file, L.join('\n'));
  console.log(file);
})();
