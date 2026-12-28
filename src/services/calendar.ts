/**
 * calendar.ts - 万年历 / 农历 / 节气 / 真太阳时 / 四柱干支 基础服务
 * 依赖: lunar-typescript
 *
 * 用法示例:
 *   import { computeCalendar, lunarToSolar } from '../services/calendar';
 *   const r = computeCalendar({ year: 1988, month: 11, day: 8, hour: 12, minute: 20 },
 *                             { longitude: 116.4, sect: 2 });
 *   // r.pillars = { year:'戊辰', month:'甲子', day:'甲子', hour:'甲子' } (示例值以实际计算为准)
 */

import { Solar, Lunar, Solar as SolarCls } from 'lunar-typescript';

export interface BirthTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export interface TrueSolarResult extends BirthTime {
  offsetMinutes: number;
}

export interface BaziPillars {
  year: string;
  month: string;
  day: string;
  hour: string;
}

export interface JieQiItem {
  name: string;
  solar: string;
}

export interface CalendarResult {
  solar: BirthTime;              // 用户原始输入
  trueSolar?: TrueSolarResult;   // 启用真太阳时时的修正结果
  lunar: {
    yearCn: string;              // 农历年（中文数字）
    monthCn: string;             // 农历月名（不含"月"字）
    dayCn: string;               // 农历日名
    isLeapMonth: boolean;        // 是否闰月
    shengXiao: string;           // 生肖（按立春）
  };
  prevJieQi: string;             // 出生时刻前最近一个节/气（月柱分界依据）
  pillars: BaziPillars;          // 四柱干支（已按真太阳时排定，可直接用于前端展示）
}

/** 均时差（Equation of Time）近似，单位：分钟，范围约 -14 ~ +16 */
function equationOfTimeMinutes(y: number, m: number, d: number): number {
  const utc = Date.UTC(y, m - 1, d);
  const start = Date.UTC(y, 0, 1);
  const n = Math.floor((utc - start) / 86400000) + 1;
  const B = (2 * Math.PI * (n - 81)) / 364;
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

/**
 * 真太阳时 = 北京时间 + 经度修正（每偏离东经120度1度 = 4分钟）+ 均时差
 */
export function toTrueSolarTime(t: BirthTime, longitude: number): TrueSolarResult {
  const lonOffset = (longitude - 120) * 4;
  const eot = equationOfTimeMinutes(t.year, t.month, t.day);
  const offset = lonOffset + eot;
  const base = new Date(Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute));
  const shifted = new Date(base.getTime() + offset * 60000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    offsetMinutes: Math.round(offset * 10) / 10,
  };
}

/** 农历转公历（闰月置 isLeap = true），默认返回当日中午 12:00 */
export function lunarToSolar(
  lYear: number,
  lMonth: number,
  lDay: number,
  isLeap = false,
): BirthTime {
  const lunar = Lunar.fromYmdHms(lYear, isLeap ? -lMonth : lMonth, lDay, 12, 0);
  const solar = lunar.getSolar();
  return {
    year: solar.getYear(),
    month: solar.getMonth(),
    day: solar.getDay(),
    hour: 12,
    minute: 0,
  };
}

/** 提取四柱干支；sect=1 晚子时日柱算明天 / sect=2 算当天（默认2） */
function extractPillars(lunar: Lunar, sect?: 1 | 2): BaziPillars {
  const ec = lunar.getEightChar();
  if (sect) ec.setSect(sect);
  return {
    year: ec.getYear(),
    month: ec.getMonth(),
    day: ec.getDay(),
    hour: ec.getTime(),
  };
}

/** 指定公历年份的全年节气表（含交节时刻） */
export function getJieQiTable(year: number): JieQiItem[] {
  const lunar = Lunar.fromYmdHms(year, 1, 1, 12, 0);
  const table: unknown = lunar.getJieQiTable();
  const entries: [string, SolarCls][] =
    table instanceof Map
      ? Array.from((table as Map<string, SolarCls>).entries())
      : Object.entries(table as Record<string, SolarCls>);
  return entries.map(([name, s]) => ({ name, solar: s.toYmdHms() }));
}

/** 主入口：排四柱 + 农历 + 节气（可选真太阳时、晚子时流派） */
export function computeCalendar(
  t: BirthTime,
  opts?: { longitude?: number; sect?: 1 | 2 },
): CalendarResult {
  const useTrue = typeof opts?.longitude === 'number';
  const trueSolar = useTrue ? toTrueSolarTime(t, opts!.longitude as number) : undefined;
  const effective: BirthTime = trueSolar ?? t;

  const solar = Solar.fromYmdHms(
    effective.year,
    effective.month,
    effective.day,
    effective.hour,
    effective.minute,
  );
  const lunar = solar.getLunar();

  return {
    solar: t,
    trueSolar,
    lunar: {
      yearCn: lunar.getYearInChinese(),
      monthCn: lunar.getMonthInChinese(),
      dayCn: lunar.getDayInChinese(),
      isLeapMonth: lunar.getMonth() < 0,
      shengXiao: lunar.getYearShengXiaoByLiChun(),
    },
    prevJieQi: lunar.getPrevJieQi().getName(),
    pillars: extractPillars(lunar, opts?.sect),
  };
}