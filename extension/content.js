// 历盘 AI 桥 · content script v1.1（MV3 适配：请求级 port——每次消息新连接，规避 SW 休眠断连）
console.log('[历盘桥] content script 已注入 @', location.href);
window.addEventListener('message', (ev) => {
  if (ev.source !== window) return;
  const d = ev.data;
  if (!d || d.__lipan !== 1) return;
  if (d.type !== 'ping' && d.type !== 'fetch') return;
  console.log('[历盘桥] 页面→扩展:', d.type, d.id);
  const p = chrome.runtime.connect({ name: 'lipan-bridge' });
  p.onMessage.addListener((m) => {
    console.log('[历盘桥] 扩展→页面:', m && m.type, m && m.id);
    window.postMessage({ __lipan: 1, ...m }, location.origin);
    if (m && (m.type === 'done' || m.type === 'error' || m.type === 'pong')) p.disconnect();
  });
  p.onDisconnect.addListener(() => console.log('[历盘桥] port 已断开（请求完成主动断开，属正常）'));
  p.postMessage({ type: d.type, id: d.id, url: d.url, init: d.init });
});