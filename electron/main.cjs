/**
 * Electron メインプロセス（Desktop Host）
 * ウィンドウ生成・dist/index.html 読み込み・ワークスペース CSV/ ディレクトリへのワンクリック直接保存を担当する。
 */

const { app, BrowserWindow, ipcMain, shell } = require('electron');
const fsSync = require('node:fs');
const fs = require('node:fs/promises');
const path = require('node:path');

/** 優先保存先となる開発ワークスペースのルートパス */
const WORKSPACE_ROOT = 'C:\\Engineering\\Cognigravity_Simulator';

/**
 * CSV保存先ディレクトリ（C:\Engineering\Cognigravity_Simulator\CSV）を解決する。
 * ポータブル版（%TEMP%展開）・win-unpacked版・開発起動のいずれでもワークスペース直下の CSV/ を優先し、
 * 別環境へ持ち出された場合はプロジェクトルートまたは実行ファイル隣の CSV/ へフォールバックする。
 */
function resolveCsvOutputDir() {
  return resolveWorkspaceDir('CSV');
}

/**
 * ワークスペース直下の sub ディレクトリ（CSV/・Screenshots/）を CSV と同じ順で解決する
 */
function resolveWorkspaceDir(sub) {
  if (fsSync.existsSync(WORKSPACE_ROOT)) {
    return path.join(WORKSPACE_ROOT, sub);
  }

  const startDirs = [
    process.env.PORTABLE_EXECUTABLE_DIR,
    path.dirname(process.execPath),
    path.resolve(__dirname, '..'),
  ].filter(Boolean);

  for (const startDir of startDirs) {
    let dir = startDir;
    for (let depth = 0; depth < 4; depth++) {
      if (fsSync.existsSync(path.join(dir, 'DATA_FLOW.md'))) {
        return path.join(dir, sub);
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }

  const fallbackBase = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(process.execPath);
  return path.join(fallbackBase, sub);
}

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

// ダイアログを表示せず CSV/ ディレクトリへワンクリック直接書き出しするIPC
ipcMain.handle('dialog:save-csv', async (_event, payload) => {
  try {
    const rawFilename =
      payload && typeof payload.filename === 'string'
        ? payload.filename
        : 'cognigravity_history.csv';
    const safeFilename = path.basename(rawFilename);
    const content = payload && typeof payload.content === 'string' ? payload.content : '';

    const csvDir = resolveCsvOutputDir();
    await fs.mkdir(csvDir, { recursive: true });

    const filePath = path.join(csvDir, safeFilename);
    await fs.writeFile(filePath, content, 'utf8');
    return { saved: true, filePath };
  } catch (err) {
    return {
      saved: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
});

// 現在の 2D/3D キャンバスの PNG を Screenshots/ ディレクトリへ直接書き出すIPC（CSV と同じワークスペース解決）
ipcMain.handle('screenshot:save-png', async (_event, payload) => {
  try {
    const rawFilename = payload && typeof payload.filename === 'string' ? payload.filename : 'cognigravity_screenshot.png';
    const safeFilename = path.basename(rawFilename);
    const data = payload && payload.data instanceof Uint8Array ? payload.data : null;
    if (!data || data.length === 0) throw new Error('画像のデータが空です');
    const dir = resolveWorkspaceDir('Screenshots');
    await fs.mkdir(dir, { recursive: true });
    const filePath = path.join(dir, safeFilename);
    await fs.writeFile(filePath, Buffer.from(data));
    return { saved: true, filePath };
  } catch (err) {
    return {
      saved: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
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
