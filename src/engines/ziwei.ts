// 引擎层：紫微斗数十二宫星曜结构（纯本地计算，不联网）
import { astro } from 'iztro';

export interface ZiweiStarItem {
  name: string;
  brightness: string;
  mutagen: string;
}

export interface ZiweiPalaceItem {
  name: string;
  ganZhi: string;
  majorStars: ZiweiStarItem[];
  minorStars: ZiweiStarItem[];
  adjectiveStars: ZiweiStarItem[];
  isBodyPalace: boolean;
  isOriginalPalace: boolean;
}

export interface ZiweiResult {
  soul: string;
  body: string;
  fiveElementsClass: string; // 五行局（中宫展示）
  palaces: ZiweiPalaceItem[];
}

export function calcZiwei(solarDate: string, timeIndex: number, gender: '男' | '女'): ZiweiResult {
  const astrolabe = astro.bySolar(solarDate, timeIndex, gender, true, 'zh-CN');

  const mapStar = (s: { name: string; brightness?: string; mutagen?: string }): ZiweiStarItem => ({
    name: s.name,
    brightness: s.brightness || '',
    mutagen: s.mutagen || '',
  });

  const palaces: ZiweiPalaceItem[] = astrolabe.palaces.map((p) => ({
    name: p.name,
    ganZhi: p.heavenlyStem + p.earthlyBranch,
    majorStars: p.majorStars.map(mapStar),
    minorStars: p.minorStars.map(mapStar),
    adjectiveStars: p.adjectiveStars.map(mapStar),
    isBodyPalace: p.isBodyPalace,
    isOriginalPalace: p.isOriginalPalace,
  }));

  return {
    soul: astrolabe.soul,
    body: astrolabe.body,
    fiveElementsClass: astrolabe.fiveElementsClass,
    palaces,
  };
}

// 公农历双轨入口：lunar 先转 Solar，timeIndex/gender 语义不变
import { Lunar } from 'lunar-typescript';
export function calcZiweiByCal(solarDate: string, timeIndex: number, gender: '男' | '女', cal: 'solar' | 'lunar'): ZiweiResult {
  let d = solarDate;
  if (cal === 'lunar') {
    const [y, m, dd] = solarDate.split('-').map(Number);
    const s = Lunar.fromYmd(y, m, dd).getSolar();
    d = s.getYear() + '-' + String(s.getMonth()).padStart(2, '0') + '-' + String(s.getDay()).padStart(2, '0');
  }
  return calcZiwei(d, timeIndex, gender);
}