/**
 * Electron メインプロセス（Desktop Host）
 * ウィンドウ生成・dist/index.html 読み込み・ネイティブCSV保存ダイアログを担当する。
 */

const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

/**
 * メインウィンドウを生成する
 */
function createMainWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1024,
    minHeight: 680,
    title: 'CogniGravity Simulator v3.6 — 二元坩堝・プロシージャル歴史生成エンジン',
    backgroundColor: '#090d16',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  // 外部リンクがクリックされた場合はOS標準ブラウザへ委譲
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const devUrlArg = process.argv.find((arg) => arg.startsWith('--dev-url='));
  if (devUrlArg) {
    const devUrl = devUrlArg.split('=')[1];
    win.loadURL(devUrl);
  } else {
    const indexHtmlPath = path.join(__dirname, '..', 'dist', 'index.html');
    win.loadFile(indexHtmlPath);
  }
}

// ネイティブ保存ダイアログによるCSVファイル書き出しIPC
ipcMain.handle('dialog:save-csv', async (event, payload) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  const defaultFilename =
    payload && typeof payload.filename === 'string'
      ? payload.filename
      : 'cognigravity_history.csv';
  const content = payload && typeof payload.content === 'string' ? payload.content : '';

  const result = await dialog.showSaveDialog(win, {
    title: 'シミュレーション履歴CSVを保存',
    defaultPath: defaultFilename,
    filters: [{ name: 'CSV ファイル', extensions: ['csv'] }],
  });

  if (result.canceled || !result.filePath) {
    return { saved: false };
  }

  await fs.writeFile(result.filePath, content, 'utf8');
  return { saved: true, filePath: result.filePath };
});

app.whenReady().then(() => {
  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
