// 流年走势：大运序列 + 逐年干支/纳音/结构徽标（纯本地计算）+ AI 典籍结构解读
// 取数与 AI 流式：照抄 HePanPanel 骨架；计算：calcDaYunSeries + liunianHits（复用 26 引擎）
// 纪律：gender 仅作顺逆排技术依据，不进 UI 文案与 prompt；只展示结构关系，不做吉凶断语
import { useState, useRef } from 'react';
import { listProfiles, type Profile } from '../services/profiles';
import { calcBaziByCal, type BaziResult } from '../engines/bazi';
import { calcDaYunSeries, liunianHits, nayinOf, type DaYunItem, type LiunianItem } from '../engines/liunian';
import { streamChat, buildLiunianPrompt, type ChatMessage } from '../services/ai';
import { getProvider } from '../services/providers';
import { getProviderConfig, getActiveProviderId } from '../services/byok';
import { getMemoryContext } from '../services/memory';
import OpenCC from 'opencc-js';

const toTrad = OpenCC.Converter({ from: 'cn', to: 'tw' });

function profileToBazi(pr: Profile): BaziResult {
  const [y, m, d] = pr.date.split('-').map(Number);
  return calcBaziByCal(y, m, d, pr.hour, pr.cal, {
    isLeap: pr.isLeap, minute: pr.minute, longitude: pr.longitude,
  });
}

interface LiunianData {
  s: DaYunItem[];
  r: BaziResult;
  summary: string;
}

export default function LiunianPanel() {
  const [profiles] = useState(() => listProfiles());
  const [selId, setSelId] = useState('');
  const [data, setData] = useState<LiunianData | null>(null);
  const [output, setOutput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [err, setErr] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const [tradOn, setTradOn] = useState(false);

  const hitsOf = (ln: LiunianItem, r: BaziResult) =>
    liunianHits(r.pillars, r.pillars[0]?.nayin || '', ln.ganZhi, ln.nayin);

  const runLiunian = () => {
    const pr = profiles.find((p) => p.id === selId);
    if (!pr) { setErr('请选择一个档案'); return; }
    setErr('');
    const r = profileToBazi(pr);
    const [y, m, d] = pr.date.split('-').map(Number);
    const s = calcDaYunSeries(y, m, d, pr.hour, pr.minute ?? 0, pr.gender);
    setData({ s, r, summary: pr.date + ' ' + pr.hour + '时 · ' + (r.lunarText || '') });
  };

  const runsPayload = () => {
    if (!data) return [];
    return data.s.map((d) => {
      const runHits = liunianHits(data.r.pillars, data.r.pillars[0]?.nayin || '', d.ganZhi, nayinOf(d.ganZhi));
      const runTag = runHits.length
        ? '本运干支与命局：[' + runHits.map((h) => h.kind).join('][') + ']；'
        : '本运干支与命局互动平缓；';
      const focus = d.liunians.filter((ln) => {
        const hs = hitsOf(ln, data.r);
        return hs.length >= 2 || hs.some((h) => h.kind === '六冲' || h.kind === '刑');
      });
      const focusText = focus
        .map((ln) => {
          const hs = hitsOf(ln, data.r);
          return ln.year + '年 ' + ln.ganZhi + '（' + ln.nayin + '）[' + hs.map((h) => h.kind).join('][') + ']';
        })
        .join('；');
      return {
        ganZhi: d.ganZhi,
        startYear: d.startYear,
        startAge: d.startAge,
        endAge: d.endAge,
        liuniansText: runTag + (focusText ? '重点流年：' + focusText : '流年徽标详见界面'),
      };
    });
  };

  const runAi = async () => {
    if (!data) return;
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
      const msgs: ChatMessage[] = [];
      const mem = getMemoryContext();
      if (mem) msgs.push({ role: 'system', content: mem });
      msgs.push({
        role: 'user',
        content: buildLiunianPrompt({
          mingSummary: data.summary,
          pillarsText: data.r.pillars.map((p) => p.label + p.ganzhi + '（' + p.nayin + '）').join('／'),
          runs: runsPayload(),
        }),
      });
      await streamChat({
        provider, apiKey: cfg.key, model: cfg.model, baseUrl: cfg.baseUrl,
        messages: msgs,
        onDelta: (d) => setOutput((o) => o + d),
        signal: ctrl.signal,
      });
    } catch (e) {
      const er = e as Error;
      if (er.name === 'AbortError') setOutput((o) => o + '\n\n〔已停止〕');
      else setErr(er.message === 'Failed to fetch' ? '无法连接——可能被浏览器跨域策略拦截：建议使用桌面版，或更换支持浏览器直连的服务商' : er.message);
    } finally { setStreaming(false); abortRef.current = null; }
  };

  return (
    <div className="panel">
      {profiles.length < 1 ? (
        <div className="card">暂无档案——请先在"四柱排盘"页保存出生档案，再回来看流年走势。</div>
      ) : (
        <div className="card">
          <div className="card-title">流年走势</div>
          <div className="kw-label">选择档案</div>
          <select value={selId} onChange={(e) => setSelId(e.target.value)}>
            <option value="">— 选择档案 —</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.name || '未命名'}（{p.date} {p.hour}时）</option>
            ))}
          </select>
          <button className="btn" onClick={runLiunian} disabled={streaming}>排流年</button>
        </div>
      )}
      {err && <div className="card">⚠️ {err}</div>}
      {data && (
        <div className="card">
          <div className="card-title">大运 · 流年（近 8 运）</div>
          <div className="liunian-runs">
            {data.s.map((d) => (
              <div key={d.ganZhi} className="liunian-run">
                <div className="liunian-run-title">◆ {d.ganZhi}运（{d.startYear}年起 · 虚岁{d.startAge}-{d.endAge}）</div>
                <div className="liunian-years">
                  {d.liunians.map((ln) => {
                    const hs = hitsOf(ln, data.r);
                    return (
                      <div key={ln.year} className="liunian-year">
                        <span className="liunian-year-gz">{ln.year} {ln.ganZhi}</span>
                        <span className="liunian-ny">（{ln.nayin}）</span>
                        {hs.length > 0 && (
                          <span className="liunian-hits">
                            {hs.map((h, i) => (
                              <span key={i} className="liunian-hit">[{h.kind}]</span>
                            ))}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="hepan-summary">※ 徽标为流年与命局的干支结构关系（合冲刑害、纳音比和生克），只作典籍文化研究参考，不做吉凶断语。</div>
        </div>
      )}
      {data && (
        <div className="card">
          <div className="card-title">AI 解读（典籍结构视角）</div>
          <button className="btn" onClick={runAi} disabled={streaming}>{streaming ? '解读中…' : '生成 AI 解读'}</button>
        <button className="btn" onClick={() => setTradOn(!tradOn)}>{tradOn ? '简体显示' : '繁体显示'}</button>
          {streaming && <button className="btn" onClick={() => abortRef.current?.abort()}>停止</button>}
          <pre className="ai-output">{tradOn ? toTrad(output) : output}</pre>
        </div>
      )}
    </div>
  );
}
