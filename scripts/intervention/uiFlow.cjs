/**
 * 画面からの介入の通し確認：起動 → 投入して操作 → 移動 → 行い → 拍を進める → 行いの跡 → 介入なしとの比較。
 * 合否は評価せず、見えた値を JSON で出す。
 *
 * 使い方: node scripts/intervention/uiFlow.cjs <URL、または cdp:<ポート>> <画像の出力先> [シード=1598] [投入前に進める拍=100]
 *   cdp:<ポート> は、--remote-debugging-port を付けて起動した Electron（exe）につなぐ
 */
const { chromium } = require('playwright');
const [target, out, seed = '1598', warm = '100'] = process.argv.slice(2);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const cdp = target.startsWith('cdp:');
  const browser = cdp ? await chromium.connectOverCDP(`http://127.0.0.1:${target.slice(4)}`) : await chromium.launch();
  const page = cdp ? browser.contexts()[0].pages()[0] : await browser.newPage({ viewport: { width: 1480, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  if (!cdp) await page.goto(target);
  await page.waitForFunction(() => !!window.__cgInspect, null, { timeout: 120000 });
  const res = {};
  const world = () =>
    page.evaluate(() => {
      const s = window.__cgInspect.state();
      const a = s.agents.find((x) => x.id === s.players.manualId);
      return { tick: s.tick, motionTick: s.motionTick, manual: s.players.manualId ?? null, at: a ? [a.x, a.y] : null, orders: s.players.orders?.length ?? 0, acts: s.players.acts ?? [] };
    });
  const click = (sel) => page.click(sel, { timeout: 900000 });
  /** ボタンで進め、一括実行の終わりを待つ */
  const beats = async (sel) => {
    const t0 = (await world()).tick;
    await click(sel);
    await page.waitForFunction((t) => window.__cgInspect.state().tick > t && document.getElementById('btn-fast-sim').textContent.includes('20,000T'), t0, { timeout: 600000 });
    return [t0, (await world()).tick];
  };
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png`, timeout: 120000 }).catch((e) => errors.push(`画像 ${n}: ${e.message}`));

  await page.fill('#seed-input', seed);
  await click('#btn-reset');
  if ((await page.textContent('#btn-reset')).includes('本当に')) await click('#btn-reset');
  res.actRowBefore = await page.isVisible('#act-row');
  // 投入の前までは、画面と同じ engine.step() で進める（検査用の口）。人のそばへの投入は、地図で人を選んだのと同じ状態にして行う
  for (let k = 0; k < Number(warm); k += 5) await page.evaluate(() => { const t = window.__cgInspect.state().tick + 5; while (window.__cgInspect.state().tick < t) window.__cgInspect.step(30); });
  res.target = await page.evaluate(() => {
    const s = window.__cgInspect.state();
    const near = (a) => s.agents.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= 15 / s.scale.sizeM).length;
    const hs = s.agents.filter((a) => a.species === 'highlander');
    const a = hs.reduce((p, q) => (near(q) > near(p) ? q : p));
    s.selectedId = a.id;
    return { id: a.id, people15m: near(a) };
  });
  await click('#btn-pc-control');
  // 3D の始まりと視点の切り替えを待つ（ソフトウェア描画では遅い。始まらなければ、視点なしで続ける）
  await page.waitForFunction(() => window.__cgView.pov()?.id != null, null, { timeout: 90000 }).catch(() => {});
  res.inserted = await world();
  res.heldAtStart = await page.evaluate(() => { const s = window.__cgInspect.state(); const a = s.agents.find((x) => x.id === s.players.manualId); return { 塩貨: a.wealth, 蓄え: a.larder, 潮珀: a.spatial.amber, 手袋: a.hasGloves, 道具: a.hasTool, 武具: a.hasWeapon }; });
  res.pov = await page.evaluate(() => window.__cgView.pov()?.id ?? null);
  res.actRow = await page.isVisible('#act-row');
  res.info = await page.textContent('#act-info');
  await shot('1-inserted');
  if (res.pov !== null) {
    await page.keyboard.down('w');
    await wait(1500);
    await page.keyboard.up('w');
  }
  res.moved = (await world()).at;
  // ソフトウェア描画では 3D のまま進めるととても遅いので、拍を進める間は 2D の地図に戻す（手動操作と行いの行は残る）
  await click('#btn-view-3d');
  res.actRow2d = await page.isVisible('#act-row');
  // 投入したばかりの人は、まだ何も見聞きしていない。語れる話ができるまで（最大12拍）1拍ずつ待ち、語る直前に近い人のそばへ立つ
  res.waited = [];
  for (let k = 0; k < 12; k++) {
    res.waited.push(await beats('#btn-beat-1'));
    if (await page.$('#act-row [data-topic]:not([disabled])')) break;
  }
  await page.evaluate(() => {
    const s = window.__cgInspect.state();
    const me = s.agents.find((x) => x.id === s.players.manualId);
    const o = s.agents.filter((x) => x !== me).reduce((p, q) => (Math.hypot(q.x - me.x, q.y - me.y) < Math.hypot(p.x - me.x, p.y - me.y) ? q : p));
    me.x = o.x + 2 / s.scale.sizeM;
    me.y = o.y;
  });
  // 地図で置く：離れた所は断られる（画面のまん中から外れた所を押す）
  const before = (await world()).at;
  await click('#btn-manual-place');
  const box = await page.locator('#world-canvas').boundingBox();
  await page.mouse.click(box.x + box.width * 0.2, box.y + box.height * 0.2);
  await wait(300);
  const afterPlace = (await world()).at;
  res.placeFar = { movedM: Math.hypot(afterPlace[0] - before[0], afterPlace[1] - before[1]) * 6100, toast: await page.textContent('#ticker') };
  res.tellable = await page.$$eval('#act-row [data-topic]', (bs) => bs.map((b) => [b.textContent, !b.disabled]));
  const topic = await page.$('#act-row [data-topic]:not([disabled])');
  if (topic) await topic.click();
  await click('#act-row [data-act="store"]');
  await click('#act-row [data-act="write"]');
  // 手渡す・助けを呼ぶ・戦う（1拍に1つずつ、下の20拍の間に行われる）
  for (const sel of ['[data-goods="food"]', '[data-goods="coin"]', '[data-goods="gloves"]', '[data-act="fight"]']) await click(`#act-row ${sel}`);
  // 話す言葉の選び口・採る・売り込む
  res.langs = await page.$$eval('#act-lang option', (os) => os.map((o) => [o.textContent, !o.disabled, o.selected]));
  for (const k of ['gather', 'sell']) await click(`#act-row [data-act="${k}"]`);
  // 助けを呼ぶのは、困りごとに行き詰まって（民と同じ拍数だけ待って）から、まだ求めていない時だけ押せる
  res.helpEnabled = await page.$eval('#act-row [data-act="help"]', (b) => !b.disabled);
  if (res.helpEnabled) await click('#act-row [data-act="help"]');
  res.queued = (await world()).orders;
  res.toast = await page.textContent('#ticker');
  res.actsNow = (await world()).acts.length;
  await beats('#btn-beat-1');
  res.afterOne = (await world()).acts.map((a) => [a.tick, a.kind, a.ok, a.note]);
  await shot('2-act');
  await beats('#btn-beat-20');
  await click('#btn-pc-compare');
  await page.waitForFunction(() => document.querySelector('#pc-compare table'), null, { timeout: 900000 });
  res.compare = await page.$$eval('#pc-compare tr', (rs) => rs.map((r) => [...r.children].map((c) => c.textContent).join(' | ')));
  res.infoAfter = await page.textContent('#act-info');
  res.actsAll = (await world()).acts.map((x) => [x.tick, x.kind, x.goods ?? '', x.ok, x.note]);
  res.actsPanel = await page.textContent('#pc-acts');
  await page.evaluate(() => document.getElementById('pc-acts').scrollIntoView());
  await shot('3-after');
  res.end = await world();
  res.errors = errors;
  console.log(JSON.stringify(res, null, 1));
  if (!cdp) await browser.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
