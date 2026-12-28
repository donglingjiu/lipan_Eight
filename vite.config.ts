// vite.config.ts —— 构建配置（Tauri 桌面 / 本地 dev / GitHub Pages Web 三环境适配）
// PAGES_BASE：CI 构建时注入子路径（如 /lipan_Eight/）；本地与 Tauri 默认根路径
// @ts-expect-error 未安装 @types/node 时的 process 类型抑制
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const pagesBase = process.env.PAGES_BASE || '/';

// https://vite.dev/config/
export default defineConfig(() => {
  const host = process.env.TAURI_DEV_HOST;
  return {
    base: pagesBase,
    plugins: [react()],
    clearScreen: false,
    server: {
      port: 1420,          // Tauri dev 协议约定端口；strictPort 保证壳一定连得上
      strictPort: true,
      host: host || false,
      hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
      watch: { ignored: ['**/src-tauri/**'] },
    },
    envPrefix: ['VITE_', 'TAURI_ENV_'],
    build: {
      chunkSizeWarningLimit: 700, // 容纳 lunar 623KB 大 chunk 不报警
      target: process.env.TAURI_ENV_PLATFORM == 'windows' ? 'chrome105' : 'safari13',
      // Vite 8 原生压缩（oxc）——esbuild 已移出内置依赖，Tauri 模板旧写法 minify:'esbuild' 需单独装包
      minify: !process.env.TAURI_ENV_DEBUG ? 'oxc' : false,
      sourcemap: !!process.env.TAURI_ENV_DEBUG,
      rolldownOptions: {
        output: {
          // Vite 8/Rolldown 新 API（替代已弃用的 advancedChunks）：
          // 大依赖独立分包——低频更新可被浏览器长期缓存（Web 版性能优化）
          codeSplitting: {
            groups: [
              { name: 'lunar', test: /lunar/ },
              { name: 'motion', test: /motion/ },
              { name: 'iztro', test: /iztro/ },
            ],
          },
        },
      },
    },
  };
});