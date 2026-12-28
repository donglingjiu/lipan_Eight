// 引擎层：稀有盘面图鉴——传统命理中公认罕见结构的本地判定
// 定位：文化趣味收集（对应 Infinite Craft 的"首次发现"机制），非预测
import type { BaziResult } from './bazi';

export interface RarityBadge {
  id: string;      // 图鉴编号
  label: string;   // 结构名（传统称谓）
  note: string;    // 典籍视角说明（文化定位，不做预测）
  stars: number;   // 稀有度 1-5
}

// 全部为传统典籍中的结构性描述，逐条标注文化出处定位
export function detectRarity(r: BaziResult): RarityBadge[] {
  const badges: RarityBadge[] = [];
  const gans = r.pillars.map((p) => p.gan);
  const zhis = r.pillars.map((p) => p.zhi);
  const wx = r.wuXingCount;
  const nonZero = Object.values(wx).filter((v) => v > 0).length;

  if (new Set(gans).size === 1) {
    badges.push({ id: 'gan-yiqi', label: '天干一气', note: '四柱天干同字，古籍视为气势专一之象', stars: 5 });
  }
  if (new Set(zhis).size === 1) {
    badges.push({ id: 'zhi-yiqi', label: '地支一气', note: '四支同字，传统称"支辰一气"', stars: 5 });
  }
  if (nonZero === 2) {
    badges.push({ id: 'liang-shen', label: '两神成象', note: '全盘仅两种五行，《滴天髓》有"两神成象"之论', stars: 4 });
  }
  if (nonZero === 5) {
    badges.push({ id: 'wuxing-quan', label: '五行俱全', note: '金木水火土齐备，传统视为流通有情', stars: 2 });
  }
  if (['子', '午', '卯', '酉'].every((z) => zhis.includes(z))) {
    badges.push({ id: 'sijiao', label: '四极之地', note: '子午卯酉四正之支齐会', stars: 5 });
  }
  if (['寅', '申', '巳', '亥'].every((z) => zhis.includes(z))) {
    badges.push({ id: 'siyu', label: '四生四马', note: '寅申巳亥四孟齐会，古称四生之地', stars: 4 });
  }
  if (['辰', '戌', '丑', '未'].every((z) => zhis.includes(z))) {
    badges.push({ id: 'sicang', label: '四库全', note: '辰戌丑未四库齐会', stars: 4 });
  }
  if (r.pillars[0].ganzhi === r.pillars[2].ganzhi) {
    badges.push({ id: 'funing', label: '岁月伏吟', note: '年柱与日柱同干支，古籍有"伏吟反吟"之说', stars: 4 });
  }
  return badges;
}