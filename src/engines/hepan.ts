// 引擎层：两人合盘（纯本地计算，不联网，不出数据）
// 输入两个 BaziResult（各自 calcBaziByCal 产物），输出跨盘关系矩阵
// 只做结构对照与典籍关系标注，不做吉凶婚配判断；双方以 A/B 中性命名

import type { BaziResult } from './bazi';
import { scanRelations, naWuXing, type RelHit } from './ganzhi-relations';

export interface HePanResult {
  a: BaziResult;
  b: BaziResult;
  relations: RelHit[];
  naYinPair: { a: string; b: string; wuxingA: string; wuxingB: string; rel: string };
  summary: string;   // 结构统计文本（本地展示与 AI grounding 两用）
}

export function calcHePan(a: BaziResult, b: BaziResult): HePanResult {
  const relations = scanRelations(
    a.pillars.map((p) => ({ label: p.label, gan: p.gan, zhi: p.zhi })),
    b.pillars.map((p) => ({ label: p.label, gan: p.gan, zhi: p.zhi })),
    a.pillars[0]?.nayin || '',
    b.pillars[0]?.nayin || '',
  );

  const wA = naWuXing(a.pillars[0]?.nayin || '');
  const wB = naWuXing(b.pillars[0]?.nayin || '');
  const naRel = relations.find((r) => r.kind.startsWith('纳音'));
  const naYinPair = {
    a: a.pillars[0]?.nayin || '', b: b.pillars[0]?.nayin || '',
    wuxingA: wA, wuxingB: wB,
    rel: naRel ? naRel.detail : '',
  };

  const kinds: RelHit['kind'][] = ['天干五合', '地支六合', '三合局', '半合', '六冲', '六害', '刑', '纳音比和', '纳音相生', '纳音相克'];
  const stat = kinds
    .map((k) => ({ k, n: relations.filter((r) => r.kind === k).length }))
    .filter((s) => s.n > 0)
    .map((s) => s.k + s.n + '处')
    .join('·');
  const summary =
    '年命对照：' + naYinPair.a + '（' + wA + '）vs ' + naYinPair.b + '（' + wB + '）——' + (naYinPair.rel || '结构待查') +
    '；跨盘关系：' + (stat || '无显著结构关系');

  return { a, b, relations, naYinPair, summary };
}