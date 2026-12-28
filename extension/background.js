// 历盘 AI 桥 · background v1.2
// 主通道：DNR 网络层放行 CORS（页面直连，不经过本文件）
// 兜底通道：port 转发（页面直连仍失败时）+ keepalive 心跳防 SW 休眠
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'lipan-bridge') return;
  console.log('[历盘桥][SW] port 已连接');
  port.onMessage.addListener(async (msg) => {
    console.log('[历盘桥][SW] 收到:', msg.type, msg.id);
    if (msg.type === 'ping') { port.postMessage({ id: msg.id, type: 'pong' }); return; }
    if (msg.type !== 'fetch') return;
    const tick = setInterval(() => { try { port.postMessage({ id: msg.id, type: 'tick' }); } catch (e) {} }, 5000);
    try {
      const init = msg.init || {};
      const resp = await fetch(msg.url, {
        method: init.method || 'GET',
        headers: init.headers || {},
        body: init.body === undefined ? undefined : init.body,
      });
      console.log('[历盘桥][SW] 响应状态:', resp.status);
      port.postMessage({ id: msg.id, type: 'head', status: resp.status, ok: resp.ok });
      if (resp.body) {
        const reader = resp.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          port.postMessage({ id: msg.id, type: 'chunk', data: value });
        }
      }
      port.postMessage({ id: msg.id, type: 'done' });
      console.log('[历盘桥][SW] 完成:', msg.id);
    } catch (e) {
      console.error('[历盘桥][SW] 错误:', e);
      port.postMessage({ id: msg.id, type: 'error', message: String((e && e.message) || e) });
    } finally {
      clearInterval(tick);
    }
  });
});