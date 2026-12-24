// 引擎层：紫微斗数十二宫星曜结构（纯本地计算，不联网）
import { astro } from 'iztro';

export interface ZiweiStarItem {
  name: string;
  brightness: string;  // 亮度：庙旺得利平不陷
  mutagen: string;     // 四化：禄权科忌
}

export interface ZiweiPalaceItem {
  name: string;        // 宫名：命宫/夫妻/财帛...
  ganZhi: string;      // 宫位干支
  majorStars: ZiweiStarItem[];
  minorStars: ZiweiStarItem[];
  isBodyPalace: boolean;
  isOriginalPalace: boolean; // 来因宫
}

export interface ZiweiResult {
  soul: string;        // 命主
  body: string;        // 身主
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
    isBodyPalace: p.isBodyPalace,
    isOriginalPalace: p.isOriginalPalace,
  }));

  return { soul: astrolabe.soul, body: astrolabe.body, palaces };
}
