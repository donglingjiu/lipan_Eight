// 引擎层：干支关系判定（纯本地计算，不联网，不出数据）
// 关系全部为传统恒定表；只输出"结构关系"，不做吉凶判断
// 合盘（P2-26）与流年（P2-27）共用本引擎

export const GANS = '甲乙丙丁戊己庚辛壬癸';
export const ZHIS = '子丑寅卯辰巳午未申酉戌亥';

// 天干五合 → 合化五行
const GAN_HE: Record<string, string> = {
  '甲己': '土', '乙庚': '金', '丙辛': '水', '丁壬': '木', '戊癸': '火',
};

// 地支六合 → 合化五行（午未合古籍化气两说，只记"合"不注化）
const ZHI_LIUHE: Record<string, string> = {
  '子丑': '土', '寅亥': '木', '卯戌': '火', '辰酉': '金', '巳申': '水', '午未': '',
};

// 地支三合局
const ZHI_SANHE: { zhis: string; wuxing: string }[] = [
  { zhis: '申子辰', wuxing: '水' },
  { zhis: '寅午戌', wuxing: '火' },
  { zhis: '巳酉丑', wuxing: '金' },
  { zhis: '亥卯未', wuxing: '木' },
];

// 地支六冲
const ZHI_CHONG: Record<string, boolean> = {
  '子午': true, '丑未': true, '寅申': true, '卯酉': true, '辰戌': true, '巳亥': true,
};

// 地支六害
const ZHI_HAI: Record<string, boolean> = {
  '子未': true, '丑午': true, '寅巳': true, '卯辰': true, '申亥': true, '酉戌': true,
};

// 地支三刑 / 自刑
const ZHI_XING: { zhis: string; name: string }[] = [
  { zhis: '寅巳申', name: '恃势之刑' },
  { zhis: '丑戌未', name: '无恩之刑' },
  { zhis: '子卯', name: '无礼之刑' },
  { zhis: '辰辰', name: '自刑' },
  { zhis: '午午', name: '自刑' },
  { zhis: '酉酉', name: '自刑' },
  { zhis: '亥亥', name: '自刑' },
];

export type RelKind = '天干五合' | '地支六合' | '三合局' | '半合' | '六冲' | '六害' | '刑' | '纳音比和' | '纳音相生' | '纳音相克';

export interface RelHit {
  kind: RelKind;
  a: string;      // A 方干/支（含柱前缀，如 '日干甲'）
  b: string;      // B 方干/支
  detail: string; // 如 '甲己合土' / '子午相冲' / '寅巳申全·恃势之刑'
}

// 干支键归一（按传统序排，保证同对干支生成同键）
const ganKey = (a: string, b: string) => {
  const ia = GANS.indexOf(a), ib = GANS.indexOf(b);
  return ia <= ib ? a + b : b + a;
};
const zhiKey = (a: string, b: string) => {
  const ia = ZHIS.indexOf(a), ib = ZHIS.indexOf(b);
  return ia <= ib ? a + b : b + a;
};

// 纳音末字即五行（如 '海中金'→'金'）
export function naWuXing(nayin: string): string {
  return nayin.slice(-1);
}

const wxSheng = (a: string, b: string) =>
  (a === '木' && b === '火') || (a === '火' && b === '土') || (a === '土' && b === '金') ||
  (a === '金' && b === '水') || (a === '水' && b === '木');

// 跨盘扫描：A 四柱 × B 四柱 → 关系命中列表
export function scanRelations(
  aPillars: { label: string; gan: string; zhi: string }[],
  bPillars: { label: string; gan: string; zhi: string }[],
  aNayin: string,
  bNayin: string,
): RelHit[] {
  const hits: RelHit[] = [];

  // 天干五合（跨盘 4×4）
  for (const pa of aPillars) for (const pb of bPillars) {
    const hua = GAN_HE[ganKey(pa.gan, pb.gan)];
    if (hua) hits.push({ kind: '天干五合', a: pa.label + pa.gan, b: pb.label + pb.gan, detail: pa.gan + pb.gan + '合' + hua });
  }

  // 地支六合 / 六冲 / 六害
  for (const pa of aPillars) for (const pb of bPillars) {
    const k = zhiKey(pa.zhi, pb.zhi);
    const hua = ZHI_LIUHE[k];
    if (hua) hits.push({ kind: '地支六合', a: pa.label + pa.zhi, b: pb.label + pb.zhi, detail: pa.zhi + pb.zhi + '合' + hua });
    else if (k === '午未') hits.push({ kind: '地支六合', a: pa.label + pa.zhi, b: pb.label + pb.zhi, detail: '午未合（古籍化气两说，不注化）' });
    if (ZHI_CHONG[k]) hits.push({ kind: '六冲', a: pa.label + pa.zhi, b: pb.label + pb.zhi, detail: pa.zhi + pb.zhi + '相冲' });
    if (ZHI_HAI[k]) hits.push({ kind: '六害', a: pa.label + pa.zhi, b: pb.label + pb.zhi, detail: pa.zhi + pb.zhi + '相害' });
  }

  // 三合局 / 半合（跨盘统计）
for (const g of ZHI_SANHE) {
  const inA = aPillars.filter((p) => g.zhis.includes(p.zhi)).map((p) => p.label + p.zhi);
  const inB = bPillars.filter((p) => g.zhis.includes(p.zhi)).map((p) => p.label + p.zhi);
  if (!inA.length || !inB.length) continue;
  const uniq = [...new Set(aPillars.concat(bPillars).map((p) => p.zhi))].filter((z) => g.zhis.includes(z));
  if (uniq.length >= 3) hits.push({ kind: '三合局', a: inA.join('+'), b: inB.join('+'), detail: g.zhis + '三合' + g.wuxing + '局' });
  else if (uniq.length === 2) hits.push({ kind: '半合', a: inA.join('+'), b: inB.join('+'), detail: g.zhis + '之' + g.wuxing + '局·两字半合' });
}

// 三刑 / 自刑（跨盘）
for (const x of ZHI_XING) {
  if (x.name === '自刑') {
    for (const pa of aPillars) for (const pb of bPillars) {
      if (pa.zhi === pb.zhi && x.zhis === pa.zhi + pa.zhi)
        hits.push({ kind: '刑', a: pa.label + pa.zhi, b: pb.label + pb.zhi, detail: pa.zhi + '自刑' });
    }
  } else {
    const inA = aPillars.filter((p) => x.zhis.includes(p.zhi)).map((p) => p.label + p.zhi);
    const inB = bPillars.filter((p) => x.zhis.includes(p.zhi)).map((p) => p.label + p.zhi);
    if (!inA.length || !inB.length) continue;
    const uniq = [...new Set(aPillars.concat(bPillars).map((p) => p.zhi))].filter((z) => x.zhis.includes(z));
    if (x.zhis.length === 2 && uniq.length === 2) hits.push({ kind: '刑', a: inA.join('+'), b: inB.join('+'), detail: x.zhis + '·' + x.name });
    else if (x.zhis.length === 3 && uniq.length === 3) hits.push({ kind: '刑', a: inA.join('+'), b: inB.join('+'), detail: x.zhis + '全·' + x.name });
    else if (x.zhis.length === 3 && uniq.length === 2) hits.push({ kind: '刑', a: inA.join('+'), b: inB.join('+'), detail: x.zhis + '两字·' + x.name + '（半刑注记）' });
  }
}

  // 年柱纳音对照（传统合婚"年命"视角——结构关系，非吉凶）
  const wa = naWuXing(aNayin), wb = naWuXing(bNayin);
  if (wa && wb) {
    let kind: RelHit['kind']; let d: string;
    if (wa === wb) { kind = '纳音比和'; d = '两命纳音同属' + wa + '·比和'; }
    else if (wxSheng(wa, wb)) { kind = '纳音相生'; d = 'A命纳音' + wa + '生B命纳音' + wb; }
    else if (wxSheng(wb, wa)) { kind = '纳音相生'; d = 'B命纳音' + wb + '生A命纳音' + wa; }
    else { kind = '纳音相克'; d = 'A命' + wa + '与B命' + wb + '相克（结构对照，非吉凶）'; }
    hits.push({ kind, a: 'A年命' + aNayin, b: 'B年命' + bNayin, detail: d });
  }

  return hits;
}
