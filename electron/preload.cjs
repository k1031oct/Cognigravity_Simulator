/**
 * Electron Preload ブリッジ
 * レンダラープロセスに対して最小限かつ型安全なデスクトップAPIを公開する。
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  /**
   * ワークスペースの CSV/ ディレクトリへCSVファイルを直接保存する
   */
  saveCsv: (filename, content) =>
    ipcRenderer.invoke('dialog:save-csv', { filename, content }),
  /**
   * ワークスペースの Screenshots/ ディレクトリへ PNG（Uint8Array）を直接保存する
   */
  savePng: (filename, data) =>
    ipcRenderer.invoke('screenshot:save-png', { filename, data }),
});
