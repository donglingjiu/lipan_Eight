// 服务层：跨面板轻量缓存——四柱/紫微结果供给 AI 面板（纯前端内存，刷新即清，不落盘）
// 紫微用本地结构类型（duck typing）：iztro 的 FunctionalAstrolabe 结构兼容，不依赖其类型导出路径
import type { BaziResult } from '../engines/bazi';

export interface ZiweiStar { name: string; mutagen?: string }
export interface ZiweiPalace {
  name: string;
  heavenlyStem: string;
  earthlyBranch: string;
  isBodyPalace?: boolean;
  majorStars: ZiweiStar[];
  minorStars: ZiweiStar[];
}
export interface ZiweiAstro {
  soul: string;
  body: string;
  fiveElementsClass: string;
  palaces: ZiweiPalace[];
}

let baziCache: BaziResult | null = null;
let ziweiCache: ZiweiAstro | null = null;

export function setBaziCache(r: BaziResult): void { baziCache = r; }
export function setZiweiCache(a: ZiweiAstro): void { ziweiCache = a; }
export function getBaziCache(): BaziResult | null { return baziCache; }
export function getZiweiCache(): ZiweiAstro | null { return ziweiCache; }