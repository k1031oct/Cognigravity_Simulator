import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

/**
 * Vite ビルド設定（Electron の file:// 読み込みに対応するため相対パス './' を指定）
 */
export default defineConfig({
  base: './',
  plugins: [tailwindcss()],
});
