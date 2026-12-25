// 引擎层：今日运势 + 每日一签
// 机制：以公历日期串为种子（通胜式，同日同签），确定性伪随机；历法数据来自 lunar-typescript
// 定位：纯本地计算 · 不联网 · 文化研究与娱乐参考，不做预测结论
import { Solar } from 'lunar-typescript';
import fortuneData from '../data/fortune-data.json';

// ---- 确定性随机：FNV-1a 哈希 + mulberry32 PRNG ----
function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function todayStr(): string {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

const QUOTES = fortuneData.quotes as unknown as string[];

// ---- 每日一签：32 支精简灵签（传统民俗文本整理） ----
export interface DailySign {
  no: number;
  grade: string;
  title: string;
  verse: [string, string];
  brief: string;
}
const SIGNS = fortuneData.signs as unknown as DailySign[];

export function getDailySign(dateKey: string): DailySign {
  const h = hashStr('lipan-sign-' + dateKey);
  return SIGNS[h % SIGNS.length];
}

// ---- 今日运势 ----
export interface FortuneItem { label: string; value: number; stars: number }
export interface DailyFortune {
  dateKey: string;
  solarText: string;
  lunarShort: string;
  jieQi: string;
  items: FortuneItem[];
  quote: string;
  yi: string[];
  ji: string[];
  xiDesc: string;
  caiDesc: string;
  chongDesc: string;
}
function starOf(v: number): number {
  return Math.max(1, Math.min(5, Math.round(v / 20)));
}
export function getDailyFortune(dateKey: string): DailyFortune {
  const parts = dateKey.split('-').map(Number);
  const y = parts[0] || 2000;
  const m = parts[1] || 1;
  const d = parts[2] || 1;
  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();
  const rng = mulberry32(hashStr('lipan-fortune-' + dateKey));
  const pick = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

  const career = pick(42, 95);
  const love = pick(42, 95);
  const wealth = pick(42, 95);
  const health = pick(55, 96);
  const overall = Math.max(40, Math.min(97, Math.round((career + love + wealth + health) / 4 + (rng() * 6 - 3))));

  const fest = solar.getFestivals().join('、');
  const solarText = m + '月' + d + '日 星期' + (solar.getWeekInChinese() || '日') + (fest ? ' · ' + fest : '');

  return {
    dateKey,
    solarText,
    lunarShort: lunar.getYearInGanZhi() + '年 ' + (lunar.getMonth() < 0 ? '闰' : '') + lunar.getMonthInChinese() + '月' + lunar.getDayInChinese(),
    jieQi: lunar.getJieQi() || '当日无节气',
    items: [
      { label: '综合', value: overall, stars: starOf(overall) },
      { label: '事业', value: career, stars: starOf(career) },
      { label: '爱情', value: love, stars: starOf(love) },
      { label: '财富', value: wealth, stars: starOf(wealth) },
      { label: '健康', value: health, stars: starOf(health) },
    ],
    quote: QUOTES[hashStr('lipan-quote-' + dateKey) % QUOTES.length],
    yi: lunar.getDayYi().slice(0, 4),
    ji: lunar.getDayJi().slice(0, 4),
    xiDesc: lunar.getDayPositionXiDesc() || '—',
    caiDesc: lunar.getDayPositionCaiDesc() || '—',
    chongDesc: lunar.getDayChongDesc() || '—',
  };
}