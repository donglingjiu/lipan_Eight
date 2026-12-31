import { useState } from 'react';
import { setZiweiCache } from '../services/appCache';
import { calcZiweiByCal } from '../engines/ziwei';
import type { ZiweiResult, ZiweiPalaceItem } from '../engines/ziwei';
import ProfileInput from './ProfileInput';
import ReportCard from './ReportCard';
import { buildZiweiPlain } from '../engines/plain';
import { listProfiles, saveProfile, deleteProfile, type Profile } from '../services/profiles';

const SHICHEN: [number, string][] = [
  [0, '早子时 00:00-00:59'], [1, '丑时 01:00-02:59'], [2, '寅时 03:00-04:59'], [3, '卯时 05:00-06:59'],
  [4, '辰时 07:00-08:59'], [5, '巳时 09:00-10:59'], [6, '午时 11:00-12:59'], [7, '未时 13:00-14:59'],
  [8, '申时 15:00-16:59'], [9, '酉时 17:00-18:59'], [10, '戌时 19:00-20:59'], [11, '亥时 21:00-22:59'],
  [12, '晚子时 23:00-23:59'],
];
const BRANCH_POS: Record<string, { r: number; c: number }> = {
  '巳': { r: 1, c: 1 }, '午': { r: 1, c: 2 }, '未': { r: 1, c: 3 }, '申': { r: 1, c: 4 },
  '辰': { r: 2, c: 1 }, '酉': { r: 2, c: 4 }, '卯': { r: 3, c: 1 }, '戌': { r: 3, c: 4 },
  '寅': { r: 4, c: 1 }, '丑': { r: 4, c: 2 }, '子': { r: 4, c: 3 }, '亥': { r: 4, c: 4 },
};
const OPPOSITE: Record<string, string> = {
  '命宫': '迁移', '迁移': '命宫', '兄弟': '仆役', '仆役': '兄弟', '夫妻': '官禄', '官禄': '夫妻',
  '子女': '田宅', '田宅': '子女', '财帛': '福德', '福德': '财帛', '疾厄': '父母', '父母': '疾厄',
};
const MUT_CLASS: Record<string, string> = { '禄': 'lu', '权': 'quan', '科': 'ke', '忌': 'ji' };
const SHA_SET = ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'];

function MutBadge({ mut }: { mut: string }) {
  return <span className={'mutbadge mut-' + (MUT_CLASS[mut] || 'lu')}>{mut}</span>;
}
function PalaceCell({ p, hoverName, onHover }: { p: ZiweiPalaceItem; hoverName: string; onHover: (n: string) => void }) {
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
    <div className={cls} style={{ gridRow: pos.r, gridColumn: pos.c }} onMouseEnter={() => onHover(p.name)} onMouseLeave={() => onHover('')}>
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
  const [profiles, setProfiles] = useState<Profile[]>(() => listProfiles());
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'男' | '女'>('男');
  const [cal, setCal] = useState<'solar' | 'lunar'>('solar');
  const [date, setDate] = useState('1990-01-01');
  const [hour, setHour] = useState(12);
  const [minute, setMinute] = useState(0);
  const [longitude, setLongitude] = useState<number | undefined>(undefined);
  const [place, setPlace] = useState('');
  const [activeId, setActiveId] = useState('');
  const [result, setResult] = useState<ZiweiResult | null>(null);
  const [error, setError] = useState('');
  const [hoverName, setHoverName] = useState('');
  const timeIndex = Math.floor(((hour + 1) % 24) / 2); // 0→早子 12→晚子，13 档全覆盖
  const handleCalc = () => {
    try {
      const r = calcZiweiByCal(date, timeIndex, gender, cal);
      setResult(r); setZiweiCache(r); setError('');
    } catch (e: unknown) { setError('排盘异常：' + String(e)); setResult(null); }
  };
  const handleSave = () => {
    if (!date) return;
    const p: Profile = { id: activeId || crypto.randomUUID(), name: name.trim() || '', gender, cal, date, hour, minute, longitude, place };
    setProfiles(saveProfile(p)); setActiveId(p.id);
  };
  const handleDelete = () => { if (!activeId) return; setProfiles(deleteProfile(activeId)); setActiveId(''); };
  const pick = (id: string) => {
    const p = profiles.find((x) => x.id === id);
    if (!p) return;
    setActiveId(id); setName(p.name || ''); setGender(p.gender); setCal(p.cal); setDate(p.date); setHour(p.hour); setMinute(p.minute ?? 0); setLongitude(p.longitude); setPlace(p.place ?? '');
  };
  const onProfile = (n: Partial<Profile>) => {
    setName(n.name ?? ''); setGender(n.gender ?? '男'); setCal(n.cal ?? 'solar');
    setDate(n.date ?? date); setHour(n.hour ?? hour); setMinute(n.minute ?? 0); setLongitude(n.longitude); setPlace(n.place ?? ''); setActiveId('');
  };
  const shichenLabel = (idx: number) => { const hit = SHICHEN.find((x) => x[0] === idx); return hit ? hit[1] : ''; };
  return (
    <section className="panel">
      <h2>紫微命盘（星曜结构）</h2>
      <p className="hint">地支方位固定、宫名随命宫而动；悬停任一宫位可联动高亮其对宫。支持公历/农历与多档案。</p>
      <div className="profile-bar">
        <select name="zw-profile" aria-label="选择已存档案" value="" onChange={(e) => pick(e.target.value)}>
          <option value="">— 选择已存档案 —</option>
          {profiles.map((p) => <option key={p.id} value={p.id}>{p.name || p.date + ' · ' + p.gender}</option>)}
        </select>
        <button className="btn" onClick={handleSave}>{activeId ? '更新档案' : '存为档案'}</button>
        {activeId && <button className="btn" onClick={handleDelete}>删除档案</button>}
      </div>
      <ProfileInput value={{ name, gender, cal, date, hour, minute, longitude, place }} onChange={onProfile} />
      <div className="form-row">
        <button onClick={handleCalc}>生成命盘（{shichenLabel(timeIndex)}）</button>
      </div>
      {error && <div className="error">{error}</div>}
      {result && (
        <>
          <div className="ziwei-board">
            <div className="palace-center">
              <div className="center-title">命盘中枢</div>
              <div className="center-line">{name ? '命主档案 ' + name + ' · ' : ''}公历 {date} · {shichenLabel(timeIndex)} · {gender}</div>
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
          <ReportCard title="你的紫微白话速览" sections={buildZiweiPlain(result)} />
          <p className="hint">星曜亮度与四化为传统紫微典籍术语，本工具仅做结构化展示，供文化研究。</p>
        </>
      )}
    </section>
  );
}