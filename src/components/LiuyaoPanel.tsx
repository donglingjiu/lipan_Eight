import { useState } from 'react';
import { motion } from 'framer-motion';
import { castLiuyao, type LiuyaoResult } from '../engines/liuyao';
import { setLiuyaoCache } from '../services/appCache';

const CONCERNS = ['事业', '情感', '财运', '健康', '学业', '人际', '其他'];
const YAO_NAMES = ['初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
const throwText = (t: number[]) => { const b = t.reduce((a, c) => a + c, 0); return b === 3 ? '重（老阳·动）' : b === 2 ? '拆（少阴）' : b === 1 ? '单（少阳）' : '交（老阴·动）'; };

export default function LiuyaoPanel() {
  const [question, setQuestion] = useState('');
  const [cat, setCat] = useState('事业');
  const [throws, setThrows] = useState<number[][]>([]);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<LiuyaoResult | null>(null);
  const [error, setError] = useState('');
  const roll = () => {
    if (rolling) return;
    setThrows([]); setResult(null); setError(''); setRolling(true);
    const seq: number[][] = [];
    const step = (i: number) => {
      if (i >= 6) { setRolling(false); finish(seq); return; }
      seq.push([coin(), coin(), coin()]);
      setThrows([...seq]);
      window.setTimeout(() => step(i + 1), 550);
    };
    step(0);
  };
  const coin = () => (Math.random() < 0.5 ? 1 : 0);
  const finish = (seq: number[][]) => {
    try {
      const now = new Date();
      const d = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      const r = castLiuyao(seq, d, question.trim(), cat);
      setResult(r); setLiuyaoCache(r);
    } catch (e) { setError('起卦异常：' + String(e)); setResult(null); }
  };
  return (
    <section className="panel">
      <h2>六爻起卦（铜钱摇卦）</h2>
      <p className="hint">默念所问之事，点击摇卦——三枚铜钱连摇六次，自下而上成卦；装卦（六亲/世应/六神/动爻）自动排出。</p>
      <div className="form-row">
        <input value={question} placeholder="占什么事？越具体越好，例如：想问近期换工作是否顺利……" onChange={(e) => setQuestion(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          {CONCERNS.map((c) => <option key={c}>{c}</option>)}
        </select>
        <button onClick={roll} disabled={rolling}>{rolling ? '摇卦中…' : '⚡ 摇卦（六掷成卦）'}</button>
      </div>
      {error && <div className="error">{error}</div>}
      {throws.length > 0 && (
        <div className="liuyao-throw">
          {throws.map((t, i) => (
            <div className="liuyao-throw-item" key={i}>
              <span className="liuyao-throw-label">{YAO_NAMES[i]}</span>
              <div className="liuyao-coins">
                {t.map((c, j) => (
                  <motion.div key={j} className="liuyao-coin" initial={{ rotateY: 0 }} animate={{ rotateY: 720 }} transition={{ duration: 0.45 }}>
                    {c === 1 ? '背' : '字'}
                  </motion.div>
                ))}
              </div>
              <span className="liuyao-throw-val">{throwText(t)}</span>
            </div>
          ))}
        </div>
      )}
      {result && (
        <>
          <div className="liuyao-gua-head">
            <span className="liuyao-gua-name">{result.benGua.name}</span>
            <span className="liuyao-gua-palace">{result.benGua.palace}宫 · {result.benGua.palaceWx}</span>
            {result.bianGua && <span className="liuyao-gua-bian">变卦 {result.bianGua.name}</span>}
          </div>
          <div className="liuyao-table">
            {result.yaos.slice().reverse().map((y) => (
              <div key={y.index} className={'liuyao-row' + (y.shiYing ? ' is-sy' : '') + (result.yongshen.indexOf(y.liuqin) >= 0 ? ' is-yong' : '')}>
                <span className="liuyao-shen">{y.shen}</span>
                <span className="liuyao-lq">{y.liuqin}</span>
                <span className="liuyao-gz">{y.gan}{y.branch} {y.wx}</span>
                {y.shiYing && <span className="liuyao-tag">{y.shiYing}</span>}
                {y.moving && <span className="liuyao-move">{y.line === 9 ? '○' : '×'}</span>}
                {y.moving && result.bianYaos[y.index] && <span className="liuyao-bian">→ {result.bianYaos[y.index]!.branch} {result.bianYaos[y.index]!.liuqin}</span>}
              </div>
            ))}
          </div>
          <p className="liuyao-ci">本卦卦辞：{result.benGua.ci}{result.bianGua ? '｜变卦卦辞：' + result.bianGua.ci : ''}</p>
          <p className="liuyao-hint">金色行=用神（{result.yongshen.length ? result.yongshen.join('、') : '视占事而定'}）。卦已自动存档——去「AI 解读」页点「六爻解读」获得典籍视角的结构解读。</p>
        </>
      )}
    </section>
  );
}