// 服务层：BYOK Key 存储
// 隐私底线：Key 只存本机（WebView localStorage，桌面端持久化于用户数据目录）；
// P3 升级路径：Tauri Store 插件 + 系统级加密（DPAPI/Keychain）——本文件接口已隔离，切换无感
const STORE_KEY = 'lipan.byok.v1';

export interface ProviderConfig {
  key: string;
  model: string;
  baseUrl?: string; // 覆盖默认地址（自建中转 / Ollama 远程机）
}
export type ByokState = Record<string, ProviderConfig>;

export function loadByok(): ByokState {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ByokState;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveProvider(id: string, cfg: ProviderConfig): void {
  const state = loadByok();
  state[id] = cfg;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

export function removeProvider(id: string): void {
  const state = loadByok();
  delete state[id];
  window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
}

export function getProviderConfig(id: string): ProviderConfig | undefined {
  return loadByok()[id];
}

export function hasProvider(id: string): boolean {
  const c = loadByok()[id];
  return !!(c && c.key);
}
const ACTIVE_KEY = 'lipan.byok.active';

// 当前激活的服务商（单激活位；byok 主存储仍支持多套配置共存）
export function getActiveProviderId(): string | null {
  return window.localStorage.getItem(ACTIVE_KEY);
}
export function setActiveProviderId(id: string): void {
  window.localStorage.setItem(ACTIVE_KEY, id);
}
export function clearActiveProviderId(): void {
  window.localStorage.removeItem(ACTIVE_KEY);
}