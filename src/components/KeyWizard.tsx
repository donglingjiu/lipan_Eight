import { useState, useEffect } from 'react';
import { PROVIDERS, getProvider, testProvider, type ProbeResult } from '../services/providers';
import { fetchModels } from '../services/http';
import { isTauri } from '../services/http';
import { saveProvider, setActiveProviderId } from '../services/byok';
import { getProviderConfig } from '../services/byok';

// Key 引导流程：选服务商 → 填 Key/模型 → 探活 → 保存
// 合规明示：本项目不内置任何 Key，配置只保存在用户本机
export default function KeyWizard({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const [pid, setPid] = useState<string>('siliconflow');
  const [key, setKey] = useState('');
  const [model, setModel] = useState<string>('Qwen/Qwen2.5-7B-Instruct');
  const [fetched, setFetched] = useState<string[] | null>(null);
  const [fmsg, setFmsg] = useState('');
  const [ddOpen, setDdOpen] = useState(false);
  const [ddFilter, setDdFilter] = useState('');
    const FREE_MODELS: Record<string, string[]> = {
    siliconflow: ['Qwen/Qwen2.5-7B-Instruct'],
    zhipu: ['glm-4-flash', 'glm-4.7-flash', 'glm-5.3-flash'],
  };
  const isFree = (m: string) => (FREE_MODELS[pid] || []).includes(m) || /-flash$/i.test(m);
  const doFetchModels = async () => {
    setFmsg('拉取中…');
    try {
      const ids = await fetchModels(pid, key.trim());
      setFetched(ids);
      setFmsg('✅ 已拉取 ' + ids.length + ' 个——已滤除非对话类，免费项标绿排前，仍可自由输入');
    } catch (e) {
      setFetched(null);
      setFmsg('⚠ 拉取失败：' + (e instanceof Error ? e.message : '网络异常') + '——已回退内置清单，模型名仍可自由输入');
    }
  };
  const [probing, setProbing] = useState(false);
  const [probe, setProbe] = useState<ProbeResult | null>(null);

  const provider = getProvider(pid)!;

  useEffect(() => {
    setKey(getProviderConfig(pid)?.key ?? '');
    setModel(getProvider(pid)!.defaultModel);
    setProbe(null);
  }, [pid]);

  const doProbe = async () => {
    setProbing(true);
    setProbe(null);
    const r = await testProvider(provider, key, model);
    setProbe(r);
    setProbing(false);
  };

  const canSave = provider.needsKey ? key.trim().length > 0 : true;

  const save = () => {
    if (!canSave) return;
    saveProvider(pid, { key: key.trim(), model: model.trim() || provider.defaultModel });
    setActiveProviderId(pid);
    onDone();
  };

  return (
    <div className="kw-wrap">
      <div className="kw-title">配置 AI 服务商</div>
      <div className="kw-sub">本项目不内置任何 Key——配置只保存在你的设备上，请求也直接从你的设备发出。
        {!isTauri && <span className="kw-cors">网页版受浏览器跨域（CORS）限制：DeepSeek、智谱等可能不支持直连——推荐 OpenRouter / 硅基流动 / Ollama 本机；桌面版无此限制。</span>}
      </div>
      <div className="kw-grid">
        {PROVIDERS.map((p) => (
          <div key={p.id} className={'kw-card' + (p.id === pid ? ' sel' : '')} onClick={() => setPid(p.id)}>
            <div className="kw-name">{p.name}</div>
            <div className="kw-hint">{p.needsKey ? '需 Key' : '本机免 Key'}{p.browserOk === false ? <span className="kw-badge bad">仅桌面</span> : p.browserOk ? <span className="kw-badge ok">网页可用</span> : null}</div>
          </div>
        ))}
      </div>
      <div className="kw-hintline">{provider.keyHint}</div>
      <div className="kw-field">
        <div className="kw-label">API Key</div>
        {provider.needsKey ? (
          <input className="kw-input" type="password" name="kw-key" aria-label="API Key" autoComplete="off" value={key} placeholder="粘贴你的 Key（仅存本机）" onChange={(e) => setKey(e.target.value)} />
        ) : (
          <div className="kw-nok">本机运行，无需 Key</div>
        )}
      </div>
      <div className="kw-field">
        <div className="kw-label">模型名（可自由填写）</div>
        <input className="kw-input" name="kw-model" aria-label="模型选择" value={model} onFocus={() => { setDdOpen(true); setDdFilter(''); }} onChange={(e) => setModel(e.target.value)} />
        {ddOpen && (
          <div className="model-dd">
            <input
              className="model-dd-filter"
              placeholder="🔍 输入关键词过滤模型列表…"
              name="kw-filter" aria-label="模型过滤" value={ddFilter}
              onChange={(e) => setDdFilter(e.target.value)}
            />
            <div className="model-dd-list">
              {((fetched ?? PROVIDERS.find((p) => p.id === pid)?.models) || [])
                .filter((m) => !/(bge|reranker|embedding|audio|voice|speech|tts|whisper|asr)/i.test(m))
                .filter((m) => m.toLowerCase().includes(ddFilter.toLowerCase()))
                .sort((a, b) => Number(isFree(b)) - Number(isFree(a)))
                .slice(0, 300)
                .map((m) => (
                  <div key={m} className="model-dd-item" onMouseDown={() => { setModel(m); setDdOpen(false); setDdFilter(''); }}>
                    {m}
                    {isFree(m) && <span className="free-tag">免费</span>}
                  </div>
                ))}
            </div>
            <div style={{ textAlign: 'right' }}>
              <button className="ai-btn ghost" onClick={() => setDdOpen(false)}>✕ 收起</button>
            </div>
          </div>
        )}
        <button className="ai-btn ghost" onClick={doFetchModels}>🔄 拉取真实模型列表</button>
        {fmsg && <div className="kw-hint">{fmsg}</div>}
      </div>
      <div className="ai-status-actions">
        <button className="ai-btn ghost" onClick={doProbe} disabled={probing}>{probing ? '探活中…' : '连通探活'}</button>
        <button className="ai-btn" onClick={save} disabled={!canSave}>保存并启用</button>
        {onCancel && <button className="ai-btn ghost" onClick={onCancel}>取消</button>}
      </div>
      {probe && <div className={'kw-probe ' + (probe.ok ? 'ok' : 'err')}>{probe.ok ? '✓ ' : '✗ '}{probe.message}</div>}
    </div>
  );
}

