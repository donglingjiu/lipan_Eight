import { useState, useRef } from 'react';
import { getProvider } from '../services/providers';
import { getProviderConfig, removeProvider, getActiveProviderId, clearActiveProviderId } from '../services/byok';
import { streamChat, buildBaziPrompt, buildZiweiPrompt, buildDreamPrompt, buildLiuyaoPrompt, buildPlainReportPrompt, SAFETY_TAIL, type ChatMessage } from '../services/ai';
import { getBaziCache, getZiweiCache, getLiuyaoCache } from '../services/appCache';
import KeyWizard from './KeyWizard';
import type { BaziResult } from '../engines/bazi';
import type { ZiweiResult } from '../engines/ziwei';
import { buildLiuyaoSummary, type LiuyaoResult } from '../engines/liuyao';

// 紫微结构摘要（grounding 素材）：命主/身主/五行局 + 十二宫主星（亮度+四化）与辅星
function buildZiweiSummary(r: ZiweiResult): string {
  const lines: string[] = ['命主 ' + r.soul + '，身主 ' + r.body + '，五行局 ' + r.fiveElementsClass + '。'];
  for (const p of r.palaces) {
    const majors = p.majorStars.map((s) => s.name + (s.brightness ? '(' + s.brightness + ')' : '') + (s.mutagen ? '〔' + s.mutagen + '〕' : '')).join('、');
    const minors = p.minorStars.map((s) => s.name + (s.mutagen ? '〔' + s.mutagen + '〕' : '')).join('、');
    lines.push(p.name + (p.isBodyPalace ? '〔身宫〕' : '') + (p.isOriginalPalace ? '〔来因〕' : '') + '·' + p.ganZhi + '：' + (majors || '无主星') + (minors ? '；辅星 ' + minors : ''));
  }
  return lines.join('\n');
}

// 四柱结构摘要（grounding 素材）：供"四柱白话报告"使用
function buildBaziSummary(r: BaziResult): string {
  const fmt = (v: unknown): string => (Array.isArray(v) ? v.join('/') : String(v ?? ''));
  const lines: string[] = [];
  for (const p of r.pillars) {
    lines.push(
      fmt(p.label) + ' ' + fmt(p.ganzhi) +
      '（纳音' + fmt(p.nayin) +
      '；天干十神' + fmt(p.shiShenGan) +
      '；藏干' + fmt(p.cangGan) +
      '，藏干十神' + fmt(p.shiShenZhi) + '）'
    );
  }
  const wx = Object.entries(r.wuXingCount as Record<string, unknown>)
    .map(([k, v]) => k + ' ' + fmt(v)).join('，');
  lines.push('五行计数：' + wx);
  lines.push('节气：' + fmt(r.jieQi) + '；生肖：' + fmt(r.shengXiao) +
    '；胎元：' + fmt(r.taiYuan) + '；空亡：' + fmt(r.xunKong));
  return lines.join('\n');
}
const CONCERNS = ['事业', '情感', '财运', '健康', '学业', '人际', '其他'];

export default function AiPanel() {
  const [activeId, setActiveId] = useState<string | null>(() => getActiveProviderId());
  const [showWizard, setShowWizard] = useState(false);
  const [bazi, setBazi] = useState<BaziResult | null>(() => getBaziCache());
  const [ziwei, setZiwei] = useState<ZiweiResult | null>(() => getZiweiCache());
  const [liuyao, setLiuyao] = useState<LiuyaoResult | null>(() => getLiuyaoCache());
  const [dream, setDream] = useState('');
  const [concernCat, setConcernCat] = useState('事业');
  const [concernNote, setConcernNote] = useState('');
  const [output, setOutput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const provider = activeId ? getProvider(activeId) : undefined;
  const cfg = activeId ? getProviderConfig(activeId) : undefined;
  const configured = !!(provider && cfg && (provider.needsKey ? cfg.key : true));
  const concern = () => ({ category: concernCat, note: concernNote.trim() });
  const refresh = () => { setActiveId(getActiveProviderId()); setBazi(getBaziCache()); setZiwei(getZiweiCache()); setLiuyao(getLiuyaoCache()); setShowWizard(false); };
  const run = async (messages: ChatMessage[]) => {
    if (!provider || !cfg) return;
    setErr(''); setOutput(''); setStreaming(true);
    const ctrl = new AbortController(); abortRef.current = ctrl;
    try {
      await streamChat({ provider, apiKey: cfg.key, model: cfg.model, baseUrl: cfg.baseUrl, messages, onDelta: (d) => setOutput((o) => o + d), signal: ctrl.signal });
    } catch (e) {
      const er = e as Error;
      if (er.name === 'AbortError') setOutput((o) => o + '\n\n〔已停止〕');
      else setErr(er.message === 'Failed to fetch' ? '无法连接——可能被浏览器跨域策略（CORS）拦截：该服务商不支持网页直连。建议使用桌面版（免跨域限制），或更换 OpenRouter / 硅基流动 / Ollama 本机' : er.message);
    } finally { setStreaming(false); abortRef.current = null; }
  };
  const stop = () => abortRef.current?.abort();
  return (
    <div className="ai-panel">
      {showWizard ? (
        <KeyWizard onDone={refresh} onCancel={() => setShowWizard(false)} />
      ) : !configured ? (
        <div className="ai-status-card">
          <div className="ai-status-title">尚未配置 AI 服务商</div>
          <div className="ai-status-sub">本项目不内置任何 Key——配置只保存在你的设备上。<br />支持 DeepSeek / OpenRouter / 智谱 GLM / 硅基流动 / Ollama 本机。</div>
          <div className="ai-status-actions">
            <button className="ai-btn" onClick={() => setShowWizard(true)}>配置服务商</button>
          </div>
        </div>
      ) : (
        <div className="ai-status-card">
          <div className="ai-status-title">✦ {provider!.name} · {cfg!.model}</div>
          <div className="ai-status-sub">解读定位：典籍结构的文化研究视角——AI 说的每一颗星，盘上都找得到。</div>
          <div className="ai-status-actions">
            <button className="ai-btn ghost" onClick={() => setShowWizard(true)}>更换</button>
            <button className="ai-btn ghost" onClick={() => { if (activeId) { removeProvider(activeId); clearActiveProviderId(); setActiveId(null); setOutput(''); setErr(''); } }}>清除</button>
          </div>
        </div>
      )}
      {configured && !streaming && (
        <>
          <div className="ai-concern">
            <div className="kw-label">占事背景（可选）——告诉 AI 你想问什么</div>
            <div className="ai-concern-row">
              <select value={concernCat} onChange={(e) => setConcernCat(e.target.value)}>
                {CONCERNS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <textarea value={concernNote} placeholder="例如：今年想换工作，纠结要不要接受外地的 offer……（不填则只做结构解读）" onChange={(e) => setConcernNote(e.target.value)} />
            </div>
            <div className="kw-hint">补充后，解读会围绕该事项的典籍视角展开（仍只描述结构、不做预判）。</div>
          </div>
          <div className="ai-entries">
            <button className="ai-entry" onClick={() => bazi && run(buildBaziPrompt(bazi, concern()))} disabled={!bazi}>
              <div className="ai-entry-icon">☰</div>
              <div className="ai-entry-name">四柱解读</div>
              <div className="ai-entry-note">{bazi ? '基于当前盘面结构' : '请先在四柱排盘页生成盘面'}</div>
            </button>
            <button className="ai-entry" onClick={() => ziwei && run(buildZiweiPrompt(buildZiweiSummary(ziwei), concern()))} disabled={!ziwei}>
              <div className="ai-entry-icon">✦</div>
              <div className="ai-entry-name">紫微解读</div>
              <div className="ai-entry-note">{ziwei ? '基于当前命盘结构' : '请先在紫微命盘页起盘'}</div>
            </button>
            <button className="ai-entry" onClick={() => liuyao && run(buildLiuyaoPrompt(buildLiuyaoSummary(liuyao), concern()))} disabled={!liuyao}>
              <div className="ai-entry-icon">☯</div>
              <div className="ai-entry-name">六爻解读</div>
              <div className="ai-entry-note">{liuyao ? '基于当前卦象结构' : '请先在六爻起卦页摇卦'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => bazi && run(buildPlainReportPrompt('bazi', buildBaziSummary(bazi)))} disabled={!bazi}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">四柱白话报告</div>
              <div className="ai-entry-note">{bazi ? '人人能懂版' : '请先生成盘面'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => ziwei && run(buildPlainReportPrompt('ziwei', buildZiweiSummary(ziwei)))} disabled={!ziwei}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">紫微白话报告</div>
              <div className="ai-entry-note">{ziwei ? '人人能懂版' : '请先起盘'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => liuyao && run(buildPlainReportPrompt('liuyao', buildLiuyaoSummary(liuyao)))} disabled={!liuyao}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">六爻白话报告</div>
              <div className="ai-entry-note">{liuyao ? '人人能懂版' : '请先摇卦'}</div>
            </button>
          </div>
          <div className="ai-dream">
            <div className="kw-label">解梦（描述你的梦，越具体越好）</div>
            <textarea className="kw-input" value={dream} placeholder="例如：梦见在老家的院子里，一口井里捞出了很多鱼……" onChange={(e) => setDream(e.target.value)} />
            <div className="ai-status-actions">
              <button className="ai-btn" onClick={() => dream.trim() && run(buildDreamPrompt(dream))} disabled={!dream.trim()}>开始解梦</button>
            </div>
          </div>
        </>
      )}
      {(output || streaming || err) && (
        <div className="ai-output-wrap">
          <div className="ai-output-title">典籍结构解读{streaming && ' · 生成中'}</div>
          {streaming && <button className="ai-btn ghost ai-stop" onClick={stop}>■ 停止</button>}
          {err ? <div className="ai-error">✗ {err}</div> : (
            <div className="ai-output">{output}{streaming && <span className="ai-cursor" />}</div>
          )}
          {output && !streaming && !output.includes(SAFETY_TAIL) && <div className="ai-safety">{SAFETY_TAIL}</div>}
        </div>
      )}
    </div>
  );
}