import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// @ts-expect-error type error without @types/node package
import process from "node:process";
const host = process.env.TAURI_DEV_HOST;

// GitHub Pages 子路径部署：CI 注入 PAGES_BASE=/lipan_Eight/；本地与 Tauri 默认 '/'
const pagesBase = process.env.PAGES_BASE || '/';

export default defineConfig(() => ({
  plugins: [react()],

  base: pagesBase,

  // Tauri 场景走根路径；GitHub Pages 公网部署走仓库子路径

  // 1. prevent Vite from obscuring rust errors
    build: {
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'lunar', test: /[\\/]node_modules[\\/]lunar-typescript[\\/]/ },
            { name: 'motion', test: /[\\/]node_modules[\\/](framer-motion|motion-dom|motion-utils)[\\/]/ },
            { name: 'iztro', test: /[\\/]node_modules[\\/]iztro[\\/]/ },
          ],
        },
      },
    },
  },
  clearScreen: false,

  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));