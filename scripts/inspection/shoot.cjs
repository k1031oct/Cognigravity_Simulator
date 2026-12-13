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
// 3D の撮影：GPU のない所でも WebGL をソフトウェアで描く
app.commandLine.appendSwitch('enable-unsafe-swiftshader');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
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
  const townSeed = shots.reduce((a, b) => (built(b) > built(a) ? b : a));
  await shoot(townSeed, 'town');
  // 3D（アプリと同じ描画。writeReport.mjs が shoot3d.js を置いた時だけ）
  const bundle = join(from, 'shoot3d.js');
  if (require('node:fs').existsSync(bundle)) {
    try {
      const win3 = new BrowserWindow({ show: false, width: PX, height: PX, webPreferences: { offscreen: false } });
      await win3.loadURL('about:blank');
      await win3.webContents.executeJavaScript(`${readFileSync(bundle, 'utf8')};0`);
      for (const f of readdirSync(from).filter((x) => /^\d+\.scene3d\.json$/.test(x))) {
        const d = JSON.parse(readFileSync(join(from, f), 'utf8'));
        if (d.error) throw new Error(`シード ${d.seed} の場面の組み立てに失敗：${d.error}`);
        const modes = d.seed === townSeed.seed ? ['3d-world', '3d-town'] : ['3d-world'];
        for (const mode of modes) {
          const url = await win3.webContents.executeJavaScript(`draw3d(${readFileSync(join(from, f), 'utf8')}, ${PX}, '${mode === '3d-town' ? 'town' : 'world'}')`);
          const file = `${prefix}-seed${d.seed}-tick${d.tick}-${mode}.png`;
          writeFileSync(join(to, file), Buffer.from(url.split(',')[1], 'base64'));
          images.push({ seed: d.seed, tick: d.tick, mode, file });
        }
      }
    } catch (e) {
      writeFileSync(join(from, 'shoot3d-error.txt'), String(e && e.stack ? e.stack : e));
    }
  }
  writeFileSync(join(from, 'images.json'), JSON.stringify(images));
  app.exit(0);
}).catch((e) => {
  console.error(e);
  app.exit(1);
});
