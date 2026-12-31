// 测试快捷导入：本机粘贴 Key 一次性写入 BYOK 存储（localStorage/桌面 Store）
// 合规红线：Key 只进用户本机存储，绝不进代码仓库；本组件仅测试期使用
import { useState } from 'react';
import { saveProvider, setActiveProviderId } from '../services/byok';

export default function QuickImport({ onDone }: { onDone: () => void }) {
  const [sfKey, setSfKey] = useState('');
  const [zpKey, setZpKey] = useState('');
  const [msg, setMsg] = useState('');
  const imp = () => {
    if (sfKey.trim()) saveProvider('siliconflow', { key: sfKey.trim(), model: 'Qwen/Qwen2.5-7B-Instruct' });
    if (zpKey.trim()) saveProvider('zhipu', { key: zpKey.trim(), model: 'glm-4-flash' });
    if (sfKey.trim()) setActiveProviderId('siliconflow');
    else if (zpKey.trim()) setActiveProviderId('zhipu');
    setMsg(
      '已导入并启用：' +
        (sfKey.trim() ? '硅基流动（免费档 Qwen2.5-7B-Instruct）' : '') +
        (sfKey.trim() && zpKey.trim() ? ' ＋ ' : '') +
        (zpKey.trim() ? '智谱（glm-4-flash）' : '') +
        '——已持久化到本机，刷新无需重填。'
    );
    onDone();
  };
  return (
    <div className="quick-import">
      <div className="kw-label">🚀 测试快捷导入——Key 只写本机存储，绝不进代码仓库</div>
      <input value={sfKey} onChange={(e) => setSfKey(e.target.value)} placeholder="硅基流动 Key（pk- 开头，必填其一）" />
      <input value={zpKey} onChange={(e) => setZpKey(e.target.value)} placeholder="智谱 Key（可选）" />
      <button className="ai-btn" onClick={imp} disabled={!sfKey.trim() && !zpKey.trim()}>一键导入并启用</button>
      {msg && <div className="kw-hint">{msg}</div>}
    </div>
  );
}