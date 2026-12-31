// 服务层：环境自适应 fetch——三层通道自动降级
// ① 桌面(Tauri)：plugin-http 原生请求（Rust 层，免 CORS）
// ② Web 直连：标准 fetch（OpenRouter/硅基流动/Ollama 等允许跨域的服务商零开销直连）
// ③ 本地网关：直连被 CORS 拦截时，经 lipan-gateway.py（DocTool 同源哲学：
//    AI 请求在本机完成转发，key 不过任何第三方）重试——网关自带 CORS 头，原生流式
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { gatewayFetch, probeGateway } from './gateway';

export const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function webFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input as RequestInfo, init);
  } catch (e) {
    // Failed to fetch：CORS preflight 被拦（请求未发出）——尝试本地网关通道
    if (typeof input === 'string' && (await probeGateway(true))) {
      console.log('[历盘网关] 直连被拦，已切换本地网关通道:', input);
      return gatewayFetch(input, init);
    }
    throw e;
  }
}

export const doFetch: typeof fetch = isTauri
  ? (tauriFetch as unknown as typeof fetch)
  : (webFetch as unknown as typeof fetch);

import { getProvider } from './providers';

// ===== 27-F8：拉取服务商真实模型列表（OpenAI 兼容 GET /v1/models；Ollama 兼容层同端点） =====
export async function fetchModels(pid: string, key: string): Promise<string[]> {
  const p = getProvider(pid);
  if (!p) throw new Error('未知服务商');
  const url = p.baseUrl.replace(/\/+$/, '') + '/models';
  const headers: Record<string, string> = key ? { Authorization: 'Bearer ' + key } : {};
  const r = await webFetch(url, { headers });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j: { data?: Array<{ id?: string }> } = await r.json();
  const ids = (j.data || []).map((m) => m.id || '').filter(Boolean);
  if (!ids.length) throw new Error('响应中无模型列表');
  return ids.sort();
}
