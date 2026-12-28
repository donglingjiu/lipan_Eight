// 历盘 AI 桥 · background v1.1（+全链路诊断日志）
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'lipan-bridge') return;
  console.log('[历盘桥][SW] port 已连接');
  port.onMessage.addListener(async (msg) => {
    console.log('[历盘桥][SW] 收到:', msg.type, msg.id);
    if (msg.type === 'ping') { port.postMessage({ id: msg.id, type: 'pong' }); return; }
    if (msg.type !== 'fetch') return;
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
    }
  });
});