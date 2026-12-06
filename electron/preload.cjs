/**
 * Electron Preload ブリッジ
 * レンダラープロセスに対して最小限かつ型安全なデスクトップAPIを公開する。
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  /**
   * ネイティブ保存ダイアログを開いてCSVを保存する
   */
  saveCsv: (filename, content) =>
    ipcRenderer.invoke('dialog:save-csv', { filename, content }),
});
