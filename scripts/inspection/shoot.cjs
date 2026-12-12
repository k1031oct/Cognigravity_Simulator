/**
 * 終了時の写しを PNG にする（Electron の見えない窓の canvas で描く。アプリの画面や世界には触らない）
 *
 * 使い方: electron scripts/inspection/shoot.cjs <写しの置き場所> <画像の置き場所> <ファイル名の頭>
 * 全シードの全体図と、建物（施設と住まいの合計）が最も多いシードの集落の拡大図を作り、<写しの置き場所>/images.json に一覧を書く。
 */
const { app, BrowserWindow } = require('electron');
const { mkdirSync, readFileSync, readdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const PX = 1400;
/** 集落の拡大図の一辺（m） */
const TOWN_M = 700;
const [from, to, prefix] = process.argv.slice(-3);

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('about:blank');
  await win.webContents.executeJavaScript(`${readFileSync(join(__dirname, 'draw.js'), 'utf8')};window.draw = draw;0`);
  const shots = readdirSync(from).filter((f) => /^\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(join(from, f), 'utf8')));
  if (shots.length === 0) throw new Error('写しがありません');
  mkdirSync(to, { recursive: true });
  const images = [];
  const shoot = async (s, mode) => {
    const url = await win.webContents.executeJavaScript(`draw(${JSON.stringify(s)}, '${mode}', ${PX}, ${TOWN_M})`);
    const file = `${prefix}-seed${s.seed}-tick${s.tick}-${mode}.png`;
    writeFileSync(join(to, file), Buffer.from(url.split(',')[1], 'base64'));
    images.push({ seed: s.seed, tick: s.tick, mode, file });
  };
  for (const s of shots) await shoot(s, 'world');
  const built = (s) => s.homes.length + s.facilities.length;
  await shoot(shots.reduce((a, b) => (built(b) > built(a) ? b : a)), 'town');
  writeFileSync(join(from, 'images.json'), JSON.stringify(images));
  app.exit(0);
}).catch((e) => {
  console.error(e);
  app.exit(1);
});
