// 白话报告引擎：盘面数据 → 分节白话（纯本地模板，不联网）
import type { BaziResult } from './bazi';
import { DAY_MASTER, RELATION, SHISHEN, NAYIN, NAYIN_FALLBACK } from '../data/plain-talk';

export interface ReportSection { icon: string; title: string; lines: string[] }

const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

function relationKey(dayWx: string, monthWx: string): string {
  if (monthWx === dayWx) return 'same';
  if (SHENG[monthWx] === dayWx) return 'feed';
  if (SHENG[dayWx] === monthWx) return 'i-feed';
  if (KE[monthWx] === dayWx) return 'control';
  if (KE[dayWx] === monthWx) return 'i-control';
  return 'same';
}

export function buildBaziPlain(r: BaziResult): ReportSection[] {
  const day = r.pillars[2];
  const month = r.pillars[1];
  const year = r.pillars[0];
  const wx = Object.entries(r.wuXingCount).sort((a, b) => (b[1] as number) - (a[1] as number));
  const top = wx.length ? wx[0][0] : '';
  const missing = ['金', '木', '水', '火', '土'].filter((k) => !(r.wuXingCount[k] > 0));
  const key = relationKey(day.ganWuXing, month.zhiWuXing);
  const lunarShort = r.lunarText.split(' ')[0];
  const sec1 = [
    '出生：' + r.solarText + '（农历 ' + lunarShort + '，属' + r.shengXiao + '）',
    '八字：' + r.pillars.map((p) => p.ganzhi).join(' ') + '——五行里 ' + top + ' 最旺（' + r.wuXingCount[top] + ' 个）' + (missing.length ? '；' + missing.join('、') + '缺席' : '；五行俱全') + '。',
    '一句话：' + RELATION[key](day.ganWuXing, month.zhiWuXing),
  ];
  const sec2 = ['你的日主（日柱天干）是「' + day.gan + '」——' + (DAY_MASTER[day.gan] || '传统十天干各有气质画像。')];
  const sec3 = [
    '你出生在' + (r.jieQi && r.jieQi !== '当日无节气' ? '「' + r.jieQi + '」节气附近' : '平常时节') + '，月柱地支属' + month.zhiWuXing + '。',
    missing.length ? '命里没有' + missing.join('、') + '——传统说法叫五行有缺，典籍里常以此为趣味谈资，我们只当文化注脚看。' : '五行俱全——传统典籍视之为流通顺畅的结构。',
  ];
  const ganTalks = r.pillars
    .filter((p) => p.label !== '日柱' && SHISHEN[p.shiShenGan])
    .map((p) => p.label.slice(0, 2) + '干十神「' + p.shiShenGan + '」：' + SHISHEN[p.shiShenGan]);
  const zhiTalks = r.pillars
    .filter((p) => p.label !== '日柱' && p.shiShenZhi.split('/')[0] && SHISHEN[p.shiShenZhi.split('/')[0]])
    .map((p) => p.label.slice(0, 2) + '支主气「' + p.shiShenZhi.split('/')[0] + '」：' + SHISHEN[p.shiShenZhi.split('/')[0]]);
  const sec4 = [...ganTalks, ...zhiTalks].slice(0, 4);
  const sec5 = ['年柱纳音「' + year.nayin + '」：' + (NAYIN[year.nayin] || NAYIN_FALLBACK(year.nayin))];
  return [
    { icon: '📋', title: '速览', lines: sec1 },
    { icon: '🌞', title: '你是怎样的人（日主人格）', lines: sec2 },
    { icon: '🌱', title: '你的底子（季候与旺衰）', lines: sec3 },
    { icon: '🧩', title: '十神看点（性格侧写）', lines: sec4 },
    { icon: '📜', title: '纳音趣读', lines: sec5 },
  ];
}
// 紫微白话：命宫主星人格 + 辅星点缀 + 五行局节奏 + 三方四正观感
import type { ZiweiResult } from './ziwei';
import { MAJOR_TALK, MINOR_TALK, JU_TALK } from '../data/plain-talk';

export function buildZiweiPlain(r: ZiweiResult): ReportSection[] {
  const mp = r.palaces.find((p) => p.name === '命宫');
  const aux = mp ? [...mp.minorStars, ...mp.adjectiveStars] : [];
  const auxLines = aux.filter((s) => MINOR_TALK[s.name]).map((s) => '「' + s.name + '」：' + MINOR_TALK[s.name]);
  const shaCount = aux.filter((s) => ['擎羊', '陀罗', '火星', '铃星', '地空', '地劫'].indexOf(s.name) >= 0).length;
  const sec1 = [
    '命宫主星：' + (mp ? mp.majorStars.map((s) => s.name).join('、') || '无主星' : '—') + (mp && mp.majorStars.length === 0 ? '（传统叫空宫，气质借用对宫）' : ''),
    '命主 ' + r.soul + ' / 身主 ' + r.body + '——传统把命主看作先天底色，身主看作后天用力的方向。',
    '五行局：' + r.fiveElementsClass + '——' + (JU_TALK[r.fiveElementsClass] || '五行局是古人排大运的节奏器。'),
  ];
  const sec2 = mp ? mp.majorStars.filter((s) => MAJOR_TALK[s.name]).map((s) => '「' + s.name + '」——' + MAJOR_TALK[s.name]) : [];
  const sec3 = auxLines.slice(0, 4);
  const sec4 = [
    '三方四正：命宫看你自己，财帛看进钱方式，官禄看做事风格，迁移看外出际遇——四宫连起来就是人生主舞台。',
    shaCount > 0 ? '命宫带 ' + shaCount + ' 颗煞星——传统说法里它们是考验与变数，也正是磨出韧性的地方。' : '命宫煞星不多——传统视角看是较为平顺的组合。',
  ];
  return [
    { icon: '📋', title: '速览', lines: sec1 },
    { icon: '🌞', title: '命宫主星（你是怎样的人）', lines: sec2.length ? sec2 : ['命宫无主星——传统叫空宫，气质向对宫借，像一张白纸，画什么是什么。'] },
    { icon: '✨', title: '辅星点缀（贵人与小天赋）', lines: sec3.length ? sec3 : ['命宫辅星不多，格局看主星即可。'] },
    { icon: '🗺️', title: '格局观感', lines: sec4 },
  ];
}