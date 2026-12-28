// 服务层：多档案管理（命主资料本地存储，不联网不出数据）
// P0-2：新增 minute / isLeap / longitude 字段；旧档案缺字段自动回落默认值
export interface Profile {
  id: string;
  name: string;
  gender: '男' | '女';
  cal: 'solar' | 'lunar';
  date: string;        // YYYY-MM-DD（农历模式下即农历年月日；闰月由 isLeap 标记）
  hour: number;        // 24h 制
  minute?: number;     // P0-2 分钟（真太阳时精度需要）
  isLeap?: boolean;    // P0-2 农历闰月标记（仅 cal='lunar' 时生效）
  place?: string;      // 出生地（档案备注）
  longitude?: number;  // P0-2 东经度，填了才启用真太阳时换算
}

const KEY = 'lipan_profiles';

export function listProfiles(): Profile[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]');
  } catch {
    return [];
  }
}

export function saveProfile(p: Profile): Profile[] {
  const list = listProfiles();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p;
  else list.push(p);
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
}

export function deleteProfile(id: string): Profile[] {
  const list = listProfiles().filter((x) => x.id !== id);
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
}