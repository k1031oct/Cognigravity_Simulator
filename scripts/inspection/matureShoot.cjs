/**
 * プレイヤー視点の成熟した集落での再撮影（docs/player-viewpoint-mature-settlement-reshoot-2026-12-13.md）
 *
 * 撮影状態の選択は scripts/inspection/matureScanWeb.cjs（画面と同じ世界で 3D 場面を組み、povNearby と同じ定義で数える）。
 * Node（matureScan.ts）の世界は画面と Tick 80 前後から食い違うので、選択には画面の世界の結果を使う。
 * 選んだシード・Tick を画面で再現し、候補の個体を選んでプレイヤーを1人だけ投入し、Tick を進めずに停止したまま撮る。
 * 報告は数字と確認結果だけ（評価はしない）。src/ は変えない。
 *
 * 使い方: pnpm run build && node scripts/inspection/matureShoot.cjs <scanWeb の JSON ファイル（複数可、カンマ区切り。条件を満たした最上位を撮る）> [Node の scan の JSON（比較用）]
 */
const { spawn, spawnSync, execSync } = require('node:child_process');
const { mkdirSync, writeFileSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { stepToBeat } = require('./hashInPage.cjs');

const SPEC = 'docs/player-viewpoint-mature-settlement-reshoot-2026-12-13.md';
const [scanFiles = '', nodeScanFile = ''] = process.argv.slice(2);
const PORT = 4183;
const URL = `http://localhost:${PORT}/`;
const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 390, height: 844 };

const git = (a) => execSync(`git ${a}`, { encoding: 'utf8' }).trim();
const short = git('rev-parse --short HEAD');
const now = new Date();
const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const prefix = `${date}-${short}-mature`;
const shotDir = 'reports/screenshots';
mkdirSync(shotDir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const scans = scanFiles
  .split(',')
  .filter(Boolean)
  .map((f) => JSON.parse(readFileSync(f, 'utf8').trim().split('\n').pop()));
const nodeScan = nodeScanFile ? JSON.parse(readFileSync(nodeScanFile, 'utf8').trim().split('\n').pop()) : null;
const chosen = scans.find((x) => x.best) ?? null;
const pick = chosen ? chosen.best : (scans.find((x) => x.closest) ?? {}).closest;
const SEED = chosen ? chosen.seed : scans[0].seed;
const TICK = pick.tick;
const AGENT = pick.agentId;
const detail = pick.detail ?? null;

(async () => {
  const t0 = Date.now();
  const tsc = spawnSync('npx', ['tsc', '--noEmit'], { encoding: 'utf8', shell: true });
  const build = spawnSync('npx', ['vite', 'build'], { encoding: 'utf8', shell: true });
  const preview = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore', detached: true });
  await wait(3000);
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const r = { errors: [], shots: [] };
  try {
    const page = await browser.newPage({ viewport: WIDE });
    page.on('pageerror', (e) => r.errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && r.errors.push(m.text()));
    await page.goto(URL);
    await page.waitForFunction(() => !!window.__cgInspect);
    await page.fill('#seed-input', String(SEED));
    await page.click('#btn-reset');
    await stepToBeat(page, TICK);
    const tickOf = () => page.evaluate(() => window.__cgInspect.state().tick);
    // 候補の個体を選び（UI の選択だけ）、プレイヤーを1人投入する
    r.selected = await page.evaluate((id) => {
      const st = window.__cgInspect.state();
      const a = st.agents.find((x) => x.id === id);
      if (!a) return null;
      st.selectedId = a.id;
      return { id: a.id, species: a.species, x: a.x, y: a.y, outdoor: a.spatial.placeId === null };
    }, AGENT);
    r.sameAsScan = r.selected ? Math.abs(r.selected.x - pick.x) < 1e-12 && Math.abs(Math.max(0.34, Math.min(0.6, r.selected.y)) - pick.y) < 1e-12 : false;
    await page.click('#btn-pc-insert');
    r.player = await page.evaluate(() => {
      const st = window.__cgInspect.state();
      const rec = st.players.list[st.players.list.length - 1];
      const a = st.agents.find((x) => x.id === rec.agentId);
      return { id: a.id, policy: rec.policy, role: a.role, x: a.x, y: a.y, outdoor: a.spatial.placeId === null, count: st.players.list.length };
    });
    // 投入位置から最寄りの人（プレイヤーを除く。選択した個体と、それ以外で最も近い人）
    r.nearestPeople = await page.evaluate(([pid, sid]) => {
      const st = window.__cgInspect.state();
      const me = st.agents.find((x) => x.id === pid);
      const S = st.scale.sizeM;
      const list = st.agents
        .filter((x) => x.id !== pid)
        .map((x) => ({ id: x.id, species: x.species, distM: Math.round(Math.hypot(x.x - me.x, x.y - me.y) * S * 10) / 10 }))
        .sort((a, b) => a.distM - b.distM);
      return { selected: list.find((x) => x.id === sid) ?? null, other: list.find((x) => x.id !== sid) ?? null };
    }, [r.player.id, AGENT]);
    r.time = await page.textContent('#game-time');
    r.tickInserted = await tickOf();
    r.motionInserted = await page.evaluate(() => window.__cgInspect.state().motionTick);
    await page.click('#btn-view-3d');
    await wait(6000);
    await page.click('#btn-pov');
    await wait(300);
    if (await page.isVisible('#pov-list')) await page.click('#pov-list .pov-item >> nth=0');
    await wait(6000);
    r.filter = await page.evaluate(() => {
      const all = [...document.querySelectorAll('#filter-list input[type="checkbox"]')];
      return { total: all.length, on: all.filter((i) => i.checked).length };
    });
    r.sceneTick = await page.evaluate(() => window.__cgView.povProbe(1)?.tick ?? null);
    r.near = {};
    for (const rad of [30, 60, 120]) r.near[rad] = await page.evaluate((x) => window.__cgView.povNearby(x), rad);
    const shoot = async (name, label, angleDeg, file) => {
      await wait(4000);
      const pov = await page.evaluate(() => window.__cgView.pov());
      const cam = await page.evaluate(() => window.__cgView.camera());
      const sceneTick = await page.evaluate(() => window.__cgView.povProbe(1)?.tick ?? null);
      await page.screenshot({ path: join(shotDir, file) });
      r.shots.push({ name, label, angleDeg, file, pov, cam, sceneTick, tick: await tickOf(), vp: page.viewportSize() });
    };
    for (const [deg, label] of [
      [0, '基本の正面'],
      [90, '右 90 度'],
      [180, '後ろ 180 度'],
      [270, '左 270 度'],
    ]) {
      await page.click('#btn-pov-front');
      if (deg) await page.evaluate((rad) => window.__cgView.look(rad / 0.005, 0), (deg * Math.PI) / 180);
      await shoot('wide', label, deg, `${prefix}-wide-${deg}.png`);
    }
    // 狭い幅：120m 以内の施設と住まいの重心へ（5m 未満なら最寄りの施設へ）
    await page.setViewportSize(NARROW);
    await wait(3000);
    await page.click('#btn-pov-front');
    let aim = null;
    if (detail) {
      const pl = r.player;
      const tgt = detail.centroid && detail.centroid.distM >= 5 ? { ...detail.centroid, what: '120m 以内の施設と住まいの重心' } : detail.nearestFacility ? { ...detail.nearestFacility, what: '最寄りの施設' } : null;
      if (tgt) {
        const want = Math.atan2(tgt.y - pl.y, tgt.x - pl.x);
        const base = (await page.evaluate(() => window.__cgView.pov())).baseYaw;
        let delta = want - base;
        while (delta > Math.PI) delta -= 2 * Math.PI;
        while (delta < -Math.PI) delta += 2 * Math.PI;
        await page.evaluate((d) => window.__cgView.look(d / 0.005, 0), delta);
        aim = { ...tgt, deltaDeg: (delta * 180) / Math.PI };
      }
    }
    r.aim = aim;
    await shoot('narrow', aim ? `${aim.what}へ` : '正面（向ける先がない）', aim ? aim.deltaDeg : 0, `${prefix}-narrow-built.png`);
    r.narrowLayout = await page.evaluate(() => ({ scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight }));
    // 広い幅の通常の集落視点（位置関係の参照）
    await page.setViewportSize(WIDE);
    await wait(3000);
    await page.click('[data-preset="town"]');
    await wait(5000);
    const town = await page.evaluate(() => window.__cgView.town());
    const cam = await page.evaluate(() => window.__cgView.camera());
    const file = `${prefix}-wide-town.png`;
    await page.screenshot({ path: join(shotDir, file) });
    r.town = { town, cam, file, tick: await tickOf() };
    r.tickEnd = await tickOf();
    await page.close();
  } catch (e) {
    r.failed = String(e && e.stack ? e.stack : e);
  } finally {
    await browser.close();
    try {
      process.kill(-preview.pid);
    } catch {
      /* 既に終わっている */
    }
  }

  const changed = git('diff --name-only 46abb9b HEAD');
  const work = git('status --porcelain');
  const f1 = (v, d = 1) => (typeof v === 'number' && Number.isFinite(v) ? v.toFixed(d) : String(v));
  const L = [];
  L.push(`# プレイヤー視点の成熟した集落での再撮影 ${date} ${short}`);
  L.push('');
  L.push(`- 指示書: ${SPEC}`);
  L.push(`- 対象コミット: ${git('rev-parse HEAD')}`);
  L.push(`- 型チェック（tsc --noEmit）: ${tsc.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${tsc.stdout}${tsc.stderr}\n\`\`\``}`);
  L.push(`- ビルド（vite build）: ${build.status === 0 ? '通過' : `失敗\n\n\`\`\`text\n${build.stdout}${build.stderr}\n\`\`\``}`);
  L.push(`- 指示書の追加（46abb9b）から対象コミットまでに変更したファイル: ${changed.split('\n').filter(Boolean).map((f) => `\`${f}\``).join('、')}（src/ の変更 ${changed.split('\n').some((f) => f.startsWith('src/')) ? 'あり' : 'なし'}）`);
  L.push(`- 撮影時の作業ツリーの未コミットの変更: ${work ? work.split('\n').map((l) => `\`${l.trim()}\``).join('、') : 'なし'}`);
  L.push(`- 描画はソフトウェア（swiftshader）。三角形数・描画呼び出し数は場面の数字、実機 GPU の性能は対象外。確認全体の所要 ${Math.round((Date.now() - t0) / 1000)} 秒`);
  L.push('');
  L.push('## 撮影状態の選択');
  L.push('');
  L.push('- 数え方: 同じシードを進め、ゲーム内時刻 9〜15 時の Tick ごとに 3D 場面（buildScene3D）を組み、屋外の生存中の個体を選んだ場合の投入位置（y を 0.34〜0.60 へ制限した後）から、povNearby と同じ定義（FACILITY_MODELS・isHomeModel・場面の人・生き物の数）で数えた（scripts/inspection/matureScan.ts）');
  L.push('- 条件: 120m 以内に施設 1 以上・住まい 1 以上・対象以外の人 5 人以上。順位: 見通し 300m 以上 → 120m 以内の施設と住まいの合計 → 60m 以内の人 → 120m 以内の人 → 最寄りの施設または住まいが近い順');
  L.push('- 画面の世界で数えた（scripts/inspection/matureScanWeb.cjs。vite の開発サーバーで開いたアプリの同じページの中で buildScene3D・FACILITY_MODELS・isHomeModel を import）。Node（tsx）の世界はシード 1000 で Tick 80 に浮動小数の末尾から画面と食い違い始め、Tick 400 で人数も違う（Node 225 人・画面 217 人）ため、Node の結果では選ばない');
  if (nodeScan) L.push(`- 参考（Node の世界、選択には使わない）: シード ${nodeScan.seed}・Tick ${nodeScan.from}〜${nodeScan.to} で条件を満たした候補 ${nodeScan.okCount}・最上位 Tick ${nodeScan.best?.tick} #${nodeScan.best?.agentId}（画面の世界には #${nodeScan.best?.agentId} がいなかった）`);
  for (const s of scans) {
    L.push(`- シード ${s.seed}・Tick ${s.from}〜${s.to}: 9〜15 時の Tick ${s.ticksInWindow}・調べた候補（Tick×屋外の個体）${s.examined.toLocaleString()}・条件を満たした候補 ${s.okCount.toLocaleString()}${s.best ? `・最上位 Tick ${s.best.tick}（${f1(s.best.hour, 2)} 時）#${s.best.agentId}（${s.best.species}）施設 ${s.best.r120.facilities}・住まい ${s.best.r120.homes}・人 ${s.best.r120.people}（60m 以内 ${s.best.r60.people}）・見通し ${s.best.visibilityM} m・最寄りの建物 ${s.best.nearestBuiltM} m` : ''}`);
    if (!s.best && s.closest) L.push(`  - 最も近い候補: Tick ${s.closest.tick} #${s.closest.agentId} 施設 ${s.closest.r120.facilities}・住まい ${s.closest.r120.homes}・人 ${s.closest.r120.people}`);
  }
  if (r.failed) L.push(`- 撮影の失敗: ${r.failed}`);
  else {
    L.push(`- 選択: シード ${SEED}・Tick ${r.tickInserted}・ゲーム内時刻 ${r.time}・選択した個体 #${r.selected?.id}（${r.selected?.species}、${r.selected?.outdoor ? '屋外' : '屋内'}、座標 (${f1(r.selected?.x, 4)}, ${f1(r.selected?.y, 4)})）・探索の結果と同じ位置 ${r.sameAsScan ? 'はい' : 'いいえ'}`);
    L.push(`- 投入したプレイヤー: #${r.player.id}・方針 ${r.player.policy}（${r.player.role}）・投入位置 (${f1(r.player.x, 4)}, ${f1(r.player.y, 4)})・${r.player.outdoor ? '屋外' : '屋内'}・投入した人数 ${r.player.count}`);
    L.push(`- 投入後の拍の進行: 投入時 ${r.tickInserted} → 撮影の終わり ${r.tickEnd}（停止したまま）`);
    L.push(`- 表示フィルター: ${r.filter.on}/${r.filter.total} 項目を表示（既定の全て表示）`);
    L.push(`- 3D 場面の Tick: ${r.sceneTick}（世界の動作の Tick ${r.motionInserted}・拍 ${r.tickInserted}）`);
    L.push('');
    L.push('## 対象の周り（撮影状態の povNearby）');
    L.push('');
    L.push('| 半径 | 施設 | 住まい | 対象以外の人 | 生き物 |');
    L.push('|---|---|---|---|---|');
    for (const rad of [30, 60, 120]) {
      const n = r.near[rad];
      L.push(`| ${rad} m | ${n?.facilities ?? '-'} | ${n?.homes ?? '-'} | ${n?.people ?? '-'} | ${n?.creatures ?? '-'} |`);
    }
    L.push('');
    if (detail) {
      L.push(`- 最寄りの施設: ${detail.nearestFacility ? `${detail.nearestFacility.model}・${detail.nearestFacility.distM} m` : 'なし'}`);
      L.push(`- 最寄りの住まい: ${detail.nearestHome ? `${detail.nearestHome.model}・${detail.nearestHome.distM} m` : 'なし'}`);
      const np = r.nearestPeople;
      L.push(`- 最寄りの人（プレイヤーを除く）: 選択した個体 #${np.selected?.id}（${np.selected?.species}）${np.selected?.distM} m、それ以外で最も近い #${np.other?.id}（${np.other?.species}）${np.other?.distM} m`);
      L.push(`- 120m 以内の施設と住まい ${detail.builtWithin120} 件の重心: ${detail.centroid ? `投入位置から ${detail.centroid.distM} m` : 'なし'}（探索時の場面で計算）`);
    }
    const n = r.near[120];
    const lack = [];
    if (!n || n.facilities < 1) lack.push('施設');
    if (!n || n.homes < 1) lack.push('住まい');
    if (!n || n.people < 5) lack.push('人');
    r.lack = lack;
    L.push(`- 撮影条件（120m 以内に施設 1・住まい 1・人 5 以上）: ${lack.length ? `満たさない（${lack.join('・')}）` : '満たす'}`);
    L.push('');
    L.push('## 撮影');
    L.push('');
    for (const s of r.shots) {
      const p = s.pov;
      L.push(`### ${s.name === 'wide' ? '広い幅 1440×900' : '狭い幅 390×844'}・${s.label}`);
      L.push('');
      L.push(`- 向き: 基本の正面から ${f1(s.angleDeg, 1)} 度（見回しの角度 ${f1(p.lookYaw, 3)} rad・基本の向き ${f1(p.baseYaw, 3)} rad）・世界の拍 ${s.tick}・3D 場面の Tick ${s.sceneTick}・画面 ${s.vp.width}×${s.vp.height}`);
      L.push(`- カメラの高さ ${f1(p.camera.y, 2)} m（足元から ${f1(p.eyeHeightM, 2)} m）・画角 ${p.fov} 度・霧の濃さ ${p.fogDensity.toExponential(2)}（見通し約 ${Number.isFinite(p.visibilityM) ? Math.round(p.visibilityM) : '∞'} m）`);
      L.push(`- 三角形 ${s.cam.triangles.toLocaleString()}・描画呼び出し ${s.cam.calls}・GPU ${s.cam.gpu}（ソフトウェア描画）`);
      if (lack.length) L.push(`- 撮影条件を満たしていない: ${lack.join('・')}`);
      L.push(`- ![${s.label}](screenshots/${s.file})`);
      L.push('');
    }
    if (r.aim) L.push(`- 狭い幅の向ける先: ${r.aim.what}（投入位置から ${r.aim.distM} m）・縦 ${r.narrowLayout.scrollH}/${r.narrowLayout.innerH} px`);
    L.push('');
    L.push('### 広い幅 1440×900・通常の集落視点（位置関係の参照）');
    L.push('');
    const t = r.town;
    L.push(`- 世界の拍 ${t.tick}・${t.town ? `範囲 ${Math.round(t.town.rangeM ?? 0)} m に施設 ${t.town.facilities ?? '-'}・住まい ${t.town.homes ?? '-'}・人 ${t.town.people ?? '-'}` : '集落の視点の数字なし'}`);
    L.push(`- カメラ 距離 ${f1(t.cam.camera.distanceM, 0)} m・高さ ${f1(t.cam.camera.heightM, 0)} m・三角形 ${t.cam.triangles.toLocaleString()}・描画呼び出し ${t.cam.calls}・GPU ${t.cam.gpu}`);
    L.push(`- ![通常の集落視点](screenshots/${t.file})`);
    if (r.errors.length) L.push(`- ページのエラー: ${r.errors.join(' / ')}`);
  }
  L.push('');
  L.push('## 未達・確認できなかった項目');
  L.push('');
  if (r.lack && r.lack.length) L.push(`- 撮影条件の未達: ${r.lack.join('・')}`);
  L.push('- 実機 GPU の性能（今回の対象外。ソフトウェア描画のみ）');
  L.push('- 最寄りの施設・住まいの距離と重心は、探索時（開発サーバーの同じ世界・同じ Tick）の場面から計算した（撮影のページの場面からは読み出していない）');
  L.push('- Node（tsx）と画面（Chromium）で同じシードの世界が食い違う原因は調べていない（今回の範囲外。src/ は変えていない）');
  if (r.failed) L.push('- 撮影が途中で失敗した（上の撮影の失敗を参照）');
  L.push('');
  const out = `reports/${prefix}.md`;
  writeFileSync(out, L.join('\n'));
  console.log(out);
})();
