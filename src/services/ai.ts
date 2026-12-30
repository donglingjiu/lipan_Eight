// 服务层：AI 流式调用 + Grounding 提示词（典籍结构解读）
// 合规设计：系统提示强制"只用数据中的信息、禁断语、禁现实建议"，输出固定合规尾注
// P1-C②：全部 build 函数支持 memory 注入（命理记忆档案 → 越来越懂你）
// P1-A：三流派会诊——同一盘面三种人格并行解读，风格差异由温度参数制造
import type { DailyFortune } from '../engines/fortune';
import type { HePanResult } from '../engines/hepan';
import type { Provider } from './providers';
import { doFetch } from './http';
import type { BaziResult } from '../engines/bazi';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export const SAFETY_TAIL = '※ 以上为文化研究与娱乐参考，不构成任何现实决策依据。';

const BASE_RULES = [
  '你是"历盘"应用的典籍结构解读助手。定位：传统历法与命理典籍结构的文化研究与娱乐参考解读。',
  '硬性要求：',
  '1. 只使用"用户数据"中出现的信息进行解读，绝不虚构数据里不存在的干支、星曜、宫位。',
  '2. 语言克制文雅、有典籍感；不使用吉凶祸福等断语；不说"必、定、将"等预判词。',
  '3. 禁止医疗、投资、法律、婚姻等任何现实决策建议；不制造焦虑；不给"化解"收费类暗示。',
  '4. 简体中文输出，短段落与小标题，总长不超过 500 字。',
  '5. 结尾必须原样输出一行：' + SAFETY_TAIL,
  '6. 若用户提供了占事背景，解读应围绕该事项的典籍视角展开，但同样只描述结构、不做预判。',
].join('\n');

// 记忆注入：把命理记忆上下文拼进 system（空记忆时保持原样）
function withMemory(rules: string, memory?: string): string {
  return memory ? rules + '\n\n' + memory : rules;
}

// —— 四柱解读：注入 calcBazi 结构（grounding）——
export function buildBaziPrompt(r: BaziResult, concern?: { category: string; note: string }, memory?: string): ChatMessage[] {
  const facts = {
    四柱: r.pillars.map((p) => ({
      柱: p.label,
      干支: p.ganzhi,
      纳音: p.nayin,
      天干十神: p.shiShenGan,
      地支藏干: p.cangGan.join(''),
      藏干十神: p.shiShenZhi,
    })),
    五行计数: r.wuXingCount,
    节气: r.jieQi,
    生肖: r.shengXiao,
    胎元: r.taiYuan,
    空亡: r.xunKong,
  };
  return [
    { role: 'system', content: withMemory(BASE_RULES, memory) },
    {
      role: 'user',
      content:
        '用户数据（四柱排盘结构，纯本地计算）：\n' +
        JSON.stringify(facts, null, 1) +
        (concern ? '\n\n占事背景：所问「' + concern.category + '」' + (concern.note ? '。补充说明：' + concern.note : '') : '') +
        '\n\n请输出解读，包含：一、日主与月令季候（日干在月支季节的旺衰雏形）；二、五行分布与流通观感；三、十神结构素描（以日主为中心的天干十神关系）；四、纳音与藏干里的一两个文化趣点。只描述结构与典籍视角，不做预测。',
    },
  ];
}

// —— 紫微解读：面板传入已渲染的宫位摘要（grounding）——
export function buildZiweiPrompt(summary: string, concern?: { category: string; note: string }, memory?: string): ChatMessage[] {
  return [
    { role: 'system', content: withMemory(BASE_RULES, memory) },
    {
      role: 'user',
      content:
        '用户数据（紫微命盘结构摘要，纯本地计算）：\n' +
        summary.slice(0, 3000) +
        (concern ? '\n\n占事背景：所问「' + concern.category + '」' + (concern.note ? '。补充说明：' + concern.note : '') : '') +
        '\n\n请输出解读，包含：一、命宫主星气质素描；二、三方四正的星曜搭配观感；三、四化飞星的一条文化注脚；四、一两个宫位趣点。只描述结构与典籍视角，不做预测。',
    },
  ];
}

// —— 解梦：传统意象典籍 + 现代心理象征，双视角并列——
export function buildDreamPrompt(dream: string, memory?: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: withMemory(
        BASE_RULES +
          '\n本条为"解梦"场景：视角限定为传统解梦典籍的意象传统与现代心理学的象征视角（如荣格原型），两条线索并列呈现，不做吉凶断言。',
        memory,
      ),
    },
    {
      role: 'user',
      content:
        '梦境描述：\n' +
        dream.slice(0, 1200) +
        '\n\n请输出：一、梦中意象枚举（物件/人物/场景各列2-3个）；二、传统解梦典籍对这些意象的常见记载（标注"传统记载"）；三、现代心理学象征视角（标注"心理视角"）；四、一句收束的开放性提问（帮助做梦者自我觉察）。',
    },
  ];
}

// —— 六爻解卦 prompt：grounding=卦象装卦结构；只述典籍框架下的结构关系，不预判吉凶——
export function buildLiuyaoPrompt(facts: string, concern?: { category: string; note?: string } | null, memory?: string): ChatMessage[] {
  const extra = concern && (concern.category || concern.note)
    ? '\n\n求测背景：' + (concern.category || '') + (concern.note ? '——' + concern.note : '') + '。解读请紧扣此背景。'
    : '';
  return [
    {
      role: 'system',
      content:
        withMemory(BASE_RULES, memory) +
        '\n\n本轮任务：六爻卦象解读。要求：1. 只使用下方卦象素材中的信息（卦名/卦辞/六亲/世应/六神/动爻/用神），不虚构任何爻位内容；2. 结构分四节：〔卦象速览〕〔传统卦辞的典籍视角〕〔爻位结构看点（世应关系、用神所处、动爻变化）〕〔一条开放性提问〕；3. 只描述典籍框架下的结构关系，不预判吉凶、不给现实建议；4. 短段落与小标题，总长不超过 600 字。' +
        extra,
    },
    { role: 'user', content: facts },
  ];
}

// 白话深度报告 prompt：把专业结构转写成普通人能懂的四节报告（比喻化/去术语/固定 SAFETY_TAIL）
const PLAIN_KIND: Record<string, string> = { bazi: '八字命盘', ziwei: '紫微命盘', liuyao: '六爻卦象' };

export function buildPlainReportPrompt(kind: string, facts: string, memory?: string): ChatMessage[] {
  return [
    {
      role: 'system',
      content: withMemory(
        BASE_RULES +
          '\n\n本轮任务：把下方' +
          (PLAIN_KIND[kind] || '盘面') +
          '的专业结构，转写成一份人人能懂的白话报告。硬性要求：\n1. 假设读者完全不懂命理——禁止使用十神、六亲、纳甲、亮度、宫位等术语，实在必须用就在括号里补一句大白话解释；\n2. 大量使用生活化比喻（像太阳、像仓库、像天气预报），每个核心概念配一个；\n3. 固定四节结构：〔这份盘在说什么〕〔你天生的三件事〕〔传统典籍怎么说〕〔写给未来的你的一段话〕；\n4. 每节 3-5 句，总长不超过 800 字；语气亲切但不轻浮，像一个懂传统文化的老朋友在聊天；\n5. 全部使用简体中文。\n6. 报告结尾原样输出这一行：' +
          SAFETY_TAIL,
        memory,
      ),
    },
    { role: 'user', content: facts },
  ];
}

// —— P1-A 三流派会诊：同一盘面三人格并行解读（AI不可控性的可控化运用）——
// 风格差异由 temperature 参数制造，事实约束由硬规则保证
export interface ConsultStyle {
  id: string;
  name: string;
  temperature: number;
  persona: string;
}

export const CONSULT_STYLES: ConsultStyle[] = [
  {
    id: 'classic',
    name: '典籍考据派',
    temperature: 0.4,
    persona: '以《渊海子平》《滴天髓》《三命通会》等典籍原文视角看盘，讲到结构必提典籍依据；用语书面、严谨、克制。',
  },
  {
    id: 'folk',
    name: '民间实战派',
    temperature: 0.9,
    persona: '像一位看了几十年盘的老师傅，口语化、直接、爱打比方，但只讲盘上有什么；接地气、生动。',
  },
  {
    id: 'modern',
    name: '现代心理派',
    temperature: 1.1,
    persona: '用现代心理学语言转译传统结构（气质倾向、认知风格），温和、不说教、去神秘化。',
  },
];

// —— 合盘解读：两人四柱跨盘关系的典籍结构解读（P2-26）——
// 纪律强化：合婚是命理服务里最易滑向"现实决策"的场景——禁吉凶配对结论、禁感情建议
export function buildHePanPrompt(h: HePanResult, memory?: string): ChatMessage[] {
  const relLines = h.relations.map((r) => '- [' + r.kind + '] ' + r.a + ' × ' + r.b + '：' + r.detail).join('\n');
  const pil = (r: HePanResult['a']) => r.pillars.map((p) => p.label + ' ' + p.ganzhi + (p.nayin ? '（' + p.nayin + '）' : '')).join('；');
  const sys = [
    '你是"历盘"应用"合盘"的解读者：对两人四柱的跨盘结构关系（天干五合、地支六合三合、六冲六害、三刑、纳音年命对照）做传统典籍视角的结构解读。',
    '',
    '硬性要求（凌驾于一切风格之上，本场景为最敏感场景）：',
    '1. 只使用"用户数据"中列出的关系与干支，绝不虚构盘中不存在的干支或关系。',
    '2. 严禁吉凶配对结论：不说"适合/不适合/相配/旺夫/克妻"等任何断语；合冲刑害一律按"传统文献如此记载的结构关系"转述，如"古籍以六合为亲近之象"。',
    '3. 严禁任何感情、交往、婚姻现实建议；不制造焦虑，不做彼此评判。',
    '4. 简体中文，三段以内，总长不超过 500 字。',
    '5. 结尾必须原样输出一行：' + SAFETY_TAIL,
  ].join('\n');
  const user = [
    '用户数据（两人合盘，纯本地计算）：',
    'A 方四柱：' + pil(h.a),
    'B 方四柱：' + pil(h.b),
    '年命对照：' + h.naYinPair.rel,
    '跨盘关系矩阵：',
    relLines || '（无显著跨盘结构关系）',
    '',
    '请输出：一、双方盘面结构速写（各四柱干支与年命纳音的结构印象）；二、跨盘关系矩阵的结构解读（逐类转述传统文献视角的意涵，标注"传统记载"）；三、一条开放性观察（只描述结构，不做任何结论或建议）。',
  ].join('\n');
  return [
    { role: 'system', content: withMemory(sys, memory) },
    { role: 'user', content: user },
  ];
}
// —— 黄历今读：当日历象的典籍文化解读（P2-25）——
export function buildHuangLiPrompt(f: DailyFortune, memory?: string): ChatMessage[] {
  const sys = [
    '你是"历盘"应用"黄历今读"的解读者：基于当日历象（干支、节气、宜忌、方位）做传统文化视角的解读。',
    '',
    '硬性要求（凌驾于一切风格之上）：',
    '1. 只使用"用户数据"中出现的信息（宜忌、方位、节气、干支），绝不虚构历象。',
    '2. 宜忌一律按"传统历法如此记载"转述，禁止吉凶祸福断语，禁止命令用户做或不做什么。',
    '3. 禁止医疗、投资、法律、婚姻等任何现实决策建议；不制造焦虑。',
    '4. 简体中文，三段以内，总长不超过 300 字。',
    '5. 结尾必须原样输出一行：' + SAFETY_TAIL,
  ].join('\n');
  const user = [
    '用户数据（今日历象，纯本地计算）：',
    '公历：' + f.solarText,
    '农历：' + f.lunarShort,
    '节气：' + f.jieQi,
    '宜：' + f.yi.join('、'),
    '忌：' + f.ji.join('、'),
    '喜神方位：' + f.xiDesc,
    '财神方位：' + f.caiDesc,
    '冲煞：' + f.chongDesc,
    '',
    '请输出：一、今日历象的结构印象（农历干支与节气）；二、宜忌条目背后的传统历法逻辑（为什么传统上记这些为宜、那些为忌）；三、一个面向现代生活的文化注脚（仅供参考，不构成建议）。',
  ].join('\n');
  return [
    { role: 'system', content: withMemory(sys, memory) },
    { role: 'user', content: user },
  ];
}
export function buildConsultationPrompt(style: ConsultStyle, facts: string, memory?: string): ChatMessage[] {
  const sys = [
    '你是"历盘"应用"三流派会诊"中的' + style.name + '。' + style.persona,
    '',
    '硬性要求（凌驾于流派风格之上）：',
    '1. 只使用"用户数据"中出现的信息，绝不虚构盘面不存在的干支、星曜、宫位。',
    '2. 禁止吉凶祸福等断语；不说"必、定、将"等预判词。',
    '3. 禁止医疗、投资、法律、婚姻等任何现实决策建议；不制造焦虑。',
    '4. 简体中文，两段以内，总长不超过 300 字。',
    '5. 结尾必须原样输出一行：' + SAFETY_TAIL,
  ].join('\n');
  return [
    { role: 'system', content: withMemory(sys, memory) },
    {
      role: 'user',
      content:
        '用户数据（四柱排盘结构，纯本地计算）：\n' +
        facts +
        '\n\n请以' + style.name + '的风格输出会诊观点：一、对盘面核心结构的最强印象；二、一条本流派独到的观察视角。',
    },
  ];
}

// —— 流式对话（OpenAI 兼容 /chat/completions + SSE，跨 chunk 行缓冲）——
export interface StreamOptions {
  provider: Provider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  messages: ChatMessage[];
  onDelta: (chunk: string) => void;
  signal?: AbortSignal;
  temperature?: number; // P1-A：流派温度差异化，默认 0.8
  maxTokens?: number;
}

export async function streamChat(opts: StreamOptions): Promise<string> {
  const base = (opts.baseUrl || opts.provider.baseUrl).replace(/\/$/, '');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.provider.needsKey && opts.apiKey) headers['Authorization'] = 'Bearer ' + opts.apiKey;
  const send = () => doFetch(base + '/chat/completions', {
    method: 'POST',
    headers,
    signal: opts.signal,
    body: JSON.stringify({
      model: opts.model,
      messages: opts.messages,
      stream: true,
      temperature: opts.temperature ?? 0.8,
      max_tokens: opts.maxTokens,
    }),
  });
  let res = await send();
  if (res.status === 429) {
    await new Promise((r) => setTimeout(r, 4000));
    res = await send();
  }
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => '');
    if (res.status === 429) {
      throw new Error('已达到服务商速率限制（已自动重试一次）——请稍候 30 秒再试，或在 AI 设置中更换模型/档位');
    }
    throw new Error('HTTP ' + res.status + (t ? '：' + t.slice(0, 200) : ''));
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() || '';
    for (const line of lines) {
      const s = line.trim();
      if (!s.startsWith('data:')) continue;
      const payload = s.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const json = JSON.parse(payload);
        const delta: string = json?.choices?.[0]?.delta?.content ?? '';
        if (delta) {
          full += delta;
          opts.onDelta(delta);
        }
      } catch {
        // 跨 chunk 的不完整 JSON 行，留待下一轮缓冲
      }
    }
  }
  return full;
}


// —— 27 流年：prompt 构建 v3（命局锚定 + 八运×逐流年全覆盖 + 禁跨流年推演）——
export function buildLiunianPrompt(input: {
  mingSummary: string;
  pillarsText: string;
  runs: {
    ganZhi: string;
    startYear: number;
    startAge: number;
    endAge: number;
    liuniansText: string;
  }[];
}): string {
  const runsBlock = input.runs
    .map((r) =>
      '◆ ' + r.ganZhi + '运（' + r.startYear + '年起，虚岁' + r.startAge + '-' + r.endAge + '）\n' +
      r.liuniansText)
    .join('\n');
  return [
    '你是传统命理典籍的结构化解读助手。以下是命主命局与大运流年的排布，全部为传统历法干支结构与机器判定关系标注。',
    '',
    '【命局四柱——唯一事实基准，一切解读必须以此为据】',
    input.mingSummary,
    input.pillarsText,
    '',
    '【大运与流年（近 8 运，机器判定徽标随附）】',
    runsBlock,
    '',
    '【硬性事实约束】',
    '1. 命局结构只认【命局四柱】段：日主与四柱干支以该段为准，不得凭记忆或常见命例替代；',
    '2. 流年干支只用于"流年×命局"的关系描述，禁止把流年柱当作命局结构，禁止推演流年与流年之间的合冲；',
    '3. 所有关系称呼（天干五合、地支六合、半合、六冲、六害、刑、纳音比和/相生/相克）必须与随附机器徽标一致，徽标没有的不编造。',
    '',
    '【解读要求】',
    '1. 八个大运逐一覆盖，每个大运内部再逐流年覆盖：先一两句本运干支与命局的总评，然后每个流年至少一句结构描述（该年干支与命局的天干合冲、地支合冲刑害、纳音关系）；有机器徽标的流年必须依据徽标表述，无徽标的流年用干支五行比和、生扶、克泄的常识描述；',
    '2. 逐年描述采用"XXXX年 干支：……"的句式连续排布，句间用分号或句号衔接，不使用列表符号、加粗或表格；',
    '3. 全文 1600-2400 字：开头一段命局格局总述（依据命局四柱与五行），随后八运各一段（段内逐年），结尾一段开放性观察；',
    '4. 用词克制，采用"古籍有……之说""传统视为……"句式；不评判吉凶、不做预测断语；',
    '5. 文中不出现性别、婚恋配对等个人信息推断。',
    '文末固定输出一行：※ 以上为文化研究与娱乐参考，不构成任何现实决策依据。',
  ].join('\n');
}


// —— 27 流年：接口二校 prompt（解读全文 × 机器徽标逐条比对）——
export function buildLiunianVerifyPrompt(input: {
  review: string;
  pillarsText: string;
  runs: {
    ganZhi: string;
    startYear: number;
    startAge: number;
    endAge: number;
    liuniansText: string;
  }[];
}): string {
  const runsBlock = input.runs
    .map((r) => '◆ ' + r.ganZhi + '运（' + r.startYear + '年起，虚岁' + r.startAge + '-' + r.endAge + '）\n' + r.liuniansText)
    .join('\n');
  return [
    '你是命理排盘的校验员。下面第一部分是一份 AI 解读文本，第二部分是引擎机器判定的命局四柱与逐年关系徽标，两者以机器数据为唯一事实。',
    '请逐句核对解读文本：',
    '1. 命局四柱描述是否与【命局四柱】段一致（干支、纳音、五行），不一致请列出；',
    '2. 每个流年的关系表述（天干五合、地支六合、半合、六冲、六害、刑、纳音比和/相生/相克）是否与该流年的机器徽标一致，不一致请逐条列出：引用解读原句 + 该年正确徽标；',
    '3. 大运干支与年份区间是否与机器数据一致；',
    '4. 若全部一致，回复一行"校验通过：所有干支关系表述与机器判定一致"。',
    '只输出校验结果（错误清单或通过行），不重写全文、不展开新解读、不使用 markdown 符号。',
    '',
    '【命局四柱（唯一事实）】',
    input.pillarsText,
    '',
    '【机器判定的大运流年徽标（唯一事实）】',
    runsBlock,
    '',
    '【待校验的解读全文】',
    input.review,
  ].join('\n');
}
