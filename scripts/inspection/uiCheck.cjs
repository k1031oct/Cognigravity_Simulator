/**
 * 本実装UIの確認（docs/ui-space-parity-and-3d-view-spec-2026-12-13.md 測定・報告）
 *
 * ビルド済みの dist を vite preview で開き、Playwright（Chromium）で次を確かめて reports/ に数字と確認結果だけを書く。評価はしない。
 * - 数値不変：同じシードで、2D のまま進めた場合と、途中で 3D 切替・表示フィルターの入り切り・最大化・ステータスの開閉・
 *   再生・一括実行の開始と中止を行った場合とで、同じ Tick の状態ハッシュ（SHA-256）が一致するか
 * - 同一状態の 3D 描画の決定論（plan3dTwice.ts：同じ状態から描画計画を 2 度組んだ指紋）
 * - 狭い幅・広い幅で：1画面に収まり縦スクロールがないか、ボタンの高さ、オーバーレイの透過、スクリーンショット
 *
 * 使い方: pnpm run build && node scripts/inspection/uiCheck.cjs [シード] [Tick] [指示書]
 */
const { spawn, spawnSync, execSync } = require('node:child_process');
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

const [seed = '1598', ticks = '1500', spec = 'docs/ui-space-parity-and-3d-view-spec-2026-12-13.md'] = process.argv.slice(2);
const SEED = Number(seed);
const T = Number(ticks);
const PORT = 4179;
const URL = `http://localhost:${PORT}/`;
const VIEWPORTS = [
  { name: 'narrow', width: 390, height: 844 },
  { name: 'wide', width: 1440, height: 900 },
];

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const short = git('rev-parse --short HEAD');
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const prefix = `${date}-${short}-ui`;
const shotDir = 'reports/screenshots';
mkdirSync(shotDir, { recursive: true });

/** ページの中で世界の状態を丸ごとたどって SHA-256 にする（scripts/parallel/stateHash.mjs と同じたどり方。UI だけの selectedId は除く） */
const HASH_IN_PAGE = async () => {
  const st = window.__cgInspect.state();
  const keepSel = st.selectedId;
  st.selectedId = null;
  const seen = new Map();
  const num = new Float64Array(1);
  const bits = new BigUint64Array(num.buffer);
  const parts = [];
  let text = '';
  const put = (s) => {
    text += s;
    if (text.length > 1 << 16) {
      parts.push(new TextEncoder().encode(text));
      text = '';
    }
  };
  const stack = [st];
  while (stack.length > 0) {
    const v = stack.pop();
    if (typeof v === 'number') {
      num[0] = v;
      put(`n${bits[0].toString(36)};`);
    } else if (typeof v === 'string') put(`s${v.length}:${v};`);
    else if (v === null || typeof v !== 'object') put(typeof v === 'function' ? 'f;' : `${typeof v}${String(v)};`);
    else if (seen.has(v)) put(`r${seen.get(v)};`);
    else {
      seen.set(v, seen.size);
      const items = [];
      if (ArrayBuffer.isView(v)) {
        put(`b${v.constructor.name}${v.byteLength}:`);
        parts.push(new TextEncoder().encode(text));
        text = '';
        parts.push(new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)));
      } else if (Array.isArray(v)) {
        put(`a${v.length};`);
        for (const x of v) items.push(x);
      } else if (v instanceof Map) {
        put(`m${v.size};`);
        for (const [k, x] of v) items.push(k, x);
      } else if (v instanceof Set) {
        put(`t${v.size};`);
        for (const x of v) items.push(x);
      } else {
        const keys = Object.keys(v);
        put(`o${keys.length};`);
        for (const k of keys) items.push(k, v[k]);
      }
      for (let i = items.length - 1; i >= 0; i--) stack.push(items[i]);
    }
  }
  parts.push(new TextEncoder().encode(text));
  st.selectedId = keepSel;
  const total = parts.reduce((a, p) => a + p.length, 0);
  const all = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    all.set(p, o);
    o += p.length;
  }
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', all));
  return { tick: st.tick, hash: [...d].map((b) => b.toString(16).padStart(2, '0')).join('') };
};

async function openPage(browser, vp) {
  const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL);
  await page.waitForFunction(() => !!window.__cgInspect);
  // シードを入れて創世（Tick 0 なので確認なし）
  await page.fill('#seed-input', String(SEED));
  await page.click('#btn-reset');
  return { page, errors };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function parity(browser) {
  const vp = VIEWPORTS[1];
  // A：2D のまま、通常の進行と同じ step で T まで
  const a = await openPage(browser, vp);
  await a.page.evaluate((n) => window.__cgInspect.step(n), T);
  const ha = await a.page.evaluate(HASH_IN_PAGE);
  await a.page.close();

  // B：再生・3D 切替・フィルター・最大化・ステータス開閉・一括実行の開始と中止を挟む
  const b = await openPage(browser, vp);
  const p = b.page;
  const ops = [];
  const op = async (label, fn) => {
    await fn();
    const tick = await p.evaluate(() => window.__cgInspect.state().tick);
    ops.push(`${label}（Tick ${tick}）`);
  };
  await op('再生 ×8', async () => {
    await p.click('#btn-speed');
    await p.click('#btn-speed');
    await p.click('#btn-speed');
    await p.click('#btn-toggle');
    await wait(800);
  });
  await op('3D に切替', async () => {
    await p.click('#btn-view-3d');
    await wait(1500);
  });
  await op('3D 集落の視点', async () => {
    await p.click('[data-preset="town"]');
    await wait(500);
  });
  await op('表示フィルター：すべて隠す→1つ表示→すべて表示', async () => {
    await p.click('#btn-filter');
    await p.click('#filter-all-off');
    await wait(300);
    await p.click('#filter-list input[data-key="human"]');
    await wait(300);
    await p.click('#filter-all-on');
    await p.click('#btn-filter');
  });
  await op('2D に戻す', async () => {
    await p.click('#btn-view-3d');
    await wait(300);
  });
  await op('最大化→Esc で解除', async () => {
    await p.click('#btn-maximize');
    await wait(300);
    await p.keyboard.press('Escape');
  });
  await op('ステータスを開く（指標・年代記・記録庫）→閉じる', async () => {
    await p.click('#btn-status');
    await wait(200);
    await p.click('[data-item="chronicle"]');
    await wait(200);
    await p.click('[data-item="records:chronicle"]');
    await wait(1200);
    await p.click('#status-close');
  });
  await op('停止', async () => {
    await p.click('#btn-toggle');
  });
  await op('一括実行の開始→中止', async () => {
    await p.click('#btn-fast-sim');
    await wait(400);
    await p.click('#btn-fast-sim');
    await wait(100);
  });
  const before = await p.evaluate(() => window.__cgInspect.state().tick);
  const ok = before <= T;
  if (ok) await p.evaluate((n) => window.__cgInspect.step(n), T - before);
  const hb = await p.evaluate(HASH_IN_PAGE);
  const errors = [...a.errors, ...b.errors];
  await p.close();
  return { ha, hb, ops, before, ok, errors };
}

async function shots(browser) {
  const out = [];
  for (const vp of VIEWPORTS) {
    const { page, errors } = await openPage(browser, vp);
    await page.evaluate((n) => window.__cgInspect.step(n), T);
    await wait(300);
    const measure = () =>
      page.evaluate(() => {
        const vis = (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
        const hs = [...document.querySelectorAll('#pane-simulator .btn, #pane-simulator .overlay-btn')]
          .filter(vis)
          .map((el) => Math.round(el.getBoundingClientRect().height));
        const ov = [...document.querySelectorAll('#overlay-buttons .overlay-btn')].map((el) => ({
          id: el.id,
          opacity: getComputedStyle(el).opacity,
          on: el.classList.contains('is-on'),
        }));
        const row = document.getElementById('control-row').getBoundingClientRect();
        return {
          scrollH: document.documentElement.scrollHeight,
          innerH: window.innerHeight,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
          btnHeights: [...new Set(hs)].sort((x, y) => x - y),
          overlay: ov,
          controlRowH: Math.round(row.height),
        };
      });
    const snap = async (name) => {
      const file = `${prefix}-${vp.name}-${name}.png`;
      await page.screenshot({ path: join(shotDir, file) });
      return file;
    };
    const rec = { vp, items: [] };
    rec.items.push({ name: 'シミュレータ1画面', file: await snap('sim'), m: await measure() });
    await page.click('#btn-filter');
    await wait(300);
    rec.items.push({ name: '表示フィルター', file: await snap('filter'), m: await measure() });
    await page.click('#btn-filter');
    await page.click('#btn-status');
    await wait(300);
    rec.items.push({ name: 'ステータス', file: await snap('status'), m: await measure() });
    await page.click('#status-close');
    await page.click('#btn-view-3d');
    await wait(9000);
    const cam1 = await page.evaluate(() => window.__cgView.camera());
    rec.items.push({ name: '3D 全体', file: await snap('3d-world'), m: await measure(), camera: cam1 });
    await page.click('[data-preset="town"]');
    await wait(6000);
    const cam2 = await page.evaluate(() => window.__cgView.camera());
    const town = await page.evaluate(() => window.__cgView.town());
    rec.items.push({ name: '3D 集落', file: await snap('3d-town'), m: await measure(), camera: cam2, town });
    rec.errors = errors;
    out.push(rec);
    await page.close();
  }
  return out;
}

(async () => {
  const tsc = spawnSync('npx', ['tsc', '--noEmit'], { encoding: 'utf8', shell: true });
  const build = spawnSync('npx', ['vite', 'build'], { encoding: 'utf8', shell: true });
  const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore', detached: true });
  await wait(3000);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  let par;
  let sh;
  try {
    par = await parity(browser);
    sh = await shots(browser);
  } finally {
    await browser.close();
    try {
      process.kill(-preview.pid);
    } catch {
      /* 既に終わっている */
    }
  }
  const twice = spawnSync('npx', ['tsx', 'scripts/inspection/plan3dTwice.ts', String(SEED), String(T)], { encoding: 'utf8', shell: true });
  let plan = null;
  try {
    plan = JSON.parse(twice.stdout.trim().split('\n').pop());
  } catch {
    plan = { error: twice.stderr || twice.stdout };
  }

  const fmtCam = (c) => (c ? `距離 ${c.camera.distanceM.toFixed(0)} m・高さ ${c.camera.heightM.toFixed(0)} m（注視点の高さ ${c.camera.targetHeightM.toFixed(1)} m）・三角形 ${c.triangles.toLocaleString()}・描画呼び出し ${c.calls}・${c.gpu}` : '（3D なし）');
  const L = [];
  L.push(`# UI確認 ${date} ${short}`);
  L.push('');
  L.push(`- 指示書: ${spec}`);
  L.push(`- 対象コミット: ${git('rev-parse HEAD')}`);
  L.push(`- 型チェック（tsc --noEmit）: ${tsc.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${tsc.stdout}${tsc.stderr}\n\`\`\``}`);
  L.push(`- ビルド（vite build）: ${build.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${build.stdout}${build.stderr}\n\`\`\``}`);
  L.push('- エンジンのファイル（src/engine・src/models・src/data）には触れていない（4シード×8,000tick の測定は行わない）');
  L.push('');
  L.push('## 数値不変（同じ Tick の状態ハッシュ）');
  L.push('');
  L.push(`- シード ${SEED}、Tick ${T}。ハッシュは世界の状態全体の SHA-256（scripts/parallel/stateHash.mjs と同じたどり方。UI だけの選択中の個体 selectedId は除く）`);
  L.push(`- 2D のまま進めた場合: Tick ${par.ha.tick} ${par.ha.hash}`);
  L.push(`- 操作を挟んだ場合: Tick ${par.hb.tick} ${par.hb.hash}`);
  L.push(`- 挟んだ操作: ${par.ops.join(' → ')} → 残り ${T - par.before} Tick を同じ step で進めた`);
  L.push(`- 一致: ${par.ha.hash === par.hb.hash && par.ha.tick === par.hb.tick && par.ok ? 'はい' : 'いいえ'}${par.ok ? '' : `（操作の間に Tick ${par.before} まで進み、${T} を越えた）`}`);
  L.push('');
  L.push('## 3D 描画の決定論');
  L.push('');
  L.push(plan.error ? `- 失敗: ${plan.error}` : `- シード ${plan.seed}、Tick ${plan.tick}：同じ状態から描画計画を2度組んだ指紋 ${plan.first} / ${plan.second}（${plan.first === plan.second ? '同じ' : '違う'}）`);
  L.push('');
  L.push('## 画面（シード・Tick は上と同じ）');
  for (const r of sh) {
    L.push('');
    L.push(`### ${r.vp.name === 'narrow' ? '狭い幅' : '広い幅'} ${r.vp.width}×${r.vp.height}`);
    L.push('');
    for (const it of r.items) {
      const m = it.m;
      L.push(`- ${it.name}: 縦 ${m.scrollH}/${m.innerH} px・横 ${m.scrollW}/${m.innerW} px（縦スクロール${m.scrollH > m.innerH ? 'あり' : 'なし'}）・見えているボタンの高さ ${m.btnHeights.join('/')} px・操作行 ${m.controlRowH} px・右上アイコンの不透明度 ${m.overlay.map((o) => `${o.id.replace('btn-', '')} ${o.opacity}${o.on ? '（開）' : ''}`).join('、')}`);
      if (it.camera !== undefined) L.push(`  - カメラ: ${fmtCam(it.camera)}`);
      if (it.town !== undefined) L.push(`  - 集落の範囲: ${it.town ? `半径 ${it.town.rangeM} m・施設 ${it.town.facilities}・住まい ${it.town.homes}・人 ${it.town.people}` : '建物なし'}`);
      L.push(`  - ![${it.name}](screenshots/${it.file})`);
    }
    if (r.errors.length) L.push(`- ページのエラー: ${r.errors.join(' / ')}`);
  }
  if (par.errors.length) L.push(`\n- 数値不変の確認中のページのエラー: ${par.errors.join(' / ')}`);
  L.push('');
  L.push('## 適用できなかったフィルター項目（3D）');
  L.push('');
  // 定義（src/state/DisplayFilter.ts）の in3d: false の項目と理由をそのまま写す
  const defs = readFileSync('src/state/DisplayFilter.ts', 'utf8');
  for (const m of defs.matchAll(/label: '([^']+)', in3d: false, note3d: '([^']+)'/g)) L.push(`- ${m[1]}：${m[2]}（2D だけに効く）`);
  L.push('- 3D の野生の生き物（脅威でない群れ）・洞窟・遺跡はフィルターの対象外で常に描く（2D に対応する描画がない）');
  L.push('- 「月と夜の暗さ」を隠すと 3D は昼の明るさで描き、月を出さない（2D は暗さの幕と月を描かない）');
  L.push('');
  const file = `reports/${prefix}.md`;
  writeFileSync(file, L.join('\n'));
  console.log(file);
})();
