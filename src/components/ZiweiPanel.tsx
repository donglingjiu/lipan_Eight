import { useState } from 'react';
import { setZiweiCache } from '../services/appCache';
import { calcZiwei } from '../engines/ziwei';
import type { ZiweiResult, ZiweiPalaceItem } from '../engines/ziwei';

const SHICHEN: [number, string][] = [
  [0, '早子时 00:00-00:59'], [1, '丑时 01:00-02:59'], [2, '寅时 03:00-04:59'],
  [3, '卯时 05:00-06:59'], [4, '辰时 07:00-08:59'], [5, '巳时 09:00-10:59'],
  [6, '午时 11:00-12:59'], [7, '未时 13:00-14:59'], [8, '申时 15:00-16:59'],
  [9, '酉时 17:00-18:59'], [10, '戌时 19:00-20:59'], [11, '亥时 21:00-22:59'],
  [12, '晚子时 23:00-23:59'],
];

// 行业标准田字格方位：地支固定，宫名随命宫而动
const BRANCH_POS: Record<string, { r: number; c: number }> = {
  '巳': { r: 1, c: 1 }, '午': { r: 1, c: 2 }, '未': { r: 1, c: 3 }, '申': { r: 1, c: 4 },
  '辰': { r: 2, c: 1 }, '酉': { r: 2, c: 4 },
  '卯': { r: 3, c: 1 }, '戌': { r: 3, c: 4 },
  '寅': { r: 4, c: 1 }, '丑': { r: 4, c: 2 }, '子': { r: 4, c: 3 }, '亥': { r: 4, c: 4 },
};

// 对宫映射：悬停联动高亮
const OPPOSITE: Record<string, string> = {
  '命宫': '迁移', '迁移': '命宫',
  '兄弟': '仆役', '仆役': '兄弟',
  '夫妻': '官禄', '官禄': '夫妻',
  '子女': '田宅', '田宅': '子女',
  '财帛': '福德', '福德': '财帛',
  '疾厄': '父母', '父母': '疾厄',
};

const MUT_CLASS: Record<string, string> = { '禄': 'lu', '权': 'quan', '科': 'ke', '忌': 'ji' };
const SHA_SET = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];

function MutBadge({ mut }: { mut: string }) {
  return <span className={'mutbadge mut-' + (MUT_CLASS[mut] || 'lu')}>{mut}</span>;
}

function PalaceCell({ p, hoverName, onHover }: {
  p: ZiweiPalaceItem;
  hoverName: string;
  onHover: (n: string) => void;
}) {
  const branch = p.ganZhi.charAt(1);
  const pos = BRANCH_POS[branch];
  if (!pos) return null;
  const isHover = p.name === hoverName;
  const opp = OPPOSITE[hoverName];
  const isMirror = !!opp && p.name === opp;
  const cls = 'palace-cell' + (isHover ? ' is-hover' : '') + (isMirror ? ' is-mirror' : '');

  const majors = p.majorStars.map((s) => (
    <div key={'m' + s.name} className="star major">
      <span className="star-name">{s.name}</span>
      {s.brightness ? <span className="star-bright">{s.brightness}</span> : null}
      {s.mutagen ? <MutBadge mut={s.mutagen} /> : null}
    </div>
  ));
  const minors = p.minorStars.map((s) => (
    <div key={'n' + s.name} className={'star ' + (SHA_SET.indexOf(s.name) >= 0 ? 'sha' : 'minor')}>
      <span className="star-name">{s.name}</span>
      {s.mutagen ? <MutBadge mut={s.mutagen} /> : null}
    </div>
  ));
  const adjs = p.adjectiveStars.map((s) => {
    const kind = SHA_SET.indexOf(s.name) >= 0 ? ' sha' : ' adj';
    return <div key={'a' + s.name} className={'star' + kind}><span className="star-name">{s.name}</span></div>;
  });

  return (
    <div
      className={cls}
      style={{ gridRow: pos.r, gridColumn: pos.c }}
      onMouseEnter={() => onHover(p.name)}
      onMouseLeave={() => onHover('')}
    >
      <div className="palace-head">
        <span className="palace-name">{p.name}</span>
        <span className="palace-gz">{p.ganZhi}</span>
        {p.isBodyPalace && <span className="ptag tag-body">身宫</span>}
        {p.isOriginalPalace && <span className="ptag tag-orig">来因</span>}
      </div>
      <div className="palace-stars">{majors}{minors}{adjs}</div>
    </div>
  );
}

export default function ZiweiPanel() {
  const [date, setDate] = useState('1990-01-01');
  const [timeIndex, setTimeIndex] = useState(6);
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [result, setResult] = useState<ZiweiResult | null>(null);
  const [error, setError] = useState('');
  const [hoverName, setHoverName] = useState('');

  const handleCalc = () => {
    try {
      const r = calcZiwei(date, timeIndex, gender); setResult(r); setZiweiCache(r);
      setError('');
    } catch (e: unknown) {
      setError('排盘异常：' + String(e));
      setResult(null);
    }
  };

  const shichenLabel = (idx: number) => {
    const hit = SHICHEN.find((x) => x[0] === idx);
    return hit ? hit[1] : '';
  };

  return (
    <section className="panel">
      <h2>紫微命盘（星曜结构）</h2>
      <p className="hint">地支方位固定、宫名随命宫而动；悬停任一宫位可联动高亮其对宫。</p>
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
          <div className="ziwei-board">
            <div className="palace-center">
              <div className="center-title">命盘中枢</div>
              <div className="center-line">公历 {date} · {shichenLabel(timeIndex)} · {gender}</div>
              <div className="center-kvs">
                <span><b>命主</b>{result.soul}</span>
                <span><b>身主</b>{result.body}</span>
                <span><b>五行局</b>{result.fiveElementsClass}</span>
              </div>
              <div className="center-tip">悬停宫位可查看对宫对照</div>
            </div>
            {result.palaces.map((p) => (
              <PalaceCell key={p.name + p.ganZhi} p={p} hoverName={hoverName} onHover={setHoverName} />
            ))}
          </div>
          <p className="hint">星曜亮度与四化为传统紫微典籍术语，本工具仅做结构化展示，供文化研究。</p>
        </>
      )}
    </section>
  );
}

