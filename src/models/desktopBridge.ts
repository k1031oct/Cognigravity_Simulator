/**
 * Electron Preload により公開される window.desktopApi の型宣言
 */

export interface DesktopBridgeApi {
  saveCsv: (
    filename: string,
    content: string
  ) => Promise<{ saved: boolean; filePath?: string; error?: string }>;
  /** ワークスペースの Screenshots/ へ PNG を直接保存する（古いビルドの preload にはない） */
  savePng?: (filename: string, data: Uint8Array) => Promise<{ saved: boolean; filePath?: string; error?: string }>;
}

declare global {
  interface Window {
    desktopApi?: DesktopBridgeApi;
  }
}
