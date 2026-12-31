// 合盘对照：两人四柱跨盘关系矩阵（纯本地计算 + AI 典籍结构解读）
// 输入：A/B 两个已保存档案（零重复输入）；计算：calcBaziByCal×2 → calcHePan
// 纪律：A/B 中性命名；只展示结构关系，不做吉凶配对结论
import { useState, useRef } from 'react';
import { listProfiles, type Profile } from '../services/profiles';
import { calcBaziByCal, type BaziResult } from '../engines/bazi';
import { calcHePan, type HePanResult } from '../engines/hepan';
import { streamChat, buildHePanPrompt } from '../services/ai';
import { getProvider } from '../services/providers';
import { getProviderConfig, getActiveProviderId } from '../services/byok';
import { getMemoryContext } from '../services/memory';

function profileToBazi(pr: Profile): BaziResult {
  const [y, m, d] = pr.date.split('-').map(Number);
  return calcBaziByCal(y, m, d, pr.hour, pr.cal, {
    isLeap: pr.isLeap, minute: pr.minute, longitude: pr.longitude,
  });
}

export default function HePanPanel() {
  const profiles = listProfiles();
  const [aId, setAId] = useState('');
  const [bId, setBId] = useState('');
  const [result, setResult] = useState<HePanResult | null>(null);
  const [output, setOutput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const runHePan = () => {
    const pa = profiles.find((p) => p.id === aId);
    const pb = profiles.find((p) => p.id === bId);
    if (!pa || !pb) { setErr('请选择 A、B 两个档案'); return; }
    if (aId === bId) { setErr('请选择两个不同的档案'); return; }
    setErr(''); setOutput(''); setResult(null);
    setResult(calcHePan(profileToBazi(pa), profileToBazi(pb)));
  };

  const runAi = async () => {
    if (!result) return;
    const pid = getActiveProviderId();
    const provider = pid ? getProvider(pid) : undefined;
    const cfg = pid ? getProviderConfig(pid) : undefined;
    if (!provider || !cfg || (provider.needsKey && !cfg.key)) {
      setErr('未配置 AI 服务商——请先到"AI 解读"页完成配置'); return;
    }
    setErr(''); setOutput(''); setStreaming(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await streamChat({
        provider, apiKey: cfg.key, model: cfg.model, baseUrl: cfg.baseUrl,
        messages: buildHePanPrompt(result, getMemoryContext()),
        onDelta: (d) => setOutput((o) => o + d),
        signal: ctrl.signal,
      });
    } catch (e) {
      const er = e as Error;
      if (er.name === 'AbortError') setOutput((o) => o + '\n\n〔已停止〕');
      else setErr(er.message === 'Failed to fetch' ? '无法连接——可能被浏览器跨域策略拦截：建议使用桌面版，或更换支持浏览器直连的服务商' : er.message);
    } finally { setStreaming(false); abortRef.current = null; }
  };

  const sel = (v: string, set: (s: string) => void, label: string) => (
    <div>
      <div className="kw-label">{label}</div>
      <select name={label} aria-label={label} value={v} onChange={(e) => set(e.target.value)}>
        <option value="">— 选择档案 —</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>{p.name}（{p.date} {p.hour}时）</option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="panel">
      {profiles.length < 2 ? (
        <div className="card">暂无档案或档案不足——请先在"四柱排盘"页保存两个出生档案，再回来合盘。</div>
      ) : (
        <div className="card">
          <div className="card-title">合盘对照</div>
          {sel(aId, setAId, 'A 方档案')}
          {sel(bId, setBId, 'B 方档案')}
          <button className="btn" onClick={runHePan} disabled={streaming}>计算合盘</button>
        </div>
      )}
      {err && <div className="card">⚠️ {err}</div>}
      {result && (
        <div className="card">
          <div className="card-title">跨盘关系矩阵（{result.relations.length} 条）</div>
          <div className="hepan-rels">
            {result.relations.map((r, i) => (
              <div key={i} className="hepan-rel">[{r.kind}] {r.a} × {r.b} —— {r.detail}</div>
            ))}
          </div>
          <div className="hepan-summary">{result.summary}</div>
          <button className="btn" onClick={runAi} disabled={streaming}>AI 解读（典籍结构视角）</button>
          {streaming && <button className="btn" onClick={() => abortRef.current?.abort()}>停止</button>}
        </div>
      )}
      {output && <div className="card"><div className="card-title">AI 解读</div><pre className="ai-output">{output}</pre></div>}
    </div>
  );
}