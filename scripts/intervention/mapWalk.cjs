/**
 * 2D の地図のキー移動の通し確認：描く範囲（始まりの土地）の外の民のそばへ投入 → 視点に入れない → 2D の地図でキーで歩く
 * → 描く範囲の中の民のそばまで → 3D の視点に入る → 介入を続ける。ほかに、岩壁へキーで押し続けた時と、キーを受けてはいけない場面も見る。
 * 移動はすべて実際のキー入力（岩壁の場面だけは、検査が介入者を壁の手前へ置く）。合否は評価せず、見えた値を JSON で出す。
 *
 * 使い方: node scripts/intervention/mapWalk.cjs <URL> <画像の出力先> <shutMap.ts の JSON> [シード=1598] [投入前に進める拍=40] [入り方=control]
 * 入り方：control＝「投入して操作」、pov＝「投入」だけして 3D を開き「プレイヤー視点」ボタンで選ぶ
 */
const { chromium } = require('playwright');
const [target, out, shutFile, seed = '1598', warm = '40', via = 'control'] = process.argv.slice(2);
const G = JSON.parse(require('fs').readFileSync(shutFile, 'utf8'));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const DIRS = [[0, -1, G.N, G.S], [1, 0, G.E, G.W], [0, 1, G.S, G.N], [-1, 0, G.W, G.E]];
const cellOf = (x, y) => Math.floor(y * G.perY) * G.cols + Math.floor(x * G.perX);
/** 塞がれた辺を通らない、四方の升づたいの道（検査の側の道案内。升の中心の列） */
function route(from, to) {
  const s = cellOf(...from);
  const g = cellOf(...to);
  const prev = new Map([[s, -1]]);
  let q = [s];
  while (q.length && !prev.has(g)) {
    const nx = [];
    for (const c of q)
      for (const [dc, dr, bit, back] of DIRS) {
        const col = (c % G.cols) + dc;
        const row = Math.floor(c / G.cols) + dr;
        if (col < 0 || row < 0 || col >= G.cols || row >= G.rows) continue;
        const n = row * G.cols + col;
        if (prev.has(n) || G.shut[c] & bit || G.shut[n] & back) continue;
        prev.set(n, c);
        nx.push(n);
      }
    q = nx;
  }
  if (!prev.has(g)) return null;
  const cells = [];
  for (let c = g; c !== -1; c = prev.get(c)) cells.push(c);
  return cells.reverse().map((c) => [((c % G.cols) + 0.5) / G.perX, (Math.floor(c / G.cols) + 0.5) / G.perY]);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1480, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(target);
  await page.waitForFunction(() => !!window.__cgInspect, null, { timeout: 120000 });
  const res = { seed, warm, via };
  const me = () =>
    page.evaluate(() => {
      const s = window.__cgInspect.state();
      const a = s.agents.find((x) => x.id === s.players.manualId);
      return { tick: s.tick, motionTick: s.motionTick, x: a.x, y: a.y, energy: a.energy, sizeM: s.scale.sizeM, manual: window.__cgView.manual() };
    });
  const click = (sel) => page.click(sel, { timeout: 900000 });
  const shot = (n) => page.screenshot({ path: `${out}/${n}.png`, timeout: 300000 }).catch((e) => errors.push(`画像 ${n}: ${e.message}`));
  const held = new Set();
  const press = async (want) => {
    for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
    for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
  };
  const inHome = (p) => p.x >= G.home.x && p.y >= G.home.y && p.x <= G.home.x + 1 && p.y <= G.home.y + 1;
  const short = (p) => ({ tick: p.tick, x: +p.x.toFixed(5), y: +p.y.toFixed(5), energy: +p.energy.toFixed(3), inHome: inHome(p) });

  await page.fill('#seed-input', seed);
  await click('#btn-reset');
  if ((await page.textContent('#btn-reset')).includes('本当に')) await click('#btn-reset');
  await page.evaluate((n) => { while (window.__cgInspect.state().tick < n) window.__cgInspect.step(30); }, Number(warm));

  // 描く範囲の外にいる民のうち、まわりにいちばん人の多い人を選んで（地図で選んだのと同じ状態）投入する
  res.target = await page.evaluate((home) => {
    const s = window.__cgInspect.state();
    const inside = (a) => a.x >= home.x && a.y >= home.y && a.x <= home.x + 1 && a.y <= home.y + 1;
    const near = (a) => s.agents.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= 60 / s.scale.sizeM).length;
    const outs = s.agents.filter((a) => !inside(a));
    if (!outs.length) return null;
    const a = outs.reduce((p, q) => (near(q) > near(p) ? q : p));
    s.selectedId = a.id;
    return { id: a.id, species: a.species, people60m: near(a), outside: outs.length, all: s.agents.length };
  }, G.home);
  if (via === 'pov') {
    await click('#btn-pc-insert');
    await click('#btn-view-3d');
    await click('#btn-pov');
  } else await click('#btn-pc-control');
  await wait(3000);
  res.inserted = short(await me());
  res.povAtStart = await page.evaluate(() => window.__cgView.pov()?.id ?? null);
  res.povToast = await page.textContent('#ticker');

  // 視点に入れなければ画面が自分で 2D の地図へ戻る（3d34cc5 から）。戻らない版では、3D の全体の視点のままのキー（動かないはず）を見てから戻す
  res.backTo2d = !(await page.$('#btn-view-3d.is-on'));
  if (!res.backTo2d) {
    await page.keyboard.down('w');
    await wait(1000);
    await page.keyboard.up('w');
    res.keyIn3dNoPov = short(await me());
    await click('#btn-view-3d');
  }
  await shot(`${seed}-1-map`);

  // 1回押して歩く。キーごとの向き・速さ
  res.keys = [];
  for (const k of ['w', 's', 'a', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    const p = await me();
    await page.keyboard.down(k);
    await wait(1000);
    await page.keyboard.up(k);
    await wait(100);
    const q = await me();
    res.keys.push({ key: k, dxM: +((q.x - p.x) * p.sizeM).toFixed(2), dyM: +((q.y - p.y) * p.sizeM).toFixed(2), seconds: +(q.manual.log.seconds - p.manual.log.seconds).toFixed(2) });
  }
  await shot(`${seed}-2-follow`);

  // 受けてはいけない場面：文字入力中・ステータスを開いている間・Ctrl を伴うキー・ロアのタブ・上下のキー
  res.ignored = {};
  const still = async (name, before, after, key = 'w') => {
    await before();
    const p = await me();
    await page.keyboard.down(key);
    await wait(500);
    await page.keyboard.up(key);
    const q = await me();
    res.ignored[name] = Math.hypot(q.x - p.x, q.y - p.y) * p.sizeM;
    await after();
  };
  await still('シード欄に入力中', () => page.focus('#seed-input'), () => page.evaluate(() => document.activeElement.blur()));
  await still('ステータスを開いている間', () => click('#btn-status'), () => page.evaluate(() => document.getElementById('btn-status').click()));
  await still('ロアのタブ', () => click('#tab-lore'), () => click('#tab-simulator'));
  await still('Ctrl を伴う D', () => page.keyboard.down('Control'), () => page.keyboard.up('Control'), 'd');
  await still('Space', async () => page.evaluate(() => document.activeElement.blur()), async () => {}, ' ');

  // 描く範囲の中の民のそばまで、Shift（高速）とキーだけで歩く
  const start = await me();
  const goals = await page.evaluate((home) => {
    const s = window.__cgInspect.state();
    const m = s.agents.find((x) => x.id === s.players.manualId);
    const IN = 0.03;
    return s.agents
      .filter((a) => a !== m && a.x >= home.x + IN && a.y >= home.y + IN && a.x <= home.x + 1 - IN && a.y <= home.y + 1 - IN)
      .map((a) => ({ id: a.id, species: a.species, x: a.x, y: a.y, d: Math.hypot(a.x - m.x, a.y - m.y) }))
      .sort((p, q) => p.d - q.d);
  }, G.home);
  let goal = null;
  let path = null;
  for (const g of goals.slice(0, 40)) if ((path = route([start.x, start.y], [g.x, g.y]))) { goal = g; break; }
  res.goal = goal && { id: goal.id, species: goal.species, straightM: Math.round(goal.d * start.sizeM), routeCells: path.length };
  const trail = [];
  let crossed = 0;
  if (path) {
    path.push([goal.x, goal.y]);
    let i = 0;
    const t0 = Date.now();
    let last = start;
    let energyAt = Date.now();
    const HALF = 0.3 / G.perX;
    while (i < path.length && Date.now() - t0 < 1500000) {
      const p = await me();
      if (cellOf(p.x, p.y) !== cellOf(last.x, last.y) && !route([last.x, last.y], [p.x, p.y])) crossed++;
      last = p;
      // 通り過ぎた道の升は飛ばす
      for (let k = Math.min(path.length - 2, i + 6); k > i; k--) if (cellOf(p.x, p.y) === cellOf(...path[k])) { i = k; break; }
      const [tx, ty] = path[i];
      const dx = tx - p.x;
      const dy = ty - p.y;
      const end = i === path.length - 1;
      const tol = end ? 8 / p.sizeM : HALF;
      if (Math.abs(dx) <= tol && Math.abs(dy) <= tol) { i++; continue; }
      const want = new Set();
      if (Math.abs(dx) > tol) want.add(dx > 0 ? 'd' : 'a');
      if (Math.abs(dy) > tol) want.add(dy > 0 ? 's' : 'w');
      if (!end || Math.hypot(dx, dy) * p.sizeM > 40) want.add('Shift');
      await press(want);
      if (Date.now() - energyAt > 10000) { energyAt = Date.now(); trail.push(short(p)); }
      await wait(30);
    }
    await press(new Set());
    res.walkSeconds = Math.round((Date.now() - t0) / 1000);
    res.waypointsReached = `${i}/${path.length}`;
  }
  const end = await me();
  res.walk = { from: short(start), to: short(end), walkedM: Math.round(end.manual.log.meters - start.manual.log.meters), energyUsed: +(start.energy - end.energy).toFixed(3), 通れない側へ抜けた回数: crossed, trail };
  res.info = await page.textContent('#act-info');
  await shot(`${seed}-3-arrived`);

  // 3D の視点に入る（画面のボタンだけ）
  await click('#btn-view-3d');
  await click('#btn-pov');
  await page.waitForFunction(() => window.__cgView.pov()?.id != null, null, { timeout: 120000 }).catch(() => {});
  res.pov = await page.evaluate(() => window.__cgView.pov()?.id ?? null);
  const pv = await me();
  await page.keyboard.down('w');
  await wait(1500);
  await page.keyboard.up('w');
  const pw = await me();
  res.povWalkM = +(Math.hypot(pw.x - pv.x, pw.y - pv.y) * pv.sizeM).toFixed(3);
  await shot(`${seed}-4-pov`);
  // 介入を続ける：止まったまま行いを1つ頼む（1 Tick だけ進む）
  await page.evaluate(() => document.querySelector('#act-row [data-act="gather"]').click());
  res.act = await page.evaluate(() => { const s = window.__cgInspect.state(); return { acts: s.players.acts ?? [], waiting: s.players.orders?.length ?? 0 }; });
  res.actToast = await page.textContent('#ticker');

  // 岩壁：いまの所にいちばん近い、東が塞がれた立てる升の中心へ検査が置き、D を押し続ける
  await click('#btn-view-3d');
  const at = await me();
  const cx = Math.floor(at.x * G.perX);
  const cy = Math.floor(at.y * G.perY);
  let wall = null;
  for (let r = 1; r < 200 && !wall; r++)
    for (let c = cx - r; c <= cx + r && !wall; c++)
      for (let q = cy - r; q <= cy + r; q++) {
        const n = q * G.cols + c;
        if (Math.max(Math.abs(c - cx), Math.abs(q - cy)) === r && c > 0 && q > 0 && c < G.cols - 1 && q < G.rows - 1 && !G.noStart[n] && G.shut[n] & G.E) { wall = [c, q]; break; }
      }
  if (wall) {
    await page.evaluate(([x, y]) => { const s = window.__cgInspect.state(); const a = s.agents.find((o) => o.id === s.players.manualId); a.x = x; a.y = y; }, [(wall[0] + 0.5) / G.perX, (wall[1] + 0.5) / G.perY]);
    const p = await me();
    await press(new Set(['Shift', 'd']));
    await wait(6000);
    await press(new Set());
    const q = await me();
    res.wall = { cell: wall, edgeX: (wall[0] + 1) / G.perX, from: short(p), to: short(q), askedM: +(q.manual.log.meters - p.manual.log.meters).toFixed(1), movedM: +(Math.hypot(q.x - p.x, q.y - p.y) * p.sizeM).toFixed(2) };
  }
  res.errors = errors;
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
