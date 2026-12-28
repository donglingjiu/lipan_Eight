// 服务层：命理记忆档案——"养一个懂你的命理师"第一步
// 架构参照 Second Me 的记忆检索思路（检索历史记忆→注入 prompt），
// 用轻量本地词频统计实现同款"越来越懂你"，零 GPU、数据不出本机
export interface MemoryEntry {
  ts: number;
  kind: 'bazi' | 'ziwei' | 'liuyao' | 'dream' | 'plain';
  concern: string;   // 占事类别（事业/情感/…或空串）
  note?: string;     // 占事补充说明（截断存 60 字）
}

// 写入参数：ts 由 addMemory 内部统一打时间戳，调用方无需提供
export type MemoryInput = Omit<MemoryEntry, 'ts'>;

const KEY = 'lipan.memory';
const MAX = 200;

export function listMemory(): MemoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]') as MemoryEntry[];
  } catch {
    return [];
  }
}

export function addMemory(e: MemoryInput): void {
  try {
    const list = listMemory();
    list.push({ ...e, ts: Date.now(), note: e.note ? e.note.slice(0, 60) : undefined });
    while (list.length > MAX) list.shift(); // 滚动窗口，保留最近 200 条
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* 存储不可用静默降级 */
  }
}

export function clearMemory(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

const KIND_LABEL: Record<MemoryEntry['kind'], string> = {
  bazi: '四柱解读',
  ziwei: '紫微解读',
  liuyao: '六爻解读',
  dream: '解梦',
  plain: '白话报告',
};

// 生成注入 system prompt 的记忆上下文（空记忆返回空串，调用方直接拼接）
export function getMemoryContext(): string {
  const list = listMemory();
  if (list.length === 0) return '';
  // 1) 占事类别频次 Top3
  const freq: Record<string, number> = {};
  for (const m of list) {
    if (m.concern) freq[m.concern] = (freq[m.concern] || 0) + 1;
  }
  const top = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k, v]) => k + '（' + v + '次）')
    .join('、');
  // 2) 最近 3 条带说明的占事
  const recent = list
    .filter((m) => m.note)
    .slice(-3)
    .map((m) => '· ' + KIND_LABEL[m.kind] + '：" ' + m.note + ' "')
    .join('\n');
  let out = '【用户过往记录】';
  if (top) out += '长期关注领域：' + top + '。';
  if (recent) out += '\n近期占事：\n' + recent;
  out += '\n解读时可在结构框架内自然关照这些长期关注点，但不要刻意罗列或复述。';
  return out;
}