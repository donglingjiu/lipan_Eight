/* FortunePanel.tsx —— 今日运势 + 每日一签
   通胜式确定性演算（同日同签）+ lunar 真历法宜忌 + 抽签仪式动效 */
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { getDailyFortune, getDailySign, todayStr } from '../engines/fortune';

export default function FortunePanel() {
  const [date, setDate] = useState(todayStr());
  const fortune = useMemo(() => getDailyFortune(date), [date]);
  const sign = useMemo(() => getDailySign(date), [date]);
  const [shaking, setShaking] = useState(false);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => { setRevealed(false); setShaking(false); }, [date]);

  const draw = () => {
    if (shaking || revealed) return;
    setShaking(true);
    window.setTimeout(() => { setShaking(false); setRevealed(true); }, 750);
  };

  return (
    <section className="panel">
      <h2>今日运势</h2>
      <p className="hint">以公历日期为种子的确定性演算（同日同签），结合当日历法宜忌——纯本地计算，仅供文化研究与娱乐参考。</p>

      <div className="form-row">
        <label>日期</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="fortune-sub">{fortune.solarText}　·　{fortune.lunarShort}　·　{fortune.jieQi}</span>
      </div>

      <div className="quote-card">
        <span className="quote-mark">✦</span>
        <p className="quote-text">{fortune.quote}</p>
        <span className="quote-sub">—— 今日箴言 · 随日期轮转</span>
      </div>

      <div className="energy-grid">
        {fortune.items.map((it) => (
          <div className="energy-item" key={it.label}>
            <div className="energy-head">
              <span className="energy-label">{it.label}</span>
              <span className="energy-val">{it.value}</span>
            </div>
            <div className="energy-bar">
              <motion.div className="energy-fill" initial={{ width: 0 }} animate={{ width: it.value + '%' }} transition={{ duration: 0.8, ease: 'easeOut' }} />
            </div>
            <div className="energy-stars">{'★'.repeat(it.stars)}{'☆'.repeat(5 - it.stars)}</div>
          </div>
        ))}
      </div>

      <div className="yiji-grid">
        <div className="yiji-card yi">
          <div className="yiji-title">今日所宜</div>
          <div className="yiji-body">{fortune.yi.join(' · ') || '—'}</div>
        </div>
        <div className="yiji-card ji">
          <div className="yiji-title">今日所忌</div>
          <div className="yiji-body">{fortune.ji.join(' · ') || '—'}</div>
        </div>
      </div>
      <div className="fortune-meta">喜神方位 {fortune.xiDesc} · 财神方位 {fortune.caiDesc} · {fortune.chongDesc}</div>

      <div className="sign-section">
        <h3>每日一签</h3>
        {!revealed ? (
          <motion.div className="sign-stage" animate={shaking ? { rotate: [0, -4, 4, -3, 3, 0] } : { rotate: 0 }} transition={shaking ? { duration: 0.6 } : {}}>
            <div className="sign-tube">
          <div className="sign-sticks" aria-hidden="true">
            <span className="sign-stick" style={{ transform: 'rotate(-6deg)', height: 88 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-4deg)', height: 70 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-5deg)', height: 95 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-2deg)', height: 62 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-1deg)', height: 84 }} />
            <span className="sign-stick" style={{ transform: 'rotate(0deg)', height: 55 }} />
            <span className="sign-stick" style={{ transform: 'rotate(1deg)', height: 91 }} />
            <span className="sign-stick" style={{ transform: 'rotate(2deg)', height: 66 }} />
            <span className="sign-stick" style={{ transform: 'rotate(3deg)', height: 78 }} />
            <span className="sign-stick" style={{ transform: 'rotate(5deg)', height: 60 }} />
            <span className="sign-stick" style={{ transform: 'rotate(6deg)', height: 86 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-3deg)', height: 73 }} />
            <span className="sign-stick" style={{ transform: 'rotate(4deg)', height: 57 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-1deg)', height: 82 }} />
            <span className="sign-stick" style={{ transform: 'rotate(2deg)', height: 68 }} />
            <span className="sign-stick" style={{ transform: 'rotate(-2deg)', height: 94 }} />
          </div>
          <div className="sign-tube-body" />
          <div className="sign-tube-label" aria-hidden="true">灵签</div>
        </div>
            <button onClick={draw} disabled={shaking}>{shaking ? '摇签静心…' : '抽取今日灵签'}</button>
            <p className="sign-note">同日同签 · 明日再来</p>
          </motion.div>
        ) : (
          <motion.div className="sign-card" key={sign.no} initial={{ opacity: 0, scale: 0.75, rotateX: 35 }} animate={{ opacity: 1, scale: 1, rotateX: 0 }} transition={{ duration: 0.55, ease: 'easeOut' }}>
            <div className="sign-stamp">第{sign.no}签</div>
            <div className="sign-grade">{sign.grade}</div>
            <div className="sign-title">{sign.title}</div>
            <div className="sign-verse">{sign.verse[0]}<br />{sign.verse[1]}</div>
            <div className="sign-brief">{sign.brief}</div>
            <div className="sign-note">签文为传统民俗文化文本 · 仅供文化研究与娱乐参考</div>
          </motion.div>
        )}
      </div>
    </section>
  );
}