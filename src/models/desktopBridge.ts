/**
 * Electron Preload により公開される window.desktopApi の型宣言
 */

export interface DesktopBridgeApi {
  saveCsv: (
    filename: string,
    content: string
  ) => Promise<{ saved: boolean; filePath?: string; error?: string }>;
}

declare global {
  interface Window {
    desktopApi?: DesktopBridgeApi;
  }
}
