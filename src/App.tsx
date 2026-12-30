import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { checkDailyNotify } from './services/dailyNotify';
import BaziPanel from './components/BaziPanel';
import ZiweiPanel from './components/ZiweiPanel';
import FortunePanel from './components/FortunePanel';
import AiPanel from './components/AiPanel';
import HePanPanel from './components/HePanPanel';
import LiunianPanel from './components/LiunianPanel';
import LiuyaoPanel from './components/LiuyaoPanel';
import AboutPanel from './components/AboutPanel';
import Disclaimer from './components/Disclaimer';

type Tab = 'bazi' | 'ziwei' | 'liuyao' | 'fortune' | 'ai' | 'hepan' | 'about' | 'liunian';

const TABS: { key: Tab; label: string }[] = [
  { key: 'bazi', label: '四柱排盘' },
  { key: 'ziwei', label: '紫微命盘' },
  { key: 'liuyao', label: '六爻起卦' },
  { key: 'fortune', label: '今日运势' },
  { key: 'ai', label: 'AI 解读' },
      { key: 'hepan', label: '合盘对照' },
    { key: 'liunian', label: '流年走势' },
  { key: 'about', label: '关于' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('bazi');
  // P1-B：每日历法通知——启动检查（已开启 && 今日未发 → 推送今日概览）
  useEffect(() => { checkDailyNotify(); }, []);
  return (
    <div className="app">
      <header className="app-header">
        <h1>
          历盘 <span className="sub">传统历法与星曜结构排盘工具</span>
        </h1>
        <span className="badge">文化研究 · 娱乐参考</span>
      </header>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.key}
            className={tab === t.key ? 'tab active' : 'tab'}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {/* P0-6：exit 独立提速至0.08s，消除mode="wait"的双段空窗感 */}
      <AnimatePresence mode="wait">
        <motion.main
          key={tab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.08, ease: 'easeIn' } }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {tab === 'bazi' && <BaziPanel />}
          {tab === 'ziwei' && <ZiweiPanel />}
          {tab === 'liuyao' && <LiuyaoPanel />}
          {tab === 'fortune' && <FortunePanel />}
          {tab === 'ai' && <AiPanel />}
          {tab === 'hepan' && <HePanPanel />}
        {tab === 'liunian' && <LiunianPanel />}
          {tab === 'about' && <AboutPanel />}
        </motion.main>
      </AnimatePresence>
      <Disclaimer />
    </div>
  );
}
