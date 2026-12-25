// 服务层：BYOK Key 存储——双轨持久化
// 桌面(Tauri)：plugin-store 落盘 app data dir（com.ghfan.lipan）JSON 文件，绝对持久
// 公网/浏览器：localStorage
// 模式：启动 initByok() 水合内存 → 同步 API 读内存（签名与旧版完全一致）→ 写操作写穿双落
import type { Store } from '@tauri-apps/plugin-store';
import { isTauri } from './http';

const STORE_KEY = 'lipan.byok.v1';
const ACTIVE_KEY = 'lipan.byok.active';
const STORE_FILE = 'lipan-byok.json';

export interface ProviderConfig {
  key: string;
  model: string;
  baseUrl?: string;
}
export type ByokState = Record<string, ProviderConfig>;

let mem: ByokState = {};
let activeMem: string | null = null;
let hydrated = false;
let storeHandle: Store | null = null;

async function getStore(): Promise<Store> {
  if (!storeHandle) {
    const { load } = await import('@tauri-apps/plugin-store');
    storeHandle = await load(STORE_FILE, { autoSave: false });
  }
  return storeHandle;
}

function readLocal(): ByokState {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) || {}) : {};
  } catch {
    return {};
  }
}

function persist(): void {
  try { window.localStorage.setItem(STORE_KEY, JSON.stringify(mem)); } catch {}
  if (isTauri) {
    void (async () => {
      try {
        const s = await getStore();
        await s.set(STORE_KEY, mem);
        await s.save();
      } catch {}
    })();
  }
}

function persistActive(): void {
  try {
    if (activeMem) window.localStorage.setItem(ACTIVE_KEY, activeMem);
    else window.localStorage.removeItem(ACTIVE_KEY);
  } catch {}
  if (isTauri) {
    void (async () => {
      try {
        const s = await getStore();
        await s.set(ACTIVE_KEY, activeMem);
        await s.save();
      } catch {}
    })();
  }
}

export async function initByok(): Promise<void> {
  if (hydrated) return;
  try {
    if (isTauri) {
      const s = await getStore();
      const obj = await s.get<ByokState>(STORE_KEY);
      if (obj && typeof obj === 'object') {
        mem = obj;
        activeMem = (await s.get<string>(ACTIVE_KEY)) ?? null;
      } else {
        // 首次升级：把 webview localStorage 里的旧配置迁移进 Store 文件
        mem = readLocal();
        activeMem = window.localStorage.getItem(ACTIVE_KEY);
      }
    } else {
      mem = readLocal();
      activeMem = window.localStorage.getItem(ACTIVE_KEY);
    }
  } catch {
    mem = {};
    activeMem = null;
  }
  hydrated = true;
  persist();
  persistActive();
}

export function loadByok(): ByokState { return mem; }

export function saveProvider(id: string, cfg: ProviderConfig): void {
  mem = { ...mem, [id]: cfg };
  persist();
}

export function removeProvider(id: string): void {
  const { [id]: _removed, ...rest } = mem;
  mem = rest;
  persist();
}

export function getProviderConfig(id: string): ProviderConfig | undefined {
  return mem[id];
}

export function hasProvider(id: string): boolean {
  const c = mem[id];
  return !!(c && c.key);
}

export function getActiveProviderId(): string | null { return activeMem; }
export function setActiveProviderId(id: string): void { activeMem = id; persistActive(); }
export function clearActiveProviderId(): void { activeMem = null; persistActive(); }