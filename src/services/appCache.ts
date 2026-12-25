// 服务层：跨面板轻量缓存——四柱/紫微结果供给 AI 面板（纯前端内存，刷新即清，不落盘）
import type { BaziResult } from '../engines/bazi';
import type { Astrolabe } from 'iztro';

let baziCache: BaziResult | null = null;
let ziweiCache: Astrolabe | null = null;

export function setBaziCache(r: BaziResult): void { baziCache = r; }
export function setZiweiCache(a: Astrolabe): void { ziweiCache = a; }
export function getBaziCache(): BaziResult | null { return baziCache; }
export function getZiweiCache(): Astrolabe | null { return ziweiCache; }