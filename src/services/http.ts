// 服务层：环境自适应 fetch——桌面(Tauri)走 plugin-http 原生请求（免 CORS），
// 公网页面走标准 fetch（受浏览器 CORS 约束，由引导文案与探活提示兜底）
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export const doFetch: typeof fetch = isTauri
  ? (tauriFetch as unknown as typeof fetch)
  : fetch.bind(window);