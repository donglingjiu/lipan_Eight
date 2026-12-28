import { useState, useMemo, useEffect } from 'react';
import { setBaziCache, getBaziCache } from '../services/appCache';
import { motion } from 'framer-motion';
import ZodiacWheel from './ZodiacWheel';
import { calcBaziByCal } from '../engines/bazi';
import type { BaziResult } from '../engines/bazi';
import { detectRarity } from '../engines/rarity';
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
  // P0-2：万年历相关 state（闰月/分钟/经度/城市）
  const [minute, setMinute] = useState(0);
  const [isLeap, setIsLeap] = useState(false);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [place, setPlace] = useState('');
  const [activeId, setActiveId] = useState('');
  const [result, setResult] = useState<BaziResult | null>(() => getBaziCache());
  const [error, setError] = useState('');
  const [casting, setCasting] = useState(false);
  // P1-D②：稀有结构图鉴
  const [seenCount, setSeenCount] = useState<number>(() => {
    try {
      return (JSON.parse(localStorage.getItem('lipan.seen') || '[]') as string[]).length;
    } catch {
      return 0;
    }
  });
  const badges = useMemo(() => (result ? detectRarity(result) : []), [result]);

  // 图鉴收录：把本盘命中的稀有结构 id 写入本地收集册（Infinite Craft 式"首次发现"收集）
  useEffect(() => {
    if (!result) return;
    const found = detectRarity(result);
    if (!found.length) return;
    try {
      const seen: string[] = JSON.parse(localStorage.getItem('lipan.seen') || '[]');
      const set = new Set(seen);
      for (const b of found) set.add(b.id);
      localStorage.setItem('lipan.seen', JSON.stringify([...set]));
      setSeenCount(set.size);
    } catch {
      /* 存储不可用静默 */
    }
  }, [result]);

  const handleCalc = () => {
    if (casting) return;
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) {
      setError('请选择有效日期');
      return;
    }
    setCasting(true);
    // 修复：try-catch 移入异步回调——setTimeout 回调中的异常外层捕获不到，
    // 否则无效农历日期（如小月三十）会抛错并永久卡死在 casting 态
    window.setTimeout(() => {
      try {
        const r = calcBaziByCal(y, m, d, hour, cal, { isLeap, minute, longitude });
        setResult(r);
        setBaziCache(r);
        setError('');
      } catch (e: unknown) {
        setError('计算异常：' + String(e));
        setResult(null);
      } finally {
        setCasting(false);
      }
    }, 350);
  };

  const handleSave = () => {
    if (!date) return;
    const p: Profile = {
      id: activeId || crypto.randomUUID(),
      name: name.trim() || '',
      gender,
      cal,
      date,
      hour,
      minute,
      isLeap,
      longitude,
      place: place.trim() || undefined,
    };
    setProfiles(saveProfile(p));
    setActiveId(p.id);
  };

  const handleDelete = () => {
    if (!activeId) return;
    setProfiles(deleteProfile(activeId));
    setActiveId('');
  };

  const pick = (id: string) => {
    const p = profiles.find((x) => x.id === id);
    if (!p) return;
    setActiveId(id);
    setName(p.name || '');
    setGender(p.gender);
    setCal(p.cal);
    setDate(p.date);
    setHour(p.hour);
    setMinute(p.minute ?? 0);
    setIsLeap(p.isLeap ?? false);
    setLongitude(p.longitude);
    setPlace(p.place || '');
  };

  const onProfile = (n: Partial<Profile>) => {
    setName(n.name ?? '');
    setGender(n.gender ?? '男');
    setCal(n.cal ?? 'solar');
    if (n.date !== undefined) setDate(n.date);
    setHour(n.hour ?? hour);
    // P0-2：新字段不再丢弃
    setMinute(n.minute ?? 0);
    setIsLeap(n.isLeap ?? false);
    setLongitude(n.longitude);
    setPlace(n.place ?? '');
    setActiveId('');
  };

  return (
    <section className="panel">
      <h2>四柱排盘</h2>
      <p className="hint">支持公历/农历（含闰月）与真太阳时；多档案保存；纯本地计算，仅输出传统结构不做预测。</p>
      <div className="profile-bar">
        <select value="" onChange={(e) => pick(e.target.value)}>
          <option value="">— 选择已存档案 —</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name || p.date + ' · ' + p.gender}
            </option>
          ))}
        </select>
        <button className="btn" onClick={handleSave}>
          {activeId ? '更新档案' : '存为档案'}
        </button>
        {activeId && (
          <button className="btn" onClick={handleDelete}>
            删除档案
          </button>
        )}
      </div>
      <ProfileInput
        value={{ name, gender, cal, date, hour, minute, isLeap, longitude, place }}
        onChange={onProfile}
      />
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
            <div>
              <b>生肖</b> {result.shengXiao} <b>旬空</b> {result.xunKong} <b>胎元</b> {result.taiYuan}
            </div>
            {result.trueSolarNote && (
              <div><b>真太阳时</b> 修正 {result.trueSolarNote}</div>
            )}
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
          {badges.length > 0 && (
            <div className="rarity-strip">
              <div className="rarity-title">✦ 稀有结构图鉴（本机收录 {seenCount}/8）</div>
              {badges.map((b) => (
                <div className="rarity-badge" key={b.id}>
                  <i>{'★'.repeat(b.stars)}</i>
                  <b>{b.label}</b>
                  <span>{b.note}</span>
                </div>
              ))}
            </div>
          )}
          <ReportCard title="你的八字白话速览" sections={buildBaziPlain(result)} />
          <p className="hint">以上为传统历法与典籍中对应干支结构的记载整理，仅供文化研究。</p>
        </>
      )}
    </section>
  );
}