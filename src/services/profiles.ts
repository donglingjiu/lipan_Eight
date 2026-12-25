// 服务层：多档案管理（命主资料本地存储，不联网不出数据）
export interface Profile {
  id: string;
  name: string;
  gender: '男' | '女';
  cal: 'solar' | 'lunar';
  date: string;      // YYYY-MM-DD（公历月序；农历为大月序 1-12、闰月用负数由转换层处理）
  hour: number;      // 24h 制
  place?: string;    // 出生地（预留真太阳时）
}
const KEY = 'lipan_profiles';
export function listProfiles(): Profile[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export function saveProfile(p: Profile): Profile[] {
  const list = listProfiles();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p; else list.push(p);
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
}
export function deleteProfile(id: string): Profile[] {
  const list = listProfiles().filter((x) => x.id !== id);
  localStorage.setItem(KEY, JSON.stringify(list));
  return list;
}