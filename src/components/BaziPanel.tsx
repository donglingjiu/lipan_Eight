import { useState } from 'react';
import { setBaziCache } from '../services/appCache';
import { motion } from 'framer-motion';
import ZodiacWheel from './ZodiacWheel';
import { calcBazi } from '../engines/bazi';
import type { BaziResult } from '../engines/bazi';

export default function BaziPanel() {
  const [date, setDate] = useState('1990-01-01');
  const [hour, setHour] = useState(12);
  const [result, setResult] = useState<BaziResult | null>(null);
  const [error, setError] = useState('');
  const [casting, setCasting] = useState(false);

  const handleCalc = () => {
    if (casting) return;
    try {
      const [y, m, d] = date.split('-').map(Number);
      if (!y || !m || !d) throw new Error('请选择有效日期');
      setCasting(true);
        window.setTimeout(() => {
          const r = calcBazi(y, m, d, hour); setResult(r); setBaziCache(r);
          setError('');
          setCasting(false);
        }, 800);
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
              {!result && !casting && (
          <motion.div key="idle" className="wheel-hero" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <ZodiacWheel spinning={false} />
            <p className="wheel-caption">输入生辰 · 静候起盘</p>
          </motion.div>
        )}
        {casting && (
          <motion.div key="casting" className="wheel-hero wheel-casting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
            <ZodiacWheel spinning={true} />
            <p className="wheel-caption">起盘推演中 · 干支定位…</p>
          </motion.div>
        )}
      {result && (
        <>
          <div className="meta-grid">
            <div><b>公历</b>　{result.solarText}</div>
            <div><b>农历</b>　{result.lunarText}</div>
            <div><b>当日节气</b>　{result.jieQi}</div>
            <div><b>生肖</b>　{result.shengXiao}　<b>旬空</b>　{result.xunKong}　<b>胎元</b>　{result.taiYuan}</div>
          </div>
          <div className="bazi-pillars">
            {result.pillars.map((p) => (
              <div className="bazi-col" key={p.label}>
                <div className="bazi-colname">{p.label}</div>
                <div className="bazi-gan"><b>{p.gan}</b><i>{p.ganWuXing}</i></div>
                <div className="bazi-zhi"><b>{p.zhi}</b><i>{p.zhiWuXing}</i></div>
                <div className="bazi-cang">
                  {p.cangGan.map((c, i) => <span key={i}>{c}</span>)}
                </div>
                <div className="bazi-ss">{p.shiShenGan} / {p.shiShenZhi}</div>
                <div className="bazi-ny">{p.nayin}</div>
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
