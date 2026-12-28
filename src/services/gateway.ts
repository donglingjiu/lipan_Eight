// 服务层：历盘本地网关——DocTool 同源哲学：AI 请求在本机完成转发，key 不过任何第三方
// Web 版直连被 CORS 拦截时，自动经本地网关（lipan-gateway.py，127.0.0.1:17821）中转
// 网关自带 CORS 头 -> 前端拿到的是标准 Response（原生 SSE 流式，零包装）

const GW = 'http://127.0.0.1:17821';

let online = false;
let probed = false;

export function isGatewayOnline(): boolean {
  return online;
}

export async function probeGateway(force = false): Promise<boolean> {
  if (online) return true;                    // 在线缓存秒回
  if (!force && probed) return online;        // 探过且不在线且非强制——不重复探测
  probed = true;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 1500);
    const r = await fetch(GW + '/health', { signal: ac.signal });
    clearTimeout(t);
    const j = (await r.json()) as { app?: string };
    online = j.app === 'lipan-gateway';
  } catch {
    online = false;
  }
  return online;
}

// https://open.bigmodel.cn/api/paas/v4/chat/completions
//   -> http://127.0.0.1:17821/p/open.bigmodel.cn/api/paas/v4/chat/completions
// 网关自带 CORS 头 -> 返回原生 Response（流式即原生 SSE）
export function gatewayFetch(input: string, init?: RequestInit): Promise<Response> {
  const u = new URL(input);
  return fetch(GW + '/p/' + u.host + u.pathname + u.search, init);
}