// 引擎层：四柱排盘（纯本地计算，不联网，不出数据）
// 输出定位：传统历法干支结构 + 典籍标注，不做任何预测结论
import { Solar } from 'lunar-typescript';

export interface Pillar {
  label: string;
  ganzhi: string;
  gan: string;
  zhi: string;
  ganWuXing: string;
  zhiWuXing: string;
  nayin: string;
  cangGan: string[];   // 地支藏干（本气/中气/余气，传统恒定表）
  shiShenGan: string;  // 天干十神（相对日主）
  shiShenZhi: string;  // 地支藏干十神（join 展示串）
}

export interface BaziResult {
  solarText: string;
  lunarText: string;
  jieQi: string;
  shengXiao: string;
  taiYuan: string;
  xunKong: string;
  pillars: Pillar[];
  wuXingCount: Record<string, number>;
}

const GANS = '甲乙丙丁戊己庚辛壬癸';
const ZHIS = '子丑寅卯辰巳午未申酉戌亥';
const GAN_WX = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水'];
const ZHI_WX = ['水', '土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水'];

// 地支藏干标准表（本气·中气·余气）——与典籍一致的恒定表
const ZHI_HIDE: Record<string, string[]> = {
  '子': ['癸'],
  '丑': ['己', '癸', '辛'],
  '寅': ['甲', '丙', '戊'],
  '卯': ['乙'],
  '辰': ['戊', '乙', '癸'],
  '巳': ['丙', '庚', '戊'],
  '午': ['丁', '己'],
  '未': ['己', '丁', '乙'],
  '申': ['庚', '壬', '戊'],
  '酉': ['辛'],
  '戌': ['戊', '辛', '丁'],
  '亥': ['壬', '甲'],
};

export function ganWuXing(gan: string): string {
  const i = GANS.indexOf(gan);
  return i >= 0 ? GAN_WX[i] : '';
}

export function zhiWuXing(zhi: string): string {
  const i = ZHIS.indexOf(zhi);
  return i >= 0 ? ZHI_WX[i] : '';
}

function buildPillar(label: string, ganzhi: string, nayin: string, ssg: string, ssz: string[]): Pillar {
  const gan = ganzhi.charAt(0);
  const zhi = ganzhi.charAt(1);
  return {
    label, ganzhi, gan, zhi,
    ganWuXing: ganWuXing(gan),
    zhiWuXing: zhiWuXing(zhi),
    nayin,
    cangGan: ZHI_HIDE[zhi] || [],
    shiShenGan: ssg,
    shiShenZhi: ssz.join('/'),
  };
}

export function calcBazi(year: number, month: number, day: number, hour: number, minute = 0): BaziResult {
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const lunar = solar.getLunar();
  const ec = lunar.getEightChar();

  const pillars: Pillar[] = [
    buildPillar('年柱', ec.getYear(), ec.getYearNaYin(), ec.getYearShiShenGan(), ec.getYearShiShenZhi()),
    buildPillar('月柱', ec.getMonth(), ec.getMonthNaYin(), ec.getMonthShiShenGan(), ec.getMonthShiShenZhi()),
    buildPillar('日柱', ec.getDay(), ec.getDayNaYin(), '日主', ['—']),
    buildPillar('时柱', ec.getTime(), ec.getTimeNaYin(), ec.getTimeShiShenGan(), ec.getTimeShiShenZhi()),
  ];

  const count: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  for (const p of pillars) {
    count[p.ganWuXing] += 1;
    count[p.zhiWuXing] += 1;
  }

  return {
    solarText: solar.toFullString(),
    lunarText: lunar.toFullString(),
    jieQi: lunar.getJieQi() || '当日无节气',
    shengXiao: lunar.getYearShengXiao(),
    taiYuan: ec.getTaiYuan(),
    xunKong: ec.getDayXunKong(),
    pillars,
    wuXingCount: count,
  };
}

// 公农历双轨入口：lunar 输入先转 Solar 再复用 calcBazi（闰月用 Lunar.fromYmd(y, -m, d) 形式）
import { Lunar } from 'lunar-typescript';
export function calcBaziByCal(year: number, month: number, day: number, hour: number, cal: 'solar' | 'lunar'): BaziResult {
  let s = Solar.fromYmdHms(year, month, day, hour, 0, 0);
  if (cal === 'lunar') {
    const lv = Lunar.fromYmd(year, month, day);
    s = Solar.fromYmdHms(lv.getSolar().getYear(), lv.getSolar().getMonth(), lv.getSolar().getDay(), hour, 0, 0);
  }
  return calcBazi(s.getYear(), s.getMonth(), s.getDay(), hour);
}