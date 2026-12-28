// 服务层：历盘 AI 桥前端——检测浏览器扩展"历盘 AI 桥"，把被 CORS 拦截的请求经扩展特权层转发
// 与桌面版（Rust 层免 CORS）同构：扩展是用户本机组件，无第三方服务器
// 协议：window.postMessage({ __lipan: 1, type, id, ... }) ↔ content script ↔ background(host_permissions 特权 fetch)

let cachedOnline = false;
const BRIDGE_TIMEOUT = 800;

export function isBridgeOnline(): boolean {
  return cachedOnline;
}

// 探测扩展是否在场：postMessage ping → BRIDGE_TIMEOUT 内收到 pong 即在线
// force=false 时使用缓存（已确认在线则跳过探测）；force=true 时强制重探（扩展可能刚安装）
export async function probeBridge(force = false): Promise<boolean> {
  if (cachedOnline && !force) return true;
  const id = 'probe-' + Date.now();
  return new Promise((resolve) => {
    const h = (ev: MessageEvent) => {
      const d = ev.data as { __lipan?: number; id?: string; type?: string } | null;
      if (ev.source !== window || !d || d.__lipan !== 1) return;
      if (d.id === id && d.type === 'pong') {
        window.removeEventListener('message', h);
        cachedOnline = true;
        clearTimeout(timer);
        resolve(true);
      }
    };
    window.addEventListener('message', h);
    window.postMessage({ __lipan: 1, type: 'ping', id }, '*');
    const timer = setTimeout(() => {
      window.removeEventListener('message', h);
      cachedOnline = false;
      resolve(false);
    }, BRIDGE_TIMEOUT);
  });
}

// 经扩展特权层发起 fetch：head 先行 → chunk 逐块（SSE 流式兼容）→ done/error 收束
// 组装成标准 Response 返回——上层 streamChat/testProvider 零改动
export async function bridgeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url;
  const id = 'req-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
  let status = 200;
  let gotHead = false;
  let resolveHead!: () => void;
  const headReady = new Promise<void>((r) => { resolveHead = r; });
  let ctrl!: ReadableStreamDefaultController<Uint8Array>;
  const stream = new ReadableStream<Uint8Array>({ start(c) { ctrl = c; } });

  const handler = (ev: MessageEvent) => {
    if (ev.source !== window) return;
    const d = ev.data as { __lipan?: number; id?: string; type?: string; status?: number; data?: Uint8Array; message?: string } | null;
    if (!d || d.__lipan !== 1 || d.id !== id) return;
    if (d.type === 'head') {
      gotHead = true;
      status = d.status ?? 200;
      clearTimeout(headTimer);
      resolveHead();
    } else if (d.type === 'chunk') {
      const u8 = d.data instanceof Uint8Array ? d.data : new Uint8Array(d.data as unknown as ArrayBuffer);
      try { ctrl.enqueue(u8); } catch { /* 流已关闭 */ }
    } else if (d.type === 'done') {
      window.removeEventListener('message', handler);
      try { ctrl.close(); } catch { /* 已关闭 */ }
    } else if (d.type === 'error') {
      window.removeEventListener('message', handler);
      try { ctrl.error(new Error(d.message || '桥请求失败')); } catch { /* 已关闭 */ }
    }
  };
  window.addEventListener('message', handler);

  window.postMessage({
    __lipan: 1,
    type: 'fetch',
    id,
    url,
    init: {
      method: init?.method || 'GET',
      headers: init?.headers || {},
      body: (init?.body as string) || undefined,
    },
  }, '*');

  // 兜底：扩展中途被卸载等场景，head 迟迟不到则按错误收束
  const headTimer = setTimeout(() => {
    if (!gotHead) {
      window.removeEventListener('message', handler);
      try { ctrl.error(new Error('桥响应超时（扩展可能已被移除）')); } catch { /* 已关闭 */ }
      resolveHead();
    }
  }, 10000);

  await headReady;
  return new Response(stream, { status, statusText: '' });
}