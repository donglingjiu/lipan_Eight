// 六爻装卦引擎：掷钱 → 定卦 → 纳甲六亲 → 世应六神 → 用神（纯本地，数据外置）
import { GUA64, TRIGRAM_KEY, NAIJIA, GAN, GUA_CI } from './liuyao-gua';
import { Solar } from 'lunar-typescript';

export interface LiuyaoYao {
  index: number; line: 6 | 7 | 8 | 9; moving: boolean;
  gan: string; branch: string; wx: string; liuqin: string; shen: string;
  shiYing: '' | '世' | '应';
}
export interface LiuyaoBianYao { branch: string; wx: string; liuqin: string }
export interface LiuyaoResult {
  question: string; category: string; dayGan: string;
  benGua: { name: string; palace: string; palaceWx: string; ci: string };
  bianGua: { name: string; ci: string } | null;
  yaos: LiuyaoYao[];
  bianYaos: (LiuyaoBianYao | null)[];
  yongshen: string[];
}
const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
const WX_OF_BRANCH: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};
const SHI_POS = [6, 1, 2, 3, 4, 5, 4, 3];   // 宫内序位 → 世爻爻位（1-based）
const LIUSHEN = ['青龙', '朱雀', '勾陈', '腾蛇', '白虎', '玄武'];
const YONGSHEN_MAP: Record<string, string[]> = {
  '事业': ['官鬼'], '情感': ['官鬼', '妻财'], '财运': ['妻财'], '健康': ['官鬼', '父母'],
  '学业': ['父母'], '人际': ['兄弟'], '其他': [],
};
function liuqinOf(gongWx: string, yaoWx: string): string {
  if (yaoWx === gongWx) return '兄弟';
  if (SHENG[gongWx] === yaoWx) return '子孙';
  if (SHENG[yaoWx] === gongWx) return '父母';
  if (KE[gongWx] === yaoWx) return '妻财';
  return '官鬼';
}
function shenStart(dayGan: string): number {
  const m: Record<string, number> = { '甲': 0, '乙': 0, '丙': 1, '丁': 1, '戊': 2, '己': 3, '庚': 4, '辛': 4, '壬': 5, '癸': 5 };
  return m[dayGan] ?? 0;
}
// throws：六组 [c1,c2,c3]（1=背 0=字），从初爻到上爻
export function castLiuyao(throws: number[][], date: string, question: string, category: string): LiuyaoResult {
  if (throws.length !== 6 || throws.some((t) => t.length !== 3)) throw new Error('需要六组三枚铜钱结果');
  const lines = throws.map((t) => { const b = t.reduce((a, c) => a + c, 0); return (b === 3 ? 9 : b === 2 ? 8 : b === 1 ? 7 : 6) as 6 | 7 | 8 | 9; });
  const bits = lines.map((l) => (l === 7 || l === 9 ? 1 : 0));
  const lower = TRIGRAM_KEY[bits.slice(0, 3).join('')];
  const upper = TRIGRAM_KEY[bits.slice(3, 6).join('')];
  if (!lower || !upper) throw new Error('卦象识别失败');
  const ben = GUA64.find((g) => g.upper === upper && g.lower === lower);
  if (!ben) throw new Error('卦表未收录：' + upper + lower);
  const palaceWx = NAIJIA[ben.palace].wx;
  const [ys, ms, ds] = date.split('-').map(Number);
  const dayGan = Solar.fromYmd(ys, ms, ds).getLunar().getDayGan();
  const shens = [0, 1, 2, 3, 4, 5].map((i) => LIUSHEN[(shenStart(dayGan) + i) % 6]);
  const shiIdx = SHI_POS[ben.pos] - 1;
  const yingIdx = (shiIdx + 3) % 6;
  const yaos = lines.map((line, i) => {
    const g = i < 3 ? lower : upper;
    const branch = NAIJIA[g][i < 3 ? 'nei' : 'wai'][i % 3];
    const wx = WX_OF_BRANCH[branch];
    return {
      index: i, line, moving: line === 9 || line === 6, branch, wx,
      gan: GAN[g][i < 3 ? 0 : 1], liuqin: liuqinOf(palaceWx, wx), shen: shens[i],
      shiYing: (i === shiIdx ? '世' : i === yingIdx ? '应' : '') as '' | '世' | '应',
    };
  });
  const bianBits = bits.map((b, i) => (lines[i] === 9 ? 0 : lines[i] === 6 ? 1 : b));
  const bianLower = TRIGRAM_KEY[bianBits.slice(0, 3).join('')];
  const bianUpper = TRIGRAM_KEY[bianBits.slice(3, 6).join('')];
  let bianGua: { name: string; ci: string } | null = null;
  let bianYaos: (LiuyaoBianYao | null)[] = yaos.map(() => null);
  if (bianLower !== lower || bianUpper !== upper) {
    const bg = GUA64.find((g) => g.upper === bianUpper && g.lower === bianLower);
    if (bg) {
      bianGua = { name: bg.name, ci: GUA_CI[bg.name] || '' };
      bianYaos = bianBits.map((b, i) => {
        if (b === bits[i]) return null;
        const g = i < 3 ? bianLower : bianUpper;
        const branch = NAIJIA[g][i < 3 ? 'nei' : 'wai'][i % 3];
        const wx = WX_OF_BRANCH[branch];
        return { branch, wx, liuqin: liuqinOf(palaceWx, wx) };
      });
    }
  }
  return {
    question, category, dayGan,
    benGua: { name: ben.name, palace: ben.palace, palaceWx, ci: GUA_CI[ben.name] || '' },
    bianGua, yaos, bianYaos, yongshen: YONGSHEN_MAP[category] ?? [],
  };
}
// AI grounding 摘要
export function buildLiuyaoSummary(r: LiuyaoResult): string {
  const lines: string[] = [];
  lines.push('占事：' + (r.question || '（未填）') + '｜分类：' + r.category + '｜起卦日干：' + r.dayGan);
  lines.push('本卦：' + r.benGua.name + '（' + r.benGua.palace + '宫·' + r.benGua.palaceWx + '）卦辞：' + r.benGua.ci);
  if (r.bianGua) lines.push('变卦：' + r.bianGua.name + ' 卦辞：' + r.bianGua.ci);
  for (const y of r.yaos.slice().reverse()) {
    lines.push(y.shen + '｜' + y.liuqin + ' ' + y.gan + y.branch + '(' + y.wx + ')'
      + (y.shiYing ? '【' + y.shiYing + '】' : '')
      + (y.moving ? (y.line === 9 ? '○阳动' : '×阴动') : '')
      + (y.moving && r.bianYaos[y.index] ? '→变' + r.bianYaos[y.index]!.branch + '(' + r.bianYaos[y.index]!.liuqin + ')' : ''));
  }
  if (r.yongshen.length) lines.push('用神：' + r.yongshen.join('、'));
  return lines.join('\n');
}