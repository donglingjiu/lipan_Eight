// 服务层：BYOK 服务商模板（BYOK = Bring Your Own Key）
// 合规底线：本项目不内置任何 Key、不代理任何请求、不收集任何数据——Key 与请求都发生在用户本机
// P1-E：browserOk 标注——Web 版（GitHub Pages）据此过滤/警示不支持浏览器直连的服务商
import { doFetch } from './http';

export interface Provider {
  id: string;
  name: string;
  baseUrl: string;
  defaultModel: string;
  models: string[];
  keyHint: string;
  needsKey: boolean;
  browserOk?: boolean; // 是否支持浏览器直连（CORS）；false=实测不支持；未标注=未知，以探活实测为准
}

export const PROVIDERS: Provider[] = [
  // ↓↓ 全网调研新增：官方 CORS 友好厂商——Web 版零门槛直连（无需任何插件/代理）
  { id: 'gemini', name: 'Google Gemini', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.5-flash', models: ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-pro'], needsKey: true, browserOk: true, keyHint: 'aistudio.google.com 免费获取 Key；官方 CORS 友好，浏览器直连无忧（OpenAI 兼容层）' },
  { id: 'groq', name: 'Groq（Llama 系·极速）', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile', models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'qwen/qwen3-32b'], needsKey: true, browserOk: true, keyHint: 'console.groq.com 免费额度大、推理速度全网最快；直连受限时可经本地网关（lipan-gateway）转发' },
  { id: 'together', name: 'Together AI（开源聚合）', baseUrl: 'https://api.together.xyz/v1', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo', 'deepseek-ai/DeepSeek-V3', 'Qwen/Qwen2.5-72B-Instruct-Turbo'], needsKey: true, browserOk: true, keyHint: 'api.together.ai 获取 Key；200+ 开源模型；直连受限时可经本地网关（lipan-gateway）转发' },

  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    keyHint: 'platform.deepseek.com → API Keys 创建（sk- 开头）；直连受限时经本地网关一键启动即可',
    needsKey: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openrouter/auto',
    models: ['openrouter/auto', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat'],
    keyHint: 'openrouter.ai/keys 创建；免费模型随时更新，可自行填写任意模型名',
    needsKey: true,
    browserOk: true,
  },
  {
    id: 'zhipu',
    name: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    models: ['glm-4-flash', 'glm-4-plus'],
    keyHint: 'open.bigmodel.cn → API Keys（glm-4-flash / 4.7-flash / 5.3-flash 免费档）；网页直连受限时页面点「一键启动网关」即可原生流式',
    needsKey: true,
    browserOk: false,
  },
  {
    id: 'siliconflow',
    name: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    models: ['Qwen/Qwen2.5-7B-Instruct', 'deepseek-ai/DeepSeek-V3'],
    keyHint: 'cloud.siliconflow.cn → API 密钥；含免费档模型',
    needsKey: true,
    browserOk: true,
  },
  {
    id: 'ollama',
    name: 'Ollama（本机）',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    models: ['qwen2.5:7b', 'qwen2.5:3b', 'llama3.1:8b'],
    keyHint: '本机运行无需 Key；先 ollama serve，并设置 OLLAMA_ORIGINS=* 允许页面跨域',
    needsKey: false,
    browserOk: true,
  },
];

export function getProvider(id: string): Provider | undefined {
  return PROVIDERS.find((p) => p.id === id);
}

export interface ProbeResult { ok: boolean; message: string }

// 连通探活：最小 chat 请求（非流式，10s 超时，错误逐级友好化）
export async function testProvider(p: Provider, apiKey: string, model?: string): Promise<ProbeResult> {
  const url = p.baseUrl.replace(/\/$/, '') + '/chat/completions';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (p.needsKey && apiKey) headers['Authorization'] = 'Bearer ' + apiKey;
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await doFetch(url, {
      method: 'POST',
      headers,
      signal: ctrl.signal,
      body: JSON.stringify({
        model: model || p.defaultModel,
        messages: [{ role: 'user', content: '你好，请用五个字以内回答' }],
        max_tokens: 32,
        stream: false,
      }),
    });
    if (!res.ok) {
      const short = (await res.text().catch(() => '')).slice(0, 160);
      if (res.status === 401 || res.status === 403) return { ok: false, message: 'Key 无效或未授权（401/403）' + (short ? '：' + short : '') };
      if (res.status === 404) return { ok: false, message: '地址或模型名不存在（404），请核对 baseUrl 与模型名' };
      if (res.status === 429) return { ok: false, message: '已达到速率/配额限制（429）——免费档配额可能耗尽：请更换档位/模型，或改用硅基流动免费档、Ollama 本机' };
      return { ok: false, message: 'HTTP ' + res.status + (short ? '：' + short : '') };
    }
    const data = await res.json().catch(() => null);
    if (!data) return { ok: false, message: '响应无法解析（非 OpenAI 兼容端点？）' };
    const text = String(data?.choices?.[0]?.message?.content ?? '');
    return { ok: true, message: '连通正常 · ' + (data.model || model || p.defaultModel) + (text ? ' · 回答「' + text.slice(0, 24) + '」' : '') };
  } catch (e) {
    const err = e as Error;
    if (err.name === 'AbortError') return { ok: false, message: '连接超时（10s）——检查网络或本地服务是否启动' };
    return { ok: false, message: '无法连接：' + err.message + '。若浏览器提示跨域（CORS），说明该服务商限制网页直连——建议桌面版使用或更换服务商' };
  } finally {
    window.clearTimeout(timer);
  }
}