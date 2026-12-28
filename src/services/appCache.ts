// 服务层：跨面板轻量缓存——四柱/紫微/六爻结果供给 AI 面板
// P0-4：四柱/紫微与六爻统一为 localStorage 持久化（内存做一级缓存），刷新不掉盘
import type { BaziResult } from '../engines/bazi';
import type { ZiweiResult } from '../engines/ziwei';
import type { LiuyaoResult } from '../engines/liuyao';

function load<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

function save<T>(key: string, r: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(r));
  } catch {
    /* 存储不可用时静默：内存缓存仍有效 */
  }
}

// 一级内存缓存（同会话内零解析开销）
let baziMem: BaziResult | null = null;
let ziweiMem: ZiweiResult | null = null;

export function setBaziCache(r: BaziResult): void {
  baziMem = r;
  save('lipan.bazi', r);
}

export function setZiweiCache(r: ZiweiResult): void {
  ziweiMem = r;
  save('lipan.ziwei', r);
}

export function getBaziCache(): BaziResult | null {
  return baziMem ?? load<BaziResult>('lipan.bazi');
}

export function getZiweiCache(): ZiweiResult | null {
  return ziweiMem ?? load<ZiweiResult>('lipan.ziwei');
}

export function getLiuyaoCache(): LiuyaoResult | null {
  return load<LiuyaoResult>('lipan.liuyao');
}

export function setLiuyaoCache(r: LiuyaoResult): void {
  save('lipan.liuyao', r);
}