import { useState } from 'react';
import { setBaziCache, getBaziCache } from '../services/appCache';
import { motion } from 'framer-motion';
import ZodiacWheel from './ZodiacWheel';
import { calcBaziByCal } from '../engines/bazi';
import type { BaziResult } from '../engines/bazi';
import ProfileInput from './ProfileInput';
import ReportCard from './ReportCard';
import { buildBaziPlain } from '../engines/plain';
import { listProfiles, saveProfile, deleteProfile, type Profile } from '../services/profiles';

export default function BaziPanel() {
  const [profiles, setProfiles] = useState<Profile[]>(() => listProfiles());
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [cal, setCal] = useState<'solar' | 'lunar'>('solar');
  const [date, setDate] = useState('1990-01-01');
  const [hour, setHour] = useState(12);
  const [activeId, setActiveId] = useState('');
  const [result, setResult] = useState<BaziResult | null>(() => getBaziCache());
  const [error, setError] = useState('');
  const [casting, setCasting] = useState(false);

  const handleCalc = () => {
    if (casting) return;
    try {
      const [y, m, d] = date.split('-').map(Number);
      if (!y || !m || !d) throw new Error('请选择有效日期');
      setCasting(true);
      window.setTimeout(() => {
        const r = calcBaziByCal(y, m, d, hour, cal);
        setResult(r); setBaziCache(r); setError(''); setCasting(false);
      }, 350);
    } catch (e: unknown) { setError('计算异常：' + String(e)); setResult(null); }
  };
  const handleSave = () => {
    if (!date) return;
    const p: Profile = { id: activeId || crypto.randomUUID(), name: name.trim() || '', gender, cal, date, hour };
    setProfiles(saveProfile(p)); setActiveId(p.id);
  };
  const handleDelete = () => { if (!activeId) return; setProfiles(deleteProfile(activeId)); setActiveId(''); };
  const pick = (id: string) => {
    const p = profiles.find((x) => x.id === id);
    if (!p) return;
    setActiveId(id); setName(p.name || ''); setGender(p.gender); setCal(p.cal); setDate(p.date); setHour(p.hour);
  };
  const onProfile = (n: Partial<Profile>) => {
    setName(n.name ?? ''); setGender(n.gender ?? '男'); setCal(n.cal ?? 'solar');
    setDate(n.date ?? date); setHour(n.hour ?? hour); setActiveId('');
  };

  return (
    <section className="panel">
      <h2>四柱排盘</h2>
      <p className="hint">支持公历/农历输入与多档案保存；生成传统历法四柱结构与典籍标注（纯本地计算）。</p>
      <div className="profile-bar">
        <select value="" onChange={(e) => pick(e.target.value)}>
          <option value="">— 选择已存档案 —</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name || p.date + ' · ' + p.gender}</option>)}
        </select>
        <button className="btn" onClick={handleSave}>{activeId ? '更新档案' : '存为档案'}</button>
        {activeId && <button className="btn" onClick={handleDelete}>删除档案</button>}
      </div>
      <ProfileInput value={{ name, gender, cal, date, hour }} onChange={onProfile} />
      <div className="form-row">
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
            <div><b>公历</b> {result.solarText}</div>
            <div><b>农历</b> {result.lunarText}</div>
            <div><b>当日节气</b> {result.jieQi}</div>
            <div><b>生肖</b> {result.shengXiao} <b>旬空</b> {result.xunKong} <b>胎元</b> {result.taiYuan}</div>
          </div>
          <div className="bazi-pillars">
            {result.pillars.map((p) => (
              <div className="bazi-col" key={p.label}>
                <div className="bazi-colname">{p.label}</div>
                <div className="bazi-gan"><b>{p.gan}</b><i>{p.ganWuXing}</i></div>
                <div className="bazi-zhi"><b>{p.zhi}</b><i>{p.zhiWuXing}</i></div>
                <div className="bazi-cang">{p.cangGan.map((c, i) => <span key={i}>{c}</span>)}</div>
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
          <ReportCard title="你的八字白话速览" sections={buildBaziPlain(result)} />
          <p className="hint">以上为传统历法与典籍中对应干支结构的记载整理，仅供文化研究。</p>
        </>
      )}
    </section>
  );
}