// 引擎层：流年（P2-27）——大运序列 + 每运流年 + 流年×命局结构关系
// 数据源：lunar-typescript Yun 链（27-1a3 实锤：ec.getYun(gender) → Yun.getDaYun() → DaYun.getLiuNian()）
// 纳音：lunar 库无 NAI_YIN 导出（27-1a3 实测 undefined）——自建三十组六十甲子恒定诀
// 纪律：gender 仅作顺逆排技术依据（1=男/0=女），解读层不引用；只出结构关系，不做吉凶断语
import { Solar } from 'lunar-typescript';
import { scanRelations } from './ganzhi-relations';

// —— 六十甲子纳音（30 组恒定诀 → 展开 60 干支）——
const NAYIN_PAIRS: [string, string][] = [
  ['甲子乙丑', '海中金'], ['丙寅丁卯', '炉中火'], ['戊辰己巳', '大林木'],
  ['庚午辛未', '路旁土'], ['壬申癸酉', '剑锋金'], ['甲戌乙亥', '山头火'],
  ['丙子丁丑', '涧下水'], ['戊寅己卯', '城头土'], ['庚辰辛巳', '白蜡金'],
  ['壬午癸未', '杨柳木'], ['甲申乙酉', '泉中水'], ['丙戌丁亥', '屋上土'],
  ['戊子己丑', '霹雳火'], ['庚寅辛卯', '松柏木'], ['壬辰癸巳', '长流水'],
  ['甲午乙未', '沙中金'], ['丙申丁酉', '山下火'], ['戊戌己亥', '平地木'],
  ['庚子辛丑', '壁上土'], ['壬寅癸卯', '金箔金'], ['甲辰乙巳', '覆灯火'],
  ['丙午丁未', '天河水'], ['戊申己酉', '大驿土'], ['庚戌辛亥', '钗钏金'],
  ['壬子癸丑', '桑柘木'], ['甲寅乙卯', '大溪水'], ['丙辰丁巳', '沙中土'],
  ['戊午己未', '天上火'], ['庚申辛酉', '石榴木'], ['壬戌癸亥', '大海水'],
];
const NAI_YIN_MAP: Record<string, string> = {};
for (const [pair, ny] of NAYIN_PAIRS) {
  NAI_YIN_MAP[pair.slice(0, 2)] = ny;
  NAI_YIN_MAP[pair.slice(2)] = ny;
}
export function nayinOf(ganZhi: string): string {
  return NAI_YIN_MAP[ganZhi] || '—';
}

// —— 类型面 ——
export interface LiunianItem {
  year: number;      // 公历年
  ganZhi: string;    // 流年干支
  nayin: string;     // 流年纳音
}
export interface DaYunItem {
  ganZhi: string;    // 大运干支
  startYear: number; // 起运公历年
  startAge: number;  // 起运虚岁
  endAge: number;
  liunians: LiunianItem[];  // 本运 10 流年
}

// —— 大运序列：DaYun[0] 为未上运期（27-1a3 实锤无干支）——从 index 1 截取 ——
export function calcDaYunSeries(
  year: number, month: number, day: number, hour: number, minute: number,
  gender: string, maxRuns = 8,
): DaYunItem[] {
  const solar = Solar.fromYmdHms(year, month, day, hour, minute, 0);
  const ec = solar.getLunar().getEightChar();
  const dys = ec.getYun(gender === '男' ? 1 : 0).getDaYun();
  const out: DaYunItem[] = [];
  for (let i = 1; i < dys.length && out.length < maxRuns; i++) {
    const d = dys[i];
    const gz: string = d.getGanZhi();
    if (!gz) continue;
    const lns = d.getLiuNian();
    out.push({
      ganZhi: gz,
      startYear: d.getStartYear(),
      startAge: d.getStartAge(),
      endAge: d.getEndAge(),
      liunians: lns.map((ln) => ({
        year: ln.getYear(),
        ganZhi: ln.getGanZhi(),
        nayin: nayinOf(ln.getGanZhi()),
      })),
    });
  }
  return out;
}

// —— 流年 × 命局结构关系：复用 26 的 scanRelations（柱数不限，签名天然兼容）——
// mingPillars：命局四柱 [{label:'年柱',gan:'戊',zhi:'辰'},...]；mingNayin：命年纳音
// 流年侧以单柱 {label:'流年',gan,zhi} 参与——天干五合/地支六合三合刑害/纳音照常扫描
export function liunianHits(
  mingPillars: { label: string; gan: string; zhi: string }[],
  mingNayin: string,
  liunianGanZhi: string,
  liunianNayin: string,
) {
  return scanRelations(
    mingPillars,
    [{ label: '流年', gan: liunianGanZhi.slice(0, 1), zhi: liunianGanZhi.slice(1) }],
    mingNayin,
    liunianNayin,
  );
}