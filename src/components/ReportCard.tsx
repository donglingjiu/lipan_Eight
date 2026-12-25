import { useState } from 'react';
import { toTraditional } from '../data/s2t';

export interface ReportSection { icon: string; title: string; lines: string[] }

export default function ReportCard({ title, sections }: { title: string; sections: ReportSection[] }) {
  const [twt, setTwt] = useState(false);
  const [copied, setCopied] = useState(false);
  const render = (s: string) => (twt ? toTraditional(s) : s);
  const copy = async () => {
    const text = title + '\n\n' + sections.map((x) => render(x.title) + '\n' + x.lines.map(render).join('\n')).join('\n\n') + '\n\n—— 历盘 · 文化研究娱乐参考';
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* 剪贴板不可用时静默 */ }
  };
  return (
    <div className="report-card">
      <div className="report-head">
        <span className="report-title">{render(title)}</span>
        <div className="report-actions">
          <button className="btn" onClick={() => setTwt(!twt)}>{twt ? '简体' : '繁體'}</button>
          <button className="btn" onClick={copy}>{copied ? '已复制 ✓' : '复制报告'}</button>
        </div>
      </div>
      <div className="report-body">
        {sections.map((sec, i) => (
          <div className="report-block" key={i}>
            <div className="report-block-title">{sec.icon} {render(sec.title)}</div>
            {sec.lines.map((l, j) => <p className="report-line" key={j}>{render(l)}</p>)}
          </div>
        ))}
      </div>
      <div className="report-foot">本报告为传统历法结构的白话转述，仅供文化研究与娱乐参考，不构成任何现实建议。</div>
    </div>
  );
}