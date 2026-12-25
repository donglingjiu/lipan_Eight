// 服务层：跨面板轻量缓存——四柱/紫微结果供给 AI 面板（纯前端内存，刷新即清，不落盘）
// 类型直接复用两枚引擎的产出：四柱 BaziResult / 紫微 ZiweiResult（自家引擎，零兼容层）
import type { BaziResult } from '../engines/bazi';
import type { ZiweiResult } from '../engines/ziwei';

let baziCache: BaziResult | null = null;
let ziweiCache: ZiweiResult | null = null;

export function setBaziCache(r: BaziResult): void { baziCache = r; }
export function setZiweiCache(r: ZiweiResult): void { ziweiCache = r; }
export function getBaziCache(): BaziResult | null { return baziCache; }
export function getZiweiCache(): ZiweiResult | null { return ziweiCache; }
// 六爻卦象缓存
import type { LiuyaoResult } from '../engines/liuyao';
export function getLiuyaoCache(): LiuyaoResult | null {
  try { const v = localStorage.getItem('lipan.liuyao'); return v ? JSON.parse(v) as LiuyaoResult : null; } catch { return null; }
}
export function setLiuyaoCache(r: LiuyaoResult) { try { localStorage.setItem('lipan.liuyao', JSON.stringify(r)); } catch { /* ignore */ } }