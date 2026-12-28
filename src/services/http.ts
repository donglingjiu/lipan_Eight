// 服务层：环境自适应 fetch——三层通道自动降级
// ① 桌面(Tauri)：plugin-http 原生请求（Rust 层，免 CORS）
// ② Web 直连：标准 fetch（OpenRouter/硅基流动/Ollama 等允许跨域的服务商零开销直连）
// ③ Web 扩展桥：直连被 CORS 拦截（preflight 失败、请求未发出、无副作用）且检测到
//    "历盘 AI 桥"扩展时，自动经扩展特权层重试——用户本机组件，无第三方服务器
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { bridgeFetch, probeBridge } from './bridge';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function webFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input as RequestInfo, init);
  } catch (e) {
    // Failed to fetch：CORS preflight 被拦（请求未发出）或网络故障——先探桥，在线则走桥重试
    if (typeof input === 'string' && (await probeBridge(true))) {
      console.log('[历盘桥] 直连被拦截，已切换扩展特权通道:', input);
      return bridgeFetch(input, init);
    }
    throw e;
  }
}

export const doFetch: typeof fetch = isTauri
  ? (tauriFetch as unknown as typeof fetch)
  : (webFetch as unknown as typeof fetch);