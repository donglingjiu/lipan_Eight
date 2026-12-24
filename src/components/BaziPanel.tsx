import { useState } from 'react';
import { calcBazi } from '../engines/bazi';
import type { BaziResult } from '../engines/bazi';

export default function BaziPanel() {
  const [date, setDate] = useState('1990-01-01');
  const [hour, setHour] = useState(12);
  const [result, setResult] = useState<BaziResult | null>(null);
  const [error, setError] = useState('');

  const handleCalc = () => {
    try {
      const [y, m, d] = date.split('-').map(Number);
      if (!y || !m || !d) throw new Error('请选择有效日期');
      setResult(calcBazi(y, m, d, hour));
      setError('');
    } catch (e: unknown) {
      setError('计算异常：' + String(e));
      setResult(null);
    }
  };

  return (
    <section className="panel">
      <h2>四柱排盘</h2>
      <p className="hint">输入公历出生日期与时辰，生成传统历法四柱结构与典籍标注（纯本地计算）。</p>
      <div className="form-row">
        <label>公历日期</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label>时辰（24小时制）</label>
        <select value={hour} onChange={(e) => setHour(Number(e.target.value))}>
          {Array.from({ length: 24 }, (_, i) => (
            <option key={i} value={i}>{String(i).padStart(2, '0')} 时</option>
          ))}
        </select>
        <button onClick={handleCalc}>生成盘面</button>
      </div>
      {error && <div className="error">{error}</div>}
      {result && (
        <>
          <div className="meta-grid">
            <div><b>公历</b>　{result.solarText}</div>
            <div><b>农历</b>　{result.lunarText}</div>
            <div><b>当日节气</b>　{result.jieQi}</div>
            <div><b>生肖</b>　{result.shengXiao}　<b>旬空</b>　{result.xunKong}　<b>胎元</b>　{result.taiYuan}</div>
          </div>
          <div className="pillar-grid">
            {result.pillars.map((p) => (
              <div className="pillar" key={p.label}>
                <div className="pillar-label">{p.label}</div>
                <div className="pillar-ganzhi">{p.ganzhi}</div>
                <div className="pillar-sub">干：{p.gan}（{p.ganWuXing}）　支：{p.zhi}（{p.zhiWuXing}）</div>
                <div className="pillar-sub">十神：{p.shiShenGan} / {p.shiShenZhi}</div>
                <div className="pillar-sub">纳音：{p.nayin}</div>
              </div>
            ))}
          </div>
          <div className="wx-bar">
            {Object.entries(result.wuXingCount).map(([k, v]) => (
              <span key={k} className="wx-item">{k} × {v}</span>
            ))}
          </div>
          <p className="hint">以上为传统历法与典籍中对应干支结构的记载整理，仅供文化研究。</p>
        </>
      )}
    </section>
  );
}
