import { getDailyFortune, todayStr } from '../engines/fortune';
import {useEffect,  useState, useRef } from 'react';
import { getProvider } from '../services/providers';
import { getProviderConfig, removeProvider, getActiveProviderId, clearActiveProviderId } from '../services/byok';
import {
  buildHuangLiPrompt,
  streamChat,
  buildBaziPrompt,
  buildZiweiPrompt,
  buildDreamPrompt,
  buildLiuyaoPrompt,
  buildPlainReportPrompt,
  buildConsultationPrompt,
  CONSULT_STYLES,
  SAFETY_TAIL,
  type ChatMessage,
} from '../services/ai';
import { getBaziCache, getZiweiCache, getLiuyaoCache } from '../services/appCache';
import { addMemory, getMemoryContext, type MemoryEntry } from '../services/memory';
import { isTauri } from '../services/http';
import { probeGateway } from '../services/gateway';
import KeyWizard from './KeyWizard';
import QuickImport from './QuickImport';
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

// 四柱结构摘要（grounding 素材）：供"四柱白话报告"与会诊使用
function buildBaziSummary(r: BaziResult): string {
  const fmt = (v: unknown): string => (Array.isArray(v) ? v.join('/') : String(v ?? ''));
  const lines: string[] = [];
  for (const p of r.pillars) {
    lines.push(
      fmt(p.label) + ' ' + fmt(p.ganzhi) + '（纳音' + fmt(p.nayin) + '；天干十神' + fmt(p.shiShenGan) + '；藏干' + fmt(p.cangGan) + '，藏干十神' + fmt(p.shiShenZhi) + '）'
    );
  }
  const wx = Object.entries(r.wuXingCount as Record<string, unknown>)
    .map(([k, v]) => k + ' ' + fmt(v)).join('，');
  lines.push('五行计数：' + wx);
  lines.push('节气：' + fmt(r.jieQi) + '；生肖：' + fmt(r.shengXiao) + '；胎元：' + fmt(r.taiYuan) + '；空亡：' + fmt(r.xunKong));
  return lines.join('\n');
}

const CONCERNS = ['事业', '情感', '财运', '健康', '学业', '人际', '其他'];

export default function AiPanel() {
  const [activeId, setActiveId] = useState<string | null>(() => getActiveProviderId());
  const [showWizard, setShowWizard] = useState(false);
  const [showQuick, setShowQuick] = useState(false);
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
  // P1-A：三流派会诊状态组（并行三流）
  const [consultRunning, setConsultRunning] = useState(false);
  const [consultOut, setConsultOut] = useState<string[]>(['', '', '']);
  const [consultErr, setConsultErr] = useState('');
  const consultAbortRef = useRef<AbortController | null>(null);

  const provider = activeId ? getProvider(activeId) : undefined;
  const cfg = activeId ? getProviderConfig(activeId) : undefined;
  const configured = !!(provider && cfg && (provider.needsKey ? cfg.key : true));
  // P1-E：Web 版且当前服务商明确不支持浏览器直连 → 警示
    // P1-E+网关：本地网关在线时，智谱/DeepSeek 等也可直连——红色警告自动消失
  const [gatewayOnline, setGatewayOnline] = useState(false);
  useEffect(() => { probeGateway().then(setGatewayOnline); }, [provider?.id]);
  const webBlocked = !isTauri && provider?.browserOk === false && !gatewayOnline;

  const concern = () => ({ category: concernCat, note: concernNote.trim() });

  const refresh = () => {
    setActiveId(getActiveProviderId());
    setBazi(getBaziCache());
    setZiwei(getZiweiCache());
    setLiuyao(getLiuyaoCache());
    setShowWizard(false);
  };

  // P1-C②：run 带 kind——成功后自动写入命理记忆档案（越来越懂你）
  const run = async (kind: MemoryEntry['kind'] | null, messages: ChatMessage[]) => {
    if (!provider || !cfg) return;
    setErr('');
    setOutput('');
    setStreaming(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await streamChat({ provider, apiKey: cfg.key, model: cfg.model, baseUrl: cfg.baseUrl, messages, onDelta: (d) => setOutput((o) => o + d), signal: ctrl.signal });
      if (kind) {
        addMemory({
          kind,
          concern: kind === 'dream' ? '' : concernCat,
          note: kind === 'dream' ? dream.trim().slice(0, 60) || undefined : concernNote.trim() || undefined,
        });
      }
    } catch (e) {
      const er = e as Error;
      if (er.name === 'AbortError') setOutput((o) => o + '\n\n〔已停止〕');
      else setErr(er.message === 'Failed to fetch' ? '无法连接——可能被浏览器跨域策略（CORS）拦截：该服务商不支持网页直连。建议使用桌面版（免跨域限制），或更换 OpenRouter / 硅基流动 / Ollama 本机' : er.message);
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();

  // P1-A：三流派会诊——同一盘面三种人格并行流式
  const startConsultation = () => {
    if (!provider || !cfg || !bazi || consultRunning) return;
    const facts = buildBaziSummary(bazi);
    const mem = getMemoryContext();
    setConsultErr('');
    setConsultOut(['', '', '']);
    setConsultRunning(true);
    const ctrl = new AbortController();
    consultAbortRef.current = ctrl;
    (async () => {
      try {
    for (let i = 0; i < CONSULT_STYLES.length; i++) {
      const s = CONSULT_STYLES[i];
      if (i > 0) await new Promise((r) => setTimeout(r, 1500));
      await streamChat({
        provider: provider!,
        apiKey: cfg!.key,
        model: cfg!.model,
        baseUrl: cfg!.baseUrl,
        messages: buildConsultationPrompt(s, facts, mem),
        temperature: s.temperature,
        maxTokens: 2048,
        signal: ctrl.signal,
        onDelta: (d) => setConsultOut((o) => {
          const n = [...o];
          n[i] += d;
          return n;
        }),
      });
    }
        addMemory({ kind: 'bazi', concern: concernCat, note: concernNote.trim() || undefined });
      } catch (e) {
        const er = e as Error;
        if (er.name === 'AbortError') setConsultOut((o) => o.map((s) => s + '\n\n〔已停止〕'));
        else setConsultErr(er.message === 'Failed to fetch' ? '无法连接——可能被浏览器跨域策略（CORS）拦截：该服务商不支持网页直连。建议使用桌面版，或更换 OpenRouter / 硅基流动 / Ollama 本机' : er.message);
      } finally {
        setConsultRunning(false);
        consultAbortRef.current = null;
      }
    })();
  };

  return (
    <div className="ai-panel">
      {showWizard ? (
        <KeyWizard onDone={refresh} onCancel={() => setShowWizard(false)} />
      ) : !configured ? (
        <div className="ai-status-card">
          <div className="ai-status-title">尚未配置 AI 服务商</div>
          <div className="ai-status-sub">
            本项目不内置任何 Key——配置只保存在你的设备上。<br />
            支持 DeepSeek / OpenRouter / 智谱 GLM / 硅基流动 / Ollama 本机。
            {!isTauri && <><br />Web 版建议选择支持浏览器直连的服务商（OpenRouter / 硅基流动 / Ollama）。</>}
          </div>
          <div className="ai-status-actions">
            <button className="ai-btn" onClick={() => setShowWizard(true)}>配置服务商</button>
            <button className="ai-btn ghost" onClick={() => setShowQuick(true)}>🚀 快捷导入</button>
            {showQuick && <QuickImport onDone={refresh} />}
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
          {gatewayOnline && !isTauri && (
          <div style={{ fontSize: 12, color: '#22c55e', padding: '6px 10px', border: '1px solid rgba(34,197,94,.35)', borderRadius: 8, marginBottom: 8 }}>
            🟢 本地网关在线——智谱 / DeepSeek 经本机网关直连（原生流式，key 不出本机）
          </div>
        )}
        {!gatewayOnline && !isTauri && (
          <div style={{ fontSize: 12, color: '#f59e0b', padding: '6px 10px', border: '1px solid rgba(245,158,11,.35)', borderRadius: 8, marginBottom: 8 }}>
            ⚪ 本地网关未运行——智谱 / DeepSeek 需经本机网关直连
            <a href="lipan://start" style={{ color: '#fbbf24', textDecoration: 'underline', cursor: 'pointer', marginLeft: 8 }}
               onClick={() => setTimeout(() => { probeGateway(true).then(setGatewayOnline); }, 4000)}>🚀 一键启动网关</a>
            <span style={{ color: '#94a3b8', marginLeft: 8 }}>(浏览器弹窗选「打开」，可勾选始终允许)</span>
          </div>
        )}
        {webBlocked && (
            <div className="ai-cors-warn">
              ⚠️ Web 版提示：{provider!.name} 不支持浏览器直连（CORS 限制）。请改用 OpenRouter / 硅基流动 / Ollama 本机，或使用桌面版（免跨域限制）。
            </div>
          )}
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
            <div className="kw-hint">补充后，解读会围绕该事项的典籍视角展开（仍只描述结构、不做预判）；你的关注点会被本地记忆记下，解读会越来越懂你。</div>
          </div>
          <div className="ai-entries">
            <button className="ai-entry" onClick={() => bazi && run('bazi', buildBaziPrompt(bazi, concern(), getMemoryContext()))} disabled={!bazi}>
              <div className="ai-entry-icon">☰</div>
              <div className="ai-entry-name">四柱解读</div>
              <div className="ai-entry-note">{bazi ? '基于当前盘面结构' : '请先在四柱排盘页生成盘面'}</div>
            </button>
            <button className="ai-entry" onClick={() => ziwei && run('ziwei', buildZiweiPrompt(buildZiweiSummary(ziwei), concern(), getMemoryContext()))} disabled={!ziwei}>
              <div className="ai-entry-icon">✦</div>
              <div className="ai-entry-name">紫微解读</div>
              <div className="ai-entry-note">{ziwei ? '基于当前命盘结构' : '请先在紫微命盘页起盘'}</div>
            </button>
            <button className="ai-entry" onClick={() => liuyao && run('liuyao', buildLiuyaoPrompt(buildLiuyaoSummary(liuyao), concern(), getMemoryContext()))} disabled={!liuyao}>
              <div className="ai-entry-icon">☯</div>
              <div className="ai-entry-name">六爻解读</div>
              <div className="ai-entry-note">{liuyao ? '基于当前卦象结构' : '请先在六爻起卦页摇卦'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => bazi && run('plain', buildPlainReportPrompt('bazi', buildBaziSummary(bazi), getMemoryContext()))} disabled={!bazi}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">四柱白话报告</div>
              <div className="ai-entry-note">{bazi ? '人人能懂版' : '请先生成盘面'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => ziwei && run('plain', buildPlainReportPrompt('ziwei', buildZiweiSummary(ziwei), getMemoryContext()))} disabled={!ziwei}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">紫微白话报告</div>
              <div className="ai-entry-note">{ziwei ? '人人能懂版' : '请先起盘'}</div>
            </button>
            <button className="ai-entry sec" onClick={() => liuyao && run('plain', buildPlainReportPrompt('liuyao', buildLiuyaoSummary(liuyao), getMemoryContext()))} disabled={!liuyao}>
              <div className="ai-entry-icon">💬</div>
              <div className="ai-entry-name">六爻白话报告</div>
              <div className="ai-entry-note">{liuyao ? '人人能懂版' : '请先摇卦'}</div>
            </button>
          </div>
          <div className="ai-consult-entry">
            <button className="ai-btn" onClick={startConsultation} disabled={!bazi || consultRunning}>⚖ 三流派会诊 · 同盘三视角</button>
            <div className="kw-hint">
              {bazi
                ? '典籍考据派 / 民间实战派 / 现代心理派 依次解读同一盘面——三个说法对照看，意外由差异制造。'
                : '请先在四柱排盘页生成盘面'}
            </div>
          </div>
          <div className="ai-huangli">
          <button className="ai-btn" onClick={() => { const f = getDailyFortune(todayStr()); run(null, buildHuangLiPrompt(f, getMemoryContext())); }}>
            📜 黄历今读 · 今日宜忌的历法视角
          </button>
          <div className="kw-hint">基于当日干支、节气与通胜宜忌的传统文化解读——不构成任何行动建议。</div>
        </div>
        <div className="ai-dream">
            <div className="kw-label">解梦（描述你的梦，越具体越好）</div>
            <textarea className="kw-input" value={dream} placeholder="例如：梦见在老家的院子里，一口井里捞出了很多鱼……" onChange={(e) => setDream(e.target.value)} />
            <div className="ai-status-actions">
              <button className="ai-btn" onClick={() => dream.trim() && run('dream', buildDreamPrompt(dream, getMemoryContext()))} disabled={!dream.trim()}>开始解梦</button>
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
      {(consultRunning || consultOut.some((s) => s) || consultErr) && (
        <div className="ai-output-wrap">
          <div className="ai-output-title">⚖ 三流派会诊{consultRunning && ' · 三视角生成中'}</div>
          {consultRunning && <button className="ai-btn ghost ai-stop" onClick={() => consultAbortRef.current?.abort()}>■ 停止</button>}
          {consultErr ? (
            <div className="ai-error">✗ {consultErr}</div>
          ) : (
            <div className="consult-grid">
              {CONSULT_STYLES.map((s, i) => (
                <div className="consult-col" key={s.id}>
                  <div className="consult-head">{s.name}<i>温度 {s.temperature}</i></div>
                  <div className="consult-body">
                    {consultOut[i]}
                    {consultRunning && !consultOut[i] && <span className="kw-hint">推演中…</span>}
                    {consultRunning && consultOut[i] && <span className="ai-cursor" />}
                  </div>
                </div>
              ))}
            </div>
          )}
          {!consultRunning && !consultOut.every((s) => s.includes(SAFETY_TAIL)) && <div className="ai-safety">{SAFETY_TAIL}</div>}
        </div>
      )}
    </div>
  );
}
