import { useState } from 'react';
import { calcZiwei } from '../engines/ziwei';
import type { ZiweiResult } from '../engines/ziwei';

const SHICHEN: [number, string][] = [
  [0, '早子时 00:00-00:59'], [1, '丑时 01:00-02:59'], [2, '寅时 03:00-04:59'],
  [3, '卯时 05:00-06:59'], [4, '辰时 07:00-08:59'], [5, '巳时 09:00-10:59'],
  [6, '午时 11:00-12:59'], [7, '未时 13:00-14:59'], [8, '申时 15:00-16:59'],
  [9, '酉时 17:00-18:59'], [10, '戌时 19:00-20:59'], [11, '亥时 21:00-22:59'],
  [12, '晚子时 23:00-23:59'],
];

export default function ZiweiPanel() {
  const [date, setDate] = useState('1990-01-01');
  const [timeIndex, setTimeIndex] = useState(6);
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [result, setResult] = useState<ZiweiResult | null>(null);
  const [error, setError] = useState('');

  const handleCalc = () => {
    try {
      setResult(calcZiwei(date, timeIndex, gender));
      setError('');
    } catch (e: unknown) {
      setError('排盘异常：' + String(e));
      setResult(null);
    }
  };

  return (
    <section className="panel">
      <h2>紫微斗数命盘（星曜结构）</h2>
      <p className="hint">按公历生日与时辰生成十二宫星曜结构，用于传统星曜体系学习（纯本地计算）。</p>
      <div className="form-row">
        <label>公历日期</label>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <label>时辰</label>
        <select value={timeIndex} onChange={(e) => setTimeIndex(Number(e.target.value))}>
          {SHICHEN.map(([idx, label]) => (
            <option key={idx} value={idx}>{label}</option>
          ))}
        </select>
        <label>性别</label>
        <select value={gender} onChange={(e) => setGender(e.target.value as '男' | '女')}>
          <option value="男">男</option>
          <option value="女">女</option>
        </select>
        <button onClick={handleCalc}>生成命盘</button>
      </div>
      {error && <div className="error">{error}</div>}
      {result && (
        <>
          <div className="meta-grid">
            <div><b>命主</b>　{result.soul}　　<b>身主</b>　{result.body}</div>
          </div>
          <div className="palace-grid">
            {result.palaces.map((p) => (
              <div className="palace" key={p.name + p.ganZhi}>
                <div className="palace-head">
                  <span className="palace-name">{p.name}</span>
                  <span className="palace-gz">{p.ganZhi}</span>
                  {p.isBodyPalace && <span className="tag">身宫</span>}
                  {p.isOriginalPalace && <span className="tag">来因</span>}
                </div>
                <div className="palace-stars">
                  {p.majorStars.map((s) => (
                    <div key={s.name} className="star major">
                      {s.name}{s.brightness ? <i>（{s.brightness}）</i> : null}
                      {s.mutagen && <b className="mutagen">{s.mutagen}</b>}
                    </div>
                  ))}
                  {p.majorStars.length === 0 && <div className="star empty">（无主星）</div>}
                  {p.minorStars.map((s) => (
                    <div key={s.name} className="star minor">{s.name}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="hint">星曜亮度与四化为传统紫微典籍术语，本工具仅做结构化展示，供文化研究。</p>
        </>
      )}
    </section>
  );
}
